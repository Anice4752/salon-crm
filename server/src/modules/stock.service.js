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
import { audit } from '../lib/audit.js';
import { assertStaffWorking } from '../lib/stylists.js';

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

/** ทุนต่อหน่วยย่อย (cost_price เป็นราคาต่อแพ็ก); ยังไม่ใส่ทุน → null */
export const unitCost = (p) => (Number(p.cost_price) > 0 ? Math.round((Number(p.cost_price) / (Number(p.pack_size) || 1)) * 10000) / 10000 : null);

/**
 * ของเข้าแล้ว หรือลดเกณฑ์แล้ว: คำเตือนเก่าที่ไม่จริงแล้วถือว่าอ่านแล้ว (p = สินค้าหลังเปลี่ยน)
 * เคยหมดแต่เติมมายังไม่ถึงเกณฑ์ → เปลี่ยนจาก "หมด" เป็น "ใกล้หมด"
 */
export async function settleAlerts(db, p) {
  const level = stockLevel(p.current_stock, p.min_stock_level);
  if (level === 'CRITICAL') return;
  const { rows: closed } = await db.query(
    `UPDATE stock_alerts SET is_read=TRUE WHERE product_id=$1 AND NOT is_read AND ($2 OR level='CRITICAL') RETURNING level`, [p.product_id, level === 'OK']);
  if (level === 'WARNING' && closed.length) await addAlert(db, p, 'WARNING');
}

/** เพิ่มคำเตือน ถ้ายังไม่มีคำเตือนระดับเดียวกันที่ยังไม่อ่าน; มีแล้ว → null */
export async function addAlert(db, p, level) {
  const { rows: [a] } = await db.query(
    `INSERT INTO stock_alerts (product_id, level, stock_at, threshold)
     SELECT $1,$2::varchar,$3,$4 WHERE NOT EXISTS (SELECT 1 FROM stock_alerts WHERE product_id=$1 AND level=$2::varchar AND NOT is_read) RETURNING *`,
    [p.product_id, level, p.current_stock, p.min_stock_level]);
  return a ? { ...a, product_name: p.product_name, unit: p.unit } : null;
}

/**
 * บันทึกการเปลี่ยนแปลงสต๊อก 1 สินค้า + inventory_log + ตรวจ threshold
 * ต้องเรียกภายใน Transaction และแถวสินค้าถูกล็อกแล้ว
 */
export async function moveStock(db, { productId, delta, type, staffId, note, orderId, historyId, poId, presetId, sessionId }) {
  const { rows: [p] } = await db.query(
    'SELECT product_id, product_name, unit, current_stock, min_stock_level, cost_price, pack_size FROM products WHERE product_id=$1 FOR UPDATE',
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
    `INSERT INTO inventory_logs (product_id, transaction_type, quantity, stock_after, order_id, history_id, po_id, preset_id, session_id, note, created_by, unit_cost)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)`,
    [productId, type, round2(delta), after, orderId ?? null, historyId ?? null, poId ?? null, presetId ?? null, sessionId ?? null, note ?? null, staffId ?? null, unitCost(p)]);
  if (Number(delta) > 0) await settleAlerts(db, { ...p, current_stock: after });

  // P4.4 ตรวจ Threshold — แจ้งเฉพาะตอน "ข้ามเกณฑ์" เพื่อกันแจ้งซ้ำ (TechStack ข้อ 9)
  const threshold = Number(p.min_stock_level);
  let alert = null;
  if (after <= 0 && before > 0) alert = 'CRITICAL';
  else if (after <= threshold && before > threshold) alert = 'WARNING';
  if (alert) {
    const { rows: [a] } = await db.query(
      `INSERT INTO stock_alerts (product_id, level, stock_at, threshold) VALUES ($1,$2,$3,$4) RETURNING *`,
      [productId, alert, after, threshold]);
    return { before, after, product_name: p.product_name, unit: p.unit, alert: { ...a, product_name: p.product_name, unit: p.unit } };
  }
  return { before, after, product_name: p.product_name, unit: p.unit, alert: null };
}

