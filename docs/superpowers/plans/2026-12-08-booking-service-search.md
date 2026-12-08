# ค้นหาและเลื่อนรายการบริการในหน้าจอง — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** ช่อง "เลือกบริการ" ในหน้าจองของเว็บลูกค้า มีช่องค้นหา, กล่องเลื่อนความสูงจำกัด และหัวข้อหมวด เพื่อรับมือบริการจำนวนมาก

**Architecture:**
- การจัดกลุ่มและกรองเป็นฟังก์ชันล้วนใน `customer-web/booking-search.js` (`window.SalonBookingSearch`) ทดสอบด้วย node แบบเทสต์ของเพื่อน (`vm.runInNewContext`)
- `booking-page.js` สร้างการ์ดทั้งหมดครั้งเดียว เรียงตามหมวดพร้อมหัวข้อ แล้วซ่อนหรือแสดงตามผลของฟังก์ชันนั้น
- การ์ดที่ถูกซ่อนยังอยู่ในฟอร์ม จึงไม่เสียการเลือก

**Tech Stack:** HTML/CSS/JS ล้วน (ไม่มี build), `node:test`, Chrome headless ผ่าน `.superpowers/sdd/2026-12-08-customer-web/browser/cdp.mjs`

**Spec:** `docs/superpowers/specs/2026-12-08-booking-service-search-design.md`

## Global Constraints
- แก้เฉพาะหน้าจอง: `customer-web/booking.html`, `booking-page.js`, `booking-services.css` + ไฟล์ใหม่ `booking-search.js` — ไม่แก้ `services.html` และไม่แก้ server
- คงการ์ดแบบเดิม (`label.booking-service-card` ภายใน `#booking-service-grid`) และ `inputs()` เดิม
- ข้อความ:
  - ป้ายช่อง "ค้นหาบริการ"
  - placeholder "ค้นหา เช่น ทำสี, ยืด"
  - ปุ่ม "ล้าง"
  - "พบ N รายการ"
  - `ไม่พบบริการ "<คำค้น>"` + ลิงก์ "ดูเมนูบริการ" → `services.html`
  - หมวดที่ไม่มีชื่อ = "อื่น ๆ"
- กล่องเลื่อน: `max-height: 60vh` และที่จอ ≥ 768px ใช้ `420px` + `overflow-y: auto`
- ห้ามเพิ่มบริการปลอมลง Neon — เทสต์เบราว์เซอร์ใช้ catalog จำลองที่ฉีดในเบราว์เซอร์
- commit ในเครื่องเท่านั้น ยังไม่ push จนกว่าเจ้าของร้านเทส

## Review Focus
1. CSS เดิม `.page-booking .booking-service-grid .booking-service-card { display:block }` ทับ attribute `hidden` → การ์ดที่ควรซ่อนยังโชว์ — Task 2 ตรวจจำนวนการ์ดที่มองเห็นจริง
2. บริการที่เลือกไว้แล้วถูกกรองหาย → ต้องยังติ๊กอยู่ อยู่ในรายการ "เลือกแล้ว" และไปถึงหน้าสรุป — Task 2
3. คำค้นภาษาไทยมีช่องว่างหน้า-หลัง / ตัวพิมพ์ใหญ่อังกฤษ → ยังเจอ — Task 1
4. บริการที่ `category_id` เป็น null หรือไม่มีในรายการหมวด → อยู่กลุ่ม "อื่น ๆ" ท้ายสุด ไม่หายไป — Task 1
5. โหลด catalog ไม่ได้แล้วกด "ลองใหม่" หลังพิมพ์คำค้นไว้ → รายการใหม่ต้องกรองตามคำค้นที่ค้างอยู่ — Task 2 (`applySearch()` ถูกเรียกท้าย `init()`)

---

### Task 1: ฟังก์ชันจัดกลุ่มและกรองบริการ

**Files:**
- Create: `customer-web/booking-search.js`
- Test: `customer-web/tests/booking-search.test.cjs`

