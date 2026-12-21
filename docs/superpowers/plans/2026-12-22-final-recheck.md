# ตรวจใหญ่รอบสุดท้าย + แผนผังระบบ Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** หาบั๊กและปัญหาการใช้งานทั้งหมดของเว็บพนักงาน เว็บลูกค้า และ API ด้วยการจำลองผู้ใช้จริง ได้ผลเป็นรายงานบั๊ก/UX, ชุดเทสที่รันซ้ำได้ และแผนผังระบบ

**Architecture:** ล้าง Neon แล้วติดตั้งใหม่จากศูนย์ (นับเป็นเคสทดสอบแรก) จากนั้นรัน API, เว็บพนักงาน และเว็บลูกค้าในเครื่อง โฟลเดอร์ `e2e/` ใหม่มี Playwright เล่นเป็นผู้ใช้ทุกบทบาทผ่านหน้าจอจริง และมี Playwright `request` สำหรับเคส API ที่ทำผ่านจอยาก บั๊กทุกข้อจดลง `docs/RECHECK-2026-12.md` รอบนี้ไม่แก้โค้ดแอป

**Tech Stack:** Node ≥20, `@playwright/test` (Chromium), `pg`, `dotenv` · แอปเดิม: Express 5 + Postgres (Neon), React/Vite (`web/`), HTML/JS ล้วน (`customer-web/`)

**Spec:** `docs/superpowers/specs/2026-12-22-final-recheck-design.md`

## Global Constraints

- ห้าม `git push` — commit ในเครื่องเท่านั้น
- ห้ามแก้โค้ดแอป (`server/`, `web/`, `customer-web/`, `mobile/`) ในรอบนี้ ยกเว้นเจ้าของร้านสั่ง แก้ได้เฉพาะ `e2e/` และ `docs/`
- ห้ามแตะเว็บจริงหรือ API จริง (`*.onrender.com`, `*.vercel.app`) ทุก request ไปยังโดเมนเหล่านี้ต้องถูกบล็อกและทำให้เทสตก
- API ที่รันระหว่างเทสต้องมี `LINE_CHANNEL_ACCESS_TOKEN=` และ `CLOUDINARY_URL=` เป็นค่าว่าง
- ห้าม commit `.env`, `neon-data-*.json`, `e2e/test-results/`, `e2e/.auth/`
- ห้ามเปลี่ยนเบอร์ 099-239-9535, LINE `https://lin.ee/8wBuZTO`, Google Maps, ข้อความ About, ชื่อ MY88 SALON
- วันที่ในเทสคิดจากวันที่รัน เป็นเวลาไทย (Asia/Bangkok) ตาม `SHOP_HOURS` เริ่มต้น `0=13:00-20:00;1-6=10:00-20:00` ห้าม hard-code วันที่
- ล้างหรือรีเซ็ต Neon ได้ แต่ต้อง dump ก่อน (Task 1) · เมื่อจบงาน **คงข้อมูลทดสอบไว้** ไม่ต้องคืนจาก dump
- บัญชีจาก `server/src/db/seed.js`: `admin/admin1234`, `manager/manager1234`, `nan/staff1234`, `boss/staff1234`, ลูกค้า `0812345678/customer1234`
- commit message ลงท้าย `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`
- เทสที่จับบั๊กได้ให้คงไว้และตก ใส่ tag `@BUG-xx` ในชื่อเทส ห้ามใช้ `test.skip` หรือ `test.fixme` เพื่อซ่อนบั๊ก
- ทุกครั้งที่เทสตก ต้องหาสาเหตุก่อนจด (ใช้ superpowers:systematic-debugging) ว่าเป็นบั๊กของระบบหรือของสคริปต์เทส บั๊กของสคริปต์แก้ใน `e2e/` ห้ามจดลงรายงาน

## Review Focus

1. **เวลาไทยกับวันที่รัน** — ถ้ารันเทสหลัง 20:00 หรือวันอาทิตย์ก่อน 13:00 เทสจองจะต้องเลือกช่วงเวลาที่ถูกต้องของวันถัดไปที่ร้านเปิด ไม่ใช่ตกแบบสุ่ม → `e2e/lib/dates.test.mjs` (Task 3)
2. **เทสรันซ้ำบนข้อมูลที่เทสรอบก่อนทิ้งไว้** — รอบที่สองต้องไม่ตกเพราะเบอร์ซ้ำหรือช่วงเวลาถูกจองแล้ว → `uniquePhone()` และรัน suite 2 รอบติดกันใน Task 10
3. **ข้อมูลไทย/อีโมจิ/ข้อความยาวในทุกช่อง** — ผู้ใช้พิมพ์ชื่อไทยยาวหรืออีโมจิ ต้องบันทึกได้หรือได้ข้อความ error ที่อ่านเข้าใจ ไม่ใช่ 500 → `api/invalid-input.spec.mjs` (Task 7)
4. **token หมดอายุกลางงาน** — ฟอร์มที่กรอกค้างไว้ต้องไม่หายเงียบ ๆ และผู้ใช้ต้องรู้ว่าต้องล็อกอินใหม่ → `ui/real-behaviour.spec.mjs` (Task 8)
5. **จอเล็กของลูกค้า (390×844)** — ปุ่มหลักทุกหน้าของเว็บลูกค้าต้องมองเห็นและกดได้โดยไม่มีอะไรทับ → ตรวจ `boundingBox` ใน `customer/*.spec.mjs` (Task 4)

---

## File Structure

