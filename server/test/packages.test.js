// แพ็กเกจบริการ: ขาย → ใช้ตอนจ่ายเงิน (ฟรีบริการนั้น 1 หน่วย, หัก 1 ครั้ง) → ถอยบิลคืนครั้ง → ประวัติการใช้
// ใช้ DATABASE_URL ตัวจริง แต่ทุกเทสต์อยู่ใน transaction ที่ ROLLBACK (ไม่ทิ้งข้อมูล)
import 'dotenv/config';
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { pool } from '../src/db/pool.js';
import { addServiceLine } from '../src/modules/stock.service.js';
import { checkoutSession, computeBill, voidOrder } from '../src/modules/pos.js';
import { customerVouchers, sellPackage, sellVoucherBody } from '../src/modules/customers.js';

after(() => pool.end());

async function inTx(fn) {
  const db = await pool.connect();
  try { await db.query('BEGIN'); return await fn(db); } finally { await db.query('ROLLBACK'); db.release(); }
}
const one = async (db, sql, params) => (await db.query(sql, params)).rows[0];
let seq = 0;

/** บริการ A ฿400, B ฿900 · แพ็กเกจ A × 3 ฿1,000 อายุ 6 เดือน · ลูกค้า 1 คน */
async function fixture(db) {
  const A = (await one(db, `INSERT INTO services (service_name, price) VALUES ('ตัดผมแพ็กเกจทดสอบ', 400) RETURNING service_id`)).service_id;
  const B = (await one(db, `INSERT INTO services (service_name, price) VALUES ('ทำสีแพ็กเกจทดสอบ', 900) RETURNING service_id`)).service_id;
  const voucher = (await one(db, `INSERT INTO vouchers (voucher_name, price, service_id, uses, validity_months)
     VALUES ('ทดสอบแพ็กเกจ', 1000, $1, 3, 6) RETURNING voucher_id`, [A])).voucher_id;
  const customer = (await one(db, `INSERT INTO customers (customer_name, phone) VALUES ('ทดสอบแพ็กเกจ', '0990000721') RETURNING customer_id`)).customer_id;
  const card = await sellPackage(db, { customerId: customer, voucherId: voucher, paymentMethod: 'CASH', staffId: 1, ip: '127.0.0.1' });
  return { A, B, voucher, customer, card };
}
/** เปิดโต๊ะทดสอบ + บิล แล้วเพิ่มบริการตามรายการ */
async function openBill(db, customer, serviceIds) {
  const table = `ZP${++seq}`;
  await db.query(`INSERT INTO salon_tables (table_number) VALUES ($1)`, [table]);
  const session = (await one(db, `INSERT INTO service_sessions (table_number, customer_id, staff_id) VALUES ($1,$2,1) RETURNING session_id`, [table, customer])).session_id;
  const order = (await one(db, `INSERT INTO orders (customer_id, session_id, total_amount, net_amount, status) VALUES ($1,$2,0,0,'IN_SERVICE') RETURNING order_id`, [customer, session])).order_id;
  await db.query('UPDATE service_sessions SET order_id=$1 WHERE session_id=$2', [order, session]);
  const lines = [];
  for (const id of serviceIds) lines.push((await addServiceLine(db, { sessionId: session, serviceId: id, staffId: 1 })).order_detail);
  return { session, order: { order_id: order, customer_id: customer }, lines };
}
const quote = (db, bill, cardId, promoId) => computeBill(db, bill.order, { customerVoucherId: cardId, promoId });

test('selling copies uses, service and a month-based expiry', () => inTx(async (db) => {
  const f = await fixture(db);
  assert.equal(Number(f.card.remaining_treatments), 3);
  assert.equal(f.card.total_uses, 3);
  assert.equal(f.card.service_id, f.A);
  assert.equal(f.card.option_selected, 'C');
  const { ok } = await one(db, `SELECT ($1::timestamp)::date = (NOW() + INTERVAL '6 months')::date AS ok`, [f.card.expired_at]);
  assert.ok(ok, 'expires 6 calendar months from today');
  const sale = await one(db, `SELECT * FROM orders WHERE customer_id=$1 AND session_id IS NULL ORDER BY order_id DESC LIMIT 1`, [f.customer]);
  assert.equal(Number(sale.net_amount), 1000);
}));

test('old app body with option_selected still sells a package', () => {
  assert.deepEqual(sellVoucherBody({ voucher_id: '5', option_selected: 'A', payment_method: 'CASH' }), { voucher_id: 5, payment_method: 'CASH' });
});

