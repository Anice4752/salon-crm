// วันเกิดลูกค้า: ใครเกิดวันนี้ / เดือนนี้ (เวลาไทย) — เทสต์ที่แตะ DB เป็นแบบอ่านอย่างเดียวหรือ ROLLBACK
import 'dotenv/config';
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import { pool } from '../src/db/pool.js';
import { createApp } from '../src/app.js';
import { signAccessToken } from '../src/middleware/auth.js';
import { birthdayFlags, birthdaysThisMonth, todayInBangkok } from '../src/lib/birthday.js';

after(() => pool.end());

test('birthday today, later this month and other months', () => {
  assert.deepEqual(birthdayFlags('1997-12-07', '2026-12-07'), { birthday_month: true, birthday_today: true, birthday_this_week: true, birthday_day: 7, birthday_in_days: 0 });
  assert.deepEqual(birthdayFlags('1997-12-10', '2026-12-07'), { birthday_month: true, birthday_today: false, birthday_this_week: true, birthday_day: 10, birthday_in_days: 3 });
  assert.equal(birthdayFlags('1997-12-14', '2026-12-07').birthday_this_week, false); // +7 วัน = ไม่ใช่สัปดาห์นี้
  assert.equal(birthdayFlags('1997-12-13', '2026-12-07').birthday_this_week, true); // +6 วัน
  assert.equal(birthdayFlags('1997-12-01', '2026-12-07').birthday_this_week, false); // ผ่านไปแล้ว
  assert.equal(birthdayFlags('1997-12-01', '2026-12-07').birthday_in_days, null);
  assert.equal(birthdayFlags('1997-12-08', '2026-12-07').birthday_in_days, 1); // พรุ่งนี้
  assert.deepEqual(birthdayFlags('1990-05-12', '2026-12-07'), { birthday_month: false, birthday_today: false, birthday_this_week: false, birthday_day: 12, birthday_in_days: null });
  assert.deepEqual(birthdayFlags(null, '2026-12-07'), { birthday_month: false, birthday_today: false, birthday_this_week: false, birthday_day: null, birthday_in_days: null });
});

test('Feb 29 birthday shows on Feb 28 in non-leap years', () => {
  assert.equal(birthdayFlags('2000-02-29', '2027-02-28').birthday_today, true);
  assert.equal(birthdayFlags('2000-02-29', '2027-02-28').birthday_day, 28);
  assert.equal(birthdayFlags('2000-02-29', '2028-02-28').birthday_today, false);
  assert.equal(birthdayFlags('2000-02-29', '2028-02-29').birthday_today, true);
});

test('today is the Bangkok date even when UTC is still yesterday', () => {
  assert.equal(todayInBangkok(new Date('2026-12-06T17:30:00Z')), '2026-12-07');
  assert.equal(todayInBangkok(new Date('2026-12-07T16:59:00Z')), '2026-12-07');
});

test('birthdaysThisMonth lists this month sorted by day with flags', async () => {
  const db = await pool.connect();
  try {
    await db.query('BEGIN');
    const add = (name, phone, dob) => db.query('INSERT INTO customers (customer_name, phone, dob) VALUES ($1,$2,$3) RETURNING customer_id', [name, phone, dob]).then((r) => r.rows[0].customer_id);
    const later = await add('ทดสอบเกิดเดือนนี้', '0990000401', '1995-12-10');
    const today = await add('ทดสอบเกิดวันนี้', '0990000402', '2001-12-07');
    const other = await add('ทดสอบเกิดเดือนอื่น', '0990000403', '2001-06-07');
    const none = await add('ทดสอบไม่มีวันเกิด', '0990000404', null);
    const rows = await birthdaysThisMonth(db, '2026-12-07');
    const ids = rows.map((r) => r.customer_id);
    assert.ok(ids.indexOf(today) < ids.indexOf(later), 'sorted by day');
    assert.ok(!ids.includes(other) && !ids.includes(none));
    const t = rows.find((r) => r.customer_id === today);
    assert.equal(t.phone, '0990000402');
    assert.equal(t.birthday_today, true);
    assert.equal(rows.find((r) => r.customer_id === later).birthday_this_week, true);
    assert.equal('dob' in t, false, 'no birth year sent to the screen');
  } finally {
    await db.query('ROLLBACK');
    db.release();
  }
});

test('GET /customers/birthdays is not captured by /customers/:id', async () => {
  const app = createApp();
  const token = signAccessToken({ kind: 'staff', sub: 1, role: 'staff', name: 'test' });
  const r = await request(app).get('/api/customers/birthdays').set('Authorization', `Bearer ${token}`);
  assert.equal(r.status, 200);
  assert.ok(Array.isArray(r.body));
  assert.equal((await request(app).get('/api/customers/birthdays')).status, 401);
});
