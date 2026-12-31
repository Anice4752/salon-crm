// ข้อมูลสุขภาพที่ลูกค้าแจ้ง (spec ส่วนที่ 4): สมัครต้องยินยอมเก็บข้อมูลสุขภาพ, แก้ได้จากหน้าบัญชีโดยเพิ่มฉบับใหม่ (ฉบับเก่ายังอยู่),
// แถบเตือนแพ้ = ข้อความที่พนักงานเขียน + ฉบับล่าสุดของลูกค้า, ลูกค้าแก้ช่อง allergies ของพนักงานไม่ได้
// ใช้ DATABASE_URL ตัวจริง (Neon ข้อมูลทดลอง) แต่ไม่แตะข้อมูลร้าน: ลูกค้าทดสอบเบอร์ 0990001000–0990001019 ถูกลบก่อน-หลังทุกเทสต์
import 'dotenv/config';
import { test, beforeEach, after } from 'node:test';
import assert from 'node:assert/strict';

process.env.NODE_ENV = 'test';
process.env.BOOKING_MAX_DAYS = '2000'; // จองวันไกล ๆ เพื่อไม่ชนข้อมูลอื่น (ระบบจริง 365 วัน)

const { default: request } = await import('supertest');
const { createApp } = await import('../src/app.js');
const { pool } = await import('../src/db/pool.js');
const { signAccessToken } = await import('../src/middleware/auth.js');

const app = createApp();
const PHONES = Array.from({ length: 20 }, (_, i) => `09900010${String(i).padStart(2, '0')}`);

async function cleanup() {
  const ids = (await pool.query('SELECT customer_id FROM customers WHERE phone = ANY($1)', [PHONES])).rows.map((r) => r.customer_id);
  if (!ids.length) return;
  await pool.query('DELETE FROM refresh_tokens WHERE customer_id = ANY($1)', [ids]);
  await pool.query('DELETE FROM customers WHERE customer_id = ANY($1)', [ids]); // customer_health_records ลบตาม (CASCADE)
}
beforeEach(cleanup);
after(async () => { await cleanup(); await pool.end(); });

const register = (body) => request(app).post('/api/auth/customer/register')
  .send({ customer_name: 'ลูกค้าทดสอบ สุขภาพ', password: '123456', pdpa_consent: true, ...body });
const auth = (id) => ({ Authorization: `Bearer ${signAccessToken({ kind: 'customer', sub: id, name: 'ลูกค้าทดสอบ' })}` });
async function staffAuth() {
  const { rows: [s] } = await pool.query(
    `SELECT s.staff_id, s.staff_name FROM staff s JOIN roles r USING (role_id) WHERE s.is_active AND r.role_name = 'staff' ORDER BY s.staff_id LIMIT 1`);
  return { Authorization: `Bearer ${signAccessToken({ kind: 'staff', sub: s.staff_id, role: 'staff', name: s.staff_name })}` };
}
const idOf = async (phone) => (await pool.query('SELECT customer_id, allergies FROM customers WHERE phone=$1', [phone])).rows[0];
const records = async (id) => (await pool.query('SELECT * FROM customer_health_records WHERE customer_id=$1 ORDER BY record_id', [id])).rows;

test('sign-up without health consent is refused', async () => {
  const r = await register({ phone: PHONES[0], health: { chemical_allergy: 'no' } });
  assert.equal(r.status, 400, JSON.stringify(r.body));
  assert.equal(r.body.error.code, 'HEALTH_CONSENT_REQUIRED');
  assert.equal(r.body.error.message, 'กรุณายินยอมให้ร้านเก็บข้อมูลสุขภาพ');
  assert.equal(await idOf(PHONES[0]), undefined);
});

test('sign-up that skips the health questions needs no health consent and stores no health record', async () => {
  const skipped = { chemical_allergy: null, chemical_details: null, product_allergy: null, product_details: null, service_allergies: [], conditions: ' ' };
  for (const [phone, health] of [[PHONES[8], skipped], [PHONES[9], undefined]]) {
    const r = await register({ phone, health, health_consent: false });
    assert.equal(r.status, 201, JSON.stringify(r.body));
    const { customer_id: id } = await idOf(phone);
    assert.equal((await records(id)).length, 0);
    assert.equal((await request(app).get('/api/me').set(auth(id))).body.health, null);
  }
  // คำตอบข้อเดียวก็เป็นข้อมูลสุขภาพ: ยังต้องยินยอม
  for (const health of [{ conditions: 'ไมเกรน' }, { service_allergies: ['ต่อขนตา'] }]) {
    assert.equal((await register({ phone: PHONES[0], health })).body.error.code, 'HEALTH_CONSENT_REQUIRED');
  }
});

test('sign-up with consent saves the first health record and leaves staff allergies empty', async () => {
  const r = await register({ phone: PHONES[1], health_consent: true, health: { chemical_allergy: 'yes', chemical_details: 'แพ้ PPD' } });
  assert.equal(r.status, 201, JSON.stringify(r.body));
  const c = await idOf(PHONES[1]);
  assert.equal(c.allergies, null);
  const rs = await records(c.customer_id);
  assert.equal(rs.length, 1);
  assert.equal(rs[0].source, 'register');
  assert.equal(rs[0].answers.chemical_details, 'แพ้ PPD');
  assert.equal(rs[0].alert_text, 'แพ้สารเคมี (ยืด/ดัด/ฟอก/ทำสี): แพ้ PPD');
  assert.ok(rs[0].consented_at);
});

