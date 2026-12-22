-- BUG-18: ลบรายการสินค้าใน Preset ที่เคยใช้แล้วได้ — ประวัติการใช้ยาเก็บไว้ แต่ preset_item_id เป็น NULL
-- เปลี่ยน FK เป็น ON DELETE SET NULL (ผ่อนเงื่อนไข ไม่ลบข้อมูล) รันซ้ำได้
-- node src/db/apply-migration.js src/db/migrations/2026-12-22-preset-item-fk.sql
BEGIN;
ALTER TABLE service_chemical_usages DROP CONSTRAINT IF EXISTS service_chemical_usages_preset_item_id_fkey;
ALTER TABLE service_chemical_usages ADD CONSTRAINT service_chemical_usages_preset_item_id_fkey
  FOREIGN KEY (preset_item_id) REFERENCES preset_items(preset_item_id) ON DELETE SET NULL;
COMMIT;