test('stopped or old-style template cannot be sold', () => inTx(async (db) => {
  const f = await fixture(db);
  await db.query('UPDATE vouchers SET is_active=FALSE WHERE voucher_id=$1', [f.voucher]);
  await assert.rejects(sellPackage(db, { customerId: f.customer, voucherId: f.voucher, paymentMethod: 'CASH', staffId: 1 }), (e) => e.status === 400);
  const old = (await one(db, `INSERT INTO vouchers (voucher_name, price, opt_a_credit) VALUES ('ทดสอบแบบเก่า', 1000, 1050) RETURNING voucher_id`)).voucher_id;
  await assert.rejects(sellPackage(db, { customerId: f.customer, voucherId: old, paymentMethod: 'CASH', staffId: 1 }), (e) => e.status === 400);
}));

test('a bill with the service gets one unit free', () => inTx(async (db) => {
  const f = await fixture(db);
  const bill = await openBill(db, f.customer, [f.A, f.B]);
  const q = await quote(db, bill, f.card.customer_voucher_id);
  assert.equal(q.voucher_amount, 400);
  assert.equal(q.voucher_treatments, 1);
  assert.equal(q.net, 900);
}));

test('quantity 2 or a later price change frees one unit at the line price', () => inTx(async (db) => {
  const f = await fixture(db);
  const bill = await openBill(db, f.customer, [f.A]);
  await db.query('UPDATE order_details SET quantity=2, subtotal=800 WHERE order_detail_id=$1', [bill.lines[0].order_detail_id]);
  await db.query('UPDATE services SET price=650 WHERE service_id=$1', [f.A]);
  const q = await quote(db, bill, f.card.customer_voucher_id);
  assert.equal(q.voucher_amount, 400, 'unit price on the bill line, one unit');
}));

test('promotion first, package capped at what is left to pay', () => inTx(async (db) => {
  const f = await fixture(db);
  const bill = await openBill(db, f.customer, [f.A]);
  const promo = (await one(db, `INSERT INTO promotions (promo_name, discount_type, discount_value, start_date, end_date)
     VALUES ('ทดสอบลด 75%', 'PERCENT', 75, NOW() - INTERVAL '1 day', NOW() + INTERVAL '1 day') RETURNING promo_id`)).promo_id;
  const q = await quote(db, bill, f.card.customer_voucher_id, promo);
  assert.equal(q.promo_discount, 300);
  assert.equal(q.voucher_amount, 100);
  assert.equal(q.net, 0);
}));

test('a bill without the service is refused', () => inTx(async (db) => {
  const f = await fixture(db);
  const bill = await openBill(db, f.customer, [f.B]);
  await assert.rejects(quote(db, bill, f.card.customer_voucher_id), (e) => e.status === 400 && e.message.includes('ตัดผมแพ็กเกจทดสอบ'));
}));

test('used up, expired, inactive or old-style card is refused', () => inTx(async (db) => {
  const f = await fixture(db);
  const bill = await openBill(db, f.customer, [f.A]);
  const id = f.card.customer_voucher_id;
  const refused = () => assert.rejects(quote(db, bill, id), (e) => e.status === 400);
  await db.query('UPDATE customer_vouchers SET remaining_treatments=0 WHERE customer_voucher_id=$1', [id]); await refused();
  await db.query(`UPDATE customer_vouchers SET remaining_treatments=3, expired_at=NOW() - INTERVAL '1 day' WHERE customer_voucher_id=$1`, [id]); await refused();
  await db.query(`UPDATE customer_vouchers SET expired_at=NOW() + INTERVAL '1 day', is_active=FALSE WHERE customer_voucher_id=$1`, [id]); await refused();
  await db.query('UPDATE customer_vouchers SET is_active=TRUE, service_id=NULL WHERE customer_voucher_id=$1', [id]);
  await assert.rejects(quote(db, bill, id), (e) => e.status === 400 && /แบบเก่า/.test(e.message));
}));

test("another customer's card is refused", () => inTx(async (db) => {
  const f = await fixture(db);
  const other = (await one(db, `INSERT INTO customers (customer_name, phone) VALUES ('ทดสอบคนอื่น', '0990000722') RETURNING customer_id`)).customer_id;
  const bill = await openBill(db, other, [f.A]);
  await assert.rejects(quote(db, bill, f.card.customer_voucher_id), (e) => e.status === 400);
  assert.equal((await customerVouchers(other, db)).length, 0);
}));

test('checkout uses one; void gives it back and drops it from history', () => inTx(async (db) => {
  const f = await fixture(db);
  const bill = await openBill(db, f.customer, [f.A, f.B]);
  const orderId = await checkoutSession(db, { sessionId: bill.session, customerVoucherId: f.card.customer_voucher_id, paymentMethod: 'CASH', staffId: 1, ip: '127.0.0.1' });
  let [c] = await customerVouchers(f.customer, db);
  assert.equal(c.service_name, 'ตัดผมแพ็กเกจทดสอบ');
  assert.equal(c.total_uses, 3);
  assert.equal(c.used_count, 1);
  assert.equal(Number(c.remaining_treatments), 2);
  assert.equal(Number(c.used_value), 400);
  assert.equal(c.uses_history.length, 1);
  assert.equal(c.uses_history[0].order_id, orderId);
  assert.equal(Number(c.uses_history[0].amount), 400);
  assert.equal(c.legacy, false);
  assert.equal(c.usable, true);

  await voidOrder(db, { orderId, reason: 'ทดสอบถอย', staffId: 1, ip: '127.0.0.1' });
  [c] = await customerVouchers(f.customer, db);
  assert.equal(c.used_count, 0);
  assert.equal(Number(c.used_value), 0);
  assert.deepEqual(c.uses_history, []);
}));

