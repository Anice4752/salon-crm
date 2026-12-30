// Booking module — โต๊ะ, Session บริการ, คิวนัดหมาย (FR-13, FR-14, FR-15, P3, P4)
import { Router } from 'express';
import { z } from 'zod';
import { query, withTransaction } from '../db/pool.js';
import { ah, badRequest, conflict, notFound } from '../lib/errors.js';
import { parse } from '../lib/validate.js';
import { assertWithinHours, localTimestamp } from '../lib/hours.js';
import { LATE_SQL, SLOT_OVER_SQL, assertTableFree, closeMissedAppointments, lateAppointmentsToday, nextAppointmentsToday, sessionTableWarning, tableIsCompatible } from '../lib/tables.js';
import { audit } from '../lib/audit.js';
import { requireStaff } from '../middleware/auth.js';
import { claimAppointment, laterAppointmentNotice, linkTodaysAppointment, moveToTable, releaseAppointment } from '../lib/appointment-link.js';
import { SERVICES_SQL, saveAppointmentServices } from '../lib/appointment-services.js';
import { assertBookable, bookingMinutes, lockBookings } from '../lib/availability.js';
import { todayInBangkok, withBirthday } from '../lib/birthday.js';
import { ALERT_SQL } from '../lib/health-records.js';
import { CORRECTS_SQL } from '../lib/corrections.js';
import { addServiceLine, applyPreset, dispatchAlerts, editServiceFormula, moveStock, refreshOrderTotals, reverseServiceLine } from './stock.service.js';

export const router = Router();

// ---------------- Tables (FR-13) — หน้าเว็บ Poll ทุก 5 วินาที ----------------
router.get('/tables', requireStaff(), ah(async (_req, res) => {
  await closeMissedAppointments({ query });
  const { rows } = await query(
    `SELECT t.table_number, t.display_name, t.is_reserved, t.reserved_note,
            s.session_id, s.opened_at, s.customer_id, s.staff_id, s.order_id,
            c.customer_name, c.phone, c.dob, ${ALERT_SQL('c')} AS allergy_alert,
            st.staff_name,
            FLOOR(EXTRACT(EPOCH FROM (NOW() - s.opened_at)) / 60)::int AS elapsed_minutes
       FROM salon_tables t
       LEFT JOIN service_sessions s ON s.table_number = t.table_number AND s.status = 'OPEN'
       LEFT JOIN customers c ON c.customer_id = s.customer_id
       LEFT JOIN staff st ON st.staff_id = s.staff_id
      WHERE t.is_active
      ORDER BY t.table_number`);
  const today = todayInBangkok();
  const next = await nextAppointmentsToday({ query });
  const late = await lateAppointmentsToday({ query });
  res.json(rows.map(({ dob, ...r }) => ({
    ...withBirthday({ ...r, dob }, today), dob: undefined,
    has_allergy: Boolean(r.allergy_alert),
    // "จอง" มาจากนัดจริงที่ใกล้ถึงเวลา (หายเองเมื่อเปิดโต๊ะ ยกเลิก หรือเลยช่วงนัด) หรือธงจองแบบเก่า
    status: r.session_id ? 'BUSY' : r.is_reserved || next.get(r.table_number)?.due ? 'RESERVED' : 'FREE',
    next_appointment: next.get(r.table_number) || null,
    late_appointment: late.get(r.table_number) || null,
  })));
}));

// ธงจองแบบเก่า (ข้อความอย่างเดียว ไม่มีลูกค้า/เวลา ไม่หมดอายุเอง) — หน้าเว็บจองเป็นนัดจริงผ่าน POST /appointments แล้ว
// คงไว้ให้ยกเลิกธงที่ค้าง และหน้าจอเก่าที่ยังไม่รีเฟรช
router.put('/tables/:no/reserve', requireStaff(), ah(async (req, res) => {
  const d = parse(z.object({ is_reserved: z.boolean(), reserved_note: z.string().trim().max(200).optional().nullable() }), req.body);
  if (d.is_reserved && !d.reserved_note) throw badRequest('ต้องระบุชื่อผู้จอง');
  const t = await withTransaction(async (db) => {
    const { rows: [found] } = await db.query('SELECT 1 FROM salon_tables WHERE table_number=$1 FOR UPDATE', [req.params.no]);
    if (!found) throw notFound('ไม่พบโต๊ะ');
    if (d.is_reserved && (await db.query(`SELECT 1 FROM service_sessions WHERE table_number=$1 AND status='OPEN'`, [req.params.no])).rowCount) throw conflict('โต๊ะนี้กำลังให้บริการอยู่');
    const { rows: [row] } = await db.query(
      'UPDATE salon_tables SET is_reserved=$1, reserved_note=$2 WHERE table_number=$3 RETURNING *',
      [d.is_reserved, d.is_reserved ? d.reserved_note : null, req.params.no]);
    return row;
  });
  res.json(t);
}));

