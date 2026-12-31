// กันจองทับเวลา: ช่างหนึ่งคนรับได้ทีละคิว นับเวลาตามบริการที่จอง; "ไม่ระบุช่าง" ต้องเหลือช่างว่างอย่างน้อย 1 คน
// ใช้ DATABASE_URL ตัวจริง (Neon ข้อมูลทดลอง) แต่ไม่แตะข้อมูลของร้าน:
//  - ลูกค้าทดสอบเบอร์ 0990000600–0990000609 ถูกลบก่อน-หลังทุกเทสต์ (นัดของลูกค้าทดสอบถูกลบด้วย)
//  - ใช้วันที่ไกลในอนาคต (~900 วัน) ที่ไม่มีนัดจริง
//  - ไม่เรียก endpoint ที่เขียน audit_logs
import 'dotenv/config';
import { test, before, beforeEach, after } from 'node:test';
import assert from 'node:assert/strict';

process.env.NODE_ENV = 'test';
process.env.BOOKING_MAX_DAYS = '2000'; // จองวันไกล ๆ เพื่อไม่ชนข้อมูลอื่น (ระบบจริง 365 วัน)

const { default: request } = await import('supertest');
const { createApp } = await import('../src/app.js');
const { pool } = await import('../src/db/pool.js');
const { signAccessToken } = await import('../src/middleware/auth.js');
const { listStylists } = await import('../src/lib/stylists.js');

const app = createApp();
const PHONES = Array.from({ length: 10 }, (_, i) => `09900006${String(i).padStart(2, '0')}`);
/** วันที่ (เวลาไทย) ที่ไม่ใช่วันอาทิตย์ — อาทิตย์ร้านเปิด 13:00 เทสต์ที่จองช่วงเช้าจะล้ม */
const weekday = (ms) => { let t = ms; while (new Date(t).toLocaleDateString('en-US', { timeZone: 'Asia/Bangkok', weekday: 'short' }) === 'Sun') t += 86400000; return new Date(t).toLocaleDateString('sv-SE', { timeZone: 'Asia/Bangkok' }); };
const DAY = weekday(Date.now() + 900 * 86400000);
const at = (hhmm) => `${DAY}T${hhmm}:00`;

// เทสต์ในไฟล์นี้ตรวจเรื่องช่าง — นัดจองโต๊ะให้อัตโนมัติด้วย จึงเพิ่มโต๊ะทดสอบ ZO1–ZO8 ให้โต๊ะไม่เต็มก่อนช่าง (ลบทิ้งหลังจบ)
const SPARE_TABLES = Array.from({ length: 8 }, (_, i) => `ZO${i + 1}`);

async function cleanup() {
  const ids = (await pool.query('SELECT customer_id FROM customers WHERE phone = ANY($1)', [PHONES])).rows.map((r) => r.customer_id);
  if (!ids.length) return;
  await pool.query('DELETE FROM appointments WHERE customer_id = ANY($1)', [ids]);
  await pool.query('DELETE FROM refresh_tokens WHERE customer_id = ANY($1)', [ids]);
  await pool.query('DELETE FROM customers WHERE customer_id = ANY($1)', [ids]);
}
before(async () => {
  await pool.query('INSERT INTO salon_tables (table_number) SELECT unnest($1::text[]) ON CONFLICT DO NOTHING', [SPARE_TABLES]);
});
beforeEach(cleanup);
after(async () => {
  await cleanup();
  await pool.query('DELETE FROM appointments WHERE table_number = ANY($1)', [SPARE_TABLES]);
  await pool.query('DELETE FROM salon_tables WHERE table_number = ANY($1)', [SPARE_TABLES]);
  await pool.end();
});

