# Bill Correction Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A manager can press "แก้ไขบิล" on a paid bill: the bill is voided with a reason and a corrected bill opens for the same customer with the same items (no second stock cut), staff fix it and take payment again, and both receipts say who changed what and why.

**Architecture:** One server function `correctOrder` (in `pos.js`) voids the old order with the existing `voidOrder`, opens a table-less session + an `IN_SERVICE` order pointing at the old one (`orders.corrects_order_id`), copies the order lines and moves their `service_history` rows to the copies. The corrected bill is then edited and paid through the existing session page and routes. Receipts, the orders list and the session page read the link both ways.

**Tech Stack:** Express + zod + pg (Neon, Asia/Bangkok), `node:test` + supertest against Neon inside rolled-back transactions; React/Vite staff web; Expo mobile (display guard only).

**Spec:** `docs/superpowers/specs/2026-12-09-bill-correction-design.md`

## Global Constraints

- Manager or above only for "แก้ไขบิล" (same as void); reason required, at least 3 characters (same rule as void).
- Migration is additive only and safe to rerun; apply on Neon with `node src/db/apply-migration.js` (cwd `server`); mirror it at the end of `schema.sql`.
- Never run `server/test/core.test.js` against Neon; server tests write inside `BEGIN … ROLLBACK`. Test phones 09900008xx, test tables `ZC<n>`.
- Old bill is voided at the moment "แก้ไขบิล" is pressed; one correction per bill (chains R1 → R2 → R3 allowed by correcting the newest).
- Corrected bills have no table (`service_sessions.table_number` NULL) and never show on the tables page.
- Copy (Thai, exact): buttons "แก้ไขบิล", "ถอยบิล (คืนเงิน)"; old bill line "ถอยโดย {name} · {datetime} · เหตุผล: {reason}" and "แก้ไขเป็นบิล {Rxxxxxx}"; new bill line "แก้ไขจากบิล {Rxxxxxx}"; pending badge "บิลแก้ไขค้างจ่าย"; session header "แก้ไขบิล {Rxxxxxx}".
- Staff web only; mobile must not crash on a table-less session (header guard only).
- Local commits only — no `git push`. Commit messages end with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

## Review Focus

1. **Customer with a pending correction bill is seated at a real table**: opening the table works (the "customer already has an open session" check ignores table-less correction sessions). Test in Task 1.
2. **Two managers press "แก้ไขบิล" on the same bill**: exactly one correction exists; the second gets 409 "บิลนี้ถูกแก้ไขไปแล้ว". Test in Task 1.
3. **Old bill used a package**: the use comes back on void and the corrected bill can use it again at checkout. Test in Task 1.
4. **Correction chain**: correcting R2 (a paid correction of R1) works; correcting R1 again is refused. Test in Task 1.
5. **Removing a copied preset line in the corrected bill**: chemicals go back to stock exactly once, and creating the correction moved no stock at all. Test in Task 1.

---

### Task 0: Backup before changes

**Files:** Modify `docs/BACKUPS.md` (row 27)

- [ ] **Step 1:** `git tag backup/before-bill-correction` at current HEAD; `git archive --format=zip -o C:/D_Drive/salon-crm-backups/salon-crm-before-bill-correction-<sha7>.zip HEAD`; Neon dump `node <scratchpad>/dump-neon.mjs C:/D_Drive/salon-crm-backups/neon-data-before-bill-correction-2026-12-09.json` (cwd `server`).
Expected: zip and JSON exist (JSON ~1 MB, 31+ tables).
- [ ] **Step 2:** add row 27 to `docs/BACKUPS.md`; commit `docs: backup before bill correction`.

### Task 1: Server — correct a paid bill

**Files:**
- Create: `server/src/db/migrations/2026-12-09-bill-correction.sql`
- Modify: `server/src/db/schema.sql` (append same statements), `server/src/modules/pos.js` (`correctOrder` + route), `server/src/modules/booking.js:67` (dup check)
- Test: `server/test/bill-correction.test.js` (new)

**Interfaces:**
- Consumes: `voidOrder(db, {orderId, reason, staffId, ip})`, `checkoutSession(db, {...})`, `computeBill`, `addServiceLine`, `reverseServiceLine(db, {orderDetailId, staffId, reason})`, `refreshOrderTotals(db, orderId)`, `audit(db, {...})`.
- Produces:
  - Migration: `ALTER TABLE orders ADD COLUMN IF NOT EXISTS corrects_order_id INT REFERENCES orders(order_id)`; `CREATE UNIQUE INDEX IF NOT EXISTS uq_orders_corrects ON orders(corrects_order_id) WHERE corrects_order_id IS NOT NULL`; `ALTER TABLE service_sessions ALTER COLUMN table_number DROP NOT NULL`.
  - `export async function correctOrder(db, {orderId, reason, staffId, ip}) → {session_id: number, order_id: number}` in `pos.js`.
  - Route `POST /api/orders/:id/correct` body `{reason}` (`z.string().trim().min(3, 'ต้องระบุเหตุผล')`), `requireStaff('manager')`, `withTransaction`, responds 201 `{session_id, order_id}`.

