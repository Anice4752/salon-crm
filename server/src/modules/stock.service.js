// ============================================================
// Inventory Auto-Deduction (Process P4) — หัวใจของระบบ
//   P4.1 ดึงสูตร Preset → P4.2 ตรวจสต๊อก → P4.3 ตัดสต๊อก + Log
//   → P4.4 ตรวจ Threshold → P4.5 แจ้งเตือน
// ทุกขั้นอยู่ใน Transaction เดียว และล็อกแถวสินค้าด้วย SELECT … FOR UPDATE
// ============================================================
import { query } from '../db/pool.js';
import { conflict, notFound, badRequest } from '../lib/errors.js';
import { linePush } from '../lib/line.js';
import { round2 } from '../lib/money.js';

/** สถานะสต๊อกของสินค้า (URD 5.3) */
export function stockLevel(stock, threshold) {
  if (Number(stock) <= 0) return 'CRITICAL';
  if (Number(stock) <= Number(threshold)) return 'WARNING';
  return 'OK';
}

/** P4.1 ดึงสูตร Preset (ล็อกแถวสินค้าตามลำดับ product_id เพื่อกัน deadlock) */
async function loadPresetForUpdate(db, presetId, lock) {
  const { rows: [preset] } = await db.query(
    `SELECT p.*, s.service_name, s.price AS service_price
       FROM presets p LEFT JOIN services s USING (service_id)
      WHERE p.preset_id = $1`, [presetId]);
  if (!preset) throw notFound('ไม่พบ Preset');
  if (!preset.is_active) throw badRequest('Preset นี้ถูกปิดใช้งาน');

  const { rows: items } = await db.query(
    `SELECT pi.preset_item_id, pi.product_id, pi.quantity_used, pi.unit,
            pr.product_name, pr.current_stock, pr.min_stock_level, pr.unit AS product_unit
       FROM preset_items pi JOIN products pr USING (product_id)
      WHERE pi.preset_id = $1
      ORDER BY pi.product_id
      ${lock ? 'FOR UPDATE OF pr' : ''}`, [presetId]);
  if (items.length === 0) throw badRequest('Preset นี้ยังไม่มีรายการสินค้า');
  return { preset, items };
}

/** P4.2 ตรวจสอบสต๊อก คืนผลราย item: OK | WARNING | ERROR */
export function evaluateItems(items) {
  return items.map((it) => {
    const after = round2(it.current_stock - it.quantity_used);
    let status = 'OK';
    if (after < 0) status = 'ERROR';
    else if (stockLevel(after, it.min_stock_level) !== 'OK') status = 'WARNING';
    return {
      product_id: it.product_id,
      product_name: it.product_name,
      unit: it.product_unit,
      quantity_used: it.quantity_used,
      current_stock: it.current_stock,
      stock_after: after,
      min_stock_level: it.min_stock_level,
      status,
    };
  });
}

/** ตรวจล่วงหน้าโดยไม่ตัดสต๊อก (ให้หน้าจอแสดงก่อนกดยืนยัน) */
export async function checkPreset(presetId) {
  const { preset, items } = await loadPresetForUpdate({ query }, presetId, false);
  const result = evaluateItems(items);
  return {
    preset: { preset_id: preset.preset_id, preset_name: preset.preset_name, service_price: preset.service_price },
    items: result,
    can_apply: result.every((r) => r.status !== 'ERROR'),
  };
}

/**
 * บันทึกการเปลี่ยนแปลงสต๊อก 1 สินค้า + inventory_log + ตรวจ threshold
 * ต้องเรียกภายใน Transaction และแถวสินค้าถูกล็อกแล้ว
 */
