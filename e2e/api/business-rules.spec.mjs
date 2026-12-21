// Business-rule edges through the API (API project): shop hours, past / overlapping bookings, package and
// promotion refusals, repeated void / correction, refresh-token lifecycle, login rate limit.
// The rate-limit test MUST stay the last test of this file (it locks `boss` for a moment, then unlocks it).
import { test, expect } from '../fixtures.mjs';
import { STAFF } from '../lib/accounts.mjs';
import { bangkokToday, closingSlot, nextOpenSlot, parseShopHours } from '../lib/dates.mjs';
import {
  API_PREFIX, SVC_HAIRCUT, THAI, addMinutes, cleanSession, customerCtx, expectThaiError, fakeIp, freeSlot, makeBill,
  newCustomer, okJson, openSessionApi, sellPackage,
} from './helpers.mjs';

const WASH = 8; // สระไดร์ 30 min
const at = (s) => `${s.date}T${s.time}:00`;
const YEAR = Number(bangkokToday().slice(0, 4));
const hours = () => parseShopHours(process.env.SHOP_HOURS || '0=13:00-20:00;1-6=10:00-20:00');
const nextDay = (date) => addMinutes({ date, time: '00:00' }, 24 * 60).date;

async function pkgFor(db, serviceId) {
  const { rows: [v] } = await db.query('SELECT voucher_id FROM vouchers WHERE is_active AND service_id=$1 ORDER BY voucher_id LIMIT 1', [serviceId]);
  if (!v) throw new Error(`no package on sale for service ${serviceId}`);
  return v.voucher_id;
}
const usesLeft = async (db, cv) => Number((await db.query('SELECT remaining_treatments FROM customer_vouchers WHERE customer_voucher_id=$1', [cv])).rows[0].remaining_treatments);

