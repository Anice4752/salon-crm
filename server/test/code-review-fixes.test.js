// บั๊กจากการอ่านโค้ดทั้งระบบ (24 ธ.ค. 2026) — commit จริง จึงบังคับใช้ TEST_DATABASE_URL; รันหลัง core.test.js สร้าง schema/seed
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

if (!process.env.TEST_DATABASE_URL) throw new Error('ต้องตั้ง TEST_DATABASE_URL (ฐานข้อมูลทดสอบ) — ห้ามใช้ DATABASE_URL จริง');
process.env.NODE_ENV = 'test';
process.env.BOOKING_MAX_DAYS = '2000'; // จองวันไกล ๆ เพื่อไม่ชนข้อมูลอื่น (ระบบจริง 365 วัน)
process.env.DATABASE_URL = process.env.TEST_DATABASE_URL;

const { default: pg } = await import('pg');
const { default: request } = await import('supertest');
const { createApp } = await import('../src/app.js');
const { signAccessToken } = await import('../src/middleware/auth.js');
const { pool } = await import('../src/db/pool.js');
const { checkoutSession } = await import('../src/modules/pos.js');

const app = createApp();
const staffOf = async (role) => (await pool.query(`SELECT s.staff_id FROM staff s JOIN roles r USING (role_id) WHERE r.role_name=$1 AND s.is_active ORDER BY 1 LIMIT 1`, [role])).rows[0].staff_id;
const managerId = await staffOf('manager'), stylistId = await staffOf('staff');
const auth = { Authorization: `Bearer ${signAccessToken({ kind: 'staff', sub: managerId, role: 'manager', name: 'test' })}` };
const PHONES = Array.from({ length: 8 }, (_, i) => `09911188${String(i).padStart(2, '0')}`);
let used = 0;
const customer = async () => (await pool.query(`INSERT INTO customers (customer_name, phone) VALUES ('รีวิวโค้ด ทดสอบ', $1) RETURNING customer_id`, [PHONES[used++]])).rows[0].customer_id;

after(async () => {
  await pool.query(`DELETE FROM appointments WHERE customer_id IN (SELECT customer_id FROM customers WHERE phone = ANY($1))`, [PHONES]);
  await pool.end();
});

// ---------- 1) ยกเลิกรายการ ชนกับ รับเงิน ----------
test('removing a line while the same bill is being paid is refused, and the paid bill keeps its lines and total', async () => {
  const c = await customer();
  await pool.query(`INSERT INTO salon_tables (table_number) VALUES ('CR1') ON CONFLICT DO NOTHING`);
  const s = await request(app).post('/api/sessions').set(auth).send({ table_number: 'CR1', customer_id: c });
  assert.equal(s.status, 201, JSON.stringify(s.body));
  const { rows: [service] } = await pool.query('SELECT service_id FROM services WHERE price > 0 ORDER BY 1 LIMIT 1');
  for (let i = 0; i < 2; i++) assert.equal((await request(app).post(`/api/sessions/${s.body.session_id}/services`).set(auth).send({ service_id: service.service_id })).status, 201);
  const { rows: [line] } = await pool.query('SELECT order_detail_id, order_id FROM order_details WHERE order_id=$1 ORDER BY 1 LIMIT 1', [s.body.order_id]);

  const cashier = await pool.connect();
  let removal;
  try {
    await cashier.query('BEGIN');
    await checkoutSession(cashier, { sessionId: s.body.session_id, paymentMethod: 'CASH', staffId: stylistId }); // รับเงินแล้ว ยังไม่ COMMIT
    const { rows: [{ pid }] } = await cashier.query('SELECT pg_backend_pid() AS pid');
    removal = request(app).delete(`/api/sessions/${s.body.session_id}/lines/${line.order_detail_id}`).set(auth).send({ reason: 'เลือกผิด' }).then((r) => r);
    // รอจนคำขอลบมาติดล็อกของการรับเงินจริง (ไม่ใช้เวลาหน่วงตายตัว)
    for (let i = 0; ; i++) {
      const { rowCount } = await pool.query('SELECT 1 FROM pg_stat_activity WHERE $1 = ANY(pg_blocking_pids(pid))', [pid]);
      if (rowCount) break;
      assert.ok(i < 200, 'the removal never waited for the payment');
      await new Promise((r) => setTimeout(r, 25));
    }
    await cashier.query('COMMIT');
  } catch (e) { await cashier.query('ROLLBACK'); throw e; } finally { cashier.release(); }
  const r = await removal;
  const { rows: [bill] } = await pool.query(`SELECT o.status, o.total_amount, o.net_amount, (SELECT count(*)::int FROM order_details d WHERE d.order_id=o.order_id) AS lines,
      (SELECT (new_value->>'net')::numeric FROM audit_logs WHERE action='CONFIRM_PAYMENT' AND target_id=o.order_id) AS paid FROM orders o WHERE o.order_id=$1`, [line.order_id]);
  assert.equal(bill.status, 'COMPLETED');
  assert.equal(bill.lines, 2, 'a line vanished from a paid bill');
  assert.equal(bill.net_amount, bill.paid, 'the bill no longer matches the money received');
  assert.equal(r.status, 400, JSON.stringify(r.body));
  assert.match(r.body.error.message, /ชำระแล้ว/);
});

// ---------- 2) จอง Manager ซ้อน ----------
const DAY = (() => { let t = Date.now() + 820 * 86400000; while (new Date(t).getUTCDay() === 0) t += 86400000; return new Date(t).toISOString().slice(0, 10); })();
const book = async (time, staff_id) => request(app).post('/api/appointments').set(auth).send({ customer_id: await customer(), staff_id, appointment_time: `${DAY}T${time}:00` });

