# Fresh install + existing test suites (2026-12-22)

Scripts: `e2e/scripts/fresh-install.mjs` (wipes Neon), `seed-scenarios.mjs` (idempotent), `verify-install.mjs` (step 5).
Snapshot after install: `C:\D_Drive\salon-crm-backups\neon-schema-fresh-install-2026-12-22.json`.

## 1. Fresh install (schema.sql -> migrations x2 -> seed())
- schema.sql applied; all 6 migrations ran OK on pass 1 AND pass 2 (re-runnable).
- seed(): staff 4, staff_credentials 4, customers 3, services 5, products 10, salon_tables 6.
- Diff vs `neon-schema-before-final-recheck-2026-12-22.json` (columns, constraints, indexes, column order): **no differences**. No schema drift.
- Enum labels: the schema defines no enum types; fresh DB has 0 rows in pg_enum. The Task 1 snapshot did not capture pg_enum, so the pre-wipe enum labels cannot be compared (nothing to compare against; the fresh DB has none, matching schema.sql).
- Bugs: none from install itself. A pg DeprecationWarning from pool.js appears during install -> BUG-02.

## 2. `npm run db:reset` on Windows (PowerShell)
Schema applied but `SELECT count(*) FROM staff` = **0** (expected 4). Seed guard in seed.js does not match on Windows -> **BUG-01**. (`db:seed` has the same problem.)

## 3. Existing suites
| Suite | Result |
|---|---|
| `server: node --test --test-concurrency=1 test/*.test.js` (TEST_DATABASE_URL = Neon) | 189 tests, 176 pass, 13 fail on first run; see below. After causes resolved: 188 + 1 stale |
| `customer-web` (from repo root, as in the brief) | 91 tests, 81 pass, 10 fail — all ENOENT (see below) |
| `customer-web` (run from `customer-web/`) | 93 tests, **93 pass** |
| `node --test web/src/lib/*.test.js` | 68 tests, 68 pass |
| `npm --prefix web run build` | OK (built in ~0.5s) |

### Server failures and causes
- 12 failures in `bill-correction.test.js` (#6-12, 14-18): FK `service_sessions_staff_id_fkey`. **Cause: environment** — I had just run `db:reset` (BUG-01) so staff was empty and this file uses real staff_id 1 (it runs before core.test.js, which re-seeds). Re-run alone with seeded DB: 13/13 pass. Not an app bug. Note: this file silently depends on seed data already existing; running the whole suite on a freshly wiped DB without seed fails.
- 1 failure `core.test.js: GET /appointments supports from/to range...` (#41): books `2032-01-03T09:00` (Saturday), before 10:00 opening -> 400 OUTSIDE_HOURS. **Cause: stale test data** (hard-coded date/time that violates the default SHOP_HOURS; fails regardless of run date). App behaves correctly; not logged as an app bug. Cannot be fixed here (server/ is frozen).
- customer-web 10 failures from root: tests read files by relative path (`fs.readFileSync('navbar.js')`), so they must run with cwd = `customer-web/`. **Cause: how the suite is invoked**, not an app bug; passes from `customer-web/`.

## 4. db:demo + scenario seed
- `npm run db:demo` OK (~6m41s against Neon): sales 202100, 538 inventory logs, 43 appointments, 7 alerts.
- `seed-scenarios.mjs` run twice: first run created everything, second run reported "present" — idempotent.
  - left1/staff1234: staff.is_active = FALSE (the existing column; no new columns).
  - T01-T04 have distinct display_name + category_ids (ทำสี / ยืด+ดัด / ตัด+สระ / ทรีทเม้นท์); T05-T06 display_name NULL, category_ids NULL (all services).
  - Product "สินค้าหมดสต๊อก (SCN)" stock 0 (demo data already had other zero-stock items, so total zero-stock products is more than one); all products have unique barcodes (`885` + 10-digit id where missing).
  - Package "แพ็กเกจสระไดร์ 3 ครั้ง (SCN)" on sale; customer #2 has 1 expired card (remaining 2) and 1 used-up card (remaining 0).
  - Supplier "ผู้จำหน่ายทดสอบ (SCN)", expired promotion "โปรหมดอายุ (SCN)".

## 5. Pass condition
`verify-install.mjs`: admin, manager, nan, boss logins 200; customer 0812345678 login 200; left1 refused (401); `/api/public/catalog` 200 with 8 services. **Passed.**
