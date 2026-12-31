// เทสต์หัวใจของระบบ: ตัดสต๊อกอัตโนมัติ, Atomic, Threshold, Race condition, สิทธิ์, บิล
// ต้องมี TEST_DATABASE_URL (ฐานข้อมูลนี้จะถูกล้างทุกครั้ง)
import { test, before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';

process.env.NODE_ENV = 'test';
process.env.BOOKING_MAX_DAYS = '2000'; // จองวันไกล ๆ เพื่อไม่ชนข้อมูลอื่น (ระบบจริง 365 วัน)
process.env.DATABASE_URL = process.env.TEST_DATABASE_URL || 'postgres://postgres@localhost:5432/salon_test';

const { default: request } = await import('supertest');
const { createApp } = await import('../src/app.js');
const { pool } = await import('../src/db/pool.js');
const { seed } = await import('../src/db/seed.js');

const app = createApp();
const schema = await fs.readFile(new URL('../src/db/schema.sql', import.meta.url), 'utf8');
const tokens = {};

async function login(username, password) {
  const r = await request(app).post('/api/auth/staff/login').send({ username, password });
  assert.equal(r.status, 200, JSON.stringify(r.body));
  return r.body.accessToken;
}
const as = (who) => ({ Authorization: `Bearer ${tokens[who]}` });
const stock = async (id) => (await pool.query('SELECT current_stock FROM products WHERE product_id=$1', [id])).rows[0].current_stock;

async function openSession(table = 'T01', customer = 2) {
  const r = await request(app).post('/api/sessions').set(as('staff')).send({ table_number: table, customer_id: customer });
  assert.equal(r.status, 201, JSON.stringify(r.body));
  return r.body;
}

before(async () => {});
beforeEach(async () => {
  await pool.query(schema);
  await seed(pool);
  tokens.admin = await login('admin', 'admin1234');
  tokens.manager = await login('manager', 'manager1234');
  tokens.staff = await login('nan', 'staff1234');
});
after(async () => { await pool.end(); });

test('FR-03/04: เลือก Preset A ตัดสต๊อกทุกรายการตามสูตร และบันทึก Log ครบ', async () => {
  const s = await openSession();
  const r = await request(app).post(`/api/sessions/${s.session_id}/presets`).set(as('staff')).send({ preset_id: 1 });
  assert.equal(r.status, 201, JSON.stringify(r.body));
  assert.equal(await stock(1), 490);   // ครีมสี 500 - 10
  assert.equal(await stock(2), 1985);  // ออกซิเดน 2000 - 15
  assert.equal(await stock(3), 4995);  // แชมพู 5000 - 5
  assert.equal(await stock(4), 23);    // ทรีทเม้นท์ 24 - 1 หลอด
  assert.ok(r.body.elapsed_ms < 2000, 'NFR: ตัดสต๊อกต้องเสร็จภายใน 2 วินาที');

  const { rows: logs } = await pool.query('SELECT * FROM inventory_logs WHERE session_id=$1 ORDER BY product_id', [s.session_id]);
  assert.equal(logs.length, 4);
  for (const l of logs) {
    assert.equal(l.transaction_type, 'USAGE');
    assert.equal(l.preset_id, 1);
    assert.equal(l.created_by, 3); // ช่างแนน
    assert.ok(l.created_at);
  }
  // ราคาบริการถูกเพิ่มเข้าบิล
  const detail = await request(app).get(`/api/sessions/${s.session_id}`).set(as('staff'));
  assert.equal(detail.body.total_amount, 1500);
  assert.equal(detail.body.history.length, 1);
});

test('FR-06: สต๊อกไม่พอ → บล็อก และไม่มีการตัดครึ่งทาง (Atomic)', async () => {
  await pool.query('UPDATE products SET current_stock=3 WHERE product_id=10'); // คอนดิชั่นเนอร์ต้องใช้ 5
  const s = await openSession();
  const r = await request(app).post(`/api/sessions/${s.session_id}/presets`).set(as('staff')).send({ preset_id: 3 });
  assert.equal(r.status, 409);
  assert.equal(r.body.error.code, 'INSUFFICIENT_STOCK');
  assert.equal(r.body.error.details[0].product_id, 10);
  assert.equal(await stock(8), 400); // ครีมดัดไม่ถูกตัด
  assert.equal(await stock(9), 900);
  const { rows } = await pool.query('SELECT COUNT(*) FROM inventory_logs WHERE session_id=$1', [s.session_id]);
  assert.equal(rows[0].count, 0);
});

test('FR-05: แจ้งเตือนเมื่อข้าม Threshold ครั้งเดียว ไม่แจ้งซ้ำ และ Critical เห็นเฉพาะ Admin', async () => {
  await pool.query('UPDATE products SET current_stock=60 WHERE product_id=1'); // threshold 50
  const s = await openSession();
  const r1 = await request(app).post(`/api/sessions/${s.session_id}/presets`).set(as('staff')).send({ preset_id: 1 }); // → 50
  assert.equal(r1.body.alerts.length, 1);
  assert.equal(r1.body.alerts[0].level, 'WARNING');
  const r2 = await request(app).post(`/api/sessions/${s.session_id}/presets`).set(as('staff')).send({ preset_id: 1 }); // → 40
  assert.equal(r2.body.alerts.length, 0, 'ไม่แจ้งซ้ำเมื่อต่ำกว่าเกณฑ์อยู่แล้ว');

  await pool.query('UPDATE products SET current_stock=10 WHERE product_id=1');
  const r3 = await request(app).post(`/api/sessions/${s.session_id}/presets`).set(as('staff')).send({ preset_id: 1 }); // → 0
  assert.equal(r3.body.alerts[0].level, 'CRITICAL');

  const staffAlerts = await request(app).get('/api/alerts').set(as('staff'));
  const adminAlerts = await request(app).get('/api/alerts').set(as('admin'));
  assert.ok(staffAlerts.body.every((a) => a.level === 'WARNING'));
  assert.ok(adminAlerts.body.some((a) => a.level === 'CRITICAL'));
});

test('NFR: ช่างหลายคนกด Preset พร้อมกัน สต๊อกไม่ติดลบและตัดถูกจำนวน (Race condition)', async () => {
  await pool.query('UPDATE products SET current_stock=50 WHERE product_id=8'); // ครีมดัดพอ 2 ครั้ง (25 ml)
  const sessions = [];
  for (const [t, c] of [['T01', 1], ['T02', 2], ['T03', 3]]) sessions.push(await openSession(t, c));
  const results = await Promise.all(sessions.map((s) =>
    request(app).post(`/api/sessions/${s.session_id}/presets`).set(as('staff')).send({ preset_id: 3 })));
  const ok = results.filter((r) => r.status === 201).length;
  const blocked = results.filter((r) => r.status === 409).length;
  assert.equal(ok, 2);
  assert.equal(blocked, 1);
  assert.equal(await stock(8), 0);
});

test('NFR: inventory_logs และ audit_logs แก้ไข/ลบไม่ได้ (Immutable)', async () => {
  const s = await openSession();
  await request(app).post(`/api/sessions/${s.session_id}/presets`).set(as('staff')).send({ preset_id: 1 });
  await assert.rejects(pool.query('UPDATE inventory_logs SET quantity=0'), /immutable/);
  await assert.rejects(pool.query('DELETE FROM inventory_logs'), /immutable/);
  await assert.rejects(pool.query('DELETE FROM audit_logs'), /immutable/);
});

test('FR-01/02/08: สิทธิ์ — Staff เพิ่มสินค้าไม่ได้, Admin สร้าง Preset ได้, ลดสต๊อกต้อง Manager', async () => {
  const p = { product_name: 'ทดสอบ', unit: 'ml', price: 0, min_stock_level: 10, initial_stock: 100 };
  assert.equal((await request(app).post('/api/products').set(as('staff')).send(p)).status, 403);
  const created = await request(app).post('/api/products').set(as('admin')).send(p);
  assert.equal(created.status, 201);
  assert.equal(created.body.current_stock, 100);

  const preset = await request(app).post('/api/presets').set(as('admin'))
    .send({ preset_name: 'ใหม่', service_id: 4, items: [{ product_id: created.body.product_id, quantity_used: 12.5 }] });
  assert.equal(preset.status, 201);

  const id = created.body.product_id;
  assert.equal((await request(app).post(`/api/products/${id}/adjust`).set(as('staff')).send({ type: 'DAMAGE', quantity: 5, reason: 'ทำหก' })).status, 400);
  assert.equal((await request(app).post(`/api/products/${id}/adjust`).set(as('staff')).send({ type: 'PURCHASE', quantity: 50, reason: 'รับของ' })).status, 200);
  const dmg = await request(app).post(`/api/products/${id}/adjust`).set(as('manager')).send({ type: 'DAMAGE', quantity: 5, reason: 'ทำหก' });
  assert.equal(dmg.status, 200);
  assert.equal(await stock(id), 145);
  assert.equal((await request(app).post(`/api/products/${id}/adjust`).set(as('manager')).send({ type: 'DAMAGE', quantity: 5, reason: '' })).status, 400);
});

test('FR-16/17/18 + P7: เช็คบิลใช้แพ็กเกจ 1 ครั้ง, ปิด Session, โต๊ะว่าง และถอยบิลต้องเป็น Manager', async () => {
  const s = await openSession('T02', 2); // คุณวิภา มีแพ็กเกจตัดผม 6 ครั้ง
  await request(app).post(`/api/sessions/${s.session_id}/presets`).set(as('staff')).send({ preset_id: 2 }); // 2,500
  const cut = await request(app).post(`/api/sessions/${s.session_id}/services`).set(as('staff')).send({ service_id: 4 }); // ตัดผม 350 ไม่ตัดสต๊อก
  assert.equal(cut.status, 201, JSON.stringify(cut.body));
  const { rows: [cv] } = await pool.query('SELECT customer_voucher_id FROM customer_vouchers WHERE customer_id=2');

  const quote = await request(app).post(`/api/sessions/${s.session_id}/quote`).set(as('staff')).send({ promo_id: 1, customer_voucher_id: cv.customer_voucher_id });
  assert.equal(quote.status, 200, JSON.stringify(quote.body));
  assert.equal(quote.body.total, 2850);
  assert.equal(quote.body.promo_discount, 285);
  assert.equal(quote.body.voucher_amount, 350);
  assert.equal(quote.body.net, 2215);

  const pay = await request(app).post(`/api/sessions/${s.session_id}/checkout`).set(as('staff'))
    .send({ promo_id: 1, customer_voucher_id: cv.customer_voucher_id, payment_method: 'CASH' });
  assert.equal(pay.status, 200, JSON.stringify(pay.body));
  assert.equal(pay.body.payment_method, 'CASH');
  assert.equal(pay.body.status, 'COMPLETED');
  const left = (await pool.query('SELECT remaining_treatments FROM customer_vouchers WHERE customer_voucher_id=$1', [cv.customer_voucher_id])).rows[0];
  assert.equal(Number(left.remaining_treatments), 5);

  const tables = await request(app).get('/api/tables').set(as('staff'));
  assert.equal(tables.body.find((t) => t.table_number === 'T02').status, 'FREE');

  assert.equal((await request(app).post(`/api/orders/${pay.body.order_id}/void`).set(as('staff')).send({ reason: 'ผิดพลาด' })).status, 403);
  const v = await request(app).post(`/api/orders/${pay.body.order_id}/void`).set(as('manager')).send({ reason: 'คิดเงินผิด' });
  assert.equal(v.status, 200);
  assert.equal(v.body.status, 'VOIDED');
  const back = (await pool.query('SELECT remaining_treatments FROM customer_vouchers WHERE customer_voucher_id=$1', [cv.customer_voucher_id])).rows[0];
  assert.equal(Number(back.remaining_treatments), 6);
  const audit = await pool.query(`SELECT action FROM audit_logs WHERE action IN ('CONFIRM_PAYMENT','VOID_ORDER')`);
  assert.equal(audit.rowCount, 2);
});

test('แพ็กเกจทรีทเม้นท์ใช้ 1 ครั้ง = ฟรีบริการของแพ็กเกจ และมี QR PromptPay เมื่อมียอดค้าง', async () => {
  const s = await openSession('T03', 1);
  await request(app).post(`/api/sessions/${s.session_id}/presets`).set(as('staff')).send({ preset_id: 4 }); // 600
  await request(app).post(`/api/sessions/${s.session_id}/products`).set(as('staff')).send({ product_id: 4, quantity: 2 }); // 240
  const { rows: [cv] } = await pool.query('SELECT customer_voucher_id FROM customer_vouchers WHERE customer_id=1');
  const q = await request(app).post(`/api/sessions/${s.session_id}/quote`).set(as('staff')).send({ customer_voucher_id: cv.customer_voucher_id });
  assert.equal(q.body.voucher_amount, 600);
  assert.equal(q.body.net, 240);
  assert.match(q.body.promptpay.dataUrl, /^data:image\/png;base64,/);
});

test('FR-09/10: ลูกค้าลงทะเบียนเองต้องยินยอม PDPA และพนักงานค้นหาเบอร์แล้วเห็นประวัติแพ้', async () => {
  const bad = await request(app).post('/api/auth/customer/register').send({ customer_name: 'ก', phone: '0811111111', password: 'secret1' });
  assert.equal(bad.status, 400);
  const ok = await request(app).post('/api/auth/customer/register')
    .send({ customer_name: 'ลูกค้าใหม่', phone: '0811111111', password: 'secret1', pdpa_consent: true,
      health_consent: true, health: { chemical_allergy: 'yes', chemical_details: 'แพ้แอมโมเนีย' } });
  assert.equal(ok.status, 201);
  const me = await request(app).get('/api/me').set({ Authorization: `Bearer ${ok.body.accessToken}` });
  assert.equal(me.body.customer_name, 'ลูกค้าใหม่');
  // ลูกค้าเข้า API ของพนักงานไม่ได้
  assert.equal((await request(app).get('/api/products').set({ Authorization: `Bearer ${ok.body.accessToken}` })).status, 403);

  const found = await request(app).get('/api/customers?q=0811111111').set(as('staff'));
  assert.equal(found.body[0].has_allergy, true);
  assert.equal(found.body[0].allergy_alert, 'แพ้สารเคมี (ยืด/ดัด/ฟอก/ทำสี): แพ้แอมโมเนีย');
});

test('Security: ใส่รหัสผิดเกินกำหนดแล้วบัญชีถูกล็อก', async () => {
  for (let i = 0; i < 5; i += 1) await request(app).post('/api/auth/staff/login').send({ username: 'boss', password: 'wrong' });
  const r = await request(app).post('/api/auth/staff/login').send({ username: 'boss', password: 'staff1234' });
  assert.equal(r.status, 401);
  assert.match(r.body.error.message, /ล็อก/);
});

test('Manager ยกเลิกรายการที่เลือกผิด → คืนสต๊อกด้วย log RETURN', async () => {
  const s = await openSession();
  const r = await request(app).post(`/api/sessions/${s.session_id}/presets`).set(as('staff')).send({ preset_id: 1 });
  const detailId = r.body.order_detail.order_detail_id;
  assert.equal((await request(app).delete(`/api/sessions/${s.session_id}/lines/${detailId}`).set(as('staff')).send({ reason: 'ผิด' })).status, 403);
  const rev = await request(app).delete(`/api/sessions/${s.session_id}/lines/${detailId}`).set(as('manager')).send({ reason: 'เลือกผิด' });
  assert.equal(rev.status, 200, JSON.stringify(rev.body));
  assert.equal(await stock(1), 500);
  const { rows } = await pool.query(`SELECT COUNT(*) FROM inventory_logs WHERE transaction_type='RETURN'`);
  assert.equal(rows[0].count, 4);
});

test('GET /appointments supports from/to range and keeps ?date= behaviour', async () => {
  for (const t of ['2031-12-05T10:00:00', '2031-12-20T14:00:00', '2032-01-03T11:00:00']) {
    const r = await request(app).post('/api/appointments').set(as('staff')).send({ customer_id: 2, appointment_time: t });
    assert.equal(r.status, 201, JSON.stringify(r.body));
  }
  const range = await request(app).get('/api/appointments?from=2031-12-01&to=2032-01-01').set(as('staff'));
  assert.equal(range.status, 200);
  assert.equal(range.body.length, 2);
  const one = await request(app).get('/api/appointments?date=2031-12-20').set(as('staff'));
  assert.equal(one.body.length, 1);
  const bad = await request(app).get('/api/appointments?from=2026-12-01').set(as('staff'));
  assert.equal(bad.status, 400);
});
