// Manager (staff web, role "manager"): void a bill, correct a bill, package-sale bills, and what plain staff may not do.
// Bills are built through the API (fast, exact), the void / correct steps are driven through the UI,
// and every outcome (bill status, package uses, stock, logs, audit, reports) is checked in the database.
import { test, expect } from '../../fixtures.mjs';
import {
  PACKAGE, PRESET_TREAT, PRESET_WASH, SVC_HAIRCUT, allStock, answerAsk, baht, makeBill, newCustomer, orderRow, presetByName, receiptNo,
  reapTestSessions, roleCtx, cleanSession, salesToday, stockUpPreset, pageAs,
} from './helpers.mjs';

const priceOf = async (db, serviceId) => Number((await db.query('SELECT price FROM services WHERE service_id=$1', [serviceId])).rows[0].price);
const order = async (db, id) => (await db.query('SELECT * FROM orders WHERE order_id=$1', [id])).rows[0];
const uses = async (db, cvId) => Number((await db.query('SELECT remaining_treatments FROM customer_vouchers WHERE customer_voucher_id=$1', [cvId])).rows[0].remaining_treatments);

async function sellPackage(staffApi, db, customerId, name = PACKAGE) {
  const { rows: [v] } = await db.query('SELECT voucher_id FROM vouchers WHERE voucher_name=$1', [name]);
  const res = await staffApi.post(`/api/customers/${customerId}/vouchers`, { data: { voucher_id: v.voucher_id, payment_method: 'CASH' } });
  expect(res.status(), await res.text()).toBe(201);
  return (await res.json()).customer_voucher_id;
}

