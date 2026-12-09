# Service Packages Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace voucher options A/B/C with single-service packages (service × whole uses, months, description), and let staff put any service on a bill without a preset.

**Architecture:** Reuse `vouchers` / `customer_vouchers` with additive columns (`service_id`, `uses`, `validity_months`, `description`; card `service_id`, `total_uses`). `computeBill` frees one unit of the card's service. Usage history comes from existing `orders.customer_voucher_id` / `voucher_amount`. A new session endpoint adds a priced service line with no stock movement.

**Tech Stack:** Express + zod + pg (Neon, Asia/Bangkok), node:test + supertest; React (Vite) staff web; Expo mobile; plain HTML/JS customer-web with `.cjs` node tests.

**Spec:** `docs/superpowers/specs/2026-12-09-service-packages-design.md`

## Global Constraints

- Neon is trial data: migration additive only (ADD COLUMN / SET DEFAULT / UPDATE is_active); never DROP or DELETE real rows. Server tests run on Neon: write tests inside a transaction that ROLLBACKs (pattern `inTx` in `server/test/formula.test.js`), or use test-only names/phones and clean up.
- Never run `server/test/core.test.js` (wipes its DB).
- Commit locally; **never push**. Commit trailer: `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
- Package fields: name 1–100 chars; service required; `uses` integer 1–100; price > 0; `validity_months` integer 1–60; `description` 0–200 chars (empty → NULL).
- One package per bill; one use per bill; discount = `unit_price` of one matching SERVICE line, capped at the amount after promotion.
- Legacy templates (`service_id IS NULL`): cannot be resumed for sale; legacy cards cannot pay ("Voucher แบบเก่าใช้ไม่ได้แล้ว กรุณาติดต่อผู้ดูแลระบบ").
- Don't change shop contact / About text / MY88 SALON name.

## Review Focus

1. **Bill with the package's service at quantity > 1 or price changed after sale**: discount is that line's `unit_price` for one unit, never the subtotal or the sale-time price. Test in Task 3.
2. **Promotion + package in one bill where the promotion already brings the total below the service price**: discount capped at the after-promotion amount; net never negative. Test in Task 3.
3. **Void a bill that used a package, then quote again**: the use comes back and `used_value` / `uses_history` drop that bill. Test in Task 3.
4. **Old mobile app sends `option_selected: 'A'` when selling**: server ignores it and sells the package. Test in Task 3.
5. **Admin edits a legacy template**: saving requires a service and turns it into a package; resuming an unedited legacy template is refused. Test in Task 2.

---

### Task 0: Backup — DONE

Tag `backup/before-service-packages` (3a6b559), zip, Neon JSON dump, `docs/BACKUPS.md` row 25 (commit 3d18be8). Ledger only.

### Task 1: Add a service to a bill without a preset

**Files:**
- Modify: `server/src/modules/stock.service.js` (new `addServiceLine`)
- Modify: `server/src/modules/booking.js` (route `POST /sessions/:id/services`)
- Test: `server/test/session-services.test.js` (new)

**Interfaces:**
- Produces: `addServiceLine(db, { sessionId: number, serviceId: number, staffId: number }) → Promise<{ order_detail, history }>`; route `POST /api/sessions/:id/services` body `{ service_id }` → 201 `{ order_detail, history }`.

- [ ] **Step 1: Write failing tests** (inTx fixture: service 'ตัดผมทดสอบ' price 350, customer phone 0990000311, table ZT96, open session + order like `formula.test.js` fixture):
  - `adds a service line at menu price and writes service history` — line `item_type='SERVICE'`, `service_id`, `preset_id` null, `unit_price=350`, `subtotal=350`; `service_history.formula_notes='ตัดผมทดสอบ'`, `order_detail_id` = line; `orders.total_amount=350`; no `inventory_logs` rows for the session.
  - `closed session is refused` — session status 'CLOSED' → rejects with status 400.
  - `unknown service is 404`.
  - `reversing the line restores the bill total` — `reverseServiceLine` → total 0.
  - `route requires staff login` — supertest `POST /api/sessions/1/services` without token → 401.
- [ ] **Step 2:** `cd server && node --test test/session-services.test.js` → FAIL (`addServiceLine` not exported).
- [ ] **Step 3: Implement** `addServiceLine`: lock session (`FOR UPDATE`), OPEN check, load service (404 'ไม่พบบริการ'), insert line (quantity 1, price = `services.price`), insert `service_history` (customer, line, staff, session, formula_notes = service_name), `refreshOrderTotals`. Route parses `{ service_id: z.coerce.number().int().positive() }`, `requireStaff()`, `withTransaction`, 201.
- [ ] **Step 4:** run test → PASS; run `formula.test.js booked.test.js` → PASS.
- [ ] **Step 5: Commit** `feat(pos): add a service to a bill without a preset`.

### Task 2: Package templates (migration, admin CRUD, catalog)

**Files:**
- Create: `server/src/db/migrations/2026-12-09-service-packages.sql`
- Modify: `server/src/db/schema.sql` (same columns for fresh DBs), `server/src/lib/vouchers.js`, `server/src/lib/validate.js` (field labels), `server/src/modules/public.js` (`buildCatalog` vouchers), `server/src/modules/pos.js` (`GET /vouchers` sale list: packages only)
- Test: `server/test/vouchers.test.js` (rewrite samples to packages)

**Interfaces:**
- Produces: `parseVoucher(body) → { voucher_name, service_id, uses, price, validity_months, description|null }`; `createVoucher/updateVoucher` write those fields; `setVoucherActive(db,id,true)` throws 400 'Voucher แบบเก่าเปิดขายไม่ได้ กรุณาแก้ไขให้เป็นแพ็กเกจก่อน' when `service_id IS NULL`; `listVouchersAdmin` rows add `service_name, service_price, regular_price (= service_price × uses), legacy (service_id IS NULL)`; `buildCatalog(db).vouchers` = active packages only: `{ voucher_id, voucher_name, price, service_name, uses, validity_months, description, regular_price }`.

- [ ] **Step 1: Migration** (idempotent, BEGIN/COMMIT): `vouchers` ADD `service_id INT REFERENCES services(service_id)`, `uses INT`, `validity_months INT`, `description VARCHAR(200)`; `ALTER COLUMN opt_a_credit|opt_b_product_credit|opt_b_total_value|opt_c_treatments SET DEFAULT 0`, `validity_years SET DEFAULT 1`; `UPDATE vouchers SET is_active=FALSE WHERE service_id IS NULL AND is_active`. `customer_vouchers` ADD `service_id INT REFERENCES services(service_id)`, `total_uses INT`. Mirror in `schema.sql`.
- [ ] **Step 2: Write failing tests** in `vouchers.test.js` (sample = `{ voucher_name: 'ทดสอบ Voucher ตัดผม', service_id: <any existing service>, uses: 6, price: 5000, validity_months: 6, description: 'ใช้ได้เดือนละ 1 ครั้ง' }`): create shows in catalog with `regular_price = price_of_service × 6` and `service_name`; legacy template (insert row with `service_id NULL`) absent from catalog; validation rejects `uses: 1.5`, `uses: 0`, `validity_months: 61`, missing `service_id`, unknown `service_id` (400 'ไม่พบบริการ'); resume legacy → 400; editing a legacy template with a service → `legacy=false`; existing stop/delete/role tests kept with the new sample.
- [ ] **Step 3:** `cd server && node --test test/vouchers.test.js` → FAIL. (Apply migration first: `node src/db/apply-migration.js src/db/migrations/2026-12-09-service-packages.sql`.)
- [ ] **Step 4: Implement** schema/CRUD/catalog per Interfaces; `createVoucher/updateVoucher` verify the service exists.
- [ ] **Step 5:** test → PASS; `customer-web.test.js` → PASS (catalog shape).
- [ ] **Step 6: Commit** `feat(vouchers): package templates - service x uses, months, description`.

### Task 3: Sell, pay with, void and list packages

**Files:**
- Modify: `server/src/modules/customers.js` (sell route → `sellPackage`; `customerVouchers`), `server/src/modules/pos.js` (`computeBill`; extract checkout and void bodies into exported `checkoutSession(db, …)` / `voidOrder(db, …)` so tests run in a rolled-back transaction)
- Test: `server/test/packages.test.js` (new)

**Interfaces:**
- Consumes: Task 1 `addServiceLine`, Task 2 columns.
- Produces: `sellPackage(db, { customerId, voucherId, paymentMethod, staffId, ip }) → customer_vouchers row`; `customerVouchers(customerId, db = pool)` rows add `service_id, service_name, total_uses, used_count, used_value, uses_history: [{ order_id, used_at, amount }], description, legacy, usable`; `computeBill` result unchanged in shape; `checkoutSession(db, { sessionId, customerVoucherId, promoId, paymentMethod, staffId, ip })`, `voidOrder(db, { orderId, reason, staffId, ip })`.

- [ ] **Step 1: Write failing tests** (inTx; service A price 400, service B price 900; package 'ทดสอบแพ็กเกจ' A × 3, ฿1,000, 6 months):
  - `selling copies uses, service and month expiry` — `remaining_treatments=3`, `total_uses=3`, `service_id=A`, `expired_at` ≈ now + 6 months (same day-of-month), `option_selected='C'`; ignores `option_selected:'A'` in the HTTP body (supertest on a 400-before-write path is not needed — test `sellPackage` and the route's zod schema accepting extra keys).
  - `bill with the service gets one unit free` — session with A (via `addServiceLine`) + B → quote `voucher_amount=400`, `voucher_treatments=1`, net 900.
  - `quantity 2 or later price change frees one unit at the line's unit price` — update line quantity 2 / subtotal 800 → discount 400; change `services.price` after adding line → discount = line `unit_price`.
  - `promotion first, package capped at remaining amount` — percent promo making total 100 with only A → discount 100, net 0.
  - `bill without the service is refused` — 400 containing service name.
  - `used up, expired, inactive or legacy card is refused` — each 400 with the spec's messages.
  - `checkout deducts one use; void returns it and drops it from history` — after checkout `used_count=1`, `used_value=400`, one `uses_history` row; after `voidOrder` `used_count=0`, `used_value=0`, history empty.
  - `customer only sees own cards` — `customerVouchers(other)` excludes them.
