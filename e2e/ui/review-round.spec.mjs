// Problems the staff / manager / owner reviewers hit while using the staff site (22 Dec 2026).
import { test, expect, dialogSettled } from '../fixtures.mjs';
import { STAFF } from '../lib/accounts.mjs';
import { STAFF_KEY } from '../global-setup.mjs';
import { bookToday, customerCtx } from './frontdesk/helpers.mjs';
import { NAME_PREFIX, PRESET_WASH, SVC_HAIRCUT, baht, cleanSession, makeBill, newCustomer, orderRow, pickFreeTable, presetByName, reapTestSessions, roleCtx, setStock, stockOf, stockUpPreset, upsertProduct } from './manager/helpers.mjs';

const leave = (page) => page.getByRole('dialog', { name: 'ออกโดยไม่บันทึก?' });
const opened = [];
async function openSession(api, db, label) {
  const manager = await api('manager');
  const preset = await presetByName(db, PRESET_WASH);
  await stockUpPreset(manager, db, preset);
  const c = await newCustomer(api, { label });
  const table = await pickFreeTable(db);
  const res = await manager.post('/api/sessions', { data: { table_number: table, customer_id: c.customerId } });
  expect(res.status(), await res.text()).toBe(201);
  const id = (await res.json()).session_id; opened.push(id);
  expect((await manager.post(`/api/sessions/${id}/presets`, { data: { preset_id: preset.preset_id } })).status()).toBe(201);
  return { id, table, manager, ...c };
}
test.afterAll(async ({ playwright }) => {
  if (!opened.length) return;
  const m = await roleCtx(playwright, 'manager');
  for (const id of opened.splice(0)) await cleanSession(m, id);
  await m.dispose();
});