test.describe('manager: void and correct bills @staff', () => {
  test.use({ role: 'manager' });
  const opened = [];
  test.afterAll(async ({ playwright }) => {
    if (!opened.length) return;
    const m = await roleCtx(playwright, 'manager');
    for (const id of opened) await cleanSession(m, id);
    await m.dispose();
  });
  test.beforeEach(async ({ api, db }) => { await reapTestSessions(await api('manager'), db); });

  test('voiding a bill that used a package asks for a reason, gives the package use back once, and leaves stock alone', async ({ page, db, api }) => {
    const manager = await api('manager');
    const preset = await presetByName(db, PRESET_TREAT);
    await stockUpPreset(manager, db, preset);
    const customer = await newCustomer(api, { label: 'ถอยบิลแพ็กเกจ' });
    const cvId = await sellPackage(manager, db, customer.customerId);
    expect(await uses(db, cvId)).toBe(5);
    const bill = await makeBill(manager, db, { customerId: customer.customerId, lines: [{ preset: preset.preset_id }, { service: SVC_HAIRCUT }], voucherId: cvId });
    const paid = await order(db, bill.orderId);
    expect(paid.status).toBe('COMPLETED');
    expect(Number(paid.voucher_treatments)).toBe(1);
    expect(await uses(db, cvId)).toBe(4); // the bill spent one use
    const stockBefore = await allStock(db);
    const logsBefore = (await db.query('SELECT count(*)::int AS n FROM inventory_logs WHERE session_id=$1', [bill.sessionId])).rows[0].n;

    await page.goto('/orders');
    const row = orderRow(page, bill.orderId);
    await expect(row).toBeVisible();
    await expect(row).toContainText(customer.name);
    await expect(row).toContainText(baht(paid.net_amount));
    await row.getByRole('button', { name: 'ถอยบิล (คืนเงิน)' }).click();
    const dialog = page.getByRole('dialog', { name: `ถอยบิล (คืนเงิน) ${receiptNo(bill.orderId)}` });
    await expect(dialog).toContainText('แพ็กเกจที่ใช้ในบิลนี้จะถูกคืน');
    await expect(dialog.getByRole('button', { name: 'ถอยบิล', exact: true })).toBeDisabled(); // a reason is required
    await dialog.getByRole('textbox').fill('ลูกค้าขอคืนเงิน ทดสอบถอยบิล');
    await dialog.getByRole('button', { name: 'ถอยบิล', exact: true }).click();
    await expect(page.getByText('ถอยบิลแล้ว')).toBeVisible();

    const voided = await order(db, bill.orderId);
    expect(voided.status).toBe('VOIDED');
    expect(voided.void_reason).toBe('ลูกค้าขอคืนเงิน ทดสอบถอยบิล');
    expect(voided.voided_by).not.toBeNull();
    expect(await uses(db, cvId)).toBe(5);                              // package use returned exactly once
    expect(await allStock(db)).toEqual(stockBefore);                    // void never touches stock
    expect((await db.query('SELECT count(*)::int AS n FROM inventory_logs WHERE session_id=$1', [bill.sessionId])).rows[0].n).toBe(logsBefore);
    await expect(orderRow(page, bill.orderId)).toContainText('ถอยแล้ว');
    await expect(orderRow(page, bill.orderId)).toContainText('เหตุผล: ลูกค้าขอคืนเงิน ทดสอบถอยบิล');
    await expect(orderRow(page, bill.orderId).getByRole('button', { name: 'ถอยบิล (คืนเงิน)' })).toHaveCount(0);

    // a second void must not return the package a second time
    const again = await manager.post(`/api/orders/${bill.orderId}/void`, { data: { reason: 'ซ้ำ ทดสอบ' } });
    expect(again.status()).toBe(400);
    expect(await uses(db, cvId)).toBe(5);

    await page.goto(`/receipt/${bill.orderId}`);
    await expect(page.getByText('ยกเลิกแล้ว')).toBeVisible();
    await expect(page.getByText('ลูกค้าขอคืนเงิน ทดสอบถอยบิล')).toBeVisible();
    const { rows: [a] } = await db.query(`SELECT staff_id, new_value FROM audit_logs WHERE action='VOID_ORDER' AND target_id=$1`, [bill.orderId]);
    expect(a.new_value.reason).toBe('ลูกค้าขอคืนเงิน ทดสอบถอยบิล');
    expect(a.staff_id).toBe(voided.voided_by);
  });

  test('a too-short void reason is rejected with a message that says what is wrong (min 3 letters), not just "ข้อมูลไม่ถูกต้อง" @UX-05', async ({ page, db, api, guard }) => {
    guard.allow(/status of 400/);
    const manager = await api('manager');
    const customer = await newCustomer(api, { label: 'เหตุผลสั้น' });
    const bill = await makeBill(manager, db, { customerId: customer.customerId, lines: [{ service: SVC_HAIRCUT }] });
    await page.goto('/orders');
    await orderRow(page, bill.orderId).getByRole('button', { name: 'ถอยบิล (คืนเงิน)' }).click();
    const dialog = page.getByRole('dialog', { name: /ถอยบิล \(คืนเงิน\)/ });
    await dialog.getByRole('textbox').fill('ขอ');
    await dialog.getByRole('button', { name: 'ถอยบิล', exact: true }).click();
    const toast = page.getByRole('alert');
    await expect(toast).toBeVisible();
    expect((await order(db, bill.orderId)).status).toBe('COMPLETED');
    // The user typed a reason; the toast must say the reason is too short / needs 3 letters, not just "ข้อมูลไม่ถูกต้อง"
    await expect(toast).toContainText(/3|สั้น|อย่างน้อย/);
    // tidy up: void it properly so it does not stay as a loose bill
    await manager.post(`/api/orders/${bill.orderId}/void`, { data: { reason: 'เก็บกวาด ทดสอบ' } });
  });

  test('correcting a bill voids the old one, opens a table-less bill with the same lines and no second stock cut, and today\'s sales count only the new bill', async ({ page, db, api }) => {
    const manager = await api('manager');
    const wash = await presetByName(db, PRESET_WASH);
    await stockUpPreset(manager, db, wash);
    const customer = await newCustomer(api, { label: 'แก้ไขบิล' });
    const bill = await makeBill(manager, db, { customerId: customer.customerId, lines: [{ preset: wash.preset_id }, { service: SVC_HAIRCUT }] });
    const old = await order(db, bill.orderId);
    const washPrice = await priceOf(db, wash.service_id);
    const cutPrice = await priceOf(db, SVC_HAIRCUT);
    expect(Number(old.net_amount)).toBe(washPrice + cutPrice);
    const oldLines = (await db.query('SELECT item_type, service_id, product_id, preset_id, quantity::float AS quantity, unit_price::float AS unit_price, subtotal::float AS subtotal FROM order_details WHERE order_id=$1 ORDER BY order_detail_id', [bill.orderId])).rows;
    expect(oldLines).toHaveLength(2);
    const stockAfterBill = await allStock(db);
    const salesBefore = await salesToday(db);

    // --- press "แก้ไขบิล" and give a reason
    await page.goto('/orders');
    const row = orderRow(page, bill.orderId);
    await expect(row.getByRole('button', { name: 'แก้ไขบิล' })).toBeVisible();
    await row.getByRole('button', { name: 'แก้ไขบิล' }).click();
    await answerAsk(page, new RegExp(`แก้ไขบิล ${receiptNo(bill.orderId)}`), 'ลืมคิดส่วนลดช่างเล็ก ทดสอบแก้บิล', 'แก้ไขบิล');
    await page.waitForURL(/\/sessions\/\d+$/);
    const newSessionId = Number(page.url().match(/\/sessions\/(\d+)/)[1]);
    opened.push(newSessionId);
    await expect(page.getByText('เปิดบิลแก้ไขแล้ว')).toBeVisible();

    // --- database: old bill VOID, new session has no table, same lines, stock untouched
    expect((await order(db, bill.orderId)).status).toBe('VOIDED');
    const { rows: [ns] } = await db.query('SELECT table_number, status, order_id, customer_id FROM service_sessions WHERE session_id=$1', [newSessionId]);
    expect(ns).toMatchObject({ table_number: null, status: 'OPEN', customer_id: customer.customerId });
    const fixed = await order(db, ns.order_id);
    expect(fixed).toMatchObject({ status: 'IN_SERVICE', corrects_order_id: bill.orderId });
    const newLines = (await db.query('SELECT item_type, service_id, product_id, preset_id, quantity::float AS quantity, unit_price::float AS unit_price, subtotal::float AS subtotal FROM order_details WHERE order_id=$1 ORDER BY order_detail_id', [ns.order_id])).rows;
    expect(newLines).toEqual(oldLines);
    expect(Number(fixed.total_amount)).toBe(washPrice + cutPrice);
    expect(await allStock(db)).toEqual(stockAfterBill);
    expect((await db.query(`SELECT count(*)::int AS n FROM inventory_logs WHERE order_id=$1 OR session_id=$2`, [ns.order_id, newSessionId])).rows[0].n).toBe(0);

    // --- the correction page explains where it came from
    await expect(page.getByRole('heading', { level: 1 })).toContainText(`แก้ไขบิล ${receiptNo(bill.orderId)}`);
    await expect(page.getByRole('status').filter({ hasText: `บิลแก้ไขของ ${receiptNo(bill.orderId)}` })).toContainText('เหตุผล: ลืมคิดส่วนลดช่างเล็ก ทดสอบแก้บิล');
    await expect(page.getByRole('listitem').filter({ has: page.locator('div.font-medium').filter({ hasText: new RegExp(`^${PRESET_WASH}$`) }) })).toBeVisible();
    await expect(page.getByRole('listitem').filter({ hasText: 'ตัดผม' }).first()).toBeVisible();

    // --- the bill list: old row points to the new bill, new row is "pending", visible whatever dates are chosen
    await page.goto('/orders');
    await expect(orderRow(page, bill.orderId)).toContainText(`แก้ไขเป็น ${receiptNo(ns.order_id)}`);
    await expect(orderRow(page, bill.orderId).getByRole('button', { name: 'แก้ไขบิล' })).toHaveCount(0);
    await expect(orderRow(page, ns.order_id)).toContainText('บิลแก้ไขค้างจ่าย');
    await page.getByLabel('ตั้งแต่วันที่').fill('2020-01-01');
    await page.getByLabel('ถึงวันที่').fill('2020-01-02');
    await expect(orderRow(page, ns.order_id)).toContainText('บิลแก้ไขค้างจ่าย');
    // today's totals: the old bill is already out, the new one is not paid yet
    expect((await salesToday(db)).net).toBeCloseTo(salesBefore.net - Number(old.net_amount), 2);

    // a second correction of the same bill is refused
    const dup = await manager.post(`/api/orders/${bill.orderId}/correct`, { data: { reason: 'ซ้ำ ทดสอบ' } });
    expect(dup.status()).toBe(400); // the old bill is VOIDED now, so it is no longer a paid bill

    // --- drop the haircut line (price correction), then collect the money again
    await page.goto(`/sessions/${newSessionId}`);
    const cutLine = page.getByRole('listitem').filter({ hasText: 'ตัดผม' }).filter({ has: page.getByRole('button', { name: 'ยกเลิก' }) });
    await cutLine.getByRole('button', { name: 'ยกเลิก' }).click();
    await answerAsk(page, /ยกเลิกรายการ/, 'ไม่ได้ตัดผมจริง ทดสอบ', 'ยกเลิกรายการ');
    await expect(page.getByText('ยกเลิกรายการและคืนสต๊อกแล้ว')).toBeVisible();
    await expect(page.getByRole('button', { name: new RegExp(`^เช็คบิล ${baht(washPrice)}$`) })).toBeVisible();
    expect(await allStock(db)).toEqual(stockAfterBill); // a service with no preset has no stock to give back
    await page.getByRole('button', { name: /^เช็คบิล/ }).click();
    const pay = page.getByRole('dialog', { name: 'เช็คบิล' });
    await expect(pay).toContainText(baht(washPrice));
    await pay.getByRole('button', { name: /^ยืนยันรับเงิน/ }).click();
    await page.waitForURL(/\/receipt\/\d+/);
    await expect(page.getByText(`แก้ไขจากบิล ${receiptNo(bill.orderId)}`)).toBeVisible();

    const done = await order(db, ns.order_id);
    expect(done.status).toBe('COMPLETED');
    expect(Number(done.net_amount)).toBe(washPrice);
    expect(done.corrects_order_id).toBe(bill.orderId);
    expect(String(done.order_date.toISOString().slice(0, 10))).toBe(String(old.order_date.toISOString().slice(0, 10))); // counted on the original day
    expect((await db.query('SELECT status FROM service_sessions WHERE session_id=$1', [newSessionId])).rows[0].status).toBe('COMPLETED');
    expect(await allStock(db)).toEqual(stockAfterBill);

    // --- sales today = old total - old bill + new bill, and the dashboard shows exactly that
    const after = await salesToday(db);
    expect(after.net).toBeCloseTo(salesBefore.net - Number(old.net_amount) + washPrice, 2);
    expect(after.bills).toBe(salesBefore.bills); // one bill out, one in
    await page.goto('/dashboard');
    await expect(page.getByText('ยอดขายวันนี้').locator('xpath=following-sibling::div')).toHaveText(baht(after.net));
    await expect(page.getByText('จำนวนบิลวันนี้').locator('xpath=following-sibling::div')).toHaveText(String(after.bills));
    // the old receipt says who voided it and where it went
    await page.goto(`/receipt/${bill.orderId}`);
    await expect(page.getByText('ยกเลิกแล้ว')).toBeVisible();
    await expect(page.getByText(`แก้ไขเป็นบิล ${receiptNo(ns.order_id)}`)).toBeVisible();
  });

  test('a package-sale bill has no "แก้ไขบิล" button (it cannot be corrected) @UX-06', async ({ page, db, api, guard }) => {
    guard.allow(/status of 400/);
    const manager = await api('manager');
    const customer = await newCustomer(api, { label: 'ขายแพ็กเกจ' });
    const cvId = await sellPackage(manager, db, customer.customerId);
    const { rows: [sale] } = await db.query(`SELECT order_id, session_id, status FROM orders WHERE customer_id=$1`, [customer.customerId]);
    expect(sale.session_id).toBeNull();
    const row = (id) => orderRow(page, id);
    await page.goto('/orders');
    await expect(row(sale.order_id)).toBeVisible();
    await expect(row(sale.order_id).getByRole('button', { name: 'ถอยบิล (คืนเงิน)' })).toBeVisible();
    // brief + docs/CHANGES-2026-12.md ข้อ 25: "บิลขายแพ็กเกจ แก้แบบนี้ไม่ได้" -> the button should not be offered
    await expect(row(sale.order_id).getByRole('button', { name: 'แก้ไขบิล' })).toHaveCount(0);
    expect(cvId).toBeGreaterThan(0);
  });

  test('voiding the bill of a package SALE must take the package away (money refunded, so the customer cannot keep the uses) @BUG-06', async ({ page, db, api }) => {
    const manager = await api('manager');
    const customer = await newCustomer(api, { label: 'ถอยบิลขายแพ็กเกจ' });
    const cvId = await sellPackage(manager, db, customer.customerId);
    const { rows: [sale] } = await db.query(`SELECT order_id, net_amount FROM orders WHERE customer_id=$1`, [customer.customerId]);
    try {
      await page.goto('/orders');
      await orderRow(page, sale.order_id).getByRole('button', { name: 'ถอยบิล (คืนเงิน)' }).click();
      await answerAsk(page, /ถอยบิล \(คืนเงิน\)/, 'ลูกค้าขอคืนแพ็กเกจ ทดสอบ', 'ถอยบิล');
      await expect(page.getByText('ถอยบิลแล้ว')).toBeVisible();
      expect((await order(db, sale.order_id)).status).toBe('VOIDED');
      const { rows: [cv] } = await db.query('SELECT is_active, remaining_treatments FROM customer_vouchers WHERE customer_voucher_id=$1', [cvId]);
      // the sale was refunded, so the package must no longer be usable. A fix that deletes the card (cv undefined) also passes.
      const stillUsable = !!cv && cv.is_active && Number(cv.remaining_treatments) > 0;
      expect(stillUsable, `package still usable after its sale bill was voided: ${JSON.stringify(cv)}`).toBe(false);
    } finally {
      // clean up so the refunded package cannot be spent by a later test (runs even when an assertion above fails)
      await db.query('UPDATE customer_vouchers SET is_active=FALSE WHERE customer_voucher_id=$1', [cvId]);
    }
  });

  test('voiding the sale bill of a package the customer already used is refused with the use count (BUG-06 owner decision)', async ({ db, api }) => {
    const manager = await api('manager');
    const preset = await presetByName(db, PRESET_TREAT);
    await stockUpPreset(manager, db, preset);
    const customer = await newCustomer(api, { label: 'ถอยบิลขายแพ็กเกจที่ใช้แล้ว' });
    const cvId = await sellPackage(manager, db, customer.customerId);
    const { rows: [sale] } = await db.query(`SELECT order_id FROM orders WHERE customer_id=$1 AND session_id IS NULL`, [customer.customerId]);
    try {
      await makeBill(manager, db, { customerId: customer.customerId, lines: [{ preset: preset.preset_id }, { service: SVC_HAIRCUT }], voucherId: cvId });
      const res = await manager.post(`/api/orders/${sale.order_id}/void`, { data: { reason: 'ทดสอบถอยบิลขายหลังใช้แล้ว' } });
      expect(res.status()).toBe(409);
      const body = await res.json();
      expect(body.error?.message ?? body.message ?? JSON.stringify(body)).toContain('ลูกค้าใช้แพ็กเกจนี้ไปแล้ว 1 ครั้ง ถอยบิลขายไม่ได้');
      expect((await order(db, sale.order_id)).status).toBe('COMPLETED');
      expect(await uses(db, cvId)).toBe(4);
    } finally {
      await db.query('UPDATE customer_vouchers SET is_active=FALSE WHERE customer_voucher_id=$1', [cvId]);
    }
  });
});

