// Manager (staff web): Dashboard and Reports. Every expected number is computed here from the database
// (orders / order_details / inventory_logs, Bangkok-local day) - never copied back from the app.
import { test, expect } from '../../fixtures.mjs';
import { bangkokToday } from '../../lib/dates.mjs';
import { SVC_HAIRCUT, PRESET_WASH, TODAY_SQL, baht, makeBill, newCustomer, presetByName, qtyText, salesToday, stockUpPreset, reapTestSessions } from './helpers.mjs';

const thDate = (ymd) => new Date(`${ymd}T00:00:00Z`).toLocaleDateString('th-TH', { dateStyle: 'medium', timeZone: 'Asia/Bangkok' });
const ymdOf = (d) => d.toISOString().slice(0, 10);
const PAY = { CASH: 'เงินสด', TRANSFER: 'โอนเงิน', PROMPTPAY: 'PromptPay QR', VOUCHER: 'Voucher' };

async function ensureSalesToday(api, db) {
  const manager = await api('manager');
  await reapTestSessions(manager, db);
  const wash = await presetByName(db, PRESET_WASH);
  await stockUpPreset(manager, db, wash);
  const c = await newCustomer(api, { label: 'รายงาน' });
  const paid = await makeBill(manager, db, { customerId: c.customerId, lines: [{ preset: wash.preset_id }, { service: SVC_HAIRCUT }], method: 'TRANSFER' });
  const gone = await makeBill(manager, db, { customerId: c.customerId, lines: [{ service: SVC_HAIRCUT }] });
  expect((await manager.post(`/api/orders/${gone.orderId}/void`, { data: { reason: 'ทดสอบรายงาน ไม่นับบิลนี้' } })).status()).toBe(200);
  return { manager, paid, gone };
}

