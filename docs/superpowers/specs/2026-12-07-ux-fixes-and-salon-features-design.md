# UX/Accessibility fixes + salon features — design (2026-12-07)

## Intent

Two things prompted this round:

1. A UX/accessibility audit of web (React + Tailwind) and mobile (Expo) found safety, money and accessibility problems (levels 1–3 below).
2. Day-to-day salon needs from the owner:
   - the service a customer booked is lost when the stylist opens a table, so they re-pick the preset by hand;
   - the formula must be editable mid-service (e.g. extra perm cream), with add/remove of products;
   - customers type "ไม่มี" in the allergy field and get a red allergy warning;
   - birthday reminders, to run birthday-month / birthday-day promotions;
   - tap a Before/After photo to see it large.

Success: stylists stop re-picking presets, the formula history matches what was really used, false allergy alarms stop, the shop can see whose birthday it is, and the audit's level 1–3 items are fixed.

## Goals / non-goals / anti-goals

- Goals: everything in "Work items" below, on **web and mobile** where the screen exists in both (stylists use mobile at the chair — builder's call, stated to the owner).
- Non-goals: emoji → SVG icon set (owner did not pick it); automatic birthday promotions/discounts; SMS/LINE birthday messages to customers; dark mode.
- Anti-goals:
  - editing a formula must **never** rewrite `inventory_logs` (append-only) — corrections are new USAGE/RETURN rows;
  - formula edits must **not** change the bill (owner: "ชั่งเพิ่มหรือแก้ไขในสูตรไม่ต้องเพิ่มเงิน"); extra charge only when another service/preset is added (already supported);
  - stock must never go negative; an edit that needs more stock than exists is blocked like preset confirmation (FR-06);
  - booked service must **not** auto-cut stock — the stylist still confirms a preset.

## Constraints

- Existing stack only (Express + pg on Neon, React/Vite/Tailwind v4, Expo SDK 58). No new runtime deps unless unavoidable.
- `server/test/core.test.js` wipes its DB — run only against `TEST_DATABASE_URL`, never the live Neon DB. New server tests follow `photos.test.js` (live DB, clean up after themselves) or are pure unit tests.
- Neon schema changes go in `server/src/db/migrations/*.sql` (idempotent) **and** `schema.sql`; apply with `node src/db/apply-migration.js`.
- Thai UI copy throughout.
- Each work item = its own commit on `main`, tests + browser check before commit. Backups/tags per `docs/BACKUPS.md` convention before pushing.

## Approaches (formula editing — the only real choice)

| | Approach | Trade-off |
|---|---|---|
| **A (picked)** | "แก้ไขสูตร" button on an applied service line; edit quantities (−/+), remove items, add other products; server diffs against current usage and writes USAGE/RETURN | Matches real flow (need found mid-service). Most work. |
| B | Edit quantities only in the confirm-preset dialog, before stock is cut | Simple, but can't handle "need more cream" after confirmation. |
| C | "เติมสาร" add-only button | Simple, but can't return unused stock. |

Owner picked **A**.

## Work items (in this order, one commit each)

### 1. UX level 1 (safety, money, stuck pages) + allergy field
- **Allergy text, not just ⚠️**: wherever an allergy flag is shown as an emoji (web `Appointments.jsx:66`, `Tables.jsx:39`; mobile `tables.js:27`, `open-session.js:63`, `session/[id].js:93`) show a visible red "แพ้สาร" label (+ accessible text).
- **Allergy field**: helper text "ถ้าไม่แพ้ ไม่ต้องกรอก" on every allergy input (web `CustomerPicker`, `CustomerProfile`, `CustomerHome`; mobile `register`, `profile`, `open-session`). Server normalises "no allergy" phrases to NULL on save — one shared helper used by every customer create/update path (staff + customer self-service + register). Phrases (trimmed, case-insensitive, whole value): `-`, `ไม่มี`, `ไม่แพ้`, `ไม่มีแพ้`, `ไม่มีแพ้อะไร`, `ไม่แพ้อะไร`, `ไม่มีประวัติแพ้`, `none`, `no`, `n/a`, `na`, `nil`. A one-off migration clears matching existing rows (currently customers 4, 6, 13).
- **Chemicals-used text** in `CustomerProfile.jsx:37,40` to readable contrast.
- **Stale quote / pay** (mobile `session/[id].js`): pay button disabled and old amount hidden while a new quote is loading.
- **Double submit**: every save/submit button that calls the API is disabled + shows busy state while in flight (web ~20 sites, mobile 5 — list in audit). Prefer one shared helper (e.g. a `useBusy`/`busy` wrapper or `Button loading`) over ad-hoc flags.
- **Staff password autofill**: `Staff.jsx` password `autoComplete="new-password"`, username `autoComplete="off"`.
- **Stuck/blank pages**: web pages that only read `data` use the existing `Spinner error/onRetry` pattern (12 pages); mobile screens read `useApi().error` and show an error + retry (shared component in `mobile/src/components/ui.js`).
- **Safe area (mobile)**: wrap screens with `react-native-safe-area-context` (already installed); checkout bar respects bottom inset.

### 2. Booked service shows when the table is opened
- `POST /sessions`: if `appointment_id` not given, link the customer's appointment for **today** with status PENDING/CONFIRMED (earliest by time) automatically, and mark it IN_SERVICE (same as the explicit path).
- `sessionDetail` returns `booked_service_id` and `booked_service_name` (from the linked appointment).
- Session page (web + mobile): banner "ลูกค้าจอง: {service}" above presets; presets whose `service_id` matches are sorted first and visually highlighted ("ตรงกับที่จอง"). Staff still confirms (stock is cut on confirm).

### 3. Tap photo to enlarge
- Web: clicking a Before/After thumbnail (Session, CustomerProfile, CustomerHome) opens the existing `Modal` with the full image, Thai alt ("รูปก่อนทำ"/"รูปหลังทำ"), closable by Esc/✕/backdrop. Thumbnails become buttons with accessible names.
- Mobile: same via a full-screen `Modal` with the image `resizeMode="contain"` and a close button (session, customer/[id], (customer)/history).

### 4. Edit formula during service (approach A)
- **API**: `PUT /sessions/:id/lines/:detailId/formula` body `{ items: [{ product_id, quantity_used }] }` (full desired list; empty list not allowed). Staff role; session must be OPEN and the line a SERVICE line with history.
- **Server logic** (new function in `stock.service.js`, one transaction): lock session + current `service_chemical_usages` for the line's history; per product compute `delta = new − current`; check stock for all positive deltas first (block whole edit with `INSUFFICIENT_STOCK` + details if any short); then `moveStock` USAGE (−delta) / RETURN (+|delta|) with note `แก้สูตร: …`; replace the usage rows to the new list (keep `preset_item_id` where the product came from the preset, NULL for added products); rewrite `service_history.formula_notes` to the new list (keep preset name prefix, append "(แก้ไขสูตร)"); audit log `EDIT_FORMULA` with old/new lists. Order totals untouched. Return new usages + stock alerts (dispatch LINE after commit like presets).
- **UI (web Session + mobile session)**: on each applied service line, "แก้ไขสูตร" opens an editor: rows with product name, unit, −/+ and a numeric input (step 1 for ml/g, step 1 for pieces; no negatives; removing = trash button), "+ เพิ่มสินค้า" picker (products list), shows stock left and the change per row (e.g. "+20 ml"), Save disabled while saving, shows server shortage error per product.
- Also show each line's current formula under the line so staff see what was used.

### 5. Birthdays
- Server helper: customers whose `dob` month = current month (Asia/Bangkok), with day, phone, and flags `is_today`, `is_this_week`.
- `GET /customers/birthdays?month=current` (staff) used by Dashboard and Alerts.
- **Dashboard**: card "ลูกค้าเกิดเดือนนี้" — list sorted by day, today highlighted, phone visible, link to profile.
- **Bell / Alerts page**: section "วันเกิดวันนี้" at top; bell badge count includes today's birthdays (no read state — they drop off the next day; builder's call).
- **🎂 badge** "เดือนเกิด" / "วันเกิดวันนี้" next to the customer name on Session, CustomerProfile and table cards (web + mobile). Data: `sessionDetail`, customer profile and tables endpoints expose `birthday_today` / `birthday_month` booleans.