// ---------------- Sessions (FR-14) ----------------
/** เปิดโต๊ะให้ลูกค้า (Session + บิล IN_SERVICE) — d: { table_number, customer_id, staff_id?, appointment_id? } */
export async function openSession(db, d, { staffId: actorId, ip }) {
    const staffId = d.staff_id ?? actorId;
    const { rows: [t] } = await db.query('SELECT * FROM salon_tables WHERE table_number=$1 AND is_active FOR UPDATE', [d.table_number]);
    if (!t) throw notFound('ไม่พบโต๊ะ');
    const busy = await db.query(`SELECT 1 FROM service_sessions WHERE table_number=$1 AND status='OPEN'`, [d.table_number]);
    if (busy.rowCount) throw conflict('โต๊ะนี้กำลังให้บริการอยู่');
    // ล็อกลูกค้า (หลังล็อกโต๊ะ เสมอ — ลำดับเดียวกันทุกคำขอ จึงไม่ deadlock) เพื่อให้เปิดโต๊ะซ้อนของลูกค้าคนเดียวต้องต่อคิวกัน
    // คำขอที่สองจะเห็น Session ของคำขอแรกที่ commit แล้ว
    await db.query('SELECT 1 FROM customers WHERE customer_id=$1 FOR UPDATE', [d.customer_id]);
    // บิลแก้ไข (ไม่มีโต๊ะ) ที่ค้างจ่ายไม่นับ — ลูกค้ายังนั่งโต๊ะใหม่ได้
    const dup = await db.query(`SELECT table_number FROM service_sessions WHERE customer_id=$1 AND status='OPEN' AND table_number IS NOT NULL`, [d.customer_id]);
    if (dup.rowCount) throw conflict(`ลูกค้ามี Session เปิดอยู่ที่โต๊ะ ${dup.rows[0].table_number}`);

    // ส่ง appointment_id มา (กด "เริ่มบริการ" ในหน้าคิวนัด) → ต้องเป็นคิววันนี้ของลูกค้าคนนี้ที่ยังไม่เริ่ม
    // ไม่ได้ส่งมา (เปิดจากหน้าโต๊ะ) → ผูกกับคิวที่ลูกค้าจองไว้วันนี้ให้เอง
    const tableWarning = await sessionTableWarning(db, { tableNumber: d.table_number, customerId: d.customer_id });
    const appointmentId = d.appointment_id
      ? await claimAppointment(db, d.appointment_id, d.customer_id)
      : await linkTodaysAppointment(db, d.customer_id);
    // จำโต๊ะที่จองไว้เดิมใน audit ของการเปิดโต๊ะ: ถ้ายกเลิก Session นัดต้องกลับไปโต๊ะนั้น ไม่ใช่โต๊ะที่เปิดผิด
    const bookedTable = appointmentId ? await moveToTable(db, appointmentId, d.table_number) : null;
    const warning = [tableWarning, appointmentId ? null : await laterAppointmentNotice(db, d.customer_id)].filter(Boolean).join(' · ');
    const { rows: [s] } = await db.query(
      `INSERT INTO service_sessions (table_number, customer_id, staff_id, appointment_id) VALUES ($1,$2,$3,$4) RETURNING *`,
      [d.table_number, d.customer_id, staffId, appointmentId]);
    const { rows: [o] } = await db.query(
      `INSERT INTO orders (customer_id, session_id, total_amount, net_amount, status) VALUES ($1,$2,0,0,'IN_SERVICE') RETURNING order_id`,
      [d.customer_id, s.session_id]);
    await db.query('UPDATE service_sessions SET order_id=$1 WHERE session_id=$2', [o.order_id, s.session_id]);
    await db.query('UPDATE salon_tables SET is_reserved=FALSE, reserved_note=NULL WHERE table_number=$1', [d.table_number]);
    await audit(db, { staffId: actorId, action: 'OPEN_SESSION', targetType: 'service_sessions', targetId: s.session_id, newValue: { ...d, appointment_id: appointmentId, booked_table: bookedTable }, ip });
    return { ...s, order_id: o.order_id, ...(warning ? { warning } : {}) };
}

