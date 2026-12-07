// ประวัติแพ้สารเคมี: คำตอบแบบ "ไม่มี/ไม่แพ้/None" ต้องไม่ทำให้ขึ้นแถบเตือนแพ้สาร
import 'dotenv/config';
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { normalizeAllergies } from '../src/lib/allergy.js';

test('clears no-allergy phrases', () => {
  for (const p of ['-', 'ไม่มี', 'ไม่แพ้', 'ไม่มีแพ้', 'ไม่มีแพ้อะไร', 'ไม่แพ้อะไร', 'ไม่มีประวัติแพ้', 'none', 'no', 'n/a', 'na', 'nil']) {
    assert.equal(normalizeAllergies(p), null, p);
  }
});

test('ignores case and surrounding spaces', () => {
  for (const p of ['  None ', 'NO', ' ไม่มี ']) assert.equal(normalizeAllergies(p), null, p);
});

test('empty or missing becomes null', () => {
  for (const p of ['', '   ', null, undefined]) assert.equal(normalizeAllergies(p), null, String(p));
});

test('keeps real allergies trimmed', () => {
  assert.equal(normalizeAllergies(' แพ้ PPD '), 'แพ้ PPD');
});

test('keeps text that only contains a phrase', () => {
  assert.equal(normalizeAllergies('ไม่มีแพ้ แต่ผิวแพ้ง่าย'), 'ไม่มีแพ้ แต่ผิวแพ้ง่าย');
});

// ---- ผ่าน API จริง (ใช้ DATABASE_URL แล้วลบข้อมูลที่สร้างทิ้ง) ----
const PHONE = '0990000001';
const { default: request } = await import('supertest');
const { createApp } = await import('../src/app.js');
const { pool } = await import('../src/db/pool.js');
const { signAccessToken } = await import('../src/middleware/auth.js');
// ใช้เส้นทาง /api/me (ลูกค้าแก้ข้อมูลตัวเอง) เพราะไม่เขียน audit_logs ซึ่งลบไม่ได้
const cleanup = () => pool.query('DELETE FROM customers WHERE phone=$1', [PHONE]);
after(async () => { await cleanup(); await pool.end(); });

test('saving "ไม่มี" as allergies stores no allergy', async () => {
  await cleanup();
  const { rows: [c] } = await pool.query(
    `INSERT INTO customers (customer_name, phone, allergies) VALUES ('ทดสอบแพ้', $1, 'แพ้ PPD') RETURNING customer_id`, [PHONE]);
  const token = `Bearer ${signAccessToken({ kind: 'customer', sub: c.customer_id, name: 'ทดสอบแพ้' })}`;
  const r = await request(createApp()).put('/api/me').set('Authorization', token)
    .send({ customer_name: 'ทดสอบแพ้', allergies: 'ไม่มี' });
  assert.equal(r.status, 200, JSON.stringify(r.body));
  assert.equal(r.body.allergies, null);
});
