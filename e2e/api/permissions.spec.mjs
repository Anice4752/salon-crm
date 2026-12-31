// Permission matrix + customer isolation + disabled-staff tokens (API project).
//
// ROUTES lists every route of server/src/app.js and server/src/modules/*.js (grep `r.(get|post|put|patch|delete)`)
// with the guard actually attached in the source:
//   public   = no auth middleware (optionalAuth only rejects a BAD token)
//   auth     = authenticate (any valid token, staff or customer)
//   customer = meRouter.use(requireCustomer)
//   staff | manager | admin = requireStaff(<minRole>)  (Admin ⊇ Manager ⊇ Staff, middleware/auth.js ROLE_LEVEL)
// Expected per role: anon -> 401 on anything not public; customer -> 403 on staff routes; staff/manager -> 403
// below their level; staff/admin -> 403 on /me. "Allowed" = any answer other than 401/403 (400/404/409 count:
// the request reached the handler) - and never >= 500 (the api() guard fails the test on any 5xx).
// Only reachability is tested: bodies are empty or harmless, ids never exist, so nothing real is changed.
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { test, expect } from '../fixtures.mjs';
import { STAFF, uniquePhone } from '../lib/accounts.mjs';
import { API_PREFIX, NO_ID, THAI, bearerCtx, expectThaiError, fakeIp, freeSlot, newCustomer, okJson, sellPackage, customerCtx } from './helpers.mjs';

const N = NO_ID;
const ROLES = ['anon', 'customer', 'staff', 'manager', 'admin'];
const LEVEL = { staff: 1, manager: 2, admin: 3 };