router.post('/sessions', requireStaff(), ah(async (req, res) => {
  const d = parse(z.object({
    table_number: z.string().min(1),
    customer_id: z.coerce.number().int(),
    staff_id: z.coerce.number().int().optional(),
    appointment_id: z.coerce.number().int().optional().nullable(),
  }), req.body);
  const session = await withTransaction((db) => openSession(db, d, { staffId: req.user.sub, ip: req.ip }));
  res.status(201).json(session);
}));

export async function sessionDetail(sessionId, db = { query }) {
  const { rows: [s] } = await db.query(
    `SELECT s.*, c.customer_name, c.phone, c.allergies, ${ALERT_SQL('c')} AS allergy_alert, c.dob, st.staff_name,
            ap.service_id AS booked_service_id, bs.service_name AS booked_service_name,
            FLOOR(EXTRACT(EPOCH FROM (COALESCE(s.closed_at, NOW()) - s.opened_at)) / 60)::int AS elapsed_minutes,
            o.total_amount, o.discount_amount, o.net_amount, o.status AS order_status, ${CORRECTS_SQL('o')}
       FROM service_sessions s
       JOIN customers c USING (customer_id)
       LEFT JOIN staff st ON st.staff_id = s.staff_id
       LEFT JOIN orders o ON o.order_id = s.order_id
       LEFT JOIN appointments ap ON ap.appointment_id = s.appointment_id
       LEFT JOIN services bs ON bs.service_id = ap.service_id
      WHERE s.session_id=$1`, [sessionId]);
  if (!s) throw notFound('ไม่พบ Session');
  // ทีละคำสั่ง: db อาจเป็น client เดียว (ใน transaction) ซึ่ง pg ไม่ให้ยิง query ซ้อนกัน
  const lines = await db.query(
      `SELECT od.*, sv.service_name, pr.product_name, p.preset_name, st.staff_name
         FROM order_details od
         LEFT JOIN services sv USING (service_id)
         LEFT JOIN products pr USING (product_id)
         LEFT JOIN presets p USING (preset_id)
         LEFT JOIN staff st ON st.staff_id = od.staff_id
        WHERE od.order_id=$1 ORDER BY od.order_detail_id`, [s.order_id]);
  const history = await db.query('SELECT * FROM service_history WHERE session_id=$1 ORDER BY history_id', [sessionId]);
  const formula = await db.query(
      `SELECT h.order_detail_id, u.product_id, pr.product_name, u.quantity_used, u.unit
         FROM service_chemical_usages u
         JOIN service_history h USING (history_id)
         JOIN products pr ON pr.product_id = u.product_id
        WHERE h.session_id=$1 AND h.order_detail_id IS NOT NULL
        ORDER BY u.product_id`, [sessionId]);
  // สูตรที่ใช้จริงของแต่ละรายการบริการ (ให้ช่างเห็นและกดแก้ไขสูตรได้)
  const formulaOf = new Map();
  for (const { order_detail_id: id, ...u } of formula.rows) formulaOf.set(id, [...(formulaOf.get(id) || []), u]);
  lines.rows = lines.rows.map((l) => ({ ...l, formula: formulaOf.get(l.order_detail_id) || [] }));
  return { ...withBirthday(s), has_allergy: Boolean(s.allergy_alert), lines: lines.rows, history: history.rows };
}

router.get('/sessions/:id', requireStaff(), ah(async (req, res) => res.json(await sessionDetail(Number(req.params.id)))));

router.get('/sessions', requireStaff(), ah(async (req, res) => {
  const status = req.query.status || 'OPEN';
  const { rows } = await query(
    `SELECT s.*, c.customer_name, st.staff_name FROM service_sessions s
       JOIN customers c USING (customer_id) LEFT JOIN staff st ON st.staff_id = s.staff_id
      WHERE s.status=$1 ORDER BY s.opened_at DESC LIMIT 100`, [status]);
  res.json(rows);
}));