`correctOrder` order of work: lock old order `FOR UPDATE` → 404 if missing → 400 'แก้ไขได้เฉพาะบิลที่ชำระแล้ว' unless COMPLETED → 400 'บิลนี้ไม่ได้มาจากโต๊ะ ใช้ "ถอยบิล" แทน' when `session_id` is null → 409 'บิลนี้ถูกแก้ไขไปแล้ว' (code `ORDER_CORRECTED`) if an order already has `corrects_order_id` = it → `voidOrder` → insert session (`table_number` NULL, old `customer_id`/`staff_id`, OPEN) → insert order (`IN_SERVICE`, `corrects_order_id`, totals 0) → set `session.order_id` → copy every `order_details` row (all columns but id/order_id) and for each SERVICE copy `UPDATE service_history SET order_detail_id=<new>, session_id=<new session> WHERE order_detail_id=<old>` → `refreshOrderTotals` → audit `CORRECT_ORDER` (targetType 'orders', targetId old, newValue `{order_id: new, reason}`).

Dup check in `booking.js:67`: add `AND table_number IS NOT NULL`.

- [ ] **Step 1: Write the failing tests** in `server/test/bill-correction.test.js` (fixture: service with a one-product preset, customer `0990000801`, table `ZC<n>`, an order paid through `checkoutSession`):
```js
test('correcting a paid bill voids it and opens a table-less bill with the same lines and no stock move', ...)
//   old.status === 'VOIDED', old.voided_by === staff, old.void_reason === 'คิดราคาผิด'
//   new order: status 'IN_SERVICE', corrects_order_id === old id, total_amount === old total, same line count/unit prices
//   new session: table_number === null, status 'OPEN'; product stock unchanged; audit CORRECT_ORDER count +1
test('removing a copied preset line returns its chemicals once', ...)        // stock back to pre-sale level
test('a package used on the old bill can be used again on the corrected bill', ...)  // remaining back, quote voucher_amount > 0
test('a bill can be corrected once; its correction can be corrected after paying', ...) // 2nd correctOrder(old) rejects {status:409}; correct new after checkout ok
test('unpaid, sale-only and missing bills are refused', ...)                // 400, 400, 404
test('a customer with a pending correction can still be seated at a table', ...) // POST /api/sessions 201
test('only a manager can correct, and a reason is required', ...)           // staff 403; manager reason '' 400; manager ok 201 with {session_id, order_id}
```
- [ ] **Step 2:** `cd server && node --test test/bill-correction.test.js` → FAIL (`correctOrder` not exported).
- [ ] **Step 3:** write the migration, apply it on Neon (`node src/db/apply-migration.js src/db/migrations/2026-12-09-bill-correction.sql`), append to `schema.sql`, implement `correctOrder`, the route, the dup-check change.
- [ ] **Step 4:** `node --test --test-concurrency=1 test/bill-correction.test.js test/packages.test.js test/session-services.test.js` → PASS.
- [ ] **Step 5:** commit `feat(server): correct a paid bill into a new bill with the same lines`.

### Task 2: Server — show the link on receipts, orders and sessions

**Files:** Modify `server/src/modules/pos.js` (`receipt`, `GET /orders`), `server/src/modules/booking.js` (`sessionDetail`); Test: `server/test/bill-correction.test.js`

**Interfaces:**
- Produces (all JSON, `null` when absent):
  - `receipt(orderId)` adds `corrects: {order_id, receipt_no, voided_by_name, voided_at, void_reason}` (the bill this one fixes) and `corrected_by: {order_id, receipt_no, status, session_id}` (the bill that fixes this one). `voided_by_name` already exists.
  - `GET /orders` rows add `voided_by_name`, `corrects_order_id`, `corrected_by_order_id`, `session_id`; also returns `IN_SERVICE` orders that have `corrects_order_id` (pending corrections), in the same date filter.
  - `sessionDetail` adds `corrects` (same shape as in the receipt) via the session's order.

