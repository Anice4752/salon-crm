// Front desk (staff web, role "nan"): a booked customer walks in -> appointment queue -> table -> session ->
// presets / formula / retail product / services -> checkout with promotion + package -> receipt.
// Money and stock are checked against the database and against POST /api/sessions/:id/quote.
import { test, expect } from '../../fixtures.mjs';
import {
  PNG_1X1, baht, bookToday, customerCtx, ensurePreset, ensureProduct, ensureStock, newCustomer,
  pageAs, pickFreeTable, presetButton, qtyText, quote, r2, reapTestSessions, roleCtx, cleanSession, setStock, stockOf,
} from './helpers.mjs';

const RETAIL = 'ทดสอบหน้าร้าน สินค้าขายปลีก';
const PRESET_A = 'Preset A — ทำสีแฟชั่น';
const PRESET_TREAT = 'ทรีทเม้นท์บำรุง';
const PRESET_WASH = 'สระไดร์';
const PACKAGE = 'แพ็กเกจทรีทเม้นท์ 5 ครั้ง';
const PROMO = 'ลด 10% ต้อนรับลูกค้าใหม่';
const SVC_HAIRCUT = 4; // ตัดผม + สระไดร์ (the booked service, no preset)
const SVC_TREAT = 5;   // ทรีทเม้นท์บำรุง (package service)

const S = {}; // state shared by the serial tests below

async function presetOf(db, name) {
  const { rows: [p] } = await db.query('SELECT preset_id, service_id FROM presets WHERE preset_name=$1', [name]);
  const { rows: items } = await db.query(
    `SELECT pi.product_id, pi.quantity_used, pr.product_name, pr.unit, pr.current_stock FROM preset_items pi JOIN products pr USING (product_id)
      WHERE pi.preset_id=$1 ORDER BY pi.product_id`, [p.preset_id]);
  return { ...p, items: items.map((i) => ({ ...i, quantity_used: Number(i.quantity_used) })) };
}
const priceOf = async (db, serviceId) => Number((await db.query('SELECT price FROM services WHERE service_id=$1', [serviceId])).rows[0].price);
const lineOf = (page, text) => page.getByRole('listitem').filter({ hasText: text });
async function allStock(db) {
  const { rows } = await db.query('SELECT product_id, current_stock FROM products ORDER BY product_id');
  return Object.fromEntries(rows.map((r) => [r.product_id, Number(r.current_stock)]));
}
async function logs(db, sessionId, productId) {
  const { rows } = await db.query(
    `SELECT transaction_type, quantity::float AS quantity, stock_after::float AS stock_after, note, created_by, preset_id, order_id
       FROM inventory_logs WHERE session_id=$1 AND product_id=$2 ORDER BY log_id`, [sessionId, productId]);
  return rows;
}

