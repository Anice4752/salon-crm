// รูปประกอบบริการเลือกตามชื่อบริการ/หมวด (ไม่ใช่ตามเลขบริการ) — ทำสีต้องไม่ได้รูปเล็บ
// รัน: node --test customer-web/tests/service-photo.test.cjs
const test = require('node:test');
const assert = require('node:assert/strict');
const { photoFor } = require('../service-photo.js');

test('hair services get hair photos', () => {
  assert.equal(photoFor('ทำสีปิดผมขาว', 'ทำสี'), 2);
  assert.equal(photoFor('ตัดผมชาย', 'ตัด'), 1);
  assert.equal(photoFor('ดัดผมธรรมชาติ', 'ดัด'), 3);
  assert.equal(photoFor('ยืดผมเคราติน', 'ยืด'), 4);
  assert.equal(photoFor('ทรีตเมนต์เคราติน', 'ทรีตเม้นท์'), 6);
});

test('nails, spa, lashes and wax get their own photos', () => {
  assert.equal(photoFor('ทาสีเจล', 'งานเล็บ'), 7);
  assert.equal(photoFor('ต่อเล็บ', 'งานเล็บ'), 8);
  assert.equal(photoFor('สปาเท้า', 'สปามือและเท้า'), 9);
  assert.equal(photoFor('ลิฟขนตา', 'ขนตาและคิ้ว'), 11);
  assert.equal(photoFor('แว็กซ์ขา', ''), 13);
});

test('unknown services fall back to the general salon photo', () => {
  assert.equal(photoFor('บริการพิเศษ', ''), 1);
  assert.equal(photoFor('', undefined), 1);
});
