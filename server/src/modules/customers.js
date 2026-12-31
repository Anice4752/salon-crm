// Chem Safety / CRM module — FR-09 ถึง FR-12
import { Router } from 'express';
import multer from 'multer';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { query, withTransaction } from '../db/pool.js';
import { ah, badRequest, conflict, notFound } from '../lib/errors.js';
import { parse, hhmm, money } from '../lib/validate.js';
import { assertNotTooFar, assertWithinHours, localTimestamp } from '../lib/hours.js';
import { toPhone } from '../lib/phone.js';
import { closeMissedAppointments, resolveTable, tableOptions } from '../lib/tables.js';
import { audit } from '../lib/audit.js';
import { requireCustomer, requireStaff } from '../middleware/auth.js';
import { deletePhotos, savePhoto } from '../lib/photos.js';
import { normalizeAllergies } from '../lib/allergy.js';
import { birthdaysThisMonth, withBirthday } from '../lib/birthday.js';
import { dobSchema, PROFILE_FIELDS, assertEmailFree, profileFieldsSchema } from '../lib/customer-fields.js';
import { SERVICES_SQL, saveAppointmentServices } from '../lib/appointment-services.js';
import { assertBookable, bookingMinutes, lockBookings } from '../lib/availability.js';
import { listStylists } from '../lib/stylists.js';
import { NOT_CANCELLED_SQL } from '../lib/service-history.js';
import { bookingSnapshot, customerNotices, dispatchBookingNotice, noticeBooking, readCustomerNotices } from '../lib/notices.js';
import { healthSchema } from '../lib/health-answers.js';
import { ALERT_SQL, addHealthRecord, assertHealthConsent, healthHistory, latestHealth } from '../lib/health-records.js';

export const router = Router();
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 8 * 1024 * 1024 } });

const PUBLIC_COLS = `customer_id, customer_name, phone, dob, address, allergies, notes, pdpa_consent_at, created_at, ${PROFILE_FIELDS.join(', ')}`;

/** แถบเตือนแพ้ (ข้อความพนักงาน + ฉบับล่าสุดที่ลูกค้าแจ้ง) — ใช้กับ SELECT จากตาราง customers */
const ALERT_COLS = `${ALERT_SQL('customers')} AS allergy_alert`;
const withAlertFlag = (c) => ({ ...c, has_allergy: Boolean(c.allergy_alert) });

/** ข้อมูลลูกค้าที่ต้องแสดงทันที: ประวัติแพ้ + ประวัติทำผม + voucher (FR-10) */
async function customerProfile(id) {
  const { rows: [c] } = await query(`SELECT ${PUBLIC_COLS}, ${ALERT_COLS}, (password_hash IS NOT NULL) AS has_account FROM customers WHERE customer_id=$1`, [id]);
  if (!c) throw notFound('ไม่พบลูกค้า');
  const [history, vouchers] = await Promise.all([
    query(
      `SELECT h.*, s.staff_name, p.preset_name, COALESCE(sv.service_name, ps.service_name) AS service_name,
              COALESCE((SELECT json_agg(json_build_object('product_name', pr.product_name, 'quantity_used', u.quantity_used, 'unit', u.unit))
                          FROM service_chemical_usages u JOIN products pr USING (product_id) WHERE u.history_id = h.history_id), '[]') AS chemicals
         FROM service_history h
         LEFT JOIN staff s USING (staff_id)
         LEFT JOIN presets p USING (preset_id)
         LEFT JOIN services ps ON ps.service_id = p.service_id
         LEFT JOIN order_details od ON od.order_detail_id = h.order_detail_id
         LEFT JOIN services sv ON sv.service_id = od.service_id
        WHERE h.customer_id=$1 AND ${NOT_CANCELLED_SQL} ORDER BY h.created_at DESC LIMIT 50`, [id]),
    customerVouchers(id),
  ]);
  return { ...withAlertFlag(withBirthday(c)), history: history.rows, vouchers };
}

/**
 * บัตรของลูกค้า + การใช้: ใช้ไปกี่ครั้ง, มูลค่าที่ใช้ไป (ราคาตอนใช้จริงในบิลที่ยังไม่ถอย), วันที่ใช้แต่ละครั้ง
 * legacy = บัตรแบบเก่า (A/B/C ไม่มีบริการ) ใช้จ่ายเงินไม่ได้แล้ว
 */
