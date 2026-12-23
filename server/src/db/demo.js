// ข้อมูลจำลองสำหรับทดสอบเว็บ: ลูกค้า ~60 คน, บริการย้อนหลัง 30 วัน, บิล, Log, นัด, PO, แจ้งเตือน
// + กรณีทดสอบของรอบ 7 ธ.ค.: วันเกิด (วันนี้/พรุ่งนี้/อีก 3 วัน/29 ก.พ.), คิววันนี้ที่จองบริการไว้ (มีและไม่มี Preset),
//   สูตรที่ถูกแก้ระหว่างทำ, รูป Before/After — วันที่ทั้งหมดอิงวันที่รันสคริปต์ (รันใหม่ได้ทุกวันที่ต้องการทดสอบ)
// ใช้ API จริงสร้างข้อมูล (ตัดสต๊อก/บิลถูกต้องตามระบบ) แล้วเลื่อนเวลาย้อนหลัง
// รัน: npm run db:demo   (ล้างข้อมูลเดิมทั้งหมด!)
import fs from 'node:fs/promises';
import request from 'supertest';
import { config } from '../config.js';
import { pool } from './pool.js';
import { stopIfWipingRealData } from './wipe-guard.js';
import { seed } from './seed.js';
import { createApp } from '../app.js';

process.env.NODE_ENV = 'test'; // ปิด rate limit ตอนสร้างข้อมูล
const DAYS = Number(process.env.DEMO_DAYS || 30);

// สุ่มแบบคงที่ (ได้ข้อมูลเหมือนเดิมทุกครั้ง)
let s = 42;
const rnd = () => { s = (s * 1664525 + 1013904223) % 4294967296; return s / 4294967296; };
const pick = (a) => a[Math.floor(rnd() * a.length)];
const chance = (p) => rnd() < p;
const int = (a, b) => a + Math.floor(rnd() * (b - a + 1));

const FIRST = ['สมชาย', 'สมศรี', 'วิภาวดี', 'กนกวรรณ', 'ณัฐธิดา', 'พิมพ์ชนก', 'ธนพร', 'อรอุมา', 'ปวีณา', 'ชนิดา', 'ศิริพร', 'มาลี', 'จิราพร', 'สุดารัตน์', 'วรรณา', 'นภัสสร', 'ภัทรา', 'กมลชนก', 'ธิดารัตน์', 'อัญชลี', 'ธีรวัฒน์', 'ปิยะพงษ์', 'อนุชา', 'กิตติพัฒน์', 'ณัฐพล', 'เบญจมาศ', 'รัตนา', 'สุภาวดี', 'ลลิตา', 'ปาริชาติ'];
const LAST = ['ใจดี', 'รักสวย', 'ศรีสุข', 'บุญมา', 'วงศ์ทอง', 'แก้วมณี', 'สุขเจริญ', 'ทองดี', 'พึ่งบุญ', 'มั่นคง', 'เพชรรัตน์', 'ชัยมงคล', 'สายสุวรรณ', 'อินทร์แก้ว', 'ประเสริฐ'];
const ALLERGIES = ['แพ้ PPD ในสีย้อมผม มีผื่นแดง', 'แพ้แอมโมเนีย แสบหนังศีรษะ', 'หนังศีรษะแพ้ง่าย ห้ามใช้ออกซิเดนเกิน 6%', 'แพ้น้ำหอมในแชมพู', 'แพ้ไทโอไกลโคเลต (น้ำยาดัด)'];
const HAIR = ['ผมแห้ง ปลายแตก', 'ผมเส้นเล็ก ลีบแบน', 'ผมผ่านการทำสีมาแล้ว 2 ครั้ง', 'ผมหนา ชี้ฟู', 'หนังศีรษะมัน', 'ผมเสียจากการยืดครั้งก่อน', 'ผมสุขภาพดี'];

