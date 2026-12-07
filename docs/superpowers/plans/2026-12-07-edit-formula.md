# Edit Formula During Service (approach A) — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans. Steps use checkbox (`- [ ]`) syntax.

**Goal:** On an applied service line, staff press "แก้ไขสูตร" to change amounts (−/+), remove products or add other products; stock moves by the difference, the bill does not change, every edit is audit-logged, and a shortage blocks the whole edit.

**Architecture:** New `editServiceFormula(db, …)` in `server/src/modules/stock.service.js` (one transaction, locks in `product_id` order, check-all-then-move like `applyPreset`); route `PUT /sessions/:id/lines/:detailId/formula`; `sessionDetail` attaches `formula` to each SERVICE line. Pure helpers `formulaChanges` / `formulaError` (web + mobile copy) drive the editor UI.

**Spec:** `docs/superpowers/specs/2026-12-07-ux-fixes-and-salon-features-design.md` — work item 4 (approach A).

## Global Constraints
- Bill unchanged: `order_details` and `orders` totals are never touched by an edit ("ถ้าชั่งเพิ่มหรือแก้ไขในสูตรไม่ต้องเพิ่มเงินยกเว้นลูกค้ากดเพิ่มบริการอื่น").
- Any staff role may edit; session must be OPEN; line must be a SERVICE line of that session with a history row.
- `items` = full desired list, ≥1 item, `quantity_used > 0`, unique `product_id` (400 otherwise).
- Stock: `delta = new − old` per product; any positive delta that would make stock < 0 → 409 `INSUFFICIENT_STOCK` with every short product in `details`, nothing written. Then `moveStock` USAGE (−delta) / RETURN (+|delta|), note `แก้สูตร: {product} {old}→{new} {unit}`, with order/history/preset/session ids.
- Usages replaced by the new list; `preset_item_id` = the preset's item for that product if any, else NULL. `formula_notes` = `{preset_name}: {product qty unit, …} (แก้ไขสูตร)`.
- Audit `EDIT_FORMULA`, target `service_history`/history_id, old/new item lists. No change at all → no writes, `{ changed: false }`.
- LINE alerts dispatched after commit (same as presets).
- Tests on live Neon run inside BEGIN … ROLLBACK only. No push. Branch `feat/edit-formula`, backup tag `backup/before-edit-formula`.

## Review Focus
1. Two staff edit the same line at once → row locks serialize; the second sees the first's usages (lock usages + products FOR UPDATE).
2. Edit then manager cancels the line → `reverseServiceLine` returns the edited amounts (it reads usages). (Task 1 test)
3. Decimal amounts (12.5 ml) → deltas rounded to 2 dp, no float drift. (Task 1 test)
4. Products the preset contains twice → old amounts aggregated per product. (covered by aggregation)
5. Editor on a slow network → Save blocked while saving; shortage shown on the right row. (browser check)

### Task 1: Server
**Files:** `server/src/modules/stock.service.js`, `server/src/modules/booking.js`, test `server/test/formula.test.js`
**Interfaces:** Produces `editServiceFormula(db, { sessionId, orderDetailId, items: [{product_id, quantity_used}], staffId, ip }) -> { changed: boolean, usages: [{product_id, product_name, quantity_used, unit, preset_item_id}], alerts: [] }`; `sessionDetail` lines gain `formula: [{product_id, product_name, quantity_used, unit}]` (SERVICE lines with history; others `[]`).
- [ ] RED tests (rollback tx; fixture: 3 test products, preset with 2 items, customer, table, session+order, `applyPreset`):
  - `increase + add product moves only the difference and keeps the bill` — stock, USAGE logs with note, usages, preset_item_id kept/NULL, formula_notes ends `(แก้ไขสูตร)`, order total unchanged, one EDIT_FORMULA audit.
  - `decrease + remove returns stock with RETURN logs`.
  - `shortage blocks the whole edit and lists every short product` — nothing changed.
  - `no change writes nothing` — `{changed:false}`, no logs/audit.
  - `rejects closed session, product line, line of another session, duplicate products`.
  - `cancel after edit returns the edited amounts` (reverseServiceLine).
  - `decimal amounts stay exact` (12.5 → 20.25).
  - `sessionDetail shows the formula on the service line`.
  - route: `PUT … with empty items → 400` (fails before any write).
- [ ] GREEN; run with existing server tests; commit `feat(server): edit a service line's formula (stock moves by the difference, bill unchanged)`.

### Task 2: Web + mobile editor
**Files:** `web/src/lib/formula.js` (+test), `mobile/src/lib/formula.js`, `web/src/pages/staff/Session.jsx`, `mobile/src/app/session/[id].js`
**Interfaces:** `formulaChanges(original, rows) -> [{product_id, product_name, unit, from, to, delta}]` (only changed, removed = to 0, added = from 0); `formulaError(rows) -> string|null` (`เพิ่มสินค้าอย่างน้อย 1 รายการ`, `จำนวนต้องมากกว่า 0`).
- [ ] RED tests for both helpers; GREEN.
- [ ] Each SERVICE line shows its formula; open session → "แก้ไขสูตร": rows with −/+ (step 1), number input, 🗑, stock left after change, change label (`+20 ml`); "+ เพิ่มสินค้า" picker (products not in list); note `ยอดบิลไม่เปลี่ยน`; Save disabled when busy/unchanged/invalid; 409 details mark rows `สต๊อกไม่พอ (มี X)`.
- [ ] build + mcheck; browser check with mocked session (no DB writes) for editor UI; commit.

### Task 3: Docs + merge
- [ ] CHANGES section 13, BACKUPS row 9; self-review; squash to local `main`; no push.
