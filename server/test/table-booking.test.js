// สถานะโต๊ะต้องตรงกับการจอง (30 ธ.ค. 2026) — commit จริง จึงบังคับใช้ TEST_DATABASE_URL
import { test, after, afterEach } from 'node:test';
import assert from 'node:assert/strict';

if (!process.env.TEST_DATABASE_URL) throw new Error('ต้องตั้ง TEST_DATABASE_URL (ฐานข้อมูลทดสอบ) — ห้ามใช้ DATABASE_URL จริง');
process.env.NODE_ENV = 'test';
process.env.DATABASE_URL = process.env.TEST_DATABASE_URL;

const { default: request } = await import('supertest');
const { createApp } = await import('../src/app.js');
const { signAccessToken } = await import('../src/middleware/auth.js');
const { pool } = await import('../src/db/pool.js');
const app = createApp();
const { rows: [{ staff_id: sub }] } = await pool.query(`SELECT s.staff_id FROM staff s JOIN roles r USING (role_id) WHERE r.role_name='staff' AND s.is_active ORDER BY 1 LIMIT 1`);
const auth = { Authorization: `Bearer ${signAccessToken({ kind: 'staff', sub, role: 'staff', name: 'test' })}` };
const T = ['TB1', 'TB2'];
await pool.query(`INSERT INTO salon_tables (table_number) VALUES ('TB1'), ('TB2') ON CONFLICT DO NOTHING`);
const made = [];
let n = 0;
/** นัดที่เริ่มในอีก mins นาที (ติดลบ = เลยเวลาแล้ว) บริการ 60 นาที */
async function booking(mins, table = 'TB1') {
  const { rows: [c] } = await pool.query(`INSERT INTO customers (customer_name, phone) VALUES ('สมหญิง ใจดี ทดสอบ', $1) RETURNING customer_id`, [`09911188${String(n++).padStart(2, '0')}`]);
  made.push(c.customer_id);
  const { rows: [a] } = await pool.query(
    `INSERT INTO appointments (customer_id, appointment_time, status, table_number) VALUES ($1, LOCALTIMESTAMP + make_interval(mins => $2), 'CONFIRMED', $3) RETURNING appointment_id, customer_id`, [c.customer_id, mins, table]);
  return a;
}
const table = async (no = 'TB1') => (await request(app).get('/api/tables').set(auth)).body.find((t) => t.table_number === no);
const seat = (a, no) => request(app).post('/api/sessions').set(auth).send({ table_number: no, customer_id: a.customer_id, staff_id: sub, appointment_id: a.appointment_id });
const reserve = (no, body) => request(app).put(`/api/tables/${no}/reserve`).set(auth).send(body);
afterEach(async () => {
  const ids = made.splice(0);
  await pool.query('UPDATE service_sessions SET order_id=NULL WHERE customer_id = ANY($1)', [ids]);
  await pool.query('DELETE FROM orders WHERE customer_id = ANY($1)', [ids]);
  await pool.query('DELETE FROM service_sessions WHERE customer_id = ANY($1)', [ids]);
  await pool.query('DELETE FROM appointments WHERE customer_id = ANY($1)', [ids]);
  await pool.query('DELETE FROM customers WHERE customer_id = ANY($1)', [ids]);
  await pool.query('UPDATE salon_tables SET is_reserved=FALSE, reserved_note=NULL WHERE table_number = ANY($1)', [T]);
});
after(async () => { await pool.query('DELETE FROM salon_tables WHERE table_number = ANY($1)', [T]); await pool.end(); });
/** นัด ±2 ชม. จากตอนนี้ต้องยังเป็นวันเดียวกัน */
const nearMidnight = () => { const d = new Date().toLocaleTimeString('en-GB', { timeZone: 'Asia/Bangkok' }); return d < '02:05' || d > '21:55'; };

test('a table is reserved while its booking is near, with the full name and time; later bookings leave it free', async (t) => {
  if (nearMidnight()) return t.skip('ใกล้เที่ยงคืน');
  const a = await booking(30);
  let now = await table();
  assert.equal(now.status, 'RESERVED');
  assert.equal(now.next_appointment.customer_name, 'สมหญิง ใจดี ทดสอบ'); assert.match(now.next_appointment.time, /^\d\d:\d\d$/);
  assert.equal(now.next_appointment.due, true);
  await pool.query(`UPDATE appointments SET appointment_time = LOCALTIMESTAMP + INTERVAL '115 minutes' WHERE appointment_id=$1`, [a.appointment_id]);
  now = await table();
  assert.equal(now.status, 'FREE'); assert.equal(now.next_appointment.due, false);
});

