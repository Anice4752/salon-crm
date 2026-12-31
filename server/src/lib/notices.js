// แจ้งเตือนการจองในระบบ (31 ธ.ค. 2026)
// - shop: ลูกค้าจอง/เลื่อน/ยกเลิกเองจากเว็บ → เจ้าของร้าน/ผู้จัดการเห็นทุกรายการ, ช่างเห็นเฉพาะของตัวเองและนัดไม่ระบุช่าง · อ่านแล้วแยกรายคน
// - customer: ร้านยืนยัน/แก้/ยกเลิกนัด → ลูกค้าเห็นในหน้าบัญชี (ไม่มีรหัส LINE ของลูกค้า จึงส่ง LINE ให้ลูกค้าไม่ได้)
// data เก็บข้อมูล ณ ตอนนั้น ไม่เก็บประโยค: หน้าเว็บเป็นคนเรียงคำ (เว็บลูกค้ามีสองภาษา)
import { query } from '../db/pool.js';
import { linePush } from './line.js';
import { SERVICES_SQL } from './appointment-services.js';

/** ภาพของนัดตอนนี้ (เรียกก่อนแก้ เพื่อเทียบว่าเปลี่ยนอะไร) */
export async function bookingSnapshot(db, appointmentId) {
  const { rows: [a] } = await db.query(
    `SELECT a.appointment_id, a.customer_id, c.customer_name, a.staff_id, st.staff_name, to_char(a.appointment_time, 'YYYY-MM-DD HH24:MI') AS time,
            sv.service_name, ${SERVICES_SQL}
       FROM appointments a JOIN customers c USING (customer_id) LEFT JOIN staff st ON st.staff_id = a.staff_id LEFT JOIN services sv ON sv.service_id = a.service_id
      WHERE a.appointment_id=$1`, [appointmentId]);
  return { ...a, services: a.services.length ? a.services : [a.service_name].filter(Boolean) };
}

/** บันทึกแจ้งเตือน (ใน transaction เดียวกับการแก้นัด) — before = ภาพของนัดก่อนแก้ */
export async function noticeBooking(db, { audience, kind, appointmentId, before = null }) {
  const now = await bookingSnapshot(db, appointmentId);
  const data = { time: now.time, services: now.services, staff_name: now.staff_name };
  if (before && before.time !== now.time) data.old_time = before.time;
  if (before && before.staff_id !== now.staff_id) data.old_staff_name = before.staff_name;
  // นัดไม่ระบุช่าง = ทุกคนควรเห็น; เปลี่ยนช่าง = บอกทั้งคนเดิมและคนใหม่
  const staffIds = now.staff_id == null ? [] : [...new Set([now.staff_id, before?.staff_id].filter((x) => x != null))];
  await db.query('INSERT INTO notifications (audience, kind, appointment_id, customer_id, staff_ids, data) VALUES ($1,$2,$3,$4,$5,$6)',
    [audience, kind, appointmentId, now.customer_id, staffIds, JSON.stringify(data)]);
  return { kind, customer_name: now.customer_name, staff_ids: staffIds, ...data };
}

const HEAD = { BOOKING_NEW: '📅 จองใหม่', BOOKING_MOVED: '🔁 ลูกค้าเลื่อนนัด', BOOKING_CANCELLED: '❌ ลูกค้ายกเลิกนัด' };
export const lineText = (x) => [
  `${HEAD[x.kind]}: ${x.customer_name}`,
  x.old_time ? `${x.old_time} → ${x.time}` : x.time,
  [x.services.join(', '), `ช่าง ${x.staff_name || 'ไม่ระบุ'}`].filter(Boolean).join(' · '),
].join('\n');

/** ส่ง LINE ถึงเจ้าของร้านและช่างของนัด (เฉพาะคนที่ใส่ LINE ไว้) — เรียกหลัง COMMIT เท่านั้น ส่งไม่ได้ไม่ทำให้การจองล้ม */
export async function dispatchBookingNotice(notice) {
  try {
    const { rows } = await query(
      `SELECT DISTINCT line_user_id FROM staff WHERE is_active AND line_user_id IS NOT NULL AND (role_id = 1 OR staff_id = ANY($1))`, [notice.staff_ids]);
    await linePush(rows.map((r) => r.line_user_id), lineText(notice));
  } catch (e) {
    console.warn('[notices] dispatch failed', e.message);
  }
}

const VISIBLE = `n.audience = 'shop' AND n.created_at > NOW() - INTERVAL '30 days' AND ($2 OR cardinality(n.staff_ids) = 0 OR $1 = ANY(n.staff_ids))`;

export async function shopNotices(db, { staffId, seesAll, unreadOnly }) {
  const { rows } = await db.query(
    `SELECT n.notification_id, n.kind, n.appointment_id, n.customer_id, c.customer_name, n.data, n.created_at, (r.staff_id IS NOT NULL) AS is_read
       FROM notifications n LEFT JOIN customers c USING (customer_id)
       LEFT JOIN notification_reads r ON r.notification_id = n.notification_id AND r.staff_id = $1
      WHERE ${VISIBLE} AND (NOT $3 OR r.staff_id IS NULL) ORDER BY n.notification_id DESC LIMIT 100`, [staffId, seesAll, unreadOnly]);
  return rows;
}
export async function readShopNotices(db, { staffId, seesAll, upTo = null }) {
  await db.query(`INSERT INTO notification_reads (notification_id, staff_id) SELECT n.notification_id, $1 FROM notifications n WHERE ${VISIBLE} AND ($3::int IS NULL OR n.notification_id <= $3) ON CONFLICT DO NOTHING`, [staffId, seesAll, upTo]);
}
export async function customerNotices(db, customerId) {
  const { rows } = await db.query(
    `SELECT notification_id, kind, appointment_id, data, created_at, (read_at IS NOT NULL) AS is_read FROM notifications
      WHERE audience='customer' AND customer_id=$1 AND created_at > NOW() - INTERVAL '60 days' ORDER BY notification_id DESC LIMIT 30`, [customerId]);
  return rows;
}
export const readCustomerNotices = (db, customerId, upTo = null) => db.query(`UPDATE notifications SET read_at=NOW() WHERE audience='customer' AND customer_id=$1 AND read_at IS NULL AND ($2::int IS NULL OR notification_id <= $2)`, [customerId, upTo]);
