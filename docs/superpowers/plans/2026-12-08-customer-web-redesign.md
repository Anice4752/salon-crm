# Customer-web redesign + table booking Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** `customer-web/` looks and behaves like the friend's design `Mel9n/my88-salon@4964a47`, every page still uses real Salon CRM data, and the rules land at the same time: table booking, per-weekday hours, no overlapping bookings, health records with history, and one sign-up path.

**Architecture:** First the server changes (Express + PostgreSQL). These are additive migrations plus new libraries: `lib/hours.js` (rewritten), `lib/tables.js` and `lib/health-records.js`. The booking checks stay in one place, `lib/availability.js`. Next the staff web (`web/`, React/Vite) and mobile (`mobile/`, Expo) changes. Last, the customer-web is ported page by page. Each page starts from the friend's HTML/CSS at `4964a47`. Their mock scripts are removed and our API modules are re-wired in their place.

**Tech Stack:** Node ≥20, Express, zod, pg, `node:test` + supertest (server tests run against `DATABASE_URL` = Neon trial data); React 19 + Vite (staff web); Expo (mobile); plain HTML/CSS/JS (customer-web, tests `node --test customer-web/tests/*.test.cjs`).

**Spec:** `docs/superpowers/specs/2026-12-08-customer-web-redesign-design.md`

## Global Constraints

- Hours: **Mon–Sat 10:00–20:00, Sun 13:00–20:00** (Asia/Bangkok). A booking is valid only if `start >= open` and `start + total service minutes <= close`.
- Overlap uses half-open intervals: back-to-back bookings are allowed and there is no buffer. Appointments that count are `PENDING`/`CONFIRMED`/`IN_SERVICE`.
- Every create/move path holds `lockBookings(db)` inside one transaction. These paths are customer create, customer reschedule, staff create, and staff PATCH.
- Migrations are additive only, in `server/src/db/migrations/2026-12-08-redesign.sql`, mirrored in `schema.sql`. Never wipe Neon data.
- Server tests touch only their own test phones (`09900007xx`/`09900008xx`, new ranges) and dates ~900 days out. They must never call endpoints that write `audit_logs` unless the test cleans up.
- Customer-facing copy is Thai. Never change shop contact (099-239-9535, `https://lin.ee/8wBuZTO`, Google Maps), the About text or the name MY88 SALON.
- No "preview/ทดลอง/สมมติ/ข้อมูลตัวอย่าง/ไม่ส่งถึงร้าน", `MY88Data`, `mock-*`, `local-auth`, `local-data`, `booking-catalog.js` or `store-catalog.json` in deployed customer-web files.
- Single price per service (`services.price`), with no hair-length variants. No cart/checkout. No `portfolio.html`/`stylist-*.html`.
- Commit locally after each task. **Never `git push`** until the owner has tested locally.
- Friend's design source is `C:\Users\Asus\AppData\Local\Temp\claude\s\893688970022\scratchpad\friend-repo\my88-salon` at `4964a47`. If it is missing: `git clone https://github.com/Mel9n/my88-salon <scratchpad>/friend-repo/my88-salon && git -C … checkout 4964a47`.

## Review Focus

1. **Sunday morning / late slot** on the booking page: the client must not offer a slot the server rejects (Sun 10:00, or 19:00 for a 3-hour service). Test in Task 12 (`slotsFor` unit test) and Task 1.
2. **Rescheduling into a slot that only your own appointment blocks** (same stylist/table, shift by 30 min) must succeed. Test in Task 5.
3. **A customer registered before this change** keeps their health text in `allergies` and has no health record. The staff alert still shows, and the account health section is empty but can be filled. Test in Task 7.
4. **Two customers confirming the same table and slot at once**: exactly one gets 201 and the other gets 409 `TABLE_TAKEN`. Test in Task 4 (parallel `Promise.all`).
5. **Logging in mid-booking** keeps services, stylist, date, time and table choice. Test in Task 12 (draft round-trip unit test).

---

### Task 0: Backup

- [ ] **Step 1:** `git tag -a backup/before-customer-web-redesign -m "before customer-web redesign"` on current `main` HEAD.
- [ ] **Step 2:** `git archive --format=zip -o C:\D_Drive\salon-crm-backups\salon-crm-before-customer-web-redesign-<shortsha>.zip HEAD`.
- [ ] **Step 3:** JSON dump of all Neon tables to `C:\D_Drive\salon-crm-backups\neon-data-before-customer-web-redesign-2026-12-08.json`. Reuse the dump approach recorded in BACKUPS row 14.
- [ ] **Step 4:** Add row 22 to `docs/BACKUPS.md`, then commit `docs(backups): before customer-web redesign`.

### Task 1: Per-weekday shop hours + finish-before-close