- [ ] **Step 2:** `cd server && node --test test/packages.test.js` → FAIL.
- [ ] **Step 3: Implement**: `sellPackage` (template must exist, active, `service_id` not null → else 400 'แพ็กเกจนี้ขายไม่ได้'; expiry `NOW() + make_interval(months => validity_months)`; sale order + audit as before). `computeBill` option C branch → card `service_id` null ⇒ legacy 400; find first SERVICE line with that `service_id` (highest `unit_price` if several); discount `min(unit_price, afterPromo)`. Keep A/B branch only for reading old orders (no new path reaches it: legacy cards rejected first). `customerVouchers` SQL joins services and aggregates `orders` with `status='COMPLETED'`. Routes call the extracted functions.
- [ ] **Step 4:** test → PASS; `vouchers.test.js reschedule.test.js customer-web.test.js` → PASS.
- [ ] **Step 5: Commit** `feat(pos): sell and use service packages, usage history`.

### Task 4: Staff web

**Files:**
- Modify: `web/src/lib/voucher-form.js` (+ test), `web/src/pages/admin/Vouchers.jsx`, `web/src/pages/staff/CustomerProfile.jsx`, `web/src/pages/staff/Session.jsx`, `web/src/pages/staff/Receipt.jsx`, `web/src/pages/customer/CustomerHome.jsx`
- Create: `web/src/lib/packages.js` (+ `packages.test.js`)