test('a manager who takes a booking cannot be booked twice at the same time; back-to-back is fine', async () => {
  assert.equal((await book('12:00', managerId)).status, 201);
  const clash = await book('12:30', managerId);
  assert.equal(clash.status, 409, JSON.stringify(clash.body));
  assert.equal(clash.body.error.code, 'STYLIST_BUSY');
  assert.match(clash.body.error.message, /คุณมานพ ไม่ว่าง/);
  assert.equal((await book('13:00', managerId)).status, 201);
});

test('a manager\'s booking does not use up a stylist: the stylist can still be booked at that time', async () => {
  assert.equal((await book('12:00', stylistId)).status, 201);
});

// ---------- 2.1) ลูกค้ายกเลิกนัดที่เลยเวลาแล้ว (หน้าเว็บซ่อนปุ่มอยู่แล้ว แต่หน้าที่เปิดค้างไว้ยังกดได้) ----------
test('a customer can cancel an upcoming booking, but not one whose time has passed (it must stay for the no-show count)', async () => {
  const c = await customer();
  const me = { Authorization: `Bearer ${signAccessToken({ kind: 'customer', sub: c, name: 'x' })}` };
  const add = async (offset) => (await pool.query(`INSERT INTO appointments (customer_id, appointment_time, status) VALUES ($1, LOCALTIMESTAMP + $2::interval, 'CONFIRMED') RETURNING appointment_id`, [c, offset])).rows[0].appointment_id;
  const status = async (id) => (await pool.query('SELECT status FROM appointments WHERE appointment_id=$1', [id])).rows[0].status;
  const past = await add('-10 minutes'), next = await add('2 days');
  const r = await request(app).post(`/api/me/appointments/${past}/cancel`).set(me);
  assert.equal(r.status, 400);
  assert.match(r.body.error.message, /เลยเวลานัด/);
  assert.equal(await status(past), 'CONFIRMED');
  assert.equal((await request(app).post(`/api/me/appointments/${next}/cancel`).set(me)).status, 200);
  assert.equal(await status(next), 'CANCELLED');
});

// ---------- 3) แก้โปรโมชันต้องมีใน Audit Log ----------
test('editing a promotion is written to the audit log with the old and new values', async () => {
  const body = { promo_name: 'รีวิวโค้ด ทดสอบ', discount_type: 'FIXED', discount_value: 100, min_spend: 0, start_date: '2030-01-01', end_date: '2030-01-31' };
  const { body: p } = await request(app).post('/api/promotions').set(auth).send(body);
  try {
    assert.equal((await request(app).put(`/api/promotions/${p.promo_id}`).set(auth).send({ ...body, discount_value: 900 })).status, 200);
    const { rows } = await pool.query(`SELECT staff_id, old_value, new_value FROM audit_logs WHERE action='UPDATE_PROMOTION' AND target_id=$1`, [p.promo_id]);
    assert.equal(rows.length, 1);
    assert.equal(rows[0].staff_id, managerId);
    assert.equal(Number(rows[0].old_value.discount_value), 100);
    assert.equal(Number(rows[0].new_value.discount_value), 900);
  } finally { await pool.query('DELETE FROM promotions WHERE promo_id=$1', [p.promo_id]); }
});

// ---------- 4) คำสั่งล้างฐานข้อมูล ----------
test('db:migrate and db:demo refuse to wipe a remote database that has data, unless --wipe is given', async () => {
  const server = fileURLToPath(new URL('..', import.meta.url));
  const name = `wipe_guard_${process.pid}`;
  const url = new URL(process.env.TEST_DATABASE_URL); url.pathname = `/${name}`;
  // ชื่อเครื่องเป็นเครื่องนอก แต่ ?host= พา pg กลับมาที่ฐานทดสอบในเครื่อง
  const remote = new URL(url); remote.searchParams.set('host', url.hostname); remote.hostname = 'shop-db.example.com';
  const run = (file, target, ...args) => spawnSync(process.execPath, [`src/db/${file}`, ...args], { cwd: server, encoding: 'utf8', timeout: 60_000, env: { ...process.env, DATABASE_URL: String(target) } });
  const people = async () => { const c = new pg.Client({ connectionString: String(url) }); await c.connect(); try { return Number((await c.query('SELECT count(*) AS n FROM customers')).rows[0].n); } finally { await c.end(); } };
  const addCustomer = async () => { const c = new pg.Client({ connectionString: String(url) }); await c.connect(); try { await c.query(`INSERT INTO customers (customer_name, phone) VALUES ('ลูกค้าจริง', '0990000001')`); } finally { await c.end(); } };
  await pool.query(`CREATE DATABASE ${name} TEMPLATE template0 ENCODING 'UTF8' LC_COLLATE 'C' LC_CTYPE 'C'`);
  try {
    const first = run('migrate.js', remote); // ฐานว่าง (ติดตั้งครั้งแรก) ทำได้เลย
    assert.equal(first.status, 0, first.stderr);
    await addCustomer();
    for (const file of ['migrate.js', 'demo.js']) {
      const r = run(file, remote);
      assert.notEqual(r.status, 0, `${file} ran`);
      assert.equal(await people(), 1, `${file} deleted the customers`);
      assert.match(r.stderr, /--wipe/);
      assert.doesNotMatch(r.stderr + r.stdout, new RegExp(`:${url.password}@`)); // ไม่พิมพ์รหัสผ่านของฐานข้อมูล
    }
    assert.equal(run('migrate.js', remote, '--wipe').status, 0);
    assert.equal(await people(), 0);
    await addCustomer();
    assert.equal(run('migrate.js', url).status, 0, 'a local dev database keeps working without the flag');
    assert.equal(await people(), 0);
  } finally { await pool.query(`DROP DATABASE IF EXISTS ${name} WITH (FORCE)`); }
});