const status = async (a) => (await pool.query('SELECT status FROM appointments WHERE appointment_id=$1', [a.appointment_id])).rows[0].status;
const shift = (a, mins) => pool.query('UPDATE appointments SET appointment_time = LOCALTIMESTAMP + make_interval(mins => $2) WHERE appointment_id=$1', [a.appointment_id, mins]);
const queue = async () => (await request(app).get('/api/appointments').set(auth)).body;
const patch = (a, body) => request(app).patch(`/api/appointments/${a.appointment_id}`).set(auth).send(body);

test('nobody came and staff forgot: the booking closes itself as a no-show once its time is over, and says so in the log', async (t) => {
  if (nearMidnight()) return t.skip('ใกล้เที่ยงคืน');
  const a = await booking(-50);
  const waiting = await table();
  assert.equal(waiting.status, 'RESERVED'); assert.equal(waiting.late_appointment.late_minutes, 50); assert.equal(await status(a), 'CONFIRMED');
  await shift(a, -61);
  const now = await table();
  assert.equal(now.status, 'FREE'); assert.equal(now.late_appointment, null); assert.equal(await status(a), 'NO_SHOW');
  await table(); // รอบถัดไปไม่จดซ้ำ
  const log = await pool.query(`SELECT staff_id FROM audit_logs WHERE action='AUTO_NO_SHOW' AND target_id=$1`, [a.appointment_id]);
  assert.deepEqual(log.rows, [{ staff_id: null }]);
  // นัดค้างจากวันก่อนก็ปิด; หน้าลูกค้าของพนักงานนับถูกโดยไม่ต้องเปิดหน้าโต๊ะก่อน
  const old = await booking(-60 * 26);
  assert.equal((await request(app).get(`/api/customers/${old.customer_id}`).set(auth)).body.no_show.count, 1);
});

test('a booking that closed itself: the customer can still be seated today, or be marked as having come, but it cannot wait again', async (t) => {
  if (nearMidnight()) return t.skip('ใกล้เที่ยงคืน');
  const a = await booking(-70); await table();
  assert.equal((await queue()).find((x) => x.appointment_id === a.appointment_id).slot_over, true);
  assert.equal((await patch(a, { status: 'CONFIRMED' })).status, 400);
  const s = await request(app).post('/api/sessions').set(auth).send({ table_number: 'TB1', customer_id: a.customer_id });
  assert.equal(s.body.appointment_id, a.appointment_id); assert.equal(await status(a), 'IN_SERVICE');
  const b = await booking(-70, 'TB2'); await table();
  assert.equal((await patch(b, { status: 'DONE' })).status, 200);
  await table(); assert.equal(await status(b), 'DONE');
});

test('a customer who was in the shop at the booked time is not a no-show', async (t) => {
  if (nearMidnight()) return t.skip('ใกล้เที่ยงคืน');
  const a = await booking(-100, 'TB1');
  const s = (await seat(a, 'TB1')).body;
  await pool.query(`UPDATE service_sessions SET opened_at = LOCALTIMESTAMP - INTERVAL '100 minutes' WHERE session_id=$1`, [s.session_id]);
  const { rows: [b] } = await pool.query(`INSERT INTO appointments (customer_id, appointment_time, status, table_number) VALUES ($1, LOCALTIMESTAMP - INTERVAL '70 minutes', 'CONFIRMED', 'TB2') RETURNING appointment_id`, [a.customer_id]);
  await table(); assert.equal(await status(b), 'CONFIRMED'); // ยังนั่งอยู่
  await pool.query(`UPDATE service_sessions SET status='COMPLETED', closed_at=LOCALTIMESTAMP WHERE session_id=$1`, [s.session_id]);
  await table(); assert.equal(await status(b), 'DONE');
});

test('coming in hours early for something else leaves the later booking, its name and its table alone', async (t) => {
  if (new Date().toLocaleTimeString('en-GB', { timeZone: 'Asia/Bangkok' }) > '19:55' || nearMidnight()) return t.skip('ใกล้เที่ยงคืน');
  const a = await booking(200);
  const open = () => request(app).post('/api/sessions').set(auth).send({ table_number: 'TB2', customer_id: a.customer_id });
  const s = await open();
  assert.equal(s.body.appointment_id, null); assert.match(s.body.warning, /มีนัดวันนี้เวลา \d\d:\d\d/);
  assert.equal(await status(a), 'CONFIRMED'); assert.equal((await table()).next_appointment.appointment_id, a.appointment_id);
  await request(app).post(`/api/sessions/${s.body.session_id}/cancel`).set(auth).send({ reason: 'x' });
  await shift(a, 90); // มาก่อนเวลาไม่เกิน 2 ชม. = มาตามนัด
  assert.equal((await open()).body.appointment_id, a.appointment_id);
});

