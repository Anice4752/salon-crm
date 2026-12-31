// โต๊ะฝั่งพนักงาน (spec ส่วนที่ 3 + ข้อตัดสิน 3–5): จัดโต๊ะให้นัด, เตือนเปิดโต๊ะที่มีคนจอง, นัดถัดไปของโต๊ะ, ปิด/แก้โต๊ะที่มีนัด
// ใช้ DATABASE_URL ตัวจริง (Neon ข้อมูลทดลอง) แต่ไม่แตะข้อมูลร้าน:
//  - โต๊ะทดสอบ ZS1–ZS3 + ลูกค้าทดสอบเบอร์ 0990000900–0990000919 ถูกลบก่อน-หลังทุกเทสต์
//  - ส่วนที่เขียน audit (เปิด Session) ทดสอบผ่านฟังก์ชันใน transaction ที่ ROLLBACK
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
const { sessionTableWarning } = await import('../src/lib/tables.js');
const { claimAppointment, linkTodaysAppointment } = await import('../src/lib/appointment-link.js');

const app = createApp();
const PHONES = Array.from({ length: 20 }, (_, i) => `09900009${String(i).padStart(2, '0')}`);
const TABLES = ['ZS1', 'ZS2', 'ZS3'];
const weekday = (ms) => { let t = ms; while (new Date(t).toLocaleDateString('en-US', { timeZone: 'Asia/Bangkok', weekday: 'short' }) === 'Sun') t += 86400000; return new Date(t).toLocaleDateString('sv-SE', { timeZone: 'Asia/Bangkok' }); };
const DAY = weekday(Date.now() + 915 * 86400000);
const at = (hhmm) => `${DAY}T${hhmm}:00`;
/** เวลาไทย 'YYYY-MM-DD HH:MM:00' ของตอนนี้ + นาที */
const fromNow = (mins) => new Date(Date.now() + mins * 60000).toLocaleString('sv-SE', { timeZone: 'Asia/Bangkok' }).slice(0, 16) + ':00';
const nearMidnight = () => new Date(Date.now() + 90 * 60000).toLocaleDateString('sv-SE', { timeZone: 'Asia/Bangkok' })
  !== new Date().toLocaleDateString('sv-SE', { timeZone: 'Asia/Bangkok' });

let hair, other;
before(async () => {
  hair = (await pool.query('SELECT service_id, category_id, duration_minutes FROM services WHERE category_id IS NOT NULL AND duration_minutes <= 60 ORDER BY service_id LIMIT 1')).rows[0];
  other = (await pool.query('SELECT service_id, category_id FROM services WHERE category_id IS NOT NULL AND category_id <> $1 ORDER BY service_id LIMIT 1', [hair.category_id])).rows[0];
});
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
  await pool.query(`INSERT INTO salon_tables (table_number, display_name, category_ids) VALUES
    ('ZS1', 'โต๊ะพนักงาน 1', NULL), ('ZS2', 'โต๊ะพนักงาน 2', NULL), ('ZS3', 'โต๊ะพนักงาน 3', $1::int[])`, [[other.category_id]]);
});
after(async () => { await cleanup(); await pool.end(); });

let n = 0;
async function customer(name = 'ลูกค้าทดสอบ โต๊ะพนักงาน') {
  const { rows: [c] } = await pool.query(`INSERT INTO customers (customer_name, phone) VALUES ($1, $2) RETURNING customer_id`, [name, PHONES[n++ % PHONES.length]]);
  return c.customer_id;
}
async function staffAuth(role = 'staff') {
  const { rows: [s] } = await pool.query(
    `SELECT s.staff_id, s.staff_name FROM staff s JOIN roles r USING (role_id) WHERE s.is_active AND r.role_name = $1 ORDER BY s.staff_id LIMIT 1`, [role]);
  return { Authorization: `Bearer ${signAccessToken({ kind: 'staff', sub: s.staff_id, role, name: s.staff_name })}` };
}
const staffBook = async (body) => request(app).post('/api/appointments').set(await staffAuth()).send(body);
async function apptOn(table, time, customerId, status = 'CONFIRMED') {
  const { rows: [a] } = await pool.query(
    `INSERT INTO appointments (customer_id, service_id, appointment_time, status, table_number) VALUES ($1,$2,$3,$4,$5) RETURNING appointment_id`,
    [customerId, hair.service_id, time, status, table]);
  await pool.query('INSERT INTO appointment_services (appointment_id, service_id) VALUES ($1,$2)', [a.appointment_id, hair.service_id]);
  return a.appointment_id;
}
async function inTx(fn) {
  const db = await pool.connect();
  try { await db.query('BEGIN'); return await fn(db); } finally { await db.query('ROLLBACK'); db.release(); }
}

