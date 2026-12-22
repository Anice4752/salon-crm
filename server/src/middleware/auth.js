import jwt from 'jsonwebtoken';
import { config } from '../config.js';
import { forbidden, unauthorized } from '../lib/errors.js';
import { query } from '../db/pool.js';

// ลำดับสิทธิ์: Admin ⊇ Manager ⊇ Staff (Use Case Diagram ข้อ 1)
export const ROLE_LEVEL = { staff: 1, manager: 2, admin: 3 };

export function signAccessToken(payload) {
  return jwt.sign(payload, config.jwtSecret, { expiresIn: config.accessTokenTtl });
}

/**
 * โทเค็นพนักงานต้องตรงกับฐานข้อมูลทุกคำขอ: ปิดบัญชี = เข้าไม่ได้ทันที, เปลี่ยนสิทธิ์ = มีผลทันที
 * (role ในโทเค็นอาจเก่า จึงใช้ role จาก DB แทน) — โทเค็นลูกค้าไม่แตะ
 */
async function syncStaffFromDb(req) {
  const u = req.user;
  if (!u || u.kind !== 'staff' || u.dbChecked) return;
  const { rows: [s] } = await query(
    'SELECT s.is_active, r.role_name FROM staff s LEFT JOIN roles r ON r.role_id = s.role_id WHERE s.staff_id = $1', [u.sub]);
  if (!s || s.is_active === false || !s.role_name) throw unauthorized('บัญชีนี้ถูกปิดหรือไม่มีอยู่ กรุณาเข้าสู่ระบบใหม่');
  u.role = s.role_name;
  Object.defineProperty(u, 'dbChecked', { value: true, enumerable: false });
}

export function authenticate(req, _res, next) {
  const h = req.headers.authorization || '';
  const token = h.startsWith('Bearer ') ? h.slice(7) : null;
  if (!token) return next(unauthorized());
  try {
    req.user = jwt.verify(token, config.jwtSecret);
  } catch {
    return next(unauthorized('Token หมดอายุหรือไม่ถูกต้อง'));
  }
  return syncStaffFromDb(req).then(() => next(), next);
}

/** อนุญาตพนักงานที่มีระดับ >= minRole */
/** แนบ req.user ถ้ามี token (ไม่บังคับ) */
export function optionalAuth(req, _res, next) {
  const h = req.headers.authorization || '';
  if (h.startsWith('Bearer ')) {
    try { req.user = jwt.verify(h.slice(7), config.jwtSecret); } catch { return next(unauthorized('Token หมดอายุหรือไม่ถูกต้อง')); }
  }
  return next();
}

export const requireStaff = (minRole = 'staff') => async (req, _res, next) => {
  if (!req.user) return next(unauthorized());
  if (req.user.kind !== 'staff') return next(forbidden());
  try { await syncStaffFromDb(req); } catch (e) { return next(e); }
  if ((ROLE_LEVEL[req.user.role] || 0) < ROLE_LEVEL[minRole]) return next(forbidden(`ต้องเป็น ${minRole} ขึ้นไป`));
  return next();
};

export const requireCustomer = (req, _res, next) => {
  if (!req.user) return next(unauthorized());
  if (req.user.kind !== 'customer') return next(forbidden());
  return next();
};
