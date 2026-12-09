// จัดการ Voucher จากหน้าแดชบอร์ด: เพิ่ม/แก้/หยุดขาย/ลบ (ลบได้เฉพาะที่ไม่เคยขาย)
// ใช้ DATABASE_URL ตัวจริง (Neon ข้อมูลทดลอง) แต่ไม่ทิ้งข้อมูล:
//  - งานที่เขียน audit_logs ทำผ่านฟังก์ชันใน transaction ที่ ROLLBACK เสมอ
//  - เรียก endpoint เฉพาะกรณีที่ถูกปฏิเสธก่อนเขียน audit (403/400) และรายการอ่านอย่างเดียว
//  - Voucher/ลูกค้าทดสอบที่ต้อง commit: ชื่อขึ้นต้น "ทดสอบ Voucher" / เบอร์ 09900007xx ลบก่อน-หลังทุกเทสต์
import 'dotenv/config';
import { test, beforeEach, after } from 'node:test';
import assert from 'node:assert/strict';

process.env.NODE_ENV = 'test';

const { default: request } = await import('supertest');
const { createApp } = await import('../src/app.js');
const { pool } = await import('../src/db/pool.js');
const { signAccessToken } = await import('../src/middleware/auth.js');
const { buildCatalog } = await import('../src/modules/public.js');
const V = await import('../src/lib/vouchers.js');

const app = createApp();
const PHONE = '0990000700';

async function inTx(fn) {
  const db = await pool.connect();
  try { await db.query('BEGIN'); return await fn(db); } finally { await db.query('ROLLBACK'); db.release(); }
}
async function cleanup() {
  const { rows } = await pool.query(`SELECT customer_id FROM customers WHERE phone LIKE '09900007%'`);
  const ids = rows.map((r) => r.customer_id);
  if (ids.length) {
    await pool.query('DELETE FROM customer_vouchers WHERE customer_id = ANY($1)', [ids]);
    await pool.query('DELETE FROM customers WHERE customer_id = ANY($1)', [ids]);
  }
  await pool.query(`DELETE FROM vouchers WHERE voucher_name LIKE 'ทดสอบ Voucher%'`);
}
beforeEach(cleanup);
after(async () => { await cleanup(); await pool.end(); });

async function staffToken(role) {
  const { rows: [s] } = await pool.query(
    `SELECT s.staff_id, s.staff_name FROM staff s JOIN roles r USING (role_id) WHERE s.is_active AND r.role_name=$1 ORDER BY s.staff_id LIMIT 1`, [role]);
  return { Authorization: `Bearer ${signAccessToken({ kind: 'staff', sub: s.staff_id, role, name: s.staff_name })}` };
}
// แพ็กเกจบริการ: ตัดผม × 6 ครั้ง ฿5,000 อายุ 6 เดือน (บริการ = บริการแรกในระบบ)
const firstService = async (db) => (await db.query('SELECT service_id, service_name, price FROM services ORDER BY service_id LIMIT 1')).rows[0];
const sample = (serviceId, over = {}) => ({
  voucher_name: 'ทดสอบ Voucher ตัดผม', service_id: serviceId, uses: 6, price: 5000, validity_months: 6,
  description: 'ใช้ได้เดือนละ 1 ครั้ง', ...over,
});
const ctx = async (db) => ({ staffId: (await db.query(`SELECT staff_id FROM staff s JOIN roles r USING (role_id) WHERE r.role_name='admin' LIMIT 1`)).rows[0].staff_id, ip: '127.0.0.1' });
const auditCount = async (db, action) => (await db.query('SELECT count(*)::int n FROM audit_logs WHERE action=$1', [action])).rows[0].n;
const legacyRow = async (db, active = false) => (await db.query(
  `INSERT INTO vouchers (voucher_name, price, opt_a_credit, opt_b_product_credit, opt_b_total_value, opt_c_treatments, validity_years, is_active)
   VALUES ('ทดสอบ Voucher แบบเก่า', 1000, 1050, 50, 1050, 1, 1, $1) RETURNING *`, [active])).rows[0];

