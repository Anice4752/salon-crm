// เว็บพนักงานเมื่อคนใช้กดซ้ำ เปิดค้าง เปิดสองเครื่อง เน็ตหลุด หรือพิมพ์ผิด
import { test, expect } from '../fixtures.mjs';
import { uniquePhone } from '../lib/accounts.mjs';
import { bangkokToday } from '../lib/dates.mjs';
import { cleanSession, customerCtx, freeSlot, makeBill, newCustomer, openSessionApi, setStock } from '../api/helpers.mjs';
import { pageAs, roleCtx } from '../ui/frontdesk/helpers.mjs';

test.use({ role: 'admin' });
const open = [];
test.afterEach(async ({ playwright }) => { if (!open.length) return; const m = await roleCtx(playwright, 'manager'); for (const id of open.splice(0)) await cleanSession(m, id); await m.dispose(); });
const one = async (db, sql, p = []) => (await db.query(sql, p)).rows[0];
const slow = (page, ms = 1200) => page.route('**/api/**', async (r) => { if (r.request().method() !== 'GET') await new Promise((ok) => setTimeout(ok, ms)); await r.fallback(); });
const writes = (page, re) => { const l = []; page.on('request', (r) => { if (r.method() !== 'GET' && re.test(r.url())) l.push(`${r.method()} ${r.url()}`); }); return l; };
/** นัดที่ลูกค้าจองเอง (รอยืนยัน) */
async function booked({ api, db, playwright, store, label, skip = 0 }) {
  const c = await newCustomer(api, { label }); const slot = await freeSlot(db, { minutes: 60, skip });
  const x = await customerCtx(playwright, store, c.session); const me = x.ctx ?? x;
  const r = await me.post('/api/me/appointments', { data: { service_ids: [4], appointment_time: `${slot.date}T${slot.time}:00`, table_mode: 'auto' } });
  const t = await r.text(); expect(r.status(), t).toBe(201);
  return { c, me, slot, id: JSON.parse(t).appointment_id };
}
const row = (page, name) => page.getByRole('row').filter({ hasText: name });

