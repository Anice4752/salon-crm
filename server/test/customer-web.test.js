// เว็บลูกค้า (customer-web): สมัคร/ล็อกอินด้วยเบอร์หรืออีเมล, ข้อมูลร้านสาธารณะ, นัดหลายบริการ
// ใช้ DATABASE_URL ตัวจริง (Neon ข้อมูลทดลอง — เจ้าของร้านอนุญาต 8 ธ.ค. 2026) แต่ไม่แตะข้อมูลของร้าน:
//  - ลูกค้าทดสอบใช้เบอร์ 0990000300–0990000309 / อีเมล @test.invalid และถูกลบก่อน-หลังทุกเทสต์
//  - การแก้ตารางร่วม (staff, services, appointments ของคนอื่น) ทำใน transaction ที่ ROLLBACK เสมอ
//  - ไม่เรียก endpoint ที่เขียน audit_logs (ลบไม่ได้)
import 'dotenv/config';
import { test, beforeEach, after } from 'node:test';
import assert from 'node:assert/strict';
import bcrypt from 'bcryptjs';

process.env.NODE_ENV = 'test'; // ปิด rate limit ของ /api/auth

const { default: request } = await import('supertest');
const { createApp } = await import('../src/app.js');
const { pool } = await import('../src/db/pool.js');
const { signAccessToken } = await import('../src/middleware/auth.js');

const app = createApp();
const TEST_PHONES = Array.from({ length: 10 }, (_, i) => `09900003${String(i).padStart(2, '0')}`);

async function inTx(fn) {
  const db = await pool.connect();
  try {
    await db.query('BEGIN');
    return await fn(db);
  } finally {
    await db.query('ROLLBACK');
    db.release();
  }
}

async function cleanup() {
  const ids = (await pool.query(
    `SELECT customer_id FROM customers WHERE phone = ANY($1) OR email LIKE '%@test.invalid'`, [TEST_PHONES],
  ).catch(async (e) => {
    if (e.code !== '42703') throw e; // ก่อน migration ยังไม่มีคอลัมน์ email
    return pool.query('SELECT customer_id FROM customers WHERE phone = ANY($1)', [TEST_PHONES]);
  })).rows.map((r) => r.customer_id);
  if (!ids.length) return;
  await pool.query('DELETE FROM appointments WHERE customer_id = ANY($1)', [ids]);
  await pool.query('DELETE FROM customer_vouchers WHERE customer_id = ANY($1)', [ids]);
  await pool.query('DELETE FROM refresh_tokens WHERE customer_id = ANY($1)', [ids]);
  await pool.query('DELETE FROM customers WHERE customer_id = ANY($1)', [ids]);
}

async function makeCustomer({ phone, name = 'ลูกค้าทดสอบ เว็บ', password = null, email = null }) {
  const hash = password ? await bcrypt.hash(password, 10) : null;
  const cols = email ? '(customer_name, phone, password_hash, email)' : '(customer_name, phone, password_hash)';
  const vals = email ? '($1,$2,$3,$4)' : '($1,$2,$3)';
  const params = email ? [name, phone, hash, email] : [name, phone, hash];
  const { rows: [c] } = await pool.query(`INSERT INTO customers ${cols} VALUES ${vals} RETURNING customer_id`, params);
  return c;
}

const customerAuth = (customerId) => ({
  Authorization: `Bearer ${signAccessToken({ kind: 'customer', sub: customerId, name: 'ลูกค้าทดสอบ เว็บ' })}`,
});

async function staffAuth() {
  const { rows: [s] } = await pool.query(
    `SELECT s.staff_id, s.staff_name FROM staff s JOIN roles r USING (role_id)
      WHERE s.is_active AND r.role_name = 'staff' ORDER BY s.staff_id LIMIT 1`);
  return { Authorization: `Bearer ${signAccessToken({ kind: 'staff', sub: s.staff_id, role: 'staff', name: s.staff_name })}` };
}

beforeEach(cleanup);
after(async () => { await cleanup(); await pool.end(); });

// ---------------- harness ----------------
test('harness: cleanup leaves no test customers', async () => {
  await makeCustomer({ phone: '0990000300' });
  await cleanup();
  const { rows: [r] } = await pool.query('SELECT count(*) AS n FROM customers WHERE phone = ANY($1)', [TEST_PHONES]);
  assert.equal(r.n, 0);
});

// ---------------- Task 1: migration ----------------
const rejectsWithCode = async (promise, code) => {
  await assert.rejects(promise, (e) => { assert.equal(e.code, code, e.message); return true; });
};

test('email is unique ignoring case', () => inTx(async (db) => {
  const ins = (phone) => db.query(`INSERT INTO customers (customer_name, phone) VALUES ('ทดสอบ', $1) RETURNING customer_id`, [phone]);
  const { rows: [a] } = await ins('0990000300');
  const { rows: [b] } = await ins('0990000301');
  await db.query(`UPDATE customers SET email='mali@test.invalid' WHERE customer_id=$1`, [a.customer_id]);
  await rejectsWithCode(db.query(`UPDATE customers SET email='MALI@test.invalid' WHERE customer_id=$1`, [b.customer_id]), '23505');
}));

test('media_consent only accepts known values', () => inTx(async (db) => {
  const { rows: [a] } = await db.query(`INSERT INTO customers (customer_name, phone) VALUES ('ทดสอบ', '0990000300') RETURNING customer_id`);
  await db.query(`UPDATE customers SET media_consent='anonymous' WHERE customer_id=$1`, [a.customer_id]);
  await rejectsWithCode(db.query(`UPDATE customers SET media_consent='public' WHERE customer_id=$1`, [a.customer_id]), '23514');
}));

test('appointment_services cascades on delete', () => inTx(async (db) => {
  const one = async (sql, p) => (await db.query(sql, p)).rows[0];
  const c = await one(`INSERT INTO customers (customer_name, phone) VALUES ('ทดสอบ', '0990000300') RETURNING customer_id`);
  const s1 = await one(`INSERT INTO services (service_name, price) VALUES ('ทดสอบ A', 100) RETURNING service_id`);
  const s2 = await one(`INSERT INTO services (service_name, price) VALUES ('ทดสอบ B', 200) RETURNING service_id`);
  const a = await one(`INSERT INTO appointments (customer_id, service_id, appointment_time) VALUES ($1,$2, NOW() + INTERVAL '1 day') RETURNING appointment_id`,
    [c.customer_id, s1.service_id]);
  await db.query('INSERT INTO appointment_services (appointment_id, service_id) VALUES ($1,$2),($1,$3)', [a.appointment_id, s1.service_id, s2.service_id]);
  await db.query('DELETE FROM appointments WHERE appointment_id=$1', [a.appointment_id]);
  const left = await one('SELECT count(*)::int AS n FROM appointment_services WHERE appointment_id=$1', [a.appointment_id]);
  assert.equal(left.n, 0);
}));
