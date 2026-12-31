// ลูกค้าเลื่อนนัดของตัวเอง + ดูโต๊ะว่างตอนเลื่อน + ดูบัตรกำนัลของตัวเอง (spec ส่วนที่ 2)
// ใช้ DATABASE_URL ตัวจริง (Neon ข้อมูลทดลอง) แต่ไม่แตะข้อมูลร้าน:
//  - ลูกค้าทดสอบเบอร์ 0990000800–0990000819 และโต๊ะทดสอบ ZR1–ZR2 ถูกลบก่อน-หลังทุกเทสต์
//  - ใช้วันที่ไกลในอนาคต (~910 วัน) ที่ไม่มีนัดจริง
import 'dotenv/config';
import { test, beforeEach, after } from 'node:test';
import assert from 'node:assert/strict';

process.env.NODE_ENV = 'test';
process.env.BOOKING_MAX_DAYS = '2000'; // จองวันไกล ๆ เพื่อไม่ชนข้อมูลอื่น (ระบบจริง 365 วัน)

const { default: request } = await import('supertest');
const { createApp } = await import('../src/app.js');
const { pool } = await import('../src/db/pool.js');
const { signAccessToken } = await import('../src/middleware/auth.js');
const { listStylists } = await import('../src/lib/stylists.js');

const app = createApp();
const PHONES = Array.from({ length: 20 }, (_, i) => `09900008${String(i).padStart(2, '0')}`);
const TABLES = ['ZR1', 'ZR2'];
/** วันจันทร์ (เวลาไทย) ไกลในอนาคต และวันอาทิตย์ถัดไป */
const dayOf = (ms, wanted) => { let t = ms; while (new Date(t).toLocaleDateString('en-US', { timeZone: 'Asia/Bangkok', weekday: 'short' }) !== wanted) t += 86400000; return new Date(t).toLocaleDateString('sv-SE', { timeZone: 'Asia/Bangkok' }); };
const MON = dayOf(Date.now() + 910 * 86400000, 'Mon');
const SUN = dayOf(Date.now() + 910 * 86400000, 'Sun');
const at = (hhmm, day = MON) => `${day}T${hhmm}:00`;
/** เวลา HH:MM (เวลาไทย) ของ appointment_time ที่ API ส่งกลับ */
const hm = (v) => new Date(v).toLocaleTimeString('en-GB', { timeZone: 'Asia/Bangkok', hour: '2-digit', minute: '2-digit' });

async function cleanup() {
  const ids = (await pool.query('SELECT customer_id FROM customers WHERE phone = ANY($1)', [PHONES])).rows.map((r) => r.customer_id);
  if (ids.length) {
    await pool.query('DELETE FROM appointments WHERE customer_id = ANY($1)', [ids]);
    await pool.query('DELETE FROM customers WHERE customer_id = ANY($1)', [ids]);
  }
  await pool.query('DELETE FROM appointments WHERE table_number = ANY($1)', [TABLES]);
  await pool.query('DELETE FROM salon_tables WHERE table_number = ANY($1)', [TABLES]);
}
beforeEach(async () => {
  await cleanup();
  await pool.query(`INSERT INTO salon_tables (table_number, display_name) VALUES ('ZR1', 'โต๊ะเลื่อน 1'), ('ZR2', 'โต๊ะเลื่อน 2')`);
});
after(async () => { await cleanup(); await pool.end(); });

let n = 0;
async function customer() {
  const { rows: [c] } = await pool.query(
    `INSERT INTO customers (customer_name, phone) VALUES ('ลูกค้าทดสอบ เลื่อนนัด', $1) RETURNING customer_id`, [PHONES[n++ % PHONES.length]]);
  return c.customer_id;
}
const auth = (id) => ({ Authorization: `Bearer ${signAccessToken({ kind: 'customer', sub: id, name: 'ลูกค้าทดสอบ' })}` });
const short = async () => (await pool.query('SELECT service_id, duration_minutes FROM services WHERE duration_minutes <= 60 ORDER BY service_id LIMIT 1')).rows[0];
async function bookFor(id, body) {
  const r = await request(app).post('/api/me/appointments').set(auth(id)).send(body);
  assert.equal(r.status, 201, JSON.stringify(r.body));
  return r.body;
}
const move = (id, apptId, body) => request(app).patch(`/api/me/appointments/${apptId}`).set(auth(id)).send(body);

test('moving my own booking 30 minutes later keeps my stylist and table', async () => {
  const svc = await short();
  const [s1] = await listStylists(pool);
  const id = await customer();
  const a = await bookFor(id, { service_ids: [svc.service_id], staff_id: s1.staff_id, appointment_time: at('11:00'), table_mode: 'manual', table_number: 'ZR1' });
  await pool.query(`UPDATE appointments SET status='CONFIRMED' WHERE appointment_id=$1`, [a.appointment_id]);
  const r = await move(id, a.appointment_id, { appointment_time: at('11:30'), staff_id: s1.staff_id, table_mode: 'manual', table_number: 'ZR1' });
  assert.equal(r.status, 200, JSON.stringify(r.body));
  assert.equal(r.body.status, 'PENDING', 'ร้านต้องยืนยันใหม่');
  assert.equal(r.body.table_number, 'ZR1');
  assert.ok(Array.isArray(r.body.services));
  const mine = (await request(app).get('/api/me/appointments').set(auth(id))).body.find((x) => x.appointment_id === a.appointment_id);
  assert.equal(hm(mine.appointment_time), '11:30');
  assert.equal(mine.table_display_name, 'โต๊ะเลื่อน 1');
});

