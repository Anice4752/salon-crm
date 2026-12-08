-- เว็บลูกค้าดีไซน์ใหม่ + จองโต๊ะ + ข้อมูลสุขภาพเป็นฉบับ — เพิ่มอย่างเดียว ไม่ลบข้อมูล รันซ้ำได้
-- node src/db/apply-migration.js src/db/migrations/2026-12-08-redesign.sql
BEGIN;
-- โต๊ะ: ชื่อที่แสดง + หมวดบริการที่รับได้ (NULL = ทุกหมวด)
ALTER TABLE salon_tables ADD COLUMN IF NOT EXISTS display_name TEXT;
ALTER TABLE salon_tables ADD COLUMN IF NOT EXISTS category_ids INT[];
-- นัด: โต๊ะที่จอง + ลูกค้าเลือกเอง (manual) หรือให้ร้านเลือก (auto)
ALTER TABLE appointments ADD COLUMN IF NOT EXISTS table_number VARCHAR(20) REFERENCES salon_tables(table_number);
ALTER TABLE appointments ADD COLUMN IF NOT EXISTS table_mode VARCHAR(10) CHECK (table_mode IN ('manual','auto'));
CREATE INDEX IF NOT EXISTS appointments_table_time ON appointments (table_number, appointment_time);
-- ข้อมูลสุขภาพที่ลูกค้าแจ้ง: เพิ่มฉบับใหม่ทุกครั้ง (ฉบับล่าสุด = ปัจจุบัน) ห้ามแก้/ลบผ่าน API — เก็บเป็นหลักฐาน
CREATE TABLE IF NOT EXISTS customer_health_records (
  record_id    SERIAL PRIMARY KEY,
  customer_id  INT NOT NULL REFERENCES customers(customer_id) ON DELETE CASCADE,
  answers      JSONB NOT NULL,
  alert_text   TEXT,
  consented_at TIMESTAMP NOT NULL DEFAULT NOW(),
  source       VARCHAR(20) NOT NULL CHECK (source IN ('register','account'))
);
CREATE INDEX IF NOT EXISTS customer_health_records_customer ON customer_health_records (customer_id, record_id DESC);
COMMIT;
