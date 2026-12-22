// Helpers shared by the front-desk specs (e2e/ui/frontdesk/*.spec.mjs).
// Spec files must not import each other (Playwright loads every spec as its own test file), so anything
// two specs need lives here.
import { expect } from '@playwright/test';
import { authFor } from '../../global-setup.mjs';
import { installGuard } from '../../fixtures.mjs';
import { API_URL } from '../../playwright.config.mjs';
import { guardApiContext } from '../../lib/api-guard.mjs';
import { apiRegister, customerApi, freeSlot } from '../../lib/customer.mjs';
import { bangkokNow, bangkokToday, parseShopHours } from '../../lib/dates.mjs';

export const NAME_PREFIX = 'ทดสอบหน้าร้าน'; // every customer this suite creates starts with this (see reapTestSessions)
export const PNG_1X1 = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');

const num = (v) => Number(v);
export const r2 = (n) => Math.round(Number(n) * 100) / 100;
/** same text as web/src/lib/format.js baht() */
export const baht = (n) => `฿${Number(n || 0).toLocaleString('th-TH', { minimumFractionDigits: 0, maximumFractionDigits: 2 })}`;
/** same text as web/src/lib/format.js qty() */
export const qtyText = (n, unit) => `${Number(n).toLocaleString('th-TH', { maximumFractionDigits: 2 })} ${unit || ''}`.trim();

/** current_stock of one product (number) */
export async function stockOf(db, productId) {
  const { rows } = await db.query('SELECT current_stock FROM products WHERE product_id=$1', [productId]);
  if (!rows.length) throw new Error(`stockOf: no product ${productId}`);
  return num(rows[0].current_stock);
}

/**
 * Staff opens a table for an existing customer through the UI (Tables page -> table card -> pick customer
 * by phone -> "เปิด Session บริการ"). Returns the new session id (page ends on /sessions/:id).
 */
export async function openTableFromUi(page, { table, customerPhone }) {
  await page.goto('/tables');
  await page.getByRole('button', { name: new RegExp(`^${table}(?!\\d)`) }).click();
  const dialog = page.getByRole('dialog', { name: `โต๊ะ ${table}` });
  await dialog.getByRole('textbox', { name: 'ค้นหาลูกค้า' }).fill(customerPhone);
  await dialog.getByRole('button', { name: new RegExp(customerPhone) }).click();
  await dialog.getByRole('button', { name: 'เปิด Session บริการ' }).click();
  await page.waitForURL(/\/sessions\/\d+/);
  return Number(page.url().match(/\/sessions\/(\d+)/)[1]);
}

/** A table nobody is using now or in the next hours (no open session, not reserved, no near appointment). */
export async function pickFreeTable(db, { avoid = [] } = {}) {
  const { rows } = await db.query(
    `SELECT t.table_number FROM salon_tables t
      WHERE t.is_active AND NOT t.is_reserved
        AND NOT EXISTS (SELECT 1 FROM service_sessions s WHERE s.table_number = t.table_number AND s.status = 'OPEN')
        AND NOT EXISTS (SELECT 1 FROM appointments a WHERE a.table_number = t.table_number AND a.status IN ('PENDING','CONFIRMED','IN_SERVICE')
              AND a.appointment_time BETWEEN (NOW() AT TIME ZONE 'Asia/Bangkok') - INTERVAL '3 hours' AND (NOW() AT TIME ZONE 'Asia/Bangkok') + INTERVAL '3 hours')
      ORDER BY t.table_number DESC`);
  const t = rows.map((r) => r.table_number).find((n) => !avoid.includes(n));
  if (!t) throw new Error(`pickFreeTable: no free table (open sessions left behind? avoid=${avoid})`);
  return t;
}

/** Fresh customer through the API (name starts with NAME_PREFIX so leftovers can be found again). */
export async function newCustomer(api, { label = '', allergy = false } = {}) {
  const health = allergy
    ? { chemical_allergy: 'yes', chemical_details: 'แพ้น้ำยายืดผม', product_allergy: 'no', service_allergies: [], conditions: null }
    : undefined;
  const c = await apiRegister(await api('anon'), { name: `${NAME_PREFIX} ${label || Date.now().toString().slice(-5)}`.trim(), health });
  return c;
}

