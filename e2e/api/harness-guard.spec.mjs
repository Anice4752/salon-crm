// Harness self-test: api(role) responses >= 500 reach the guard (fixtures.mjs guardApiContext).
// Uses a throwaway local HTTP server so no app endpoint has to be broken to prove it.
import http from 'node:http';
import { test, expect, guardApiContext } from '../fixtures.mjs';
import { customerApi } from '../lib/customer.mjs';

let server;
let base;
test.beforeAll(async () => {
  server = http.createServer((req, res) => {
    const status = req.url.startsWith('/boom') ? 500 : req.url.startsWith('/missing') ? 404 : req.url.startsWith('/gateway') ? 502 : 200;
    res.writeHead(status, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ status }));
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  base = `http://127.0.0.1:${server.address().port}`;
});
test.afterAll(async () => { await new Promise((r) => server.close(r)); });

test('guardApiContext records every verb that answers >= 500, and only those', async ({ playwright }) => {
  const store = { entries: [], allow: [] };
  const raw = await playwright.request.newContext();
  const ctx = guardApiContext(raw, store);
  try {
    expect((await ctx.get(`${base}/ok`)).status()).toBe(200);
    expect((await ctx.get(`${base}/missing`)).status()).toBe(404);
    expect((await ctx.get(`${base}/boom`)).status()).toBe(500);
    expect((await ctx.post(`${base}/boom`, { data: { a: 1 } })).status()).toBe(500);
    expect((await ctx.fetch(`${base}/gateway`, { method: 'put' })).status()).toBe(502);
    expect((await ctx.delete(`${base}/ok`)).status()).toBe(200);
    expect(store.entries).toEqual([
      { kind: 'http-500', text: `GET ${base}/boom`, where: 'api()' },
      { kind: 'http-500', text: `POST ${base}/boom`, where: 'api()' },
      { kind: 'http-502', text: `PUT ${base}/gateway`, where: 'api()' },
    ]);
    // non-verb members still work through the wrapper
    expect(typeof (await ctx.storageState())).toBe('object');
  } finally {
    await raw.dispose();
  }
});

test('api(role) feeds the test guard (allow() used here so this test itself passes)', async ({ api, guard }) => {
  const anon = await api('anon');
  expect((await anon.get(`${base}/boom`)).status()).toBe(500);
  expect(guard.entries).toEqual([{ kind: 'http-500', text: `GET ${base}/boom`, where: 'api()' }]);
  guard.allow(new RegExp(`${base.replace(/[.:/]/g, '\\$&')}/boom$`));
  // a real API call through the same wrapper is unaffected
  expect((await anon.get('/api/health')).status()).toBe(200);
});

test('api() never sends a request to a live domain: it throws and records blocked-remote (I2)', async ({ api, guard, playwright }) => {
  const anon = await api('anon');
  for (const url of ['https://salon-api.onrender.com/api/health', 'https://salon-web.vercel.app/', '//x.onrender.com/y']) {
    await expect(anon.get(url)).rejects.toThrow(/blocked-remote/);
  }
  await expect(anon.fetch('https://a.vercel.app/z', { method: 'POST' })).rejects.toThrow(/blocked-remote/);
  expect(guard.entries.map((e) => e.kind)).toEqual(['blocked-remote', 'blocked-remote', 'blocked-remote', 'blocked-remote']);
  expect(guard.entries[0].text).toBe('GET https://salon-api.onrender.com/api/health');
  expect(guard.entries[3].text).toBe('POST https://a.vercel.app/z');
  // the same wrapper is used by the helper contexts (customerApi / roleCtx)
  const c = await customerApi(playwright, 'http://127.0.0.1:1', { accessToken: 'x' });
  await expect(c.get('https://q.onrender.com/')).rejects.toThrow(/blocked-remote/);
  await c.dispose();
  guard.entries.length = 0; // the attempts above are the point of this test
});
