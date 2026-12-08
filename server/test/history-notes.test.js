// สูตรในประวัติทำผม (formula_notes) อ่านอย่างเดียว: เปลี่ยนได้ทางปุ่ม "แก้ไขสูตร" เท่านั้น (ผูกกับสต๊อก + audit)
// PUT /api/customers/history/:id ต้องไม่เขียนทับสูตร แต่ยังบันทึกสภาพเส้นผม/โน้ตการทำได้ตามปกติ
// ใช้ DATABASE_URL ตัวจริง แต่ลบแถวที่เทสต์สร้างทิ้งทุกครั้ง
import 'dotenv/config';
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { pool } from '../src/db/pool.js';
import { signAccessToken } from '../src/middleware/auth.js';

const app = createApp();
after(() => pool.end());

test('saving history notes ignores formula_notes so the formula cannot be typed over', async () => {
  const { rows: [h] } = await pool.query(
    `INSERT INTO service_history (formula_notes) VALUES ('สูตรจริง: สี 60 ml') RETURNING history_id`);
  const token = `Bearer ${signAccessToken({ kind: 'staff', sub: 1, role: 'staff', name: 'test' })}`;
  try {
    const r = await request(app).put(`/api/customers/history/${h.history_id}`).set('Authorization', token)
      .field('hair_condition', 'ผมแห้ง / ทิ้งไว้ 30 นาที')
      .field('formula_notes', 'สี 50 ml');
    assert.equal(r.status, 200, JSON.stringify(r.body));
    assert.equal(r.body.hair_condition, 'ผมแห้ง / ทิ้งไว้ 30 นาที');
    assert.equal(r.body.formula_notes, 'สูตรจริง: สี 60 ml');
    const { rows: [row] } = await pool.query('SELECT formula_notes FROM service_history WHERE history_id=$1', [h.history_id]);
    assert.equal(row.formula_notes, 'สูตรจริง: สี 60 ml');
  } finally {
    await pool.query('DELETE FROM service_history WHERE history_id=$1', [h.history_id]);
  }
});
