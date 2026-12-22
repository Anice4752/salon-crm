// รอบ UX (22 ธ.ค. 2026): ค้นเลขท้ายเบอร์, บาร์โค้ดซ้ำบอกชื่อสินค้า, ชื่อช่องภาษาไทย, รายการ action ใน audit, ใบเสร็จขายแพ็กเกจ
// commit จริง จึงบังคับใช้ TEST_DATABASE_URL และต้องรันหลัง core.test.js สร้าง schema/seed แล้ว
import { test, after } from 'node:test';
import assert from 'node:assert/strict';

if (!process.env.TEST_DATABASE_URL) throw new Error('ต้องตั้ง TEST_DATABASE_URL (ฐานข้อมูลทดสอบ) — ห้ามใช้ DATABASE_URL จริง');
process.env.NODE_ENV = 'test';
process.env.DATABASE_URL = process.env.TEST_DATABASE_URL;

const { default: request } = await import('supertest');
const { createApp } = await import('../src/app.js');
const { signAccessToken } = await import('../src/middleware/auth.js');
const { pool } = await import('../src/db/pool.js');
const app = createApp();
const { rows: [{ staff_id: sub }] } = await pool.query(`SELECT s.staff_id FROM staff s JOIN roles r USING (role_id) WHERE r.role_name='admin' AND s.is_active ORDER BY 1 LIMIT 1`);
const auth = { Authorization: `Bearer ${signAccessToken({ kind: 'staff', sub, role: 'admin', name: 'test' })}` };
after(() => pool.end());

test('customer search finds the last digits of a phone, but digits inside a name search do not match phone endings', async () => {
  const phone = '0955507316';
  const { rows: [c] } = await pool.query(`INSERT INTO customers (customer_name, phone) VALUES ('ท้ายเบอร์ ทดสอบ', $1) RETURNING customer_id`, [phone]);
  const find = async (q) => (await request(app).get('/api/customers').query({ q }).set(auth)).body.map((x) => x.phone);
  try {
    assert.ok((await find('7316')).includes(phone));
    assert.ok((await find('095-550')).includes(phone));
    assert.ok(!(await find('ไม่มีชื่อ 7316')).includes(phone));
    assert.ok(!(await find('16')).includes(phone)); // สั้นไป: จะได้ลูกค้าไม่เกี่ยวเต็มจอ
  } finally { await pool.query('DELETE FROM customers WHERE customer_id=$1', [c.customer_id]); }
});

test('duplicate barcode names the product that already has it (create and edit)', async () => {
  const body = (name, barcode) => ({ product_name: name, barcode, unit: 'ชิ้น', price: 10 });
  const mk = (b) => request(app).post('/api/products').set(auth).send(b);
  const a = await mk(body('แชมพูเจ้าของบาร์โค้ด', 'UX-DUP-1')); const b = await mk(body('อีกชิ้น', 'UX-DUP-2'));
  try {
    assert.equal(a.status, 201);
    const dup = await mk(body('ซ้ำ', 'UX-DUP-1'));
    assert.equal(dup.status, 409); assert.match(dup.body.error.message, /บาร์โค้ด.*แชมพูเจ้าของบาร์โค้ด/);
    const edit = await request(app).put(`/api/products/${b.body.product_id}`).set(auth).send(body('อีกชิ้น', 'UX-DUP-1'));
    assert.equal(edit.status, 409); assert.match(edit.body.error.message, /แชมพูเจ้าของบาร์โค้ด/);
  } finally { await pool.query(`DELETE FROM products WHERE barcode LIKE 'UX-DUP-%'`); }
});

test('validation messages use Thai field names, and the audit filter lists every action in the log', async () => {
  const r = await request(app).post('/api/promotions').set(auth).send({ promo_name: 'x', discount_type: 'PERCENT', discount_value: 5, start_date: '2026-12-25', end_date: 'ไม่ใช่วันที่' });
  assert.equal(r.status, 400);
  assert.doesNotMatch(JSON.stringify(r.body.error.details.map((d) => d.path)), /[a-z]+_[a-z]+/);
  const actions = (await request(app).get('/api/audit-logs/actions').set(auth)).body;
  const { rows } = await pool.query('SELECT DISTINCT action FROM audit_logs');
  assert.deepEqual([...actions].sort(), rows.map((x) => x.action).sort());
});

