# HANDOFF — สถานะงานล่าสุด (อ่านไฟล์นี้ก่อนเริ่มงานรอบใหม่)

อัปเดต: 31 ธ.ค. 2026 · โฟลเดอร์งาน `C:\D_Drive\salon-crmDashPhok`

## 1. ตอนนี้อยู่ตรงไหน

- **31 ธ.ค. 2026 (ล่าสุด) — แบรนช์ `fix/user-mistakes-2026-12-31` รวมเข้า `main` และ push ตามคำสั่งเจ้าของร้าน (tag `release/user-mistakes-2026-12-31`):** แก้ U1–U11 ตามคำสั่งเจ้าของร้าน (`docs/CHANGES-2026-12.md` ข้อ 37 มีรายการให้ลอง 5 ข้อ) · U12–U16 ยังไม่แก้ ยังไม่ได้สั่ง
  - dump Neon แล้วรัน `2026-12-31-user-mistakes.sql` บน Neon แล้วก่อน push (`docs/BACKUPS.md` ข้อ 50)
  - ค่าที่ตั้งไว้เอง แจ้งเจ้าของร้านแล้ว ยังไม่ได้ตอบเจาะจง: จองล่วงหน้าไม่เกิน 365 วัน (`BOOKING_MAX_DAYS`)
  - นัดที่ยกเลิกแล้วเปิดกลับไม่ได้ทุกทาง ต้องเพิ่มนัดใหม่
- **31 ธ.ค. 2026 — เทส "คนใช้พลาด" 84 เคส ในเครื่อง:** เจอ U1–U16 ที่ `docs/USER-MISTAKE-TEST.md` (สูง 5: ยอดเงินไม่ตรงจอ ขายแพ็กเกจซ้ำ ข้อมูลแพ้หาย นัดที่ยกเลิกกลับมา แอดมินล็อกตัวเอง) · ยังไม่แก้โค้ดแอป รอเจ้าของร้านสั่ง · ยังไม่ push
- **31 ธ.ค. 2026 — ทดสอบบนเว็บจริงครบ 3 บทบาทตามคำสั่งเจ้าของร้าน:** ปัญหา L1–L19 อยู่ที่ `docs/LIVE-TEST-2026-12-31.md` ยังไม่แก้ รอเจ้าของร้านเลือก · ด่วน: L1 เลข PromptPay ตัวอย่าง, L2 รหัสผ่านตัวอย่างบนเว็บจริง · เอกสารอยู่แบรนช์ `docs/live-test-2026-12-31` ในเครื่อง ยังไม่ push
- **31 ธ.ค. 2026 — แบรนช์ `feat/fix-all-2026-12-31` รวมเข้า `main` และ push แล้วตามคำสั่งเจ้าของร้าน (tag `release/fix-all-2026-12-31`):** แก้ A1–A15 และเพิ่ม B1–B12 ครบ (`docs/CHANGES-2026-12.md` ข้อ 36) · dump และ migration บน Neon ทำแล้ว · ค้างอยู่: ตรวจ `PROMPTPAY_ID` บน Render, ใส่รหัส LINE ของพนักงาน (ตอนนี้ยังไม่มีใครใส่ จึงไม่มี LINE แจ้งการจอง), ลองบนมือถือจริง/Safari — รายการเต็ม `docs/CHECK-BEFORE-PUSH-2026-12-31.md`
  - เครื่องหน้าร้านใช้บัญชีแอดมิน ช่างใช้บัญชีตัวเองบนมือถือ จึงบังคับให้แอดมิน/ผู้จัดการเลือกช่างก่อนเปิดโต๊ะ
  - `npm run trial` เปิดทั้งเว็บพนักงานและเว็บลูกค้าแล้ว · `TRIAL_DB=salon_try_all` = ใช้สำเนาข้อมูล Neon ในเครื่อง
- **31 ธ.ค. 2026 — แบรนช์ `test/full-web-2026-12-31` (ในเครื่อง ยังไม่ push):** ทดสอบทั้งระบบ หาและจดอย่างเดียว ไม่แก้โค้ดแอป · ผลและรายการ A1–A15 / B1–B12 อยู่ที่ `docs/FULL-TEST-2026-12-31.md` (เจ้าของร้านสั่งทำทั้งหมด) · เพิ่มบททดสอบเสริม `e2e/probe/`
- **30 ธ.ค. 2026 — แบรนช์ `fix/table-booking-link`:** การจองเชื่อมกับสถานะโต๊ะ (`docs/CHANGES-2026-12.md` ข้อ 34 มีรายการให้เจ้าของร้านลอง 4 ข้อ) + ปิดนัดที่ไม่มาเองและบั๊กการจองอีก 3 เรื่อง (ข้อ 35) · รวมเข้า `main` และ push แล้วตามคำสั่งเจ้าของร้าน 30 ธ.ค. (tag `release/table-booking-link`) · ไม่ต้องแก้โครงฐานข้อมูล
  - ค่าที่ตั้งไว้เอง รอเจ้าของร้านยืนยัน: ปิดนัดที่ไม่มาเมื่อเลยเวลาอย่างน้อย 60 นาที (`SLOT_OVER_SQL`) · มาก่อนเวลาไม่เกิน 2 ชม. = มาตามนัด (`linkTodaysAppointment`)
  - ยังไม่ได้ลองบนมือถือ/iPad จริง · เทสปุ่ม Back หน้าลูกค้า (`ux-round.spec.mjs`) เคยตก 1 ครั้งโดยไม่รู้สาเหตุ รันซ้ำผ่าน 12/12
  - สถานะ "จอง" = นัดที่อยู่ในช่วงนัดหรือจะเริ่มใน 60 นาที (`due` จาก `nextAppointmentsToday`) หรือธงเก่า `is_reserved` · ปุ่ม "จองโต๊ะ" ใช้ `POST /api/appointments`
  - เจ้าของร้านอนุญาต 30 ธ.ค. ให้ทดสอบบน Neon ได้ (จะล้างข้อมูลทดสอบอีกรอบก่อนเปิดจริง) · dump ก่อนทดสอบแล้ว (`docs/BACKUPS.md` ข้อ 42–43)
  - เทสหน้าจอในเครื่องแบ่ง 7 ส่วนแล้ว (เว็บลูกค้า 2 ส่วนและ API ใช้ฐานแยกกัน เดิมใช้ฐานเดียวแล้วโต๊ะของวันนี้เต็มถ้ารันตอนบ่าย)