```
e2e/
  package.json            # @playwright/test, pg, dotenv; scripts: test, test:api, test:ui
  playwright.config.mjs   # projects + webServer (API, web, customer-web)
  global-setup.mjs        # ล็อกอินแต่ละบทบาท → e2e/.auth/<role>.json
  fixtures.mjs            # test ที่ขยาย: api(role), db, guard (auto)
  lib/
    accounts.mjs          # บัญชีทดสอบ + uniquePhone()
    dates.mjs             # nextOpenSlot(), bangkokDate()
    dates.test.mjs        # node --test
    db.mjs                # query(sql, params) ต่อ Neon จาก server/.env
  scripts/
    dump-neon.mjs         # dump ข้อมูล + โครงสร้าง → ไฟล์ JSON
    fresh-install.mjs     # schema + migrations + seed, เทียบโครงสร้าง
    seed-scenarios.mjs    # ข้อมูลเสริมสำหรับเคสจำลอง
  ui/
    smoke.spec.mjs        # ทุกหน้า × บทบาท
    customer/*.spec.mjs
    frontdesk/*.spec.mjs
    manager/*.spec.mjs
    real-behaviour.spec.mjs
  api/
    permissions.spec.mjs
    concurrency.spec.mjs
    invalid-input.spec.mjs
    business-rules.spec.mjs
    known-issues.spec.mjs
  results/                # บันทึกผลรายงาน (commit ได้) · test-results/ ไม่ commit
docs/
  system-map.html
  RECHECK-2026-12.md
  BACKUPS.md, HANDOFF.md  # แก้
```

---

### Task 1: สำรองทุกอย่างก่อนล้าง

**Files:**
- Create: `e2e/package.json`, `e2e/scripts/dump-neon.mjs`, `e2e/lib/db.mjs`, `e2e/.gitignore`
- Modify: `docs/BACKUPS.md` (เพิ่มข้อ 29)

**Interfaces:**
- Produces: `query(sql: string, params?: any[]) => Promise<{rows}>` และ `close()` ใน `e2e/lib/db.mjs` (อ่าน `DATABASE_URL` จาก `../server/.env` ด้วย dotenv, ใช้ `pg.Pool`, `ssl` ตามที่ URL กำหนด) · CLI `node scripts/dump-neon.mjs <label>` เขียน `C:\D_Drive\salon-crm-backups\neon-data-<label>.json` (ทุกตารางใน schema `public`: `{table: rows[]}`) และ `neon-schema-<label>.json` (`information_schema.columns` + `pg_constraint` + `pg_indexes` ของ `public` เรียงแน่นอน)

- [ ] **Step 1:** `e2e/.gitignore` มี `node_modules/`, `test-results/`, `playwright-report/`, `.auth/` · `npm --prefix e2e install` เลือก `@playwright/test` ที่ใช้ browser revision `chromium-1255` ที่มีในเครื่อง (ถ้าไม่ตรง รัน `npx playwright install chromium`)
- [ ] **Step 2:** `git tag backup/before-final-recheck` แล้ว zip โปรเจกต์ (ไม่เอา `node_modules`) เป็น `C:\D_Drive\salon-crm-backups\salon-crm-before-final-recheck-<shortsha>.zip`
- [ ] **Step 3:** รัน `node e2e/scripts/dump-neon.mjs before-final-recheck-2026-12-22` ผ่านเมื่อ: มีไฟล์ 2 ไฟล์, จำนวนแถวของ `customers`, `orders`, `products` ใน JSON ตรงกับ `SELECT count(*)` ที่พิมพ์ออกมา
- [ ] **Step 4:** เพิ่มข้อ 29 ใน `docs/BACKUPS.md` ตามรูปแบบข้อ 14 (tag, sha, zip + JSON, "ก่อนล้าง Neon เพื่อตรวจใหญ่รอบสุดท้าย — ไฟล์ JSON คือข้อมูลทั้งหมดก่อนล้าง")
- [ ] **Step 5:** Commit `chore(e2e): backup tooling and backup before final recheck`

### Task 2: ติดตั้งใหม่จากศูนย์ + รันเทสเดิมทั้งหมด

**Files:**
- Create: `e2e/scripts/fresh-install.mjs`, `e2e/scripts/seed-scenarios.mjs`, `e2e/results/fresh-install.md`

**Interfaces:**
- Consumes: `query`, `dump-neon.mjs` (Task 1)
- Produces: ฐาน Neon ที่มีข้อมูล `db:demo` + ข้อมูลเสริมด้านล่าง · `e2e/results/fresh-install.md` (ผลเทียบโครงสร้าง + ผลเทสเดิม)

