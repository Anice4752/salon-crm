import { test } from 'node:test';
import assert from 'node:assert/strict';
import { monthGrid, monthRange, shiftMonth } from './calendar.js';

test('monthGrid Dec 2026 starts on the Sunday before the 1st and rows have 7 days', () => {
  const g = monthGrid(2026, 11);
  assert.ok(g.every((r) => r.length === 7));
  assert.deepEqual(g[0][0], { date: '2026-11-29', inMonth: false });
  assert.equal(g.flat().find((c) => c.date === '2026-12-01').inMonth, true);
  assert.equal(g.at(-1).at(-1).date, '2027-01-02');
});

test('monthGrid Feb 2026 (Sun to Sat) is exactly 4 rows, all in month', () => {
  const g = monthGrid(2026, 1);
  assert.equal(g.length, 4);
  assert.ok(g.flat().every((c) => c.inMonth));
});

test('monthGrid includes leap day 2028-02-29', () => {
  assert.ok(monthGrid(2028, 1).flat().some((c) => c.date === '2028-02-29' && c.inMonth));
});

test('monthRange covers grid with exclusive end', () => {
  assert.deepEqual(monthRange(2026, 11), { from: '2026-11-29', to: '2027-01-03' });
});

test('shiftMonth crosses year boundaries', () => {
  assert.deepEqual(shiftMonth(2026, 11, 1), { year: 2027, month: 0 });
  assert.deepEqual(shiftMonth(2026, 0, -1), { year: 2025, month: 11 });
});
