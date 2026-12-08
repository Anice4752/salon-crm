import 'dotenv/config';

// เวลาไทยทั้งระบบ (รายงานรายวัน, CURRENT_DATE)
process.env.TZ = process.env.TZ || 'Asia/Bangkok';

const required = (name, fallback) => {
  const v = process.env[name] ?? fallback;
  if (v === undefined) throw new Error(`Missing env ${name}`);
  return v;
};

/**
 * เวลารับจองแยกตามวัน: "0=13:00-20:00;1-6=10:00-20:00" → [{open,close}|null ×7] (0 = อาทิตย์; วันที่ไม่ระบุ = ปิด)
 */
export function parseShopHours(text) {
  const days = Array(7).fill(null);
  for (const part of String(text).split(';').map((s) => s.trim()).filter(Boolean)) {
    const m = part.match(/^(\d)(?:-(\d))?=(\d{2}:\d{2})-(\d{2}:\d{2})$/);
    if (!m) throw new Error(`SHOP_HOURS ไม่ถูกต้อง: "${part}"`);
    const from = Number(m[1]), to = Number(m[2] ?? m[1]);
    for (let d = from; d <= to && d < 7; d++) days[d] = { open: m[3], close: m[4] };
  }
  return days;
}

export const config = {
  port: Number(process.env.PORT || 4000),
  databaseUrl: required('DATABASE_URL', 'postgres://postgres@localhost:5432/salon'),
  jwtSecret: required('JWT_SECRET', process.env.NODE_ENV === 'production' ? undefined : 'dev-secret-change-me'),
  accessTokenTtl: process.env.ACCESS_TOKEN_TTL || '15m',
  refreshTokenDays: Number(process.env.REFRESH_TOKEN_DAYS || 7),
  corsOrigins: (process.env.CORS_ORIGINS || 'http://localhost:5173,http://localhost:5174').split(',').map((s) => s.trim()),
  maxLoginAttempts: Number(process.env.MAX_LOGIN_ATTEMPTS || 5),
  promptpayId: process.env.PROMPTPAY_ID || '0812345678',
  shopName: process.env.SHOP_NAME || 'Salon CRM',
  // เวลารับจองแยกตามวัน 0=อาทิตย์ … 6=เสาร์ (ผู้ใช้กำหนด 8 ธ.ค. 2026: จันทร์–เสาร์ 10:00–20:00, อาทิตย์ 13:00–20:00)
  shopHours: parseShopHours(process.env.SHOP_HOURS || '0=13:00-20:00;1-6=10:00-20:00'),
  publicWebUrl: process.env.PUBLIC_WEB_URL || 'http://localhost:5173',
  line: {
    token: process.env.LINE_CHANNEL_ACCESS_TOKEN || '',
  },
  timezone: process.env.TZ,
};