- [ ] **Step 1:** `fresh-install.mjs` ทำตามลำดับ: รัน `server/src/db/schema.sql` → migration ทุกไฟล์ใน `server/src/db/migrations/` เรียงตามชื่อ → รัน migration ทั้งชุด **อีกรอบ** (ตรวจว่ารันซ้ำได้) → `seed()` → snapshot โครงสร้างแบบเดียวกับ `dump-neon.mjs` → diff กับ `neon-schema-before-final-recheck-2026-12-22.json` พิมพ์คอลัมน์/constraint/index ที่ขาดหรือเกินแยกตามตาราง แต่ละความต่างและ migration ที่รันซ้ำไม่ได้ = รายการบั๊กหนึ่งข้อ
- [ ] **Step 2:** ลองทางที่ README บอกไว้ด้วย: `npm run db:reset` ใน PowerShell แล้วดูว่า seed ทำงานจริงไหม (`SELECT count(*) FROM staff` ต้องได้ 4) — `seed.js` เทียบ `import.meta.url` กับ `` `file://${process.argv[1]}` `` ซึ่งบน Windows น่าจะไม่ตรงกัน ถ้าได้ 0 ให้จดเป็นบั๊ก
- [ ] **Step 3:** รันเทสเดิมทั้งหมด แล้วจดผลผ่าน/ตก พร้อมชื่อข้อที่ตกลง `fresh-install.md`:
  - `cd server && TEST_DATABASE_URL=<DATABASE_URL> node --test --test-concurrency=1 test/*.test.js` (รวม `core.test.js` ซึ่งล้างฐาน)
  - `node --test customer-web/tests/*.test.cjs`
  - `node --test web/src/lib/*.test.js`
  - `npm --prefix web run build`
- [ ] **Step 4:** รัน `npm run db:demo` (สร้างข้อมูลจำลองหลังจาก `core.test.js` ล้างไปแล้ว) จากนั้นรัน `node e2e/scripts/seed-scenarios.mjs` ซึ่งเพิ่มผ่าน API/SQL และรันซ้ำได้ (ตรวจว่ามีอยู่ก่อนแล้วไม่ใส่ซ้ำ):
  - พนักงานที่ลาออก `left1/staff1234`
  - โต๊ะ T01–T04 มี `display_name` และ `category_ids` ต่างกัน, T05–T06 รับทุกบริการ
  - สินค้าที่สต๊อกเป็น 0 หนึ่งตัว และสินค้าทุกตัวมี `barcode` ไม่ซ้ำ
  - แพ็กเกจที่เปิดขาย 1 แบบ, บัตรแพ็กเกจของลูกค้า #2 ที่หมดอายุแล้ว 1 ใบ และที่ใช้ครบแล้ว 1 ใบ
  - ผู้จำหน่าย 1 ราย, โปรโมชันที่หมดอายุแล้ว 1 อัน
- [ ] **Step 5:** ผ่านเมื่อ ล็อกอิน API ได้ครบ 4 บัญชี และ `GET /api/public/catalog` คืนบริการมากกว่า 0 รายการ · Commit `test(e2e): fresh install check and scenario seed`

### Task 3: โครงชุดเทส + เทสเปิดทุกหน้า

**Files:**
- Create: `e2e/playwright.config.mjs`, `e2e/global-setup.mjs`, `e2e/fixtures.mjs`, `e2e/lib/accounts.mjs`, `e2e/lib/dates.mjs`, `e2e/lib/dates.test.mjs`, `e2e/ui/smoke.spec.mjs`

**Interfaces:**
- Consumes: `query` (Task 1), ข้อมูลจาก Task 2
- Produces:
  - `accounts.mjs`: `STAFF = { admin:{username,password}, manager, staff, staff2, left }`, `CUSTOMER = {phone,password}`, `uniquePhone(): string` (`099` + 7 หลักจากเวลา + สุ่ม ไม่ซ้ำระหว่างรอบ)
  - `dates.mjs`: `bangkokNow(): Date`, `nextOpenSlot({ minutes, from?, weekday? }): { date: 'YYYY-MM-DD', time: 'HH:MM' }` ช่วงแรกที่ร้านเปิดและบริการเสร็จก่อนร้านปิด อย่างน้อย 1 ชั่วโมงหลังเวลาปัจจุบัน, `closingSlot({ minutes, weekday? })` ช่วงที่เสร็จพอดีเวลาปิด
  - `fixtures.mjs` export `test`, `expect`:
    - `api(role)` → `APIRequestContext` ที่แนบ Bearer token ของบทบาทนั้น (`'admin'|'manager'|'staff'|'customer'|'anon'`)
    - `db` → `{ query }`
    - `guard` (auto) → บล็อก `**/*.onrender.com/**` และ `**/*.vercel.app/**` (ถ้ามี request ไปจริงให้เทสตก), เก็บ `console.error`/`pageerror` และ response ≥500 ของหน้านั้น แล้ว assert ว่าว่างตอนจบเทส แนบรายการเป็น attachment
  - `playwright.config.mjs` มี projects: `staff-desktop` (1366×768), `staff-tablet` (iPad landscape), `customer-mobile` (390×844, `isMobile`), `customer-desktop` (1366×768), `api` (ไม่มี browser) · `webServer` 3 ตัว: API `node src/index.js` (cwd `server`, env เว้น LINE/Cloudinary ว่าง, port 4000), `npm --prefix web run dev` (5173), `node customer-web/dev-server.mjs` (5174) · `trace: 'retain-on-failure'`, `screenshot: 'only-on-failure'`, `retries: 0`, `workers: 1`
  - `global-setup.mjs` ล็อกอินผ่าน API ครั้งเดียวต่อบทบาท แล้วเขียน `e2e/.auth/<role>.json` (localStorage ของ origin 5173 สำหรับพนักงาน และ 5174 สำหรับลูกค้า ใช้ key เดียวกับที่ `web/src/lib/api.js` และ `customer-web/api-client.js` ใช้) — ล็อกอินครั้งเดียวเพื่อไม่ชน rate limit