/**
 * ช่างที่ได้ยอดงาน/ค่าคอมของรายการ: คนที่เลือกในรายการ → ช่างของโต๊ะ → คนที่กด
 * (เครื่องหน้าร้านล็อกอินเป็นเจ้าของร้าน คนที่กดจึงไม่ใช่คนทำ — คนที่กดยังอยู่ใน log สต๊อกและ audit)
 */
export async function lineWorker(db, session, { workerId, staffId }) {
  if (workerId != null) { await assertStaffWorking(db, workerId); return workerId; }
  return session.staff_id ?? staffId;
}

/**
 * FR-03/04/05/06: ยืนยัน Preset ใน Session → ตัดสต๊อกทุกรายการพร้อมกันแบบ Atomic
 */
export async function applyPreset(db, { sessionId, presetId, staffId, workerId = null }) {
  const { rows: [session] } = await db.query(
    'SELECT * FROM service_sessions WHERE session_id=$1 FOR UPDATE', [sessionId]);
  if (!session) throw notFound('ไม่พบ Session');
  if (session.status !== 'OPEN') throw badRequest('Session นี้ปิดไปแล้ว');

  const worker = await lineWorker(db, session, { workerId, staffId });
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
    [session.order_id, preset.service_id, preset.preset_id, price, worker]);

  const formulaNotes = items.map((i) => `${i.product_name} ${i.quantity_used} ${i.product_unit}`).join(', ');
  const { rows: [history] } = await db.query(
    `INSERT INTO service_history (customer_id, order_detail_id, staff_id, preset_id, session_id, formula_notes)
     VALUES ($1,$2,$3,$4,$5,$6) RETURNING *`,
    [session.customer_id, detail.order_detail_id, worker, preset.preset_id, sessionId, `${preset.preset_name}: ${formulaNotes}`]);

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
 * เพิ่มบริการในบิลโดยไม่ต้องมี Preset (เช่น ตัดผม) — ราคาตามเมนูปัจจุบัน ไม่ตัดสต๊อก
 * เขียน service_history (formula_notes = ชื่อบริการ) ให้เห็นในประวัติลูกค้าเหมือนบริการที่ใช้ Preset
 */
export async function addServiceLine(db, { sessionId, serviceId, staffId, workerId = null }) {
  const { rows: [session] } = await db.query('SELECT * FROM service_sessions WHERE session_id=$1 FOR UPDATE', [sessionId]);
  if (!session) throw notFound('ไม่พบ Session');
  if (session.status !== 'OPEN') throw badRequest('Session นี้ปิดไปแล้ว');
  const { rows: [service] } = await db.query('SELECT service_id, service_name, price FROM services WHERE service_id=$1', [serviceId]);
  if (!service) throw notFound('ไม่พบบริการ');
  const worker = await lineWorker(db, session, { workerId, staffId });
  const { rows: [detail] } = await db.query(
    `INSERT INTO order_details (order_id, item_type, service_id, quantity, unit_price, subtotal, staff_id)
     VALUES ($1,'SERVICE',$2,1,$3,$3,$4) RETURNING *`,
    [session.order_id, service.service_id, service.price, worker]);
  const { rows: [history] } = await db.query(
    `INSERT INTO service_history (customer_id, order_detail_id, staff_id, session_id, formula_notes)
     VALUES ($1,$2,$3,$4,$5) RETURNING *`,
    [session.customer_id, detail.order_detail_id, worker, sessionId, service.service_name]);
  await refreshOrderTotals(db, session.order_id);
  return { order_detail: detail, history };
}

/**
 * แก้สูตรของรายการบริการระหว่างทำ (ใส่ครีมเพิ่ม ลดลง เอาออก หรือเพิ่มสินค้าอื่น)
 * - items = รายการทั้งหมดที่ต้องการหลังแก้ ตัดหรือคืนสต๊อกเฉพาะส่วนต่าง
 * - ยอดบิลไม่เปลี่ยน (ลูกค้าจ่ายตามบริการ ไม่ใช่ตามปริมาณเคมี)
 * - สินค้าตัวใดไม่พอ บล็อกทั้งหมด ไม่มีการแก้ครึ่งทาง; บันทึก audit EDIT_FORMULA ทุกครั้งที่มีการเปลี่ยน
 */