test('staff-created appointment can take a table, and the table cannot be double-booked', async () => {
  const [s1, s2] = await listStylists(pool);
  const a = await staffBook({ customer_id: await customer(), service_id: hair.service_id, staff_id: s1.staff_id, appointment_time: at('11:00'), table_number: 'ZS1' });
  assert.equal(a.status, 201, JSON.stringify(a.body));
  assert.equal(a.body.table_number, 'ZS1');
  const b = await staffBook({ customer_id: await customer(), service_id: hair.service_id, staff_id: s2.staff_id, appointment_time: at('11:30'), table_number: 'ZS1' });
  assert.equal(b.status, 409, JSON.stringify(b.body));
  assert.equal(b.body.error.code, 'TABLE_TAKEN');
});

test('staff can set a table on an appointment; busy → 409, other category → saved with a warning', async () => {
  const [s1, s2] = await listStylists(pool);
  await staffBook({ customer_id: await customer(), service_id: hair.service_id, staff_id: s1.staff_id, appointment_time: at('13:00'), table_number: 'ZS1' });
  const mine = await staffBook({ customer_id: await customer(), service_id: hair.service_id, staff_id: s2.staff_id, appointment_time: at('13:00') });
  assert.equal(mine.status, 201, JSON.stringify(mine.body));
  const staff = await staffAuth();
  const busy = await request(app).patch(`/api/appointments/${mine.body.appointment_id}`).set(staff).send({ table_number: 'ZS1' });
  assert.equal(busy.status, 409, JSON.stringify(busy.body));
  assert.equal(busy.body.error.code, 'TABLE_TAKEN');
  const odd = await request(app).patch(`/api/appointments/${mine.body.appointment_id}`).set(staff).send({ table_number: 'ZS3' });
  assert.equal(odd.status, 200, JSON.stringify(odd.body));
  assert.equal(odd.body.table_number, 'ZS3');
  assert.equal(odd.body.warning, 'โต๊ะนี้ไม่ได้ตั้งให้รับบริการนี้');
  const clear = await request(app).patch(`/api/appointments/${mine.body.appointment_id}`).set(staff).send({ table_number: null });
  assert.equal(clear.status, 200, JSON.stringify(clear.body));
  assert.equal(clear.body.table_number, null);
  const list = (await request(app).get('/api/appointments').query({ date: DAY }).set(staff)).body;
  const withTable = list.find((x) => x.table_number === 'ZS1');
  assert.equal(withTable.table_display_name, 'โต๊ะพนักงาน 1');
});

test('opening a table warns about another customer booked on it soon, not about the same customer', async (t) => {
  if (nearMidnight()) return t.skip('ใกล้เที่ยงคืน');
  const booked = await customer('คุณจองไว้');
  await apptOn('ZS1', fromNow(30), booked);
  const walkIn = await customer();
  await inTx(async (db) => {
    const w = await sessionTableWarning(db, { tableNumber: 'ZS1', customerId: walkIn });
    assert.match(w, /^โต๊ะ ZS1 มีนัดของ คุณจองไว้ เวลา \d{2}:\d{2}$/);
    assert.equal(await sessionTableWarning(db, { tableNumber: 'ZS1', customerId: booked }), null);
    assert.equal(await sessionTableWarning(db, { tableNumber: 'ZS2', customerId: walkIn }), null);
  });
});

