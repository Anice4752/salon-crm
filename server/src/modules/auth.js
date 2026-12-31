import { Router } from 'express';
import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { query, withTransaction } from '../db/pool.js';
import { config } from '../config.js';
import { ah, badRequest, conflict, unauthorized } from '../lib/errors.js';
import { parse } from '../lib/validate.js';
import { audit } from '../lib/audit.js';
import { authenticate, signAccessToken } from '../middleware/auth.js';
import { hasHealthAnswers, healthSchema } from '../lib/health-answers.js';
import { addHealthRecord, assertHealthConsent } from '../lib/health-records.js';
import { toPhone } from '../lib/phone.js';
import { dobSchema, PROFILE_FIELDS, assertEmailFree, profileFieldsSchema } from '../lib/customer-fields.js';

export const router = Router();

const hashToken = (t) => crypto.createHash('sha256').update(t).digest('hex');

async function issueTokens(db, { staffId = null, customerId = null }, claims) {
  const refreshToken = crypto.randomBytes(40).toString('hex');
  await db.query(
    `INSERT INTO refresh_tokens (token_hash, staff_id, customer_id, expires_at)
     VALUES ($1,$2,$3, NOW() + ($4 || ' days')::interval)`,
    [hashToken(refreshToken), staffId, customerId, String(config.refreshTokenDays)],
  );
  return { accessToken: signAccessToken(claims), refreshToken };
}

const staffClaims = (s) => ({ kind: 'staff', sub: s.staff_id, role: s.role_name, name: s.staff_name });
const customerClaims = (c) => ({ kind: 'customer', sub: c.customer_id, name: c.customer_name });

// ---------- Staff login ----------
router.post('/staff/login', ah(async (req, res) => {
  const { username, password } = parse(z.object({ username: z.string().trim().min(1), password: z.string().min(1) }), req.body);
  const { rows } = await query(
    `SELECT sc.*, s.staff_name, s.is_active, r.role_name
       FROM staff_credentials sc JOIN staff s USING (staff_id) JOIN roles r USING (role_id)
      WHERE LOWER(sc.username) = LOWER($1) ORDER BY (sc.username = $1) DESC LIMIT 1`, [username], // แป้นมือถือชอบขึ้นต้นตัวใหญ่
  );
  const cred = rows[0];
  if (!cred) throw unauthorized('ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง');
  if (cred.is_locked) throw unauthorized('บัญชีถูกล็อก กรุณาติดต่อผู้ดูแลระบบ');
  if (!cred.is_active) throw unauthorized('บัญชีนี้ถูกปิดใช้งาน');

  const ok = await bcrypt.compare(password, cred.password_hash);
  if (!ok) {
    const attempts = cred.failed_attempts + 1;
    const lock = attempts >= config.maxLoginAttempts;
    await query('UPDATE staff_credentials SET failed_attempts=$1, is_locked=$2 WHERE credential_id=$3', [attempts, lock, cred.credential_id]);
    if (lock) await audit({ query }, { staffId: cred.staff_id, action: 'ACCOUNT_LOCKED', targetType: 'staff', targetId: cred.staff_id, ip: req.ip });
    throw unauthorized(lock ? 'ใส่รหัสผิดเกินกำหนด บัญชีถูกล็อก' : 'ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง');
  }

  const tokens = await withTransaction(async (db) => {
    await db.query('UPDATE staff_credentials SET failed_attempts=0, last_login=NOW() WHERE credential_id=$1', [cred.credential_id]);
    await audit(db, { staffId: cred.staff_id, action: 'LOGIN', targetType: 'staff', targetId: cred.staff_id, ip: req.ip });
    return issueTokens(db, { staffId: cred.staff_id }, staffClaims(cred));
  });
  res.json({ ...tokens, user: staffClaims(cred) });
}));