**Interfaces:**
- Produces: `packageSavings({ servicePrice, uses, price }) → { regular, savings }`; `cardSummary(card) → string` e.g. `'ตัดผม · เหลือ 4/6 ครั้ง'` (legacy → `'แบบเดิม — ใช้ไม่ได้แล้ว'`); `usableForBill(cards, lines) → card|undefined` (first usable card whose `service_id` is on a SERVICE line).

- [ ] **Step 1: Failing tests** in `packages.test.js` for the three helpers (savings 13,200 − 5,000 = 8,200; negative savings returned as is; summary strings; `usableForBill` picks only matching service). Update `voucher-form.test.js` to the new form (`emptyVoucherForm`, `toVoucherBody` → package fields; drop B total tests).
- [ ] **Step 2:** `node --test web/src/lib/packages.test.js web/src/lib/voucher-form.test.js` → FAIL.
- [ ] **Step 3: Implement** helpers, then UI: Vouchers admin (service select from `/services`, uses, price, months, description; live regular/savings line with warning when savings ≤ 0; table "บริการ × ครั้ง", regular price struck, badge "แบบเดิม"); CustomerProfile (card shows summary, used value, expiry, description; SellVoucher without A/B/C, shows summary); Session (button "เพิ่มบริการ (ไม่ตัดสต๊อก)" → modal with search + list, booked service first → `POST /sessions/:id/services`; payment picker labels via `cardSummary`, auto-select via `usableForBill`; quote line "แพ็กเกจ (ใช้ 1 ครั้ง)"); Receipt "คงเหลือ X/N ครั้ง"; CustomerHome card "เหลือ X/N ครั้ง · <บริการ>".
- [ ] **Step 4:** tests PASS; `node --test web/src/lib/*.test.js` PASS; `npm --prefix web run build` OK.
- [ ] **Step 5: Commit** `feat(web): package admin, selling, paying and add-service button`.

