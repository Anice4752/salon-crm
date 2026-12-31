-- ============================================================
-- Salon CRM & ERP System — Database Schema v2 (implementation)
-- ยึดตาม "schema v2.pdf" ทุกตาราง ส่วนที่เพิ่มเพื่อให้ครบ requirements
-- ทำเครื่องหมาย [EXT] ไว้พร้อมเหตุผล
-- ============================================================

DROP SCHEMA IF EXISTS public CASCADE;
CREATE SCHEMA public;

-- เวลาไทยทั้งระบบ (CURRENT_DATE / รายงานรายวัน) — มีผลกับ connection ใหม่ทั้งหมด
DO $$ BEGIN
  EXECUTE format('ALTER DATABASE %I SET timezone TO %L', current_database(), 'Asia/Bangkok');
END $$;
SET TIME ZONE 'Asia/Bangkok';

-- ---------------- PART 1: MASTER DATA ----------------
CREATE TABLE roles (
  role_id   INT PRIMARY KEY,
  role_name VARCHAR(50) NOT NULL
);
INSERT INTO roles (role_id, role_name) VALUES (1,'admin'),(2,'manager'),(3,'staff');

CREATE TABLE customers (
  customer_id   SERIAL PRIMARY KEY,
  customer_name VARCHAR(100) NOT NULL,
  phone         VARCHAR(20)  NOT NULL UNIQUE,
  dob           DATE,
  password_hash VARCHAR(255),
  allergies     TEXT,
  address       TEXT,                                   -- [EXT] URD ข้อ 4 D1 ระบุที่อยู่
  notes         TEXT,                                   -- [EXT] บันทึกส่วนตัวของลูกค้า (URD 2.1)
  pdpa_consent_at TIMESTAMP,                            -- [EXT] ความยินยอม PDPA (TechStack ข้อ 2)
  created_at    TIMESTAMP DEFAULT CURRENT_TIMESTAMP,    -- [EXT]
  -- [EXT] customer-web (2026-12-08): ช่องจากฟอร์มสมัครสมาชิกของเว็บลูกค้า
  email            VARCHAR(255),
  nickname         VARCHAR(50),
  line_id          VARCHAR(100),
  facebook         VARCHAR(200),
  discovery_source VARCHAR(50),
  referrer_name    VARCHAR(100),
  occupation       VARCHAR(100),
  workplace        VARCHAR(200),
  subdistrict      VARCHAR(100),
  district         VARCHAR(100),
  province         VARCHAR(100),
  media_consent    VARCHAR(20) CONSTRAINT customers_media_consent_check CHECK (media_consent IN ('review', 'anonymous', 'none'))
);
CREATE UNIQUE INDEX customers_email_lower_uniq ON customers (LOWER(email)); -- [EXT] customer-web: ล็อกอินด้วยอีเมล

CREATE TABLE suppliers (
  supplier_id   SERIAL PRIMARY KEY,
  supplier_name VARCHAR(100) NOT NULL,
  contact_name  VARCHAR(100),
  phone         VARCHAR(20),
  address       TEXT
);

CREATE TABLE staff (
  staff_id   SERIAL PRIMARY KEY,
  staff_name VARCHAR(100) NOT NULL,
  phone      VARCHAR(20) UNIQUE,
  role_id    INT REFERENCES roles(role_id),
  is_active  BOOLEAN DEFAULT TRUE,
  line_user_id VARCHAR(64)                              -- [EXT] รับแจ้งเตือน LINE (TechStack ข้อ 9)
);

CREATE TABLE promotions (
  promo_id       SERIAL PRIMARY KEY,
  promo_name     VARCHAR(100) NOT NULL,
  discount_type  VARCHAR(20)  NOT NULL CHECK (discount_type IN ('PERCENT','FIXED')),
  discount_value NUMERIC(10,2) NOT NULL,
  min_spend      NUMERIC(10,2) DEFAULT 0.00,
  start_date     TIMESTAMP NOT NULL,
  end_date       TIMESTAMP NOT NULL
);