async function main() {
  await stopIfWipingRealData(pool, config.databaseUrl);
  const schema = await fs.readFile(new URL('./schema.sql', import.meta.url), 'utf8');
  await pool.query(schema);
  await seed(pool);

  // ---------- ข้อมูลหลักเพิ่มเติม ----------
  await pool.query(`INSERT INTO staff (staff_name, phone, role_id) VALUES ('ช่างฝน','0800000005',3),('ช่างเอ็ม','0800000006',3)`);
  const bcrypt = (await import('bcryptjs')).default;
  const h = await bcrypt.hash('staff1234', 10);
  await pool.query(`INSERT INTO staff_credentials (staff_id, username, password_hash) VALUES (5,'fon',$1),(6,'em',$1)`, [h]);

  await pool.query(`INSERT INTO services (service_name, category_id, price, duration_minutes) VALUES
    ('ทำไฮไลท์', 1, 2200, 150), ('ทำสีปิดผมขาว', 1, 1200, 90), ('สระไดร์', 4, 200, 30)`);
  // product_id 11..16
  await pool.query(`INSERT INTO products (product_name, category_id, unit, pack_unit, pack_size, price, cost_price, current_stock, min_stock_level) VALUES
    ('ผงฟอกสี', 1, 'g', 'ถุง', 500, 0, 450, 0, 100),
    ('ครีมสีปิดผมขาว', 1, 'ml', 'หลอด', 60, 0, 120, 0, 60),
    ('แชมพูขายปลีก 300ml', 3, 'ขวด', 'ลัง', 12, 390, 180, 0, 6),
    ('ทรีทเม้นท์ขายปลีก', 4, 'กระปุก', 'ลัง', 12, 590, 260, 0, 4),
    ('เซรั่มบำรุงปลายผม', 4, 'ml', 'ขวด', 100, 0, 350, 0, 50),
    ('ฟอยล์ทำไฮไลท์', 1, 'แผ่น', 'ม้วน', 100, 0, 150, 0, 40)`);
  await pool.query(`INSERT INTO presets (preset_name, service_id, description, created_by) VALUES
    ('Preset D — ไฮไลท์', 6, 'ฟอกสี + ไฮไลท์', 1),
    ('Preset E — ปิดผมขาว', 7, 'สีปิดผมขาว 1 หลอด', 1),
    ('สระไดร์', 8, 'แชมพู + เซรั่ม', 1)`);
  await pool.query(`INSERT INTO preset_items (preset_id, product_id, quantity_used, unit) VALUES
    (5, 11, 40, 'g'), (5, 2, 40, 'ml'), (5, 16, 20, 'แผ่น'), (5, 15, 3, 'ml'),
    (6, 12, 30, 'ml'), (6, 2, 30, 'ml'), (6, 3, 5, 'ml'),
    (7, 3, 8, 'ml'), (7, 15, 2, 'ml')`);
  await pool.query(`INSERT INTO suppliers (supplier_name, contact_name, phone) VALUES
    ('บจก. บิวตี้ซัพพลาย', 'คุณต้อม', '021234567'), ('ร้านเคมีผมสำเพ็ง', 'เจ๊หมวย', '026667777')`);
  await pool.query(`INSERT INTO salon_tables (table_number) VALUES ('T07'),('T08')`);
  await pool.query(`INSERT INTO promotions (promo_name, discount_type, discount_value, min_spend, start_date, end_date) VALUES
    ('วันเกิดลด 15%', 'PERCENT', 15, 0, NOW() - interval '90 days', NOW() + interval '90 days'),
    ('โปรสงกรานต์ (หมดแล้ว)', 'FIXED', 300, 1500, NOW() - interval '250 days', NOW() - interval '230 days')`);

  // สต๊อกตั้งต้นให้พอใช้ทั้งเดือน (แล้วบางตัวจะลดลงจนต่ำกว่าเกณฑ์เอง)
  await pool.query(`UPDATE products SET current_stock = CASE product_id
    WHEN 1 THEN 900 WHEN 2 THEN 6000 WHEN 3 THEN 9000 WHEN 4 THEN 62 WHEN 5 THEN 1400 WHEN 6 THEN 4000
    WHEN 7 THEN 410 WHEN 8 THEN 330 WHEN 9 THEN 900 WHEN 10 THEN 110 WHEN 11 THEN 2400 WHEN 12 THEN 880
    WHEN 13 THEN 6 WHEN 14 THEN 10 WHEN 15 THEN 600 WHEN 16 THEN 1200 END`);

  // ลูกค้า 60 คน (มีประวัติแพ้ ~15%)
  const used = new Set(['0812345678', '0898765432', '0861112222']);
  for (let i = 0; i < 60; i += 1) {
    let phone;
    do phone = `0${pick(['8', '9', '6'])}${String(int(10000000, 99999999))}`; while (used.has(phone));
    used.add(phone);
    const y = int(1965, 2004);
    await pool.query(
      `INSERT INTO customers (customer_name, phone, dob, allergies, notes, created_at, pdpa_consent_at)
       VALUES ($1,$2,$3,$4,$5, NOW() - ($6 || ' days')::interval, CASE WHEN $7 THEN NOW() - ($6 || ' days')::interval END)`,
      [`คุณ${pick(FIRST)} ${pick(LAST)}`, phone, `${y}-${String(int(1, 12)).padStart(2, '0')}-${String(int(1, 28)).padStart(2, '0')}`,
        chance(0.15) ? pick(ALLERGIES) : null, chance(0.2) ? pick(['ชอบโทนน้ำตาล', 'ลูกค้า VIP', 'ชอบคุยเยอะ', 'มาช่วงเย็นหลังเลิกงาน', 'ไม่ชอบเป่าร้อน']) : null,
        String(int(DAYS, 400)), chance(0.4)]);
  }

  const { rows: custRows } = await pool.query('SELECT customer_id FROM customers ORDER BY customer_id');
  const customers = custRows.map((r) => r.customer_id);

  // แพ็กเกจบริการให้ลูกค้า 12 คน (เฉพาะแพ็กเกจที่เปิดขาย)
  const { rows: packages } = await pool.query('SELECT * FROM vouchers WHERE service_id IS NOT NULL AND is_active ORDER BY voucher_id');
  for (const cid of packages.length ? customers.slice(3, 15) : []) {
    const vo = pick(packages); const left = int(1, vo.uses);
    await pool.query(
      `INSERT INTO customer_vouchers (customer_id, voucher_id, option_selected, remaining_credit, remaining_treatments, total_uses, service_id, purchased_at, expired_at)
       VALUES ($1,$2,'C',0,$3,$4,$5, NOW() - interval '40 days', NOW() + ($6 || ' days')::interval)`,
      [cid, vo.voucher_id, left, vo.uses, vo.service_id, String(int(60, 300))]);
  }
  // แพ็กเกจหมดอายุ 1 ใบ (ไว้ทดสอบว่าใช้ไม่ได้)
  if (packages.length) {
    await pool.query(`INSERT INTO customer_vouchers (customer_id, voucher_id, option_selected, remaining_credit, remaining_treatments, total_uses, service_id, purchased_at, expired_at)
      VALUES ($1, $2, 'C', 0, 2, $3, $4, NOW() - interval '400 days', NOW() - interval '30 days')`, [customers[16], packages[0].voucher_id, packages[0].uses, packages[0].service_id]);
  }

  // ---------- จำลองการให้บริการย้อนหลังผ่าน API จริง ----------
  await pool.query('ALTER TABLE inventory_logs DISABLE TRIGGER trg_inventory_logs_immutable');
  await pool.query('ALTER TABLE audit_logs DISABLE TRIGGER trg_audit_logs_immutable');
  const app = createApp();
  const tok = {};
  for (const u of ['admin', 'manager', 'nan', 'boss', 'fon', 'em']) {
    const pw = u === 'admin' ? 'admin1234' : u === 'manager' ? 'manager1234' : 'staff1234';
    tok[u] = (await request(app).post('/api/auth/staff/login').send({ username: u, password: pw })).body.accessToken;
  }
  const as = (u) => ({ Authorization: `Bearer ${tok[u]}` });
  const staffUsers = ['nan', 'boss', 'fon', 'em', 'manager'];
  const staffId = { nan: 3, boss: 4, fon: 5, em: 6, manager: 2 };
  const presetWeights = [1, 1, 2, 2, 3, 4, 4, 4, 5, 6, 6, 7, 7, 7];
  const tables = ['T01', 'T02', 'T03', 'T04', 'T05', 'T06', 'T07', 'T08'];
  let bills = 0; let blocked = 0; let formulaEdits = 0;

  // ย้อนเวลาของทุกแถวที่ผูกกับ session ให้ตรงวันที่จำลอง
  async function backdate(sessionId, orderId, at, durMin) {
    const open = at.toISOString(); const close = new Date(at.getTime() + durMin * 60000).toISOString();
    await pool.query(`UPDATE service_sessions SET opened_at=$2::timestamptz, closed_at=CASE WHEN closed_at IS NULL THEN NULL ELSE $3::timestamptz END WHERE session_id=$1`, [sessionId, open, close]);
    await pool.query('UPDATE orders SET order_date=$2::timestamptz WHERE order_id=$1', [orderId, close]);
    await pool.query(`UPDATE service_history SET created_at=$2::timestamptz + interval '20 minutes' WHERE session_id=$1`, [sessionId, open]);
    await pool.query(`UPDATE inventory_logs SET created_at=$2::timestamptz + interval '15 minutes' WHERE session_id=$1`, [sessionId, open]);
    await pool.query(`UPDATE stock_alerts SET created_at=$1::timestamptz + interval '15 minutes' WHERE created_at > NOW() - interval '1 minute'`, [open]);
    await pool.query(`UPDATE audit_logs SET acted_at=$1::timestamptz WHERE acted_at > NOW() - interval '1 minute' AND action <> 'LOGIN'`, [close]);
  }

  async function serve(day, slot, { finish = true, table } = {}) {
    const at = new Date(day); at.setHours(10, 0, 0, 0); at.setMinutes(slot * 75 + int(0, 30));
    const user = pick(staffUsers);
    const isToday = day.toDateString() === new Date().toDateString();
    const cid = pick(isToday ? customers.slice(3) : customers); // วันนี้ไม่แตะลูกค้า #1–#3 (กรณีทดสอบ)
    const t = table || tables[slot % tables.length];
    const open = await request(app).post('/api/sessions').set(as(user)).send({ table_number: t, customer_id: cid, staff_id: staffId[user] });
    if (open.status !== 201) return;
    const sid = open.body.session_id;
    const n = chance(0.25) ? 2 : 1;
    let ok = 0;
    for (let k = 0; k < n; k += 1) {
      const r = await request(app).post(`/api/sessions/${sid}/presets`).set(as(user)).send({ preset_id: pick(presetWeights) });
      if (r.status === 201) {
        ok += 1;
        const hid = r.body.history.history_id;
        await pool.query('UPDATE service_history SET hair_condition=$2 WHERE history_id=$1', [hid, pick(HAIR)]);
      } else blocked += 1;
    }
    // โต๊ะ "กำลังบริการ" ต้องมีรายการเสมอ: ถ้า Preset ที่สุ่มได้ติดสต๊อกไม่พอ ลองตัวอื่นจนกว่าจะผ่าน
    if (!finish && !ok) {
      for (const p of new Set(presetWeights)) {
        const r = await request(app).post(`/api/sessions/${sid}/presets`).set(as(user)).send({ preset_id: p });
        if (r.status === 201) { ok = 1; break; }
      }
    }
    // แก้สูตรระหว่างทำ (~12%): เพิ่มตัวแรกของสูตร 5 หน่วย → ตัดสต๊อกเพิ่มเฉพาะส่วนต่าง + audit EDIT_FORMULA
    if (ok && chance(0.12)) {
      const cur = (await request(app).get(`/api/sessions/${sid}`).set(as(user))).body;
      const line = cur.lines.find((l) => l.item_type === 'SERVICE' && l.formula.length);
      if (line) {
        const items = line.formula.map((u, idx) => ({ product_id: u.product_id, quantity_used: Number(u.quantity_used) + (idx === 0 ? 5 : 0) }));
        const r = await request(app).put(`/api/sessions/${sid}/lines/${line.order_detail_id}/formula`).set(as(user)).send({ items });
        if (r.status === 200) formulaEdits += 1;
      }
    }
    if (chance(0.15)) await request(app).post(`/api/sessions/${sid}/products`).set(as(user)).send({ product_id: pick([13, 14, 4]), quantity: 1 });
    const detail = await request(app).get(`/api/sessions/${sid}`).set(as(user));
    if (detail.body.lines.length === 0) {
      await request(app).post(`/api/sessions/${sid}/cancel`).set(as(user)).send({ reason: 'สต๊อกไม่พอ ลูกค้าเปลี่ยนใจ' });
      await backdate(sid, open.body.order_id, at, 5);
      return;
    }
    if (!finish) { await backdate(sid, open.body.order_id, new Date(Date.now() - int(10, 90) * 60000), 0); return; }

    const vouchers = (await request(app).get(`/api/customers/${cid}/vouchers`).set(as(user))).body.filter((v) => v.usable);
    const body = {
      payment_method: pick(['CASH', 'CASH', 'TRANSFER', 'PROMPTPAY', 'PROMPTPAY']),
      customer_voucher_id: vouchers.length && chance(0.7) ? vouchers[0].customer_voucher_id : null,
      promo_id: chance(0.15) ? pick([1, 2, 3]) : null,
    };
    let pay = await request(app).post(`/api/sessions/${sid}/checkout`).set(as(user)).send(body);
    if (pay.status !== 200) pay = await request(app).post(`/api/sessions/${sid}/checkout`).set(as(user)).send({ payment_method: body.payment_method });
    if (pay.status === 200) {
      bills += 1;
      if (chance(0.03)) await request(app).post(`/api/orders/${pay.body.order_id}/void`).set(as('manager')).send({ reason: pick(['คิดเงินผิดรายการ', 'ลูกค้าขอยกเลิก กดซ้ำ']) });
    }
    await backdate(sid, open.body.order_id, at, ok * 60 + int(10, 60));
  }

  // คิววันนี้จาก seed (#2 ยืดผมเคราติน 18:00) — ยกออกก่อนจำลองวันย้อนหลัง แล้วใส่คืนทีหลัง
  // ไม่งั้นการเปิดโต๊ะย้อนหลังผ่าน API จะผูกคิว "วันนี้" ตามนาฬิกาจริง แล้วปิดบิลกลายเป็น DONE
  const { rows: todaysSeedAppts } = await pool.query(
    `DELETE FROM appointments WHERE appointment_time::date = CURRENT_DATE
     RETURNING customer_id, service_id, staff_id, appointment_time, status`);

  const now = new Date();
  for (let d = DAYS; d >= 1; d -= 1) {
    const day = new Date(now); day.setDate(now.getDate() - d);
    if (day.getDay() === 3) continue; // ร้านปิดวันพุธ
    const count = day.getDay() === 0 || day.getDay() === 6 ? int(6, 9) : int(3, 6);
    for (let i = 0; i < count; i += 1) await serve(day, i);

    // รับของตาม PO ทุก ~10 วัน
    if (d % 10 === 0) {
      const po = await request(app).post('/api/purchase-orders').set(as('manager')).send({
        supplier_id: 1, items: [{ product_id: 1, unit_type: 'PACK', quantity_ordered: 3, unit_cost: 250 }, { product_id: 5, unit_type: 'PACK', quantity_ordered: 1, unit_cost: 1200 }],
      });
      await request(app).post(`/api/purchase-orders/${po.body.po_id}/receive`).set(as('nan'));
      const at = day.toISOString();
      await pool.query('UPDATE purchase_orders SET ordered_date=$2::timestamptz - interval \'2 days\', received_date=$2 WHERE po_id=$1', [po.body.po_id, at]);
      await pool.query('UPDATE inventory_logs SET created_at=$2 WHERE po_id=$1', [po.body.po_id, at]);
    }
    if (d === 12) await request(app).post('/api/products/7/adjust').set(as('manager')).send({ type: 'DAMAGE', quantity: 120, reason: 'ขวดแตกตอนจัดชั้น' });
  }

  // ---------- วันนี้ ----------
  for (let i = 0; i < 3; i += 1) await serve(now, i); // บิลเช้านี้
  for (const t of ['T02', 'T05', 'T07']) await serve(now, 4, { finish: false, table: t }); // กำลังบริการ
  await pool.query(`UPDATE salon_tables SET is_reserved=TRUE, reserved_note='คุณมาลี 15:30 ทำสี' WHERE table_number='T04'`);

  // PO ที่ยังไม่รับของ
  await request(app).post('/api/purchase-orders').set(as('manager')).send({
    supplier_id: 2, items: [{ product_id: 10, unit_type: 'PACK', quantity_ordered: 2, unit_cost: 280 }, { product_id: 8, unit_type: 'PACK', quantity_ordered: 2, unit_cost: 400 }],
  });

  // นัดหมาย วันนี้ + 7 วันข้างหน้า
  for (let d = 0; d <= 7; d += 1) {
    for (let i = 0; i < int(2, 5); i += 1) {
      const at = new Date(now); at.setDate(now.getDate() + d); at.setHours(int(11, 18), pick([0, 30]), 0, 0);
      await pool.query(
        `INSERT INTO appointments (customer_id, service_id, staff_id, appointment_time, status) VALUES ($1,$2,$3,$4,$5)`,
        [pick(customers.slice(3)), int(1, 8), chance(0.7) ? int(3, 6) : null, at, pick(['PENDING', 'CONFIRMED', 'CONFIRMED'])]); // #1–#3 สงวนไว้เป็นกรณีทดสอบ
    }
  }
  // นัดที่ผ่านมาแล้ว
  for (let i = 0; i < 15; i += 1) {
    const at = new Date(now); at.setDate(now.getDate() - int(1, DAYS)); at.setHours(int(11, 18), 0, 0, 0);
    await pool.query(`INSERT INTO appointments (customer_id, service_id, staff_id, appointment_time, status) VALUES ($1,$2,$3,$4,$5)`,
      [pick(customers), int(1, 8), int(3, 6), at, pick(['DONE', 'DONE', 'DONE', 'CANCELLED'])]);
  }

  // ---------- กรณีทดสอบเฉพาะ ----------
  // วันเกิด: ลูกค้า #1 (แพ้สาร) เกิดวันนี้, #2 พรุ่งนี้, #3 อีก 3 วัน, อีกคนอีก 10 วัน, อีกคนเกิด 29 ก.พ.
  const bday = [[1, 0, 34], [2, 1, 41], [3, 3, 28], [customers[20], 10, 25]];
  for (const [cid, inDays, age] of bday) {
    await pool.query(`UPDATE customers SET dob = (CURRENT_DATE + $2::int - ($3 || ' years')::interval)::date WHERE customer_id=$1`, [cid, inDays, String(age)]);
  }
  await pool.query(`UPDATE customers SET dob='2000-02-29' WHERE customer_id=$1`, [customers[21]]);

  // คิววันนี้ที่ลูกค้าเลือกบริการไว้ (เปิดโต๊ะจากหน้าสถานะโต๊ะแล้วต้องเห็น "ลูกค้าจอง: …")
  //   #2 จอง ยืดผมเคราติน (มี Preset B) 18:00 จาก seed, #3 จอง ตัดผม + สระไดร์ (ไม่มี Preset) 19:00
  await pool.query(`INSERT INTO appointments (customer_id, service_id, staff_id, appointment_time, status)
    VALUES (3, 4, 4, CURRENT_DATE + time '19:00', 'PENDING')`);
  for (const a of todaysSeedAppts) {
    await pool.query(`INSERT INTO appointments (customer_id, service_id, staff_id, appointment_time, status) VALUES ($1,$2,$3,$4,$5)`,
      [a.customer_id, a.service_id, a.staff_id, a.appointment_time, a.status]);
  }

  // รูป Before/After ให้ประวัติล่าสุด 12 รายการ (ไว้ทดสอบกดดูรูปใหญ่)
  const sharp = (await import('sharp')).default;
  const img = (label, a, b) => sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="600" height="800">
    <defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient></defs>
    <rect width="600" height="800" fill="url(#g)"/><text x="300" y="420" font-size="72" font-family="Arial" fill="#fff" text-anchor="middle">${label}</text></svg>`)).jpeg().toBuffer();
  const { rows: recent } = await pool.query(`SELECT history_id FROM service_history WHERE order_detail_id IS NOT NULL ORDER BY created_at DESC LIMIT 12`);
  let photos = 0;
  for (const [i, { history_id: hid }] of recent.entries()) {
    const r = await request(app).put(`/api/customers/history/${hid}`).set(as('nan'))
      .attach('before', await img(`BEFORE #${i + 1}`, '#6b4f3a', '#2b1d14'), 'before.jpg')
      .attach('after', await img(`AFTER #${i + 1}`, '#c08a5b', '#7a3e2b'), 'after.jpg');
    if (r.status === 200) photos += 1;
  }

  await pool.query('ALTER TABLE inventory_logs ENABLE TRIGGER trg_inventory_logs_immutable');
  await pool.query('ALTER TABLE audit_logs ENABLE TRIGGER trg_audit_logs_immutable');

  const { rows: [sum] } = await pool.query(`SELECT
    (SELECT COUNT(*) FROM customers) AS customers,
    (SELECT COUNT(*) FROM orders WHERE status='COMPLETED') AS bills,
    (SELECT COUNT(*) FROM orders WHERE status='VOIDED') AS voided,
    (SELECT COALESCE(SUM(net_amount),0) FROM orders WHERE status='COMPLETED') AS sales,
    (SELECT COUNT(*) FROM inventory_logs) AS logs,
    (SELECT COUNT(*) FROM stock_alerts) AS alerts,
    (SELECT COUNT(*) FROM products WHERE current_stock <= min_stock_level) AS low_stock,
    (SELECT COUNT(*) FROM appointments) AS appointments`);
  console.log('Demo data ready:', sum, `(preset ถูกบล็อกเพราะสต๊อกไม่พอ ${blocked} ครั้ง, แก้สูตร ${formulaEdits} ครั้ง, รูป ${photos} รายการ)`);
}

try {
  await main();
} finally {
  await pool.query('ALTER TABLE inventory_logs ENABLE TRIGGER trg_inventory_logs_immutable').catch(() => {});
  await pool.query('ALTER TABLE audit_logs ENABLE TRIGGER trg_audit_logs_immutable').catch(() => {});
  await pool.end();
}