test('a booking far in the future does not warn', async (t) => {
  if (nearMidnight()) return t.skip('ใกล้เที่ยงคืน');
  await apptOn('ZS1', fromNow(80), await customer());
  await inTx(async (db) => assert.equal(await sessionTableWarning(db, { tableNumber: 'ZS1', customerId: await customer() }), null));
});

test('when a booked customer is seated, the appointment moves to the actual table', async (t) => {
  if (nearMidnight()) return t.skip('ใกล้เที่ยงคืน');
  const c1 = await customer();
  const a1 = await apptOn('ZS1', fromNow(15), c1);
  const c2 = await customer();
  const a2 = await apptOn('ZS1', fromNow(45), c2);
  await inTx(async (db) => {
    assert.equal(await claimAppointment(db, a1, c1, 'ZS2'), a1);
    assert.equal((await db.query('SELECT table_number FROM appointments WHERE appointment_id=$1', [a1])).rows[0].table_number, 'ZS2');
    assert.equal(await linkTodaysAppointment(db, c2, 'ZS3'), a2);
    assert.equal((await db.query('SELECT table_number FROM appointments WHERE appointment_id=$1', [a2])).rows[0].table_number, 'ZS3');
  });
});

test('table status shows the next booking today', async (t) => {
  if (nearMidnight()) return t.skip('ใกล้เที่ยงคืน');
  const id = await apptOn('ZS2', fromNow(40), await customer('คุณถัดไป'));
  const rows = (await request(app).get('/api/tables').set(await staffAuth())).body;
  const zs2 = rows.find((r) => r.table_number === 'ZS2');
  assert.equal(zs2.next_appointment.appointment_id, id);
  assert.equal(zs2.next_appointment.customer_name, 'คุณถัดไป');
  assert.equal(zs2.display_name, 'โต๊ะพนักงาน 2');
  assert.match(zs2.next_appointment.time, /^\d{2}:\d{2}$/);
  assert.equal(rows.find((r) => r.table_number === 'ZS1').next_appointment, null);
});

test('turning off a table or narrowing its services lists the future bookings to move', async () => {
  const id = await apptOn('ZS1', at('15:00'), await customer('คุณต้องย้าย'));
  const admin = await staffAuth('admin');
  const narrowed = await request(app).put('/api/tables/ZS1').set(admin).send({ category_ids: [other.category_id], display_name: 'เตียงแว็กซ์ 1' });
  assert.equal(narrowed.status, 200, JSON.stringify(narrowed.body));
  assert.equal(narrowed.body.display_name, 'เตียงแว็กซ์ 1');
  assert.deepEqual(narrowed.body.affected.map((a) => a.appointment_id), [id]);
  assert.equal(narrowed.body.affected[0].customer_name, 'คุณต้องย้าย');
  const all = await request(app).put('/api/tables/ZS1').set(admin).send({ category_ids: null });
  assert.deepEqual(all.body.affected, []);
  const off = await request(app).put('/api/tables/ZS1').set(admin).send({ is_active: false });
  assert.deepEqual(off.body.affected.map((a) => a.appointment_id), [id]);
});

test('admin can create a table with a name and categories', async () => {
  await pool.query(`DELETE FROM salon_tables WHERE table_number='ZS3'`);
  const r = await request(app).post('/api/tables').set(await staffAuth('admin')).send({ table_number: 'ZS3', display_name: 'เตียงขนตา', category_ids: [hair.category_id] });
  assert.equal(r.status, 201, JSON.stringify(r.body));
  assert.equal(r.body.display_name, 'เตียงขนตา');
  assert.deepEqual(r.body.category_ids, [hair.category_id]);
});

test('table status includes the name customers see', async () => {
  const rows = (await request(app).get('/api/tables').set(await staffAuth())).body;
  assert.equal(rows.find((r) => r.table_number === 'ZS1').display_name, 'โต๊ะพนักงาน 1');
});
