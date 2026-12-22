// ข้อมูลสุขภาพที่ลูกค้าแจ้ง (spec 2026-12-08 redesign ส่วนที่ 4)
// - เก็บเป็นฉบับในตาราง customer_health_records: เพิ่มอย่างเดียว ฉบับล่าสุด = ข้อมูลปัจจุบัน ฉบับเก่าเป็นหลักฐานว่าแจ้งอะไรไว้เมื่อไร
// - ทุกฉบับต้องมีความยินยอม (health_consent: true) — สมัครและแก้จากหน้าบัญชี · สมัครแบบไม่ตอบเลย = ไม่มีฉบับและไม่ต้องยินยอม
// - แถบเตือนแพ้ = ข้อความที่พนักงานเขียนใน customers.allergies + ข้อความจากฉบับล่าสุด (ไม่เขียนทับกัน)
import { HttpError } from './errors.js';
import { healthToAllergies } from './health-answers.js';

/** ไม่ติ๊กยินยอมเก็บข้อมูลสุขภาพ → 400 HEALTH_CONSENT_REQUIRED */
export function assertHealthConsent(health, consent) {
  if (!health || consent !== true) throw new HttpError(400, 'กรุณายินยอมให้ร้านเก็บข้อมูลสุขภาพ', 'HEALTH_CONSENT_REQUIRED');
}

/** เพิ่มฉบับใหม่ของข้อมูลสุขภาพ (source: 'register' | 'account') */
export async function addHealthRecord(db, customerId, health, source) {
  const { rows: [r] } = await db.query(
    `INSERT INTO customer_health_records (customer_id, answers, alert_text, source) VALUES ($1,$2,$3,$4)
     RETURNING record_id, answers, alert_text, consented_at, source`,
    [customerId, JSON.stringify(health), healthToAllergies(health), source]);
  return r;
}

/** นิพจน์ SQL: ข้อความแถบเตือนแพ้ของลูกค้า (alias = ตาราง customers) — ไม่มีอะไรต้องเตือน = NULL */
export const ALERT_SQL = (alias = 'c') => `NULLIF(concat_ws(E'\\n',
    NULLIF(btrim(${alias}.allergies), ''),
    (SELECT h.alert_text FROM customer_health_records h WHERE h.customer_id = ${alias}.customer_id ORDER BY h.record_id DESC LIMIT 1)), '')`;

/** ฉบับล่าสุด หรือ null */
export async function latestHealth(db, customerId) {
  const { rows: [r] } = await db.query(
    `SELECT answers, consented_at, source FROM customer_health_records WHERE customer_id=$1 ORDER BY record_id DESC LIMIT 1`, [customerId]);
  return r || null;
}

/** ทุกฉบับ ใหม่สุดก่อน (หน้าพนักงาน) */
export async function healthHistory(db, customerId) {
  const { rows } = await db.query(
    `SELECT record_id, answers, alert_text, consented_at, source FROM customer_health_records WHERE customer_id=$1 ORDER BY record_id DESC`, [customerId]);
  return rows;
}
