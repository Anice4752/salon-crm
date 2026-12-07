# UX Level 1 + Allergy Field Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Fix the audit's level-1 problems (allergy shown as emoji only, false allergy warnings, double submits, stale checkout amount, blank/stuck pages, staff password autofill, mobile safe area).

**Architecture:** Server gets one pure `normalizeAllergies()` used by every customer write path plus a one-off data fix. Web/mobile get small shared pieces (`AllergyTag`, `singleFlight`/`useBusy`, mobile `LoadError`) and each affected screen adopts them.

**Tech Stack:** Express + pg (Neon), React 19 + Tailwind v4 (web), Expo SDK 58 / React Native (mobile), `node:test`.

**Spec:** `docs/superpowers/specs/2026-12-07-ux-fixes-and-salon-features-design.md` (work item 1)

## Global Constraints

- Thai UI copy. Allergy helper text exactly: `ถ้าไม่แพ้ ไม่ต้องกรอก`. Allergy tag text exactly: `แพ้สาร`.
- No new runtime dependencies.
- Never run `server/test/core.test.js` (wipes DB). Live-DB tests must clean up after themselves.
- Mobile cannot be run here (no `mobile/node_modules`): every touched mobile file must pass the syntax check below; logic goes in pure `mobile/src/lib/*.js` with `node:test` where possible.
- Mobile syntax check command (from `web/`): `node -e "import('rolldown/experimental').then(async m=>{const fs=await import('node:fs');let bad=0;for(const f of process.argv.slice(1)){const r=await m.transform(f,fs.readFileSync(f,'utf8'),{lang:'jsx'});if(r.errors.length){bad++;console.log(f,r.errors.map(e=>e.message))}}console.log(bad?'FAIL':'OK')})" <files…>`
- One commit for the whole work item at the end (owner asked one commit per work item); tag/zip/backup doc per `docs/BACKUPS.md` before push.

## Review Focus

1. Allergy text that merely *contains* "ไม่มี" (e.g. `ไม่มีแพ้ แต่ผิวแพ้ง่าย`) must be kept — only whole-value matches are cleared. (Task 1 test.)
2. Allergy text with surrounding spaces / different case (`  None `, `NO`) is cleared. (Task 1 test.)
3. Customer self-register with an existing phone (`auth.js` COALESCE path) must not overwrite a real staff-entered allergy with NULL when the customer typed "ไม่มี". (Task 1 test on the helper contract: returns `null`; Task 2 keeps the `COALESCE` so NULL means "keep".)
4. Rapid voucher/promo switching in checkout: the shown amount and the paid amount must always be the latest quote; pay disabled while loading. (Task 5 browser check.)
5. Double-click on a money button (sell voucher, create PO, pay) creates exactly one record. (Task 3 `singleFlight` test + Task 4 browser check.)

---

### Task 1: `normalizeAllergies` helper

**Files:**
- Create: `server/src/lib/allergy.js`
- Test: `server/test/allergy.test.js`

**Interfaces:**
- Produces: `normalizeAllergies(text: string|null|undefined): string|null` — trimmed text, or `null` when empty or a "no allergy" phrase.

- [ ] **Step 1: Write the failing tests** (`node:test`, pure, no DB)
  - `clears no-allergy phrases`: each of `-`, `ไม่มี`, `ไม่แพ้`, `ไม่มีแพ้`, `ไม่มีแพ้อะไร`, `ไม่แพ้อะไร`, `ไม่มีประวัติแพ้`, `none`, `no`, `n/a`, `na`, `nil` → `null`.
  - `ignores case and surrounding spaces`: `'  None '`, `'NO'`, `' ไม่มี '` → `null`.
  - `empty or missing becomes null`: `''`, `'   '`, `null`, `undefined` → `null`.
  - `keeps real allergies trimmed`: `' แพ้ PPD '` → `'แพ้ PPD'`.
  - `keeps text that only contains a phrase`: `'ไม่มีแพ้ แต่ผิวแพ้ง่าย'` → unchanged.
- [ ] **Step 2: Run** `cd server && node --test test/allergy.test.js` — expect FAIL (module not found).
- [ ] **Step 3: Implement** in `server/src/lib/allergy.js`: a `Set` of the phrases (lower-case), compare `text.trim().toLowerCase()`; also collapse inner whitespace before compare.
- [ ] **Step 4: Run** same command — expect all PASS.

