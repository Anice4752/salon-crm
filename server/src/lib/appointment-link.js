// ผูก Session กับคิวที่ลูกค้าจองไว้ เพื่อให้ช่างเห็นบริการที่ลูกค้าเลือกตอนจอง (ไม่ตัดสต๊อก ช่างยังต้องยืนยัน Preset เอง)
import { badRequest, notFound } from './errors.js';
import { bookingMinutes, lockBookings } from './availability.js';
import { busyTables } from './tables.js';

/** เริ่มบริการ: นัดเป็น IN_SERVICE และใช้โต๊ะที่ลูกค้านั่งจริง (ถ้าส่งมา) */
async function seat(db, appointmentId, tableNumber) {
  await db.query(
    `UPDATE appointments SET status='IN_SERVICE', table_number=COALESCE($2, table_number) WHERE appointment_id=$1`,
    [appointmentId, tableNumber]);
}

/** (นัดที่กด "ไม่มาตามนัด" ไปแล้วแต่ลูกค้ามาทีหลังในวันเดียวกัน ก็นับ — ใช้เมื่อไม่มีคิวอื่น) คิววันนี้ (เวลาไทย) ที่ยังไม่เริ่มของลูกค้าและจะถึงเวลาภายใน 2 ชม. (นัดที่ไกลกว่านั้น = ลูกค้ามาเรื่องอื่น นัดต้องอยู่ต่อ) เอาคิวเวลาเช้าสุด → เปลี่ยนเป็น IN_SERVICE แล้วคืน appointment_id (ไม่มีคืน null) */
export async function linkTodaysAppointment(db, customerId, tableNumber = null) {
  const { rows: [a] } = await db.query(
    `SELECT appointment_id FROM appointments
      WHERE customer_id=$1 AND appointment_time::date = CURRENT_DATE AND status IN ('PENDING','CONFIRMED','NO_SHOW')
        AND appointment_time <= LOCALTIMESTAMP + INTERVAL '2 hours'
      ORDER BY (status = 'NO_SHOW'), appointment_time, appointment_id
      LIMIT 1
      FOR UPDATE`, [customerId]);
  if (!a) return null;
  await seat(db, a.appointment_id, tableNumber);
  return a.appointment_id;
}

/** เปิดโต๊ะโดยไม่ได้ผูกกับนัด แต่ลูกค้ามีนัดวันนี้ทีหลัง → ข้อความบอกพนักงาน; ไม่มี → null */
export async function laterAppointmentNotice(db, customerId) {
  const { rows: [a] } = await db.query(
    `SELECT to_char(appointment_time, 'HH24:MI') AS time FROM appointments
      WHERE customer_id=$1 AND status IN ('PENDING','CONFIRMED') AND appointment_time::date = CURRENT_DATE AND appointment_time > LOCALTIMESTAMP
      ORDER BY appointment_time LIMIT 1`, [customerId]);
  return a ? `ลูกค้ามีนัดวันนี้เวลา ${a.time} นัดนี้ยังอยู่ในคิว ถ้ามาตามนัดนี้ ให้ยกเลิก Session แล้วเปิดจากคิวนัดหมาย` : null;
}

/** ลูกค้านั่งโต๊ะนี้จริง: ย้ายนัดมาที่โต๊ะนี้ แล้วคืนโต๊ะที่จองไว้เดิม (null = ยังไม่จัดโต๊ะ) */
export async function moveToTable(db, appointmentId, tableNumber) {
  const { rows: [a] } = await db.query('SELECT table_number FROM appointments WHERE appointment_id=$1 FOR UPDATE', [appointmentId]);
  await db.query('UPDATE appointments SET table_number=$2 WHERE appointment_id=$1', [appointmentId, tableNumber]);
  return a.table_number;
}

/**
 * ยกเลิก Session แล้ว คิวที่ผูกไว้กลับเป็น CONFIRMED (ไม่ให้คิวของลูกค้าหายไป) ที่โต๊ะที่จองไว้เดิม
 * bookedTable: undefined = ไม่รู้ (Session ที่เปิดก่อน 30 ธ.ค. 2026) คงโต๊ะไว้; โต๊ะเดิมถูกคนอื่นจองไปแล้ว = กลับไปยังไม่จัดโต๊ะ
 */
export async function releaseAppointment(db, appointmentId, bookedTable) {
  if (appointmentId == null) return;
  await lockBookings(db);
  const { rows: [a] } = await db.query(
    `UPDATE appointments SET status='CONFIRMED' WHERE appointment_id=$1 AND status='IN_SERVICE'
     RETURNING service_id, to_char(appointment_time, 'YYYY-MM-DD HH24:MI:SS') AS start`, [appointmentId]);
  if (!a || bookedTable === undefined) return;
  let table = bookedTable;
  if (table) {
    const { rows } = await db.query('SELECT service_id FROM appointment_services WHERE appointment_id=$1', [appointmentId]);
    const minutes = await bookingMinutes(db, rows.length ? rows.map((r) => r.service_id) : [a.service_id]);
    if ((await busyTables(db, { start: a.start, minutes, tableNumbers: [table], excludeId: appointmentId })).has(table)) table = null;
  }
  await db.query('UPDATE appointments SET table_number=$2 WHERE appointment_id=$1', [appointmentId, table]);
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
