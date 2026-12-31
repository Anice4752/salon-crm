import fs from 'node:fs';
import { test, expect } from '../fixtures.mjs';
import { apiRegister, customerApi, signIn, freeSlot } from '../lib/customer.mjs';
import { pickFreeTable, cleanSession } from '../ui/frontdesk/helpers.mjs';
import { API_URL, CUSTOMER_URL } from '../playwright.config.mjs';
import { bangkokNow, bangkokToday } from '../lib/dates.mjs';

const OUT = process.env.PROBE_OUT || 'test-results-logs/probe';
fs.mkdirSync(OUT, { recursive: true });
const note = (id, data) => { fs.appendFileSync(`${OUT}/notes.jsonl`, JSON.stringify({ id, ...data }) + '\n'); console.log(id, JSON.stringify(data)); };
const J = async (r) => { const t = await r.text(); try { return JSON.parse(t); } catch { return t; } };
const cust = async (api, playwright, guard, name) => {
  const c = await apiRegister(await api('anon'), { name });
  return { ...c, me: await customerApi(playwright, API_URL, c.session, { entries: guard.entries }) };
};
const staffId = async (db, u) => (await db.query('SELECT staff_id FROM staff_credentials WHERE username=$1', [u])).rows[0].staff_id;
test.afterAll(async ({ playwright }) => { /* sessions are closed inside each test */ });

test('01 commission goes to whoever is logged in, not to the chosen stylist', async ({ api, db }) => {
  const admin = await api('admin'), nan = await api('staff'), anon = await api('anon');
  const c = await apiRegister(anon, { name: 'ทดสอบหน้าร้าน สำรวจคอม' });
  const nanId = await staffId(db, 'nan'), adminId = await staffId(db, 'admin');
  const table = await pickFreeTable(db);
  const before = await J(await nan.get('/api/my-work')), beforeA = await J(await admin.get('/api/my-work'));
  const s = await J(await admin.post('/api/sessions', { data: { table_number: table, customer_id: c.customerId, staff_id: nanId } }));
  await admin.post(`/api/sessions/${s.session_id}/services`, { data: { service_id: 4 } });
  const d = await J(await admin.get(`/api/sessions/${s.session_id}`));
  const paid = await admin.post(`/api/sessions/${s.session_id}/checkout`, { data: { payment_method: 'CASH' } });
  const after = await J(await nan.get('/api/my-work')), afterA = await J(await admin.get('/api/my-work'));
  note('01-commission', { session_stylist: d.staff_name, line_staff: d.lines[0].staff_name, paid: paid.status(),
    chosen_stylist_gain: after.service_revenue - before.service_revenue, logged_in_gain: afterA.service_revenue - beforeA.service_revenue });
});

test('02 booking with several services + note: what staff sees', async ({ page, api, db, playwright, guard, browser }) => {
  const mgr = await api('manager');
  const c = await cust(api, playwright, guard, 'ทดสอบหน้าร้าน หลายบริการ');
  const alertsBefore = (await J(await mgr.get('/api/alerts'))).length;
  const nanId = await staffId(db, 'nan');
  const slot = await freeSlot(db, { minutes: 105 });
  const b = await c.me.post('/api/me/appointments', { data: { service_ids: [4, 5, 8], appointment_time: `${slot.date}T${slot.time}:00`, note: 'ขอช่างผู้หญิง' } });
  const appt = await J(b);
  const alertsAfter = (await J(await mgr.get('/api/alerts'))).length;
  note('02-new-booking', { status: b.status(), slot, alerts_before: alertsBefore, alerts_after: alertsAfter, booked: appt.services });
  // pretend it is now (only the time of this test booking is moved) and start it
  await db.query(`UPDATE appointments SET appointment_time = date_trunc('minute', NOW() AT TIME ZONE 'Asia/Bangkok'), table_number=NULL WHERE appointment_id=$1`, [appt.appointment_id]);
  const table = await pickFreeTable(db);
  const s = await J(await mgr.post('/api/sessions', { data: { table_number: table, customer_id: c.customerId, appointment_id: appt.appointment_id } }));
  const { authFor } = await import('../global-setup.mjs');
  const ctx = await browser.newContext({ storageState: (await authFor('manager')).file, viewport: { width: 1366, height: 900 }, baseURL: page.context()._options?.baseURL });
  const p = await ctx.newPage();
  await p.goto(`${test.info().project.use.baseURL}/sessions/${s.session_id}`);
  await p.getByRole('heading', { level: 1 }).waitFor();
  await p.waitForTimeout(1500);
  const banner = await p.getByText('ลูกค้าจอง:').textContent();
  const body = await p.locator('main').innerText();
  note('02-session-screen', { banner, shows_note: body.includes('ขอช่างผู้หญิง'), shows_media_consent: /ลงรูป/.test(body), has_move_table: /ย้ายโต๊ะ|เปลี่ยนโต๊ะ/.test(body), has_change_stylist: /เปลี่ยนช่าง/.test(body) });
  await p.screenshot({ path: `${OUT}/02-session.png`, fullPage: true });
  // status pushed around while the session is open
  const back = await mgr.patch(`/api/appointments/${appt.appointment_id}`, { data: { status: 'CANCELLED' } });
  const ses = await J(await mgr.get(`/api/sessions/${s.session_id}`));
  note('02-cancel-while-in-service', { http: back.status(), body: (await J(back)).status || (await J(back)).error?.message, session_still: ses.status });
  await cleanSession(mgr, s.session_id);
  await ctx.close();
});

