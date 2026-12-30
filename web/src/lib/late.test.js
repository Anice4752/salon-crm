import { test } from 'node:test';
import assert from 'node:assert/strict';
import { arrivals, lateLevel, lateText, withoutTable } from './late.js';

test('late from 15 minutes, overdue from 30; not yet due or not waiting = nothing', () => {
  assert.deepEqual([null, undefined, -20, 0, 14, 15, 29, 30, 500].map(lateLevel), [null, null, null, null, null, 'late', 'late', 'overdue', 'overdue']);
  assert.equal(lateText(20), 'สาย 20 นาที');
  assert.equal(lateText(65), 'สาย 1 ชม. 5 นาที');
  assert.equal(lateText(1440), 'เลยวันนัดแล้ว');
});

test('who may be sitting down: this table first, then bookings without a table near their time', () => {
  const a = (id, table_number, late_minutes, status = 'CONFIRMED') => ({ id, table_number, late_minutes, status });
  const ids = (list, t) => arrivals(list, t).map((x) => x.id);
  const list = [a(1, null, 5), a(2, 'T01', -300), a(3, 'T02', 0), a(4, null, -61), a(5, 'T01', 40, 'NO_SHOW'), a(6, 'T01', null)];
  assert.deepEqual(ids(list, 'T01'), [2, 1]);
  assert.deepEqual(ids([1, 2, 3, 4].map((i) => a(i, 'T01', 0)), 'T01'), [1, 2, 3]);
  assert.deepEqual(ids(null, 'T01'), []);
  assert.deepEqual(withoutTable(list).map((x) => x.id), [1, 4]);
  assert.deepEqual(withoutTable(null), []);
  // โต๊ะที่จองไว้ถูกปิดใช้งาน = ไม่มีโต๊ะ: ต้องยังเห็นชื่อ และเปิดให้ที่โต๊ะอื่นได้
  const off = [{ ...a(7, 'T09', 0), table_active: false }, { ...a(8, 'T01', 0), table_active: true }];
  assert.deepEqual(withoutTable(off).map((x) => x.id), [7]);
  assert.deepEqual(ids(off, 'T01'), [8, 7]);
});
