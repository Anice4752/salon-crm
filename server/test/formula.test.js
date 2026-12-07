// แก้สูตรระหว่างทำ: สต๊อกขยับตามส่วนต่าง ยอดบิลไม่เปลี่ยน มี audit และสต๊อกไม่พอบล็อกทั้งหมด
// ใช้ DATABASE_URL ตัวจริง แต่ทุกเทสต์อยู่ใน transaction ที่ ROLLBACK (ไม่ทิ้งข้อมูล/log/audit)
import 'dotenv/config';
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import { pool } from '../src/db/pool.js';
import { createApp } from '../src/app.js';
import { signAccessToken } from '../src/middleware/auth.js';
import { applyPreset, editServiceFormula, reverseServiceLine } from '../src/modules/stock.service.js';
import { sessionDetail } from '../src/modules/booking.js';
import { usageReport } from '../src/modules/stock.js';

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
const one = async (db, sql, params) => (await db.query(sql, params)).rows[0];
const stock = async (db, id) => (await one(db, 'SELECT current_stock FROM products WHERE product_id=$1', [id])).current_stock;

/** สินค้า A 100, B 100 (อยู่ใน Preset: A 30, B 10) และ C 5 (นอก Preset) → Session ที่ใช้ Preset แล้ว */
async function fixture(db, { a = 30, b = 10 } = {}) {
  const prod = (name, s) => one(db, `INSERT INTO products (product_name, unit, price, current_stock, min_stock_level) VALUES ($1,'ml',0,$2,10) RETURNING product_id`, [name, s]).then((r) => r.product_id);
  const A = await prod('ทดสอบสูตร A', 100); const B = await prod('ทดสอบสูตร B', 100); const C = await prod('ทดสอบสูตร C', 5);
  const sv = (await one(db, `INSERT INTO services (service_name, price) VALUES ('ดัดทดสอบสูตร', 1800) RETURNING service_id`)).service_id;
  const preset = (await one(db, `INSERT INTO presets (preset_name, service_id) VALUES ('สูตรทดสอบ', $1) RETURNING preset_id`, [sv])).preset_id;
  const itemA = (await one(db, `INSERT INTO preset_items (preset_id, product_id, quantity_used, unit) VALUES ($1,$2,$3,'ml') RETURNING preset_item_id`, [preset, A, a])).preset_item_id;
  await db.query(`INSERT INTO preset_items (preset_id, product_id, quantity_used, unit) VALUES ($1,$2,$3,'ml')`, [preset, B, b]);
  const customer = (await one(db, `INSERT INTO customers (customer_name, phone) VALUES ('ทดสอบสูตร', '0990000301') RETURNING customer_id`)).customer_id;
  await db.query(`INSERT INTO salon_tables (table_number) VALUES ('ZT97')`);
  const session = (await one(db, `INSERT INTO service_sessions (table_number, customer_id, staff_id) VALUES ('ZT97', $1, 1) RETURNING session_id`, [customer])).session_id;
  const order = (await one(db, `INSERT INTO orders (customer_id, session_id, total_amount, net_amount, status) VALUES ($1,$2,0,0,'IN_SERVICE') RETURNING order_id`, [customer, session])).order_id;
  await db.query('UPDATE service_sessions SET order_id=$1 WHERE session_id=$2', [order, session]);
  const r = await applyPreset(db, { sessionId: session, presetId: preset, staffId: 1 });
  return { A, B, C, preset, itemA, session, order, detail: r.order_detail.order_detail_id, history: r.history.history_id };
}
const usages = async (db, historyId) => (await db.query(
  'SELECT product_id, quantity_used, preset_item_id FROM service_chemical_usages WHERE history_id=$1 ORDER BY product_id', [historyId])).rows;
const editLogs = async (db, sessionId) => (await db.query(
  `SELECT product_id, transaction_type, quantity, note FROM inventory_logs WHERE session_id=$1 AND note LIKE 'แก้สูตร:%' ORDER BY product_id`, [sessionId])).rows;
const auditsFor = async (db, historyId) => (await db.query(
  `SELECT old_value, new_value FROM audit_logs WHERE action='EDIT_FORMULA' AND target_type='service_history' AND target_id=$1`, [historyId])).rows;