- [ ] **Step 1:** เขียน `dates.test.mjs` assert: (ก) เวลา 2026-12-27 (อาทิตย์) 09:00 ไทย, `minutes:120` → `{date:'2026-12-27', time:'13:00'}` · (ข) 2026-12-22 19:30, `minutes:45` → วันที่ 23 เวลา `10:00` · (ค) `closingSlot({minutes:120})` ในวันจันทร์ → `18:00` · (ง) ผลไม่ขึ้นกับ timezone ของเครื่อง (รันด้วย `TZ=UTC` ได้ผลเท่ากัน)
- [ ] **Step 2:** รัน `node --test e2e/lib/dates.test.mjs` → FAIL (ยังไม่มีฟังก์ชัน)
- [ ] **Step 3:** เขียน `dates.mjs` ให้ผ่าน (อ่าน `SHOP_HOURS` จาก env ถ้ามี ไม่มีใช้ค่าเริ่มต้น) แล้วรันซ้ำ → PASS
- [ ] **Step 4:** เขียน `smoke.spec.mjs`: แต่ละบทบาทเปิดทุก route ใน `web/src/App.jsx` ที่บทบาทนั้นเข้าได้ และ route ที่เข้าไม่ได้ต้องพาออก (Staff เปิด `/dashboard`, `/admin/*` ไม่ได้ · Manager เปิด `/admin/*` ไม่ได้) · ลูกค้าและคนที่ไม่ได้ล็อกอินเปิด `customer-web/*.html` ทั้ง 12 หน้า · หน้าเก่า `/`, `/login`, `/register`, `/c/login`, `/c` · ทุกหน้า: `guard` ว่าง, มีหัวข้อ (`h1` หรือ `[role=heading]`) ที่มองเห็นได้, ไม่มีข้อความ `undefined`/`NaN`/`[object Object]` ในหน้า
- [ ] **Step 5:** รัน `npx playwright test ui/smoke.spec.mjs` — ทุกข้อที่ตก ให้ triage ตามกฎใน Global Constraints แล้วจดบั๊ก ผ่านเมื่อข้อที่เหลือตกล้วนมี tag `@BUG-xx`
- [ ] **Step 6:** Commit `test(e2e): harness, guards and page smoke tests`

### Task 4: เส้นทางลูกค้า (เว็บลูกค้า)

**Files:**
- Create: `e2e/ui/customer/register.spec.mjs`, `booking.spec.mjs`, `account.spec.mjs`, `gifts.spec.mjs`

**Interfaces:**
- Consumes: `test`, `api`, `db`, `uniquePhone`, `nextOpenSlot` (Task 3)
- Produces: helper `registerCustomer(page, { phone, name }) => { customerId }` ใน `register.spec.mjs` (export ให้ไฟล์อื่นใช้)

ทุกไฟล์รันใน `customer-mobile` และ `customer-desktop` ทุกปุ่มหลักต้อง `toBeVisible()` และ `boundingBox()` อยู่ในจอ ไม่ถูก element อื่นทับ (ตรวจด้วย `elementFromPoint` ที่จุดกลางปุ่ม)

- [ ] **Step 1:** `register.spec.mjs` — สมัคร 3 ขั้นด้วย `uniquePhone()` ชื่อไทย + ข้อมูลสุขภาพ + ยินยอม → ล็อกอินอยู่ และ `db` มีลูกค้าเบอร์นี้ 1 แถว พร้อม `customer_health_records` 1 แถว · สมัครซ้ำเบอร์เดิม → ข้อความภาษาไทยว่าเบอร์นี้มีแล้ว ไม่สร้างแถวที่สอง · ไม่ติ๊กยินยอม → ไปขั้นถัดไปไม่ได้ · เบอร์ 9 หลัก หรือมีตัวอักษร → ข้อความ error อยู่ที่ช่องเบอร์ · กด Back ระหว่างขั้นที่ 2 แล้วกลับมา → ค่าที่กรอกยังอยู่หรือได้คำเตือน (ถ้าหายเงียบ ๆ = UX)
- [ ] **Step 2:** `booking.spec.mjs` — ล็อกอิน → จองบริการ 2 อย่าง + เลือกช่าง + เลือกโต๊ะเอง + โน้ต ที่ `nextOpenSlot({minutes: <รวม duration>})` → หน้าสรุปแสดงชื่อโต๊ะที่ลูกค้าเห็น (ไม่ใช่รหัส `T0x`) และ `db` มี `appointments` สถานะ `CONFIRMED` + `appointment_services` 2 แถว · ให้ร้านเลือกโต๊ะให้ (ตรวจข้อ HANDOFF "แสดง T03") · จองช่วงที่เลยเวลาปิด (`closingSlot` + 30 นาที) → ทำไม่ได้ พร้อมข้อความ · ยังไม่ล็อกอินกดจอง → พาไปล็อกอินแล้วกลับมาที่การจองเดิม (ร่างไม่หาย) · ล็อกเอาต์ → ร่างการจองถูกล้าง
- [ ] **Step 3:** `account.spec.mjs` — 4 แท็บเปิดได้ · แก้ข้อมูลสุขภาพ → ฉบับใหม่เพิ่ม 1 แถวใน `customer_health_records` ฉบับเก่ายังอยู่ · เลื่อนนัดไปช่วงว่าง → `appointment_time` เปลี่ยน · เลื่อนไปช่วงที่ช่างไม่ว่าง → ข้อความ · ยกเลิกนัด → สถานะ `CANCELLED` และหายจากรายการนัดถัดไป · เปิดฟอร์มเลื่อนนัด A แล้วยกเลิกนัด B → ฟอร์ม A ยังอยู่ (ยืนยันการแก้ 13 ธ.ค.) · ลูกค้า A ใส่ id นัดของลูกค้า B ใน request เลื่อนนัด → 403/404
- [ ] **Step 4:** `gifts.spec.mjs` — หน้าแพ็กเกจแสดงแพ็กเกจที่เปิดขาย (จาก Task 2) พร้อมราคาและส่วนที่ประหยัด, ปุ่มซื้อพาไป LINE `https://lin.ee/8wBuZTO` (ตรวจ `href` อย่างเดียว ห้ามเปิด) · บัญชี › บัตรของขวัญของลูกค้า #2 แสดงบัตรที่ใช้ได้, หมดอายุ, ใช้ครบ ต่างกันชัดเจน
- [ ] **Step 5:** รัน `npx playwright test ui/customer --project=customer-mobile --project=customer-desktop` → triage + จดบั๊ก ผ่านเมื่อข้อที่ตกล้วนมี `@BUG-xx`
- [ ] **Step 6:** Commit `test(e2e): customer journeys`

