// แก้ไขบิล: ถอยบิลที่จ่ายแล้ว แล้วเปิดบิลใหม่ (ไม่ผูกโต๊ะ) ที่มีรายการเดิมครบ ไม่ตัดสต๊อกซ้ำ
// ใช้ DATABASE_URL ตัวจริง แต่ทุกเทสต์อยู่ใน transaction ที่ ROLLBACK (ไม่ทิ้งข้อมูล)
import 'dotenv/config';
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import { pool } from '../src/db/pool.js';
import { createApp } from '../src/app.js';
import { signAccessToken } from '../src/middleware/auth.js';
import { applyPreset, addServiceLine, moveStock, refreshOrderTotals, reverseServiceLine } from '../src/modules/stock.service.js';
import { checkoutSession, computeBill, correctOrder, listOrders, receipt, voidOrder } from '../src/modules/pos.js';
import { openSession, sessionDetail } from '../src/modules/booking.js';
import { sellPackage } from '../src/modules/customers.js';

after(() => pool.end());

async function inTx(fn) {
  const db = await pool.connect();
  try { await db.query('BEGIN'); return await fn(db); } finally { await db.query('ROLLBACK'); db.release(); }
}
const one = async (db, sql, params) => (await db.query(sql, params)).rows[0];
const ctx = { staffId: 1, ip: '127.0.0.1' };
let seq = 0;

/** บริการทำสี ฿900 + Preset ใช้สินค้า 10 ml, บริการตัดผม ฿300 (ไม่มี Preset), ลูกค้า 1 คน, โต๊ะทดสอบ */
async function fixture(db) {
  const color = (await one(db, `INSERT INTO services (service_name, price) VALUES ('ทำสีแก้บิลทดสอบ', 900) RETURNING service_id`)).service_id;
  const cut = (await one(db, `INSERT INTO services (service_name, price) VALUES ('ตัดผมแก้บิลทดสอบ', 300) RETURNING service_id`)).service_id;
  const product = (await one(db, `INSERT INTO products (product_name, unit, price, current_stock, min_stock_level) VALUES ('สีแก้บิลทดสอบ', 'ml', 0, 500, 10) RETURNING product_id`)).product_id;
  const preset = (await one(db, `INSERT INTO presets (preset_name, service_id) VALUES ('ทำสีแก้บิลทดสอบ', $1) RETURNING preset_id`, [color])).preset_id;
  await db.query(`INSERT INTO preset_items (preset_id, product_id, quantity_used, unit) VALUES ($1,$2,10,'ml')`, [preset, product]);
  const customer = (await one(db, `INSERT INTO customers (customer_name, phone) VALUES ('ทดสอบแก้บิล', '0990000801') RETURNING customer_id`)).customer_id;
  return { color, cut, product, preset, customer };
}
const newTable = async (db) => { const t = `ZC${++seq}`; await db.query('INSERT INTO salon_tables (table_number) VALUES ($1)', [t]); return t; };
const stock = async (db, id) => Number((await one(db, 'SELECT current_stock FROM products WHERE product_id=$1', [id])).current_stock);

/** เปิดโต๊ะ ใส่ Preset ทำสี + ตัดผม แล้วจ่ายเงินสด → บิลที่ชำระแล้ว */
async function paidBill(db, f, { cardId = null } = {}) {
  const s = await openSession(db, { table_number: await newTable(db), customer_id: f.customer }, ctx);
  await applyPreset(db, { sessionId: s.session_id, presetId: f.preset, staffId: 1 });
  await addServiceLine(db, { sessionId: s.session_id, serviceId: f.cut, staffId: 1 });
  const orderId = await checkoutSession(db, { sessionId: s.session_id, customerVoucherId: cardId, promoId: null, paymentMethod: 'CASH', staffId: 1, ip: '127.0.0.1' });
  return { session: s.session_id, orderId };
}
const auditCount = async (db) => (await one(db, `SELECT count(*)::int n FROM audit_logs WHERE action='CORRECT_ORDER'`)).n;