- **24 ธ.ค. 2026 — แบรนช์ `feat/receive-goods`:** สแกนรับของเข้าร้าน + พิมพ์ QR สินค้า (`docs/CHANGES-2026-12.md` ข้อ 32) เทสผ่านครบ · เจ้าของร้านลองแล้ว รวมเข้า `main` และ push แล้วตามคำสั่ง (tag `release/receive-goods`) · ลองในเครื่องได้ด้วย `npm run trial` (ฐานในเครื่อง `salon_trial` · `-- --fresh` = เริ่มใหม่ · หน้าเริ่มต้น http://localhost:5901)
  - ต่อจากนั้น แบรนช์ `feat/own-barcodes`: ตั้งเลขบาร์โค้ดเอง + เตือนเลขผิด (ข้อ 33) รวมเข้า `main` และ push แล้วตามคำสั่ง (tag `release/own-barcodes`) ไม่ต้องแก้ Neon
  - บาร์โค้ดของสินค้า 17 ตัวบน Neon เป็นเลขสมมติ สแกนของจริงครั้งแรกต้องให้ Admin เปลี่ยน (หรือล้างเลขสมมติทิ้งก่อน พนักงานจะผูกเองได้)
  - ข้อจำกัด: รับของผิดแก้ด้วย Manager ปรับยอดที่หน้าสต๊อก · `GET /api/products` ยังส่งราคาทุนให้พนักงาน (เป็นมาแต่เดิม)
- **24 ธ.ค. 2026 — แบรนช์ `fix/code-review-bugs`:** แก้บั๊กจากการอ่านโค้ดทั้งระบบ (`docs/CHANGES-2026-12.md` ข้อ 31 มีรายการให้เจ้าของร้านลอง 4 ข้อ) เทสผ่านครบ · รวมเข้า `main` และ push แล้วตามคำสั่งเจ้าของร้าน (tag `release/code-review-fixes`)
  - `.ua/` = แผนที่โค้ดจาก understand-anything (ภาษาไทย) อยู่ในเครื่อง ไม่ได้ commit
- **รอประชุมทีม — รหัสผ่านลูกค้าเก่า (ห้ามทำก่อนได้คำตอบ):** ก่อนเปิดจริงจะล้างฐานข้อมูล ลูกค้าใหม่สมัครเอง ลูกค้าเก่าร้านนำเข้าโดยใช้เบอร์โทรเป็นรหัสแรก แล้วให้เปลี่ยนเองบนเว็บ
  - ยังไม่มี: หน้าให้ลูกค้าเปลี่ยนรหัสเอง (มีแต่พนักงานตั้งให้ `POST /customers/:id/reset-password`) · เครื่องมือนำเข้าลูกค้า · การขอความยินยอม PDPA จากลูกค้าที่นำเข้า (เสนอให้ถามตอนเข้าครั้งแรก)
  - ความเสี่ยง: ใครรู้เบอร์ก็เข้าบัญชีได้ · ตอนนี้ก็มีช่องเดียวกันอยู่แล้ว: `POST /api/auth/customer/register` ให้คนที่รู้เบอร์ของลูกค้าที่ร้านสร้างไว้ (ยังไม่มีรหัส) สมัครทับแล้วเห็นประวัติ (`server/src/modules/auth.js`)
  - ให้ทีมเลือกตอนเข้าครั้งแรก: ก. บังคับตั้งรหัสใหม่ทันที · ข. แบบ ก + ต้องตอบวันเกิดให้ตรง (แนะนำ ต้องรู้ว่าข้อมูลเก่ามีวันเกิดไหม) · ค. ใช้ได้เลย แค่เตือนให้เปลี่ยน
- **23 ธ.ค. 2026 — แบรนช์ `feat/birthday-warning-health-consent`:** เตือนโปรวันเกิดนอกเดือนเกิด + ยินยอมข้อมูลสุขภาพเฉพาะคนที่กรอก (`docs/CHANGES-2026-12.md` ข้อ 30) รวมเข้า `main` และ push แล้วตามคำสั่งเจ้าของร้าน
- **23 ธ.ค. 2026 — แบรนช์ `feat/return-retail-stock`:** ยกเลิก/ถอยบิลแล้วสินค้าหน้าร้านกลับเข้าสต๊อกเอง (`docs/CHANGES-2026-12.md` ข้อ 29) รวมเข้า `main` และ push แล้วตามคำสั่งเจ้าของร้าน
- **23 ธ.ค. 2026 — `feat/ux-round` รวมเข้า `main` และ push แล้วตามคำสั่งเจ้าของร้าน:** UX-01..21 + บั๊กจากรีวิวรอบ 2 (`docs/CHANGES-2026-12.md` ข้อ 27) + เปิดโต๊ะจากนัดปุ่มเดียว ลูกค้าสาย/ไม่มาตามนัด (ข้อ 28)
  - เจ้าของร้านยังไม่ได้ยืนยันรายการทดสอบด้วยตัวเอง (ข้อ 27 มี 10 รายการ) — ถามผลก่อนเริ่มงานใหม่
  - ข้อเสนอปรับการออกแบบ D1–D15 รอเจ้าของร้านเลือก (คำถาม 3 ข้อตอบและทำครบแล้ว): `docs/UX-REVIEW-2026-12.md`
  - รันเทสหน้าจอทั้งชุดในเครื่อง ไม่แตะ Neon: เปิด `node C:/D_Drive/salon-crm-testdb/start.mjs` แล้ว `bash e2e/scripts/run-local.sh` (แบ่ง 5 ส่วนพร้อมกัน ผลอยู่ `e2e/test-results-logs/`)
  - ใส่ข้อมูลทดสอบใหม่บน Neon ให้ใช้ `e2e/scripts/copy-seed-to-neon.mjs` (ราว 15 วินาที ล้มเหลว = ข้อมูลเดิมอยู่ครบ) แทน `db:demo` ตรง ๆ ที่ใช้เวลานานและหยุดกลางทางได้ · dump ก่อนทุกครั้ง
  - เทสเซิร์ฟเวอร์ใน `tables-staff.test.js` ข้ามเอง 4 ข้อถ้ารันหลัง 22:30 — ต้องรันซ้ำตอนอื่น
  - เทส customer-web ต้องรันจากในโฟลเดอร์: `cd customer-web && node --test tests/*.cjs`

- **22 ธ.ค. 2026 — แก้บั๊ก BUG-01..18 ครบแล้ว แบรนช์ `fix/recheck-bugs` (จาก `5e2db30`) รวมเข้า `main` ในเครื่องแล้ว (fast-forward, ลบแบรนช์แล้ว) — push แล้ว 22 ธ.ค. (d22fd0e..7b9b52e) ตามคำสั่งเจ้าของร้าน · API บน Render เป็นโค้ดใหม่แล้ว**
  - **ฐานทดสอบ `salon_test` (port 5433) เข้ารหัส WIN874** ทำให้ `formula.test.js` ตก 5 ข้อถ้าชี้ `DATABASE_URL` มาที่นี่ (เก็บ `→` ไม่ได้) — สร้างฐานด้วย `TEMPLATE template0 ENCODING 'UTF8'` แล้วผ่าน 222/222
  - ตาราง "บั๊ก → commit → เทส" และรายการที่ต้องทำก่อน push/ใช้งานจริง อยู่ที่หัวไฟล์ `docs/RECHECK-2026-12.md` หัวข้อ "สถานะการแก้" 
  - ผลเทส: e2e `e2e/results/run-8.txt` ผ่านทุกข้อ `@BUG` (ที่ตกคือ `@UX` ตามคาด) · เซิร์ฟเวอร์ 222/222 · customer-web 93/93 · web 68/68
  - **ตั้งค่า Render:** `SHOP_NAME=MY88 SALON` · Neon รัน migration 3 ไฟล์ไปแล้ว (package-sale-link, preset-item-fk, open-session-per-customer) — แพ็กเกจที่ขายก่อน push ไม่ผูกบัตร
  - **เทสเซิร์ฟเวอร์ต้องมีฐานทดสอบ:** `node C:/D_Drive/salon-crm-testdb/start.mjs` (port 5433, รอคำว่า READY) แล้ว `cd server && TEST_DATABASE_URL=postgres://postgres:postgres@localhost:5433/salon_test LINE_CHANNEL_ACCESS_TOKEN= CLOUDINARY_URL= npm test` · ห้ามชี้ไป Neon · ก่อนมีข้อมูลจริง ต้องย้ายเทสเก่าที่ยังใช้ Neon (photos, health-records, history-notes ฯลฯ) ไป `TEST_DATABASE_URL` ด้วย
  - tag `release/bugfix-recheck` + zip/bundle ดู `docs/BACKUPS.md` ข้อ 31 · รายการ minor ที่เลื่อนไว้ + ผลคัดของหัวหน้างาน อยู่ที่ `C:\D_Drive\salon-crm-backups\final-review-bugfix-recheck-c7acc91.md` (ไม่อยู่ใน git) · การตัดสินใจ R1–R10 อยู่ในหัวข้อสถานะของ `docs/RECHECK-2026-12.md`
- (รอบก่อน) 22 ธ.ค. 2026 — ตรวจใหญ่รอบสุดท้าย (ก่อนทำแอปมือถือสแกนรับของ) แบรนช์ `test/final-recheck` แตกจาก `main` `33c9df0` — commit ในเครื่องแล้ว ยังไม่ push
  - รอบนี้หาและจดอย่างเดียว ไม่แก้โค้ดแอป (`server/`, `web/`, `customer-web/`, `mobile/` ไม่ถูกแตะ) — เพิ่มแค่ `e2e/` (ชุดเทส Playwright ที่รันซ้ำได้) และ `docs/`
  - **รายงานบั๊ก + รีวิว UX (ภาษาไทย อ่านอันนี้ก่อน):** `docs/RECHECK-2026-12.md` — BUG-01..BUG-18, UX-01..UX-21, 5 ข้อที่ควรแก้ก่อน, รายการก่อนใช้งานจริง, คำถามถึงเจ้าของร้าน · รายการดิบ (มีขั้นตอนทำซ้ำ/ไฟล์ต้นเหตุ) `e2e/results/bugs.md`
  - **แผนผังระบบ:** `docs/system-map.html` (เปิดออฟไลน์ได้) · หน้า claude.ai ส่วนตัว https://claude.ai/artifact/6uzsWDfDQrVePazKxTkeZR
  - **ฐานข้อมูล Neon ตอนนี้ = ข้อมูลทดสอบที่เทสทิ้งไว้ (คงไว้ตามที่เจ้าของร้านสั่ง 22 ธ.ค.)** เช่นลูกค้าชื่อขึ้นต้น "ทดสอบ…", สินค้า "ทดสอบ…", บิลถอย/แก้ไขจำนวนมาก, นัดอนาคตหลายรายการ — เจ้าของร้านจะลบเองทีหลัง · ข้อมูลก่อนเทส dump ไว้แล้ว (`docs/BACKUPS.md`, tag `backup/before-final-recheck`)
  - spec `docs/superpowers/specs/2026-12-22-final-recheck-design.md` · plan `docs/superpowers/plans/2026-12-22-final-recheck.md` · การตัดสินใจระหว่างทำ (`Ruling`) `.superpowers/sdd/2026-12-22-final-recheck/progress.md` (ไม่อยู่ใน git)
  - งานถัดไป: แอปมือถือใหม่ = สแกนบาร์โค้ด/QR รับของเข้า + ดูคลังอย่างเดียว (ดูหัวข้อ "พร้อมสำหรับแอปสแกน" ในรายงาน)
- แบรนช์ **`feat/customer-web-redesign`** ทั้งหมด 20 commit บน `main` merge เข้า `main` และ push แล้ว
- งาน: เว็บลูกค้าดีไซน์ใหม่ของเพื่อน (https://github.com/Mel9n/my88-salon commit `4964a47`) + จองโต๊ะ + ข้อมูลสุขภาพมีประวัติ + เวลาจองรายวัน + สมัครทางเดียว
- ทำครบ 16 task + review รอบสุดท้าย + แก้ 3 ข้อจาก review แล้ว (commit `70affa4`, `70cc34a`)
- **ต่อจากนั้น (9 ธ.ค.) แบรนช์ `feat/service-packages` (แตกจาก `feat/customer-web-redesign`):** Voucher แบบง่าย = **แพ็กเกจบริการ** + ปุ่ม "เพิ่มบริการ (ไม่ตัดสต๊อก)" — ทำครบ 8 task (spec `docs/superpowers/specs/2026-12-09-service-packages-design.md`, plan `docs/superpowers/plans/2026-12-09-service-packages.md`) migration `2026-12-09-service-packages.sql` รันบน Neon แล้ว
- **ต่อจากนั้นอีก (9 ธ.ค.) แบรนช์ `feat/bill-correction` (แตกจาก `feat/service-packages`):** ปุ่ม "แก้ไขบิล" = ถอยบิล + เปิดบิลใหม่พร้อมรายการเดิม (spec `docs/superpowers/specs/2026-12-09-bill-correction-design.md`, plan `docs/superpowers/plans/2026-12-09-bill-correction.md`) migration `2026-12-09-bill-correction.sql` รันบน Neon แล้ว
- **push แล้ว (9 ธ.ค. 2026):** เจ้าของร้านทดสอบข้อ 23, 24, 25 ผ่าน → fast-forward `main` เป็น `f48baa1` แล้ว push (6167141..f48baa1) + tag `release/customer-web-redesign`, `release/service-packages`, `release/bill-correction` · API บน Render มี route แก้ไขบิลแล้ว · migration ทั้ง 3 ไฟล์รันบน Neon ก่อนหน้านี้แล้ว
- **10 ธ.ค. 2026 (push แล้ว d0fee45..f033600 หลังเจ้าของร้านทดสอบในเครื่อง):** `132728f` แก้ใบสั่งซื้อ — ปุ่ม "⚡ เติมสินค้าที่ต่ำกว่า Threshold" เคยทับรายการที่กรอกไว้ ตอนนี้เพิ่มต่อท้ายและข้ามสินค้าที่มีอยู่แล้ว (`web/src/lib/purchase-order.js`) · รอเจ้าของร้านทดสอบ
  - `ff067fe` กล่องฟอร์มไม่ปิดเพราะกดพลาด: คลิกพื้นหลังต้องกด+ปล่อยบนพื้นหลัง, `<Modal dirty>` ถามก่อนปิดถ้ามีข้อมูลยังไม่บันทึก (`useDraft()` ใน `lib/hooks.js`, `lib/draft.js`) ใช้ในหน้าสินค้า/Preset/Voucher/บริการ/โปรฯ/พนักงาน/ตั้งค่าโต๊ะ/เปิด Session · เพิ่มหมวดสินค้าไม่ทับช่องที่พิมพ์
  - `d3e50fa` เช็คบิล (เว็บ+มือถือ): เลือก "ไม่ใช้" แพ็กเกจแล้วปิด-เปิดใหม่ ระบบไม่เลือกแพ็กเกจกลับมาเอง (`autoVoucher` ใน `lib/packages.js`)
  - `f033600` เอาลิงก์ "เข้าสู่ระบบสมาชิก" ออกจากหน้าเข้าสู่ระบบพนักงาน (`web/src/pages/Login.jsx`) — หน้า `/c/login` ยังอยู่
  - ยังไม่แก้ (จากการไล่หาบั๊กแบบเดียวกัน 10 ธ.ค.): แก้ไขลูกค้าแล้วปิดโดยไม่บันทึก เปิดใหม่ยังเห็นค่าที่แก้ค้าง (`CustomerProfile.jsx` EditCustomer) · เว็บลูกค้าเปิดฟอร์มเลื่อนนัด A แล้วยกเลิก/เลื่อนนัด B ฟอร์ม A หาย (`account.js` loadBookings) · มือถือถ่ายรูป Before/After แล้วออกโดยไม่บันทึก ไม่มีเตือน · ฟอร์มลูกค้าใหม่ใน CustomerPicker ไม่นับเป็น dirty
- **13 ธ.ค. 2026 แบรนช์ `fix/unsaved-forms` — push แล้ว (merge เข้า `main` แบบ fast-forward หลังเจ้าของร้านทดสอบในเครื่อง ข้อ 26 ใน `docs/CHANGES-2026-12.md`):** แก้ 4 ข้อข้างบนครบ
  - `41ca057` เว็บพนักงาน: EditCustomer ใช้ `useDraft` (เปิด = ค่าปัจจุบัน, ปิด = ทิ้ง, `<Modal dirty>`) · `CustomerPicker` มี `onDirtyChange` ใช้ใน `Tables.jsx` และ `Appointments.jsx` (AddAppointment มี dirty + ล้างฟอร์มตอนปิด)
  - `d441382` เว็บลูกค้า: `loadBookings(doneId)` เก็บการ์ดที่มีฟอร์มเลื่อนนัดเปิดค้าง (`R.keptReschedules` ใน `booking-rules.js`)
  - `4021d9b` มือถือ: `usePreventRemove` (expo-router) ใน `session/[id].js` เมื่อ HistoryEditor มีรูป/โน้ตยังไม่บันทึก
  - ทดสอบอัตโนมัติผ่าน + เจ้าของร้านทดสอบในเครื่องแล้ว · tag สำรอง `backup/before-unsaved-form-fixes` · tag `release/unsaved-forms`
- tag `release/customer-web-redesign` + zip อยู่ที่ commit `881c2c3` (ก่อนแก้ 3 ข้อ) · bundle `salon-crm-full-history.bundle` อัปเดตหลังแก้แล้ว

## 2. คำถามที่ยังค้างกับเจ้าของร้าน

1. หน้าจอง: ต้องล็อกอินก่อนเลือกบริการ/เวลา (เหมือนเดิม) หรือเลือกก่อนแล้วล็อกอินตอนยืนยัน (ตาม spec)
2. อนุมัติข้อความนโยบายหน้าสมัคร (ขั้นที่ 3)
3. `GET /api/me` ส่ง `notes`/`allergies` ที่พนักงานเขียนกลับไปให้ลูกค้าเห็น (มีมาก่อนแล้ว) จะซ่อนไหม
4. ช่าง 5 คนแต่เปิดโต๊ะ 4 ตัว → จองออนไลน์ได้สูงสุด 4 นัดต่อช่วงเวลา จะเปิดโต๊ะเพิ่มไหม
5. ยังไม่มีแพ็กเกจที่เปิดขาย (Voucher เก่า 9 ใบหยุดขายแล้ว) — เจ้าของร้านต้องสร้างแพ็กเกจจริงเอง หน้าบัตรของขวัญจึงจะมีของ
6. ลบ `SHOP_OPEN` บน Render ได้ (ใช้ `SHOP_HOURS` แทน ค่าเริ่มต้นตรงกับร้านแล้ว)
7. บัญชีพนักงานที่ถูกล็อกเพราะใส่รหัสผิด: เครื่องที่ล็อกอินค้างอยู่ยังใช้ต่อได้ไม่เกิน 15 นาที จะให้ตัดทันทีไหม (ข้อเสีย: ใครแกล้งใส่รหัสผิดก็เตะคนที่กำลังทำงานออกได้)
8. แก้ไขบิลที่ใช้แพ็กเกจซึ่งหมดอายุไปแล้ว ใช้แพ็กเกจเดิมซ้ำไม่ได้ จะยอมให้ใช้ไหม

## 3. งานเล็กที่ยังไม่แก้ (จาก review)

> 22 ธ.ค.: BUG-01..18 แก้ครบและรวมเข้า main แล้ว (ดูหัวข้อสถานะใน `docs/RECHECK-2026-12.md`) · UX-01..21 แก้แล้วใน `feat/ux-round` · ผลตรวจทั้งแบรนช์ของหัวหน้างาน (คัดเรื่องเล็ก 39 ข้อ) เก็บที่ `C:\D_Drive\salon-crm-backups\final-review-bugfix-recheck-c7acc91.md`

- เปิดนัดสถานะ DONE กลับมา ไม่ตรวจเวลาเปิดร้าน/นัดซ้อน (ตรวจเฉพาะนัด CANCELLED) (`server/src/modules/booking.js:296`)
- แดชบอร์ด "ใช้มากสุด 7 วัน" เรียงรวมหน่วยต่างกัน (ml / g / ชิ้น) เทียบกันตรง ๆ ไม่ได้ (`server/src/modules/admin.js`)
- `PATCH /api/appointments/:id` ส่ง `staff_id: null` แล้วไม่ล้างช่าง (ยังไม่มีหน้าจอไหนใช้)
- README เก่า (จำนวนเทส, Voucher แบบ A/B/C) · `SHOP_HOURS` ไม่มีใน `server/.env.example`
- BUG-16 ยังไม่มีเทสกรณีลูกค้าเปลี่ยนไปเลือกคนที่ไม่ใช่ช่าง (ฐานทดสอบมี Manager คนเดียว)
- เทส server ที่เซ็น token `sub:1 role:'staff'` ตอนนี้ทำงานเป็น admin (BUG-07 อ่าน role จากฐานข้อมูล) — ควรเปลี่ยนไปใช้ staff จริง
- body-parser error อื่น (415, request aborted) ยังได้ 500/ข้อความอังกฤษ (`server/src/app.js`)
- หลัง deploy ถ้า Render ใช้ host `-pooler` ให้เช็ค `SHOW TimeZone` หนึ่งครั้ง
- commit บางอันลงท้าย `Co-Authored-By: Claude Sonnet 5.5` (โมเดลที่ทำจริง) ไม่ตรงกฎข้อ 4 — แก้ข้อความก่อน push ถ้าต้องการให้เหมือนกันหมด (Ruling R6)
- ลบลูกค้าทดสอบ 0990001101, 0990001102 (สร้างตอนทดสอบในเบราว์เซอร์ นัดยกเลิกแล้ว)
- ดู `Final: minor (deferred)` ใน `.superpowers/sdd/2026-12-09-service-packages/progress.md` (ถ้ายังอยู่) หรือข้อความสรุปท้ายงานแพ็กเกจ

## 4. กฎที่ต้องทำตามทุกครั้ง

- commit ในเครื่องได้ **ห้าม `git push`** จนกว่าเจ้าของร้านทดสอบในเครื่องแล้วสั่ง
- ก่อนแก้งานใหญ่: tag + zip + dump ข้อมูล Neon เป็น JSON แล้วจดใน `docs/BACKUPS.md` (โฟลเดอร์ `C:\D_Drive\salon-crm-backups\`)
- Neon เป็นข้อมูลทดลอง: **ล้าง/รีเซ็ต/seed ใหม่ได้แล้ว (เจ้าของร้านอนุญาต 22 ธ.ค.) จนกว่าข้อมูลจริงของร้านจะเข้ามา — ต้อง dump ก่อนทุกครั้ง** (`cd e2e && npm run dump -- <label>` เช่น `-- before-wipe` แล้วจดใน `docs/BACKUPS.md`) · `server/test/core.test.js` ล้างฐานข้อมูล รันกับ Neon ได้เฉพาะช่วงนี้และหลัง dump · พอมีข้อมูลจริงแล้ว กลับไปใช้กฎเดิม: เพิ่มอย่างเดียว ห้ามล้าง และถามเจ้าของร้านก่อน
- ห้ามเปลี่ยน: เบอร์ 099-239-9535, LINE `https://lin.ee/8wBuZTO`, Google Maps, ข้อความ About, ชื่อ MY88 SALON
- **การทดสอบต้องไม่ส่งอะไรไป LINE ของร้าน** (เจ้าของร้านย้ำ 24 ธ.ค.): ใส่ `LINE_CHANNEL_ACCESS_TOKEN= CLOUDINARY_URL=` ทุกครั้งที่รันเทส/seed/เซิร์ฟเวอร์ทดสอบ
- ห้าม commit `.env` และ `neon-data-*.json` (มีรหัสผ่าน hash)
- commit message ลงท้าย `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`

## 5. เปิดระบบในเครื่อง

| อะไร | คำสั่ง | URL |
|---|---|---|
| API | `npm run dev:server` (หรือ `cd server && node src/index.js`) | http://localhost:4000 |
| เว็บพนักงาน | `npm run dev:web` | http://localhost:5173 |
| เว็บลูกค้า | `npm run dev:customer` | http://localhost:5174 |
| ชุดทดลองสแกนรับของ (https ให้มือถือเปิดกล้องได้) | `npm run trial` | http://localhost:5901 |

`CORS_ORIGINS` ใน `server/.env` มี 5173 และ 5174 อยู่แล้ว

## 6. เทสต์

```bash
cd server && TEST_DATABASE_URL=postgres://postgres:postgres@localhost:5433/salon_test LINE_CHANNEL_ACCESS_TOKEN= CLOUDINARY_URL= npm test   # 262/262 (ต้องเปิดฐานทดสอบก่อน: node C:/D_Drive/salon-crm-testdb/start.mjs) ไฟล์เก่าบางไฟล์ยังต่อ Neon (Ruling R5)
cd customer-web && node --test tests/*.test.cjs                                              # 100/100
node --test web/src/lib/*.test.js                                                            # 90/90
node --test mobile/src/lib/*.test.mjs                                                        # 6/6
npm --prefix web run build
```

**ชุดเทสจำลองผู้ใช้ (Playwright, `e2e/`)** — เปิด API + เว็บพนักงาน + เว็บลูกค้าเองบนพอร์ต 4000/5173/5174 (ปิด dev server ที่เปิดค้างไว้ก่อน ไม่งั้นรันไม่ขึ้น) · LINE/Cloudinary ถูกปิดอัตโนมัติ · บล็อกเว็บจริงทุก request · ใช้ Neon ฐานเดียวกับเว็บจริง (สร้างข้อมูลทดสอบเพิ่มทุกรอบ)

```bash
cd e2e && npm install && npx playwright install chromium     # ครั้งแรกครั้งเดียว
cd e2e && npx playwright test                                 # ทั้งชุด 636 เทส ราว 45 นาที (รอบ 22 ธ.ค. บน Neon, run-8) ตอนนี้ข้อที่ตกต้องเป็น @UX-xx เท่านั้น (บั๊กแก้แล้ว) · สรุปชื่อที่ตก: PLAYWRIGHT_JSON_OUTPUT_NAME=results/run-N.json npx playwright test --reporter=list,json แล้ว node scripts/failed-titles.mjs results/run-N.json
cd e2e && npx playwright test --project=api                   # เฉพาะ API (เร็ว)
cd e2e && npx playwright test -g "@BUG-06"                    # เทสของบั๊กข้อเดียว (ใช้ยืนยันหลังแก้)
cd e2e && npx playwright show-report                          # ดูผลรอบล่าสุด (ภาพ/trace ของข้อที่ตก)
node e2e/scripts/check-report-tags.mjs                        # รหัสในรายงาน = ป้ายในเทส = e2e/results/bugs.md
cd e2e && npx playwright test -c playwright.ux.config.mjs     # เดินงานที่ทำบ่อย 6 งาน + ถ่ายภาพไว้ที่ e2e/results/ux/
```
ชุด e2e ไม่ลบข้อมูลที่สร้าง แต่ก่อนเริ่มทุกครั้ง `e2e/global-setup.mjs` จะยกเลิกนัดที่ยังรออยู่ (วันนี้ขึ้นไป) ของลูกค้าทดสอบ (อีเมล `@example.test`) ผ่าน API พนักงาน เพื่อให้มีคิวว่างพอ — ลูกค้าจริง/ลูกค้า seed ไม่โดน · ถ้าวันหนึ่งใช้อีเมล `@example.test` กับลูกค้าจริง ต้องแก้ตรงนี้ก่อน
**ข้อควรระวังเรื่องข้อมูลและความซ้ำได้ของเทส**
- ข้อมูลที่ชุดเทสทิ้งไว้/เปลี่ยน (บิลวันที่ 30 พ.ย. 19 ใบ, โปร "ทดสอบแอดมิน โปร…" 15% ช่วง 24–26 ธ.ค., บาร์โค้ดปลอด `885…` ทุกสินค้า, อ่านแจ้งเตือนทั้งหมดของทุกคน, นัดที่ถูกยกเลิกกลางรัน, UX walk รวม PO ฿0): ดูกล่องใน `docs/RECHECK-2026-12.md` ข้อ 4 — บาร์โค้ด `885…` สำคัญกับงานแอปสแกน
- `uniquePhone` (`e2e/lib/accounts.mjs`: 099 + นาฬิกา 6 หลักทุก 10 มิลลิวินาที + เลขสุ่ม 1 หลัก) วนซ้ำทุก ~2.78 ชม. ขยายไม่ได้เพราะเบอร์ต้อง 10 หลัก และมีลูกค้า `@example.test` 1,294 คน (เพิ่มทุกรอบ) — เบอร์ชนจนได้ 409 หลุด ๆ เป็นไปได้ ถ้าเจอให้รันซ้ำเฉพาะไฟล์นั้น
- เทสที่เทียบยอดในฐานกับยอดบนจอ อาจแกว่งถ้ามีคนใช้เว็บพนักงานจริงบน Neon เดียวกันระหว่างรัน — อย่ารันตอนร้านเปิดใช้งานจริง
- ผลที่ยืนยันว่าตกชุดเดียวกัน (555/78 ซ้ำ 3 รอบ) มาจากการรันช่วงเช้าเท่านั้น ยังไม่ได้ยืนยันรันช่วงบ่าย/ค่ำ (เวลาปิดร้านมีผลกับเทสจองวันนี้)
แก้บั๊กข้อไหนแล้ว เทสที่ติดป้ายข้อนั้นจะผ่าน → ลบข้อนั้นออกจากรายงาน/`bugs.md` และเอาป้ายออกจากชื่อเทส (สคริปต์ check-report-tags ช่วยเช็ค)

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

**แพ็กเกจบริการ (9 ธ.ค.)**
- server: `lib/vouchers.js` (แม่แบบ + ตรวจ), `modules/customers.js` (`sellPackage`, `customerVouchers` = ใช้ไป/มูลค่า/ประวัติ), `modules/pos.js` (`computeBill`, `checkoutSession`, `voidOrder`), `modules/stock.service.js` `addServiceLine` + `POST /api/sessions/:id/services` ใน `modules/booking.js`
- เว็บพนักงาน: `pages/admin/Vouchers.jsx`, `lib/voucher-form.js`, `lib/packages.js` (`cardSummary`, `usableForBill`, `packageSavings`), `pages/staff/Session.jsx` (`ServiceAdd`, เช็คบิล), `CustomerProfile.jsx`, `Receipt.jsx`
- มือถือ: `lib/packages.js`, `app/session/[id].js`, `app/customer/[id].js`, `app/(customer)/vouchers.js`
- เว็บลูกค้า: `catalog.js` (`packageLines`, `savings`), `gift-voucher.js`, `gift-packages.js`, `account.js` · ห้ามใช้ตัว × ในซอร์สเว็บลูกค้า (เทสต์ ui-icons)
- เทสต์: `server/test/packages.test.js`, `vouchers.test.js`, `session-services.test.js`

**แก้ไขบิล (9 ธ.ค.)**
- server: `modules/pos.js` `correctOrder` + `POST /api/orders/:id/correct` (Manager), `listOrders`, `receipt(orderId, db)` คืน `corrects`/`corrected_by`; `lib/corrections.js` (SQL ความเชื่อมโยง); `modules/booking.js` `openSession` (แยกจาก route) ไม่นับบิลแก้ไขตอนเช็คลูกค้าซ้ำ, `sessionDetail` คืน `corrects`
- เว็บพนักงาน: `lib/bills.js` (`receiptNo`, `voidLine`), `pages/staff/Orders.jsx` (ปุ่มแก้ไขบิล/ถอยบิล, ป้าย), `Receipt.jsx`, `Session.jsx` (หัวข้อ/แถบบิลแก้ไข) · มือถือ: หัวข้อ Session ไม่มีโต๊ะ
- เทสต์: `server/test/bill-correction.test.js`

## 8. เอกสารอ้างอิง

- สรุปการแก้ทุกรอบ: `docs/CHANGES-2026-12.md` (ข้อ 23 = เว็บลูกค้าใหม่, ข้อ 24 = แพ็กเกจบริการ, ข้อ 25 = แก้ไขบิล, ข้อ 26 = ฟอร์มไม่หาย รอบ 2 — แต่ละข้อมีรายการทดสอบของเจ้าของร้าน)
- spec: `docs/superpowers/specs/2026-12-08-customer-web-redesign-design.md` · plan: `docs/superpowers/plans/2026-12-08-customer-web-redesign.md`
- การตัดสินใจระหว่างทำ (ทุกบรรทัด `Ruling:`): `.superpowers/sdd/2026-12-08-customer-web-redesign/progress.md` (ไม่อยู่ใน git)
- จุดสำรอง: `docs/BACKUPS.md` (ข้อ 23–28)

## 9. แพ็กเกจบริการ (Voucher) ทำงานยังไง

- **แม่แบบ** (ตาราง `vouchers`, หน้า ผู้ดูแลระบบ › Voucher): ชื่อ, บริการ 1 อย่าง (`service_id`), จำนวนครั้ง (`uses` 1–100), ราคาขาย, อายุ (`validity_months` 1–60), คำอธิบาย (ไม่บังคับ แสดงอย่างเดียว)
  - แม่แบบเก่า (`service_id` ว่าง = A/B/C) หยุดขายแล้ว เปิดขายไม่ได้จนกว่าจะ "แก้เป็นแพ็กเกจ"
- **ขาย** (`POST /api/customers/:id/vouchers` → `sellPackage`): สร้าง `customer_vouchers` (option 'C', `remaining_treatments` = `total_uses` = uses, `service_id`, หมดอายุ = วันซื้อ + เดือน) + บิลขายแยก · แก้แม่แบบทีหลัง: ครั้ง/ราคา/อายุ ไม่กระทบบัตรที่ขายแล้ว แต่ชื่อ/คำอธิบายบนบัตรอ่านจากแม่แบบ (เปลี่ยนตาม) · แม่แบบที่ขายแล้วเปลี่ยน `service_id` ไม่ได้ (409) รวมถึงแปลงแบบเก่า
- **ใช้ตอนจ่าย** (`computeBill` ใน `pos.js`): บิลต้องมีบรรทัด SERVICE ของบริการนั้น → ส่วนลด = ราคาต่อหน่วยสูงสุดของบรรทัดนั้น (ไม่เกินยอดหลังโปรฯ) ใช้ 1 ครั้ง · บิลละ 1 แพ็กเกจ · ถอยบิลคืน 1 ครั้ง
  - ปฏิเสธ: บัตรคนอื่น, บัตรแบบเก่า, หมดอายุ/ปิด, ใช้ครบ, บิลไม่มีบริการของแพ็กเกจ, โปรฯ ทำให้ยอดเหลือ ฿0 แล้ว
- **ดู**: `customerVouchers` คืน `used_count`, `used_value` (รวม `orders.voucher_amount` ของบิลที่ COMPLETED), `uses_history`, `usable`, `legacy`
- **บริการที่ไม่มี Preset** (เช่น ตัดผม) ใส่บิลได้ด้วย `POST /api/sessions/:id/services` (ปุ่ม "เพิ่มบริการ (ไม่ตัดสต๊อก)") ไม่ตัดสต๊อก
- ลูกค้าเห็นบัตรที่เว็บลูกค้า › บัญชีของฉัน › บัตรของขวัญ (`GET /api/me/vouchers`) · หน้าบัตรของขวัญแสดงแพ็กเกจที่ขายอยู่ ซื้อผ่าน LINE

## 10. แก้ไขบิลทำงานยังไง

- **แก้ไขบิล** (`correctOrder`, Manager): บิลต้อง COMPLETED และมาจาก Session (บิลขายแพ็กเกจแก้ไม่ได้ → ถอยบิล) และยังไม่ถูกแก้
  1. `voidOrder` บิลเดิม (คืนแพ็กเกจ/เครดิต, ใส่ผู้ถอย+เหตุผล)
  2. Session ใหม่ `table_number` = NULL (ไม่ขึ้นหน้าโต๊ะ) + บิล IN_SERVICE ที่ `corrects_order_id` = บิลเดิม (unique: บิลละ 1 ใบแก้)
  3. คัดลอก `order_details` ทุกบรรทัด ไม่ตัดสต๊อก และย้าย `service_history` (order_detail_id + session_id) ไปบรรทัด/Session ใหม่ → ลบบรรทัดบริการในบิลใหม่คืนเคมีได้ถูก
  4. audit `CORRECT_ORDER`
- จากนั้นแก้/จ่ายผ่านหน้า Session และ route เดิมทั้งหมด · บิลที่ถอยไม่นับยอด บิลใหม่นับตามจริง
- รายการบิล (`listOrders`) แสดงบิลแก้ไขที่ค้างจ่าย (IN_SERVICE + corrects_order_id) ด้วย
