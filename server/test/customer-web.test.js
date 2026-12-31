// เว็บลูกค้า (customer-web): สมัคร/ล็อกอินด้วยเบอร์หรืออีเมล, ข้อมูลร้านสาธารณะ, นัดหลายบริการ
// ใช้ DATABASE_URL ตัวจริง (Neon ข้อมูลทดลอง — เจ้าของร้านอนุญาต 8 ธ.ค. 2026) แต่ไม่แตะข้อมูลของร้าน:
//  - ลูกค้าทดสอบใช้เบอร์ 0990000500–0990000509 / อีเมล @test.invalid และถูกลบก่อน-หลังทุกเทสต์
//  - การแก้ตารางร่วม (staff, services, appointments ของคนอื่น) ทำใน transaction ที่ ROLLBACK เสมอ
//  - ไม่เรียก endpoint ที่เขียน audit_logs (ลบไม่ได้)
import 'dotenv/config';
import { test, beforeEach, after } from 'node:test';
import assert from 'node:assert/strict';
import bcrypt from 'bcryptjs';

process.env.NODE_ENV = 'test';
process.env.BOOKING_MAX_DAYS = '2000'; // จองวันไกล ๆ เพื่อไม่ชนข้อมูลอื่น (ระบบจริง 365 วัน) // ปิด rate limit ของ /api/auth

const { default: request } = await import('supertest');
const { createApp } = await import('../src/app.js');
const { pool } = await import('../src/db/pool.js');
const { signAccessToken } = await import('../src/middleware/auth.js');

const app = createApp();
const TEST_PHONES = Array.from({ length: 10 }, (_, i) => `09900005${String(i).padStart(2, '0')}`);

async function inTx(fn) {
  const db = await pool.connect();
  try {
    await db.query('BEGIN');
    return await fn(db);
  } finally {
    await db.query('ROLLBACK');
    db.release();
  }
}

async function cleanup() {
  const ids = (await pool.query(
    `SELECT customer_id FROM customers WHERE phone = ANY($1) OR email LIKE '%@test.invalid'`, [TEST_PHONES],
  ).catch(async (e) => {
    if (e.code !== '42703') throw e; // ก่อน migration ยังไม่มีคอลัมน์ email
    return pool.query('SELECT customer_id FROM customers WHERE phone = ANY($1)', [TEST_PHONES]);
  })).rows.map((r) => r.customer_id);
  if (!ids.length) return;
  await pool.query('DELETE FROM appointments WHERE customer_id = ANY($1)', [ids]);
  await pool.query('DELETE FROM customer_vouchers WHERE customer_id = ANY($1)', [ids]);
  await pool.query('DELETE FROM refresh_tokens WHERE customer_id = ANY($1)', [ids]);
  await pool.query('DELETE FROM customers WHERE customer_id = ANY($1)', [ids]);
}

async function makeCustomer({ phone, name = 'ลูกค้าทดสอบ เว็บ', password = null, email = null }) {
  const hash = password ? await bcrypt.hash(password, 10) : null;
  const cols = email ? '(customer_name, phone, password_hash, email)' : '(customer_name, phone, password_hash)';
  const vals = email ? '($1,$2,$3,$4)' : '($1,$2,$3)';
  const params = email ? [name, phone, hash, email] : [name, phone, hash];
  const { rows: [c] } = await pool.query(`INSERT INTO customers ${cols} VALUES ${vals} RETURNING customer_id`, params);
  return c;
}

const customerAuth = (customerId) => ({
  Authorization: `Bearer ${signAccessToken({ kind: 'customer', sub: customerId, name: 'ลูกค้าทดสอบ เว็บ' })}`,
});

async function staffAuth() {
  const { rows: [s] } = await pool.query(
    `SELECT s.staff_id, s.staff_name FROM staff s JOIN roles r USING (role_id)
      WHERE s.is_active AND r.role_name = 'staff' ORDER BY s.staff_id LIMIT 1`);
  return { Authorization: `Bearer ${signAccessToken({ kind: 'staff', sub: s.staff_id, role: 'staff', name: s.staff_name })}` };
}

