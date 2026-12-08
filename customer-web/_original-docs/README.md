# MY88 SALON — Frontend

เว็บไซต์ร้านเสริมสวย MY88 SALON สำหรับดูบริการ ผลงาน สินค้าและบัตรของขวัญ พร้อมขั้นตอนเลือกบริการและเตรียมคำขอจอง โครงการนี้เป็น **Frontend แบบ static** ยังไม่มี Backend หรือฐานข้อมูลในโฟลเดอร์นี้

> **สถานะก่อนใช้งานจริง:** ระบบสมาชิกและคำขอจองปัจจุบันทำงานเฉพาะในเบราว์เซอร์ การบันทึกคำขอไม่ได้ส่งข้อมูลไปถึงร้าน และไม่ได้ยืนยันเวลาว่าง การลงชื่อเข้าใช้ในอุปกรณ์ไม่ใช่ระบบยืนยันตัวตนที่ปลอดภัยสำหรับ production

## เทคโนโลยีและสิ่งที่ต้องใช้

- HTML, CSS และ JavaScript แบบไม่ใช้ framework หรือ build tool
- รูปภาพและฟอนต์ self-hosted อยู่ใน `assets/` โดยรายละเอียดสิทธิ์ฟอนต์อยู่ที่ `assets/fonts/README.md`
- Python 3 สำหรับรัน HTTP server ในเครื่อง หรือใช้ VS Code Live Server
- Node.js 18 ขึ้นไปสำหรับรันทดสอบด้วย `node:test` (ตรวจแล้วด้วย Node.js 24) ไม่ต้องติดตั้ง npm packages
- เบราว์เซอร์รุ่นปัจจุบันที่รองรับ JavaScript, Web Crypto และ browser storage

## ติดตั้งและรัน

1. Clone หรือดาวน์โหลด repository และเปิด terminal ในโฟลเดอร์โปรเจกต์
2. รันเซิร์ฟเวอร์ในเครื่อง:

   ```sh
   python3 -m http.server 5500 --bind 127.0.0.1
   ```

3. เปิด `http://127.0.0.1:5500/index.html` และกด Ctrl+C เพื่อหยุดเซิร์ฟเวอร์ สามารถใช้ VS Code Live Server แทนได้

แนะนำให้ใช้ `localhost` หรือ `127.0.0.1` แทนการเปิดไฟล์ `file://` โดยตรง เพราะ Web Crypto และ browser storage ขึ้นอยู่กับ secure context และ origin บนโฮสต์อื่นต้องใช้ HTTPS ข้อมูลใน storage แยกตาม origin/พอร์ตและเบราว์เซอร์ จึงไม่แชร์ข้ามอุปกรณ์

## ทดสอบ

```sh
node --test tests/*.test.cjs
```

ชุดทดสอบครอบคลุม local auth, local data, initials และ service-history provider ไม่ใช่การทดสอบ UI ทุกหน้า หรือการทดสอบ API/Backend

## หน้าหลักและฟังก์ชัน

| หน้า | ไฟล์ | ความสามารถปัจจุบัน |
| --- | --- | --- |
| หน้าแรกและเกี่ยวกับเรา | `index.html`, `about.html` | แนะนำร้าน บริการ ทีม และช่องทางติดต่อ |
| บริการและผลงาน | `services.html`, `portfolio.html` | กรอง/ค้นหาบริการ เลือกบริการในตะกร้า และดูภาพผลงาน |
| จองและสรุป | `booking.html`, `booking-summary.html` | เลือกบริการ วันและเวลา ตรวจสอบ แก้ไข และบันทึกคำขอเฉพาะในอุปกรณ์ |
| สมาชิก | `login.html`, `register.html`, `account.html` | บัญชีและข้อมูลสมาชิกในเบราว์เซอร์ พร้อมส่วนประวัติบริการที่รอข้อมูลจากระบบจริง |
| สินค้าและของขวัญ | `store.html`, `gift-voucher.html`, `gift-packages.html` | ค้นหา/เลือกสินค้าและแพ็กเกจเพื่อเตรียมข้อความสอบถามร้าน ไม่มีระบบชำระเงิน |
| หน้าอื่น | `receipt.html`, `line-oa.html`, `stylist-*.html` | รายละเอียดคำขอ ช่องทางติดต่อ และหน้าแนะนำสไตลิสต์ |

ลิงก์ LINE และ Google Maps เป็นลิงก์ภายนอก ฟังก์ชันคัดลอกข้อความไม่ได้ส่งข้อความไปยังร้านโดยอัตโนมัติ

## โครงสร้างสำคัญ

