// Shared Playwright fixtures. Import { test, expect } from here, never from '@playwright/test'.
//
// Login rate limit: server/src/middleware/login-limit.js allows 30 FAILED login/register attempts
// per IP per 15 min (on whenever NODE_ENV !== 'test'; the harness leaves NODE_ENV unset). Successful
// logins are not counted. So: UI tests reuse storageState via test.use({ role }) and only log in
// through the UI where login itself is under test; keep deliberate wrong-password attempts few.
//
// Fixtures:
//   role   (option)  'admin'|'manager'|'staff'|'staff2'|'customer'|undefined — sets storageState
//                    from e2e/.auth/<role>.json (refreshed automatically when the token is near expiry)
//   api(role)        -> Promise<APIRequestContext> on http://localhost:4000 with that role's Bearer
//                    token ('anon' = no token). Do NOT call /auth/logout or /auth/refresh with the
//                    shared tokens: that revokes the session every other test reuses.
//   db               -> { query(sql, params) } on the same Neon database the API uses
//   guard   (auto)   blocks *.onrender.com / *.vercel.app (any hit fails the test), records
//                    console.error, pageerror and responses >= 500 of the test's pages AND of every
//                    api(role) call (api-project tests included), attaches the
//                    list and asserts it is empty at the end. guard.allow(regex) whitelists entries a
//                    test provokes on purpose (matched against the entry text).
import { test as base, expect } from '@playwright/test';
import { query, close } from './lib/db.mjs';
import { authFor } from './global-setup.mjs';
import { API_URL } from './playwright.config.mjs';

const BLOCKED_GLOBS = ['**/*.onrender.com/**', '**/*.vercel.app/**'];
const isBlockedHost = (url) => {
  try { return /(^|\.)(onrender\.com|vercel\.app)$/i.test(new URL(url).hostname); } catch { return false; }
};

export async function installGuard(context, store) {
  const block = async (route) => {
    store.entries.push({ kind: 'blocked-remote', text: `${route.request().method()} ${route.request().url()}` });
    await route.abort('blockedbyclient');
  };
  for (const glob of BLOCKED_GLOBS) await context.route(glob, block);
  await context.route((url) => isBlockedHost(url.href), block); // also bare hosts / ws URLs the globs miss
  context.on('console', (msg) => {
    if (msg.type() !== 'error') return;
    const loc = msg.location();
    store.entries.push({ kind: 'console.error', text: msg.text(), where: `${msg.page()?.url() ?? '?'}${loc?.url ? ` @ ${loc.url}:${loc.lineNumber}` : ''}` });
  });
  context.on('weberror', (err) => {
    store.entries.push({ kind: 'pageerror', text: String(err.error()?.stack || err.error()), where: err.page()?.url() ?? '?' });
  });
  context.on('response', (res) => {
    if (res.status() < 500) return;
    let where = '?';
    try { where = res.frame().page().url(); } catch { /* service-worker responses have no frame */ }
    store.entries.push({ kind: `http-${res.status()}`, text: `${res.request().method()} ${res.url()}`, where });
  });
}

const API_VERBS = new Set(['fetch', 'get', 'post', 'put', 'patch', 'delete', 'head']);
/**
 * Wraps an APIRequestContext so every response >= 500 is pushed into the guard store
 * (the guard then fails the test at teardown, same as a page 5xx). Other members pass through.
 */
export function guardApiContext(ctx, store) {
  return new Proxy(ctx, {
    get(target, prop) {
      const v = Reflect.get(target, prop, target);
      if (typeof v !== 'function') return v;
      if (!API_VERBS.has(prop)) return v.bind(target);
      return async (...args) => {
        const res = await v.apply(target, args);
        if (res.status() >= 500) {
          const method = prop === 'fetch' ? (args[1]?.method || args[0]?.method?.() || 'GET') : prop.toUpperCase();
          store.entries.push({ kind: `http-${res.status()}`, text: `${String(method).toUpperCase()} ${res.url()}`, where: 'api()' });
        }
        return res;
      };
    },
  });
}

export const test = base.extend({
  role: [undefined, { option: true }],

  storageState: async ({ role, storageState }, use) => {
    if (!role || role === 'anon') return use(storageState);
    const { file } = await authFor(role);
    await use(file);
  },

  _guardStore: async ({}, use) => { await use({ entries: [], allow: [] }); },

  context: async ({ context, _guardStore }, use) => {
    await installGuard(context, _guardStore);
    await use(context);
  },

  guard: [async ({ _guardStore }, use, testInfo) => {
    const guard = {
      allow(re) { _guardStore.allow.push(re instanceof RegExp ? re : new RegExp(String(re))); },
      get entries() { return _guardStore.entries; },
    };
    await use(guard);
    const relevant = _guardStore.entries.filter((e) => !_guardStore.allow.some((re) => re.test(e.text)));
    if (_guardStore.entries.length) {
      await testInfo.attach('guard.json', { body: JSON.stringify(_guardStore.entries, null, 2), contentType: 'application/json' });
    }
    expect(relevant, `guard: blocked remote calls / console errors / 5xx (page or api()):\n${relevant.map((e) => `- [${e.kind}] ${e.text}${e.where ? ` (${e.where})` : ''}`).join('\n')}`).toEqual([]);
  }, { auto: true }],

  api: async ({ playwright, _guardStore }, use) => {
    const made = [];
    await use(async (role = 'anon') => {
      const headers = {};
      if (role !== 'anon') headers.Authorization = `Bearer ${(await authFor(role)).session.accessToken}`;
      const ctx = await playwright.request.newContext({ baseURL: API_URL, extraHTTPHeaders: headers });
      made.push(ctx);
      return guardApiContext(ctx, _guardStore);
    });
    await Promise.all(made.map((c) => c.dispose()));
  },

  db: [async ({}, use) => {
    await use({ query });
    await close();
  }, { scope: 'worker' }],
});

export { expect };
