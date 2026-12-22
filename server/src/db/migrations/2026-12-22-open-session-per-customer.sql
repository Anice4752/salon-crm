-- BUG-09: ลูกค้า 1 คนมี Session เปิดที่โต๊ะได้ครั้งละ 1 โต๊ะ (บิลแก้ไขที่ไม่มีโต๊ะไม่นับ)
-- เพิ่มข้อบังคับอย่างเดียว ไม่ลบข้อมูล รันซ้ำได้ (ตรวจแล้วว่าไม่มี Session เปิดซ้อนอยู่ใน Neon ก่อนสร้าง)
-- node src/db/apply-migration.js src/db/migrations/2026-12-22-open-session-per-customer.sql
BEGIN;
CREATE UNIQUE INDEX IF NOT EXISTS uq_open_session_per_customer ON service_sessions(customer_id)
  WHERE status = 'OPEN' AND customer_id IS NOT NULL AND table_number IS NOT NULL;
COMMIT;