export async function customerVouchers(customerId, db = { query }) {
  const { rows } = await db.query(
    `SELECT cv.*, v.voucher_name, v.price, v.description, s.service_name,
            (cv.service_id IS NULL) AS legacy,
            GREATEST(COALESCE(cv.total_uses, 0) - cv.remaining_treatments, 0)::int AS used_count,
            COALESCE(u.used_value, 0) AS used_value, COALESCE(u.history, '[]') AS uses_history,
            (cv.service_id IS NOT NULL AND cv.is_active AND cv.expired_at > NOW() AND cv.remaining_treatments >= 1) AS usable
       FROM customer_vouchers cv JOIN vouchers v USING (voucher_id)
       LEFT JOIN services s ON s.service_id = cv.service_id
       LEFT JOIN LATERAL (
         SELECT SUM(o.voucher_amount) AS used_value,
                json_agg(json_build_object('order_id', o.order_id, 'used_at', o.order_date, 'amount', o.voucher_amount) ORDER BY o.order_date DESC) AS history
           FROM orders o WHERE o.customer_voucher_id = cv.customer_voucher_id AND o.status = 'COMPLETED'
       ) u ON TRUE
      WHERE cv.customer_id=$1 ORDER BY usable DESC, legacy, cv.expired_at`, [customerId]);
  return rows;
}

/** ข้อมูลที่รับตอนขาย (option_selected จากแอปรุ่นเก่าไม่ใช้แล้ว) */
export const sellVoucherBody = (body) => parse(z.object({
  voucher_id: z.coerce.number().int(),
  payment_method: z.enum(['CASH', 'TRANSFER', 'PROMPTPAY']),
  cash_received: money().optional().nullable(), // เงินสดที่รับมา (ให้ใบเสร็จแสดงเงินทอน)
  request_id: z.uuid().optional().nullable(), // เลขกันขายซ้ำ: หน้าจอใช้เลขเดิมเมื่อกดใหม่หลังเน็ตหลุด
}), body);

/** ขายแพ็กเกจ: คัดลอกบริการ/จำนวนครั้ง, หมดอายุ = วันนี้ + อายุ (เดือน), บันทึกยอดขายเป็นบิลแยก */
export async function sellPackage(db, { customerId, voucherId, paymentMethod, cashReceived = null, requestId = null, staffId, ip }) {
  if (requestId) {
    // คำขอซ้ำที่มาพร้อมกันรอตรงนี้จนตัวแรกบันทึกเสร็จ
    await db.query('SELECT pg_advisory_xact_lock(hashtextextended($1, 0))', [requestId]);
    const { rows: [done] } = await db.query('SELECT cv.*, o.payment_method AS paid_by FROM customer_vouchers cv JOIN orders o ON o.order_id = cv.sold_order_id WHERE o.request_id=$1', [requestId]);
    if (done) {
      const { paid_by: paidBy, ...card } = done;
      if (card.customer_id === customerId && card.voucher_id === voucherId && paidBy === paymentMethod) return card;
      throw conflict('การขายที่กดก่อนหน้านี้บันทึกไปแล้ว กรุณาปิดกล่องแล้วดูแพ็กเกจของลูกค้าก่อนขายใหม่', 'SALE_USED');
    }
  }
  const { rows: [v] } = await db.query('SELECT * FROM vouchers WHERE voucher_id=$1', [voucherId]);
  if (!v) throw notFound('ไม่พบ Voucher');
  if (!v.is_active) throw badRequest('Voucher นี้หยุดขายแล้ว');
  if (v.service_id == null) throw badRequest('แพ็กเกจนี้ขายไม่ได้ (Voucher แบบเก่า)');
  const { rows: [c] } = await db.query('SELECT customer_id FROM customers WHERE customer_id=$1', [customerId]);
  if (!c) throw notFound('ไม่พบลูกค้า');
  const cash = paymentMethod === 'CASH' ? cashReceived : null;
  if (cash != null && cash < Number(v.price)) throw badRequest(`รับเงินสดมาไม่พอ ต้องรับอย่างน้อย ${Number(v.price)} บาท`);
  const { rows: [sale] } = await db.query(
    `INSERT INTO orders (customer_id, total_amount, net_amount, payment_method, status, paid_confirmed_by, cash_received, request_id)
     VALUES ($1,$2,$2,$3,'COMPLETED',$4,$5,$6) RETURNING order_id`, [c.customer_id, v.price, paymentMethod, staffId, cash, requestId]);
  // sold_order_id: ถอยบิลขายแล้วยกเลิกบัตรใบนี้ได้ (BUG-06)
  const { rows: [row] } = await db.query(
    `INSERT INTO customer_vouchers (customer_id, voucher_id, option_selected, remaining_credit, remaining_treatments, total_uses, service_id, expired_at, sold_order_id)
     VALUES ($1,$2,'C',0,$3,$4,$5, NOW() + make_interval(months => $6::int), $7) RETURNING *`,
    [c.customer_id, v.voucher_id, v.uses, v.uses, v.service_id, v.validity_months, sale.order_id]);
  await audit(db, { staffId, action: 'SELL_VOUCHER', targetType: 'customer_vouchers', targetId: row.customer_voucher_id,
    newValue: { voucher_id: v.voucher_id, payment_method: paymentMethod }, ip });
  return row;
}

