# Salon CRM & ERP System

ระบบบริหารจัดการร้านทำผมแบบครบวงจร เน้น **ตัดสต๊อกอัตโนมัติตามปริมาณจริง (ml / g / หลอด)** เมื่อช่างเลือก Preset
มีทั้ง **เว็บแอป** (สำหรับ PC/Tablet หน้าร้านและงานบริหาร) และ **แอปมือถือ** (สำหรับช่างที่โต๊ะ และลูกค้า) ใช้ Backend ตัวเดียวกัน

| ส่วน | เทคโนโลยี (ตาม TechStack_Detailed) | โฟลเดอร์ |
|---|---|---|
| Frontend เว็บ | React (Vite) + Tailwind CSS + React Router | `web/` |
| เว็บลูกค้า (ดีไซน์ MY88) | HTML/CSS/JS ล้วน ไม่มี build — สมัคร/ล็อกอิน/จองคิว/บัญชี ข้อมูลจากระบบจริง | `customer-web/` |
| แอปมือถือ | React Native (Expo SDK 58 + Expo Router) | `mobile/` |
| Backend | Node.js + Express, REST (JSON) + Polling | `server/` |
| Auth | JWT (access 15 นาที + refresh token ในตาราง) + bcrypt + Role middleware | `server/src/middleware/auth.js` |
| DB | PostgreSQL ผ่าน `pg` (Transaction + `SELECT … FOR UPDATE`) | `server/src/db/schema.sql` |
| รูป Before/After | เก็บในฐานข้อมูล (ตาราง `photos`, ไม่หายเมื่อ deploy ใหม่) | `server/src/lib/photos.js` |
| ชำระเงิน | PromptPay QR (`promptpay-qr`) + เงินสด/โอน | `server/src/lib/promptpay.js` |
| แจ้งเตือน | ในระบบ (กระดิ่ง) + LINE Messaging API | `server/src/lib/line.js` |
| Deploy | Vercel (web) + Render (server) + Neon (DB) | ดูหัวข้อ Deploy |

---

## เริ่มใช้งานบนเครื่อง (Local)

ต้องมี **Node.js 20+** และ **PostgreSQL 14+**

```bash
npm run install:all                 # ติดตั้งทั้ง server / web / mobile

# 1) Backend
cp server/.env.example server/.env  # แก้ DATABASE_URL ให้ชี้ฐานข้อมูลของคุณ
createdb salon                      # หรือสร้างฐานข้อมูลผ่าน pgAdmin
npm run db:reset                    # สร้างตาราง + ข้อมูลตัวอย่าง (ล้างข้อมูลเดิมทั้งหมด!)
npm run dev:server                  # http://localhost:4000

# 2) เว็บ (อีกหน้าต่าง)
npm run dev:web                     # http://localhost:5173

# 3) มือถือ (อีกหน้าต่าง)
cp mobile/.env.example mobile/.env  # ใส่ IP เครื่องที่รัน server เช่น http://192.168.1.10:4000
npm run dev:mobile                  # สแกน QR ด้วยแอป Expo Go บนมือถือ (มือถือกับคอมต้องอยู่ Wi-Fi เดียวกัน)

# 4) เว็บลูกค้า (อีกหน้าต่าง)
npm run dev:customer                # http://localhost:5174 (ต้องมี http://localhost:5174 ใน CORS_ORIGINS ของ server/.env)
```

> มือถือเรียก `localhost` ของคอมไม่ได้ ต้องใส่ IP ของคอมใน `EXPO_PUBLIC_API_URL`
> และเพิ่ม origin ของ Expo web (ถ้าใช้) ใน `CORS_ORIGINS` ของ server

### ข้อมูลจำลองสำหรับทดสอบ (Demo data)

```bash
npm --prefix server run db:demo     # ล้างข้อมูลเดิม แล้วสร้างข้อมูล 30 วันย้อนหลัง (~5 วินาที)
# หรือโหลดไฟล์ SQL สำเร็จรูป (วันที่จะเป็นช่วงที่สร้างไฟล์)
psql -d salon -f server/src/db/demo-data.sql
```

