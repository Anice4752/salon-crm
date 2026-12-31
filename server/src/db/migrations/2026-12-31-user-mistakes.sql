-- กันขายแพ็กเกจซ้ำเมื่อเน็ตหลุดแล้วกดใหม่ (docs/USER-MISTAKE-TEST.md U2)
-- เพิ่มคอลัมน์ว่างอย่างเดียว ไม่แตะข้อมูลเดิม รันซ้ำได้ · เว็บรุ่นเก่ายังทำงานได้ · ต้องรันก่อนขึ้นโค้ดใหม่
-- node src/db/apply-migration.js src/db/migrations/2026-12-31-user-mistakes.sql
BEGIN;
ALTER TABLE orders ADD COLUMN IF NOT EXISTS request_id UUID;
CREATE UNIQUE INDEX IF NOT EXISTS uq_orders_request_id ON orders(request_id);
COMMIT;