### Task 5: เส้นทางหน้าร้าน (เว็บพนักงาน บทบาท Staff)

**Files:**
- Create: `e2e/ui/frontdesk/appointment-to-bill.spec.mjs`, `walk-in.spec.mjs`, `customers.spec.mjs`

**Interfaces:**
- Consumes: Task 3 fixtures, `registerCustomer` (Task 4)
- Produces: `stockOf(db, productId): Promise<number>` และ `openTableFromUi(page, { table, customerPhone }) => sessionId` ใน `e2e/ui/frontdesk/helpers.mjs`

รันใน `staff-desktop` และ `staff-tablet` · ทุกครั้งที่ระบบตัดสต๊อก ให้ตรวจจำนวนที่ลดตรงกับ `preset_items.quantity_used` (หรือจำนวนที่ใส่เอง) และมี `inventory_logs` ที่ตรงกัน

- [ ] **Step 1:** `appointment-to-bill.spec.mjs` — นัดวันนี้ (สร้างผ่าน `api('customer')`) → หน้าคิวนัดแสดง → "เริ่มบริการ" เปิดโต๊ะตามนัด → Session เห็นบริการที่จอง + แถบเตือนแพ้ของลูกค้า #1 → ใส่ Preset A (สต๊อก 4 ตัวลดตาม preset) → แก้สูตรระหว่างทำ → ใส่สินค้าขาย 1 ชิ้น → "เพิ่มบริการ (ไม่ตัดสต๊อก)" ตัดผม (สต๊อกไม่เปลี่ยน) → ลบบรรทัดบริการ 1 บรรทัด (เคมีคืน) → เช็คบิลพร้อมโปรฯ 10% และแพ็กเกจทรีทเม้นท์ → ยอดในจอเท่ากับ `POST /sessions/:id/quote` และ `orders.total_amount` (คำนวณเอง: ราคา − โปร − แพ็กเกจ) → PromptPay QR แสดง → ใบเสร็จแสดงทุกบรรทัด, ส่วนลด และเลขบิล → แพ็กเกจเหลือ `remaining_treatments − 1` → โต๊ะว่าง
- [ ] **Step 2:** `walk-in.spec.mjs` — walk-in ลูกค้าใหม่จาก CustomerPicker (สร้างลูกค้าใหม่ในกล่อง) → เปิดโต๊ะที่มีนัดอีก 30 นาที → มีคำเตือน · ใส่ Preset ที่สินค้าสต๊อก 0 → ระบบบอกก่อนว่าไม่พอ ไม่ตัดจนติดลบ (ถ้าติดลบ = Critical) · ยกเลิก Session → สต๊อกที่ตัดไปคืนครบ · เปิดโต๊ะเดียวกันซ้ำในอีกแท็บ → ปฏิเสธ
- [ ] **Step 3:** `customers.spec.mjs` — ค้นหาลูกค้าด้วยเบอร์บางส่วน/ชื่อไทย · โปรไฟล์: ประวัติบริการ, รูป Before/After, ประวัติสุขภาพหลายฉบับ, บัตรแพ็กเกจ · แก้ข้อมูลแล้วปิดไม่บันทึก → ถามก่อน, เปิดใหม่เห็นค่าเดิม · ขายแพ็กเกจให้ลูกค้า → มีบิลขายแยก, บัตรมี `expired_at` = วันนี้ + `validity_months` · หน้า "งานของฉัน" ของ `nan` แสดงงานที่เพิ่งทำใน Step 1 · หน้าแจ้งเตือนแสดงสินค้าต่ำกว่า Threshold จาก Step 1–2 และกดอ่านแล้วหายจากจำนวน
- [ ] **Step 4:** รัน `npx playwright test ui/frontdesk --project=staff-desktop --project=staff-tablet` → triage + จดบั๊ก
- [ ] **Step 5:** Commit `test(e2e): front-desk journeys`

### Task 6: เส้นทาง Manager และ Admin

**Files:**
- Create: `e2e/ui/manager/bills.spec.mjs`, `stock.spec.mjs`, `reports.spec.mjs`, `admin.spec.mjs`

**Interfaces:**
- Consumes: Task 3 fixtures, `openTableFromUi`, `stockOf` (Task 5)

