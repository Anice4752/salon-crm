// Helpers shared by the customer-journey specs (e2e/ui/customer/*.spec.mjs).
import { expect } from '@playwright/test';
import { uniquePhone } from './accounts.mjs';
import { nextOpenSlot } from './dates.mjs';
import { guardApiContext } from './api-guard.mjs';

export const AUTH_KEY = 'salon.customer.auth';
export const PASSWORD = 'Testpass123';
const pad = (n) => String(n).padStart(2, '0');

/** 'YYYY-MM-DD' + 'HH:MM' + delta minutes -> {date,time} (pure wall-clock arithmetic) */
export function addMinutes({ date, time }, delta) {
  const d = new Date(`${date}T${time}:00Z`);
  d.setUTCMinutes(d.getUTCMinutes() + delta);
  return { date: d.toISOString().slice(0, 10), time: `${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}` };
}

/** Customer-facing "a point on the page the user can really click": visible, inside the viewport, not covered. */
export async function expectClickable(page, locator, what = 'button') {
  await expect(locator, `${what} visible`).toBeVisible();
  await locator.scrollIntoViewIfNeeded();
  const box = await locator.boundingBox();
  expect(box, `${what} has a box`).not.toBeNull();
  const vp = page.viewportSize();
  expect(box.x, `${what} left edge in viewport`).toBeGreaterThanOrEqual(-1);
  expect(box.x + box.width, `${what} right edge in viewport`).toBeLessThanOrEqual(vp.width + 1);
  const covered = await locator.evaluate((el) => {
    const r = el.getBoundingClientRect();
    const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
    return !(hit && (hit === el || el.contains(hit) || hit.contains(el)));
  });
  expect(covered, `${what} is covered by another element`).toBe(false);
}

/** Register a brand-new customer through the API (fast; for tests whose subject is not registration). */
export async function apiRegister(api, { phone = uniquePhone(), name = 'ทดสอบ ลูกค้า', health } = {}) {
  const res = await api.post('/api/auth/customer/register', {
    data: {
      customer_name: name, phone, password: PASSWORD, email: `${phone}@example.test`,
      health: health ?? { chemical_allergy: 'no', product_allergy: 'no', service_allergies: [], conditions: null },
      pdpa_consent: true, health_consent: true,
    },
  });
  expect(res.status(), await res.text()).toBe(201);
  const session = await res.json();
  return { phone, name, password: PASSWORD, session, customerId: session.user.sub };
}

/** Put a session into the customer web's localStorage (without going through the login form). */
export async function signIn(page, session) {
  await page.goto('/about.html');
  await page.evaluate(([k, v]) => localStorage.setItem(k, JSON.stringify(v)), [AUTH_KEY, session]);
}

/**
 * Bearer API context for one customer's own session, wrapped with the live-domain block (+ 5xx capture into
 * `store`, e.g. { entries: guard.entries }; without a store only the block applies).
 */
export async function customerApi(playwright, apiUrl, session, store = { entries: [] }) {
  const ctx = await playwright.request.newContext({ baseURL: apiUrl, extraHTTPHeaders: { Authorization: `Bearer ${session.accessToken}` } });
  return guardApiContext(ctx, store, apiUrl);
}

/**
 * First bookable slot (>= from) where `minutes` fits the shop hours AND the stylist (optional) and at
 * `tables` (optional list of table numbers) are free right now in the DB, using the same rules as the server.
 * Looks at up to 240 candidate slots (~12 opening days): the suite keeps its bookings in the DB (trial data is
 * kept on purpose), so after many runs the first days are full - especially for one fixed stylist.
 */
