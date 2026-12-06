import { test } from 'node:test';
import assert from 'node:assert/strict';
import { api, ApiError, netStatus } from './api.js';

test('network failure becomes a Thai ApiError with status 0 and reports offline', async () => {
  const seen = [];
  netStatus.addEventListener('change', (e) => seen.push(e.detail.online));
  globalThis.fetch = async () => { throw new TypeError('Failed to fetch'); };
  await assert.rejects(api('/tables'), (e) => e instanceof ApiError && e.status === 0 && /เชื่อมต่อ/.test(e.message));
  assert.deepEqual(seen, [false]);
  globalThis.fetch = async () => new Response('[]', { status: 200, headers: { 'Content-Type': 'application/json' } });
  assert.deepEqual(await api('/tables'), []);
  assert.deepEqual(seen, [false, true]);
});

test('server 5xx is reported as error but not as offline', async () => {
  const seen = [];
  netStatus.addEventListener('change', (e) => seen.push(e.detail.online));
  globalThis.fetch = async () => new Response(JSON.stringify({ error: { message: 'เกิดข้อผิดพลาดในระบบ' } }), { status: 500 });
  await assert.rejects(api('/x'), (e) => e.status === 500 && e.message === 'เกิดข้อผิดพลาดในระบบ');
  assert.deepEqual(seen, []);
});
