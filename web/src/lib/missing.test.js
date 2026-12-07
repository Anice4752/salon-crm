import { test } from 'node:test';
import assert from 'node:assert/strict';
import { firstMissing } from './missing.js';

test('returns the message of the first unmet requirement', () => {
  assert.equal(firstMissing([[true, 'ก'], [false, 'เลือกลูกค้าก่อน'], [false, 'ใส่จำนวน']]), 'เลือกลูกค้าก่อน');
});

test('everything met gives null (button can be used)', () => {
  assert.equal(firstMissing([[true, 'ก'], [1, 'ข'], ['x', 'ค']]), null);
});

test('falsy values count as unmet: empty string, 0, null, undefined', () => {
  assert.equal(firstMissing([['', 'a']]), 'a');
  assert.equal(firstMissing([[0, 'b']]), 'b');
  assert.equal(firstMissing([[null, 'c']]), 'c');
  assert.equal(firstMissing([[undefined, 'd']]), 'd');
});

test('blank text after trim is unmet', () => {
  assert.equal(firstMissing([['   ', 'ใส่เหตุผล']]), 'ใส่เหตุผล');
});