test.describe('manager: dashboard and reports @staff', () => {
  test.use({ role: 'manager' });

  test('dashboard sales, bill count, tables, appointments and 7-day usage match the database (voided bills not counted)', async ({ page, db, api }) => {
    await ensureSalesToday(api, db);
    const sales = await salesToday(db);
    const { rows: [t] } = await db.query(
      `SELECT count(*) FILTER (WHERE s.session_id IS NOT NULL)::int AS busy, count(*)::int AS total
         FROM salon_tables t LEFT JOIN service_sessions s ON s.table_number = t.table_number AND s.status='OPEN' WHERE t.is_active`);
    const { rows: [a] } = await db.query(
      `SELECT count(*)::int AS n FROM appointments WHERE appointment_time::date = ${TODAY_SQL} AND status IN ('PENDING','CONFIRMED')`);
    await page.goto('/dashboard');
    const stat = (label) => page.getByText(label, { exact: true }).locator('xpath=following-sibling::div');
    await expect(stat('ยอดขายวันนี้')).toHaveText(baht(sales.net));
    await expect(stat('จำนวนบิลวันนี้')).toHaveText(String(sales.bills));
    await expect(stat('โต๊ะที่กำลังบริการ')).toHaveText(`${t.busy} / ${t.total}`);
    await expect(stat('นัดที่รอวันนี้')).toHaveText(String(a.n));
    expect(sales.bills).toBeGreaterThan(0);
    // "sales" is the amount actually paid (net_amount): record when it differs from the pre-discount total
    test.info().annotations.push({ type: 'sales-basis', description: `net_amount ${sales.net} vs total_amount ${sales.total} (dashboard shows net)` });

    // 7-day usage list: each shown product's quantity equals usage - returns over the last 7 Bangkok days
    const { rows: usage } = await db.query(
      `SELECT p.product_name, p.unit, SUM(-l.quantity)::float AS used FROM inventory_logs l JOIN products p USING (product_id)
        WHERE l.transaction_type IN ('USAGE','RETURN') AND l.created_at::date >= ${TODAY_SQL} - 6 GROUP BY 1,2 ORDER BY used DESC, 1`);
    const card = page.locator('section.card', { has: page.getByRole('heading', { name: 'สินค้าที่ใช้มากที่สุด 7 วัน' }) });
    const rows = await card.locator('div.text-sm').evaluateAll((els) => els.map((e) => e.firstElementChild?.textContent).filter(Boolean));
    expect(rows.length).toBeGreaterThan(0);
    expect(rows.length).toBeLessThanOrEqual(5);
    for (const text of rows) {
      const exp = usage.find((u) => text.startsWith(u.product_name));
      expect(exp, `unknown product in "${text}"`).toBeTruthy();
      expect(text).toBe(`${exp.product_name}${qtyText(exp.used, exp.unit)}`);
    }
    expect(rows[0].startsWith(usage[0].product_name) || usage.filter((u) => u.used === usage[0].used).some((u) => rows[0].startsWith(u.product_name))).toBe(true);
    await expect(page.locator('body')).not.toContainText(/NaN|undefined|Invalid Date/);
  });

  test('sales report for today: by-day, by-payment and by-staff figures equal the database', async ({ page, db, api }) => {
    await ensureSalesToday(api, db);
    const today = bangkokToday();
    await page.goto('/reports');
    await page.getByRole('button', { name: 'ยอดขาย', exact: true }).click();
    await page.getByLabel('ตั้งแต่วันที่').fill(today);
    await page.getByLabel('ถึงวันที่').fill(today);
    const { rows: [day] } = await db.query(`SELECT count(*)::int AS bills, SUM(net_amount)::float AS net FROM orders WHERE status='COMPLETED' AND order_date::date = ${TODAY_SQL}`);
    const dayRow = page.locator('tbody tr').filter({ hasText: thDate(today) });
    await expect(dayRow).toHaveCount(1);
    await expect(dayRow.locator('td').nth(1)).toHaveText(String(day.bills));
    await expect(dayRow.locator('td').nth(2)).toHaveText(baht(day.net));
    // by payment method
    const { rows: methods } = await db.query(`SELECT COALESCE(p.payment_method, o.payment_method) AS payment_method, count(*)::int AS bills, SUM(COALESCE(p.amount, o.net_amount))::float AS net
         FROM orders o LEFT JOIN order_payments p USING (order_id) WHERE o.status='COMPLETED' AND o.order_date::date = ${TODAY_SQL} GROUP BY 1`);
    const sec = (title) => page.locator('section.card', { has: page.getByRole('heading', { name: title }) });
    for (const m of methods) {
      await expect(sec('แยกตามช่องทางชำระ')).toContainText(`${PAY[m.payment_method] || m.payment_method} (${m.bills})${baht(m.net)}`);
    }
    // by staff (sum of line subtotals of today's paid bills)
    const { rows: staff } = await db.query(
      `SELECT st.staff_name, SUM(od.subtotal)::float AS revenue, count(*)::int AS items FROM order_details od JOIN orders o USING (order_id)
         LEFT JOIN staff st ON st.staff_id = od.staff_id WHERE o.status='COMPLETED' AND o.order_date::date = ${TODAY_SQL} GROUP BY 1`);
    for (const s of staff) await expect(sec('ยอดตามพนักงาน')).toContainText(`${s.staff_name} (${s.items} รายการ)${baht(s.revenue)}`);
    await expect(page.locator('body')).not.toContainText(/NaN|undefined|Invalid Date/);
  });

  test('chemical usage report for today (by product, by day, by staff) equals the usage logs', async ({ page, db, api }) => {
    await ensureSalesToday(api, db);
    const today = bangkokToday();
    await page.goto('/reports');
    await page.getByLabel('ตั้งแต่วันที่').fill(today);
    await page.getByLabel('ถึงวันที่').fill(today);
    const read = async () => page.locator('tbody tr').evaluateAll((trs) => trs.map((tr) => [...tr.children].map((td) => td.textContent.trim())));

    await page.getByRole('button', { name: 'สินค้า', exact: true }).click();
    const { rows: byProduct } = await db.query(
      `SELECT p.product_name, p.unit, SUM(-l.quantity)::float AS used, count(*) FILTER (WHERE l.transaction_type='USAGE')::int AS times
         FROM inventory_logs l JOIN products p USING (product_id) WHERE l.transaction_type IN ('USAGE','RETURN') AND l.created_at::date = ${TODAY_SQL}
        GROUP BY 1,2 ORDER BY 1`);
    expect(byProduct.length).toBeGreaterThan(0);
    await expect(page.locator('tbody tr')).toHaveCount(byProduct.length);
    expect((await read()).sort()).toEqual(byProduct.map((r) => [r.product_name, qtyText(r.used, r.unit), String(r.times)]).sort());

    await page.getByRole('button', { name: 'วัน', exact: true }).click();
    const { rows: byDay } = await db.query(
      `SELECT to_char(l.created_at,'YYYY-MM-DD') AS day, p.product_name, p.unit, SUM(-l.quantity)::float AS used, count(*) FILTER (WHERE l.transaction_type='USAGE')::int AS times
         FROM inventory_logs l JOIN products p USING (product_id) WHERE l.transaction_type IN ('USAGE','RETURN') AND l.created_at::date = ${TODAY_SQL}
        GROUP BY 1,2,3 ORDER BY 1,2`);
    await expect(page.locator('tbody tr')).toHaveCount(byDay.length);
    expect((await read()).sort()).toEqual(byDay.map((r) => [thDate(r.day), r.product_name, qtyText(r.used, r.unit), String(r.times)]).sort());

    await page.getByRole('button', { name: 'พนักงาน', exact: true }).click();
    const { rows: byStaff } = await db.query(
      `SELECT COALESCE(w.staff_name,s.staff_name,'-') AS who, p.product_name, p.unit, SUM(-l.quantity)::float AS used, count(*) FILTER (WHERE l.transaction_type='USAGE')::int AS times
         FROM inventory_logs l JOIN products p USING (product_id) LEFT JOIN staff s ON s.staff_id = l.created_by
         LEFT JOIN service_history h ON h.history_id = l.history_id LEFT JOIN staff w ON w.staff_id = h.staff_id -- the stylist who did the work (A2)
        WHERE l.transaction_type IN ('USAGE','RETURN') AND l.created_at::date = ${TODAY_SQL} GROUP BY 1,2,3`);
    await expect(page.locator('tbody tr')).toHaveCount(byStaff.length);
    expect((await read()).sort()).toEqual(byStaff.map((r) => [r.who, r.product_name, qtyText(r.used, r.unit), String(r.times)]).sort());
    await expect(page.locator('body')).not.toContainText(/NaN|undefined|Invalid Date/);
  });

  test('a date range that crosses a month boundary lists both days with the right totals', async ({ page, db, api }) => {
    const { paid } = await ensureSalesToday(api, db);
    // put one paid bill on the last day of the previous month (set-up straight in the database; the app cannot back-date)
    const now = new Date(`${bangkokToday()}T00:00:00Z`);
    const lastPrev = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 0));
    const from = ymdOf(lastPrev);
    expect(from.slice(0, 7)).not.toBe(bangkokToday().slice(0, 7));
    await db.query(`UPDATE orders SET order_date = $1::date + TIME '12:30' WHERE order_id=$2`, [from, paid.orderId]);
    const today = bangkokToday();
    await page.goto('/reports');
    await page.getByRole('button', { name: 'ยอดขาย', exact: true }).click();
    await page.getByLabel('ตั้งแต่วันที่').fill(from);
    await page.getByLabel('ถึงวันที่').fill(today);
    const { rows } = await db.query(
      `SELECT to_char(order_date,'YYYY-MM-DD') AS day, count(*)::int AS bills, SUM(net_amount)::float AS net FROM orders
        WHERE status='COMPLETED' AND order_date::date BETWEEN $1::date AND $2::date GROUP BY 1 ORDER BY 1`, [from, today]);
    expect(rows.map((r) => r.day)).toContain(from);
    expect(rows.map((r) => r.day)).toContain(today);
    await expect(page.locator('tbody tr').first()).toBeVisible();
    const table = await page.locator('section.card').first().locator('tbody tr').evaluateAll((trs) => trs.map((tr) => [...tr.children].map((td) => td.textContent.trim())));
    expect(table).toEqual(rows.map((r) => [thDate(r.day), String(r.bills), baht(r.net)]));
    // days with no bills (the rest of the month boundary) are simply absent; nothing weird in the page
    await expect(page.locator('body')).not.toContainText(/NaN|undefined|Invalid Date/);
    // the end date is inclusive: a one-day range on the last day of last month shows that day only
    await page.getByLabel('ตั้งแต่วันที่').fill(from);
    await page.getByLabel('ถึงวันที่').fill(from);
    const only = rows.find((r) => r.day === from);
    await expect(page.locator('section.card').first().locator('tbody tr')).toHaveCount(1);
    await expect(page.locator('section.card').first().locator('tbody tr').first()).toContainText(baht(only.net));
  });

  test('chemical-usage report with no data in the range says "ไม่มีข้อมูล" (no blank screen, no NaN)', async ({ page }) => {
    await page.goto('/reports');
    await page.getByLabel('ตั้งแต่วันที่').fill('2000-01-01');
    await page.getByLabel('ถึงวันที่').fill('2000-01-02');
    await expect(page.getByText('ไม่มีข้อมูล')).toBeVisible();
    await expect(page.locator('body')).not.toContainText(/NaN|undefined|Invalid Date/);
  });

  test('sales report with no data in the range says "ไม่มีข้อมูล" instead of an empty table and empty boxes @UX-09', async ({ page }) => {
    await page.goto('/reports');
    await page.getByRole('button', { name: 'ยอดขาย', exact: true }).click();
    await page.getByLabel('ตั้งแต่วันที่').fill('2000-01-01');
    await page.getByLabel('ถึงวันที่').fill('2000-01-02');
    await expect(page.locator('section.card').first()).toBeVisible();
    await expect(page.locator('body')).not.toContainText(/NaN|undefined|Invalid Date/);
    await expect(page.getByText('ไม่มีข้อมูล')).toBeVisible();
  });

  test('a range whose end is before its start does not break the page (and says what is wrong)', async ({ page, db, api }) => {
    await ensureSalesToday(api, db);
    const today = bangkokToday();
    await page.goto('/reports');
    await page.getByLabel('ตั้งแต่วันที่').fill(today);
    await page.getByLabel('ถึงวันที่').fill('2020-01-01'); // end before start
    await expect(page.getByText('วันที่เริ่มอยู่หลังวันที่สิ้นสุด')).toBeVisible();
    await expect(page.locator('body')).not.toContainText(/NaN|undefined|Invalid Date/);
  });
});
