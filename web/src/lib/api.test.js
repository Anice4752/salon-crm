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

// ห้ามโชว์ "HTTP 429" ให้ผู้ใช้เห็น — ทุกสถานะต้องมีข้อความภาษาไทย
test('errors without a server message get a Thai message instead of "HTTP <code>"', async () => {
  for (const [status, re] of [[429, /บ่อยเกินไป/], [502, /เซิร์ฟเวอร์/], [404, /ไม่พบ/]]) {
    globalThis.fetch = async () => new Response('<html>busy</html>', { status });
    await assert.rejects(api('/x'), (e) => e.status === status && re.test(e.message) && !/HTTP/.test(e.message));
  }
});

// รีเฟรชโทเค็นไม่ผ่านเพราะเซิร์ฟเวอร์ยุ่ง (429/5xx) ต้องไม่เตะผู้ใช้ออกจากระบบ — ออกเฉพาะเมื่อ token ใช้ไม่ได้จริง (401/403)
test('a busy server during token refresh keeps the user logged in', async () => {
  const store = new Map();
  globalThis.localStorage = { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, v), removeItem: (k) => store.delete(k) };
  globalThis.window ??= new EventTarget();
  const { authStore, isSessionExpired } = await import('./api.js');
  const reply = (status, body = {}) => new Response(JSON.stringify(body), { status });
  for (const [refreshStatus, staysLoggedIn] of [[429, true], [503, true], [401, false]]) {
    authStore.set({ accessToken: 'old', refreshToken: 'refresh-token-123', user: { kind: 'staff' } });
    globalThis.fetch = async (url) => (String(url).includes('/auth/refresh') ? reply(refreshStatus) : reply(401));
    await assert.rejects(api('/tables'));
    assert.equal(!isSessionExpired(), staysLoggedIn, `refresh ${refreshStatus}`); // หมดอายุจริง = ถามรหัสใหม่ทับหน้าเดิม (ไม่เตะออก)
  }
});

test('expired staff login: user is kept, one event, no request storm, and a new login resumes', async () => {
  const store = {}; const events = [];
  globalThis.localStorage = { getItem: (k) => store[k] ?? null, setItem: (k, v) => { store[k] = v; }, removeItem: (k) => { delete store[k]; } };
  globalThis.window = { dispatchEvent: (e) => events.push(e.type) };
  const { authStore, isSessionExpired } = await import('./api.js');
  const session = { accessToken: 'a', refreshToken: 'r', user: { kind: 'staff', sub: 3, name: 'แนน' } };
  authStore.set(session);
  let calls = 0;
  globalThis.fetch = async () => { calls += 1; return new Response('{}', { status: 401 }); };
  await assert.rejects(api('/tables'), (e) => e.status === 401 && /เข้าสู่ระบบใหม่/.test(e.message));
  assert.equal(calls, 2); // คำขอ + refresh
  await assert.rejects(api('/tables'), (e) => e.status === 401);
  assert.equal(calls, 2);
  assert.equal(authStore.get().user.sub, 3);
  assert.equal(events.filter((t) => t === 'session-expired').length, 1);
  authStore.set(session);
  assert.equal(isSessionExpired(), false);
  // ลูกค้า (หน้า /c เดิม) ยังออกจากระบบเหมือนเดิม
  authStore.set({ ...session, user: { kind: 'customer', sub: 1 } });
  await assert.rejects(api('/me'));
  assert.equal(authStore.get(), null);
});