test('moving onto another customer\'s busy stylist fails and keeps the original time', async () => {
  const svc = await short();
  const [s1, s2] = await listStylists(pool);
  const other = await customer();
  await bookFor(other, { service_ids: [svc.service_id], staff_id: s1.staff_id, appointment_time: at('14:00') });
  const id = await customer();
  const a = await bookFor(id, { service_ids: [svc.service_id], staff_id: s2.staff_id, appointment_time: at('12:00') });
  const r = await move(id, a.appointment_id, { appointment_time: at('14:00'), staff_id: s1.staff_id });
  assert.equal(r.status, 409, JSON.stringify(r.body));
  assert.equal(r.body.error.code, 'STYLIST_BUSY');
  const mine = (await request(app).get('/api/me/appointments').set(auth(id))).body.find((x) => x.appointment_id === a.appointment_id);
  assert.equal(hm(mine.appointment_time), '12:00');
  assert.equal(mine.staff_id, s2.staff_id);
});

test('nobody can move someone else\'s booking, and cancelled bookings cannot move', async () => {
  const svc = await short();
  const owner = await customer();
  const a = await bookFor(owner, { service_ids: [svc.service_id], appointment_time: at('15:00') });
  const stranger = await customer();
  const r = await move(stranger, a.appointment_id, { appointment_time: at('16:00') });
  assert.ok([400, 404].includes(r.status), JSON.stringify(r.body));
  await request(app).post(`/api/me/appointments/${a.appointment_id}/cancel`).set(auth(owner));
  const c = await move(owner, a.appointment_id, { appointment_time: at('16:00') });
  assert.equal(c.status, 400, JSON.stringify(c.body));
  assert.equal(c.body.error.message, 'เลื่อนนัดนี้ไม่ได้');
});

test('moving to Sunday 10:00 is outside opening hours', async () => {
  const svc = await short();
  const id = await customer();
  const a = await bookFor(id, { service_ids: [svc.service_id], appointment_time: at('10:00') });
  const r = await move(id, a.appointment_id, { appointment_time: at('10:00', SUN) });
  assert.equal(r.status, 400, JSON.stringify(r.body));
  assert.equal(r.body.error.code, 'OUTSIDE_HOURS');
});

test('table list for moving ignores my own booking', async () => {
  const svc = await short();
  const id = await customer();
  const a = await bookFor(id, { service_ids: [svc.service_id], appointment_time: at('17:00'), table_mode: 'manual', table_number: 'ZR2' });
  const r = await request(app).get(`/api/me/appointments/${a.appointment_id}/tables`).query({ date: MON, time: '17:00' }).set(auth(id));
  assert.equal(r.status, 200, JSON.stringify(r.body));
  assert.equal(r.body.tables.find((t) => t.table_number === 'ZR2').available, true);
  const stranger = await customer();
  const s = await request(app).get(`/api/me/appointments/${a.appointment_id}/tables`).query({ date: MON, time: '17:00' }).set(auth(stranger));
  assert.equal(s.status, 404);
});

test('my vouchers is a list for a new customer', async () => {
  const id = await customer();
  const r = await request(app).get('/api/me/vouchers').set(auth(id));
  assert.equal(r.status, 200, JSON.stringify(r.body));
  assert.ok(Array.isArray(r.body));
});

test('my appointments list carries the booking length so the reschedule form can offer valid times', async () => {
  const { rows: two } = await pool.query('SELECT service_id, COALESCE(duration_minutes, 60) AS m FROM services ORDER BY service_id LIMIT 2');
  const id = await customer();
  const a = await bookFor(id, { service_ids: two.map((s) => s.service_id), appointment_time: at('10:00') });
  const r = await request(app).get('/api/me/appointments').set(auth(id));
  assert.equal(r.status, 200);
  const mine = r.body.find((x) => x.appointment_id === a.appointment_id);
  assert.equal(mine.total_minutes, two.reduce((s, x) => s + Number(x.m), 0));
});

test('rescheduling keeps a booked stylist who is not on the stylist list, e.g. a manager (BUG-16)', async () => {
  const svc = await short();
  const { rows: [mgr] } = await pool.query(`SELECT s.staff_id FROM staff s JOIN roles r USING (role_id) WHERE r.role_name='manager' AND s.is_active ORDER BY s.staff_id LIMIT 1`);
  const id = await customer();
  const { rows: [a] } = await pool.query(
    `INSERT INTO appointments (customer_id, service_id, staff_id, appointment_time, status) VALUES ($1,$2,$3,$4::timestamp,'CONFIRMED') RETURNING appointment_id`,
    [id, svc.service_id, mgr.staff_id, `${MON} 11:00:00`]);
  const r = await move(id, a.appointment_id, { appointment_time: at('13:00') });
  assert.equal(r.status, 200, JSON.stringify(r.body));
  assert.equal(r.body.staff_id, mgr.staff_id);
  // เลือกช่างใหม่ที่ไม่อยู่ในรายชื่อช่าง ยังถูกปฏิเสธ
  const bad = await move(id, a.appointment_id, { appointment_time: at('14:00'), staff_id: mgr.staff_id });
  assert.equal(bad.status, 200, 'sending the same stylist back is not a change');
  const { rows: [other] } = await pool.query(`SELECT s.staff_id FROM staff s JOIN roles r USING (role_id) WHERE r.role_name='manager' AND s.is_active AND s.staff_id<>$1 ORDER BY s.staff_id LIMIT 1`, [mgr.staff_id]);
  if (other) {
    const r2 = await move(id, a.appointment_id, { appointment_time: at('15:00'), staff_id: other.staff_id });
    assert.equal(r2.status, 400, JSON.stringify(r2.body));
  }
});
