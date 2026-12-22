// Helpers shared by the API specs (e2e/api/*.spec.mjs). Spec files must not import each other.
// Front-desk / manager helpers are re-used, not copied.
import { expect } from '@playwright/test';
import { API_URL } from '../playwright.config.mjs';
import { guardApiContext } from '../lib/api-guard.mjs';
import { pickFreeTable } from '../ui/frontdesk/helpers.mjs';

export { NAME_PREFIX, newCustomer, customerCtx, cleanSession, reapTestSessions, pickFreeTable, stockOf, setStock, ensureStock, ensureProduct, r2 } from '../ui/frontdesk/helpers.mjs';
export { makeBill, presetByName, stockUpPreset, TODAY_SQL, SVC_HAIRCUT } from '../ui/manager/helpers.mjs';
export { freeSlot, addMinutes, apiRegister, PASSWORD } from '../lib/customer.mjs';

/** Name prefix for rows the API specs create themselves (products, presets, packages, promotions...). */
export const API_PREFIX = 'ทดสอบAPI';
/** An integer id that never exists (fits INT4). */
export const NO_ID = 999999999;
export const THAI = /[\u0E00-\u0E7F]/;

let ipSeq = 0;
/**
 * A fake client IP for X-Forwarded-For. server/src/app.js sets `trust proxy = 1`, so a request sent
 * straight to the local API is rate-limited per this header. Every request that is EXPECTED to be a
 * failed login/register carries its own fake IP, so deliberate failures never use up the 30-per-15-min
 * budget the rest of the suite (and the owner's own logins on this machine) share.
 */
export const fakeIp = () => `198.18.${(Math.floor(Date.now() / 1000) % 250) + 1}.${(++ipSeq % 250) + 1}`;

/** Asserts a 4xx answer carries the app's error shape with a Thai message; returns the parsed body. */
export async function expectThaiError(res, status, what = '') {
  const text = await res.text();
  if (status !== undefined) expect(res.status(), `${what} -> ${text}`).toBe(status);
  let body = null;
  try { body = JSON.parse(text); } catch { /* not JSON */ }
  expect(body?.error?.message, `${what}: error.message in Thai (${text.slice(0, 200)})`).toMatch(THAI);
  return body;
}

/** A Bearer context for a session that is not one of the shared role sessions (fresh login / register). */
export async function bearerCtx(playwright, store, accessToken) {
  const ctx = await playwright.request.newContext({ baseURL: API_URL, extraHTTPHeaders: { Authorization: `Bearer ${accessToken}` } });
  return { ctx: guardApiContext(ctx, store, API_URL), dispose: () => ctx.dispose() };
}

/** Sell package `voucherId` to a customer through the staff API; returns customer_voucher_id. */
export async function sellPackage(staffApi, customerId, voucherId) {
  const res = await staffApi.post(`/api/customers/${customerId}/vouchers`, { data: { voucher_id: voucherId, payment_method: 'CASH' } });
  expect(res.status(), await res.text()).toBe(201);
  return (await res.json()).customer_voucher_id;
}

/**
 * A package template made for these tests (found by name, created when missing), switched ON for
 * selling. Call stopSelling() when done so it never shows on the customer web.
 */
export async function ensurePackage(adminApi, db, { name, serviceId, uses, price = 100, months = 1 }) {
  const body = { voucher_name: name, service_id: serviceId, uses, price, validity_months: months, description: 'e2e' };
  const found = await db.query('SELECT voucher_id FROM vouchers WHERE voucher_name=$1', [name]);
  let id;
  if (found.rowCount) {
    id = found.rows[0].voucher_id;
    const put = await adminApi.put(`/api/vouchers/${id}`, { data: body });
    expect(put.status(), await put.text()).toBe(200);
  } else {
    const res = await adminApi.post('/api/vouchers', { data: body });
    expect(res.status(), await res.text()).toBe(201);
    id = (await res.json()).voucher_id;
  }
  const on = await adminApi.patch(`/api/vouchers/${id}`, { data: { is_active: true } });
  expect(on.status(), await on.text()).toBe(200);
  return { id, stopSelling: async () => { await adminApi.patch(`/api/vouchers/${id}`, { data: { is_active: false } }); } };
}

/**
 * `n` tables that can take a สระไดร์ booking (category 4 or any) and have no open session / reserved flag right now,
 * so a booking for today is never refused because of a walk-in sitting there.
 */
export async function quietTables(db, n) {
  const { rows } = await db.query(
    `SELECT t.table_number FROM salon_tables t
      WHERE t.is_active AND NOT t.is_reserved AND (t.category_ids IS NULL OR 4 = ANY(t.category_ids))
        AND NOT EXISTS (SELECT 1 FROM service_sessions s WHERE s.table_number = t.table_number AND s.status = 'OPEN')
      ORDER BY t.table_number DESC LIMIT $1`, [n]);
  if (rows.length < n) throw new Error(`quietTables: only ${rows.length} free tables`);
  return rows.map((r) => r.table_number);
}

/** Open a table session for a customer (API); returns { sessionId, orderId, table }. */
export async function openSessionApi(staffApi, db, customerId, { avoid = [], table } = {}) {
  const t = table ?? await pickFreeTable(db, { avoid });
  const res = await staffApi.post('/api/sessions', { data: { table_number: t, customer_id: customerId } });
  expect(res.status(), await res.text()).toBe(201);
  const s = await res.json();
  return { sessionId: s.session_id, orderId: s.order_id, table: t };
}

/** Body text of a response that is expected to be OK (fails with the server's message otherwise). */
export async function okJson(res, status = 200) {
  const text = await res.text();
  expect(res.status(), text).toBe(status);
  return text ? JSON.parse(text) : null;
}

/** Statuses of several responses, sorted (for "exactly one wins" checks). */
export const statuses = (list) => list.map((r) => r.status()).sort((a, b) => a - b);
