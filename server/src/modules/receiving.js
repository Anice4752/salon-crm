// สแกนรับของเข้าร้าน: เทียบกับใบสั่งซื้อ (หรือรับโดยไม่มีใบ) แล้วเพิ่มสต๊อกทันที
// จำนวนทุกที่ในไฟล์นี้เป็นหน่วยย่อย (ml/ชิ้น) · ไม่ส่งราคาทุนออกไป เพราะพนักงานทุกคนใช้หน้านี้
import { isDeepStrictEqual } from 'node:util';
import { Router } from 'express';
import { z } from 'zod';
import { query, withTransaction } from '../db/pool.js';
import { ah, badRequest, conflict, forbidden, notFound } from '../lib/errors.js';
import { parse, barcodeRules, MAX_NUMERIC_10_2 } from '../lib/validate.js';
import { audit } from '../lib/audit.js';
import { round2 } from '../lib/money.js';
import { requireStaff } from '../middleware/auth.js';
import { moveStock } from './stock.service.js';

export const router = Router();

/** จำนวนที่สั่งของบรรทัดในใบสั่งซื้อ เป็นหน่วยย่อย (d = purchase_order_details, p = products) */
const ORDERED = `(d.quantity_ordered * CASE WHEN d.unit_type = 'PACK' THEN COALESCE(p.pack_size, 1) ELSE 1 END)`;
const OPEN = ['ORDERED', 'PARTIAL'];

/** ล็อกใบสั่งซื้อที่ยังรับของได้ */
export async function lockOpenOrder(db, poId) {
  return mustBeOpen(await lockOrder(db, poId));
}
async function lockOrder(db, poId) {
  const { rows: [po] } = await db.query('SELECT * FROM purchase_orders WHERE po_id=$1 FOR UPDATE', [poId]);
  if (!po) throw notFound('ไม่พบใบสั่งซื้อ');
  return po;
}
function mustBeOpen(po) {
  if (!OPEN.includes(po.status)) throw badRequest('ใบสั่งซื้อนี้รับของครบหรือยกเลิกไปแล้ว');
  return po;
}

const orderLines = async (db, poId) => (await db.query(
  `SELECT d.po_detail_id, d.product_id, d.quantity_received AS received, ${ORDERED}::numeric AS ordered,
          -- ราคาซื้อเป็นราคาต่อแพ็ก (cost_price ของสินค้าเป็นราคาต่อแพ็กเสมอ)
          LEAST(d.unit_cost * CASE WHEN d.unit_type = 'PACK' THEN 1 ELSE COALESCE(p.pack_size, 1) END, 99999999.99)::numeric(10,2) AS pack_cost, p.cost_price
     FROM purchase_order_details d JOIN products p USING (product_id) WHERE d.po_id=$1 ORDER BY d.po_detail_id`, [poId])).rows;

/** ของที่ยังไม่มาของใบสั่งซื้อ (POST /purchase-orders/:id/receive) */
export async function remaining(db, poId) {
  const left = new Map();
  for (const l of await orderLines(db, poId)) {
    const n = round2(l.ordered - l.received);
    if (n > 0) left.set(l.product_id, round2((left.get(l.product_id) || 0) + n));
  }
  return [...left].map(([product_id, quantity]) => ({ product_id, quantity }));
}

/** ลงจำนวนที่รับในบรรทัดของใบ: เติมบรรทัดที่ยังขาดก่อน ที่เกินไปอยู่บรรทัดสุดท้ายของสินค้านั้น
 *  ของที่ไม่อยู่ในใบไม่ลงบรรทัดไหน · ราคาทุนของสินค้าเปลี่ยนตามราคาซื้อล่าสุด (ของแถมราคา 0 ไม่เปลี่ยน)
 *  คืน { status: สถานะใบ, costs: ราคาทุนที่เปลี่ยน } */
