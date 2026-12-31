// กติกาฝั่งเซิร์ฟเวอร์เมื่อคนใช้กรอก/กดพลาด
import { test, expect } from '../fixtures.mjs';
import { STAFF, uniquePhone } from '../lib/accounts.mjs';
import { bangkokToday } from '../lib/dates.mjs';
import { bearerCtx, customerCtx, fakeIp, freeSlot, makeBill, newCustomer, openSessionApi, okJson, pickFreeTable, presetByName, stockUpPreset, stockOf, cleanSession } from '../api/helpers.mjs';

const login = (anon, username, password) => anon.post('/api/auth/staff/login', { data: { username, password }, headers: { 'X-Forwarded-For': fakeIp() } });
const YEAR = Number(bangkokToday().slice(0, 4));
const refused = async (res, what) => { const t = await res.text(); expect.soft(res.status(), `${what} -> ${t.slice(0, 160)}`).toBeGreaterThanOrEqual(400); expect.soft(res.status(), what).toBeLessThan(500); };

test('A01 ชื่อผู้ใช้พิมพ์ตัวใหญ่ (แป้นมือถือ) เข้าระบบได้', async ({ api }) => {
  expect((await login(await api(), 'Nan', STAFF.staff.password)).status()).toBe(200);
});
test('A02 ชื่อผู้ใช้มีช่องว่างท้าย (คีย์บอร์ดเติมให้) เข้าระบบได้', async ({ api }) => {
  expect((await login(await api(), 'nan ', STAFF.staff.password)).status()).toBe(200);
});
test('A03 สร้างบัญชีช่างที่ต่างกันแค่ตัวเล็ก/ใหญ่ไม่ได้', async ({ api, db }) => {
  const admin = await api('admin');
  try { await refused(await admin.post('/api/staff', { data: { staff_name: 'ทดสอบ NAN', role: 'staff', username: 'NaN', password: 'staff1234' } }), 'username NaN'); }
  finally { await db.query(`UPDATE staff SET is_active=false WHERE staff_name='ทดสอบ NAN'`); await db.query(`DELETE FROM staff_credentials WHERE username='NaN'`); }
});
for (const [id, phone] of [['A04 มีขีด', (p) => `${p.slice(0, 3)}-${p.slice(3, 6)}-${p.slice(6)}`], ['A05 มีเว้นวรรค (วางจาก LINE/รายชื่อ)', (p) => `${p.slice(0, 3)} ${p.slice(3, 6)} ${p.slice(6)}`], ['A06 ขึ้นต้น +66', (p) => `+66${p.slice(1)}`], ['A07 เลขไทย', (p) => p.replace(/\d/g, (d) => '๐๑๒๓๔๕๖๗๘๙'[d])]]) {
  test(`${id}: พนักงานเพิ่มลูกค้าได้ และเก็บเป็นเบอร์แบบเดียวกัน`, async ({ api }) => {
    const p = uniquePhone(); const res = await (await api('staff')).post('/api/customers', { data: { customer_name: 'ทดสอบ เบอร์', phone: phone(p) } });
    const c = await okJson(res, 201); expect(c.phone).toBe(p);
  });
}
test('A08 ปีนัดที่พิมพ์เป็น พ.ศ. หรือไกลเกินจริง ถูกปฏิเสธ', async ({ api, db, playwright, _guardStore }) => {
  const c = await newCustomer(api, { label: 'ปีผิด' }); const staff = await api('staff'); const cust = await customerCtx(playwright, _guardStore, c.session);
  const me = cust.ctx ?? cust;
  for (const y of [YEAR + 543, YEAR + 10]) {
    const day = [6, 7, 8, 9].map((d) => `${y}-01-0${d}`).find((d) => new Date(d).getUTCDay() === 3) ?? `${y}-01-06`;
    await refused(await staff.post('/api/appointments', { data: { customer_id: c.customerId, service_ids: [4], appointment_time: `${day}T15:00:00` } }), `พนักงานจอง ${day}`);
    await refused(await me.post('/api/me/appointments', { data: { service_ids: [4], appointment_time: `${day}T17:00:00`, table_mode: 'auto' } }), `ลูกค้าจอง ${day}`);
  }
  await db.query(`UPDATE appointments SET status='CANCELLED' WHERE customer_id=$1`, [c.customerId]);
});
test('A09 วันเกิดที่เป็นไปไม่ได้ (ปี 1026) ถูกปฏิเสธ', async ({ api }) => {
  await refused(await (await api('staff')).post('/api/customers', { data: { customer_name: 'ทดสอบ วันเกิด', phone: uniquePhone(), dob: '1026-05-01' } }), 'dob 1026');
});
test('A10 เจ้าของคนสุดท้ายปิดบัญชีตัวเอง หรือลดสิทธิ์ตัวเอง ไม่ได้', async ({ api, db, playwright, _guardStore }) => {
  const admin = await api('admin'); const username = `solo${Date.now() % 1e7}`;
  const made = await okJson(await admin.post('/api/staff', { data: { staff_name: 'ทดสอบ เจ้าของเดี่ยว', role: 'admin', username, password: 'owner12345' } }), 201);
  const others = (await db.query('SELECT staff_id FROM staff WHERE role_id=1 AND is_active AND staff_id<>$1', [made.staff_id])).rows.map((r) => r.staff_id);
  const tok = (await okJson(await login(await api(), username, 'owner12345'))).accessToken;
  const { ctx, dispose } = await bearerCtx(playwright, _guardStore, tok);
  const base = { staff_name: 'ทดสอบ เจ้าของเดี่ยว', username };
  try {
    await db.query('UPDATE staff SET is_active=false WHERE staff_id=ANY($1)', [others]);
    await refused(await ctx.put(`/api/staff/${made.staff_id}`, { data: { ...base, role: 'staff', is_active: true } }), 'ลดสิทธิ์ตัวเอง');
    await db.query('UPDATE staff SET role_id=1, is_active=true WHERE staff_id=$1', [made.staff_id]);
    await refused(await ctx.put(`/api/staff/${made.staff_id}`, { data: { ...base, role: 'admin', is_active: false } }), 'ปิดบัญชีตัวเอง');
  } finally { await db.query('UPDATE staff SET is_active=true WHERE staff_id=ANY($1)', [others]); await db.query('UPDATE staff SET is_active=false WHERE staff_id=$1', [made.staff_id]); await dispose(); }
});
for (const [id, path, body] of [
  ['A11 บริการ', '/api/services', (n) => ({ service_name: n, category_id: 1, price: 100, duration_minutes: 30 })],
  ['A12 สินค้า', '/api/products', (n) => ({ product_name: n, unit: 'ชิ้น', price: 10, min_stock_level: 0, initial_stock: 0 })],
  ['A13 โปรโมชัน', '/api/promotions', (n) => ({ promo_name: n, discount_type: 'PERCENT', discount_value: 5, min_spend: 0, start_date: '2020-01-01T00:00:00', end_date: '2020-01-02T00:00:00' })],
  ['A14 แพ็กเกจ', '/api/vouchers', (n) => ({ voucher_name: n, service_id: 4, uses: 2, price: 100, validity_months: 1 })],
  ['A15 ซัพพลายเออร์', '/api/suppliers', (n) => ({ supplier_name: n })],
]) {
  test(`${id}: เพิ่มชื่อซ้ำกับที่มีอยู่ ระบบต้องทัก`, async ({ api }) => {
    const admin = await api('admin'); const n = `ทดสอบชื่อซ้ำ ${Date.now()}`;
    const a = await admin.post(path, { data: body(n) }); expect(a.status(), await a.text()).toBe(201);
    await refused(await admin.post(path, { data: body(n) }), 'ชื่อซ้ำ');
  });
}
test('A16 ค้นหาลูกค้าด้วย % หรือ _ ไม่คืนลูกค้าทั้งร้าน', async ({ api }) => {
  const s = await api('staff');
  for (const q of ['%%', '__']) expect.soft((await okJson(await s.get(`/api/customers?q=${encodeURIComponent(q)}`))).length, q).toBe(0);
});
test('A17 อีเมลเดิมแต่ตัวใหญ่ สมัครซ้ำไม่ได้ และล็อกอินด้วยตัวใหญ่ได้', async ({ api }) => {
  const c = await newCustomer(api, { label: 'อีเมล' }); const anon = await api(); const H = { 'X-Forwarded-For': fakeIp() };
  await refused(await anon.post('/api/auth/customer/register', { headers: H, data: { customer_name: 'ทดสอบ', phone: uniquePhone(), password: 'Testpass123', email: `${c.phone}@EXAMPLE.TEST`, pdpa_consent: true } }), 'อีเมลซ้ำ');
  expect((await anon.post('/api/auth/customer/login', { headers: H, data: { identifier: `${c.phone}@EXAMPLE.TEST`, password: c.password } })).status()).toBe(200);
});
test('A18 ร้านกด "ยืนยัน" นัดที่ลูกค้าเพิ่งยกเลิก: นัดต้องไม่กลับมา', async ({ api, db, playwright, _guardStore }) => {
  const c = await newCustomer(api, { label: 'ยกเลิกชนยืนยัน' }); const slot = await freeSlot(db, { minutes: 60 });
  const x = await customerCtx(playwright, _guardStore, c.session); const me = x.ctx ?? x;
  const r = await me.post('/api/me/appointments', { data: { service_ids: [4], appointment_time: `${slot.date}T${slot.time}:00`, table_mode: 'auto' } });
  const a = JSON.parse(await r.text()); expect(r.status(), JSON.stringify(a)).toBe(201);
  expect((await me.post(`/api/me/appointments/${a.appointment_id}/cancel`)).status()).toBe(200);
  await (await api('staff')).patch(`/api/appointments/${a.appointment_id}`, { data: { status: 'CONFIRMED' } });
  const { rows: [now] } = await db.query('SELECT status FROM appointments WHERE appointment_id=$1', [a.appointment_id]);
  await db.query(`UPDATE appointments SET status='CANCELLED' WHERE appointment_id=$1`, [a.appointment_id]);
  expect(now.status).toBe('CANCELLED');
});
test('A19 โต๊ะรหัสมีเครื่องหมาย / หรือเว้นวรรค ยังแก้และกันโต๊ะได้', async ({ api, db }) => {
  const admin = await api('admin'); const no = `A/${Date.now() % 1000} x`;
  const made = await admin.post('/api/tables', { data: { table_number: no, display_name: 'ทดสอบ' } });
  if (made.status() >= 400) { expect(made.status()).toBeLessThan(500); return; }
  try { expect((await admin.put(`/api/tables/${no}`, { data: { display_name: 'แก้ชื่อ' } })).status()).toBeLessThan(300); }
  finally { await db.query('DELETE FROM salon_tables WHERE table_number=$1', [no]); }
});
test('A20 แนบไฟล์ผิดเป็นรูปก่อน/หลัง (PDF, ไฟล์ปลอม, ใหญ่เกิน) ได้ข้อความไทย ไม่ล่ม', async ({ api, db }) => {
  const s = await api('staff'); const c = await newCustomer(api, { label: 'รูปผิด' });
  const b = await makeBill(await api('manager'), db, { customerId: c.customerId, lines: [{ service: 4 }] });
  const { rows: [h] } = await db.query('SELECT history_id FROM service_history WHERE customer_id=$1 ORDER BY 1 DESC LIMIT 1', [c.customerId]);
  test.skip(!h, `ไม่มีประวัติจากบิล ${b.orderId}`);
  for (const [name, mimeType, buffer] of [['a.pdf', 'application/pdf', Buffer.from('%PDF-1.4')], ['fake.jpg', 'image/jpeg', Buffer.from('not a picture')], ['big.jpg', 'image/jpeg', Buffer.alloc(9 * 1024 * 1024)]]) {
    await refused(await s.put(`/api/customers/history/${h.history_id}`, { multipart: { before: { name, mimeType, buffer } } }), name);
  }
});
test('A21 ถอยบิลที่มีของหน้าร้าน: ของกลับเข้าสต๊อกครั้งเดียว แม้กดสองครั้งพร้อมกัน', async ({ api, db }) => {
  const m = await api('manager'); const c = await newCustomer(api, { label: 'ถอยซ้ำ' });
  const { rows: [p] } = await db.query('SELECT product_id FROM products WHERE is_active AND price>0 AND current_stock>5 ORDER BY 1 LIMIT 1');
  const before = await stockOf(db, p.product_id); const b = await makeBill(m, db, { customerId: c.customerId, lines: [{ product: p.product_id, quantity: 2 }] });
  const r = await Promise.all([1, 2].map(() => m.post(`/api/orders/${b.orderId}/void`, { data: { reason: 'กดซ้ำ' } })));
  expect(r.map((x) => x.status()).filter((s) => s === 200)).toHaveLength(1); expect(await stockOf(db, p.product_id)).toBe(before);
});
test('A22 ช่างใส่จำนวนสูตรเกินจริง (พิมพ์เลขเกิน) ไม่ทำให้สต๊อกติดลบ', async ({ api, db }) => {
  const m = await api('manager'); const c = await newCustomer(api, { label: 'สูตรเกิน' }); const preset = await presetByName(db, 'สระไดร์'); await stockUpPreset(api === null ? m : m, db, preset);
  const s = await openSessionApi(m, db, c.customerId);
  try {
    await m.post(`/api/sessions/${s.sessionId}/presets`, { data: { preset_id: preset.preset_id } });
    const { rows: [l] } = await db.query('SELECT order_detail_id FROM order_details WHERE order_id=$1', [s.orderId]);
    const i = preset.items[0];
    await refused(await m.put(`/api/sessions/${s.sessionId}/lines/${l.order_detail_id}/formula`, { data: { items: [{ product_id: i.product_id, quantity_used: 9999999 }] } }), 'สูตร 9,999,999');
    expect(await stockOf(db, i.product_id)).toBeGreaterThanOrEqual(0);
  } finally { await cleanSession(m, s.sessionId); }
});

