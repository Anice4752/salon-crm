import { test } from 'node:test';
import assert from 'node:assert/strict';
import { birthdaySoonLabel } from './birthday.js';

test('countdown label: tomorrow, N days, nothing outside 7 days', () => {
  assert.equal(birthdaySoonLabel(1), 'พรุ่งนี้');
  assert.equal(birthdaySoonLabel(3), 'อีก 3 วัน');
  assert.equal(birthdaySoonLabel(6), 'อีก 6 วัน');
  assert.equal(birthdaySoonLabel(0), null); // วันนี้ใช้ป้าย "วันเกิดวันนี้"
  assert.equal(birthdaySoonLabel(7), null);
  assert.equal(birthdaySoonLabel(null), null);
});
