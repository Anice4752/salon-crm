import { test } from 'node:test';
import assert from 'node:assert/strict';
import { singleFlight } from './busy.js';

const deferred = () => { let resolve, reject; const promise = new Promise((a, b) => { resolve = a; reject = b; }); return { promise, resolve, reject }; };

test('second call while first is pending is ignored', async () => {
  let calls = 0; const d = deferred();
  const run = singleFlight(() => { calls += 1; return d.promise; });
  const first = run();
  const second = await run();
  assert.equal(calls, 1);
  assert.equal(second, undefined);
  d.resolve('ok');
  assert.equal(await first, 'ok');
});

test('can run again after the first settles', async () => {
  let calls = 0;
  const run = singleFlight(async () => { calls += 1; });
  await run();
  await run();
  assert.equal(calls, 2);
});

test('runs again after a rejection and the rejection reaches the caller', async () => {
  let calls = 0;
  const run = singleFlight(async () => { calls += 1; if (calls === 1) throw new Error('boom'); return 'second'; });
  await assert.rejects(run(), /boom/);
  assert.equal(await run(), 'second');
});