**Files:**
- Modify: `server/src/config.js` (replace `shopOpen/shopClose` with `shopHours`), `server/src/lib/hours.js`, `server/src/modules/public.js` (`catalog.shop`), `server/src/modules/booking.js` + `server/src/modules/customers.js` (callers)
- Test: `server/test/hours.test.js` (new)

**Interfaces:**
- Produces:
  - `config.shopHours`: `Array<{open:'HH:MM', close:'HH:MM'}>` indexed 0=Sunday…6=Saturday. The default comes from the Global Constraints. Env `SHOP_HOURS` overrides it, in the format `"0=13:00-20:00;1-6=10:00-20:00"`.
  - `hoursFor(dateYMD: string) -> {open, close}`
  - `localParts(start: string) -> {date:'YYYY-MM-DD', minutes:number}`: Bangkok wall time. It accepts `YYYY-MM-DDTHH:MM[:SS]` with or without an offset.
  - `assertWithinHours(start: string, minutes: number)`: throws `badRequest(text, 'OUTSIDE_HOURS')`, where text = `ร้านรับนัด จันทร์–เสาร์ 10:00–20:00 น. อาทิตย์ 13:00–20:00 น. และบริการต้องเสร็จก่อนร้านปิด` (generated from config by `shopHoursText()`).
  - `catalog.shop = { name, hours: config.shopHours }`. Drop `open`/`close`. Task 12 is the only consumer.

- [ ] **Step 1: Write failing tests** in `hours.test.js`. They are pure, with no DB:
  - `hoursFor('2026-12-13')` (Sun) → `{open:'13:00',close:'20:00'}`; `hoursFor('2026-12-14')` (Mon) → `10:00/20:00`
  - `assertWithinHours('2026-12-13T12:59:00', 30)` throws code `OUTSIDE_HOURS`; `('2026-12-13T13:00:00', 30)` ok
  - `('2026-12-14T17:00:00', 180)` ok (ends 20:00 exactly); `('2026-12-14T17:01:00', 180)` throws
  - `('2026-12-14T09:30:00', 30)` throws; `localParts('2026-12-14T03:00:00Z')` → `{date:'2026-12-14', minutes:600}`
  - `SHOP_HOURS` parsing: `"0=13:00-20:00;1-6=10:00-20:00"` → 7 entries matching the default
- [ ] **Step 2:** Run `npm --prefix server test -- test/hours.test.js` → FAIL.
- [ ] **Step 3: Implement.** Replace every `withinShopHours(...)` call:
  - `customers.js` customer create: call `assertWithinHours(time, minutes)` after `bookingMinutes`.
  - `booking.js` staff create: call `assertWithinHours(time, minutes)` after `bookingMinutes`.
  - Delete `withinShopHours`.
- [ ] **Step 4:** `npm --prefix server test` → all pass. Update any existing test that booked at 09:xx or on Sunday morning so it uses a valid slot.
- [ ] **Step 5:** Commit `fix(booking): per-weekday shop hours and finish before closing`.

### Task 2: Customer cannot overlap their own bookings

**Files:**
- Modify: `server/src/lib/availability.js`, `server/src/modules/customers.js` (remove exact-time dup query)
- Test: `server/test/overlap.test.js` (add cases)

**Interfaces:**
- Produces: `assertBookable(db, { start, minutes, staffId=null, excludeId=null, customerId=null })`. When `customerId` is given, an active appointment of that customer overlapping `[start, start+minutes)` (excluding `excludeId`) throws `conflict('คุณมีนัดช่วงเวลานี้อยู่แล้ว', 'DUPLICATE_APPOINTMENT')`.

- [ ] **Step 1: Write failing tests** (same customer, two bookings via one token):
  - 11:00 long service, then 11:30 short service with a different stylist → 409 `DUPLICATE_APPOINTMENT`
  - 11:00 short (ends 11:00+d), then exactly at the end time → 201
  - cancel the first, then book the same slot again → 201
- [ ] **Step 2:** Run → FAIL on the first case.
- [ ] **Step 3: Implement** the customer check inside `assertBookable`, reusing `END_SQL`. Customer create passes `customerId: req.user.sub`. Staff create passes `customerId: d.customer_id`.
- [ ] **Step 4:** `npm --prefix server test` → pass.
- [ ] **Step 5:** Commit `fix(booking): a customer cannot double-book overlapping times`.

### Task 3: Migration for tables + health records

**Files:**
- Create: `server/src/db/migrations/2026-12-08-redesign.sql`
- Modify: `server/src/db/schema.sql`, `server/src/db/seed.js` (seed has T01–T06 → also seed `display_name` NULL; no change needed unless seed inserts explicit columns)

