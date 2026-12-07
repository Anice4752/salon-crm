# Booked Service on Open Table — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** When a stylist opens a table for a customer who booked today, the session page shows "ลูกค้าจอง: {service}" and puts the matching presets first, highlighted — the stylist still confirms the preset (stock is cut only on confirm).

**Architecture:** `POST /sessions` links today's earliest PENDING/CONFIRMED appointment of that customer when no `appointment_id` is sent; `sessionDetail` returns `booked_service_id` / `booked_service_name`; a pure `orderPresetsForBooking` helper (web + mobile copy) sorts and flags presets; cancelling a session releases the linked appointment back to CONFIRMED.

**Tech Stack:** Express 5 + pg (Neon, Asia/Bangkok), React 19 + Vite + Tailwind v4, Expo SDK 58, `node:test`.

**Spec:** `docs/superpowers/specs/2026-12-07-ux-fixes-and-salon-features-design.md` — work item 2.

## Global Constraints

- Existing stack only. No new runtime deps.
- `server/test/core.test.js` wipes its DB — never run it against the live Neon DB. New server tests run inside a transaction that is ROLLED BACK (no rows, no audit_logs left behind).
- Thai UI copy: banner `ลูกค้าจอง: {service}`, preset tag `ตรงกับที่จอง`.
- Booked service must **not** auto-cut stock — the stylist still confirms a preset.
- Web and mobile both change. Work on branch `feat/booked-service`, squash to local `main`. **No push** (owner tests locally first; `main` auto-deploys).
- Before changes: tag `backup/before-booked-service` + zip in `C:\D_Drive\salon-crm-backups\`, recorded in `docs/BACKUPS.md`.

## Review Focus

1. Customer has two bookings today (09:00 CONFIRMED, 15:00 PENDING) → the 09:00 one is linked, the 15:00 one untouched. (Task 1 test)
2. Bookings that are not today, or CANCELLED / DONE / IN_SERVICE, or belong to another customer → never linked. (Task 1 test)
3. Session cancelled after auto-link → appointment returns to CONFIRMED so the customer's booking is not lost. (Task 1 test) — spec is silent; Ruling: release it.
4. Appointment without a service (staff booked "-") → no banner, preset order unchanged. (Task 2 test)
5. Appointments page "check-in" sends `appointment_id` explicitly → that appointment is used, no second appointment is touched. (Task 1 test)

---

### Task 1: Server — link today's booking, expose booked service, release on cancel

**Files:**
- Create: `server/src/lib/appointment-link.js`
- Modify: `server/src/modules/booking.js` (`POST /sessions`, `sessionDetail`, `POST /sessions/:id/cancel`)
- Test: `server/test/booked.test.js`

**Interfaces:**
- Produces: `linkTodaysAppointment(db, customerId: number) -> Promise<number|null>` — selects `appointments` of the customer with `appointment_time::date = CURRENT_DATE` and status in (`PENDING`,`CONFIRMED`), earliest `appointment_time`, `FOR UPDATE`; sets it `IN_SERVICE`; returns its id or null.
- Produces: `releaseAppointment(db, appointmentId: number|null) -> Promise<void>` — if not null, `UPDATE appointments SET status='CONFIRMED' WHERE appointment_id=$1 AND status='IN_SERVICE'`.
- Produces: `sessionDetail(sessionId, db = { query })` now also returns `booked_service_id: number|null`, `booked_service_name: string|null` (LEFT JOIN `appointments` on `s.appointment_id`, LEFT JOIN `services` on the appointment's `service_id`).

- [ ] **Step 1: Write failing tests** in `server/test/booked.test.js`. Each test: `const db = await pool.connect(); await db.query('BEGIN')` … `finally { await db.query('ROLLBACK'); db.release(); }`; `after(() => pool.end())`. Fixture inserts a customer (phone `0990000201`), a service, appointments with `appointment_time = CURRENT_DATE + time`.
  - `links the earliest PENDING/CONFIRMED booking of today` — 09:00 CONFIRMED + 15:00 PENDING → returns the 09:00 id; 09:00 status `IN_SERVICE`, 15:00 still `PENDING`.
  - `ignores other days, other statuses and other customers` — yesterday CONFIRMED, tomorrow CONFIRMED, today CANCELLED, today DONE, today CONFIRMED of another customer → returns `null`, statuses unchanged.
  - `sessionDetail returns the booked service` — insert `service_sessions` row directly with `appointment_id` → `booked_service_id` = the service id, `booked_service_name` = its name; session without appointment → both `null`.
  - `releaseAppointment puts an IN_SERVICE booking back to CONFIRMED` — and leaves a `DONE` one as `DONE`; `releaseAppointment(db, null)` resolves.
- [ ] **Step 2: Run** `cd server && node --test test/booked.test.js` — Expected: FAIL (module `appointment-link.js` not found).
- [ ] **Step 3: Implement** `appointment-link.js`; in `POST /sessions` replace the explicit-only update with: `const appointmentId = d.appointment_id ?? await linkTodaysAppointment(db, d.customer_id);` before the INSERT, insert `appointmentId`, and keep `UPDATE … IN_SERVICE` only for the explicit `d.appointment_id` path (Review Focus 5); audit `newValue: { ...d, appointment_id: appointmentId }`. In cancel: `await releaseAppointment(db, s.appointment_id)`. `sessionDetail` gets the `db` param and the two booked columns.
- [ ] **Step 4: Run** `node --test test/booked.test.js test/allergy.test.js test/photos.test.js test/ux.test.js test/timezone.test.js` — Expected: all pass. Check no rows with phone `0990000201` remain.
- [ ] **Step 5: Commit** `feat(server): link today's booking when a table is opened; release it on cancel`.