test('correcting a paid bill voids it and opens a table-less bill with the same lines and no stock move', () => inTx(async (db) => {
  const f = await fixture(db);
  const { orderId } = await paidBill(db, f);
  const before = await stock(db, f.product);
  const audits = await auditCount(db);
  const r = await correctOrder(db, { orderId, reason: 'คิดราคาผิด', ...ctx });

  const old = await one(db, 'SELECT * FROM orders WHERE order_id=$1', [orderId]);
  assert.equal(old.status, 'VOIDED');
  assert.equal(old.voided_by, 1);
  assert.equal(old.void_reason, 'คิดราคาผิด');

  const fresh = await one(db, 'SELECT * FROM orders WHERE order_id=$1', [r.order_id]);
  assert.equal(fresh.status, 'IN_SERVICE');
  assert.equal(fresh.corrects_order_id, orderId);
  assert.equal(fresh.session_id, r.session_id);
  assert.equal(Number(fresh.total_amount), Number(old.total_amount));
  const lines = (o) => db.query('SELECT item_type, service_id, preset_id, quantity, unit_price FROM order_details WHERE order_id=$1 ORDER BY order_detail_id', [o]).then((x) => x.rows);
  assert.deepEqual(await lines(r.order_id), await lines(orderId));

  const ses = await one(db, 'SELECT * FROM service_sessions WHERE session_id=$1', [r.session_id]);
  assert.equal(ses.table_number, null);
  assert.equal(ses.status, 'OPEN');
  assert.equal(ses.order_id, r.order_id);
  assert.equal(await stock(db, f.product), before, 'no stock moved');
  assert.equal(await auditCount(db), audits + 1);
}));

test('removing a copied preset line returns its chemicals once', () => inTx(async (db) => {
  const f = await fixture(db);
  const start = await stock(db, f.product);
  const { orderId } = await paidBill(db, f);
  assert.equal(await stock(db, f.product), start - 10);
  const r = await correctOrder(db, { orderId, reason: 'ใส่ทำสีผิด', ...ctx });
  const line = await one(db, `SELECT order_detail_id FROM order_details WHERE order_id=$1 AND preset_id IS NOT NULL`, [r.order_id]);
  await reverseServiceLine(db, { orderDetailId: line.order_detail_id, staffId: 1, reason: 'ไม่ได้ทำสี' });
  assert.equal(await stock(db, f.product), start);
  // ประวัติบริการของบรรทัดที่เหลือย้ายมาอยู่ Session ใหม่
  const moved = await one(db, 'SELECT count(*)::int n FROM service_history WHERE session_id=$1 AND order_detail_id IS NOT NULL', [r.session_id]);
  assert.equal(moved.n, 1);
}));

test('a package used on the old bill can be used again on the corrected bill', () => inTx(async (db) => {
  const f = await fixture(db);
  const voucher = (await one(db, `INSERT INTO vouchers (voucher_name, price, service_id, uses, validity_months) VALUES ('ทดสอบแก้บิลแพ็กเกจ', 1000, $1, 3, 6) RETURNING voucher_id`, [f.cut])).voucher_id;
  const card = await sellPackage(db, { customerId: f.customer, voucherId: voucher, paymentMethod: 'CASH', staffId: 1, ip: '127.0.0.1' });
  const { orderId } = await paidBill(db, f, { cardId: card.customer_voucher_id });
  const left = async () => Number((await one(db, 'SELECT remaining_treatments FROM customer_vouchers WHERE customer_voucher_id=$1', [card.customer_voucher_id])).remaining_treatments);
  assert.equal(await left(), 2);
  const r = await correctOrder(db, { orderId, reason: 'ลืมโปรโมชัน', ...ctx });
  assert.equal(await left(), 3);
  const q = await computeBill(db, { order_id: r.order_id, customer_id: f.customer }, { customerVoucherId: card.customer_voucher_id });
  assert.equal(q.voucher_amount, 300);
}));

test('a bill can be corrected once; its correction can be corrected after paying', () => inTx(async (db) => {
  const f = await fixture(db);
  const { orderId } = await paidBill(db, f);
  const r = await correctOrder(db, { orderId, reason: 'ครั้งแรก', ...ctx });
  await assert.rejects(correctOrder(db, { orderId, reason: 'ซ้ำ', ...ctx }), { status: 400 });
  const paid = await checkoutSession(db, { sessionId: r.session_id, customerVoucherId: null, promoId: null, paymentMethod: 'TRANSFER', staffId: 1, ip: '127.0.0.1' });
  assert.equal(paid, r.order_id);
  const r2 = await correctOrder(db, { orderId: r.order_id, reason: 'ครั้งที่สอง', ...ctx });
  assert.equal((await one(db, 'SELECT corrects_order_id FROM orders WHERE order_id=$1', [r2.order_id])).corrects_order_id, r.order_id);
}));