// ---------------- Staff side ----------------
// ค้นหาด้วยเบอร์โทร/ชื่อ → ส่ง allergies กลับมาทุกครั้ง (FR-10)
router.get('/', requireStaff(), ah(async (req, res) => {
  const q = String(req.query.q || '').trim();
  if (q.length < 2) return res.json([]);
  const phoneLike = toPhone(q); // "+66 81…" และเลขไทยค้นเจอเหมือนพิมพ์ 081…
  const digits = phoneLike.replace(/\D/g, '');
  const { rows } = await query(
    `SELECT ${PUBLIC_COLS}, ${ALERT_COLS} FROM customers
      WHERE ($1 <> '' AND phone LIKE $1 || '%') OR ($3 AND phone LIKE '%' || $1) OR customer_name ILIKE '%' || $2 || '%' OR email ILIKE $2 || '%'
      ORDER BY (phone = $1) DESC, customer_name LIMIT 20`,
    [digits, q, digits.length >= 3 && /^\d+$/.test(phoneLike)]); // เลขท้ายเบอร์ ("ลงท้าย 1234") เฉพาะเมื่อพิมพ์ตัวเลขล้วน
  res.json(rows.map(withAlertFlag));
}));

const customerSchema = z.object({
  customer_name: z.string().trim().min(1).max(100),
  phone: z.preprocess(toPhone, z.string().regex(/^0\d{8,9}$/, 'เบอร์โทรไม่ถูกต้อง')),
  dob: z.preprocess((v) => (v === '' ? null : v), dobSchema.optional().nullable()),
  address: z.string().max(500).optional().nullable(),
  allergies: z.string().max(1000).optional().nullable(),
  notes: z.string().max(2000).optional().nullable(),
});

router.post('/', requireStaff(), ah(async (req, res) => {
  const d = parse(customerSchema, req.body);
  try {
    const { rows: [c] } = await query(
      `INSERT INTO customers (customer_name, phone, dob, address, allergies, notes) VALUES ($1,$2,$3,$4,$5,$6) RETURNING ${PUBLIC_COLS}`,
      [d.customer_name, d.phone, d.dob || null, d.address ?? null, normalizeAllergies(d.allergies), d.notes ?? null]);
    await audit({ query }, { staffId: req.user.sub, action: 'CREATE_CUSTOMER', targetType: 'customers', targetId: c.customer_id, ip: req.ip });
    res.status(201).json(c);
  } catch (e) {
    if (e.code === '23505') throw conflict('เบอร์โทรนี้มีในระบบแล้ว');
    throw e;
  }
}));

// ลูกค้าที่เกิดเดือนนี้ (ต้องอยู่ก่อน /:id) — ใช้ใน Dashboard และหน้าแจ้งเตือน
router.get('/birthdays', requireStaff(), ah(async (_req, res) => res.json(await birthdaysThisMonth({ query }))));