test('a promotion that already covers the bill refuses the package instead of spending a use for nothing', () => inTx(async (db) => {
  const f = await fixture(db);
  const bill = await openBill(db, f.customer, [f.A]);
  const promo = (await one(db, `INSERT INTO promotions (promo_name, discount_type, discount_value, start_date, end_date)
     VALUES ('ทดสอบลด 500', 'FIXED', 500, NOW() - INTERVAL '1 day', NOW() + INTERVAL '1 day') RETURNING promo_id`)).promo_id;
  await assert.rejects(quote(db, bill, f.card.customer_voucher_id, promo), { status: 400, message: /ไม่ต้องใช้แพ็กเกจ/ });
  const left = await one(db, 'SELECT remaining_treatments FROM customer_vouchers WHERE customer_voucher_id=$1', [f.card.customer_voucher_id]);
  assert.equal(Number(left.remaining_treatments), 3);
}));

// BUG-06: ถอยบิลขายแพ็กเกจ → บัตรถูกยกเลิกพร้อมบิล ถ้ายังไม่เคยใช้ · ถ้าใช้แล้วห้ามถอย
const saleOrder = (db, f) => one(db, `SELECT * FROM orders WHERE customer_id=$1 AND session_id IS NULL ORDER BY order_id DESC LIMIT 1`, [f.customer]);
const cardRow = (db, id) => one(db, 'SELECT is_active, remaining_treatments FROM customer_vouchers WHERE customer_voucher_id=$1', [id]);

test('voiding the sale of an unused package cancels the card with the bill', () => inTx(async (db) => {
  const f = await fixture(db);
  const sale = await saleOrder(db, f);
  await voidOrder(db, { orderId: sale.order_id, reason: 'ลูกค้าขอคืนแพ็กเกจ', staffId: 1, ip: '127.0.0.1' });
  assert.equal((await one(db, 'SELECT status FROM orders WHERE order_id=$1', [sale.order_id])).status, 'VOIDED');
  const card = await cardRow(db, f.card.customer_voucher_id);
  assert.equal(card.is_active, false);
  assert.equal(Number(card.remaining_treatments), 0);
  const log = await one(db, `SELECT 1 AS ok FROM audit_logs WHERE action='VOID_PACKAGE_SALE' AND target_type='customer_vouchers' AND target_id=$1`, [f.card.customer_voucher_id]);
  assert.ok(log, 'audit entry for the card');
}));

test('voiding the sale of a used package is refused with PACKAGE_USED', () => inTx(async (db) => {
  const f = await fixture(db);
  const bill = await openBill(db, f.customer, [f.A]);
  await checkoutSession(db, { sessionId: bill.session, customerVoucherId: f.card.customer_voucher_id, paymentMethod: 'CASH', staffId: 1, ip: '127.0.0.1' });
  const sale = await saleOrder(db, f);
  const before = await cardRow(db, f.card.customer_voucher_id);
  await assert.rejects(
    voidOrder(db, { orderId: sale.order_id, reason: 'ลูกค้าขอคืนแพ็กเกจ', staffId: 1, ip: '127.0.0.1' }),
    (e) => e.status === 409 && e.code === 'PACKAGE_USED' && e.message.includes('1 ครั้ง'));
  assert.equal((await one(db, 'SELECT status FROM orders WHERE order_id=$1', [sale.order_id])).status, 'COMPLETED');
  assert.deepEqual(await cardRow(db, f.card.customer_voucher_id), before);
}));

test('voiding a legacy package sale with no linked card still works and changes no card', () => inTx(async (db) => {
  const f = await fixture(db);
  const sale = await saleOrder(db, f);
  await db.query('UPDATE customer_vouchers SET sold_order_id=NULL WHERE customer_voucher_id=$1', [f.card.customer_voucher_id]);
  await voidOrder(db, { orderId: sale.order_id, reason: 'บิลเก่าไม่มีลิงก์', staffId: 1, ip: '127.0.0.1' });
  assert.equal((await one(db, 'SELECT status FROM orders WHERE order_id=$1', [sale.order_id])).status, 'VOIDED');
  const card = await cardRow(db, f.card.customer_voucher_id);
  assert.equal(card.is_active, true);
  assert.equal(Number(card.remaining_treatments), 3);
}));