test('the same paid bill cannot get two corrections', () => inTx(async (db) => {
  const f = await fixture(db);
  const { orderId } = await paidBill(db, f);
  // บิลเดิมถูกถอยไปแล้วจากการแก้ครั้งแรก: จำลองว่าคนที่สองเห็นบิลยังเป็น COMPLETED (กดพร้อมกัน)
  await correctOrder(db, { orderId, reason: 'คนแรก', ...ctx });
  await db.query(`UPDATE orders SET status='COMPLETED' WHERE order_id=$1`, [orderId]);
  await assert.rejects(correctOrder(db, { orderId, reason: 'คนที่สอง', ...ctx }), { status: 409, message: /ถูกแก้ไขไปแล้ว/ });
}));

test('unpaid, sale-only and missing bills are refused', () => inTx(async (db) => {
  const f = await fixture(db);
  const s = await openSession(db, { table_number: await newTable(db), customer_id: f.customer }, ctx);
  await assert.rejects(correctOrder(db, { orderId: s.order_id, reason: 'ยังไม่จ่าย', ...ctx }), { status: 400 });
  const sale = (await one(db, `INSERT INTO orders (customer_id, total_amount, net_amount, status) VALUES ($1, 100, 100, 'COMPLETED') RETURNING order_id`, [f.customer])).order_id;
  await assert.rejects(correctOrder(db, { orderId: sale, reason: 'บิลขาย', ...ctx }), { status: 400, message: /ถอยบิล/ });
  await assert.rejects(correctOrder(db, { orderId: 2147483000, reason: 'ไม่มี', ...ctx }), { status: 404 });
}));

test('a customer with a pending correction can still be seated at a table', () => inTx(async (db) => {
  const f = await fixture(db);
  const { orderId } = await paidBill(db, f);
  await correctOrder(db, { orderId, reason: 'คิดผิด', ...ctx });
  const s = await openSession(db, { table_number: await newTable(db), customer_id: f.customer }, ctx);
  assert.ok(s.session_id);
}));

test('only a manager can correct, and a reason is required', async () => {
  const app = createApp();
  // สิทธิ์อ่านจาก DB ทุกคำขอ (BUG-07) จึงต้องใช้พนักงานจริงของแต่ละ role
  const ids = {};
  for (const role of ['staff', 'manager']) {
    ids[role] = (await pool.query("SELECT s.staff_id FROM staff s JOIN roles r USING (role_id) WHERE r.role_name=$1 AND s.is_active ORDER BY s.staff_id LIMIT 1", [role])).rows[0].staff_id;
  }
  const as = (role) => ({ Authorization: `Bearer ${signAccessToken({ kind: 'staff', sub: ids[role], role, name: 'ทดสอบ' })}` });
  assert.equal((await request(app).post('/api/orders/1/correct').set(as('staff')).send({ reason: 'คิดผิดนะ' })).status, 403);
  assert.equal((await request(app).post('/api/orders/1/correct').set(as('manager')).send({ reason: '' })).status, 400);
  assert.equal((await request(app).post('/api/orders/2147483000/correct').set(as('manager')).send({ reason: 'คิดผิดนะ' })).status, 404);
});

const rno = (id) => `R${String(id).padStart(6, '0')}`;

test('receipts link the old and the corrected bill both ways', () => inTx(async (db) => {
  const f = await fixture(db);
  const { orderId } = await paidBill(db, f);
  const r = await correctOrder(db, { orderId, reason: 'คิดราคาผิด', ...ctx });
  const old = await receipt(orderId, db);
  assert.equal(old.corrected_by.order_id, r.order_id);
  assert.equal(old.corrected_by.receipt_no, rno(r.order_id));
  assert.equal(old.corrected_by.status, 'IN_SERVICE');
  assert.equal(old.corrected_by.session_id, r.session_id);
  assert.equal(old.corrects, null);
  const fresh = await receipt(r.order_id, db);
  assert.equal(fresh.corrects.order_id, orderId);
  assert.equal(fresh.corrects.receipt_no, rno(orderId));
  assert.equal(fresh.corrects.void_reason, 'คิดราคาผิด');
  assert.ok(fresh.corrects.voided_by_name);
  assert.ok(fresh.corrects.voided_at);
  assert.equal(fresh.corrected_by, null);
}));