beforeEach(cleanup);
after(async () => { await cleanup(); await pool.end(); });

// ---------------- harness ----------------
test('harness: cleanup leaves no test customers', async () => {
  await makeCustomer({ phone: '0990000500' });
  await cleanup();
  const { rows: [r] } = await pool.query('SELECT count(*) AS n FROM customers WHERE phone = ANY($1)', [TEST_PHONES]);
  assert.equal(r.n, 0);
});

// ---------------- Task 1: migration ----------------
const rejectsWithCode = async (promise, code) => {
  await assert.rejects(promise, (e) => { assert.equal(e.code, code, e.message); return true; });
};

test('email is unique ignoring case', () => inTx(async (db) => {
  const ins = (phone) => db.query(`INSERT INTO customers (customer_name, phone) VALUES ('ทดสอบ', $1) RETURNING customer_id`, [phone]);
  const { rows: [a] } = await ins('0990000500');
  const { rows: [b] } = await ins('0990000501');
  await db.query(`UPDATE customers SET email='mali@test.invalid' WHERE customer_id=$1`, [a.customer_id]);
  await rejectsWithCode(db.query(`UPDATE customers SET email='MALI@test.invalid' WHERE customer_id=$1`, [b.customer_id]), '23505');
}));

test('media_consent only accepts known values', () => inTx(async (db) => {
  const { rows: [a] } = await db.query(`INSERT INTO customers (customer_name, phone) VALUES ('ทดสอบ', '0990000500') RETURNING customer_id`);
  await db.query(`UPDATE customers SET media_consent='anonymous' WHERE customer_id=$1`, [a.customer_id]);
  await rejectsWithCode(db.query(`UPDATE customers SET media_consent='public' WHERE customer_id=$1`, [a.customer_id]), '23514');
}));

test('appointment_services cascades on delete', () => inTx(async (db) => {
  const one = async (sql, p) => (await db.query(sql, p)).rows[0];
  const c = await one(`INSERT INTO customers (customer_name, phone) VALUES ('ทดสอบ', '0990000500') RETURNING customer_id`);
  const s1 = await one(`INSERT INTO services (service_name, price) VALUES ('ทดสอบ A', 100) RETURNING service_id`);
  const s2 = await one(`INSERT INTO services (service_name, price) VALUES ('ทดสอบ B', 200) RETURNING service_id`);
  const a = await one(`INSERT INTO appointments (customer_id, service_id, appointment_time) VALUES ($1,$2, NOW() + INTERVAL '1 day') RETURNING appointment_id`,
    [c.customer_id, s1.service_id]);
  await db.query('INSERT INTO appointment_services (appointment_id, service_id) VALUES ($1,$2),($1,$3)', [a.appointment_id, s1.service_id, s2.service_id]);
  await db.query('DELETE FROM appointments WHERE appointment_id=$1', [a.appointment_id]);
  const left = await one('SELECT count(*)::int AS n FROM appointment_services WHERE appointment_id=$1', [a.appointment_id]);
  assert.equal(left.n, 0);
}));

// ---------------- Task 3: สมัคร + ล็อกอินด้วยเบอร์หรืออีเมล ----------------
const register = (body) => request(app).post('/api/auth/customer/register').send({ password: '123456', pdpa_consent: true, health_consent: true, health: { chemical_allergy: 'no' }, ...body });
const login = (body) => request(app).post('/api/auth/customer/login').send(body);
const customerRow = async (where, params) => (await pool.query(`SELECT * FROM customers WHERE ${where}`, params)).rows[0];

