import rateLimit from 'express-rate-limit';

/**
 * กันเดารหัสผ่าน: นับเฉพาะการเข้าสู่ระบบ/ลงทะเบียนที่ "ไม่สำเร็จ" ต่อ IP
 * - ไม่นับ /refresh, /logout, /me — ทุกเครื่องในร้านมักใช้ IP เดียวกัน (wifi ร้าน) และรีเฟรชโทเค็นทุก 15 นาที
 * - ตอบเป็นภาษาไทยในรูปแบบ error เดียวกับ API ส่วนอื่น
 */
export function loginLimiter({ limit = 30, windowMs = 15 * 60 * 1000 } = {}) {
  return rateLimit({
    windowMs, limit, standardHeaders: true, legacyHeaders: false,
    skipSuccessfulRequests: true,
    skip: (req) => !/\/(login|register)$/.test(req.path),
    handler: (_req, res) => res.status(429).json({ error: {
      code: 'TOO_MANY_ATTEMPTS',
      message: `ลองเข้าสู่ระบบบ่อยเกินไป กรุณารอ ${Math.round(windowMs / 60000)} นาทีแล้วลองใหม่`,
    } }),
  });
}
