// BUG-09: ลูกค้าคนเดียวนั่งสองโต๊ะพร้อมกันไม่ได้ — เปิดโต๊ะพร้อมกัน 2 คำขอ ต้องได้ 201 หนึ่ง และ 409 หนึ่ง
// เทสต์นี้ commit จริง จึงบังคับใช้ TEST_DATABASE_URL เท่านั้น และต้องรันหลัง core.test.js สร้าง schema/seed แล้ว
import { test, after } from 'node:test';
import assert from 'node:assert/strict';

if (!process.env.TEST_DATABASE_URL) throw new Error('ต้องตั้ง TEST_DATABASE_URL (ฐานข้อมูลทดสอบ) — ห้ามใช้ DATABASE_URL จริง');
process.env.NODE_ENV = 'test';
process.env.DATABASE_URL = process.env.TEST_DATABASE_URL;

const { default: request } = await import('supertest');
const { createApp } = await import('../src/app.js');
const { signAccessToken } = await import('../src/middleware/auth.js');
const { pool } = await import('../src/db/pool.js');

after(() => pool.end());

const auth = (sub) => ({ Authorization: `Bearer ${signAccessToken({ kind: 'staff', sub, role: 'admin', name: 'test' })}` });

test('same customer, two tables at once: exactly one 201 and one 409 (x5)', async () => {
  const app = createApp();
  const made = { customers: [], tables: [] };
  const { rows: [{ staff_id: staffId }] } = await pool.query(`SELECT s.staff_id FROM staff s JOIN roles r USING (role_id) WHERE r.role_name='admin' AND s.is_active ORDER BY s.staff_id LIMIT 1`); // audit_logs ลบไม่ได้ จึงใช้พนักงานที่ seed ไว้
  try {
    for (let i = 1; i <= 5; i++) {
      const c = (await pool.query(`INSERT INTO customers (customer_name, phone) VALUES ('ทดสอบนั่งซ้อน', $1) RETURNING customer_id`, [`098${String(9000 + i).padStart(7, '0')}`])).rows[0].customer_id;
      made.customers.push(c);
      const [t1, t2] = [`ZD${i}A`, `ZD${i}B`];
      await pool.query(`INSERT INTO salon_tables (table_number) VALUES ($1), ($2)`, [t1, t2]);
      made.tables.push(t1, t2);
      const res = await Promise.all([
        request(app).post('/api/sessions').set(auth(staffId)).send({ table_number: t1, customer_id: c }),
        request(app).post('/api/sessions').set(auth(staffId)).send({ table_number: t2, customer_id: c }),
      ]);
      const codes = res.map((r) => r.status).sort();
      assert.deepEqual(codes, [201, 409], `try ${i}: ${JSON.stringify(res.map((r) => r.body))}`);
      assert.match(res.find((r) => r.status === 409).body.error.message, /[\u0E00-\u0E7F]/);
      const { rows } = await pool.query(`SELECT 1 FROM service_sessions WHERE customer_id=$1 AND status='OPEN'`, [c]);
      assert.equal(rows.length, 1, `try ${i}: open sessions`);
    }
  } finally {
    for (const c of made.customers) {
      await pool.query(`DELETE FROM order_details WHERE order_id IN (SELECT order_id FROM orders WHERE customer_id=$1)`, [c]);
      await pool.query(`UPDATE service_sessions SET order_id=NULL WHERE customer_id=$1`, [c]);
      await pool.query(`DELETE FROM orders WHERE customer_id=$1`, [c]);
      await pool.query(`DELETE FROM service_sessions WHERE customer_id=$1`, [c]);
      await pool.query(`DELETE FROM customers WHERE customer_id=$1`, [c]);
    }
    for (const t of made.tables) await pool.query(`DELETE FROM salon_tables WHERE table_number=$1`, [t]);
  }
});