test('register stores new fields and health as the first health record', async () => {
  const r = await register({
    customer_name: 'มะลิ ใจงาม', phone: '0990000501', email: '  Mali@Test.invalid ', nickname: 'ลิ', line_id: 'mali',
    media_consent: 'anonymous', province: 'กรุงเทพฯ', health: { chemical_allergy: 'yes', chemical_details: 'แพ้ PPD' },
  });
  assert.equal(r.status, 201, JSON.stringify(r.body));
  const c = await customerRow('phone=$1', ['0990000501']);
  assert.equal(c.email, 'mali@test.invalid');
  assert.equal(c.nickname, 'ลิ');
  assert.equal(c.line_id, 'mali');
  assert.equal(c.province, 'กรุงเทพฯ');
  assert.equal(c.media_consent, 'anonymous');
  assert.equal(c.allergies, null);
  const { rows: [h] } = await pool.query('SELECT alert_text, source FROM customer_health_records WHERE customer_id=$1', [c.customer_id]);
  assert.equal(h.alert_text, 'แพ้สารเคมี (ยืด/ดัด/ฟอก/ทำสี): แพ้ PPD');
  assert.equal(h.source, 'register');
});

test('register rejects password shorter than 6', async () => {
  const r = await register({ customer_name: 'ทดสอบ', phone: '0990000502', password: '12345' });
  assert.equal(r.status, 400);
});

test('register rejects email used by another customer', async () => {
  await makeCustomer({ phone: '0990000503', email: 'taken@test.invalid' });
  const r = await register({ customer_name: 'ทดสอบ', phone: '0990000504', email: 'TAKEN@test.invalid' });
  assert.equal(r.status, 409, JSON.stringify(r.body));
  assert.equal(r.body.error.message, 'อีเมลนี้ถูกใช้แล้ว');
});

test('walk-in registering with a taken email changes nothing', async () => {
  await makeCustomer({ phone: '0990000503', email: 'taken@test.invalid' });
  await makeCustomer({ phone: '0990000505', name: 'วอล์กอิน ทดสอบ' });
  const r = await register({ customer_name: 'ชื่อใหม่', phone: '0990000505', email: 'taken@test.invalid' });
  assert.equal(r.status, 409, JSON.stringify(r.body));
  const c = await customerRow('phone=$1', ['0990000505']);
  assert.equal(c.password_hash, null);
  assert.equal(c.customer_name, 'วอล์กอิน ทดสอบ');
});

test('walk-in registering fills the existing row', async () => {
  const w = await makeCustomer({ phone: '0990000505', name: 'วอล์กอิน ทดสอบ' });
  const r = await register({ customer_name: 'วอล์กอิน ทดสอบ', phone: '0990000505', email: 'walkin@test.invalid' });
  assert.equal(r.status, 201, JSON.stringify(r.body));
  assert.equal(r.body.user.sub, w.customer_id);
  assert.equal((await customerRow('customer_id=$1', [w.customer_id])).email, 'walkin@test.invalid');
});

test('login by email ignores case and spaces', async () => {
  const c = await makeCustomer({ phone: '0990000506', password: 'secret1', email: 'login@test.invalid' });
  const r = await login({ identifier: ' LOGIN@Test.invalid ', password: 'secret1' });
  assert.equal(r.status, 200, JSON.stringify(r.body));
  assert.ok(r.body.accessToken);
  assert.equal(r.body.user.sub, c.customer_id);
});

test('login by phone via identifier and legacy phone field', async () => {
  await makeCustomer({ phone: '0990000506', password: 'secret1' });
  assert.equal((await login({ identifier: '0990000506', password: 'secret1' })).status, 200);
  assert.equal((await login({ phone: '0990000506', password: 'secret1' })).status, 200);
});

test('login with unknown email fails', async () => {
  const r = await login({ identifier: 'nobody@test.invalid', password: 'secret1' });
  assert.equal(r.status, 401);
  assert.equal(r.body.error.message, 'เบอร์โทร/อีเมลหรือรหัสผ่านไม่ถูกต้อง');
});

// ---------------- Task 4: /api/me + ค้นหาด้วยอีเมล ----------------
const getMe = (id) => request(app).get('/api/me').set(customerAuth(id));
const putMe = (id, body) => request(app).put('/api/me').set(customerAuth(id)).send(body);

