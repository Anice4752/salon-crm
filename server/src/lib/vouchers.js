// Voucher = แพ็กเกจบริการ (เจ้าของร้านเลือก 9 ธ.ค. 2026): บริการ 1 อย่าง × จำนวนครั้ง, ราคา, อายุเป็นเดือน, คำอธิบายสั้น
// - แม่แบบแบบเก่า (A/B/C, service_id NULL) หยุดขายแล้ว เปิดขายไม่ได้ — แก้ไขให้เป็นแพ็กเกจได้
// จัดการจากหน้าแดชบอร์ด (8 ธ.ค. 2026: "หยุดขาย + ลบได้ถ้าไม่เคยขาย")
// - หยุดขาย (is_active = FALSE): ซ่อนจากเว็บลูกค้าและรายการขาย บัตรที่ขายแล้วยังใช้ได้
// - ลบถาวรได้เฉพาะ Voucher ที่ยังไม่เคยขาย
// - แก้ไขไม่กระทบบัตรที่ขายแล้ว (ตอนขายคัดลอกบริการ/จำนวนครั้ง/วันหมดอายุไปไว้ใน customer_vouchers)
import { z } from 'zod';
import { badRequest, conflict, notFound } from './errors.js';
import { parse } from './validate.js';
import { audit } from './audit.js';

const voucherSchema = z.object({
  voucher_name: z.string().trim().min(1).max(100),
  service_id: z.coerce.number().int().positive(),
  uses: z.coerce.number().int().min(1).max(100),
  price: z.coerce.number().positive({ error: 'ราคาต้องมากกว่า 0' }).max(9999999),
  validity_months: z.coerce.number().int().min(1).max(60),
  description: z.string().trim().max(200).nullish().transform((t) => t || null),
});
const FIELDS = ['voucher_name', 'service_id', 'uses', 'price', 'validity_months', 'description'];

export const parseVoucher = (body) => parse(voucherSchema, body);

/** ทุก Voucher (ที่ขายอยู่ก่อน, แบบเก่าท้ายสุด) + จำนวนที่เคยขาย + ราคาปกติ — สำหรับหน้าจัดการ */
export async function listVouchersAdmin(db) {
  const { rows } = await db.query(
    `SELECT v.*, (SELECT count(*) FROM customer_vouchers cv WHERE cv.voucher_id = v.voucher_id)::int AS sold_count,
            s.service_name, s.price AS service_price, (s.price * v.uses) AS regular_price, (v.service_id IS NULL) AS legacy
       FROM vouchers v LEFT JOIN services s USING (service_id)
      ORDER BY v.is_active DESC, (v.service_id IS NULL), v.price, v.voucher_id`);
  return rows;
}

async function lockVoucher(db, id) {
  const { rows: [v] } = await db.query('SELECT * FROM vouchers WHERE voucher_id=$1 FOR UPDATE', [id]);
  if (!v) throw notFound('ไม่พบ Voucher');
  return v;
}

async function assertService(db, serviceId) {
  const { rowCount } = await db.query('SELECT 1 FROM services WHERE service_id=$1', [serviceId]);
  if (!rowCount) throw badRequest('ไม่พบบริการที่เลือก');
}

export async function createVoucher(db, d, { staffId, ip }) {
  await assertService(db, d.service_id);
  const { rows: [v] } = await db.query(
    `INSERT INTO vouchers (${FIELDS.join(', ')}) VALUES (${FIELDS.map((_, i) => `$${i + 1}`).join(',')}) RETURNING *`, FIELDS.map((f) => d[f]));
  await audit(db, { staffId, action: 'CREATE_VOUCHER', targetType: 'vouchers', targetId: v.voucher_id, newValue: d, ip });
  return v;
}

export async function updateVoucher(db, id, d, { staffId, ip }) {
  const old = await lockVoucher(db, id);
  await assertService(db, d.service_id);
  // บัตรที่ขายแล้วอ่านชื่อ/บริการจากแม่แบบ: เปลี่ยนบริการ (รวมถึงแปลงแบบเก่าเป็นแพ็กเกจ) จะทำให้บัตรเดิมและใบเสร็จเก่าเพี้ยน
  if (old.service_id !== d.service_id) {
    const { rows: [s] } = await db.query('SELECT count(*)::int AS n FROM customer_vouchers WHERE voucher_id=$1', [old.voucher_id]);
    if (s.n > 0) throw conflict(`ขายไปแล้ว ${s.n} ใบ เปลี่ยนบริการไม่ได้ กรุณาสร้างแพ็กเกจใหม่แทน`, 'VOUCHER_SOLD');
  }
  const { rows: [v] } = await db.query(
    `UPDATE vouchers SET ${FIELDS.map((f, i) => `${f}=$${i + 1}`).join(', ')} WHERE voucher_id=$${FIELDS.length + 1} RETURNING *`,
    [...FIELDS.map((f) => d[f]), old.voucher_id]);
  await audit(db, { staffId, action: 'UPDATE_VOUCHER', targetType: 'vouchers', targetId: v.voucher_id, oldValue: old, newValue: v, ip });
  return v;
}

export async function setVoucherActive(db, id, active, { staffId, ip }) {
  const old = await lockVoucher(db, id);
  if (active && old.service_id == null) throw badRequest('Voucher แบบเก่าเปิดขายไม่ได้ กรุณาแก้ไขให้เป็นแพ็กเกจก่อน');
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