const edit = (db, f, items) => editServiceFormula(db, { sessionId: f.session, orderDetailId: f.detail, items, staffId: 1 });

test('increase + add product moves only the difference and keeps the bill', () => inTx(async (db) => {
  const f = await fixture(db);
  const total = (await one(db, 'SELECT total_amount, net_amount FROM orders WHERE order_id=$1', [f.order]));
  const r = await edit(db, f, [{ product_id: f.A, quantity_used: 50 }, { product_id: f.B, quantity_used: 10 }, { product_id: f.C, quantity_used: 2 }]);
  assert.equal(r.changed, true);
  assert.equal(await stock(db, f.A), 50); // 100 − 30 − 20
  assert.equal(await stock(db, f.B), 90); // ไม่เปลี่ยน
  assert.equal(await stock(db, f.C), 3);
  assert.deepEqual((await editLogs(db, f.session)).map((l) => [l.product_id, l.transaction_type, l.quantity]),
    [[f.A, 'USAGE', -20], [f.C, 'USAGE', -2]]);
  assert.match((await editLogs(db, f.session))[0].note, /^แก้สูตร: ทดสอบสูตร A 30→50 ml$/);
  const u = await usages(db, f.history);
  assert.deepEqual(u.map((x) => [x.product_id, x.quantity_used]), [[f.A, 50], [f.B, 10], [f.C, 2]]);
  assert.equal(u[0].preset_item_id, f.itemA);
  assert.equal(u[2].preset_item_id, null);
  const h = await one(db, 'SELECT formula_notes FROM service_history WHERE history_id=$1', [f.history]);
  assert.equal(h.formula_notes, 'สูตรทดสอบ: ทดสอบสูตร A 50 ml, ทดสอบสูตร B 10 ml, ทดสอบสูตร C 2 ml (แก้ไขสูตร)');
  assert.deepEqual(await one(db, 'SELECT total_amount, net_amount FROM orders WHERE order_id=$1', [f.order]), total);
  const a = await auditsFor(db, f.history);
  assert.equal(a.length, 1);
  assert.deepEqual(a[0].new_value.items.map((x) => x.quantity_used), [50, 10, 2]);
  assert.deepEqual(a[0].old_value.items.map((x) => x.quantity_used), [30, 10]);
}));

test('decrease + remove returns stock with RETURN logs', () => inTx(async (db) => {
  const f = await fixture(db);
  await edit(db, f, [{ product_id: f.A, quantity_used: 25 }]);
  assert.equal(await stock(db, f.A), 75);
  assert.equal(await stock(db, f.B), 100);
  assert.deepEqual((await editLogs(db, f.session)).map((l) => [l.product_id, l.transaction_type, l.quantity]),
    [[f.A, 'RETURN', 5], [f.B, 'RETURN', 10]]);
  assert.deepEqual((await usages(db, f.history)).map((x) => x.product_id), [f.A]);
}));

test('shortage blocks the whole edit and lists every short product', () => inTx(async (db) => {
  const f = await fixture(db);
  await db.query('UPDATE products SET current_stock=5 WHERE product_id=$1', [f.B]);
  await assert.rejects(
    edit(db, f, [{ product_id: f.A, quantity_used: 40 }, { product_id: f.B, quantity_used: 20 }, { product_id: f.C, quantity_used: 9 }]),
    (e) => {
      assert.equal(e.code, 'INSUFFICIENT_STOCK');
      assert.deepEqual(e.details.map((d) => [d.product_id, d.current_stock, d.required]).sort((x, y) => x[0] - y[0]), [[f.B, 5, 10], [f.C, 5, 9]]);
      return true;
    });
  assert.equal(await stock(db, f.A), 70);
  assert.deepEqual((await usages(db, f.history)).map((x) => x.quantity_used), [30, 10]);
  assert.equal((await editLogs(db, f.session)).length, 0);
  assert.equal((await auditsFor(db, f.history)).length, 0);
}));

test('no change writes nothing', () => inTx(async (db) => {
  const f = await fixture(db);
  const r = await edit(db, f, [{ product_id: f.B, quantity_used: 10 }, { product_id: f.A, quantity_used: 30 }]);
  assert.equal(r.changed, false);
  assert.equal((await editLogs(db, f.session)).length, 0);
  assert.equal((await auditsFor(db, f.history)).length, 0);
}));

