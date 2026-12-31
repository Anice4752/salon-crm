// รอบแก้ทั้งรายการ A1–A14 / B1–B12 (docs/FULL-TEST-2026-12-31.md) — commit จริง จึงบังคับใช้ TEST_DATABASE_URL (ต้อง migrate + seed แล้ว)
import { test, after, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';

if (!process.env.TEST_DATABASE_URL) throw new Error('ต้องตั้ง TEST_DATABASE_URL (ฐานข้อมูลทดสอบ) — ห้ามใช้ DATABASE_URL จริง');
process.env.NODE_ENV = 'test';
process.env.LINE_CHANNEL_ACCESS_TOKEN = ''; // ห้ามส่งอะไรไป LINE ของร้าน
process.env.DATABASE_URL = process.env.TEST_DATABASE_URL;

const { default: request } = await import('supertest');
const { createApp } = await import('../src/app.js');
const { signAccessToken } = await import('../src/middleware/auth.js');
const { pool } = await import('../src/db/pool.js');
const app = createApp();
const q = async (sql, params) => (await pool.query(sql, params)).rows;

const mkStaff = async (name, role, active = true) => (await q('INSERT INTO staff (staff_name, role_id, is_active) VALUES ($1,$2,$3) RETURNING staff_id', [name, role, active]))[0].staff_id;
const ID = { admin: await mkStaff('ฟ เจ้าของ', 1), manager: await mkStaff('ฟ ผู้จัดการ', 2), ann: await mkStaff('ฟ ช่างแอน', 3), bee: await mkStaff('ฟ ช่างบี', 3), gone: await mkStaff('ฟ ช่างลาออก', 3, false) };
const as = (sub, role) => ({ Authorization: `Bearer ${signAccessToken({ kind: 'staff', sub, role, name: 't' })}` });
const admin = as(ID.admin, 'admin'), manager = as(ID.manager, 'manager'), ann = as(ID.ann, 'staff'), bee = as(ID.bee, 'staff');
const cust = (c) => ({ Authorization: `Bearer ${signAccessToken({ kind: 'customer', sub: c.customer_id, name: 't' })}` });
const call = (method, path, auth, body) => { const r = request(app)[method](`/api${path}`).set(auth); return body === undefined ? r : r.send(body); };
const ok = async (p, status) => { const r = await p; assert.ok(status ? r.status === status : r.status < 300, `${r.status} ${JSON.stringify(r.body)}`); return r.body; };

const TABLES = ['FX1', 'FX2', 'FX3'];
await pool.query(`INSERT INTO salon_tables (table_number) SELECT unnest($1::text[]) ON CONFLICT DO NOTHING`, [TABLES]);
const service = async (name, price = 500, mins = 60) => (await q('INSERT INTO services (service_name, price, duration_minutes) VALUES ($1,$2,$3) RETURNING *', [name, price, mins]))[0];
const cut = await service('ฟ ตัดผม', 350, 45), color = await service('ฟ ทำสี', 1500, 120), spa = await service('ฟ สปาผม', 600, 30);
const product = async (name, o = {}) => (await q(`INSERT INTO products (product_name, unit, pack_unit, pack_size, price, cost_price, current_stock, min_stock_level) VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING *`,
  [name, o.unit ?? 'ml', o.pack_unit ?? 'ขวด', o.pack_size ?? 100, o.price ?? 0, o.cost ?? 100, o.stock ?? 1000, o.min ?? 10]))[0];

let n = 0;
const customer = async (extra = {}) => {
  const [c] = await q('INSERT INTO customers (customer_name, phone, media_consent) VALUES ($1,$2,$3) RETURNING *', [extra.name ?? 'ฟ ลูกค้า', `0977${String(process.pid % 1000).padStart(3, '0')}${String(n++).padStart(3, '0')}`, extra.media ?? null]);
  return c;
};
/** วันข้างหน้า (ร้านเปิด) เวลา hh:mm — แต่ละเทสใช้คนละวัน จึงไม่ชนกัน */
let dayNo = 20;
const futureDay = () => {
  const d = new Date(Date.now() + dayNo++ * 86400000);
  const day = d.toLocaleDateString('sv-SE', { timeZone: 'Asia/Bangkok' });
  return new Date(day + 'T12:00:00Z').getUTCDay() === 0 ? futureDay() : day; // อาทิตย์เปิด 13:00
};
const book = (c, body) => ok(call('post', '/me/appointments', cust(c), { service_ids: [cut.service_id], ...body }), 201);
const staffBook = async (c, body) => ok(call('post', '/appointments', admin, { customer_id: c.customer_id, ...body }), 201);
const seat = (c, body = {}, auth = admin) => call('post', '/sessions', auth, { table_number: 'FX1', customer_id: c.customer_id, staff_id: ID.ann, ...body });
const lineOf = async (detailId) => (await q('SELECT * FROM order_details WHERE order_detail_id=$1', [detailId]))[0];
const pay = (s, body = {}) => call('post', `/sessions/${s.session_id}/checkout`, admin, { payment_method: 'CASH', ...body });
const auditOf = (action, id) => q('SELECT * FROM audit_logs WHERE action=$1 AND target_id=$2 ORDER BY audit_id', [action, id]);

// โต๊ะทดสอบว่างก่อนเทสถัดไป และนัดของเทสนี้ไม่ค้างไปกันช่างของเทสอื่น
afterEach(async () => {
  await pool.query(`UPDATE service_sessions SET status='COMPLETED', closed_at=NOW() WHERE status='OPEN' AND (table_number = ANY($1) OR staff_id = ANY($2))`, [TABLES, Object.values(ID)]);
  await pool.query(`UPDATE appointments SET status='DONE' WHERE status IN ('PENDING','CONFIRMED','IN_SERVICE') AND customer_id IN (SELECT customer_id FROM customers WHERE customer_name LIKE 'ฟ %')`);
});
after(async () => {
  await pool.query('UPDATE staff SET is_active=FALSE WHERE staff_id = ANY($1)', [Object.values(ID)]);
  await pool.query('UPDATE salon_tables SET is_active=FALSE WHERE table_number = ANY($1)', [TABLES]);
  await pool.end();
});
const nearMidnight = () => { const d = new Date().toLocaleTimeString('en-GB', { timeZone: 'Asia/Bangkok' }); return d < '02:05' || d > '20:55'; };

// ---------------- A1 ----------------
const shopNews = async (auth, a) => (await ok(call('get', '/notifications', auth))).filter((x) => x.appointment_id === a.appointment_id);

test('A1 a customer booking, moving and cancelling online each tells the shop', async () => {
  const c = await customer(), day = futureDay();
  const a = await book(c, { appointment_time: `${day}T11:00:00`, staff_id: ID.ann, service_ids: [cut.service_id, spa.service_id] });
  const [first] = await shopNews(admin, a);
  assert.equal(first.kind, 'BOOKING_NEW'); assert.equal(first.customer_name, 'ฟ ลูกค้า'); assert.equal(first.is_read, false);
  assert.equal(first.data.time, `${day} 11:00`); assert.deepEqual([...first.data.services].sort(), ['ฟ ตัดผม', 'ฟ สปาผม'].sort()); assert.equal(first.data.staff_name, 'ฟ ช่างแอน');
  await ok(call('patch', `/me/appointments/${a.appointment_id}`, cust(c), { appointment_time: `${day}T14:00:00` }));
  await ok(call('post', `/me/appointments/${a.appointment_id}/cancel`, cust(c), {}));
  const news = await shopNews(admin, a);
  assert.deepEqual(news.map((x) => x.kind), ['BOOKING_CANCELLED', 'BOOKING_MOVED', 'BOOKING_NEW']);
  assert.equal(news[1].data.old_time, `${day} 11:00`); assert.equal(news[1].data.time, `${day} 14:00`);
});

test('A1 a stylist is told about their own and unassigned bookings only, and reading is per person', async () => {
  const c = await customer(), day = futureDay();
  const mine = await book(c, { appointment_time: `${day}T11:00:00`, staff_id: ID.ann });
  const open = await book(await customer(), { appointment_time: `${day}T15:00:00` });
  assert.equal((await shopNews(ann, mine)).length, 1); assert.equal((await shopNews(bee, mine)).length, 0);
  assert.equal((await shopNews(ann, open)).length, 1); assert.equal((await shopNews(bee, open)).length, 1);
  await ok(call('post', '/notifications/read', ann, {}));
  assert.equal((await shopNews(ann, mine)).length, 0); assert.equal((await shopNews(admin, mine)).length, 1);
  const all = await ok(call('get', '/notifications?all=1', ann));
  assert.equal(all.find((x) => x.appointment_id === mine.appointment_id).is_read, true);
});

test('A1 when a customer changes stylist both stylists are told', async () => {
  const c = await customer(), day = futureDay();
  const a = await book(c, { appointment_time: `${day}T11:00:00`, staff_id: ID.ann });
  await ok(call('patch', `/me/appointments/${a.appointment_id}`, cust(c), { appointment_time: `${day}T11:00:00`, staff_id: ID.bee }));
  for (const who of [ann, bee]) assert.equal((await shopNews(who, a)).filter((x) => x.kind === 'BOOKING_MOVED').length, 1);
});

// ---------------- A2 ----------------
test('A2 work entered by the counter account is credited to the stylist of the table; who pressed stays in the stock log', async () => {
  const p = await product('ฟ ครีม A2'), retail = await product('ฟ แชมพูขาย A2', { price: 200, unit: 'ขวด', pack_size: 1, stock: 20 });
  const [preset] = await q('INSERT INTO presets (preset_name, service_id) VALUES ($1,$2) RETURNING *', ['ฟ สูตร A2', color.service_id]);
  await pool.query('INSERT INTO preset_items (preset_id, product_id, quantity_used, unit) VALUES ($1,$2,10,$3)', [preset.preset_id, p.product_id, 'ml']);
  const s = await ok(seat(await customer()), 201);
  await ok(call('post', `/sessions/${s.session_id}/presets`, admin, { preset_id: preset.preset_id }), 201);
  await ok(call('post', `/sessions/${s.session_id}/services`, admin, { service_id: cut.service_id }), 201);
  await ok(call('post', `/sessions/${s.session_id}/products`, admin, { product_id: retail.product_id, quantity: 1 }), 201);
  const d = await ok(call('get', `/sessions/${s.session_id}`, admin));
  assert.deepEqual(d.lines.map((l) => l.staff_id), [ID.ann, ID.ann, ID.ann]);
  assert.deepEqual(d.history.map((h) => h.staff_id), [ID.ann, ID.ann]);
  assert.deepEqual((await q('SELECT DISTINCT created_by FROM inventory_logs WHERE session_id=$1', [s.session_id])).map((r) => r.created_by), [ID.admin]);
  const usage = (await ok(call('get', '/reports/usage?group_by=staff', manager))).filter((u) => u.product_name === 'ฟ ครีม A2');
  assert.deepEqual(usage.map((u) => u.label), ['ฟ ช่างแอน']);
  await ok(pay(s));
  assert.equal((await ok(call('get', '/my-work', ann))).service_revenue >= 1850, true);
});

test('A2 one line can be done by another stylist, but not by someone who no longer works here', async () => {
  const s = await ok(seat(await customer()), 201);
  const r = await ok(call('post', `/sessions/${s.session_id}/services`, ann, { service_id: cut.service_id, staff_id: ID.bee }), 201);
  assert.equal(r.order_detail.staff_id, ID.bee); assert.equal(r.history.staff_id, ID.bee);
  assert.equal((await call('post', `/sessions/${s.session_id}/services`, ann, { service_id: cut.service_id, staff_id: ID.gone })).status, 400);
});

test('A2 the counter can fix the stylist of a line before payment; a stylist cannot take over a line', async () => {
  const s = await ok(seat(await customer()), 201);
  const r = await ok(call('post', `/sessions/${s.session_id}/services`, admin, { service_id: cut.service_id }), 201);
  const path = `/sessions/${s.session_id}/lines/${r.order_detail.order_detail_id}/staff`;
  assert.equal((await call('put', path, bee, { staff_id: ID.bee })).status, 403);
  await ok(call('put', path, manager, { staff_id: ID.bee }));
  assert.equal((await lineOf(r.order_detail.order_detail_id)).staff_id, ID.bee);
  assert.equal((await q('SELECT staff_id FROM service_history WHERE history_id=$1', [r.history.history_id]))[0].staff_id, ID.bee);
  assert.equal((await auditOf('CHANGE_LINE_STAFF', r.order_detail.order_detail_id)).length, 1);
  await ok(pay(s));
  assert.equal((await call('put', path, manager, { staff_id: ID.ann })).status, 400);
});

// ---------------- A3 ----------------
test('A3 a stylist busy with a walk-in cannot be booked online for that time; staff may still book, with a warning', async (t) => {
  if (nearMidnight()) return t.skip('ใกล้ปิดร้าน/เที่ยงคืน');
  const s = await ok(seat(await customer()), 201);
  await ok(call('post', `/sessions/${s.session_id}/services`, admin, { service_id: color.service_id }), 201);
  const day = new Date().toLocaleDateString('sv-SE', { timeZone: 'Asia/Bangkok' });
  const { body: { busy } } = await request(app).get(`/api/public/availability?date=${day}`);
  assert.ok(busy.some((b) => b.staff_id === ID.ann), 'หน้าจองต้องเห็นว่าช่างไม่ว่าง');
  const { assertBookable, stylistSessionWarning } = await import('../src/lib/availability.js');
  const [{ start }] = await q(`SELECT to_char(LOCALTIMESTAMP + INTERVAL '30 minutes', 'YYYY-MM-DD HH24:MI:SS') AS start`);
  await assert.rejects(assertBookable(pool, { start, minutes: 30, staffId: ID.ann, withSessions: true }), (e) => e.code === 'STYLIST_BUSY');
  await assertBookable(pool, { start, minutes: 30, staffId: ID.bee, withSessions: true });
  await assertBookable(pool, { start, minutes: 30, staffId: ID.ann });
  assert.match(await stylistSessionWarning(pool, { start, minutes: 30, staffId: ID.ann }), /FX1/);
  const [{ later }] = await q(`SELECT to_char(LOCALTIMESTAMP + INTERVAL '1 day', 'YYYY-MM-DD HH24:MI:SS') AS later`);
  await assertBookable(pool, { start: later, minutes: 30, staffId: ID.ann, withSessions: true });
});

test('A3 a table opened from an unassigned booking keeps one stylist busy, not two', async (t) => {
  if (nearMidnight()) return t.skip('ใกล้ปิดร้าน/เที่ยงคืน');
  const c = await customer();
  const [a] = await q(`INSERT INTO appointments (customer_id, service_id, appointment_time, status) VALUES ($1,$2,LOCALTIMESTAMP,'CONFIRMED') RETURNING *`, [c.customer_id, cut.service_id]);
  await ok(seat(c, { appointment_id: a.appointment_id }), 201);
  const { busyOnDate } = await import('../src/lib/availability.js');
  const [{ day }] = await q('SELECT CURRENT_DATE::text AS day');
  const mine = (await busyOnDate(pool, day)).filter((b) => b.staff_id === ID.ann || b.staff_id == null);
  assert.deepEqual(mine.map((b) => b.staff_id), [ID.ann]);
});

// ---------------- A4 ----------------
test('A4 the table page shows every booked service, the note and the photo consent', async () => {
  const c = await customer({ media: 'none' });
  const [a] = await q(`INSERT INTO appointments (customer_id, service_id, appointment_time, status, note) VALUES ($1,$2,LOCALTIMESTAMP,'CONFIRMED','ขอช่างผู้หญิง') RETURNING *`, [c.customer_id, color.service_id]);
  await pool.query('INSERT INTO appointment_services VALUES ($1,$2),($1,$3)', [a.appointment_id, color.service_id, cut.service_id]);
  const s = await ok(seat(c, { appointment_id: a.appointment_id }), 201);
  const d = await ok(call('get', `/sessions/${s.session_id}`, ann));
  assert.deepEqual(d.booked_services.map((x) => x.service_name), ['ฟ ทำสี', 'ฟ ตัดผม']);
  assert.equal(d.booked_note, 'ขอช่างผู้หญิง'); assert.equal(d.media_consent, 'none');
});

// ---------------- A5 / A6 ----------------
test('A5 A6 a removed line leaves the history of the customer, and services without a preset keep their name', async () => {
  const c = await customer(), s = await ok(seat(c), 201);
  await ok(call('post', `/sessions/${s.session_id}/services`, admin, { service_id: cut.service_id }), 201);
  const wrong = await ok(call('post', `/sessions/${s.session_id}/services`, admin, { service_id: spa.service_id }), 201);
  await ok(call('delete', `/sessions/${s.session_id}/lines/${wrong.order_detail.order_detail_id}`, admin, { reason: 'เลือกผิด' }));
  assert.equal((await ok(call('get', `/sessions/${s.session_id}`, admin))).history.length, 1);
  await ok(pay(s));
  for (const body of [await ok(call('get', '/me', cust(c))), await ok(call('get', `/customers/${c.customer_id}`, ann))]) {
    assert.deepEqual(body.history.map((h) => h.service_name), ['ฟ ตัดผม']);
  }
});

// ---------------- A7 ----------------
test('A7 a stylist who left cannot get new bookings, and the owner sees who is still waiting for them', async () => {
  const c = await customer(), day = futureDay();
  assert.equal((await call('post', '/appointments', admin, { customer_id: c.customer_id, service_id: cut.service_id, staff_id: ID.gone, appointment_time: `${day}T11:00:00` })).status, 400);
  const a = await staffBook(c, { service_id: cut.service_id, staff_id: ID.ann, appointment_time: `${day}T11:00:00` });
  assert.equal((await call('patch', `/appointments/${a.appointment_id}`, admin, { staff_id: ID.gone })).status, 400);
  assert.equal((await seat(await customer(), { staff_id: ID.gone })).status, 400);
  const w = await ok(call('get', `/staff/${ID.ann}/waiting`, admin));
  assert.deepEqual(w.appointments.map((x) => x.appointment_id), [a.appointment_id]); assert.equal(w.appointments[0].customer_name, 'ฟ ลูกค้า');
  const active = await ok(call('get', '/staff?active=1', admin));
  assert.equal(active.some((x) => x.staff_id === ID.gone), false); assert.ok(active.some((x) => x.staff_id === ID.ann));
});

// ---------------- A8 ----------------
test('A8 the sales report adds up: stylists − discounts + packages = sales', async () => {
  const s = await ok(seat(await customer()), 201);
  await ok(call('post', `/sessions/${s.session_id}/services`, admin, { service_id: color.service_id }), 201);
  const [promo] = await q(`INSERT INTO promotions (promo_name, discount_type, discount_value, start_date, end_date) VALUES ('ฟ ลด 100','FIXED',100,NOW()-interval '1 day',NOW()+interval '1 day') RETURNING *`);
  await ok(pay(s, { promo_id: promo.promo_id }));
  const [v] = await q(`INSERT INTO vouchers (voucher_name, price, service_id, uses, validity_months) VALUES ('ฟ แพ็กเกจ A8',900,$1,3,6) RETURNING *`, [cut.service_id]);
  await ok(call('post', `/customers/${(await customer()).customer_id}/vouchers`, admin, { voucher_id: v.voucher_id, payment_method: 'CASH' }), 201);
  const r = await ok(call('get', '/reports/sales', manager));
  const staffTotal = r.by_staff.reduce((x, y) => x + Number(y.revenue), 0), net = r.by_day.reduce((x, y) => x + Number(y.net), 0);
  assert.equal(r.summary.by_staff, staffTotal); assert.equal(r.summary.net, net);
  assert.ok(r.summary.discounts >= 100); assert.ok(r.summary.packages >= 900);
  assert.equal(Math.round((r.summary.by_staff - r.summary.discounts + r.summary.packages) * 100), Math.round(net * 100));
});

// ---------------- A9 / B9 ----------------
const order = async (items) => ok(call('post', '/purchase-orders', manager, { items }), 201);
const receive = (po, items) => ok(call('post', '/receiving', ann, { receipt_id: crypto.randomUUID(), po_id: po.po_id, items }), 201);
test('A9 receiving an order updates the cost per pack, also when the price was per small unit', async () => {
  const p = await product('ฟ ครีม A9', { pack_size: 100, cost: 40 });
  await receive(await order([{ product_id: p.product_id, unit_type: 'PACK', quantity_ordered: 2, unit_cost: 55 }]), [{ product_id: p.product_id, quantity: 200 }]);
  const cost = async () => Number((await q('SELECT cost_price FROM products WHERE product_id=$1', [p.product_id]))[0].cost_price);
  assert.equal(await cost(), 55);
  await receive(await order([{ product_id: p.product_id, unit_type: 'BASE', quantity_ordered: 50, unit_cost: 0.6 }]), [{ product_id: p.product_id, quantity: 50 }]);
  assert.equal(await cost(), 60);
  await receive(await order([{ product_id: p.product_id, unit_type: 'PACK', quantity_ordered: 1, unit_cost: 0 }]), [{ product_id: p.product_id, quantity: 100 }]);
  assert.equal(await cost(), 60, 'ของแถม (ราคา 0) ไม่ทำให้ทุนเป็น 0');
});

test('B9 the profit report uses the cost at the time of use, and the owner sees what has no cost', async () => {
  const before = await ok(call('get', '/reports/profit', manager));
  const p = await product('ฟ ขาย B9', { unit: 'ขวด', pack_size: 1, price: 300, cost: 120, stock: 10 });
  const s = await ok(seat(await customer()), 201);
  await ok(call('post', `/sessions/${s.session_id}/products`, admin, { product_id: p.product_id, quantity: 2 }), 201);
  await ok(call('post', `/sessions/${s.session_id}/services`, admin, { service_id: cut.service_id }), 201);
  await ok(pay(s));
  await pool.query('UPDATE products SET cost_price=999 WHERE product_id=$1', [p.product_id]); // ทุนใหม่ไม่ย้อนไปเปลี่ยนของที่ขายแล้ว
  await ok(call('post', `/products/${p.product_id}/adjust`, manager, { type: 'DAMAGE', quantity: 1, reason: 'แตก' }));
  const free = await product('ฟ ไม่มีทุน B9', { unit: 'ขวด', pack_size: 1, price: 50, cost: null, stock: 5 });
  await pool.query('UPDATE products SET cost_price=NULL WHERE product_id=$1', [free.product_id]);
  const s2 = await ok(seat(await customer()), 201);
  await ok(call('post', `/sessions/${s2.session_id}/products`, admin, { product_id: free.product_id, quantity: 1 }), 201);
  await ok(pay(s2));
  const r = await ok(call('get', '/reports/profit', manager));
  const diff = (k) => Math.round((r[k] - before[k]) * 100) / 100;
  assert.equal(diff('sales'), 1000); assert.equal(diff('retail_cost'), 240); assert.equal(diff('damage_cost'), 999);
  assert.equal(diff('commission'), 35); assert.equal(diff('profit'), 1000 - 240 - 999 - 35);
  assert.ok(r.no_cost.some((x) => x.product_name === 'ฟ ไม่มีทุน B9'));
  assert.equal((await call('get', '/reports/profit', ann)).status, 403);
});

// ---------------- A10 / A11 ----------------
const alertsOf = async (auth, p) => (await ok(call('get', '/alerts', auth))).filter((x) => x.product_id === p.product_id);
test('A10 a manager sees out-of-stock, and restocking clears the old warning', async () => {
  const p = await product('ฟ หมด A10', { stock: 12, min: 10 });
  await ok(call('post', `/products/${p.product_id}/adjust`, manager, { type: 'ADJUST', quantity: -12, reason: 'x' }));
  assert.deepEqual((await alertsOf(manager, p)).map((x) => x.level), ['CRITICAL']); assert.equal((await alertsOf(ann, p)).length, 0);
  await ok(call('post', `/products/${p.product_id}/adjust`, manager, { type: 'PURCHASE', quantity: 5, reason: 'x' }));
  assert.deepEqual((await alertsOf(manager, p)).map((x) => x.level), ['WARNING'], 'ยังต่ำกว่าเกณฑ์');
  await ok(call('post', `/products/${p.product_id}/adjust`, manager, { type: 'PURCHASE', quantity: 50, reason: 'x' }));
  assert.equal((await alertsOf(manager, p)).length, 0);
});

test('A10 raising the threshold above what is left warns; lowering it clears the warning', async () => {
  const p = await product('ฟ เกณฑ์ A10', { stock: 30, min: 10 });
  const put = (min) => ok(call('put', `/products/${p.product_id}`, admin, { product_name: p.product_name, unit: p.unit, pack_unit: p.pack_unit, pack_size: p.pack_size, price: 0, cost_price: 100, min_stock_level: min }));
  await put(40); assert.deepEqual((await alertsOf(ann, p)).map((x) => x.level), ['WARNING']);
  await put(45); assert.equal((await alertsOf(ann, p)).length, 1, 'ไม่เตือนซ้ำ');
  await put(5); assert.equal((await alertsOf(ann, p)).length, 0);
});

test('A11 the units the shop really uses are in the list', async () => {
  const { UNITS } = await import('../src/modules/stock.js');
  for (const u of ['กระปุก', 'แผ่น']) assert.ok(UNITS.includes(u), u);
});

// ---------------- A12 / B7 / B12 ----------------
test('A12 B7 B12 the customer site knows what is sold out, hides what is discontinued and shows running promotions', async () => {
  const has = await product('ฟ มีของ', { price: 100, stock: 3 }), out = await product('ฟ หมดของ', { price: 100, stock: 0 }), old = await product('ฟ เลิกขาย', { price: 100 });
  const gone = await service('ฟ เลิกทำ');
  const promo = async (name, from, to) => (await q(`INSERT INTO promotions (promo_name, discount_type, discount_value, start_date, end_date) VALUES ($1,'PERCENT',10,NOW()+$2::interval,NOW()+$3::interval) RETURNING *`, [name, from, to]))[0];
  const now = await promo('ฟ โปรตอนนี้', '-1 day', '5 days'), later = await promo('ฟ โปรหน้า', '3 days', '5 days'), stopped = await promo('ฟ โปรหยุด', '-1 day', '5 days');
  await ok(call('patch', `/products/${old.product_id}`, admin, { is_active: false }));
  await ok(call('patch', `/services/${gone.service_id}`, admin, { is_active: false }));
  await ok(call('patch', `/promotions/${stopped.promo_id}`, manager, { is_active: false }));
  const { buildCatalog } = await import('../src/modules/public.js');
  const c = await buildCatalog(pool);
  const p = (x) => c.products.find((y) => y.product_id === x.product_id);
  assert.equal(p(has).in_stock, true); assert.equal(p(out).in_stock, false); assert.equal(p(old), undefined); assert.equal('current_stock' in p(has), false);
  assert.equal(c.services.some((x) => x.service_id === gone.service_id), false);
  const ids = c.promotions.map((x) => x.promo_id);
  assert.ok(ids.includes(now.promo_id)); assert.equal(ids.includes(later.promo_id), false); assert.equal(ids.includes(stopped.promo_id), false);
  // หยุดแล้วใช้ในบิลไม่ได้ และเปิดกลับได้
  const s = await ok(seat(await customer()), 201);
  await ok(call('post', `/sessions/${s.session_id}/services`, admin, { service_id: cut.service_id }), 201);
  assert.equal((await call('post', `/sessions/${s.session_id}/quote`, admin, { promo_id: stopped.promo_id })).status, 400);
  await ok(call('patch', `/promotions/${stopped.promo_id}`, manager, { is_active: true }));
  await ok(call('post', `/sessions/${s.session_id}/quote`, admin, { promo_id: stopped.promo_id }));
});

test('B7 a discontinued service cannot be booked and leaves the pickers; the admin list still has it', async () => {
  const gone = await service('ฟ เลิกทำ 2'), c = await customer();
  const r = await ok(call('patch', `/services/${gone.service_id}`, admin, { is_active: false }));
  assert.equal(r.is_active, false);
  assert.equal((await call('patch', `/services/${gone.service_id}`, manager, { is_active: true })).status, 403);
  assert.equal((await call('post', '/me/appointments', cust(c), { service_ids: [gone.service_id], appointment_time: `${futureDay()}T11:00:00` })).status, 400);
  assert.equal((await ok(request(app).get('/api/services'))).some((x) => x.service_id === gone.service_id), false);
  assert.equal((await ok(request(app).get('/api/services?all=1'))).find((x) => x.service_id === gone.service_id).is_active, false);
  assert.equal((await auditOf('STOP_SERVICE', gone.service_id)).length, 1);
});

test('B7 a product used by an active preset cannot be discontinued; one that is gets out of the pickers', async () => {
  const used = await product('ฟ ในสูตร B7'), free = await product('ฟ นอกสูตร B7', { stock: 0 });
  const [preset] = await q('INSERT INTO presets (preset_name, service_id) VALUES ($1,$2) RETURNING *', ['ฟ สูตร B7', color.service_id]);
  await pool.query('INSERT INTO preset_items (preset_id, product_id, quantity_used, unit) VALUES ($1,$2,10,$3)', [preset.preset_id, used.product_id, 'ml']);
  const no = await call('patch', `/products/${used.product_id}`, admin, { is_active: false });
  assert.equal(no.status, 409); assert.match(no.body.error.message, /ฟ สูตร B7/);
  await ok(call('patch', `/products/${free.product_id}`, admin, { is_active: false }));
  assert.equal((await ok(call('get', '/products', ann))).some((x) => x.product_id === free.product_id), false);
  assert.ok((await ok(call('get', '/products?all=1', admin))).some((x) => x.product_id === free.product_id));
  assert.equal((await ok(call('get', '/dashboard', manager))).low_stock.some((x) => x.product_id === free.product_id), false);
});

// ---------------- A13 / A14 ----------------
test('A13 a booking being served cannot be cancelled from the queue', async () => {
  const c = await customer();
  const [a] = await q(`INSERT INTO appointments (customer_id, service_id, appointment_time, status) VALUES ($1,$2,LOCALTIMESTAMP,'CONFIRMED') RETURNING *`, [c.customer_id, cut.service_id]);
  await ok(seat(c, { appointment_id: a.appointment_id }), 201);
  for (const status of ['CANCELLED', 'CONFIRMED', 'DONE']) assert.equal((await call('patch', `/appointments/${a.appointment_id}`, admin, { status })).status, 409, status);
  assert.equal((await q('SELECT status FROM appointments WHERE appointment_id=$1', [a.appointment_id]))[0].status, 'IN_SERVICE');
});

test('A14 every cancellation says who did it', async () => {
  const c = await customer(), day = futureDay();
  const a = await staffBook(c, { service_id: cut.service_id, appointment_time: `${day}T11:00:00` }), b = await book(c, { appointment_time: `${day}T15:00:00` });
  await ok(call('patch', `/appointments/${a.appointment_id}`, manager, { status: 'CANCELLED' }));
  await ok(call('post', `/me/appointments/${b.appointment_id}/cancel`, cust(c), {}));
  const [x] = await auditOf('CANCEL_APPOINTMENT', a.appointment_id), [y] = await auditOf('CANCEL_APPOINTMENT', b.appointment_id);
  assert.equal(x.staff_id, ID.manager); assert.equal(y.staff_id, null); assert.equal(y.new_value.by, 'customer');
  const rows = await ok(call('get', `/appointments?date=${day}`, admin));
  assert.equal(rows.find((r) => r.appointment_id === a.appointment_id).cancelled_by, 'ฟ ผู้จัดการ');
  assert.equal(rows.find((r) => r.appointment_id === b.appointment_id).cancelled_by, 'ลูกค้า');
});

// ---------------- B1 / B2 / B6 ----------------
const custNews = async (c, a) => (await ok(call('get', '/me/notifications', cust(c)))).filter((x) => x.appointment_id === a.appointment_id);
test('B1 B2 the customer is told when the shop confirms, changes or cancels a booking', async () => {
  const c = await customer(), day = futureDay(), next = futureDay();
  const a = await book(c, { appointment_time: `${day}T11:00:00`, staff_id: ID.ann });
  await ok(call('patch', `/appointments/${a.appointment_id}`, admin, { status: 'CONFIRMED' }));
  await ok(call('patch', `/appointments/${a.appointment_id}`, admin, { appointment_time: `${next}T13:00:00`, staff_id: ID.bee, service_ids: [color.service_id, spa.service_id], note: 'เปลี่ยนเป็นทำสี' }));
  await ok(call('patch', `/appointments/${a.appointment_id}`, admin, { table_number: 'FX2' })); // จัดโต๊ะไม่รบกวนลูกค้า
  await ok(call('patch', `/appointments/${a.appointment_id}`, admin, { status: 'CANCELLED' }));
  const news = await custNews(c, a);
  assert.deepEqual(news.map((x) => x.kind), ['BOOKING_CANCELLED', 'BOOKING_CHANGED', 'BOOKING_CONFIRMED']);
  assert.equal(news[1].data.old_time, `${day} 11:00`); assert.equal(news[1].data.time, `${next} 13:00`); assert.equal(news[1].data.staff_name, 'ฟ ช่างบี');
  assert.deepEqual(news[1].data.services, ['ฟ ทำสี', 'ฟ สปาผม']);
  assert.equal((await ok(call('get', '/me/notifications', cust(await customer())))).length, 0);
  await ok(call('post', '/me/notifications/read', cust(c), {}));
  assert.ok((await custNews(c, a)).every((x) => x.is_read));
});

test('B2 changing the services re-checks the time; clearing the stylist is possible', async () => {
  const day = futureDay(), c = await customer();
  const a = await staffBook(c, { service_id: cut.service_id, staff_id: ID.ann, appointment_time: `${day}T11:00:00` });
  await staffBook(await customer(), { service_id: cut.service_id, staff_id: ID.ann, appointment_time: `${day}T12:00:00` });
  assert.equal((await call('patch', `/appointments/${a.appointment_id}`, admin, { service_ids: [color.service_id] })).status, 409, 'ทำสี 2 ชม. ชนคิว 12:00');
  await ok(call('patch', `/appointments/${a.appointment_id}`, admin, { service_ids: [color.service_id], staff_id: null, note: null }));
  const row = (await ok(call('get', `/appointments?date=${day}`, admin))).find((r) => r.appointment_id === a.appointment_id);
  assert.equal(row.staff_id, null); assert.deepEqual(row.services, ['ฟ ทำสี']); assert.deepEqual(row.service_ids, [color.service_id]); assert.equal(row.service_id, color.service_id);
  assert.equal((await auditOf('EDIT_APPOINTMENT', a.appointment_id)).length, 1);
});

test('B6 staff can book several services with a note', async () => {
  const day = futureDay(), c = await customer();
  const a = await staffBook(c, { service_ids: [color.service_id, cut.service_id], staff_id: ID.ann, appointment_time: `${day}T11:00:00`, note: 'ผมยาวมาก' });
  const row = (await ok(call('get', `/appointments?date=${day}`, admin))).find((r) => r.appointment_id === a.appointment_id);
  assert.deepEqual(row.services, ['ฟ ทำสี', 'ฟ ตัดผม']); assert.equal(row.note, 'ผมยาวมาก');
  // เวลารวม 165 นาที กันคิว 13:00
  assert.equal((await call('post', '/appointments', admin, { customer_id: (await customer()).customer_id, service_id: cut.service_id, staff_id: ID.ann, appointment_time: `${day}T13:00:00` })).status, 409);
});

// ---------------- B3 ----------------
test('B3 the customer page has upcoming bookings; bills only for manager and up', async () => {
  const c = await customer(), day = futureDay(), s = await ok(seat(c), 201);
  await ok(call('post', `/sessions/${s.session_id}/services`, admin, { service_id: cut.service_id }), 201);
  await ok(pay(s));
  const a = await staffBook(c, { service_id: cut.service_id, appointment_time: `${day}T11:00:00` });
  const seen = await ok(call('get', `/customers/${c.customer_id}`, manager));
  assert.deepEqual(seen.appointments.map((x) => x.appointment_id), [a.appointment_id]);
  assert.equal(seen.bills.length, 1); assert.equal(Number(seen.bills[0].net_amount), 350);
  assert.equal((await ok(call('get', `/customers/${c.customer_id}`, ann))).bills, null);
  assert.equal('bills' in (await ok(call('get', '/me', cust(c)))), false);
});

// ---------------- B4 ----------------
test('B4 move to another table and hand over to another stylist while serving', async () => {
  const c = await customer(), s = await ok(seat(c), 201);
  const r = await ok(call('post', `/sessions/${s.session_id}/services`, admin, { service_id: cut.service_id }), 201);
  await ok(seat(await customer(), { table_number: 'FX2', staff_id: ID.bee }), 201);
  assert.equal((await call('patch', `/sessions/${s.session_id}`, ann, { table_number: 'FX2' })).status, 409);
  await ok(call('patch', `/sessions/${s.session_id}`, ann, { table_number: 'FX3', staff_id: ID.bee }));
  const d = await ok(call('get', `/sessions/${s.session_id}`, admin));
  assert.equal(d.table_number, 'FX3'); assert.equal(d.staff_id, ID.bee); assert.equal(d.lines[0].staff_id, ID.ann, 'งานที่ทำไปแล้วยังเป็นของคนเดิม');
  assert.equal((await call('patch', `/sessions/${s.session_id}`, ann, { staff_id: ID.bee, move_lines: true })).status, 403);
  await ok(call('patch', `/sessions/${s.session_id}`, admin, { staff_id: ID.bee, move_lines: true }));
  assert.equal((await lineOf(r.order_detail.order_detail_id)).staff_id, ID.bee);
  assert.ok((await auditOf('MOVE_SESSION', s.session_id)).length >= 1);
  assert.equal((await call('patch', `/sessions/${s.session_id}`, admin, { staff_id: ID.gone })).status, 400);
});

test('B4 moving the table takes the booking along, and cancelling the table still returns it to the booked table', async () => {
  const c = await customer();
  const [a] = await q(`INSERT INTO appointments (customer_id, service_id, appointment_time, status, table_number) VALUES ($1,$2,LOCALTIMESTAMP,'CONFIRMED','FX2') RETURNING *`, [c.customer_id, cut.service_id]);
  const s = await ok(seat(c, { appointment_id: a.appointment_id }), 201);
  await ok(call('patch', `/sessions/${s.session_id}`, admin, { table_number: 'FX3' }));
  const row = async () => (await q('SELECT table_number, status FROM appointments WHERE appointment_id=$1', [a.appointment_id]))[0];
  assert.equal((await row()).table_number, 'FX3');
  await ok(call('post', `/sessions/${s.session_id}/cancel`, admin, { reason: 'x' }));
  assert.deepEqual(await row(), { table_number: 'FX2', status: 'CONFIRMED' });
});

// ---------------- B5 ----------------
test('B5 changing the password keeps this phone signed in and signs out the others', async () => {
  const { default: bcrypt } = await import('bcryptjs');
  const user = `fx${process.pid}`;
  await pool.query('INSERT INTO staff_credentials (staff_id, username, password_hash) VALUES ($1,$2,$3)', [ID.bee, user, await bcrypt.hash('oldpass12', 4)]);
  const other = await ok(request(app).post('/api/auth/staff/login').send({ username: user, password: 'oldpass12' }));
  const wrong = await call('post', '/auth/staff/change-password', bee, { oldPassword: 'nope', newPassword: 'newpass12' });
  assert.equal(wrong.status, 400, '401 จะทำให้หน้าเว็บคิดว่าหมดเวลาเข้าสู่ระบบ');
  const r = await ok(call('post', '/auth/staff/change-password', bee, { oldPassword: 'oldpass12', newPassword: 'newpass12' }));
  await ok(request(app).post('/api/auth/refresh').send({ refreshToken: r.refreshToken }));
  assert.equal(r.user.sub, ID.bee);
  assert.equal((await request(app).post('/api/auth/refresh').send({ refreshToken: other.refreshToken })).status, 401);
  await ok(request(app).post('/api/auth/staff/login').send({ username: user, password: 'newpass12' }));
  assert.equal((await auditOf('CHANGE_PASSWORD', ID.bee)).length, 1);
});

// ---------------- B8 ----------------
const billOf350 = async () => { const s = await ok(seat(await customer()), 201); await ok(call('post', `/sessions/${s.session_id}/services`, admin, { service_id: cut.service_id }), 201); return s; };
test('B8 cash received gives the change and is on the receipt', async () => {
  const s = await billOf350();
  assert.equal((await pay(s, { cash_received: 300 })).status, 400);
  const r = await ok(pay(s, { cash_received: 500 }));
  assert.equal(Number(r.cash_received), 500); assert.equal(Number(r.change), 150); assert.equal(r.payment_method, 'CASH');
});

test('B8 one bill paid two ways counts in both columns of the report', async () => {
  const method = async (m) => Number((await ok(call('get', '/reports/sales', manager))).by_method.find((x) => x.payment_method === m)?.net || 0);
  const s = await billOf350(), cash = await method('CASH'), qr = await method('PROMPTPAY');
  const bad = (payments) => pay(s, { payment_method: undefined, payments });
  assert.equal((await bad([{ method: 'CASH', amount: 100 }, { method: 'PROMPTPAY', amount: 200 }])).status, 400, 'รวมไม่เท่ายอด');
  assert.equal((await bad([{ method: 'CASH', amount: 100 }, { method: 'CASH', amount: 250 }])).status, 400, 'วิธีซ้ำ');
  const r = await ok(pay(s, { payment_method: undefined, payments: [{ method: 'CASH', amount: 100 }, { method: 'PROMPTPAY', amount: 250 }], cash_received: 120 }));
  assert.equal(r.payment_method, 'SPLIT'); assert.deepEqual(r.payments.map((x) => [x.payment_method, Number(x.amount)]), [['CASH', 100], ['PROMPTPAY', 250]]); assert.equal(Number(r.change), 20);
  assert.equal(await method('CASH') - cash, 100); assert.equal(await method('PROMPTPAY') - qr, 250); assert.equal(await method('SPLIT'), 0);
});

test('B8 the QR of a split bill asks for the PromptPay part only', async () => {
  const s = await billOf350();
  const r = await ok(call('post', `/sessions/${s.session_id}/quote`, admin, { promptpay_amount: 250 }));
  const whole = await ok(call('post', `/sessions/${s.session_id}/quote`, admin, {}));
  assert.equal(r.net, 350); assert.notEqual(r.promptpay.dataUrl, whole.promptpay.dataUrl);
  assert.equal((await call('post', `/sessions/${s.session_id}/quote`, admin, { promptpay_amount: 9999 })).status, 400);
});

// ---------------- B10 ----------------
test('B10 packages that expire within 30 days and still have uses are listed for a call', async () => {
  const c = await customer({ name: 'ฟ ใกล้หมด' }), d = await customer({ name: 'ฟ ยังไกล' });
  const [v] = await q(`INSERT INTO vouchers (voucher_name, price, service_id, uses, validity_months) VALUES ('ฟ แพ็กเกจ B10',900,$1,3,6) RETURNING *`, [cut.service_id]);
  const card = (who, days, left) => pool.query(`INSERT INTO customer_vouchers (customer_id, voucher_id, option_selected, remaining_treatments, total_uses, service_id, expired_at) VALUES ($1,$2,'C',$3,3,$4,NOW()+make_interval(days => $5))`, [who.customer_id, v.voucher_id, left, cut.service_id, days]);
  await card(c, 10, 2); await card(d, 60, 2); await card(d, 5, 0); await card(d, -2, 1);
  const list = (await ok(call('get', '/packages/expiring', ann))).filter((x) => x.voucher_name === 'ฟ แพ็กเกจ B10');
  assert.deepEqual(list.map((x) => [x.customer_name, Number(x.remaining_treatments), x.days_left]), [['ฟ ใกล้หมด', 2, 10]]);
  assert.ok(list[0].phone);
});
