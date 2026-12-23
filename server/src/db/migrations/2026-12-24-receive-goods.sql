-- สแกนรับของเข้าร้าน: รับบางส่วนได้ และกดยืนยันซ้ำแล้วสต๊อกไม่ขึ้นสองเท่า
-- เพิ่มอย่างเดียว ไม่ลบข้อมูล รันซ้ำได้
-- node src/db/apply-migration.js src/db/migrations/2026-12-24-receive-goods.sql
BEGIN;
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'purchase_order_details' AND column_name = 'quantity_received') THEN
    ALTER TABLE purchase_order_details ADD COLUMN quantity_received NUMERIC(10,2) NOT NULL DEFAULT 0;
    -- ใบที่รับไปแล้วก่อนมีคอลัมน์นี้ = รับครบ (ระบบเดิมรับได้ทั้งใบเท่านั้น)
    UPDATE purchase_order_details d
       SET quantity_received = d.quantity_ordered * CASE WHEN d.unit_type = 'PACK' THEN COALESCE(p.pack_size, 1) ELSE 1 END
      FROM purchase_orders po, products p
     WHERE po.po_id = d.po_id AND p.product_id = d.product_id AND po.status = 'RECEIVED';
  END IF;
END $$;
CREATE TABLE IF NOT EXISTS stock_receipts (
  receipt_id UUID PRIMARY KEY,
  po_id      INT REFERENCES purchase_orders(po_id),
  staff_id   INT REFERENCES staff(staff_id),
  items      JSONB NOT NULL,
  result     JSONB,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
COMMIT;
