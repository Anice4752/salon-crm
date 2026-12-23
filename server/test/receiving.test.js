// สแกนรับของเข้าร้าน (24 ธ.ค. 2026) — commit จริง จึงบังคับใช้ TEST_DATABASE_URL; รันหลัง core.test.js สร้าง schema/seed
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs/promises';

if (!process.env.TEST_DATABASE_URL) throw new Error('ต้องตั้ง TEST_DATABASE_URL (ฐานข้อมูลทดสอบ) — ห้ามใช้ DATABASE_URL จริง');
process.env.NODE_ENV = 'test';
process.env.DATABASE_URL = process.env.TEST_DATABASE_URL;

const { default: request } = await import('supertest');
const { createApp } = await import('../src/app.js');
const { signAccessToken } = await import('../src/middleware/auth.js');
const { pool } = await import('../src/db/pool.js');

const app = createApp();
const auth = {}, staffId = {};
for (const role of ['staff', 'manager', 'admin']) {
  const { rows: [s] } = await pool.query(`SELECT s.staff_id FROM staff s JOIN roles r USING (role_id) WHERE r.role_name=$1 AND s.is_active ORDER BY 1 LIMIT 1`, [role]);
  staffId[role] = s.staff_id;
  auth[role] = { Authorization: `Bearer ${signAccessToken({ kind: 'staff', sub: s.staff_id, role, name: 'test' })}` };
}
const RUN = Date.now().toString(36);
let n = 0;
const product = async ({ unit = 'ml', pack = 1000, packUnit = 'ขวด', barcode = null, stock = 0 } = {}) => (await pool.query(
  `INSERT INTO products (product_name, barcode, unit, pack_unit, pack_size, price, cost_price, current_stock) VALUES ($1,$2,$3,$4,$5,100,77.77,$6) RETURNING product_id`,
  [`รับของทดสอบ ${RUN}-${++n}`, barcode, unit, packUnit, pack, stock])).rows[0].product_id;
const order = async (items) => {
  const r = await request(app).post('/api/purchase-orders').set(auth.manager).send({ items: items.map(([product_id, quantity_ordered, unit_type = 'PACK']) => ({ product_id, quantity_ordered, unit_type, unit_cost: 50 })) });
  assert.equal(r.status, 201, JSON.stringify(r.body));
  return r.body.po_id;
};
const receive = (po_id, items, { who = 'staff', receipt_id = crypto.randomUUID() } = {}) => request(app).post('/api/receiving').set(auth[who])
  .send({ receipt_id, ...(po_id ? { po_id } : {}), items: items.map(([product_id, quantity]) => ({ product_id, quantity })) });
const stock = async (id) => (await pool.query('SELECT current_stock FROM products WHERE product_id=$1', [id])).rows[0].current_stock;
const status = async (id) => (await pool.query('SELECT status FROM purchase_orders WHERE po_id=$1', [id])).rows[0].status;
const got = async (id) => (await pool.query('SELECT quantity_received FROM purchase_order_details WHERE po_id=$1 ORDER BY po_detail_id', [id])).rows.map((r) => r.quantity_received);
const open = async (id) => (await request(app).get('/api/receiving/orders').set(auth.staff)).body.find((o) => o.po_id === id);
after(() => pool.end());

