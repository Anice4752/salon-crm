import 'dotenv/config';

// เวลาไทยทั้งระบบ (รายงานรายวัน, CURRENT_DATE)
process.env.TZ = process.env.TZ || 'Asia/Bangkok';

const required = (name, fallback) => {
  const v = process.env[name] ?? fallback;
  if (v === undefined) throw new Error(`Missing env ${name}`);
  return v;
};

const DEFAULT_SHOP_HOURS = '0=13:00-20:00;1-6=10:00-20:00';

const validTime = (t) => {
  const m = t.match(/^(\d{2}):(\d{2})$/);
  return m && Number(m[1]) <= 23 && Number(m[2]) <= 59 ? Number(m[1]) * 60 + Number(m[2]) : null;
};

function parseHoursStrict(text) {
  const days = Array(7).fill(null);
  for (const part of String(text).split(';').map((s) => s.trim()).filter(Boolean)) {
    const m = part.match(/^(\d)(?:-(\d))?=(\d{2}:\d{2})-(\d{2}:\d{2})$/);
    if (!m) throw new Error(`รูปแบบไม่ถูกต้อง / bad format: "${part}"`);
    const from = Number(m[1]), to = Number(m[2] ?? m[1]);
    if (from > 6 || to > 6 || from > to) throw new Error(`วันต้องเป็น 0-6 / day must be 0-6: "${part}"`);
    const open = validTime(m[3]), close = validTime(m[4]);
    if (open === null || close === null) throw new Error(`เวลาไม่ถูกต้อง (ชั่วโมง 0-23, นาที 0-59) / invalid time: "${part}"`);
    if (open >= close) throw new Error(`เวลาเปิดต้องก่อนเวลาปิด / open must be before close: "${part}"`);
    for (let d = from; d <= to; d++) days[d] = { open: m[3], close: m[4] };
  }
  return days;
}

/**
 * เวลารับจองแยกตามวัน: "0=13:00-20:00;1-6=10:00-20:00" → [{open,close}|null ×7] (0 = อาทิตย์; วันที่ไม่ระบุ = ปิด)
 * ค่าผิด: เตือนด้วย console.warn แล้วใช้ค่าเริ่มต้น (ไม่ throw)
 */
export function parseShopHours(text) {
  try {
    return parseHoursStrict(text);
  } catch (e) {
    console.warn(`SHOP_HOURS ไม่ถูกต้อง ใช้ค่าเริ่มต้น "${DEFAULT_SHOP_HOURS}" แทน (SHOP_HOURS is invalid, using default) — ค่าที่ตั้ง: "${text}" — ${e.message}`);
    return parseHoursStrict(DEFAULT_SHOP_HOURS);
  }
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
  shopName: process.env.SHOP_NAME || 'MY88 SALON',
  // เวลารับจองแยกตามวัน 0=อาทิตย์ … 6=เสาร์ (ผู้ใช้กำหนด 8 ธ.ค. 2026: จันทร์–เสาร์ 10:00–20:00, อาทิตย์ 13:00–20:00)
  shopHours: parseShopHours(process.env.SHOP_HOURS || DEFAULT_SHOP_HOURS),
  // จองล่วงหน้าได้ไกลสุดกี่วัน (กันพิมพ์ปี พ.ศ. หรือปีผิด)
  bookingMaxDays: Number(process.env.BOOKING_MAX_DAYS) || 365,
  publicWebUrl: process.env.PUBLIC_WEB_URL || 'http://localhost:5173',
  line: {
    token: process.env.LINE_CHANNEL_ACCESS_TOKEN || '',
  },
  timezone: process.env.TZ,
};