```text
├── *.html                    หน้าเว็บไซต์และบางส่วนของ booking logic
├── styles.css, luxury.css    สไตล์หลักและ responsive design
├── typography.css            ฟอนต์และ typography
├── navbar.js                 เมนู ค้นหา ภาษา และ avatar สมาชิก
├── local-auth.js             adapter บัญชีเฉพาะอุปกรณ์
├── local-data.js             repository สำหรับข้อมูลใน browser storage
├── services.js               เลือกและจัดการบริการ
├── booking-confirmation.js   สถานะคำขอจองเฉพาะอุปกรณ์
├── account-local.js          ข้อมูลสมาชิกและคำขอจองในอุปกรณ์
├── service-history*.js       provider และ UI ประวัติบริการ
├── store-ui.js, gift-packages.js, portfolio.js
├── assets/                   รูปภาพ ฟอนต์ และ license ของฟอนต์
└── tests/                    การทดสอบด้วย Node.js
```

ไฟล์ CSS/JavaScript อื่นใน root เป็นส่วนหนึ่งของหน้าและ component ที่เกี่ยวข้อง ควรเก็บพร้อม HTML และ assets ทั้งหมดเมื่อส่งต่อ รายละเอียดสัญญาข้อมูลอยู่ใน [DATA-MODELS.md](DATA-MODELS.md) และ [FRONTEND-ARCHITECTURE.md](FRONTEND-ARCHITECTURE.md)

## ข้อมูลประกอบและ Backend ที่ต้องเชื่อม

- ข้อมูลบริการ สไตลิสต์ รูปภาพ สินค้า ราคา บัตรของขวัญ และข้อความที่กู้คืนจากต้นแบบอาจเป็นข้อมูลประกอบ ต้องให้เจ้าของร้านตรวจสอบก่อนเผยแพร่หรือใช้อ้างอิงจริง `store-catalog.json` เป็นข้อมูลต้นแบบที่เก็บไว้; หน้า Store ปัจจุบันแสดงรายการจาก HTML
- `service-history-data.js` มี fixture ประวัติที่นำข้อมูลระบุตัวตนออกเพื่อทดสอบใน localhost ภายใต้เงื่อนไขที่ระบุใน [SERVICE-HISTORY-HANDOFF.md](SERVICE-HISTORY-HANDOFF.md) ไม่ใช่ประวัติลูกค้าที่ผ่านการยืนยัน ห้ามเชื่อม fixture เข้ากับบัญชีจริง
- `local-auth.js` เก็บ salt และ password verifier ใน localStorage และใช้ session marker ในเบราว์เซอร์ ไม่ใช่ขอบเขตความปลอดภัยสำหรับ production ห้ามใช้ข้อมูลนี้เป็นหลักฐานยืนยันตัวตนหรือสิทธิ์เข้าถึง API
- `local-data.js` และ compatibility keys ใน sessionStorage เก็บโปรไฟล์ รายการบริการ และคำขอจองเฉพาะ origin ในอุปกรณ์ อย่าอัปโหลดข้อมูลเดิมไป Backend โดยไม่มีการออกแบบเรื่องความยินยอมและ migration
- ทีม Backend ต้องจัดทำ authentication/authorization, โปรไฟล์, ประวัติบริการ, catalog และราคา, ตรวจสอบเวลาว่าง, รับและยืนยัน/ยกเลิกการนัดหมาย รวมถึงการจัดการข้อมูลส่วนบุคคล การชำระเงินและใบเสร็จหากอยู่ในขอบเขต ดู [BACKEND-INTEGRATION.md](BACKEND-INTEGRATION.md) และ [SERVICE-HISTORY-HANDOFF.md](SERVICE-HISTORY-HANDOFF.md)
- โค้ดปัจจุบันไม่อ่าน environment variables จึงไม่มี `.env.example` เมื่อเพิ่ม Backend หรือ config ให้เพิ่มตัวอย่างที่ไม่มีความลับ และอย่าใส่ secret ใน JavaScript ที่ส่งให้เบราว์เซอร์

## ก่อนเผยแพร่ Source Code

ตรวจสอบสิทธิ์เผยแพร่รูปภาพ เนื้อหา ข้อมูลร้านและข้อมูลติดต่อ รวมถึงความเหมาะสมของข้อมูล fixture และเอกสารเก่า ก่อนสร้าง repository แบบ public รูป PNG บางไฟล์มี EXIF/XMP metadata จึงควรตรวจสอบ metadata และสิทธิ์เผยแพร่ก่อนนำขึ้น repository ตรวจสอบ secret และไฟล์ที่จะ commit อีกครั้งด้วย `git status` และ secret scanning ขององค์กร `.gitignore` ช่วยกันไฟล์ใหม่ที่ไม่ควรติดตาม แต่ไม่ลบไฟล์ที่ Git ติดตามไปแล้ว