test('orders list shows a pending correction and who voided', () => inTx(async (db) => {
  const f = await fixture(db);
  const { orderId } = await paidBill(db, f);
  const r = await correctOrder(db, { orderId, reason: 'คิดราคาผิด', ...ctx });
  const rows = await listOrders(db, { from: null, to: null, status: null });
  const pending = rows.find((o) => o.order_id === r.order_id);
  assert.equal(pending.status, 'IN_SERVICE');
  assert.equal(pending.corrects_order_id, orderId);
  assert.equal(pending.session_id, r.session_id);
  const voided = rows.find((o) => o.order_id === orderId);
  assert.equal(voided.status, 'VOIDED');
  assert.equal(voided.corrected_by_order_id, r.order_id);
  assert.ok(voided.voided_by_name);
  // บิลที่เปิดโต๊ะอยู่ตามปกติ (ยังไม่จ่าย ไม่ใช่บิลแก้ไข) ไม่ขึ้นในรายการบิล
  const open = await openSession(db, { table_number: await newTable(db), customer_id: f.customer }, ctx);
  assert.equal((await listOrders(db, { from: null, to: null, status: null })).some((o) => o.order_id === open.order_id), false);
}));

test('session detail of a corrected bill says which bill it fixes', () => inTx(async (db) => {
  const f = await fixture(db);
  const { orderId, session } = await paidBill(db, f);
  const r = await correctOrder(db, { orderId, reason: 'คิดราคาผิด', ...ctx });
  const d = await sessionDetail(r.session_id, db);
  assert.equal(d.table_number, null);
  assert.equal(d.corrects.order_id, orderId);
  assert.equal(d.corrects.receipt_no, rno(orderId));
  assert.equal(d.corrects.void_reason, 'คิดราคาผิด');
  assert.equal(d.lines.length, 2);
  assert.equal((await sessionDetail(session, db)).corrects, null);
}));

test('an unpaid correction stays on the orders list whatever dates are picked', () => inTx(async (db) => {
  const f = await fixture(db);
  const { orderId } = await paidBill(db, f);
  const r = await correctOrder(db, { orderId, reason: 'คิดราคาผิด', ...ctx });
  const rows = await listOrders(db, { from: '2000-01-01', to: '2000-01-02', status: null });
  assert.ok(rows.some((o) => o.order_id === r.order_id && o.status === 'IN_SERVICE'));
  assert.equal(rows.some((o) => o.order_id === orderId), false, 'other bills still follow the dates');
}));

test('a paid correction counts on the day of the original bill', () => inTx(async (db) => {
  const f = await fixture(db);
  const { orderId } = await paidBill(db, f);
  await db.query(`UPDATE orders SET order_date = '2026-11-30 15:00' WHERE order_id=$1`, [orderId]);
  const r = await correctOrder(db, { orderId, reason: 'เปลี่ยนวิธีจ่าย', ...ctx });
  await checkoutSession(db, { sessionId: r.session_id, customerVoucherId: null, promoId: null, paymentMethod: 'TRANSFER', staffId: 1, ip: '127.0.0.1' });
  const day = async (id) => (await one(db, `SELECT to_char(order_date, 'YYYY-MM-DD HH24:MI') d FROM orders WHERE order_id=$1`, [id])).d;
  assert.equal(await day(r.order_id), '2026-11-30 15:00');
  // แก้ต่อเป็นสาย ก็ยังนับวันของบิลแรก
  const r2 = await correctOrder(db, { orderId: r.order_id, reason: 'แก้อีกครั้ง', ...ctx });
  await checkoutSession(db, { sessionId: r2.session_id, customerVoucherId: null, promoId: null, paymentMethod: 'CASH', staffId: 1, ip: '127.0.0.1' });
  assert.equal(await day(r2.order_id), '2026-11-30 15:00');
}));

