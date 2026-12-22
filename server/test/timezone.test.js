// ตรวจว่าทุก connection ใช้เวลาไทย แม้ฝั่งฐานข้อมูลตั้งค่าเริ่มต้นเป็น UTC หรือ URL มี options มาด้วย (อ่านอย่างเดียว ไม่แตะข้อมูล)
import 'dotenv/config';
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { createPool } from '../src/db/pool.js';

const base = new URL(process.env.TEST_DATABASE_URL || process.env.DATABASE_URL);
const withOptions = (opts) => { const u = new URL(base); u.searchParams.set('options', opts); return u.toString(); };
const pools = [];
const mk = (opts) => { const p = createPool(opts === undefined ? base.toString() : withOptions(opts)); pools.push(p); return p; };
after(() => Promise.all(pools.map((p) => p.end())));

const show = (pool, what) => Promise.all(Array.from({ length: 3 }, () => pool.query(`SELECT current_setting('${what}') AS v`))).then((r) => r.map((x) => x.rows[0].v));

test('every pooled connection runs in Asia/Bangkok', async () => {
  assert.deepEqual(await show(mk(), 'TimeZone'), Array(3).fill('Asia/Bangkok'));
});

test('a URL carrying options=-c TimeZone=UTC (simulated UTC backend) still ends up in Asia/Bangkok', async () => {
  assert.deepEqual(await show(mk('-c TimeZone=UTC'), 'TimeZone'), Array(3).fill('Asia/Bangkok'));
});

test('unrelated options in the URL survive next to the time zone', async () => {
  const pool = mk('-c application_name=tzprobe');
  assert.deepEqual(await show(pool, 'TimeZone'), Array(3).fill('Asia/Bangkok'));
  assert.deepEqual(await show(pool, 'application_name'), Array(3).fill('tzprobe'));
});