let n = 0;
async function customer() {
  const { rows: [c] } = await pool.query(
    `INSERT INTO customers (customer_name, phone) VALUES ('ลูกค้าทดสอบ จองทับ', $1) RETURNING customer_id`, [PHONES[n++ % PHONES.length]]);
  return c.customer_id;
}
const auth = (id) => ({ Authorization: `Bearer ${signAccessToken({ kind: 'customer', sub: id, name: 'ลูกค้าทดสอบ' })}` });
const book = async (body) => { const id = await customer(); return request(app).post('/api/me/appointments').set(auth(id)).send(body); };
async function staffAuth() {
  const { rows: [s] } = await pool.query(
    `SELECT s.staff_id, s.staff_name FROM staff s JOIN roles r USING (role_id) WHERE s.is_active AND r.role_name='staff' ORDER BY s.staff_id LIMIT 1`);
  return { Authorization: `Bearer ${signAccessToken({ kind: 'staff', sub: s.staff_id, role: 'staff', name: s.staff_name })}` };
}
/** บริการยาว (≥ 90 นาที) และบริการสั้น (≤ 45 นาที) จากข้อมูลร้าน */
async function services() {
  const long = (await pool.query('SELECT service_id, duration_minutes FROM services WHERE duration_minutes >= 90 ORDER BY service_id LIMIT 1')).rows[0];
  const short = (await pool.query('SELECT service_id, duration_minutes FROM services WHERE duration_minutes <= 45 ORDER BY service_id LIMIT 1')).rows[0];
  return { long, short };
}
const hhmm = (startHHMM, plus) => { const [h, m] = startHHMM.split(':').map(Number); const t = h * 60 + m + plus; return `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`; };

test('same stylist cannot be booked while busy with another customer', async () => {
  const { long } = await services();
  const [s1, s2] = await listStylists(pool);
  assert.equal((await book({ service_ids: [long.service_id], staff_id: s1.staff_id, appointment_time: at('11:00') })).status, 201);
  const clash = await book({ service_ids: [long.service_id], staff_id: s1.staff_id, appointment_time: at(hhmm('11:00', 30)) });
  assert.equal(clash.status, 409, JSON.stringify(clash.body));
  assert.equal(clash.body.error.code, 'STYLIST_BUSY');
  assert.match(clash.body.error.message, new RegExp(`${s1.staff_name} ไม่ว่างช่วงเวลานี้`));
  // คนละช่าง เวลาเดียวกัน → ได้
  assert.equal((await book({ service_ids: [long.service_id], staff_id: s2.staff_id, appointment_time: at(hhmm('11:00', 30)) })).status, 201);
  // ช่างคนเดิม ต่อจากคิวแรกพอดี → ได้
  assert.equal((await book({ service_ids: [long.service_id], staff_id: s1.staff_id, appointment_time: at(hhmm('11:00', long.duration_minutes)) })).status, 201);
});

test('a long booking cannot run into the stylist\'s next booking', async () => {
  const { long, short } = await services();
  const [s1] = await listStylists(pool);
  assert.equal((await book({ service_ids: [short.service_id], staff_id: s1.staff_id, appointment_time: at('14:00') })).status, 201);
  const r = await book({ service_ids: [long.service_id], staff_id: s1.staff_id, appointment_time: at(hhmm('14:00', -30)) });
  assert.equal(r.status, 409, JSON.stringify(r.body));
});

test('several services add up their time', async () => {
  const { long, short } = await services();
  const [s1] = await listStylists(pool);
  assert.equal((await book({ service_ids: [short.service_id, long.service_id], staff_id: s1.staff_id, appointment_time: at('10:00') })).status, 201);
  const r = await book({ service_ids: [short.service_id], staff_id: s1.staff_id, appointment_time: at(hhmm('10:00', long.duration_minutes)) });
  assert.equal(r.status, 409, 'ยังอยู่ในบริการที่สอง: ' + JSON.stringify(r.body));
});

test('no-preference booking needs a free stylist, and it holds one', async () => {
  const { short } = await services();
  const stylists = await listStylists(pool);
  for (const s of stylists.slice(1)) {
    assert.equal((await book({ service_ids: [short.service_id], staff_id: s.staff_id, appointment_time: at('16:00') })).status, 201);
  }
  // เหลือช่างว่าง 1 คน → ไม่ระบุช่างจองได้ 1 คิว
  assert.equal((await book({ service_ids: [short.service_id], appointment_time: at('16:00') })).status, 201);
  const full = await book({ service_ids: [short.service_id], appointment_time: at('16:00') });
  assert.equal(full.status, 409, JSON.stringify(full.body));
  assert.equal(full.body.error.code, 'FULLY_BOOKED');
  assert.equal(full.body.error.message, 'ช่วงเวลานี้คิวเต็ม กรุณาเลือกเวลาอื่น');
  // ช่างคนสุดท้ายถูกกันไว้ให้คิวไม่ระบุช่างแล้ว
  const last = await book({ service_ids: [short.service_id], staff_id: stylists[0].staff_id, appointment_time: at('16:00') });
  assert.equal(last.status, 409, JSON.stringify(last.body));
  assert.equal(last.body.error.code, 'FULLY_BOOKED');
});

