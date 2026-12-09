-- แก้ไขบิล: บิลใหม่ชี้ไปบิลที่มันแก้ (บิลละ 1 ใบแก้) และ Session ของบิลแก้ไขไม่ผูกโต๊ะ
-- เพิ่ม/ผ่อนข้อบังคับอย่างเดียว ไม่ลบข้อมูล รันซ้ำได้
-- node src/db/apply-migration.js src/db/migrations/2026-12-09-bill-correction.sql
BEGIN;
ALTER TABLE orders ADD COLUMN IF NOT EXISTS corrects_order_id INT REFERENCES orders(order_id);
CREATE UNIQUE INDEX IF NOT EXISTS uq_orders_corrects ON orders(corrects_order_id) WHERE corrects_order_id IS NOT NULL;
ALTER TABLE service_sessions ALTER COLUMN table_number DROP NOT NULL;
COMMIT;
