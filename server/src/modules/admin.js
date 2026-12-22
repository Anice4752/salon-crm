// Admin / Audit module — ตั้งค่าร้าน พนักงาน บริการ โต๊ะ รายงาน และ Audit log
import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { query, withTransaction } from '../db/pool.js';
import { ah, conflict, notFound } from '../lib/errors.js';
import { parse, requiredPrice } from '../lib/validate.js';
import { audit } from '../lib/audit.js';
import { requireStaff } from '../middleware/auth.js';
import { appointmentsNeedingNewTable } from '../lib/tables.js';

export const router = Router();
const COMMISSION_RATE = Number(process.env.COMMISSION_RATE || 0.1);
const range = z.object({ from: z.string().date().optional(), to: z.string().date().optional() });

// ---------------- Staff accounts (Admin) ----------------
router.get('/staff', requireStaff(), ah(async (req, res) => {
  const full = req.user.role === 'admin';
  const { rows } = await query(
    `SELECT s.staff_id, s.staff_name, s.is_active, r.role_name ${full ? ', s.phone, s.line_user_id, sc.username, sc.last_login, sc.is_locked' : ''}
       FROM staff s JOIN roles r USING (role_id) LEFT JOIN staff_credentials sc USING (staff_id)
      ${full ? '' : 'WHERE s.is_active'} ORDER BY s.staff_name`);
  res.json(rows);
}));

const staffSchema = z.object({
  staff_name: z.string().trim().min(1).max(100),
  phone: z.string().trim().max(20).optional().nullable().transform((v) => v || null),
  role: z.enum(['admin', 'manager', 'staff']),
  is_active: z.boolean().default(true),
  line_user_id: z.string().max(64).optional().nullable().transform((v) => v || null),
  username: z.string().trim().min(3).max(50),
  password: z.string().min(8).optional(),
});
const roleId = { admin: 1, manager: 2, staff: 3 };

router.post('/staff', requireStaff('admin'), ah(async (req, res) => {
  const d = parse(staffSchema.required({ password: true }), req.body);
  try {
    const s = await withTransaction(async (db) => {
      const { rows: [row] } = await db.query(
        'INSERT INTO staff (staff_name, phone, role_id, is_active, line_user_id) VALUES ($1,$2,$3,$4,$5) RETURNING *',
        [d.staff_name, d.phone, roleId[d.role], d.is_active, d.line_user_id]);
      await db.query('INSERT INTO staff_credentials (staff_id, username, password_hash) VALUES ($1,$2,$3)',
        [row.staff_id, d.username, await bcrypt.hash(d.password, 10)]);
      await audit(db, { staffId: req.user.sub, action: 'CREATE_STAFF', targetType: 'staff', targetId: row.staff_id, newValue: { ...d, password: undefined }, ip: req.ip });
      return row;
    });
    res.status(201).json(s);
  } catch (e) {
    if (e.code === '23505') throw conflict('ชื่อผู้ใช้หรือเบอร์โทรซ้ำ');
    throw e;
  }
}));