test.describe('booking rules', () => {
  test('a booking that ends exactly at closing time is accepted; one minute later is refused', async ({ api, playwright, _guardStore }) => {
    const c = await newCustomer(api, { label: 'API ปิดร้าน' });
    const me = await customerCtx(playwright, _guardStore, c.session);
    const staff = await api('staff');
    let slot = closingSlot({ minutes: 30 });
    let made = null;
    try {
      for (let i = 0; i < 14 && !made; i++) {
        const res = await me.post('/api/me/appointments', { data: { service_ids: [WASH], appointment_time: at(slot) } });
        if (res.status() === 201) { made = await res.json(); break; }
        expect(res.status(), `closing slot ${at(slot)}: ${await res.text()}`).toBe(409); // that evening is fully booked: try the next open day
        slot = closingSlot({ minutes: 30, from: `${nextDay(slot.date)}T00:00` });
      }
      expect(made, 'a 30-minute booking ending exactly at closing time').toBeTruthy();
      const late = addMinutes(slot, 1); // ends 1 minute after closing
      const r1 = await me.post('/api/me/appointments', { data: { service_ids: [WASH], appointment_time: at(late) } });
      const b1 = await expectThaiError(r1, 400, 'customer: ends 1 min after closing');
      expect(b1.error.code).toBe('OUTSIDE_HOURS');
      const r2 = await staff.post('/api/appointments', { data: { customer_id: c.customerId, service_id: WASH, appointment_time: at(late) } });
      expect((await expectThaiError(r2, 400, 'staff: ends 1 min after closing')).error.code).toBe('OUTSIDE_HOURS');
    } finally {
      if (made) await me.post(`/api/me/appointments/${made.appointment_id}/cancel`);
    }
  });

  test('Sunday 12:30 is refused (Sunday opens 13:00), for the customer and for the front desk', async ({ api, playwright, _guardStore }) => {
    const h = hours()[0];
    expect(h?.open, 'this test assumes the default Sunday hours').toBe('13:00');
    const sunday = nextOpenSlot({ minutes: 30, weekday: 0 }).date;
    const c = await newCustomer(api, { label: 'API วันอาทิตย์' });
    const me = await customerCtx(playwright, _guardStore, c.session);
    const r = await me.post('/api/me/appointments', { data: { service_ids: [WASH], appointment_time: `${sunday}T12:30:00` } });
    const body = await expectThaiError(r, 400, 'Sunday 12:30');
    expect(body.error.code).toBe('OUTSIDE_HOURS');
    expect(body.error.message).toMatch(/อาทิตย์ 13:00/);
    const s = await (await api('staff')).post('/api/appointments', { data: { customer_id: c.customerId, service_id: WASH, appointment_time: `${sunday}T12:30:00` } });
    expect((await expectThaiError(s, 400, 'staff Sunday 12:30')).error.code).toBe('OUTSIDE_HOURS');
  });

  test('booking or rescheduling into the past is refused', async ({ api, db, playwright, _guardStore }) => {
    const c = await newCustomer(api, { label: 'API ย้อนหลัง' });
    const me = await customerCtx(playwright, _guardStore, c.session);
    const yesterday = addMinutes({ date: bangkokToday(), time: '11:00' }, -24 * 60);
    const r = await me.post('/api/me/appointments', { data: { service_ids: [WASH], appointment_time: at(yesterday) } });
    expect((await expectThaiError(r, 400, 'book yesterday')).error.message).toMatch(/อนาคต/);
    const slot = await freeSlot(db, { minutes: 30 });
    const made = await okJson(await me.post('/api/me/appointments', { data: { service_ids: [WASH], appointment_time: at(slot) } }), 201);
    try {
      const move = await me.patch(`/api/me/appointments/${made.appointment_id}`, { data: { appointment_time: at(yesterday) } });
      expect((await expectThaiError(move, 400, 'reschedule to yesterday')).error.message).toMatch(/อนาคต/);
      const { rows: [a] } = await db.query(`SELECT to_char(appointment_time, 'YYYY-MM-DD"T"HH24:MI') AS t FROM appointments WHERE appointment_id=$1`, [made.appointment_id]);
      expect(a.t).toBe(`${slot.date}T${slot.time}`);
    } finally {
      await me.post(`/api/me/appointments/${made.appointment_id}/cancel`);
    }
  });

  test('a customer cannot hold two overlapping bookings (back-to-back is fine)', async ({ api, db, playwright, _guardStore }) => {
    const c = await newCustomer(api, { label: 'API จองซ้อน' });
    const me = await customerCtx(playwright, _guardStore, c.session);
    const slot = await freeSlot(db, { minutes: 60 });
    const made = [];
    try {
      made.push((await okJson(await me.post('/api/me/appointments', { data: { service_ids: [WASH], appointment_time: at(slot) } }), 201)).appointment_id);
      const overlap = await me.post('/api/me/appointments', { data: { service_ids: [5], appointment_time: at(addMinutes(slot, 15)) } });
      const body = await expectThaiError(overlap, 409, 'overlapping own booking');
      expect(body.error.code).toBe('DUPLICATE_APPOINTMENT');
      const same = await me.post('/api/me/appointments', { data: { service_ids: [WASH], appointment_time: at(slot) } });
      expect((await expectThaiError(same, 409, 'same time again')).error.code).toBe('DUPLICATE_APPOINTMENT');
      const next = await me.post('/api/me/appointments', { data: { service_ids: [WASH], appointment_time: at(addMinutes(slot, 30)) } });
      if (next.status() === 201) made.push((await next.json()).appointment_id);
      expect(next.status(), `back-to-back booking: ${await next.text()}`).toBe(201);
    } finally {
      for (const id of made) await me.post(`/api/me/appointments/${id}/cancel`);
    }
  });
});

