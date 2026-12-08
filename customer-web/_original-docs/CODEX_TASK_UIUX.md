# งานสำหรับ Codex: MY88 SALON — UI/UX Round 2 (frontend only)

คุณคือ Senior Frontend Engineer + Senior Product Designer รับงานปรับ UI/UX ของเว็บไซต์ MY88 SALON ที่อยู่ในโฟลเดอร์นี้ ทำงานจริงในโค้ดปัจจุบัน โดยตรวจและแก้จนเสร็จ ไม่ต้องสร้างโปรเจกต์ใหม่

## เป้าหมาย
ยกระดับ UX ให้ใช้งานง่าย สวยแบบ Quiet Luxury / Modern Premium Salon มีเอกลักษณ์สีอุ่นครีม–น้ำตาล–โรสที่ใช้อยู่แล้ว รักษาข้อมูลและฟังก์ชันของเว็บไว้ทั้งหมด รองรับมือถือ แท็บเล็ต และเดสก์ท็อป โดยส่งต่อให้เพื่อนเชื่อม Backend ได้สะดวก

## สถานะปัจจุบัน
Frontend ใช้ HTML + CSS + vanilla JavaScript มี 17 หน้า HTML โค้ดที่แก้ไว้รอบแรกแล้ว: ปรับ header มือถือ, ฟอนต์ Inter/Noto Sans Thai, แสดงราคาเริ่มต้นรวมและเวลาประมาณในการจอง, ปุ่มคัดลอกคำขอเพื่อส่ง LINE, ปรับคำว่า 'ร้านค้าออนไลน์' ให้ตรงระบบแคตตาล็อก ดู `README-UIUX-V1.md` และ `booking-catalog.js` ก่อนทำต่อ ห้ามทำให้ฟีเจอร์เหล่านี้ถอยหลัง

## ลำดับงาน
1. Audit จริงทุกหน้า (index/about/services/booking/booking-summary/login/register/account/receipt/store/gift-voucher/gift-packages/portfolio/line-oa/stylist ทั้งสาม): บันทึกปัญหาและจัด P0/P1/P2 ตาม impact
2. Consolidate design tokens: font, color, spacing, border, shadow, radii, button styles, inputs และ typography scale ในไฟล์ CSS แบบไม่เพิ่ม override ซ้ำซ้อน ใช้ไทยที่อ่านได้บน Windows/macOS/iOS/Android และ fallback เมื่อเน็ตหรือ Google Fonts ใช้ไม่ได้
3. Mobile-first navigation: ปุ่มเมนู, search, account, language toggle, ปุ่มจอง; รองรับ 320/375/390/430/768/1024/1440 px; ตรวจ no horizontal overflow และ safe areas
4. Booking flow: ทำขั้นตอนชัดเจน, validation เข้าใจง่าย, feedback ครบ, state ไม่สูญหายเมื่อกลับไปแก้บริการ, ราคา 'เริ่มต้น/ประมาณ' ไม่ทำให้เข้าใจผิดว่าจองสำเร็จหรือจ่ายเงินจริง
5. Services UI: การค้นหา/กรอง/เลือกหลายบริการ/สรุปราคา/ต่อไปยัง booking ต้องใช้ได้ด้วยเมาส์ คีย์บอร์ด และสัมผัส
6. Account/login/register: ปรับ hierarchy, labels, helper/error/success/empty states; รักษา local/session storage และเดโมล็อกอินเดิม ไม่สร้างบัญชีจริง ไม่เพิ่มข้อบังคับข้อมูลส่วนตัวโดยไม่จำเป็น
7. Store/gift/portfolio/stylists/home: ปรับ card layout, CTA, white space, content readability และการนำทางข้ามหน้าตาม intent ของลูกค้า; ร้านค้าเป็นแคตตาล็อกและสอบถาม ไม่อ้างว่า checkout ได้
8. Accessibility: semantic HTML, contrast, skip link, focus-visible, 44px targets เมื่อเหมาะสม, form association, keyboard, dialog/panel controls, reduced motion, รูปภาพ alt ที่มีความหมาย
9. Copy audit: แก้ภาษาไทย/อังกฤษที่ฟังไม่เป็นธรรมชาติ ปรับข้อความให้กระชับ premium แต่ไม่ยากหรือเว่อร์ ไม่ประดิษฐ์ราคาหรือคำรีวิว ข้อมูลร้านจริงให้คงต้นฉบับไว้
10. Regression + QA: ทดสอบทุกหน้าเมนูและลิงก์, responsive screenshots ที่ขนาดสำคัญ, validate HTML/JS, console errors, booking journey อย่างน้อย 1 และหลายบริการ, language toggle, ไม่มีรูป/ไฟล์หาย

## ขอบเขตและข้อห้าม
- **Frontend UI/UX เท่านั้น** ห้ามสร้าง/เปลี่ยน Backend, DB, auth API, payment, booking availability API, admin หรือ cloud deployment
- ห้ามรื้อ structure, ลบ features, เปลี่ยน routes/IDs/storage keys, ทำลาย query parameters หรือข้อมูลเดิม โดยไม่มีเหตุผลและ compatibility layer
- อย่าเติมปุ่มที่กดไม่ได้หรือแสดงสถานะสำเร็จปลอม ต้องบอกชัดว่าระบบจองยังต้องยืนยันกับร้านทาง LINE
- แยก mock/display data ออกจาก integration surfaces และใส่คอมเมนต์ตำแหน่ง API hooks สำหรับเพื่อน
- ไม่ลบ i18n / language toggle ที่มีอยู่ จัดการข้อความใหม่ให้เหมาะกับระบบแปลภาษาเดิม
- ถ้าพบข้อมูลธุรกิจที่ไม่ชัดเจน ห้ามสมมติเป็นข้อเท็จจริง; ใช้ข้อความกลางที่ไม่กล่าวอ้างแทน
- Refactor เฉพาะที่ทำให้ maintainability ดีขึ้น อย่าสุ่ม redesign จนหลุด Luxury brand

## Deliverables
- Commit/code diffs ที่เรียกใช้ได้จาก static server
- `UIUX_AUDIT.md` บันทึกปัญหาที่พบ เหตุผลและสิ่งที่แก้จริง พร้อม list unresolved
- `QA_REPORT.md` สรุป viewport, browser, test cases, pass/fail และข้อจำกัดที่ยังทดสอบไม่ได้
- ภาพ screenshot ก่อน–หลังของ desktop/mobile ถ้า environment เปิด browser ได้
- สรุปไฟล์ที่แก้ การเปลี่ยนแปลง และรายละเอียด handoff สำหรับ Backend

**เริ่มตรวจไฟล์ปัจจุบันก่อน แล้วแก้จริงและทดสอบจนเท่าที่ environment รองรับ ห้ามจบเพียงให้ข้อเสนอแนะหรือทำ mockup**