test('me returns and updates new fields', async () => {
  const c = await makeCustomer({ phone: '0990000507' });
  const r = await putMe(c.customer_id, { customer_name: 'ทดสอบ เว็บ', nickname: 'หญิง', email: 'Ying@Test.invalid' });
  assert.equal(r.status, 200, JSON.stringify(r.body));
  const me = (await getMe(c.customer_id)).body;
  assert.equal(me.nickname, 'หญิง');
  assert.equal(me.email, 'ying@test.invalid');
});

test('legacy profile update keeps new fields', async () => {
  const c = await makeCustomer({ phone: '0990000507' });
  await putMe(c.customer_id, { customer_name: 'ทดสอบ เว็บ', nickname: 'หญิง', email: 'ying@test.invalid' });
  const r = await putMe(c.customer_id, { customer_name: 'ทดสอบ เว็บ', address: 'บ้าน' });
  assert.equal(r.status, 200, JSON.stringify(r.body));
  const me = (await getMe(c.customer_id)).body;
  assert.equal(me.nickname, 'หญิง');
  assert.equal(me.email, 'ying@test.invalid');
  assert.equal(me.address, 'บ้าน');
});

test('me rejects email used by another customer', async () => {
  const c = await makeCustomer({ phone: '0990000507' });
  await makeCustomer({ phone: '0990000508', email: 'other@test.invalid' });
  const r = await putMe(c.customer_id, { customer_name: 'ทดสอบ เว็บ', email: 'OTHER@test.invalid' });
  assert.equal(r.status, 409, JSON.stringify(r.body));
});

test('staff search finds customer by email', async () => {
  const c = await makeCustomer({ phone: '0990000509', email: 'wipa-search@test.invalid' });
  const r = await request(app).get('/api/customers').query({ q: 'wipa-search@' }).set(await staffAuth());
  assert.equal(r.status, 200, JSON.stringify(r.body));
  assert.ok(r.body.some((x) => x.customer_id === c.customer_id), JSON.stringify(r.body));
});

// ---------------- Task 5: GET /api/public/catalog ----------------
const { listStylists } = await import('../src/lib/stylists.js');
const { buildCatalog, popularServiceIds } = await import('../src/modules/public.js');
const roleIds = async (db, role) => (await db.query(
  `SELECT s.staff_id FROM staff s JOIN roles r USING (role_id) WHERE s.is_active AND r.role_name=$1 ORDER BY s.staff_id`, [role])).rows.map((r) => r.staff_id);

test('catalog has no private fields', async () => {
  const r = await request(app).get('/api/public/catalog');
  assert.equal(r.status, 200, JSON.stringify(r.body));
  assert.match(r.headers['cache-control'], /max-age=60/);
  for (const k of ['shop', 'service_categories', 'services', 'popular_service_ids', 'vouchers', 'products', 'stylists']) assert.ok(k in r.body, k);
  for (const p of r.body.products) {
    for (const k of ['cost_price', 'current_stock', 'barcode']) assert.ok(!(k in p), `product has ${k}`);
    assert.ok(p.price > 0);
  }
  for (const s of r.body.stylists) assert.deepEqual(Object.keys(s).sort(), ['staff_id', 'staff_name']);
});

test('stylists are staff then owner, no manager', () => inTx(async (db) => {
  const ids = (await listStylists(db)).map((s) => s.staff_id);
  const staff = await roleIds(db, 'staff');
  const admins = await roleIds(db, 'admin');
  const managers = await roleIds(db, 'manager');
  assert.deepEqual(ids, [...staff, ...admins]);
  for (const m of managers) assert.ok(!ids.includes(m), `manager ${m} listed`);
}));

test('inactive staff are hidden', () => inTx(async (db) => {
  const [first] = await roleIds(db, 'staff');
  await db.query('UPDATE staff SET is_active=false WHERE staff_id=$1', [first]);
  assert.ok(!(await listStylists(db)).some((s) => s.staff_id === first));
}));