### Task 2: Use the helper on every customer write + fix existing data

**Files:**
- Modify: `server/src/modules/customers.js` (staff create ~L72, staff update ~L105, `meRouter` update ~L182)
- Modify: `server/src/modules/auth.js` (register ~L80 and ~L85)
- Create: `server/src/db/fix-allergies.js` (one-off, idempotent)
- Test: `server/test/allergy.test.js` (add an HTTP test)

**Interfaces:**
- Consumes: `normalizeAllergies` (Task 1).

- [ ] **Step 1: Write the failing test** `staff create stores "ไม่มี" as no allergy`: supertest `POST /api/customers` with a staff token from `signAccessToken({kind:'staff',sub:1,role:'staff',name:'t'})`, body `{customer_name:'ทดสอบแพ้', phone:'0990000001', allergies:'ไม่มี'}` → 201 and `body.allergies === null`; cleanup `DELETE FROM customers WHERE phone='0990000001'` in `after`. (Check the real create route path/required fields in `customers.js` first and match them.)
- [ ] **Step 2: Run** `node --test test/allergy.test.js` — expect that test FAIL (`'ไม่มี'` stored).
- [ ] **Step 3: Implement**: pass `normalizeAllergies(d.allergies)` in all five SQL params listed above. In `auth.js` keep `COALESCE($4, allergies)` so a "no allergy" answer from self-register never erases a staff-entered allergy.
- [ ] **Step 4: Run** — expect PASS.
- [ ] **Step 5: Write `fix-allergies.js`**: select `customer_id, allergies` where not null, update rows where `normalizeAllergies(a) !== a` (sets NULL or trimmed), print `customer_id: old → new`; also write an `UPDATE_CUSTOMER` audit row per change via `audit()` with `staffId: null`, action `NORMALIZE_ALLERGIES`.
- [ ] **Step 6: Back up first**: tag `backup/before-ux-level1` on HEAD and dump Neon to `C:\D_Drive\salon-crm-backups\neon-data-before-ux-level1.json` (same dump script as 2026-12-07). Then **run** `node src/db/fix-allergies.js` — expect customers 4 (`ไม่มีแพ้อะไร`), 6 (`ไม่มี`), 13 (`None`) changed to null, customer 1 untouched, customer 5 `''`→null. Re-run prints nothing changed.

### Task 3: Shared busy guard (web + mobile)

