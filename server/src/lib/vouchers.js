// จัดการ Voucher จากหน้าแดชบอร์ด (เจ้าของร้านเลือก 8 ธ.ค. 2026: "หยุดขาย + ลบได้ถ้าไม่เคยขาย")
// - หยุดขาย (is_active = FALSE): ซ่อนจากเว็บลูกค้าและรายการขาย บัตรที่ขายแล้วยังใช้ได้
// - ลบถาวรได้เฉพาะ Voucher ที่ยังไม่เคยขาย
// - แก้ไขไม่กระทบบัตรที่ขายแล้ว (ตอนขายคัดลอกเครดิต/วันหมดอายุไปไว้ใน customer_vouchers)
import { z } from 'zod';
import { conflict, notFound } from './errors.js';
import { parse } from './validate.js';
import { audit } from './audit.js';

const money = z.coerce.number().nonnegative().max(9999999);
const voucherSchema = z.object({
  voucher_name: z.string().trim().min(1).max(100),
  price: z.coerce.number().positive({ error: 'ราคาต้องมากกว่า 0' }).max(9999999),
  opt_a_credit: money,
  opt_b_product_credit: money,
  opt_b_total_value: money,
  opt_c_treatments: z.coerce.number().min(0).max(999).refine((n) => Number.isInteger(n * 2), { error: 'ใส่จำนวนครั้งทีละ 0.5' }),
  validity_years: z.coerce.number().int().min(1).max(10),
});
const FIELDS = ['voucher_name', 'price', 'opt_a_credit', 'opt_b_product_credit', 'opt_b_total_value', 'opt_c_treatments', 'validity_years'];

export const parseVoucher = (body) => parse(voucherSchema, body);

/** ทุก Voucher (ที่ขายอยู่ก่อน) + จำนวนที่เคยขาย — สำหรับหน้าจัดการ */
export async function listVouchersAdmin(db) {
  const { rows } = await db.query(
    `SELECT v.*, (SELECT count(*) FROM customer_vouchers cv WHERE cv.voucher_id = v.voucher_id)::int AS sold_count
       FROM vouchers v ORDER BY v.is_active DESC, v.price, v.voucher_id`);
  return rows;
}

async function lockVoucher(db, id) {
  const { rows: [v] } = await db.query('SELECT * FROM vouchers WHERE voucher_id=$1 FOR UPDATE', [id]);
  if (!v) throw notFound('ไม่พบ Voucher');
  return v;
}

export async function createVoucher(db, d, { staffId, ip }) {
  const { rows: [v] } = await db.query(
    `INSERT INTO vouchers (${FIELDS.join(', ')}) VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING *`, FIELDS.map((f) => d[f]));
  await audit(db, { staffId, action: 'CREATE_VOUCHER', targetType: 'vouchers', targetId: v.voucher_id, newValue: d, ip });
  return v;
}

export async function updateVoucher(db, id, d, { staffId, ip }) {
  const old = await lockVoucher(db, id);
  const { rows: [v] } = await db.query(
    `UPDATE vouchers SET ${FIELDS.map((f, i) => `${f}=$${i + 1}`).join(', ')} WHERE voucher_id=$${FIELDS.length + 1} RETURNING *`,
    [...FIELDS.map((f) => d[f]), old.voucher_id]);
  await audit(db, { staffId, action: 'UPDATE_VOUCHER', targetType: 'vouchers', targetId: v.voucher_id, oldValue: old, newValue: v, ip });
  return v;
}

export async function setVoucherActive(db, id, active, { staffId, ip }) {
  const old = await lockVoucher(db, id);
  const { rows: [v] } = await db.query('UPDATE vouchers SET is_active=$1 WHERE voucher_id=$2 RETURNING *', [active, old.voucher_id]);
  await audit(db, { staffId, action: active ? 'RESUME_VOUCHER' : 'STOP_VOUCHER', targetType: 'vouchers', targetId: v.voucher_id,
    oldValue: { is_active: old.is_active }, newValue: { is_active: active }, ip });
  return v;
}

export async function deleteVoucher(db, id, { staffId, ip }) {
  const old = await lockVoucher(db, id);
  const { rows: [s] } = await db.query('SELECT count(*)::int AS n FROM customer_vouchers WHERE voucher_id=$1', [old.voucher_id]);
  if (s.n > 0) throw conflict(`Voucher นี้ขายไปแล้ว ${s.n} ใบ ลบไม่ได้ ใช้ "หยุดขาย" แทน`, 'VOUCHER_SOLD');
  await db.query('DELETE FROM vouchers WHERE voucher_id=$1', [old.voucher_id]);
  await audit(db, { staffId, action: 'DELETE_VOUCHER', targetType: 'vouchers', targetId: old.voucher_id, oldValue: old, ip });
}