/** [method, path, guard, body?, opts?] — opts.ip: send a fake X-Forwarded-For (login/register: a 400 counts as a failed attempt) */
const ROUTES = [
  // app.js
  ['get', '/api/health', 'public'],
  ['get', '/api/shop-info', 'public'],
  ['get', '/api/photos/00000000-0000-0000-0000-000000000000', 'public'],
  // public.js (mounted before optionalAuth)
  ['get', '/api/public/catalog', 'public'],
  ['get', '/api/public/availability', 'public'],
  ['get', '/api/public/tables', 'public'],
  // auth.js
  ['post', '/api/auth/staff/login', 'public', {}, { ip: true }],
  ['post', '/api/auth/customer/register', 'public', {}, { ip: true }],
  ['post', '/api/auth/customer/login', 'public', {}, { ip: true }],
  ['post', '/api/auth/refresh', 'public', {}],
  ['post', '/api/auth/logout', 'public', {}],
  ['get', '/api/auth/me', 'auth'],
  ['post', '/api/auth/staff/change-password', 'auth', {}],
  // customers.js — meRouter (/api/me)
  ['get', '/api/me', 'customer'],
  ['put', '/api/me', 'customer', {}],
  ['put', '/api/me/health', 'customer', { health: 'x' }], // invalid on purpose: never writes a health record
  ['get', '/api/me/appointments', 'customer'],
  ['get', '/api/me/vouchers', 'customer'],
  ['get', `/api/me/appointments/${N}/tables`, 'customer'],
  ['patch', `/api/me/appointments/${N}`, 'customer', {}],
  ['post', '/api/me/appointments', 'customer', {}],
  ['post', `/api/me/appointments/${N}/cancel`, 'customer', {}],
  ['get', '/api/me/notifications', 'customer'],
  ['post', '/api/me/notifications/read', 'customer', { up_to: 1 }],
  // customers.js — staff side (/api/customers)
  ['get', '/api/customers?q=zz', 'staff'],
  ['post', '/api/customers', 'staff', {}],
  ['get', '/api/customers/birthdays', 'staff'],
  ['get', `/api/customers/${N}`, 'staff'],
  ['post', `/api/customers/${N}/reset-password`, 'staff', {}],
  ['put', `/api/customers/${N}`, 'staff', {}],
  ['put', `/api/customers/history/${N}`, 'staff', {}],
  ['get', `/api/customers/${N}/vouchers`, 'staff'],
  ['post', `/api/customers/${N}/vouchers`, 'staff', {}],
  // booking.js
  ['get', '/api/tables', 'staff'],
  ['put', '/api/tables/ZZ-NONE/reserve', 'staff', {}],
  ['post', '/api/sessions', 'staff', {}],
  ['get', `/api/sessions/${N}`, 'staff'],
  ['patch', `/api/sessions/${N}`, 'staff', {}],
  ['put', `/api/sessions/${N}/lines/${N}/staff`, 'manager', {}],
  ['get', '/api/notifications', 'staff'],
  ['post', '/api/notifications/read', 'staff', { up_to: 1 }],
  ['get', '/api/sessions', 'staff'],
  ['post', `/api/sessions/${N}/presets`, 'staff', {}],
  ['post', `/api/sessions/${N}/services`, 'staff', {}],
  ['put', `/api/sessions/${N}/lines/${N}/formula`, 'staff', {}],
  ['post', `/api/sessions/${N}/products`, 'staff', {}],
  ['delete', `/api/sessions/${N}/lines/${N}`, 'manager', {}],
  ['post', `/api/sessions/${N}/cancel`, 'staff', {}],
  ['get', '/api/appointments', 'staff'],
  ['post', '/api/appointments', 'staff', {}],
  ['patch', `/api/appointments/${N}`, 'staff', {}],
  // stock.js
  ['get', '/api/products', 'staff'],
  ['post', '/api/products', 'admin', {}],
  ['put', `/api/products/${N}`, 'admin', {}],
  ['patch', `/api/products/${N}`, 'admin', {}],
  ['get', '/api/product-categories', 'staff'],
  ['post', '/api/product-categories', 'admin', {}],
  ['post', `/api/products/${N}/adjust`, 'staff', {}],
  ['get', '/api/presets', 'staff'],
  ['post', '/api/presets', 'admin', {}],
  ['put', `/api/presets/${N}`, 'admin', {}],
  ['get', `/api/presets/${N}/check`, 'staff'],
  ['get', '/api/alerts', 'staff'],
  ['post', '/api/alerts/read', 'staff', { ids: [-1] }], // ids:[-1] marks nothing (an empty body would mark ALL alerts read)
  ['get', '/api/inventory-logs?from=2000-01-01&to=2000-01-01', 'manager'],
  ['get', '/api/reports/usage?from=2000-01-01&to=2000-01-01', 'manager'],
  ['get', '/api/suppliers', 'manager'],
  ['post', '/api/suppliers', 'manager', {}],
  ['get', '/api/purchase-orders', 'manager'],
  ['post', '/api/purchase-orders', 'manager', {}],
  ['post', `/api/purchase-orders/${N}/receive`, 'staff', {}],
  ['post', `/api/purchase-orders/${N}/close`, 'manager', {}],
  // receiving.js
  ['get', '/api/receiving/orders', 'staff'],
  ['post', '/api/receiving', 'staff', {}],
  ['post', '/api/receiving/barcode', 'staff', {}],
  ['post', `/api/purchase-orders/${N}/cancel`, 'manager', {}],
  // pos.js
  ['post', `/api/sessions/${N}/quote`, 'staff', {}],
  ['post', `/api/sessions/${N}/checkout`, 'staff', {}],
  ['get', `/api/orders/${N}/receipt`, 'staff'],
  ['get', '/api/orders', 'staff'],
  ['post', `/api/orders/${N}/correct`, 'manager', {}],
  ['post', `/api/orders/${N}/void`, 'manager', {}],
  ['get', '/api/promotions', 'staff'],
  ['post', '/api/promotions', 'manager', {}],
  ['put', `/api/promotions/${N}`, 'manager', {}],
  ['patch', `/api/promotions/${N}`, 'manager', {}],
  ['get', '/api/packages/expiring', 'staff'],
  ['get', '/api/vouchers', 'public'],
  ['get', '/api/vouchers/all', 'admin'],
  ['get', `/api/vouchers/${N}/promptpay`, 'staff'],
  ['post', '/api/vouchers', 'admin', {}],
  ['put', `/api/vouchers/${N}`, 'admin', {}],
  ['patch', `/api/vouchers/${N}`, 'admin', {}],
  ['delete', `/api/vouchers/${N}`, 'admin', {}],
  // admin.js
  ['get', '/api/staff', 'staff'],
  ['post', '/api/staff', 'admin', {}],
  ['put', `/api/staff/${N}`, 'admin', {}],
  ['get', `/api/staff/${N}/waiting`, 'admin'],
  ['get', '/api/services', 'public'],
  ['get', '/api/service-categories', 'public'],
  ['post', '/api/service-categories', 'admin', {}],
  ['post', '/api/services', 'admin', {}],
  ['put', `/api/services/${N}`, 'admin', {}],
  ['patch', `/api/services/${N}`, 'admin', {}],
  ['get', '/api/tables/all', 'admin'],
  ['post', '/api/tables', 'admin', {}],
  ['put', '/api/tables/ZZ-NONE', 'admin', {}],
  ['get', '/api/dashboard', 'manager'],
  ['get', '/api/reports/sales?from=2000-01-01&to=2000-01-01', 'manager'],
  ['get', '/api/reports/profit?from=2000-01-01&to=2000-01-01', 'manager'],
  ['get', '/api/my-work?from=2000-01-01&to=2000-01-01', 'staff'],
  ['get', '/api/audit-logs?from=2000-01-01&to=2000-01-01', 'admin'],
  ['get', '/api/audit-logs/actions', 'admin'],
];

