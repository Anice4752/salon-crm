// Idempotent scenario data on top of db:demo, used by the browser/API tests.
// Re-runnable: every insert checks for an existing row first, every update sets fixed values.
// Usage: node scripts/seed-scenarios.mjs
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { query, close } from '../lib/db.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const requireFromServer = createRequire(path.resolve(here, '../../server/package.json'));
const bcrypt = requireFromServer('bcryptjs');
const log = (m) => console.log(m);

try {
  // 1. Resigned staff left1 / staff1234 (staff.is_active = false)
  const hash = await bcrypt.hash('staff1234', 10);
  let { rows: [left] } = await query(`SELECT s.staff_id FROM staff s JOIN staff_credentials c USING (staff_id) WHERE c.username='left1'`);
  if (!left) {
    ({ rows: [left] } = await query(
      `INSERT INTO staff (staff_name, phone, role_id, is_active) VALUES ('ช่างลาออก','0800000099',3,FALSE) RETURNING staff_id`));
    await query(`INSERT INTO staff_credentials (staff_id, username, password_hash) VALUES ($1,'left1',$2)`, [left.staff_id, hash]);
    log('left1 created');
  } else {
    await query(`UPDATE staff SET is_active=FALSE WHERE staff_id=$1`, [left.staff_id]);
    await query(`UPDATE staff_credentials SET password_hash=$2 WHERE staff_id=$1`, [left.staff_id, hash]);
    log('left1 already present (reset inactive + password)');
  }

  // 2. Tables: T01-T04 distinct display_name + category_ids, T05-T06 accept all services
  const cats = Object.fromEntries((await query(`SELECT category_name, category_id FROM service_categories`)).rows.map((r) => [r.category_name, r.category_id]));
  const tbl = [
    ['T01', 'เตียงทำสี 1', [cats['ทำสี']]],
    ['T02', 'เก้าอี้ยืด/ดัด', [cats['ยืด'], cats['ดัด']]],
    ['T03', 'โต๊ะตัด/สระ', [cats['ตัด/สระ']]],
    ['T04', 'เตียงทรีทเม้นท์', [cats['ทรีทเม้นท์']]],
    ['T05', null, null],
    ['T06', null, null],
  ];
  for (const [no, name, ids] of tbl) {
    const r = await query(`UPDATE salon_tables SET display_name=$2, category_ids=$3, is_active=TRUE WHERE table_number=$1`, [no, name, ids]);
    if (r.rowCount !== 1) throw new Error(`table ${no} missing`);
  }
  log('tables T01-T06 configured');

  // 3. Products: one at zero stock, every product has a unique barcode
  const { rows: [pc] } = await query(`SELECT category_id FROM product_categories ORDER BY category_id LIMIT 1`);
  const { rows: [zero] } = await query(`SELECT product_id FROM products WHERE product_name='สินค้าหมดสต๊อก (SCN)'`);
  if (!zero) {
    await query(`INSERT INTO products (product_name, category_id, unit, pack_unit, pack_size, price, cost_price, current_stock, min_stock_level)
                 VALUES ('สินค้าหมดสต๊อก (SCN)', $1, 'ชิ้น', 'กล่อง', 12, 199, 90, 0, 5)`, [pc.category_id]);
    log('zero-stock product created');
  } else {
    await query(`UPDATE products SET current_stock=0 WHERE product_id=$1`, [zero.product_id]);
  }
  await query(`UPDATE products SET barcode = '885' || LPAD(product_id::text, 10, '0') WHERE barcode IS NULL`);
  const dup = await query(`SELECT barcode FROM products GROUP BY barcode HAVING count(*)>1`);
  if (dup.rowCount) throw new Error('duplicate barcodes');

  // 4. Package on sale + customer #2 expired and used-up cards
  const { rows: [svc] } = await query(`SELECT service_id FROM services WHERE service_name='ตัดผม + สระไดร์'`);
  let { rows: [pkg] } = await query(`SELECT voucher_id FROM vouchers WHERE voucher_name='แพ็กเกจสระไดร์ 3 ครั้ง (SCN)'`);
  if (!pkg) {
    ({ rows: [pkg] } = await query(
      `INSERT INTO vouchers (voucher_name, price, opt_a_credit, opt_b_product_credit, opt_b_total_value, opt_c_treatments, validity_years,
                             is_active, service_id, uses, validity_months, description)
       VALUES ('แพ็กเกจสระไดร์ 3 ครั้ง (SCN)', 900, 0, 0, 0, 0, 1, TRUE, $1, 3, 6, 'ใช้ได้ 3 ครั้ง ภายใน 6 เดือน') RETURNING voucher_id`, [svc.service_id]));
    log('package created');
  } else {
    await query(`UPDATE vouchers SET is_active=TRUE WHERE voucher_id=$1`, [pkg.voucher_id]);
  }
  const card = async (state, treatments, expiresSql) => {
    const { rows: [ex] } = await query(
      `SELECT customer_voucher_id FROM customer_vouchers WHERE customer_id=2 AND voucher_id=$1 AND remaining_treatments=$2 AND ${state}`, [pkg.voucher_id, treatments]);
    if (ex) return false;
    await query(
      `INSERT INTO customer_vouchers (customer_id, voucher_id, option_selected, remaining_credit, remaining_treatments, total_uses, service_id, expired_at)
       VALUES (2, $1, 'C', 0, $2, 3, $3, ${expiresSql})`, [pkg.voucher_id, treatments, svc.service_id]);
    return true;
  };
  log(`expired card: ${(await card('expired_at < NOW()', 2, `NOW() - interval '30 days'`)) ? 'created' : 'present'}`);
  log(`used-up card: ${(await card('expired_at > NOW()', 0, `NOW() + interval '90 days'`)) ? 'created' : 'present'}`);

  // 5. Supplier + expired promotion
  if (!(await query(`SELECT 1 FROM suppliers WHERE supplier_name='ผู้จำหน่ายทดสอบ (SCN)'`)).rowCount)
    await query(`INSERT INTO suppliers (supplier_name, contact_name, phone) VALUES ('ผู้จำหน่ายทดสอบ (SCN)','คุณทดสอบ','029990000')`);
  if (!(await query(`SELECT 1 FROM promotions WHERE promo_name='โปรหมดอายุ (SCN)'`)).rowCount)
    await query(`INSERT INTO promotions (promo_name, discount_type, discount_value, min_spend, start_date, end_date)
                 VALUES ('โปรหมดอายุ (SCN)','PERCENT',20,0, NOW() - interval '60 days', NOW() - interval '1 day')`);
  log('supplier + expired promotion ensured');
} finally {
  await close();
}
