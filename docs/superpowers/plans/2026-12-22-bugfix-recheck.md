# Fix BUG-01..18 (RECHECK-2026-12) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Fix all 18 bugs from `docs/RECHECK-2026-12.md` in priority order, so that every `@BUG-xx` test passes and nothing else regresses.

**Architecture:** Each bug's failing `@BUG-xx` Playwright test in `e2e/` is its red test, and server logic also gets a `node:test` case in `server/test/`. Fixes go in the server, the staff web or customer-web. Schema changes are only idempotent, additive migrations that the live Render code tolerates.

**Tech Stack:** Express 5 + pg + zod (server), React/Vite (web), plain HTML/JS (customer-web), Playwright 1.65 (e2e), node:test + supertest (server tests).

**Spec:** `docs/superpowers/specs/2026-12-22-bugfix-recheck-design.md`. The bug rows (repro, expected vs actual, test name, suspected source) are in `e2e/results/bugs.md`, and the detail per bug is in `docs/RECHECK-2026-12.md` §1.

## Global Constraints

- Work on branch `fix/recheck-bugs` in `C:\D_Drive\salon-crmDashPhok`. Never `git push`, never switch branches, never merge.
- You may edit `server/`, `web/`, `customer-web/`, `e2e/` and `docs/`. Never edit `mobile/`.
- **Server tests wipe their DB.** Always run them as `cd server && TEST_DATABASE_URL=postgres://postgres:postgres@localhost:5433/salon_test LINE_CHANNEL_ACCESS_TOKEN= CLOUDINARY_URL= npm test`.
  - If port 5433 is down, start the DB with `node C:/D_Drive/salon-crm-testdb/start.mjs` (run it in the background and wait for `READY`).
  - **Never** point TEST_DATABASE_URL at Neon.
  - **Never** run `db:reset`, `db:migrate`, `migrate.js`, `seed.js` or `demo.js` against Neon (`server/.env` DATABASE_URL).
- The baseline server result is 187/189. Two tests fail because of stale dates: #41 "GET /appointments supports from/to range…" (OUTSIDE_HOURS) and #64 "customer books several services with stylist and note". Task 10 fixes those tests. No other server test may start failing.
- **Neon is shared with the live Render API and the 2 Vercel sites.**
  - A schema change must be a new file in `server/src/db/migrations/` named `2026-12-22-<topic>.sql`. It must use the `BEGIN; … IF NOT EXISTS …; COMMIT;` style of `2026-12-09-bill-correction.sql`, only add or relax things, and be safe to re-run. The same statements are also appended to `server/src/db/schema.sql`.
  - Old code still running on Render must keep working after the migration.
  - Apply the migration with `cd server && node src/db/apply-migration.js src/db/migrations/<file>.sql`. The dump already exists (`docs/BACKUPS.md` row 30).
  - Add a row to the DB-changes table in `docs/BACKUPS.md`.
- Never print DATABASE_URL. Never commit `.env` or `neon-data-*.json`.
- e2e must never touch `*.onrender.com` or `*.vercel.app`, and LINE/Cloudinary stay blank.
  - Run focused e2e with `cd e2e && npx playwright test -g "@BUG-xx"`. Playwright starts API 4000, web 5173 and customer-web 5174 itself. Free those ports when you are done.
  - e2e writes to Neon. The kept test data must stay; never wipe it.
- Keep every `@BUG-xx` tag in test titles, because `e2e/scripts/check-report-tags.mjs` cross-checks them. A fixed bug's test simply passes.
  - Change an e2e test only when an owner decision in the spec changes the expected behaviour. Never weaken an assertion. Never use `test.skip` or `test.fixme`.
- All user-visible messages are in Thai. Never change the phone 099-239-9535, LINE `https://lin.ee/8wBuZTO`, Google Maps, the About text or the name MY88 SALON.
- Commit locally. Every message ends with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
- Use superpowers:test-driven-development: watch the red test fail, then fix, then watch it pass.

## Review Focus