/** expected answer for a role: 'allowed' | 401 | 403 */
function expected(guard, role) {
  if (guard === 'public') return 'allowed';
  if (role === 'anon') return 401;
  if (guard === 'auth') return 'allowed';
  if (guard === 'customer') return role === 'customer' ? 'allowed' : 403;
  if (role === 'customer') return 403;
  return LEVEL[role] >= LEVEL[guard] ? 'allowed' : 403;
}

test.describe('permission matrix', () => {
  test('the matrix covers every route declared in the server source (and nothing else)', async () => {
    const dir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../server/src');
    // Every file in modules/ is read. A file that declares routes but has no mount below, or a router
    // variable this check does not know, is itself a failure (so a new module cannot slip past the matrix).
    const mounts = { 'admin.js': '/api', 'auth.js': '/api/auth', 'booking.js': '/api', 'customers.js': '/api/customers', 'pos.js': '/api', 'public.js': '/api/public', 'receiving.js': '/api', 'stock.js': '/api' };
    const star = (p) => p.replace(/:[A-Za-z]+/g, '*');
    const declared = [];
    const unknown = [];
    for (const f of (await fs.readdir(path.join(dir, 'modules'))).filter((n) => n.endsWith('.js')).sort()) {
      const src = await fs.readFile(path.join(dir, 'modules', f), 'utf8');
      for (const m of src.matchAll(/\b([A-Za-z_]\w*)\.(get|post|put|patch|delete)\(\s*'([^']+)'/g)) {
        if (!/[rR]outer$/.test(m[1])) continue;
        if (!(f in mounts) || !['router', 'meRouter'].includes(m[1])) { unknown.push(`${f}: ${m[1]}.${m[2]}('${m[3]}')`); continue; }
        const base = m[1] === 'meRouter' ? '/api/me' : mounts[f];
        declared.push(`${m[2].toUpperCase()} ${star(base + m[3]).replace(/\/$/, '')}`);
      }
    }
    expect(unknown, 'routes in a module file or router variable the self-check has no mount for (add it to mounts)').toEqual([]);
    const app = await fs.readFile(path.join(dir, 'app.js'), 'utf8');
    for (const m of app.matchAll(/app\.(get|post|put|patch|delete)\('([^']+)'/g)) declared.push(`${m[1].toUpperCase()} ${star(m[2])}`);
    const rows = ROUTES.map(([m, p]) => `${m.toUpperCase()} ${p.split('?')[0].replace(/\/(\d{6,}|ZZ-NONE|0{8}-[0-9a-f-]+)(?=\/|$)/g, '/*')}`);
    expect(declared.filter((d) => !rows.includes(d)), 'routes in the source without a row in ROUTES').toEqual([]);
    expect(rows.filter((r) => !declared.includes(r)), 'rows in ROUTES that the source does not declare').toEqual([]);
    expect(new Set(rows).size, 'duplicate rows').toBe(rows.length);
  });

  for (const [method, url, guard, body, opts = {}] of ROUTES) {
    test(`${method.toUpperCase()} ${url} [${guard}]`, async ({ api }) => {
      for (const role of ROLES) {
        const ctx = await api(role);
        const headers = opts.ip ? { 'X-Forwarded-For': fakeIp() } : undefined;
        const res = await ctx[method](url, { ...(body !== undefined ? { data: body } : {}), headers });
        const want = expected(guard, role);
        const got = res.status();
        const full = await res.text();
        const text = full.slice(0, 160);
        if (want === 'allowed') {
          expect.soft([401, 403].includes(got), `${role}: expected to reach the handler, got ${got} ${text}`).toBe(false);
        } else {
          expect.soft(got, `${role}: expected ${want}, got ${got} ${text}`).toBe(want);
          if (got === want) expect.soft(JSON.parse(full).error?.message ?? '', `${role}: Thai refusal message`).toMatch(THAI);
        }
      }
    });
  }

  test('a forged or garbage token is refused on protected routes but not on the public catalog', async ({ api }) => {
    const anon = await api('anon');
    const bad = { Authorization: 'Bearer not-a-jwt' };
    expect((await anon.get('/api/products', { headers: bad })).status()).toBe(401);
    expect((await anon.get('/api/me', { headers: bad })).status()).toBe(401);
    // signed with a different secret
    const forged = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJraW5kIjoic3RhZmYiLCJzdWIiOjEsInJvbGUiOiJhZG1pbiJ9.c2lnbmF0dXJlLWlzLXdyb25n';
    expect((await anon.get('/api/audit-logs', { headers: { Authorization: `Bearer ${forged}` } })).status()).toBe(401);
    expect((await anon.get('/api/public/catalog', { headers: bad })).status()).toBe(200);
  });
});

test.describe('customer A cannot read or change customer B through /me/*', () => {
  test('B\'s appointment, packages and profile stay hidden from A and unchanged; answers do not reveal that B\'s id exists', async ({ api, db, playwright, _guardStore }) => {
    const anon = api;
    const A = await newCustomer(anon, { label: 'API สิทธิ์ A' });
    const B = await newCustomer(anon, { label: 'API สิทธิ์ B' });
    const a = await customerCtx(playwright, _guardStore, A.session);
    const b = await customerCtx(playwright, _guardStore, B.session);
    const staff = await api('staff');
    // B books (PENDING) and owns a package
    const slot = await freeSlot(db, { minutes: 30 });
    const booked = await okJson(await b.post('/api/me/appointments', { data: { service_ids: [8], appointment_time: `${slot.date}T${slot.time}:00` } }), 201);
    const bApp = booked.appointment_id;
    const { rows: [pkg] } = await db.query(`SELECT voucher_id FROM vouchers WHERE is_active AND service_id IS NOT NULL ORDER BY voucher_id LIMIT 1`);
    const bCard = await sellPackage(staff, B.customerId, pkg.voucher_id);
    const before = (await db.query('SELECT status, appointment_time, staff_id, table_number FROM appointments WHERE appointment_id=$1', [bApp])).rows[0];
    try {
      // lists only show A's own rows
      const mine = await okJson(await a.get('/api/me/appointments'));
      expect(mine.map((x) => x.appointment_id)).not.toContain(bApp);
      expect(mine.every((x) => x.customer_id === A.customerId)).toBe(true);
      const cards = await okJson(await a.get('/api/me/vouchers'));
      expect(cards.map((c) => c.customer_voucher_id)).not.toContain(bCard);
      const me = await okJson(await a.get('/api/me'));
      expect(me.customer_id).toBe(A.customerId);

      // B's id answers exactly like an id that does not exist (no existence leak)
      const q = `date=${slot.date}&time=${slot.time}`;
      const pairs = [
        ['GET tables', (id) => a.get(`/api/me/appointments/${id}/tables?${q}`)],
        ['PATCH reschedule', (id) => a.patch(`/api/me/appointments/${id}`, { data: { appointment_time: `${slot.date}T${slot.time}:00` } })],
        ['POST cancel', (id) => a.post(`/api/me/appointments/${id}/cancel`)],
      ];
      for (const [what, call] of pairs) {
        const onB = await call(bApp);
        const onNone = await call(NO_ID);
        const [tb, tn] = [await onB.text(), await onNone.text()];
        expect.soft(onB.status(), `${what} on B's appointment: ${tb}`).toBeGreaterThanOrEqual(400);
        expect.soft(onB.status(), `${what}: B's id vs a missing id`).toBe(onNone.status());
        expect.soft(tb, `${what}: same body for B's id and a missing id`).toBe(tn);
      }
      // PUT /me ignores a customer_id in the body
      const put = await a.put('/api/me', { data: { customer_name: A.name, customer_id: B.customerId } });
      expect(put.status(), await put.text()).toBe(200);
      const after = (await db.query('SELECT status, appointment_time, staff_id, table_number FROM appointments WHERE appointment_id=$1', [bApp])).rows[0];
      expect(after).toEqual(before);
      const { rows: [bRow] } = await db.query('SELECT customer_name FROM customers WHERE customer_id=$1', [B.customerId]);
      expect(bRow.customer_name).toBe(B.name);
      const { rows: [card] } = await db.query('SELECT customer_id, remaining_treatments FROM customer_vouchers WHERE customer_voucher_id=$1', [bCard]);
      expect(card.customer_id).toBe(B.customerId);
      // A customer token cannot reach the staff copy of B either
      expect((await a.get(`/api/customers/${B.customerId}`)).status()).toBe(403);
      expect((await a.get(`/api/customers/${B.customerId}/vouchers`)).status()).toBe(403);
    } finally {
      await b.post(`/api/me/appointments/${bApp}/cancel`);
    }
  });
});

test.describe('role limits inside handlers', () => {
  test('staff see only today\'s bills, only WARNING alerts, no staff contact data and cannot write stock down', async ({ api, db }) => {
    const staff = await api('staff');
    const orders = await okJson(await staff.get('/api/orders?from=2000-01-01&to=2100-01-01'));
    const { rows: [{ today }] } = await db.query(`SELECT to_char((NOW() AT TIME ZONE 'Asia/Bangkok')::date, 'YYYY-MM-DD') AS today`);
    const old = orders.filter((o) => o.status !== 'IN_SERVICE' && new Date(o.order_date).toLocaleDateString('sv-SE', { timeZone: 'Asia/Bangkok' }) < today);
    expect(old, 'a plain staff account must not list bills from before today').toEqual([]);
    const alerts = await okJson(await staff.get('/api/alerts?all=1'));
    expect(alerts.filter((x) => x.level !== 'WARNING')).toEqual([]);
    const people = await okJson(await staff.get('/api/staff'));
    for (const p of people) {
      expect(p).not.toHaveProperty('username');
      expect(p).not.toHaveProperty('phone');
    }
    const manager = await okJson(await (await api('manager')).get('/api/staff'));
    expect(manager.every((p) => !('username' in p))).toBe(true);
    const { rows: [prod] } = await db.query('SELECT product_id, current_stock FROM products ORDER BY product_id LIMIT 1');
    const down = await staff.post(`/api/products/${prod.product_id}/adjust`, { data: { type: 'DAMAGE', quantity: 1, reason: 'e2e สิทธิ์' } });
    await expectThaiError(down, 400, 'staff DAMAGE');
    const neg = await staff.post(`/api/products/${prod.product_id}/adjust`, { data: { type: 'ADJUST', quantity: -1, reason: 'e2e สิทธิ์' } });
    await expectThaiError(neg, 400, 'staff ADJUST -1');
    const { rows: [now] } = await db.query('SELECT current_stock FROM products WHERE product_id=$1', [prod.product_id]);
    expect(now.current_stock).toBe(prod.current_stock);
  });
});

test.describe('disabled staff', () => {
  test('a disabled staff account: login and refresh are refused and the old access token stops working @BUG-07', async ({ api, playwright, _guardStore }) => {
    const admin = await api('admin');
    const sfx = Date.now().toString(36).slice(-5);
    const username = `e2e_api_${sfx}`;
    const name = `${API_PREFIX} พนักงานปิด ${sfx}`;
    const password = 'Apitest1234';
    const made = await okJson(await admin.post('/api/staff', { data: { staff_name: name, phone: uniquePhone(), role: 'staff', username, password } }), 201);
    const anon = await api('anon');
    const tokens = await okJson(await anon.post('/api/auth/staff/login', { data: { username, password } }));
    const { ctx: own, dispose } = await bearerCtx(playwright, _guardStore, tokens.accessToken);
    try {
      expect((await own.get('/api/products')).status()).toBe(200);
      await okJson(await admin.put(`/api/staff/${made.staff_id}`, { data: { staff_name: name, phone: null, role: 'staff', is_active: false, username } }));
      const relogin = await anon.post('/api/auth/staff/login', { data: { username, password }, headers: { 'X-Forwarded-For': fakeIp() } });
      await expectThaiError(relogin, 401, 'login of a disabled account');
      const refresh = await anon.post('/api/auth/refresh', { data: { refreshToken: tokens.refreshToken } });
      await expectThaiError(refresh, 401, 'refresh of a disabled account');
      const stale = await own.get('/api/products');
      expect(stale.status(), 'old access token of a disabled account still works (BUG-07)').toBe(401);
    } finally {
      await dispose();
    }
  });

  test('the resigned seed account (left1) cannot log in', async ({ api }) => {
    const anon = await api('anon');
    const res = await anon.post('/api/auth/staff/login', { data: STAFF.left, headers: { 'X-Forwarded-For': fakeIp() } });
    await expectThaiError(res, 401, 'left1 login');
  });
});