// ⭐ เลือก Preset → ตัดสต๊อกอัตโนมัติ (FR-03)
router.post('/sessions/:id/presets', requireStaff(), ah(async (req, res) => {
  const { preset_id } = parse(z.object({ preset_id: z.coerce.number().int() }), req.body);
  const started = Date.now();
  const result = await withTransaction((db) => applyPreset(db, { sessionId: Number(req.params.id), presetId: preset_id, staffId: req.user.sub }));
  dispatchAlerts(result.alerts); // ส่ง LINE หลัง COMMIT เท่านั้น
  res.status(201).json({ ...result, elapsed_ms: Date.now() - started });
}));

// เพิ่มบริการที่ไม่มี Preset (เช่น ตัดผม) — ราคาตามเมนู ไม่ตัดสต๊อก
router.post('/sessions/:id/services', requireStaff(), ah(async (req, res) => {
  const { service_id } = parse(z.object({ service_id: z.coerce.number().int().positive() }), req.body);
  const result = await withTransaction((db) => addServiceLine(db, { sessionId: Number(req.params.id), serviceId: service_id, staffId: req.user.sub }));
  res.status(201).json(result);
}));

// แก้สูตรของรายการบริการระหว่างทำ — สต๊อกขยับตามส่วนต่าง ยอดบิลไม่เปลี่ยน (ช่างทุกคนแก้ได้ มี audit)
router.put('/sessions/:id/lines/:detailId/formula', requireStaff(), ah(async (req, res) => {
  const { items } = parse(z.object({
    items: z.array(z.object({
      product_id: z.coerce.number().int().positive(),
      quantity_used: z.coerce.number().positive('จำนวนต้องมากกว่า 0').max(100000),
    })).min(1, 'ต้องมีสินค้าอย่างน้อย 1 รายการ'),
  }), req.body);
  const result = await withTransaction((db) => editServiceFormula(db, {
    sessionId: Number(req.params.id), orderDetailId: Number(req.params.detailId), items, staffId: req.user.sub, ip: req.ip,
  }));
  dispatchAlerts(result.alerts); // ส่ง LINE หลัง COMMIT เท่านั้น
  res.json(result);
}));

// ขายสินค้าหน้าร้านใน Session (ตัดสต๊อกเป็นหน่วยของสินค้า)
router.post('/sessions/:id/products', requireStaff(), ah(async (req, res) => {
  const d = parse(z.object({ product_id: z.coerce.number().int(), quantity: z.coerce.number().int().positive() }), req.body);
  const result = await withTransaction(async (db) => {
    const { rows: [s] } = await db.query(`SELECT * FROM service_sessions WHERE session_id=$1 FOR UPDATE`, [req.params.id]);
    if (!s) throw notFound();
    if (s.status !== 'OPEN') throw badRequest('Session นี้ปิดไปแล้ว');
    const { rows: [p] } = await db.query('SELECT * FROM products WHERE product_id=$1', [d.product_id]);
    if (!p) throw notFound('ไม่พบสินค้า');
    const r = await moveStock(db, { productId: p.product_id, delta: -d.quantity, type: 'USAGE', staffId: req.user.sub,
      orderId: s.order_id, sessionId: s.session_id, note: 'ขายหน้าร้าน' });
    await db.query(
      `INSERT INTO order_details (order_id, item_type, product_id, quantity, unit_price, subtotal, staff_id)
       VALUES ($1,'PRODUCT',$2,$3,$4,$5,$6)`, [s.order_id, p.product_id, d.quantity, p.price, p.price * d.quantity, req.user.sub]);
    await refreshOrderTotals(db, s.order_id);
    return r;
  });
  dispatchAlerts(result.alert ? [result.alert] : []);
  res.status(201).json(result);
}));

// ยกเลิกรายการที่เลือกผิด → คืนสต๊อก (Manager ขึ้นไป)
router.delete('/sessions/:id/lines/:detailId', requireStaff('manager'), ah(async (req, res) => {
  const { reason } = parse(z.object({ reason: z.string().trim().min(1, 'ต้องระบุเหตุผล') }), req.body || {});
  const r = await withTransaction(async (db) => {
    const out = await reverseServiceLine(db, { orderDetailId: Number(req.params.detailId), staffId: req.user.sub, reason });
    await audit(db, { staffId: req.user.sub, action: 'REVERSE_LINE', targetType: 'order_details', targetId: Number(req.params.detailId), newValue: { reason }, ip: req.ip });
    return out;
  });
  res.json(r);
}));

