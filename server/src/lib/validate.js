import { z } from 'zod';
import th from 'zod/v4/locales/th.js';
import { badRequest } from './errors.js';

// ข้อความ error ภาษาไทยทั้งระบบ: กรณีที่พบบ่อยเขียนเองให้อ่านง่าย ที่เหลือใช้ locale ไทยของ zod
z.config({
  ...th(),
  customError: (iss) => {
    if (iss.code === 'invalid_type' && iss.input === undefined) return 'กรุณากรอกข้อมูล';
    if (iss.code === 'too_small' && iss.origin === 'string') return iss.minimum <= 1 ? 'กรุณากรอกข้อมูล' : `ต้องมีอย่างน้อย ${iss.minimum} ตัวอักษร`;
    if (iss.code === 'too_big' && iss.origin === 'string') return `ยาวได้ไม่เกิน ${iss.maximum} ตัวอักษร`;
    if (iss.code === 'invalid_type' && iss.expected === 'number') return 'ต้องเป็นตัวเลข';
    return undefined;
  },
});

// ชื่อฟิลด์ภาษาไทยสำหรับข้อความ error ที่ผู้ใช้เห็น
const LABEL = {
  customer_name: 'ชื่อลูกค้า', phone: 'เบอร์โทร', password: 'รหัสผ่าน', newPassword: 'รหัสผ่านใหม่', oldPassword: 'รหัสผ่านเดิม',
  username: 'ชื่อผู้ใช้', dob: 'วันเกิด', address: 'ที่อยู่', allergies: 'ประวัติแพ้', notes: 'บันทึก', pdpa_consent: 'ความยินยอม PDPA',
  service_id: 'บริการ', staff_id: 'ช่าง', customer_id: 'ลูกค้า', appointment_time: 'เวลานัด', table_number: 'โต๊ะ',
  staff_name: 'ชื่อพนักงาน', role: 'ตำแหน่ง', product_name: 'ชื่อสินค้า', service_name: 'ชื่อบริการ', category_name: 'ชื่อหมวด',
  price: 'ราคา', quantity: 'จำนวน', reason: 'เหตุผล', from: 'วันที่เริ่ม', to: 'วันที่สิ้นสุด', status: 'สถานะ',
  voucher_name: 'ชื่อแพ็กเกจ', uses: 'จำนวนครั้ง', validity_months: 'อายุ (เดือน)', description: 'คำอธิบาย',
};
const label = (path) => path.map((p) => LABEL[p] ?? p).join(' › ');

export const parse = (schema, data) => {
  const r = schema.safeParse(data);
  if (!r.success) {
    throw badRequest('ข้อมูลไม่ถูกต้อง', r.error.issues.map((i) => ({ path: label(i.path), message: i.message })));
  }
  return r.data;
};

// ---- ตัวช่วยตรวจค่าที่ฐานข้อมูลจะปฏิเสธ (BUG-11/12/14) ----
/** เวลา HH:MM จริง (00–23 : 00–59) */
export const hhmm = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'เวลาไม่ถูกต้อง');

/** เพดานของคอลัมน์ NUMERIC(10,2) — ใช้กับเงิน/จำนวนที่เก็บเป็น NUMERIC(10,2) เท่านั้น */
export const MAX_NUMERIC_10_2 = 99999999.99;
const tooBig = `ต้องไม่เกิน ${MAX_NUMERIC_10_2.toLocaleString('en-US')}`;

/** ตัวเลขไม่ติดลบที่ไม่เกินช่วงของ NUMERIC(10,2) (ใช้แทน z.coerce.number().nonnegative()) */
export const money = () => z.coerce.number().nonnegative().max(MAX_NUMERIC_10_2, tooBig);

/** ราคาที่ต้องกรอก: '' / null / ไม่ส่ง = ปฏิเสธ (เดิม coerce เป็น 0 เงียบ ๆ) แต่ 0 ที่กรอกชัดเจนยังได้ (สินค้า "ใช้ในร้าน") */
export const requiredPrice = () => z.any().transform((v, ctx) => {
  const bad = (message) => { ctx.issues.push({ code: 'custom', message, input: v }); return z.NEVER; };
  if (v === undefined || v === null || (typeof v === 'string' && v.trim() === '')) return bad('กรุณากรอกราคา');
  const n = typeof v === 'number' || typeof v === 'string' ? Number(v) : NaN;
  if (!Number.isFinite(n)) return bad('ต้องเป็นตัวเลข');
  if (n < 0) return bad('ราคาต้องไม่ติดลบ');
  if (n > MAX_NUMERIC_10_2) return bad(tooBig);
  return n;
});

/** วันที่/เวลา 'YYYY-MM-DD' หรือ 'YYYY-MM-DDTHH:MM[:SS]' ที่มีอยู่จริง (ไม่รับ 02-30, 99:99) */
export const isRealDateTime = (s) => {
  const m = /^(\d{4})-(\d{2})-(\d{2})(?:[T ]([01]\d|2[0-3]):([0-5]\d)(?::([0-5]\d))?)?$/.exec(String(s));
  if (!m) return false;
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const t = new Date(Date.UTC(y, mo - 1, d));
  return t.getUTCFullYear() === y && t.getUTCMonth() === mo - 1 && t.getUTCDate() === d;
};
export const realDateTime = () => z.string().refine(isRealDateTime, 'วันที่/เวลาไม่ถูกต้อง');
