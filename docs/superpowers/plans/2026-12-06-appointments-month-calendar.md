# Appointments Month Calendar Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** หน้า "คิวนัดหมาย" แสดงปฏิทินรายเดือนแบบ Google Calendar ให้เห็นว่าใครจองวันไหนบ้าง

**Architecture:** ตรรกะสร้างตารางเดือนเป็นฟังก์ชันล้วนใน `web/src/lib/calendar.js` (ทดสอบด้วย `node --test`) คอมโพเนนต์ `MonthCalendar` แสดงผล และ `Appointments.jsx` ดึงนัดทั้งเดือนด้วย `/appointments?from=&to=` ส่วนตารางรายวันเดิมคงไว้

**Tech Stack:** React 19, Vite, Tailwind-style classes ที่มีอยู่, Express 5 + pg, `node:test`

**Spec:** `docs/superpowers/specs/2026-12-06-appointments-month-calendar-design.md`

## Global Constraints

- ห้ามแก้ข้อมูลหรือ schema ในฐานข้อมูล (ผู้ใช้สั่ง: แก้เฉพาะหน้าเว็บ) ฝั่ง server แก้ได้เฉพาะ query แบบอ่านอย่างเดียวและต้องเข้ากันได้กับ `?date=` เดิม
- **ห้ามรัน `npm test` ของ server กับฐานข้อมูล Neon ที่ใช้อยู่**: เทสต์ล้างฐานข้อมูลทุกครั้ง ต้องใช้ `TEST_DATABASE_URL` ที่แยกต่างหากเท่านั้น
- ใช้วันที่เป็นสตริง `YYYY-MM-DD` ตามเวลาท้องถิ่น (`toLocaleDateString('sv-SE')` เหมือน `today()` ใน `web/src/lib/format.js`) ห้ามใช้ `toISOString()` (เลื่อนวันตามเขตเวลา)
- สีสถานะใช้ชุด `STATUS` เดิมใน `Appointments.jsx` ข้อความภาษาไทย
- สัปดาห์เริ่มวันอาทิตย์ (อา–ส); แถบนัดสูงสุด 3 แถบต่อวัน เกินนั้น "+N นัด"
- ไม่ทำ: ลากวางย้ายนัด, มุมมองสัปดาห์/วัน, ปฏิทินฝั่งลูกค้า

## Review Focus

- นัดช่วงดึก (เช่น 23:30) ต้องอยู่ในวันที่ถูกต้อง ไม่เลื่อนข้ามวัน → test ใน Task 2
- เดือนที่เริ่มวันอาทิตย์/จบวันเสาร์พอดี ไม่มีสัปดาห์ว่างเกิน → test ใน Task 1
- เปลี่ยนปี (ธ.ค. → ม.ค.) และกุมภาพันธ์ปีอธิกสุรทิน → test ใน Task 1
- เดือนที่ไม่มีนัดเลย แสดงปฏิทินว่างโดยไม่ error → Task 3 (ตรวจบนเบราว์เซอร์)
- นัดที่ยกเลิก แสดงจางและไม่นับรวมใน "+N นัด" ที่ทำให้เข้าใจผิด → test ใน Task 2

---

### Task 1: ตรรกะตารางเดือน

**Files:**
- Create: `web/src/lib/calendar.js`
- Test: `web/src/lib/calendar.test.js`

**Interfaces:**
- Produces: `monthGrid(year: number, month: number /*0-11*/): Array<Array<{ date: string /*YYYY-MM-DD*/, inMonth: boolean }>>` — แถวละ 7 วัน เริ่มวันอาทิตย์ ครอบคลุมทั้งเดือนพอดี (4–6 แถว)
- Produces: `monthRange(year, month): { from: string, to: string }` — `from` = วันแรกของตาราง, `to` = วันถัดจากวันสุดท้ายของตาราง (ไม่รวมปลาย)
- Produces: `shiftMonth(year, month, delta): { year, month }`