Content (exact):
```sql
ALTER TABLE salon_tables ADD COLUMN IF NOT EXISTS display_name TEXT;
ALTER TABLE salon_tables ADD COLUMN IF NOT EXISTS category_ids INT[];          -- NULL = ทุกหมวด
ALTER TABLE appointments ADD COLUMN IF NOT EXISTS table_number VARCHAR(20) REFERENCES salon_tables(table_number);
ALTER TABLE appointments ADD COLUMN IF NOT EXISTS table_mode VARCHAR(10) CHECK (table_mode IN ('manual','auto'));
CREATE TABLE IF NOT EXISTS customer_health_records (
  record_id    SERIAL PRIMARY KEY,
  customer_id  INT NOT NULL REFERENCES customers(customer_id) ON DELETE CASCADE,
  answers      JSONB NOT NULL,
  alert_text   TEXT,
  consented_at TIMESTAMP NOT NULL DEFAULT NOW(),
  source       VARCHAR(20) NOT NULL CHECK (source IN ('register','account'))
);
CREATE INDEX IF NOT EXISTS customer_health_records_customer ON customer_health_records (customer_id, record_id DESC);
CREATE INDEX IF NOT EXISTS appointments_table_time ON appointments (table_number, appointment_time);
```

- [ ] **Step 1:** Write the file and mirror it in `schema.sql`, with the comment `-- [EXT] 2026-12-08 redesign`.
- [ ] **Step 2:** Apply to Neon with `node server/src/db/apply-migration.js src/db/migrations/2026-12-08-redesign.sql` (run from `server/`). This is additive, which the memory rule allows. Record it in the DB-changes table in `docs/BACKUPS.md`.
- [ ] **Step 3:** `npm --prefix server test` → still pass.
- [ ] **Step 4:** Commit `feat(db): table categories, appointment tables, health records`.

### Task 4: Table library + public table availability + customer create with table

**Files:**
- Create: `server/src/lib/tables.js`
- Modify: `server/src/modules/public.js`, `server/src/modules/customers.js` (POST `/me/appointments`)
- Test: `server/test/tables.test.js` (new; test tables `ZT1`,`ZT2`,`ZT3` inserted/removed by the test, with test category ids taken from existing `service_categories`)

**Interfaces:**
- Produces (in `lib/tables.js`, all take a `db` client):
  - `compatibleTables(db, serviceIds:number[]) -> Array<{table_number, display_name}>`: active, and `category_ids IS NULL OR category_ids @> <all categories of serviceIds>`. Ordered by `table_number`.
  - `tableOptions(db, { start, minutes, serviceIds, excludeId=null }) -> Array<{table_number, display_name, available:boolean}>`
  - `assertTableFree(db, { tableNumber, start, minutes, excludeId=null })`: throws `conflict('โต๊ะนี้ไม่ว่างช่วงเวลานี้ กรุณาเลือกโต๊ะอื่น', 'TABLE_TAKEN')`
  - `pickTable(db, { start, minutes, serviceIds, excludeId=null }) -> string|null`: null when no compatible table exists. When compatible tables exist but all are busy, throws `conflict('ช่วงเวลานี้โต๊ะเต็ม กรุณาเลือกเวลาอื่น', 'NO_TABLE')`.
  - `resolveTable(db, { mode:'manual'|'auto', tableNumber, start, minutes, serviceIds, excludeId }) -> string|null`. Manual mode: the table must be compatible (else `badRequest('โต๊ะนี้ไม่รับบริการที่เลือก','TABLE_INCOMPATIBLE')`) and free. Auto mode: `pickTable`.