- [ ] **Step 1: failing tests**
```js
test('receipts link the old and the corrected bill both ways', ...)  // old.corrected_by.receipt_no === 'R'+pad(new); new.corrects.void_reason === 'คิดราคาผิด'; new.corrects.voided_by_name is the manager
test('orders list shows a pending correction and who voided', ...)   // via HTTP GET /api/orders as manager: row with status 'IN_SERVICE' and corrects_order_id; voided row has voided_by_name and corrected_by_order_id
test('session detail of a corrected bill says which bill it fixes', ...) // sessionDetail(newSession).corrects.order_id === old
```
- [ ] **Step 2:** run → FAIL. **Step 3:** implement (`receipt_no` = `'R' + lpad(order_id, 6, '0')`; use LEFT JOIN lateral or subqueries). **Step 4:** run Task 1 + 2 tests → PASS. **Step 5:** commit `feat(server): receipts, orders and sessions show bill corrections`.

### Task 3: Staff web (+ mobile guard)

**Files:**
- Create: `web/src/lib/bills.js`, `web/src/lib/bills.test.js`
- Modify: `web/src/pages/staff/Orders.jsx`, `web/src/pages/staff/Receipt.jsx`, `web/src/pages/staff/Session.jsx`, `mobile/src/app/session/[id].js` (header/title guard)

**Interfaces:**
- Produces: `receiptNo(id) → 'R000123'`; `voidLine({voided_by_name, voided_at, void_reason}) → 'ถอยโดย {name} · {dateTime(voided_at)} · เหตุผล: {reason}'` (name falls back to '-').

- [ ] **Step 1: failing test** `web/src/lib/bills.test.js`:
```js
assert.equal(receiptNo(123), 'R000123');
assert.match(voidLine({ voided_by_name: 'สมชาย', voided_at: '2026-12-09T03:00:00Z', void_reason: 'คิดราคาผิด' }), /^ถอยโดย สมชาย · .+ · เหตุผล: คิดราคาผิด$/);
assert.match(voidLine({ voided_by_name: null, voided_at: null, void_reason: 'x' }), /^ถอยโดย - /);
```
- [ ] **Step 2:** `node --test web/src/lib/bills.test.js` → FAIL. **Step 3:** implement helper (use `dateTime` from `format.js`), then UI:
  - Orders: for COMPLETED + manager, buttons "แก้ไขบิล" (ask reason → `POST /orders/:id/correct` → navigate `/sessions/{session_id}`) and "ถอยบิล (คืนเงิน)" (existing flow). VOIDED: badge "แก้ไขเป็น R…" (link to its receipt) when `corrected_by_order_id`, else "ถอยแล้ว"; tooltip/small text `voidLine(o)`. IN_SERVICE row: badge "บิลแก้ไขค้างจ่าย" linking `/sessions/{session_id}`. New bill shows "แก้ไขจาก R…".
  - Receipt: VOIDED box shows `voidLine(r)` and, when `corrected_by`, "แก้ไขเป็นบิล R…" (link; if its status is IN_SERVICE add "(ค้างจ่าย)"); when `corrects`, line "แก้ไขจากบิล R…" + `voidLine(r.corrects)`.
  - Session: when `table_number` is null, title "แก้ไขบิล {receiptNo(corrects.order_id)}", back link "← กลับหน้าบิล" to `/orders`, amber banner with `voidLine(s.corrects)`.
  - Mobile: header/Stack title `ses.table_number ? \`โต๊ะ ${ses.table_number}\` : 'แก้ไขบิล'` (both places that print the table).
- [ ] **Step 4:** `node --test web/src/lib/*.test.js` PASS; `npm --prefix web run build` ok; mobile file parses (`@babel/parser`).
- [ ] **Step 5:** commit `feat(web): correct-bill button, links on receipts and orders`.

### Task 4: End-to-end, docs, release backup

**Files:** Modify `docs/CHANGES-2026-12.md` (section 25 + owner checklist), `docs/HANDOFF.md`, `docs/BACKUPS.md` (row 28)

- [ ] **Step 1:** full suites — server (all but core) from `server/`, web lib, mobile lib, customer-web, web build. Expected: only the known date-dependent booking test may fail.
- [ ] **Step 2:** browser E2E (scratchpad CDP harness, local API): open table for test customer `0990000801`, add service, pay → Orders "แก้ไขบิล" with reason → corrected session page shows title + banner → add a second service → pay → new receipt shows "แก้ไขจากบิล R…" + who/why; old receipt shows "ถอยโดย … · แก้ไขเป็นบิล R…"; Orders list badges. Clean up test rows afterwards (audit rows stay).
- [ ] **Step 3:** docs: CHANGES section 25 (what changed, tests, owner checklist: correct a bill, void-only, pending badge, chain, package re-use); HANDOFF update (state, file map, how it works).
- [ ] **Step 4:** tag `release/bill-correction`, zip, refresh bundle, BACKUPS row 28; commit `docs: bill correction release notes`. **Do not push.**