test('everything on the order arrives: stock rises, the order is done and leaves the waiting list', async () => {
  const [a, b] = [await product(), await product({ unit: 'หลอด', pack: 12, packUnit: 'กล่อง' })];
  const po = await order([[a, 2], [b, 1]]);
  const waiting = await open(po);
  assert.deepEqual(waiting.items.map((i) => [i.product_id, i.ordered, i.received]), [[a, 2000, 0], [b, 12, 0]]);
  const r = await receive(po, [[a, 2000], [b, 12]]);
  assert.equal(r.status, 201, JSON.stringify(r.body));
  assert.equal(r.body.po_status, 'RECEIVED');
  assert.deepEqual(r.body.items.map((i) => [i.product_id, i.before, i.after]), [[a, 0, 2000], [b, 0, 12]]);
  assert.equal(await stock(a), 2000); assert.equal(await status(po), 'RECEIVED'); assert.equal(await open(po), undefined);
  const { rows: [log] } = await pool.query(`SELECT transaction_type, quantity, po_id, created_by FROM inventory_logs WHERE product_id=$1`, [a]);
  assert.deepEqual(log, { transaction_type: 'PURCHASE', quantity: 2000, po_id: po, created_by: staffId.staff });
  assert.equal((await pool.query(`SELECT 1 FROM audit_logs WHERE action='RECEIVE_GOODS' AND target_id=$1`, [po])).rowCount, 1);
});

test('short delivery: the rest keeps waiting and is received in a second round', async () => {
  const a = await product();
  const po = await order([[a, 3]]);
  assert.equal((await receive(po, [[a, 1000]])).body.po_status, 'PARTIAL');
  assert.deepEqual((await open(po)).items.map((i) => [i.ordered, i.received]), [[3000, 1000]]);
  assert.equal((await open(po)).status, 'PARTIAL');
  assert.equal((await receive(po, [[a, 2000]])).body.po_status, 'RECEIVED');
  assert.equal(await stock(a), 3000);
  assert.equal((await receive(po, [[a, 1000]])).status, 400);
  assert.equal(await stock(a), 3000);
});

test('more than ordered and goods that are not on the order still go into stock; the order only counts its own goods', async () => {
  const [a, b, extra] = [await product(), await product(), await product()];
  const po = await order([[a, 1], [b, 1]]);
  const r = await receive(po, [[a, 3000], [extra, 500]]);
  assert.equal(r.body.po_status, 'PARTIAL');
  assert.deepEqual(await got(po), [3000, 0]);
  assert.equal(await stock(a), 3000); assert.equal(await stock(extra), 500);
});

test('only goods that are not on the order arrive: the order itself is still untouched and can be cancelled', async () => {
  const [a, extra] = [await product(), await product()];
  const po = await order([[a, 1]]);
  assert.equal((await receive(po, [[extra, 500]])).body.po_status, 'ORDERED');
  assert.equal(await stock(extra), 500);
  assert.equal((await request(app).post(`/api/purchase-orders/${po}/cancel`).set(auth.manager)).status, 200);
});

test('a carton is ordered, bottles are scanned; the same goods on two lines are filled together', async () => {
  const a = await product({ unit: 'ขวด', pack: 12, packUnit: 'ลัง' });
  const po = await order([[a, 1, 'PACK'], [a, 3, 'BASE']]);
  assert.deepEqual((await open(po)).items.map((i) => [i.product_id, i.ordered]), [[a, 15]]);
  assert.equal((await receive(po, [[a, 13]])).body.po_status, 'PARTIAL');
  assert.deepEqual(await got(po), [12, 1]);
  assert.equal((await receive(po, [[a, 2]])).body.po_status, 'RECEIVED');
  assert.deepEqual(await got(po), [12, 3]);
});

test('goods without an order', async () => {
  const a = await product();
  const r = await receive(null, [[a, 1000]]);
  assert.equal(r.status, 201); assert.equal(r.body.po_id, null); assert.equal(await stock(a), 1000);
});

test('pressing confirm again with the same receipt never adds stock twice: later, or both at once', async () => {
  const a = await product();
  const po = await order([[a, 5]]);
  const receipt_id = crypto.randomUUID();
  const both = await Promise.all([receive(po, [[a, 1000]], { receipt_id }), receive(po, [[a, 1000]], { receipt_id })]);
  const later = await receive(po, [[a, 1000]], { receipt_id });
  for (const r of [...both, later]) { assert.ok([200, 201].includes(r.status), JSON.stringify(r.body)); assert.equal(r.body.items[0].after, 1000); }
  assert.equal(await stock(a), 1000); assert.deepEqual(await got(po), [1000]);
});

