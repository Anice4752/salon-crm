// POS module — ใบเสร็จ, Voucher/Package, โปรโมชัน, ชำระเงิน, ถอยบิล (FR-16, FR-17, FR-18, P6, P7)
import { Router } from 'express';
import { z } from 'zod';
import { query, withTransaction } from '../db/pool.js';
import { ah, badRequest, conflict, notFound } from '../lib/errors.js';
import { parse, money, realDateTime } from '../lib/validate.js';
import { audit } from '../lib/audit.js';
import { round2 } from '../lib/money.js';
import { promptpayQr } from '../lib/promptpay.js';
import { config } from '../config.js';
import { requireStaff } from '../middleware/auth.js';
import { refreshOrderTotals, returnRetail } from './stock.service.js';
import { CORRECTED_BY_SQL, CORRECTS_SQL } from '../lib/corrections.js';
import { createVoucher, deleteVoucher, listVouchersAdmin, parseVoucher, setVoucherActive, updateVoucher } from '../lib/vouchers.js';

export const router = Router();

/**
 * คำนวณบิล: ราคารวม → หักโปรโมชัน → หักแพ็กเกจ (บิลละ 1 แพ็กเกจ)
 *  - แพ็กเกจบริการ: ใช้ 1 ครั้ง = ฟรีบริการของแพ็กเกจ 1 หน่วย (ราคาต่อหน่วยในบิล) ไม่เกินยอดหลังหักโปรโมชัน
 *  - บัตรแบบเก่า (A/B/C ไม่มีบริการ) ใช้ไม่ได้แล้ว
 */
export async function computeBill(db, order, { customerVoucherId, promoId }, lock = false) {
  const { rows: lines } = await db.query(
    `SELECT od.*, sv.service_name, pr.product_name, p.preset_name
       FROM order_details od LEFT JOIN services sv USING (service_id) LEFT JOIN products pr USING (product_id) LEFT JOIN presets p USING (preset_id)
      WHERE od.order_id=$1 ORDER BY od.order_detail_id`, [order.order_id]);
  const total = round2(lines.reduce((s, l) => s + Number(l.subtotal), 0));

  let promo = null; let promoDiscount = 0;
  if (promoId) {
    const { rows: [p] } = await db.query(
      'SELECT * FROM promotions WHERE promo_id=$1 AND is_active AND NOW() BETWEEN start_date AND end_date', [promoId]);
    if (!p) throw badRequest('โปรโมชันนี้หมดอายุ หยุดใช้แล้ว หรือไม่พบ');
    if (total < Number(p.min_spend)) throw badRequest(`โปรโมชันนี้ต้องมียอดขั้นต่ำ ${p.min_spend} บาท`);
    promoDiscount = p.discount_type === 'PERCENT' ? round2(total * Number(p.discount_value) / 100) : Number(p.discount_value);
    promoDiscount = Math.min(promoDiscount, total);
    promo = p;
  }

  let voucher = null; let voucherAmount = 0; let voucherTreatments = 0;
  const afterPromo = round2(total - promoDiscount);
  if (customerVoucherId) {
    const { rows: [cv] } = await db.query(
      `SELECT cv.*, v.voucher_name, s.service_name FROM customer_vouchers cv JOIN vouchers v USING (voucher_id)
         LEFT JOIN services s ON s.service_id = cv.service_id
        WHERE cv.customer_voucher_id=$1 ${lock ? 'FOR UPDATE OF cv' : ''}`, [customerVoucherId]);
    if (!cv || cv.customer_id !== order.customer_id) throw badRequest('Voucher นี้ไม่ใช่ของลูกค้ารายนี้');
    if (cv.service_id == null) throw badRequest('Voucher แบบเก่าใช้ไม่ได้แล้ว กรุณาติดต่อผู้ดูแลระบบ');
    if (!cv.is_active || new Date(cv.expired_at) < new Date()) throw badRequest('แพ็กเกจนี้หมดอายุแล้ว');
    if (Number(cv.remaining_treatments) < 1) throw badRequest('แพ็กเกจนี้ใช้ครบแล้ว');
    const matching = lines.filter((l) => l.item_type === 'SERVICE' && l.service_id === cv.service_id);
    if (!matching.length) throw badRequest(`บิลนี้ไม่มีบริการ ${cv.service_name} ใช้แพ็กเกจไม่ได้`);
    const unitPrice = Math.max(...matching.map((l) => Number(l.unit_price)));
    // โปรฯ ทำให้ยอดเหลือ 0 แล้ว: ห้ามตัดแพ็กเกจไปฟรี ๆ (ลูกค้าเสีย 1 ครั้งโดยไม่ได้อะไร)
    if (afterPromo <= 0) throw badRequest('ยอดหลังหักโปรโมชันเหลือ ฿0 ไม่ต้องใช้แพ็กเกจ — เลือก "ไม่ใช้"');
    voucherTreatments = 1;
    voucherAmount = round2(Math.min(unitPrice, afterPromo));
    voucher = cv;
  }

  const discount = round2(promoDiscount + voucherAmount);
  const net = round2(Math.max(total - discount, 0));
  return { lines, total, promo, promo_discount: promoDiscount, voucher, voucher_amount: voucherAmount, voucher_treatments: voucherTreatments, discount, net };
}