export async function moveStock(db, { productId, delta, type, staffId, note, orderId, historyId, poId, presetId, sessionId }) {
  const { rows: [p] } = await db.query(
    'SELECT product_id, product_name, unit, current_stock, min_stock_level FROM products WHERE product_id=$1 FOR UPDATE',
    [productId]);
  if (!p) throw notFound('ไม่พบสินค้า');
  const before = Number(p.current_stock);
  const after = round2(before + Number(delta));
  if (after < 0) {
    throw conflict(`สต๊อก ${p.product_name} ไม่เพียงพอ`, 'INSUFFICIENT_STOCK',
      [{ product_id: p.product_id, product_name: p.product_name, current_stock: before, required: -delta, unit: p.unit }]);
  }
  await db.query('UPDATE products SET current_stock=$1 WHERE product_id=$2', [after, productId]);
  await db.query(
    `INSERT INTO inventory_logs (product_id, transaction_type, quantity, stock_after, order_id, history_id, po_id, preset_id, session_id, note, created_by)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)`,
    [productId, type, round2(delta), after, orderId ?? null, historyId ?? null, poId ?? null, presetId ?? null, sessionId ?? null, note ?? null, staffId ?? null]);

  // P4.4 ตรวจ Threshold — แจ้งเฉพาะตอน "ข้ามเกณฑ์" เพื่อกันแจ้งซ้ำ (TechStack ข้อ 9)
  const threshold = Number(p.min_stock_level);
  let alert = null;
  if (after <= 0 && before > 0) alert = 'CRITICAL';
  else if (after <= threshold && before > threshold) alert = 'WARNING';
  if (alert) {
    const { rows: [a] } = await db.query(
      `INSERT INTO stock_alerts (product_id, level, stock_at, threshold) VALUES ($1,$2,$3,$4) RETURNING *`,
      [productId, alert, after, threshold]);
    return { before, after, alert: { ...a, product_name: p.product_name, unit: p.unit } };
  }
  return { before, after, alert: null };
}

/**
 * FR-03/04/05/06: ยืนยัน Preset ใน Session → ตัดสต๊อกทุกรายการพร้อมกันแบบ Atomic
 */
export async function applyPreset(db, { sessionId, presetId, staffId }) {
  const { rows: [session] } = await db.query(
    'SELECT * FROM service_sessions WHERE session_id=$1 FOR UPDATE', [sessionId]);
  if (!session) throw notFound('ไม่พบ Session');
  if (session.status !== 'OPEN') throw badRequest('Session นี้ปิดไปแล้ว');

  const { preset, items } = await loadPresetForUpdate(db, presetId, true);

  // P4.2 — ถ้ารายการใดไม่พอ บล็อกทั้งหมด (FR-06) ไม่มีการตัดครึ่งทาง
  const evaluation = evaluateItems(items);
  const shortages = evaluation.filter((e) => e.status === 'ERROR');
  if (shortages.length) {
    throw conflict('สต๊อกไม่เพียงพอ ไม่สามารถยืนยัน Preset ได้', 'INSUFFICIENT_STOCK', shortages);
  }

  const price = Number(preset.service_price || 0);
  const { rows: [detail] } = await db.query(
    `INSERT INTO order_details (order_id, item_type, service_id, preset_id, quantity, unit_price, subtotal, staff_id)
     VALUES ($1,'SERVICE',$2,$3,1,$4,$4,$5) RETURNING *`,
    [session.order_id, preset.service_id, preset.preset_id, price, staffId]);

  const formulaNotes = items.map((i) => `${i.product_name} ${i.quantity_used} ${i.product_unit}`).join(', ');
  const { rows: [history] } = await db.query(
    `INSERT INTO service_history (customer_id, order_detail_id, staff_id, preset_id, session_id, formula_notes)
     VALUES ($1,$2,$3,$4,$5,$6) RETURNING *`,
    [session.customer_id, detail.order_detail_id, staffId, preset.preset_id, sessionId, `${preset.preset_name}: ${formulaNotes}`]);

  const alerts = [];
  for (const it of items) {
    await db.query(
      `INSERT INTO service_chemical_usages (history_id, product_id, preset_item_id, quantity_used, unit)
       VALUES ($1,$2,$3,$4,$5)`,
      [history.history_id, it.product_id, it.preset_item_id, it.quantity_used, it.product_unit]);
    const r = await moveStock(db, {
      productId: it.product_id, delta: -it.quantity_used, type: 'USAGE', staffId,
      orderId: session.order_id, historyId: history.history_id, presetId: preset.preset_id, sessionId,
      note: `ใช้ใน ${preset.preset_name}`,
    });
    if (r.alert) alerts.push(r.alert);
  }
  await refreshOrderTotals(db, session.order_id);

  return {
    order_detail: detail,
    history,
    deducted: evaluation.map((e) => ({ product_id: e.product_id, product_name: e.product_name, quantity: e.quantity_used, unit: e.unit, stock_after: e.stock_after, status: e.status })),
    alerts,
  };
}

