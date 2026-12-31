// ข้อมูลร้านสำหรับเว็บลูกค้า (customer-web) — ไม่ต้องล็อกอิน
// ส่งเฉพาะสิ่งที่ลูกค้าควรเห็น: ไม่มีต้นทุน สต๊อก บาร์โค้ด หรือข้อมูลติดต่อพนักงาน
import { Router } from 'express';
import { pool } from '../db/pool.js';
import { config } from '../config.js';
import { z } from 'zod';
import { ah } from '../lib/errors.js';
import { parse, hhmm } from '../lib/validate.js';
import { lastBookingDay } from '../lib/hours.js';
import { bookingMinutes, busyOnDate } from '../lib/availability.js';
import { tableOptions } from '../lib/tables.js';
import { listStylists } from '../lib/stylists.js';

export const router = Router();

/** บริการที่ถูกจองมากสุดใน 90 วัน (ไม่นับนัดที่ยกเลิก); ไม่ครบ → เติมด้วยบริการ id น้อยสุด */
export async function popularServiceIds(db, limit = 3) {
  const { rows } = await db.query(
    `SELECT x.service_id FROM appointment_services x JOIN appointments a USING (appointment_id)
      JOIN services s ON s.service_id = x.service_id AND s.is_active
      WHERE a.status NOT IN ('CANCELLED','NO_SHOW') AND a.appointment_time >= NOW() - INTERVAL '90 days'
      GROUP BY x.service_id ORDER BY count(*) DESC, x.service_id LIMIT $1`, [limit]);
  const ids = rows.map((r) => r.service_id);
  if (ids.length < limit) {
    const { rows: more } = await db.query(
      'SELECT service_id FROM services WHERE is_active AND NOT (service_id = ANY($1)) ORDER BY service_id LIMIT $2', [ids, limit - ids.length]);
    ids.push(...more.map((r) => r.service_id));
  }
  return ids;
}

export async function buildCatalog(db) {
  // ทีละคำสั่ง: db อาจเป็น client เดียวใน transaction (เทสต์) ซึ่งรันคำสั่งพร้อมกันไม่ได้
  const categories = await db.query(`SELECT DISTINCT c.category_id, c.category_name FROM service_categories c
                JOIN services s USING (category_id) WHERE s.is_active ORDER BY c.category_id`);
  const services = await db.query('SELECT service_id, service_name, category_id, price, duration_minutes FROM services WHERE is_active ORDER BY service_id');
  // แพ็กเกจที่เปิดขาย (แบบเก่า A/B/C ไม่แสดง) + ราคาปกติ = ราคาบริการ × จำนวนครั้ง
  const vouchers = await db.query(`SELECT v.voucher_id, v.voucher_name, v.price, s.service_name, v.uses, v.validity_months, v.description,
                       (s.price * v.uses) AS regular_price
                  FROM vouchers v JOIN services s USING (service_id)
                 WHERE v.is_active AND s.is_active ORDER BY v.price, v.voucher_id`);
  const products = await db.query(`SELECT p.product_id, p.product_name, c.category_name, p.price, p.unit, (p.current_stock > 0) AS in_stock
                FROM products p LEFT JOIN product_categories c USING (category_id)
               WHERE p.price > 0 AND p.is_active ORDER BY c.category_name NULLS LAST, p.product_name`);
  // โปรโมชันที่ใช้ได้วันนี้ (ใช้ที่ร้านตอนชำระเงิน)
  const promotions = await db.query(`SELECT promo_id, promo_name, discount_type, discount_value, min_spend, to_char(end_date, 'YYYY-MM-DD') AS end_date
                FROM promotions WHERE is_active AND NOW() BETWEEN start_date AND end_date ORDER BY end_date, promo_id`);
  const stylists = await listStylists(db);
  const popular = await popularServiceIds(db);
  return {
    shop: { name: config.shopName, hours: config.shopHours, max_booking_date: lastBookingDay() },
    service_categories: categories.rows,
    services: services.rows,
    popular_service_ids: popular,
    vouchers: vouchers.rows,
    products: products.rows,
    promotions: promotions.rows,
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

// โต๊ะที่รับบริการที่เลือก + ว่างหรือไม่ ณ วัน/เวลานั้น (หน้าจองใช้ให้ลูกค้าเลือกโต๊ะ) — ส่งแค่เลขโต๊ะ/ชื่อ/ว่าง ไม่มีข้อมูลนัดหรือลูกค้า
router.get('/tables', ah(async (req, res) => {
  const q = parse(z.object({
    date: z.iso.date(),
    time: hhmm,
    service_ids: z.string().regex(/^\d+(,\d+)*$/, 'กรุณาเลือกบริการ'),
  }), req.query);
  const serviceIds = [...new Set(q.service_ids.split(',').map(Number))].slice(0, 10);
  const minutes = await bookingMinutes(pool, serviceIds);
  res.set('Cache-Control', 'no-store');
  res.json({ tables: await tableOptions(pool, { start: `${q.date} ${q.time}:00`, minutes, serviceIds }) });
}));