test('A23 สามเครื่องกดสุ่มพร้อมกัน 240 ครั้ง: เงิน สต๊อก แพ็กเกจ โต๊ะ ยังตรงกันหมด', async ({ api, db }) => {
  test.setTimeout(240_000);
  const m = await api('manager'), a = await api('admin'), n = await api('staff'); const actors = [m, a, n];
  const presets = (await db.query('SELECT preset_id FROM presets WHERE is_active LIMIT 4')).rows.map((r) => r.preset_id);
  const prods = (await db.query('SELECT product_id FROM products WHERE is_active AND price>0 LIMIT 3')).rows.map((r) => r.product_id);
  const custs = []; for (let i = 0; i < 4; i++) custs.push((await newCustomer(api, { label: `สุ่ม${i}` })).customerId);
  const nan = (await db.query(`SELECT staff_id FROM staff_credentials WHERE username='nan'`)).rows[0].staff_id;
  const v = (await db.query('SELECT voucher_id FROM vouchers WHERE is_active AND service_id IS NOT NULL LIMIT 1')).rows[0]?.voucher_id;
  const start = new Map((await db.query('SELECT product_id, current_stock::float s FROM products')).rows.map((r) => [r.product_id, r.s]));
  const { rows: [{ log0 }] } = await db.query('SELECT COALESCE(max(log_id),0) log0 FROM inventory_logs'); const { rows: [{ o0 }] } = await db.query('SELECT COALESCE(max(order_id),0) o0 FROM orders');
  let seed = 20261231; const R = (k) => { seed = (seed * 48271) % 2147483647; return Math.floor(seed / 7) % k; }; const pick = (l) => l[R(l.length)];
  const mine = async () => (await db.query(`SELECT session_id, order_id FROM service_sessions WHERE status='OPEN' AND customer_id=ANY($1)`, [custs])).rows;
  const fives = []; const tally = {};
  const act = async (who) => {
    const open = await mine(); const s = open.length ? pick(open) : null; const k = R(10); let res;
    if (!s || k === 0) { const t = await pickFreeTable(db).catch(() => null); if (!t) return; res = await who.post('/api/sessions', { data: { table_number: t, customer_id: pick(custs), staff_id: nan } }); }
    else if (k <= 2) res = await who.post(`/api/sessions/${s.session_id}/presets`, { data: { preset_id: pick(presets) } });
    else if (k === 3) res = await who.post(`/api/sessions/${s.session_id}/services`, { data: { service_id: 4 } });
    else if (k === 4) res = await who.post(`/api/sessions/${s.session_id}/products`, { data: { product_id: pick(prods), quantity: 1 + R(3) } });
    else if (k === 5) { const l = (await db.query('SELECT order_detail_id FROM order_details WHERE order_id=$1 LIMIT 1', [s.order_id])).rows[0]; if (!l) return; res = await who.delete(`/api/sessions/${s.session_id}/lines/${l.order_detail_id}`, { data: { reason: 'กดสุ่ม' } }); }
    else if (k === 6 && v) res = await who.post(`/api/customers/${pick(custs)}/vouchers`, { data: { voucher_id: v, payment_method: 'CASH' } });
    else if (k === 7) res = await who.post(`/api/sessions/${s.session_id}/cancel`, { data: { reason: 'กดสุ่ม' } });
    else if (k === 8) { const o = (await db.query(`SELECT order_id, session_id FROM orders WHERE order_id>$1 AND status='COMPLETED' ORDER BY random() LIMIT 1`, [o0])).rows[0]; if (!o) return; res = await who.post(`/api/orders/${o.order_id}/${o.session_id && R(2) ? 'correct' : 'void'}`, { data: { reason: 'กดสุ่ม' } }); }
    else { const cv = (await db.query(`SELECT cv.customer_voucher_id FROM customer_vouchers cv JOIN orders o ON o.customer_id=cv.customer_id WHERE o.order_id=$1 AND cv.is_active LIMIT 1`, [s.order_id])).rows[0]; res = await who.post(`/api/sessions/${s.session_id}/checkout`, { data: { payment_method: 'CASH', customer_voucher_id: R(2) && cv ? cv.customer_voucher_id : null } }); }
    tally[`${k}:${res.status()}`] = (tally[`${k}:${res.status()}`] || 0) + 1; if (res.status() >= 500) fives.push(`${k} ${await res.text()}`);
  };
  for (let i = 0; i < 80; i++) await Promise.all(actors.map(act));
  console.log('A23', JSON.stringify(tally));
  expect.soft(fives, 'server errors').toEqual([]);
  const q = async (sql, p = []) => (await db.query(sql, p)).rows;
  const moved = new Map((await q('SELECT product_id, sum(quantity)::float s FROM inventory_logs WHERE log_id>$1 GROUP BY 1', [log0])).map((r) => [r.product_id, r.s]));
  for (const r of await q('SELECT product_id, product_name, current_stock::float s FROM products')) { expect.soft(Math.abs(r.s - ((start.get(r.product_id) ?? 0) + (moved.get(r.product_id) ?? 0))), `สต๊อก ${r.product_name} = เดิม + ประวัติ`).toBeLessThan(0.011); expect.soft(r.s, `${r.product_name} ไม่ติดลบ`).toBeGreaterThanOrEqual(0); }
  expect.soft(await q(`SELECT table_number FROM service_sessions WHERE status='OPEN' AND table_number IS NOT NULL GROUP BY 1 HAVING count(*)>1`), 'โต๊ะเดียวเปิดซ้อน').toEqual([]);
  expect.soft(await q(`SELECT customer_id FROM service_sessions WHERE status='OPEN' AND customer_id=ANY($1) GROUP BY 1 HAVING count(*)>1`, [custs]), 'ลูกค้านั่งสองโต๊ะ').toEqual([]);
  expect.soft(await q(`SELECT o.order_id FROM orders o JOIN order_details d USING (order_id) WHERE o.order_id>$1 AND o.status='COMPLETED' AND o.session_id IS NOT NULL GROUP BY o.order_id HAVING abs(sum(d.subtotal)-o.total_amount)>0.01 OR abs(o.total_amount-o.discount_amount-o.net_amount)>0.01`, [o0]), 'ยอดบิล = ผลรวมรายการ').toEqual([]);
  expect.soft(await q('SELECT customer_voucher_id FROM customer_vouchers WHERE service_id IS NOT NULL AND (remaining_treatments<0 OR remaining_treatments>total_uses)'), 'จำนวนครั้งแพ็กเกจ').toEqual([]);
  expect.soft(await q(`SELECT cv.customer_voucher_id, cv.total_uses, cv.remaining_treatments, count(o.order_id)::int used FROM customer_vouchers cv LEFT JOIN orders o ON o.customer_voucher_id=cv.customer_voucher_id AND o.status='COMPLETED' WHERE cv.customer_id=ANY($1) AND cv.is_active GROUP BY 1 HAVING cv.total_uses-cv.remaining_treatments<>count(o.order_id)`, [custs]), 'แพ็กเกจที่ใช้ = บิลที่ใช้').toEqual([]);
  for (const s of await mine()) await cleanSession(m, s.session_id);
});