test('cancelled booking frees the stylist', async () => {
  const { long } = await services();
  const [s1] = await listStylists(pool);
  const id = await customer();
  const first = await request(app).post('/api/me/appointments').set(auth(id)).send({ service_ids: [long.service_id], staff_id: s1.staff_id, appointment_time: at('12:00') });
  assert.equal(first.status, 201);
  await request(app).post(`/api/me/appointments/${first.body.appointment_id}/cancel`).set(auth(id));
  assert.equal((await book({ service_ids: [long.service_id], staff_id: s1.staff_id, appointment_time: at('12:00') })).status, 201);
});

test('staff-created appointment is checked too', async () => {
  const { long } = await services();
  const [s1] = await listStylists(pool);
  assert.equal((await book({ service_ids: [long.service_id], staff_id: s1.staff_id, appointment_time: at('13:00') })).status, 201);
  const r = await request(app).post('/api/appointments').set(await staffAuth())
    .send({ customer_id: await customer(), service_id: long.service_id, staff_id: s1.staff_id, appointment_time: at(hhmm('13:00', 30)) });
  assert.equal(r.status, 409, JSON.stringify(r.body));
});

test('staff cannot move a booking onto a busy stylist', async () => {
  const { long } = await services();
  const [s1, s2] = await listStylists(pool);
  assert.equal((await book({ service_ids: [long.service_id], staff_id: s1.staff_id, appointment_time: at('17:00') })).status, 201);
  const other = await book({ service_ids: [long.service_id], staff_id: s2.staff_id, appointment_time: at('17:00') });
  const r = await request(app).patch(`/api/appointments/${other.body.appointment_id}`).set(await staffAuth()).send({ staff_id: s1.staff_id });
  assert.equal(r.status, 409, JSON.stringify(r.body));
  // ยืนยันนัดเดิม (ไม่ได้ย้ายช่าง) ยังทำได้
  assert.equal((await request(app).patch(`/api/appointments/${other.body.appointment_id}`).set(await staffAuth()).send({ status: 'CONFIRMED' })).status, 200);
});

test('public availability lists busy times without customer details', async () => {
  const { long } = await services();
  const [s1] = await listStylists(pool);
  await book({ service_ids: [long.service_id], staff_id: s1.staff_id, appointment_time: at('11:00') });
  await book({ service_ids: [long.service_id], appointment_time: at('15:00') });
  const r = await request(app).get('/api/public/availability').query({ date: DAY });
  assert.equal(r.status, 200, JSON.stringify(r.body));
  assert.deepEqual(r.body.busy, [
    { staff_id: s1.staff_id, start: '11:00', end: hhmm('11:00', long.duration_minutes) },
    { staff_id: null, start: '15:00', end: hhmm('15:00', long.duration_minutes) },
  ]);
  assert.equal(r.headers['cache-control'], 'no-store');
  assert.equal((await request(app).get('/api/public/availability').query({ date: '2026-02-31' })).status, 400);
});

// ---------------- ลูกค้าคนเดียวจองทับตัวเองไม่ได้ (spec ส่วน 6 ข้อ 3) ----------------
const bookAs = (id, body) => request(app).post('/api/me/appointments').set(auth(id)).send(body);