async function loadSessionOrder(db, sessionId, lock) {
  const { rows: [s] } = await db.query(
    `SELECT s.*, o.order_id, o.customer_id AS order_customer_id, o.status AS order_status
       FROM service_sessions s JOIN orders o ON o.order_id = s.order_id
      WHERE s.session_id=$1 ${lock ? 'FOR UPDATE OF s, o' : ''}`, [sessionId]);
  if (!s) throw notFound('ไม่พบ Session');
  return { session: s, order: { order_id: s.order_id, customer_id: s.order_customer_id } };
}

const billOptions = z.object({
  customer_voucher_id: z.coerce.number().int().optional().nullable(),
  promo_id: z.coerce.number().int().optional().nullable(),
});

// P6: สรุปยอด (ยังไม่บันทึก) + QR PromptPay
router.post('/sessions/:id/quote', requireStaff(), ah(async (req, res) => {
  const d = parse(billOptions.extend({ promptpay_amount: money().optional().nullable() }), req.body || {}); // แบ่งจ่าย: QR เฉพาะส่วนพร้อมเพย์
  const { order } = await loadSessionOrder({ query }, req.params.id, false);
  const bill = await computeBill({ query }, order, { customerVoucherId: d.customer_voucher_id, promoId: d.promo_id });
  if (d.promptpay_amount > bill.net) throw badRequest('ยอดพร้อมเพย์มากกว่ายอดที่ต้องชำระ');
  const qr = bill.net > 0 ? await promptpayQr(d.promptpay_amount || bill.net) : null;
  res.json({ ...bill, promptpay: qr });
}));

/**
 * สรุปวิธีจ่าย: { method, parts (เฉพาะบิลที่จ่ายสองวิธี), cashReceived }
 * payments = [{ method, amount }] รวมกันต้องเท่ายอดสุทธิ; cash_received = เงินสดที่รับมา (ไม่ใส่ก็ได้) ต้องไม่น้อยกว่าส่วนที่จ่ายเงินสด
 */
export function settlePayment(net, { paymentMethod, payments, cashReceived }) {
  if (net === 0) return { method: 'VOUCHER', parts: [], cashReceived: null };
  let method = paymentMethod, parts = [];
  if (payments?.length > 1) {
    if (new Set(payments.map((p) => p.method)).size !== payments.length) throw badRequest('เลือกวิธีชำระซ้ำกัน');
    if (round2(payments.reduce((s, p) => s + p.amount, 0)) !== net) throw badRequest(`ยอดที่แบ่งจ่ายรวมกันต้องเท่ากับ ${net} บาท`);
    method = 'SPLIT'; parts = payments;
  } else if (payments?.length === 1) method = payments[0].method;
  if (!method) throw badRequest('กรุณาเลือกวิธีชำระ');
  if (method === 'VOUCHER') throw badRequest('ยอด Voucher ไม่พอ กรุณาเลือกช่องทางชำระส่วนที่เหลือ');
  const cash = method === 'CASH' ? net : parts.find((p) => p.method === 'CASH')?.amount ?? 0;
  if (!cash || cashReceived == null) return { method, parts, cashReceived: null };
  if (cashReceived < cash) throw badRequest(`รับเงินสดมาไม่พอ ต้องรับอย่างน้อย ${cash} บาท`);
  return { method, parts, cashReceived };
}