// สินค้าหน้าร้านกลับเข้าสต๊อกเมื่อยกเลิก (23 ธ.ค. 2026)
/** บิลที่มีทำสี (Preset ใช้เคมี 10) + สินค้าหน้าร้าน 3 ชิ้น สต๊อกสินค้าเริ่มที่ 8 → เหลือ 5 */
async function billWithRetail(db, f, { pay = true } = {}) {
  const retail = (await one(db, `INSERT INTO products (product_name, unit, price, current_stock, min_stock_level) VALUES ('แชมพูขายทดสอบ', 'ขวด', 250, 8, 1) RETURNING product_id`)).product_id;
  const s = await openSession(db, { table_number: await newTable(db), customer_id: f.customer }, ctx);
  await applyPreset(db, { sessionId: s.session_id, presetId: f.preset, staffId: 1 });
  // เหมือน POST /sessions/:id/products
  await moveStock(db, { productId: retail, delta: -3, type: 'USAGE', staffId: 1, orderId: s.order_id, sessionId: s.session_id, note: 'ขายหน้าร้าน' });
  await db.query(`INSERT INTO order_details (order_id, item_type, product_id, quantity, unit_price, subtotal, staff_id) VALUES ($1,'PRODUCT',$2,3,250,750,1)`, [s.order_id, retail]);
  await refreshOrderTotals(db, s.order_id);
  assert.equal(await stock(db, retail), 5);
  const orderId = pay ? await checkoutSession(db, { sessionId: s.session_id, customerVoucherId: null, promoId: null, paymentMethod: 'CASH', staffId: 1, ip: '127.0.0.1' }) : s.order_id;
  return { retail, orderId };
}
const productLine = (db, orderId) => one(db, `SELECT order_detail_id FROM order_details WHERE order_id=$1 AND item_type='PRODUCT'`, [orderId]).then((l) => l.order_detail_id);

test('cancelling a retail product line puts the whole quantity back, once, with a RETURN log', () => inTx(async (db) => {
  const f = await fixture(db);
  const { retail, orderId } = await billWithRetail(db, f, { pay: false });
  const line = await productLine(db, orderId);
  assert.equal((await reverseServiceLine(db, { orderDetailId: line, staffId: 1, reason: 'ลูกค้าเปลี่ยนใจ' })).returned, 1);
  assert.equal(await stock(db, retail), 8);
  const log = await one(db, `SELECT * FROM inventory_logs WHERE product_id=$1 AND transaction_type='RETURN'`, [retail]);
  assert.equal(Number(log.quantity), 3); assert.equal(log.order_id, orderId); assert.match(log.note, /ลูกค้าเปลี่ยนใจ/);
  await assert.rejects(reverseServiceLine(db, { orderDetailId: line, staffId: 1, reason: 'กดซ้ำ' }), { status: 404 });
  assert.equal(await stock(db, retail), 8);
}));

test('voiding a paid bill puts retail products back but not the chemicals already used', () => inTx(async (db) => {
  const f = await fixture(db);
  const { retail, orderId } = await billWithRetail(db, f);
  const chemical = await stock(db, f.product);
  await voidOrder(db, { orderId, reason: 'คืนเงิน', ...ctx });
  assert.equal(await stock(db, retail), 8);
  assert.equal(await stock(db, f.product), chemical);
  await assert.rejects(voidOrder(db, { orderId, reason: 'กดซ้ำ', ...ctx }), { status: 400 });
  assert.equal(await stock(db, retail), 8);
}));

test('correcting a bill does not return products twice: only removing the line or voiding the new bill does', () => inTx(async (db) => {
  const f = await fixture(db);
  const a = await billWithRetail(db, f);
  const r = await correctOrder(db, { orderId: a.orderId, reason: 'คิดผิด', ...ctx });
  assert.equal(await stock(db, a.retail), 5, 'the products are still on the new bill');
  await reverseServiceLine(db, { orderDetailId: await productLine(db, r.order_id), staffId: 1, reason: 'ไม่ได้ซื้อ' });
  assert.equal(await stock(db, a.retail), 8);

  const b = await billWithRetail(db, f);
  const n = await correctOrder(db, { orderId: b.orderId, reason: 'คิดผิด', ...ctx });
  await checkoutSession(db, { sessionId: n.session_id, customerVoucherId: null, promoId: null, paymentMethod: 'CASH', staffId: 1, ip: '127.0.0.1' });
  assert.equal(await stock(db, b.retail), 5);
  await voidOrder(db, { orderId: n.order_id, reason: 'คืนเงิน', ...ctx });
  assert.equal(await stock(db, b.retail), 8);
}));