**Files:**
- Create: `web/src/lib/busy.js`, `web/src/lib/busy.test.js`
- Create: `mobile/src/lib/busy.js` (same pure function, copied — mobile can't import web)
- Modify: `web/src/lib/hooks.js` (add `useBusy`), `mobile/src/lib/hooks.js` (add `useBusy`)

**Interfaces:**
- Produces:
  - `singleFlight(fn: (...a) => Promise<T>): (...a) => Promise<T|undefined>` — while a call is pending, further calls return `undefined` immediately without calling `fn`.
  - `useBusy(): [busy: boolean, run: (fn: () => Promise<any>) => Promise<any>]` — `run` ignores calls while busy, sets `busy` true until the promise settles (also on throw, and rethrows).

- [ ] **Step 1: Failing tests** in `busy.test.js`:
  - `second call while first is pending is ignored`: fn resolves after a deferred; call twice; `calls === 1`.
  - `can run again after the first settles`: await first, call again → `calls === 2`.
  - `runs again after a rejection` and the rejection propagates to the first caller.
- [ ] **Step 2: Run** `node --test web/src/lib/busy.test.js` — FAIL.
- [ ] **Step 3: Implement** `singleFlight` (a `pending` flag reset in `finally`); `useBusy` uses `useRef` for the in-flight flag (not state, so same-tick double clicks are blocked) plus `useState` for rendering.
- [ ] **Step 4: Run** — PASS. Copy `busy.js` to mobile; syntax-check mobile files.

### Task 4: Adopt the busy guard on every save button

**Files (web):** `staff/CustomerProfile.jsx` (sell voucher ~L125, edit ~L87), `manage/PurchaseOrders.jsx` ~L82, `manage/Promotions.jsx` ~L52, `admin/Products.jsx` ~L71, `admin/Services.jsx` ~L40, `admin/Staff.jsx` ~L47, `admin/Presets.jsx` ~L60, `admin/TablesAdmin.jsx` ~L15, `customer/CustomerHome.jsx` ~L100 & ~L119, `customer/CustomerLogin.jsx` ~L23, `customer/Register.jsx` ~L34, `staff/Session.jsx` ~L183, `staff/Appointments.jsx` ~L108, `staff/Stock.jsx` ~L77, `staff/Tables.jsx` ~L87, `components/CustomerPicker.jsx` ~L55.
**Files (mobile):** `(customer)/booking.js` ~L39, `open-session.js` ~L56 & ~L82, `(customer)/profile.js` ~L26, `(staff)/alerts.js` ~L12.

- [ ] **Step 1:** In each site replace the click/submit handler with `run(handler)` from `useBusy()`; button `disabled={busy || <existing condition>}` and label `กำลังบันทึก…` while busy (web); mobile `Button loading={busy}`. Skip sites that already have a working busy flag (e.g. `Login.jsx`, Session checkout `pay`, mobile `ConfirmPreset`).
- [ ] **Step 2:** `node --test web/src/lib/*.test.js` and `cd web && npx vite build` — PASS/no errors; mobile syntax check on the 5 files — OK.
- [ ] **Step 3: Browser check** (Review Focus 5): dev server + web, on CustomerProfile sell voucher and PurchaseOrders create, double-click the save button fast → exactly one voucher/PO row created (check list/DB), button shows `กำลังบันทึก…`.

### Task 5: Checkout never shows or pays a stale amount (web + mobile)

**Files:**
- Modify: `web/src/pages/staff/Session.jsx` (Checkout quote effect ~L246-251, pay button ~L310)
- Modify: `mobile/src/app/session/[id].js` (Checkout quote effect ~L153-157, pay button ~L211)

- [ ] **Step 1:** In both quote effects: `setQuote(null)` before requesting; guard with `let alive = true` and a cleanup `() => { alive = false }`, only `setQuote`/`setErr` when `alive`. Pay button already disables on `!quote`; while loading show `กำลังคำนวณยอด…` in place of the amount.
- [ ] **Step 2:** `vite build` OK; mobile syntax check OK.
- [ ] **Step 3: Browser check** (Review Focus 4): open checkout on an OPEN session with a usable voucher and an active promo; switch voucher/promo rapidly; with DevTools network throttled to "Slow 3G", the pay button is disabled and shows `กำลังคำนวณยอด…` until the latest quote arrives; final amount matches the last selection.

### Task 6: Allergy shown as words + allergy field hint (web + mobile)

**Files:**
- Modify: `web/src/components/ui.jsx` (add `AllergyTag`), `mobile/src/components/ui.js` (add `AllergyTag`)
- Modify (tag): `web/src/pages/staff/Appointments.jsx` ~L66, `web/src/pages/staff/Tables.jsx` ~L39, `mobile/src/app/(staff)/tables.js` ~L27, `mobile/src/app/open-session.js` ~L63, `mobile/src/app/session/[id].js` ~L93 (WARNING row: add words `ใกล้หมด` next to colour)
- Modify (hint): web `components/CustomerPicker.jsx` ~L53, `staff/CustomerProfile.jsx` ~L84, `customer/CustomerHome.jsx` ~L117, `customer/Register.jsx` (allergy field); mobile `register.js` ~L26, `(customer)/profile.js` ~L24, `open-session.js` ~L55
- Modify (contrast): `web/src/pages/staff/CustomerProfile.jsx` ~L37, ~L40 `text-stone-400` → `text-stone-600`

**Interfaces:**
- Produces: web `AllergyTag()` → `<span class="badge bg-red-100 text-red-700">⚠️ แพ้สาร</span>` (emoji `aria-hidden`); mobile `AllergyTag()` → red pill `Text` "⚠️ แพ้สาร" with `accessibilityLabel="มีประวัติแพ้สารเคมี"`.

- [ ] **Step 1:** Replace each emoji-only allergy flag with `<AllergyTag />`.
- [ ] **Step 2:** Web: use `Field hint="ถ้าไม่แพ้ ไม่ต้องกรอก"`; mobile `Input` gets optional `hint` prop (small muted text under the field, colour `#475569`) and each allergy input passes it. Remove the old placeholder "เช่น แพ้สีย้อมผม PPD" only if it conflicts — keep it as placeholder.
- [ ] **Step 3:** `vite build` OK; mobile syntax check OK.
- [ ] **Step 4: Browser check:** Tables and Appointments show "แพ้สาร" for customer 1 only; customers 4/6/13 show no tag; CustomerProfile allergy field shows the hint; chemicals-used text readable.

### Task 7: No blank or stuck screens

**Files (web, add `Spinner error onRetry` gate):** `staff/Orders.jsx` ~L13, `staff/Alerts.jsx` ~L7, `manage/InventoryLogs.jsx` ~L12, `manage/Promotions.jsx` ~L10, `manage/PurchaseOrders.jsx` ~L10, `manage/Reports.jsx` ~L13-14, `admin/Audit.jsx` ~L12, `admin/Presets.jsx` ~L9, `admin/Products.jsx` ~L12, `admin/Services.jsx` ~L8, `admin/Staff.jsx` ~L8, `admin/TablesAdmin.jsx` ~L7.
**Files (mobile):** `components/ui.js` (add `LoadError`), `(customer)/history.js`, `(customer)/vouchers.js`, `(customer)/profile.js`, `customer/[id].js`, `session/[id].js`, `(staff)/stock.js`, `(staff)/tables.js`, `(staff)/alerts.js`, `(staff)/me.js`.

**Interfaces:**
- Produces: mobile `LoadError({ error, onRetry })` — red card with `error.message` (or `โหลดข้อมูลไม่สำเร็จ`) and a `ลองใหม่` `Button`.

- [ ] **Step 1 (web):** read `error, reload` from `useApi`; where the page renders a list from `data`, render `<Spinner error={error} onRetry={reload} />` in place of the list while `!data` (keep `PageHeader` visible so filters stay usable).
- [ ] **Step 2 (mobile):** each screen: `if (!data) return error ? <LoadError error={error} onRetry={reload} /> : <Loading />`; FlatLists get `ListEmptyComponent` (`ยังไม่มีข้อมูล`) and `refreshing={loading}` instead of hard-coded `false` (use `loading` from `useApi`). `alerts.js` shows `Loading` before data instead of the empty text.
- [ ] **Step 3:** `vite build` OK; mobile syntax check on all touched files OK.
- [ ] **Step 4: Browser check:** stop the API server, open `/orders`, `/reports`, `/admin/products` → error card with `ลองใหม่`; start server, press `ลองใหม่` → data shows.

### Task 8: Staff password autofill + mobile safe area

**Files:**
- Modify: `web/src/pages/admin/Staff.jsx` (~L40 username `autoComplete="off"`, ~L41 password `autoComplete="new-password"`)
- Modify: `mobile/src/app/_layout.js` (wrap in `SafeAreaProvider`), `mobile/src/app/session/[id].js` (checkout bar `paddingBottom: 16 + insets.bottom` via `useSafeAreaInsets`; ScrollView bottom padding likewise; wrap the two `Modal` bodies in `SafeAreaView`), `mobile/src/app/login.js` (`SafeAreaView` edges top)

- [ ] **Step 1:** Apply the changes above.
- [ ] **Step 2:** `vite build` OK; mobile syntax check OK.
- [ ] **Step 3: Browser check:** logged in as admin with saved credentials, open "เพิ่มพนักงาน" → password field is empty (not auto-filled).

### Task 9: Verify, document, back up, commit, push

- [ ] **Step 1:** `cd server && node --test --test-concurrency=1 test/allergy.test.js test/photos.test.js test/ux.test.js test/timezone.test.js` → all pass; `node --test web/src/lib/*.test.js` → all pass; `cd web && npx vite build` → OK; mobile syntax check over every file under `mobile/src` → OK.
- [ ] **Step 2:** Append section "10. UX ระดับ 1 + ช่องแพ้สาร" to `docs/CHANGES-2026-12.md` (what changed, data fix result, tests).
- [ ] **Step 3:** Zip `backup/before-ux-level1` (tagged in Task 2) to `C:\D_Drive\salon-crm-backups\`; add rows to `docs/BACKUPS.md` (the tag, zips, the pre-fix JSON dump, and the allergy data change in the "DB changes" table).
- [ ] **Step 4:** Commit `fix: UX level 1 — allergy tag/hint, no double submit, fresh checkout quote, error states, safe area`, tag `release/ux-level1`, zip after, refresh bundle, push `main` + tags, confirm Render serves the new build.