test('the same receipt with another list is refused and says the first list is already in', async () => {
  const a = await product();
  const receipt_id = crypto.randomUUID();
  await receive(null, [[a, 1000]], { receipt_id });
  const r = await receive(null, [[a, 2000]], { receipt_id });
  assert.equal(r.status, 409); assert.equal(r.body.error.code, 'RECEIPT_USED'); assert.match(r.body.error.message, /รับเข้าไปแล้ว/);
  assert.equal(await stock(a), 1000);
});

test('two people receive the same order at once: both counts are kept', async () => {
  const [a, b] = [await product(), await product()];
  const po = await order([[a, 2], [b, 2]]);
  const rs = await Promise.all([receive(po, [[a, 1000], [b, 2000]]), receive(po, [[b, 0.5], [a, 1000]], { who: 'manager' })]);
  assert.deepEqual(rs.map((r) => r.status), [201, 201]);
  assert.equal(await stock(a), 2000); assert.deepEqual(await got(po), [2000, 2000.5]); assert.equal(await status(po), 'RECEIVED');
});

test('receiving while the manager cancels: exactly one of them wins (x5)', async () => {
  for (let i = 0; i < 5; i++) {
    const a = await product();
    const po = await order([[a, 1]]);
    const [r, c] = await Promise.all([receive(po, [[a, 1000]]), request(app).post(`/api/purchase-orders/${po}/cancel`).set(auth.manager)]);
    assert.deepEqual([r.status, c.status].sort(), r.status === 201 ? [201, 400] : [200, 400]);
    assert.equal(await stock(a), r.status === 201 ? 1000 : 0);
  }
});

test('one wrong product: nothing at all is received, and the receipt can be used again', async () => {
  const a = await product();
  const receipt_id = crypto.randomUUID();
  assert.equal((await receive(null, [[a, 1000], [999999999, 1]], { receipt_id })).status, 404);
  assert.equal(await stock(a), 0);
  assert.equal((await receive(null, [[a, 1000]], { receipt_id })).status, 201);
});

test('bad lists are refused with Thai messages', async () => {
  const a = await product();
  for (const items of [[], [[a, 0]], [[a, -5]], [[a, 0.001]], [[a, 1e9]], [[a, 1], [a, 2]], [['x', 1]]]) {
    const r = await receive(null, items);
    assert.equal(r.status, 400, JSON.stringify([items, r.body])); assert.match(JSON.stringify(r.body), /[\u0E00-\u0E7F]/);
  }
  assert.equal((await receive(null, [[a, 1]], { receipt_id: 'abc' })).status, 400);
  assert.equal((await receive(999999999, [[a, 1]])).status, 404);
  assert.equal(await stock(a), 0);
});

test('a partly received order cannot be cancelled, but the manager can close it; "receive the whole order" takes only the rest', async () => {
  const [a, b] = [await product(), await product()];
  const closed = await order([[a, 3]]);
  const close = (id, who) => request(app).post(`/api/purchase-orders/${id}/close`).set(auth[who]);
  assert.equal((await close(closed, 'manager')).status, 400); // ยังไม่รับอะไรเลย = ใช้ยกเลิก
  await receive(closed, [[a, 1000]]);
  const c = await request(app).post(`/api/purchase-orders/${closed}/cancel`).set(auth.manager);
  assert.equal(c.status, 400); assert.match(c.body.error.message, /ปิดใบ/);
  assert.equal((await close(closed, 'staff')).status, 403);
  assert.equal((await close(closed, 'manager')).status, 200);
  assert.equal(await status(closed), 'RECEIVED'); assert.equal(await stock(a), 1000); assert.deepEqual(await got(closed), [1000]);
  const rest = await order([[b, 3]]);
  await receive(rest, [[b, 1000]]);
  assert.equal((await request(app).post(`/api/purchase-orders/${rest}/receive`).set(auth.staff)).status, 200);
  assert.equal(await stock(b), 3000); assert.equal(await status(rest), 'RECEIVED');
});

