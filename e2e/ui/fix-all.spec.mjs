// 31 Dec 2026 round (docs/FULL-TEST-2026-12-31.md): the parts of A1–B12 that live on the staff web screens.
import { test, expect } from '../fixtures.mjs';
import { apiRegister, customerApi, freeSlot } from '../lib/customer.mjs';
import { API_URL } from '../playwright.config.mjs';
import { baht, cleanSession, ensureProduct, ensureStock, newCustomer, openTableFromUi, pageAs, pickFreeTable, presetByName, PRESET_WASH, roleCtx, stockUpPreset, SVC_HAIRCUT } from './manager/helpers.mjs';

const WASH = 8;
const local = (s) => `${s.date}T${s.time}:00`;
const staffId = async (db, username) => (await db.query('SELECT staff_id FROM staff_credentials WHERE username=$1', [username])).rows[0].staff_id;
const pickInTable = async (page, table, phone) => {
  await page.goto('/tables');
  await page.getByRole('button', { name: new RegExp(`^${table}(?!\\d)`) }).click();
  const box = page.getByRole('dialog', { name: `โต๊ะ ${table}` });
  await box.getByRole('textbox', { name: 'ค้นหาลูกค้า' }).fill(phone);
  await box.getByRole('button', { name: new RegExp(phone) }).click();
  return box;
};

