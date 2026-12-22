// ผูก Session กับคิวที่ลูกค้าจองไว้ เพื่อให้ช่างเห็นบริการที่ลูกค้าเลือกตอนจอง (ไม่ตัดสต๊อก ช่างยังต้องยืนยัน Preset เอง)
import { badRequest, notFound } from './errors.js';

/** เริ่มบริการ: นัดเป็น IN_SERVICE และใช้โต๊ะที่ลูกค้านั่งจริง (ถ้าส่งมา) */
async function seat(db, appointmentId, tableNumber) {
  await db.query(
    `UPDATE appointments SET status='IN_SERVICE', table_number=COALESCE($2, table_number) WHERE appointment_id=$1`,
    [appointmentId, tableNumber]);
}

/** (นัดที่กด "ไม่มาตามนัด" ไปแล้วแต่ลูกค้ามาทีหลังในวันเดียวกัน ก็นับ — ใช้เมื่อไม่มีคิวอื่น) คิววันนี้ (เวลาไทย) ที่ยังไม่เริ่มของลูกค้า เอาคิวเวลาเช้าสุด → เปลี่ยนเป็น IN_SERVICE แล้วคืน appointment_id (ไม่มีคืน null) */
export async function linkTodaysAppointment(db, customerId, tableNumber = null) {
  const { rows: [a] } = await db.query(
    `SELECT appointment_id FROM appointments
      WHERE customer_id=$1 AND appointment_time::date = CURRENT_DATE AND status IN ('PENDING','CONFIRMED','NO_SHOW')
      ORDER BY (status = 'NO_SHOW'), appointment_time, appointment_id
      LIMIT 1
      FOR UPDATE`, [customerId]);
  if (!a) return null;
  await seat(db, a.appointment_id, tableNumber);
  return a.appointment_id;
}

/** ยกเลิก Session แล้ว คิวที่ผูกไว้กลับเป็น CONFIRMED (ไม่ให้คิวของลูกค้าหายไป) */
export async function releaseAppointment(db, appointmentId) {
  if (appointmentId == null) return;
  await db.query(`UPDATE appointments SET status='CONFIRMED' WHERE appointment_id=$1 AND status='IN_SERVICE'`, [appointmentId]);
}

/**
 * "เริ่มบริการ" จากหน้าคิวนัด (ส่ง appointment_id มาเอง): ต้องเป็นคิววันนี้ (เวลาไทย) ของลูกค้าคนนี้ที่ยังไม่เริ่ม
 * ผ่าน → เปลี่ยนเป็น IN_SERVICE แล้วคืน appointment_id; ไม่ผ่าน → 400/404 พร้อมเหตุผล
 */
export async function claimAppointment(db, appointmentId, customerId, tableNumber = null) {
  const { rows: [a] } = await db.query(
    `SELECT appointment_id, customer_id, status, appointment_time::date = CURRENT_DATE AS is_today
       FROM appointments WHERE appointment_id=$1 FOR UPDATE`, [appointmentId]);
  if (!a) throw notFound('ไม่พบคิวนัดนี้');
  if (a.customer_id !== Number(customerId)) throw badRequest('คิวนัดนี้เป็นของลูกค้าคนอื่น');
  if (!['PENDING', 'CONFIRMED', 'NO_SHOW'].includes(a.status)) throw badRequest('คิวนัดนี้เริ่มบริการ เสร็จ หรือยกเลิกไปแล้ว');
  if (!a.is_today) throw badRequest('เริ่มบริการได้เฉพาะคิวของวันนี้');
  await seat(db, a.appointment_id, tableNumber);
  return a.appointment_id;
}
