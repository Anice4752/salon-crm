// ข้อมูลตัวอย่างสำหรับสาธิต (ตามตัวอย่าง Preset A/B/C ใน URD ข้อ 5.1)
import { pathToFileURL } from 'node:url';
import bcrypt from 'bcryptjs';
import { pool } from './pool.js';

export async function seed(db = pool) {
  const hash = (p) => bcrypt.hash(p, 10);
  const staff = [
    ['คุณอรวรรณ (เจ้าของร้าน)', '0800000001', 1, 'admin', 'admin1234'],
    ['คุณมานพ', '0800000002', 2, 'manager', 'manager1234'],
    ['ช่างแนน', '0800000003', 3, 'nan', 'staff1234'],
    ['ช่างบอส', '0800000004', 3, 'boss', 'staff1234'],
  ];
  for (const [name, phone, role, username, pw] of staff) {
    const { rows: [s] } = await db.query('INSERT INTO staff (staff_name, phone, role_id) VALUES ($1,$2,$3) RETURNING staff_id', [name, phone, role]);
    await db.query('INSERT INTO staff_credentials (staff_id, username, password_hash) VALUES ($1,$2,$3)', [s.staff_id, username, await hash(pw)]);
  }

  await db.query(`INSERT INTO salon_tables (table_number) VALUES ('T01'),('T02'),('T03'),('T04'),('T05'),('T06')`);

  await db.query(`INSERT INTO service_categories (category_name) VALUES ('ทำสี'),('ยืด'),('ดัด'),('ตัด/สระ'),('ทรีทเม้นท์')`);
  await db.query(`INSERT INTO services (service_name, category_id, price, duration_minutes) VALUES
    ('ทำสีแฟชั่น', 1, 1500, 120),
    ('ยืดผมเคราติน', 2, 2500, 180),
    ('ดัดผมธรรมชาติ', 3, 1800, 150),
    ('ตัดผม + สระไดร์', 4, 350, 45),
    ('ทรีทเม้นท์บำรุง', 5, 600, 30)`);

  await db.query(`INSERT INTO product_categories (category_name) VALUES ('เคมีทำสี'),('เคมียืด/ดัด'),('แชมพู/ครีมนวด'),('ทรีทเม้นท์')`);
  // product_id ตามลำดับ: 1..10
  await db.query(`INSERT INTO products (product_name, category_id, unit, pack_unit, pack_size, price, cost_price, current_stock, min_stock_level) VALUES
    ('ครีมสีผม',            1, 'ml',   'หลอด', 100, 0,   250, 500,  50),
    ('ออกซิเดน 6%',         1, 'ml',   'ขวด', 1000, 0,   180, 2000, 200),
    ('แชมพูสูตรร้าน',       3, 'ml',   'แกลลอน', 5000, 0, 900, 5000, 500),
    ('ทรีทเม้นท์แบบหลอด',   4, 'หลอด', 'กล่อง', 12, 120, 60,  24,   5),
    ('ครีมยืดเคราติน',      2, 'ml',   'กระปุก', 500, 0, 1200, 1000, 100),
    ('ครีมนวดผม',           3, 'ml',   'แกลลอน', 5000, 0, 800, 3000, 300),
    ('น้ำยาโกรกยืด',        2, 'ml',   'ขวด', 1000, 0,   350, 800,  100),
    ('ครีมดัด',             2, 'ml',   'ขวด', 500, 0,    400, 400,  60),
    ('น้ำยาล้างดัด',        2, 'ml',   'ขวด', 1000, 0,   300, 900,  100),
    ('คอนดิชั่นเนอร์',      3, 'ml',   'ขวด', 1000, 0,   280, 30,   50)`);

  await db.query(`INSERT INTO presets (preset_name, service_id, description, created_by) VALUES
    ('Preset A — ทำสีแฟชั่น', 1, 'สูตรทำสีแฟชั่นสำหรับผมปกติ', 1),
    ('Preset B — ยืดเคราติน', 2, 'สูตรยืดเคราตินมาตรฐาน', 1),
    ('Preset C — ดัดธรรมชาติ', 3, 'สูตรดัดผมธรรมชาติทั่วไป', 1),
    ('ทรีทเม้นท์บำรุง', 5, 'ทรีทเม้นท์ 1 หลอด + แชมพู', 1)`);
  await db.query(`INSERT INTO preset_items (preset_id, product_id, quantity_used, unit) VALUES
    (1, 1, 10, 'ml'), (1, 2, 15, 'ml'), (1, 3, 5, 'ml'), (1, 4, 1, 'หลอด'),
    (2, 5, 30, 'ml'), (2, 6, 20, 'ml'), (2, 7, 10, 'ml'),
    (3, 8, 25, 'ml'), (3, 9, 15, 'ml'), (3, 10, 5, 'ml'),
    (4, 4, 1, 'หลอด'), (4, 3, 5, 'ml')`);

  await db.query(`INSERT INTO customers (customer_name, phone, dob, allergies, notes, password_hash, pdpa_consent_at) VALUES
    ('คุณสมหญิง ใจดี', '0812345678', '1990-05-12', 'แพ้ PPD (สีย้อมผมสีเข้ม) — เคยมีผื่นแดงที่หนังศีรษะ', 'ชอบสีน้ำตาลอ่อน', $1, NOW()),
    ('คุณวิภา รักสวย', '0898765432', '1985-11-03', NULL, NULL, $1, NOW()),
    ('คุณกิตติ หล่อเท่', '0861112222', NULL, NULL, 'ลูกค้าประจำ ตัดทุกเดือน', NULL, NULL)`, [await hash('customer1234')]);

  // แพ็กเกจบริการ (Voucher แบบเก่า A/B/C ใน schema.sql ถูกหยุดขายแล้ว)
  await db.query(`INSERT INTO vouchers (voucher_name, service_id, uses, price, validity_months, description) VALUES
    ('แพ็กเกจตัดผม 6 เดือน', 4, 6, 1800, 6, 'ใช้ได้เดือนละ 1 ครั้ง'),
    ('แพ็กเกจทรีทเม้นท์ 5 ครั้ง', 5, 5, 2500, 12, NULL)`);
  await db.query(`INSERT INTO customer_vouchers (customer_id, voucher_id, option_selected, remaining_credit, remaining_treatments, total_uses, service_id, expired_at)
    SELECT c.customer_id, v.voucher_id, 'C', 0, v.uses, v.uses, v.service_id, NOW() + make_interval(months => v.validity_months)
      FROM (VALUES (2, 'แพ็กเกจตัดผม 6 เดือน'), (1, 'แพ็กเกจทรีทเม้นท์ 5 ครั้ง')) AS c(customer_id, voucher_name)
      JOIN vouchers v ON v.voucher_name = c.voucher_name`);

  await db.query(`INSERT INTO promotions (promo_name, discount_type, discount_value, min_spend, start_date, end_date) VALUES
    ('ลด 10% ต้อนรับลูกค้าใหม่', 'PERCENT', 10, 500, NOW() - interval '1 day', NOW() + interval '60 days'),
    ('ลด 200 บาท เมื่อครบ 2,000', 'FIXED', 200, 2000, NOW() - interval '1 day', NOW() + interval '60 days')`);

  await db.query(`INSERT INTO appointments (customer_id, service_id, staff_id, appointment_time, status) VALUES
    (2, 2, 3, CURRENT_DATE + time '18:00', 'CONFIRMED')`);
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  await seed();
  console.log('Seed data inserted. Logins: admin/admin1234, manager/manager1234, nan/staff1234 | customer 0812345678/customer1234');
  await pool.end();
}
