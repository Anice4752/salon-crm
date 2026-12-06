// ตรวจว่าทุก connection ใช้เวลาไทย แม้ฝั่งฐานข้อมูลตั้งค่าเริ่มต้นเป็น UTC (อ่านอย่างเดียว ไม่แตะข้อมูล)
import 'dotenv/config';
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { createPool } from '../src/db/pool.js';

// จำลอง backend ที่ยังเป็น UTC (เหมือนกรณี pooler เก่า) ด้วย startup option
const url = new URL(process.env.DATABASE_URL);
url.searchParams.set('options', '-c TimeZone=UTC');
const pool = createPool(url.toString());
after(() => pool.end());

test('every pooled connection runs in Asia/Bangkok even if the server default is UTC', async () => {
  const rows = await Promise.all(Array.from({ length: 3 }, () => pool.query("SELECT current_setting('TimeZone') AS tz")));
  assert.deepEqual(rows.map((r) => r.rows[0].tz), ['Asia/Bangkok', 'Asia/Bangkok', 'Asia/Bangkok']);
});
