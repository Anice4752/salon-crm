// นัดหนึ่งมีได้หลายบริการ (ตาราง appointment_services) — appointments.service_id เก็บบริการแรกไว้ใช้ตอนเปิดโต๊ะ

/** บันทึกบริการของนัด (ลำดับไม่ซ้ำ) */
export async function saveAppointmentServices(db, appointmentId, serviceIds) {
  const ids = [...new Set(serviceIds)];
  if (!ids.length) return;
  await db.query(
    `INSERT INTO appointment_services (appointment_id, service_id)
     SELECT $1, unnest($2::int[]) ON CONFLICT DO NOTHING`, [appointmentId, ids]);
}

/** นิพจน์ SELECT (alias a = appointments) → services: ชื่อบริการเป็น array, บริการแรกก่อน */
export const SERVICES_SQL = `COALESCE((
    SELECT json_agg(sx.service_name ORDER BY (sx.service_id = a.service_id) DESC, sx.service_id)
      FROM appointment_services ax JOIN services sx USING (service_id)
     WHERE ax.appointment_id = a.appointment_id), '[]'::json) AS services`;
