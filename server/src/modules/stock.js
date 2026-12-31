import { Router } from 'express';
import { z } from 'zod';
import { query, withTransaction } from '../db/pool.js';
import { ah, badRequest, conflict, notFound } from '../lib/errors.js';
import { parse, barcodeRules, money, requiredPrice, MAX_NUMERIC_10_2 } from '../lib/validate.js';
import { audit } from '../lib/audit.js';
import { requireStaff } from '../middleware/auth.js';
import { addAlert, checkPreset, dispatchAlerts, moveStock, settleAlerts, stockLevel } from './stock.service.js';
import { lockOpenOrder, receiveGoods, remaining } from './receiving.js';

export const router = Router();
const num = z.coerce.number();
const big = 'ต้องไม่เกิน 99,999,999.99';
export const UNITS = ['ml', 'g', 'หลอด', 'ขวด', 'ชิ้น', 'unit', 'ซอง', 'กระปุก', 'แผ่น'];

// ---------------- Products (FR-01) ----------------
// สินค้าที่เลิกใช้ไม่ขึ้นในช่องเลือก/หน้าสต๊อก — หน้าจัดการสินค้าและประวัติขอทั้งหมดด้วย ?all=1
router.get('/products', requireStaff(), ah(async (req, res) => {
  const { rows } = await query(
    `SELECT p.*, c.category_name FROM products p LEFT JOIN product_categories c USING (category_id)
      ${req.query.all === '1' ? '' : 'WHERE p.is_active'} ORDER BY p.product_name`);
  res.json(rows.map((p) => ({ ...p, stock_status: stockLevel(p.current_stock, p.min_stock_level) })));
}));

/** บาร์โค้ดซ้ำ: บอกว่าซ้ำกับสินค้าไหน (เดิมขึ้นแค่ "ข้อมูลซ้ำกับที่มีอยู่") */
async function duplicateBarcode(e, barcode) {
  if (e.code !== '23505' || !String(e.constraint).includes('barcode')) throw e;
  const { rows: [p] } = await query('SELECT product_name FROM products WHERE barcode=$1', [barcode]);
  throw conflict(`บาร์โค้ด ${barcode} ใช้กับสินค้า "${p?.product_name || 'อื่น'}" อยู่แล้ว`);
}

const productSchema = z.object({
  product_name: z.string().trim().min(1).max(100),
  barcode: barcodeRules(z.string().trim().max(50)).optional().nullable().transform((v) => v || null),
  category_id: z.coerce.number().int().optional().nullable(),
  unit: z.string().trim().min(1).max(20),
  pack_unit: z.string().max(20).optional().nullable(),
  pack_size: z.coerce.number().int().positive().default(1),
  price: requiredPrice(),
  cost_price: money().optional().nullable(),
  min_stock_level: money().default(0),
});

router.post('/products', requireStaff('admin'), ah(async (req, res) => {
  const d = parse(productSchema.extend({ initial_stock: money().default(0) }), req.body);
  const row = await withTransaction(async (db) => {
    const { rows: [p] } = await db.query(
      `INSERT INTO products (product_name, barcode, category_id, unit, pack_unit, pack_size, price, cost_price, min_stock_level, current_stock)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,0) RETURNING *`,
      [d.product_name, d.barcode, d.category_id ?? null, d.unit, d.pack_unit ?? null, d.pack_size, d.price, d.cost_price ?? null, d.min_stock_level]);
    if (d.initial_stock > 0) {
      await moveStock(db, { productId: p.product_id, delta: d.initial_stock, type: 'PURCHASE', staffId: req.user.sub, note: 'สต๊อกเริ่มต้น' });
    }
    await audit(db, { staffId: req.user.sub, action: 'CREATE_PRODUCT', targetType: 'products', targetId: p.product_id, newValue: d, ip: req.ip });
    return (await db.query('SELECT * FROM products WHERE product_id=$1', [p.product_id])).rows[0];
  }).catch((e) => duplicateBarcode(e, d.barcode));
  res.status(201).json(row);
}));

