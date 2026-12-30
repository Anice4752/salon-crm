// จองโต๊ะ (spec 2026-12-08 redesign ส่วนที่ 2)
// - โต๊ะรับบริการหมวดใดได้ตั้งที่ salon_tables.category_ids (NULL = ทุกหมวด); นัดหนึ่งต้องได้โต๊ะที่รับครบทุกหมวดในนัด
// - โต๊ะไม่ว่าง = มีนัด PENDING/CONFIRMED/IN_SERVICE ที่ใช้โต๊ะนั้นซ้อนช่วงเวลา (ติดกันได้)
//   + เฉพาะการจองวันนี้: Session ที่เปิดอยู่ (ถือว่าไม่ว่างถึง max(เปิด + เวลาบริการใน Session, ตอนนี้ + 60 นาที)) และธง is_reserved
// ทุกฟังก์ชันรับ db (pool หรือ client ใน transaction); ผู้เรียกต้องถือ lockBookings ก่อนบันทึก
import { conflict, HttpError } from './errors.js';
import { ACTIVE, END_SQL } from './availability.js';

const SESSION_END_SQL = `GREATEST(
    s.opened_at + make_interval(mins => COALESCE(
      (SELECT sum(COALESCE(sv.duration_minutes, 60)) FROM order_details od JOIN services sv USING (service_id)
        WHERE od.order_id = s.order_id AND od.service_id IS NOT NULL), 60)::int),
    LOCALTIMESTAMP + INTERVAL '60 minutes')`;

/** โต๊ะที่เปิดใช้และรับบริการทุกหมวดใน serviceIds (เรียงตามเลขโต๊ะ) */
export async function compatibleTables(db, serviceIds) {
  const { rows } = await db.query(
    `SELECT t.table_number, t.display_name FROM salon_tables t
      WHERE t.is_active AND (t.category_ids IS NULL OR t.category_ids @> (
        SELECT COALESCE(array_agg(DISTINCT s.category_id) FILTER (WHERE s.category_id IS NOT NULL), '{}')::int[]
          FROM services s WHERE s.service_id = ANY($1)))
      ORDER BY t.table_number`, [serviceIds]);
  return rows;
}

/** เลขโต๊ะใน tableNumbers ที่ไม่ว่างช่วง [start, start + minutes) */
export async function busyTables(db, { start, minutes, tableNumbers, excludeId = null }) {
  if (!tableNumbers.length) return new Set();
  const { rows } = await db.query(
    `SELECT a.table_number FROM appointments a
      WHERE a.table_number = ANY($3) AND a.status IN ${ACTIVE} AND a.appointment_id IS DISTINCT FROM $4
        AND a.appointment_time < $1::timestamp + make_interval(mins => $2::int)
        AND a.appointment_time > $1::timestamp - INTERVAL '1 day'
        AND ${END_SQL} > $1::timestamp
     UNION
     SELECT s.table_number FROM service_sessions s
      WHERE s.status = 'OPEN' AND s.table_number = ANY($3) AND $1::timestamp::date = CURRENT_DATE
        AND ($4::int IS NULL OR s.appointment_id IS DISTINCT FROM $4)
        AND $1::timestamp + make_interval(mins => $2::int) > s.opened_at
        AND $1::timestamp < ${SESSION_END_SQL}
     UNION
     SELECT t.table_number FROM salon_tables t
      WHERE t.table_number = ANY($3) AND t.is_reserved AND $1::timestamp::date = CURRENT_DATE`,
    [start, minutes, tableNumbers, excludeId]);
  return new Set(rows.map((r) => r.table_number));
}

/** โต๊ะที่เข้ากันได้ พร้อมสถานะว่าง — ส่งเฉพาะข้อมูลโต๊ะ ไม่มีข้อมูลลูกค้า/นัด */
export async function tableOptions(db, { start, minutes, serviceIds, excludeId = null }) {
  const tables = await compatibleTables(db, serviceIds);
  const busy = await busyTables(db, { start, minutes, tableNumbers: tables.map((t) => t.table_number), excludeId });
  return tables.map((t) => ({ table_number: t.table_number, display_name: t.display_name, available: !busy.has(t.table_number) }));
}

/** เลือกโต๊ะจากรายการ: ไม่มีโต๊ะเข้ากันได้ → null, เต็มหมด → 'FULL', ไม่งั้นโต๊ะว่างตัวแรก */
export function chooseTable(options) {
  if (!options.length) return null;
  const free = options.find((t) => t.available);
  return free ? free.table_number : 'FULL';
}

/** ร้านเลือกโต๊ะให้: null = ไม่มีโต๊ะที่รับครบทุกบริการ (ร้านจัดเอง); เต็ม → 409 NO_TABLE */
export async function pickTable(db, { start, minutes, serviceIds, excludeId = null }) {
  const choice = chooseTable(await tableOptions(db, { start, minutes, serviceIds, excludeId }));
  if (choice === 'FULL') throw conflict('ช่วงเวลานี้โต๊ะเต็ม กรุณาเลือกเวลาอื่น', 'NO_TABLE');
  return choice;
}