/**
 * ยกเลิกบริการที่เลือกผิด (Manager ขึ้นไป) — คืนสต๊อกด้วย log ประเภท RETURN (log เดิมไม่ถูกแก้)
 */
export async function reverseServiceLine(db, { orderDetailId, staffId, reason }) {
  const { rows: [d] } = await db.query(
    `SELECT od.*, o.status AS order_status, o.session_id FROM order_details od JOIN orders o USING (order_id)
      WHERE od.order_detail_id=$1 FOR UPDATE OF od`, [orderDetailId]);
  if (!d) throw notFound('ไม่พบรายการ');
  if (!['PENDING', 'IN_SERVICE'].includes(d.order_status)) throw badRequest('บิลนี้ชำระแล้ว ให้ใช้การถอยบิลแทน');
  const { rows: usages } = await db.query(
    `SELECT u.* FROM service_chemical_usages u JOIN service_history h USING (history_id)
      WHERE h.order_detail_id=$1 ORDER BY u.product_id`, [orderDetailId]);
  for (const u of usages) {
    await moveStock(db, {
      productId: u.product_id, delta: u.quantity_used, type: 'RETURN', staffId,
      orderId: d.order_id, presetId: d.preset_id, sessionId: d.session_id, note: `ยกเลิกรายการ: ${reason}`,
    });
  }
  await db.query('UPDATE service_history SET order_detail_id=NULL, formula_notes = formula_notes || $2 WHERE order_detail_id=$1',
    [orderDetailId, ` [ยกเลิก: ${reason}]`]);
  await db.query('DELETE FROM order_details WHERE order_detail_id=$1', [orderDetailId]);
  await refreshOrderTotals(db, d.order_id);
  return { returned: usages.length };
}

export async function refreshOrderTotals(db, orderId) {
  await db.query(
    `UPDATE orders SET total_amount = COALESCE((SELECT SUM(subtotal) FROM order_details WHERE order_id=$1),0),
            net_amount = GREATEST(COALESCE((SELECT SUM(subtotal) FROM order_details WHERE order_id=$1),0) - discount_amount, 0)
      WHERE order_id=$1`, [orderId]);
}

/** P4.5 ส่งแจ้งเตือน LINE ถึง Admin (เรียกหลัง COMMIT แล้วเท่านั้น) */
export async function dispatchAlerts(alerts) {
  if (!alerts?.length) return;
  try {
    const { rows } = await query(
      `SELECT line_user_id FROM staff WHERE role_id=1 AND is_active AND line_user_id IS NOT NULL`);
    const ids = rows.map((r) => r.line_user_id);
    const text = alerts.map((a) => (a.level === 'CRITICAL'
      ? `⛔ สต๊อกหมด: ${a.product_name} (เหลือ ${a.stock_at} ${a.unit})`
      : `⚠️ สต๊อกใกล้หมด: ${a.product_name} เหลือ ${a.stock_at} ${a.unit} (เกณฑ์ ${a.threshold})`)).join('\n');
    const r = await linePush(ids, text);
    if (r.sent) await query('UPDATE stock_alerts SET line_sent=TRUE WHERE alert_id = ANY($1)', [alerts.map((a) => a.alert_id)]);
  } catch (e) {
    console.warn('[alerts] dispatch failed', e.message);
  }
}
