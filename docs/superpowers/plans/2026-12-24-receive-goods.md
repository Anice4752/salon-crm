# Receive Goods by Scanning Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:executing-plans. The owner ordered "build it and test it" on 24 Dec 2026: executed inline, no separate plan review, nothing pushed.

**Goal:** Staff receive goods on a phone by scanning, checked against a purchase order, and stock rises at once.

**Architecture:** One new server module (`receiving.js`) holds the single receive transaction; the old "receive whole PO" route calls the same function. Pure counting rules live in `web/src/lib/receive.js`; the camera is an isolated component that only reports codes.

**Tech Stack:** Express/zod/pg, React/Vite, `barcode-detector` (zxing-wasm, self-hosted wasm), `qrcode` (already used), Playwright.

**Spec:** docs/superpowers/specs/2026-12-24-receive-goods-design.md

## Global Constraints
- Quantities sent and stored in base units (ml/pieces). No cost price in any `/api/receiving` answer.
- Lock order: receipt, purchase order, then products by `product_id`.
- Nothing touches Neon or LINE: `LINE_CHANNEL_ACCESS_TOKEN= CLOUDINARY_URL=` and port 5433 only. No push.
- Thai text for users. Shop code = `MY88-` + product id padded to 4.

## Review Focus
1. Answer lost after commit, staff edits the list and presses again: told the first set is already in, no silent loss (Task 1, 4).
2. Same product on two lines of one order (carton + piece): counted together, both lines fill up (Task 1).
3. Supplier QR that is a web link: says to scan the bar code instead, does not offer to bind (Task 2, 4).
4. Camera refused or missing: typing still completes the whole job (Task 4).
5. Login expires while counting: the counted list is still there after logging in again (Task 4).

### Task 1: Server
**Files:** create `server/src/modules/receiving.js`, `server/src/db/migrations/2026-12-24-receive-goods.sql`, `server/test/receiving.test.js`; modify `schema.sql`, `stock.js` (receive/cancel/close/list), `app.js`, `validate.js`, `e2e/api/permissions.spec.mjs`.
**Produces:** `receiveGoods(db, { receiptId, poId, items, staffId, ip, action }) -> { po_id, po_status, items: [{ product_id, product_name, unit, quantity, before, after }] }`; the routes in spec section 6.
- [ ] failing tests: full / partial / second round / over / not on order / carton ordered, bottles received / two lines one product / same receipt twice, at once and later / same receipt, other items = 409 RECEIPT_USED / two staff at once / receive vs cancel / one bad product = nothing received / close / old receive takes the rest only / no cost price / barcode bind rules / migration on an old database
- [ ] implement, green, commit

### Task 2: Counting rules
**Files:** create `web/src/lib/receive.js`, `web/src/lib/receive.test.js`.
**Produces:** `shopCode(id)`, `findByCode(products, raw)`, `codeProblem(raw)`, `defaultUnit(p)`, `unitSize(p, unit)`, `addOne(counts, p)`, `setQty`, `setUnit`, `toItems(counts, products)`, `review(order, counts, products) -> { full, short, over, extra }`, `scanGate(gapMs = 1000)(code, now) -> boolean`
- [ ] failing tests, implement, green, commit

### Task 3: Camera
**Files:** create `web/src/components/BarcodeScanner.jsx`; modify `web/package.json`, `web/vite.config.js`.
**Produces:** `<BarcodeScanner paused onCode={(text) => void} />`; wasm served from our own site.

### Task 4: Pages
**Files:** create `web/src/pages/staff/Receive.jsx`, `web/src/pages/staff/StockQr.jsx`, `e2e/ui/receive.spec.mjs`; modify `App.jsx`, `Layout.jsx`, `a11y.js`, `audit-labels.js`, `PurchaseOrders.jsx`, specs that press "รับของ".
- [ ] browser tests: order partly received by typing codes / no order / unknown code bound / refresh keeps the list / camera refused / fake camera reads a real bar code picture / QR sheet

### Task 5: Trial and full check
**Files:** create `e2e/scripts/trial.mjs`; modify root `package.json`, docs.
- [ ] `npm run trial` answers over https on the LAN address; full server, unit, browser suites; docs