test('admin adds a package, it shows on the customer site with the regular price', () => inTx(async (db) => {
  const s = await firstService(db);
  const before = await auditCount(db, 'CREATE_VOUCHER');
  const v = await V.createVoucher(db, V.parseVoucher(sample(s.service_id)), await ctx(db));
  assert.equal(v.is_active, true);
  assert.equal(v.uses, 6);
  assert.equal(v.validity_months, 6);
  assert.equal(await auditCount(db, 'CREATE_VOUCHER'), before + 1);
  const c = (await buildCatalog(db)).vouchers.find((x) => x.voucher_id === v.voucher_id);
  assert.ok(c, 'in catalog');
  assert.equal(c.service_name, s.service_name);
  assert.equal(Number(c.regular_price), Number(s.price) * 6);
  assert.equal(c.description, 'ใช้ได้เดือนละ 1 ครั้ง');
  assert.equal(c.opt_a_credit, undefined, 'no old option fields');
  const row = (await V.listVouchersAdmin(db)).find((x) => x.voucher_id === v.voucher_id);
  assert.equal(row.sold_count, 0);
  assert.equal(row.legacy, false);
  assert.equal(row.service_name, s.service_name);
  assert.equal(Number(row.regular_price), Number(s.price) * 6);
}));

test('old-style vouchers are not on the customer site and cannot be resumed', () => inTx(async (db) => {
  const old = await legacyRow(db, true);
  assert.ok(!(await buildCatalog(db)).vouchers.some((x) => x.voucher_id === old.voucher_id));
  await db.query('UPDATE vouchers SET is_active=FALSE WHERE voucher_id=$1', [old.voucher_id]);
  await assert.rejects(V.setVoucherActive(db, old.voucher_id, true, await ctx(db)), (e) => e.status === 400 && /แบบเก่า/.test(e.message));
  assert.equal((await V.listVouchersAdmin(db)).find((x) => x.voucher_id === old.voucher_id).legacy, true);
}));

test('editing an old-style voucher with a service turns it into a package', () => inTx(async (db) => {
  const s = await firstService(db);
  const old = await legacyRow(db);
  const u = await V.updateVoucher(db, old.voucher_id, V.parseVoucher(sample(s.service_id, { uses: 3 })), await ctx(db));
  assert.equal(u.service_id, s.service_id);
  assert.equal(u.uses, 3);
  await V.setVoucherActive(db, old.voucher_id, true, await ctx(db));
  assert.equal((await V.listVouchersAdmin(db)).find((x) => x.voucher_id === old.voucher_id).legacy, false);
}));

test('admin edits a package', () => inTx(async (db) => {
  const s = await firstService(db);
  const v = await V.createVoucher(db, V.parseVoucher(sample(s.service_id)), await ctx(db));
  const u = await V.updateVoucher(db, v.voucher_id, V.parseVoucher(sample(s.service_id, { voucher_name: 'ทดสอบ Voucher 10 ครั้ง', uses: 10, price: 8000, validity_months: 12, description: '' })), await ctx(db));
  assert.equal(u.voucher_name, 'ทดสอบ Voucher 10 ครั้ง');
  assert.equal(u.uses, 10);
  assert.equal(Number(u.price), 8000);
  assert.equal(u.validity_months, 12);
  assert.equal(u.description, null, 'empty description stored as NULL');
  await assert.rejects(V.updateVoucher(db, 2147483000, V.parseVoucher(sample(s.service_id)), await ctx(db)), { status: 404 });
}));

test('unknown service is refused', () => inTx(async (db) => {
  await assert.rejects(V.createVoucher(db, V.parseVoucher(sample(2147483000)), await ctx(db)), (e) => e.status === 400 && /ไม่พบบริการ/.test(e.message));
}));