- [ ] **Step 1:** `bills.spec.mjs` (manager) — ถอยบิลที่ใช้แพ็กเกจ → ต้องใส่เหตุผล, แพ็กเกจคืน 1 ครั้ง, สต๊อกคงเดิม (ตามที่ออกแบบไว้ใน `CHANGES-2026-12.md` ข้อ 25; ถ้าเอกสารกับพฤติกรรมไม่ตรงกัน ให้จดเป็นข้อสังเกต) · แก้ไขบิล → บิลเดิม VOID, Session ใหม่ไม่มีโต๊ะ, บรรทัดเดิมครบ, สต๊อกไม่ถูกตัดซ้ำ → แก้ราคา/ลบบรรทัด → จ่าย → ยอดรายงานวันนี้นับเฉพาะบิลใหม่ · บิลขายแพ็กเกจ: ไม่มีปุ่มแก้ไขบิล · Staff ไม่เห็นปุ่มถอย/แก้ไขบิล
- [ ] **Step 2:** `stock.spec.mjs` — ใบสั่งซื้อ: "⚡ เติมสินค้าที่ต่ำกว่า Threshold" ต่อท้าย ไม่ทับ → บันทึก → รับของ → สต๊อกเพิ่มเท่ากับ `จำนวนแพ็ก × pack_size` และมี log · รับใบเดิมซ้ำไม่ได้ · ยกเลิก PO ที่ยังไม่รับ · หน้าสต๊อก: ปรับยอดนับเป็นขวด และทิ้งของเสีย → log มีเหตุผล · ค้นหาสินค้าด้วย barcode (บันทึกผลว่ามีหรือไม่มีช่องให้ค้น เป็นข้อมูลสำหรับแอปสแกนรับของ) · ประวัติคลังกรองตามสินค้า/วันที่ได้
- [ ] **Step 3:** `reports.spec.mjs` — แดชบอร์ดและรายงานยอดขาย/การใช้เคมีของวันนี้ตรงกับผลรวมจาก `db` (`SUM(total_amount) WHERE status='COMPLETED'` ของวันนี้ตามเวลาไทย) · เลือกช่วงวันที่ข้ามเดือน · ช่วงที่ไม่มีข้อมูลแสดง "ไม่มีข้อมูล" ไม่ใช่จอว่างหรือ NaN
- [ ] **Step 4:** `admin.spec.mjs` (admin) — สร้าง/แก้ สินค้า (barcode ซ้ำ → ข้อความ), Preset, บริการ, หมวด, โปรโมชัน (วันจบก่อนวันเริ่ม → ปฏิเสธ), แพ็กเกจ (แก้ `service_id` ของแม่แบบที่ขายแล้ว → 409 พร้อมข้อความในจอ) · พนักงาน: สร้าง → ล็อกอินได้, ปิดใช้งาน → ล็อกอินไม่ได้ และ token เดิมใช้ต่อไม่ได้ · รีเซ็ตรหัสลูกค้า · ตั้งค่าโต๊ะ (ชื่อ + หมวด) แล้วเว็บลูกค้าเห็นชื่อใหม่ · Audit แสดงการกระทำที่เพิ่งทำ · หน้า QR ร้านแสดง QR
- [ ] **Step 5:** รัน `npx playwright test ui/manager --project=staff-desktop` → triage + จดบั๊ก
- [ ] **Step 6:** Commit `test(e2e): manager and admin journeys`

### Task 7: เคสทาง API

**Files:**
- Create: `e2e/api/permissions.spec.mjs`, `concurrency.spec.mjs`, `invalid-input.spec.mjs`, `business-rules.spec.mjs`, `known-issues.spec.mjs`

**Interfaces:**
- Consumes: `api(role)`, `db`, `nextOpenSlot`, `closingSlot`, `uniquePhone` (Task 3)

ทุกไฟล์รันใน project `api`

