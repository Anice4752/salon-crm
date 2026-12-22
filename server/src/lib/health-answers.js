// แปลงคำตอบส่วน "ข้อมูลสุขภาพ" ของฟอร์มสมัครสมาชิก (เว็บลูกค้า) เป็นข้อความในช่อง customers.allergies
// เพื่อให้แถบเตือนแพ้สารตอนช่างเปิด Session ทำงานเหมือนลูกค้าที่พนักงานกรอกให้
import { z } from 'zod';
import { normalizeAllergies } from './allergy.js';

const yesNo = z.enum(['yes', 'no']).optional().nullable();
const text = z.string().max(500).optional().nullable();

export const healthSchema = z.object({
  chemical_allergy: yesNo,
  chemical_details: text,
  product_allergy: yesNo,
  product_details: text,
  service_allergies: z.array(z.string().max(50)).max(20).optional().nullable(),
  conditions: text,
});

// ตัวเลือกในฟอร์มที่แปลว่า "ไม่แพ้" ไม่ใช่ชื่อบริการ
const NOT_AN_ALLERGY = new Set(['ไม่เคยแพ้', 'ไม่เคยรับบริการ', 'ไม่เคยรับบริการเหล่านี้']);

/** ตอบข้อมูลสุขภาพอย่างน้อย 1 ข้อไหม (ข้ามทั้งขั้น = ไม่มีข้อมูลสุขภาพ จึงไม่ต้องขอความยินยอม) */
export const hasHealthAnswers = (h) => Object.values(h || {}).some((v) => (Array.isArray(v) ? v.length > 0 : Boolean(v && String(v).trim())));

const detail = (s) => (s && s.trim()) || 'ไม่ระบุ';

/** คืนข้อความหลายบรรทัด (เคมี → ผลิตภัณฑ์ → บริการ → โรคประจำตัว) หรือ null ถ้าไม่มีอะไรต้องเตือน */
export function healthToAllergies(h) {
  if (!h) return null;
  const lines = [];
  if (h.chemical_allergy === 'yes') lines.push(`แพ้สารเคมี (ยืด/ดัด/ฟอก/ทำสี): ${detail(h.chemical_details)}`);
  if (h.product_allergy === 'yes') lines.push(`แพ้ผลิตภัณฑ์: ${detail(h.product_details)}`);
  const services = (h.service_allergies || []).map((s) => s.trim()).filter((s) => s && !NOT_AN_ALLERGY.has(s));
  if (services.length) lines.push(`แพ้จากบริการ: ${services.join(', ')}`);
  if (h.conditions && h.conditions.trim()) lines.push(`โรคประจำตัว/ข้อควรระวัง: ${h.conditions.trim()}`);
  return normalizeAllergies(lines.join('\n'));
}