- [ ] **Step 1: เขียน test ที่ล้มเหลว** ใน `calendar.test.js` (`node:test`): 
  - `monthGrid(2026, 11)` (ธ.ค. 2026 เริ่มวันอังคาร): แถวแรกเริ่ม `2026-11-29` (`inMonth:false`), `2026-12-01` เป็น `inMonth:true`, วันสุดท้ายของตาราง `2027-01-02`, ทุกแถวยาว 7
  - `monthGrid(2026, 1)` (ก.พ. 2026 เริ่มวันอาทิตย์ จบเสาร์): ได้ 4 แถวพอดี ไม่มีวัน `inMonth:false`
  - `monthGrid(2028, 1)` มีวันที่ `2028-02-29`
  - `monthRange(2026, 11)` = `{ from: '2026-11-29', to: '2027-01-03' }`
  - `shiftMonth(2026, 11, 1)` = `{ year: 2027, month: 0 }`, `shiftMonth(2026, 0, -1)` = `{ year: 2025, month: 11 }`
- [ ] **Step 2: รัน** `node --test web/src/lib/calendar.test.js` → คาดว่า FAIL (ไม่พบโมดูล)
- [ ] **Step 3: เขียน `calendar.js`** (ESM, ไม่พึ่ง dependency) สร้างวันที่ด้วย `Date.UTC` แล้วจัดรูปจากส่วนประกอบ UTC เพื่อเลี่ยงปัญหาเขตเวลา
- [ ] **Step 4: รัน test อีกครั้ง** → PASS ทุกข้อ
- [ ] **Step 5: Commit** `feat(web): month grid helpers for appointment calendar`

### Task 2: จัดกลุ่มนัดตามวัน + API ช่วงวันที่

**Files:**
- Modify: `web/src/lib/calendar.js`, `web/src/lib/calendar.test.js`
- Modify: `server/src/modules/booking.js:163-175` (`GET /appointments`)
- Test: `server/test/core.test.js` (เพิ่ม test; รันได้เฉพาะเมื่อมี `TEST_DATABASE_URL`)

**Interfaces:**
- Produces: `groupByDay(appointments: Array<{appointment_time: string, status: string}>): Record<string /*YYYY-MM-DD*/, typeof appointments>` — แปลงเวลาเป็นวันที่ตามเวลาท้องถิ่นของเบราว์เซอร์ (ใช้ `new Date(x).toLocaleDateString('sv-SE')`), เรียงตามเวลาในแต่ละวัน
- Produces: `visibleChips(dayAppointments, max = 3): { shown: typeof dayAppointments, more: number }` — นัดที่ไม่ยกเลิกมาก่อน แล้วต่อด้วยนัดยกเลิก; `more` = จำนวนที่เกิน `max`
- Produces (server): `GET /api/appointments?from=YYYY-MM-DD&to=YYYY-MM-DD` คืนนัดที่ `appointment_time >= from` และ `< to` ผลเรียงตามเวลา; ถ้าไม่มี `from`/`to` ทำงานเหมือนเดิมด้วย `date`; ถ้ามีแค่อย่างใดอย่างหนึ่งหรือรูปแบบวันที่ผิด ตอบ 400 ผ่าน `parse` ของ zod ตามแบบที่ไฟล์ใช้อยู่

- [ ] **Step 1: test (web)**: `groupByDay` — นัด `2026-12-06T23:30:00` (ท้องถิ่น) อยู่ในคีย์ `2026-12-06` ไม่ใช่วันถัดไป; ภายในวันเรียงเวลาจากน้อยไปมาก. `visibleChips` — 5 นัด (1 ยกเลิก) ได้ `shown.length === 3`, `more === 2`, นัดยกเลิกไม่อยู่ใน `shown` ถ้ามีนัดปกติครบ 3
- [ ] **Step 2: รัน** `node --test web/src/lib/calendar.test.js` → FAIL แล้วเขียน `groupByDay`/`visibleChips` จน PASS
- [ ] **Step 3: test (server)** ใน `core.test.js`: สร้างนัด 2 นัดต่างวันด้วย `POST /api/appointments` แล้ว `GET /api/appointments?from=…&to=…` ได้เฉพาะนัดในช่วง; `?date=` เดิมยังได้ผลเดิม; `?from=` อย่างเดียว → 400
- [ ] **Step 4: แก้ `GET /appointments`** ให้รองรับ `from`/`to` ตามอินเทอร์เฟซข้างบน ใช้ query เดิม เปลี่ยนแค่เงื่อนไข `WHERE`
- [ ] **Step 5: ตรวจ server** — ถ้ามี `TEST_DATABASE_URL` รัน `npm --prefix server test` ถ้าไม่มี (ห้ามใช้ Neon) ให้รัน server dev แล้วตรวจด้วย `curl` แบบอ่านอย่างเดียว: `…/api/appointments?from=2026-12-01&to=2027-01-01` ต้องได้ JSON array และ `?date=2026-12-06` ยังทำงาน; แจ้งผู้ใช้ว่า test ฝั่ง server ยังไม่ได้รันอัตโนมัติ
- [ ] **Step 6: Commit** `feat: appointments range query and per-day grouping`