// พนักงานเห็นทุกฉบับของข้อมูลสุขภาพที่ลูกค้าแจ้ง (ใหม่สุดก่อน)
router.get('/:id', requireStaff(), ah(async (req, res) => {
  const id = Number(req.params.id);
  const profile = await customerProfile(id);
  // เฉพาะพนักงาน (ไม่อยู่ใน GET /me)
  await closeMissedAppointments({ query });
  const { rows: [noShow] } = await query(`SELECT count(*)::int AS count, max(appointment_time) AS last_at FROM appointments WHERE customer_id=$1 AND status='NO_SHOW'`, [id]);
  const { rows: appointments } = await query(
    `${MY_APPOINTMENT_SQL} WHERE a.customer_id=$1 AND a.status IN ('PENDING','CONFIRMED','IN_SERVICE') ORDER BY a.appointment_time LIMIT 20`, [id]);
  // บิลย้อนหลังเห็นได้เฉพาะผู้จัดการขึ้นไป (กติกาเดียวกับหน้าบิล)
  const bills = req.user.role === 'staff' ? null : (await query(
    `SELECT order_id, order_date, net_amount, payment_method, status FROM orders WHERE customer_id=$1 AND status IN ('COMPLETED','VOIDED') ORDER BY order_date DESC LIMIT 20`, [id])).rows;
  res.json({ ...profile, health_records: await healthHistory({ query }, id), no_show: noShow, appointments, bills });
}));

// ลืมรหัสผ่าน: ลูกค้าแจ้งพนักงานที่ร้าน พนักงานตั้งรหัสใหม่ให้ (ไม่มีระบบส่ง SMS/อีเมล)
router.post('/:id/reset-password', requireStaff(), ah(async (req, res) => {
  const { password } = parse(z.object({ password: z.string().min(6, 'รหัสผ่านอย่างน้อย 6 ตัวอักษร') }), req.body);
  await withTransaction(async (db) => {
    const { rowCount } = await db.query('UPDATE customers SET password_hash=$1 WHERE customer_id=$2 AND password_hash IS NOT NULL',
      [await bcrypt.hash(password, 10), req.params.id]);
    if (!rowCount) throw badRequest('ลูกค้ายังไม่ได้สมัครสมาชิกออนไลน์');
    await db.query('UPDATE refresh_tokens SET revoked_at=NOW() WHERE customer_id=$1 AND revoked_at IS NULL', [req.params.id]);
    await audit(db, { staffId: req.user.sub, action: 'RESET_CUSTOMER_PASSWORD', targetType: 'customers', targetId: Number(req.params.id), ip: req.ip });
  });
  res.json({ ok: true });
}));

const EDIT_LABEL = { customer_name: 'ชื่อ', phone: 'เบอร์โทร', dob: 'วันเกิด', address: 'ที่อยู่', allergies: 'ประวัติแพ้สารเคมี', notes: 'บันทึกส่วนตัว' };
const blank = (v) => (v == null || String(v).trim() === '' ? null : String(v).trim());
/**
 * base = ค่าที่จอเห็นตอนเปิดกล่องแก้ไข: ช่องที่คนนี้ไม่ได้แก้ใช้ค่าล่าสุดในระบบ (อีกเครื่องอาจเพิ่งเพิ่มข้อมูลแพ้)
 * แก้ช่องเดียวกันทั้งสองเครื่อง → 409 พร้อมค่าล่าสุด ให้คนเลือกเอง · ไม่ส่ง base = เขียนทุกช่องตามเดิม
 */
function mergeCustomerEdit(d, base, current) {
  if (!base) return d;
  const merged = { ...d }; const clash = {};
  for (const k of Object.keys(EDIT_LABEL)) {
    if (!(k in base)) continue;
    if (blank(d[k]) === blank(base[k])) merged[k] = current[k];
    else if (blank(current[k]) !== blank(base[k]) && blank(current[k]) !== blank(d[k])) clash[k] = current[k];
  }
  const keys = Object.keys(clash);
  if (keys.length) {
    throw conflict(`อีกเครื่องเพิ่งแก้${keys.map((k) => `${EDIT_LABEL[k]}เป็น “${clash[k] ?? 'ว่าง'}”`).join(' และ')} — ยังไม่ได้บันทึก ถ้าจะใช้ข้อความของคุณแทน ให้กดบันทึกอีกครั้ง`, 'CUSTOMER_CHANGED', { current: clash });
  }
  return merged;
}

