-- รอบแก้ A1–B12 (31 ธ.ค. 2026): แจ้งเตือนการจอง · หยุดบริการ/สินค้า/โปรโมชัน · รับเงิน/ทอน/แบ่งจ่าย · ต้นทุนตอนใช้จริง
-- เพิ่มอย่างเดียว ไม่ลบข้อมูล รันซ้ำได้ · เว็บรุ่นเก่ายังทำงานได้ตามเดิม
-- node src/db/apply-migration.js src/db/migrations/2026-12-31-fix-all.sql
BEGIN;
CREATE TABLE IF NOT EXISTS notifications (
  notification_id SERIAL PRIMARY KEY,
  audience       VARCHAR(10) NOT NULL CHECK (audience IN ('shop','customer')),
  kind           VARCHAR(30) NOT NULL,
  appointment_id INT REFERENCES appointments(appointment_id) ON DELETE CASCADE,
  customer_id    INT REFERENCES customers(customer_id) ON DELETE CASCADE,
  staff_ids      INT[] NOT NULL DEFAULT '{}',
  data           JSONB NOT NULL DEFAULT '{}',
  read_at        TIMESTAMP,
  created_at     TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_notifications_audience ON notifications(audience, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_notifications_customer ON notifications(customer_id, created_at DESC);
CREATE TABLE IF NOT EXISTS notification_reads (
  notification_id INT REFERENCES notifications(notification_id) ON DELETE CASCADE,
  staff_id        INT REFERENCES staff(staff_id),
  read_at         TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (notification_id, staff_id)
);
ALTER TABLE services   ADD COLUMN IF NOT EXISTS is_active BOOLEAN NOT NULL DEFAULT TRUE;
ALTER TABLE products   ADD COLUMN IF NOT EXISTS is_active BOOLEAN NOT NULL DEFAULT TRUE;
ALTER TABLE promotions ADD COLUMN IF NOT EXISTS is_active BOOLEAN NOT NULL DEFAULT TRUE;
ALTER TABLE orders ADD COLUMN IF NOT EXISTS cash_received NUMERIC(10,2);
CREATE TABLE IF NOT EXISTS order_payments (
  order_id       INT REFERENCES orders(order_id) ON DELETE CASCADE,
  payment_method VARCHAR(30) NOT NULL,
  amount         NUMERIC(10,2) NOT NULL CHECK (amount > 0),
  PRIMARY KEY (order_id, payment_method)
);
ALTER TABLE inventory_logs ADD COLUMN IF NOT EXISTS unit_cost NUMERIC(12,4);
COMMIT;