router.post('/sessions/:id/cancel', requireStaff(), ah(async (req, res) => {
  const { reason } = parse(z.object({ reason: z.string().trim().min(1) }), req.body);
  await withTransaction(async (db) => {
    const { rows: [s] } = await db.query(`SELECT * FROM service_sessions WHERE session_id=$1 FOR UPDATE`, [req.params.id]);
    if (!s || s.status !== 'OPEN') throw badRequest('ยกเลิกไม่ได้');
    const lines = await db.query('SELECT 1 FROM order_details WHERE order_id=$1', [s.order_id]);
    if (lines.rowCount) throw badRequest('มีรายการบริการแล้ว ให้ Manager ยกเลิกรายการก่อน');
    await db.query(`UPDATE service_sessions SET status='CANCELLED', closed_at=NOW() WHERE session_id=$1`, [s.session_id]);
    await db.query(`UPDATE orders SET status='CANCELLED' WHERE order_id=$1`, [s.order_id]);
    const { rows: [opened] } = await db.query(`SELECT new_value FROM audit_logs WHERE action='OPEN_SESSION' AND target_type='service_sessions' AND target_id=$1 LIMIT 1`, [s.session_id]);
    await releaseAppointment(db, s.appointment_id, opened?.new_value?.booked_table);
    await audit(db, { staffId: req.user.sub, action: 'CANCEL_SESSION', targetType: 'service_sessions', targetId: s.session_id, newValue: { reason }, ip: req.ip });
  });
  res.json({ ok: true });
}));

// ---------------- Appointments (staff side) ----------------
router.get('/appointments', requireStaff(), ah(async (req, res) => {
  const day = z.iso.date(); // ปฏิเสธวันที่ไม่มีจริง เช่น 2026-02-31 (เดิมได้ 500)
  const { from, to } = parse(z.object({ from: day.optional(), to: day.optional() })
    .refine((q) => Boolean(q.from) === Boolean(q.to), 'ต้องระบุ from และ to พร้อมกัน'), req.query);
  await closeMissedAppointments({ query });
  const cols = `SELECT a.*, c.customer_name, c.phone, ${ALERT_SQL('c')} AS allergy_alert,
            s.service_name, s.duration_minutes, st.staff_name, tb.display_name AS table_display_name, tb.is_active AS table_active, ${SERVICES_SQL},
            ${LATE_SQL} AS late_minutes, ${SLOT_OVER_SQL} AS slot_over,
            (SELECT count(*)::int FROM appointments n WHERE n.customer_id = a.customer_id AND n.status = 'NO_SHOW') AS no_show_count
       FROM appointments a
       JOIN customers c USING (customer_id)
       LEFT JOIN services s USING (service_id)
       LEFT JOIN staff st USING (staff_id)
       LEFT JOIN salon_tables tb ON tb.table_number = a.table_number`;
  const { rows } = from
    ? await query(`${cols} WHERE a.appointment_time >= $1::date AND a.appointment_time < $2::date ORDER BY a.appointment_time`, [from, to])
    : await query(`${cols} WHERE a.appointment_time::date = $1::date ORDER BY a.appointment_time`,
      [parse(z.object({ date: day.optional() }), req.query).date || new Date().toLocaleDateString('sv-SE')]);
  res.json(rows.map((a) => ({ ...a, has_allergy: Boolean(a.allergy_alert) })));
}));

