# MY88 SALON — UI/UX improvements v1

Based on the original `web.zip` snapshot. The original HTML/CSS/JS frontend structure is retained. No backend/database is added. This preview does not create appointments or accept payments.

## What changed

- Reinstated a consistent Thai/English font stack (Inter + Noto Sans Thai) through one shared stylesheet with local fallbacks; preconnected to Google Fonts in HTML documents.
- Reduced the mobile header from ~146px to ~98px on screens up to 650px. Phone, LINE and language switch remain in a compact top strip; opening hours remain in page content and desktop contact strip. Existing menu and search behavior remain.
- Added `booking-catalog.js` as a frontend-only display catalog for price and approximate duration; service selections now show a combined **starting-price estimate**, not a quote or checkout.
- Booking summary displays estimated service total and duration. Added a button to copy the request details and instruct the user to paste them into LINE (no automatic transmission or false confirmation).
- Adjusted footer navigation label from 'ร้านค้าออนไลน์' to 'สินค้าและผลิตภัณฑ์' on informational catalog pages.
- Added mobile layout and focus/tap-target refinements.

## Backend handoff

- Treat `window.MY88_BOOKING_CATALOG` as a display mock. Replace it with a backend API response when available; do not trust browser-side prices for payments.
- The request remains in `sessionStorage.my88Booking`, including `estimatePrice` and `estimateMinutes` for preview only; `sessionStorage.my88SelectedServices` is unchanged.
- LINE link is a contact page; clicking it does **not** submit a request. User must copy the message and paste it into chat.
- Preserve `serviceKeys`, `stylistKey`, `date`, `time`, and account demo storage contracts until the integration workstream agrees on a schema.
- The shared interface must later support loading, empty, success and error states from real APIs.

## Smoke checks

1. Open `index.html`, `services.html`, `booking.html`, `booking-summary.html` at 375px, 390px, 768px and desktop widths.
2. On mobile, check menu toggle, search, language selection, opening hours elsewhere, navigation to booking.
3. Choose one and then multiple services; verify `services.html` selection and that prices match the displayed starting-price catalog.
4. Select date/time, enter name/email, proceed to booking summary; verify total and copy message. If using `file://`, browsers may block clipboard; serve over http://localhost.
5. Reload and test the back/forward flows; check session data and no claimed live availability.
6. Confirm non-booking pages, links, account demo, gift cards and portfolio are unaffected.

## Hosting

Run from the `web/` directory with e.g. `python3 -m http.server 8000`; visit `http://localhost:8000/`.