test.describe('fix-all: shop computer logged in as admin @staff', () => {
  test.use({ role: 'admin' });
  const open = [];
  test.afterEach(async ({ playwright }) => { const m = await roleCtx(playwright, 'manager'); for (const id of open.splice(0)) await cleanSession(m, id); await m.dispose(); });

  test('A2: admin must choose the stylist; the work is credited to that stylist and can be moved per line', async ({ page, db, api }) => {
    const c = await newCustomer(api, { label: 'เครดิตช่าง' });
    const nan = await staffId(db, 'nan'), boss = await staffId(db, 'boss');
    const table = await pickFreeTable(db);
    const box = await pickInTable(page, table, c.phone);
    const start = box.getByRole('button', { name: 'เปิด Session บริการ' });
    await expect(start).toBeDisabled();
    await expect(box.getByText('เลือกช่างผู้รับผิดชอบก่อน')).toBeVisible();
    await box.getByLabel('ช่างผู้รับผิดชอบ').selectOption(String(nan));
    await start.click();
    await page.waitForURL(/\/sessions\/\d+/);
    const id = Number(page.url().match(/(\d+)$/)[1]); open.push(id);

    await page.getByRole('button', { name: '+ เพิ่มบริการ (ไม่ตัดสต๊อก)' }).click();
    const add = page.getByRole('dialog', { name: 'เพิ่มบริการ (ไม่ตัดสต๊อก)' });
    await expect(add.getByLabel('ช่างที่ทำ')).toHaveValue(String(nan));
    await add.getByRole('button', { name: /^ตัดผม/ }).first().click();
    await expect(add).toBeHidden();
    const line = async () => (await db.query('SELECT od.staff_id FROM order_details od JOIN orders o USING (order_id) WHERE o.session_id=$1', [id])).rows[0].staff_id;
    expect(await line()).toBe(nan);

    await page.getByRole('button', { name: 'เปลี่ยนช่าง', exact: true }).click();
    const ask = page.getByRole('dialog', { name: /^ช่างของ/ });
    await ask.getByLabel('ช่างผู้รับผิดชอบ').selectOption(String(boss));
    await ask.getByRole('button', { name: 'บันทึก' }).click();
    await expect(ask).toBeHidden();
    await expect.poll(line).toBe(boss);
  });

  test('B4: move to another table and stylist, taking the finished work along', async ({ page, db, api }) => {
    const c = await newCustomer(api, { label: 'ย้ายโต๊ะ' });
    const nan = await staffId(db, 'nan'), boss = await staffId(db, 'boss');
    const admin = await api('admin');
    const from = await pickFreeTable(db), to = await pickFreeTable(db, { avoid: [from] });
    const s = await (await admin.post('/api/sessions', { data: { table_number: from, customer_id: c.customerId, staff_id: nan } })).json(); open.push(s.session_id);
    await admin.post(`/api/sessions/${s.session_id}/services`, { data: { service_id: SVC_HAIRCUT } });
    await page.goto(`/sessions/${s.session_id}`);
    await page.getByRole('button', { name: 'ย้ายโต๊ะ / เปลี่ยนช่าง' }).click();
    const box = page.getByRole('dialog', { name: 'ย้ายโต๊ะ / เปลี่ยนช่าง' });
    await expect(box.getByRole('button', { name: 'บันทึก' })).toBeDisabled();
    await box.getByLabel('โต๊ะ').selectOption(to);
    await box.getByLabel('ช่างผู้รับผิดชอบ').selectOption(String(boss));
    await box.getByRole('checkbox').check();
    await box.getByRole('button', { name: 'บันทึก' }).click();
    await expect(page.getByRole('heading', { level: 1 })).toContainText(`โต๊ะ ${to}`);
    const { rows: [r] } = await db.query('SELECT s.table_number, s.staff_id, od.staff_id AS line FROM service_sessions s JOIN orders o ON o.session_id=s.session_id JOIN order_details od ON od.order_id=o.order_id WHERE s.session_id=$1', [s.session_id]);
    expect(r).toEqual({ table_number: to, staff_id: boss, line: boss });
  });

  test('B8: split payment with cash change; the receipt, bill list and report show both parts', async ({ page, db, api }) => {
    const c = await newCustomer(api, { label: 'แบ่งจ่าย' });
    const admin = await api('admin');
    const s = await (await admin.post('/api/sessions', { data: { table_number: await pickFreeTable(db), customer_id: c.customerId, staff_id: await staffId(db, 'nan') } })).json(); open.push(s.session_id);
    await admin.post(`/api/sessions/${s.session_id}/services`, { data: { service_id: SVC_HAIRCUT } });
    const net = Number((await db.query('SELECT price FROM services WHERE service_id=$1', [SVC_HAIRCUT])).rows[0].price);
    await page.goto(`/sessions/${s.session_id}`);
    await page.getByRole('button', { name: /^เช็คบิล/ }).click();
    const box = page.getByRole('dialog', { name: 'เช็คบิล' });
    const pay = box.getByRole('button', { name: /^ยืนยันรับเงิน/ });
    await box.getByLabel(/รับเงินสดมา/).fill('1');
    await expect(pay).toBeDisabled();
    await expect(box.getByText(/รับเงินสดมาไม่พอ/)).toBeVisible();
    await box.getByRole('button', { name: 'แบ่งจ่าย' }).click();
    await expect(pay).toBeDisabled();
    await box.getByLabel('ยอดส่วนแรก (บาท)').fill('100');
    await expect(box.getByTestId('split-rest')).toHaveText(baht(net - 100));
    await expect(box.getByText(`สแกนจ่าย ${baht(net - 100)}`)).toBeVisible();
    await box.getByLabel(/รับเงินสดมา/).fill('500');
    await expect(box.getByTestId('change')).toHaveText(baht(400));
    await pay.click();
    await page.waitForURL(/\/receipt\/\d+/);
    await expect(page.locator('body')).toContainText(`ชำระโดย เงินสด${baht(100)}`);
    await expect(page.locator('body')).toContainText(`ชำระโดย PromptPay QR${baht(net - 100)}`);
    await expect(page.locator('body')).toContainText(`เงินทอน${baht(400)}`);
    await page.goto('/orders');
    await expect(page.locator('tr', { hasText: c.name }).first()).toContainText(`เงินสด ${baht(100)} + PromptPay QR ${baht(net - 100)}`);
  });

  test('B7: a discontinued service, product and promotion leave the pickers and can come back', async ({ page, db, api }) => {
    const admin = await api('admin'), tag = Date.now().toString().slice(-6);
    const svc = await (await admin.post('/api/services', { data: { service_name: `เลิกทำ${tag}`, price: 100, duration_minutes: 30 } })).json();
    await ensureProduct(admin, db, { name: `เลิกใช้${tag}`, price: 50, min: 0 });
    const names = async (path, k) => (await (await admin.get(path)).json()).map((x) => x[k]);
    for (const [path, name, stop, resume, list, key] of [
      ['/admin/services', svc.service_name, 'เลิกทำ', 'กลับมาทำ', '/api/services', 'service_name'],
      ['/admin/products', `เลิกใช้${tag}`, 'เลิกใช้', 'กลับมาใช้', '/api/products', 'product_name'],
    ]) {
      await page.goto(path);
      const row = page.locator('tr', { hasText: name });
      await row.getByRole('button', { name: stop, exact: true }).click();
      await page.getByRole('dialog').getByRole('button', { name: stop, exact: true }).click();
      await expect(row.getByText(`${stop}แล้ว`)).toBeVisible();
      expect(await names(list, key)).not.toContain(name);
      await row.getByRole('button', { name: resume, exact: true }).click();
      await page.getByRole('dialog').getByRole('button', { name: resume, exact: true }).click();
      await expect(row.getByRole('button', { name: stop, exact: true })).toBeVisible();
      expect(await names(list, key)).toContain(name);
    }
  });

  test('A7: closing the account of a stylist with bookings waiting asks first', async ({ page, db, api }) => {
    const admin = await api('admin'), tag = Date.now().toString().slice(-6);
    const st = await (await admin.post('/api/staff', { data: { staff_name: `ช่างลาออก${tag}`, role: 'staff', username: `leave${tag}`, password: 'staff1234' } })).json();
    const c = await newCustomer(api, { label: 'คิวช่างลาออก' });
    const slot = await freeSlot(db, { minutes: 30 });
    expect((await admin.post('/api/appointments', { data: { customer_id: c.customerId, service_ids: [WASH], staff_id: st.staff_id, appointment_time: local(slot) } })).status()).toBe(201);
    await page.goto('/admin/staff');
    await page.locator('tr', { hasText: st.staff_name }).getByRole('button', { name: 'แก้ไข' }).click();
    const box = page.getByRole('dialog', { name: 'แก้ไขพนักงาน' });
    await box.getByRole('checkbox', { name: /เปิดใช้งาน/ }).uncheck();
    await box.getByRole('button', { name: 'บันทึก' }).click();
    const ask = page.getByRole('dialog', { name: /ยังมีงานรออยู่ 1 รายการ/ });
    await expect(ask).toContainText(c.name);
    await ask.getByRole('button', { name: 'ปิดบัญชีเลย' }).click();
    await expect(box).toBeHidden();
    await page.goto(`/appointments?date=${slot.date}`);
    const row = page.locator('tr', { hasText: c.name });
    await expect(row).toContainText('ช่างไม่อยู่แล้ว');
    await row.getByRole('button', { name: 'แก้นัด' }).click();
    const edit = page.getByRole('dialog', { name: /^แก้นัด/ });
    await edit.getByLabel('ช่าง').selectOption('');
    await edit.getByRole('button', { name: 'บันทึกการแก้ไข' }).click();
    await expect(edit).toBeHidden();
    await expect(row).not.toContainText('ช่างไม่อยู่แล้ว');
  });

  test('B9 + A8: the profit tab adds up and the sales tab explains the difference', async ({ page, api }) => {
    const admin = await api('admin');
    const p = await (await admin.get('/api/reports/profit')).json();
    expect(p.profit).toBeCloseTo(p.sales - p.service_cost - p.retail_cost - p.damage_cost - p.commission, 2);
    await page.goto('/reports');
    await page.getByRole('button', { name: 'กำไร' }).click();
    await expect(page.getByRole('region', { name: 'สรุปกำไร' })).toContainText('ค่าคอมมิชชันช่าง');
    await page.getByRole('button', { name: 'ยอดขาย' }).click();
    const sum = page.getByRole('region', { name: 'ยอดสองตารางต่างกันเพราะอะไร' });
    if (await sum.count()) await expect(sum).toContainText('ยอดขายสุทธิ');
  });
});

