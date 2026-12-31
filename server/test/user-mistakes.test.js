// คนใช้พลาด / สองเครื่องพร้อมกัน / เน็ตหลุด (docs/USER-MISTAKE-TEST.md U1–U10) — commit จริง จึงบังคับใช้ TEST_DATABASE_URL
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';

if (!process.env.TEST_DATABASE_URL) throw new Error('ต้องตั้ง TEST_DATABASE_URL (ฐานข้อมูลทดสอบ) — ห้ามใช้ DATABASE_URL จริง');
process.env.NODE_ENV = 'test';
process.env.DATABASE_URL = process.env.TEST_DATABASE_URL;

const { default: request } = await import('supertest');
const { createApp } = await import('../src/app.js');
const { signAccessToken } = await import('../src/middleware/auth.js');
const { pool } = await import('../src/db/pool.js');
const { toPhone } = await import('../src/lib/phone.js');
const { assertNotTooFar, lastBookingDay } = await import('../src/lib/hours.js');
const app = createApp();
const one = async (sql, p = []) => (await pool.query(sql, p)).rows[0];
const { staff_id: adminId } = await one(`SELECT s.staff_id FROM staff s JOIN roles r USING (role_id) WHERE r.role_name='admin' AND s.is_active ORDER BY 1 LIMIT 1`);
const as = (sub, role = 'admin') => ({ Authorization: `Bearer ${signAccessToken({ kind: 'staff', sub, role, name: 'test' })}` });
const call = (method, path, body, who = as(adminId)) => request(app)[method](`/api${path}`).set(who).send(body);
let n = 0;
const phone = () => `0888${String(Date.now() % 1e4).padStart(4, '0')}${String(n++).padStart(2, '0')}`;
const customer = async (extra = {}) => (await call('post', '/customers', { customer_name: 'ทดสอบ พลาด', phone: phone(), ...extra })).body;
after(() => pool.end());

test('U10: phones typed or pasted in any common form become one stored form', () => {
  for (const v of ['0812345678', '081-234-5678', '081 234 5678', '(081) 234-5678', '+66812345678', '+66 81-234-5678', '+66(0)812345678', '66812345678', '๐๘๑๒๓๔๕๖๗๘', '\u200e081-234-5678\u00a0']) assert.equal(toPhone(v), '0812345678', v);
  assert.equal(toPhone('021234567'), '021234567');
  assert.equal(toPhone('6612'), '6612'); // เลขสั้นที่ค้นหา ไม่ใช่รหัสประเทศ
  assert.equal(toPhone(null), null);
});

test('U10: a customer saved with dashes is found by +66 and cannot be added twice', async () => {
  const p = phone();
  const c = await customer({ phone: `${p.slice(0, 3)}-${p.slice(3, 6)}-${p.slice(6)}` });
  assert.equal(c.phone, p);
  const found = await request(app).get('/api/customers').query({ q: `+66 ${p.slice(1)}` }).set(as(adminId));
  assert.ok(found.body.some((x) => x.customer_id === c.customer_id));
  assert.equal((await call('post', '/customers', { customer_name: 'ซ้ำ', phone: `+66${p.slice(1)}` })).status, 409);
});

test('U6: a day more than a year away is refused with a hint about the year', () => {
  const max = lastBookingDay();
  assert.doesNotThrow(() => assertNotTooFar(`${max}T10:00:00`));
  assert.throws(() => assertNotTooFar(`${new Date().getFullYear() + 543}-01-06T14:00:00`), (e) => e.status === 400 && /ค\.ศ\./.test(e.message));
});

test('U3: editing one field keeps what another device just saved in the others', async () => {
  const c = await customer({ notes: 'เดิม' });
  const base = { customer_name: c.customer_name, phone: c.phone, dob: '', address: '', allergies: '', notes: 'เดิม' };
  assert.equal((await call('put', `/customers/${c.customer_id}`, { ...base, allergies: 'แพ้แอมโมเนีย' })).status, 200);
  const stale = await call('put', `/customers/${c.customer_id}`, { ...base, notes: 'ชอบน้ำอุ่น', base });
  assert.equal(stale.status, 200, JSON.stringify(stale.body));
  assert.deepEqual(await one('SELECT allergies, notes FROM customers WHERE customer_id=$1', [c.customer_id]), { allergies: 'แพ้แอมโมเนีย', notes: 'ชอบน้ำอุ่น' });
});

