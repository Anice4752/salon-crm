// BUG-07: บัญชีที่ถูกปิดหรือเปลี่ยนสิทธิ์ ต้องมีผลในคำขอถัดไป (ไม่รอโทเค็นหมดอายุ)
// เทสต์เส้นทางจริง (commit) จึงบังคับใช้ TEST_DATABASE_URL เท่านั้น และต้องรันหลัง core.test.js สร้าง schema แล้ว
import { test, after } from 'node:test';
import assert from 'node:assert/strict';

if (!process.env.TEST_DATABASE_URL) throw new Error('ต้องตั้ง TEST_DATABASE_URL (ฐานข้อมูลทดสอบ) — ห้ามใช้ DATABASE_URL จริง');
process.env.NODE_ENV = 'test';
process.env.DATABASE_URL = process.env.TEST_DATABASE_URL;

const { default: request } = await import('supertest');
const { createApp } = await import('../src/app.js');
const { signAccessToken } = await import('../src/middleware/auth.js');
const { pool } = await import('../src/db/pool.js');

const app = createApp();
after(() => pool.end());

const ROLE_ID = { admin: 1, manager: 2, staff: 3 };
async function withStaff(role, fn) {
  const { rows: [s] } = await pool.query(
    "INSERT INTO staff (staff_name, role_id, is_active) VALUES ('ทดสอบ BUG-07', $1, TRUE) RETURNING staff_id", [ROLE_ID[role]]);
  try {
    // โทเค็น "เก่า" ที่ออกตอนยังเป็นสิทธิ์เดิม
    const token = signAccessToken({ kind: 'staff', sub: s.staff_id, role, name: 'ทดสอบ BUG-07' });
    return await fn(s.staff_id, { Authorization: `Bearer ${token}` });
  } finally {
    await pool.query('DELETE FROM staff WHERE staff_id=$1', [s.staff_id]);
  }
}

test('an active staff token still works', () => withStaff('staff', async (_id, h) => {
  await request(app).get('/api/sessions').set(h).expect(200);
}));

test('disabling a staff member makes their old access token get 401 at once', () => withStaff('staff', async (id, h) => {
  await request(app).get('/api/sessions').set(h).expect(200);
  await pool.query('UPDATE staff SET is_active=FALSE WHERE staff_id=$1', [id]);
  const r = await request(app).get('/api/sessions').set(h).expect(401);
  assert.equal(r.body.error.code, 'UNAUTHORIZED');
  assert.match(r.body.error.message, /บัญชี/);
}));

test('demoting a manager to staff makes the old token get 403 on a manager route', () => withStaff('manager', async (id, h) => {
  await request(app).get('/api/dashboard').set(h).expect(200);
  await pool.query('UPDATE staff SET role_id=$1 WHERE staff_id=$2', [ROLE_ID.staff, id]);
  await request(app).get('/api/dashboard').set(h).expect(403);
}));

test('a deleted staff id gets 401, not 500', async () => {
  const token = signAccessToken({ kind: 'staff', sub: 987654, role: 'admin', name: 'ผี' });
  const r = await request(app).get('/api/sessions').set({ Authorization: `Bearer ${token}` }).expect(401);
  assert.equal(r.body.error.code, 'UNAUTHORIZED');
});

test('authenticate-guarded /auth/me also rejects a disabled account', () => withStaff('staff', async (id, h) => {
  await request(app).get('/api/auth/me').set(h).expect(200);
  await pool.query('UPDATE staff SET is_active=FALSE WHERE staff_id=$1', [id]);
  await request(app).get('/api/auth/me').set(h).expect(401);
}));