async function fillOrder(db, poId, items) {
  const lines = await orderLines(db, poId);
  const newCost = new Map();
  for (const it of items) {
    const own = lines.filter((l) => l.product_id === it.product_id);
    let left = it.quantity;
    own.forEach((l, i) => {
      const take = i === own.length - 1 ? left : Math.min(left, Math.max(0, round2(l.ordered - l.received)));
      if (take > 0 && Number(l.pack_cost) > 0) newCost.set(it.product_id, { from: l.cost_price == null ? null : Number(l.cost_price), to: Number(l.pack_cost) });
      l.received = round2(l.received + take);
      left = round2(left - take);
    });
    for (const l of own) await db.query('UPDATE purchase_order_details SET quantity_received=$2 WHERE po_detail_id=$1', [l.po_detail_id, l.received]);
  }
  const status = lines.every((l) => l.received >= l.ordered) ? 'RECEIVED' : lines.some((l) => l.received > 0) ? 'PARTIAL' : 'ORDERED';
  await db.query(`UPDATE purchase_orders SET status=$2::varchar, received_date=CASE WHEN $2::varchar='RECEIVED' THEN NOW() END WHERE po_id=$1`, [poId, status]);
  const costs = [...newCost].filter(([, c]) => c.from !== c.to).map(([product_id, c]) => ({ product_id, ...c }));
  for (const c of costs) await db.query('UPDATE products SET cost_price=$2 WHERE product_id=$1', [c.product_id, c.to]);
  return { status, costs };
}

/** รับของหนึ่งชุดใน Transaction ของผู้เรียก — ล็อกใบสั่งซื้อก่อน แล้วสินค้าตามลำดับ product_id (กัน deadlock) */
export async function receiveGoods(db, { po, items, staffId, ip, action = 'RECEIVE_GOODS', receiptId = null }) {
  const sorted = [...items].sort((a, b) => a.product_id - b.product_id);
  const out = [];
  for (const it of sorted) {
    const p = await moveStock(db, {
      productId: it.product_id, delta: it.quantity, type: 'PURCHASE', poId: po?.po_id ?? null, staffId,
      note: po ? `รับของตาม ${po.po_number}` : 'รับของเข้าร้าน (ไม่มีใบสั่งซื้อ)',
    });
    out.push({ product_id: it.product_id, product_name: p.product_name, unit: p.unit, quantity: it.quantity, before: p.before, after: p.after });
  }
  const { status: poStatus = null, costs = [] } = po ? await fillOrder(db, po.po_id, sorted) : {};
  await audit(db, { staffId, action, targetType: po ? 'purchase_orders' : 'products', targetId: po?.po_id ?? null, newValue: { receipt_id: receiptId, po_status: poStatus, items: out, ...(costs.length ? { cost_changes: costs } : {}) }, ip });
  return { po_id: po?.po_id ?? null, po_number: po?.po_number ?? null, po_status: poStatus, items: out };
}

// ใบสั่งซื้อที่รอรับของ — สินค้าตัวเดียวกันหลายบรรทัดรวมเป็นแถวเดียว
router.get('/receiving/orders', requireStaff(), ah(async (_req, res) => {
  const { rows } = await query(
    `WITH lines AS (
       SELECT d.po_id, d.product_id, p.product_name, p.unit, SUM(${ORDERED})::numeric AS ordered, SUM(d.quantity_received) AS received, MIN(d.po_detail_id) AS pos
         FROM purchase_order_details d JOIN products p USING (product_id) GROUP BY d.po_id, d.product_id, p.product_name, p.unit)
     SELECT po.po_id, po.po_number, po.status, po.ordered_date, s.supplier_name,
            json_agg(json_build_object('product_id', l.product_id, 'product_name', l.product_name, 'unit', l.unit, 'ordered', l.ordered, 'received', l.received) ORDER BY l.pos) AS items
       FROM purchase_orders po JOIN lines l USING (po_id) LEFT JOIN suppliers s USING (supplier_id)
      WHERE po.status = ANY($1) GROUP BY po.po_id, s.supplier_name ORDER BY po.ordered_date`, [OPEN]);
  res.json(rows);
}));

const quantity = z.coerce.number().positive().max(MAX_NUMERIC_10_2, 'ต้องไม่เกิน 99,999,999.99')
  .refine((n) => Math.abs(n * 100 - Math.round(n * 100)) < 1e-6, 'มีทศนิยมได้ไม่เกิน 2 ตำแหน่ง');
const receipt = z.object({
  receipt_id: z.uuid(),
  po_id: z.coerce.number().int().positive().optional().nullable(),
  items: z.array(z.object({ product_id: z.coerce.number().int().positive(), quantity })).min(1, 'ยังไม่ได้นับสินค้า').max(500)
    .refine((l) => new Set(l.map((i) => i.product_id)).size === l.length, 'มีสินค้าซ้ำในรายการ'),
});