router.post('/appointments', requireStaff(), ah(async (req, res) => {
  const d = parse(z.object({
    customer_id: z.coerce.number().int(), service_id: z.coerce.number().int().optional().nullable(),
    staff_id: z.coerce.number().int().optional().nullable(), appointment_time: z.string().min(10),
    table_number: z.string().trim().max(20).optional().nullable(),
  }), req.body);
  const start = localTimestamp(d.appointment_time);
  if (!start) throw badRequest('เวลานัดไม่ถูกต้อง');
  if (start.slice(0, 10) < todayInBangkok()) throw badRequest('วันที่เลือกผ่านไปแล้ว กรุณาเลือกวันนี้หรือวันถัดไป');
  const a = await withTransaction(async (db) => {
    await lockBookings(db);
    const serviceIds = [d.service_id].filter((x) => x != null);
    const minutes = await bookingMinutes(db, serviceIds);
    assertWithinHours(start, minutes);
    await assertBookable(db, { start, minutes, staffId: d.staff_id ?? null, customerId: d.customer_id });
    // พนักงานเลือกโต๊ะได้ (ไม่บังคับ): ต้องว่าง; หมวดบริการไม่ตรง = เตือนแต่บันทึกได้
    const warning = d.table_number ? await checkStaffTable(db, { tableNumber: d.table_number, start, minutes, serviceIds }) : null;
    const { rows: [row] } = await db.query(
      `INSERT INTO appointments (customer_id, service_id, staff_id, appointment_time, status, table_number) VALUES ($1,$2,$3,$4,'CONFIRMED',$5) RETURNING *`,
      [d.customer_id, d.service_id ?? null, d.staff_id ?? null, start, d.table_number || null]);
    if (d.service_id) await saveAppointmentServices(db, row.appointment_id, [d.service_id]);
    return warning ? { ...row, warning } : row;
  });
  res.status(201).json(a);
}));

/** โต๊ะที่พนักงานเลือกให้นัด: ต้องมีโต๊ะนี้และว่าง (ไม่ว่าง → 409); รับบริการไม่ครบ → คืนคำเตือน */
async function checkStaffTable(db, { tableNumber, start, minutes, serviceIds, excludeId = null }) {
  const { rows: [t] } = await db.query('SELECT 1 FROM salon_tables WHERE table_number=$1 FOR UPDATE', [tableNumber]);
  if (!t) throw notFound('ไม่พบโต๊ะ');
  await assertTableFree(db, { tableNumber, start, minutes, excludeId });
  return serviceIds.length && !(await tableIsCompatible(db, tableNumber, serviceIds)) ? 'โต๊ะนี้ไม่ได้ตั้งให้รับบริการนี้' : null;
}

