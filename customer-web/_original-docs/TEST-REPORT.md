# Test report — 25 November 2026

## Completed
- `node --test tests/*.test.cjs`: 5 passing tests. Covers local auth verifier/invalid credentials/duplicate account, draft updates without duplicates, selection deduplication, corrupt-version protection and profile whitelist.
- Static scan: no missing local `src`/`href` targets in the 17 root HTML files. This does not verify external destinations or fragment targets.
- In-app browser, isolated local origin: selected two services, opened the selection summary and transferred them to Booking; completed a request preview and saved a draft twice; observed draft status. Selected a product, opened its detail and confirmed selection survived reload. Selected a gift package and observed its inquiry text. Opened a portfolio image. Invalid local login showed the expected error.
- Width checks: 14 main routes at 375 px (account redirected to login while unauthenticated), Services at 1440 px, Gift Packages at 768 px. Document scroll width matched viewport in these checks. No browser console errors were observed on these page loads.

## Not yet verified / limitations
- This is not exhaustive end-to-end or visual QA for every interaction, browser and viewport. Full register → login → profile editing and saved-history UI, clipboard permissions, print layout, keyboard/screen-reader compatibility, all 17 routes at all breakpoints, external LINE interaction and real-device behavior still need acceptance testing.
- `node` tests do not prove a secure authentication system. Local session state can be manipulated; do not use it for customer authentication.
- Contact and catalog values are inherited, not independently confirmed. Product and gift prices/descriptions need owner verification before public use. No actual booking, payment, stock or official receipt exists.
- User-entered booking notes are free text and persisted; a notice asks users not to include health information, but cannot technically prevent it. Review privacy before real customer use.