router.post('/receiving', requireStaff(), ah(async (req, res) => {
  const d = parse(receipt, req.body);
  const poId = d.po_id ?? null;
  const items = [...d.items].sort((a, b) => a.product_id - b.product_id);
  const { status, body } = await withTransaction(async (db) => {
    // ล็อกใบสั่งซื้อก่อนบันทึก receipt: ถ้าบันทึกก่อน FK จะล็อกใบแบบแชร์ แล้วสองคนที่รับใบเดียวกันจะ deadlock
    const po = poId ? await lockOrder(db, poId) : null;
    // กดซ้ำ/เน็ตหลุดแล้วลองใหม่: receipt_id เดิมต้องไม่เพิ่มสต๊อกอีก (คำขอที่มาพร้อมกันรอตรงนี้จนตัวแรกเสร็จ)
    const { rowCount } = await db.query(
      `INSERT INTO stock_receipts (receipt_id, po_id, staff_id, items) VALUES ($1,$2,$3,$4) ON CONFLICT (receipt_id) DO NOTHING`,
      [d.receipt_id, poId, req.user.sub, JSON.stringify(items)]);
    if (!rowCount) {
      const { rows: [old] } = await db.query('SELECT * FROM stock_receipts WHERE receipt_id=$1', [d.receipt_id]);
      if (old.staff_id === req.user.sub && old.po_id === poId && isDeepStrictEqual(old.items, items)) return { status: 200, body: old.result };
      throw conflict('ของที่ยืนยันก่อนหน้านี้รับเข้าไปแล้ว รายการที่แก้หลังจากนั้นยังไม่ถูกรับ กรุณาดูสต๊อกแล้วเริ่มนับชุดใหม่เฉพาะของที่ยังขาด', 'RECEIPT_USED', old.staff_id === req.user.sub ? old.result : undefined);
    }
    if (po) mustBeOpen(po);
    const result = await receiveGoods(db, { po, items, staffId: req.user.sub, ip: req.ip, receiptId: d.receipt_id });
    await db.query('UPDATE stock_receipts SET result=$2 WHERE receipt_id=$1', [d.receipt_id, JSON.stringify(result)]);
    return { status: 201, body: result };
  });
  res.status(status).json(body);
}));

/** เลขเดียวกันที่เครื่องอ่านต่างกัน: UPC-A 12 หลัก = EAN-13 ที่เติม 0 ข้างหน้า */
const sameCodes = (code) => (/^\d{12}$/.test(code) ? [code, `0${code}`] : /^0\d{12}$/.test(code) ? [code, code.slice(1)] : [code]);

// ผูกบาร์โค้ดที่ระบบยังไม่รู้จักกับสินค้า: พนักงานทำได้เฉพาะสินค้าที่ยังไม่มีบาร์โค้ด แทนที่ของเดิมได้เฉพาะ Admin
router.post('/receiving/barcode', requireStaff(), ah(async (req, res) => {
  const d = parse(z.object({
    product_id: z.coerce.number().int().positive(),
    barcode: barcodeRules(z.string().trim().min(1).max(50)),
    replace: z.boolean().optional(),
  }), req.body);
  const out = await withTransaction(async (db) => {
    const { rows: [p] } = await db.query('SELECT product_id, product_name, barcode FROM products WHERE product_id=$1 FOR UPDATE', [d.product_id]);
    if (!p) throw notFound('ไม่พบสินค้า');
    const codes = sameCodes(d.barcode);
    if (codes.includes(p.barcode)) return p;
    const { rows: [used] } = await db.query('SELECT product_name FROM products WHERE barcode = ANY($1) AND product_id <> $2', [codes, p.product_id]);
    if (used) throw conflict(`เลขนี้ใช้กับสินค้า "${used.product_name}" อยู่แล้ว`, 'BARCODE_USED');
    if (p.barcode) {
      if (req.user.role !== 'admin') throw forbidden(`"${p.product_name}" มีบาร์โค้ดอยู่แล้ว ให้ผู้ดูแลระบบเป็นคนเปลี่ยน`);
      if (!d.replace) throw conflict(`"${p.product_name}" มีบาร์โค้ด ${p.barcode} อยู่แล้ว`, 'BARCODE_SET');
    }
    await db.query('UPDATE products SET barcode=$2 WHERE product_id=$1', [p.product_id, d.barcode]);
    await audit(db, { staffId: req.user.sub, action: 'BIND_BARCODE', targetType: 'products', targetId: p.product_id, oldValue: { barcode: p.barcode }, newValue: { barcode: d.barcode }, ip: req.ip });
    return { ...p, barcode: d.barcode };
  });
  res.json(out);
}));
