-- BUG-06: บัตรแพ็กเกจจำบิลที่ขายมันไว้ เพื่อถอยบิลขายแล้วยกเลิกบัตรได้ (บัตรเก่าเป็น NULL = ไม่ผูก)
-- เพิ่มอย่างเดียว ไม่ลบข้อมูล รันซ้ำได้
-- node src/db/apply-migration.js src/db/migrations/2026-12-22-package-sale-link.sql
BEGIN;
ALTER TABLE customer_vouchers ADD COLUMN IF NOT EXISTS sold_order_id INT REFERENCES orders(order_id);
CREATE INDEX IF NOT EXISTS idx_customer_vouchers_sold_order ON customer_vouchers(sold_order_id) WHERE sold_order_id IS NOT NULL;
COMMIT;
