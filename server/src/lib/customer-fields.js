// ช่องข้อมูลลูกค้าที่เพิ่มมากับเว็บลูกค้า (customer-web) — ใช้ร่วมกันตอนสมัครและตอนแก้ข้อมูลตัวเอง
import { z } from 'zod';
import { conflict } from './errors.js';
import { todayInBangkok } from './birthday.js';

/** วันเกิด: วันที่จริง และไม่ใช่วันในอนาคต */
export const dobSchema = z.string().date().refine((v) => v <= todayInBangkok(), 'วันเกิดต้องไม่เป็นวันในอนาคต');

export const PROFILE_FIELDS = [
  'email', 'nickname', 'line_id', 'facebook', 'discovery_source', 'referrer_name',
  'occupation', 'workplace', 'subdistrict', 'district', 'province', 'media_consent',
];

// สตริงว่าง (หลังตัดช่องว่าง) = ไม่กรอก → null
const blankToNull = (v) => (typeof v === 'string' && v.trim() === '' ? null : v);
const opt = (schema) => z.preprocess(blankToNull, schema.optional().nullable());
const str = (max) => opt(z.string().trim().max(max));

export const profileFieldsSchema = z.object({
  email: opt(z.string().trim().toLowerCase().email('อีเมลไม่ถูกต้อง').max(255)),
  nickname: str(50),
  line_id: str(100),
  facebook: str(200),
  discovery_source: str(50),
  referrer_name: str(100),
  occupation: str(100),
  workplace: str(200),
  subdistrict: str(100),
  district: str(100),
  province: str(100),
  media_consent: opt(z.enum(['review', 'anonymous', 'none'])),
});

/** อีเมลนี้มีลูกค้าคนอื่นใช้แล้วหรือไม่ (ไม่สนตัวพิมพ์) — ถ้าใช่ throw 409 */
export async function assertEmailFree(db, email, exceptCustomerId = null) {
  if (!email) return;
  const { rows } = await db.query(
    'SELECT 1 FROM customers WHERE LOWER(email) = LOWER($1) AND ($2::int IS NULL OR customer_id <> $2) LIMIT 1',
    [email, exceptCustomerId]);
  if (rows.length) throw conflict('อีเมลนี้ถูกใช้แล้ว', 'EMAIL_TAKEN');
}