export async function freeSlot(db, { minutes, staffId = null, tables = [], from, skip = 0 }) {
  const stylists = new Set((await db.query(`SELECT s.staff_id FROM staff s JOIN roles r USING (role_id) WHERE s.is_active AND r.role_name IN ('staff','admin')`)).rows.map((r) => r.staff_id));
  let cursor = from;
  let seen = 0;
  for (let i = 0; i < 240; i++) {
    const slot = nextOpenSlot({ minutes, from: cursor });
    const start = `${slot.date} ${slot.time}:00`;
    const { rows } = await db.query(
      `SELECT a.staff_id FROM appointments a
        WHERE a.status IN ('PENDING','CONFIRMED','IN_SERVICE')
          AND a.appointment_time < $1::timestamp + make_interval(mins => $2::int)
          AND a.appointment_time > $1::timestamp - INTERVAL '1 day'
          AND a.appointment_time + make_interval(mins => COALESCE(
                (SELECT sum(COALESCE(sv.duration_minutes, 60)) FROM appointment_services x JOIN services sv USING (service_id) WHERE x.appointment_id = a.appointment_id),
                (SELECT COALESCE(sv.duration_minutes, 60) FROM services sv WHERE sv.service_id = a.service_id), 60)::int) > $1::timestamp`,
      [start, minutes]);
    // same rules as server/src/lib/availability.js assertBookable (+ a spare stylist so other tests still fit)
    const taken = new Set(rows.filter((r) => r.staff_id != null && stylists.has(r.staff_id)).map((r) => r.staff_id));
    const unassigned = rows.filter((r) => r.staff_id == null).length;
    const free = [...stylists].filter((id) => !taken.has(id)).length;
    const staffOk = staffId != null ? !taken.has(staffId) && free - 1 - 1 >= unassigned : free - 1 - unassigned >= 1;
    let tableOk = true;
    if (tables.length) {
      const t = await db.query(
        `SELECT 1 FROM appointments a WHERE a.table_number = ANY($3) AND a.status IN ('PENDING','CONFIRMED','IN_SERVICE')
            AND a.appointment_time < $1::timestamp + make_interval(mins => $2::int) AND a.appointment_time > $1::timestamp - INTERVAL '1 day'
            AND a.appointment_time + make_interval(mins => COALESCE(
                (SELECT sum(COALESCE(sv.duration_minutes, 60)) FROM appointment_services x JOIN services sv USING (service_id) WHERE x.appointment_id = a.appointment_id),
                (SELECT COALESCE(sv.duration_minutes, 60) FROM services sv WHERE sv.service_id = a.service_id), 60)::int) > $1::timestamp LIMIT 1`,
        [start, minutes, tables]);
      tableOk = t.rowCount === 0;
    }
    if (staffOk && tableOk && seen++ >= skip) return slot;
    const back = addMinutes(slot, -30);
    cursor = `${back.date}T${back.time}`;
  }
  throw new Error('freeSlot: no free slot found');
}

/**
 * Registers a new customer through the 3-step form on register.html.
 * @returns {Promise<{customerId:number}>} (page ends logged in, on account.html)
 */
export async function registerCustomer(page, { phone, name = 'สมหญิง ทดสอบระบบ', password = PASSWORD, health = true } = {}) {
  const [first, ...rest] = name.split(' ');
  await page.goto('/register.html');
  await page.fill('#first-name', first);
  await page.fill('#last-name', rest.join(' ') || 'ทดสอบ');
  await page.fill('#phone', phone);
  await page.fill('#register-email', `${phone}@example.test`);
  await page.fill('#password', password);
  await page.fill('#password-confirm', password);
  await page.click('#registration-next');
  await expect(page.locator('#registration-health')).toBeVisible();
  if (health) {
    await page.check('input[name="chemicalAllergy"][value="yes"]');
    await page.fill('#chemical-details', 'แพ้น้ำยายืดผม');
    await page.check('input[name="productAllergy"][value="no"]');
    await page.check('input[name="serviceAllergy"][value="ต่อขนตา"]');
    await page.fill('#health', 'ไมเกรน');
  }
  await page.click('#registration-next');
  await expect(page.locator('#registration-confirm')).toBeVisible();
  await page.check('input[name="mediaConsent"][value="anonymous"]');
  await page.check('input[name="consent"]');
  if (health) await page.check('input[name="healthConsent"]'); // not asked when no health question was answered
  await page.click('#registration-submit');
  await page.waitForURL(/account\.html/);
  const customerId = await page.evaluate((k) => JSON.parse(localStorage.getItem(k)).user.sub, AUTH_KEY);
  return { customerId };
}