test('popular services follow recent bookings', () => inTx(async (db) => {
  await db.query('DELETE FROM appointment_services');
  const svc = async (n) => (await db.query(`INSERT INTO services (service_name, price) VALUES ($1, 100) RETURNING service_id`, [n])).rows[0].service_id;
  const [s1, s2, s3, s4] = [await svc('ท1'), await svc('ท2'), await svc('ท3'), await svc('ท4')];
  const { rows: [c] } = await db.query(`INSERT INTO customers (customer_name, phone) VALUES ('ทดสอบ', '0990000500') RETURNING customer_id`);
  const book = async (serviceId, times, status = 'PENDING') => {
    for (let i = 0; i < times; i++) {
      const { rows: [a] } = await db.query(
        `INSERT INTO appointments (customer_id, service_id, appointment_time, status) VALUES ($1,$2, NOW() - INTERVAL '3 days', $3) RETURNING appointment_id`,
        [c.customer_id, serviceId, status]);
      await db.query('INSERT INTO appointment_services VALUES ($1,$2)', [a.appointment_id, serviceId]);
    }
  };
  await book(s4, 3); await book(s2, 2); await book(s3, 1); await book(s1, 5, 'CANCELLED');
  assert.deepEqual(await popularServiceIds(db), [s4, s2, s3]);
}));

test('popular services fill up when bookings are few', () => inTx(async (db) => {
  await db.query('DELETE FROM appointment_services');
  const expected = (await db.query('SELECT service_id FROM services ORDER BY service_id LIMIT 3')).rows.map((r) => r.service_id);
  assert.deepEqual(await popularServiceIds(db), expected);
}));

test('categories only include those with services', () => inTx(async (db) => {
  const { rows: [cat] } = await db.query(`INSERT INTO service_categories (category_name) VALUES ('หมวดว่างทดสอบ') RETURNING category_id`);
  const catalog = await buildCatalog(db);
  assert.ok(!catalog.service_categories.some((c) => c.category_id === cat.category_id));
  assert.ok(catalog.service_categories.length > 0);
}));

// ---------------- Task 6: นัดหลายบริการ, เลือกช่าง, หมายเหตุ, กันจองซ้ำ ----------------
/** วันที่ (เวลาไทย) ที่ไม่ใช่วันอาทิตย์ — อาทิตย์ร้านเปิด 13:00 เทสต์ที่จองช่วงเช้าจะล้ม */
const weekday = (ms) => { let t = ms; while (new Date(t).toLocaleDateString('en-US', { timeZone: 'Asia/Bangkok', weekday: 'short' }) === 'Sun') t += 86400000; return new Date(t).toLocaleDateString('sv-SE', { timeZone: 'Asia/Bangkok' }); };
const tomorrow = () => weekday(Date.now() + 86400000);
const at = (hhmm) => `${tomorrow()}T${hhmm}:00`;
const bookMe = (id, body) => request(app).post('/api/me/appointments').set(customerAuth(id)).send(body);
const myAppointments = async (id) => (await request(app).get('/api/me/appointments').set(customerAuth(id))).body;
async function refs() {
  const svc = (await pool.query('SELECT service_id, service_name FROM services ORDER BY service_id LIMIT 2')).rows;
  const stylists = await listStylists(pool);
  const [manager] = await roleIds(pool, 'manager');
  const [owner] = await roleIds(pool, 'admin');
  return { a: svc[0], b: svc[1], stylistId: stylists[0].staff_id, ownerId: owner, managerId: manager };
}

test('customer books several services with stylist and note', async () => {
  const { a, b, stylistId } = await refs();
  // วันไกลล่วงหน้า (ไม่ใช่วันอาทิตย์) เพื่อไม่ชนคิวช่างที่ชุด e2e สร้างไว้ใน Neon สำหรับ "พรุ่งนี้"
  const farDay = weekday(Date.UTC(new Date().getUTCFullYear() + 5, 5, 10));
  const c = await makeCustomer({ phone: '0990000501' });
  const r = await bookMe(c.customer_id, { service_ids: [a.service_id, b.service_id], staff_id: stylistId, note: 'ขอช่างคนนี้ค่ะ', appointment_time: `${farDay}T11:00:00` });
  assert.equal(r.status, 201, JSON.stringify(r.body));
  const row = (await myAppointments(c.customer_id)).find((x) => x.appointment_id === r.body.appointment_id);
  assert.deepEqual(row.services, [a.service_name, b.service_name]);
  assert.equal(row.note, 'ขอช่างคนนี้ค่ะ');
  assert.equal(row.status, 'PENDING');
  assert.equal(row.service_id, a.service_id);
});