**Interfaces:**
- Produces: `window.SalonBookingSearch.groupServices(services, categories, query)`
  - รับ `services: {service_id, service_name, category_id}[]`, `categories: {category_id, category_name}[]`, `query: string`
  - คืน `{ key: string, name: string, services: Service[] }[]`
    - `key` = `String(category_id)` หรือ `'other'`
    - เรียงตามลำดับใน `categories` แล้วตามด้วย "อื่น ๆ"
    - ในกลุ่มคงลำดับเดิมของ `services`
    - ไม่คืนกลุ่มว่าง
  - การจับคู่: `query.trim().toLocaleLowerCase('th')` ต้องเป็นส่วนหนึ่งของ `(service_name + ' ' + ชื่อหมวด).toLocaleLowerCase('th')` ส่วนคำค้นว่างคืนทุกบริการ

- [ ] **Step 1: เขียนเทสต์** (โหลดไฟล์แบบ `navbar-initials.test.cjs`: `vm.runInNewContext(fs.readFileSync('booking-search.js','utf8'), { window })`)

```js
const cats = [{ category_id: 2, category_name: 'ทำสี' }, { category_id: 1, category_name: 'ยืด' }, { category_id: 9, category_name: 'ว่าง' }];
const svc = [
  { service_id: 1, service_name: 'ยืดผมเคราติน', category_id: 1 },
  { service_id: 2, service_name: 'ทำสีแฟชั่น', category_id: 2 },
  { service_id: 3, service_name: 'Hair Spa', category_id: null },
  { service_id: 4, service_name: 'ทำสีปิดผมขาว', category_id: 2 },
  { service_id: 5, service_name: 'ดัดดิจิตอล', category_id: 77 },
];
test('groups by category order, other last, empty groups dropped', () => {
  const g = groupServices(svc, cats, '');
  assert.deepEqual(g.map((x) => [x.key, x.name, x.services.map((s) => s.service_id)]),
    [['2', 'ทำสี', [2, 4]], ['1', 'ยืด', [1]], ['other', 'อื่น ๆ', [3, 5]]]);
});
test('search matches name or category, trims and ignores case', () => {
  assert.deepEqual(groupServices(svc, cats, '  ทำสี ').flatMap((x) => x.services.map((s) => s.service_id)), [2, 4]);
  assert.deepEqual(groupServices(svc, cats, 'ยืด').flatMap((x) => x.services.map((s) => s.service_id)), [1]);
  assert.deepEqual(groupServices(svc, cats, 'hair SPA').flatMap((x) => x.services.map((s) => s.service_id)), [3]);
  assert.deepEqual(groupServices(svc, cats, 'ไม่มีจริง'), []);
});
```

- [ ] **Step 2: รันให้เห็นว่าล้ม** — `cd customer-web && node --test tests/booking-search.test.cjs`
  - Expected: FAIL (`groupServices` is not a function / ไม่พบไฟล์)
- [ ] **Step 3: เขียน `booking-search.js`** — IIFE ที่ตั้ง `window.SalonBookingSearch = Object.freeze({ groupServices })`
- [ ] **Step 4: รันให้ผ่าน** — คำสั่งเดิม และ `node --test tests/*.test.cjs`
  - Expected: PASS ทั้งหมด (เทสต์ของเพื่อนยังผ่าน)
- [ ] **Step 5: Commit** — `feat(customer-web): group and filter services for the booking picker`

### Task 2: ช่องค้นหา + กล่องเลื่อน + หัวข้อหมวดในหน้าจอง

**Files:**
- Modify: `customer-web/booking.html` (ใน `.booking-options-content` ก่อน `#booking-service-grid`; โหลด `booking-search.js` ก่อน `booking-page.js`; เพิ่มเลขเวอร์ชันของ `booking-services.css?v=` และ `booking-page.js?v=`)
- Modify: `customer-web/booking-page.js` (`init()` ส่วนสร้างการ์ด, เพิ่ม `applySearch()`)
- Modify: `customer-web/booking-services.css`
- Test: `.superpowers/sdd/2026-12-08-customer-web/browser/t-search.mjs` (git-ignored)

**Interfaces:**
- Consumes: `SalonBookingSearch.groupServices` (Task 1)
- Produces:
  - DOM ids: `#booking-service-search` (input type=search), `#booking-service-search-clear`, `#booking-service-count` (role=status), `#booking-service-empty`
  - หัวข้อหมวด `h4.booking-service-group[data-group=<key>]` อยู่ใน `#booking-service-grid`

