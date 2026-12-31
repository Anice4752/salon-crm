// Front desk (staff web, role "nan"): walk-in customers, table clashes, stock limits and cancelling a session.
import { test, expect } from '../../fixtures.mjs';
import { uniquePhone } from '../../lib/accounts.mjs';
import { bangkokNow, bangkokToday } from '../../lib/dates.mjs';
import {
  NAME_PREFIX, cleanSession, ensurePreset, ensureProduct, ensureStock, newCustomer, openTableFromUi, pageAs, pickFreeTable,
  presetButton, qtyText, r2, reapTestSessions, roleCtx, setStock, stockOf,
} from './helpers.mjs';

const ZERO_PRODUCT = 'ทดสอบหน้าร้าน สินค้าหมดสต๊อก';
const ZERO_PRESET = '[E2E] Preset สต๊อกหมด';
const WASH = 'สระไดร์';
const card = (page, table) => page.getByRole('button', { name: new RegExp(`^${table}(?!\\d)`) });

async function cancelSessionInUi(page, reason = 'ลูกค้าเปลี่ยนใจ') {
  await page.getByRole('button', { name: 'ยกเลิก Session' }).click();
  const d = page.getByRole('dialog', { name: 'ยกเลิก Session นี้?' });
  await d.getByRole('textbox').fill(reason);
  await d.getByRole('button', { name: 'ยกเลิก Session', exact: true }).click();
  await page.waitForURL(/\/tables$/);
}