router.put('/:id', requireStaff(), ah(async (req, res) => {
  const { base, ...input } = parse(customerSchema.extend({ base: z.record(z.string(), z.string().max(5000).nullable()).optional().nullable() }), req.body);
  const c = await withTransaction(async (db) => {
    const { rows: [old] } = await db.query(`SELECT ${PUBLIC_COLS} FROM customers WHERE customer_id=$1 FOR UPDATE`, [req.params.id]);
    if (!old) throw notFound();
    const d = mergeCustomerEdit(input, base, old);
    const { rows: [row] } = await db.query(
      `UPDATE customers SET customer_name=$1, phone=$2, dob=$3, address=$4, allergies=$5, notes=$6 WHERE customer_id=$7 RETURNING ${PUBLIC_COLS}`,
      [d.customer_name, d.phone, d.dob || null, d.address ?? null, normalizeAllergies(d.allergies), d.notes ?? null, old.customer_id]);
    // การแก้ข้อมูลแพ้สารเคมีเป็นข้อมูลสำคัญ จึงเก็บ audit ทุกครั้ง
    await audit(db, { staffId: req.user.sub, action: 'UPDATE_CUSTOMER', targetType: 'customers', targetId: old.customer_id, oldValue: old, newValue: row, ip: req.ip });
    return row;
  });
  res.json(c);
}));

// ---------------- Service history notes & photos (FR-11, P5) ----------------
router.put('/history/:historyId', requireStaff(),
  upload.fields([{ name: 'before', maxCount: 1 }, { name: 'after', maxCount: 1 }]),
  ah(async (req, res) => {
    // สูตร (formula_notes) แก้ที่นี่ไม่ได้ ต้องผ่าน "แก้ไขสูตร" เพื่อให้ตรงกับสต๊อกและมี audit — ช่องที่ส่งมาจะถูกตัดทิ้ง
    const d = parse(z.object({
      hair_condition: z.string().max(2000).optional(),
    }), req.body);
    const row = await withTransaction(async (db) => {
      const { rows: [h] } = await db.query('SELECT * FROM service_history WHERE history_id=$1 FOR UPDATE', [req.params.historyId]);
      if (!h) throw notFound();
      const before = await savePhoto(req.files?.before?.[0], db);
      const after = await savePhoto(req.files?.after?.[0], db);
      const { rows: [updated] } = await db.query(
        `UPDATE service_history SET hair_condition=COALESCE($1, hair_condition),
                before_photo_url=COALESCE($2, before_photo_url), after_photo_url=COALESCE($3, after_photo_url)
          WHERE history_id=$4 RETURNING *`,
        [d.hair_condition ?? null, before, after, h.history_id]);
      // รูปเดิมที่ถูกแทนที่ไม่มีใครอ้างถึงแล้ว ลบทิ้งไม่ให้ฐานข้อมูลบวม
      await deletePhotos([before && h.before_photo_url, after && h.after_photo_url], db);
      return updated;
    });
    res.json(row);
  }));

// ---------------- Voucher / Package (FR-12) ----------------
router.get('/:id/vouchers', requireStaff(), ah(async (req, res) => res.json(await customerVouchers(Number(req.params.id)))));

// ขายแพ็กเกจบริการให้ลูกค้า
router.post('/:id/vouchers', requireStaff(), ah(async (req, res) => {
  const d = sellVoucherBody(req.body);
  const cv = await withTransaction(async (db) => {
    const row = await sellPackage(db, { customerId: Number(req.params.id), voucherId: d.voucher_id, paymentMethod: d.payment_method, cashReceived: d.cash_received, requestId: d.request_id, staffId: req.user.sub, ip: req.ip });
    return row;
  });
  res.status(201).json(cv);
}));