test.describe('fix-all: bookings and the customer page @staff', () => {
  test.use({ role: 'staff' });

  test('A1: an online booking appears in the alerts and on the bell, and "read" is per person', async ({ page, db, api, playwright, guard }) => {
    const c = await apiRegister(await api('anon'), { name: `ลูกค้าจองเว็บ ${Date.now().toString().slice(-5)}` });
    const own = await customerApi(playwright, API_URL, c.session, { entries: guard.entries });
    const slot = await freeSlot(db, { minutes: 30 });
    const booked = await own.post('/api/me/appointments', { data: { service_ids: [WASH], appointment_time: local(slot) } });
    expect(booked.status(), await booked.text()).toBe(201);
    const { appointment_id: id } = await booked.json();
    await page.goto('/alerts');
    const card = page.locator('.card', { hasText: `จองใหม่: ${c.name}` });
    await expect(card).toContainText(slot.time);
    await expect(page.getByRole('button', { name: /^แจ้งเตือน \d+ รายการ/ })).toBeVisible();
    await page.getByRole('button', { name: 'อ่านทั้งหมดแล้ว' }).click();
    await expect(card.getByText('อ่านแล้ว')).toBeVisible();
    const other = await (await (await api('admin')).get('/api/notifications')).json();
    expect(other.some((n) => n.appointment_id === id)).toBe(true);
    await own.post(`/api/me/appointments/${id}/cancel`);
    await page.reload();
    await expect(page.locator('.card', { hasText: `ลูกค้ายกเลิกนัด: ${c.name}` })).toBeVisible();
    await page.goto(`/appointments?date=${slot.date}`);
    await expect(page.locator('tr', { hasText: c.name })).toContainText('โดย ลูกค้า');
    await own.dispose();
  });

  test('B3 + B6 + B2: book from the customer page with two services and a note, then edit it', async ({ page, db, api }) => {
    const c = await newCustomer(api, { label: 'จองจากหน้าลูกค้า' });
    const slot = await freeSlot(db, { minutes: 90 });
    await page.goto(`/customers/${c.customerId}`);
    await page.getByRole('link', { name: 'จองคิว' }).click();
    const box = page.getByRole('dialog', { name: /^เพิ่มนัด/ });
    await expect(box).toContainText(c.phone);
    await page.keyboard.press('Escape');
    await expect(box).toBeHidden();
    await page.getByLabel('เลือกวันที่').fill(slot.date);
    await page.getByRole('button', { name: '+ เพิ่มนัด' }).click();
    await box.getByRole('textbox', { name: 'ค้นหาลูกค้า' }).fill(c.phone);
    await box.getByRole('button', { name: new RegExp(c.phone) }).click();
    await box.locator('input[type=time]').fill(slot.time);
    await box.getByLabel('บริการ', { exact: false }).first().selectOption(String(SVC_HAIRCUT));
    await box.getByLabel('บริการ', { exact: false }).first().selectOption(String(WASH));
    await expect(box.getByRole('list', { name: 'บริการที่เลือก' }).getByRole('listitem')).toHaveCount(2);
    await box.getByLabel('โน้ตของนัด').fill('ผมยาวมาก');
    await box.getByRole('button', { name: 'บันทึกนัด' }).click();
    await expect(box).toBeHidden();
    const row = page.locator('tr', { hasText: c.name });
    await expect(row).toContainText('ผมยาวมาก');
    const get = async () => (await db.query(`SELECT a.note, a.status, (SELECT count(*)::int FROM appointment_services x WHERE x.appointment_id=a.appointment_id) AS n FROM appointments a WHERE a.customer_id=$1`, [c.customerId])).rows[0];
    expect((await get()).n).toBe(2);
    await row.getByRole('button', { name: 'แก้นัด' }).click();
    const edit = page.getByRole('dialog', { name: /^แก้นัด/ });
    await expect(edit.getByRole('button', { name: 'บันทึกการแก้ไข' })).toBeDisabled();
    await edit.getByLabel('โน้ตของนัด').fill('เปลี่ยนโน้ต');
    await edit.getByRole('button', { name: /^เอา .+ ออก$/ }).last().click();
    await edit.getByRole('button', { name: 'บันทึกการแก้ไข' }).click();
    await expect(edit).toBeHidden();
    expect(await get()).toMatchObject({ note: 'เปลี่ยนโน้ต', n: 1 });
    await page.goto(`/customers/${c.customerId}`);
    await expect(page.getByRole('heading', { name: 'นัดที่รออยู่' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'บิลล่าสุด' })).toHaveCount(0); // พนักงานไม่เห็นบิลย้อนหลัง
  });

  test('B3: "open a table" from the customer page has the customer already chosen; Back needs one press', async ({ page, api, db, playwright }) => {
    const c = await newCustomer(api, { label: 'เปิดโต๊ะจากหน้าลูกค้า' });
    const table = await pickFreeTable(db);
    await page.goto(`/customers/${c.customerId}`);
    await page.getByRole('link', { name: 'เปิดโต๊ะ' }).click();
    await expect(page.getByRole('status').filter({ hasText: 'แตะโต๊ะที่ว่าง' })).toContainText(c.name);
    await page.getByRole('button', { name: new RegExp(`^${table}(?!\\d)`) }).click();
    const box = page.getByRole('dialog', { name: `โต๊ะ ${table}` });
    await expect(box).toContainText(c.phone);
    await page.goBack();
    await expect(box).toBeHidden();
    await page.getByRole('button', { name: new RegExp(`^${table}(?!\\d)`) }).click();
    await box.getByRole('button', { name: 'เปิด Session บริการ' }).click();
    await page.waitForURL(/\/sessions\/\d+/);
    const m = await roleCtx(playwright, 'manager'); await cleanSession(m, Number(page.url().match(/(\d+)$/)[1])); await m.dispose();
  });

  test('A4: the table page shows every booked service, the note and the photo consent', async ({ page, db, api, playwright }) => {
    const c = await newCustomer(api, { label: 'เห็นที่จอง' });
    const nan = await staffId(db, 'nan'), manager = await api('manager');
    const { rows: [a] } = await db.query(`INSERT INTO appointments (customer_id, service_id, staff_id, appointment_time, status, note) VALUES ($1,$2,$3,LOCALTIMESTAMP,'CONFIRMED','แพ้กลิ่นแรง') RETURNING appointment_id`, [c.customerId, SVC_HAIRCUT, nan]);
    await db.query('INSERT INTO appointment_services (appointment_id, service_id) VALUES ($1,$2),($1,$3)', [a.appointment_id, SVC_HAIRCUT, WASH]);
    await db.query(`UPDATE customers SET media_consent='none' WHERE customer_id=$1`, [c.customerId]);
    const res = await manager.post('/api/sessions', { data: { table_number: await pickFreeTable(db), customer_id: c.customerId, appointment_id: a.appointment_id, staff_id: nan } });
    expect(res.status(), await res.text()).toBe(201);
    const { session_id: id } = await res.json();
    await page.goto(`/sessions/${id}`);
    const booked = page.getByRole('status').filter({ hasText: 'ลูกค้าจอง' });
    await expect(booked).toContainText('ตัดผม'); await expect(booked).toContainText('สระไดร์'); await expect(booked).toContainText('แพ้กลิ่นแรง');
    await expect(page.getByText('ไม่อนุญาตให้ลงรูป')).toBeVisible();
    const m = await roleCtx(playwright, 'manager'); await cleanSession(m, id); await m.dispose();
  });

  test('B11: another device adds a line and saves a note; this screen follows without losing typed text', async ({ page, browser, db, api, _guardStore }, testInfo) => {
    const c = await newCustomer(api, { label: 'สองเครื่อง' });
    const manager = await api('manager');
    const wash = await presetByName(db, PRESET_WASH); await stockUpPreset(manager, db, wash);
    const id = await openTableFromUi(page, { table: await pickFreeTable(db), customerPhone: c.phone });
    const add = await manager.post(`/api/sessions/${id}/presets`, { data: { preset_id: wash.preset_id } });
    expect(add.status(), await add.text()).toBe(201);
    const note = page.getByLabel(/^สภาพเส้นผม/);
    await expect(note).toBeVisible({ timeout: 15000 });
    const phone = await pageAs(browser, testInfo, _guardStore, 'staff2');
    await phone.page.goto(`/sessions/${id}`);
    await phone.page.getByLabel(/^สภาพเส้นผม/).fill('ผมแห้ง');
    await phone.page.getByRole('button', { name: 'บันทึกประวัติ' }).click();
    await expect(phone.page.getByRole('button', { name: 'บันทึกแล้ว' })).toBeVisible();
    await expect(note).toHaveValue('ผมแห้ง', { timeout: 15000 });
    await expect(page.getByRole('button', { name: 'บันทึกแล้ว' })).toBeDisabled();
    await note.fill('ฉันกำลังพิมพ์');
    await phone.page.getByLabel(/^สภาพเส้นผม/).fill('ผมแห้งมาก');
    await phone.page.getByRole('button', { name: 'บันทึกประวัติ' }).click();
    await expect(page.getByText(/อีกเครื่องเพิ่งบันทึกโน้ตนี้เป็น “ผมแห้งมาก”/)).toBeVisible({ timeout: 15000 });
    await expect(note).toHaveValue('ฉันกำลังพิมพ์');
    await phone.context.close();
    await cleanSession(manager, id);
  });
});

