-- จัดการ Voucher จากหน้าแดชบอร์ด: สถานะ "ยังขายอยู่" — เพิ่มอย่างเดียว ไม่ลบข้อมูล รันซ้ำได้
-- node src/db/apply-migration.js src/db/migrations/2026-12-08-voucher-admin.sql
BEGIN;
ALTER TABLE vouchers ADD COLUMN IF NOT EXISTS is_active BOOLEAN NOT NULL DEFAULT TRUE;
COMMIT;
