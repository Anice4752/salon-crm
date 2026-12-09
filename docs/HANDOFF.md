# HANDOFF — สถานะงานล่าสุด (อ่านไฟล์นี้ก่อนเริ่มงานรอบใหม่)

อัปเดต: 9 ธ.ค. 2026 · โฟลเดอร์งาน `C:\D_Drive\salon-crmDashPhok`

## 1. ตอนนี้อยู่ตรงไหน

- แบรนช์ **`feat/customer-web-redesign`** ทั้งหมด 20 commit บน `main` อยู่ในเครื่องเท่านั้น **ยังไม่ merge ยังไม่ push**
- งาน: เว็บลูกค้าดีไซน์ใหม่ของเพื่อน (https://github.com/Mel9n/my88-salon commit `4964a47`) + จองโต๊ะ + ข้อมูลสุขภาพมีประวัติ + เวลาจองรายวัน + สมัครทางเดียว
- ทำครบ 16 task + review รอบสุดท้าย + แก้ 3 ข้อจาก review แล้ว (commit `70affa4`, `70cc34a`)
- **รอ:** เจ้าของร้านทดสอบในเครื่องตาม `docs/CHANGES-2026-12.md` ข้อ 23 → สั่ง merge เข้า `main` → push (push = deploy อัตโนมัติ)
- tag `release/customer-web-redesign` + zip อยู่ที่ commit `881c2c3` (ก่อนแก้ 3 ข้อ) · bundle `salon-crm-full-history.bundle` อัปเดตหลังแก้แล้ว

## 2. คำถามที่ยังค้างกับเจ้าของร้าน

1. หน้าจอง: ต้องล็อกอินก่อนเลือกบริการ/เวลา (เหมือนเดิม) หรือเลือกก่อนแล้วล็อกอินตอนยืนยัน (ตาม spec)
2. อนุมัติข้อความนโยบายหน้าสมัคร (ขั้นที่ 3)
3. `GET /api/me` ส่ง `notes`/`allergies` ที่พนักงานเขียนกลับไปให้ลูกค้าเห็น (มีมาก่อนแล้ว) จะซ่อนไหม
4. ช่าง 5 คนแต่เปิดโต๊ะ 4 ตัว → จองออนไลน์ได้สูงสุด 4 นัดต่อช่วงเวลา จะเปิดโต๊ะเพิ่มไหม
5. Voucher แบบ C: ครึ่งครั้ง (0.5) หมายถึงอะไร (ดูข้อ 6 — ตอนนี้ระบบใช้ส่วน 0.5 ไม่ได้)
6. ลบ `SHOP_OPEN` บน Render ได้ (ใช้ `SHOP_HOURS` แทน ค่าเริ่มต้นตรงกับร้านแล้ว)

## 3. งานเล็กที่ยังไม่แก้ (จาก review)

- พนักงานเปิดนัดที่ยกเลิกแล้วกลับมา ไม่ตรวจเวลาเปิดร้านและนัดซ้อนของลูกค้า (`server/src/modules/booking.js:280`)
- ลูกค้าเลื่อนนัดไม่ได้ถ้านัดนั้นพนักงานใส่ช่างที่เป็น Manager/ช่างที่ออกแล้ว (`server/src/modules/customers.js:274`)
- หน้าสรุปหลังร้านเลือกโต๊ะให้ แสดงรหัสโต๊ะ (T03) แทนชื่อที่ลูกค้าเห็น
- เวลาผิดรูป (99:99) หรือ id ไม่ใช่ตัวเลข ได้ 500 แทน 400
- `SHOP_HOURS` ใส่ค่าผิดแล้วระบบไม่เตือน
- ลบลูกค้าทดสอบ 0990001101, 0990001102 (สร้างตอนทดสอบในเบราว์เซอร์ นัดยกเลิกแล้ว)

## 4. กฎที่ต้องทำตามทุกครั้ง

- commit ในเครื่องได้ **ห้าม `git push`** จนกว่าเจ้าของร้านทดสอบในเครื่องแล้วสั่ง
- ก่อนแก้งานใหญ่: tag + zip + dump ข้อมูล Neon เป็น JSON แล้วจดใน `docs/BACKUPS.md` (โฟลเดอร์ `C:\D_Drive\salon-crm-backups\`)
- Neon เป็นข้อมูลทดลอง: migration แบบเพิ่มอย่างเดียว/เทสต์ได้ **ห้ามล้าง** · ห้ามรัน `server/test/core.test.js` กับ Neon (มันล้างฐานข้อมูล)
- ห้ามเปลี่ยน: เบอร์ 099-239-9535, LINE `https://lin.ee/8wBuZTO`, Google Maps, ข้อความ About, ชื่อ MY88 SALON
- ห้าม commit `.env` และ `neon-data-*.json` (มีรหัสผ่าน hash)
- commit message ลงท้าย `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`

## 5. เปิดระบบในเครื่อง

| อะไร | คำสั่ง | URL |
|---|---|---|
| API | `npm run dev:server` (หรือ `cd server && node src/index.js`) | http://localhost:4000 |
| เว็บพนักงาน | `npm run dev:web` | http://localhost:5173 |
| เว็บลูกค้า | `npm run dev:customer` | http://localhost:5174 |

`CORS_ORIGINS` ใน `server/.env` มี 5173 และ 5174 อยู่แล้ว

## 6. เทสต์

```bash
cd server && node --test --test-concurrency=1 $(ls test/*.test.js | grep -v core.test.js)   # 138 ผ่าน / 4 ข้าม (ใช้ Neon จริง ล้างข้อมูลทดสอบเอง)
cd customer-web && node --test tests/*.test.cjs                                              # 88/88
node --test web/src/lib/*.test.js                                                            # 56/56
node --test mobile/src/lib/*.test.mjs                                                        # 3/3
npm --prefix web run build
```

## 7. แผนที่ไฟล์ (ส่วนที่แก้รอบนี้)

**Server (`server/src`)**
- `config.js` — `SHOP_HOURS` (ค่าเริ่มต้น `0=13:00-20:00;1-6=10:00-20:00`)
- `lib/hours.js` — ตรวจเวลาเปิดร้าน (บริการต้องเสร็จก่อนปิด) · `lib/availability.js` — ช่างว่าง/ไม่ว่าง
- `lib/tables.js` — เลือกโต๊ะ (ลูกค้าเลือก/ร้านเลือก), หมวดบริการของโต๊ะ, กันจองทับ (`lockBookings`)
- `lib/health-records.js` — ข้อมูลสุขภาพแบบเพิ่มฉบับใหม่ทุกครั้ง + ต้องยินยอม · `lib/appointment-link.js` — เริ่มบริการจากนัด
- `modules/booking.js` (พนักงาน), `modules/customers.js` (`/me/*` ของลูกค้า: จอง, เลื่อน, ยกเลิก, voucher, สุขภาพ), `modules/public.js` (`/public/tables`, `/public/availability`, catalog)
- migration: `db/migrations/2026-12-08-redesign.sql` (รันบน Neon แล้ว)

**เว็บลูกค้า (`customer-web/`)** — HTML/JS ล้วน ไม่มี build
- `booking-rules.js` (เวลาจอง, ร่างการจอง), `table-picker.js`, `booking-page.js`, `booking-confirmation.js`
- `account.js` + `account-tabs.js` + `health-form.js` (บัญชี 4 แท็บ, แก้สุขภาพ, เลื่อนนัด)
- `registration-ui.js` (สมัคร 3 ขั้น), `login-ui.js`, `store-ui.js`, `gift-voucher.js`, `gift-packages.js`, `service-photo.js`
- `navbar.js` (`MY88Logout` ล้างร่างการจองด้วย), `api-client.js`, `catalog.js`, `i18n.js`

**เว็บพนักงาน (`web/src`)**
- `pages/admin/TablesAdmin.jsx` (ชื่อโต๊ะ + หมวดบริการ), `pages/staff/Appointments.jsx` (โต๊ะของนัด, เริ่มบริการ), `pages/staff/Tables.jsx` (นัดถัดไป, เตือน walk-in), `pages/staff/CustomerProfile.jsx` (ประวัติสุขภาพ)
- `lib/tables-health.js` (`tableText`, `categoryText`, `healthAnswerRows`, `startTableChoice`), `lib/customerWeb.js` (ลิงก์ไปหน้าสมัครเว็บลูกค้า)

**มือถือ (`mobile/src`)** — หน้าสมัครพาไปเว็บลูกค้า, แถบเตือนแพ้ใช้ `allergy_alert`

## 8. เอกสารอ้างอิง

- สรุปการแก้ทุกรอบ: `docs/CHANGES-2026-12.md` (ข้อ 23 = รอบนี้ + รายการทดสอบของเจ้าของร้าน)
- spec: `docs/superpowers/specs/2026-12-08-customer-web-redesign-design.md` · plan: `docs/superpowers/plans/2026-12-08-customer-web-redesign.md`
- การตัดสินใจระหว่างทำ (ทุกบรรทัด `Ruling:`): `.superpowers/sdd/2026-12-08-customer-web-redesign/progress.md` (ไม่อยู่ใน git)
- จุดสำรอง: `docs/BACKUPS.md` (ข้อ 23–24)

## 9. Voucher ทำงานยังไง (สรุปจากโค้ด)

- **แม่แบบ** (ตาราง `vouchers`, หน้า ผู้ดูแลระบบ › 🎁 Voucher): ชื่อ, ราคาขาย, อายุ (ปี) และสิทธิ์ 3 แบบ
  - **A เครดิตบริการ (บาท)** · **B เครดิตสินค้า + มูลค่ารวม (บาท)** (มูลค่ารวมคิดให้ = ราคา + เครดิตสินค้า แก้เองได้) · **C จำนวนครั้งบริการ** (ใส่ทีละ 0.5, 0–999)
- **ขาย** (`POST /api/customers/:id/vouchers`, `server/src/modules/customers.js:161`): ลูกค้าเลือก A/B/C **อย่างเดียว** ตอนซื้อ → สร้าง `customer_vouchers`
  - A: เครดิต = `opt_a_credit` · B: เครดิต = `opt_b_total_value` · C: จำนวนครั้ง = `opt_c_treatments` · หมดอายุ = วันซื้อ + `validity_years`
  - บันทึกยอดขายเป็นบิลแยก · แก้แม่แบบทีหลังไม่กระทบบัตรที่ขายแล้ว
- **ใช้ตอนจ่ายเงิน** (`computeBill`, `server/src/modules/pos.js:21`):
  - A/B: หักเครดิตได้ไม่เกินยอดที่ต้องจ่ายหลังหักโปรโมชัน — **B หักได้ทั้งบริการและสินค้ารวมกัน ระบบไม่ได้แยกว่าเครดิตสินค้าใช้กับสินค้าเท่านั้น**
  - C: ใช้ครั้งละ **1 ครั้ง** = ฟรีบริการที่แพงที่สุดในบิล ต้องเหลือ ≥ 1 ครั้ง — **ครึ่งครั้งที่เหลือ (เช่น 1.5 → ใช้ 1 → เหลือ 0.5) ใช้ไม่ได้** (รอเจ้าของร้านบอกความหมายของ 0.5)
  - ถอยบิลคืนเครดิต/จำนวนครั้งให้
- ลูกค้าเห็นบัตรของตัวเองที่เว็บลูกค้า › บัญชีของฉัน › บัตรของขวัญ (`GET /api/me/vouchers`) · หน้าบัตรของขวัญแสดงแม่แบบที่ขายอยู่ ซื้อผ่าน LINE