router.put('/products/:id', requireStaff('admin'), ah(async (req, res) => {
  const d = parse(productSchema, req.body);
  let alert = null;
  const row = await withTransaction(async (db) => {
    const { rows: [old] } = await db.query('SELECT * FROM products WHERE product_id=$1 FOR UPDATE', [req.params.id]);
    if (!old) throw notFound();
    if (old.unit !== d.unit) {
      const used = await db.query('SELECT 1 FROM preset_items WHERE product_id=$1 LIMIT 1', [old.product_id]);
      if (used.rowCount) throw badRequest('เปลี่ยนหน่วยไม่ได้ เพราะสินค้านี้อยู่ใน Preset แล้ว');
    }
    const { rows: [p] } = await db.query(
      `UPDATE products SET product_name=$1, barcode=$2, category_id=$3, unit=$4, pack_unit=$5, pack_size=$6, price=$7, cost_price=$8, min_stock_level=$9
        WHERE product_id=$10 RETURNING *`,
      [d.product_name, d.barcode, d.category_id ?? null, d.unit, d.pack_unit ?? null, d.pack_size, d.price, d.cost_price ?? null, d.min_stock_level, old.product_id]);
    await audit(db, { staffId: req.user.sub, action: 'UPDATE_PRODUCT', targetType: 'products', targetId: p.product_id, oldValue: old, newValue: p, ip: req.ip });
    // เปลี่ยนเกณฑ์: ตั้งสูงกว่าของที่มี = เตือนเลย (เดิมเตือนเฉพาะตอนของลด), ตั้งต่ำลงจนพอ = คำเตือนเก่าหาย
    alert = null;
    if (p.is_active && Number(p.min_stock_level) > Number(old.min_stock_level) && stockLevel(p.current_stock, p.min_stock_level) === 'WARNING') alert = await addAlert(db, p, 'WARNING');
    else if (Number(p.min_stock_level) < Number(old.min_stock_level)) await settleAlerts(db, p);
    return p;
  }).catch((e) => duplicateBarcode(e, d.barcode));
  dispatchAlerts(alert ? [alert] : []);
  res.json(row);
}));

// เลิกใช้/กลับมาใช้สินค้า — ประวัติและสต๊อกที่เหลือยังอยู่ ลบไม่ได้เพราะบิลเก่าอ้างถึง
router.patch('/products/:id', requireStaff('admin'), ah(async (req, res) => {
  const { is_active: active } = parse(z.object({ is_active: z.boolean() }), req.body);
  res.json(await withTransaction(async (db) => {
    const { rows: [old] } = await db.query('SELECT * FROM products WHERE product_id=$1 FOR UPDATE', [req.params.id]);
    if (!old) throw notFound('ไม่พบสินค้า');
    if (!active) {
      const { rows: presets } = await db.query('SELECT DISTINCT p.preset_name FROM preset_items i JOIN presets p USING (preset_id) WHERE i.product_id=$1 AND p.is_active ORDER BY 1', [old.product_id]);
      if (presets.length) throw conflict(`สินค้านี้อยู่ใน Preset ที่ใช้งานอยู่: ${presets.map((p) => p.preset_name).join(', ')} — เอาออกจาก Preset ก่อน`, 'IN_PRESET');
      const { rows: [po] } = await db.query(`SELECT po.po_number FROM purchase_order_details d JOIN purchase_orders po USING (po_id) WHERE d.product_id=$1 AND po.status IN ('ORDERED','PARTIAL') LIMIT 1`, [old.product_id]);
      if (po) throw conflict(`สินค้านี้ยังรอรับอยู่ในใบสั่งซื้อ ${po.po_number} — รับของหรือปิดใบก่อน`, 'IN_ORDER');
      await db.query('UPDATE stock_alerts SET is_read=TRUE WHERE product_id=$1 AND NOT is_read', [old.product_id]);
    }
    const { rows: [p] } = await db.query('UPDATE products SET is_active=$2 WHERE product_id=$1 RETURNING *', [old.product_id, active]);
    if (old.is_active !== active) await audit(db, { staffId: req.user.sub, action: active ? 'RESUME_PRODUCT' : 'STOP_PRODUCT', targetType: 'products', targetId: p.product_id, newValue: { product_name: p.product_name }, ip: req.ip });
    return p;
  }));
}));