- [ ] **Step 1: เขียนเทสต์เบราว์เซอร์ `t-search.mjs`** (รันจาก `server/`)
  - ฉีด catalog จำลองด้วย `Page.addScriptToEvaluateOnNewDocument`:
    - ห่อ `window.fetch` ให้ `/api/public/catalog` คืนบริการจริงทั้งหมดจาก API
    - บวกบริการจำลอง 60 รายการ (id 90001+) กระจายใน 6 หมวดจริง และ 3 รายการไม่มีหมวด
  - สมัครและล็อกอินลูกค้าทดสอบ `09900003[5-9]x` แล้วลบทิ้งท้ายเทสต์
  - ใช้จอ 390×844 เช็ก:
    - กล่อง `#booking-service-grid` มี `clientHeight ≤ 0.6 × innerHeight + 1` และ `scrollHeight > clientHeight`
    - หัวข้อหมวดเรียงตาม `service_categories` และมี "อื่น ๆ" ท้ายสุด
    - ติ๊กบริการจริง 1 รายการ จากนั้นพิมพ์ชื่อบริการจริงอีกรายการ แล้วเช็กว่า:
      - การ์ดที่มองเห็น (`offsetParent !== null`) = จำนวนที่ `groupServices` คืน
      - "พบ N รายการ" ตรงกับจำนวนนั้น
      - หัวข้อที่ไม่มีผลถูกซ่อน
      - การ์ดที่ติ๊กไว้ก่อนค้นหายัง `checked` และอยู่ใน `#booking-selection-list`
    - พิมพ์ "ไม่มีจริงxyz" → เห็น `ไม่พบบริการ "ไม่มีจริงxyz"` + ลิงก์ `services.html` และไม่มีการ์ดที่มองเห็น
    - กด "ล้าง" → เห็นทุกการ์ด และช่องค้นหาว่าง
    - กรอกวัน/เวลา แล้วกดส่งฟอร์ม → ไปหน้า `booking-summary.html` และ draft มีบริการที่ติ๊กไว้
    - ไม่มี JS error
  - หน้าจอคอม 1280×900: `clientHeight ≤ 421`
- [ ] **Step 2: รันให้เห็นว่าล้ม** — `cd server && node ../.superpowers/sdd/2026-12-08-customer-web/browser/t-search.mjs`
  - Expected: FAIL (ไม่มี `#booking-service-search`, กล่องไม่จำกัดความสูง)
- [ ] **Step 3: แก้ `booking.html` + `booking-services.css`**
  - CSS:
    - `.booking-service-group { grid-column: 1 / -1; }` (ใช้สีและขนาดตัวอักษรตามโทน `booking-options-note`)
    - กฎ `.page-booking .booking-service-grid .booking-service-card[hidden], .booking-service-group[hidden] { display:none; }`
    - กล่องเลื่อนตาม Global Constraints พร้อม `overscroll-behavior: contain`
  - HTML: ช่องค้นหาใช้ class เดิมของฟอร์ม (`field`/`input`) ให้ดูเข้ากับดีไซน์
- [ ] **Step 4: แก้ `booking-page.js`**
  - `init()` สร้างหัวข้อ + การ์ดตามผล `groupServices(cat.services, cat.service_categories, '')`
  - เก็บ `Map` id → card และ key → heading
  - `applySearch()` เรียก `groupServices` ด้วยคำค้นปัจจุบัน แล้วตั้ง `hidden` ให้การ์ดและหัวข้อ อัปเดต "พบ N รายการ", `#booking-service-empty` และปุ่มล้าง
  - เรียก `applySearch()` เมื่อ `input` ในช่องค้นหา, เมื่อกดล้าง (แล้ว focus ช่องค้นหา) และท้าย `init()`
  - กด Enter ในช่องค้นหาต้องไม่ submit ฟอร์ม
- [ ] **Step 5: รันให้ผ่าน** — คำสั่ง Step 2 ต้อง PASS ทุกข้อ
  - รัน regression `t10-booking.mjs` (18/18) และ `t-overlap.mjs` (8/8)
  - รัน `cd customer-web && for f in *.js; do node --check $f; done && node --test tests/*.test.cjs`
- [ ] **Step 6: Commit** — `feat(customer-web): search and scroll box for services on the booking page`
  - เพิ่มหัวข้อ 22 ใน `docs/CHANGES-2026-12.md` ใน commit นี้ด้วย
