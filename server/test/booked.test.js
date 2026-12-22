// เปิดโต๊ะแล้วผูกกับคิวที่ลูกค้าจองไว้วันนี้ และแสดงบริการที่จอง
// ใช้ DATABASE_URL ตัวจริง แต่ทุกเทสต์อยู่ใน transaction ที่ ROLLBACK จึงไม่เหลือข้อมูลหรือ audit
import 'dotenv/config';
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { pool } from '../src/db/pool.js';
import { claimAppointment, linkTodaysAppointment, releaseAppointment } from '../src/lib/appointment-link.js';
import { sessionDetail } from '../src/modules/booking.js';

after(() => pool.end());

async function inTx(fn) {
  const db = await pool.connect();
  try {
    await db.query('BEGIN');
    return await fn(db);
  } finally {
    await db.query('ROLLBACK');
    db.release();
  }
}

// db เป็น client เดียวใน transaction: ยิงทีละคำสั่ง ไม่ซ้อนกัน
const seq = async (fns) => { const out = []; for (const f of fns) out.push(await f()); return out; };
const one = async (db, sql, params) => (await db.query(sql, params)).rows[0];
const customer = (db, phone = '0990000201') =>
  one(db, `INSERT INTO customers (customer_name, phone) VALUES ('ทดสอบจอง', $1) RETURNING customer_id`, [phone]).then((r) => r.customer_id);
const service = (db) =>
  one(db, `INSERT INTO services (service_name, price) VALUES ('ดัดผมทดสอบ', 1500) RETURNING service_id`).then((r) => r.service_id);
/** dayOffset 0 = วันนี้ (เวลาไทย), time 'HH:MM' */
const appt = (db, customerId, serviceId, { dayOffset = 0, time = '10:00', status = 'CONFIRMED' } = {}) =>
  one(db, `INSERT INTO appointments (customer_id, service_id, appointment_time, status)
           VALUES ($1, $2, (CURRENT_DATE + $3::int) + $4::time, $5) RETURNING appointment_id`,
  [customerId, serviceId, dayOffset, time, status]).then((r) => r.appointment_id);
const statusOf = async (db, id) => (await one(db, 'SELECT status FROM appointments WHERE appointment_id=$1', [id])).status;

test('links the earliest PENDING/CONFIRMED booking of today', () => inTx(async (db) => {
  const c = await customer(db); const sv = await service(db);
  const late = await appt(db, c, sv, { time: '15:00', status: 'PENDING' });
  const early = await appt(db, c, sv, { time: '09:00', status: 'CONFIRMED' });
  assert.equal(await linkTodaysAppointment(db, c), early);
  assert.equal(await statusOf(db, early), 'IN_SERVICE');
  assert.equal(await statusOf(db, late), 'PENDING');
}));

test('ignores other days, other statuses and other customers', () => inTx(async (db) => {
  const c = await customer(db); const other = await customer(db, '0990000202'); const sv = await service(db);
  const ids = [
    await appt(db, c, sv, { dayOffset: -1 }),
    await appt(db, c, sv, { dayOffset: 1 }),
    await appt(db, c, sv, { status: 'CANCELLED' }),
    await appt(db, c, sv, { status: 'DONE' }),
    await appt(db, other, sv),
  ];
  assert.equal(await linkTodaysAppointment(db, c), null);
  assert.deepEqual(await seq(ids.map((id) => () => statusOf(db, id))), ['CONFIRMED', 'CONFIRMED', 'CANCELLED', 'DONE', 'CONFIRMED']);
}));

test('sessionDetail returns the booked service', () => inTx(async (db) => {
  const c = await customer(db); const sv = await service(db);
  const a = await appt(db, c, sv);
  await db.query(`INSERT INTO salon_tables (table_number) VALUES ('ZT99'), ('ZT98')`);
  const withBooking = await one(db, `INSERT INTO service_sessions (table_number, customer_id, appointment_id, status) VALUES ('ZT99', $1, $2, 'CANCELLED') RETURNING session_id`, [c, a]);
  const without = await one(db, `INSERT INTO service_sessions (table_number, customer_id, status) VALUES ('ZT98', $1, 'CANCELLED') RETURNING session_id`, [c]);

  const s1 = await sessionDetail(withBooking.session_id, db);
  assert.equal(s1.booked_service_id, sv);
  assert.equal(s1.booked_service_name, 'ดัดผมทดสอบ');
  const s2 = await sessionDetail(without.session_id, db);
  assert.equal(s2.booked_service_id, null);
  assert.equal(s2.booked_service_name, null);
}));

test('releaseAppointment puts an IN_SERVICE booking back to CONFIRMED', () => inTx(async (db) => {
  const c = await customer(db); const sv = await service(db);
  const inService = await appt(db, c, sv, { status: 'IN_SERVICE' });
  const done = await appt(db, c, sv, { status: 'DONE' });
  await releaseAppointment(db, inService);
  await releaseAppointment(db, done);
  await releaseAppointment(db, null);
  assert.equal(await statusOf(db, inService), 'CONFIRMED');
  assert.equal(await statusOf(db, done), 'DONE');
}));

// "เริ่มบริการ" จากหน้าคิวนัด: ผูกได้เฉพาะคิววันนี้ของลูกค้าคนนั้นที่ยังไม่เริ่ม
test('claimAppointment takes today\'s PENDING/CONFIRMED booking of that customer', () => inTx(async (db) => {
  const c = await customer(db); const sv = await service(db);
  const a = await appt(db, c, sv, { status: 'PENDING' });
  assert.equal(await claimAppointment(db, a, c), a);
  assert.equal(await statusOf(db, a), 'IN_SERVICE');
}));

test('claimAppointment refuses another day, a finished/cancelled booking, or another customer', () => inTx(async (db) => {
  const c = await customer(db); const other = await customer(db, '0990000202'); const sv = await service(db);
  const tomorrow = await appt(db, c, sv, { dayOffset: 1 });
  const done = await appt(db, c, sv, { status: 'DONE' });
  const cancelled = await appt(db, c, sv, { status: 'CANCELLED' });
  const theirs = await appt(db, other, sv);
  await assert.rejects(claimAppointment(db, tomorrow, c), /วันนี้/);
  await assert.rejects(claimAppointment(db, done, c), /เริ่ม|ยกเลิก|เสร็จ/);
  await assert.rejects(claimAppointment(db, cancelled, c), /เริ่ม|ยกเลิก|เสร็จ/);
  await assert.rejects(claimAppointment(db, theirs, c), /ลูกค้า/);
  await assert.rejects(claimAppointment(db, 999999999, c), /ไม่พบ/);
  assert.deepEqual(await seq([tomorrow, done, cancelled, theirs].map((id) => () => statusOf(db, id))), ['CONFIRMED', 'DONE', 'CANCELLED', 'CONFIRMED']);
}));
