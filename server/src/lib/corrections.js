// แก้ไขบิล: SQL ส่วนที่บอกความเชื่อมโยงระหว่างบิลเดิม (ถูกถอย) กับบิลที่แก้ — ใช้ในใบเสร็จและหน้า Session
// เวลาใน JSON ส่งเป็น ISO พร้อม +07:00 (คอลัมน์ TIMESTAMP เก็บเวลาไทย)

const receiptNo = (col) => `'R' || lpad(${col}::text, 6, '0')`;

/** บิลที่บิล `alias` แก้ (บิลต้นทางที่ถูกถอย) → { order_id, receipt_no, voided_by_name, voided_at, void_reason, payment_method, promo_id, promo_name } | null */
export const CORRECTS_SQL = (alias) => `(
  SELECT json_build_object('order_id', x.order_id, 'receipt_no', ${receiptNo('x.order_id')},
         'voided_by_name', xs.staff_name, 'voided_at', to_char(x.voided_at, 'YYYY-MM-DD"T"HH24:MI:SS') || '+07:00',
         'void_reason', x.void_reason, 'payment_method', x.payment_method, 'promo_id', xp.promo_id, 'promo_name', xp.promo_name)
    FROM orders x LEFT JOIN staff xs ON xs.staff_id = x.voided_by
    LEFT JOIN LATERAL (SELECT op.promo_id, p.promo_name FROM order_promotions op JOIN promotions p USING (promo_id) WHERE op.order_id = x.order_id LIMIT 1) xp ON TRUE
   WHERE x.order_id = ${alias}.corrects_order_id) AS corrects`;

/** บิลที่มาแก้บิล `alias` → { order_id, receipt_no, status, session_id } | null */
export const CORRECTED_BY_SQL = (alias) => `(
  SELECT json_build_object('order_id', y.order_id, 'receipt_no', ${receiptNo('y.order_id')}, 'status', y.status, 'session_id', y.session_id)
    FROM orders y WHERE y.corrects_order_id = ${alias}.order_id) AS corrected_by`;