export async function editServiceFormula(db, { sessionId, orderDetailId, items, staffId, ip }) {
  if (!items?.length) throw badRequest('ต้องมีสินค้าอย่างน้อย 1 รายการ');
  const ids = items.map((i) => Number(i.product_id));
  if (new Set(ids).size !== ids.length) throw badRequest('มีสินค้าซ้ำในสูตร ให้รวมเป็นรายการเดียว');
  if (items.some((i) => !(Number(i.quantity_used) > 0))) throw badRequest('จำนวนต้องมากกว่า 0');

  const { rows: [session] } = await db.query('SELECT * FROM service_sessions WHERE session_id=$1 FOR UPDATE', [sessionId]);
  if (!session) throw notFound('ไม่พบ Session');
  if (session.status !== 'OPEN') throw badRequest('Session นี้ปิดไปแล้ว แก้สูตรไม่ได้');
  const { rows: [line] } = await db.query(
    'SELECT * FROM order_details WHERE order_detail_id=$1 AND order_id=$2 FOR UPDATE', [orderDetailId, session.order_id]);
  if (!line) throw notFound('ไม่พบรายการนี้ในบิล');
  if (line.item_type !== 'SERVICE') throw badRequest('แก้สูตรได้เฉพาะรายการบริการ');
  const { rows: [history] } = await db.query(
    `SELECT h.history_id, h.preset_id, p.preset_name FROM service_history h LEFT JOIN presets p USING (preset_id)
      WHERE h.order_detail_id=$1 FOR UPDATE OF h`, [orderDetailId]);
  if (!history) throw badRequest('รายการนี้ไม่มีสูตรให้แก้');

  const { rows: oldRows } = await db.query(
    'SELECT product_id, quantity_used FROM service_chemical_usages WHERE history_id=$1 ORDER BY product_id FOR UPDATE', [history.history_id]);
  const oldQty = new Map();
  for (const r of oldRows) oldQty.set(r.product_id, round2((oldQty.get(r.product_id) || 0) + Number(r.quantity_used)));
  const newQty = new Map(items.map((i) => [Number(i.product_id), round2(Number(i.quantity_used))]));

  // ล็อกสินค้าตามลำดับ product_id (กัน deadlock เหมือน applyPreset)
  const allIds = [...new Set([...oldQty.keys(), ...newQty.keys()])].sort((a, b) => a - b);
  const { rows: prods } = await db.query(
    'SELECT product_id, product_name, unit, current_stock FROM products WHERE product_id = ANY($1::int[]) ORDER BY product_id FOR UPDATE', [allIds]);
  if (prods.length !== allIds.length) throw notFound('ไม่พบสินค้าบางรายการ');
  const byId = new Map(prods.map((p) => [p.product_id, p]));
  const list = (m) => [...m].map(([id, q]) => ({ product_id: id, product_name: byId.get(id).product_name, quantity_used: q, unit: byId.get(id).unit }));

  const changes = allIds
    .map((id) => ({ id, from: oldQty.get(id) || 0, to: newQty.get(id) || 0 }))
    .map((c) => ({ ...c, delta: round2(c.to - c.from) }))
    .filter((c) => c.delta !== 0);
  if (!changes.length) return { changed: false, usages: list(oldQty), alerts: [] };

  const shortages = changes
    .filter((c) => c.delta > 0 && round2(Number(byId.get(c.id).current_stock) - c.delta) < 0)
    .map((c) => ({ product_id: c.id, product_name: byId.get(c.id).product_name, current_stock: Number(byId.get(c.id).current_stock), required: c.delta, unit: byId.get(c.id).unit }));
  if (shortages.length) throw conflict('สต๊อกไม่เพียงพอ แก้สูตรไม่ได้', 'INSUFFICIENT_STOCK', shortages);

  const alerts = [];
  for (const c of changes) {
    const p = byId.get(c.id);
    const r = await moveStock(db, {
      productId: c.id, delta: -c.delta, type: c.delta > 0 ? 'USAGE' : 'RETURN', staffId,
      orderId: session.order_id, historyId: history.history_id, presetId: history.preset_id, sessionId,
      note: `แก้สูตร: ${p.product_name} ${c.from}→${c.to} ${p.unit}`,
    });
    if (r.alert) alerts.push(r.alert);
  }

  const { rows: presetItems } = await db.query(
    'SELECT product_id, MIN(preset_item_id) AS preset_item_id FROM preset_items WHERE preset_id=$1 GROUP BY product_id', [history.preset_id]);
  const presetItemOf = new Map(presetItems.map((r) => [r.product_id, r.preset_item_id]));
  await db.query('DELETE FROM service_chemical_usages WHERE history_id=$1', [history.history_id]);
  const usages = list(newQty).map((u) => ({ ...u, preset_item_id: presetItemOf.get(u.product_id) ?? null }));
  for (const u of usages) {
    await db.query(
      'INSERT INTO service_chemical_usages (history_id, product_id, preset_item_id, quantity_used, unit) VALUES ($1,$2,$3,$4,$5)',
      [history.history_id, u.product_id, u.preset_item_id, u.quantity_used, u.unit]);
  }
  const notes = `${history.preset_name || 'บริการ'}: ${usages.map((u) => `${u.product_name} ${u.quantity_used} ${u.unit}`).join(', ')} (แก้ไขสูตร)`;
  await db.query('UPDATE service_history SET formula_notes=$1 WHERE history_id=$2', [notes, history.history_id]);
  await audit(db, { staffId, action: 'EDIT_FORMULA', targetType: 'service_history', targetId: history.history_id,
    oldValue: { order_detail_id: orderDetailId, items: list(oldQty) }, newValue: { order_detail_id: orderDetailId, items: usages }, ip });
  return { changed: true, usages, alerts };
}