test('03 customer cancels: does the shop hear about it', async ({ api, db, playwright, guard }) => {
  const mgr = await api('manager'), admin = await api('admin');
  const c = await cust(api, playwright, guard, 'ทดสอบหน้าร้าน ยกเลิกเอง');
  const slot = await freeSlot(db, { minutes: 45 });
  const a = await J(await c.me.post('/api/me/appointments', { data: { service_ids: [4], appointment_time: `${slot.date}T${slot.time}:00` } }));
  await mgr.patch(`/api/appointments/${a.appointment_id}`, { data: { status: 'CONFIRMED' } });
  const al = (await J(await admin.get('/api/alerts'))).length;
  const r = await c.me.post(`/api/me/appointments/${a.appointment_id}/cancel`);
  const al2 = (await J(await admin.get('/api/alerts'))).length;
  const audit = await db.query(`SELECT action FROM audit_logs WHERE target_type='appointments' AND target_id=$1`, [a.appointment_id]);
  note('03-customer-cancel', { http: r.status(), alerts_before: al, alerts_after: al2, audit_rows: audit.rows.map((x) => x.action) });
  // staff cancels: who did it?
  const a2 = await J(await c.me.post('/api/me/appointments', { data: { service_ids: [4], appointment_time: `${slot.date}T${slot.time}:00` } }));
  await mgr.patch(`/api/appointments/${a2.appointment_id}`, { data: { status: 'CANCELLED' } });
  const audit2 = await db.query(`SELECT action FROM audit_logs WHERE target_type='appointments' AND target_id=$1`, [a2.appointment_id]);
  note('03-staff-cancel-audit', { audit_rows: audit2.rows.map((x) => x.action) });
});

test('04 customer history: service without preset, removed line', async ({ page, api, db, playwright, guard }) => {
  const mgr = await api('manager');
  const c = await cust(api, playwright, guard, 'ทดสอบหน้าร้าน ประวัติ');
  const table = await pickFreeTable(db);
  const s = await J(await mgr.post('/api/sessions', { data: { table_number: table, customer_id: c.customerId } }));
  const p1 = await J(await mgr.post(`/api/sessions/${s.session_id}/presets`, { data: { preset_id: 7 } }));
  await mgr.post(`/api/sessions/${s.session_id}/services`, { data: { service_id: 4 } });
  const lines = (await J(await mgr.get(`/api/sessions/${s.session_id}`))).lines;
  const del = await mgr.delete(`/api/sessions/${s.session_id}/lines/${lines[0].order_detail_id}`, { data: { reason: 'เลือกผิด' } });
  await mgr.post(`/api/sessions/${s.session_id}/checkout`, { data: { payment_method: 'CASH' } });
  const me = await J(await c.me.get('/api/me'));
  note('04-history-api', { removed_line_http: del.status(), history: me.history.map((h) => ({ preset: h.preset_name, notes: h.formula_notes, chemicals: h.chemicals.length })) });
  await page.goto(CUSTOMER_URL + '/about.html');
  await signInAt(page, c.session);
  await page.goto(CUSTOMER_URL + '/account.html#service-history');
  await page.waitForTimeout(2500);
  const tab = page.getByRole('tab', { name: /ประวัติ/ }); if (await tab.count()) await tab.first().click();
  await page.waitForTimeout(800);
  note('04-history-screen', { text: (await page.locator('#service-history-list').innerText()).replace(/\s+/g, ' '), summary: (await page.locator('#service-history-summary').innerText()).replace(/\s+/g, ' ') });
  await page.screenshot({ path: `${OUT}/04-customer-history.png`, fullPage: true });
});
const signInAt = (page, session) => page.evaluate((v) => localStorage.setItem('salon.customer.auth', JSON.stringify(v)), session);