CREATE TABLE vouchers (
  voucher_id           SERIAL PRIMARY KEY,
  voucher_name         VARCHAR(100) NOT NULL,
  price                NUMERIC(10,2) NOT NULL,
  opt_a_credit         NUMERIC(10,2) NOT NULL,
  opt_b_product_credit NUMERIC(10,2) NOT NULL,
  opt_b_total_value    NUMERIC(10,2) NOT NULL,
  opt_c_treatments     NUMERIC(5,1)  NOT NULL,
  validity_years       INT NOT NULL,
  is_active            BOOLEAN NOT NULL DEFAULT TRUE   -- [EXT] หยุดขาย = FALSE (บัตรที่ขายแล้วยังใช้ได้)
);
INSERT INTO vouchers (voucher_name, price, opt_a_credit, opt_b_product_credit, opt_b_total_value, opt_c_treatments, validity_years) VALUES
  ('Voucher 3,500',   3500.00,  3675.00,  245.00,  3745.00,  1.0, 1),
  ('Voucher 5,000',   5000.00,  5350.00,  450.00,  5450.00,  1.5, 1),
  ('Voucher 8,000',   8000.00,  8720.00,  800.00,  8800.00,  2.5, 1),
  ('Voucher 10,000', 10000.00, 11000.00, 1200.00, 11200.00,  3.5, 1),
  ('Voucher 15,000', 15000.00, 16800.00, 2250.00, 17250.00,  6.0, 2),
  ('Voucher 20,000', 20000.00, 23000.00, 3400.00, 23400.00,  8.0, 2),
  ('Voucher 25,000', 25000.00, 29250.00, 5000.00, 30000.00, 10.0, 3),
  ('Voucher 30,000', 30000.00, 36000.00, 7500.00, 37500.00, 12.0, 3);

CREATE TABLE service_categories (
  category_id   SERIAL PRIMARY KEY,
  category_name VARCHAR(50) NOT NULL UNIQUE
);

CREATE TABLE services (
  service_id       SERIAL PRIMARY KEY,
  service_name     VARCHAR(100) NOT NULL,
  category_id      INT REFERENCES service_categories(category_id),
  price            NUMERIC(10,2) NOT NULL,
  duration_minutes INT DEFAULT 60
);

CREATE TABLE product_categories (
  category_id   SERIAL PRIMARY KEY,
  category_name VARCHAR(50) NOT NULL UNIQUE
);

CREATE TABLE products (
  product_id      SERIAL PRIMARY KEY,
  barcode         VARCHAR(50) UNIQUE,
  product_name    VARCHAR(100) NOT NULL,
  category_id     INT REFERENCES product_categories(category_id),
  unit            VARCHAR(20) NOT NULL,
  pack_unit       VARCHAR(20),
  pack_size       INT DEFAULT 1,
  price           NUMERIC(10,2) NOT NULL,
  cost_price      NUMERIC(10,2),
  current_stock   NUMERIC(10,2) DEFAULT 0 CHECK (current_stock >= 0),   -- [EXT] CHECK กันติดลบ
  min_stock_level NUMERIC(10,2) DEFAULT 0
);