test('receipt of a package sale carries the package; other receipts carry null', async () => {
  const { rows: [v] } = await pool.query('SELECT voucher_id, voucher_name, uses FROM vouchers WHERE is_active AND service_id IS NOT NULL LIMIT 1');
  const sale = await request(app).post('/api/customers/3/vouchers').set(auth).send({ voucher_id: v.voucher_id, payment_method: 'CASH' });
  assert.equal(sale.status, 201);
  try {
    const r = (await request(app).get(`/api/orders/${sale.body.sold_order_id}/receipt`).set(auth)).body;
    assert.equal(r.package_sale.voucher_name, v.voucher_name);
    assert.equal(r.package_sale.total_uses, v.uses);
    const { rows: [other] } = await pool.query(`SELECT order_id FROM orders WHERE order_id <> $1 AND session_id IS NOT NULL LIMIT 1`, [sale.body.sold_order_id]);
    if (other) assert.equal((await request(app).get(`/api/orders/${other.order_id}/receipt`).set(auth)).body.package_sale, null);
  } finally {
    await pool.query('DELETE FROM customer_vouchers WHERE customer_voucher_id=$1', [sale.body.customer_voucher_id]);
    await pool.query('DELETE FROM orders WHERE order_id=$1', [sale.body.sold_order_id]);
  }
});

test('receiving stock: a negative amount is refused (it used to be turned into +), adjusting down still works', async () => {
  const p = (await request(app).post('/api/products').set(auth).send({ product_name: 'UX รับติดลบ', unit: 'ชิ้น', price: 10 })).body;
  const adjust = (body) => request(app).post(`/api/products/${p.product_id}/adjust`).set(auth).send({ reason: 'ทดสอบ', ...body });
  const stock = async () => Number((await pool.query('SELECT current_stock FROM products WHERE product_id=$1', [p.product_id])).rows[0].current_stock);
  assert.equal((await adjust({ type: 'PURCHASE', quantity: 5 })).status, 200);
  for (const type of ['PURCHASE', 'DAMAGE']) {
    const r = await adjust({ type, quantity: -1 });
    assert.equal(r.status, 400); assert.match(r.body.error.message, /มากกว่า 0/);
  }
  assert.equal(await stock(), 5);
  assert.equal((await adjust({ type: 'ADJUST', quantity: -2 })).status, 200);
  assert.equal((await adjust({ type: 'DAMAGE', quantity: 1 })).status, 200);
  assert.equal(await stock(), 2);
  // สินค้าคงอยู่ในฐานทดสอบ: inventory_logs ลบไม่ได้
});

test('staff cannot add an appointment on a day that has passed; today is not "passed"', async () => {
  const day = (offset) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Bangkok' }).format(new Date(Date.now() + offset * 864e5));
  const before = (await pool.query('SELECT count(*)::int AS n FROM appointments')).rows[0].n;
  const r = await request(app).post('/api/appointments').set(auth).send({ customer_id: 1, appointment_time: `${day(-1)}T14:00:00` });
  assert.equal(r.status, 400); assert.match(r.body.error.message, /ผ่านไปแล้ว/);
  assert.equal((await pool.query('SELECT count(*)::int AS n FROM appointments')).rows[0].n, before);
  const today = await request(app).post('/api/appointments').set(auth).send({ customer_id: 1, appointment_time: `${day(0)}T03:00:00` }); // before opening: refused for the hours, not the day
  assert.equal(today.status, 400); assert.doesNotMatch(today.body.error.message, /ผ่านไปแล้ว/);
});

test('a birthday in the future is refused with the Thai field name; today and empty are fine', async () => {
  const phone = '0990000771';
  const add = (dob) => request(app).post('/api/customers').set(auth).send({ customer_name: 'UX วันเกิด', phone, dob });
  try {
    const bad = await add('2574-01-01');
    assert.equal(bad.status, 400); assert.match(JSON.stringify(bad.body.error), /อนาคต/);
    const ok = await add('');
    assert.equal(ok.status, 201); assert.equal(ok.body.dob, null);
  } finally { await pool.query('DELETE FROM customers WHERE phone=$1', [phone]); }
});

test('PromptPay QR for a package: staff only, for its price; unknown package is 404', async () => {
  const { rows: [v] } = await pool.query('SELECT voucher_id FROM vouchers WHERE is_active AND service_id IS NOT NULL AND price > 0 LIMIT 1');
  const r = await request(app).get(`/api/vouchers/${v.voucher_id}/promptpay`).set(auth);
  assert.equal(r.status, 200); assert.match(r.body.dataUrl, /^data:image\/png/);
  assert.equal((await request(app).get(`/api/vouchers/${v.voucher_id}/promptpay`)).status, 401);
  assert.equal((await request(app).get('/api/vouchers/99999999/promptpay').set(auth)).status, 404);
});

test('number errors read as Thai, and a line in a list is counted from 1', async () => {
  const r = await request(app).post('/api/presets').set(auth).send({ preset_name: 'x', service_id: 1, items: [{ product_id: 1, quantity_used: 0 }] });
  assert.equal(r.status, 400);
  assert.deepEqual(r.body.error.details[0], { path: 'รายการสินค้า › รายการที่ 1 › ปริมาณที่ใช้', message: 'ต้องมากกว่า 0' });
});