test.describe('plain staff cannot void or correct bills @staff', () => {
  test.use({ role: 'staff' });
  test('staff sees today\'s bills but no void / correct buttons, and the API says 403', async ({ page, db, api }) => {
    const manager = await api('manager');
    const customer = await newCustomer(api, { label: 'พนักงานดูบิล' });
    const bill = await makeBill(manager, db, { customerId: customer.customerId, lines: [{ service: SVC_HAIRCUT }] });
    await page.goto('/orders');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('บิลวันนี้');
    await expect(orderRow(page, bill.orderId)).toBeVisible();
    await expect(page.getByRole('button', { name: /ถอยบิล|แก้ไขบิล/ })).toHaveCount(0);
    await expect(page.getByLabel('ตั้งแต่วันที่')).toHaveCount(0); // no history browsing for staff
    const staff = await api('staff');
    expect((await staff.post(`/api/orders/${bill.orderId}/void`, { data: { reason: 'ลองถอยบิล' } })).status()).toBe(403);
    expect((await staff.post(`/api/orders/${bill.orderId}/correct`, { data: { reason: 'ลองแก้บิล' } })).status()).toBe(403);
    expect((await order(db, bill.orderId)).status).toBe('COMPLETED');
    await manager.post(`/api/orders/${bill.orderId}/void`, { data: { reason: 'เก็บกวาด ทดสอบ' } });
  });
});
