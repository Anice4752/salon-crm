// เพิ่มบริการในบิลโดยไม่ต้องมี Preset (เช่น ตัดผม) — ราคาตามเมนู ไม่ตัดสต๊อก มีประวัติบริการ
// ใช้ DATABASE_URL ตัวจริง แต่ทุกเทสต์อยู่ใน transaction ที่ ROLLBACK (ไม่ทิ้งข้อมูล)
import 'dotenv/config';
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import { pool } from '../src/db/pool.js';
import { createApp } from '../src/app.js';
import { addServiceLine, reverseServiceLine } from '../src/modules/stock.service.js';

after(() => pool.end());

async function inTx(fn) {
  const db = await pool.connect();
  try { await db.query('BEGIN'); return await fn(db); } finally { await db.query('ROLLBACK'); db.release(); }
}
const one = async (db, sql, params) => (await db.query(sql, params)).rows[0];

/** บริการ "ตัดผมทดสอบ" ฿350 (ไม่มี Preset) + Session ที่เปิดอยู่ */
async function fixture(db) {
  const service = (await one(db, `INSERT INTO services (service_name, price) VALUES ('ตัดผมทดสอบ', 350) RETURNING service_id`)).service_id;
  const customer = (await one(db, `INSERT INTO customers (customer_name, phone) VALUES ('ทดสอบเพิ่มบริการ', '0990000311') RETURNING customer_id`)).customer_id;
  await db.query(`INSERT INTO salon_tables (table_number) VALUES ('ZT96')`);
  const session = (await one(db, `INSERT INTO service_sessions (table_number, customer_id, staff_id) VALUES ('ZT96', $1, 1) RETURNING session_id`, [customer])).session_id;
  const order = (await one(db, `INSERT INTO orders (customer_id, session_id, total_amount, net_amount, status) VALUES ($1,$2,0,0,'IN_SERVICE') RETURNING order_id`, [customer, session])).order_id;
  await db.query('UPDATE service_sessions SET order_id=$1 WHERE session_id=$2', [order, session]);
  return { service, customer, session, order };
}

test('adds a service line at menu price and writes service history', () => inTx(async (db) => {
  const f = await fixture(db);
  const r = await addServiceLine(db, { sessionId: f.session, serviceId: f.service, staffId: 1 });
  const line = await one(db, 'SELECT * FROM order_details WHERE order_detail_id=$1', [r.order_detail.order_detail_id]);
  assert.equal(line.item_type, 'SERVICE');
  assert.equal(line.service_id, f.service);
  assert.equal(line.preset_id, null);
  assert.equal(Number(line.unit_price), 350);
  assert.equal(Number(line.subtotal), 350);
  const h = await one(db, 'SELECT * FROM service_history WHERE history_id=$1', [r.history.history_id]);
  assert.equal(h.formula_notes, 'ตัดผมทดสอบ');
  assert.equal(h.order_detail_id, line.order_detail_id);
  assert.equal(h.customer_id, f.customer);
  assert.equal(Number((await one(db, 'SELECT total_amount FROM orders WHERE order_id=$1', [f.order])).total_amount), 350);
  assert.equal((await one(db, 'SELECT count(*)::int n FROM inventory_logs WHERE session_id=$1', [f.session])).n, 0);
}));

test('closed session is refused', () => inTx(async (db) => {
  const f = await fixture(db);
  await db.query(`UPDATE service_sessions SET status='COMPLETED' WHERE session_id=$1`, [f.session]);
  await assert.rejects(addServiceLine(db, { sessionId: f.session, serviceId: f.service, staffId: 1 }), (e) => e.status === 400);
}));

test('unknown service is 404', () => inTx(async (db) => {
  const f = await fixture(db);
  await assert.rejects(addServiceLine(db, { sessionId: f.session, serviceId: 999999999, staffId: 1 }), (e) => e.status === 404);
}));

test('reversing the line restores the bill total', () => inTx(async (db) => {
  const f = await fixture(db);
  const r = await addServiceLine(db, { sessionId: f.session, serviceId: f.service, staffId: 1 });
  await reverseServiceLine(db, { orderDetailId: r.order_detail.order_detail_id, staffId: 1, reason: 'เลือกผิด' });
  assert.equal(Number((await one(db, 'SELECT total_amount FROM orders WHERE order_id=$1', [f.order])).total_amount), 0);
}));

test('route requires staff login', async () => {
  const res = await request(createApp()).post('/api/sessions/1/services').send({ service_id: 1 });
  assert.equal(res.status, 401);
});