test.describe('front desk: walk-ins and table rules @staff', () => {
  test.use({ role: 'staff' }); // nan
  const opened = []; // sessions to clean up whatever happens
  test.afterAll(async ({ playwright }) => {
    if (!opened.length) return;
    const manager = await roleCtx(playwright, 'manager');
    for (const id of opened) await cleanSession(manager, id);
    await manager.dispose();
  });
  test.beforeEach(async ({ api, db }) => { await reapTestSessions(await api('manager'), db); });

  test('a new customer typed into the customer box can be seated at once; an existing phone leads back to the existing customer', async ({ page, db, api, guard }) => {
    guard.allow(/status of 409/); // the duplicate-phone attempt below is answered 409 on purpose
    const table = await pickFreeTable(db);
    const other = await pickFreeTable(db, { avoid: [table] });
    const phone = uniquePhone();
    const name = `${NAME_PREFIX} วอล์คอิน ${phone.slice(-4)}`;

    await page.goto('/tables');
    await card(page, table).click();
    const dialog = page.getByRole('dialog', { name: `โต๊ะ ${table}` });
    await expect(dialog.getByRole('button', { name: 'เปิด Session บริการ' })).toBeDisabled();
    await expect(dialog.getByText('ค้นหาแล้วแตะชื่อลูกค้าในรายการก่อน')).toBeVisible(); // says why
    await dialog.getByRole('textbox', { name: 'ค้นหาลูกค้า' }).fill(phone);
    await expect(dialog.getByText(`ไม่พบลูกค้า “${phone}”`)).toBeVisible();
    await dialog.getByRole('button', { name: '+ ลูกค้าใหม่' }).click();
    await expect(dialog.getByText('ลงทะเบียนลูกค้าใหม่')).toBeVisible();
    await expect(dialog.getByRole('textbox', { name: 'เบอร์โทร' })).toHaveValue(phone); // the typed number is carried over
    await dialog.getByRole('textbox', { name: 'ชื่อ-นามสกุล' }).fill(name);
    await dialog.getByRole('textbox', { name: 'ประวัติแพ้สารเคมี' }).fill('แพ้ PPD (ทดสอบหน้าร้าน)');
    await dialog.getByRole('button', { name: 'บันทึก', exact: true }).click();
    await expect(dialog.getByText(name)).toBeVisible();
    await expect(dialog.getByRole('alert')).toContainText('แพ้ PPD (ทดสอบหน้าร้าน)'); // allergy shown before seating
    const { rows: [c] } = await db.query('SELECT customer_id, customer_name, allergies FROM customers WHERE phone=$1', [phone]);
    expect(c).toMatchObject({ customer_name: name, allergies: 'แพ้ PPD (ทดสอบหน้าร้าน)' });

    await dialog.getByRole('button', { name: 'เปิด Session บริการ' }).click();
    await page.waitForURL(/\/sessions\/\d+/);
    const sessionId = Number(page.url().match(/\/sessions\/(\d+)/)[1]);
    opened.push(sessionId);
    await expect(page.getByRole('heading', { level: 1 })).toContainText(name);
    await expect(page.getByRole('alert').filter({ hasText: 'ประวัติแพ้สารเคมี' })).toContainText('แพ้ PPD (ทดสอบหน้าร้าน)');
    await expect(page.getByText('ยังไม่มีรายการ').first()).toBeVisible();
    await expect(page.getByRole('button', { name: /^เช็คบิล/ })).toBeDisabled(); // nothing to charge yet

    // the table card shows who sits there, with the allergy tag
    await page.getByRole('link', { name: '← กลับหน้าโต๊ะ' }).click();
    await expect(card(page, table)).toContainText(name);
    await expect(card(page, table)).toContainText('แพ้สาร');
    await expect(card(page, table)).toContainText('กำลังบริการ');

    // typing the same phone again as a "new customer" must not create a duplicate
    await card(page, other).click();
    const d2 = page.getByRole('dialog', { name: `โต๊ะ ${other}` });
    await d2.getByRole('textbox', { name: 'ค้นหาลูกค้า' }).fill(`${NAME_PREFIX}ไม่มีชื่อนี้`);
    await expect(d2.getByText(/ไม่พบลูกค้า/)).toBeVisible();
    await d2.getByRole('button', { name: '+ ลูกค้าใหม่' }).click();
    await d2.getByRole('textbox', { name: 'เบอร์โทร' }).fill(phone);
    await d2.getByRole('textbox', { name: 'ชื่อ-นามสกุล' }).fill('ชื่อซ้ำ');
    await d2.getByRole('button', { name: 'บันทึก', exact: true }).click();
    await expect(d2.getByText('เบอร์นี้มีในระบบแล้ว')).toBeVisible();
    await expect(d2.getByRole('button', { name: new RegExp(name) })).toBeVisible(); // the existing customer is offered
    expect((await db.query('SELECT count(*)::int AS n FROM customers WHERE phone=$1', [phone])).rows[0].n).toBe(1);
    await page.keyboard.press('Escape');
    await expect(d2).toBeHidden();

    // nothing was ordered: staff can cancel the empty session, the table is free again
    await page.goto(`/sessions/${sessionId}`);
    await cancelSessionInUi(page);
    const { rows: [s] } = await db.query('SELECT status FROM service_sessions WHERE session_id=$1', [sessionId]);
    expect(s.status).toBe('CANCELLED');
    const { rows: [o] } = await db.query('SELECT status FROM orders WHERE session_id=$1', [sessionId]);
    expect(o.status).toBe('CANCELLED');
    await expect(card(page, table)).toContainText('ว่าง');
  });

  test('opening a table that has another customer\'s appointment in 30 minutes warns, but still opens', async ({ page, db, api }) => {
    const staff = await api('staff');
    const table = await pickFreeTable(db);
    const walkIn = await newCustomer(api, { label: 'วอล์คอินใกล้นัด' });
    const booked = await newCustomer(api, { label: 'เจ้าของนัด' });
    // set-up straight in the database: the shop may be closed at the moment this runs, and the API refuses times outside opening hours
    const soon = new Date(bangkokNow().getTime() + 30 * 60_000);
    const iso = soon.toISOString();
    const hhmm = iso.slice(11, 16);
    const { rows: [appt] } = await db.query(
      `INSERT INTO appointments (customer_id, service_id, appointment_time, status, table_number) VALUES ($1, 4, $2, 'CONFIRMED', $3) RETURNING appointment_id`,
      [booked.customerId, `${iso.slice(0, 10)} ${hhmm}:00`, table]);
    try {
      await page.goto('/tables');
      if (iso.slice(0, 10) === bangkokToday()) {
        for (const text of [booked.name, `จองไว้ ${hhmm} น.`]) await expect(card(page, table)).toContainText(text);
      }
      await card(page, table).click();
      const dialog = page.getByRole('dialog', { name: `โต๊ะ ${table}` });
      if (iso.slice(0, 10) === bangkokToday()) await expect(dialog.getByRole('note')).toContainText(`โต๊ะนี้มีนัด ${hhmm} ${booked.name}`);
      await dialog.getByRole('textbox', { name: 'ค้นหาลูกค้า' }).fill(walkIn.phone);
      await dialog.getByRole('button', { name: new RegExp(walkIn.phone) }).click();
      await dialog.getByRole('button', { name: 'เปิด Session บริการ' }).click();
      await page.waitForURL(/\/sessions\/\d+/);
      const sessionId = Number(page.url().match(/\/sessions\/(\d+)/)[1]);
      opened.push(sessionId);
      await expect(page.getByText(`โต๊ะ ${table} มีนัดของ ${booked.name} เวลา ${hhmm}`)).toBeVisible(); // the warning toast
      // the walk-in did not take over somebody else's appointment
      const { rows: [s] } = await db.query('SELECT appointment_id, status FROM service_sessions WHERE session_id=$1', [sessionId]);
      expect(s).toEqual({ appointment_id: null, status: 'OPEN' });
      const { rows: [a] } = await db.query('SELECT status FROM appointments WHERE appointment_id=$1', [appt.appointment_id]);
      expect(a.status).toBe('CONFIRMED');
      await cancelSessionInUi(page);
    } finally {
      await staff.patch(`/api/appointments/${appt.appointment_id}`, { data: { status: 'CANCELLED' } });
    }
  });

  test('a preset that needs a product with no stock is refused up front and nothing goes negative', async ({ page, db, api, guard }) => {
    guard.allow(/status of 409/); // the stock refusals below are 409 on purpose
    const manager = await api('manager');
    const staff = await api('staff');
    const admin = await api('admin');
    const zeroId = await ensureProduct(admin, db, { name: ZERO_PRODUCT, price: 100, min: 2 });
    expect(await stockOf(db, zeroId)).toBe(0);
    await ensureStock(staff, db, 3, 100);
    const { rows: [shampoo] } = await db.query('SELECT product_id, product_name, unit FROM products WHERE product_id=3');
    const presetId = await ensurePreset(admin, db, { name: ZERO_PRESET, serviceId: 8, items: [{ product_id: zeroId, quantity_used: 1 }, { product_id: shampoo.product_id, quantity_used: 5 }] });
    const shampooBefore = await stockOf(db, shampoo.product_id);

    const table = await pickFreeTable(db);
    const cust = await newCustomer(api, { label: 'สต๊อกหมด' });
    const sessionId = await openTableFromUi(page, { table, customerPhone: cust.phone });
    opened.push(sessionId);

    // 1) the preset is shown as blocked before staff can press anything
    const btn = presetButton(page, ZERO_PRESET);
    await expect(btn).toBeDisabled();
    await expect(btn).toContainText('⛔ สต๊อกไม่พอ');
    const check = await (await staff.get(`/api/presets/${presetId}/check`)).json();
    expect(check.can_apply).toBe(false);
    expect(check.items.find((i) => i.product_id === zeroId)).toMatchObject({ status: 'ERROR', current_stock: expect.anything() });

    // 2) forcing it through the API is refused as a whole: the other product is untouched, nothing is billed
    const forced = await staff.post(`/api/sessions/${sessionId}/presets`, { data: { preset_id: presetId } });
    expect(forced.status()).toBe(409);
    const body = await forced.json();
    expect(body.error.code).toBe('INSUFFICIENT_STOCK');
    expect(body.error.details.map((d) => d.product_id)).toEqual([zeroId]);
    expect(await stockOf(db, zeroId)).toBe(0);
    expect(await stockOf(db, shampoo.product_id)).toBe(shampooBefore);
    expect((await db.query('SELECT count(*)::int AS n FROM order_details od JOIN orders o USING (order_id) WHERE o.session_id=$1', [sessionId])).rows[0].n).toBe(0);
    expect((await db.query('SELECT count(*)::int AS n FROM inventory_logs WHERE session_id=$1', [sessionId])).rows[0].n).toBe(0);

    // 3) selling the empty retail product from the screen: a clear message, stock stays 0
    await page.reload();
    await page.getByRole('button', { name: '+ ขายสินค้าหน้าร้าน' }).click();
    const sale = page.getByRole('dialog', { name: 'ขายสินค้าหน้าร้าน' });
    const option = sale.getByRole('option', { name: new RegExp(ZERO_PRODUCT) });
    await expect(option).toContainText('คงเหลือ 0 ชิ้น'); // the list already shows there is none
    await sale.getByLabel('สินค้า', { exact: false }).first().selectOption(String(zeroId));
    await sale.getByRole('button', { name: 'เพิ่มในบิล' }).click();
    await expect(sale.getByRole('alert')).toContainText(`สต๊อก ${ZERO_PRODUCT} ไม่เพียงพอ`);
    await expect(sale.getByRole('alert')).toContainText('คงเหลือ 0');
    expect(await stockOf(db, zeroId)).toBe(0);
    await page.keyboard.press('Escape');
    await page.getByRole('button', { name: 'ปิดและทิ้งข้อมูล' }).click(); // a product was chosen, so it asks first

    // 4) the same through the API for a normal product: asking for more than exists is refused, not clamped or negative
    const { rows: [few] } = await db.query(`SELECT product_id, current_stock::float AS s FROM products WHERE product_id=14`);
    const tooMany = await staff.post(`/api/sessions/${sessionId}/products`, { data: { product_id: few.product_id, quantity: Math.floor(few.s) + 1 } });
    expect(tooMany.status()).toBe(409);
    expect(await stockOf(db, few.product_id)).toBe(few.s);

    await cancelSessionInUi(page);
  });

  test('cancelling a session returns everything that was deducted and gives the appointment back to the queue', async ({ page, db, api, browser, _guardStore }, testInfo) => {
    test.setTimeout(120_000); // two browsers, ~25 UI/DB steps
    const staff = await api('staff');
    const manager = await api('manager');
    const { rows: [wash] } = await db.query(`SELECT preset_id FROM presets WHERE preset_name=$1`, [WASH]);
    const { rows: items } = await db.query(
      `SELECT pi.product_id, pi.quantity_used::float AS q, pr.product_name, pr.unit FROM preset_items pi JOIN products pr USING (product_id) WHERE pi.preset_id=$1 ORDER BY pi.product_id`, [wash.preset_id]);
    for (const i of items) await ensureStock(staff, db, i.product_id, 60);
    const before = Object.fromEntries(await Promise.all(items.map(async (i) => [i.product_id, await stockOf(db, i.product_id)])));

    const table = await pickFreeTable(db);
    const cust = await newCustomer(api, { label: 'ยกเลิกคืนสต๊อก' });
    // a confirmed appointment within 2 hours: opening the table from the Tables page links it automatically
    const { rows: [appt] } = await db.query(
      `INSERT INTO appointments (customer_id, service_id, appointment_time, status)
       VALUES ($1, 8, LEAST(LOCALTIMESTAMP + INTERVAL '1 hour', CURRENT_DATE + TIME '23:59'), 'CONFIRMED') RETURNING appointment_id`, [cust.customerId]);
    try {
      const sessionId = await openTableFromUi(page, { table, customerPhone: cust.phone });
      opened.push(sessionId);
      expect((await db.query('SELECT status FROM appointments WHERE appointment_id=$1', [appt.appointment_id])).rows[0].status).toBe('IN_SERVICE');

      await presetButton(page, WASH).click();
      await page.getByRole('dialog', { name: `ยืนยัน ${WASH}` }).getByRole('button', { name: 'ยืนยันและตัดสต๊อก' }).click();
      await expect(page.getByRole('listitem').filter({ hasText: new RegExp(`^${WASH}`) })).toBeVisible();
      for (const i of items) expect(await stockOf(db, i.product_id)).toBe(r2(before[i.product_id] - i.q));

      // with a line on the bill the "ยกเลิก Session" button is gone (the server would refuse: a manager must remove lines first)
      await expect(page.getByRole('button', { name: 'ยกเลิก Session' })).toHaveCount(0);
      const refused = await staff.post(`/api/sessions/${sessionId}/cancel`, { data: { reason: 'ลองยกเลิก' } });
      expect(refused.status()).toBe(400);
      expect((await refused.json()).error.message).toContain('Manager');

      const { page: mp, context } = await pageAs(browser, testInfo, _guardStore, 'manager');
      await mp.goto(`/sessions/${sessionId}`);
      await mp.getByRole('listitem').filter({ hasText: new RegExp(`^${WASH}`) }).getByRole('button', { name: 'ยกเลิก' }).click();
      const ask = mp.getByRole('dialog', { name: `ยกเลิกรายการ ${WASH}` });
      await ask.getByRole('textbox').fill('ลูกค้าไม่ทำแล้ว');
      await ask.getByRole('button', { name: 'ยกเลิกรายการ', exact: true }).click();
      await expect(mp.getByText('ยกเลิกรายการและคืนสต๊อกแล้ว')).toBeVisible();
      await context.close();

      await page.reload();
      await expect(page.getByText('ยังไม่มีรายการ').first()).toBeVisible();
      await cancelSessionInUi(page);

      for (const i of items) {
        expect(await stockOf(db, i.product_id), `${i.product_name} back to where it was`).toBe(before[i.product_id]);
        const { rows: l } = await db.query('SELECT transaction_type, quantity::float AS q FROM inventory_logs WHERE session_id=$1 AND product_id=$2 ORDER BY log_id', [sessionId, i.product_id]);
        expect(l.map((x) => [x.transaction_type, x.q])).toEqual([['USAGE', -i.q], ['RETURN', i.q]]);
      }
      expect((await db.query('SELECT status FROM service_sessions WHERE session_id=$1', [sessionId])).rows[0].status).toBe('CANCELLED');
      expect((await db.query('SELECT status FROM appointments WHERE appointment_id=$1', [appt.appointment_id])).rows[0].status).toBe('CONFIRMED'); // back in the queue
      await expect(card(page, table)).toContainText('ว่าง');
    } finally {
      await manager.patch(`/api/appointments/${appt.appointment_id}`, { data: { status: 'CANCELLED' } });
    }
  });

  test('staff who picked the wrong preset is told why they cannot undo it and who can @UX-02', async ({ page, db, api }) => {
    const staff = await api('staff');
    const { rows: [wash] } = await db.query(`SELECT preset_id FROM presets WHERE preset_name=$1`, [WASH]);
    const { rows: items } = await db.query('SELECT product_id FROM preset_items WHERE preset_id=$1', [wash.preset_id]);
    for (const i of items) await ensureStock(staff, db, i.product_id, 60);
    const table = await pickFreeTable(db);
    const cust = await newCustomer(api, { label: 'ไม่มีปุ่มยกเลิก' });
    const sessionId = await openTableFromUi(page, { table, customerPhone: cust.phone });
    opened.push(sessionId);
    const applied = await staff.post(`/api/sessions/${sessionId}/presets`, { data: { preset_id: wash.preset_id } });
    expect(applied.status()).toBe(201);
    await page.reload();
    await expect(page.getByRole('listitem').filter({ hasText: new RegExp(`^${WASH}`) })).toBeVisible();
    // there is no cancel button for the line or the session (by design: manager only) ...
    await expect(page.getByRole('button', { name: /ยกเลิก/ })).toHaveCount(0);
    // ... so the screen should say what to do instead of leaving a dead end
    await expect(page.getByRole('main').getByText(/Manager|ผู้จัดการ/)).toBeVisible();
  });

  test('the same table cannot be opened twice from two tabs, nor the same customer at two tables', async ({ page, db, api, guard }) => {
    guard.allow(/status of 409/); // both refusals below are 409 on purpose
    const first = await newCustomer(api, { label: 'แท็บแรก' });
    const second = await newCustomer(api, { label: 'แท็บสอง' });
    const table = await pickFreeTable(db);
    const spare = await pickFreeTable(db, { avoid: [table] });

    // tab 2 loads the table list while the table is still free and keeps the box open
    const tab2 = await page.context().newPage();
    await tab2.goto('/tables');
    await card(tab2, table).click();
    const box2 = tab2.getByRole('dialog', { name: `โต๊ะ ${table}` });
    await box2.getByRole('textbox', { name: 'ค้นหาลูกค้า' }).fill(second.phone);
    await box2.getByRole('button', { name: new RegExp(second.phone) }).click();

    // tab 1 opens the table first
    const sessionId = await openTableFromUi(page, { table, customerPhone: first.phone });
    opened.push(sessionId);

    // tab 2 (stale) presses "open": refused with a clear message, no second session
    await box2.getByRole('button', { name: 'เปิด Session บริการ' }).click();
    await expect(box2.getByRole('alert')).toContainText('โต๊ะนี้กำลังให้บริการอยู่');
    const { rows: open } = await db.query(`SELECT customer_id FROM service_sessions WHERE table_number=$1 AND status='OPEN'`, [table]);
    expect(open).toEqual([{ customer_id: first.customerId }]);
    // closing a box with a picked customer asks first
    await box2.getByRole('button', { name: 'ปิด', exact: true }).click();
    const ask = tab2.getByRole('dialog', { name: 'ปิดโดยไม่บันทึก?' });
    await expect(ask).toBeVisible();
    await ask.getByRole('button', { name: 'ปิดและทิ้งข้อมูล' }).click();
    await expect(box2).toBeHidden();

    // the same customer at another table: refused too
    await card(tab2, spare).click();
    const box3 = tab2.getByRole('dialog', { name: `โต๊ะ ${spare}` });
    await box3.getByRole('textbox', { name: 'ค้นหาลูกค้า' }).fill(first.phone);
    await box3.getByRole('button', { name: new RegExp(first.phone) }).click();
    await box3.getByRole('button', { name: 'เปิด Session บริการ' }).click();
    await expect(box3.getByRole('alert')).toContainText(`ลูกค้ามี Session เปิดอยู่ที่โต๊ะ ${table}`);
    expect((await db.query(`SELECT count(*)::int AS n FROM service_sessions WHERE table_number=$1 AND status='OPEN'`, [spare])).rows[0].n).toBe(0);
    await tab2.close();
  });
});