ได้ลูกค้า 63 คน (บางคนมีประวัติแพ้), บิล ~134 ใบ (ถอยบิล 3 ใบ), ยอดขาย ~179,000 บาท, Log การเบิก ~500 รายการ,
ช่าง 4 คน + Manager, Voucher 12 ใบ (มีใบหมดอายุ), PO รับแล้ว/รอรับ, นัด 41 นัด,
วันนี้มีโต๊ะกำลังบริการ 3 โต๊ะ จอง 1 โต๊ะ และสินค้าต่ำกว่าเกณฑ์ 7 รายการ (หมด 1 รายการ)
บัญชีช่างเพิ่ม: `fon` / `em` รหัส `staff1234`

### บัญชีทดสอบ (จาก `npm run db:reset`)

| บทบาท | ชื่อผู้ใช้ | รหัสผ่าน |
|---|---|---|
| Admin (เจ้าของร้าน) | `admin` | `admin1234` |
| Manager | `manager` | `manager1234` |
| Staff (ช่าง) | `nan` / `boss` | `staff1234` |
| ลูกค้า (มีประวัติแพ้ PPD) | เบอร์ `0812345678` | `customer1234` |
| ลูกค้า (มี Voucher 5,000) | เบอร์ `0898765432` | `customer1234` |

**เปลี่ยนรหัสผ่านทั้งหมดก่อนใช้งานจริง**

### รันเทสต์

```bash
createdb salon_test
TEST_DATABASE_URL=postgres://postgres@localhost:5432/salon_test npm test
```

เทสต์ 11 ข้อครอบคลุม: ตัดสต๊อกตามสูตร, บล็อกเมื่อสต๊อกไม่พอแบบไม่ตัดครึ่งทาง, แจ้งเตือน Threshold ไม่ซ้ำ,
ช่างกดพร้อมกัน (race condition), Log แก้ไขไม่ได้, สิทธิ์ตาม Role, เช็คบิล + Voucher + ถอยบิล, Package, PromptPay QR,
ลงทะเบียน PDPA, ล็อกบัญชีเมื่อใส่รหัสผิด, คืนสต๊อกเมื่อยกเลิกรายการ

---

## โครงสร้าง Backend (5 โมดูลตามแผนภาพ)

```
server/src/
  modules/
    booking.js        Booking — โต๊ะ, Session, คิวนัด (FR-13..15)
    pos.js            POS — ใบเสร็จ, Voucher/Package, โปรโมชัน, ชำระเงิน, ถอยบิล (FR-16..18)
    customers.js      Chem Safety/CRM — ลูกค้า, ประวัติแพ้, ประวัติทำผม+รูป (FR-09..12)
    stock.js          Stock — สินค้า, Preset, ปรับสต๊อก, แจ้งเตือน, รายงาน, PO (FR-01..08)
    stock.service.js  ⭐ ตัดสต๊อกอัตโนมัติ P4.1–P4.5 (Transaction เดียว)
    admin.js          Audit/Admin — พนักงาน, บริการ, โต๊ะ, Dashboard, Audit log
    auth.js           เข้าสู่ระบบพนักงาน/ลูกค้า, ลงทะเบียน QR, refresh token
  db/schema.sql       Schema v2 + ส่วนเพิ่ม (ทำเครื่องหมาย [EXT] พร้อมเหตุผล)
```

รูปแบบ error เดียวกันทุก endpoint: `{ "error": { "code", "message", "details" } }`

### สิ่งที่เพิ่มจาก Schema v2 (ทำเครื่องหมาย `[EXT]` ใน schema.sql)
- `salon_tables` — กำหนดโต๊ะและสถานะ "จอง" (FR-13)
- `inventory_logs.preset_id / session_id / stock_after` — FR-04 ต้องบันทึก Preset และ Session ID
- `stock_alerts` — แจ้งเตือนในระบบ และกันแจ้งซ้ำ
- `refresh_tokens`, `staff_credentials.failed_attempts` — ยกเลิกสิทธิ์ได้ทันที / ล็อกบัญชี
- `customers.address / notes / pdpa_consent_at` — URD ข้อ 4 และ PDPA
- `orders.customer_voucher_id / voucher_amount / paid_confirmed_by` — trace การหัก Voucher และผู้ยืนยันรับเงิน
- Trigger ห้าม UPDATE/DELETE บน `inventory_logs` และ `audit_logs` (NFR: Immutable)
- `CHECK (current_stock >= 0)` และ unique index กันเปิด 2 Session บนโต๊ะเดียว