test('05 stylist busy with a walk-in can still be booked online right now', async ({ api, db, playwright, guard }) => {
  const mgr = await api('manager');
  const now = bangkokNow(); const mins = now.getUTCHours() * 60 + now.getUTCMinutes();
  const next = Math.ceil((mins + 1) / 30) * 30; const hhmm = `${String(Math.floor(next / 60)).padStart(2, '0')}:${String(next % 60).padStart(2, '0')}`;
  const w = await cust(api, playwright, guard, 'ทดสอบหน้าร้าน วอล์กอิน'), c = await cust(api, playwright, guard, 'ทดสอบหน้าร้าน จองทับ');
  const bossId = await staffId(db, 'boss'); const table = await pickFreeTable(db);
  const s = await J(await mgr.post('/api/sessions', { data: { table_number: table, customer_id: w.customerId, staff_id: bossId } }));
  await mgr.post(`/api/sessions/${s.session_id}/services`, { data: { service_id: 2 } }); // 180 นาที
  const r = await c.me.post('/api/me/appointments', { data: { service_ids: [8], staff_id: bossId, appointment_time: `${bangkokToday()}T${hhmm}:00` } });
  const b = await J(r);
  note('05-walkin-overlap', { walkin_service_minutes: 180, booked_at: hhmm, http: r.status(), result: b.status || b.error?.message });
  if (b.appointment_id) await c.me.post(`/api/me/appointments/${b.appointment_id}/cancel`);
  await cleanSession(mgr, s.session_id);
});

test('06 staff leaves / deactivated with bookings waiting; closed day', async ({ api, db, playwright, guard }) => {
  const admin = await api('admin');
  const u = `probe${Date.now()}`;
  const st = await J(await admin.post('/api/staff', { data: { staff_name: 'ทดสอบ ช่างชั่วคราว', role: 'staff', username: u, password: 'probe1234' } }));
  const c = await cust(api, playwright, guard, 'ทดสอบหน้าร้าน ช่างลาออก');
  const slot = await freeSlot(db, { minutes: 45, staffId: st.staff_id });
  const a = await J(await c.me.post('/api/me/appointments', { data: { service_ids: [4], staff_id: st.staff_id, appointment_time: `${slot.date}T${slot.time}:00` } }));
  const off = await admin.put(`/api/staff/${st.staff_id}`, { data: { staff_name: 'ทดสอบ ช่างชั่วคราว', role: 'staff', username: u, is_active: false } });
  const row = (await db.query('SELECT status, staff_id FROM appointments WHERE appointment_id=$1', [a.appointment_id])).rows[0];
  note('06-deactivate-staff', { http: off.status(), reply_keys: Object.keys(await J(off)), appointment_after: row, still_inactive_stylist: row.staff_id === st.staff_id });
  const inactive = await admin.post('/api/appointments', { data: { customer_id: c.customerId, staff_id: st.staff_id, appointment_time: `${slot.date}T${slot.time}:00` } });
  const c2 = await cust(api, playwright, guard, 'ทดสอบหน้าร้าน ช่างปิด');
  const viaStaff = await admin.post('/api/appointments', { data: { customer_id: c2.customerId, staff_id: st.staff_id, appointment_time: `${slot.date}T19:00:00` } });
  const v = await J(viaStaff);
  note('06-staff-books-inactive-stylist', { http: viaStaff.status(), result: v.status || v.error?.message, same_customer: inactive.status() });
  if (v.appointment_id) await admin.patch(`/api/appointments/${v.appointment_id}`, { data: { status: 'CANCELLED' } });
  await c.me.post(`/api/me/appointments/${a.appointment_id}/cancel`);
});