### Task 5: Mobile app

**Files:**
- Modify: `mobile/src/app/session/[id].js`, `mobile/src/app/customer/[id].js`, `mobile/src/app/(customer)/vouchers.js`
- Create: `mobile/src/lib/packages.mjs` (+ `packages.test.mjs`) — same `cardSummary` / `usableForBill` contract as Task 4 (copy; mobile cannot import web)

- [ ] **Step 1:** failing `packages.test.mjs` (same cases as Task 4 for the two helpers).
- [ ] **Step 2:** `node --test mobile/src/lib/packages.test.mjs` → FAIL.
- [ ] **Step 3:** implement helpers; session screen: "เพิ่มบริการ" chip list (booked first) → `POST /sessions/:id/services`; voucher chips via `cardSummary`, preselect `usableForBill`; customer screens show summary + used value + expiry.
- [ ] **Step 4:** `node --test mobile/src/lib/*.test.mjs` PASS; `node --check` is not valid for JSX — verify by `npx --prefix mobile expo export --platform web --output-dir %TEMP%/mobile-export` only if it runs without network; otherwise ledger the gap.
- [ ] **Step 5: Commit** `feat(mobile): packages and add-service on the session screen`.

### Task 6: Customer website

**Files:**
- Modify: `customer-web/catalog.js` (`voucherOptions` → `packageLines`), `gift-voucher.js`, `gift-packages.js`, `account.js`, `real-data.css` (struck price / savings badge), `i18n.js` only if a new fixed string needs English
- Test: `customer-web/tests/catalog-packages.test.cjs` (new)

**Interfaces:**
- Produces: `SalonCatalog.packageLines(v) → string[]` e.g. `['ตัดผม × 6 ครั้ง', 'อายุ 6 เดือน', 'ใช้ได้เดือนละ 1 ครั้ง']` (description line only when set); `SalonCatalog.savings(v) → number` (`regular_price − price`, ≥ 0 floor not applied — caller hides when ≤ 0).

- [ ] **Step 1:** failing test loading `catalog.js` in `vm` (window/SalonApi stub) for `packageLines` and `savings`.
- [ ] **Step 2:** `cd customer-web && node --test tests/catalog-packages.test.cjs` → FAIL.
- [ ] **Step 3:** implement; gift cards: lines + `<s>regular</s>` + price + "ประหยัด ฿…" when > 0; gift-packages options + LINE message include service × uses and months; account tab: name, service, "ใช้ไปแล้ว X จาก N ครั้ง · เหลือ R", "ใช้ไปแล้วมูลค่า ฿…", expiry (Thai date), description, list of use dates; legacy → "บัตรแบบเดิม — สอบถามร้าน".
- [ ] **Step 4:** `node --test tests/*.test.cjs` PASS (includes parse/demo-wording checks).
- [ ] **Step 5: Commit** `feat(customer-web): service packages on gift pages and account`.

### Task 7: Seed/demo data, docs, end-to-end check, release backup

**Files:**
- Modify: `server/src/db/seed.js`, `server/src/db/demo.js`, `server/src/db/demo-data.sql` (package samples for fresh DBs; not run on Neon), `server/test/core.test.js` (voucher cases → packages; cannot run here), `docs/CHANGES-2026-12.md` (section 24 + owner checklist), `docs/HANDOFF.md`, `docs/BACKUPS.md`

- [ ] **Step 1:** update seed/demo/core.test; `node --check` each changed server file.
- [ ] **Step 2:** full suites: server (all except core) → record summary; customer-web; web lib; mobile lib; web build.
- [ ] **Step 3:** browser E2E with local API (CDP harness in scratchpad): admin creates package → sell to test customer (phone 09900007xx) → open table, add service via new button → pay with package → receipt shows remaining → customer-web account shows 1 used → void (manager) → back to 0; gift page shows the package with savings. Clean up test customer + package rows afterwards.
- [ ] **Step 4:** docs (owner checklist: create a real package, sell, add-service button, pay, void; note legacy vouchers stopped; note one package per bill).
- [ ] **Step 5:** tag `release/service-packages`, zip, refresh bundle, `docs/BACKUPS.md` row 26; commit `docs: service packages release notes`. **Do not push.**