test.describe('review round (front desk) @staff', () => {
  test.use({ role: 'staff' });
  test.beforeEach(async ({ api, db }) => { await reapTestSessions(await api('manager'), db); });

  test('B1 unsaved notes: links and header buttons ask first; "keep" keeps the text, "leave" goes where you pressed', async ({ page, api, db }) => {
    const s = await openSession(api, db, 'โน้ตค้าง');
    await page.goto(`/sessions/${s.id}`);
    const note = page.getByLabel('สภาพเส้นผม / โน้ตการทำ').first();
    await note.fill('ผมแห้งมาก');
    await page.getByRole('link', { name: '← กลับหน้าโต๊ะ' }).click();
    await leave(page).getByRole('button', { name: 'กลับไปบันทึก' }).click();
    await expect(note).toHaveValue('ผมแห้งมาก');
    await expect(page).toHaveURL(new RegExp(`/sessions/${s.id}$`));
    await page.getByRole('button', { name: /^แจ้งเตือน/ }).click();
    await leave(page).getByRole('button', { name: 'ออกและทิ้งข้อมูล' }).click();
    await expect(page).toHaveURL(/\/alerts$/);
    await expect(page.getByRole('dialog')).toHaveCount(0);
    // nothing typed = no question
    await page.goto(`/sessions/${s.id}`);
    await page.getByRole('link', { name: '← กลับหน้าโต๊ะ' }).click();
    await expect(page).toHaveURL(/\/tables$/);
  });

  test('B1 pressing checkout saves the note first', async ({ page, api, db }) => {
    const s = await openSession(api, db, 'โน้ตก่อนจ่าย');
    await page.goto(`/sessions/${s.id}`);
    await page.getByLabel('สภาพเส้นผม / โน้ตการทำ').first().fill('จดก่อนเช็คบิล');
    await page.getByRole('button', { name: /^เช็คบิล/ }).click();
    const bill = page.getByRole('dialog', { name: 'เช็คบิล' });
    await expect(bill).toBeVisible();
    expect((await db.query('SELECT hair_condition FROM service_history WHERE session_id=$1', [s.id])).rows[0].hair_condition).toBe('จดก่อนเช็คบิล');
    await bill.getByRole('button', { name: /^ยืนยันรับเงิน/ }).click();
    await expect(page).toHaveURL(/\/receipt\/\d+$/);
  });

  test('B1 if the note cannot be saved, checkout does not open and the note stays', async ({ page, api, db, guard }) => {
    guard.allow(/status of 500|\/customers\/history\//);
    const s = await openSession(api, db, 'บันทึกไม่ได้');
    await page.goto(`/sessions/${s.id}`);
    await page.route('**/api/customers/history/*', (r) => r.fulfill({ status: 500, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: '{"error":{"message":"บันทึกไม่ได้ ทดสอบ"}}' }));
    const note = page.getByLabel('สภาพเส้นผม / โน้ตการทำ').first();
    await note.fill('ต้องไม่หาย');
    await page.getByRole('button', { name: /^เช็คบิล/ }).click();
    await expect(page.getByText('บันทึกไม่ได้ ทดสอบ')).toBeVisible();
    await expect(page.getByRole('dialog', { name: 'เช็คบิล' })).toHaveCount(0);
    await expect(note).toHaveValue('ต้องไม่หาย');
  });

  test('B1 a half-typed new customer on the customers page is not lost to a menu tap', async ({ page }) => {
    await page.goto('/customers');
    await page.getByRole('button', { name: /ลูกค้าใหม่/ }).click();
    await page.getByLabel('ชื่อ-นามสกุล').fill('ยังไม่บันทึก');
    await page.getByRole('link', { name: 'QR ลงทะเบียน' }).first().click();
    await leave(page).getByRole('button', { name: 'กลับไปบันทึก' }).click();
    await expect(page.getByLabel('ชื่อ-นามสกุล')).toHaveValue('ยังไม่บันทึก');
  });

  test('B3 login expired with unsaved notes: another person signing in goes to the tables page with no "leave site?" question', async ({ page, api, db, guard }) => {
    guard.allow(/status of 401/);
    const s = await openSession(api, db, 'เปลี่ยนคน');
    const asked = []; page.on('dialog', (d) => { asked.push(d.type()); d.dismiss().catch(() => {}); });
    await page.goto(`/sessions/${s.id}`);
    await page.getByLabel('สภาพเส้นผม / โน้ตการทำ').first().click();
    await page.keyboard.type('ของคนเดิม'); // real typing: browsers only ask after real input
    await page.evaluate((k) => { const a = JSON.parse(localStorage.getItem(k)); localStorage.setItem(k, JSON.stringify({ ...a, accessToken: 'x.y.z', refreshToken: 'revoked-refresh-token-value' })); }, STAFF_KEY);
    await page.getByRole('button', { name: 'บันทึกประวัติ' }).click();
    const box = page.getByRole('dialog', { name: 'หมดเวลาเข้าสู่ระบบ' });
    await box.getByLabel('ชื่อผู้ใช้').fill(STAFF.staff2.username);
    await box.getByLabel('รหัสผ่าน').fill(STAFF.staff2.password);
    await box.getByRole('button', { name: 'เข้าสู่ระบบและทำต่อ' }).click();
    await expect(page).toHaveURL(/\/tables$/);
    await expect(page.getByRole('dialog')).toHaveCount(0);
    expect(asked).toEqual([]);
  });

  test('B2 receiving stock: a negative amount cannot be saved', async ({ page }) => {
    await page.goto('/stock');
    await page.getByRole('button', { name: 'รับเข้า/ปรับ' }).first().click();
    const d = page.getByRole('dialog');
    await d.getByLabel(/^จำนวน/).fill('-1'); await d.getByLabel(/^เหตุผล/).fill('ทดสอบ');
    await expect(d.getByRole('button', { name: 'บันทึก' })).toBeDisabled();
    await expect(d.getByText('จำนวนต้องมากกว่า 0')).toBeVisible();
    await d.getByLabel(/^จำนวน/).fill('1');
    await expect(d.getByRole('button', { name: 'บันทึก' })).toBeEnabled();
  });

  test('B4 selling a package by PromptPay shows the QR for its price', async ({ page, api, db }) => {
    const c = await newCustomer(api, { label: 'พร้อมเพย์แพ็กเกจ' });
    const { rows: [v] } = await db.query('SELECT voucher_id, price FROM vouchers WHERE is_active AND service_id IS NOT NULL AND price > 0 ORDER BY 1 LIMIT 1');
    await page.goto(`/customers/${c.customerId}`);
    await page.getByRole('button', { name: 'ขายแพ็กเกจ' }).click();
    const d = page.getByRole('dialog', { name: 'ขายแพ็กเกจ' });
    await d.getByLabel('แพ็กเกจ').selectOption(String(v.voucher_id));
    await expect(d.getByAltText('PromptPay QR')).toHaveCount(0);
    await d.getByLabel('ชำระโดย').selectOption('PROMPTPAY');
    await expect(d.getByAltText('PromptPay QR')).toBeVisible();
    await expect(d.getByText(`สแกนจ่าย ${baht(v.price)}`)).toBeVisible();
  });

  test('B7 B9 opening a reserved table says who it is kept for; the login page skips itself when signed in', async ({ page, api, db }) => {
    const table = await pickFreeTable(db); const staff = await api('staff');
    expect((await staff.put(`/api/tables/${table}/reserve`, { data: { is_reserved: true, reserved_note: 'คุณนิด 18:00' } })).status()).toBe(200);
    try {
      await page.goto('/login');
      await expect(page).toHaveURL(/\/tables$/);
      await page.getByRole('button', { name: /คุณนิด 18:00/ }).click();
      await expect(page.getByRole('dialog').getByRole('note').filter({ hasText: 'โต๊ะนี้จองไว้: คุณนิด 18:00' })).toBeVisible();
    } finally { await staff.put(`/api/tables/${table}/reserve`, { data: { is_reserved: false } }); }
  });
});

test.describe('birthday promotion @staff', () => {
  test.use({ role: 'staff' });
  test('warns when it is not the customer\'s birth month or the birthday is unknown, but never blocks', async ({ page, api, db }) => {
    const s = await openSession(api, db, 'โปรวันเกิด');
    const checkout = async (dobSql) => {
      await db.query(`UPDATE customers SET dob=${dobSql} WHERE customer_id=$1`, [s.customerId]);
      await page.goto(`/sessions/${s.id}`);
      await page.getByRole('button', { name: /^เช็คบิล/ }).click();
      const d = page.getByRole('dialog', { name: 'เช็คบิล' });
      await expect(d.getByRole('note')).toHaveCount(0); // nothing before a promotion is chosen
      await d.getByLabel('โปรโมชัน').selectOption({ label: 'วันเกิดลด 15%' });
      await expect(d.getByRole('button', { name: /^ยืนยันรับเงิน/ })).toBeEnabled();
      return d;
    };
    await expect((await checkout("(CURRENT_DATE - INTERVAL '30 years 2 months')::date")).getByRole('note')).toContainText('ไม่ใช่เดือนนี้');
    await expect((await checkout('NULL')).getByRole('note')).toContainText('ยังไม่มีวันเกิดของลูกค้า');
    const d = await checkout("(CURRENT_DATE - INTERVAL '30 years')::date");
    await expect(d.getByRole('note')).toHaveCount(0);
  });
});

test.describe('review round (queue page) @staff', () => {
  test.use({ role: 'staff' });
  test('table buttons pressed before the table list has loaded still offer every table', async ({ page, api, db, playwright, _guardStore }) => {
    const staff = await api('staff');
    const c = await newCustomer(api, { label: 'กดเร็ว' });
    const table = await pickFreeTable(db);
    const cust = await customerCtx(playwright, _guardStore, c.session);
    const { appointmentId: id } = await bookToday({ db, cust, staff, customer: c, serviceId: SVC_HAIRCUT, minutes: 45, table });
    await cust.dispose();
    try {
      await page.route('**/api/tables', async (r) => { await new Promise((ok) => setTimeout(ok, 1500)); await r.continue(); }); // slow internet
      await page.goto('/appointments');
      const row = page.getByRole('row').filter({ hasText: c.name });
      await row.getByRole('button', { name: 'โต๊ะ', exact: true }).click();
      const change = page.getByRole('dialog', { name: /^โต๊ะของนัด/ });
      await expect(change.getByRole('combobox')).toHaveValue(table); // was "no table": saving would have cleared the booked table
      await change.getByRole('button', { name: 'ยกเลิก', exact: true }).click();
      await dialogSettled(page);
      await page.reload();
      await row.getByRole('button', { name: 'เริ่มบริการ' }).click();
      await expect(page.getByRole('dialog', { name: /^เริ่มบริการ/ }).getByRole('combobox')).toHaveValue(table);
      await expect(page.getByText('ไม่มีโต๊ะว่างตอนนี้')).toHaveCount(0);
    } finally {
      await page.unrouteAll({ behavior: 'ignoreErrors' });
      await staff.patch(`/api/appointments/${id}`, { data: { status: 'CANCELLED' } });
    }
  });
});

test.describe('review round (manager) @staff', () => {
  test.use({ role: 'manager' });

  test('cancelling a retail product line, or refunding a paid bill, puts the product back in stock', async ({ page, api, db }) => {
    const id = await upsertProduct(await api('admin'), await api('manager'), db, { name: `${NAME_PREFIX} แชมพูรีวิว`, barcode: 'E2E-RV-1', unit: 'ขวด', price: 100, min: 0, stock: 6 });
    const pid = id?.product_id ?? id ?? (await db.query(`SELECT product_id FROM products WHERE barcode='E2E-RV-1'`)).rows[0].product_id;
    await setStock(await api('manager'), db, pid, 6);
    const s = await openSession(api, db, 'ยกเลิกสินค้า');
    expect((await s.manager.post(`/api/sessions/${s.id}/products`, { data: { product_id: pid, quantity: 1 } })).status()).toBe(201);
    await page.goto(`/sessions/${s.id}`);
    await page.locator('li').filter({ hasText: 'แชมพูรีวิว' }).getByRole('button', { name: 'ยกเลิก' }).click();
    const ask = page.getByRole('dialog', { name: /^ยกเลิกรายการ/ });
    await expect(ask).toContainText('สินค้า 1 ชิ้นจะกลับเข้าสต๊อกทันที');
    await ask.getByRole('textbox').fill('ลูกค้าไม่เอา');
    await ask.getByRole('button', { name: 'ยกเลิกรายการ', exact: true }).click();
    await expect(page.getByText('ยกเลิกรายการและคืนสต๊อกแล้ว')).toBeVisible();
    expect(await stockOf(db, pid)).toBe(6);

    const c = await newCustomer(api, { label: 'คืนสินค้า' });
    const bill = await makeBill(await api('manager'), db, { customerId: c.customerId, lines: [{ product: pid, quantity: 2 }] });
    expect(await stockOf(db, pid)).toBe(4);
    await page.goto('/orders');
    await orderRow(page, bill.orderId).getByRole('button', { name: 'ถอยบิล (คืนเงิน)' }).click();
    const refund = page.getByRole('dialog', { name: /^ถอยบิล/ });
    await expect(refund).toContainText('สินค้าหน้าร้านในบิลจะกลับเข้าสต๊อก');
    await refund.getByRole('textbox').fill('ลูกค้าคืนของ');
    await refund.getByRole('button', { name: 'ถอยบิล', exact: true }).click();
    await expect(page.getByText('สินค้าหน้าร้านกลับเข้าสต๊อกแล้ว')).toBeVisible();
    expect(await stockOf(db, pid)).toBe(6);
  });

  test('B3 correcting a bill keeps its promotion and payment method', async ({ page, api, db }) => {
    const manager = await api('manager');
    const { rows: [promo] } = await db.query(`SELECT promo_id, promo_name FROM promotions WHERE discount_type='PERCENT' AND min_spend <= 100 AND NOW() BETWEEN start_date AND end_date ORDER BY 1 LIMIT 1`);
    expect(promo, 'a running promotion in the seed').toBeTruthy();
    const c = await newCustomer(api, { label: 'แก้บิลโปร' });
    const bill = await makeBill(manager, db, { customerId: c.customerId, lines: [{ service: SVC_HAIRCUT }], promoId: promo.promo_id, method: 'TRANSFER' });
    const net = (await db.query('SELECT net_amount FROM orders WHERE order_id=$1', [bill.orderId])).rows[0].net_amount;
    await page.goto('/orders');
    await orderRow(page, bill.orderId).getByRole('button', { name: 'แก้ไขบิล' }).click();
    const ask = page.getByRole('dialog', { name: /^แก้ไขบิล/ });
    await ask.getByRole('textbox').fill('ทดสอบแก้ไข'); await ask.locator('button[type=submit]').click();
    await page.waitForURL(/\/sessions\/\d+$/);
    await page.getByRole('button', { name: /^เช็คบิล/ }).click();
    const d = page.getByRole('dialog', { name: 'เช็คบิล' });
    await expect(d.getByLabel('โปรโมชัน')).toHaveValue(String(promo.promo_id));
    await d.getByRole('button', { name: new RegExp(`^ยืนยันรับเงิน.*${baht(net).replace(/[฿.]/g, '\\$&')}`) }).click();
    await page.waitForURL(/\/receipt\/\d+$/);
    const { rows: [fixed] } = await db.query('SELECT net_amount, payment_method FROM orders WHERE corrects_order_id=$1', [bill.orderId]);
    expect(fixed).toEqual({ net_amount: net, payment_method: 'TRANSFER' });
  });

  test('B4 clearing or reversing the dates explains itself and shows no old numbers', async ({ page }) => {
    for (const path of ['/reports', '/inventory-logs', '/orders']) {
      await page.goto(path);
      const to = page.getByLabel('ถึงวันที่'); const day = await to.inputValue();
      await expect(page.getByText('กำลังโหลด')).toHaveCount(0);
      await to.fill('');
      await expect(page.getByText('เลือกวันที่เริ่มและวันที่สิ้นสุดให้ครบก่อน'), path).toBeVisible();
      await expect(page.locator('tbody tr'), path).toHaveCount(0);
      await to.fill('2020-01-01');
      await expect(page.getByText('วันที่เริ่มอยู่หลังวันที่สิ้นสุด'), path).toBeVisible();
      await to.fill(day);
      await expect(page.getByText('วันที่เริ่มอยู่หลังวันที่สิ้นสุด'), path).toHaveCount(0);
    }
  });

  test('B5 an error from one promotion form does not show in the next one', async ({ page, guard }) => {
    guard.allow(/status of 400/);
    await page.goto('/promotions');
    await page.getByRole('button', { name: '+ สร้างโปรโมชัน' }).click();
    const d = page.getByRole('dialog', { name: /โปรโมชัน$/ });
    await d.getByRole('button', { name: 'บันทึก' }).click();
    await expect(d.getByRole('alert')).toBeVisible();
    await d.getByRole('button', { name: 'ปิด' }).click();
    await page.getByRole('button', { name: 'แก้ไข' }).first().click();
    await expect(page.getByRole('dialog', { name: 'แก้ไขโปรโมชัน' }).getByRole('alert')).toHaveCount(0);
  });
});

test.describe('review round (owner) @staff', () => {
  test.use({ role: 'admin' });
  test('B2 a table with a customer cannot be switched off', async ({ page, api, db, guard }) => {
    guard.allow(/status of 409/);
    const s = await openSession(api, db, 'ปิดโต๊ะ');
    await page.goto('/admin/tables');
    await page.getByRole('button', { name: `ปิดใช้งานโต๊ะ ${s.table}`, exact: true }).click();
    await page.getByRole('dialog').getByRole('button', { name: /ปิดใช้งาน/ }).click();
    await expect(page.getByRole('alert').filter({ hasText: 'โต๊ะนี้มีลูกค้าอยู่' })).toBeVisible();
    expect((await db.query('SELECT is_active FROM salon_tables WHERE table_number=$1', [s.table])).rows[0].is_active).toBe(true);
  });
});