test('the queue tells when the booked table has been switched off', async (t) => {
  if (nearMidnight()) return t.skip('ใกล้เที่ยงคืน');
  const a = await booking(20); const active = async () => (await queue()).find((x) => x.appointment_id === a.appointment_id).table_active;
  assert.equal(await active(), true);
  await pool.query(`UPDATE salon_tables SET is_active=FALSE WHERE table_number='TB1'`);
  try { assert.equal(await active(), false); } finally { await pool.query(`UPDATE salon_tables SET is_active=TRUE WHERE table_number='TB1'`); }
});

test('seating the customer at another table, or cancelling, frees the booked table by itself', async (t) => {
  if (nearMidnight()) return t.skip('ใกล้เที่ยงคืน');
  const a = await booking(10);
  assert.equal((await table('TB1')).status, 'RESERVED');
  const s = await seat(a, 'TB2');
  assert.equal(s.status, 201, JSON.stringify(s.body));
  assert.equal((await table('TB1')).status, 'FREE'); assert.equal((await table('TB2')).status, 'BUSY');
  const b = await booking(10);
  assert.equal((await table('TB1')).status, 'RESERVED');
  await request(app).patch(`/api/appointments/${b.appointment_id}`).set(auth).send({ status: 'CANCELLED' }).expect(200);
  assert.equal((await table('TB1')).status, 'FREE');
});

test('opened at the wrong table and cancelled: the booking goes back to its own table, not the wrong one', async (t) => {
  if (nearMidnight()) return t.skip('ใกล้เที่ยงคืน');
  const cancel = (s) => request(app).post(`/api/sessions/${s.body.session_id}/cancel`).set(auth).send({ reason: 'เปิดผิดโต๊ะ' }).expect(200);
  const bookedAt = async (a) => (await pool.query('SELECT table_number FROM appointments WHERE appointment_id=$1', [a.appointment_id])).rows[0].table_number;
  const a = await booking(10, 'TB1');
  const wrong = await seat(a, 'TB2');
  assert.equal(await bookedAt(a), 'TB2'); // ระหว่างบริการ = โต๊ะที่นั่งจริง
  await cancel(wrong);
  assert.equal(await status(a), 'CONFIRMED'); assert.equal(await bookedAt(a), 'TB1');
  assert.deepEqual([(await table('TB1')).status, (await table('TB2')).status], ['RESERVED', 'FREE']);
  // ระหว่างนั้นโต๊ะเดิมถูกจองไปแล้ว → กลับคิวแบบยังไม่จัดโต๊ะ ไม่ทับกัน
  const again = await seat(a, 'TB2'); await booking(15, 'TB1'); await cancel(again);
  assert.equal(await bookedAt(a), null);
  // นัดที่ไม่เคยมีโต๊ะ ไม่ทิ้งการจองไว้บนโต๊ะที่เปิด
  const none = await booking(12, null); await cancel(await seat(none, 'TB2'));
  assert.equal(await bookedAt(none), null); assert.equal((await table('TB2')).status, 'FREE');
});

test('the old note-only reservation needs a name and cannot be put on a table in use', async (t) => {
  if (nearMidnight()) return t.skip('ใกล้เที่ยงคืน');
  for (const reserved_note of [undefined, null, '', '   ']) assert.equal((await reserve('TB1', { is_reserved: true, reserved_note })).status, 400);
  assert.equal((await table('TB1')).is_reserved, false);
  assert.equal((await seat(await booking(5, 'TB2'), 'TB2')).status, 201);
  assert.equal((await reserve('TB2', { is_reserved: true, reserved_note: 'คุณเอ' })).status, 409);
  assert.equal((await table('TB2')).is_reserved, false);
  assert.equal((await reserve('TB1', { is_reserved: true, reserved_note: 'คุณเอ' })).status, 200);
  assert.equal((await table('TB1')).status, 'RESERVED');
  assert.equal((await reserve('TB1', { is_reserved: false })).status, 200);
  assert.equal((await table('TB1')).status, 'FREE');
  assert.equal((await reserve('ZZ-NONE', { is_reserved: false })).status, 404);
});