- [ ] **Step 1:** `permissions.spec.mjs` — ตารางในไฟล์: ทุก route จาก `server/src/modules/*.js` (ใช้ `grep` หา `r.(get|post|put|patch|delete)`) × `anon|customer|staff|manager|admin` → status ที่คาด (401/403/2xx) อ่านจาก middleware ที่ route นั้นใช้ · ทดสอบเฉพาะว่าเข้าได้หรือไม่ (ส่ง body ว่าง, 400 นับเป็น "เข้าได้") · route ที่ทำลายข้อมูลส่งด้วย id ที่ไม่มีอยู่ · ลูกค้า A อ่าน/แก้ข้อมูลของ B ผ่าน `/me/*` ไม่ได้ · token ของพนักงานที่ถูกปิดใช้งาน → 401
- [ ] **Step 2:** `concurrency.spec.mjs` — ใช้ `Promise.all`: ลูกค้า 2 คนจองช่าง+ช่วงเวลา+โต๊ะเดียวกัน → สำเร็จ 1 อีกคน 409 · เช็คบิล Session เดียวกัน 2 ครั้งพร้อมกัน → บิล COMPLETED 1 ใบ, สต๊อกและแพ็กเกจถูกหักครั้งเดียว · รับ PO เดียวกัน 2 ครั้งพร้อมกัน → สต๊อกเพิ่มครั้งเดียว · ใช้แพ็กเกจที่เหลือ 1 ครั้งใน 2 บิลพร้อมกัน → สำเร็จ 1 · ใส่ Preset 2 ครั้งพร้อมกันบนสินค้าที่พอแค่ครั้งเดียว → ไม่ติดลบ
- [ ] **Step 3:** `invalid-input.spec.mjs` — ใน route สร้าง/แก้ ลูกค้า, นัด, สินค้า, บริการ, โปรฯ, แพ็กเกจ, PO ส่งค่า: เวลา `99:99`, วันที่ `2026-02-30`, id `abc`/`-1`/`1.5`, จำนวนติดลบ/0/`1e9`, ข้อความ 10,000 ตัว, อีโมจิ `💇‍♀️`, ชื่อไทยยาว 200 ตัว, ช่องบังคับว่าง, `null` → ต้องได้ 400 พร้อม `error` ภาษาไทย หรือ 2xx ที่บันทึกค่าตามจริงและอ่านกลับได้เหมือนเดิม · 500 = บั๊ก
- [ ] **Step 4:** `business-rules.spec.mjs` — จองให้เสร็จพอดีเวลาปิด → ได้ · เกิน 1 นาที → ไม่ได้ · วันอาทิตย์ 12:30 → ไม่ได้ · จองย้อนหลัง → ไม่ได้ · ลูกค้าจองซ้อนเวลาตัวเอง → ไม่ได้ · ใช้แพ็กเกจหมดอายุ/ใช้ครบ/ของคนอื่น/บิลไม่มีบริการนั้น → ปฏิเสธพร้อมเหตุผล · ถอยบิลซ้ำ, แก้ไขบิลซ้ำ → 409 · โปรฯ หมดอายุใช้ไม่ได้ · ยอด min_spend ไม่ถึง → โปรฯ ไม่ลด · refresh token หมดอายุ/ถูก logout แล้ว → 401 · ล็อกอินผิดต่อเนื่องจนโดน rate limit → 429 พร้อมข้อความ (ใช้บัญชี `boss` เพื่อไม่ล็อกบัญชีอื่น และรันเป็นเทสสุดท้ายของไฟล์)
- [ ] **Step 5:** `known-issues.spec.mjs` — 1 เทสต่อ 1 ข้อใน `docs/HANDOFF.md` ข้อ 3 ที่ยังเกิดอยู่ (เปิดนัดที่ยกเลิกแล้วโดยไม่ตรวจเวลาเปิดร้าน/นัดซ้อน, เลื่อนนัดที่มีช่าง Manager/ช่างที่ออก, `99:99` → 500, `SHOP_HOURS` ผิดไม่เตือน ผ่านการรัน `server/src/config.js` ด้วยค่าผิดใน child process) ยืนยันว่ายังเกิดจริงแล้วใส่ `@BUG-xx`
- [ ] **Step 6:** รัน `npx playwright test api --project=api` → triage + จดบั๊ก
- [ ] **Step 7:** Commit `test(e2e): API permissions, concurrency, input and rule cases`

### Task 8: พฤติกรรมผู้ใช้จริงบนหน้าจอ

**Files:**
- Create: `e2e/ui/real-behaviour.spec.mjs`

**Interfaces:**
- Consumes: Task 3 fixtures, helper จาก Task 4–5

- [ ] **Step 1:** เขียนเทส (staff-desktop + customer-mobile ตามหน้าที่ใช้):
  - ดับเบิลคลิกปุ่ม "บันทึก"/"ยืนยันจอง"/"เช็คบิล"/"รับของ" → สร้างแค่ 1 รายการใน `db`
  - กด Refresh กลางฟอร์มเช็คบิลและฟอร์มจอง → ไม่มีข้อมูลซ้ำ จอกลับมาใช้งานต่อได้
  - กด Back ของเบราว์เซอร์ในกล่องฟอร์มที่กรอกค้าง → ถามก่อนหรือไม่ทิ้งเงียบ ๆ
  - ปิดกล่องฟอร์มทุกหน้าที่ใช้ `<Modal dirty>` ด้วย Esc/คลิกพื้นหลัง/ปุ่มปิด → ถามก่อน
  - 2 แท็บ: แท็บ A เช็คบิล แท็บ B ยังเปิด Session เดิมแล้วกดใส่สินค้า → ข้อความชัดเจน ไม่สร้างรายการในบิลที่ปิดแล้ว
  - ลบ access token ใน localStorage กลางงาน (จำลองหมดอายุ) แล้วกดบันทึก → refresh เองหรือพาไปล็อกอินพร้อมข้อความ และกรณีพาไปล็อกอิน ตรวจว่าข้อมูลที่กรอกหายไหม (หาย = UX)
  - เน็ตหลุด: `context.setOffline(true)` ตอนกดบันทึก → ข้อความว่าเชื่อมต่อไม่ได้ ไม่ค้างหมุน
  - ใช้คีย์บอร์ดอย่างเดียว (Tab/Enter) จองนัดในเว็บลูกค้า และเปิดโต๊ะในเว็บพนักงานได้ครบ
- [ ] **Step 2:** รัน `npx playwright test ui/real-behaviour.spec.mjs` → triage + จดบั๊ก
- [ ] **Step 3:** Commit `test(e2e): real user behaviour cases`

### Task 9: แผนผังระบบ + เทียบงานแอปมือถือเดิม

**Files:**
- Create: `docs/system-map.html`

**Interfaces:**
- Consumes: ผลการอ่านโค้ดตอนทำ Task 3–8 (route, สิทธิ์, สถานะ)

