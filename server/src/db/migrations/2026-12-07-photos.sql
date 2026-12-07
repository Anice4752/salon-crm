-- เพิ่มตาราง photos ให้ฐานข้อมูลที่มีอยู่แล้ว (ไม่ล้างข้อมูล) — รันซ้ำได้
-- node src/db/apply-migration.js src/db/migrations/2026-12-07-photos.sql
CREATE TABLE IF NOT EXISTS photos (
  photo_id     UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  content_type VARCHAR(50) NOT NULL,
  data         BYTEA NOT NULL,
  byte_size    INT NOT NULL,
  created_at   TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