// ---------------- Customer self-service (QR) ----------------
export const meRouter = Router();
meRouter.use(requireCustomer);
// ลูกค้าเห็นข้อมูลสุขภาพฉบับล่าสุดของตัวเอง (health = null ถ้ายังไม่เคยแจ้ง) — ไม่เห็นประวัติฉบับเก่า
meRouter.get('/', ah(async (req, res) => {
  const profile = await customerProfile(req.user.sub);
  res.json({ ...profile, health: await latestHealth({ query }, req.user.sub) });
}));
// แก้ข้อมูลส่วนตัว: ช่อง allergies เป็นของพนักงาน ลูกค้าแก้ผ่าน PUT /me/health แทน (ส่ง allergies มาจะถูกละไว้)
meRouter.put('/', ah(async (req, res) => {
  const d = parse(z.object({
    customer_name: z.string().trim().min(1).max(100),
    dob: dobSchema.optional().nullable(),
    address: z.string().max(500).optional().nullable(),
  }).extend(profileFieldsSchema.shape), req.body);
  await assertEmailFree({ query }, d.email, req.user.sub);
  // ช่องใหม่ของเว็บลูกค้า: ไม่ได้ส่งมา = คงค่าเดิม (เว็บ/แอปเดิมไม่รู้จักช่องเหล่านี้), ส่ง null = ล้าง
  const extra = PROFILE_FIELDS.filter((f) => d[f] !== undefined);
  const sets = extra.map((f, i) => `, ${f}=$${i + 5}`).join('');
  const { rows: [c] } = await query(
    `UPDATE customers SET customer_name=$1, dob=$2, address=$3${sets} WHERE customer_id=$4 RETURNING ${PUBLIC_COLS}`,
    [d.customer_name, d.dob || null, d.address ?? null, req.user.sub, ...extra.map((f) => d[f])]);
  res.json(c);
}));
// แก้ข้อมูลสุขภาพ: ต้องยินยอมทุกครั้ง, เพิ่มเป็นฉบับใหม่ (ฉบับเก่าเก็บไว้เป็นหลักฐาน)
meRouter.put('/health', ah(async (req, res) => {
  const d = parse(z.object({ health: healthSchema.optional().nullable(), health_consent: z.boolean().optional() }), req.body);
  assertHealthConsent(d.health, d.health_consent);
  res.status(201).json(await addHealthRecord({ query }, req.user.sub, d.health, 'account'));
}));

const MY_APPOINTMENT_SQL = `SELECT a.*, s.service_name, st.staff_name, t.display_name AS table_display_name, ${SERVICES_SQL},
            -- ความยาวการจอง (นาที) แบบเดียวกับ bookingMinutes — ฟอร์มเลื่อนนัดใช้เลือกเวลาที่บริการเสร็จก่อนร้านปิด
            COALESCE((SELECT sum(COALESCE(sx.duration_minutes, 60)) FROM appointment_services ax JOIN services sx USING (service_id)
                       WHERE ax.appointment_id = a.appointment_id), COALESCE(s.duration_minutes, 60), 60)::int AS total_minutes
       FROM appointments a
       LEFT JOIN services s USING (service_id) LEFT JOIN staff st USING (staff_id)
       LEFT JOIN salon_tables t ON t.table_number = a.table_number`;

meRouter.get('/appointments', ah(async (req, res) => {
  await closeMissedAppointments({ query });
  const { rows } = await query(`${MY_APPOINTMENT_SQL} WHERE a.customer_id=$1 ORDER BY a.appointment_time DESC LIMIT 50`, [req.user.sub]);
  res.json(rows);
}));

// ร้านยืนยัน/แก้/ยกเลิกนัด → ลูกค้าเห็นที่หน้าบัญชี
meRouter.get('/notifications', ah(async (req, res) => {
  res.set('Cache-Control', 'no-store');
  res.json(await customerNotices({ query }, req.user.sub));
}));
meRouter.post('/notifications/read', ah(async (req, res) => {
  const { up_to: upTo } = parse(z.object({ up_to: z.coerce.number().int().optional() }), req.body || {});
  await readCustomerNotices({ query }, req.user.sub, upTo);
  res.json({ ok: true });
}));

meRouter.get('/vouchers', ah(async (req, res) => res.json(await customerVouchers(req.user.sub))));

/** นัดของลูกค้าคนนี้ หรือ 404 */
async function myAppointment(db, id, customerId, lock = false) {
  const { rows: [a] } = await db.query(
    `SELECT * FROM appointments WHERE appointment_id=$1 AND customer_id=$2${lock ? ' FOR UPDATE' : ''}`, [id, customerId]);
  if (!a) throw notFound('ไม่พบนัดนี้');
  return a;
}
const myServiceIds = async (db, a) => {
  const { rows } = await db.query('SELECT service_id FROM appointment_services WHERE appointment_id=$1', [a.appointment_id]);
  return rows.length ? rows.map((r) => r.service_id) : [a.service_id].filter((x) => x != null);
};

