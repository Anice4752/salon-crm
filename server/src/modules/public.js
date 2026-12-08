// ข้อมูลร้านสำหรับเว็บลูกค้า (customer-web) — ไม่ต้องล็อกอิน
// ส่งเฉพาะสิ่งที่ลูกค้าควรเห็น: ไม่มีต้นทุน สต๊อก บาร์โค้ด หรือข้อมูลติดต่อพนักงาน
import { Router } from 'express';
import { pool } from '../db/pool.js';
import { config } from '../config.js';
import { z } from 'zod';
import { ah } from '../lib/errors.js';
import { parse } from '../lib/validate.js';
import { busyOnDate } from '../lib/availability.js';
import { listStylists } from '../lib/stylists.js';

export const router = Router();

/** บริการที่ถูกจองมากสุดใน 90 วัน (ไม่นับนัดที่ยกเลิก); ไม่ครบ → เติมด้วยบริการ id น้อยสุด */
export async function popularServiceIds(db, limit = 3) {
  const { rows } = await db.query(
    `SELECT x.service_id FROM appointment_services x JOIN appointments a USING (appointment_id)
      WHERE a.status <> 'CANCELLED' AND a.appointment_time >= NOW() - INTERVAL '90 days'
      GROUP BY x.service_id ORDER BY count(*) DESC, x.service_id LIMIT $1`, [limit]);
  const ids = rows.map((r) => r.service_id);
  if (ids.length < limit) {
    const { rows: more } = await db.query(
      'SELECT service_id FROM services WHERE NOT (service_id = ANY($1)) ORDER BY service_id LIMIT $2', [ids, limit - ids.length]);
    ids.push(...more.map((r) => r.service_id));
  }
  return ids;
}

export async function buildCatalog(db) {
  // ทีละคำสั่ง: db อาจเป็น client เดียวใน transaction (เทสต์) ซึ่งรันคำสั่งพร้อมกันไม่ได้
  const categories = await db.query(`SELECT DISTINCT c.category_id, c.category_name FROM service_categories c
                JOIN services s USING (category_id) ORDER BY c.category_id`);
  const services = await db.query('SELECT service_id, service_name, category_id, price, duration_minutes FROM services ORDER BY service_id');
  const vouchers = await db.query(`SELECT voucher_id, voucher_name, price, opt_a_credit, opt_b_product_credit, opt_b_total_value, opt_c_treatments, validity_years
                FROM vouchers WHERE is_active ORDER BY price, voucher_id`);
  const products = await db.query(`SELECT p.product_id, p.product_name, c.category_name, p.price, p.unit
                FROM products p LEFT JOIN product_categories c USING (category_id)
               WHERE p.price > 0 ORDER BY c.category_name NULLS LAST, p.product_name`);
  const stylists = await listStylists(db);
  const popular = await popularServiceIds(db);
  return {
    shop: { name: config.shopName, open: config.shopOpen, close: config.shopClose },
    service_categories: categories.rows,
    services: services.rows,
    popular_service_ids: popular,
    vouchers: vouchers.rows,
    products: products.rows,
    stylists,
  };
}

router.get('/catalog', ah(async (_req, res) => {
  res.set('Cache-Control', 'public, max-age=60');
  res.json(await buildCatalog(pool));
}));

// ช่วงเวลาที่ช่างไม่ว่างของวันหนึ่ง (หน้าจองใช้ปิดเวลาที่จองไม่ได้) — ไม่มีชื่อ/เบอร์ลูกค้า
router.get('/availability', ah(async (req, res) => {
  const { date } = parse(z.object({ date: z.iso.date() }), req.query);
  res.set('Cache-Control', 'no-store');
  res.json({ date, busy: await busyOnDate(pool, date) });
}));