test('rejects closed session, product line, line of another session, duplicate products', () => inTx(async (db) => {
  const f = await fixture(db);
  await assert.rejects(edit(db, f, [{ product_id: f.A, quantity_used: 1 }, { product_id: f.A, quantity_used: 2 }]), (e) => e.status === 400);
  await assert.rejects(editServiceFormula(db, { sessionId: f.session, orderDetailId: 0, items: [{ product_id: f.A, quantity_used: 1 }], staffId: 1 }), (e) => e.status === 404);
  const p = await one(db, `INSERT INTO order_details (order_id, item_type, product_id, quantity, unit_price, subtotal) VALUES ($1,'PRODUCT',$2,1,0,0) RETURNING order_detail_id`, [f.order, f.A]);
  await assert.rejects(editServiceFormula(db, { sessionId: f.session, orderDetailId: p.order_detail_id, items: [{ product_id: f.A, quantity_used: 1 }], staffId: 1 }), (e) => e.status === 400);
  const other = (await one(db, `INSERT INTO service_sessions (table_number, customer_id, staff_id, status) VALUES ('ZT97', NULL, 1, 'CANCELLED') RETURNING session_id`)).session_id;
  await assert.rejects(editServiceFormula(db, { sessionId: other, orderDetailId: f.detail, items: [{ product_id: f.A, quantity_used: 1 }], staffId: 1 }), (e) => e.status === 400 || e.status === 404);
  await db.query(`UPDATE service_sessions SET status='COMPLETED' WHERE session_id=$1`, [f.session]);
  await assert.rejects(edit(db, f, [{ product_id: f.A, quantity_used: 1 }]), (e) => e.status === 400);
}));

test('cancel after edit returns the edited amounts', () => inTx(async (db) => {
  const f = await fixture(db);
  await edit(db, f, [{ product_id: f.A, quantity_used: 45 }, { product_id: f.C, quantity_used: 3 }]);
  await reverseServiceLine(db, { orderDetailId: f.detail, staffId: 1, reason: 'ทดสอบ' });
  assert.equal(await stock(db, f.A), 100);
  assert.equal(await stock(db, f.B), 100);
  assert.equal(await stock(db, f.C), 5);
}));

test('decimal amounts stay exact', () => inTx(async (db) => {
  const f = await fixture(db, { a: 12.5 });
  await edit(db, f, [{ product_id: f.A, quantity_used: 20.25 }, { product_id: f.B, quantity_used: 10 }]);
  assert.equal(await stock(db, f.A), 79.75);
  assert.deepEqual((await editLogs(db, f.session)).map((l) => l.quantity), [-7.75]);
}));

test('sessionDetail shows the formula on the service line', () => inTx(async (db) => {
  const f = await fixture(db);
  const s = await sessionDetail(f.session, db);
  const line = s.lines.find((l) => l.order_detail_id === f.detail);
  assert.deepEqual(line.formula.map((x) => [x.product_id, x.product_name, x.quantity_used, x.unit]),
    [[f.A, 'ทดสอบสูตร A', 30, 'ml'], [f.B, 'ทดสอบสูตร B', 10, 'ml']]);
}));

test('PUT formula with empty items → 400 before touching the DB', async () => {
  const token = signAccessToken({ kind: 'staff', sub: 1, role: 'admin', name: 'test' });
  const r = await request(createApp()).put('/api/sessions/1/lines/1/formula').set('Authorization', `Bearer ${token}`).send({ items: [] });
  assert.equal(r.status, 400);
});

test('usage report counts what was really used after edits and cancels', () => inTx(async (db) => {
  const f = await fixture(db);
  await edit(db, f, [{ product_id: f.A, quantity_used: 25 }, { product_id: f.C, quantity_used: 2 }]);
  const rows = await usageReport({ group_by: 'product' }, db);
  const used = (id) => rows.find((r) => r.product_name === `ทดสอบสูตร ${id}`);
  assert.equal(used('A').total_used, 25); // ตัด 30 แล้วคืน 5
  assert.equal(used('A').times, 1);
  assert.equal(used('B').total_used, 0); // ตัด 10 แล้วคืน 10 (เอาออก)
  assert.equal(used('C').total_used, 2);
}));