/** P6 + P7: ยืนยันชำระเงิน → หักแพ็กเกจ 1 ครั้ง → ปิด Session → นัดเป็น DONE (คืน order_id) */
export async function checkoutSession(db, { sessionId, customerVoucherId, promoId, paymentMethod, payments, cashReceived, expectedNet = null, staffId, ip }) {
  const { session, order } = await loadSessionOrder(db, sessionId, true);
  if (session.status !== 'OPEN') throw badRequest('Session นี้ปิดไปแล้ว');
  const bill = await computeBill(db, order, { customerVoucherId, promoId }, true);
  if (bill.lines.length === 0) throw badRequest('ยังไม่มีรายการในบิล');
  // อีกเครื่องเพิ่งแก้บิล: เงินที่เก็บต้องเท่ากับยอดที่พนักงานเห็นบนจอ
  if (expectedNet != null && round2(expectedNet) !== bill.net) {
    throw conflict(`รายการในบิลเพิ่งเปลี่ยนจากอีกเครื่อง ยอดใหม่คือ ${bill.net.toLocaleString('en-US')} บาท (จอเดิม ${round2(expectedNet).toLocaleString('en-US')} บาท) ยังไม่ได้บันทึกเงิน กรุณาตรวจยอดแล้วกดรับเงินอีกครั้ง`, 'BILL_CHANGED');
  }
  const { method, parts, cashReceived: cash } = settlePayment(bill.net, { paymentMethod, payments, cashReceived });

  if (bill.voucher) {
    await db.query('UPDATE customer_vouchers SET remaining_treatments = remaining_treatments - $1 WHERE customer_voucher_id=$2',
      [bill.voucher_treatments, bill.voucher.customer_voucher_id]);
  }
  if (bill.promo) {
    await db.query('INSERT INTO order_promotions (order_id, promo_id, discount_amount) VALUES ($1,$2,$3)',
      [order.order_id, bill.promo.promo_id, bill.promo_discount]);
  }
  await db.query(
    `UPDATE orders SET total_amount=$1, discount_amount=$2, net_amount=$3, payment_method=$4, status='COMPLETED',
            customer_voucher_id=$5, voucher_amount=$6, voucher_treatments=$7, paid_confirmed_by=$8, cash_received=$10,
            -- บิลแก้ไขนับยอดวันเดียวกับบิลที่มันแก้ (ต่อเป็นสายก็ได้วันของบิลแรก) บิลปกตินับวันที่รับเงิน
            order_date = COALESCE((SELECT x.order_date FROM orders x WHERE x.order_id = orders.corrects_order_id), NOW())
      WHERE order_id=$9`,
    [bill.total, bill.discount, bill.net, method, bill.voucher?.customer_voucher_id ?? null, bill.voucher_amount, bill.voucher_treatments, staffId, order.order_id, cash]);
  for (const p of parts) await db.query('INSERT INTO order_payments (order_id, payment_method, amount) VALUES ($1,$2,$3)', [order.order_id, p.method, p.amount]);
  await db.query(`UPDATE service_sessions SET status='COMPLETED', closed_at=NOW() WHERE session_id=$1`, [session.session_id]);
  if (session.appointment_id) await db.query(`UPDATE appointments SET status='DONE' WHERE appointment_id=$1`, [session.appointment_id]);
  // PromptPay/โอน ระบบไม่รู้เองว่าจ่ายแล้ว จึงบันทึกว่าใครเป็นคนยืนยัน (TechStack ข้อ 8)
  await audit(db, { staffId, action: 'CONFIRM_PAYMENT', targetType: 'orders', targetId: order.order_id,
    newValue: { net: bill.net, method, ...(parts.length ? { payments: parts } : {}), voucher: bill.voucher_amount, promo: bill.promo_discount }, ip });
  return order.order_id;
}

router.post('/sessions/:id/checkout', requireStaff(), ah(async (req, res) => {
  const d = parse(billOptions.extend({
    payment_method: z.enum(['CASH', 'TRANSFER', 'PROMPTPAY', 'VOUCHER']).optional(),
    payments: z.array(z.object({ method: z.enum(['CASH', 'TRANSFER', 'PROMPTPAY']), amount: money().positive('จำนวนเงินต้องมากกว่า 0') })).max(3).optional(),
    cash_received: money().optional().nullable(),
    expected_net: money().optional().nullable(), // ยอดที่จอแสดงตอนกดรับเงิน
  }), req.body);
  const orderId = await withTransaction((db) => checkoutSession(db, {
    sessionId: Number(req.params.id), customerVoucherId: d.customer_voucher_id, promoId: d.promo_id,
    paymentMethod: d.payment_method, payments: d.payments, cashReceived: d.cash_received, expectedNet: d.expected_net, staffId: req.user.sub, ip: req.ip,
  }));
  res.json(await receipt(orderId));
}));