router.patch('/appointments/:id', requireStaff(), ah(async (req, res) => {
  const d = parse(z.object({
    status: z.enum(['PENDING', 'CONFIRMED', 'CANCELLED', 'DONE', 'NO_SHOW']).optional(),
    appointment_time: z.string().min(10).optional(), // เลื่อนเวลา (พนักงานคุยกับลูกค้าแล้ว จึงเป็น "ยืนยันแล้ว")
    staff_id: z.coerce.number().int().optional().nullable(),
    table_number: z.string().trim().max(20).nullable().optional(), // null = ล้างโต๊ะ, ไม่ส่ง = คงเดิม
  }), req.body);
  const a = await withTransaction(async (db) => {
    await lockBookings(db);
    const { rows: [old] } = await db.query('SELECT * FROM appointments WHERE appointment_id=$1', [req.params.id]);
    if (!old) throw notFound();
    const active = (s) => ['PENDING', 'CONFIRMED', 'IN_SERVICE'].includes(s);
    const waiting = ['PENDING', 'CONFIRMED'].includes(old.status);
    if (d.status === 'NO_SHOW') {
      if (!waiting) throw badRequest('คิวนัดนี้เริ่มบริการ เสร็จ หรือยกเลิกไปแล้ว');
      const { rowCount: due } = await db.query('SELECT 1 FROM appointments WHERE appointment_id=$1 AND appointment_time <= LOCALTIMESTAMP', [old.appointment_id]);
      if (!due) throw badRequest('ยังไม่ถึงเวลานัด');
    }
    const moved = d.appointment_time ? localTimestamp(d.appointment_time) : null;
    if (!moved && !active(old.status) && ['PENDING', 'CONFIRMED'].includes(d.status)) {
      const { rowCount: over } = await db.query(`SELECT 1 FROM appointments a WHERE a.appointment_id=$1 AND ${SLOT_OVER_SQL}`, [old.appointment_id]);
      if (over) throw badRequest('เลยช่วงนัดแล้ว กลับไปรอไม่ได้ ถ้าลูกค้ามาแล้วให้กด "เริ่มบริการ" หรือ "ลูกค้ามาจริง"');
    }
    if (d.appointment_time) {
      if (!moved) throw badRequest('เวลานัดไม่ถูกต้อง');
      if (!waiting || (d.status && !active(d.status))) throw badRequest('เลื่อนได้เฉพาะนัดที่ยังไม่เริ่มบริการ');
      if (moved.replace('T', ' ') <= new Date().toLocaleString('sv-SE', { timeZone: 'Asia/Bangkok' })) throw badRequest('เวลาใหม่ต้องเป็นเวลาหลังจากนี้');
    }
    const start = moved ?? old.appointment_time;
    const status = d.status ?? (moved ? 'CONFIRMED' : old.status), staffId = d.staff_id ?? old.staff_id;
    let tableNumber = d.table_number !== undefined ? (d.table_number || null) : old.table_number;
    const { rows: svc } = await db.query('SELECT service_id FROM appointment_services WHERE appointment_id=$1', [old.appointment_id]);
    const serviceIds = svc.length ? svc.map((r) => r.service_id) : [old.service_id].filter((x) => x != null);
    const minutes = await bookingMinutes(db, serviceIds);
    if (moved) assertWithinHours(moved, minutes);
    // ตรวจเฉพาะตอนเลื่อนเวลา ย้ายช่าง หรือเปิดนัดที่ยกเลิก/เสร็จแล้วกลับมา — ยืนยันนัดเดิมไม่ต้องตรวจ
    if (active(status) && (moved || staffId !== old.staff_id || !active(old.status))) {
      // เปิดนัดที่ยกเลิกกลับมา = เหมือนจองใหม่: ตรวจเวลาเปิดร้านและนัดอื่นของลูกค้าคนเดียวกันด้วย
      const reopening = ['CANCELLED', 'NO_SHOW'].includes(old.status);
      if (old.status === 'CANCELLED' && !moved) {
        const { rows: [{ local }] } = await db.query(`SELECT to_char(appointment_time, 'YYYY-MM-DD HH24:MI:SS') AS local FROM appointments WHERE appointment_id=$1`, [old.appointment_id]);
        assertWithinHours(local, minutes);
      }
      await assertBookable(db, { start, minutes, staffId, excludeId: old.appointment_id, customerId: reopening || moved ? old.customer_id : null });
    }
    // ย้ายโต๊ะ หรือเปิดนัดที่มีโต๊ะกลับมา → โต๊ะต้องว่าง; หมวดไม่ตรง = เตือน
    let warning = null;
    if (active(status) && tableNumber && (moved || tableNumber !== old.table_number || !active(old.status))) {
      try {
        warning = await checkStaffTable(db, { tableNumber, start, minutes, serviceIds, excludeId: old.appointment_id });
      } catch (e) {
        // เลื่อนเวลาแล้วโต๊ะเดิมไม่ว่าง: เลื่อนให้ แต่ให้พนักงานจัดโต๊ะใหม่
        if (!moved || d.table_number !== undefined || e.status !== 409) throw e;
        tableNumber = null; warning = 'โต๊ะเดิมไม่ว่างช่วงเวลาใหม่ กรุณาจัดโต๊ะใหม่';
      }
    }
    const { rows: [row] } = await db.query(
      `UPDATE appointments SET status=$1, staff_id=COALESCE($2,staff_id), table_number=$3, appointment_time=COALESCE($5::timestamp, appointment_time)
        WHERE appointment_id=$4 AND status=$6 RETURNING *`,
      [status, d.staff_id ?? null, tableNumber, old.appointment_id, moved, old.status]);
    // อีกเครื่องเพิ่งเปิดโต๊ะ/ยกเลิกนัดนี้พร้อมกัน: ไม่เขียนทับ
    if (!row) throw conflict('สถานะนัดเพิ่งเปลี่ยนจากอีกเครื่อง กรุณาดูคิวล่าสุดแล้วลองใหม่');
    if (d.status === 'NO_SHOW' || moved) {
      await audit(db, { staffId: req.user.sub, action: moved ? 'RESCHEDULE_APPOINTMENT' : 'MARK_NO_SHOW', targetType: 'appointments', targetId: old.appointment_id,
        oldValue: { status: old.status, appointment_time: old.appointment_time, table_number: old.table_number }, newValue: { status: row.status, appointment_time: row.appointment_time, table_number: row.table_number }, ip: req.ip });
    }
    if (old.status === 'NO_SHOW' && d.status === 'DONE') {
      await audit(db, { staffId: req.user.sub, action: 'NO_SHOW_CORRECTED', targetType: 'appointments', targetId: old.appointment_id, oldValue: { status: old.status }, newValue: { status: row.status }, ip: req.ip });
    }
    return warning ? { ...row, warning } : row;
  });
  res.json(a);
}));