### Task 3: คอมโพเนนต์ปฏิทิน + ต่อเข้าหน้าเดิม

**Files:**
- Create: `web/src/components/MonthCalendar.jsx`
- Modify: `web/src/pages/staff/Appointments.jsx`

**Interfaces:**
- Consumes: `monthGrid`, `monthRange`, `shiftMonth`, `groupByDay`, `visibleChips` จาก Task 1–2
- Produces: `<MonthCalendar year month appointments selected onSelect(date: string) onMonthChange(year, month) />` — `appointments` คือรายการจาก API ทั้งช่วงตาราง
- ส่ง `STATUS` ให้ใช้ร่วมกัน: ย้ายเป็น `export const STATUS` ใน `Appointments.jsx` หรือไฟล์เล็กๆ ที่ import ได้ ไม่ทำสำเนาซ้ำ

- [ ] **Step 1: สร้าง `MonthCalendar.jsx`** — หัวเดือนภาษาไทย (`toLocaleDateString('th-TH', { month: 'long', year: 'numeric' })`), ปุ่ม ก่อนหน้า/ถัดไป/วันนี้, แถวหัว อา–ส, ช่องวัน: เลขวัน, แถบ `HH:mm ชื่อลูกค้า` สีตามสถานะ, "+N นัด", วันนอกเดือนสีจาง, กรอบเน้นวันที่เลือกและวันนี้, นัดยกเลิกจาง/ขีดฆ่า; ตารางเลื่อนแนวนอนได้บนจอแคบ ช่องวันเป็น `button` (กดได้ด้วยคีย์บอร์ด)
- [ ] **Step 2: แก้ `Appointments.jsx`** — เก็บ state `d` เดิม (วันที่เลือก) เพิ่ม state เดือนที่แสดงซึ่งตามวันที่เลือกเมื่อผู้ใช้เปลี่ยนวันข้ามเดือน; ดึง `useApi(\`/appointments?from=${from}&to=${to}\`, { intervalMs: 15000 })` สำหรับปฏิทิน; ตารางรายวันเดิมใช้รายการของวัน `d` จากข้อมูลเดือนเดียวกัน (`groupByDay(...)[d]`) แทนการยิง `?date=` แยก; หลังเปลี่ยนสถานะ/เพิ่มนัด `reload()` ปฏิทินด้วย; เก็บ `<input type="date">` เดิมไว้และซิงก์กับปฏิทิน
- [ ] **Step 3: ตรวจบนเบราว์เซอร์** (`npm run dev:web` + server ที่รันอยู่ ล็อกอิน `admin`): เห็นเดือนปัจจุบันพร้อมนัดตัวอย่าง; เลื่อนเดือนได้และเดือนที่ไม่มีนัดแสดงว่างไม่ error; กดวันแล้วตารางด้านล่างเปลี่ยน; "+N นัด" ขึ้นเมื่อเกิน 3; ยืนยัน/ยกเลิก/เพิ่มนัดแล้วปฏิทินอัปเดต
- [ ] **Step 4: รัน** `npm --prefix web run build` → build ผ่าน และ `node --test web/src/lib/calendar.test.js` ยังผ่าน
- [ ] **Step 5: Commit** `feat(web): month calendar on appointments page`