export async function receipt(orderId, db = { query }) {
  const { rows: [o] } = await db.query(
    `SELECT o.*, c.customer_name, c.phone, s.table_number, s.opened_at, s.closed_at, st.staff_name AS cashier_name,
            vs.staff_name AS voided_by_name, v.voucher_name, cv.option_selected, cv.remaining_credit, cv.remaining_treatments, cv.total_uses, (cv.customer_voucher_id IS NOT NULL AND cv.service_id IS NULL) AS voucher_legacy,
            ${CORRECTS_SQL('o')}, ${CORRECTED_BY_SQL('o')}
       FROM orders o
       LEFT JOIN customers c USING (customer_id)
       LEFT JOIN service_sessions s ON s.session_id = o.session_id
       LEFT JOIN staff st ON st.staff_id = o.paid_confirmed_by
       LEFT JOIN staff vs ON vs.staff_id = o.voided_by
       LEFT JOIN customer_vouchers cv ON cv.customer_voucher_id = o.customer_voucher_id
       LEFT JOIN vouchers v ON v.voucher_id = cv.voucher_id
      WHERE o.order_id=$1`, [orderId]);
  if (!o) throw notFound('ไม่พบบิล');
  // ทีละคำสั่ง: db อาจเป็น client เดียวใน transaction
  const { rows: lines } = await db.query(
      `SELECT od.*, sv.service_name, pr.product_name, p.preset_name, st.staff_name
         FROM order_details od LEFT JOIN services sv USING (service_id) LEFT JOIN products pr USING (product_id)
         LEFT JOIN presets p USING (preset_id) LEFT JOIN staff st ON st.staff_id = od.staff_id
        WHERE od.order_id=$1 ORDER BY od.order_detail_id`, [orderId]);
  const { rows: promos } = await db.query('SELECT op.*, p.promo_name FROM order_promotions op JOIN promotions p USING (promo_id) WHERE op.order_id=$1', [orderId]);
  // บิลขายแพ็กเกจ: บัตรที่ขายในบิลนี้ (บัตรที่ขายก่อน 22 ธ.ค. 2026 ไม่ได้ผูกบิล → null)
  const { rows: [sold] } = await db.query(
    `SELECT v.voucher_name, sv.service_name, cv.total_uses, cv.expired_at FROM customer_vouchers cv JOIN vouchers v USING (voucher_id)
       LEFT JOIN services sv ON sv.service_id = cv.service_id WHERE cv.sold_order_id=$1`, [orderId]);
  const { rows: payments } = await db.query('SELECT payment_method, amount FROM order_payments WHERE order_id=$1 ORDER BY payment_method', [orderId]);
  const cashPart = payments.find((p) => p.payment_method === 'CASH')?.amount ?? o.net_amount;
  const change = o.cash_received == null ? null : round2(Number(o.cash_received) - Number(cashPart));
  return { shop_name: config.shopName, receipt_no: `R${String(o.order_id).padStart(6, '0')}`, ...o, payments, change, lines, promotions: promos, package_sale: sold ?? null };
}

router.get('/orders/:id/receipt', requireStaff(), ah(async (req, res) => res.json(await receipt(Number(req.params.id)))));

router.get('/orders', requireStaff(), ah(async (req, res) => {
  const r = parse(z.object({ from: z.string().date().optional(), to: z.string().date().optional(), status: z.string().optional() }), req.query);
  // พนักงานทั่วไปเห็นเฉพาะบิลวันนี้ Manager ขึ้นไปค้นย้อนหลังได้
  const isStaffOnly = req.user.role === 'staff';
  const from = isStaffOnly ? new Date().toLocaleDateString('sv-SE') : r.from ?? null;
  res.json(await listOrders({ query }, { from, to: isStaffOnly ? null : r.to ?? null, status: r.status ?? null }));
}));

