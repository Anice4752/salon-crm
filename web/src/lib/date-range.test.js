import { test } from 'node:test';
import assert from 'node:assert/strict';
import { rangeError } from './date-range.js';

test('a missing or reversed range says why; one day and a normal range are fine', () => {
  assert.match(rangeError('', '2026-12-22'), /ให้ครบ/);
  assert.match(rangeError('2026-12-01', ''), /ให้ครบ/);
  assert.match(rangeError('2026-12-22', '2026-12-01'), /สลับวันที่/);
  assert.equal(rangeError('2026-12-22', '2026-12-22'), '');
  assert.equal(rangeError('2025-12-31', '2026-01-01'), '');
});