test('editing health from the account adds a new record and keeps the old one', async () => {
  await register({ phone: PHONES[2], health_consent: true, health: { chemical_allergy: 'no' } });
  const { customer_id: id } = await idOf(PHONES[2]);
  const noConsent = await request(app).put('/api/me/health').set(auth(id)).send({ health: { product_allergy: 'yes', product_details: 'แชมพู A' } });
  assert.equal(noConsent.status, 400, JSON.stringify(noConsent.body));
  assert.equal(noConsent.body.error.code, 'HEALTH_CONSENT_REQUIRED');
  const r = await request(app).put('/api/me/health').set(auth(id))
    .send({ health_consent: true, health: { product_allergy: 'yes', product_details: 'แชมพู A' } });
  assert.equal(r.status, 201, JSON.stringify(r.body));
  assert.equal(r.body.source, 'account');
  const rs = await records(id);
  assert.deepEqual(rs.map((x) => x.source), ['register', 'account']);
  const me = (await request(app).get('/api/me').set(auth(id))).body;
  assert.equal(me.health.answers.product_details, 'แชมพู A');
  assert.equal(me.health.source, 'account');
});

test('a customer cannot change staff-written allergies through the profile', async () => {
  const { rows: [c] } = await pool.query(`INSERT INTO customers (customer_name, phone, allergies) VALUES ('ลูกค้าทดสอบ', $1, 'แพ้ PPD') RETURNING customer_id`, [PHONES[3]]);
  const r = await request(app).put('/api/me').set(auth(c.customer_id)).send({ customer_name: 'ลูกค้าทดสอบ', allergies: 'x' });
  assert.equal(r.status, 200, JSON.stringify(r.body));
  assert.equal((await idOf(PHONES[3])).allergies, 'แพ้ PPD');
});

test('the allergy alert shows staff notes and the latest customer answers together', async () => {
  const { rows: [c] } = await pool.query(`INSERT INTO customers (customer_name, phone, allergies) VALUES ('ลูกค้าทดสอบ แจ้งเตือน', $1, 'แพ้ PPD') RETURNING customer_id`, [PHONES[4]]);
  await request(app).put('/api/me/health').set(auth(c.customer_id)).send({ health_consent: true, health: { chemical_allergy: 'yes', chemical_details: 'แพ้แอมโมเนีย' } });
  const staff = await staffAuth();
  const found = (await request(app).get('/api/customers').query({ q: PHONES[4] }).set(staff)).body[0];
  assert.equal(found.has_allergy, true);
  assert.equal(found.allergy_alert, 'แพ้ PPD\nแพ้สารเคมี (ยืด/ดัด/ฟอก/ทำสี): แพ้แอมโมเนีย');
  assert.equal(found.allergies, 'แพ้ PPD', 'ช่องที่พนักงานแก้ยังเป็นข้อความเดิม');
  const detail = (await request(app).get(`/api/customers/${c.customer_id}`).set(staff)).body;
  assert.equal(detail.allergy_alert, found.allergy_alert);
  assert.equal(detail.health_records.length, 1);
  assert.equal(detail.health_records[0].source, 'account');
});

test('a customer from before this change keeps their alert and has no health record', async () => {
  const { rows: [c] } = await pool.query(`INSERT INTO customers (customer_name, phone, allergies) VALUES ('ลูกค้าเก่า', $1, 'แพ้แอมโมเนีย') RETURNING customer_id`, [PHONES[5]]);
  const found = (await request(app).get('/api/customers').query({ q: PHONES[5] }).set(await staffAuth())).body[0];
  assert.equal(found.allergy_alert, 'แพ้แอมโมเนีย');
  assert.equal(found.has_allergy, true);
  const me = (await request(app).get('/api/me').set(auth(c.customer_id))).body;
  assert.equal(me.health, null);
});

test('a customer with no allergy anywhere has no alert', async () => {
  await register({ phone: PHONES[6], health_consent: true, health: { chemical_allergy: 'no', product_allergy: 'no', service_allergies: ['ไม่เคยแพ้'] } });
  const found = (await request(app).get('/api/customers').query({ q: PHONES[6] }).set(await staffAuth())).body[0];
  assert.equal(found.allergy_alert, null);
  assert.equal(found.has_allergy, false);
});

test('the appointment list flags a customer whose allergy is only in their health answers', async () => {
  await register({ phone: PHONES[7], health_consent: true, health: { chemical_allergy: 'yes', chemical_details: 'แพ้ไฮโดรเจน' } });
  const { customer_id: id } = await idOf(PHONES[7]);
  const day = new Date(Date.now() + 930 * 86400000).toLocaleDateString('sv-SE', { timeZone: 'Asia/Bangkok' });
  await pool.query(`INSERT INTO appointments (customer_id, appointment_time, status) VALUES ($1, $2, 'CONFIRMED')`, [id, `${day} 15:00:00`]);
  try {
    const row = (await request(app).get('/api/appointments').query({ date: day }).set(await staffAuth())).body.find((a) => a.customer_id === id);
    assert.equal(row.has_allergy, true);
    assert.equal(row.allergy_alert, 'แพ้สารเคมี (ยืด/ดัด/ฟอก/ทำสี): แพ้ไฮโดรเจน');
  } finally {
    await pool.query('DELETE FROM appointments WHERE customer_id=$1', [id]);
  }
});
