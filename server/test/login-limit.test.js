// กันเดารหัสผ่าน: นับเฉพาะ "เข้าสู่ระบบไม่สำเร็จ" ต่อ IP, ตอบข้อความภาษาไทย, และไม่นับ /refresh
// (ทุกเครื่องในร้านใช้ IP เดียวกันผ่าน wifi และรีเฟรชโทเค็นทุก 15 นาที — ถ้านับรวม คนจะโดนเตะออก)
// ไม่แตะฐานข้อมูล
import { test } from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import request from 'supertest';
import { loginLimiter } from '../src/middleware/login-limit.js';

function appWith(limit) {
  const app = express();
  app.use(express.json());
  const r = express.Router();
  r.post('/staff/login', (req, res) => (req.body.ok ? res.json({ ok: true }) : res.status(401).json({ error: { message: 'ผิด' } })));
  r.post('/refresh', (_req, res) => res.json({ ok: true }));
  app.use('/api/auth', loginLimiter({ limit }), r);
  return app;
}

test('failed logins over the limit get 429 with a Thai message', async () => {
  const app = appWith(2);
  await request(app).post('/api/auth/staff/login').send({}).expect(401);
  await request(app).post('/api/auth/staff/login').send({}).expect(401);
  const res = await request(app).post('/api/auth/staff/login').send({ ok: true }).expect(429);
  assert.equal(res.body.error.code, 'TOO_MANY_ATTEMPTS');
  assert.match(res.body.error.message, /บ่อยเกินไป/);
});

test('successful logins do not use up the limit', async () => {
  const app = appWith(2);
  for (let i = 0; i < 5; i++) await request(app).post('/api/auth/staff/login').send({ ok: true }).expect(200);
});

test('token refresh is never limited', async () => {
  const app = appWith(1);
  await request(app).post('/api/auth/staff/login').send({}).expect(401);
  for (let i = 0; i < 5; i++) await request(app).post('/api/auth/refresh').send({}).expect(200);
});