test('staff see the waiting orders without any cost price; the manager list shows what has arrived', async () => {
  const a = await product();
  const po = await order([[a, 2]]);
  await receive(po, [[a, 1000]]);
  assert.doesNotMatch(JSON.stringify(await open(po)), /cost|subtotal|77\.77/);
  const row = (await request(app).get('/api/purchase-orders').set(auth.manager)).body.find((x) => x.po_id === po);
  assert.equal(row.items[0].quantity_received, 1000);
});

test('binding a bar code: free for goods without one, only an admin replaces one, never two goods on one code', async () => {
  const code = `88${Date.now()}`.slice(0, 13), upc = String(Date.now()).slice(-12).replace(/^0/, '1').padStart(12, '1');
  const [a, b] = [await product(), await product()];
  const bind = (who, body) => request(app).post('/api/receiving/barcode').set(auth[who]).send(body);
  assert.equal((await bind('staff', { product_id: a, barcode: ` ${code} ` })).status, 200);
  assert.equal((await pool.query('SELECT barcode FROM products WHERE product_id=$1', [a])).rows[0].barcode, code);
  assert.equal((await bind('staff', { product_id: a, barcode: code })).status, 200); // ผูกซ้ำเลขเดิม
  const dup = await bind('admin', { product_id: b, barcode: code });
  assert.equal(dup.status, 409); assert.match(dup.body.error.message, /ใช้กับสินค้า/);
  for (const who of ['staff', 'manager']) assert.equal((await bind(who, { product_id: a, barcode: upc, replace: true })).status, 403);
  const ask = await bind('admin', { product_id: a, barcode: upc });
  assert.equal(ask.status, 409); assert.equal(ask.body.error.code, 'BARCODE_SET');
  assert.equal((await bind('admin', { product_id: a, barcode: upc, replace: true })).status, 200);
  assert.equal((await bind('staff', { product_id: b, barcode: `0${upc}` })).status, 409); // EAN-13 ของ UPC เดียวกัน
  assert.equal((await bind('staff', { product_id: b, barcode: 'MY88-0001' })).status, 400); // QR ของร้าน
  assert.equal((await bind('staff', { product_id: b, barcode: 'https://example.com/x' })).status, 400);
  assert.equal((await pool.query(`SELECT 1 FROM audit_logs WHERE action='BIND_BARCODE' AND target_id=$1`, [a])).rowCount, 2);
});

test('the migration on an old database: received orders count as complete, waiting ones as zero, and it can run twice', async () => {
  const sql = await fs.readFile(new URL('../src/db/migrations/2026-12-24-receive-goods.sql', import.meta.url), 'utf8');
  const [a, b] = [await product(), await product()];
  const [done, waiting] = [await order([[a, 2]]), await order([[b, 2]])];
  await receive(done, [[a, 2000]]);
  await pool.query('ALTER TABLE purchase_order_details DROP COLUMN quantity_received');
  await pool.query('DROP TABLE stock_receipts');
  await pool.query(sql); await pool.query(sql);
  assert.deepEqual(await got(done), [2000]); assert.deepEqual(await got(waiting), [0]);
  assert.equal((await receive(waiting, [[b, 1000]])).status, 201);
});

test('the product form refuses a shop QR code or a web link as a bar code', async () => {
  const body = { product_name: `เลขต้องห้าม ${RUN}`, unit: 'ชิ้น', price: 1 };
  for (const barcode of ['MY88-0001', 'https://example.com/x']) {
    const r = await request(app).post('/api/products').set(auth.admin).send({ ...body, barcode });
    assert.equal(r.status, 400, barcode); assert.match(JSON.stringify(r.body), /บาร์โค้ด/);
  }
  assert.equal((await request(app).post('/api/products').set(auth.admin).send({ ...body, barcode: '' })).status, 201);
});
