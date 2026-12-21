// Unit tests for e2e/lib/dates.mjs — run: node --test e2e/lib/dates.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { bangkokNow, nextOpenSlot, closingSlot } from './dates.mjs';

const here = fileURLToPath(new URL('.', import.meta.url));

test('(a) Sunday 09:00 Bangkok, 120 min -> opens 13:00 same day', () => {
  assert.deepEqual(nextOpenSlot({ minutes: 120, from: '2026-12-27T09:00' }), { date: '2026-12-27', time: '13:00' });
});

test('(a2) same instant given with an explicit offset', () => {
  assert.deepEqual(nextOpenSlot({ minutes: 120, from: '2026-12-27T02:00:00Z' }), { date: '2026-12-27', time: '13:00' });
});

test('(b) Tuesday 19:30, 45 min -> next day 10:00', () => {
  assert.deepEqual(nextOpenSlot({ minutes: 45, from: '2026-12-22T19:30' }), { date: '2026-12-23', time: '10:00' });
});

test('(b2) at least one hour after now, aligned to 30-min steps from opening', () => {
  // Tue 11:10 -> earliest 12:10 -> next 30-min step 12:30
  assert.deepEqual(nextOpenSlot({ minutes: 60, from: '2026-12-22T11:10' }), { date: '2026-12-22', time: '12:30' });
  // service that cannot finish before close today rolls over
  assert.deepEqual(nextOpenSlot({ minutes: 120, from: '2026-12-22T17:30' }), { date: '2026-12-23', time: '10:00' });
});

test('weekday option restricts the day', () => {
  // from Tue 2026-12-22 -> next Sunday is 2026-12-27, opens 13:00
  assert.deepEqual(nextOpenSlot({ minutes: 60, from: '2026-12-22T08:00', weekday: 0 }), { date: '2026-12-27', time: '13:00' });
});

test('(c) closingSlot on Monday, 120 min -> 18:00', () => {
  const s = closingSlot({ minutes: 120, weekday: 1, from: '2026-12-22T08:00' });
  assert.deepEqual(s, { date: '2026-12-28', time: '18:00' });
  const live = closingSlot({ minutes: 120, weekday: 1 });
  assert.equal(live.time, '18:00');
  assert.equal(new Date(`${live.date}T00:00:00Z`).getUTCDay(), 1);
});

test('closingSlot today when still >= 1h ahead, otherwise a later day', () => {
  assert.deepEqual(closingSlot({ minutes: 60, from: '2026-12-22T10:00' }), { date: '2026-12-22', time: '19:00' });
  assert.deepEqual(closingSlot({ minutes: 60, from: '2026-12-22T18:30' }), { date: '2026-12-23', time: '19:00' });
});

test('live calls are never in the past (Bangkok time)', () => {
  const now = bangkokNow();
  assert.ok(now instanceof Date);
  const s = nextOpenSlot({ minutes: 30 });
  const slotWall = Date.parse(`${s.date}T${s.time}:00Z`);
  assert.ok(slotWall >= now.getTime() + 60 * 60 * 1000 - 1000, `${s.date} ${s.time} is not 1h after now`);
});

test('(d) results do not depend on the machine timezone', () => {
  const script = `
    import { nextOpenSlot, closingSlot, bangkokNow } from ${JSON.stringify(new URL('./dates.mjs', import.meta.url).href)};
    const n = bangkokNow();
    console.log(JSON.stringify([
      nextOpenSlot({ minutes: 120, from: '2026-12-27T09:00' }),
      nextOpenSlot({ minutes: 45, from: '2026-12-22T19:30' }),
      closingSlot({ minutes: 120, weekday: 1, from: '2026-12-22T08:00' }),
      Math.round(n.getTime() / 60000) - Math.round(Date.now() / 60000) + 0,
    ]));`;
  const outputs = ['UTC', 'America/New_York', 'Asia/Bangkok', 'Pacific/Kiritimati'].map((TZ) => {
    const r = spawnSync(process.execPath, ['--input-type=module', '-e', script], { cwd: here, env: { ...process.env, TZ }, encoding: 'utf8' });
    assert.equal(r.status, 0, r.stderr);
    return JSON.parse(r.stdout.trim());
  });
  for (const o of outputs) {
    assert.deepEqual(o.slice(0, 3), [
      { date: '2026-12-27', time: '13:00' }, { date: '2026-12-23', time: '10:00' }, { date: '2026-12-28', time: '18:00' },
    ]);
    assert.equal(o[3], outputs[0][3], 'bangkokNow() differs between machine timezones');
  }
});