test('U3: the same field changed on both devices is refused with the latest value, then can be replaced on purpose', async () => {
  const c = await customer();
  const base = { customer_name: c.customer_name, phone: c.phone, dob: '', address: '', allergies: '', notes: '' };
  await call('put', `/customers/${c.customer_id}`, { ...base, allergies: 'แพ้แอมโมเนีย' });
  const clash = await call('put', `/customers/${c.customer_id}`, { ...base, allergies: 'แพ้ PPD', base });
  assert.equal(clash.status, 409); assert.equal(clash.body.error.code, 'CUSTOMER_CHANGED');
  assert.deepEqual(clash.body.error.details.current, { allergies: 'แพ้แอมโมเนีย' });
  assert.equal((await one('SELECT allergies FROM customers WHERE customer_id=$1', [c.customer_id])).allergies, 'แพ้แอมโมเนีย');
  assert.equal((await call('put', `/customers/${c.customer_id}`, { ...base, allergies: 'แพ้แอมโมเนีย, PPD', base: { ...base, ...clash.body.error.details.current } })).status, 200);
  assert.equal((await one('SELECT allergies FROM customers WHERE customer_id=$1', [c.customer_id])).allergies, 'แพ้แอมโมเนีย, PPD');
});

test('U2: the same package sale sent again (even at the same moment) sells once; a new sale id sells again', async () => {
  const c = await customer();
  const v = await one(`SELECT v.voucher_id FROM vouchers v JOIN services s USING (service_id) WHERE v.is_active AND s.is_active ORDER BY 1 LIMIT 1`);
  const body = { voucher_id: v.voucher_id, payment_method: 'CASH', request_id: randomUUID() };
  const r = await Promise.all([1, 2, 3].map(() => call('post', `/customers/${c.customer_id}/vouchers`, body)));
  assert.deepEqual(r.map((x) => x.status), [201, 201, 201], JSON.stringify(r.map((x) => x.body)));
  assert.equal(new Set(r.map((x) => x.body.sold_order_id)).size, 1);
  const sold = async () => (await one('SELECT count(*)::int n FROM customer_vouchers WHERE customer_id=$1', [c.customer_id])).n;
  assert.equal(await sold(), 1);
  const other = await call('post', `/customers/${c.customer_id}/vouchers`, { ...body, payment_method: 'TRANSFER' });
  assert.equal(other.status, 409); assert.equal(other.body.error.code, 'SALE_USED');
  assert.equal((await call('post', `/customers/${c.customer_id}/vouchers`, { ...body, request_id: randomUUID() })).status, 201);
  assert.equal(await sold(), 2);
});

test('U1: checkout is refused when the bill is no longer the amount shown on the screen', async () => {
  const c = await customer();
  await pool.query(`INSERT INTO salon_tables (table_number) VALUES ('UM1') ON CONFLICT DO NOTHING`);
  const s = (await call('post', '/sessions', { table_number: 'UM1', customer_id: c.customer_id, staff_id: adminId })).body;
  const svc = await one('SELECT service_id, price::float FROM services WHERE is_active AND price > 0 ORDER BY 1 LIMIT 1');
  const add = await call('post', `/sessions/${s.session_id}/services`, { service_id: svc.service_id });
  assert.ok(add.status < 300, JSON.stringify(add.body));
  const no = await call('post', `/sessions/${s.session_id}/checkout`, { payment_method: 'CASH', expected_net: svc.price + 100 });
  assert.equal(no.status, 409); assert.equal(no.body.error.code, 'BILL_CHANGED');
  assert.equal((await one('SELECT status FROM service_sessions WHERE session_id=$1', [s.session_id])).status, 'OPEN');
  const yes = await call('post', `/sessions/${s.session_id}/checkout`, { payment_method: 'CASH', expected_net: svc.price });
  assert.ok(yes.status < 300, JSON.stringify(yes.body));
});

test('U5 and U9: an admin cannot lock themselves out, one admin always stays, usernames ignore case and spaces', async () => {
  const name = `um${Date.now() % 1e6}`;
  const mk = (username, role = 'admin') => call('post', '/staff', { staff_name: 'แอดมินสอง', role, username, password: 'secret123' });
  const second = await mk(name);
  assert.equal(second.status, 201, JSON.stringify(second.body));
  assert.equal((await mk(name.toUpperCase(), 'staff')).status, 409);
  const me = (await call('get', '/staff')).body.find((x) => x.staff_id === adminId);
  const body = (s, over) => ({ staff_name: s.staff_name, phone: s.phone, role: 'admin', username: s.username, is_active: true, ...over });
  for (const over of [{ is_active: false }, { role: 'staff' }]) assert.equal((await call('put', `/staff/${adminId}`, body(me, over))).status, 409);
  const login = await request(app).post('/api/auth/staff/login').send({ username: ` ${name.toUpperCase()} `, password: 'secret123' });
  assert.equal(login.status, 200, JSON.stringify(login.body));
  const other = (await call('get', '/staff')).body.find((x) => x.username === name);
  assert.equal((await call('put', `/staff/${other.staff_id}`, body(other, { is_active: false }))).status, 200); // ปิดคนอื่นได้ ถ้ายังเหลือแอดมิน
});