/** โต๊ะนี้ต้องว่างช่วงเวลานี้ — ไม่ว่าง → 409 TABLE_TAKEN */
export async function assertTableFree(db, { tableNumber, start, minutes, excludeId = null }) {
  const busy = await busyTables(db, { start, minutes, tableNumbers: [tableNumber], excludeId });
  if (busy.has(tableNumber)) throw conflict('โต๊ะนี้ไม่ว่างช่วงเวลานี้ กรุณาเลือกโต๊ะอื่น', 'TABLE_TAKEN');
}

/** โต๊ะของนัดจากฝั่งลูกค้า: manual = โต๊ะที่เลือก (ต้องรับบริการและว่าง), auto = ร้านเลือกให้ */
export async function resolveTable(db, { mode = 'auto', tableNumber = null, start, minutes, serviceIds, excludeId = null }) {
  if (mode !== 'manual') return pickTable(db, { start, minutes, serviceIds, excludeId });
  if (!tableNumber) throw new HttpError(400, 'กรุณาเลือกโต๊ะ', 'BAD_REQUEST');
  const compatible = await compatibleTables(db, serviceIds);
  if (!compatible.some((t) => t.table_number === tableNumber)) throw new HttpError(400, 'โต๊ะนี้ไม่รับบริการที่เลือก', 'TABLE_INCOMPATIBLE');
  await db.query('SELECT 1 FROM salon_tables WHERE table_number = $1 FOR UPDATE', [tableNumber]);
  await assertTableFree(db, { tableNumber, start, minutes, excludeId });
  return tableNumber;
}

/** โต๊ะนี้รับบริการทุกหมวดใน serviceIds หรือไม่ (โต๊ะที่ปิดอยู่ = ไม่รับ) */
export async function tableIsCompatible(db, tableNumber, serviceIds) {
  return (await compatibleTables(db, serviceIds)).some((t) => t.table_number === tableNumber);
}

/** เวลา HH:MM ของ timestamp (เวลาไทย) */
const HHMM_SQL = (col) => `to_char(${col}, 'HH24:MI')`;

/**
 * คำเตือนตอนเปิดโต๊ะ: โต๊ะนี้มีนัดของลูกค้าคนอื่นที่กำลังอยู่ในช่วงนัด หรือจะเริ่มภายใน 60 นาที → ข้อความ; ไม่มี → null
 * ไม่บล็อกการเปิดโต๊ะ (walk-in ยังเปิดได้)
 */
export async function sessionTableWarning(db, { tableNumber, customerId }) {
  const { rows: [a] } = await db.query(
    `SELECT c.customer_name, ${HHMM_SQL('a.appointment_time')} AS time FROM appointments a JOIN customers c USING (customer_id)
      WHERE a.table_number = $1 AND a.customer_id <> $2 AND a.status IN ('PENDING','CONFIRMED')
        AND a.appointment_time < LOCALTIMESTAMP + INTERVAL '60 minutes' AND ${END_SQL} > LOCALTIMESTAMP
      ORDER BY a.appointment_time LIMIT 1`, [tableNumber, customerId]);
  return a ? `โต๊ะ ${tableNumber} มีนัดของ ${a.customer_name} เวลา ${a.time}` : null;
}

/**
 * นัดถัดไปวันนี้ของแต่ละโต๊ะ (ยังไม่เริ่มหรือกำลังอยู่ในช่วงนัด) → Map(table_number → { appointment_id, time, customer_name, due })
 * due = อยู่ในช่วงนัดหรือจะเริ่มภายใน 60 นาที → โต๊ะขึ้นสถานะ "จอง" (เกณฑ์เดียวกับ sessionTableWarning)
 */
export async function nextAppointmentsToday(db) {
  const { rows } = await db.query(
    `SELECT DISTINCT ON (a.table_number) a.table_number, a.appointment_id, ${HHMM_SQL('a.appointment_time')} AS time, c.customer_name,
            a.appointment_time < LOCALTIMESTAMP + INTERVAL '60 minutes' AS due
       FROM appointments a JOIN customers c USING (customer_id)
      WHERE a.table_number IS NOT NULL AND a.status IN ('PENDING','CONFIRMED')
        AND a.appointment_time::date = CURRENT_DATE AND ${END_SQL} > LOCALTIMESTAMP
      ORDER BY a.table_number, a.appointment_time, a.appointment_id`);
  return new Map(rows.map(({ table_number, ...r }) => [table_number, r]));
}

/** นาทีที่เลยเวลานัด a (ติดลบ = ยังไม่ถึงเวลา) เฉพาะนัดที่ยังรอลูกค้าอยู่ ถึงวันนี้; นอกนั้น NULL */
export const LATE_SQL = `CASE WHEN a.status IN ('PENDING','CONFIRMED') AND a.appointment_time::date <= CURRENT_DATE
    THEN FLOOR(EXTRACT(EPOCH FROM LOCALTIMESTAMP - a.appointment_time) / 60)::int END`;