test('07 purchase cost, thresholds and stale alerts', async ({ api, db }) => {
  const admin = await api('admin'), mgr = await api('manager');
  const p = await J(await admin.post('/api/products', { data: { product_name: `ทดสอบ สำรวจ ${Date.now()}`, unit: 'ชิ้น', price: 100, cost_price: 40, min_stock_level: 2, initial_stock: 10 } }));
  const po = await J(await mgr.post('/api/purchase-orders', { data: { items: [{ product_id: p.product_id, unit_type: 'BASE', quantity_ordered: 5, unit_cost: 55 }] } }));
  await mgr.post(`/api/purchase-orders/${po.po_id}/receive`);
  const q = (await db.query('SELECT cost_price, current_stock FROM products WHERE product_id=$1', [p.product_id])).rows[0];
  note('07-po-cost', { old_cost: 40, po_cost: 55, cost_after_receive: Number(q.cost_price), stock: Number(q.current_stock) });
  await admin.put(`/api/products/${p.product_id}`, { data: { product_name: p.product_name, unit: 'ชิ้น', price: 100, cost_price: 40, min_stock_level: 50 } });
  const al = async (role) => (await J(await (await api(role)).get('/api/alerts'))).filter((x) => x.product_id === p.product_id).map((x) => x.level);
  note('07-threshold-raised-above-stock', { stock: 15, threshold: 50, alerts: await al('admin') });
  await mgr.post(`/api/products/${p.product_id}/adjust`, { data: { type: 'DAMAGE', quantity: 15, reason: 'สำรวจ' } });
  note('07-out-of-stock-who-sees', { admin: await al('admin'), manager: await al('manager'), staff: await al('staff') });
  await mgr.post(`/api/products/${p.product_id}/adjust`, { data: { type: 'PURCHASE', quantity: 100, reason: 'สำรวจ' } });
  note('07-restocked-alert-still-unread', { admin: await al('admin') });
});

test('08 money: three screens agree?', async ({ api, db }) => {
  const mgr = await api('manager');
  const from = bangkokToday().slice(0, 8) + '01', to = bangkokToday();
  const rep = await J(await mgr.get(`/api/reports/sales?from=${from}&to=${to}`));
  const sum = (l, k) => Math.round(l.reduce((s, x) => s + Number(x[k]), 0) * 100) / 100;
  const orders = await J(await mgr.get(`/api/orders?from=${from}&to=${to}`));
  const dash = await J(await mgr.get('/api/dashboard')), day = rep.by_day.find((d) => d.day === to);
  const pk = (await db.query(`SELECT COALESCE(SUM(net_amount),0) n FROM orders WHERE status='COMPLETED' AND session_id IS NULL AND order_date>=$1::date`, [from])).rows[0].n;
  const disc = (await db.query(`SELECT COALESCE(SUM(discount_amount),0) n, COALESCE(SUM(voucher_amount),0) v FROM orders WHERE status='COMPLETED' AND order_date>=$1::date`, [from])).rows[0];
  note('08-money', { by_day: sum(rep.by_day, 'net'), by_method: sum(rep.by_method, 'net'), by_staff: sum(rep.by_staff, 'revenue'), packages_sold: Number(pk), discounts: Number(disc.n), package_used: Number(disc.v),
    orders_listed: orders.length, orders_total: sum(orders.filter((o) => o.status === 'COMPLETED'), 'net_amount'), dash_today: Number(dash.sales_today), report_today: Number(day?.net || 0) });
});

