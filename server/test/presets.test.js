// BUG-18: Preset ที่เคยใช้แล้วต้องแก้ ปิด และลบรายการได้ — ประวัติการใช้ยาไม่หาย สต๊อกไม่ขยับ
// ทุกเทสต์อยู่ใน transaction ที่ ROLLBACK
import 'dotenv/config';
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { pool } from '../src/db/pool.js';
import { applyPreset } from '../src/modules/stock.service.js';
import { writePresetItems } from '../src/modules/stock.js';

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

async function fixture(db) {
  const prod = (name) => one(db, `INSERT INTO products (product_name, unit, price, current_stock, min_stock_level) VALUES ($1,'ml',0,100,10) RETURNING product_id`, [name]).then((r) => r.product_id);
  const A = await prod('ทดสอบพรีเซ็ต A'); const B = await prod('ทดสอบพรีเซ็ต B');
  const sv = (await one(db, `INSERT INTO services (service_name, price) VALUES ('ดัดทดสอบพรีเซ็ต', 1800) RETURNING service_id`)).service_id;
  const preset = (await one(db, `INSERT INTO presets (preset_name, service_id) VALUES ('พรีเซ็ตทดสอบ', $1) RETURNING preset_id`, [sv])).preset_id;
  await writePresetItems(db, preset, [{ product_id: A, quantity_used: 30 }, { product_id: B, quantity_used: 10 }]);
  const customer = (await one(db, `INSERT INTO customers (customer_name, phone) VALUES ('ทดสอบพรีเซ็ต', '0990000302') RETURNING customer_id`)).customer_id;
  await db.query(`INSERT INTO salon_tables (table_number) VALUES ('ZT96')`);
  const session = (await one(db, `INSERT INTO service_sessions (table_number, customer_id, staff_id) VALUES ('ZT96', $1, 1) RETURNING session_id`, [customer])).session_id;
  const order = (await one(db, `INSERT INTO orders (customer_id, session_id, total_amount, net_amount, status) VALUES ($1,$2,0,0,'IN_SERVICE') RETURNING order_id`, [customer, session])).order_id;
  await db.query('UPDATE service_sessions SET order_id=$1 WHERE session_id=$2', [order, session]);
  const r = await applyPreset(db, { sessionId: session, presetId: preset, staffId: 1 });
  return { A, B, preset, history: r.history.history_id };
}
const items = (db, preset) => db.query('SELECT preset_item_id, product_id, quantity_used FROM preset_items WHERE preset_id=$1 ORDER BY product_id', [preset]).then((r) => r.rows);
const usages = (db, h) => db.query('SELECT product_id, quantity_used, preset_item_id FROM service_chemical_usages WHERE history_id=$1 ORDER BY product_id', [h]).then((r) => r.rows);
const stockOf = async (db, id) => Number((await one(db, 'SELECT current_stock FROM products WHERE product_id=$1', [id])).current_stock);

test('saving a used preset with the same values keeps item ids and usage links', () => inTx(async (db) => {
  const f = await fixture(db);
  const before = await items(db, f.preset);
  await writePresetItems(db, f.preset, [{ product_id: f.A, quantity_used: 30 }, { product_id: f.B, quantity_used: 10 }]);
  assert.deepEqual(await items(db, f.preset), before);
  assert.ok((await usages(db, f.history)).every((u) => u.preset_item_id !== null));
}));

test('changing a quantity updates the row in place (same preset_item_id)', () => inTx(async (db) => {
  const f = await fixture(db);
  const before = await items(db, f.preset);
  await writePresetItems(db, f.preset, [{ product_id: f.A, quantity_used: 45 }, { product_id: f.B, quantity_used: 10 }]);
  const after = await items(db, f.preset);
  assert.equal(after[0].preset_item_id, before[0].preset_item_id);
  assert.equal(Number(after[0].quantity_used), 45);
}));

test('removing a used item keeps the usage row with preset_item_id NULL and stock unchanged', () => inTx(async (db) => {
  const f = await fixture(db);
  const stockA = await stockOf(db, f.A); const stockB = await stockOf(db, f.B);
  await writePresetItems(db, f.preset, [{ product_id: f.A, quantity_used: 30 }]);
  assert.equal((await items(db, f.preset)).length, 1);
  const u = await usages(db, f.history);
  assert.equal(u.length, 2);
  assert.equal(u.find((x) => x.product_id === f.B).preset_item_id, null);
  assert.equal(await stockOf(db, f.A), stockA);
  assert.equal(await stockOf(db, f.B), stockB);
}));

test('a new product is inserted alongside kept rows', () => inTx(async (db) => {
  const f = await fixture(db);
  const C = (await one(db, `INSERT INTO products (product_name, unit, price, current_stock, min_stock_level) VALUES ('ทดสอบพรีเซ็ต C','ml',0,5,1) RETURNING product_id`)).product_id;
  await writePresetItems(db, f.preset, [{ product_id: f.A, quantity_used: 30 }, { product_id: f.B, quantity_used: 10 }, { product_id: C, quantity_used: 2 }]);
  assert.equal((await items(db, f.preset)).length, 3);
}));
