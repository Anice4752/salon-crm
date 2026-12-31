// docs/HANDOFF.md section 3 ("งานเล็กที่ยังไม่แก้") — one test per item that can be checked through the API.
// Each test asserts the CORRECT behaviour, so it fails while the issue is still there (tagged with its bug id).
// Not here: "summary page shows T03" (= BUG-03, covered by ui/customer/booking.spec.mjs), deleting the two old
// browser-test customers (data housekeeping), the customer-web.test date flake and the package-work minor list
// (not product behaviour).
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { test, expect } from '../fixtures.mjs';
import { API_ENV } from '../playwright.config.mjs';
import { bangkokToday, nextOpenSlot } from '../lib/dates.mjs';
import { SVC_HAIRCUT, addMinutes, customerCtx, freeSlot, newCustomer, okJson, quietTables } from './helpers.mjs';

const WASH = 8;
const at = (s) => `${s.date}T${s.time}:00`;
const serverDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../server');

test('reopening a cancelled appointment checks the customer\'s other bookings and the shop hours (booking.js:280) @BUG-15', async ({ api, db, playwright, _guardStore }) => {
  const staff = await api('staff');
  const c = await newCustomer(api, { label: 'API เปิดนัดซ้ำ' });
  const me = await customerCtx(playwright, _guardStore, c.session);
  const tables = await quietTables(db, 2);
  const slot = await freeSlot(db, { minutes: 60, tables });
  const cleanup = [];
  try {
    // 1) overlap: book (table A), cancel, book the same time again (table B — so the table check cannot
    //    catch it), then the front desk reopens the cancelled one
    const book = (table) => me.post('/api/me/appointments', { data: { service_ids: [WASH], appointment_time: at(slot), table_mode: 'manual', table_number: table } });
    const first = await okJson(await book(tables[0]), 201);
    cleanup.push(first.appointment_id);
    await okJson(await me.post(`/api/me/appointments/${first.appointment_id}/cancel`));
    const second = await okJson(await book(tables[1]), 201);
    cleanup.push(second.appointment_id);
    const reopen = await staff.patch(`/api/appointments/${first.appointment_id}`, { data: { status: 'CONFIRMED' } });
    const reopenText = await reopen.text();
    expect.soft(reopen.status(), `reopening gives the customer two bookings at ${at(slot)}: ${reopenText}`).toBe(409);
    if (reopen.status() === 409) expect.soft(JSON.parse(reopenText).error.code).toBe('DUPLICATE_APPOINTMENT');
    const { rows: [{ n }] } = await db.query(
      `SELECT count(*)::int AS n FROM appointments WHERE customer_id=$1 AND status IN ('PENDING','CONFIRMED') AND appointment_time=$2::timestamp`,
      [c.customerId, `${slot.date} ${slot.time}:00`]);
    expect.soft(n, 'active bookings of one customer at the same time').toBe(1);

    // 2) shop hours: a cancelled booking at a time the shop is closed (e.g. made under older SHOP_HOURS)
    const sunday = nextOpenSlot({ minutes: 30, weekday: 0 }).date;
    const { rows: [old] } = await db.query(
      `INSERT INTO appointments (customer_id, service_id, appointment_time, status) VALUES ($1, $2, $3::timestamp, 'CANCELLED') RETURNING appointment_id`,
      [c.customerId, WASH, `${sunday} 10:00:00`]);
    cleanup.push(old.appointment_id);
    const closed = await staff.patch(`/api/appointments/${old.appointment_id}`, { data: { status: 'CONFIRMED' } });
    expect.soft(closed.status(), `reopened a booking on Sunday 10:00 (shop opens 13:00): ${await closed.text()}`).toBe(400);
  } finally {
    for (const id of cleanup) await staff.patch(`/api/appointments/${id}`, { data: { status: 'CANCELLED' } });
  }
});

