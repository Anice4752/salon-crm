// แก้ไขบิล: เลขที่บิลและบรรทัด "ใครถอย เมื่อไร เพราะอะไร" — รัน: node --test web/src/lib/bills.test.js
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { receiptNo, voidLine } from './bills.js';

test('receipt numbers are R + 6 digits', () => {
  assert.equal(receiptNo(123), 'R000123');
  assert.equal(receiptNo(1234567), 'R1234567');
});

test('void line says who, when and why', () => {
  assert.match(voidLine({ voided_by_name: 'สมชาย', voided_at: '2026-12-09T10:00:00+07:00', void_reason: 'คิดราคาผิด' }), /^ถอยโดย สมชาย · .+ · เหตุผล: คิดราคาผิด$/);
  assert.match(voidLine({ voided_by_name: null, voided_at: null, void_reason: 'x' }), /^ถอยโดย - · .* · เหตุผล: x$/);
});