/**
 * คืนสินค้าหน้าร้านของบิลเข้าสต๊อก (ลูกค้าไม่เอา/คืนเงิน) ด้วย log ประเภท RETURN — lines = แถว order_details
 * เคมีที่ใช้ทำบริการไม่รวมอยู่ในนี้
 */
export async function returnRetail(db, { lines, orderId, sessionId, staffId, note }) {
  const products = lines.filter((l) => l.item_type === 'PRODUCT' && l.product_id != null)
    .sort((a, b) => a.product_id - b.product_id); // ล็อกตามลำดับเดียวกับที่อื่น กัน deadlock
  for (const l of products) {
    await moveStock(db, { productId: l.product_id, delta: Number(l.quantity), type: 'RETURN', staffId, orderId, sessionId, note });
  }
  return products.map((l) => ({ product_id: l.product_id, quantity: Number(l.quantity) }));
}

/**
 * ยกเลิกรายการที่เลือกผิด (Manager ขึ้นไป) — คืนเคมีของบริการ หรือสินค้าหน้าร้าน ด้วย log ประเภท RETURN (log เดิมไม่ถูกแก้)
 */
export async function reverseServiceLine(db, { orderDetailId, staffId, reason }) {
  // ล็อกโต๊ะแล้วบิล ลำดับเดียวกับตอนรับเงิน (checkoutSession) — ถ้ากำลังรับเงินอยู่ให้รอ แล้วค่อยอ่านสถานะบิล
  const { rows: [at] } = await db.query(
    'SELECT o.order_id, o.session_id FROM order_details od JOIN orders o USING (order_id) WHERE od.order_detail_id=$1', [orderDetailId]);
  if (!at) throw notFound('ไม่พบรายการ');
  await db.query('SELECT 1 FROM service_sessions WHERE session_id=$1 FOR UPDATE', [at.session_id]);
  await db.query('SELECT 1 FROM orders WHERE order_id=$1 FOR UPDATE', [at.order_id]);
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
      orderId: d.order_id, historyId: u.history_id, presetId: d.preset_id, sessionId: d.session_id, note: `ยกเลิกรายการ: ${reason}`,
    });
  }
  const retail = await returnRetail(db, { lines: [d], orderId: d.order_id, sessionId: d.session_id, staffId, note: `ยกเลิกรายการ: ${reason}` });
  await db.query(`UPDATE service_history SET order_detail_id=NULL, formula_notes = COALESCE(formula_notes, '') || $2 WHERE order_detail_id=$1`,
    [orderDetailId, ` [ยกเลิก: ${reason}]`]);
  await db.query('DELETE FROM order_details WHERE order_detail_id=$1', [orderDetailId]);
  await refreshOrderTotals(db, d.order_id);
  return { returned: usages.length + retail.length };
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