router.get('/product-categories', requireStaff(), ah(async (_req, res) => {
  res.json((await query('SELECT * FROM product_categories ORDER BY category_name')).rows);
}));
router.post('/product-categories', requireStaff('admin'), ah(async (req, res) => {
  const { category_name } = parse(z.object({ category_name: z.string().trim().min(1).max(50) }), req.body);
  res.status(201).json((await query('INSERT INTO product_categories (category_name) VALUES ($1) RETURNING *', [category_name])).rows[0]);
}));

// ---------------- Manual stock adjust (FR-08) ----------------
// รับของเข้า: พนักงานทำได้ (Inventory Flow ใน Use Case) | ลดสต๊อก/ทิ้งของเสีย: Manager ขึ้นไป
router.post('/products/:id/adjust', requireStaff(), ah(async (req, res) => {
  const d = parse(z.object({
    type: z.enum(['PURCHASE', 'DAMAGE', 'ADJUST']),
    quantity: num.max(MAX_NUMERIC_10_2, big).min(-MAX_NUMERIC_10_2, big).refine((v) => v !== 0, 'จำนวนต้องไม่เป็น 0'),
    reason: z.string().trim().min(1, 'ต้องระบุเหตุผล').max(500),
  }), req.body);
  // ติดลบได้เฉพาะ "ปรับยอด" — เดิม -1 ถูกกลับเป็น +1 เงียบ ๆ
  if (d.type !== 'ADJUST' && d.quantity < 0) throw badRequest('จำนวนต้องมากกว่า 0');
  const delta = d.type === 'DAMAGE' ? -d.quantity : d.quantity;
  if (delta < 0 && !['manager', 'admin'].includes(req.user.role)) throw badRequest('การลดสต๊อกต้องเป็น Manager ขึ้นไป');

  const r = await withTransaction(async (db) => {
    const out = await moveStock(db, { productId: Number(req.params.id), delta, type: d.type, staffId: req.user.sub, note: d.reason });
    await audit(db, { staffId: req.user.sub, action: 'ADJUST_STOCK', targetType: 'products', targetId: Number(req.params.id),
      oldValue: { stock: out.before }, newValue: { stock: out.after, type: d.type, reason: d.reason }, ip: req.ip });
    return out;
  });
  dispatchAlerts(r.alert ? [r.alert] : []);
  res.json(r);
}));

// ---------------- Presets (FR-02) ----------------
router.get('/presets', requireStaff(), ah(async (req, res) => {
  const activeOnly = req.query.all !== '1';
  const { rows } = await query(
    `SELECT p.*, s.service_name, s.price AS service_price, COALESCE(s.is_active, TRUE) AS service_active,
            COALESCE(json_agg(json_build_object(
              'preset_item_id', pi.preset_item_id, 'product_id', pi.product_id, 'product_name', pr.product_name,
              'quantity_used', pi.quantity_used, 'unit', pi.unit, 'current_stock', pr.current_stock,
              'min_stock_level', pr.min_stock_level) ORDER BY pi.preset_item_id)
              FILTER (WHERE pi.preset_item_id IS NOT NULL), '[]') AS items
       FROM presets p
       LEFT JOIN services s USING (service_id)
       LEFT JOIN preset_items pi USING (preset_id)
       LEFT JOIN products pr ON pr.product_id = pi.product_id
      ${activeOnly ? 'WHERE p.is_active' : ''}
      GROUP BY p.preset_id, s.service_name, s.price, s.is_active
      ORDER BY p.preset_name`);
  res.json(rows.map((p) => ({
    ...p,
    availability: p.items.some((i) => Number(i.current_stock) < Number(i.quantity_used)) ? 'BLOCKED'
      : p.items.some((i) => Number(i.current_stock) - Number(i.quantity_used) <= Number(i.min_stock_level)) ? 'LOW' : 'OK',
  })));
}));