-- ---------------- PART 1B: PRESET / SERVICE FORMULA ----------------
CREATE TABLE presets (
  preset_id   SERIAL PRIMARY KEY,
  preset_name VARCHAR(100) NOT NULL,
  service_id  INT REFERENCES services(service_id),
  description TEXT,
  is_active   BOOLEAN DEFAULT TRUE,
  created_by  INT REFERENCES staff(staff_id),
  created_at  TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE preset_items (
  preset_item_id SERIAL PRIMARY KEY,
  preset_id      INT REFERENCES presets(preset_id) ON DELETE CASCADE,
  product_id     INT REFERENCES products(product_id),
  quantity_used  NUMERIC(10,2) NOT NULL CHECK (quantity_used > 0),
  unit           VARCHAR(20) NOT NULL
);

-- ---------------- PART 2: TRANSACTIONS & SALES ----------------
CREATE TABLE customer_vouchers (
  customer_voucher_id  SERIAL PRIMARY KEY,
  customer_id          INT REFERENCES customers(customer_id),
  voucher_id           INT REFERENCES vouchers(voucher_id),
  option_selected      VARCHAR(5) NOT NULL CHECK (option_selected IN ('A','B','C')),
  remaining_credit     NUMERIC(10,2) DEFAULT 0.00 CHECK (remaining_credit >= 0),
  remaining_treatments NUMERIC(5,1) DEFAULT 0.0 CHECK (remaining_treatments >= 0),
  purchased_at         TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  expired_at           TIMESTAMP NOT NULL,
  is_active            BOOLEAN DEFAULT TRUE
);

CREATE TABLE appointments (
  appointment_id   SERIAL PRIMARY KEY,
  customer_id      INT REFERENCES customers(customer_id),
  service_id       INT REFERENCES services(service_id),
  staff_id         INT REFERENCES staff(staff_id),
  appointment_time TIMESTAMP NOT NULL,
  status           VARCHAR(20) DEFAULT 'PENDING',  -- PENDING | CONFIRMED | IN_SERVICE | DONE | CANCELLED
  note             TEXT                            -- [EXT] customer-web: หมายเหตุจากลูกค้า
);

-- [EXT] customer-web (2026-12-08): นัดหนึ่งมีได้หลายบริการ; appointments.service_id = บริการแรก (ใช้ตอนเปิดโต๊ะ)
CREATE TABLE appointment_services (
  appointment_id INT REFERENCES appointments(appointment_id) ON DELETE CASCADE,
  service_id     INT REFERENCES services(service_id),
  PRIMARY KEY (appointment_id, service_id)
);

-- [EXT] ตารางโต๊ะ ให้ Admin กำหนดจำนวนโต๊ะ และรองรับสถานะ "จอง" (FR-13)
CREATE TABLE salon_tables (
  table_number VARCHAR(20) PRIMARY KEY,
  is_reserved  BOOLEAN DEFAULT FALSE,
  reserved_note TEXT,
  is_active    BOOLEAN DEFAULT TRUE,
  display_name TEXT,                               -- [EXT] 2026-12-08 redesign: ชื่อที่แสดง เช่น "เตียงแว็กซ์ 1"
  category_ids INT[]                               -- [EXT] 2026-12-08 redesign: หมวดบริการที่รับได้ (NULL = ทุกหมวด)
);

-- [EXT] 2026-12-08 redesign: นัดจองโต๊ะได้ (appointments สร้างก่อน salon_tables จึงเพิ่มคอลัมน์ตรงนี้)
ALTER TABLE appointments ADD COLUMN table_number VARCHAR(20) REFERENCES salon_tables(table_number);
ALTER TABLE appointments ADD COLUMN table_mode VARCHAR(10) CHECK (table_mode IN ('manual','auto'));
CREATE INDEX appointments_table_time ON appointments (table_number, appointment_time);

-- [EXT] 2026-12-08 redesign: ข้อมูลสุขภาพที่ลูกค้าแจ้ง เพิ่มฉบับใหม่ทุกครั้ง (ฉบับล่าสุด = ปัจจุบัน) ห้ามแก้/ลบผ่าน API
CREATE TABLE customer_health_records (
  record_id    SERIAL PRIMARY KEY,
  customer_id  INT NOT NULL REFERENCES customers(customer_id) ON DELETE CASCADE,
  answers      JSONB NOT NULL,
  alert_text   TEXT,
  consented_at TIMESTAMP NOT NULL DEFAULT NOW(),
  source       VARCHAR(20) NOT NULL CHECK (source IN ('register','account'))
);
CREATE INDEX customer_health_records_customer ON customer_health_records (customer_id, record_id DESC);

CREATE TABLE service_sessions (
  session_id   SERIAL PRIMARY KEY,
  table_number VARCHAR(20) NOT NULL REFERENCES salon_tables(table_number),
  customer_id  INT REFERENCES customers(customer_id),
  staff_id     INT REFERENCES staff(staff_id),
  order_id     INT,
  appointment_id INT REFERENCES appointments(appointment_id),   -- [EXT] ผูกกับคิวที่จองไว้
  status       VARCHAR(20) DEFAULT 'OPEN',   -- OPEN | COMPLETED | CANCELLED
  opened_at    TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  closed_at    TIMESTAMP
);
-- [EXT] โต๊ะหนึ่งเปิด Session ได้ครั้งละ 1 รายการ
CREATE UNIQUE INDEX uq_open_session_per_table ON service_sessions(table_number) WHERE status = 'OPEN';

CREATE TABLE orders (
  order_id        SERIAL PRIMARY KEY,
  customer_id     INT REFERENCES customers(customer_id),
  session_id      INT REFERENCES service_sessions(session_id),
  total_amount    NUMERIC(10,2) NOT NULL,
  discount_amount NUMERIC(10,2) DEFAULT 0.00,
  net_amount      NUMERIC(10,2) NOT NULL,
  payment_method  VARCHAR(30),   -- CASH | TRANSFER | PROMPTPAY | VOUCHER
  status          VARCHAR(20) DEFAULT 'PENDING',  -- PENDING | IN_SERVICE | COMPLETED | CANCELLED | VOIDED
  voided_at       TIMESTAMP,
  voided_by       INT REFERENCES staff(staff_id),
  void_reason     TEXT,
  customer_voucher_id INT REFERENCES customer_vouchers(customer_voucher_id),  -- [EXT] FR-17 trace การหัก Voucher
  voucher_amount  NUMERIC(10,2) DEFAULT 0.00,                                 -- [EXT]
  voucher_treatments NUMERIC(5,1) DEFAULT 0.0,                                -- [EXT]
  paid_confirmed_by INT REFERENCES staff(staff_id),                           -- [EXT] ใครยืนยันรับเงิน
  order_date      TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

ALTER TABLE service_sessions
  ADD CONSTRAINT fk_session_order FOREIGN KEY (order_id) REFERENCES orders(order_id);

CREATE TABLE order_details (
  order_detail_id SERIAL PRIMARY KEY,
  order_id   INT REFERENCES orders(order_id) ON DELETE CASCADE,
  item_type  VARCHAR(20) NOT NULL,  -- SERVICE | PRODUCT
  service_id INT REFERENCES services(service_id),
  product_id INT REFERENCES products(product_id),
  preset_id  INT REFERENCES presets(preset_id),
  quantity   INT DEFAULT 1,
  unit_price NUMERIC(10,2) NOT NULL,
  subtotal   NUMERIC(10,2) NOT NULL,
  staff_id   INT REFERENCES staff(staff_id)
);

CREATE TABLE order_promotions (
  order_promo_id  SERIAL PRIMARY KEY,
  order_id        INT REFERENCES orders(order_id) ON DELETE CASCADE,
  promo_id        INT REFERENCES promotions(promo_id),
  discount_amount NUMERIC(10,2) NOT NULL
);

-- ---------------- PART 3: PROCUREMENT & LOGS ----------------
CREATE TABLE purchase_orders (
  po_id         SERIAL PRIMARY KEY,
  po_number     VARCHAR(50) UNIQUE NOT NULL,
  supplier_id   INT REFERENCES suppliers(supplier_id),
  total_cost    NUMERIC(10,2) DEFAULT 0.00,
  status        VARCHAR(20) DEFAULT 'ORDERED',  -- ORDERED | PARTIAL (รับบางส่วน) | RECEIVED | CANCELLED
  created_by    INT REFERENCES staff(staff_id),
  ordered_date  TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  received_date TIMESTAMP
);

CREATE TABLE purchase_order_details (
  po_detail_id     SERIAL PRIMARY KEY,
  po_id            INT REFERENCES purchase_orders(po_id) ON DELETE CASCADE,
  product_id       INT REFERENCES products(product_id),
  unit_type        VARCHAR(10) DEFAULT 'BASE',  -- PACK | BASE
  quantity_ordered INT NOT NULL,
  unit_cost        NUMERIC(10,2) NOT NULL,
  subtotal         NUMERIC(10,2) NOT NULL,
  quantity_received NUMERIC(10,2) NOT NULL DEFAULT 0   -- [EXT] รับแล้วเท่าไร เป็นหน่วยย่อยเสมอ (ml/ชิ้น)
);

-- [EXT] หนึ่งแถวต่อการกดยืนยันรับของหนึ่งครั้ง: กดซ้ำ/เน็ตหลุดแล้วลองใหม่ สต๊อกไม่ขึ้นซ้ำ
CREATE TABLE stock_receipts (
  receipt_id UUID PRIMARY KEY,
  po_id      INT REFERENCES purchase_orders(po_id),
  staff_id   INT REFERENCES staff(staff_id),
  items      JSONB NOT NULL,
  result     JSONB,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- ---------------- PART 4: SERVICE HISTORY ----------------
-- [EXT] รูป Before/After เก็บในฐานข้อมูล ไม่หายเมื่อ deploy ใหม่ (ดิสก์ของ Render ถูกล้างทุกครั้ง)
-- ใช้ UUID สุ่มเป็นรหัส เพราะลิงก์รูปเปิดได้โดยไม่ต้องส่ง token (แท็ก <img> ส่ง header ไม่ได้)
CREATE TABLE photos (
  photo_id     UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  content_type VARCHAR(50) NOT NULL,
  data         BYTEA NOT NULL,
  byte_size    INT NOT NULL,
  created_at   TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE service_history (
  history_id       SERIAL PRIMARY KEY,
  customer_id      INT REFERENCES customers(customer_id),
  order_detail_id  INT REFERENCES order_details(order_detail_id),
  staff_id         INT REFERENCES staff(staff_id),
  preset_id        INT REFERENCES presets(preset_id),
  session_id       INT REFERENCES service_sessions(session_id),   -- [EXT] P5 เขียน D2
  formula_notes    TEXT NOT NULL,
  hair_condition   TEXT,
  before_photo_url VARCHAR(255),
  after_photo_url  VARCHAR(255),
  created_at       TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE inventory_logs (
  log_id           SERIAL PRIMARY KEY,
  product_id       INT REFERENCES products(product_id),
  transaction_type VARCHAR(20) NOT NULL,   -- USAGE | DAMAGE | ADJUST | PURCHASE | RETURN
  quantity         NUMERIC(10,2) NOT NULL, -- บวก = เพิ่ม, ลบ = ลด
  stock_after      NUMERIC(10,2),                                  -- [EXT] ยอดหลังทำรายการ
  order_id         INT REFERENCES orders(order_id),
  history_id       INT REFERENCES service_history(history_id),
  po_id            INT REFERENCES purchase_orders(po_id),
  preset_id        INT REFERENCES presets(preset_id),             -- [EXT] FR-04 ต้องบันทึก Preset
  session_id       INT REFERENCES service_sessions(session_id),   -- [EXT] FR-04 ต้องบันทึก Session ID
  note             TEXT,
  created_by       INT REFERENCES staff(staff_id),
  created_at       TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE service_chemical_usages (
  usage_id       SERIAL PRIMARY KEY,
  history_id     INT REFERENCES service_history(history_id) ON DELETE CASCADE,
  product_id     INT REFERENCES products(product_id),
  preset_item_id INT REFERENCES preset_items(preset_item_id),
  quantity_used  NUMERIC(10,2) NOT NULL,
  unit           VARCHAR(20) NOT NULL
);

-- [EXT] การแจ้งเตือนสต๊อกในระบบ (FR-05, TechStack ข้อ 9: in-app เป็นช่องทางหลักคู่ LINE)
CREATE TABLE stock_alerts (
  alert_id    SERIAL PRIMARY KEY,
  product_id  INT REFERENCES products(product_id),
  level       VARCHAR(10) NOT NULL,     -- WARNING | CRITICAL
  stock_at    NUMERIC(10,2) NOT NULL,
  threshold   NUMERIC(10,2) NOT NULL,
  is_read     BOOLEAN DEFAULT FALSE,
  line_sent   BOOLEAN DEFAULT FALSE,
  created_at  TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- ---------------- PART 5: STAFF LOGIN & AUDIT ----------------
CREATE TABLE staff_credentials (
  credential_id SERIAL PRIMARY KEY,
  staff_id      INT REFERENCES staff(staff_id) ON DELETE CASCADE UNIQUE,
  username      VARCHAR(50) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  last_login    TIMESTAMP,
  is_locked     BOOLEAN DEFAULT FALSE,
  failed_attempts INT DEFAULT 0                          -- [EXT] ล็อกบัญชีเมื่อใส่ผิดเกินกำหนด
);

-- [EXT] Refresh token เพื่อยกเลิกสิทธิ์ได้ (TechStack ข้อ 4)
CREATE TABLE refresh_tokens (
  token_id    SERIAL PRIMARY KEY,
  token_hash  VARCHAR(128) NOT NULL UNIQUE,
  staff_id    INT REFERENCES staff(staff_id) ON DELETE CASCADE,
  customer_id INT REFERENCES customers(customer_id) ON DELETE CASCADE,
  expires_at  TIMESTAMP NOT NULL,
  revoked_at  TIMESTAMP
);

CREATE TABLE audit_logs (
  audit_id    SERIAL PRIMARY KEY,
  staff_id    INT REFERENCES staff(staff_id),
  action      VARCHAR(100) NOT NULL,
  target_type VARCHAR(50),
  target_id   INT,
  old_value   JSONB,
  new_value   JSONB,
  ip_address  VARCHAR(45),
  acted_at    TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- [EXT] NFR: Log การตัดสต๊อกและ Audit ต้องแก้ไขไม่ได้ (Immutable)
CREATE OR REPLACE FUNCTION forbid_mutation() RETURNS trigger AS $$
BEGIN
  RAISE EXCEPTION '% is immutable (append-only)', TG_TABLE_NAME;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_inventory_logs_immutable BEFORE UPDATE OR DELETE ON inventory_logs
  FOR EACH ROW EXECUTE FUNCTION forbid_mutation();
CREATE TRIGGER trg_audit_logs_immutable BEFORE UPDATE OR DELETE ON audit_logs
  FOR EACH ROW EXECUTE FUNCTION forbid_mutation();

-- ---------------- INDEXES ----------------
CREATE INDEX idx_customers_phone       ON customers(phone);
CREATE INDEX idx_products_stock        ON products(current_stock);
CREATE INDEX idx_products_minstock     ON products(min_stock_level);
CREATE INDEX idx_preset_items_preset   ON preset_items(preset_id);
CREATE INDEX idx_inv_logs_product      ON inventory_logs(product_id);
CREATE INDEX idx_inv_logs_type         ON inventory_logs(transaction_type);
CREATE INDEX idx_inv_logs_created      ON inventory_logs(created_at);
CREATE INDEX idx_svc_history_customer  ON service_history(customer_id);
CREATE INDEX idx_chem_usage_history    ON service_chemical_usages(history_id);
CREATE INDEX idx_sessions_status       ON service_sessions(status);
CREATE INDEX idx_sessions_table        ON service_sessions(table_number);
CREATE INDEX idx_audit_staff           ON audit_logs(staff_id);
CREATE INDEX idx_audit_action          ON audit_logs(action);

-- [EXT] 2026-12-09 แพ็กเกจบริการ (แทน Voucher A/B/C) — ตรงกับ migrations/2026-12-09-service-packages.sql
ALTER TABLE vouchers ADD COLUMN service_id INT REFERENCES services(service_id);
ALTER TABLE vouchers ADD COLUMN uses INT;
ALTER TABLE vouchers ADD COLUMN validity_months INT;
ALTER TABLE vouchers ADD COLUMN description VARCHAR(200);
ALTER TABLE vouchers ALTER COLUMN opt_a_credit SET DEFAULT 0;
ALTER TABLE vouchers ALTER COLUMN opt_b_product_credit SET DEFAULT 0;
ALTER TABLE vouchers ALTER COLUMN opt_b_total_value SET DEFAULT 0;
ALTER TABLE vouchers ALTER COLUMN opt_c_treatments SET DEFAULT 0;
ALTER TABLE vouchers ALTER COLUMN validity_years SET DEFAULT 1;
ALTER TABLE customer_vouchers ADD COLUMN service_id INT REFERENCES services(service_id);
ALTER TABLE customer_vouchers ADD COLUMN total_uses INT;
UPDATE vouchers SET is_active = FALSE WHERE service_id IS NULL AND is_active;

-- [EXT] 2026-12-09 แก้ไขบิล — ตรงกับ migrations/2026-12-09-bill-correction.sql
ALTER TABLE orders ADD COLUMN corrects_order_id INT REFERENCES orders(order_id);
CREATE UNIQUE INDEX uq_orders_corrects ON orders(corrects_order_id) WHERE corrects_order_id IS NOT NULL;
ALTER TABLE service_sessions ALTER COLUMN table_number DROP NOT NULL;

-- [EXT] 2026-12-22 BUG-06 บัตรแพ็กเกจผูกกับบิลที่ขาย — ตรงกับ migrations/2026-12-22-package-sale-link.sql
ALTER TABLE customer_vouchers ADD COLUMN sold_order_id INT REFERENCES orders(order_id);
CREATE INDEX idx_customer_vouchers_sold_order ON customer_vouchers(sold_order_id) WHERE sold_order_id IS NOT NULL;

-- [EXT] 2026-12-22 BUG-18 ลบรายการใน Preset ที่เคยใช้ได้ — ตรงกับ migrations/2026-12-22-preset-item-fk.sql
ALTER TABLE service_chemical_usages DROP CONSTRAINT IF EXISTS service_chemical_usages_preset_item_id_fkey;
ALTER TABLE service_chemical_usages ADD CONSTRAINT service_chemical_usages_preset_item_id_fkey
  FOREIGN KEY (preset_item_id) REFERENCES preset_items(preset_item_id) ON DELETE SET NULL;

-- [EXT] 2026-12-22 BUG-09 ลูกค้า 1 คนเปิดโต๊ะได้ครั้งละ 1 โต๊ะ — ตรงกับ migrations/2026-12-22-open-session-per-customer.sql
CREATE UNIQUE INDEX uq_open_session_per_customer ON service_sessions(customer_id)
  WHERE status = 'OPEN' AND customer_id IS NOT NULL AND table_number IS NOT NULL;

-- [EXT] 2026-12-31 รอบแก้ A1–B12 — ตรงกับ migrations/2026-12-31-fix-all.sql
-- แจ้งเตือนการจอง: shop = ลูกค้าจอง/เลื่อน/ยกเลิกเอง (staff_ids ว่าง = ทุกคนเห็น), customer = ร้านยืนยัน/แก้/ยกเลิก
CREATE TABLE notifications (
  notification_id SERIAL PRIMARY KEY,
  audience       VARCHAR(10) NOT NULL CHECK (audience IN ('shop','customer')),
  kind           VARCHAR(30) NOT NULL,
  appointment_id INT REFERENCES appointments(appointment_id) ON DELETE CASCADE,
  customer_id    INT REFERENCES customers(customer_id) ON DELETE CASCADE,
  staff_ids      INT[] NOT NULL DEFAULT '{}',
  data           JSONB NOT NULL DEFAULT '{}',
  read_at        TIMESTAMP,                        -- ลูกค้าอ่านแล้ว (ฝั่งร้านอ่านแยกคนใน notification_reads)
  created_at     TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX idx_notifications_audience ON notifications(audience, created_at DESC);
CREATE INDEX idx_notifications_customer ON notifications(customer_id, created_at DESC);
CREATE TABLE notification_reads (
  notification_id INT REFERENCES notifications(notification_id) ON DELETE CASCADE,
  staff_id        INT REFERENCES staff(staff_id),
  read_at         TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (notification_id, staff_id)
);
ALTER TABLE services   ADD COLUMN is_active BOOLEAN NOT NULL DEFAULT TRUE;   -- FALSE = เลิกทำ/เลิกขาย/หยุดโปรฯ (ประวัติเดิมยังอยู่)
ALTER TABLE products   ADD COLUMN is_active BOOLEAN NOT NULL DEFAULT TRUE;
ALTER TABLE promotions ADD COLUMN is_active BOOLEAN NOT NULL DEFAULT TRUE;
ALTER TABLE orders ADD COLUMN request_id UUID UNIQUE;                               -- เลขกันขายซ้ำที่หน้าจอสร้าง (ขายแพ็กเกจ)
ALTER TABLE orders ADD COLUMN cash_received NUMERIC(10,2);                   -- เงินสดที่รับมา (ทอน = รับมา − ส่วนที่จ่ายเงินสด)
-- บิลที่จ่ายสองวิธี (orders.payment_method = 'SPLIT') แต่ละวิธีเท่าไร
CREATE TABLE order_payments (
  order_id       INT REFERENCES orders(order_id) ON DELETE CASCADE,
  payment_method VARCHAR(30) NOT NULL,
  amount         NUMERIC(10,2) NOT NULL CHECK (amount > 0),
  PRIMARY KEY (order_id, payment_method)
);
ALTER TABLE inventory_logs ADD COLUMN unit_cost NUMERIC(12,4);               -- ทุนต่อหน่วยย่อย ณ ตอนที่ของขยับ (รายงานกำไร)