// ---------- Customer self-registration (QR) FR-09 ----------
const registerSchema = z.object({
  customer_name: z.string().trim().min(1).max(100),
  phone: z.preprocess(toPhone, z.string().regex(/^0\d{8,9}$/, 'เบอร์โทรไม่ถูกต้อง')),
  password: z.string().min(6, 'รหัสผ่านอย่างน้อย 6 ตัวอักษร'),
  dob: dobSchema.optional().nullable(),
  address: z.string().max(500).optional().nullable(),
  pdpa_consent: z.literal(true, { error: 'ต้องยินยอมการเก็บข้อมูลส่วนบุคคล' }),
  health: healthSchema.optional().nullable(),   // คำตอบส่วนข้อมูลสุขภาพของฟอร์มสมัคร (เว็บลูกค้า)
  health_consent: z.boolean().optional(),       // ยินยอมให้ร้านเก็บข้อมูลสุขภาพ (บังคับเมื่อตอบข้อมูลสุขภาพ)
}).extend(profileFieldsSchema.shape);

// สมัครสมาชิกมีทางเดียวคือเว็บลูกค้า (spec ส่วนที่ 5) → ถ้าตอบข้อมูลสุขภาพต้องยินยอม แล้วคำตอบเก็บเป็นฉบับแรก (ไม่ตอบ = ไม่เก็บ ไม่ต้องยินยอม) ไม่เขียนลงช่อง allergies ของพนักงาน
router.post('/customer/register', ah(async (req, res) => {
  const d = parse(registerSchema, req.body);
  const withHealth = hasHealthAnswers(d.health);
  if (withHealth) assertHealthConsent(d.health, d.health_consent);
  const hash = await bcrypt.hash(d.password, 10);
  const profile = PROFILE_FIELDS.map((f) => d[f] ?? null);
  const result = await withTransaction(async (db) => {
    const existing = await db.query('SELECT customer_id, password_hash FROM customers WHERE phone=$1 FOR UPDATE', [d.phone]);
    const row = existing.rows[0];
    if (row?.password_hash) throw conflict('เบอร์โทรนี้ลงทะเบียนแล้ว กรุณาเข้าสู่ระบบ');
    await assertEmailFree(db, d.email, row?.customer_id ?? null);
    let c;
    if (row) {
      // ลูกค้าเก่าที่พนักงานสร้างไว้ให้ แต่ยังไม่มีรหัสผ่าน → ให้ตั้งรหัสเองได้ (ช่องที่ไม่ได้กรอกคงค่าเดิม)
      // ช่อง allergies ที่พนักงานเขียนไว้คงเดิม
      const sets = PROFILE_FIELDS.map((f, i) => `${f}=COALESCE($${i + 6}, ${f})`).join(', ');
      ({ rows: [c] } = await db.query(
        `UPDATE customers SET customer_name=$1, dob=$2, address=$3, password_hash=$4, pdpa_consent_at=NOW(), ${sets}
          WHERE customer_id=$5 RETURNING customer_id, customer_name`,
        [d.customer_name, d.dob || null, d.address || null, hash, row.customer_id, ...profile]));
    } else {
      const cols = PROFILE_FIELDS.join(', ');
      const vals = PROFILE_FIELDS.map((_, i) => `$${i + 6}`).join(', ');
      ({ rows: [c] } = await db.query(
        `INSERT INTO customers (customer_name, phone, dob, address, password_hash, pdpa_consent_at, ${cols})
         VALUES ($1,$2,$3,$4,$5,NOW(), ${vals}) RETURNING customer_id, customer_name`,
        [d.customer_name, d.phone, d.dob || null, d.address || null, hash, ...profile]));
    }
    if (withHealth) await addHealthRecord(db, c.customer_id, d.health, 'register');
    const tokens = await issueTokens(db, { customerId: c.customer_id }, customerClaims(c));
    return { ...tokens, user: customerClaims(c) };
  });
  res.status(201).json(result);
}));

router.post('/customer/login', ah(async (req, res) => {
  // identifier = เบอร์โทรหรืออีเมล (เว็บลูกค้า); phone = แบบเดิมของเว็บ React / แอปมือถือ
  const d = parse(z.object({ identifier: z.string().optional(), phone: z.string().optional(), password: z.string() })
    .refine((v) => (v.identifier ?? v.phone ?? '').trim() !== '', { message: 'กรุณากรอกเบอร์โทรหรืออีเมล', path: ['identifier'] }), req.body);
  const id = (d.identifier ?? d.phone).trim();
  const { rows: [c] } = id.includes('@')
    ? await query('SELECT * FROM customers WHERE LOWER(email) = LOWER($1)', [id])
    : await query('SELECT * FROM customers WHERE phone=$1', [toPhone(id)]);
  if (!c || !c.password_hash || !(await bcrypt.compare(d.password, c.password_hash))) {
    throw unauthorized('เบอร์โทร/อีเมลหรือรหัสผ่านไม่ถูกต้อง');
  }
  const tokens = await issueTokens({ query }, { customerId: c.customer_id }, customerClaims(c));
  res.json({ ...tokens, user: customerClaims(c) });
}));

