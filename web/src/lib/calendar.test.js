import { test } from 'node:test';
import assert from 'node:assert/strict';
import { monthGrid, monthRange, shiftMonth, groupByDay, visibleChips, dayForMonth, isSaneDay } from './calendar.js';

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

test('groupByDay keeps a 23:30 appointment on its own local day, sorted by time', () => {
  const g = groupByDay([
    { appointment_time: '2026-12-06T23:30:00', status: 'CONFIRMED' },
    { appointment_time: '2026-12-06T09:00:00', status: 'PENDING' },
    { appointment_time: '2026-12-07T00:15:00', status: 'CONFIRMED' },
  ]);
  assert.deepEqual(g['2026-12-06'].map((a) => a.appointment_time), ['2026-12-06T09:00:00', '2026-12-06T23:30:00']);
  assert.equal(g['2026-12-07'].length, 1);
});

test('visibleChips shows 3, active before cancelled, and reports the remainder', () => {
  const mk = (h, status = 'CONFIRMED') => ({ appointment_time: `2026-12-06T${h}:00:00`, status });
  const day = [mk('09'), mk('10', 'CANCELLED'), mk('11'), mk('12'), mk('13')];
  const { shown, more } = visibleChips(day, 3);
  assert.equal(shown.length, 3);
  assert.ok(shown.every((a) => a.status !== 'CANCELLED'));
  assert.equal(more, 2);
});

test('dayForMonth keeps selection inside the shown month: today if in it, else the 1st', () => {
  assert.equal(dayForMonth(2026, 11, '2026-12-06'), '2026-12-06');
  assert.equal(dayForMonth(2027, 0, '2026-12-06'), '2027-01-01');
});

test('isSaneDay rejects half-typed or absurd years', () => {
  assert.equal(isSaneDay('2026-12-06'), true);
  assert.equal(isSaneDay('0002-12-06'), false);
  assert.equal(isSaneDay('+20261-01-01'), false);
  assert.equal(isSaneDay(''), false);
});
