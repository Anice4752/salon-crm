import { test } from 'node:test';
import assert from 'node:assert/strict';
import { birthdayPromoWarning, birthdaySoonLabel } from './birthday.js';

test('countdown label: tomorrow, N days, nothing outside 7 days', () => {
  assert.equal(birthdaySoonLabel(1), 'พรุ่งนี้');
  assert.equal(birthdaySoonLabel(3), 'อีก 3 วัน');
  assert.equal(birthdaySoonLabel(6), 'อีก 6 วัน');
  assert.equal(birthdaySoonLabel(0), null); // วันนี้ใช้ป้าย "วันเกิดวันนี้"
  assert.equal(birthdaySoonLabel(7), null);
  assert.equal(birthdaySoonLabel(null), null);
});

test('birthday promotions warn outside the birth month or when the birthday is unknown; other promotions never do', () => {
  const march = { dob: '1992-03-05', birthday_month: false };
  assert.match(birthdayPromoWarning('วันเกิดลด 15%', march), /ลูกค้าเกิดเดือนมีนาคม/);
  assert.match(birthdayPromoWarning('Happy BIRTHDAY', march), /มีนาคม/);
  assert.match(birthdayPromoWarning('โปรเดือนเกิด', { dob: null, birthday_month: false }), /ยังไม่มีวันเกิด/);
  assert.equal(birthdayPromoWarning('วันเกิดลด 15%', { dob: '1992-03-05', birthday_month: true }), null);
  assert.equal(birthdayPromoWarning('ลดท้ายปี 10%', march), null);
  assert.equal(birthdayPromoWarning(undefined, march), null);
});