// ---------- Refresh & logout ----------
router.post('/refresh', ah(async (req, res) => {
  const { refreshToken } = parse(z.object({ refreshToken: z.string().min(10) }), req.body);
  const result = await withTransaction(async (db) => {
    const { rows: [t] } = await db.query(
      `SELECT * FROM refresh_tokens WHERE token_hash=$1 AND revoked_at IS NULL AND expires_at > NOW() FOR UPDATE`,
      [hashToken(refreshToken)]);
    if (!t) throw unauthorized('Session หมดอายุ กรุณาเข้าสู่ระบบใหม่');
    await db.query('UPDATE refresh_tokens SET revoked_at=NOW() WHERE token_id=$1', [t.token_id]); // rotate
    if (t.staff_id) {
      const { rows: [s] } = await db.query(
        `SELECT s.*, r.role_name, sc.is_locked FROM staff s JOIN roles r USING (role_id)
           LEFT JOIN staff_credentials sc USING (staff_id) WHERE s.staff_id=$1`, [t.staff_id]);
      if (!s || !s.is_active || s.is_locked) throw unauthorized('บัญชีถูกปิดใช้งาน');
      return { ...(await issueTokens(db, { staffId: s.staff_id }, staffClaims(s))), user: staffClaims(s) };
    }
    const { rows: [c] } = await db.query('SELECT * FROM customers WHERE customer_id=$1', [t.customer_id]);
    if (!c) throw unauthorized();
    return { ...(await issueTokens(db, { customerId: c.customer_id }, customerClaims(c))), user: customerClaims(c) };
  });
  res.json(result);
}));

router.post('/logout', ah(async (req, res) => {
  const { refreshToken } = req.body || {};
  if (refreshToken) await query('UPDATE refresh_tokens SET revoked_at=NOW() WHERE token_hash=$1', [hashToken(refreshToken)]);
  res.json({ ok: true });
}));

router.get('/me', authenticate, (req, res) => res.json({ user: req.user }));

router.post('/staff/change-password', authenticate, ah(async (req, res) => {
  if (req.user.kind !== 'staff') throw badRequest('ใช้ได้เฉพาะพนักงาน');
  const { oldPassword, newPassword } = parse(z.object({ oldPassword: z.string(), newPassword: z.string().min(8) }), req.body);
  const { rows: [cred] } = await query('SELECT * FROM staff_credentials WHERE staff_id=$1', [req.user.sub]);
  if (!cred || !(await bcrypt.compare(oldPassword, cred.password_hash))) throw badRequest('รหัสผ่านเดิมไม่ถูกต้อง'); // 400: ถ้าเป็น 401 หน้าเว็บจะเข้าใจว่าหมดเวลาเข้าสู่ระบบ
  const hash = await bcrypt.hash(newPassword, 10);
  // เครื่องอื่นที่ล็อกอินค้างไว้หลุดทั้งหมด เครื่องนี้ได้ token ใหม่ ใช้งานต่อได้เลย
  const session = await withTransaction(async (db) => {
    await db.query('UPDATE staff_credentials SET password_hash=$1 WHERE staff_id=$2', [hash, req.user.sub]);
    await db.query('UPDATE refresh_tokens SET revoked_at=NOW() WHERE staff_id=$1 AND revoked_at IS NULL', [req.user.sub]);
    await audit(db, { staffId: req.user.sub, action: 'CHANGE_PASSWORD', targetType: 'staff', targetId: req.user.sub, ip: req.ip });
    const { rows: [s] } = await db.query('SELECT s.staff_id, s.staff_name, r.role_name FROM staff s JOIN roles r USING (role_id) WHERE s.staff_id=$1', [req.user.sub]);
    return { ...(await issueTokens(db, { staffId: s.staff_id }, staffClaims(s))), user: staffClaims(s) };
  });
  res.json({ ok: true, ...session });
}));