/** รายการบิล: ชำระแล้ว/ถอยแล้ว + บิลแก้ไขที่ยังค้างจ่าย (IN_SERVICE ที่มี corrects_order_id) */
export async function listOrders(db, { from, to, status }) {
  const { rows } = await db.query(
    `SELECT o.order_id, o.order_date, o.total_amount, o.discount_amount, o.net_amount, o.payment_method, o.status,
            (SELECT json_agg(json_build_object('payment_method', p.payment_method, 'amount', p.amount) ORDER BY p.payment_method) FROM order_payments p WHERE p.order_id = o.order_id) AS payments,
            o.void_reason, o.voided_at, o.session_id, o.corrects_order_id, vs.staff_name AS voided_by_name,
            (SELECT y.order_id FROM orders y WHERE y.corrects_order_id = o.order_id) AS corrected_by_order_id,
            c.customer_name, s.table_number, st.staff_name AS cashier_name
       FROM orders o LEFT JOIN customers c USING (customer_id)
       LEFT JOIN service_sessions s ON s.session_id = o.session_id
       LEFT JOIN staff st ON st.staff_id = o.paid_confirmed_by
       LEFT JOIN staff vs ON vs.staff_id = o.voided_by
      WHERE (($1::date IS NULL OR o.order_date >= $1::date)
          AND ($2::date IS NULL OR o.order_date < $2::date + 1)
          AND ($3::text IS NULL OR o.status = $3)
          AND o.status IN ('COMPLETED','VOIDED'))
         -- บิลแก้ไขที่ยังค้างจ่ายขึ้นเสมอไม่ว่าเลือกวันไหน (บิลเดิมถูกถอยไปแล้ว ถ้าหลุดจากสายตายอดจะหาย)
         OR (o.status = 'IN_SERVICE' AND o.corrects_order_id IS NOT NULL AND ($3::text IS NULL OR $3 = 'IN_SERVICE'))
      ORDER BY o.order_date DESC LIMIT 300`, [from, to, status]);
  return rows;
}

/** ถอยบิล: คืนครั้งของแพ็กเกจ (หรือเครดิตของบัตรแบบเก่าในบิลเก่า) + คืนสินค้าหน้าร้านเข้าสต๊อก แล้วตั้งบิลเป็น VOIDED
 *  restock=false: แก้ไขบิล — สินค้าย้ายไปอยู่บิลใหม่ ยังไม่คืน (เคมีที่ใช้ทำบริการไปแล้วไม่คืนทุกกรณี) */
export async function voidOrder(db, { orderId, reason, staffId, ip, restock = true }) {
  const { rows: [o] } = await db.query('SELECT * FROM orders WHERE order_id=$1 FOR UPDATE', [orderId]);
  if (!o) throw notFound();
  if (o.status !== 'COMPLETED') throw badRequest('ถอยได้เฉพาะบิลที่ชำระแล้ว');
  if (o.customer_voucher_id) {
    await db.query(
      `UPDATE customer_vouchers SET remaining_credit = remaining_credit + $1, remaining_treatments = remaining_treatments + $2
        WHERE customer_voucher_id=$3`,
      [o.voucher_treatments > 0 ? 0 : o.voucher_amount, o.voucher_treatments, o.customer_voucher_id]);
  }
  // บิลขายแพ็กเกจ: ถ้าลูกค้าใช้บัตรไปแล้วห้ามถอย ไม่งั้นยกเลิกบัตรพร้อมบิล (BUG-06)
  const { rows: sold } = await db.query('SELECT * FROM customer_vouchers WHERE sold_order_id=$1 FOR UPDATE', [o.order_id]);
  for (const cv of sold) {
    const { rows: [{ n }] } = await db.query(
      `SELECT count(*)::int AS n FROM orders WHERE customer_voucher_id=$1 AND status='COMPLETED'`, [cv.customer_voucher_id]);
    if (n > 0) throw conflict(`ลูกค้าใช้แพ็กเกจนี้ไปแล้ว ${n} ครั้ง ถอยบิลขายไม่ได้`, 'PACKAGE_USED');
    await db.query('UPDATE customer_vouchers SET is_active=FALSE, remaining_treatments=0 WHERE customer_voucher_id=$1', [cv.customer_voucher_id]);
    await audit(db, { staffId, action: 'VOID_PACKAGE_SALE', targetType: 'customer_vouchers', targetId: cv.customer_voucher_id,
      oldValue: { is_active: cv.is_active, remaining_treatments: cv.remaining_treatments }, newValue: { is_active: false, remaining_treatments: 0, order_id: o.order_id }, ip });
  }
  let returned = [];
  if (restock) {
    const { rows: lines } = await db.query('SELECT * FROM order_details WHERE order_id=$1', [o.order_id]);
    returned = await returnRetail(db, { lines, orderId: o.order_id, sessionId: o.session_id, staffId, note: `ถอยบิล: ${reason}` });
  }
  await db.query(`UPDATE orders SET status='VOIDED', voided_at=NOW(), voided_by=$1, void_reason=$2 WHERE order_id=$3`,
    [staffId, reason, o.order_id]);
  await audit(db, { staffId, action: 'VOID_ORDER', targetType: 'orders', targetId: o.order_id,
    oldValue: { status: o.status, net: o.net_amount }, newValue: { status: 'VOIDED', reason, ...(returned.length ? { stock_returned: returned } : {}) }, ip });
}