test.describe('package and promotion refusals', () => {
  test('an expired, used-up or someone else\'s package, or one for a service not on the bill, is refused with the reason', async ({ api, db }) => {
    const staff = await api('staff');
    const manager = await api('manager');
    const P = await newCustomer(api, { label: 'API แพ็กเกจใช้ไม่ได้' });
    const Q = await newCustomer(api, { label: 'API แพ็กเกจคนอื่น' });
    const vid = await pkgFor(db, SVC_HAIRCUT);
    const good = await sellPackage(staff, P.customerId, vid);
    const expired = await sellPackage(staff, P.customerId, vid);
    const usedUp = await sellPackage(staff, P.customerId, vid);
    const others = await sellPackage(staff, Q.customerId, vid);
    // states a real card reaches over time (no API to fast-forward a card): past expiry / all uses spent
    await db.query(`UPDATE customer_vouchers SET expired_at = NOW() - INTERVAL '1 day' WHERE customer_voucher_id=$1`, [expired]);
    await db.query('UPDATE customer_vouchers SET remaining_treatments = 0 WHERE customer_voucher_id=$1', [usedUp]);
    const s = await openSessionApi(staff, db, P.customerId);
    try {
      await okJson(await staff.post(`/api/sessions/${s.sessionId}/services`, { data: { service_id: WASH } }), 201);
      const quote = (cv) => staff.post(`/api/sessions/${s.sessionId}/quote`, { data: { customer_voucher_id: cv } });
      expect((await expectThaiError(await quote(good), 400, 'bill without the package service')).error.message).toMatch(/ไม่มีบริการ/);
      await okJson(await staff.post(`/api/sessions/${s.sessionId}/services`, { data: { service_id: SVC_HAIRCUT } }), 201);
      expect((await expectThaiError(await quote(expired), 400, 'expired card')).error.message).toMatch(/หมดอายุ/);
      expect((await expectThaiError(await quote(usedUp), 400, 'used-up card')).error.message).toMatch(/ใช้ครบ/);
      expect((await expectThaiError(await quote(others), 400, 'someone else\'s card')).error.message).toMatch(/ไม่ใช่ของลูกค้า/);
      const ok = await okJson(await quote(good));
      expect(ok.voucher_treatments).toBe(1);
      // checkout with a refused card changes nothing
      const pay = await staff.post(`/api/sessions/${s.sessionId}/checkout`, { data: { customer_voucher_id: expired, payment_method: 'CASH' } });
      await expectThaiError(pay, 400, 'checkout with an expired card');
      const { rows: [st] } = await db.query('SELECT status FROM service_sessions WHERE session_id=$1', [s.sessionId]);
      expect(st.status).toBe('OPEN');
      for (const cv of [good, expired, usedUp, others]) {
        const { rows: [{ n }] } = await db.query(`SELECT count(*)::int AS n FROM orders WHERE customer_voucher_id=$1`, [cv]);
        expect(n, `bills charged to card ${cv}`).toBe(0);
      }
    } finally {
      await cleanSession(manager, s.sessionId);
    }
  });

  test('an expired or not-yet-started promotion cannot be used, and a bill below min_spend gets no discount', async ({ api, db }) => {
    const manager = await api('manager');
    const staff = await api('staff');
    const today = bangkokToday();
    const ensurePromo = async (name, body) => {
      const found = await db.query('SELECT promo_id FROM promotions WHERE promo_name=$1', [name]);
      if (found.rowCount) return (await okJson(await manager.put(`/api/promotions/${found.rows[0].promo_id}`, { data: { promo_name: name, ...body } }))).promo_id;
      return (await okJson(await manager.post('/api/promotions', { data: { promo_name: name, ...body } }), 201)).promo_id;
    };
    const parked = { discount_type: 'FIXED', discount_value: 50, min_spend: 0, start_date: `${YEAR - 2}-01-01`, end_date: `${YEAR - 2}-01-31` };
    const names = { past: `${API_PREFIX} โปรหมดอายุ`, future: `${API_PREFIX} โปรยังไม่เริ่ม`, min: `${API_PREFIX} โปรยอดขั้นต่ำ` };
    const past = await ensurePromo(names.past, parked);
    const future = await ensurePromo(names.future, { ...parked, start_date: `${YEAR + 1}-06-01`, end_date: `${YEAR + 1}-06-30` });
    const min = await ensurePromo(names.min, { ...parked, min_spend: 1_000_000, start_date: `${addMinutes({ date: today, time: '00:00' }, -24 * 60).date}`, end_date: `${nextDay(nextDay(today))}` });
    const c = await newCustomer(api, { label: 'API โปรใช้ไม่ได้' });
    const s = await openSessionApi(staff, db, c.customerId);
    try {
      await okJson(await staff.post(`/api/sessions/${s.sessionId}/services`, { data: { service_id: WASH } }), 201);
      const quote = (promo) => staff.post(`/api/sessions/${s.sessionId}/quote`, { data: { promo_id: promo } });
      expect((await expectThaiError(await quote(past), 400, 'expired promotion')).error.message).toMatch(/หมดอายุ/);
      expect((await expectThaiError(await quote(future), 400, 'future promotion')).error.message).toMatch(THAI);
      const below = await quote(min);
      if (below.status() === 200) {
        expect((await below.json()).promo_discount, 'below min_spend: no discount').toBe(0);
      } else {
        expect((await expectThaiError(below, 400, 'below min_spend')).error.message).toMatch(/ขั้นต่ำ/);
      }
      const pay = await staff.post(`/api/sessions/${s.sessionId}/checkout`, { data: { promo_id: past, payment_method: 'CASH' } });
      await expectThaiError(pay, 400, 'checkout with an expired promotion');
      const { rows: [{ n }] } = await db.query('SELECT count(*)::int AS n FROM order_promotions WHERE order_id=$1', [s.orderId]);
      expect(n).toBe(0);
    } finally {
      await cleanSession(await api('manager'), s.sessionId);
      // park every test promotion in the past again so none ever shows at a real checkout
      for (const [k, id] of Object.entries({ past, future, min })) await manager.put(`/api/promotions/${id}`, { data: { promo_name: names[k], ...parked } });
    }
  });
});