1. **Package-sale bills from before the fix** have no link to a card. Voiding one must still work (200, and the card is left as is), not crash or wrongly block. Test it in Task 1.
2. **A request from a staff account that was deleted, disabled or changed role** gets a Thai 401/403, never a 500. A changed role takes effect on the very next request. Test it in Task 3.
3. **Removing a preset item that was already used**: the history rows stay, with `preset_item_id` NULL, and stock does not move. Test it in Task 2.
4. **Mapping pg errors must not hide real server faults.** Only 22P02, 22007, 22008 and 22003, plus body-parser parse and 413, become 400/413. Anything else stays 500. Test it in Task 5.
5. **Editing a promo and saving it unchanged keeps the same dates** under both `TZ=Asia/Bangkok` and `TZ=UTC` servers. Test it in Task 4.

---

### Task 1: BUG-06 Voiding a package-sale bill takes the package away (blocked if used)

**Files:**
- Create `server/src/db/migrations/2026-12-22-package-sale-link.sql`. It adds `customer_vouchers.sold_order_id INT REFERENCES orders(order_id)` and an index.
- Modify `server/src/db/schema.sql` (append the same) and `server/src/modules/customers.js` `sellPackage` (insert the order first `RETURNING order_id`, then the card with `sold_order_id`).
- Modify `server/src/modules/pos.js` `voidOrder`. If a card has `sold_order_id = orderId`, count its uses, which are COMPLETED orders with `customer_voucher_id` = that card, as in `customers.js:66`.
  - If uses > 0, `throw conflict('ลูกค้าใช้แพ็กเกจนี้ไปแล้ว N ครั้ง ถอยบิลขายไม่ได้', 'PACKAGE_USED')`.
  - Otherwise set the card `is_active=false, remaining_treatments=0` in the same transaction.
  - Write an audit entry for the card.
- Modify `docs/BACKUPS.md` (DB-changes row).
- Test: `server/test/packages.test.js` (new cases).
- Test: `e2e/ui/manager/bills.spec.mjs` "voiding the bill of a package SALE must take the package away" @BUG-06. Add one e2e/API case for "used package → void refused, Thai message, bill stays COMPLETED".

**Interfaces:** `voidOrder(db, {orderId, reason, staffId, ip})` keeps its signature. `correctOrder` calls it; a package-sale bill has no session, so the correction path is unaffected.

- [ ] Step 1: add server tests:
  - (a) sell then void an unused package → card `is_active=false`, remaining 0, order VOIDED.
  - (b) sell, redeem once, then void the sale → 409 `PACKAGE_USED`, the message contains "1 ครั้ง", the order is still COMPLETED and the card is unchanged.
  - (c) a sale order with no linked card (legacy) → void works and no card changes.
  - Run them and see (a) and (b) fail.