/** Customer-side API context (own Bearer token) that also feeds the test guard. */
export async function customerCtx(playwright, store, session) {
  return await customerApi(playwright, API_URL, session, store);
}

/** Staff-side API context for a role outside a test body (afterAll). Dispose it yourself. */
export async function roleCtx(playwright, role) {
  const { session } = await authFor(role);
  const ctx = await playwright.request.newContext({ baseURL: API_URL, extraHTTPHeaders: { Authorization: `Bearer ${session.accessToken}` } });
  return guardApiContext(ctx, { entries: [] }, API_URL); // outside a test body: only the live-domain block applies
}

/** A second browser context logged in as `role`, wired to the same guard + project viewport. */
export async function pageAs(browser, testInfo, guardStore, role) {
  const u = testInfo.project.use;
  const { file } = await authFor(role);
  const context = await browser.newContext({
    storageState: file, baseURL: u.baseURL, viewport: u.viewport, locale: 'th-TH', timezoneId: 'Asia/Bangkok',
    hasTouch: u.hasTouch, isMobile: u.isMobile, deviceScaleFactor: u.deviceScaleFactor, userAgent: u.userAgent,
  });
  await installGuard(context, guardStore);
  return { context, page: await context.newPage() };
}

/** Manager removes every line of an open session (stock is returned) and cancels it. Safe to call on a closed session. */
export async function cleanSession(managerApi, sessionId) {
  const res = await managerApi.get(`/api/sessions/${sessionId}`);
  if (!res.ok()) return;
  const s = await res.json();
  if (s.status !== 'OPEN') return;
  for (const l of s.lines) await managerApi.delete(`/api/sessions/${sessionId}/lines/${l.order_detail_id}`, { data: { reason: 'e2e cleanup' } });
  await managerApi.post(`/api/sessions/${sessionId}/cancel`, { data: { reason: 'e2e cleanup' } });
}

/** Clean up open sessions that earlier (failed) runs of this suite left on tables. */
export async function reapTestSessions(managerApi, db) {
  const { rows } = await db.query(
    `SELECT s.session_id FROM service_sessions s JOIN customers c USING (customer_id)
      WHERE s.status = 'OPEN' AND c.customer_name LIKE $1`, [`${NAME_PREFIX}%`]);
  for (const r of rows) await cleanSession(managerApi, r.session_id);
}

/** Product by name (created through the admin API when missing). */
export async function ensureProduct(adminApi, db, { name, price, min, unit = 'ชิ้น' }) {
  const found = await db.query('SELECT product_id FROM products WHERE product_name=$1', [name]);
  if (found.rowCount) return found.rows[0].product_id;
  const res = await adminApi.post('/api/products', { data: { product_name: name, unit, price, min_stock_level: min, initial_stock: 0 } });
  expect(res.status(), await res.text()).toBe(201);
  return (await res.json()).product_id;
}

/** Put stock exactly at `target` (a manager/staff receiving or writing off stock, like the Stock page does). */
export async function setStock(managerApi, db, productId, target) {
  const cur = await stockOf(db, productId);
  if (cur === target) return;
  const res = await managerApi.post(`/api/products/${productId}/adjust`, {
    data: target > cur ? { type: 'PURCHASE', quantity: r2(target - cur), reason: 'e2e ตั้งสต๊อกก่อนทดสอบ' } : { type: 'DAMAGE', quantity: r2(cur - target), reason: 'e2e ตั้งสต๊อกก่อนทดสอบ' },
  });
  expect(res.status(), await res.text()).toBe(200);
}

/** Receive stock (PURCHASE) so that `atLeast` is available; never lowers stock. */
export async function ensureStock(api, db, productId, atLeast) {
  const cur = await stockOf(db, productId);
  if (cur >= atLeast) return;
  const res = await api.post(`/api/products/${productId}/adjust`, { data: { type: 'PURCHASE', quantity: r2(atLeast - cur), reason: 'e2e รับสต๊อกก่อนทดสอบ' } });
  expect(res.status(), await res.text()).toBe(200);
}

