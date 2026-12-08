-- เว็บลูกค้า (customer-web): ช่องข้อมูลลูกค้าใหม่, หมายเหตุนัด, นัดหลายบริการ — เพิ่มอย่างเดียว ไม่ลบข้อมูล รันซ้ำได้
-- node src/db/apply-migration.js src/db/migrations/2026-12-08-customer-web.sql
BEGIN;

ALTER TABLE customers ADD COLUMN IF NOT EXISTS email            VARCHAR(255);
ALTER TABLE customers ADD COLUMN IF NOT EXISTS nickname         VARCHAR(50);
ALTER TABLE customers ADD COLUMN IF NOT EXISTS line_id          VARCHAR(100);
ALTER TABLE customers ADD COLUMN IF NOT EXISTS facebook         VARCHAR(200);
ALTER TABLE customers ADD COLUMN IF NOT EXISTS discovery_source VARCHAR(50);
ALTER TABLE customers ADD COLUMN IF NOT EXISTS referrer_name    VARCHAR(100);
ALTER TABLE customers ADD COLUMN IF NOT EXISTS occupation       VARCHAR(100);
ALTER TABLE customers ADD COLUMN IF NOT EXISTS workplace        VARCHAR(200);
ALTER TABLE customers ADD COLUMN IF NOT EXISTS subdistrict      VARCHAR(100);
ALTER TABLE customers ADD COLUMN IF NOT EXISTS district         VARCHAR(100);
ALTER TABLE customers ADD COLUMN IF NOT EXISTS province         VARCHAR(100);
ALTER TABLE customers ADD COLUMN IF NOT EXISTS media_consent    VARCHAR(20);

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'customers_media_consent_check') THEN
    ALTER TABLE customers ADD CONSTRAINT customers_media_consent_check
      CHECK (media_consent IN ('review', 'anonymous', 'none'));
  END IF;
END $$;

CREATE UNIQUE INDEX IF NOT EXISTS customers_email_lower_uniq ON customers (LOWER(email));

ALTER TABLE appointments ADD COLUMN IF NOT EXISTS note TEXT;

CREATE TABLE IF NOT EXISTS appointment_services (
  appointment_id INT REFERENCES appointments(appointment_id) ON DELETE CASCADE,
  service_id     INT REFERENCES services(service_id),
  PRIMARY KEY (appointment_id, service_id)
);

-- นัดเดิมที่มีบริการเดียว → ใส่ลงตารางใหม่ ให้ทุกนัดอ่านจากที่เดียวกัน
INSERT INTO appointment_services (appointment_id, service_id)
SELECT appointment_id, service_id FROM appointments WHERE service_id IS NOT NULL
ON CONFLICT DO NOTHING;

COMMIT;