test('a customer can reschedule a booking whose stylist is a Manager or a resigned stylist (customers.js:274) @BUG-16', async ({ api, db, playwright, _guardStore }) => {
  const staff = await api('staff');
  const { rows: [mgr] } = await db.query(`SELECT s.staff_id FROM staff s JOIN roles r USING (role_id) WHERE r.role_name='manager' AND s.is_active ORDER BY s.staff_id LIMIT 1`);
  const { rows: [gone] } = await db.query(`SELECT s.staff_id FROM staff s JOIN roles r USING (role_id) WHERE r.role_name='staff' AND NOT s.is_active ORDER BY s.staff_id LIMIT 1`);
  const made = [];
  try {
    for (const [who, stylist] of [['Manager', mgr.staff_id], ['resigned stylist', gone.staff_id]]) {
      const c = await newCustomer(api, { label: `API เลื่อนนัด ${who === 'Manager' ? 'ผจก' : 'ช่างออก'}` });
      const me = await customerCtx(playwright, _guardStore, c.session);
      const slot = await freeSlot(db, { minutes: 45, skip: made.length * 2 });
      // booked while that person still worked here (since A7 nobody can be booked with a closed account)
      const a = await okJson(await staff.post('/api/appointments', { data: { customer_id: c.customerId, service_id: SVC_HAIRCUT, appointment_time: at(slot) } }), 201);
      made.push(a.appointment_id);
      await db.query('UPDATE appointments SET staff_id=$2 WHERE appointment_id=$1', [a.appointment_id, stylist]);
      const later = await freeSlot(db, { minutes: 45, from: `${addMinutes(slot, 60).date}T${addMinutes(slot, 60).time}` });
      const move = await me.patch(`/api/me/appointments/${a.appointment_id}`, { data: { appointment_time: at(later) } });
      expect.soft(move.status(), `${who}: customer reschedule (not touching the stylist) -> ${await move.text()}`).toBe(200);
    }
  } finally {
    for (const id of made) await staff.patch(`/api/appointments/${id}`, { data: { status: 'CANCELLED' } });
  }
});

test('a malformed time (99:99) or a non-numeric id gets 400, not 500 @BUG-10 @BUG-11', async ({ api, db, playwright, _guardStore }) => {
  const anon = await api('anon');
  const staff = await api('staff');
  const today = bangkokToday();
  const checks = [
    ['GET /public/tables time=99:99', await anon.get(`/api/public/tables?date=${today}&time=99:99&service_ids=${WASH}`)],
    ['GET /customers/abc', await staff.get('/api/customers/abc')],
    ['PATCH /appointments/abc', await staff.patch('/api/appointments/abc', { data: { status: 'CONFIRMED' } })],
    ['GET /orders/abc/receipt', await staff.get('/api/orders/abc/receipt')],
  ];
  for (const [what, res] of checks) expect.soft(res.status(), `${what}: ${(await res.text()).slice(0, 120)}`).toBe(400);
});

test('a bad SHOP_HOURS value is reported when the server starts @BUG-17', async () => {
  // each value matches the accepted pattern but cannot be right; the default is used only when SHOP_HOURS is unset
  const bad = ['1-6=25:00-99:00', '1-6=20:00-10:00', '7=10:00-20:00', '0=13:00-20:00;1-6=10:00-2000'];
  for (const value of bad) {
    const probe = `try { const { config } = await import('./src/config.js'); console.log(JSON.stringify({ ok: true, hours: config.shopHours })); }
      catch (e) { console.log(JSON.stringify({ ok: false, error: e.message })); }`;
    const r = spawnSync(process.execPath, ['--input-type=module', '-e', probe], { cwd: serverDir, env: { ...process.env, ...API_ENV, SHOP_HOURS: value }, encoding: 'utf8' });
    const out = JSON.parse(r.stdout.trim().split('\n').pop());
    const warned = !out.ok || /SHOP_HOURS/.test(r.stderr);
    expect.soft(warned, `SHOP_HOURS="${value}" accepted silently -> ${JSON.stringify(out.hours ?? out.error)}`).toBe(true);
  }
});
