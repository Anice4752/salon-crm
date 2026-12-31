// กันจองทับเวลา (เจ้าของร้านเลือก 8 ธ.ค. 2026: กันต่อช่าง)
// - นัดหนึ่งกินเวลาช่าง = ผลรวม duration_minutes ของทุกบริการในนัด (ไม่มี → 60 นาที)
// - ช่างหนึ่งคนรับได้ทีละนัด
// - นัด "ไม่ระบุช่าง" ต้องมีช่างว่างให้ 1 คน และกันช่างว่างไว้ 1 คนจนกว่าร้านจะใส่ช่างให้
// นัดที่นับ: PENDING / CONFIRMED / IN_SERVICE (ยกเลิกหรือเสร็จแล้วไม่นับ)
import { conflict } from './errors.js';
import { listStylists } from './stylists.js';

export const ACTIVE = `('PENDING','CONFIRMED','IN_SERVICE')`;

/** เวลาสิ้นสุดของนัด a (SQL expression) */
export const END_SQL = `a.appointment_time + make_interval(mins => COALESCE(
    (SELECT sum(COALESCE(sv.duration_minutes, 60)) FROM appointment_services x JOIN services sv USING (service_id) WHERE x.appointment_id = a.appointment_id),
    (SELECT COALESCE(sv.duration_minutes, 60) FROM services sv WHERE sv.service_id = a.service_id),
    60)::int)`;

/** เวลาที่คาดว่าโต๊ะที่เปิดอยู่ (s) จะเสร็จ: ตามบริการในบิล แต่ไม่เร็วกว่าอีก 60 นาทีจากตอนนี้ */
export const SESSION_END_SQL = `GREATEST(
    s.opened_at + make_interval(mins => COALESCE(
      (SELECT sum(COALESCE(sv.duration_minutes, 60)) FROM order_details od JOIN services sv USING (service_id)
        WHERE od.order_id = s.order_id AND od.service_id IS NOT NULL), 60)::int),
    LOCALTIMESTAMP + INTERVAL '60 minutes')`;
/** ช่างที่กำลังทำลูกค้าอยู่ที่โต๊ะ (รวม walk-in ที่ไม่มีนัด): ถ้ามาจากนัด ไม่ว่างถึงจบเวลานัดด้วย */
const WORKING_END_SQL = `GREATEST(${SESSION_END_SQL}, (SELECT ${END_SQL} FROM appointments a WHERE a.appointment_id = s.appointment_id))`;
const WORKING = `s.status = 'OPEN' AND s.table_number IS NOT NULL AND s.staff_id IS NOT NULL`;
/** นัดที่เปิดโต๊ะแล้ว: นับจากโต๊ะแทน (ช่างจริงอาจไม่ใช่คนที่จองไว้ และนัดไม่ระบุช่างจะได้ไม่กันสองคน) */
const NOT_SEATED = `NOT EXISTS (SELECT 1 FROM service_sessions os WHERE os.appointment_id = a.appointment_id AND os.status = 'OPEN' AND os.staff_id IS NOT NULL)`;

/** เวลารวมของบริการที่เลือก (นาที) */
export async function bookingMinutes(db, serviceIds) {
  const ids = (serviceIds || []).filter((x) => x != null);
  if (!ids.length) return 60;
  const { rows: [r] } = await db.query(
    'SELECT COALESCE(sum(COALESCE(duration_minutes, 60)), 60)::int AS m FROM services WHERE service_id = ANY($1)', [ids]);
  return r.m;
}

/** ให้การจอง/ย้ายนัดทำทีละรายการ กันสองคนกดจองช่วงเดียวกันพร้อมกัน (ล็อกถึงจบ transaction) */
export async function lockBookings(db) {
  await db.query(`SELECT pg_advisory_xact_lock(hashtext('salon.appointments'))`);
}

/**
 * ตรวจว่าจองได้ไหม ไม่ได้ → 409 STYLIST_BUSY / FULLY_BOOKED
 * start = เวลาเริ่ม (string แบบเดียวกับที่บันทึกลง appointments.appointment_time)
 * withSessions = นับช่างที่กำลังทำ walk-in ด้วย (ลูกค้าจองเองจากเว็บ) — พนักงานลงนัดเองได้ แค่เตือน (stylistSessionWarning)
 */