const presetSchema = z.object({
  preset_name: z.string().trim().min(1).max(100),
  service_id: z.coerce.number().int().optional().nullable(),
  description: z.string().max(1000).optional().nullable(),
  is_active: z.boolean().default(true),
  items: z.array(z.object({ preset_item_id: z.coerce.number().int().optional().nullable(), product_id: z.coerce.number().int(), quantity_used: num.positive().max(MAX_NUMERIC_10_2, big) })).min(1, 'ต้องมีสินค้าอย่างน้อย 1 รายการ'),
});

export async function writePresetItems(db, presetId, items) {
  const ids = items.map((i) => i.product_id);
  if (new Set(ids).size !== ids.length) throw badRequest('มีสินค้าซ้ำใน Preset');
  const { rows: products } = await db.query('SELECT product_id, unit FROM products WHERE product_id = ANY($1)', [ids]);
  if (products.length !== ids.length) throw badRequest('มีสินค้าที่ไม่พบในระบบ');
  const unitOf = Object.fromEntries(products.map((p) => [p.product_id, p.unit]));
  // แก้แถวเดิมแทนการลบแล้วสร้างใหม่ เพื่อให้ประวัติการใช้ยา (service_chemical_usages) ที่อ้างถึงยังอยู่
  const { rows: existing } = await db.query('SELECT preset_item_id, product_id FROM preset_items WHERE preset_id=$1', [presetId]);
  const byId = new Map(existing.map((r) => [r.preset_item_id, r]));
  const byProduct = new Map(existing.map((r) => [r.product_id, r]));
  const keep = new Set();
  const pending = [];
  for (const it of items) {
    const row = (it.preset_item_id != null && byId.get(it.preset_item_id)) || byProduct.get(it.product_id);
    if (row && !keep.has(row.preset_item_id)) { keep.add(row.preset_item_id); pending.push({ it, row }); } else pending.push({ it, row: null });
  }
  // ลบแถวที่หายไปก่อน (FK ของประวัติการใช้ยาเป็น ON DELETE SET NULL) เพื่อไม่ชน unique/ซ้ำสินค้า
  const gone = existing.filter((r) => !keep.has(r.preset_item_id)).map((r) => r.preset_item_id);
  if (gone.length) await db.query('DELETE FROM preset_items WHERE preset_item_id = ANY($1)', [gone]);
  for (const { it, row } of pending) {
    // หน่วยใน preset_items ต้องตรงกับ products.unit เสมอ
    if (row) {
      await db.query('UPDATE preset_items SET product_id=$1, quantity_used=$2, unit=$3 WHERE preset_item_id=$4',
        [it.product_id, it.quantity_used, unitOf[it.product_id], row.preset_item_id]);
    } else {
      await db.query('INSERT INTO preset_items (preset_id, product_id, quantity_used, unit) VALUES ($1,$2,$3,$4)',
        [presetId, it.product_id, it.quantity_used, unitOf[it.product_id]]);
    }
  }
}

router.post('/presets', requireStaff('admin'), ah(async (req, res) => {
  const d = parse(presetSchema, req.body);
  const p = await withTransaction(async (db) => {
    const { rows: [row] } = await db.query(
      `INSERT INTO presets (preset_name, service_id, description, is_active, created_by) VALUES ($1,$2,$3,$4,$5) RETURNING *`,
      [d.preset_name, d.service_id ?? null, d.description ?? null, d.is_active, req.user.sub]);
    await writePresetItems(db, row.preset_id, d.items);
    await audit(db, { staffId: req.user.sub, action: 'CREATE_PRESET', targetType: 'presets', targetId: row.preset_id, newValue: d, ip: req.ip });
    return row;
  });
  res.status(201).json(p);
}));