test('09 customer record: what staff cannot see or change', async ({ page, api, db, playwright, guard, browser }) => {
  const mgr = await api('manager');
  const c = await cust(api, playwright, guard, 'ทดสอบหน้าร้าน โปรไฟล์');
  const slot = await freeSlot(db, { minutes: 45 });
  const a = await J(await c.me.post('/api/me/appointments', { data: { service_ids: [4], appointment_time: `${slot.date}T${slot.time}:00` } }));
  const { authFor } = await import('../global-setup.mjs');
  const ctx = await browser.newContext({ storageState: (await authFor('manager')).file, viewport: { width: 1366, height: 900 } });
  const p = await ctx.newPage(); const base = test.info().project.use.baseURL;
  await p.goto(`${base}/customers/${c.customerId}`); await p.getByRole('heading', { level: 1 }).waitFor(); await p.waitForTimeout(1000);
  const t = await p.locator('main').innerText();
  note('09-profile', { shows_upcoming_booking: t.includes(slot.time), mentions_booking: /นัด/.test(t), mentions_bills: /บิล|ใบเสร็จ/.test(t) });
  await p.screenshot({ path: `${OUT}/09-profile.png`, fullPage: true });
  await p.goto(`${base}/appointments`); await p.getByLabel('เลือกวันที่').fill(slot.date); await p.getByText('ทดสอบหน้าร้าน โปรไฟล์').first().waitFor();
  const row = p.getByRole('row').filter({ hasText: 'ทดสอบหน้าร้าน โปรไฟล์' });
  note('09-future-booking-buttons', { buttons: await row.getByRole('button').allInnerTexts() });
  await p.screenshot({ path: `${OUT}/09-appointments.png`, fullPage: true });
  const moved = await mgr.patch(`/api/appointments/${a.appointment_id}`, { data: { staff_id: await staffId(db, 'boss') } });
  note('09-api-can-change-stylist', { http: moved.status() });
  await c.me.post(`/api/me/appointments/${a.appointment_id}/cancel`);
  // staff cannot change own password anywhere
  await p.goto(`${base}/my-work`); await p.waitForTimeout(800);
  note('09-password-link', { found: await p.getByText(/เปลี่ยนรหัสผ่าน/).count() });
  await ctx.close();
});

test('10 product form: unit that is not in the list; store page and out-of-stock items', async ({ page, db, browser }) => {
  const { authFor } = await import('../global-setup.mjs');
  const ctx = await browser.newContext({ storageState: (await authFor('admin')).file, viewport: { width: 1366, height: 900 } });
  const p = await ctx.newPage(); const base = test.info().project.use.baseURL;
  await p.goto(`${base}/admin/products`);
  const odd = (await db.query(`SELECT product_name, unit FROM products WHERE unit NOT IN ('ml','g','หลอด','ขวด','ชิ้น','ซอง') ORDER BY 1`)).rows;
  for (const o of odd) {
    await p.getByRole('row').filter({ hasText: o.product_name }).getByRole('button', { name: 'แก้ไข' }).first().click();
    const sel = p.getByRole('dialog').locator('select').filter({ has: p.locator('option', { hasText: /^ml$/ }) });
    const shown = await sel.evaluate((s) => s.options[s.selectedIndex]?.text ?? '(ว่าง)');
    let sent = null; await p.route('**/api/products/*', async (r) => { if (r.request().method() === 'PUT') { sent = r.request().postDataJSON().unit; await r.abort(); } else await r.continue(); });
    await p.getByRole('dialog').getByRole('button', { name: 'บันทึก' }).click(); await p.waitForTimeout(500);
    note('10-unit', { product: o.product_name, real_unit: o.unit, form_shows: shown, would_save: sent });
    await p.screenshot({ path: `${OUT}/10-unit.png` }); await p.unroute('**/api/products/*'); await p.reload();
  }
  await ctx.close();
  await page.goto(CUSTOMER_URL + '/store.html'); await page.locator('.showcase-card').first().waitFor();
  const cards = await page.locator('.showcase-card').allInnerTexts();
  const zero = (await db.query(`SELECT product_name FROM products WHERE price>0 AND current_stock<=0`)).rows.map((r) => r.product_name);
  note('10-store', { cards: cards.length, out_of_stock_shown: zero.filter((z) => cards.some((c) => c.includes(z))), says_sold_out: cards.some((c) => /หมด/.test(c.replace(/สินค้าหมดสต๊อก/g, ''))) });
});