test.describe('repeated bill actions', () => {
  test('voiding a bill twice or correcting it twice is refused, and the package use comes back only once', async ({ api, db }) => {
    const manager = await api('manager');
    const R = await newCustomer(api, { label: 'API ถอยซ้ำ' });
    const cv = await sellPackage(manager, R.customerId, await pkgFor(db, SVC_HAIRCUT));
    const full = await usesLeft(db, cv);
    // void twice
    const b1 = await makeBill(manager, db, { customerId: R.customerId, lines: [{ service: SVC_HAIRCUT }], voucherId: cv });
    expect(await usesLeft(db, cv)).toBe(full - 1);
    await okJson(await manager.post(`/api/orders/${b1.orderId}/void`, { data: { reason: 'e2e ถอยครั้งแรก' } }));
    expect(await usesLeft(db, cv)).toBe(full);
    const again = await manager.post(`/api/orders/${b1.orderId}/void`, { data: { reason: 'e2e ถอยซ้ำ' } });
    expect([400, 409], `second void: ${again.status()}`).toContain(again.status());
    await expectThaiError(again, undefined, 'second void');
    expect(await usesLeft(db, cv), 'the use is returned only once').toBe(full);
    // correct twice
    const b2 = await makeBill(manager, db, { customerId: R.customerId, lines: [{ service: SVC_HAIRCUT }], voucherId: cv });
    const corr = await okJson(await manager.post(`/api/orders/${b2.orderId}/correct`, { data: { reason: 'e2e แก้ครั้งแรก' } }), 201);
    try {
      const twice = await manager.post(`/api/orders/${b2.orderId}/correct`, { data: { reason: 'e2e แก้ซ้ำ' } });
      expect([400, 409], `second correction: ${twice.status()}`).toContain(twice.status());
      await expectThaiError(twice, undefined, 'second correction');
      const voidCorrected = await manager.post(`/api/orders/${b2.orderId}/void`, { data: { reason: 'e2e ถอยบิลที่แก้แล้ว' } });
      expect([400, 409]).toContain(voidCorrected.status());
      const { rows: [{ n }] } = await db.query('SELECT count(*)::int AS n FROM orders WHERE corrects_order_id=$1', [b2.orderId]);
      expect(n, 'correction bills for one original').toBe(1);
      expect(await usesLeft(db, cv), 'use returned once by the correction').toBe(full);
    } finally {
      await cleanSession(manager, corr.session_id);
    }
  });
});

test.describe('admin edits', () => {
  test('an admin can still edit a preset that has already been used at the front desk (same values saved again) @BUG-18', async ({ api, db }) => {
    const admin = await api('admin');
    const { rows: [used] } = await db.query(
      `SELECT p.preset_id FROM presets p WHERE p.is_active AND EXISTS (
         SELECT 1 FROM preset_items pi JOIN service_chemical_usages u ON u.preset_item_id = pi.preset_item_id WHERE pi.preset_id = p.preset_id)
       ORDER BY p.preset_id LIMIT 1`);
    expect(used, 'a preset that has been used in a session').toBeTruthy();
    const p = (await okJson(await admin.get('/api/presets?all=1'))).find((x) => x.preset_id === used.preset_id);
    const body = {
      preset_name: p.preset_name, service_id: p.service_id, description: p.description, is_active: p.is_active,
      items: p.items.map((i) => ({ product_id: i.product_id, quantity_used: Number(i.quantity_used) })),
    };
    const res = await admin.put(`/api/presets/${p.preset_id}`, { data: body });
    const text = await res.text();
    expect(res.status(), `saving "${p.preset_name}" unchanged from /admin/presets: ${text}`).toBe(200);
  });
});

