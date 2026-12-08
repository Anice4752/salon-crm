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
const sample = (over = {}) => ({
  voucher_name: 'ทดสอบ Voucher 2,000', price: 2000, opt_a_credit: 2100, opt_b_product_credit: 150,
  opt_b_total_value: 2150, opt_c_treatments: 0.5, validity_years: 1, ...over,
});
const ctx = async (db) => ({ staffId: (await db.query(`SELECT staff_id FROM staff s JOIN roles r USING (role_id) WHERE r.role_name='admin' LIMIT 1`)).rows[0].staff_id, ip: '127.0.0.1' });
const auditCount = async (db, action) => (await db.query('SELECT count(*)::int n FROM audit_logs WHERE action=$1', [action])).rows[0].n;

test('admin adds a voucher, it shows on the customer site', () => inTx(async (db) => {
  const before = await auditCount(db, 'CREATE_VOUCHER');
  const v = await V.createVoucher(db, V.parseVoucher(sample()), await ctx(db));
  assert.equal(v.is_active, true);
  assert.equal(Number(v.price), 2000);
  assert.equal(await auditCount(db, 'CREATE_VOUCHER'), before + 1);
  const cat = await buildCatalog(db);
  assert.ok(cat.vouchers.some((x) => x.voucher_id === v.voucher_id));
  const list = await V.listVouchersAdmin(db);
  assert.equal(list.find((x) => x.voucher_id === v.voucher_id).sold_count, 0);
}));

test('admin edits a voucher', () => inTx(async (db) => {
  const v = await V.createVoucher(db, V.parseVoucher(sample()), await ctx(db));
  const u = await V.updateVoucher(db, v.voucher_id, V.parseVoucher(sample({ voucher_name: 'ทดสอบ Voucher 2,500', price: 2500, validity_years: 2 })), await ctx(db));
  assert.equal(u.voucher_name, 'ทดสอบ Voucher 2,500');
  assert.equal(Number(u.price), 2500);
  assert.equal(u.validity_years, 2);
  await assert.rejects(V.updateVoucher(db, 2147483000, V.parseVoucher(sample()), await ctx(db)), { status: 404 });
}));

test('stopped voucher disappears from the customer site and can be resumed', () => inTx(async (db) => {
  const v = await V.createVoucher(db, V.parseVoucher(sample()), await ctx(db));
  const off = await V.setVoucherActive(db, v.voucher_id, false, await ctx(db));
  assert.equal(off.is_active, false);
  assert.ok(!(await buildCatalog(db)).vouchers.some((x) => x.voucher_id === v.voucher_id));
  assert.ok((await V.listVouchersAdmin(db)).some((x) => x.voucher_id === v.voucher_id), 'admin still sees it');
  await V.setVoucherActive(db, v.voucher_id, true, await ctx(db));
  assert.ok((await buildCatalog(db)).vouchers.some((x) => x.voucher_id === v.voucher_id));
}));

test('never-sold voucher can be deleted, sold one cannot', () => inTx(async (db) => {
  const a = await V.createVoucher(db, V.parseVoucher(sample()), await ctx(db));
  await V.deleteVoucher(db, a.voucher_id, await ctx(db));
  assert.equal((await db.query('SELECT 1 FROM vouchers WHERE voucher_id=$1', [a.voucher_id])).rowCount, 0);

  const b = await V.createVoucher(db, V.parseVoucher(sample()), await ctx(db));
  const { rows: [c] } = await db.query(`INSERT INTO customers (customer_name, phone) VALUES ('ทดสอบ', '0990000701') RETURNING customer_id`);
  await db.query(`INSERT INTO customer_vouchers (customer_id, voucher_id, option_selected, remaining_credit, expired_at) VALUES ($1,$2,'A',2100,NOW() + INTERVAL '1 year')`, [c.customer_id, b.voucher_id]);
  assert.equal((await V.listVouchersAdmin(db)).find((x) => x.voucher_id === b.voucher_id).sold_count, 1);
  await assert.rejects(V.deleteVoucher(db, b.voucher_id, await ctx(db)), (e) => e.status === 409 && e.code === 'VOUCHER_SOLD');
}));

test('voucher form is validated', () => {
  assert.throws(() => V.parseVoucher(sample({ voucher_name: '  ' })), { status: 400 });
  assert.throws(() => V.parseVoucher(sample({ price: 0 })), { status: 400 });
  assert.throws(() => V.parseVoucher(sample({ opt_a_credit: -1 })), { status: 400 });
  assert.throws(() => V.parseVoucher(sample({ opt_c_treatments: 1.25 })), { status: 400 });
  assert.throws(() => V.parseVoucher(sample({ validity_years: 0 })), { status: 400 });
  assert.equal(V.parseVoucher(sample({ voucher_name: '  ทดสอบ Voucher ก  ' })).voucher_name, 'ทดสอบ Voucher ก');
});

test('only admin can manage vouchers', async () => {
  const staff = await staffToken('staff');
  assert.equal((await request(app).post('/api/vouchers').set(staff).send(sample())).status, 403);
  assert.equal((await request(app).get('/api/vouchers/all').set(staff)).status, 403);
  assert.equal((await request(app).delete('/api/vouchers/1').set(staff)).status, 403);
  const admin = await staffToken('admin');
  assert.equal((await request(app).post('/api/vouchers').set(admin).send(sample({ price: -5 }))).status, 400);
  const all = await request(app).get('/api/vouchers/all').set(admin);
  assert.equal(all.status, 200);
  assert.ok(all.body.every((v) => typeof v.sold_count === 'number' && typeof v.is_active === 'boolean'));
});

test('stopped voucher is not offered or sold in the shop', async () => {
  const { rows: [v] } = await pool.query(
    `INSERT INTO vouchers (voucher_name, price, opt_a_credit, opt_b_product_credit, opt_b_total_value, opt_c_treatments, validity_years, is_active)
     VALUES ('ทดสอบ Voucher หยุดขาย', 1000, 1050, 50, 1050, 0, 1, FALSE) RETURNING voucher_id`);
  const staff = await staffToken('staff');
  const list = await request(app).get('/api/vouchers').set(staff);
  assert.ok(!list.body.some((x) => x.voucher_id === v.voucher_id), 'sell list hides stopped voucher');
  const { rows: [c] } = await pool.query(`INSERT INTO customers (customer_name, phone) VALUES ('ทดสอบ Voucher', $1) RETURNING customer_id`, [PHONE]);
  const r = await request(app).post(`/api/customers/${c.customer_id}/vouchers`).set(staff).send({ voucher_id: v.voucher_id, option_selected: 'A', payment_method: 'CASH' });
  assert.equal(r.status, 400, JSON.stringify(r.body));
  assert.equal(r.body.error.message, 'Voucher นี้หยุดขายแล้ว');
});