### 6. UX levels 2 and 3
- Level 2: colour tokens fixed in `web/src/index.css` (input border ≥3:1, focus ring ≥3:1 visible ring, replace meaningful `text-stone-400` with stone-500/600, `Empty`/`Spinner`), mobile palette (placeholder, green, muted on badges) to ≥4.5:1 text / 3:1 UI; labels on filter inputs (visually-hidden or visible); keyboard-reachable photo upload (`sr-only` input + focus style on label, or button that triggers input); login/register `autoComplete`; enlarge tiny destructive/text buttons to ≥24px (web) / ≥44pt (mobile, hitSlop), spacing between adjacent actions; mobile `Button` role/state, label tied to input (`accessibilityLabel`), `KeyboardAvoidingView` on forms, `keyboardShouldPersistTaps="handled"`.
- Level 3: confirm before toggling table active and cancelling a reservation; empty states on admin lists and stock search; modal forms as `<form>` so Enter submits; per-route `document.title` + focus `<main>` on route change; one `<h1>` per page, no skipped levels; `aria-pressed`/`aria-selected` on toggle groups and tabs; MonthCalendar `aria-current="date"` and weekday in day label; Thai `alt`, `loading="lazy"` and fixed size on photos; `scope="col"` on table headers and labelled empty action headers.

## Left to the builder

- Exact component structure, helper names, Tailwind classes, test file layout.
- Exact list of "no allergy" phrases beyond those above, if obvious variants appear in data.
- Whether birthdays use a new small module or live in `customers.js`.

## Verification (every item)

- Server: `node --test` for new tests + `photos/ux/timezone` tests; web `node --test web/src/lib/*.test.js` + `vite build`; mobile: `npx expo export --platform web` or type-check/bundle succeeds.
- Browser check of the touched screens (desktop + 390px mobile) against the real API, plus keyboard-only pass for level 2/3 items.
- Before push: tag + zip per `docs/BACKUPS.md`, update that file and `docs/CHANGES-2026-12.md`.
