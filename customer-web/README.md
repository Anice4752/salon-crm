# customer-web — เว็บลูกค้าของร้าน (ดีไซน์ MY88)

ดีไซน์ต้นฉบับ: https://github.com/Mel9n/my88-salon (commit `4964a47` — รอบแรกใช้ `1b43b46`) — เพื่อนเจ้าของร้านออกแบบ และอนุญาตให้แก้ได้ทั้งหมด
เอกสารเดิมของต้นฉบับย้ายไว้ที่ `_original-docs/`

เป็น HTML/CSS/JS ล้วน ไม่มี build — หน้าตาคงตามต้นฉบับ แต่ข้อมูลทุกหน้ามาจากระบบ Salon CRM:

| ไฟล์ | หน้าที่ |
|---|---|
| `config.js` | ที่อยู่ API: ในเครื่อง/วง LAN → `http://<host>:4000`, โดเมนจริง → `PRODUCTION_API_URL` |
| `api-client.js` | `window.SalonApi` — เรียก API, เก็บ/ต่ออายุ token, บังคับล็อกอิน, ออกจากระบบ |
| `catalog.js` | `window.SalonCatalog` — ข้อมูลร้าน (`GET /api/public/catalog`): บริการ, Voucher, สินค้า, ช่าง |
| `booking-rules.js` | เวลาจองตามเวลาเปิดร้านแต่ละวัน, ตัดเวลาที่ช่างไม่ว่าง, ร่างการจอง (รวมโต๊ะ) |
| `table-picker.js` | เลือกโต๊ะ / ให้ร้านเลือกให้ (หน้าจอง + เลื่อนนัด) |
| `health-form.js` | คำถามข้อมูลสุขภาพ (สมัคร + แก้ที่หน้าบัญชี) |
| `service-photo.js` | เลือกรูปประกอบบริการตามชื่อบริการ/หมวด |
| `dev-server.mjs` | เปิดเว็บในเครื่อง (ไม่ขึ้น Vercel) |

ออกแบบ: `docs/superpowers/specs/2026-12-08-customer-web-design.md`, ดีไซน์ใหม่ + จองโต๊ะ: `docs/superpowers/specs/2026-12-08-customer-web-redesign-design.md`

## รันในเครื่อง

```bash
npm run dev:server     # API ที่ http://localhost:4000 (ต้องมี http://localhost:5174 ใน CORS_ORIGINS ของ server/.env)
npm run dev:customer   # เว็บลูกค้าที่ http://localhost:5174
```

## Deploy (Vercel)

1. ใส่ URL ของ API บน Render ใน `PRODUCTION_API_URL` (`config.js`) แล้ว commit
2. Vercel → New Project → Root Directory `customer-web`, Framework Preset "Other", ไม่มี Build Command
3. Render → Environment → เพิ่ม URL ของเว็บนี้ต่อท้าย `CORS_ORIGINS` (คั่นด้วย `,`)
