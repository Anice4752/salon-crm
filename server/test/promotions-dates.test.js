// BUG-08: โปรโมชันต้องส่งวันที่กลับเป็น YYYY-MM-DD ตรงกับที่บันทึก ไม่ว่า TZ ของเซิร์ฟเวอร์จะเป็นอะไร
// เทสต์นี้ commit จริง จึงบังคับใช้ TEST_DATABASE_URL เท่านั้น และลบแถวที่สร้างทิ้งท้าย
import { test, after } from 'node:test';
import assert from 'node:assert/strict';

if (!process.env.TEST_DATABASE_URL) throw new Error('ต้องตั้ง TEST_DATABASE_URL (ฐานข้อมูลทดสอบ) — ห้ามใช้ DATABASE_URL จริง');
process.env.NODE_ENV = 'test';
process.env.DATABASE_URL = process.env.TEST_DATABASE_URL;

const { default: request } = await import('supertest');
const { createApp } = await import('../src/app.js');
const { signAccessToken } = await import('../src/middleware/auth.js');
const { pool } = await import('../src/db/pool.js');

const NAME = 'ทดสอบวันที่โปรโมชัน BUG08';
after(async () => { await pool.query('DELETE FROM promotions WHERE promo_name=$1', [NAME]); await pool.end(); });

let auth;
async function mgr() {
  if (!auth) {
    const { rows: [s] } = await pool.query(`SELECT s.staff_id, s.staff_name FROM staff s JOIN roles r USING (role_id) WHERE s.is_active AND r.role_name = 'manager' ORDER BY s.staff_id LIMIT 1`);
    auth = { Authorization: `Bearer ${signAccessToken({ kind: 'staff', sub: s.staff_id, role: 'manager', name: s.staff_name })}` };
  }
  return auth;
}
const ymd = (offset) => { const d = new Date(Date.now() + offset * 86400000); return d.toISOString().slice(0, 10); };

test('BUG-08 promotion start/end dates come back as the same YYYY-MM-DD that was sent', async () => {
  const app = createApp();
  const start = ymd(2); const end = ymd(4);
  const body = { promo_name: NAME, discount_type: 'PERCENT', discount_value: 10, min_spend: 0, start_date: `${start}T00:00:00`, end_date: `${end}T23:59:59` };
  const created = await request(app).post('/api/promotions').set(await mgr()).send(body);
  assert.equal(created.status, 201);
  assert.equal(created.body.start_date, start);
  assert.equal(created.body.end_date, end);

  const list = (await request(app).get('/api/promotions').set(await mgr())).body.find((p) => p.promo_id === created.body.promo_id);
  assert.equal(list.start_date, start);
  assert.equal(list.end_date, end);
  assert.equal(list.is_current, false);

  const put = await request(app).put(`/api/promotions/${list.promo_id}`).set(await mgr())
    .send({ ...body, start_date: `${list.start_date}T00:00:00`, end_date: `${list.end_date}T23:59:59`, discount_value: 15 });
  assert.equal(put.status, 200);
  assert.equal(put.body.start_date, start);
  assert.equal(put.body.end_date, end);
});
