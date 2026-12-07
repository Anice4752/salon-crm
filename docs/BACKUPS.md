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
| 4 | 7 ธ.ค. 2026 | `release/db-photos` | (commit ที่มีไฟล์นี้) | `salon-crm-after-db-photos.zip` | รูป Before/After เก็บในฐานข้อมูล (ตาราง `photos`) — **เวอร์ชันปัจจุบัน** |

ไฟล์อื่นในโฟลเดอร์สำรอง:

| ไฟล์ | สร้างเมื่อ | มีอะไร |
|---|---|---|
| `salon-crm-full-history.bundle` | อัปเดตล่าสุด 7 ธ.ค. 2026 (หลังข้อ 4) | ประวัติ git ทั้งหมดทุก branch และ tag กู้ได้แม้ GitHub หาย: `git clone salon-crm-full-history.bundle salon-crm` |
| `neon-data-2026-12-07.json` | 7 ธ.ค. 2026 (ก่อน commit ข้อ 4) | ข้อมูลทุกตารางบน Neon แบบ JSON (29 ตาราง ~44 KB) เป็นข้อมูลจำลองทั้งหมด |

> ⚠️ `neon-data-2026-12-07.json` มี password hash ของพนักงาน/ลูกค้า และ refresh token ห้ามอัปโหลดขึ้น GitHub หรือส่งต่อ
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

### รูปในฐานข้อมูล — `release/db-photos` (= จุดสำรองที่ 4, ปัจจุบัน)
- รูปเก็บในตาราง `photos` บน Neon ไม่หายเมื่อ deploy ใหม่ ลิงก์เป็น `/api/photos/<uuid>`
- ย่อเป็น WebP ≤ 1280px และหมุนตาม EXIF (`sharp`), อัปโหลดทับแล้วลบรูปเก่า
- ลบโค้ดเก็บไฟล์บนดิสก์และ Cloudinary ออก

---

## การเปลี่ยนแปลงในฐานข้อมูล (Neon) ที่ย้อนด้วย git ไม่ได้

git ย้อนได้แค่โค้ด ฐานข้อมูลบน Neon ไม่ย้อนตาม รายการที่ทำกับฐานข้อมูลจริง:

| วันที่ | สิ่งที่ทำ | ย้อนกลับอย่างไร |
|---|---|---|
| 6 ธ.ค. 2026 | ซ่อมเวลาที่เพี้ยน 17 แถว | ไม่ต้องย้อน |
| 7 ธ.ค. 2026 | สร้างตาราง `photos` (`server/src/db/migrations/2026-12-07-photos.sql`) | `DROP TABLE photos;` (โค้ดเวอร์ชันเก่าไม่ใช้ตารางนี้ ปล่อยไว้ก็ได้) |
| 7 ธ.ค. 2026 | ล้างลิงก์รูปทดสอบใน `service_history` #1, #3, #5 (ข้อมูลจำลอง) | ไฟล์รูปเดิมถูกลบแล้ว ไม่มีอะไรให้กู้ |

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