/** แก้ไขบิล: ถอยบิลที่จ่ายแล้ว แล้วเปิดบิลใหม่ (Session ไม่มีโต๊ะ) ที่มีรายการเดิมครบ ไม่ตัดสต๊อกซ้ำ
 *  ประวัติบริการย้ายไปผูกบรรทัดใหม่ เพื่อให้ยกเลิกรายการแล้วคืนเคมีได้ถูก และแก้สูตร/รูปต่อได้ */
export async function correctOrder(db, { orderId, reason, staffId, ip }) {
  const { rows: [o] } = await db.query('SELECT * FROM orders WHERE order_id=$1 FOR UPDATE', [orderId]);
  if (!o) throw notFound('ไม่พบบิล');
  if (o.status !== 'COMPLETED') throw badRequest('แก้ไขได้เฉพาะบิลที่ชำระแล้ว');
  if (o.session_id == null) throw badRequest('บิลนี้ไม่ได้มาจากโต๊ะ ใช้ "ถอยบิล" แทน');
  const { rowCount: done } = await db.query('SELECT 1 FROM orders WHERE corrects_order_id=$1', [o.order_id]);
  if (done) throw conflict('บิลนี้ถูกแก้ไขไปแล้ว', 'ORDER_CORRECTED');
  await voidOrder(db, { orderId: o.order_id, reason, staffId, ip, restock: false });

  const { rows: [old] } = await db.query('SELECT customer_id, staff_id FROM service_sessions WHERE session_id=$1', [o.session_id]);
  const { rows: [s] } = await db.query(
    `INSERT INTO service_sessions (table_number, customer_id, staff_id) VALUES (NULL, $1, $2) RETURNING session_id`, [old.customer_id, old.staff_id]);
  const { rows: [n] } = await db.query(
    `INSERT INTO orders (customer_id, session_id, total_amount, net_amount, status, corrects_order_id)
     VALUES ($1, $2, 0, 0, 'IN_SERVICE', $3) RETURNING order_id`, [o.customer_id, s.session_id, o.order_id]);
  await db.query('UPDATE service_sessions SET order_id=$1 WHERE session_id=$2', [n.order_id, s.session_id]);

  const { rows: lines } = await db.query('SELECT * FROM order_details WHERE order_id=$1 ORDER BY order_detail_id', [o.order_id]);
  for (const l of lines) {
    const { rows: [c] } = await db.query(
      `INSERT INTO order_details (order_id, item_type, service_id, product_id, preset_id, quantity, unit_price, subtotal, staff_id)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING order_detail_id`,
      [n.order_id, l.item_type, l.service_id, l.product_id, l.preset_id, l.quantity, l.unit_price, l.subtotal, l.staff_id]);
    await db.query('UPDATE service_history SET order_detail_id=$1, session_id=$2 WHERE order_detail_id=$3',
      [c.order_detail_id, s.session_id, l.order_detail_id]);
  }
  await refreshOrderTotals(db, n.order_id);
  await audit(db, { staffId, action: 'CORRECT_ORDER', targetType: 'orders', targetId: o.order_id,
    oldValue: { status: o.status, net: o.net_amount }, newValue: { order_id: n.order_id, reason }, ip });
  return { session_id: s.session_id, order_id: n.order_id };
}