router.put('/staff/:id', requireStaff('admin'), ah(async (req, res) => {
  const d = parse(staffSchema.extend({ unlock: z.boolean().optional() }), req.body);
  const s = await withTransaction(async (db) => {
    const { rows: [old] } = await db.query('SELECT * FROM staff WHERE staff_id=$1 FOR UPDATE', [req.params.id]);
    if (!old) throw notFound();
    const { rows: [row] } = await db.query(
      'UPDATE staff SET staff_name=$1, phone=$2, role_id=$3, is_active=$4, line_user_id=$5 WHERE staff_id=$6 RETURNING *',
      [d.staff_name, d.phone, roleId[d.role], d.is_active, d.line_user_id, old.staff_id]);
    await db.query('UPDATE staff_credentials SET username=$1 WHERE staff_id=$2', [d.username, old.staff_id]);
    if (d.password) await db.query('UPDATE staff_credentials SET password_hash=$1 WHERE staff_id=$2', [await bcrypt.hash(d.password, 10), old.staff_id]);
    if (d.unlock) await db.query('UPDATE staff_credentials SET is_locked=FALSE, failed_attempts=0 WHERE staff_id=$1', [old.staff_id]);
    // ปิดบัญชี/เปลี่ยนรหัส → ยกเลิก refresh token ทั้งหมดทันที
    if (!d.is_active || d.password || old.role_id !== roleId[d.role]) {
      await db.query('UPDATE refresh_tokens SET revoked_at=NOW() WHERE staff_id=$1 AND revoked_at IS NULL', [old.staff_id]);
    }
    await audit(db, { staffId: req.user.sub, action: 'UPDATE_STAFF', targetType: 'staff', targetId: old.staff_id, oldValue: old, newValue: { ...d, password: d.password ? '***' : undefined }, ip: req.ip });
    return row;
  });
  res.json(s);
}));

// ---------------- Services & categories ----------------
router.get('/services', ah(async (_req, res) => {
  const { rows } = await query(
    `SELECT s.*, c.category_name FROM services s LEFT JOIN service_categories c USING (category_id) ORDER BY c.category_name, s.service_name`);
  res.json(rows);
}));
router.get('/service-categories', ah(async (_req, res) => res.json((await query('SELECT * FROM service_categories ORDER BY category_name')).rows)));
router.post('/service-categories', requireStaff('admin'), ah(async (req, res) => {
  const { category_name } = parse(z.object({ category_name: z.string().trim().min(1).max(50) }), req.body);
  res.status(201).json((await query('INSERT INTO service_categories (category_name) VALUES ($1) RETURNING *', [category_name])).rows[0]);
}));

const serviceSchema = z.object({
  service_name: z.string().trim().min(1).max(100),
  category_id: z.coerce.number().int().optional().nullable(),
  price: requiredPrice(),
  duration_minutes: z.coerce.number().int().positive().default(60),
});
router.post('/services', requireStaff('admin'), ah(async (req, res) => {
  const d = parse(serviceSchema, req.body);
  const { rows: [s] } = await query(
    'INSERT INTO services (service_name, category_id, price, duration_minutes) VALUES ($1,$2,$3,$4) RETURNING *',
    [d.service_name, d.category_id ?? null, d.price, d.duration_minutes]);
  await audit({ query }, { staffId: req.user.sub, action: 'CREATE_SERVICE', targetType: 'services', targetId: s.service_id, newValue: d, ip: req.ip });
  res.status(201).json(s);
}));
router.put('/services/:id', requireStaff('admin'), ah(async (req, res) => {
  const d = parse(serviceSchema, req.body);
  const { rows: [old] } = await query('SELECT * FROM services WHERE service_id=$1', [req.params.id]);
  if (!old) throw notFound();
  const { rows: [s] } = await query(
    'UPDATE services SET service_name=$1, category_id=$2, price=$3, duration_minutes=$4 WHERE service_id=$5 RETURNING *',
    [d.service_name, d.category_id ?? null, d.price, d.duration_minutes, old.service_id]);
  await audit({ query }, { staffId: req.user.sub, action: 'UPDATE_SERVICE', targetType: 'services', targetId: s.service_id, oldValue: old, newValue: s, ip: req.ip });
  res.json(s);
}));

// ---------------- Tables setup ----------------
router.get('/tables/all', requireStaff('admin'), ah(async (_req, res) => res.json((await query('SELECT * FROM salon_tables ORDER BY table_number')).rows)));
// โต๊ะ: ชื่อที่แสดง + หมวดบริการที่รับได้ (null/[] = ทุกหมวด)
const displayName = z.string().trim().max(50).optional().nullable();
const categoryIds = z.array(z.coerce.number().int()).max(50).optional().nullable();
const noneMeansAll = (ids) => (ids && ids.length ? [...new Set(ids)] : null);