router.put('/presets/:id', requireStaff('admin'), ah(async (req, res) => {
  const d = parse(presetSchema, req.body);
  const p = await withTransaction(async (db) => {
    const { rows: [old] } = await db.query('SELECT * FROM presets WHERE preset_id=$1 FOR UPDATE', [req.params.id]);
    if (!old) throw notFound();
    const oldItems = (await db.query('SELECT product_id, quantity_used FROM preset_items WHERE preset_id=$1', [old.preset_id])).rows;
    const { rows: [row] } = await db.query(
      'UPDATE presets SET preset_name=$1, service_id=$2, description=$3, is_active=$4 WHERE preset_id=$5 RETURNING *',
      [d.preset_name, d.service_id ?? null, d.description ?? null, d.is_active, old.preset_id]);
    await writePresetItems(db, old.preset_id, d.items);
    await audit(db, { staffId: req.user.sub, action: 'UPDATE_PRESET', targetType: 'presets', targetId: old.preset_id,
      oldValue: { ...old, items: oldItems }, newValue: d, ip: req.ip });
    return row;
  });
  res.json(p);
}));

// P4.2 ตรวจล่วงหน้า (ไม่ตัดสต๊อก)
router.get('/presets/:id/check', requireStaff(), ah(async (req, res) => {
  res.json(await checkPreset(Number(req.params.id)));
}));

// ---------------- Alerts (FR-05) ----------------
// Warning: ทุกคนเห็น | Critical: ผู้จัดการขึ้นไป (31 ธ.ค. 2026 — ผู้จัดการเป็นคนสั่งของ เดิมเห็นแค่ Admin)
router.get('/alerts', requireStaff(), ah(async (req, res) => {
  const isAdmin = req.user.role !== 'staff';
  const { rows } = await query(
    `SELECT a.*, p.product_name, p.unit, p.current_stock FROM stock_alerts a JOIN products p USING (product_id)
      WHERE ($1 OR a.level = 'WARNING') AND ($2 OR NOT a.is_read)
      ORDER BY a.created_at DESC LIMIT 100`, [isAdmin, req.query.all === '1']);
  res.json(rows);
}));
router.post('/alerts/read', requireStaff(), ah(async (req, res) => {
  const { ids } = parse(z.object({ ids: z.array(z.number().int()).optional() }), req.body);
  const isAdmin = req.user.role !== 'staff';
  await query(
    `UPDATE stock_alerts SET is_read=TRUE WHERE NOT is_read AND ($1 OR level='WARNING') AND ($2::int[] IS NULL OR alert_id = ANY($2))`,
    [isAdmin, ids?.length ? ids : null]);
  res.json({ ok: true });
}));

// ---------------- Inventory logs & usage report (FR-04, FR-07) ----------------
const rangeSchema = z.object({
  from: z.string().date().optional(),
  to: z.string().date().optional(),
});

router.get('/inventory-logs', requireStaff('manager'), ah(async (req, res) => {
  const r = parse(rangeSchema.extend({ product_id: z.coerce.number().int().optional(), type: z.string().optional() }), req.query);
  const { rows } = await query(
    `SELECT l.*, p.product_name, p.unit, s.staff_name, pr.preset_name
       FROM inventory_logs l
       JOIN products p USING (product_id)
       LEFT JOIN staff s ON s.staff_id = l.created_by
       LEFT JOIN presets pr ON pr.preset_id = l.preset_id
      WHERE ($1::date IS NULL OR l.created_at >= $1::date)
        AND ($2::date IS NULL OR l.created_at < $2::date + 1)
        AND ($3::int IS NULL OR l.product_id = $3)
        AND ($4::text IS NULL OR l.transaction_type = $4)
      ORDER BY l.created_at DESC, l.log_id DESC LIMIT 500`,
    [r.from ?? null, r.to ?? null, r.product_id ?? null, r.type ?? null]);
  res.json(rows);
}));

