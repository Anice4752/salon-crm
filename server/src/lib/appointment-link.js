// ผูก Session กับคิวที่ลูกค้าจองไว้ เพื่อให้ช่างเห็นบริการที่ลูกค้าเลือกตอนจอง (ไม่ตัดสต๊อก ช่างยังต้องยืนยัน Preset เอง)

/** คิววันนี้ (เวลาไทย) ที่ยังไม่เริ่มของลูกค้า เอาคิวเวลาเช้าสุด → เปลี่ยนเป็น IN_SERVICE แล้วคืน appointment_id (ไม่มีคืน null) */
export async function linkTodaysAppointment(db, customerId) {
  const { rows: [a] } = await db.query(
    `SELECT appointment_id FROM appointments
      WHERE customer_id=$1 AND appointment_time::date = CURRENT_DATE AND status IN ('PENDING','CONFIRMED')
      ORDER BY appointment_time, appointment_id
      LIMIT 1
      FOR UPDATE`, [customerId]);
  if (!a) return null;
  await db.query(`UPDATE appointments SET status='IN_SERVICE' WHERE appointment_id=$1`, [a.appointment_id]);
  return a.appointment_id;
}

/** ยกเลิก Session แล้ว คิวที่ผูกไว้กลับเป็น CONFIRMED (ไม่ให้คิวของลูกค้าหายไป) */
export async function releaseAppointment(db, appointmentId) {
  if (appointmentId == null) return;
  await db.query(`UPDATE appointments SET status='CONFIRMED' WHERE appointment_id=$1 AND status='IN_SERVICE'`, [appointmentId]);
}