### Task 2: Web + mobile — banner and highlighted presets

**Files:**
- Create: `web/src/lib/presets.js`, `web/src/lib/presets.test.js`, `mobile/src/lib/presets.js` (same code)
- Modify: `web/src/pages/staff/Session.jsx` (preset grid ~line 65), `mobile/src/app/session/[id].js` (preset list ~line 34)

**Interfaces:**
- Consumes: `booked_service_id`, `booked_service_name` from `GET /sessions/:id` (Task 1).
- Produces: `orderPresetsForBooking(presets: Array|undefined, bookedServiceId: number|null) -> Array<preset & { matchesBooking: boolean }>` — stable: matches first in original order, then the rest in original order; `bookedServiceId == null` → same order, all `false`; `undefined` presets → `[]`.

- [ ] **Step 1: Failing tests** `web/src/lib/presets.test.js`:
  - `matching presets come first, order otherwise kept` — `[{preset_id:1,service_id:2},{preset_id:2,service_id:5},{preset_id:3,service_id:5}]`, booked `5` → ids `[2,3,1]`, `matchesBooking` `[true,true,false]`.
  - `no booked service keeps order and flags nothing` — booked `null` → ids `[1,2,3]`, all `false`.
  - `undefined presets gives empty list`.
- [ ] **Step 2: Run** `node --test web/src/lib/presets.test.js` — Expected: FAIL (module not found).
- [ ] **Step 3: Implement** helper (web + mobile copy). Session page (web): when `ses.booked_service_name`, a banner above presets — `📅 ลูกค้าจอง: {name}` plus, if no preset matches, `ยังไม่มี Preset ของบริการนี้ เลือกเองได้`; matched preset cards get a brand border/ring and a badge `ตรงกับที่จอง`. Mobile: same banner as a `Card` (brand colours) and matched `Card`s get a brand border + `Badge` `ตรงกับที่จอง`. Clicking still opens the existing confirm dialog (no auto-apply).
- [ ] **Step 4: Run** `node --test web/src/lib/*.test.js`, `cd web && npx vite build`, `sh .superpowers/mcheck.sh` — Expected: pass / built / `OK 25 files`.
- [ ] **Step 5: Commit** `feat: session shows the booked service and puts matching presets first (web, mobile)`.

### Task 3: Verify, document, back up (no push)

- [ ] **Step 1:** Browser check (web, desktop + 390px): a booking for today with a service that has a preset → open a table from the Tables page → banner + highlighted preset first; cancel the session → appointment back to "ยืนยันแล้ว". Do this only with the owner's OK or against data that is cleaned up — opening a session writes an immutable `OPEN_SESSION` audit row; otherwise leave it to the owner's local test checklist.
- [ ] **Step 2:** `docs/CHANGES-2026-12.md` section "11. เปิดโต๊ะแล้วเห็นบริการที่จอง"; `docs/BACKUPS.md` row for `backup/before-booked-service`.
- [ ] **Step 3:** Commit docs, self-review whole branch, squash-merge to local `main`. No push.
