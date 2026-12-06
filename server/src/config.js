import 'dotenv/config';

// เวลาไทยทั้งระบบ (รายงานรายวัน, CURRENT_DATE)
process.env.TZ = process.env.TZ || 'Asia/Bangkok';

const required = (name, fallback) => {
  const v = process.env[name] ?? fallback;
  if (v === undefined) throw new Error(`Missing env ${name}`);
  return v;
};

export const config = {
  port: Number(process.env.PORT || 4000),
  databaseUrl: required('DATABASE_URL', 'postgres://postgres@localhost:5432/salon'),
  jwtSecret: required('JWT_SECRET', process.env.NODE_ENV === 'production' ? undefined : 'dev-secret-change-me'),
  accessTokenTtl: process.env.ACCESS_TOKEN_TTL || '15m',
  refreshTokenDays: Number(process.env.REFRESH_TOKEN_DAYS || 7),
  corsOrigins: (process.env.CORS_ORIGINS || 'http://localhost:5173').split(',').map((s) => s.trim()),
  maxLoginAttempts: Number(process.env.MAX_LOGIN_ATTEMPTS || 5),
  promptpayId: process.env.PROMPTPAY_ID || '0812345678',
  shopName: process.env.SHOP_NAME || 'Salon CRM',
  shopOpen: process.env.SHOP_OPEN || '09:00',   // เวลาเปิด-ปิดร้าน (รับนัดได้ในช่วงนี้)
  shopClose: process.env.SHOP_CLOSE || '20:00',
  publicWebUrl: process.env.PUBLIC_WEB_URL || 'http://localhost:5173',
  line: {
    token: process.env.LINE_CHANNEL_ACCESS_TOKEN || '',
  },
  cloudinaryUrl: process.env.CLOUDINARY_URL || '',
  timezone: process.env.TZ,
  uploadDir: process.env.UPLOAD_DIR || 'uploads',
};