- [ ] **Step 1:** อ่าน `guide` ของ claude-artifacts หัวข้อ `pages`, `design`, `diagrams` ก่อนเขียน
- [ ] **Step 2:** เขียน `docs/system-map.html` ภาษาไทย ไฟล์เดียว เปิดได้แบบออฟไลน์ (ไม่โหลดสคริปต์จาก CDN) มี 5 ส่วนตามข้อ 5.3 ของ spec ทุกกล่องในแผนผังบอกชื่อไฟล์หรือ route ที่เกี่ยวข้อง ส่วนที่ 5 (มือถือเดิม → เว็บ) ทำจาก `mobile/src/app/**` ทุกหน้าจอ: หน้าจอมือถือ | ทำอะไร | หน้าเว็บที่ใช้แทน | ครบไหม · มีตำแหน่งของแอปสแกนรับของที่จะทำใหม่ และ API ที่น่าจะใช้ (`/products`, `/purchase-orders/:id/receive`, `/products/:id/adjust`, ฟิลด์ `barcode`)
- [ ] **Step 3:** ตรวจว่าทุก route ใน `web/src/App.jsx` และทุกไฟล์ใน `server/src/modules/` ปรากฏในแผนผังอย่างน้อย 1 ครั้ง (สคริปต์ grep เล็ก ๆ พิมพ์รายการที่ไม่มี → ต้องว่าง) และเปิดไฟล์ใน Chromium ผ่าน Playwright แล้วไม่มี console error
- [ ] **Step 4:** เผยแพร่เป็น artifact ส่วนตัว (`publish_files` จาก `docs/system-map.html`, icon `map`) จดลิงก์ไว้ในหัวไฟล์ `RECHECK-2026-12.md` (Task 10)
- [ ] **Step 5:** Commit `docs: system map`

### Task 10: รีวิว UX + รายงานบั๊ก + ส่งมอบ

**Files:**
- Create: `docs/RECHECK-2026-12.md`
- Modify: `docs/HANDOFF.md`

**Interfaces:**
- Consumes: บั๊กจาก Task 2–8, ภาพหน้าจอจาก `e2e/test-results/`, ลิงก์แผนผังจาก Task 9

- [ ] **Step 1:** เดินแบบผู้ใช้จริงด้วยตา (Playwright `headed` หรือภาพหน้าจอทีละขั้น) งานที่ทำบ่อย 6 งาน: ลูกค้าจองนัด (มือถือ), ลูกค้าเลื่อนนัด (มือถือ), พนักงานเปิดโต๊ะ→เช็คบิล, พนักงานขายแพ็กเกจ, Manager แก้ไขบิล, Manager สั่งซื้อ+รับของ · แต่ละงานจด: จำนวนคลิก/หน้าจอ, จุดที่ต้องคิดหรือเดา, ข้อความที่สับสน, จุดที่พลาดง่าย → รายการ `UX-xx` ตามรูปแบบใน spec ข้อ 5.5 เก็บภาพไว้ที่ `e2e/results/ux/UX-xx.png`
- [ ] **Step 2:** รวมบั๊กทั้งหมดลง `docs/RECHECK-2026-12.md` ตามรูปแบบใน spec ข้อ 5.5:
  - ต้นไฟล์: สรุป 1 ย่อหน้า, ตารางนับ BUG/UX ตามระดับ, 5 ข้อที่ควรแก้ก่อน, ลิงก์แผนผัง, วิธีรันเทส (`cd e2e && npx playwright test`)
  - ท้ายไฟล์: ข้อสังเกตที่ไม่ใช่บั๊ก (รวมผลตารางมือถือเดิม→เว็บ และเรื่องพอร์ทัลลูกค้าเก่า `/c`) และคำถามถึงเจ้าของร้าน (รวมคำถาม 6 ข้อใน HANDOFF ข้อ 2)
  - ทุก `BUG-xx` ในรายงานมีเทสที่ใช้ tag เดียวกันใน `e2e/` และกลับกัน (สคริปต์ grep เทียบ 2 ฝั่ง → ต้องตรงกัน)
- [ ] **Step 3:** รัน suite ทั้งชุด 2 รอบติดกัน (`npx playwright test` ×2) โดยไม่รีเซ็ตฐาน → ทั้งสองรอบ ข้อที่ตกต้องเป็นชุด `@BUG-xx` เดียวกันทุกข้อ (ตรวจ Review Focus ข้อ 2) จดผลรอบสุดท้ายลงต้นรายงาน
- [ ] **Step 4:** อัปเดต `docs/HANDOFF.md`: ข้อ 1 เพิ่มรอบ 22 ธ.ค. (สถานะ, ลิงก์รายงาน/แผนผัง, ฐานข้อมูลตอนนี้เป็นข้อมูลทดสอบที่คงไว้ตามที่เจ้าของร้านสั่ง) · ข้อ 6 เพิ่มคำสั่งรัน e2e · ข้อ 4 แก้กฎ Neon ว่าล้างได้แล้วจนกว่าข้อมูลจริงจะมา
- [ ] **Step 5:** Commit `docs: final recheck report and handoff` — ห้าม push

---

## Self-Review

- Spec ครบ: 5.1→T1, 5.2→T2, 5.3→T9, 5.4 หน้าจอ→T3–T6, T8 · API→T7, ห้ามส่งออก→Global + `guard` (T3), 5.5→T10, ข้อ 7 พอร์ทัลเก่า→T3 smoke + T10, มือถือเทียบ→T9, ข้อ 8 คงข้อมูล→Global + T10 Step 4
- ชื่อ interface ที่ใช้ข้าม task: `query`, `api(role)`, `db`, `guard`, `uniquePhone`, `nextOpenSlot`, `closingSlot`, `registerCustomer`, `openTableFromUi`, `stockOf` — กำหนดไว้ใน T1/T3/T4/T5 ตรงกันทุกที่