### ข้อตีความที่ใช้ (แก้ได้ถ้าไม่ตรงกับที่ต้องการ)
- **Voucher ตัวเลือก A** = เครดิตบริการ `opt_a_credit`, **B** = เครดิตรวม `opt_b_total_value`, **C** = Package จำนวนครั้ง (ใช้ 1 ครั้ง = ฟรีบริการที่แพงที่สุดในบิล)
- **การลดสต๊อกด้วยมือ** (ของเสีย/ปรับยอด) ต้องเป็น Manager ขึ้นไป ส่วนรับของเข้าพนักงานทำได้
- **ถอยบิล** ไม่คืนสต๊อกเคมี (เพราะใช้ไปแล้วจริง) แต่คืนเครดิต Voucher; ถ้าเลือก Preset ผิดระหว่างบริการ ให้ Manager กด "ยกเลิก" รายการนั้นเพื่อคืนสต๊อก
- **แจ้งเตือน Critical (สต๊อกหมด)** เห็นเฉพาะ Admin ตาม URD 5.3, Warning เห็นทุกคน
- **ค่าคอมมิชชัน** = `COMMISSION_RATE` (ค่าเริ่มต้น 10%) ของค่าบริการที่ช่างทำ

---

## ตาราง Requirement → ที่อยู่ในระบบ

| FR | ฟังก์ชัน | เว็บ | มือถือ | API |
|---|---|---|---|---|
| FR-01 | เพิ่มสินค้า + หน่วย + Threshold | ผู้ดูแลระบบ › สินค้า | – | `POST /api/products` |
| FR-02 | สร้าง Preset | ผู้ดูแลระบบ › Preset | – | `POST /api/presets` |
| FR-03 | ตัดสต๊อกอัตโนมัติ | Session › เลือก Preset | Session › เลือก Preset | `POST /api/sessions/:id/presets` |
| FR-04 | Log การเบิก | บริหาร › Log การเบิก | – | `GET /api/inventory-logs` |
| FR-05 | แจ้งเตือนสต๊อกน้อย | 🔔 + LINE | แท็บแจ้งเตือน | `GET /api/alerts` |
| FR-06 | บล็อกเมื่อสต๊อกหมด | ปุ่ม Preset ถูกปิด + error | เหมือนกัน | 409 `INSUFFICIENT_STOCK` |
| FR-07 | รายงานการใช้สินค้า | บริหาร › รายงาน | – | `GET /api/reports/usage` |
| FR-08 | ปรับสต๊อกด้วยมือ | สต๊อกสินค้า › รับเข้า/ปรับ | – | `POST /api/products/:id/adjust` |
| FR-09 | ลงทะเบียนผ่าน QR | `/register` + หน้า QR | หน้าลงทะเบียน | `POST /api/auth/customer/register` |
| FR-10 | ค้นหาเบอร์ + เตือนแพ้ | ลูกค้า / เปิด Session | แท็บลูกค้า | `GET /api/customers?q=` |
| FR-11 | ประวัติ + รูป Before/After | Session › บันทึกประวัติ | Session (ถ่ายรูปจากกล้อง) | `PUT /api/customers/history/:id` |
| FR-12 | Voucher/Package | โปรไฟล์ลูกค้า, หน้าลูกค้า | แท็บ Voucher (ลูกค้า) | `/api/customers/:id/vouchers`, `/api/me` |
| FR-13 | สถานะโต๊ะ Real-time | สถานะโต๊ะ (Poll 5 วิ) | แท็บสถานะโต๊ะ | `GET /api/tables` |
| FR-14 | เปิด/ปิด Session | สถานะโต๊ะ | สถานะโต๊ะ | `POST /api/sessions`, checkout |
| FR-15 | คำนวณเวลาบริการ | ⏱ บนโต๊ะ/Session | เหมือนกัน | `elapsed_minutes` |
| FR-16 | ออกใบเสร็จ | ใบเสร็จ (พิมพ์ได้) | สรุปหลังชำระ | `GET /api/orders/:id/receipt` |
| FR-17 | หัก Voucher/Package อัตโนมัติ | เช็คบิล | เช็คบิล | `POST /api/sessions/:id/quote` |
| FR-18 | เงินสด/โอน/QR | เช็คบิล + PromptPay QR | เหมือนกัน | `POST /api/sessions/:id/checkout` |

