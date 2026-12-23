const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), vm = require('node:vm');

/** โหลด api-client.js ในหน้าเปล่า; reply(url, options) = คำตอบของเซิร์ฟเวอร์ (โยน error = เน็ตหลุด) */
function page(reply, session = { accessToken: 'old', refreshToken: 'refresh-token-1', user: { sub: 1 } }) {
  const store = new Map([['salon.customer.auth', JSON.stringify(session)]]);
  const localStorage = { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)), removeItem: (k) => store.delete(k) };
  const location = { pathname: '/account.html', search: '', hash: '', href: 'account.html' };
  const window = { SALON_API_URL: 'http://api.test', dispatchEvent() {} };
  const calls = [];
  const fetch = async (url, o) => {
    calls.push(url.replace('http://api.test/api', ''));
    const [status, body] = await reply(calls.at(-1), o, store);
    return { status, ok: status < 400, json: async () => body };
  };
  vm.runInNewContext(fs.readFileSync('api-client.js', 'utf8'), { window, document: { addEventListener() {} }, localStorage, location, fetch, Event, JSON });
  return { api: window.SalonApi.api, location, calls, session: () => JSON.parse(store.get('salon.customer.auth') ?? 'null') };
}
const token = (o) => o.headers.Authorization;
const expired = [401, { error: { message: 'หมดอายุ', code: 'UNAUTHORIZED' } }];

for (const [what, answer, status] of [
  ['the network drops', () => { throw new TypeError('Failed to fetch'); }, 0],
  ['the server is busy (429)', () => [429, {}], 429],
  ['the server is restarting (503)', () => [503, null], 503],
]) {
  test(`stays logged in when ${what} while renewing the login`, async () => {
    const p = page((path) => (path === '/auth/refresh' ? answer() : expired));
    await assert.rejects(p.api('/me'), (e) => e.status === status && /[\u0E00-\u0E7F]/.test(e.message));
    assert.equal(p.session()?.refreshToken, 'refresh-token-1');
    assert.equal(p.location.href, 'account.html');
  });
}

test('goes to the login page when the login has really ended', async () => {
  const p = page(() => expired);
  await assert.rejects(p.api('/me'), (e) => e.status === 401);
  assert.equal(p.session(), null);
  assert.match(p.location.href, /^login\.html\?next=account\.html&expired=1$/);
});

test('renews the login once and repeats the request', async () => {
  const p = page((path, o) => (path === '/auth/refresh' ? [200, { accessToken: 'new', refreshToken: 'refresh-token-2', user: { sub: 1 } }] : token(o) === 'Bearer new' ? [200, { ok: 1 }] : expired));
  assert.equal((await p.api('/me')).ok, 1);
  assert.deepEqual(p.calls, ['/me', '/auth/refresh', '/me']);
});

test('another tab renewed the login first: this tab uses the new login instead of logging out', async () => {
  const fresh = JSON.stringify({ accessToken: 'new', refreshToken: 'refresh-token-2', user: { sub: 1 } });
  // แท็บอื่นใช้ refresh token ไปแล้วระหว่างที่แท็บนี้กำลังขอ
  const p = page((path, o, store) => {
    if (path === '/auth/refresh') { store.set('salon.customer.auth', fresh); return expired; }
    return token(o) === 'Bearer new' ? [200, { ok: 1 }] : expired;
  });
  assert.equal((await p.api('/me')).ok, 1);
  assert.equal(p.session().accessToken, 'new');
  assert.equal(p.location.href, 'account.html');
});
