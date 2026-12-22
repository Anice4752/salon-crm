// BUG-10..14: ข้อมูลผิดต้องได้ 400/413 ข้อความไทย (ไม่ใช่ 500) และราคาว่างต้องไม่ถูกบันทึกเป็น 0
// เทสต์นี้ COMMIT จริง (สร้างสินค้า/บริการ) จึงบังคับ TEST_DATABASE_URL เท่านั้น — ห้ามชี้ไป Neon
import { test, after } from 'node:test';
import assert from 'node:assert/strict';

if (!process.env.TEST_DATABASE_URL) throw new Error('ต้องตั้ง TEST_DATABASE_URL (ฐานข้อมูลทดสอบ) — ห้ามใช้ DATABASE_URL จริง');
process.env.NODE_ENV = 'test';
process.env.DATABASE_URL = process.env.TEST_DATABASE_URL;

const { default: request } = await import('supertest');
const { createApp } = await import('../src/app.js');
const { signAccessToken } = await import('../src/middleware/auth.js');
const { pool } = await import('../src/db/pool.js');

after(() => pool.end());

const app = createApp();
const auth = (role) => ({ Authorization: `Bearer ${signAccessToken({ kind: 'staff', sub: 1, role, name: 'test' })}` });
const THAI = /[\u0E00-\u0E7F]/;
const refused = (res, status = 400) => {
  assert.equal(res.status, status, JSON.stringify(res.body));
  assert.match(res.body.error.message, THAI);
  assert.ok(res.body.error.code);
};

test('id ที่ไม่ใช่ตัวเลข (22P02) ได้ 400 ข้อความไทย', async () => {
  refused(await request(app).get('/api/customers/abc').set(auth('staff')));
  refused(await request(app).get('/api/customers/1.5').set(auth('staff')));
  refused(await request(app).put('/api/vouchers/abc').set(auth('admin')).send({}));
});

test('เวลาไม่มีจริง 99:99 ได้ 400', async () => {
  refused(await request(app).get('/api/public/tables?date=2099-01-05&time=99:99&service_ids=1'));
  refused(await request(app).get('/api/public/tables?date=2099-01-05&time=24:61&service_ids=1'));
  refused(await request(app).post('/api/appointments').set(auth('staff')).send({ customer_id: 1, appointment_time: '2099-01-05T99:99' }));
});

test('วันที่ไม่มีจริง YYYY-02-30 ได้ 400', async () => {
  refused(await request(app).get('/api/appointments?date=2099-02-30').set(auth('staff')));
  refused(await request(app).post('/api/appointments').set(auth('staff')).send({ customer_id: 1, appointment_time: '2099-02-30T11:00' }));
  const promo = { promo_name: 'x', discount_type: 'FIXED', discount_value: 10, min_spend: 0, start_date: '2098-02-30', end_date: '2099-03-31' };
  refused(await request(app).post('/api/promotions').set(auth('manager')).send(promo));
});

test('ตัวเลขเกิน NUMERIC(10,2) (1e9) ได้ 400', async () => {
  const sane = { product_name: 'ทดสอบเกินช่วง', unit: 'ชิ้น', price: 1, min_stock_level: 0 };
  refused(await request(app).post('/api/products').set(auth('admin')).send({ ...sane, price: 1e9 }));
  refused(await request(app).post('/api/products').set(auth('admin')).send({ ...sane, min_stock_level: 1e9 }));
  refused(await request(app).post('/api/services').set(auth('admin')).send({ service_name: 'ทดสอบเกินช่วง', price: 1e9 }));
  refused(await request(app).post('/api/products/1/adjust').set(auth('manager')).send({ type: 'PURCHASE', quantity: 1e9, reason: 'ทดสอบ' }));
  refused(await request(app).post('/api/purchase-orders').set(auth('manager')).send({ items: [{ product_id: 1, quantity_ordered: 1e9, unit_cost: 1 }] }));
  refused(await request(app).post('/api/purchase-orders').set(auth('manager')).send({ items: [{ product_id: 1, quantity_ordered: 1, unit_cost: 1e9 }] }));
});

test('JSON เสียได้ 400 ข้อความไทย ไม่ส่งข้อความอังกฤษของ body-parser', async () => {
  const res = await request(app).post('/api/customers').set(auth('staff')).set('Content-Type', 'application/json').send('{"customer_name": "x",');
  refused(res);
  assert.doesNotMatch(res.body.error.message, /JSON at|Unexpected|token/i);
});

test('body เกิน 1 MB ได้ 413', async () => {
  refused(await request(app).post('/api/customers').set(auth('staff')).send({ customer_name: 'x', phone: '0999999999', notes: 'ก'.repeat(1_100_000) }), 413);
});

test('ราคาว่างถูกปฏิเสธ แต่ราคา 0 ใช้ได้', async () => {
  const tag = Date.now();
  for (const price of ['', null, undefined]) {
    const p = { product_name: `ทดสอบราคาว่าง ${tag}`, unit: 'ชิ้น', min_stock_level: 0, ...(price === undefined ? {} : { price }) };
    const r = await request(app).post('/api/products').set(auth('admin')).send(p);
    refused(r);
    assert.ok(JSON.stringify(r.body).includes('กรุณากรอกราคา'), JSON.stringify(r.body));
    const s = await request(app).post('/api/services').set(auth('admin')).send({ service_name: `ทดสอบราคาว่าง ${tag}`, ...(price === undefined ? {} : { price }) });
    refused(s);
    assert.ok(JSON.stringify(s.body).includes('กรุณากรอกราคา'), JSON.stringify(s.body));
  }
  const ok = await request(app).post('/api/products').set(auth('admin')).send({ product_name: `ทดสอบราคา 0 ${tag}`, unit: 'ชิ้น', price: 0, min_stock_level: 0 });
  assert.equal(ok.status, 201, JSON.stringify(ok.body));
  const ok2 = await request(app).post('/api/services').set(auth('admin')).send({ service_name: `ทดสอบราคา 0 ${tag}`, price: 0 });
  assert.equal(ok2.status, 201, JSON.stringify(ok2.body));
  await pool.query('DELETE FROM products WHERE product_id=$1', [ok.body.product_id]);
  await pool.query('DELETE FROM services WHERE service_id=$1', [ok2.body.service_id]);
});

test('ข้อผิดพลาดฐานข้อมูลอื่นที่ไม่เกี่ยวกับข้อมูลที่ส่งมา ยังเป็น 500', async () => {
  const orig = pool.query;
  const origErr = console.error;
  console.error = () => {};
  pool.query = async () => { throw Object.assign(new Error('relation does not exist'), { code: '42P01' }); };
  try {
    const res = await request(app).get('/api/products').set(auth('staff'));
    assert.equal(res.status, 500);
    assert.equal(res.body.error.code, 'INTERNAL');
  } finally {
    pool.query = orig;
    console.error = origErr;
  }
});
