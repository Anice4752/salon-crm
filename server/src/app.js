import express from 'express';
import { loginLimiter } from './middleware/login-limit.js';
import cors from 'cors';
import helmet from 'helmet';
import { config } from './config.js';
import { shopHoursText } from './lib/hours.js';
import { optionalAuth } from './middleware/auth.js';
import { router as authRouter } from './modules/auth.js';
import { router as customersRouter, meRouter } from './modules/customers.js';
import { router as bookingRouter } from './modules/booking.js';
import { router as stockRouter } from './modules/stock.js';
import { router as receivingRouter } from './modules/receiving.js';
import { router as posRouter } from './modules/pos.js';
import { router as adminRouter } from './modules/admin.js';
import { router as publicRouter } from './modules/public.js';
import { HttpError, ah, notFound } from './lib/errors.js';
import { loadPhoto } from './lib/photos.js';
import { pool } from './db/pool.js';

export function createApp() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
  app.use(cors({
    origin: (origin, cb) => cb(null, !origin || config.corsOrigins.includes('*') || config.corsOrigins.includes(origin)),
    credentials: true,
  }));
  app.use(express.json({ limit: '1mb' }));
  // รูป Before/After จากฐานข้อมูล — ลิงก์ไม่เปลี่ยนเนื้อหา จึง cache ได้ยาว
  app.get('/api/photos/:id', ah(async (req, res) => {
    const p = await loadPhoto(req.params.id);
    if (!p) throw notFound('ไม่พบรูปภาพ');
    res.set('Cache-Control', 'public, max-age=31536000, immutable');
    res.type(p.content_type).send(p.data);
  }));

  app.get('/api/health', async (_req, res) => {
    await pool.query('SELECT 1');
    res.json({ ok: true, time: new Date().toISOString() });
  });

  app.get('/api/shop-info', (_req, res) => res.json({ shop_name: config.shopName, hours: config.shopHours, hours_text: shopHoursText() }));
  app.use('/api/public', publicRouter); // ข้อมูลร้านสำหรับเว็บลูกค้า (ไม่ต้องล็อกอิน)

  if (process.env.NODE_ENV !== 'test') app.use('/api/auth', loginLimiter());
  app.use('/api/auth', authRouter);

  app.use('/api', optionalAuth);
  app.use('/api/me', meRouter);
  app.use('/api/customers', customersRouter);
  app.use('/api', bookingRouter);   // /tables, /sessions, /appointments
  app.use('/api', stockRouter);     // /products, /presets, /alerts, /inventory-logs, /reports/usage, /purchase-orders
  app.use('/api', receivingRouter); // /receiving, /receiving/orders, /receiving/barcode
  app.use('/api', posRouter);       // /sessions/:id/quote|checkout, /orders, /promotions, /vouchers
  app.use('/api', adminRouter);     // /staff, /services, /tables, /dashboard, /reports/sales, /audit-logs

  app.use('/api', (_req, res) => res.status(404).json({ error: { code: 'NOT_FOUND', message: 'ไม่พบ endpoint' } }));

  // รูปแบบ error เดียวกันทั้งระบบ: { error: { code, message, details } }
  // eslint-disable-next-line no-unused-vars
  app.use((err, _req, res, _next) => {
    if (err instanceof HttpError) {
      return res.status(err.status).json({ error: { code: err.code, message: err.message, details: err.details } });
    }
    // body-parser: JSON เสีย / body ใหญ่เกิน — ตอบข้อความไทย ไม่ส่ง err.message (อังกฤษดิบ) กลับไป
    if (err.type === 'entity.parse.failed') {
      return res.status(400).json({ error: { code: 'BAD_REQUEST', message: 'รูปแบบข้อมูล (JSON) ไม่ถูกต้อง' } });
    }
    if (err.type === 'entity.too.large' || err.status === 413) {
      return res.status(413).json({ error: { code: 'PAYLOAD_TOO_LARGE', message: 'ข้อมูลที่ส่งมีขนาดใหญ่เกินไป' } });
    }
    if (err.status === 400) {
      return res.status(400).json({ error: { code: 'BAD_REQUEST', message: err.message } });
    }
    // ค่าที่ผ่านการตรวจแต่ฐานข้อมูลปฏิเสธ: id/ตัวเลขผิดรูป (22P02), วัน/เวลาไม่มีจริง (22007/22008), เลขเกินช่วง (22003)
    if (['22P02', '22007', '22008', '22003'].includes(err.code)) {
      return res.status(400).json({ error: { code: 'BAD_REQUEST', message: 'ข้อมูลไม่ถูกต้อง' } });
    }
    if (err.code === 'LIMIT_FILE_SIZE') return res.status(400).json({ error: { code: 'BAD_REQUEST', message: 'ไฟล์ใหญ่เกิน 8MB' } });
    if (err.code === '23505') return res.status(409).json({ error: { code: 'CONFLICT', message: 'ข้อมูลซ้ำกับที่มีอยู่' } });
    if (err.code === '23503') return res.status(400).json({ error: { code: 'BAD_REQUEST', message: 'ข้อมูลอ้างอิงไม่ถูกต้อง' } });
    if (err.code === '23514') return res.status(409).json({ error: { code: 'CONSTRAINT', message: 'ข้อมูลขัดกับเงื่อนไข (เช่น สต๊อกติดลบ)' } });
    console.error(err);
    return res.status(500).json({ error: { code: 'INTERNAL', message: 'เกิดข้อผิดพลาดในระบบ' } });
  });
  return app;
}
