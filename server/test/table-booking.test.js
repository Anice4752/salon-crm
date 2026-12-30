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

test('a booking nobody came for stops holding the table when its time is over, and stays on the late notice', async (t) => {
  if (nearMidnight()) return t.skip('ใกล้เที่ยงคืน');
  await booking(-30);
  assert.equal((await table()).status, 'RESERVED');
  await pool.query(`UPDATE appointments SET appointment_time = LOCALTIMESTAMP - INTERVAL '90 minutes' WHERE customer_id = ANY($1)`, [made]);
  const now = await table();
  assert.equal(now.status, 'FREE'); assert.equal(now.late_appointment.late_minutes, 90);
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