test('legacy single service_id still works', async () => {
  const { a } = await refs();
  const c = await makeCustomer({ phone: '0990000501' });
  const r = await bookMe(c.customer_id, { service_id: a.service_id, appointment_time: at('11:00') });
  assert.equal(r.status, 201, JSON.stringify(r.body));
  const row = (await myAppointments(c.customer_id)).find((x) => x.appointment_id === r.body.appointment_id);
  assert.deepEqual(row.services, [a.service_name]);
});

test('owner can be chosen, manager cannot', async (t) => {
  const { a, ownerId, managerId } = await refs();
  const c = await makeCustomer({ phone: '0990000501' });
  assert.equal((await bookMe(c.customer_id, { service_ids: [a.service_id], staff_id: ownerId, appointment_time: at('11:00') })).status, 201);
  if (!managerId) return t.skip('ไม่มี manager ที่ active');
  const r = await bookMe(c.customer_id, { service_ids: [a.service_id], staff_id: managerId, appointment_time: at('12:00') });
  assert.equal(r.status, 400, JSON.stringify(r.body));
  assert.equal(r.body.error.message, 'เลือกช่างไม่ถูกต้อง');
});

test('unknown service is rejected', async () => {
  const { rows: [m] } = await pool.query('SELECT max(service_id) AS m FROM services');
  const c = await makeCustomer({ phone: '0990000501' });
  const r = await bookMe(c.customer_id, { service_ids: [m.m + 1000], appointment_time: at('11:00') });
  assert.equal(r.status, 400, JSON.stringify(r.body));
  assert.equal(r.body.error.message, 'ไม่พบบริการที่เลือก');
});

test('same time twice is rejected', async () => {
  const { a } = await refs();
  const c = await makeCustomer({ phone: '0990000501' });
  const first = await bookMe(c.customer_id, { service_ids: [a.service_id], appointment_time: at('11:00') });
  assert.equal(first.status, 201);
  const again = await bookMe(c.customer_id, { service_ids: [a.service_id], appointment_time: at('11:00') });
  assert.equal(again.status, 409, JSON.stringify(again.body));
  assert.equal(again.body.error.message, 'คุณมีนัดช่วงเวลานี้อยู่แล้ว');
  await request(app).post(`/api/me/appointments/${first.body.appointment_id}/cancel`).set(customerAuth(c.customer_id));
  assert.equal((await bookMe(c.customer_id, { service_ids: [a.service_id], appointment_time: at('11:00') })).status, 201);
});

test('staff list shows services and note', async () => {
  const { a } = await refs();
  const c = await makeCustomer({ phone: '0990000501' });
  const r = await bookMe(c.customer_id, { service_ids: [a.service_id], note: 'โน้ตทดสอบ', appointment_time: at('11:00') });
  const list = (await request(app).get('/api/appointments').query({ date: tomorrow() }).set(await staffAuth())).body;
  const row = list.find((x) => x.appointment_id === r.body.appointment_id);
  assert.ok(row, JSON.stringify(list).slice(0, 300));
  assert.deepEqual(row.services, [a.service_name]);
  assert.equal(row.note, 'โน้ตทดสอบ');
});

test('staff-created appointment fills appointment_services', async () => {
  const { a } = await refs();
  const c = await makeCustomer({ phone: '0990000501' });
  const r = await request(app).post('/api/appointments').set(await staffAuth())
    .send({ customer_id: c.customer_id, service_id: a.service_id, appointment_time: at('11:00') });
  assert.equal(r.status, 201, JSON.stringify(r.body));
  const { rows: [n] } = await pool.query('SELECT count(*)::int AS n FROM appointment_services WHERE appointment_id=$1', [r.body.appointment_id]);
  assert.equal(n.n, 1);
});