/** รายงานการเบิกสุทธิ: USAGE − RETURN (RETURN เกิดจากแก้สูตรลดลงหรือยกเลิกรายการบริการ = ของที่ไม่ได้ใช้จริง) */
export async function usageReport(r, db = { query }) {
  // ปริมาณต่างหน่วยรวมกันไม่ได้ จึงแยกแถวตามสินค้าเสมอ
  const label = {
    staff: "COALESCE(w.staff_name, s.staff_name, '-')", // ช่างที่ทำ (จากประวัติบริการ) — ขายหน้าร้าน/ปรับยอด = คนที่กด
    preset: "COALESCE(pr.preset_name, '(ไม่ระบุ)')",
    product: 'p.product_name',
    day: "to_char(l.created_at, 'YYYY-MM-DD')",
  }[r.group_by || 'product'];
  const { rows } = await db.query(
    `SELECT ${label} AS label, p.product_name, p.unit, SUM(-l.quantity) AS total_used,
            COUNT(*) FILTER (WHERE l.transaction_type = 'USAGE') AS times
       FROM inventory_logs l
       JOIN products p USING (product_id)
       LEFT JOIN staff s ON s.staff_id = l.created_by
       LEFT JOIN service_history h ON h.history_id = l.history_id
       LEFT JOIN staff w ON w.staff_id = h.staff_id
       LEFT JOIN presets pr ON pr.preset_id = l.preset_id
      WHERE l.transaction_type IN ('USAGE', 'RETURN')
        AND ($1::date IS NULL OR l.created_at >= $1::date)
        AND ($2::date IS NULL OR l.created_at < $2::date + 1)
      GROUP BY 1, p.product_name, p.unit
      ORDER BY 1, p.product_name`,
    [r.from ?? null, r.to ?? null]);
  return rows;
}

router.get('/reports/usage', requireStaff('manager'), ah(async (req, res) => {
  const r = parse(rangeSchema.extend({
    group_by: z.enum(['staff', 'preset', 'product', 'day']).default('product'),
  }), req.query);
  res.json(await usageReport(r));
}));


// ---------------- Suppliers & Purchase Orders (Manager) ----------------
router.get('/suppliers', requireStaff('manager'), ah(async (_req, res) => {
  res.json((await query('SELECT * FROM suppliers ORDER BY supplier_name')).rows);
}));
router.post('/suppliers', requireStaff('manager'), ah(async (req, res) => {
  const d = parse(z.object({
    supplier_name: z.string().trim().min(1).max(100), contact_name: z.string().max(100).optional().nullable(),
    phone: z.string().max(20).optional().nullable(), address: z.string().optional().nullable(),
  }), req.body);
  res.status(201).json((await query(
    'INSERT INTO suppliers (supplier_name, contact_name, phone, address) VALUES ($1,$2,$3,$4) RETURNING *',
    [d.supplier_name, d.contact_name ?? null, d.phone ?? null, d.address ?? null])).rows[0]);
}));

router.get('/purchase-orders', requireStaff('manager'), ah(async (_req, res) => {
  const { rows } = await query(
    `SELECT po.*, s.supplier_name, st.staff_name AS created_by_name,
            COALESCE(json_agg(json_build_object('product_id', d.product_id, 'product_name', p.product_name, 'unit', p.unit,
              'unit_type', d.unit_type, 'pack_size', p.pack_size, 'quantity_ordered', d.quantity_ordered, 'quantity_received', d.quantity_received, 'unit_cost', d.unit_cost, 'subtotal', d.subtotal))
              FILTER (WHERE d.po_detail_id IS NOT NULL), '[]') AS items
       FROM purchase_orders po
       LEFT JOIN suppliers s USING (supplier_id)
       LEFT JOIN staff st ON st.staff_id = po.created_by
       LEFT JOIN purchase_order_details d USING (po_id)
       LEFT JOIN products p ON p.product_id = d.product_id
      GROUP BY po.po_id, s.supplier_name, st.staff_name
      ORDER BY po.ordered_date DESC`);
  res.json(rows);
}));

