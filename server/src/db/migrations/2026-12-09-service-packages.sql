-- Voucher แบบแพ็กเกจบริการ (บริการ 1 อย่าง × จำนวนครั้ง, อายุเป็นเดือน, คำอธิบาย) แทนตัวเลือก A/B/C
-- เพิ่มอย่างเดียว ไม่ลบคอลัมน์/ข้อมูล รันซ้ำได้
-- node src/db/apply-migration.js src/db/migrations/2026-12-09-service-packages.sql
BEGIN;
ALTER TABLE vouchers ADD COLUMN IF NOT EXISTS service_id INT REFERENCES services(service_id);
ALTER TABLE vouchers ADD COLUMN IF NOT EXISTS uses INT;
ALTER TABLE vouchers ADD COLUMN IF NOT EXISTS validity_months INT;
ALTER TABLE vouchers ADD COLUMN IF NOT EXISTS description VARCHAR(200);
-- คอลัมน์ของแบบเก่าเป็น NOT NULL: ให้ค่าเริ่มต้น แถวใหม่ไม่ต้องใส่
ALTER TABLE vouchers ALTER COLUMN opt_a_credit SET DEFAULT 0;
ALTER TABLE vouchers ALTER COLUMN opt_b_product_credit SET DEFAULT 0;
ALTER TABLE vouchers ALTER COLUMN opt_b_total_value SET DEFAULT 0;
ALTER TABLE vouchers ALTER COLUMN opt_c_treatments SET DEFAULT 0;
ALTER TABLE vouchers ALTER COLUMN validity_years SET DEFAULT 1;
-- แม่แบบแบบเก่า (ไม่มีบริการ) หยุดขาย — ไม่ลบ
UPDATE vouchers SET is_active = FALSE WHERE service_id IS NULL AND is_active;

-- บัตรของลูกค้า: คัดลอกบริการและจำนวนครั้งตอนขาย (แก้แม่แบบทีหลังไม่กระทบ)
ALTER TABLE customer_vouchers ADD COLUMN IF NOT EXISTS service_id INT REFERENCES services(service_id);
ALTER TABLE customer_vouchers ADD COLUMN IF NOT EXISTS total_uses INT;
COMMIT;
