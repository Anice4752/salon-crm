# Tap Photo to Enlarge — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans. Steps use checkbox (`- [ ]`) syntax.

**Goal:** Tapping a Before/After photo opens it large — web (Session, CustomerProfile, CustomerHome) and mobile (session, customer/[id], (customer)/history).

**Architecture:** One shared component per platform. Web: `PhotoThumb` (button with accessible name, opens the existing `Modal` wide with the full image) in `web/src/components/ui.jsx`. Mobile: `PhotoThumb` + `PhotoViewer` (full-screen RN `Modal`, black background, `resizeMode="contain"`, close button inside the safe area) in `mobile/src/components/ui.js`.

**Spec:** `docs/superpowers/specs/2026-12-07-ux-fixes-and-salon-features-design.md` — work item 3.

## Global Constraints
- Thai alt/labels: `รูปก่อนทำ` / `รูปหลังทำ`; button name `ดูรูปก่อนทำขนาดใหญ่` / `ดูรูปหลังทำขนาดใหญ่`.
- Web viewer closes by Esc, ✕ and backdrop (existing `Modal`). Mobile viewer closes by ✕ and Android back.
- Session upload boxes keep tap-to-upload; enlarging there is a separate `ดูรูปใหญ่` button under the box (also for a photo picked but not saved yet).
- No new deps. Branch `feat/photo-zoom` → squash to local `main`. **No push.** Backup tag `backup/before-photo-zoom` + zip.

## Review Focus
1. Session upload box: tapping the photo still opens the file picker / camera, not the viewer. (browser check)
2. Keyboard: thumbnail reachable with Tab, Enter opens, Esc closes, focus returns. (browser check)
3. Large portrait photo fits the screen (no scrolling to see the whole photo) on desktop and 390px. (browser check: `max-h-[80vh] object-contain`)
4. History with only Before or only After shows only that one. (existing conditions kept)
5. Mobile: close button not under the notch. (SafeAreaView in viewer)

### Task 1: Web
- [ ] RED: `photozoom.mjs` browser check (CustomerProfile #13, Session #5 mocked OPEN, CustomerHome as customer 13 with a signed token) — click thumbnail → expect `[role=dialog] img[alt=รูปก่อนทำ]` with natural size; run → FAIL on current code.
- [ ] `PhotoThumb({ src, label, className })` in `ui.jsx`; use in CustomerProfile and CustomerHome; Session gets `ดูรูปใหญ่` buttons.
- [ ] GREEN: run check → PASS (desktop + 390px), `vite build`.
- [ ] Commit `feat(web): tap a Before/After photo to see it large`.

### Task 2: Mobile
- [ ] `PhotoThumb({ uri, label, size })` + `PhotoViewer({ uri, label, onClose })` in `mobile/src/components/ui.js`; use in customer/[id], (customer)/history; session gets `ดูรูปใหญ่` links.
- [ ] `sh .superpowers/mcheck.sh` → OK; import check.
- [ ] Commit `feat(mobile): tap a Before/After photo to see it large`.

### Task 3: Docs + merge
- [ ] CHANGES section 12, BACKUPS row 8; squash to local `main`; no push.
