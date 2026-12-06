import jwt from 'jsonwebtoken';
import { config } from '../config.js';
import { forbidden, unauthorized } from '../lib/errors.js';

// ลำดับสิทธิ์: Admin ⊇ Manager ⊇ Staff (Use Case Diagram ข้อ 1)
export const ROLE_LEVEL = { staff: 1, manager: 2, admin: 3 };

export function signAccessToken(payload) {
  return jwt.sign(payload, config.jwtSecret, { expiresIn: config.accessTokenTtl });
}

export function authenticate(req, _res, next) {
  const h = req.headers.authorization || '';
  const token = h.startsWith('Bearer ') ? h.slice(7) : null;
  if (!token) return next(unauthorized());
  try {
    req.user = jwt.verify(token, config.jwtSecret);
    return next();
  } catch {
    return next(unauthorized('Token หมดอายุหรือไม่ถูกต้อง'));
  }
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

export const requireStaff = (minRole = 'staff') => (req, _res, next) => {
  if (!req.user) return next(unauthorized());
  if (req.user.kind !== 'staff') return next(forbidden());
  if ((ROLE_LEVEL[req.user.role] || 0) < ROLE_LEVEL[minRole]) return next(forbidden(`ต้องเป็น ${minRole} ขึ้นไป`));
  return next();
};

export const requireCustomer = (req, _res, next) => {
  if (!req.user) return next(unauthorized());
  if (req.user.kind !== 'customer') return next(forbidden());
  return next();
};