test('S01 กด "ยืนยัน" นัดรัว ๆ ตอนเน็ตช้า ส่งครั้งเดียว และเห็นว่ากำลังทำ', async ({ page, api, db, playwright, _guardStore }) => {
  const b = await booked({ api, db, playwright, store: _guardStore, label: 'ยืนยันซ้ำ' });
  await page.goto(`/appointments?date=${b.slot.date}`); const btn = row(page, b.c.name).getByRole('button', { name: 'ยืนยัน', exact: true }); await expect(btn).toBeVisible();
  await slow(page); const w = writes(page, /appointments\/\d+/); const before = await row(page, b.c.name).innerHTML();
  await btn.click(); await page.waitForTimeout(400);
  const changed = (await row(page, b.c.name).innerHTML()) !== before;
  await btn.click({ timeout: 500, force: true }).catch(() => {});
  await expect(row(page, b.c.name).getByText('ยืนยันแล้ว')).toBeVisible(); await page.waitForTimeout(1500);
  expect.soft(w, 'จำนวนครั้งที่ส่ง').toHaveLength(1); expect.soft(changed, 'หน้าจอบอกว่ากำลังทำใน 0.4 วิ').toBe(true);
});
test('S02 หน้าคิวเปิดค้าง ลูกค้ายกเลิกไปแล้ว ร้านกดยืนยัน: นัดต้องไม่กลับมา', async ({ page, guard, api, db, playwright, _guardStore }) => {
  guard.allow(/status of 409/); // ระบบปฏิเสธ = ถูกต้อง
  const b = await booked({ api, db, playwright, store: _guardStore, label: 'จอค้าง', skip: 1 });
  await page.goto(`/appointments?date=${b.slot.date}`); const btn = row(page, b.c.name).getByRole('button', { name: 'ยืนยัน', exact: true }); await expect(btn).toBeVisible();
  expect((await b.me.post(`/api/me/appointments/${b.id}/cancel`)).status()).toBe(200);
  await btn.click(); await page.waitForTimeout(1500);
  const now = (await one(db, 'SELECT status FROM appointments WHERE appointment_id=$1', [b.id])).status;
  await db.query(`UPDATE appointments SET status='CANCELLED' WHERE appointment_id=$1`, [b.id]); expect(now).toBe('CANCELLED');
  await expect(page.getByText('นัดนี้ถูกยกเลิกไปแล้ว')).toBeVisible(); await expect(row(page, b.c.name).getByText('ยกเลิก', { exact: true })).toBeVisible(); await expect(btn).toHaveCount(0);
});
test('S03 สองเครื่องแก้ลูกค้าคนเดียวกัน: ข้อมูลแพ้ที่อีกเครื่องเพิ่งเพิ่มต้องไม่หาย', async ({ page, api, db }) => {
  const c = await newCustomer(api, { label: 'แก้ชนกัน' });
  await page.goto(`/customers/${c.customerId}`); await page.getByRole('button', { name: /แก้ไข/ }).first().click();
  const box = page.getByRole('dialog', { name: 'แก้ไขข้อมูลลูกค้า' }); await expect(box).toBeVisible();
  const res = await (await api('manager')).put(`/api/customers/${c.customerId}`, { data: { customer_name: c.name, phone: c.phone, allergies: 'แพ้แอมโมเนีย' } }); expect(res.status()).toBe(200);
  await box.getByLabel('บันทึกส่วนตัว').fill('ชอบน้ำอุ่น'); await box.getByRole('button', { name: 'บันทึก' }).click(); await page.waitForTimeout(1200);
  expect((await one(db, 'SELECT allergies FROM customers WHERE customer_id=$1', [c.customerId])).allergies).toBe('แพ้แอมโมเนีย');
});
test('S03b สองเครื่องแก้ช่องแพ้สารพร้อมกัน: ไม่ทับเงียบ ๆ บอกค่าล่าสุด แล้วให้คนตัดสินใจ', async ({ page, guard, api, db }) => {
  guard.allow(/status of 409/); const c = await newCustomer(api, { label: 'แพ้ชนกัน' }); const now = async () => (await one(db, 'SELECT allergies FROM customers WHERE customer_id=$1', [c.customerId])).allergies;
  await page.goto(`/customers/${c.customerId}`); await page.getByRole('button', { name: /แก้ไขข้อมูล/ }).first().click(); const box = page.getByRole('dialog', { name: 'แก้ไขข้อมูลลูกค้า' }); await box.getByLabel('ประวัติแพ้สารเคมี').fill('แพ้ PPD');
  expect((await (await api('manager')).put(`/api/customers/${c.customerId}`, { data: { customer_name: c.name, phone: c.phone, allergies: 'แพ้แอมโมเนีย' } })).status()).toBe(200);
  await box.getByRole('button', { name: 'บันทึก', exact: true }).click(); await expect(box.getByRole('alert')).toContainText('แพ้แอมโมเนีย'); expect(await now()).toBe('แพ้แอมโมเนีย');
  await box.getByLabel('ประวัติแพ้สารเคมี').fill('แพ้แอมโมเนีย และ PPD'); await box.getByRole('button', { name: 'บันทึก', exact: true }).click(); await expect(box).toHaveCount(0); expect(await now()).toBe('แพ้แอมโมเนีย และ PPD');
});
test('S04 ขายแพ็กเกจแล้วคำตอบหายกลางทาง กดซ้ำ: ต้องไม่ขายสองครั้ง', async ({ page, api, db, guard }) => {
  guard.allow(/Failed to load resource|ERR_/); const c = await newCustomer(api, { label: 'ขายซ้ำ' });
  await page.goto(`/customers/${c.customerId}`); await page.getByRole('button', { name: /ขายแพ็กเกจ/ }).first().click();
  const box = page.getByRole('dialog', { name: 'ขายแพ็กเกจ' }); await expect(box.locator('select').first().locator('option')).not.toHaveCount(1); await box.locator('select').first().selectOption({ index: 1 });
  let lost = 0; await page.route('**/api/customers/*/vouchers', async (r) => { if (r.request().method() === 'POST' && !lost++) { await r.fetch(); return r.abort('connectionreset'); } return r.fallback(); });
  await box.getByRole('button', { name: /ยืนยันการขาย/ }).click(); await page.waitForTimeout(1500);
  if (await box.isVisible()) await box.getByRole('button', { name: /ยืนยันการขาย/ }).click(); await page.waitForTimeout(1500);
  expect((await one(db, `SELECT count(*)::int n FROM orders WHERE customer_id=$1 AND status='COMPLETED'`, [c.customerId])).n).toBe(1);
});
test('S05 รับเงินแล้วคำตอบหายกลางทาง กดซ้ำ: บิลเดียว และพาไปใบเสร็จ/บอกว่าจ่ายแล้ว', async ({ page, api, db, guard }) => {
  guard.allow(/Failed to load resource|ERR_/); const c = await newCustomer(api, { label: 'จ่ายซ้ำ' }); const m = await api('manager');
  const s = await openSessionApi(m, db, c.customerId); open.push(s.sessionId); await m.post(`/api/sessions/${s.sessionId}/services`, { data: { service_id: 4 } });
  await page.goto(`/sessions/${s.sessionId}`); await page.getByRole('button', { name: /^เช็คบิล/ }).click(); const pay = page.getByRole('button', { name: /ยืนยันรับเงิน/ }); await expect(pay).toBeEnabled();
  let lost = 0; await page.route('**/checkout', async (r) => { if (!lost++) { await r.fetch(); return r.abort('connectionreset'); } return r.fallback(); });
  await pay.click(); await page.waitForTimeout(1500); if (await pay.isVisible().catch(() => false)) await pay.click(); await page.waitForTimeout(1500);
  expect((await one(db, `SELECT count(*)::int n FROM orders WHERE customer_id=$1 AND status='COMPLETED'`, [c.customerId])).n).toBe(1);
  const text = await page.locator('body').innerText(); console.log('S05 เห็น:', page.url(), text.match(/[^\n]*(ปิดไปแล้ว|ชำระแล้ว|จ่ายแล้ว|ใบเสร็จ|ปิดแล้ว)[^\n]*/g)?.slice(0, 4));
  expect(/receipt/.test(page.url()) || /ปิดไปแล้ว|ชำระแล้ว|จ่ายแล้ว/.test(text)).toBe(true);
});
for (const [id, name, go, act, re] of [
  ['S06', 'เพิ่มบริการ', 'session', async (page) => { await page.getByRole('button', { name: '+ เพิ่มบริการ (ไม่ตัดสต๊อก)' }).click(); await page.getByRole('dialog').getByRole('button', { name: /^ตัดผม/ }).first().dblclick(); }, /services$/],
  ['S07', 'ถอยบิล', 'orders', async (page, b) => { await row(page, b.c.name).getByRole('button', { name: /ถอยบิล/ }).click(); await page.getByRole('dialog').getByRole('textbox').fill('กดซ้ำ'); await page.getByRole('dialog').getByRole('button', { name: 'ถอยบิล' }).dblclick(); }, /void$/],
]) {
  test(`${id} ดับเบิลคลิก "${name}" ตอนเน็ตช้า: ส่งครั้งเดียว`, async ({ page, api, db }) => {
    const c = await newCustomer(api, { label: `ดับเบิล${id}` }); const m = await api('manager'); let b = { c };
    if (go === 'session') { const s = await openSessionApi(m, db, c.customerId); open.push(s.sessionId); await page.goto(`/sessions/${s.sessionId}`); }
    else { b = { c, ...(await makeBill(m, db, { customerId: c.customerId, lines: [{ service: 4 }] })) }; await page.goto('/orders'); }
    await slow(page); const w = writes(page, re); await act(page, b); await page.waitForTimeout(3000); expect(w).toHaveLength(1);
  });
}
test('S08 เลื่อนล้อเมาส์ตอนช่องราคาถูกเลือกอยู่ ตัวเลขต้องไม่เปลี่ยน', async ({ page }) => {
  await page.goto('/admin/services'); await page.getByRole('button', { name: /เพิ่มบริการ|\+ บริการ/ }).first().click();
  const price = page.getByRole('dialog').getByLabel('ราคา', { exact: true }); await price.fill('350'); await price.hover(); await page.mouse.wheel(0, 300); await page.mouse.wheel(0, 300); await page.waitForTimeout(300);
  expect(await price.inputValue()).toBe('350');
});
test('S09 เครื่องยิงบาร์โค้ดตอนแป้นพิมพ์เป็นไทย ยังเจอสินค้า', async ({ page, db }) => {
  const p = await one(db, `SELECT product_id, barcode, product_name FROM products WHERE is_active AND barcode ~ '^[0-9]{8,14}$' LIMIT 1`); test.skip(!p, 'ไม่มีสินค้าที่มีบาร์โค้ด');
  const thai = p.barcode.replace(/\d/g, (d) => 'จๅ/-ภถุึคต'[d]);
  await page.goto('/receive'); await page.getByRole('button', { name: 'รับของไม่มีใบสั่ง' }).click(); const box = page.locator('#receive-code'); await box.fill(thai); await box.press('Enter'); await page.waitForTimeout(500);
  console.log('S09', p.barcode, '->', thai, '| จอบอก:', (await page.getByRole('alert').allInnerTexts()).join(' / '));
  await expect(page.getByRole('region', { name: 'ของที่นับแล้ว' })).toContainText(p.product_name);
});
test('S10 พิมพ์ปี พ.ศ. ตอนแก้นัด: ระบบต้องไม่รับ', async ({ page, guard, api, db, playwright, _guardStore }) => {
  guard.allow(/status of 400/); // ระบบปฏิเสธ = ถูกต้อง
  const b = await booked({ api, db, playwright, store: _guardStore, label: 'ปีพศ', skip: 2 });
  await page.goto(`/appointments?date=${b.slot.date}`); await row(page, b.c.name).getByRole('button', { name: 'แก้นัด' }).click(); const box = page.getByRole('dialog', { name: /^แก้นัด/ });
  const be = b.slot.date.replace(/^\d{4}/, (y) => String(Number(y) + 543)); let day = be; for (let i = 0; i < 7 && new Date(day).getUTCDay() !== 3; i++) day = new Date(new Date(day).getTime() + 864e5).toISOString().slice(0, 10);
  await box.locator('input[type=date]').fill(day); await box.locator('input[type=time]').fill('14:00'); await box.getByRole('button', { name: 'บันทึกการแก้ไข' }).click(); await expect(box.getByRole('alert')).toContainText('ค.ศ.');
  const y = (await one(db, `SELECT to_char(appointment_time,'YYYY') y FROM appointments WHERE appointment_id=$1`, [b.id])).y; await db.query(`UPDATE appointments SET status='CANCELLED' WHERE appointment_id=$1`, [b.id]); expect(Number(y)).toBeLessThan(2100);
});
test('S11 กรอกเบอร์ลูกค้าใหม่แบบมีขีด บันทึกได้', async ({ page, db }) => {
  const p = uniquePhone(); await page.goto('/customers'); await page.getByRole('textbox', { name: 'ค้นหาลูกค้า' }).fill('ไม่มีชื่อนี้แน่'); await page.getByRole('button', { name: /^\+/ }).first().click();
  await page.getByLabel('ชื่อ-นามสกุล').fill('ทดสอบ ขีด'); await page.getByLabel('เบอร์โทร').fill(`${p.slice(0, 3)}-${p.slice(3, 6)}-${p.slice(6)}`); await page.getByRole('button', { name: 'บันทึก', exact: true }).click(); await page.waitForTimeout(1000);
  expect((await one(db, 'SELECT count(*)::int n FROM customers WHERE phone=$1', [p])).n).toBe(1);
});
test('S12 ออกจากระบบแล้วกดปุ่มย้อนกลับ: ต้องไม่เห็นข้อมูลลูกค้า', async ({ page, api, playwright }) => {
  const c = await newCustomer(api, { label: 'ย้อนกลับ' }); const r = await playwright.request.newContext({ baseURL: page.context()._options?.baseURL });
  await r.dispose(); await page.route('**/api/auth/logout', (x) => x.fulfill({ json: { ok: true } })); // ห้ามถอน token ที่ใช้ร่วมกัน
  await page.goto(`/customers/${c.customerId}`); await expect(page.getByText(c.phone).first()).toBeVisible(); await page.getByRole('button', { name: 'ออกจากระบบ' }).first().click(); await page.waitForTimeout(800);
  const yes = page.getByRole('dialog').getByRole('button', { name: /ออก/ }); if (await yes.count()) await yes.first().click(); await expect(page).toHaveURL(/login/); await page.goBack(); await page.waitForTimeout(800);
  await expect(page.getByText(c.phone)).toHaveCount(0);
});
test('S13 ชื่อ/โน้ตที่มีโค้ดหรือเครื่องหมาย < > แสดงเป็นตัวหนังสือธรรมดา', async ({ page, api, db }) => {
  const evil = '<img src=x onerror="window.__x=1">ก&"\''; const s = await api('staff'); const p = uniquePhone(); const c = await (await s.post('/api/customers', { data: { customer_name: evil, phone: p, notes: evil, allergies: evil } })).json();
  const b = await makeBill(await api('manager'), db, { customerId: c.customer_id, lines: [{ service: 4 }] });
  for (const u of [`/customers/${c.customer_id}`, '/orders', `/receipt/${b.orderId}`]) { await page.goto(u); await expect(page.getByText('onerror').first()).toBeVisible(); expect(await page.evaluate(() => window.__x)).toBeUndefined(); }
});
test('S14 ช่างกับผู้จัดการเปิดบิลเดียวกัน: ผู้จัดการลบรายการ ช่างกดเช็คบิลจากจอเก่า ยอดต้องเป็นยอดใหม่', async ({ page, guard, api, db }) => {
  guard.allow(/status of 409/); // ระบบปฏิเสธ = ถูกต้อง
  const c = await newCustomer(api, { label: 'ยอดเก่า' }); const m = await api('manager'); const s = await openSessionApi(m, db, c.customerId); open.push(s.sessionId);
  for (const id of [4, 8]) await m.post(`/api/sessions/${s.sessionId}/services`, { data: { service_id: id } });
  await page.goto(`/sessions/${s.sessionId}`); await page.getByRole('button', { name: /^เช็คบิล/ }).click(); const pay = page.getByRole('button', { name: /ยืนยันรับเงิน/ }); await expect(pay).toBeEnabled(); const shown = Number((await pay.innerText()).match(/฿([\d,.]+)/)?.[1].replace(/,/g, '') ?? NaN);
  const l = await one(db, 'SELECT order_detail_id FROM order_details WHERE order_id=$1 ORDER BY 1 DESC LIMIT 1', [s.orderId]); await m.delete(`/api/sessions/${s.sessionId}/lines/${l.order_detail_id}`, { data: { reason: 'ลูกค้าเปลี่ยนใจ' } });
  await pay.click(); await page.waitForTimeout(1500); const o = await one(db, 'SELECT status, net_amount::float n FROM orders WHERE order_id=$1', [s.orderId]); console.log('S14 จอ', shown, 'บันทึก', o); expect(o.status, 'ยังไม่รับเงินจนกว่าจะเห็นยอดใหม่').toBe('IN_SERVICE'); await expect(page.getByRole('alert')).toContainText('ยอดใหม่คือ'); await expect(pay).toBeEnabled(); const now = Number((await pay.innerText()).match(/฿([\d,.]+)/)[1].replace(/,/g, '')); expect(now).toBeLessThan(shown); await pay.click(); await expect(page).toHaveURL(/receipt/); expect(await one(db, 'SELECT status, net_amount::float n FROM orders WHERE order_id=$1', [s.orderId])).toEqual({ status: 'COMPLETED', n: now });
  expect(o.status !== 'COMPLETED' || o.n === shown, `จอบอก ฿${shown} แต่บันทึก ฿${o.n}`).toBe(true);
});
test('S15 เปลี่ยนราคาบริการระหว่างลูกค้านั่งอยู่: บิลที่เปิดไว้ใช้ราคาเดิม', async ({ api, db }) => {
  const c = await newCustomer(api, { label: 'ราคาเปลี่ยน' }); const m = await api('manager'); const a = await api('admin'); const s = await openSessionApi(m, db, c.customerId); open.push(s.sessionId); await m.post(`/api/sessions/${s.sessionId}/services`, { data: { service_id: 4 } });
  const sv = await one(db, 'SELECT * FROM services WHERE service_id=4'); const put = (price) => a.put('/api/services/4', { data: { service_name: sv.service_name, category_id: sv.category_id, duration_minutes: sv.duration_minutes, price } });
  try { expect((await put(Number(sv.price) + 1000)).status()).toBe(200); const q = await (await m.post(`/api/sessions/${s.sessionId}/quote`, { data: {} })).json(); expect(Number(q.net)).toBe(Number(sv.price)); } finally { await put(Number(sv.price)); }
});
test('S16 รับของพิมพ์จำนวนเกินใบสั่ง 100 เท่า: หน้าตรวจต้องเตือนก่อนเข้าสต๊อก', async ({ page, api, db }) => {
  const m = await api('manager'); const p = await one(db, `SELECT product_id, product_name FROM products WHERE is_active AND unit NOT IN ('ml','g') ORDER BY 1 LIMIT 1`); const sup = await one(db, 'SELECT supplier_id FROM suppliers LIMIT 1');
  const r = await m.post('/api/purchase-orders', { data: { supplier_id: sup.supplier_id, items: [{ product_id: p.product_id, quantity_ordered: 2, unit_cost: 1 }] } }); const po = JSON.parse(await r.text()); expect(r.status(), JSON.stringify(po)).toBe(201);
  await page.goto(`/receive?po=${po.po_id}`); await page.locator('#receive-code').fill(p.product_name); await page.locator('#receive-code').press('Enter'); await page.getByLabel(`จำนวน ${p.product_name}`).fill('200'); await page.getByRole('button', { name: 'ตรวจก่อนรับเข้า' }).click();
  await expect(page.getByText(/เกิน/).first()).toBeVisible(); await m.post(`/api/purchase-orders/${po.po_id}/cancel`, { data: { reason: 'ทดสอบ' } });
});
test('S17 เครื่องตั้งเขตเวลาผิด (โตเกียว): เวลานัดบนจอต้องเป็นเวลาไทย', async ({ browser, api, db, playwright, _guardStore, storageState, baseURL }) => {
  const b = await booked({ api, db, playwright, store: _guardStore, label: 'เขตเวลา', skip: 3 }); const ctx = await browser.newContext({ storageState, baseURL, timezoneId: 'Asia/Tokyo', locale: 'th-TH' }); const page = await ctx.newPage();
  await page.goto(`/appointments?date=${b.slot.date}`); await page.waitForTimeout(1500); const seen = await row(page, b.c.name).innerText().catch(() => 'ไม่เห็นแถว'); await ctx.close(); expect(seen).toContain(b.slot.time);
});