test.describe('front desk: appointment to bill @staff', () => {
  test.use({ role: 'staff' }); // nan
  test.describe.configure({ mode: 'serial' });

  test.afterAll(async ({ playwright, db }) => {
    if (!S.sessionId) return;
    const manager = await roleCtx(playwright, 'manager');
    await cleanSession(manager, S.sessionId); // no-op when the session was paid
    await manager.dispose();
  });

  test('a customer booking waits in the queue; staff confirms it and starts service at the booked table', async ({ page, db, api, playwright, _guardStore }) => {
    const staff = await api('staff');
    const manager = await api('manager');
    const admin = await api('admin');
    await reapTestSessions(manager, db);

    // --- set-up (what the shop would already have): products, presets, a customer with allergy + a treatment package
    S.retailId = await ensureProduct(admin, db, { name: RETAIL, price: 250, min: 4 });
    await setStock(manager, db, S.retailId, 5); // 5 -> sells 1 -> 4 = threshold: raises a WARNING
    S.presetA = await presetOf(db, PRESET_A);
    S.presetTreat = await presetOf(db, PRESET_TREAT);
    S.presetWash = await presetOf(db, PRESET_WASH);
    for (const p of [S.presetA, S.presetTreat, S.presetWash]) for (const i of p.items) await ensureStock(staff, db, i.product_id, 60); // seed data leaves some of them at 0

    S.table = await pickFreeTable(db);
    S.customer = await newCustomer(api, { label: `เส้นทางบิล ${Date.now().toString().slice(-4)}`, allergy: true });
    const { rows: [v] } = await db.query('SELECT voucher_id, uses, validity_months FROM vouchers WHERE voucher_name=$1', [PACKAGE]);
    const sold = await staff.post(`/api/customers/${S.customer.customerId}/vouchers`, { data: { voucher_id: v.voucher_id, payment_method: 'CASH' } });
    expect(sold.status(), await sold.text()).toBe(201);
    S.cvId = (await sold.json()).customer_voucher_id;
    S.package = v;

    const cust = await customerCtx(playwright, _guardStore, S.customer.session);
    const booked = await bookToday({ db, cust, staff, customer: S.customer, serviceId: SVC_HAIRCUT, minutes: 45, table: S.table });
    await cust.dispose();
    S.apptId = booked.appointmentId;
    const { rows: [bookedRow] } = await db.query('SELECT status FROM appointments WHERE appointment_id=$1', [S.apptId]);
    expect(bookedRow.status).toBe(booked.via === 'customer' ? 'PENDING' : 'CONFIRMED');

    // --- the queue page
    await page.goto('/appointments');
    await expect(page.getByRole('heading', { name: 'คิวนัดหมาย', level: 1 })).toBeVisible();
    const row = page.getByRole('row').filter({ hasText: S.customer.phone });
    await expect(row).toBeVisible();
    await expect(row).toContainText(S.customer.name);
    await expect(row).toContainText('แพ้สาร');            // allergy tag on the queue
    await expect(row).toContainText('ตัดผม + สระไดร์');   // booked service
    const { rows: [tb] } = await db.query('SELECT display_name FROM salon_tables WHERE table_number=$1', [S.table]);
    await expect(row).toContainText(`โต๊ะ ${tb.display_name || S.table}`);
    if (booked.via === 'customer') {
      await expect(row).toContainText('รอยืนยัน');
      await row.getByRole('button', { name: 'ยืนยัน', exact: true }).click();
      await expect(row).toContainText('ยืนยันแล้ว');
      const { rows: [c] } = await db.query('SELECT status FROM appointments WHERE appointment_id=$1', [S.apptId]);
      expect(c.status).toBe('CONFIRMED');
    } else {
      await expect(row).toContainText('ยืนยันแล้ว');
    }

    // --- "เริ่มบริการ": the dialog proposes the booked table; confirming opens the session on it
    await row.getByRole('button', { name: 'เริ่มบริการ' }).click();
    const dialog = page.getByRole('dialog', { name: `เริ่มบริการ: ${S.customer.name}` });
    await expect(dialog.getByRole('combobox')).toHaveValue(S.table);
    await dialog.getByRole('button', { name: 'เปิด Session' }).click();
    await page.waitForURL(/\/sessions\/\d+/);
    S.sessionId = Number(page.url().match(/\/sessions\/(\d+)/)[1]);

    const { rows: [s] } = await db.query('SELECT table_number, customer_id, appointment_id, status, staff_id FROM service_sessions WHERE session_id=$1', [S.sessionId]);
    expect(s).toMatchObject({ table_number: S.table, customer_id: S.customer.customerId, appointment_id: S.apptId, status: 'OPEN' });
    const { rows: [a] } = await db.query('SELECT status FROM appointments WHERE appointment_id=$1', [S.apptId]);
    expect(a.status).toBe('IN_SERVICE');
    const { rows: [nan] } = await db.query(`SELECT s.staff_id, s.staff_name FROM staff s JOIN staff_credentials c USING (staff_id) WHERE c.username='nan'`);
    S.nan = nan;
    expect(s.staff_id).toBe(nan.staff_id);
  });

  test('the session shows the booked service and the allergy banner; presets deduct exactly the preset quantities', async ({ page, db }) => {
    await page.goto(`/sessions/${S.sessionId}`);
    const h1 = page.getByRole('heading', { level: 1 });
    await expect(h1).toContainText(`โต๊ะ ${S.table}`);
    await expect(h1).toContainText(S.customer.name);
    await expect(page.getByText('ลูกค้าจอง: ตัดผม + สระไดร์')).toBeVisible();
    await expect(page.getByText('ยังไม่มี Preset ของบริการนี้')).toBeVisible();
    const banner = page.getByRole('alert').filter({ hasText: 'ประวัติแพ้สารเคมี' });
    await expect(banner).toContainText('แพ้น้ำยายืดผม');

    const sessionId = S.sessionId;
    for (const [preset, price] of [[S.presetA, await priceOf(db, 1)], [S.presetTreat, await priceOf(db, SVC_TREAT)]]) {
      const name = preset === S.presetA ? PRESET_A : PRESET_TREAT;
      const before = Object.fromEntries(preset.items.map((i) => [i.product_id, null]));
      for (const i of preset.items) before[i.product_id] = await stockOf(db, i.product_id);

      await presetButton(page, name).click();
      const dialog = page.getByRole('dialog', { name: `ยืนยัน ${name}` });
      // the confirm box shows, before anything is deducted, what will be used and what is left afterwards
      for (const i of preset.items) {
        const row = dialog.getByRole('row').filter({ hasText: i.product_name });
        await expect(row).toContainText(qtyText(i.quantity_used, i.unit));
        await expect(row).toContainText(qtyText(r2(before[i.product_id] - i.quantity_used), i.unit));
        expect(await stockOf(db, i.product_id)).toBe(before[i.product_id]); // not deducted yet
      }
      await dialog.getByRole('button', { name: 'ยืนยันและตัดสต๊อก' }).click();
      await expect(page.getByText(`ตัดสต๊อก ${preset.items.length} รายการเรียบร้อย`)).toBeVisible();
      await expect(dialog).toBeHidden();
      await expect(lineOf(page, name).first()).toContainText(baht(price));

      for (const i of preset.items) {
        expect(await stockOf(db, i.product_id), `${i.product_name} stock after ${name}`).toBe(r2(before[i.product_id] - i.quantity_used));
        const l = (await logs(db, sessionId, i.product_id)).filter((x) => x.preset_id === preset.preset_id);
        expect(l, `${i.product_name} log rows for ${name}`).toHaveLength(1);
        expect(l[0]).toMatchObject({ transaction_type: 'USAGE', quantity: -i.quantity_used, stock_after: r2(before[i.product_id] - i.quantity_used), created_by: S.nan.staff_id });
      }
    }
    // the history editor of each preset carries the formula that was deducted
    await expect(page.getByText(/^Preset A — ทำสีแฟชั่น: ครีมสีผม 10(\.00)? ml/)).toBeVisible();
  });

  test('formula edit moves stock by the difference only, the bill total does not change; Before/After photos save', async ({ page, db }) => {
    const [p1, p2, p3, p4] = S.presetA.items;
    S.formulaStart = { [p1.product_id]: await stockOf(db, p1.product_id), [p2.product_id]: await stockOf(db, p2.product_id), [p3.product_id]: await stockOf(db, p3.product_id), [p4.product_id]: await stockOf(db, p4.product_id) };
    const totalBefore = Number((await db.query('SELECT total_amount FROM orders WHERE session_id=$1', [S.sessionId])).rows[0].total_amount);

    await page.goto(`/sessions/${S.sessionId}`);
    await lineOf(page, PRESET_A).first().getByRole('button', { name: 'แก้ไขสูตร' }).click();
    const dialog = page.getByRole('dialog', { name: `แก้ไขสูตร: ${PRESET_A}` });
    await expect(dialog).toBeVisible();
    // nothing changed yet -> save is disabled and says so
    await expect(dialog.getByRole('button', { name: 'ยังไม่มีการเปลี่ยนแปลง' })).toBeDisabled();
    await dialog.getByRole('spinbutton', { name: `จำนวน ${p1.product_name} (${p1.unit})` }).fill('12');   // 10 -> 12 : 2 more
    await dialog.getByRole('button', { name: `เอา ${p2.product_name} ออก` }).click();                      // 15 given back
    await expect(dialog).toContainText(`เอาออก: ${p2.product_name} (คืน ${qtyText(p2.quantity_used, p2.unit)})`);
    await dialog.getByRole('button', { name: 'บันทึกสูตร' }).click();
    await expect(page.getByText('แก้สูตรแล้ว (ยอดบิลไม่เปลี่ยน)')).toBeVisible();
    await expect(dialog).toBeHidden();

    expect(await stockOf(db, p1.product_id)).toBe(r2(S.formulaStart[p1.product_id] - 2));
    expect(await stockOf(db, p2.product_id)).toBe(r2(S.formulaStart[p2.product_id] + p2.quantity_used));
    expect(await stockOf(db, p3.product_id)).toBe(S.formulaStart[p3.product_id]);
    expect(await stockOf(db, p4.product_id)).toBe(S.formulaStart[p4.product_id]);
    const l1 = (await logs(db, S.sessionId, p1.product_id)).filter((x) => /แก้สูตร/.test(x.note));
    expect(l1).toHaveLength(1);
    expect(l1[0]).toMatchObject({ transaction_type: 'USAGE', quantity: -2 });
    const l2 = (await logs(db, S.sessionId, p2.product_id)).filter((x) => /แก้สูตร/.test(x.note));
    expect(l2).toHaveLength(1);
    expect(l2[0]).toMatchObject({ transaction_type: 'RETURN', quantity: p2.quantity_used });
    const { rows: usages } = await db.query(
      `SELECT u.product_id, u.quantity_used::float AS q FROM service_chemical_usages u JOIN service_history h USING (history_id)
        JOIN order_details od ON od.order_detail_id = h.order_detail_id WHERE h.session_id=$1 AND od.preset_id=$2 ORDER BY u.product_id`, [S.sessionId, S.presetA.preset_id]);
    expect(usages).toEqual([{ product_id: p1.product_id, q: 12 }, { product_id: p3.product_id, q: p3.quantity_used }, { product_id: p4.product_id, q: p4.quantity_used }]);
    const { rows: [aud] } = await db.query(`SELECT count(*)::int AS n FROM audit_logs WHERE action='EDIT_FORMULA' AND staff_id=$1 AND acted_at > NOW() - INTERVAL '10 minutes'`, [S.nan.staff_id]);
    expect(aud.n).toBeGreaterThanOrEqual(1);
    expect(Number((await db.query('SELECT total_amount FROM orders WHERE session_id=$1', [S.sessionId])).rows[0].total_amount)).toBe(totalBefore);
    await expect(lineOf(page, PRESET_A).first()).toContainText(`${p1.product_name} 12 ${p1.unit}`);
    await expect(lineOf(page, PRESET_A).first()).not.toContainText(p2.product_name);

    // --- note + Before/After photos on that service's history
    const editor = page.locator('div.rounded-lg.border').filter({ hasText: 'สูตรที่ใช้' }).filter({ hasText: 'Preset A' });
    await expect(editor.getByRole('button', { name: 'บันทึกแล้ว' })).toBeDisabled();
    await editor.getByRole('textbox').fill('ผมแห้ง ปลายแตก ทิ้งไว้ 30 นาที');
    await editor.locator('input[type=file]').nth(0).setInputFiles({ name: 'before.png', mimeType: 'image/png', buffer: PNG_1X1 });
    await editor.locator('input[type=file]').nth(1).setInputFiles({ name: 'after.png', mimeType: 'image/png', buffer: PNG_1X1 });
    await expect(editor.getByText('มีรูป/โน้ตที่ยังไม่บันทึก')).toBeVisible();
    await editor.getByRole('button', { name: 'บันทึกประวัติ' }).click();
    await expect(page.getByText('บันทึกประวัติแล้ว')).toBeVisible();
    await expect(editor.getByRole('button', { name: 'บันทึกแล้ว' })).toBeDisabled();
    const { rows: [h] } = await db.query(
      `SELECT h.hair_condition, h.before_photo_url, h.after_photo_url FROM service_history h JOIN order_details od ON od.order_detail_id = h.order_detail_id
        WHERE h.session_id=$1 AND od.preset_id=$2`, [S.sessionId, S.presetA.preset_id]);
    expect(h.hair_condition).toBe('ผมแห้ง ปลายแตก ทิ้งไว้ 30 นาที');
    expect(h.before_photo_url).toMatch(/^\/api\/photos\/[0-9a-f-]{36}$/);
    expect(h.after_photo_url).toMatch(/^\/api\/photos\/[0-9a-f-]{36}$/);
    const img = editor.getByRole('img', { name: 'รูปก่อนทำ' });
    await expect(img).toBeVisible();
    await expect.poll(() => img.evaluate((el) => el.naturalWidth)).toBeGreaterThan(0); // the stored photo really loads
    await editor.getByRole('button', { name: 'ดูรูปก่อนทำขนาดใหญ่' }).click();
    await expect(page.getByRole('dialog', { name: 'รูปก่อนทำ' }).getByRole('img')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog', { name: 'รูปก่อนทำ' })).toBeHidden();
  });

  test('retail sale, a no-stock service and a removed preset line: stock and logs stay consistent (line removal is a manager action)', async ({ page, db, api, browser, _guardStore }, testInfo) => {
    await page.goto(`/sessions/${S.sessionId}`);
    const prices = { retail: 250, haircut: await priceOf(db, SVC_HAIRCUT), wash: await priceOf(db, S.presetWash.service_id) };

    // --- retail product x1
    const retailBefore = await stockOf(db, S.retailId);
    expect(retailBefore).toBe(5);
    await page.getByRole('button', { name: '+ ขายสินค้าหน้าร้าน' }).click();
    const sale = page.getByRole('dialog', { name: 'ขายสินค้าหน้าร้าน' });
    await expect(sale.getByRole('button', { name: 'เพิ่มในบิล' })).toBeDisabled();
    await expect(sale.getByText('เลือกสินค้าก่อน')).toBeVisible(); // says why
    await sale.getByLabel('สินค้า', { exact: false }).first().selectOption(String(S.retailId));
    await sale.getByRole('button', { name: 'เพิ่มในบิล' }).click();
    await expect(sale).toBeHidden();
    await expect(lineOf(page, RETAIL)).toContainText(baht(prices.retail));
    expect(await stockOf(db, S.retailId)).toBe(4);
    const rl = await logs(db, S.sessionId, S.retailId);
    expect(rl).toHaveLength(1);
    expect(rl[0]).toMatchObject({ transaction_type: 'USAGE', quantity: -1, stock_after: 4, note: 'ขายหน้าร้าน', created_by: S.nan.staff_id });
    // 5 -> 4 crossed the threshold (4): a WARNING alert exists and staff can see it
    const alerts = await (await (await api('staff')).get('/api/alerts?all=1')).json();
    const alert = alerts.find((x) => x.product_id === S.retailId && x.level === 'WARNING' && Number(x.stock_at) === 4);
    expect(alert, 'WARNING alert for the retail product').toBeTruthy();

    // --- "เพิ่มบริการ (ไม่ตัดสต๊อก)": the haircut; no product moves
    const stockBefore = await allStock(db);
    await page.getByRole('button', { name: '+ เพิ่มบริการ (ไม่ตัดสต๊อก)' }).click();
    const svc = page.getByRole('dialog', { name: 'เพิ่มบริการ (ไม่ตัดสต๊อก)' });
    await expect(svc.getByText('ตรงกับที่จอง')).toBeVisible();  // the booked service is offered first
    await svc.getByRole('textbox', { name: 'ค้นหาบริการ' }).fill('ตัดผม');
    await svc.getByRole('button', { name: /ตัดผม \+ สระไดร์/ }).click();
    await expect(svc).toBeHidden();
    await expect(lineOf(page, /^ตัดผม \+ สระไดร์/)).toContainText(baht(prices.haircut));
    expect(await allStock(db)).toEqual(stockBefore);
    const { rows: [noLog] } = await db.query(
      `SELECT count(*)::int AS n FROM inventory_logs l WHERE l.session_id=$1 AND l.created_at > NOW() - INTERVAL '5 seconds' AND l.note LIKE '%ตัดผม%'`, [S.sessionId]);
    expect(noLog.n).toBe(0);

    // --- a wrongly chosen preset (สระไดร์): deducts, then a manager removes the line and the stock comes back
    const wash = S.presetWash;
    const washBefore = Object.fromEntries(await Promise.all(wash.items.map(async (i) => [i.product_id, await stockOf(db, i.product_id)])));
    await presetButton(page, PRESET_WASH).click();
    const confirm = page.getByRole('dialog', { name: `ยืนยัน ${PRESET_WASH}` });
    await confirm.getByRole('button', { name: 'ยืนยันและตัดสต๊อก' }).click();
    await expect(confirm).toBeHidden();
    await expect(lineOf(page, /^สระไดร์/)).toContainText(baht(prices.wash));
    for (const i of wash.items) expect(await stockOf(db, i.product_id)).toBe(r2(washBefore[i.product_id] - i.quantity_used));

    // staff (nan) cannot remove a line: no "ยกเลิก" buttons on lines, no "ยกเลิก Session" button
    await expect(lineOf(page, /^สระไดร์/).getByRole('button', { name: 'ยกเลิก' })).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'ยกเลิก Session' })).toHaveCount(0);

    const { page: mpage, context } = await pageAs(browser, testInfo, _guardStore, 'manager');
    await mpage.goto(`/sessions/${S.sessionId}`);
    await lineOf(mpage, /^สระไดร์/).getByRole('button', { name: 'ยกเลิก' }).click();
    const ask = mpage.getByRole('dialog', { name: `ยกเลิกรายการ ${PRESET_WASH}` });
    await ask.getByRole('textbox').fill('เลือก Preset ผิด');
    await ask.getByRole('button', { name: 'ยกเลิกรายการ', exact: true }).click();
    await expect(mpage.getByText('ยกเลิกรายการและคืนสต๊อกแล้ว')).toBeVisible();
    await context.close();

    for (const i of wash.items) {
      expect(await stockOf(db, i.product_id), `${i.product_name} returned`).toBe(washBefore[i.product_id]);
      const l = (await logs(db, S.sessionId, i.product_id)).filter((x) => x.preset_id === wash.preset_id);
      expect(l.map((x) => [x.transaction_type, x.quantity])).toEqual([['USAGE', -i.quantity_used], ['RETURN', i.quantity_used]]);
      expect(l[1].note).toContain('เลือก Preset ผิด');
    }
    const { rows: [rem] } = await db.query(`SELECT count(*)::int AS n FROM order_details od JOIN orders o USING (order_id) WHERE o.session_id=$1 AND od.preset_id=$2`, [S.sessionId, wash.preset_id]);
    expect(rem.n).toBe(0);
    S.expectedTotal = r2(await priceOf(db, 1) + await priceOf(db, SVC_TREAT) + prices.retail + prices.haircut);
    expect(Number((await db.query('SELECT total_amount FROM orders WHERE session_id=$1', [S.sessionId])).rows[0].total_amount)).toBe(S.expectedTotal);
    await page.reload();
    await expect(page.getByRole('button', { name: `เช็คบิล ${baht(S.expectedTotal)}` })).toBeVisible();
    await expect(page.getByText(/^รวม$/).locator('..')).toContainText(baht(S.expectedTotal));
  });

  test('checkout with the 10% promotion and the treatment package: screen = quote = saved order; PromptPay QR renders', async ({ page, db, api }) => {
    await page.goto(`/sessions/${S.sessionId}`);
    await page.getByRole('button', { name: `เช็คบิล ${baht(S.expectedTotal)}` }).click();
    const dialog = page.getByRole('dialog', { name: 'เช็คบิล' });
    const promoSel = dialog.getByLabel('โปรโมชัน');
    const pkgSel = dialog.getByLabel('แพ็กเกจของลูกค้า (บิลละ 1 แพ็กเกจ)');
    // only promotions that are running now are offered
    await expect(promoSel.locator('option', { hasText: PROMO })).toHaveCount(1); // list loads after the box opens
    const offered = await promoSel.locator('option').allTextContents();
    expect(offered).toEqual(expect.arrayContaining(['ไม่ใช้', PROMO]));
    for (const dead of ['โปรสงกรานต์ (หมดแล้ว)', 'โปรหมดอายุ (SCN)']) expect(offered).not.toContain(dead);
    // the package whose service is on the bill is chosen for staff
    await expect(pkgSel).toHaveValue(String(S.cvId));
    await expect(pkgSel.locator('option:checked')).toContainText(`ทรีทเม้นท์บำรุง · เหลือ ${S.package.uses}/${S.package.uses} ครั้ง`);
    await promoSel.selectOption({ label: PROMO });
    const { rows: [promo] } = await db.query('SELECT promo_id, discount_value FROM promotions WHERE promo_name=$1', [PROMO]);

    // expected money, worked out here from the line prices: price - promotion - package
    const { rows: lines } = await db.query(`SELECT item_type, service_id, subtotal::float AS subtotal, unit_price::float AS unit_price FROM order_details od JOIN orders o USING (order_id) WHERE o.session_id=$1`, [S.sessionId]);
    expect(lines).toHaveLength(4);
    const total = r2(lines.reduce((s, l) => s + l.subtotal, 0));
    const promoAmt = r2(total * Number(promo.discount_value) / 100);
    const treatUnit = Math.max(...lines.filter((l) => l.service_id === SVC_TREAT).map((l) => l.unit_price));
    const pkgAmt = r2(Math.min(treatUnit, total - promoAmt));
    const net = r2(total - promoAmt - pkgAmt);
    S.money = { total, promoAmt, pkgAmt, net, promoId: promo.promo_id };
    expect(total).toBe(S.expectedTotal);

    const q = await quote(await api('staff'), S.sessionId, { voucherId: S.cvId, promoId: promo.promo_id });
    expect({ total: Number(q.total), promo: Number(q.promo_discount), pkg: Number(q.voucher_amount), net: Number(q.net), discount: Number(q.discount) })
      .toEqual({ total, promo: promoAmt, pkg: pkgAmt, net, discount: r2(promoAmt + pkgAmt) });

    const summary = dialog.locator('dl');
    await expect(summary).toContainText(`ราคารวม${baht(total)}`);
    await expect(summary.getByText(/^โปรโมชัน/).locator('..')).toContainText(baht(promoAmt));
    await expect(summary.getByText(/^แพ็กเกจ \(ใช้ 1 ครั้ง\)/).locator('..')).toContainText(baht(pkgAmt));
    await expect(summary.getByText(/^ยอดชำระ/).locator('..')).toContainText(baht(net));

    await dialog.getByRole('button', { name: 'PromptPay QR' }).click();
    const qr = dialog.getByRole('img', { name: 'PromptPay QR' });
    await expect(qr).toBeVisible();
    await expect.poll(() => qr.evaluate((el) => el.complete && el.naturalWidth)).toBeGreaterThan(0);
    expect(await qr.getAttribute('src')).toBe(q.promptpay.dataUrl); // the QR is for exactly this net amount
    await expect(dialog).toContainText(`สแกนจ่าย ${baht(net)}`);
    // PromptPay: the system cannot know the money arrived, so staff confirms (no payment is made here)
    await dialog.getByRole('button', { name: `ยืนยันรับเงิน ${baht(net)}` }).click();
    await page.waitForURL(/\/receipt\/\d+/);
    S.orderId = Number(page.url().match(/\/receipt\/(\d+)/)[1]);

    const { rows: [o] } = await db.query(
      `SELECT total_amount::float AS total, discount_amount::float AS discount, net_amount::float AS net, status, payment_method, customer_voucher_id,
              voucher_amount::float AS voucher_amount, voucher_treatments::float AS voucher_treatments, paid_confirmed_by FROM orders WHERE order_id=$1`, [S.orderId]);
    expect(o).toEqual({ total, discount: r2(promoAmt + pkgAmt), net, status: 'COMPLETED', payment_method: 'PROMPTPAY', customer_voucher_id: S.cvId,
      voucher_amount: pkgAmt, voucher_treatments: 1, paid_confirmed_by: S.nan.staff_id });
    const { rows: [op] } = await db.query('SELECT promo_id, discount_amount::float AS d FROM order_promotions WHERE order_id=$1', [S.orderId]);
    expect(op).toEqual({ promo_id: promo.promo_id, d: promoAmt });
  });

  test('receipt lists every line, the discounts and the bill number; package, table and appointment are closed out', async ({ page, db, api }) => {
    await page.goto(`/receipt/${S.orderId}`);
    const receiptNo = `R${String(S.orderId).padStart(6, '0')}`;
    const r = await (await (await api('staff')).get(`/api/orders/${S.orderId}/receipt`)).json();
    expect(r.receipt_no).toBe(receiptNo);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(`ใบเสร็จรับเงิน ${receiptNo}`);
    await expect(page.getByText(r.shop_name, { exact: true })).toBeVisible();
    await expect(page.getByText(`ลูกค้า: ${S.customer.name} · โต๊ะ ${S.table}`)).toBeVisible();
    expect(r.lines).toHaveLength(4);
    const paper = page.locator('div.font-mono');
    for (const l of r.lines) {
      const name = l.preset_name || l.service_name || l.product_name;
      await expect(paper.locator('div.flex').filter({ hasText: name }).first()).toContainText(baht(l.subtotal));
    }
    await expect(paper.locator('div.flex').filter({ hasText: /^รวม/ })).toContainText(baht(S.money.total));
    await expect(paper.locator('div.flex').filter({ hasText: PROMO })).toContainText(`-${baht(S.money.promoAmt)}`);
    await expect(paper.locator('div.flex').filter({ hasText: PACKAGE })).toContainText(`-${baht(S.money.pkgAmt)}`);
    await expect(paper.locator('div.flex').filter({ hasText: /^สุทธิ/ })).toContainText(baht(S.money.net));
    await expect(paper.locator('div.flex').filter({ hasText: /^ชำระโดย/ })).toContainText('PromptPay QR');
    await expect(page.getByText(`แพ็กเกจคงเหลือ: ${S.package.uses - 1}/${S.package.uses} ครั้ง`)).toBeVisible();
    await expect(page.getByText(`รับเงินโดย ${S.nan.staff_name}`)).toBeVisible();

    // package: one use less (and the card still has the rest)
    const { rows: [cv] } = await db.query('SELECT remaining_treatments::float AS r FROM customer_vouchers WHERE customer_voucher_id=$1', [S.cvId]);
    expect(cv.r).toBe(S.package.uses - 1);
    // session closed, appointment done, table free again
    const { rows: [s] } = await db.query('SELECT status, closed_at FROM service_sessions WHERE session_id=$1', [S.sessionId]);
    expect(s.status).toBe('COMPLETED');
    expect(s.closed_at).not.toBeNull();
    const { rows: [a] } = await db.query('SELECT status FROM appointments WHERE appointment_id=$1', [S.apptId]);
    expect(a.status).toBe('DONE');
    const tables = await (await (await api('staff')).get('/api/tables')).json();
    expect(tables.find((t) => t.table_number === S.table)).toMatchObject({ status: 'FREE', session_id: null });
    await page.getByRole('link', { name: '← กลับหน้าโต๊ะ' }).click();
    await expect(page.getByRole('button', { name: new RegExp(`^${S.table}(?!\\d)`) })).toContainText('ว่าง');

    // stock: net effect of everything in this session, per product, equals the sum of its log rows
    const { rows: per } = await db.query(
      `SELECT product_id, sum(quantity)::float AS net, count(*)::int AS n FROM inventory_logs WHERE session_id=$1 GROUP BY product_id ORDER BY product_id`, [S.sessionId]);
    const a1 = S.presetA.items, t1 = S.presetTreat.items;
    const expectNet = {};
    const add = (id, d) => { expectNet[id] = r2((expectNet[id] || 0) + d); };
    for (const i of a1) add(i.product_id, -i.quantity_used);
    add(a1[0].product_id, -2); add(a1[1].product_id, a1[1].quantity_used);       // formula edit
    for (const i of t1) add(i.product_id, -i.quantity_used);
    add(S.retailId, -1);
    // wash preset: deducted then returned -> net 0
    for (const i of S.presetWash.items) add(i.product_id, 0);
    expect(Object.fromEntries(per.map((p) => [p.product_id, r2(p.net)]))).toEqual(expectNet);

    // the bill is in today's list for staff
    await page.goto('/orders');
    const row = page.getByRole('row').filter({ hasText: receiptNo });
    await expect(row).toContainText(S.customer.name);
    await expect(row).toContainText(baht(S.money.net));
    await expect(row).toContainText(S.nan.staff_name);
  });
});