test('a customer cannot book two overlapping appointments, even with different stylists', async () => {
  const { long, short } = await services();
  const [s1, s2] = await listStylists(pool);
  const id = await customer();
  assert.equal((await bookAs(id, { service_ids: [long.service_id], staff_id: s1.staff_id, appointment_time: at('11:00') })).status, 201);
  const r = await bookAs(id, { service_ids: [short.service_id], staff_id: s2.staff_id, appointment_time: at('11:30') });
  assert.equal(r.status, 409, JSON.stringify(r.body));
  assert.equal(r.body.error.code, 'DUPLICATE_APPOINTMENT');
  assert.equal(r.body.error.message, 'คุณมีนัดช่วงเวลานี้อยู่แล้ว');
});

test('a customer can book back-to-back appointments', async () => {
  const { short } = await services();
  const [s1, s2] = await listStylists(pool);
  const id = await customer();
  assert.equal((await bookAs(id, { service_ids: [short.service_id], staff_id: s1.staff_id, appointment_time: at('11:00') })).status, 201);
  const next = await bookAs(id, { service_ids: [short.service_id], staff_id: s2.staff_id, appointment_time: at(hhmm('11:00', short.duration_minutes)) });
  assert.equal(next.status, 201, JSON.stringify(next.body));
});

test('after cancelling, the customer can book the same time again', async () => {
  const { short } = await services();
  const [s1] = await listStylists(pool);
  const id = await customer();
  const first = await bookAs(id, { service_ids: [short.service_id], staff_id: s1.staff_id, appointment_time: at('15:00') });
  assert.equal(first.status, 201);
  await request(app).post(`/api/me/appointments/${first.body.appointment_id}/cancel`).set(auth(id));
  assert.equal((await bookAs(id, { service_ids: [short.service_id], staff_id: s1.staff_id, appointment_time: at('15:00') })).status, 201);
});

test('staff cannot create an appointment that overlaps the same customer', async () => {
  const { long, short } = await services();
  const [s1, s2] = await listStylists(pool);
  const id = await customer();
  assert.equal((await bookAs(id, { service_ids: [long.service_id], staff_id: s1.staff_id, appointment_time: at('12:00') })).status, 201);
  const r = await request(app).post('/api/appointments').set(await staffAuth())
    .send({ customer_id: id, service_id: short.service_id, staff_id: s2.staff_id, appointment_time: at('12:30') });
  assert.equal(r.status, 409, JSON.stringify(r.body));
  assert.equal(r.body.error.code, 'DUPLICATE_APPOINTMENT');
});

test('a cancelled booking cannot be brought back by a stale "confirm", so it cannot clash or land outside shop hours (BUG-15, U4)', async () => {
  const { short } = await services();
  const id = await customer();
  const post = (body) => request(app).post('/api/me/appointments').set(auth(id)).send(body);
  // คนละโต๊ะ เพื่อให้เหลือแค่กฎ "ลูกค้าคนเดียวกันจองเวลาซ้อน" ที่จับได้
  const first = await post({ service_ids: [short.service_id], appointment_time: at('11:00'), table_mode: 'manual', table_number: 'ZO1' });
  assert.equal(first.status, 201, JSON.stringify(first.body));
  await request(app).post(`/api/me/appointments/${first.body.appointment_id}/cancel`).set(auth(id));
  assert.equal((await post({ service_ids: [short.service_id], appointment_time: at('11:00'), table_mode: 'manual', table_number: 'ZO2' })).status, 201);
  const staff = await staffAuth();
  const reopen = await request(app).patch(`/api/appointments/${first.body.appointment_id}`).set(staff).send({ status: 'CONFIRMED' });
  assert.equal(reopen.status, 409, JSON.stringify(reopen.body));
  assert.equal(reopen.body.error.code, 'APPOINTMENT_CLOSED');
  // นอกเวลาเปิดร้าน: นัดที่ยกเลิกไว้ตอน 03:00
  const { rows: [night] } = await pool.query(
    `INSERT INTO appointments (customer_id, service_id, appointment_time, status) VALUES ($1,$2,$3::timestamp,'CANCELLED') RETURNING appointment_id`,
    [id, short.service_id, `${DAY} 03:00:00`]);
  const closed = await request(app).patch(`/api/appointments/${night.appointment_id}`).set(staff).send({ status: 'CONFIRMED' });
  assert.equal(closed.status, 409, JSON.stringify(closed.body));
  assert.equal(closed.body.error.code, 'APPOINTMENT_CLOSED');
});
