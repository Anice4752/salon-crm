// ลูกค้ามาสาย / ไม่มาตามนัด / พนักงานเลื่อนเวลา (23 ธ.ค. 2026) — commit จริง จึงบังคับใช้ TEST_DATABASE_URL
import { test, after, afterEach } from 'node:test';
import assert from 'node:assert/strict';

if (!process.env.TEST_DATABASE_URL) throw new Error('ต้องตั้ง TEST_DATABASE_URL (ฐานข้อมูลทดสอบ) — ห้ามใช้ DATABASE_URL จริง');
process.env.NODE_ENV = 'test';
process.env.BOOKING_MAX_DAYS = '2000'; // จองวันไกล ๆ เพื่อไม่ชนข้อมูลอื่น (ระบบจริง 365 วัน)
process.env.DATABASE_URL = process.env.TEST_DATABASE_URL;

const { default: request } = await import('supertest');
const { createApp } = await import('../src/app.js');
const { signAccessToken } = await import('../src/middleware/auth.js');
const { pool } = await import('../src/db/pool.js');
const { claimAppointment, linkTodaysAppointment } = await import('../src/lib/appointment-link.js');
const app = createApp();
const { rows: [{ staff_id: sub }] } = await pool.query(`SELECT s.staff_id FROM staff s JOIN roles r USING (role_id) WHERE r.role_name='staff' AND s.is_active ORDER BY 1 LIMIT 1`);
const auth = { Authorization: `Bearer ${signAccessToken({ kind: 'staff', sub, role: 'staff', name: 'test' })}` };
const T = ['LB1', 'LB2'];
await pool.query(`INSERT INTO salon_tables (table_number) VALUES ('LB1'), ('LB2') ON CONFLICT DO NOTHING`);
const made = [];
let n = 0;
async function booking(minutesLate, { table = 'LB1', status = 'CONFIRMED', time = null } = {}) {
  const { rows: [c] } = await pool.query(`INSERT INTO customers (customer_name, phone) VALUES ('ลูกค้าสาย ทดสอบ', $1) RETURNING customer_id`, [`09911177${String(n++).padStart(2, '0')}`]);
  made.push(c.customer_id);
  const { rows: [a] } = await pool.query(
    `INSERT INTO appointments (customer_id, appointment_time, status, table_number) VALUES ($1, COALESCE($2::timestamp, LOCALTIMESTAMP - make_interval(mins => $3)), $4, $5) RETURNING *`,
    [c.customer_id, time, minutesLate, status, table]);
  return a;
}
const patch = (id, body) => request(app).patch(`/api/appointments/${id}`).set(auth).send(body);
const row = async (id) => (await pool.query(`SELECT *, to_char(appointment_time, 'YYYY-MM-DD HH24:MI') AS at FROM appointments WHERE appointment_id=$1`, [id])).rows[0];
const clean = async () => { if (made.length) { const ids = made.splice(0); await pool.query('DELETE FROM appointments WHERE customer_id = ANY($1)', [ids]); await pool.query('DELETE FROM customers WHERE customer_id = ANY($1)', [ids]); } };
afterEach(clean);
after(async () => { await pool.query('DELETE FROM salon_tables WHERE table_number = ANY($1)', [T]); await pool.end(); });
/** "สายไป x นาที" ต้องยังเป็นวันเดียวกัน */
const justAfterMidnight = () => { const d = new Date().toLocaleTimeString('en-GB', { timeZone: 'Asia/Bangkok' }); return d < '00:50'; };
const DAY = (() => { let t = Date.now() + 700 * 86400000; while (new Date(t).getUTCDay() === 0) t += 86400000; return new Date(t).toISOString().slice(0, 10); })();

test('tables show a booking as late from 15 minutes, and keep showing it after its slot has ended', async (t) => {
  if (justAfterMidnight()) return t.skip('เพิ่งพ้นเที่ยงคืน');
  const at = async (m) => { const a = await booking(m); const r = await request(app).get('/api/tables').set(auth); await clean(); return [a, r.body.find((x) => x.table_number === 'LB1').late_appointment]; };
  assert.equal((await at(10))[1], null);
  const [a, late] = await at(20);
  assert.equal(late.appointment_id, a.appointment_id); assert.equal(late.late_minutes, 20);
  assert.equal((await at(45))[1].late_minutes, 45);
});

