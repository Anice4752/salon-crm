// เวลารับจองแยกตามวัน (ผู้ใช้กำหนด 8 ธ.ค. 2026): จันทร์–เสาร์ 10:00–20:00, อาทิตย์ 13:00–20:00
// บริการต้องเสร็จก่อนร้านปิด — เทสต์ล้วน ไม่แตะฐานข้อมูล
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { hoursFor, assertWithinHours, localParts, parseShopHours, shopHoursText } from '../src/lib/hours.js';

const outside = (start, minutes) => assert.throws(() => assertWithinHours(start, minutes), (e) => e.status === 400 && e.code === 'OUTSIDE_HOURS');

test('Sunday opens 13:00, Monday opens 10:00, both close 20:00', () => {
  assert.deepEqual(hoursFor('2026-12-13'), { open: '13:00', close: '20:00' });
  assert.deepEqual(hoursFor('2026-12-14'), { open: '10:00', close: '20:00' });
  assert.deepEqual(hoursFor('2026-12-19'), { open: '10:00', close: '20:00' });
});

test('Sunday 12:59 is closed, 13:00 is open', () => {
  outside('2026-12-13T12:59:00', 30);
  assert.doesNotThrow(() => assertWithinHours('2026-12-13T13:00:00', 30));
});

test('service must finish by closing time', () => {
  assert.doesNotThrow(() => assertWithinHours('2026-12-14T17:00:00', 180));
  outside('2026-12-14T17:01:00', 180);
});

test('weekday before 10:00 is closed', () => {
  outside('2026-12-14T09:30:00', 30);
});

test('times with an offset are read as Bangkok wall time', () => {
  assert.deepEqual(localParts('2026-12-14T03:00:00Z'), { date: '2026-12-14', minutes: 600 });
  assert.deepEqual(localParts('2026-12-14T10:00:00+07:00'), { date: '2026-12-14', minutes: 600 });
  assert.deepEqual(localParts('2026-12-14T10:00:00'), { date: '2026-12-14', minutes: 600 });
  outside('2026-12-14T02:00:00Z', 30); // = 09:00 เวลาไทย
});

test('SHOP_HOURS format parses to the same 7 days as the default', () => {
  const parsed = parseShopHours('0=13:00-20:00;1-6=10:00-20:00');
  assert.equal(parsed.length, 7);
  assert.deepEqual(parsed[0], { open: '13:00', close: '20:00' });
  for (let d = 1; d <= 6; d++) assert.deepEqual(parsed[d], { open: '10:00', close: '20:00' });
});

test('hours text lists weekdays and Sunday', () => {
  assert.match(shopHoursText(), /จันทร์–เสาร์ 10:00–20:00 น\./);
  assert.match(shopHoursText(), /อาทิตย์ 13:00–20:00 น\./);
});

test('localTimestamp turns any accepted input into Bangkok wall time for storage', async () => {
  const { localTimestamp } = await import('../src/lib/hours.js');
  assert.equal(localTimestamp('2026-12-14T03:00:00Z'), '2026-12-14 10:00:00');
  assert.equal(localTimestamp('2026-12-14T10:00:00+07:00'), '2026-12-14 10:00:00');
  assert.equal(localTimestamp('2026-12-14T10:30:00'), '2026-12-14 10:30:00');
});

// BUG-17: ค่า SHOP_HOURS ผิด -> เตือนแล้วใช้ค่าเริ่มต้น ไม่ throw
const DEFAULT_HOURS = parseShopHours('0=13:00-20:00;1-6=10:00-20:00');
for (const bad of ['1-6=25:00-99:00', '1-6=20:00-10:00', '7=10:00-20:00', '1-6=10:60-20:00', '0=13:00-20:00;1-6=10:00-2000']) {
  test(`invalid SHOP_HOURS "${bad}" warns and falls back to the default`, () => {
    const warnings = [];
    const orig = console.warn;
    console.warn = (...a) => warnings.push(a.join(' '));
    let got;
    try { got = parseShopHours(bad); } finally { console.warn = orig; }
    assert.equal(warnings.length, 1);
    assert.match(warnings[0], /SHOP_HOURS/);
    assert.deepEqual(got, DEFAULT_HOURS);
  });
}

test('valid SHOP_HOURS does not warn', () => {
  const orig = console.warn; let n = 0; console.warn = () => { n++; };
  try { parseShopHours('1-5=09:00-18:00'); } finally { console.warn = orig; }
  assert.equal(n, 0);
});