/** Preset by name (created through the admin API when missing). */
export async function ensurePreset(adminApi, db, { name, serviceId, items }) {
  const found = await db.query('SELECT preset_id FROM presets WHERE preset_name=$1', [name]);
  if (found.rowCount) return found.rows[0].preset_id;
  const res = await adminApi.post('/api/presets', { data: { preset_name: name, service_id: serviceId, items } });
  expect(res.status(), await res.text()).toBe(201);
  return (await res.json()).preset_id;
}

/**
 * Cancel today's still-waiting appointments of customers the suites registered (email @example.test, see apiRegister).
 * The trial data is kept between runs on purpose, so after a few full runs today's capacity is used up by earlier
 * runs' bookings and the shop rightly answers FULLY_BOOKED; the rows stay, only their status changes (staff API).
 */
export async function reapTestAppointmentsToday(staffApi, db, today = bangkokToday()) {
  const { rows } = await db.query(
    `SELECT a.appointment_id FROM appointments a JOIN customers c USING (customer_id)
      WHERE a.status IN ('PENDING','CONFIRMED') AND c.email LIKE '%@example.test'
        AND a.appointment_time::date = $1::date`, [today]); // stored as shop-local time
  for (const r of rows) {
    const res = await staffApi.patch(`/api/appointments/${r.appointment_id}`, { data: { status: 'CANCELLED' } });
    expect(res.status(), await res.text()).toBe(200);
  }
}

/**
 * An appointment for `customer` today. Normally the customer books it themselves (so it starts PENDING, as on
 * the real customer web); when the shop has no bookable time left today (late evening) the front desk books it
 * instead (staff have no "1 hour ahead" rule). Returns { appointmentId, via, time }.
 */
export async function bookToday({ db, cust, staff, customer, serviceId, minutes, table }) {
  const today = bangkokToday();
  await reapTestAppointmentsToday(staff, db, today);
  const slot = await freeSlot(db, { minutes, tables: [table] });
  if (slot.date === today) {
    const res = await cust.post('/api/me/appointments', {
      data: { service_ids: [serviceId], appointment_time: `${slot.date}T${slot.time}:00`, table_mode: 'manual', table_number: table },
    });
    expect(res.status(), await res.text()).toBe(201);
    return { appointmentId: (await res.json()).appointment_id, via: 'customer', time: slot.time };
  }
  const h = parseShopHours(process.env.SHOP_HOURS || '0=13:00-20:00;1-6=10:00-20:00')[bangkokNow().getUTCDay()];
  if (!h) throw new Error('bookToday: shop is closed today');
  const toMin = (s) => Number(s.slice(0, 2)) * 60 + Number(s.slice(3));
  for (let m = toMin(h.open); m + minutes <= toMin(h.close); m += 30) {
    const time = `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
    const res = await staff.post('/api/appointments', {
      data: { customer_id: customer.customerId, service_id: serviceId, appointment_time: `${today}T${time}:00`, table_number: table },
    });
    if (res.status() === 201) return { appointmentId: (await res.json()).appointment_id, via: 'staff', time };
    if (res.status() !== 409) expect(res.status(), await res.text()).toBe(201);
  }
  throw new Error('bookToday: no free time left today');
}

/** POST /api/sessions/:id/quote */
export async function quote(api, sessionId, { voucherId = null, promoId = null } = {}) {
  const res = await api.post(`/api/sessions/${sessionId}/quote`, { data: { customer_voucher_id: voucherId, promo_id: promoId } });
  expect(res.status(), await res.text()).toBe(200);
  return res.json();
}

const esc = (s) => String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
/** The preset card on the session page (found by its exact name: a "ตรงกับที่จอง" badge may precede the name). */
export const presetButton = (page, name) =>
  page.locator('button').filter({ has: page.locator('div.font-semibold').filter({ hasText: new RegExp(`^${esc(name)}$`) }) });
