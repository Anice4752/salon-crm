# สรุปการสำรองข้อมูลและเวอร์ชันของระบบ Salon CRM

เอกสารนี้บอกว่าสำรองอะไรไว้ ตอนไหน และแต่ละเวอร์ชันมีอะไร ใช้ดูก่อนย้อนกลับเวอร์ชัน

- Repo: https://github.com/Anice4752/salon-crm
- โฟลเดอร์สำรองในเครื่อง: `C:\D_Drive\salon-crm-backups\`
- รายละเอียดการแก้ไขแต่ละรอบ: `docs/CHANGES-2026-12.md`

---

## จุดสำรอง (เรียงจากเก่าไปใหม่)

| ลำดับ | วันที่ | Git tag | Commit | ไฟล์ zip | สถานะของระบบ ณ จุดนั้น |
|---|---|---|---|---|---|
| 1 | 6 ธ.ค. 2026 | `backup/before-ux-audit` | `cb0147f` | `salon-crm-before-ux-audit-cb0147f.zip` | มีปฏิทินรายเดือน + แก้เวลาเพี้ยน 7 ชม. แล้ว แต่ยังไม่แก้ UX/QA |
| 2 | 6 ธ.ค. 2026 | `release/ux-audit` | `e8e4c76` | `salon-crm-after-ux-audit-e8e4c76.zip` | แก้ UX/QA ครบ (C1–C2, M1–M6, Minor) |
| 3 | 7 ธ.ค. 2026 | `backup/before-db-photos` | `79fb13d` | `salon-crm-before-db-photos-79fb13d.zip` | เหมือนข้อ 2 + เอกสารสรุป `CHANGES-2026-12.md` รูปยังเก็บบนดิสก์ (`server/uploads`) |
| 4 | 7 ธ.ค. 2026 | `release/db-photos` | (commit ที่มีไฟล์นี้) | `salon-crm-after-db-photos.zip` | รูป Before/After เก็บในฐานข้อมูล (ตาราง `photos`) — เวอร์ชันที่ deploy ก่อนรอบ 7 ธ.ค. (ข้อ 13) |
| 5 | 7 ธ.ค. 2026 | `backup/before-ux-level1` | `6ec6764` | `salon-crm-before-ux-level1-6ec6764.zip` | เหมือนข้อ 4 ก่อนเริ่มแก้ UX ระดับ 1 + ช่องแพ้สาร |
| 6 | 7 ธ.ค. 2026 | (ไม่มี tag แยก) | `7b3491a` | — | UX ระดับ 1 + ช่องแพ้สาร — ไม่ได้ขึ้นระบบแยก รวมอยู่ใน release ข้อ 13 |
| 7 | 7 ธ.ค. 2026 | `backup/before-booked-service` | `7b3491a` | `salon-crm-before-booked-service-7b3491a.zip` | เหมือนข้อ 6 (UX ระดับ 1 อยู่ใน `main` ในเครื่อง ยังไม่ push) ก่อนเริ่มงาน "เปิดโต๊ะแล้วเห็นบริการที่จอง" |
| 8 | 7 ธ.ค. 2026 | `backup/before-photo-zoom` | `1f00ab7` | `salon-crm-before-photo-zoom-1f00ab7.zip` | UX ระดับ 1 + บริการที่จอง (ใน `main` ในเครื่อง ยังไม่ push) ก่อนเริ่มงาน "กดดูรูปขยาย" |
| 9 | 7 ธ.ค. 2026 | `backup/before-edit-formula` | `4a8497b` | `salon-crm-before-edit-formula-4a8497b.zip` | เฟส 1–3 (ใน `main` ในเครื่อง ยังไม่ push) ก่อนเริ่มงาน "แก้สูตรระหว่างทำ" |
| 10 | 7 ธ.ค. 2026 | `backup/before-birthdays` | `d9bf008` | `salon-crm-before-birthdays-d9bf008.zip` | เฟส 1–4 (ใน `main` ในเครื่อง ยังไม่ push) ก่อนเริ่มงาน "วันเกิดลูกค้า" |
| 11 | 7 ธ.ค. 2026 | `backup/before-ux-levels-2-3` | `72725c9` | `salon-crm-before-ux-levels-2-3-72725c9.zip` | เฟส 1–5 + ป้ายนับถอยหลังวันเกิด (ใน `main` ในเครื่อง ยังไม่ push) ก่อนเริ่มงาน "UX ระดับ 2–3" |
| 12 | 7 ธ.ค. 2026 | (ข้อมูล Neon) | — | `neon-service_categories-6-before-delete-2026-12-07.json` | แถว `service_categories` #6 "บริการทดสอบคีย์บอร์ด" ที่สคริปต์ตรวจสร้างโดยไม่ตั้งใจ สำรองแล้วลบ (ไม่มีบริการอ้างถึง ไม่มีแถว audit) |
| 13 | 7 ธ.ค. 2026 | `release/ux-and-salon-features` | (commit ที่มีไฟล์นี้) | `salon-crm-after-ux-and-salon-features.zip` | เฟส 1–6 ครบ (UX ระดับ 1–3, แพ้สาร, บริการที่จอง, รูปใหญ่, แก้สูตร, วันเกิด) — **เวอร์ชันที่ขึ้น deploy อยู่ตอนนี้** สรุปใน `docs/RELEASE-2026-12-07.md` |
| 14 | 7 ธ.ค. 2026 | `backup/before-demo-reseed` | `fd5d61e` | `salon-crm-before-demo-reseed-fd5d61e.zip` + `neon-data-before-demo-reseed-2026-12-07.json` | เหมือนข้อ 13 (push แล้ว) ก่อนล้างข้อมูลและแก้ปุ่มบนมือถือ — ไฟล์ JSON คือข้อมูล Neon ทั้งหมดก่อนล้าง |
| 15 | 7 ธ.ค. 2026 | `release/demo-data-and-mobile-fixes` | (commit ที่มีไฟล์นี้) | `salon-crm-after-demo-data-and-mobile-fixes.zip` | ข้อมูลทดสอบชุดใหม่ + ปุ่มบนมือถือ + ไม่เตะออกเมื่อเซิร์ฟเวอร์ยุ่ง (`CHANGES-2026-12.md` ข้อ 16) — push ขึ้น `main` แล้ว 7 ธ.ค. 2026 (เจ้าของร้านทดสอบบนเครื่องแล้ว) |
| 16 | 8 ธ.ค. 2026 | `backup/before-readonly-formula` | `3d1b9d6` | `salon-crm-before-readonly-formula-3d1b9d6.zip` | เหมือนข้อ 15 (push แล้ว) ก่อนทำสูตรในหน้า Session ให้อ่านอย่างเดียว |
| 17 | 8 ธ.ค. 2026 | `release/readonly-formula` | (commit ที่มีไฟล์นี้) | `salon-crm-after-readonly-formula.zip` | สูตรอ่านอย่างเดียว + ช่อง "สภาพเส้นผม / โน้ตการทำ" (`CHANGES-2026-12.md` ข้อ 17) — push ขึ้น `main` แล้ว 8 ธ.ค. 2026 (เจ้าของร้านทดสอบบนเครื่องแล้ว) |
| 18 | 8 ธ.ค. 2026 | `backup/before-stock-adjust-packs` | `e007766` | `salon-crm-before-stock-adjust-packs-e007766.zip` | เหมือนข้อ 17 ก่อนแก้กล่องปรับสต๊อก |
| 19 | 8 ธ.ค. 2026 | `release/stock-adjust-packs` | (commit ที่มีไฟล์นี้) | `salon-crm-after-stock-adjust-packs.zip` | ข้อ 17 + ทิ้งของเสีย/ปรับยอดนับเป็นขวดได้ และปิดกล่องแล้วค่าที่กรอกหาย (`CHANGES-2026-12.md` ข้อ 18) — push ขึ้น `main` แล้ว 8 ธ.ค. 2026 (เจ้าของร้านทดสอบบนเครื่องแล้ว) |
| 20 | 8 ธ.ค. 2026 | `backup/before-customer-web` | `932c47a` | `salon-crm-before-customer-web-932c47a.zip` + `neon-data-before-customer-web-2026-12-08.json` | เหมือนข้อ 19 (push แล้ว) + เอกสารออกแบบและแผน customer-web — ก่อนเพิ่มคอลัมน์ใน Neon และทำเว็บลูกค้า; JSON คือข้อมูล Neon ทุกตาราง (29 ตาราง รวมรูป ~0.7 MB) |
| 21 | 8 ธ.ค. 2026 | `release/customer-web` | `aabe772` | `salon-crm-after-customer-web-aabe772.zip` | เว็บลูกค้า customer-web (ดีไซน์ MY88 + ข้อมูลจริง), server รองรับอีเมล/หลายบริการ/catalog สาธารณะ, เว็บพนักงานแสดงข้อมูลใหม่ — push แล้ว 8 ธ.ค. 2026 (หลังเจ้าของร้านเทส + แก้กันจองทับเวลา `21d4ad2`; ดู CHANGES ข้อ 20); Neon เพิ่มคอลัมน์แล้วตั้งแต่ข้อ 20 (ไม่มีข้อมูลเปลี่ยนเพิ่ม จึงไม่ได้ dump ใหม่) |
| 22 | 8 ธ.ค. 2026 | `backup/before-voucher-admin` | `72bc3c0` | `salon-crm-before-voucher-admin-72bc3c0.zip` + `neon-data-before-voucher-admin-2026-12-08.json` | เว็บลูกค้าขึ้น Vercel แล้ว (push แล้ว) — ก่อนเพิ่มคอลัมน์ `vouchers.is_active` และหน้าจัดการ Voucher; JSON คือข้อมูล Neon ทุกตาราง (30 ตาราง ~1 MB) |
| 23 | 8 ธ.ค. 2026 | `backup/before-customer-web-redesign` | `40979e8` | `salon-crm-before-customer-web-redesign-40979e8.zip` + `neon-data-before-customer-web-redesign-2026-12-08.json` | เหมือนข้อ 22 (push แล้วถึง `6167141`) + เอกสารออกแบบ/แผน "ย้ายดีไซน์ใหม่ของเพื่อน + จองโต๊ะ" — ก่อนแก้เวลาเปิดร้าน กันจองทับ เพิ่มโต๊ะ/ข้อมูลสุขภาพใน Neon; JSON คือข้อมูล Neon ทุกตาราง (30 ตาราง ~1 MB) งานทำบน branch `feat/customer-web-redesign` |
| 24 | 8 ธ.ค. 2026 | `release/customer-web-redesign` | (commit ที่มีไฟล์นี้) | `salon-crm-after-customer-web-redesign.zip` | เว็บลูกค้าดีไซน์ใหม่ (`4964a47`) + จองโต๊ะ + ข้อมูลสุขภาพมีประวัติ + เวลาจองรายวัน + สมัครทางเดียว (`CHANGES-2026-12.md` ข้อ 23) — แบรนช์ `feat/customer-web-redesign` **ยังไม่ push** รอเจ้าของร้านทดสอบในเครื่อง |
| 25 | 9 ธ.ค. 2026 | `backup/before-service-packages` | `3a6b559` | `salon-crm-before-service-packages-3a6b559.zip` + `neon-data-before-service-packages-2026-12-09.json` | เหมือนข้อ 24 + แก้ 3 ข้อจาก review + เอกสารออกแบบแพ็กเกจบริการ (แบรนช์ `feat/service-packages` ยังไม่ push) ก่อนเปลี่ยน Voucher A/B/C เป็นแพ็กเกจบริการ |
| 26 | 9 ธ.ค. 2026 | `release/service-packages` | (commit ที่มีไฟล์นี้) | `salon-crm-after-service-packages.zip` | Voucher แบบง่าย = แพ็กเกจบริการ (บริการ × ครั้ง, อายุเดือน, คำอธิบาย) + ปุ่มเพิ่มบริการไม่ตัดสต๊อก (`CHANGES-2026-12.md` ข้อ 24) — migration `2026-12-09-service-packages.sql` รันบน Neon แล้ว (ย้อนข้อมูลด้วย JSON ข้อ 25) · แบรนช์ `feat/service-packages` **ยังไม่ push** รอเจ้าของร้านทดสอบ |
| 27 | 9 ธ.ค. 2026 | `backup/before-bill-correction` | `4b6e6b1` | `salon-crm-before-bill-correction-4b6e6b1.zip` + `neon-data-before-bill-correction-2026-12-09.json` | เหมือนข้อ 26 + แก้ 2 ข้อจาก review แพ็กเกจ + เอกสารออกแบบ/แผน "แก้ไขบิล" — ก่อนเพิ่มคอลัมน์ `orders.corrects_order_id` และให้ `service_sessions.table_number` ว่างได้ใน Neon (JSON 31 ตาราง ~1 MB) · แบรนช์ `feat/bill-correction` (ต่อจาก `feat/service-packages`) ยังไม่ push |
| 28 | 9 ธ.ค. 2026 | `release/bill-correction` | (commit ที่มีไฟล์นี้) | `salon-crm-after-bill-correction.zip` | ปุ่ม "แก้ไขบิล" (ถอย + เปิดบิลใหม่พร้อมรายการเดิม) + แสดงใครถอย/เพราะอะไร (`CHANGES-2026-12.md` ข้อ 25) — migration `2026-12-09-bill-correction.sql` รันบน Neon แล้ว (ย้อนข้อมูลด้วย JSON ข้อ 27) · push ขึ้น `main` แล้ว 9 ธ.ค. 2026 (`f48baa1`) |
| 29 | 22 ธ.ค. 2026 | `backup/before-final-recheck` | `33c9df0` | `salon-crm-before-final-recheck-33c9df0.zip` + `neon-data-before-final-recheck-2026-12-22.json` + `neon-schema-before-final-recheck-2026-12-22.json` | ก่อนล้าง Neon เพื่อตรวจใหญ่รอบสุดท้าย — ไฟล์ JSON คือข้อมูลทั้งหมดก่อนล้าง (31 ตาราง ~2.6 MB) และไฟล์ schema คือโครงสร้างตาราง/คอนสเตรนต์/ดัชนี |
| 30 | 22 ธ.ค. 2026 | `backup/before-bugfix-recheck` | `5e2db30` | `salon-crm-before-bugfix-recheck-5e2db30.zip` + `neon-data-before-bugfix-recheck.json` + `neon-schema-before-bugfix-recheck.json` | ก่อนแก้บั๊ก BUG-01..18 จากรายงาน RECHECK-2026-12 (แก้โค้ดแอป) — Neon ตอนนี้เป็นข้อมูลทดสอบที่เทสทิ้งไว้ |
| 31 | 22 ธ.ค. 2026 | `release/bugfix-recheck` | (commit ที่ tag ชี้ = commit เอกสารล่าสุดของแบรนช์ `fix/recheck-bugs`) | `salon-crm-release-bugfix-recheck-<sha7>.zip` (sha7 = commit ที่ tag ชี้) | แก้ BUG-01..18 ครบ (ยังไม่ push) · เซิร์ฟเวอร์ 222/222 · e2e `run-8` ตกเฉพาะ @UX · Neon มี migration 3 ไฟล์ของรอบนี้แล้ว (ดูตารางด้านล่าง) · UX-01..21 ยังไม่แก้ |
| 32 | 22 ธ.ค. 2026 | `backup/before-ux-round` | `7b1cdd8` | `salon-crm-before-ux-round.zip` + `neon-data-before-ux-round.json` + `neon-schema-before-ux-round.json` | ก่อนแก้ UX-01..21 |
| 33 | 22 ธ.ค. 2026 | `release/ux-round` | (commit ที่ tag ชี้) | `salon-crm-release-ux-round-<sha7>.zip` | UX-01..21 + บั๊กจากรีวิวรอบ 2 (push พร้อมข้อ 34) — ดู `CHANGES-2026-12.md` ข้อ 27 |
| 34 | 23 ธ.ค. 2026 | `release/late-bookings` | (commit ที่ tag ชี้) | `salon-crm-release-late-bookings-<sha7>.zip` + `neon-data-before-push-late-bookings.json` + `neon-schema-before-push-late-bookings.json` | เปิดโต๊ะจากนัดปุ่มเดียว + ลูกค้าสาย/ไม่มาตามนัด — ดู `CHANGES-2026-12.md` ข้อ 28 |
| 35 | 23 ธ.ค. 2026 | `release/return-retail-stock` | (commit ที่ tag ชี้) | `salon-crm-release-return-retail-stock-<sha7>.zip` + `neon-data-before-push-return-stock.json` + `neon-schema-before-push-return-stock.json` | ยกเลิก/ถอยบิลแล้วสินค้าหน้าร้านกลับเข้าสต๊อก — ดู `CHANGES-2026-12.md` ข้อ 29 |
| 36 | 23 ธ.ค. 2026 | `release/birthday-warning` | (commit ที่ tag ชี้) | `salon-crm-release-birthday-warning-<sha7>.zip` + `neon-data-before-push-birthday-warning.json` + `neon-schema-before-push-birthday-warning.json` | เตือนโปรวันเกิด + ยินยอมข้อมูลสุขภาพเฉพาะคนที่กรอก — ดู `CHANGES-2026-12.md` ข้อ 30 |
| 37 | 24 ธ.ค. 2026 | `backup/before-code-review-fixes` | `24063b8` | `salon-crm-before-code-review-fixes-24063b8.zip` + `neon-data-before-code-review-fixes.json` + `neon-schema-before-code-review-fixes.json` | ก่อนแก้บั๊กจากการอ่านโค้ดทั้งระบบ — ดู `CHANGES-2026-12.md` ข้อ 31 |
| 38 | 24 ธ.ค. 2026 | `release/code-review-fixes` | (commit ที่ tag ชี้) | `salon-crm-release-code-review-fixes-<sha7>.zip` + `neon-data-before-push-code-review-fixes.json` + `neon-schema-before-push-code-review-fixes.json` | แก้บั๊กจากการอ่านโค้ดทั้งระบบ — ดู `CHANGES-2026-12.md` ข้อ 31 |
| 39 | 24 ธ.ค. 2026 | `backup/before-receive-goods` | `882b958` | `salon-crm-before-receive-goods-882b958.zip` + `neon-data-before-receive-goods.json` + `neon-schema-before-receive-goods.json` | ก่อนทำสแกนรับของเข้าร้าน — ดู `CHANGES-2026-12.md` ข้อ 32 |
| 40 | 24 ธ.ค. 2026 | `release/receive-goods` | (commit ที่ tag ชี้) | `salon-crm-release-receive-goods-<sha7>.zip` + `neon-data-before-push-receive-goods.json` + `neon-schema-before-push-receive-goods.json` | สแกนรับของเข้าร้าน + พิมพ์ QR สินค้า ขึ้นเว็บจริง — ดู `CHANGES-2026-12.md` ข้อ 32 |
| 41 | 24 ธ.ค. 2026 | `release/own-barcodes` | (commit ที่ tag ชี้) | `salon-crm-release-own-barcodes-<sha7>.zip` + `neon-data-before-push-own-barcodes.json` + `neon-schema-before-push-own-barcodes.json` | ตั้งเลขบาร์โค้ดเอง + เตือนเลขผิด + พิมพ์แท่ง ขึ้นเว็บจริง (ไม่แก้ฐานข้อมูล) — ดู `CHANGES-2026-12.md` ข้อ 33 |
| 42 | 30 ธ.ค. 2026 | `backup/before-table-booking-link` | `057b69f` | `before-table-booking-link-057b69f.zip` + `neon-data-before-table-booking-link.json` + `neon-schema-before-table-booking-link.json` | ก่อนเชื่อมการจองกับสถานะโต๊ะ และก่อนทดสอบบน Neon (ไม่แก้โครงฐานข้อมูล) — ดู `CHANGES-2026-12.md` ข้อ 34 |
| 43 | 30 ธ.ค. 2026 | (โค้ด = `580ad9b`) | `580ad9b` | `neon-data-before-auto-no-show.json` + `neon-schema-before-auto-no-show.json` | ก่อนระบบปิดนัดที่ไม่มาเองทำงานบน Neon ครั้งแรก (ปิดนัดทดสอบที่ค้าง 25 นัด) — ดู `CHANGES-2026-12.md` ข้อ 35 |
| 44 | 30 ธ.ค. 2026 | `release/table-booking-link` | (commit ที่ tag ชี้) | `salon-crm-release-table-booking-link-<sha7>.zip` + `neon-data-before-push-table-booking-link.json` + `neon-schema-before-push-table-booking-link.json` | การจองเชื่อมกับสถานะโต๊ะ + ปิดนัดที่ไม่มาเอง ขึ้นเว็บจริง (ไม่แก้โครงฐานข้อมูล) — ดู `CHANGES-2026-12.md` ข้อ 34–35 |
| 45 | 31 ธ.ค. 2026 | (โค้ด = `d7fd046`) | `d7fd046` | `neon-data-before-full-web-test-2026-12-31.json` + `neon-schema-before-full-web-test-2026-12-31.json` | ก่อนทดสอบเว็บทั้งระบบบน Neon (ไม่แก้โค้ดแอปและไม่แก้โครงฐานข้อมูล) |
| 46 | 31 ธ.ค. 2026 | `backup/before-fix-all-2026-12-31` | `9f91b12` | `before-fix-all-2026-12-31-9f91b12.zip` | ก่อนแก้ A1–A15 / B1–B12 (งานในเครื่อง Neon ไม่ถูกแก้ จึงใช้ dump ข้อ 45) · **ก่อน push ต้อง dump Neon ใหม่ แล้วรัน `2026-12-31-fix-all.sql`** — ดู `CHANGES-2026-12.md` ข้อ 36 |
| 47 | 31 ธ.ค. 2026 | `release/fix-all-2026-12-31` | (commit ที่ tag ชี้) | `salon-crm-release-fix-all-<sha7>.zip` + `neon-data-before-push-fix-all.json` + `neon-schema-before-push-fix-all.json` | แก้ A1–A15 / เพิ่ม B1–B12 ขึ้นเว็บจริง (dump ก่อนรัน migration) — ดู `CHANGES-2026-12.md` ข้อ 36 |
| 48 | 31 ธ.ค. 2026 | (โค้ด = `d21aab2`) | `d21aab2` | `neon-data-before-live-test-3roles.json` + `neon-schema-before-live-test-3roles.json` | ก่อนทดสอบ 3 บทบาทบนเว็บจริง (เพิ่มข้อมูลทดสอบเล็กน้อย ดู `LIVE-TEST-2026-12-31.md`) |
| 49 | 31 ธ.ค. 2026 | `backup/before-user-mistakes-2026-12-31` | `01fa9fa` | `code-before-user-mistakes-2026-12-31.zip` | ก่อนแก้ U1–U11 (งานในเครื่อง Neon ไม่ถูกแก้) · **ก่อน push ต้อง dump Neon ใหม่ แล้วรัน `2026-12-31-user-mistakes.sql`** — ดู `CHANGES-2026-12.md` ข้อ 37 |
| 50 | 31 ธ.ค. 2026 | `release/user-mistakes-2026-12-31` | (commit ที่ tag ชี้) | `salon-crm-release-user-mistakes-<sha7>.zip` + `neon-data-before-push-user-mistakes.json` + `neon-schema-before-push-user-mistakes.json` | แก้ U1–U11 ขึ้นเว็บจริง (dump ก่อนรัน migration) — ดู `CHANGES-2026-12.md` ข้อ 37 |

ไฟล์อื่นในโฟลเดอร์สำรอง:

| ไฟล์ | สร้างเมื่อ | มีอะไร |
|---|---|---|
| `salon-crm-full-history.bundle` | อัปเดตล่าสุด 22 ธ.ค. 2026 (หลังข้อ 31 แก้บั๊ก BUG-01..18) | ประวัติ git ทั้งหมดทุก branch และ tag กู้ได้แม้ GitHub หาย: `git clone salon-crm-full-history.bundle salon-crm` |
| `neon-data-2026-12-07.json` | 7 ธ.ค. 2026 (ก่อน commit ข้อ 4) | ข้อมูลทุกตารางบน Neon แบบ JSON (29 ตาราง ~44 KB) เป็นข้อมูลจำลองทั้งหมด |
| `server-env-before-shopname-2026-12-22.bak` | 22 ธ.ค. 2026 | สำเนา `server/.env` ก่อนเปลี่ยน SHOP_NAME เป็น MY88 SALON — **มีรหัสลับ เก็บในเครื่องเท่านั้น** |
| `neon-data-before-ux-level1.json` | 7 ธ.ค. 2026 (ก่อนรัน `fix-allergies.js`) | ข้อมูลทุกตารางบน Neon รวมรูปในตาราง `photos` (~1.5 MB) มีค่า `allergies` เดิมของลูกค้า #4, #5, #6, #13 |

> ⚠️ ไฟล์ `neon-data-*.json` มี password hash ของพนักงาน/ลูกค้า และ refresh token ห้ามอัปโหลดขึ้น GitHub หรือส่งต่อ
> ไฟล์ zip ไม่มี `server/.env` (รหัสฐานข้อมูล, JWT secret) ต้องสำรองแยกเอง

---

## เวอร์ชันก่อนหน้ามีอะไรบ้าง

### เวอร์ชันเริ่มต้น — `8b65c90`
- ระบบ Salon CRM & ERP ครบชุด: เว็บ (React + Vite), มือถือ (Expo), API (Express + PostgreSQL)
- ตัดสต๊อกอัตโนมัติตาม Preset, POS/บิล, Voucher, PromptPay, แจ้งเตือน LINE, รูป Before/After เก็บบนดิสก์หรือ Cloudinary

### ปฏิทินรายเดือน — `3b8cf80` → `fb12118`
- หน้า "คิวนัดหมาย" มีปฏิทินรายเดือนแบบ Google Calendar
- API `GET /api/appointments?from=&to=`

### แก้เวลาเพี้ยน — `cb0147f` (= จุดสำรองที่ 1)
- ทุก connection ตั้ง `Asia/Bangkok` แก้ปัญหาเวลาคลาด 7 ชั่วโมงจาก pooler ของ Neon

### แก้ UX/QA — `e8e4c76` (= จุดสำรองที่ 2)
- แถบแจ้งเน็ตหลุด + ปุ่มลองใหม่, ค้นหาลูกค้าไม่สร้างซ้ำ, error ภาษาไทย, ปฏิทินมือถือครบ 7 วัน
- กล่องข้อความรองรับ Esc/screen reader, ลืมรหัสผ่าน, จำกัดเวลาจองตามเวลาเปิดร้าน, เลิกใช้ prompt/confirm ของเบราว์เซอร์

### เอกสารสรุป — `79fb13d` (= จุดสำรองที่ 3)
- เพิ่ม `docs/CHANGES-2026-12.md` ไม่มีการแก้โค้ด

### รูปในฐานข้อมูล — `release/db-photos` (= จุดสำรองที่ 4)
- รูปเก็บในตาราง `photos` บน Neon ไม่หายเมื่อ deploy ใหม่ ลิงก์เป็น `/api/photos/<uuid>`
- ย่อเป็น WebP ≤ 1280px และหมุนตาม EXIF (`sharp`), อัปโหลดทับแล้วลบรูปเก่า
- ลบโค้ดเก็บไฟล์บนดิสก์และ Cloudinary ออก

### UX + ฟีเจอร์ร้าน — `release/ux-and-salon-features` (= จุดสำรองที่ 13)
- เฟส 1 UX ระดับ 1 + ช่องแพ้สาร, เฟส 2 เปิดโต๊ะเห็นบริการที่จอง, เฟส 3 กดดูรูปใหญ่, เฟส 4 แก้สูตรระหว่างทำ, เฟส 5 วันเกิดลูกค้า (+ ป้ายนับถอยหลัง), เฟส 6 UX ระดับ 2–3
- ไม่มีตารางหรือคอลัมน์ใหม่ สรุปทั้งหมดใน `docs/RELEASE-2026-12-07.md`

### ข้อมูลทดสอบ + ปุ่มบนมือถือ — `release/demo-data-and-mobile-fixes` (= จุดสำรองที่ 15)
- ข้อมูลจำลองชุดใหม่บน Neon, ปุ่มที่กดไม่ได้บนเว็บมือถือ, ไม่เตะออกเมื่อเซิร์ฟเวอร์ยุ่ง (`CHANGES-2026-12.md` ข้อ 16)

### สูตรอ่านอย่างเดียว — `release/readonly-formula` (= จุดสำรองที่ 17)
- หน้า Session แสดงสูตรแบบอ่านอย่างเดียว เปลี่ยนได้ทาง "แก้ไขสูตร" เท่านั้น โน้ตการทำย้ายไปช่อง "สภาพเส้นผม / โน้ตการทำ" และ API ไม่เขียนทับ `formula_notes` อีก (`CHANGES-2026-12.md` ข้อ 17)

### ปรับสต๊อกนับเป็นขวด — `release/stock-adjust-packs` (= จุดสำรองที่ 19)
- กล่อง "รับเข้า/ปรับ" นับเป็นขวด/แพ็กได้ทุกประเภท และปิดกล่องแล้วค่าที่กรอกหาย (`CHANGES-2026-12.md` ข้อ 18)

### แก้บั๊กรอบตรวจใหญ่ — `release/bugfix-recheck` (= จุดสำรองที่ 31)
- แก้ BUG-01..18 จาก `docs/RECHECK-2026-12.md` (ถอยบิลขายแพ็กเกจ, แก้ Preset ที่ใช้แล้ว, ตรวจบัญชีพนักงานทุก request, วันที่โปรโมชัน, error 500 → 400 ภาษาไทย, ลูกค้านั่งสองโต๊ะ, เปิดนัดที่ยกเลิก/เลื่อนนัด, ตรวจ `SHOP_HOURS` ฯลฯ) — รายละเอียด commit ต่อบั๊กอยู่ในหัวไฟล์รายงาน
- ฐานข้อมูล: migration 3 ไฟล์ `2026-12-22-*.sql` รันบน Neon แล้ว (ดูตารางด้านล่าง) · UX-01..21 ยังไม่แก้

### ใช้งานง่ายขึ้นรอบใหญ่ — `release/ux-round` (= จุดสำรองที่ 33)
- UX-01..21 + บั๊กจากรีวิวรอบ 2 (`CHANGES-2026-12.md` ข้อ 27) · ไม่มี migration

### ลูกค้าที่จองไว้ มาสาย/ไม่มา — `release/late-bookings` (= จุดสำรองที่ 34)
- `CHANGES-2026-12.md` ข้อ 28 · ไม่มี migration แต่มีค่าสถานะนัดใหม่ `NO_SHOW`: ถ้าย้อนโค้ดไปก่อนจุดนี้ ต้องเปลี่ยนนัด `NO_SHOW` เป็น `CANCELLED` ก่อน ไม่งั้นหน้าคิวนัดเวอร์ชันเก่าจะเปิดวันนั้นไม่ได้

### คืนสินค้าหน้าร้านเข้าสต๊อกเมื่อยกเลิก — `release/return-retail-stock` (= จุดสำรองที่ 35)
- `CHANGES-2026-12.md` ข้อ 29 · ไม่มี migration ย้อนโค้ดกลับได้เลย

### เตือนโปรวันเกิด + ยินยอมข้อมูลสุขภาพ — `release/birthday-warning` (= จุดสำรองที่ 36)
- `CHANGES-2026-12.md` ข้อ 30 · ไม่มี migration ย้อนโค้ดกลับได้เลย

### แก้บั๊กจากการอ่านโค้ดทั้งระบบ — `release/code-review-fixes` (= จุดสำรองที่ 38, ปัจจุบัน; ก่อนแก้ = 37)
- `CHANGES-2026-12.md` ข้อ 31 · ไม่มี migration ย้อนโค้ดกลับได้เลย

---

## การเปลี่ยนแปลงในฐานข้อมูล (Neon) ที่ย้อนด้วย git ไม่ได้

git ย้อนได้แค่โค้ด ฐานข้อมูลบน Neon ไม่ย้อนตาม รายการที่ทำกับฐานข้อมูลจริง:

| วันที่ | สิ่งที่ทำ | ย้อนกลับอย่างไร |
|---|---|---|
| 6 ธ.ค. 2026 | ซ่อมเวลาที่เพี้ยน 17 แถว | ไม่ต้องย้อน |
| 7 ธ.ค. 2026 | สร้างตาราง `photos` (`server/src/db/migrations/2026-12-07-photos.sql`) | `DROP TABLE photos;` (โค้ดเวอร์ชันเก่าไม่ใช้ตารางนี้ ปล่อยไว้ก็ได้) |
| 7 ธ.ค. 2026 | ล้างลิงก์รูปทดสอบใน `service_history` #1, #3, #5 (ข้อมูลจำลอง) | ไฟล์รูปเดิมถูกลบแล้ว ไม่มีอะไรให้กู้ |
| 7 ธ.ค. 2026 | ล้างช่อง `allergies` ที่เขียนว่าไม่แพ้ (ไม่มี / ไม่มีแพ้อะไร / None) ของลูกค้า #4, #5, #6, #13 เป็นค่าว่าง (`server/src/db/fix-allergies.js`, audit #48–#51) | ค่าเดิมอยู่ใน `oldValue` ของ audit #48–#51 และใน `neon-data-before-ux-level1.json` ไม่จำเป็นต้องย้อน |
| 7 ธ.ค. 2026 | แถว audit ที่ลบไม่ได้จากการทดสอบ: #46–#47 `CREATE_CUSTOMER` (ลูกค้าทดสอบที่ลบแล้ว), #52–#58 `LOGIN` ของ admin | ไม่ต้องย้อน ไม่กระทบข้อมูลร้าน |
| 7 ธ.ค. 2026 | ลบหมวดบริการ #6 "บริการทดสอบคีย์บอร์ด" ที่สคริปต์ตรวจสร้างโดยไม่ตั้งใจ (ไม่มีบริการอ้างถึง ไม่มีแถว audit) | แถวเดิมอยู่ใน `neon-service_categories-6-before-delete-2026-12-07.json` ไม่ต้องย้อน |
| 7 ธ.ค. 2026 | `npm run db:demo` ล้างข้อมูลบน Neon ทั้งหมด (รวม audit/inventory log) แล้วสร้างข้อมูลจำลองใหม่ 3 รอบ (รอบหลังๆ หลังทดสอบใช้งานและแก้สคริปต์ เพื่อให้กรณีทดสอบครบ) + เปิดโต๊ะ T05/T07 ผ่าน API ให้มีสถานะกำลังบริการ — ทุกคนต้องเข้าสู่ระบบใหม่ | กู้จาก `neon-data-before-demo-reseed-2026-12-07.json` (ข้อมูลก่อนล้าง) |
| 8 ธ.ค. 2026 | เพิ่มคอลัมน์ลูกค้า (email, nickname, line_id, facebook, discovery_source, referrer_name, occupation, workplace, subdistrict, district, province, media_consent), `appointments.note`, ตาราง `appointment_services` และเติมบริการเดิมของนัด 42 แถว (`server/src/db/migrations/2026-12-08-customer-web.sql`) — เพิ่มอย่างเดียว ไม่ลบข้อมูล เว็บที่ deploy อยู่ยังใช้ได้ | โค้ดเวอร์ชันเก่าไม่ใช้ช่องเหล่านี้ ปล่อยไว้ได้; ถ้าต้องการลบจริง: `DROP TABLE appointment_services; ALTER TABLE appointments DROP COLUMN note; ALTER TABLE customers DROP COLUMN email, …` ข้อมูลก่อนเปลี่ยนอยู่ใน `neon-data-before-customer-web-2026-12-08.json` |
| 8 ธ.ค. 2026 | เพิ่ม `vouchers.is_active BOOLEAN NOT NULL DEFAULT TRUE` (`server/src/db/migrations/2026-12-08-voucher-admin.sql`) — เพิ่มอย่างเดียว Voucher เดิมทุกใบเป็น TRUE | โค้ดเวอร์ชันเก่าไม่ใช้ช่องนี้ ปล่อยไว้ได้; ลบจริง: `ALTER TABLE vouchers DROP COLUMN is_active;` ข้อมูลก่อนเปลี่ยนอยู่ใน `neon-data-before-voucher-admin-2026-12-08.json` |
| 8 ธ.ค. 2026 | เพิ่ม `salon_tables.display_name`, `salon_tables.category_ids`, `appointments.table_number`, `appointments.table_mode` และตาราง `customer_health_records` (`server/src/db/migrations/2026-12-08-redesign.sql`) — เพิ่มอย่างเดียว ค่าเดิมเป็น NULL (โต๊ะรับทุกบริการ, นัดเดิมไม่มีโต๊ะ) เว็บที่ deploy อยู่ยังใช้ได้ | โค้ดเวอร์ชันเก่าไม่ใช้ช่องเหล่านี้ ปล่อยไว้ได้; ลบจริง: `DROP TABLE customer_health_records; ALTER TABLE appointments DROP COLUMN table_number, DROP COLUMN table_mode; ALTER TABLE salon_tables DROP COLUMN display_name, DROP COLUMN category_ids;` ข้อมูลก่อนเปลี่ยนอยู่ใน `neon-data-before-customer-web-redesign-2026-12-08.json` |
| 22 ธ.ค. 2026 | เพิ่ม `customer_vouchers.sold_order_id` + index (`server/src/db/migrations/2026-12-22-package-sale-link.sql`, BUG-06 ถอยบิลขายแพ็กเกจ) — เพิ่มอย่างเดียว บัตรเดิมเป็น NULL (ไม่ผูกบิล) โค้ดเวอร์ชันเก่าบน Render ยังใช้ได้ | โค้ดเวอร์ชันเก่าไม่ใช้ช่องนี้ ปล่อยไว้ได้; ลบจริง: `DROP INDEX idx_customer_vouchers_sold_order; ALTER TABLE customer_vouchers DROP COLUMN sold_order_id;` ข้อมูลก่อนเปลี่ยนอยู่ในจุดสำรองแถวที่ 30 |
| 22 ธ.ค. 2026 | เปลี่ยน FK `service_chemical_usages.preset_item_id` เป็น `ON DELETE SET NULL` (`server/src/db/migrations/2026-12-22-preset-item-fk.sql`, BUG-18 แก้/ลบรายการใน Preset ที่เคยใช้แล้ว) — ผ่อนเงื่อนไขอย่างเดียว ไม่ลบข้อมูล รันซ้ำได้ โค้ดเวอร์ชันเก่าบน Render ยังใช้ได้ | ย้อน: `ALTER TABLE service_chemical_usages DROP CONSTRAINT service_chemical_usages_preset_item_id_fkey; ALTER TABLE service_chemical_usages ADD CONSTRAINT service_chemical_usages_preset_item_id_fkey FOREIGN KEY (preset_item_id) REFERENCES preset_items(preset_item_id);` ข้อมูลก่อนเปลี่ยนอยู่ในจุดสำรองแถวที่ 30 |
| 22 ธ.ค. 2026 | เพิ่ม unique index บางส่วน `uq_open_session_per_customer` บน `service_sessions(customer_id)` เฉพาะ Session ที่ OPEN มีโต๊ะ (`server/src/db/migrations/2026-12-22-open-session-per-customer.sql`, BUG-09 ลูกค้าคนเดียวนั่งสองโต๊ะ) — เพิ่มข้อบังคับอย่างเดียว ตรวจแล้วว่าไม่มีแถวซ้ำใน Neon (SELECT อ่านอย่างเดียว) โค้ดเวอร์ชันเก่าบน Render ยังใช้ได้ | ย้อน: `DROP INDEX uq_open_session_per_customer;` ข้อมูลก่อนเปลี่ยนอยู่ในจุดสำรองแถวที่ 30 |
| 22 ธ.ค. 2026 | ล้าง Neon ทั้งหมดและใส่ข้อมูลทดสอบชุดใหม่ (เจ้าของร้านสั่ง) — ลูกค้า 63 บิล 155 นัด 43 รูป 24 · รอบแรก `db:demo` หยุดกลางทางเพราะเน็ตช้า จึงคัดลอกจากฐานในเครื่องด้วย `e2e/scripts/copy-seed-to-neon.mjs` (ทรานแซกชันเดียว เทียบทุกตารางก่อน commit) | ข้อมูลก่อนล้างอยู่ใน `neon-data-before-ux-reseed-final.json` (มี PO-20261222-NYDF) · ข้อมูลชุดใหม่ `neon-data-after-ux-reseed.json` |
| 24 ธ.ค. 2026 | เพิ่ม `purchase_order_details.quantity_received` และตาราง `stock_receipts` (`server/src/db/migrations/2026-12-24-receive-goods.sql`) — เพิ่มอย่างเดียว รันซ้ำได้ ใบที่รับแล้วถือว่ารับครบ โค้ดเวอร์ชันเก่ายังใช้ได้ | ถ้าย้อนโค้ด ต้องเปลี่ยนสถานะที่โค้ดเก่าไม่รู้จักก่อน ไม่งั้นหน้าใบสั่งซื้อเปิดไม่ได้: `UPDATE purchase_orders SET status='ORDERED' WHERE status='PARTIAL';` (ระวัง: กดรับของในโค้ดเก่าจะรับทั้งใบซ้ำ) ส่วนคอลัมน์และตารางปล่อยไว้ได้ |
| 31 ธ.ค. 2026 | เพิ่มตาราง `notifications`, `notification_reads`, `order_payments` และคอลัมน์ `is_active` (services, products, promotions), `orders.cash_received`, `inventory_logs.unit_cost` (`server/src/db/migrations/2026-12-31-fix-all.sql`) — เพิ่มอย่างเดียว รันซ้ำได้ เว็บรุ่นเก่ายังใช้ได้ | ไม่ต้องย้อนฐานข้อมูล · ถ้าย้อนโค้ด: บริการ/สินค้า/โปรที่กดเลิกไว้จะกลับมาแสดง และบิลแบ่งจ่ายจะแสดงวิธีจ่ายแค่วิธีเดียว |

ถ้าต้องการย้อนฐานข้อมูลทั้งก้อน ใช้ฟีเจอร์ Restore (point-in-time) ในหน้า Neon Console ได้ภายในช่วงเวลาที่แผนของคุณเก็บประวัติไว้

---

## วิธีย้อนกลับ

```bash
# ดูโค้ดเวอร์ชันเก่า (ไม่กระทบ main)
git checkout backup/before-db-photos

# กลับมาเวอร์ชันปัจจุบัน
git checkout main

# ย้อน main กลับไปเวอร์ชันก่อนย้ายรูป (สร้าง commit ใหม่ที่ยกเลิกการเปลี่ยนแปลง ปลอดภัยกว่า reset)
git revert <commit ของ release/db-photos>
git push
```

หรือแตกไฟล์ zip ในโฟลเดอร์สำรองไปไว้โฟลเดอร์ใหม่ แล้ว copy `server/.env` เข้าไปเอง