test('stopped package disappears from the customer site and can be resumed', () => inTx(async (db) => {
  const s = await firstService(db);
  const v = await V.createVoucher(db, V.parseVoucher(sample(s.service_id)), await ctx(db));
  const off = await V.setVoucherActive(db, v.voucher_id, false, await ctx(db));
  assert.equal(off.is_active, false);
  assert.ok(!(await buildCatalog(db)).vouchers.some((x) => x.voucher_id === v.voucher_id));
  assert.ok((await V.listVouchersAdmin(db)).some((x) => x.voucher_id === v.voucher_id), 'admin still sees it');
  await V.setVoucherActive(db, v.voucher_id, true, await ctx(db));
  assert.ok((await buildCatalog(db)).vouchers.some((x) => x.voucher_id === v.voucher_id));
}));

test('never-sold package can be deleted, sold one cannot', () => inTx(async (db) => {
  const s = await firstService(db);
  const a = await V.createVoucher(db, V.parseVoucher(sample(s.service_id)), await ctx(db));
  await V.deleteVoucher(db, a.voucher_id, await ctx(db));
  assert.equal((await db.query('SELECT 1 FROM vouchers WHERE voucher_id=$1', [a.voucher_id])).rowCount, 0);

  const b = await V.createVoucher(db, V.parseVoucher(sample(s.service_id)), await ctx(db));
  const { rows: [c] } = await db.query(`INSERT INTO customers (customer_name, phone) VALUES ('ทดสอบ', '0990000701') RETURNING customer_id`);
  await db.query(`INSERT INTO customer_vouchers (customer_id, voucher_id, option_selected, remaining_treatments, total_uses, service_id, expired_at) VALUES ($1,$2,'C',6,6,$3,NOW() + INTERVAL '6 months')`, [c.customer_id, b.voucher_id, s.service_id]);
  assert.equal((await V.listVouchersAdmin(db)).find((x) => x.voucher_id === b.voucher_id).sold_count, 1);
  await assert.rejects(V.deleteVoucher(db, b.voucher_id, await ctx(db)), (e) => e.status === 409 && e.code === 'VOUCHER_SOLD');
}));

test('package form is validated', () => {
  assert.throws(() => V.parseVoucher(sample(1, { voucher_name: '  ' })), { status: 400 });
  assert.throws(() => V.parseVoucher(sample(1, { price: 0 })), { status: 400 });
  assert.throws(() => V.parseVoucher(sample(1, { uses: 1.5 })), { status: 400 });
  assert.throws(() => V.parseVoucher(sample(1, { uses: 0 })), { status: 400 });
  assert.throws(() => V.parseVoucher(sample(1, { uses: 101 })), { status: 400 });
  assert.throws(() => V.parseVoucher(sample(1, { validity_months: 0 })), { status: 400 });
  assert.throws(() => V.parseVoucher(sample(1, { validity_months: 61 })), { status: 400 });
  assert.throws(() => V.parseVoucher(sample(undefined)), { status: 400 });
  assert.throws(() => V.parseVoucher(sample(1, { description: 'ก'.repeat(201) })), { status: 400 });
  assert.equal(V.parseVoucher(sample(1, { voucher_name: '  ทดสอบ Voucher ก  ' })).voucher_name, 'ทดสอบ Voucher ก');
  assert.equal(V.parseVoucher(sample(1, { description: '   ' })).description, null);
});

test('only admin can manage vouchers', async () => {
  const s = await firstService(pool);
  const staff = await staffToken('staff');
  assert.equal((await request(app).post('/api/vouchers').set(staff).send(sample(s.service_id))).status, 403);
  assert.equal((await request(app).get('/api/vouchers/all').set(staff)).status, 403);
  assert.equal((await request(app).delete('/api/vouchers/1').set(staff)).status, 403);
  const admin = await staffToken('admin');
  assert.equal((await request(app).post('/api/vouchers').set(admin).send(sample(s.service_id, { price: -5 }))).status, 400);
  const all = await request(app).get('/api/vouchers/all').set(admin);
  assert.equal(all.status, 200);
  assert.ok(all.body.every((v) => typeof v.sold_count === 'number' && typeof v.is_active === 'boolean' && typeof v.legacy === 'boolean'));
});

