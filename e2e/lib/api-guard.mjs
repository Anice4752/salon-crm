// Guard wrapper for APIRequestContext (Playwright's context.route() never sees these requests).
// Shared by fixtures.mjs (api()), lib/customer.mjs (customerApi), ui/frontdesk/helpers.mjs (roleCtx) and specs.
//  - a request whose URL (resolved against the context's baseURL) is on *.onrender.com / *.vercel.app is NOT sent:
//    a 'blocked-remote' entry is pushed and an Error is thrown;
//  - every response >= 500 is pushed as `http-<status>` (same as a page 5xx).

export const isBlockedHost = (url) => {
  try { return /(^|\.)(onrender\.com|vercel\.app)$/i.test(new URL(url).hostname); } catch { return false; }
};

const API_VERBS = new Set(['fetch', 'get', 'post', 'put', 'patch', 'delete', 'head']);

export function guardApiContext(ctx, store, baseURL = '') {
  return new Proxy(ctx, {
    get(target, prop) {
      const v = Reflect.get(target, prop, target);
      if (typeof v !== 'function') return v;
      if (!API_VERBS.has(prop)) return v.bind(target);
      return async (...args) => {
        const first = args[0];
        const raw = typeof first === 'string' ? first : first?.url?.();
        const method = String(prop === 'fetch' ? (args[1]?.method || first?.method?.() || 'GET') : prop).toUpperCase();
        let abs = raw;
        try { abs = new URL(raw, baseURL || undefined).href; } catch { /* relative URL without a base: let Playwright report it */ }
        if (isBlockedHost(abs)) {
          store.entries.push({ kind: 'blocked-remote', text: `${method} ${abs}`, where: 'api()' });
          throw new Error(`blocked-remote: api request to ${abs} refused by the e2e guard (live domains are never contacted)`);
        }
        const res = await v.apply(target, args);
        if (res.status() >= 500) store.entries.push({ kind: `http-${res.status()}`, text: `${method} ${res.url()}`, where: 'api()' });
        return res;
      };
    },
  });
}