// โต๊ะว่างสำหรับเลื่อนนัดของตัวเอง (ไม่นับนัดนี้เอง)
meRouter.get('/appointments/:id/tables', ah(async (req, res) => {
  const q = parse(z.object({ date: z.iso.date(), time: hhmm }), req.query);
  const a = await myAppointment({ query }, Number(req.params.id), req.user.sub);
  const db = { query };
  const serviceIds = await myServiceIds(db, a);
  const minutes = await bookingMinutes(db, serviceIds);
  res.set('Cache-Control', 'no-store');
  res.json({ tables: await tableOptions(db, { start: `${q.date} ${q.time}:00`, minutes, serviceIds, excludeId: a.appointment_id }) });
}));

// เลื่อนนัดของตัวเอง: ตรวจเวลาเปิดร้าน ช่าง โต๊ะ และนัดอื่นของตัวเองใหม่ทั้งหมด (ไม่นับนัดนี้) → สำเร็จแล้วกลับเป็นรอร้านยืนยัน
meRouter.patch('/appointments/:id', ah(async (req, res) => {
  const d = parse(z.object({
    appointment_time: z.string().datetime({ offset: true }).or(z.string().datetime({ local: true })),
    staff_id: z.coerce.number().int().optional().nullable(),
    table_mode: z.enum(['manual', 'auto']).optional(),
    table_number: z.string().trim().max(20).optional().nullable(),
  }), req.body);
  const start = localTimestamp(d.appointment_time);
  if (new Date(start.replace(' ', 'T')) < new Date()) throw badRequest('เลือกเวลาในอนาคต');
  assertNotTooFar(start);
  const { row, notice } = await withTransaction(async (db) => {
    await lockBookings(db);
    const old = await myAppointment(db, Number(req.params.id), req.user.sub, true);
    const before = await bookingSnapshot(db, old.appointment_id);
    if (!['PENDING', 'CONFIRMED'].includes(old.status) || new Date(old.appointment_time) < new Date()) throw badRequest('เลื่อนนัดนี้ไม่ได้');
    const staffId = d.staff_id !== undefined ? d.staff_id : old.staff_id;
    if (staffId != null && staffId !== old.staff_id && !(await listStylists(db)).some((s) => s.staff_id === staffId)) throw badRequest('เลือกช่างไม่ถูกต้อง');
    const serviceIds = await myServiceIds(db, old);
    const minutes = await bookingMinutes(db, serviceIds);
    assertWithinHours(start, minutes);
    await assertBookable(db, { start, minutes, staffId, excludeId: old.appointment_id, customerId: req.user.sub, withSessions: true });
    const mode = d.table_mode ?? old.table_mode ?? 'auto';
    const tableNumber = d.table_number !== undefined ? d.table_number : old.table_number;
    const table = await resolveTable(db, { mode, tableNumber, start, minutes, serviceIds, excludeId: old.appointment_id });
    await db.query(
      `UPDATE appointments SET appointment_time=$1, staff_id=$2, table_number=$3, table_mode=$4, status='PENDING' WHERE appointment_id=$5`,
      [start, staffId, table, mode, old.appointment_id]);
    const { rows: [updated] } = await db.query(`${MY_APPOINTMENT_SQL} WHERE a.appointment_id=$1`, [old.appointment_id]);
    await audit(db, { action: 'RESCHEDULE_APPOINTMENT', targetType: 'appointments', targetId: old.appointment_id,
      oldValue: { status: old.status, appointment_time: old.appointment_time, table_number: old.table_number, staff_id: old.staff_id },
      newValue: { by: 'customer', status: updated.status, appointment_time: updated.appointment_time, table_number: updated.table_number, staff_id: updated.staff_id }, ip: req.ip });
    return { row: updated, notice: await noticeBooking(db, { audience: 'shop', kind: 'BOOKING_MOVED', appointmentId: old.appointment_id, before }) };
  });
  dispatchBookingNotice(notice); // ส่ง LINE หลัง COMMIT เท่านั้น
  res.json(row);
}));