/** นัดวันนี้ของแต่ละโต๊ะที่ลูกค้าสายตั้งแต่ 15 นาที (สายสุดก่อน) — อยู่จนกว่าพนักงานจะจัดการ หรือระบบปิดนัดเอง → Map(table_number → นัด) */
export async function lateAppointmentsToday(db) {
  const { rows } = await db.query(
    `SELECT DISTINCT ON (a.table_number) a.table_number, a.appointment_id, ${HHMM_SQL('a.appointment_time')} AS time, c.customer_name, ${LATE_SQL} AS late_minutes
       FROM appointments a JOIN customers c USING (customer_id)
      WHERE a.table_number IS NOT NULL AND a.status IN ('PENDING','CONFIRMED')
        AND a.appointment_time::date = CURRENT_DATE AND a.appointment_time <= LOCALTIMESTAMP - INTERVAL '15 minutes'
      ORDER BY a.table_number, a.appointment_time, a.appointment_id`);
  return new Map(rows.map(({ table_number, ...r }) => [table_number, r]));
}

/** เลยช่วงนัดแล้ว: จบเวลาบริการ และเลยเวลานัดอย่างน้อย 60 นาที (บริการสั้นยังมีเวลาให้พนักงานเลือก รอต่อ/เลื่อน) */
export const SLOT_OVER_SQL = `GREATEST(${END_SQL}, a.appointment_time + INTERVAL '60 minutes') < LOCALTIMESTAMP`;

/**
 * ปิดนัดที่เลยช่วงนัดแล้วแต่พนักงานลืมกด (30 ธ.ค. 2026 เจ้าของร้านสั่ง) → NO_SHOW + audit AUTO_NO_SHOW
 * ลูกค้าอยู่ในร้านตอนถึงเวลานัด (มี Session คร่อมเวลานั้น) ไม่ใช่ "ไม่มา": ยังนั่งอยู่ = รอ, ปิดบิลแล้ว = DONE
 * เรียกก่อนอ่านนัด/โต๊ะ — ไม่ใช้ตัวตั้งเวลา เพราะ Render หลับเมื่อไม่มีคนใช้
 */
export async function closeMissedAppointments(db) {
  await db.query(
    `WITH closed AS (
       UPDATE appointments a SET status = CASE WHEN EXISTS (
           SELECT 1 FROM service_sessions s WHERE s.customer_id = a.customer_id AND s.status = 'COMPLETED' AND s.table_number IS NOT NULL
              AND s.opened_at < ${END_SQL} AND s.closed_at > a.appointment_time) THEN 'DONE' ELSE 'NO_SHOW' END
        WHERE a.status IN ('PENDING','CONFIRMED') AND a.appointment_time < LOCALTIMESTAMP - INTERVAL '60 minutes' AND ${SLOT_OVER_SQL}
          AND NOT EXISTS (SELECT 1 FROM service_sessions s WHERE s.customer_id = a.customer_id AND s.status = 'OPEN' AND s.table_number IS NOT NULL
              AND s.opened_at < ${END_SQL})
       RETURNING a.appointment_id, a.status, a.appointment_time, a.table_number)
     INSERT INTO audit_logs (action, target_type, target_id, new_value)
     SELECT 'AUTO_NO_SHOW', 'appointments', appointment_id, json_build_object('status', status, 'appointment_time', appointment_time, 'table_number', table_number)
       FROM closed WHERE status = 'NO_SHOW'`);
}

/** นัดในอนาคตที่ใช้โต๊ะนี้แต่โต๊ะปิดแล้ว หรือไม่รับบริการของนัดแล้ว (เรียกหลังแก้โต๊ะใน transaction เดียวกัน) */
export async function appointmentsNeedingNewTable(db, tableNumber) {
  const { rows } = await db.query(
    `SELECT a.appointment_id, a.appointment_time, c.customer_name
       FROM appointments a JOIN customers c USING (customer_id) JOIN salon_tables t ON t.table_number = a.table_number
      WHERE a.table_number = $1 AND a.status IN ('PENDING','CONFIRMED') AND a.appointment_time >= LOCALTIMESTAMP
        AND (NOT t.is_active OR (t.category_ids IS NOT NULL AND NOT t.category_ids @> (
          SELECT COALESCE(array_agg(DISTINCT s.category_id) FILTER (WHERE s.category_id IS NOT NULL), '{}')::int[]
            FROM services s
           WHERE s.service_id IN (SELECT x.service_id FROM appointment_services x WHERE x.appointment_id = a.appointment_id)
              OR (s.service_id = a.service_id AND NOT EXISTS (SELECT 1 FROM appointment_services x WHERE x.appointment_id = a.appointment_id)))))
      ORDER BY a.appointment_time`, [tableNumber]);
  return rows;
}