router.post('/orders/:id/correct', requireStaff('manager'), ah(async (req, res) => {
  const { reason } = parse(z.object({ reason: z.string().trim().min(3, 'ต้องระบุเหตุผล') }), req.body);
  const r = await withTransaction((db) => correctOrder(db, { orderId: Number(req.params.id), reason, staffId: req.user.sub, ip: req.ip }));
  res.status(201).json(r);
}));

// ถอยบิล — Manager ขึ้นไปเท่านั้น (Use Case: ป้องกันพนักงานแอบยกเลิกบิลเอง)
router.post('/orders/:id/void', requireStaff('manager'), ah(async (req, res) => {
  const { reason } = parse(z.object({ reason: z.string().trim().min(3, 'ต้องระบุเหตุผล') }), req.body);
  await withTransaction((db) => voidOrder(db, { orderId: Number(req.params.id), reason, staffId: req.user.sub, ip: req.ip }));
  res.json(await receipt(Number(req.params.id)));
}));

// ---------------- Promotions (Manager) ----------------
// วันเริ่ม/สิ้นสุดส่งกลับเป็นสตริง YYYY-MM-DD (ส่วนวันที่ของ TIMESTAMP) — ไม่ให้ JSON แปลงเป็น UTC แล้ววันเลื่อน; ใช้เทียบด้วยคอลัมน์จริงเหมือนเดิม
const PROMO_COLS = `promo_id, is_active, promo_name, discount_type, discount_value, min_spend,
  to_char(start_date, 'YYYY-MM-DD') AS start_date, to_char(end_date, 'YYYY-MM-DD') AS end_date`;

router.get('/promotions', requireStaff(), ah(async (req, res) => {
  const active = req.query.active === '1';
  const { rows } = await query(
    `SELECT ${PROMO_COLS}, (is_active AND NOW() BETWEEN start_date AND end_date) AS is_current FROM promotions
      ${active ? 'WHERE is_active AND NOW() BETWEEN start_date AND end_date' : ''} ORDER BY start_date DESC`);
  res.json(rows);
}));

const promoSchema = z.object({
  promo_name: z.string().trim().min(1).max(100),
  discount_type: z.enum(['PERCENT', 'FIXED']),
  discount_value: money().positive('ส่วนลดต้องมากกว่า 0'),
  min_spend: money().default(0),
  start_date: realDateTime(),
  end_date: realDateTime(),
}).refine((p) => p.discount_type !== 'PERCENT' || p.discount_value <= 100, { message: 'ส่วนลดเปอร์เซ็นต์ต้องไม่เกิน 100', path: ['discount_value'] })
  .refine((p) => new Date(p.end_date) > new Date(p.start_date), { message: 'วันสิ้นสุดต้องหลังวันเริ่ม', path: ['end_date'] });

router.post('/promotions', requireStaff('manager'), ah(async (req, res) => {
  const d = parse(promoSchema, req.body);
  const { rows: [p] } = await query(
    `INSERT INTO promotions (promo_name, discount_type, discount_value, min_spend, start_date, end_date) VALUES ($1,$2,$3,$4,$5,$6) RETURNING ${PROMO_COLS}`,
    [d.promo_name, d.discount_type, d.discount_value, d.min_spend, d.start_date, d.end_date]);
  await audit({ query }, { staffId: req.user.sub, action: 'CREATE_PROMOTION', targetType: 'promotions', targetId: p.promo_id, newValue: d, ip: req.ip });
  res.status(201).json(p);
}));

router.put('/promotions/:id', requireStaff('manager'), ah(async (req, res) => {
  const d = parse(promoSchema, req.body);
  res.json(await withTransaction(async (db) => {
    const { rows: [old] } = await db.query(`SELECT ${PROMO_COLS} FROM promotions WHERE promo_id=$1 FOR UPDATE`, [req.params.id]);
    if (!old) throw notFound();
    const { rows: [p] } = await db.query(
      `UPDATE promotions SET promo_name=$1, discount_type=$2, discount_value=$3, min_spend=$4, start_date=$5, end_date=$6 WHERE promo_id=$7 RETURNING ${PROMO_COLS}`,
      [d.promo_name, d.discount_type, d.discount_value, d.min_spend, d.start_date, d.end_date, req.params.id]);
    await audit(db, { staffId: req.user.sub, action: 'UPDATE_PROMOTION', targetType: 'promotions', targetId: p.promo_id, oldValue: old, newValue: d, ip: req.ip });
    return p;
  }));
}));