router.post('/purchase-orders', requireStaff('manager'), ah(async (req, res) => {
  const d = parse(z.object({
    supplier_id: z.coerce.number().int().optional().nullable(),
    items: z.array(z.object({
      product_id: z.coerce.number().int(), unit_type: z.enum(['PACK', 'BASE']).default('BASE'),
      quantity_ordered: z.coerce.number().int().positive().max(MAX_NUMERIC_10_2, big), unit_cost: money(),
    })).min(1),
  }), req.body);
  const po = await withTransaction(async (db) => {
    const total = d.items.reduce((s, i) => s + i.quantity_ordered * i.unit_cost, 0);
    const poNumber = `PO-${new Date().toISOString().slice(0, 10).replace(/-/g, '')}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
    const { rows: [row] } = await db.query(
      'INSERT INTO purchase_orders (po_number, supplier_id, total_cost, created_by) VALUES ($1,$2,$3,$4) RETURNING *',
      [poNumber, d.supplier_id ?? null, total, req.user.sub]);
    for (const i of d.items) {
      await db.query(
        `INSERT INTO purchase_order_details (po_id, product_id, unit_type, quantity_ordered, unit_cost, subtotal) VALUES ($1,$2,$3,$4,$5,$6)`,
        [row.po_id, i.product_id, i.unit_type, i.quantity_ordered, i.unit_cost, i.quantity_ordered * i.unit_cost]);
    }
    await audit(db, { staffId: req.user.sub, action: 'CREATE_PO', targetType: 'purchase_orders', targetId: row.po_id, newValue: d, ip: req.ip });
    return row;
  });
  res.status(201).json(po);
}));

// รับเฉพาะของที่ยังไม่มาทั้งหมดโดยไม่นับ — หน้าเว็บไม่มีปุ่มนี้แล้ว (เจ้าของร้าน 24 ธ.ค.: ต้องสแกนนับของจริง) เหลือไว้ให้ข้อมูลจำลองและแอปมือถือเดิม
router.post('/purchase-orders/:id/receive', requireStaff(), ah(async (req, res) => {
  const out = await withTransaction(async (db) => {
    const po = await lockOpenOrder(db, req.params.id);
    return receiveGoods(db, { po, items: await remaining(db, po.po_id), staffId: req.user.sub, ip: req.ip, action: 'RECEIVE_PO' });
  });
  res.json({ ok: true, ...out });
}));

// ของที่เหลือไม่มาแล้ว: ปิดใบที่รับมาบางส่วน (สต๊อกไม่เปลี่ยน)
router.post('/purchase-orders/:id/close', requireStaff('manager'), ah(async (req, res) => {
  await withTransaction(async (db) => {
    const po = await lockOpenOrder(db, req.params.id);
    if (po.status !== 'PARTIAL') throw badRequest('ใบนี้ยังไม่ได้รับของเลย ให้กดยกเลิกแทน');
    await db.query(`UPDATE purchase_orders SET status='RECEIVED', received_date=NOW() WHERE po_id=$1`, [po.po_id]);
    await audit(db, { staffId: req.user.sub, action: 'CLOSE_PO', targetType: 'purchase_orders', targetId: po.po_id, newValue: { not_received: await remaining(db, po.po_id) }, ip: req.ip });
  });
  res.json({ ok: true });
}));

router.post('/purchase-orders/:id/cancel', requireStaff('manager'), ah(async (req, res) => {
  const { rowCount } = await query(`UPDATE purchase_orders SET status='CANCELLED' WHERE po_id=$1 AND status='ORDERED'`, [req.params.id]);
  if (!rowCount) {
    const { rows: [po] } = await query('SELECT status FROM purchase_orders WHERE po_id=$1', [req.params.id]);
    throw badRequest(po?.status === 'PARTIAL' ? 'ยกเลิกไม่ได้ เพราะรับของมาบางส่วนแล้ว ถ้าของที่เหลือไม่มาแล้วให้กดปิดใบ' : 'ยกเลิกไม่ได้');
  }
  await audit({ query }, { staffId: req.user.sub, action: 'CANCEL_PO', targetType: 'purchase_orders', targetId: Number(req.params.id), ip: req.ip });
  res.json({ ok: true });
}));
