// จองโต๊ะ (spec ส่วนที่ 2): ลูกค้าเลือกโต๊ะเองหรือให้ร้านเลือก, กันโต๊ะซ้อนเวลา, โต๊ะรับเฉพาะหมวดบริการที่ตั้งไว้
// ใช้ DATABASE_URL ตัวจริง (Neon ข้อมูลทดลอง) แต่ไม่แตะข้อมูลร้าน:
//  - โต๊ะทดสอบ ZT1–ZT3 สร้าง/ลบเองในเทสต์ (ไม่แก้โต๊ะจริงของร้าน)
//  - ลูกค้าทดสอบเบอร์ 0990000700–0990000719 ถูกลบก่อน-หลังทุกเทสต์ (นัด/Session ของลูกค้าทดสอบถูกลบด้วย)
//  - ใช้วันที่ไกลในอนาคต (~900 วัน) ที่ไม่มีนัดจริง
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
const { chooseTable, compatibleTables, tableOptions } = await import('../src/lib/tables.js');

const app = createApp();
const PHONES = Array.from({ length: 20 }, (_, i) => `09900007${String(i).padStart(2, '0')}`);
const TABLES = ['ZT1', 'ZT2', 'ZT3'];
/** วันที่ (เวลาไทย) ที่ไม่ใช่วันอาทิตย์ */
const weekday = (ms) => { let t = ms; while (new Date(t).toLocaleDateString('en-US', { timeZone: 'Asia/Bangkok', weekday: 'short' }) === 'Sun') t += 86400000; return new Date(t).toLocaleDateString('sv-SE', { timeZone: 'Asia/Bangkok' }); };
const DAY = weekday(Date.now() + 905 * 86400000);
const at = (hhmm) => `${DAY}T${hhmm}:00`;
const hhmm = (start, plus) => { const [h, m] = start.split(':').map(Number); const t = h * 60 + m + plus; return `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`; };

let hair, other; // { service_id, category_id, duration_minutes }
before(async () => {
  hair = (await pool.query('SELECT service_id, category_id, duration_minutes FROM services WHERE category_id IS NOT NULL ORDER BY service_id LIMIT 1')).rows[0];
  other = (await pool.query('SELECT service_id, category_id, duration_minutes FROM services WHERE category_id IS NOT NULL AND category_id <> $1 ORDER BY service_id LIMIT 1', [hair.category_id])).rows[0];
});

async function cleanup() {
  const ids = (await pool.query('SELECT customer_id FROM customers WHERE phone = ANY($1)', [PHONES])).rows.map((r) => r.customer_id);
  if (ids.length) {
    await pool.query('DELETE FROM service_sessions WHERE customer_id = ANY($1)', [ids]);
    await pool.query('DELETE FROM appointments WHERE customer_id = ANY($1)', [ids]);
    await pool.query('DELETE FROM customers WHERE customer_id = ANY($1)', [ids]);
  }
  await pool.query('DELETE FROM appointments WHERE table_number = ANY($1)', [TABLES]);
  await pool.query('DELETE FROM service_sessions WHERE table_number = ANY($1)', [TABLES]);
  await pool.query('DELETE FROM salon_tables WHERE table_number = ANY($1)', [TABLES]);
}
beforeEach(async () => {
  await cleanup();
  await pool.query(`INSERT INTO salon_tables (table_number, display_name, category_ids) VALUES
    ('ZT1', 'โต๊ะทดสอบ 1', NULL), ('ZT2', 'โต๊ะทดสอบ 2', $1::int[]), ('ZT3', 'โต๊ะทดสอบ 3', $2::int[])`,
  [[hair.category_id], [other.category_id]]);
});
after(async () => { await cleanup(); await pool.end(); });

let n = 0;
async function customer() {
  const { rows: [c] } = await pool.query(
    `INSERT INTO customers (customer_name, phone) VALUES ('ลูกค้าทดสอบ โต๊ะ', $1) RETURNING customer_id`, [PHONES[n++ % PHONES.length]]);
  return c.customer_id;
}
const auth = (id) => ({ Authorization: `Bearer ${signAccessToken({ kind: 'customer', sub: id, name: 'ลูกค้าทดสอบ' })}` });
const book = async (body) => request(app).post('/api/me/appointments').set(auth(await customer())).send(body);

test('chooseTable: none compatible → null, all busy → FULL, else first available', () => {
  assert.equal(chooseTable([]), null);
  assert.equal(chooseTable([{ table_number: 'A', available: false }, { table_number: 'B', available: false }]), 'FULL');
  assert.equal(chooseTable([{ table_number: 'A', available: false }, { table_number: 'B', available: true }, { table_number: 'C', available: true }]), 'B');
});

test('compatible tables follow the categories set on each table', async () => {
  const list = (await compatibleTables(pool, [hair.service_id])).map((t) => t.table_number);
  assert.ok(list.includes('ZT1'), 'NULL = ทุกหมวด');
  assert.ok(list.includes('ZT2'));
  assert.ok(!list.includes('ZT3'));
  // ZT2 รับแค่หมวดเดียว → จองสองหมวดในนัดเดียวไม่ได้ ZT1 ได้
  const both = (await compatibleTables(pool, [hair.service_id, other.service_id])).map((t) => t.table_number);
  assert.ok(both.includes('ZT1'));
  assert.ok(!both.includes('ZT2') && !both.includes('ZT3'));
});