test('the queue says how late each waiting booking is; other statuses and future days have no value', async () => {
  const [w, up, done, future] = [await booking(20), await booking(-5, { table: 'LB2' }), await booking(90, { status: 'DONE' }), await booking(0, { time: `${DAY} 12:00:00` })];
  const day = async (a) => (await request(app).get('/api/appointments').query({ date: (await row(a.appointment_id)).at.slice(0, 10) }).set(auth)).body.find((x) => x.appointment_id === a.appointment_id).late_minutes;
  assert.equal(await day(w), 20); assert.ok([-5, -6].includes(await day(up)) || (await day(up)) === null);
  assert.equal(await day(done), null); assert.equal(await day(future), null);
});

test('no-show: only after the booked time, frees the slot, is counted for staff only, and is written to the log', async () => {
  const early = await booking(-30);
  const no = await patch(early.appointment_id, { status: 'NO_SHOW' });
  assert.equal(no.status, 400); assert.match(no.body.error.message, /ยังไม่ถึงเวลานัด/);
  const a = await booking(40, { table: 'LB2' });
  assert.equal((await patch(a.appointment_id, { status: 'NO_SHOW' })).status, 200);
  assert.equal((await row(a.appointment_id)).status, 'NO_SHOW');
  const profile = (await request(app).get(`/api/customers/${a.customer_id}`).set(auth)).body;
  assert.equal(profile.no_show.count, 1); assert.ok(profile.no_show.last_at);
  const me = await request(app).get('/api/me').set({ Authorization: `Bearer ${signAccessToken({ kind: 'customer', sub: a.customer_id, name: 'x' })}` });
  assert.equal(me.status, 200); assert.equal('no_show' in me.body, false);
  const { rows } = await pool.query(`SELECT 1 FROM audit_logs WHERE action='MARK_NO_SHOW' AND target_id=$1`, [a.appointment_id]);
  assert.equal(rows.length, 1);
  assert.equal((await patch(a.appointment_id, { status: 'NO_SHOW' })).status, 400); // ซ้ำ
  assert.equal((await patch(a.appointment_id, { status: 'CONFIRMED' })).status, 200); // กดผิด แก้กลับ
  assert.equal((await row(a.appointment_id)).status, 'CONFIRMED');
});

test('a no-show who turns up later the same day can still be seated, but a waiting booking comes first', async (t) => {
  if (justAfterMidnight()) return t.skip('เพิ่งพ้นเที่ยงคืน');
  const a = await booking(40, { status: 'NO_SHOW' });
  const { rows: [b] } = await pool.query(`INSERT INTO appointments (customer_id, appointment_time, status) VALUES ($1, LOCALTIMESTAMP - INTERVAL '1 minute', 'CONFIRMED') RETURNING appointment_id`, [a.customer_id]);
  assert.equal(await linkTodaysAppointment(pool, a.customer_id, 'LB1'), b.appointment_id);
  assert.equal(await claimAppointment(pool, a.appointment_id, a.customer_id, 'LB1'), a.appointment_id);
  assert.equal((await row(a.appointment_id)).status, 'IN_SERVICE');
});

test('staff can move a booking: hours, past times and finished bookings are refused; a taken table is cleared with a warning', async () => {
  const a = await booking(20, { status: 'PENDING' });
  assert.equal((await patch(a.appointment_id, { appointment_time: `${DAY}T03:00:00` })).status, 400);
  assert.match((await patch(a.appointment_id, { appointment_time: '2026-01-05T12:00:00' })).body.error.message, /หลังจากนี้/);
  assert.equal((await patch(a.appointment_id, { appointment_time: 'พรุ่งนี้เช้า ๆ' })).status, 400);
  const ok = await patch(a.appointment_id, { appointment_time: `${DAY}T12:00:00` });
  assert.equal(ok.status, 200, JSON.stringify(ok.body)); assert.equal(ok.body.warning, undefined);
  const moved = await row(a.appointment_id);
  assert.deepEqual([moved.at, moved.status, moved.table_number], [`${DAY} 12:00`, 'CONFIRMED', 'LB1']);
  // โต๊ะเดียวกัน เวลาเดียวกัน กับนัดข้างบน
  const b = await booking(20);
  const clash = await patch(b.appointment_id, { appointment_time: `${DAY}T12:30:00` });
  assert.equal(clash.status, 200); assert.match(clash.body.warning, /จัดโต๊ะใหม่/);
  assert.equal((await row(b.appointment_id)).table_number, null);
  const done = await booking(90, { status: 'DONE' });
  assert.equal((await patch(done.appointment_id, { appointment_time: `${DAY}T15:00:00` })).status, 400);
});