router.post('/tables', requireStaff('admin'), ah(async (req, res) => {
  const d = parse(z.object({ table_number: z.string().trim().min(1).max(20), display_name: displayName, category_ids: categoryIds }), req.body);
  try {
    res.status(201).json((await query(
      'INSERT INTO salon_tables (table_number, display_name, category_ids) VALUES ($1,$2,$3) RETURNING *',
      [d.table_number, d.display_name || null, noneMeansAll(d.category_ids)])).rows[0]);
  } catch (e) {
    if (e.code === '23505') throw conflict('มีโต๊ะนี้แล้ว');
    throw e;
  }
}));
// แก้โต๊ะ: ส่งเฉพาะช่องที่จะเปลี่ยน → คืนโต๊ะ + affected = นัดในอนาคตที่ต้องย้ายโต๊ะ (โต๊ะปิด/ไม่รับบริการของนัดแล้ว) ไม่ย้ายให้อัตโนมัติ
router.put('/tables/:no', requireStaff('admin'), ah(async (req, res) => {
  const d = parse(z.object({ is_active: z.boolean().optional(), display_name: displayName, category_ids: categoryIds }), req.body);
  const result = await withTransaction(async (db) => {
    if (d.is_active === false) { // ปิดโต๊ะที่มีลูกค้านั่งอยู่ = บิลที่ยังไม่จ่ายหายไปจากหน้าโต๊ะ
      await db.query('SELECT 1 FROM salon_tables WHERE table_number=$1 FOR UPDATE', [req.params.no]);
      const { rows: [s] } = await db.query(`SELECT c.customer_name FROM service_sessions s JOIN customers c USING (customer_id) WHERE s.table_number=$1 AND s.status='OPEN'`, [req.params.no]);
      if (s) throw conflict(`โต๊ะนี้มีลูกค้าอยู่ (${s.customer_name}) เช็คบิลก่อนแล้วจึงปิดใช้งาน`);
    }
    const { rows: [t] } = await db.query(
      `UPDATE salon_tables SET is_active = COALESCE($1, is_active),
              display_name = CASE WHEN $2 THEN $3 ELSE display_name END,
              category_ids = CASE WHEN $4 THEN $5::int[] ELSE category_ids END
        WHERE table_number=$6 RETURNING *`,
      [d.is_active ?? null, d.display_name !== undefined, d.display_name || null,
        d.category_ids !== undefined, noneMeansAll(d.category_ids), req.params.no]);
    if (!t) throw notFound();
    return { ...t, affected: await appointmentsNeedingNewTable(db, t.table_number) };
  });
  res.json(result);
}));

// ---------------- Dashboard & reports ----------------
router.get('/dashboard', requireStaff('manager'), ah(async (_req, res) => {
  const [sales, low, busy, usage, appts] = await Promise.all([
    query(`SELECT COALESCE(SUM(net_amount),0) AS sales_today, COUNT(*) AS bills_today
             FROM orders WHERE status='COMPLETED' AND order_date::date = CURRENT_DATE`),
    query(`SELECT product_id, product_name, unit, current_stock, min_stock_level FROM products
            WHERE current_stock <= min_stock_level ORDER BY current_stock / NULLIF(min_stock_level,0) NULLS FIRST LIMIT 20`),
    query(`SELECT COUNT(*) FILTER (WHERE s.session_id IS NOT NULL) AS busy, COUNT(*) AS total
             FROM salon_tables t LEFT JOIN service_sessions s ON s.table_number=t.table_number AND s.status='OPEN' WHERE t.is_active`),
    query(`SELECT p.product_name, p.unit, SUM(-l.quantity) AS used FROM inventory_logs l JOIN products p USING (product_id)
            WHERE l.transaction_type IN ('USAGE','RETURN') AND l.created_at >= CURRENT_DATE - 6 GROUP BY 1,2 HAVING SUM(-l.quantity) > 0 ORDER BY used DESC LIMIT 5`),
    query(`SELECT COUNT(*) AS today FROM appointments WHERE appointment_time::date = CURRENT_DATE AND status IN ('PENDING','CONFIRMED')`),
  ]);
  res.json({ ...sales.rows[0], low_stock: low.rows, tables: busy.rows[0], top_usage_7d: usage.rows, appointments_today: appts.rows[0].today });
}));