test('a manually chosen table cannot be double-booked, back-to-back is fine', async () => {
  const [s1, s2, s3] = await listStylists(pool);
  const first = await book({ service_ids: [hair.service_id], staff_id: s1.staff_id, appointment_time: at('11:00'), table_mode: 'manual', table_number: 'ZT2' });
  assert.equal(first.status, 201, JSON.stringify(first.body));
  assert.equal(first.body.table_number, 'ZT2');
  assert.equal(first.body.table_mode, 'manual');
  const clash = await book({ service_ids: [hair.service_id], staff_id: s2.staff_id, appointment_time: at(hhmm('11:00', 30)), table_mode: 'manual', table_number: 'ZT2' });
  assert.equal(clash.status, 409, JSON.stringify(clash.body));
  assert.equal(clash.body.error.code, 'TABLE_TAKEN');
  assert.equal(clash.body.error.message, 'โต๊ะนี้ไม่ว่างช่วงเวลานี้ กรุณาเลือกโต๊ะอื่น');
  const next = await book({ service_ids: [hair.service_id], staff_id: (s3 || s2).staff_id, appointment_time: at(hhmm('11:00', hair.duration_minutes)), table_mode: 'manual', table_number: 'ZT2' });
  assert.equal(next.status, 201, JSON.stringify(next.body));
});

test('a manual table that does not take the service is rejected', async () => {
  const r = await book({ service_ids: [hair.service_id], appointment_time: at('12:00'), table_mode: 'manual', table_number: 'ZT3' });
  assert.equal(r.status, 400, JSON.stringify(r.body));
  assert.equal(r.body.error.code, 'TABLE_INCOMPATIBLE');
});

test('auto mode gets a free compatible table', async () => {
  const r = await book({ service_ids: [hair.service_id], appointment_time: at('13:00'), table_mode: 'auto' });
  assert.equal(r.status, 201, JSON.stringify(r.body));
  assert.equal(r.body.table_mode, 'auto');
  const compatible = (await compatibleTables(pool, [hair.service_id])).map((t) => t.table_number);
  assert.ok(r.body.table_number && compatible.includes(r.body.table_number), JSON.stringify(r.body));
});

test('a cancelled booking no longer blocks its table', async () => {
  const id = await customer();
  const first = await request(app).post('/api/me/appointments').set(auth(id))
    .send({ service_ids: [hair.service_id], appointment_time: at('14:00'), table_mode: 'manual', table_number: 'ZT1' });
  assert.equal(first.status, 201, JSON.stringify(first.body));
  await request(app).post(`/api/me/appointments/${first.body.appointment_id}/cancel`).set(auth(id));
  const again = await book({ service_ids: [hair.service_id], appointment_time: at('14:00'), table_mode: 'manual', table_number: 'ZT1' });
  assert.equal(again.status, 201, JSON.stringify(again.body));
});

test('two customers confirming the same table at once: one wins, one gets TABLE_TAKEN', async () => {
  const [s1, s2] = await listStylists(pool);
  const [a, b] = [await customer(), await customer()];
  const rs = await Promise.all([
    request(app).post('/api/me/appointments').set(auth(a)).send({ service_ids: [hair.service_id], staff_id: s1.staff_id, appointment_time: at('15:00'), table_mode: 'manual', table_number: 'ZT1' }),
    request(app).post('/api/me/appointments').set(auth(b)).send({ service_ids: [hair.service_id], staff_id: s2.staff_id, appointment_time: at('15:00'), table_mode: 'manual', table_number: 'ZT1' }),
  ]);
  assert.deepEqual(rs.map((r) => r.status).sort(), [201, 409], JSON.stringify(rs.map((r) => r.body)));
  assert.equal(rs.find((r) => r.status === 409).body.error.code, 'TABLE_TAKEN');
});

test('public table list shows only table fields, and marks a booked table unavailable', async () => {
  await book({ service_ids: [hair.service_id], appointment_time: at('16:00'), table_mode: 'manual', table_number: 'ZT1' });
  const r = await request(app).get('/api/public/tables').query({ date: DAY, time: '16:00', service_ids: String(hair.service_id) });
  assert.equal(r.status, 200, JSON.stringify(r.body));
  for (const t of r.body.tables) assert.deepEqual(Object.keys(t).sort(), ['available', 'display_name', 'table_number']);
  const byNo = Object.fromEntries(r.body.tables.map((t) => [t.table_number, t]));
  assert.equal(byNo.ZT1.available, false);
  assert.equal(byNo.ZT2.available, true);
  assert.equal(byNo.ZT3, undefined, 'โต๊ะที่ไม่รับบริการนี้ไม่ถูกแสดง');
});

test('an open walk-in session blocks its table for bookings today only', async (t) => {
  const today = new Date().toLocaleDateString('sv-SE', { timeZone: 'Asia/Bangkok' });
  if (new Date(Date.now() + 20 * 60000).toLocaleDateString('sv-SE', { timeZone: 'Asia/Bangkok' }) !== today) return t.skip('ใกล้เที่ยงคืน');
  const id = await customer();
  await pool.query(`INSERT INTO service_sessions (table_number, customer_id) VALUES ('ZT1', $1)`, [id]);
  const now = new Date();
  const local = (ms) => new Date(ms).toLocaleString('sv-SE', { timeZone: 'Asia/Bangkok' }).replace(' ', 'T').slice(0, 16) + ':00';
  const soon = await tableOptions(pool, { start: local(now.getTime() + 20 * 60000), minutes: 30, serviceIds: [hair.service_id] });
  assert.equal(soon.find((t) => t.table_number === 'ZT1').available, false);
  const later = await tableOptions(pool, { start: at('11:00'), minutes: 30, serviceIds: [hair.service_id] });
  assert.equal(later.find((t) => t.table_number === 'ZT1').available, true);
});