- Busy rule:
  - Active appointments with that `table_number` overlapping the interval (excluding `excludeId`).
  - Plus, **only when the interval's Bangkok date is today**: an OPEN `service_sessions` row on that table blocks `[now, max(opened_at + session service minutes (sum of `services.duration_minutes` over the session order's `order_details` with a service_id; none → 60), now + 60min))`. `is_reserved = TRUE` blocks the whole of today.
- Endpoint: `GET /api/public/tables?date=YYYY-MM-DD&time=HH:MM&service_ids=1,2` → `{ tables: tableOptions(...) }`. `Cache-Control: no-store`. The response has no customer/appointment fields.
- Customer create body adds `table_mode: z.enum(['manual','auto']).default('auto')` and `table_number: z.string().max(20).optional().nullable()`. It stores `table_number` and `table_mode`. The response includes `table_number`.

- [ ] **Step 1: Write failing tests:**
  - `compatibleTables` with a hair service: ZT1 (NULL) and ZT2 ([hair cat]) included; ZT3 ([other cat]) excluded
  - manual booking ZT2 at 11:00 → 201 with `table_number:'ZT2'`; a second customer booking manual ZT2 at 11:30 (overlap) → 409 `TABLE_TAKEN`; at the first booking's end time → 201
  - an auto booking gets a free compatible table (see the helper bullet below for the "all full" case)
  - pure helper `chooseTable(options: Array<{table_number, available}>) -> string|null|'FULL'` (exported from `lib/tables.js`, used by `pickTable`): `[]` → `null`; all unavailable → `'FULL'`; otherwise the first available. Unit-test all three. Real shop tables (T01–T06, `category_ids` NULL) are also candidates, so the integration tests must never change real tables. For auto mode, assert only that `table_number` is non-null and appears in `compatibleTables`.
  - cancelled appointment no longer blocks the table
  - **parallel:** two customers `Promise.all` manual ZT1 same slot → statuses sorted `[201, 409]`
  - `GET /api/public/tables` body keys per item are exactly `['available','display_name','table_number']`
- [ ] **Step 2:** Run → FAIL.
- [ ] **Step 3: Implement** `lib/tables.js` and wire it into the create path after `assertBookable`, inside the same transaction. Add `SELECT … FROM salon_tables WHERE table_number=$1 FOR UPDATE` in manual mode. `lockBookings` already serializes.
- [ ] **Step 4:** `npm --prefix server test` → pass.
- [ ] **Step 5:** Commit `feat(booking): customers choose a table or let the shop pick`.

### Task 5: Customer reschedule + my vouchers

**Files:**
- Modify: `server/src/modules/customers.js`
- Test: `server/test/reschedule.test.js` (new)

**Interfaces:**
- Produces:
  - `PATCH /api/me/appointments/:id`. Body: `{ appointment_time, staff_id?: number|null, table_mode?: 'manual'|'auto', table_number?: string|null }`. Only the owner's `PENDING`/`CONFIRMED` appointments whose time is in the future (else `badRequest('เลื่อนนัดนี้ไม่ได้')`). It runs `assertWithinHours`, `assertBookable` (with `excludeId` + `customerId`) and `resolveTable` (with `excludeId`). It sets `status='PENDING'` and returns the updated row with `services`. On any error, nothing changes.
  - `GET /api/me/appointments/:id/tables?date=&time=` → `{ tables }`: `tableOptions` with `excludeId=:id`, owner only (else 404).
  - `GET /api/me/vouchers` → `customerVouchers(req.user.sub)`.
  - `GET /api/me/appointments` rows include `table_number`, `table_mode`, plus `display_name` as `table_display_name`.

- [ ] **Step 1: Write failing tests:**
  - reschedule 11:00 → 11:30 with the same stylist and same manual table → 200, status `PENDING` (Review Focus 2)
  - reschedule into another customer's busy stylist → 409 `STYLIST_BUSY`, and GET shows the original time unchanged
  - another customer's token → 404/400; a `CANCELLED` appointment → 400
  - reschedule to Sunday 10:00 → 400 `OUTSIDE_HOURS`
  - `/me/vouchers` returns an array for a fresh customer
- [ ] **Step 2:** Run → FAIL. **Step 3:** Implement. **Step 4:** `npm --prefix server test` → pass.
- [ ] **Step 5:** Commit `feat(me): reschedule own booking, list own vouchers`.

### Task 6: Staff-side tables (server)

**Files:**
- Modify: `server/src/modules/booking.js`, `server/src/modules/admin.js`, `server/src/lib/appointment-link.js`
- Test: `server/test/tables-staff.test.js` (new)

**Interfaces:**
- Produces:
  - `POST /api/appointments` accepts optional `table_number`. It is checked with `assertTableFree`; incompatibility is not an error.
  - `PATCH /api/appointments/:id` accepts `table_number: string|null`. The overlap is checked with `assertTableFree(excludeId)`. If the table does not cover the appointment's categories, the response is `{ ...row, warning: 'โต๊ะนี้ไม่ได้ตั้งให้รับบริการนี้' }`.
  - `GET /api/appointments` rows include `table_number`, `table_display_name`.
  - `POST /api/sessions`:
    - If another customer's active appointment on this table starts within the next 60 min or is in progress, the response is `{ ...session, warning: 'โต๊ะ <no> มีนัดของ <ชื่อ> เวลา HH:MM' }`. It is never blocked.
    - When the session claims or links an appointment, it sets that appointment's `table_number` to the opened table.
  - `GET /api/tables` rows include `next_appointment: { appointment_id, time:'HH:MM', customer_name } | null` (today, active, not yet started or in progress).
  - Admin `POST/PUT /api/tables` accept `display_name`, `category_ids: number[]|null`. `PUT` returns `{ ...table, affected: [{appointment_id, appointment_time, customer_name}] }`. `affected` lists future active appointments on that table that become inactive or incompatible after the change.

- [ ] **Step 1: Write failing tests**, one per bullet above: the warning text present/absent, the claim updates `table_number`, `affected` is non-empty after deactivating a table with a future booking, and the staff PATCH overlap → 409 `TABLE_TAKEN`.
- [ ] **Step 2:** Run → FAIL. **Step 3:** Implement. **Step 4:** `npm --prefix server test` → pass.
- [ ] **Step 5:** Commit `feat(staff): assign tables to appointments, warn on reserved tables`.

### Task 7: Health records (server)

**Files:**
- Create: `server/src/lib/health-records.js`
- Modify: `server/src/modules/auth.js` (register), `server/src/modules/customers.js` (`/me`, `/me/health`, staff detail/search), `server/src/modules/booking.js` (tables list, session detail, appointments list alert fields)
- Test: `server/test/health-records.test.js` (new); update `server/test/customer-web.test.js:114` and `server/test/core.test.js:188` (register now requires health + consent)

**Interfaces:**
- Produces:
  - `addHealthRecord(db, customerId:number, health:HealthInput, source:'register'|'account') -> {record_id, answers, alert_text, consented_at, source}`, where `alert_text = healthToAllergies(health)`.
  - `ALERT_SQL(alias='c')`: SQL string expression `NULLIF(concat_ws(E'\n', NULLIF(btrim(<alias>.allergies),''), (SELECT h.alert_text FROM customer_health_records h WHERE h.customer_id=<alias>.customer_id ORDER BY h.record_id DESC LIMIT 1)), '')`.
  - Every place that computes `has_allergy` or shows an allergy banner uses `ALERT_SQL` and also returns `allergy_alert`. The raw `allergies` is still returned for the staff edit form.
  - `POST /api/auth/customer/register` requires `health: healthSchema` **and** `health_consent: z.literal(true)`. Otherwise it returns `badRequest('กรุณายินยอมให้ร้านเก็บข้อมูลสุขภาพ', 'HEALTH_CONSENT_REQUIRED')`. It no longer writes health into `customers.allergies`; it calls `addHealthRecord(..., 'register')`.
  - `GET /api/me` adds `health: {answers, consented_at, source} | null` (latest record).
  - `PUT /api/me/health` `{ health, health_consent: true }` → 201 with the new record. Old records stay.
  - `PUT /api/me` no longer accepts or changes `allergies` (drop it from the schema and the UPDATE).
  - `GET /api/customers/:id` adds `health_records` (newest first, all fields).

- [ ] **Step 1: Write failing tests:**
  - register without `health_consent` → 400 `HEALTH_CONSENT_REQUIRED`; with it → 201, one record with `source:'register'`, and `customers.allergies` stays null
  - `PUT /me/health` twice → 2 records; `GET /me` shows the latest answers
  - `PUT /me` with `allergies:'x'` leaves staff-written `allergies` unchanged
  - staff-written `allergies='แพ้ PPD'` plus a customer record with a chemical allergy → `allergy_alert` contains both lines, and `has_allergy` is true in `GET /api/customers?q=`
  - **legacy customer** (Review Focus 3): `allergies='แพ้แอมโมเนีย'`, no records → `allergy_alert === 'แพ้แอมโมเนีย'` and `GET /me` gives `health: null`
- [ ] **Step 2:** Run → FAIL. **Step 3:** Implement. Update the two old register tests to send `health` + `health_consent: true`. **Step 4:** `npm --prefix server test` → pass.
- [ ] **Step 5:** Commit `feat(health): customer health records with history and consent`.

### Task 8: One sign-up path (staff web QR/route + mobile)

**Files:**
- Create: `web/src/lib/customerWeb.js`
- Modify: `web/src/pages/admin/ShopQr.jsx`, `web/src/pages/customer/Register.jsx`, `web/.env.example` (if present, else README note), `mobile/src/app/register.js`, `mobile/src/lib/api.js` (or wherever the base URL lives)

**Interfaces:**
- Produces:
  - `customerRegisterUrl() -> string` = `(import.meta.env.VITE_CUSTOMER_WEB_URL || 'https://salon-crm-customer-web.vercel.app').replace(/\/+$/,'') + '/register.html'`.
  - Mobile `CUSTOMER_WEB_URL` = `process.env.EXPO_PUBLIC_CUSTOMER_WEB_URL || 'https://salon-crm-customer-web.vercel.app'`.

- [ ] **Step 1:** `ShopQr.jsx`: the QR and printed URL use `customerRegisterUrl()`.
- [ ] **Step 2:** `Register.jsx` becomes a component that runs `window.location.replace(customerRegisterUrl())` and renders a fallback link `ไปหน้าสมัครสมาชิก`.
- [ ] **Step 3:** Mobile `register.js` becomes a screen with the text `สมัครสมาชิกผ่านเว็บไซต์ร้าน` and a Button that calls `Linking.openURL(CUSTOMER_WEB_URL + '/register.html')`. Remove the old form and the `register` usage. Keep the login link.
- [ ] **Step 4:** Run `npm --prefix web run build` → success. Run `node --test mobile/src/lib/*.test.mjs` → pass.
- [ ] **Step 5:** Commit `feat: sign-up only through the customer website`.

### Task 9: Staff web UI for tables, appointments, health

**Files:**
- Modify: `web/src/pages/admin/TablesAdmin.jsx`, `web/src/pages/staff/Appointments.jsx`, `web/src/pages/staff/Tables.jsx`, `web/src/pages/staff/Session.jsx`, `web/src/pages/staff/CustomerProfile.jsx`, plus any component rendering an allergy banner from `allergies` (grep `has_allergy|allergies` in `web/src`)

**Interfaces:**
- Consumes: Task 6 and Task 7 response fields (`display_name`, `category_ids`, `affected`, `warning`, `next_appointment`, `table_number`, `table_display_name`, `allergy_alert`, `health_records`).

- [ ] **Step 1:** In TablesAdmin, add a display-name input and category checkboxes from `GET /api/service-categories` (or the categories endpoint the Services admin already uses). "None checked" means `null` and is labelled `รับทุกบริการ`. After save, if `affected.length`, show a list `นัดที่ต้องย้ายโต๊ะ` with dates and names.
- [ ] **Step 2:** Appointments list/calendar: show `โต๊ะ <display_name||table_number>` or a badge `ยังไม่จัดโต๊ะ`. Add a table select in the edit dialog that sends `PATCH {table_number}` and shows `warning` if returned.
- [ ] **Step 3:** Tables page: show `นัดถัดไป HH:MM <ชื่อ>` per table. Opening a session shows the returned `warning` as a non-blocking alert.
- [ ] **Step 4:** Allergy banners/flags read `allergy_alert`. CustomerProfile shows a read-only section `ข้อมูลสุขภาพที่ลูกค้าแจ้ง`: the latest answers plus a collapsible history with `consented_at` dates and `source` (`ตอนสมัคร`/`แก้ไขเอง`). The staff allergies textarea is unchanged.
- [ ] **Step 5:** `npm --prefix web run build` → success. Then a manual check against the local server (`npm run dev:server`, `npm run dev:web`): create a booking with a table, edit its table, and open the table → see the warning.
- [ ] **Step 6:** Commit `feat(web): table setup, table on appointments, customer health history`.

### Task 10: Customer-web shared shell from the new design

**Files:**
- Copy from friend `4964a47` into `customer-web/`: `ui-icons.js`, `ui-icons.css`, `assets/ui-icons.svg`, `production-shell.css`, `interior-pages.css`, `motion-refined.css`, `motion-refined.js`, `hero-scroll.js`, `home-editorial.css`, `products-showcase.css`, `registration.css`, `account-profile.css`, `commerce.css` (only rules used by store/gift), plus the friend's updated `styles.css`, `luxury.css`, `booking-services.css`, `service-motion.js`, `i18n.js`
- Merge: `customer-web/navbar.js`. Take the friend's version, then re-apply our avatar/session code (`SalonApi.currentUser()`, the `my88-sessionchange` event, logout) and the hours text from Task 1's values.
- Copy tests: `tests/hero-scroll.test.cjs`, `tests/footer.test.cjs`, `tests/ui-icons.test.cjs` (fix their file references to our paths)
- Create: `customer-web/tests/pages.test.cjs`

**Interfaces:**
- Produces: `pages.test.cjs`. It reads every `customer-web/*.html` and asserts:
  - no `<script src=` matching `/mock-|local-auth|local-data|booking-catalog|account-local|service-history-data/`
  - no text matching `/ระบบทดลอง|ข้อมูลสมมติ|ไม่ส่งถึงร้าน|preview/i`
  - every page includes `config.js` and `api-client.js` before page scripts
  - contact `099-239-9535` and `lin.ee/8wBuZTO` present in the footer of every page that has a footer

  Later tasks keep this test green.

- [ ] **Step 1:** Write `pages.test.cjs`. Run `node --test customer-web/tests/*.test.cjs` → current pages pass or fail only on known items. Note those.
- [ ] **Step 2:** Copy and merge the files above. Merge `i18n.js` as the friend's version plus any keys ours added (diff `base/i18n.js` against ours to find them).
- [ ] **Step 3:** `node --test customer-web/tests/*.test.cjs` → pass. Then `npm run dev:customer` and check the header/footer/menu on `index.html` at 390px and 1280px.
- [ ] **Step 4:** Commit `feat(customer-web): new shell, icons and motion from the redesign`.

### Task 11: Home, About, LINE pages

**Files:** `customer-web/index.html`, `about.html`, `line-oa.html` (friend versions), `customer-web/home.js` (ours) replacing the friend's `home-prices.js`

- [ ] **Step 1:** Take the friend's HTML, remove the mock scripts, and include `config.js`, `api-client.js`, `catalog.js`, `home.js`.
- [ ] **Step 2:** `home.js` fills the friend's services-with-prices block (`#home-services`) from `catalog.services`/`service_categories` (`เริ่มต้น ฿<min price>` per category) and the team from `catalog.stylists`. Keep `.home-portfolio` and `#reviews` `hidden`.
- [ ] **Step 3:** Run `node --test customer-web/tests/*.test.cjs` → pass, then a manual check with the dev server and local API.
- [ ] **Step 4:** Commit `feat(customer-web): home and about pages in the new design`.

### Task 12: Services, booking with table picker, booking summary

**Files:**
- From friend: `services.html`, `booking.html`, `booking-summary.html`
- Ours to adapt: `services.js`, `booking-page.js`, `booking-search.js`, `booking-confirmation.js`
- Create: `customer-web/booking-rules.js` (pure, UMD-style like `booking-search.js` so tests can `require` it)
- Test: `customer-web/tests/booking-rules.test.cjs`

**Interfaces:**
- Consumes: `catalog.shop.hours` (Task 1), `GET /api/public/tables` (Task 4), `POST /api/me/appointments` with `table_mode`/`table_number` (Task 4).
- Produces (`window.MY88BookingRules` / `module.exports`):
  - `slotsFor(dateYMD:string, hours:Array<{open,close}>, minutes:number, stepMin=30) -> string[]`: start times where `start + minutes <= close`
  - `freeSlots(slots, busy, staffId, minutes) -> string[]`: the existing busy filter moved here, if it is not already in `booking-search.js`
  - `draftToStorage(draft) -> string` / `draftFromStorage(str) -> draft`: draft = `{ serviceIds:number[], staffId:number|null, date, time, tableMode:'auto'|'manual', tableNumber:string|null, note }`

- [ ] **Step 1: Write failing tests:**
  - `slotsFor('2026-12-13', DEFAULT_HOURS, 180)` first `'13:00'`, last `'17:00'`
  - `slotsFor('2026-12-14', DEFAULT_HOURS, 60)` first `'10:00'`, last `'19:00'` (Review Focus 1)
  - draft round-trip keeps `tableMode:'manual', tableNumber:'T03'` (Review Focus 5)
- [ ] **Step 2:** Run → FAIL. **Step 3:** Implement `booking-rules.js`.
- [ ] **Step 4:** Port the pages:
  - **Services page:** the friend's recommended section uses `popular_service_ids` and the catalog cards come from categories. No variant controls.
  - **Booking page:**
    - Use the friend's layout, keeping our search + scroll box (from `6167141`) inside the service list.
    - Time options come from `slotsFor` + `freeSlots`.
    - Section `#booking-seats` stays hidden until services, stylist, date and time are all set. It then fetches `/public/tables` and renders the radio `ให้ร้านเลือกโต๊ะให้` (default) plus one radio per compatible table, `disabled` when `!available`, label `display_name || table_number`.
    - When services, date or time change, re-fetch, and clear the chosen table if it is no longer available.
    - The live summary shows the table or `ร้านจัดโต๊ะให้`.
    - The draft persists via `draftToStorage` in `sessionStorage['salon.booking.draft']`.
  - **Summary page:**
    - Confirm calls `POST /me/appointments` with the table fields.
    - On 409 `TABLE_TAKEN`/`NO_TABLE`, show the server message and a link back to booking with the draft intact.
    - The cancel dialog calls `/cancel`.
- [ ] **Step 5:** Run `node --test customer-web/tests/*.test.cjs` → pass. Then a manual run against the local API: book with a manual table, then with auto, then a Sunday date (first slot 13:00), then log in mid-flow and confirm the selection is kept.
- [ ] **Step 6:** Commit `feat(customer-web): services and booking in the new design with table choice`.

### Task 13: Account page with tabs

**Files:**
- From friend: `account.html`, `account-tabs.js`, `account-profile.css`. Use their `account-profile.js` only as layout reference.
- Ours: `account.js` (expand), `service-history.js`
- Copy test: `tests/account-tabs.test.cjs`

**Interfaces:**
- Consumes: `GET/PUT /api/me`, `PUT /api/me/health` (Task 7), `GET /api/me/appointments`, `PATCH /api/me/appointments/:id`, `GET /api/me/appointments/:id/tables` (Task 5), `POST …/cancel`, `GET /api/me/vouchers`.

- [ ] **Step 1:** Profile tab:
  - The friend's editable sections save via `PUT /me` (no allergies field).
  - The health section shows the latest `me.health` answers, or empty when `null`, with the message `ยังไม่ได้กรอกข้อมูลสุขภาพ`.
  - The edit form is the same question set as registration, plus a **required** checkbox `ยินยอมให้ร้านเก็บข้อมูลสุขภาพเพื่อความปลอดภัยในการให้บริการ`. Save calls `PUT /me/health`.
  - Show `บันทึกล่าสุด <date>`.
- [ ] **Step 2:** Bookings tab:
  - List with services, stylist, table/`ร้านจัดโต๊ะให้` and status in Thai.
  - `เลื่อนนัด` opens an inline form with a date, a time (from `slotsFor` + availability) and a table picker (via `/me/appointments/:id/tables`). It calls `PATCH` and shows the server error message on 409/400.
  - `ยกเลิก` uses the friend's dialog.
- [ ] **Step 3:** Vouchers tab lists `/me/vouchers` (name, remaining value/treatments, expiry). Service-history tab uses the existing `service-history.js`.
- [ ] **Step 4:** Run `node --test customer-web/tests/*.test.cjs` → pass, then a manual check of all four tabs.
- [ ] **Step 5:** Commit `feat(customer-web): account tabs with reschedule, vouchers and health edit`.

### Task 14: Register (multi-step) and login

**Files:** from friend `register.html`, `registration.css`, `login.html`; ours `registration-ui.js`, `login-ui.js`

- [ ] **Step 1:** Register:
  - Use the friend's 3 steps (personal → health (skippable answers) → review).
  - Map the fields to the existing payload (`lib/customer-fields.js` names). Combine the friend's `productName/productBrand/productModel/productReaction` into `health.product_details` as `ชื่อ: … ยี่ห้อ: … รุ่น: … อาการ: …` (non-empty parts only).
  - Step 3 has **two required checkboxes**: the existing terms/PDPA checkbox, and `ยินยอมให้ร้านเก็บข้อมูลสุขภาพเพื่อความปลอดภัยในการให้บริการ *`. The second sends `health_consent: true`.
  - Replace the friend's policy text ("เก็บในเบราว์เซอร์…") with: `ข้อมูลของคุณถูกเก็บในระบบของร้าน MY88 SALON ใช้เพื่อการนัดหมายและความปลอดภัยในการให้บริการ ข้อมูลสุขภาพจะแสดงให้ช่างเห็นเมื่อคุณมารับบริการ คุณแก้ไขข้อมูลได้ที่หน้าบัญชี`. Flag this text for owner review in Task 16.
- [ ] **Step 2:** Login: use the friend's layout with our `login-ui.js`. Replace the recovery page with the text `ลืมรหัสผ่าน? ติดต่อร้านเพื่อรีเซ็ตรหัสผ่าน` plus the LINE link.
- [ ] **Step 3:** Run tests → pass. Manual check: register a test account → see the record in staff CustomerProfile; registering without the health checkbox is blocked client-side; the server rejection is covered by Task 7.
- [ ] **Step 4:** Commit `feat(customer-web): multi-step sign-up with required health consent`.

### Task 15: Store and gift pages

**Files:** from friend `store.html`, `products-showcase.css`, `gift-voucher.html`, `gift-packages.html`; ours `store-ui.js`, `gift-voucher.js`, `gift-packages.js`. Do **not** copy `checkout.html`, `checkout-ui.js` or `store-catalog.json`.

- [ ] **Step 1:** Store: the friend's showcase layout fed by `catalog.products` (name, category, price, unit). No cart/buy buttons. Show a `สอบถามทาง LINE` link.
- [ ] **Step 2:** Gift pages: cards from `catalog.vouchers`, with a contact/LINE action instead of code generation.
- [ ] **Step 3:** Run tests → pass, then a manual check.
- [ ] **Step 4:** Commit `feat(customer-web): products and gift vouchers in the new design`.

### Task 16: Cleanup, docs, owner checklist, release backup

- [ ] **Step 1:** `grep -rnE "MY88Data|mock-|local-auth|local-data|booking-catalog|store-catalog|ระบบทดลอง|ข้อมูลสมมติ|ไม่ส่งถึงร้าน|preview" customer-web --include=*.html --include=*.js` → no hits outside `tests/` and `_original-docs/`. Delete unused files that came from the friend.
- [ ] **Step 2:** Run `npm --prefix server test`, `node --test customer-web/tests/*.test.cjs` and `npm --prefix web run build` → all pass. Paste the summary lines into the commit message body.
- [ ] **Step 3:** Docs:
  - `docs/CHANGES-2026-12.md` gets a new section covering what changed for customers/staff, the hours, the table rules and the health records.
  - `customer-web/README.md` names the design source `4964a47`.
  - Add an owner test checklist (Thai) to the CHANGES section, covering:
    - booking with a table, auto, a Sunday date, reschedule, cancel
    - setting table categories in admin
    - the walk-in warning
    - registering + the health history in staff
    - the QR → customer site
    - the policy text for approval
- [ ] **Step 4:** Tag `release/customer-web-redesign`, zip, refresh `salon-crm-full-history.bundle`, then update `docs/BACKUPS.md`.
- [ ] **Step 5:** Commit `docs: customer-web redesign release notes and owner checklist`. **Do not push.** Hand to the owner for local testing.