test('stopped package is not offered or sold in the shop', async () => {
  const s = await firstService(pool);
  const { rows: [v] } = await pool.query(
    `INSERT INTO vouchers (voucher_name, price, service_id, uses, validity_months, is_active)
     VALUES ('ทดสอบ Voucher หยุดขาย', 1000, $1, 3, 6, FALSE) RETURNING voucher_id`, [s.service_id]);
  const staff = await staffToken('staff');
  const list = await request(app).get('/api/vouchers').set(staff);
  assert.ok(!list.body.some((x) => x.voucher_id === v.voucher_id), 'sell list hides stopped package');
  const { rows: [c] } = await pool.query(`INSERT INTO customers (customer_name, phone) VALUES ('ทดสอบ Voucher', $1) RETURNING customer_id`, [PHONE]);
  const r = await request(app).post(`/api/customers/${c.customer_id}/vouchers`).set(staff).send({ voucher_id: v.voucher_id, payment_method: 'CASH' });
  assert.equal(r.status, 400, JSON.stringify(r.body));
  assert.equal(r.body.error.message, 'Voucher นี้หยุดขายแล้ว');
});

test('the shop sell list offers packages only', async () => {
  const staff = await staffToken('staff');
  const list = await request(app).get('/api/vouchers').set(staff);
  assert.equal(list.status, 200);
  assert.ok(list.body.every((x) => x.service_id != null && x.service_name), 'every offered voucher is a package with its service name');
});

// บัตรที่ขายแล้วอ่านชื่อ/บริการจากแม่แบบ — เปลี่ยนบริการของแม่แบบที่ขายแล้วจะทำให้บัตรเดิม/ใบเสร็จเก่าเพี้ยน
const soldCard = async (db, voucherId, serviceId = null) => {
  const c = (await db.query(`INSERT INTO customers (customer_name, phone) VALUES ('ทดสอบ Voucher', '0990000701') RETURNING customer_id`)).rows[0].customer_id;
  await db.query(`INSERT INTO customer_vouchers (customer_id, voucher_id, option_selected, remaining_credit, remaining_treatments, total_uses, service_id, expired_at)
    VALUES ($1,$2,$3,$4,$5,$6,$7, NOW() + interval '1 year')`, [c, voucherId, serviceId ? 'C' : 'A', serviceId ? 0 : 500, serviceId ? 6 : 0, serviceId ? 6 : null, serviceId]);
};

test('a sold old-style voucher cannot be turned into a package (make a new package instead)', () => inTx(async (db) => {
  const s = await firstService(db);
  const old = await legacyRow(db);
  await soldCard(db, old.voucher_id);
  await assert.rejects(V.updateVoucher(db, old.voucher_id, V.parseVoucher(sample(s.service_id)), await ctx(db)), { status: 409, message: /สร้างแพ็กเกจใหม่/ });
}));

test('a sold package keeps its service; name, price and uses can still change', () => inTx(async (db) => {
  const [s1, s2] = (await db.query('SELECT service_id FROM services ORDER BY service_id LIMIT 2')).rows;
  const v = await V.createVoucher(db, V.parseVoucher(sample(s1.service_id)), await ctx(db));
  await soldCard(db, v.voucher_id, s1.service_id);
  await assert.rejects(V.updateVoucher(db, v.voucher_id, V.parseVoucher(sample(s2.service_id)), await ctx(db)), { status: 409 });
  const u = await V.updateVoucher(db, v.voucher_id, V.parseVoucher(sample(s1.service_id, { price: 4500, uses: 5 })), await ctx(db));
  assert.equal(Number(u.price), 4500);
}));