router.get('/reports/sales', requireStaff('manager'), ah(async (req, res) => {
  const r = parse(range, req.query);
  const p = [r.from ?? null, r.to ?? null];
  const where = `o.status='COMPLETED' AND ($1::date IS NULL OR o.order_date >= $1::date) AND ($2::date IS NULL OR o.order_date < $2::date + 1)`;
  const [byDay, byMethod, byStaff] = await Promise.all([
    query(`SELECT to_char(o.order_date,'YYYY-MM-DD') AS day, SUM(o.net_amount) AS net, COUNT(*) AS bills FROM orders o WHERE ${where} GROUP BY 1 ORDER BY 1`, p),
    query(`SELECT o.payment_method, SUM(o.net_amount) AS net, COUNT(*) AS bills FROM orders o WHERE ${where} GROUP BY 1 ORDER BY 2 DESC`, p),
    query(`SELECT st.staff_name, SUM(od.subtotal) AS revenue, COUNT(*) AS items
             FROM order_details od JOIN orders o USING (order_id) LEFT JOIN staff st ON st.staff_id=od.staff_id
            WHERE ${where} GROUP BY 1 ORDER BY 2 DESC`, p),
  ]);
  res.json({ by_day: byDay.rows, by_method: byMethod.rows, by_staff: byStaff.rows });
}));

// ยอดงานและค่าคอมมิชชันของตัวเอง (Use Case: Staff)
router.get('/my-work', requireStaff(), ah(async (req, res) => {
  const r = parse(range, req.query);
  const now = new Date();
  const from = r.from ?? `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-01`;
  const { rows } = await query(
    `SELECT to_char(o.order_date,'YYYY-MM-DD') AS day, COUNT(*) FILTER (WHERE od.item_type='SERVICE') AS services,
            COALESCE(SUM(od.subtotal) FILTER (WHERE od.item_type='SERVICE'),0) AS service_revenue,
            COALESCE(SUM(od.subtotal) FILTER (WHERE od.item_type='PRODUCT'),0) AS product_revenue
       FROM order_details od JOIN orders o USING (order_id)
      WHERE od.staff_id=$1 AND o.status='COMPLETED' AND o.order_date >= $2::date AND ($3::date IS NULL OR o.order_date < $3::date + 1)
      GROUP BY 1 ORDER BY 1 DESC`, [req.user.sub, from, r.to ?? null]);
  const total = rows.reduce((s, x) => s + Number(x.service_revenue), 0);
  res.json({ from, commission_rate: COMMISSION_RATE, service_revenue: total, commission: Math.round(total * COMMISSION_RATE * 100) / 100, days: rows });
}));

// ---------------- Audit (Admin) ----------------
router.get('/audit-logs/actions', requireStaff('admin'), ah(async (_req, res) => {
  res.json((await query('SELECT DISTINCT action FROM audit_logs ORDER BY action')).rows.map((r) => r.action));
}));
router.get('/audit-logs', requireStaff('admin'), ah(async (req, res) => {
  const r = parse(range.extend({ action: z.string().optional() }), req.query);
  const { rows } = await query(
    `SELECT a.*, s.staff_name FROM audit_logs a LEFT JOIN staff s USING (staff_id)
      WHERE ($1::date IS NULL OR a.acted_at >= $1::date) AND ($2::date IS NULL OR a.acted_at < $2::date + 1)
        AND ($3::text IS NULL OR a.action = $3)
      ORDER BY a.acted_at DESC LIMIT 500`, [r.from ?? null, r.to ?? null, r.action ?? null]);
  res.json(rows);
}));