เพิ่มเติมจาก Use Case Diagram: จองคิวออนไลน์ (ลูกค้า), ยอดงาน/ค่าคอมของช่าง, โปรโมชัน, ถอยบิล (Manager), ใบสั่งซื้อ PO, Audit log
**ยังไม่ทำ (Phase 2 ตามเอกสาร):** Forecast/ML จุดสั่งซื้อ, สแกนบาร์โค้ด, Auto PO, หลายสาขา

---

## Deploy (Vercel + Render + Neon)

1. **Neon**: สร้างฐานข้อมูล คัดลอก connection string (มี `?sslmode=require`)
   แล้วรัน `DATABASE_URL=<neon-url> npm run db:migrate` (และ `db:seed` ถ้าต้องการข้อมูลตัวอย่าง) — **เฉพาะติดตั้งครั้งแรก**
   ⚠️ `db:migrate` / `db:reset` / `db:demo` **ลบข้อมูลทั้งหมดแล้วสร้างใหม่** ไม่ใช่การอัปเดตโครงสร้าง — ถ้าฐานบนเซิร์ฟเวอร์มีข้อมูลแล้ว คำสั่งจะหยุดเอง
   (ตั้งใจล้างจริง: สำรองก่อน แล้วใช้ `npm run db:migrate -- --wipe`)
2. **Render** (Web Service): Root `server`, Build `npm install`, Start `npm start`
   ตั้ง env ตาม `server/.env.example` (`DATABASE_URL`, `JWT_SECRET` แบบสุ่มยาว, `CORS_ORIGINS=https://<โดเมน vercel>`, `PUBLIC_WEB_URL`, `PROMPTPAY_ID`, `LINE_CHANNEL_ACCESS_TOKEN`)
3. **Vercel**: Root `web`, Framework Vite, env `VITE_API_URL=https://<render-url>`
   เพิ่มไฟล์ rewrite ให้ทุก path ไป `index.html` (มี `web/vercel.json` ให้แล้ว)
4. **มือถือ**: ตั้ง `EXPO_PUBLIC_API_URL=https://<render-url>` แล้วใช้ `npx eas-cli build` เพื่อสร้างไฟล์ APK/IPA
5. **เว็บลูกค้า `customer-web/`** (ฐานข้อมูล Neon เพิ่มคอลัมน์ไว้แล้วตั้งแต่ 8 ธ.ค. 2026 — ไม่ต้องรัน migration ซ้ำ)
   - `git push` → Render deploy server ตัวใหม่เอง (มี `/api/public/catalog`, ล็อกอินด้วยอีเมล, จองหลายบริการ)
   - ใส่ URL ของ Render ใน `PRODUCTION_API_URL` ที่ `customer-web/config.js` แล้ว commit
   - Vercel → New Project → Root Directory `customer-web`, Framework Preset "Other", ไม่มี Build Command
   - Render → Environment → เพิ่ม URL ของเว็บลูกค้าต่อท้าย `CORS_ORIGINS` (คั่นด้วย `,`)
   - เวลาเปิดให้จองตั้งที่ `SHOP_HOURS` (ค่าเริ่มต้น `0=13:00-20:00;1-6=10:00-20:00` = อาทิตย์ 13–20, จันทร์–เสาร์ 10–20 ตรงกับร้านแล้ว) — `SHOP_OPEN` เลิกใช้แล้ว ถ้ามีบน Render ลบได้

> Render free tier จะหลับเมื่อไม่มีคนใช้ ควรเปิดหน้าเว็บปลุกระบบก่อนนำเสนอ หรือรันบนเครื่องสำรอง

### LINE แจ้งเตือน
สร้าง LINE Official Account + Messaging API channel แล้วใส่ Channel access token ใน `LINE_CHANNEL_ACCESS_TOKEN`
จากนั้นนำ `userId` ของ Admin ใส่ในหน้า ผู้ดูแลระบบ › พนักงาน › LINE userId ระบบจะส่งข้อความเฉพาะตอนสต๊อก "ข้ามเกณฑ์" ครั้งแรก