test.describe('fix-all: own password @staff', () => {
  test('B5: change it, keep working here, other devices are signed out', async ({ page, api, request }) => {
    const admin = await api('admin'), username = `pw${Date.now().toString().slice(-7)}`;
    expect((await admin.post('/api/staff', { data: { staff_name: 'ช่างเปลี่ยนรหัส', role: 'staff', username, password: 'staff1234' } })).status()).toBe(201);
    const other = await (await request.post(`${API_URL}/api/auth/staff/login`, { data: { username, password: 'staff1234' } })).json();
    await page.goto('/login');
    await page.getByLabel('ชื่อผู้ใช้').fill(username);
    await page.getByLabel('รหัสผ่าน', { exact: true }).fill('staff1234');
    await page.getByRole('button', { name: 'เข้าสู่ระบบ' }).click();
    await page.waitForURL(/\/tables/);
    const menu = page.getByRole('button', { name: 'เมนู', exact: true });
    if (await menu.isVisible()) await menu.click();
    await page.getByRole('button', { name: 'เปลี่ยนรหัสผ่าน' }).click();
    const box = page.getByRole('dialog', { name: 'เปลี่ยนรหัสผ่านของฉัน' });
    await box.getByLabel('รหัสผ่านเดิม').fill('staff1234');
    await box.getByLabel('รหัสผ่านใหม่ (อย่างน้อย 8 ตัว)').fill('newpass99');
    await box.getByLabel('รหัสผ่านใหม่อีกครั้ง').fill('newpass99');
    await box.getByRole('button', { name: 'เปลี่ยนรหัสผ่าน' }).click();
    await expect(box).toBeHidden();
    await page.reload();
    await expect(page.getByRole('heading', { name: 'สถานะโต๊ะ' })).toBeVisible();
    expect((await request.post(`${API_URL}/api/auth/refresh`, { data: { refreshToken: other.refreshToken } })).status()).toBe(401);
    expect((await request.post(`${API_URL}/api/auth/staff/login`, { data: { username, password: 'newpass99' } })).status()).toBe(200);
  });
});