export async function assertBookable(db, { start, minutes, staffId = null, excludeId = null, customerId = null, withSessions = false }) {
  if (customerId != null) {
    // ลูกค้าคนเดียวมีนัดซ้อนช่วงเวลากันไม่ได้ (นัดติดกันได้)
    const { rows: mine } = await db.query(
      `SELECT 1 FROM appointments a
        WHERE a.customer_id = $3 AND a.status IN ${ACTIVE} AND a.appointment_id IS DISTINCT FROM $4
          AND a.appointment_time < $1::timestamp + make_interval(mins => $2::int)
          AND a.appointment_time > $1::timestamp - INTERVAL '1 day'
          AND ${END_SQL} > $1::timestamp
        LIMIT 1`,
      [start, minutes, customerId, excludeId]);
    if (mine.length) throw conflict('คุณมีนัดช่วงเวลานี้อยู่แล้ว', 'DUPLICATE_APPOINTMENT');
  }
  const stylists = await listStylists(db);
  const ids = new Set(stylists.map((s) => s.staff_id));
  const { rows } = await db.query(
    `SELECT a.staff_id FROM appointments a
      WHERE a.status IN ${ACTIVE} AND a.appointment_id IS DISTINCT FROM $3
        AND a.appointment_time < $1::timestamp + make_interval(mins => $2::int)
        AND a.appointment_time > $1::timestamp - INTERVAL '1 day'
        AND ${END_SQL} > $1::timestamp
        ${withSessions ? `AND ${NOT_SEATED}
     UNION ALL
     SELECT s.staff_id FROM service_sessions s
      WHERE ${WORKING} AND ($3::int IS NULL OR s.appointment_id IS DISTINCT FROM $3)
        AND s.opened_at < $1::timestamp + make_interval(mins => $2::int) AND ${WORKING_END_SQL} > $1::timestamp` : ''}`,
    [start, minutes, excludeId]);
  const busy = new Set(rows.filter((r) => r.staff_id != null).map((r) => r.staff_id));
  const unassigned = rows.filter((r) => r.staff_id == null).length;
  const free = stylists.filter((s) => !busy.has(s.staff_id)).length;
  if (staffId != null) {
    // รวม Manager ที่พนักงานลงคิวให้ (ไม่อยู่ในรายชื่อช่างบนเว็บลูกค้า แต่รับซ้อนไม่ได้เหมือนกัน)
    if (busy.has(staffId)) {
      const { rows: [s] } = await db.query('SELECT staff_name FROM staff WHERE staff_id=$1', [staffId]);
      throw conflict(`${s.staff_name} ไม่ว่างช่วงเวลานี้ กรุณาเลือกเวลาอื่นหรือช่างคนอื่น`, 'STYLIST_BUSY');
    }
    if (ids.has(staffId) && free - 1 < unassigned) throw conflict('ช่วงเวลานี้คิวเต็ม กรุณาเลือกเวลาอื่น', 'FULLY_BOOKED');
  } else if (free - unassigned < 1) {
    throw conflict('ช่วงเวลานี้คิวเต็ม กรุณาเลือกเวลาอื่น', 'FULLY_BOOKED');
  }
}

/** พนักงานลงนัดให้ช่างที่กำลังทำลูกค้าอยู่ → ข้อความเตือน (ไม่ห้าม: หน้าร้านรู้เองว่าจะเสร็จเมื่อไร); ว่าง → null */
export async function stylistSessionWarning(db, { start, minutes, staffId, excludeId = null }) {
  if (staffId == null) return null;
  const { rows: [s] } = await db.query(
    `SELECT s.table_number, st.staff_name FROM service_sessions s JOIN staff st USING (staff_id)
      WHERE ${WORKING} AND s.staff_id = $3 AND ($4::int IS NULL OR s.appointment_id IS DISTINCT FROM $4)
        AND s.opened_at < $1::timestamp + make_interval(mins => $2::int) AND ${WORKING_END_SQL} > $1::timestamp LIMIT 1`,
    [start, minutes, staffId, excludeId]);
  return s ? `${s.staff_name} กำลังทำลูกค้าอยู่ที่โต๊ะ ${s.table_number} อาจไม่เสร็จทันเวลานัด` : null;
}

/** ช่วงเวลาที่ไม่ว่างของวัน (เวลาไทย) สำหรับหน้าเว็บลูกค้า — ไม่มีข้อมูลลูกค้า; staff_id null = นัดไม่ระบุช่าง */
export async function busyOnDate(db, date) {
  const stylists = await listStylists(db);
  const ids = new Set(stylists.map((s) => s.staff_id));
  const { rows } = await db.query(
    `SELECT a.staff_id, to_char(a.appointment_time, 'HH24:MI') AS start, to_char(${END_SQL}, 'HH24:MI') AS "end"
       FROM appointments a
      WHERE a.status IN ${ACTIVE} AND a.appointment_time >= $1::date AND a.appointment_time < $1::date + 1 AND ${NOT_SEATED}
      ORDER BY a.appointment_time, a.appointment_id`, [date]);
  const { rows: working } = await db.query(
    `SELECT s.staff_id, to_char(GREATEST(s.opened_at, $1::date::timestamp), 'HH24:MI') AS start,
            to_char(LEAST(${WORKING_END_SQL}, $1::date + INTERVAL '23 hours 59 minutes'), 'HH24:MI') AS "end"
       FROM service_sessions s WHERE ${WORKING} AND $1::date = CURRENT_DATE ORDER BY s.opened_at`, [date]);
  rows.push(...working);
  return rows.filter((r) => r.staff_id == null || ids.has(r.staff_id));
}
