// Runs once before all tests (after the webServers are up):
// 1. proves the API env really blanks LINE/Cloudinary (hard constraint),
// 2. logs in once per role through the API and writes e2e/.auth/<role>.json (Playwright storageState).
// authFor() is also used by fixtures.mjs to re-login when a stored access token is about to expire
// (access tokens live 15 min; refresh tokens rotate, so a stale shared refresh token cannot be reused).
import fs from 'node:fs/promises';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { STAFF, CUSTOMER } from './lib/accounts.mjs';
import { API_ENV, API_URL, STAFF_URL, CUSTOMER_URL, STACK_SUFFIX } from './playwright.config.mjs';
import { query, close } from './lib/db.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
export const AUTH_DIR = path.join(here, `.auth${STACK_SUFFIX}`);
export const ROLES = ['admin', 'manager', 'staff', 'staff2', 'customer'];
// Same keys as web/src/lib/api.js (KEY) and customer-web/api-client.js (KEY)
export const STAFF_KEY = 'salon-crm-auth';
export const CUSTOMER_KEY = 'salon.customer.auth';

export const authFile = (role) => path.join(AUTH_DIR, `${role}.json`);

async function login(role) {
  const isCustomer = role === 'customer';
  const acct = isCustomer ? null : STAFF[role];
  if (!isCustomer && !acct) throw new Error(`unknown role "${role}"`);
  const res = await fetch(`${API_URL}/api/auth/${isCustomer ? 'customer' : 'staff'}/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(isCustomer ? { phone: CUSTOMER.phone, password: CUSTOMER.password } : acct),
  });
  const body = await res.json().catch(() => null);
  if (!res.ok || !body?.accessToken) throw new Error(`login ${role} failed: HTTP ${res.status} ${JSON.stringify(body)}`);
  return body; // { accessToken, refreshToken, user }
}

function stateFor(role, session) {
  const value = JSON.stringify({ accessToken: session.accessToken, refreshToken: session.refreshToken, user: session.user });
  const origins = [{ origin: STAFF_URL, localStorage: [{ name: STAFF_KEY, value }] }];
  // customer: customer web + legacy /c pages of the staff web
  if (role === 'customer') origins.unshift({ origin: CUSTOMER_URL, localStorage: [{ name: CUSTOMER_KEY, value }] });
  return { cookies: [], origins };
}

const expiresInMs = (jwt) => {
  try { return JSON.parse(Buffer.from(jwt.split('.')[1], 'base64url').toString()).exp * 1000 - Date.now(); } catch { return -1; }
};

/** Session for a role from .auth/<role>.json; logs in again (successful login = not rate limited) when < 5 min left. */
export async function authFor(role, { force = false } = {}) {
  const file = authFile(role);
  if (!force) {
    try {
      const state = JSON.parse(await fs.readFile(file, 'utf8'));
      const session = JSON.parse(state.origins[0].localStorage[0].value);
      if (expiresInMs(session.accessToken) > 5 * 60 * 1000) return { file, session };
    } catch { /* missing or unreadable -> login */ }
  }
  const session = await login(role);
  await fs.mkdir(AUTH_DIR, { recursive: true });
  await fs.writeFile(file, JSON.stringify(stateFor(role, session), null, 2));
  return { file, session };
}

/** Re-runs the server's own config loader with the webServer env and asserts LINE/Cloudinary are blank. */
function assertIntegrationsBlank() {
  const serverDir = path.resolve(here, '../server');
  const probe = `const { config } = await import('./src/config.js');
    console.log(JSON.stringify({ line: config.line.token, lineEnv: process.env.LINE_CHANNEL_ACCESS_TOKEN ?? null,
      cloudinary: process.env.CLOUDINARY_URL ?? null }));`;
  const r = spawnSync(process.execPath, ['--input-type=module', '-e', probe],
    { cwd: serverDir, env: { ...process.env, ...API_ENV }, encoding: 'utf8' });
  if (r.status !== 0) throw new Error(`integration probe failed: ${r.stderr}`);
  const v = JSON.parse(r.stdout.trim().split('\n').pop());
  if (v.line !== '' || v.lineEnv !== '' || v.cloudinary !== '') {
    throw new Error(`LINE/Cloudinary not blank for the API under test: ${JSON.stringify({ line: !!v.line, lineEnv: v.lineEnv === '' ? '' : 'SET', cloudinary: v.cloudinary === '' ? '' : 'SET' })}`);
  }
}

/**
 * 3. frees the calendar: earlier runs' bookings by suite-registered customers (email @example.test, see apiRegister)
 * that are still waiting (today or later) are cancelled through the staff API. The trial data is kept between runs on
 * purpose, so without this the near days fill up after a few full runs and booking tests get FULLY_BOOKED / no free
 * slot. Rows stay (status CANCELLED); seed customers and anything in service are not touched.
 */
async function releaseOldTestBookings(managerToken) {
  const { rows } = await query(
    `SELECT a.appointment_id FROM appointments a JOIN customers c USING (customer_id)
      WHERE a.status IN ('PENDING','CONFIRMED') AND c.email LIKE '%@example.test'
        AND a.appointment_time::date >= (NOW() AT TIME ZONE 'Asia/Bangkok')::date`); // stored as shop-local time
  for (const r of rows) {
    const res = await fetch(`${API_URL}/api/appointments/${r.appointment_id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${managerToken}` },
      body: JSON.stringify({ status: 'CANCELLED' }),
    });
    if (!res.ok) throw new Error(`releaseOldTestBookings: appointment ${r.appointment_id} HTTP ${res.status} ${await res.text()}`);
  }
  if (rows.length) console.log(`global-setup: cancelled ${rows.length} leftover test bookings`);
}

export default async function globalSetup() {
  assertIntegrationsBlank();
  for (const role of ROLES) await authFor(role, { force: true });
  try { await releaseOldTestBookings((await authFor('manager')).session.accessToken); } finally { await close(); }
}