- [ ] Step 2: run `cd e2e && npx playwright test -g "@BUG-06"` and see it fail.
- [ ] Step 3: write the migration, append it to schema.sql and apply it to Neon. Change sellPackage and voidOrder. The web `/orders` void dialog must show the 409 message as it is (check `web/src/pages` for the void call, which shows the server message; fix it if it doesn't).
- [ ] Step 4: the server suite is at the baseline plus new passes, and the @BUG-06 e2e test and the new e2e case pass.
- [ ] Step 5: commit with `fix(pos): voiding a package sale cancels the unused card, refuses if used (BUG-06)`.

### Task 2: BUG-18 A preset that has been used can still be edited and disabled

**Files:**
- Modify `server/src/modules/stock.js` `writePresetItems`. Update rows in place by matching `preset_item_id`, or `product_id` when the client sends no id. Insert new rows and delete rows that were removed.
- Create `server/src/db/migrations/2026-12-22-preset-item-fk.sql`. It changes `service_chemical_usages.preset_item_id`'s FK to `ON DELETE SET NULL`: drop the constraint by its real name if it exists, then add it.
- Append the change to `server/src/db/schema.sql` and add a row in `docs/BACKUPS.md`.
- Test: `server/test/formula.test.js` or a new `server/test/presets.test.js`.
- Test: `e2e/api/business-rules.spec.mjs` @BUG-18.

- [ ] Step 1: add server tests. After a preset has been used in a session:
  - PUT the same values → 200;
  - rename and disable it → 200;
  - remove a used item → 200, the usage row is still there with `preset_item_id` NULL, and stock is unchanged.
  - See them fail with FK 23503.
- [ ] Step 2: run `-g "@BUG-18"` and see it fail.
- [ ] Step 3: implement the change, then apply the migration.
- [ ] Step 4: the server suite and @BUG-18 are green.
- [ ] Step 5: commit with `fix(stock): editing a used preset updates items in place (BUG-18)`.

### Task 3: BUG-07 A disabled account or changed role takes effect on the next request

**Files:**
- Modify `server/src/middleware/auth.js`. For staff tokens, `authenticate` and `requireStaff` load `is_active, role` from `staff` by the token's staff id.
  - If the staff is missing or not active, return 401 with the existing Thai unauthorized message style.
  - Otherwise put the DB role on `req.user.role`, so `requireStaff(minRole)` uses the current role.
  - Customer tokens are unchanged.
- Test: `server/test/core.test.js` or `server/test/login-limit.test.js` neighbour, as a new auth case.
- Test: `e2e/ui/manager/admin.spec.mjs` and `e2e/api/permissions.spec.mjs` @BUG-07.

- [ ] Step 1: add server tests:
  - disable a staff member → their old access token gets 401 on `/api/sessions`;
  - demote a manager to staff → the old token gets 403 on a manager route;
  - a deleted staff id gets 401, not 500.
  - See them fail.
- [ ] Step 2: run `-g "@BUG-07"` and see it fail.
- [ ] Step 3: implement the change.
- [ ] Step 4: the server suite, the whole e2e `api` project (`npx playwright test --project=api`) and @BUG-07 are green. The permissions matrix must stay unchanged.
- [ ] Step 5: commit with `fix(auth): check is_active and role on every staff request (BUG-07)`.

### Task 4: BUG-08 Opening a promo for edit keeps its dates

**Files:**
- Modify `web/src/pages/admin/Promotions.jsx:35` and the code that fills the form and saves it.
  - Show and send `YYYY-MM-DD` built from the date part, without `new Date(...).toISOString()`.
- Check `server/src/modules/pos.js` promo GET/PUT for how `start_date`/`end_date` are returned.
  - If they come back as JS Date objects through TIMESTAMP, have the API return them as `to_char(start_date,'YYYY-MM-DD')` (or the date-only column type the schema has) so the client never has to guess.
  - Keep the existing customer-web and checkout uses of those fields working (grep them).
- Test: a server test that creates a promo D+2..D+4 and GETs it → the strings are `YYYY-MM-DD` and equal what was sent. Run it once with `TZ=UTC` in the env and once without.
- Test: e2e @BUG-08 in `e2e/ui/manager/` (grep the tag).

- [ ] Step 1: write the red tests, server test and `-g "@BUG-08"`.
- [ ] Step 2: implement the fix.
- [ ] Step 3: both are green, and the server suite passes under `TZ=UTC` for the promo test too.
- [ ] Step 4: commit with `fix(promotions): edit form keeps start/end dates (BUG-08)`.

### Task 5: BUG-10/11/12/13/14 Bad input gets a Thai 400/413, not a 500; an empty price is refused

**Files:**
- Modify `server/src/app.js` error handler (around lines 59–71).
  - Map pg `22P02` (invalid text representation), `22007`/`22008` (bad date/time) and `22003` (numeric out of range) to 400 with a Thai message such as `ข้อมูลไม่ถูกต้อง`. Keep the existing code/message JSON shape `{error:{code,message}}`.
  - Map `err.type === 'entity.too.large'` (or status 413) to 413 `ข้อมูลที่ส่งมีขนาดใหญ่เกินไป`.
  - Map `entity.parse.failed` to 400 `รูปแบบข้อมูล (JSON) ไม่ถูกต้อง`, without echoing `err.message` (BUG-13a).
  - Everything else is unchanged and stays 500.
- Modify the zod schemas named in bugs.md BUG-11/12/14:
  - `time` must be a real HH:MM (00–23 and 00–59) and dates must be real calendar dates, in `public.js`, `customers.js` and `booking.js`. Also validate `GET /appointments?date=`.
  - Add `.max(99999999.99)` on NUMERIC(10,2) money/qty fields in `stock.js`, `admin.js` and `pos.js`.
  - `price` on products and services must be required: `''`, null or missing → 400 `กรุณากรอกราคา`, while an explicit 0 is allowed. Use a preprocess that rejects empty strings before coerce.
- Modify `web/src/pages/admin/Products.jsx:68` and `Services.jsx:26/38` so the price inputs are `required`.
- Test: a new `server/test/invalid-input.test.js` with one case per mapping:
  - a non-numeric id → 400;
  - `99:99` → 400;
  - `YYYY-02-30` → 400;
  - a 1e9 price → 400;
  - broken JSON → 400 with a Thai message;
  - a body over 1 MB → 413;
  - an empty price → 400 while price 0 → 201;
  - a forced unrelated DB error is still 500.
- Test: `-g "@BUG-10|@BUG-11|@BUG-12|@BUG-13|@BUG-14"`.

- [ ] Step 1: write the red server tests and run the e2e grep, and see them fail.
- [ ] Step 2: implement the fix.
- [ ] Step 3: they are green, and so is the full e2e `api` project.
- [ ] Step 4: commit in two commits, `fix(api): map bad-input DB errors and body errors to Thai 400/413 (BUG-10..13)` and `fix(admin): price can't be saved empty (BUG-14)`.

### Task 6: BUG-09 A customer can't be seated at two tables at once

**Files:**
- Modify `server/src/modules/booking.js` `openSession`. Inside the transaction, lock the customer with `SELECT … FROM customers WHERE customer_id=$1 FOR UPDATE` before the `dup` check. Optionally also add a partial unique index on OPEN sessions per customer, as a migration, if the schema allows it.
- Test: a server test that sends 2 concurrent `POST /api/sessions` requests for the same customer at different tables → exactly one 201 and one 409 with a Thai message. Repeat it 5 times.
- Test: e2e @BUG-09 in `e2e/api/concurrency.spec.mjs`.

- [ ] Step 1: write the red tests.
- [ ] Step 2: implement the fix.
- [ ] Step 3: the tests and the whole `concurrency.spec.mjs` are green.
- [ ] Step 4: commit with `fix(sessions): lock the customer when opening a table (BUG-09)`.

### Task 7: BUG-15 and BUG-16 appointment rules

**Files:**
- Modify `server/src/modules/booking.js` PATCH `/appointments/:id` (around line 289). When the status goes from CANCELLED to PENDING or CONFIRMED, call `assertBookable` with `customerId` and call `assertWithinHours`, the same as creating a booking. A conflict gives the same Thai 409/400 as create.
- Modify `server/src/modules/customers.js` PATCH `/me/appointments/:id` (around line 291). If the customer does not change the stylist, skip the `listStylists` check on the existing staff_id (a Manager or a resigned stylist stays allowed). A newly chosen stylist is still checked.
- Test: `server/test/reschedule.test.js` and `server/test/overlap.test.js`, with new cases.
- Test: e2e `-g "@BUG-15|@BUG-16"`.

- [ ] Step 1: write the red tests.
- [ ] Step 2: implement the fix.
- [ ] Step 3: the tests are green.
- [ ] Step 4: commit with `fix(appointments): reopen checks overlap and hours; reschedule keeps the booked stylist (BUG-15, BUG-16)`.

### Task 8: BUG-01, 02, 05 and 17 install and config

**Files:**
- `server/src/db/seed.js:75`: change the run-as-script guard to `import.meta.url === pathToFileURL(process.argv[1]).href`, and do the same in any other script with that pattern (grep `file://${process.argv[1]}` in `server/src`).
- `server/src/db/pool.js:~18`: set the timezone without an un-awaited query. Use the pg connection option `options: '-c TimeZone=Asia/Bangkok'`, or the config's tz value if one exists, and remove the `pool.on('connect')` query.
- `server/src/config.js:35`: the default `shopName` becomes `'MY88 SALON'`. Update `server/.env.example:8` to match.
- `server/src/config.js` `parseShopHours`: validate hours ≤ 23, minutes ≤ 59, open < close and day numbers 0–6.
  - On any invalid part, `console.warn` a Thai/English message naming the bad value, and use the default `0=13:00-20:00;1-6=10:00-20:00` (owner decision).
  - Don't throw.
- Test: `server/test/hours.test.js` with new cases: `25:00-99:00`, `20:00-10:00` and day `7` each produce a warning and the default hours.
- Test: e2e `-g "@BUG-01|@BUG-02|@BUG-05|@BUG-17"`. The BUG-17 test may need its expectation aligned with "warn + default" (owner decision). Keep the tag.

- [ ] Step 1: write the red tests.
- [ ] Step 2: implement the fix.
- [ ] Step 3: the tests are green and `node src/db/seed.js --help`, or a dry import, prints no DeprecationWarning. Do not run the seed against Neon.
- [ ] Step 4: commit with `fix(server): seed guard on Windows, pool timezone, shop name default, SHOP_HOURS validation (BUG-01/02/05/17)`.

### Task 9: BUG-03 and BUG-04 small screens

**Files:**
- BUG-03 is in customer-web. Find the summary page's table label (bugs.md BUG-03 row: `booking-summary.html` / `booking-confirmation.js:32` uses `booked.table_number`, the `RETURNING *` from `customers.js:337`). Show the table's display name, as "การจองของฉัน" does via `GET /me/appointments`. Either return the name from the POST response (join it in `customers.js`) or map it on the client.
- BUG-04 is in web. Make "อ่านทั้งหมดแล้ว" in `web/src/pages/staff/Alerts.jsx` refresh the bell in `web/src/components/Layout.jsx` at once, through a shared refresh such as a window event or the existing api cache invalidation.
- Test: customer-web tests (`customer-web` has its own tests; see the HANDOFF commands) and web lib tests if touched.
- Test: e2e `-g "@BUG-03|@BUG-04"`.

- [ ] Step 1: run the red e2e tests.
- [ ] Step 2: implement the fix.
- [ ] Step 3: they are green, `cd web && npm run build` passes and customer-web tests pass.
- [ ] Step 4: commit with `fix(ui): booking summary shows the table name; bell clears on mark-all-read (BUG-03, BUG-04)`.

### Task 10: Verification, stale server tests, report and handoff

**Files:**
- Modify `server/test/core.test.js` #41 and the #64 test. Build their dates from the run date and SHOP_HOURS (next open day), never a fixed weekday.
- Modify `e2e/results/bugs.md`: add a "แก้แล้ว (commit)" note per BUG row.
- Modify `docs/RECHECK-2026-12.md`: add a short "สถานะการแก้ (22 ธ.ค. 2026)" section at the top with each bug → commit and test result. Keep the rest of the report.
- Modify `docs/HANDOFF.md`: describe the current state and the server-test DB setup (`C:\D_Drive\salon-crm-testdb`).
- Modify `docs/BACKUPS.md`: create the release tag `release/bugfix-recheck`, a zip, and refresh the bundle as in the backup convention.
- Run `e2e/results/run-8.txt`.

- [ ] Step 1: fix the 2 stale server tests, then run the full server suite → 189+new, all pass.
- [ ] Step 2: run the full e2e suite: `cd e2e && npx playwright test`, then `node scripts/failed-titles.mjs` (see the HANDOFF §6 command).
  - Expected: every `@BUG-xx` test passes. The remaining failures must be only `@UX-xx` tests, with 0 untagged failures.
  - Save the summary to `e2e/results/run-8.txt`.
  - Any untagged failure must be investigated with superpowers:systematic-debugging, and fixed if a fix in this plan caused it.
- [ ] Step 3: run `node e2e/scripts/check-report-tags.mjs`, `cd web && npm run build` and the customer-web tests, and confirm all are green.
- [ ] Step 4: update the docs, tag, zip and bundle, then commit with `docs: bug-fix round status, handoff, backups`.