test.describe('tokens and login limits', () => {
  test('a refresh token that was logged out, already used, or expired gets 401', async ({ api, db }) => {
    const anon = await api('anon');
    const c = await newCustomer(api, { label: 'API โทเคน' });
    const login = async () => okJson(await anon.post('/api/auth/customer/login', { data: { phone: c.phone, password: c.password } }));
    // logged out
    const t1 = await login();
    await okJson(await anon.post('/api/auth/logout', { data: { refreshToken: t1.refreshToken } }));
    await expectThaiError(await anon.post('/api/auth/refresh', { data: { refreshToken: t1.refreshToken } }), 401, 'refresh after logout');
    // already used (rotation)
    const t2 = await login();
    const rotated = await okJson(await anon.post('/api/auth/refresh', { data: { refreshToken: t2.refreshToken } }));
    expect(rotated.refreshToken).not.toBe(t2.refreshToken);
    await expectThaiError(await anon.post('/api/auth/refresh', { data: { refreshToken: t2.refreshToken } }), 401, 'reuse of a rotated refresh token');
    // expired (the 7-day lifetime has passed)
    const t3 = await login();
    await db.query(`UPDATE refresh_tokens SET expires_at = NOW() - INTERVAL '1 minute' WHERE customer_id=$1 AND revoked_at IS NULL`, [c.customerId]);
    await expectThaiError(await anon.post('/api/auth/refresh', { data: { refreshToken: t3.refreshToken } }), 401, 'expired refresh token');
    // a staff session too (fresh login, never the shared one)
    const s = await okJson(await anon.post('/api/auth/staff/login', { data: STAFF.manager }));
    await okJson(await anon.post('/api/auth/logout', { data: { refreshToken: s.refreshToken } }));
    await expectThaiError(await anon.post('/api/auth/refresh', { data: { refreshToken: s.refreshToken } }), 401, 'staff refresh after logout');
  });

  // keep LAST in this file
  test('wrong passwords in a row hit the login rate limit: 429 with a Thai message (account boss, own client IP)', async ({ api }) => {
    const anon = await api('anon');
    const admin = await api('admin');
    const ip = fakeIp(); // this client's own bucket: the suite's shared budget is not touched
    let hit = null;
    let lockedMessage = null;
    try {
      for (let i = 1; i <= 40; i++) {
        const res = await anon.post('/api/auth/staff/login', { data: { username: STAFF.staff2.username, password: `wrong-${i}` }, headers: { 'X-Forwarded-For': ip } });
        if (res.status() === 429) { hit = { i, res }; break; }
        expect(res.status(), `attempt ${i}`).toBe(401);
        const msg = (await res.json()).error.message;
        if (/ล็อก/.test(msg)) lockedMessage = msg;
      }
      expect(hit, 'no 429 after 40 wrong passwords').not.toBeNull();
      expect(hit.i, 'the limit is 30 failed attempts per 15 minutes').toBe(31);
      const body = await expectThaiError(hit.res, 429, 'rate limited');
      expect(body.error.code).toBe('TOO_MANY_ATTEMPTS');
      expect(body.error.message).toMatch(/บ่อยเกินไป.*15 นาที/);
      // even the right password is refused from that client now
      const right = await anon.post('/api/auth/staff/login', { data: STAFF.staff2, headers: { 'X-Forwarded-For': ip } });
      expect(right.status()).toBe(429);
      expect(lockedMessage, 'boss was locked after 5 wrong passwords (MAX_LOGIN_ATTEMPTS)').toMatch(THAI);
    } finally {
      // unlock boss the way the admin screen does
      const boss = (await okJson(await admin.get('/api/staff'))).find((s) => s.username === STAFF.staff2.username);
      await okJson(await admin.put(`/api/staff/${boss.staff_id}`, {
        data: { staff_name: boss.staff_name, phone: boss.phone, role: boss.role_name, is_active: boss.is_active, line_user_id: boss.line_user_id, username: boss.username, unlock: true },
      }));
    }
    // other clients are unaffected and boss can log in again
    const fresh = await anon.post('/api/auth/staff/login', { data: STAFF.staff2, headers: { 'X-Forwarded-For': fakeIp() } });
    expect(fresh.status(), await fresh.text()).toBe(200);
  });
});
