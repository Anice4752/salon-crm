// U8: ล้อเมาส์ต้องไม่เปลี่ยนตัวเลขในช่องที่เลือกอยู่
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { guardNumberWheel } from './number-wheel.js';

test('the wheel over the focused number box lets go of it; other boxes are left alone', () => {
  let on; const doc = { addEventListener: (_n, f) => { on = f; }, activeElement: null };
  guardNumberWheel(doc);
  const box = (type) => ({ type, blurred: 0, blur() { this.blurred += 1; } });
  const price = box('number'), name = box('text');
  doc.activeElement = price; on({ target: name }); assert.equal(price.blurred, 0);
  on({ target: price }); assert.equal(price.blurred, 1);
  doc.activeElement = name; on({ target: name }); assert.equal(name.blurred, 0);
});