// หยุดโปรโมชันก่อนกำหนด / เปิดใช้ต่อ (วันเริ่ม–สิ้นสุดคงเดิม)
router.patch('/promotions/:id', requireStaff('manager'), ah(async (req, res) => {
  const { is_active: active } = parse(z.object({ is_active: z.boolean() }), req.body);
  res.json(await withTransaction(async (db) => {
    const { rows: [p] } = await db.query(`UPDATE promotions SET is_active=$2 WHERE promo_id=$1 RETURNING ${PROMO_COLS}`, [req.params.id, active]);
    if (!p) throw notFound('ไม่พบโปรโมชัน');
    await audit(db, { staffId: req.user.sub, action: active ? 'RESUME_PROMOTION' : 'STOP_PROMOTION', targetType: 'promotions', targetId: p.promo_id, newValue: { promo_name: p.promo_name }, ip: req.ip });
    return p;
  }));
}));

// แพ็กเกจที่จะหมดอายุใน 30 วันและยังใช้ไม่ครบ — พนักงานโทรชวนลูกค้ามาใช้
router.get('/packages/expiring', requireStaff(), ah(async (_req, res) => res.json((await query(
  `SELECT cv.customer_voucher_id, cv.customer_id, c.customer_name, c.phone, v.voucher_name, s.service_name, cv.remaining_treatments, cv.expired_at,
          (cv.expired_at::date - CURRENT_DATE)::int AS days_left
     FROM customer_vouchers cv JOIN customers c USING (customer_id) JOIN vouchers v USING (voucher_id) JOIN services s ON s.service_id = cv.service_id
    WHERE cv.is_active AND cv.remaining_treatments >= 1 AND cv.expired_at > NOW() AND cv.expired_at::date <= CURRENT_DATE + 30
    ORDER BY cv.expired_at, c.customer_name LIMIT 100`)).rows)));

// แพ็กเกจที่ขายได้ (ซ่อนที่หยุดขายและแบบเก่า) + ชื่อบริการ/ราคาปกติ
router.get('/vouchers', ah(async (_req, res) => res.json((await query(
  `SELECT v.*, s.service_name, s.price AS service_price, (s.price * v.uses) AS regular_price
     FROM vouchers v JOIN services s USING (service_id) WHERE v.is_active AND s.is_active ORDER BY v.price, v.voucher_id`)).rows)));

// QR พร้อมเพย์ตามราคาแพ็กเกจ (กล่องขายแพ็กเกจ)
router.get('/vouchers/:id/promptpay', requireStaff(), ah(async (req, res) => {
  const { rows: [v] } = await query('SELECT price FROM vouchers WHERE voucher_id=$1 AND is_active', [req.params.id]);
  if (!v) throw notFound('ไม่พบแพ็กเกจ');
  res.json(Number(v.price) > 0 ? await promptpayQr(v.price) : null);
}));

// ---------------- จัดการ Voucher (admin) ----------------
const who = (req) => ({ staffId: req.user.sub, ip: req.ip });
router.get('/vouchers/all', requireStaff('admin'), ah(async (_req, res) => res.json(await listVouchersAdmin({ query }))));
router.post('/vouchers', requireStaff('admin'), ah(async (req, res) => {
  const d = parseVoucher(req.body);
  res.status(201).json(await withTransaction((db) => createVoucher(db, d, who(req))));
}));
router.put('/vouchers/:id', requireStaff('admin'), ah(async (req, res) => {
  const d = parseVoucher(req.body);
  res.json(await withTransaction((db) => updateVoucher(db, Number(req.params.id), d, who(req))));
}));
router.patch('/vouchers/:id', requireStaff('admin'), ah(async (req, res) => {
  const { is_active } = parse(z.object({ is_active: z.boolean() }), req.body);
  res.json(await withTransaction((db) => setVoucherActive(db, Number(req.params.id), is_active, who(req))));
}));
router.delete('/vouchers/:id', requireStaff('admin'), ah(async (req, res) => {
  await withTransaction((db) => deleteVoucher(db, Number(req.params.id), who(req)));
  res.json({ ok: true });
}));