// จองคิวล่วงหน้า (Use Case: ลูกค้า) — เว็บลูกค้าส่ง service_ids หลายรายการ, เว็บ/แอปเดิมส่ง service_id เดียว
meRouter.post('/appointments', ah(async (req, res) => {
  const d = parse(z.object({
    service_ids: z.array(z.coerce.number().int()).min(1).max(10).optional(),
    service_id: z.coerce.number().int().optional(),
    staff_id: z.coerce.number().int().optional().nullable(),
    note: z.string().trim().max(500).optional().nullable(),
    appointment_time: z.string().datetime({ offset: true }).or(z.string().datetime({ local: true })),
    table_mode: z.enum(['manual', 'auto']).default('auto'),
    table_number: z.string().trim().max(20).optional().nullable(),
  }).refine((v) => v.service_ids || v.service_id, { message: 'กรุณาเลือกบริการ', path: ['service_id'] }), req.body);
  const serviceIds = [...new Set(d.service_ids ?? [d.service_id])];
  const start = localTimestamp(d.appointment_time);
  if (new Date(start.replace(' ', 'T')) < new Date()) throw badRequest('เลือกเวลาในอนาคต');
  assertNotTooFar(start);
  const { a, notice } = await withTransaction(async (db) => {
    const { rows: found } = await db.query('SELECT service_id FROM services WHERE service_id = ANY($1) AND is_active', [serviceIds]);
    if (found.length !== serviceIds.length) throw badRequest('ไม่พบบริการที่เลือก');
    if (d.staff_id != null && !(await listStylists(db)).some((s) => s.staff_id === d.staff_id)) throw badRequest('เลือกช่างไม่ถูกต้อง');
    // ทำทีละการจอง กันกดยืนยันซ้ำ หรือสองคนจองช่าง/โต๊ะเดียวกันพร้อมกัน
    await lockBookings(db);
    const minutes = await bookingMinutes(db, serviceIds);
    assertWithinHours(start, minutes);
    await assertBookable(db, { start, minutes, staffId: d.staff_id ?? null, customerId: req.user.sub, withSessions: true });
    const table = await resolveTable(db, { mode: d.table_mode, tableNumber: d.table_number || null, start, minutes, serviceIds });
    const { rows: [row] } = await db.query(
      `INSERT INTO appointments (customer_id, service_id, staff_id, appointment_time, note, table_number, table_mode)
       VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING *`,
      [req.user.sub, serviceIds[0], d.staff_id ?? null, start, d.note || null, table, d.table_mode]);
    await saveAppointmentServices(db, row.appointment_id, serviceIds);
    // คืนแถวแบบเดียวกับ GET /me/appointments (มี table_display_name) เพื่อให้หน้าสรุปแสดงชื่อโต๊ะที่ลูกค้าเห็น
    const { rows: [full] } = await db.query(`${MY_APPOINTMENT_SQL} WHERE a.appointment_id=$1`, [row.appointment_id]);
    return { a: full, notice: await noticeBooking(db, { audience: 'shop', kind: 'BOOKING_NEW', appointmentId: row.appointment_id }) };
  });
  dispatchBookingNotice(notice);
  res.status(201).json(a);
}));

meRouter.post('/appointments/:id/cancel', ah(async (req, res) => {
  const notice = await withTransaction(async (db) => {
    const { rows: [old] } = await db.query('SELECT status FROM appointments WHERE appointment_id=$1 AND customer_id=$2 FOR UPDATE', [req.params.id, req.user.sub]);
    const { rows: [row] } = await db.query(
      `UPDATE appointments SET status='CANCELLED' WHERE appointment_id=$1 AND customer_id=$2 AND status IN ('PENDING','CONFIRMED') AND appointment_time > LOCALTIMESTAMP RETURNING appointment_id`,
      [req.params.id, req.user.sub]);
    if (!row) throw badRequest('ยกเลิกไม่ได้ นัดนี้เลยเวลานัด เริ่มบริการ หรือถูกยกเลิกไปแล้ว กรุณาติดต่อร้าน');
    await audit(db, { action: 'CANCEL_APPOINTMENT', targetType: 'appointments', targetId: row.appointment_id, oldValue: { status: old.status }, newValue: { status: 'CANCELLED', by: 'customer' }, ip: req.ip });
    return noticeBooking(db, { audience: 'shop', kind: 'BOOKING_CANCELLED', appointmentId: row.appointment_id });
  });
  dispatchBookingNotice(notice);
  res.json({ ok: true });
}));
