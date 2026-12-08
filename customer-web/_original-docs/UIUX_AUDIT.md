# MY88 SALON — UI/UX audit, round 2

Scope: existing 17 static HTML pages, shared CSS and JavaScript. No backend or database changes. The existing visual system already contained substantial v1 work; this round preserves it.

## Findings and changes

| Priority | Finding and impact | Action in this round |
| --- | --- | --- |
| P0 | Booking edits could be lost when a customer returned to services before submitting. | Save a tab-local draft as fields change; restore it when returning, while retaining the existing `my88Booking` and `my88SelectedServices` contracts and service query parameters. |
| P1 | Opening the summary without a booking displayed empty rows and an apparently actionable next step. | Added an explicit empty state with a route back to services. A populated summary still describes a request requiring LINE confirmation. |
| P1 | Keyboard users had to traverse the common header on every page; booking's service group lacked a programmatic group label. | Added a translated skip link and labelled the booking service group; retained existing menu/search Escape and focus handling. |
| P1 | Demo registration required nickname, birth date and LINE ID although they are not necessary to try the interface. | Made these fields optional; validate a partially entered birth date and keep the existing profile fields and demo consent. |
| P2 | Small profile and estimate text, small controls and condensed progress steps reduced readability on mobile. | Shared typography, minimum form/control height, mobile step scrolling, safe-area placement, focus, reduced-motion and Thai system font fallbacks refined in `luxury.css`. |
| P2 | New and dynamic booking copy needed clear translations and approximate-duration wording. | Extended existing i18n dictionary and dynamic rules; removed the unsupported “not more than” duration assertion. |
| P2 | Home, about, services, store, gift pages, portfolio, stylist pages, account, receipt and LINE demo use existing shared components and navigation. | Shared changes apply across pages; existing catalog, illustrative data, routes and LINE handoff retained. |

## Remaining work

- Full page-by-page editorial and accessibility review, visual before/after screenshots, complete interaction regression and browser/device testing remain outstanding; see `QA_REPORT.md`. Existing CSS contains several historical override layers and has not been fully consolidated.
- English coverage is dictionary-based and may miss dynamic or previously untranslated content; review all pages with a bilingual reviewer. Some old account/gift copy remains overly elaborate and package descriptions should be reconciled with the salon's verified offerings.
- Live loading/error/success states cannot be verified without an agreed API contract. Catalog prices, duration and staff are illustrative. Integrators should implement states alongside real API integration; do not interpret preview as booking or payment.
- `sessionStorage.my88BookingDraft` is a new temporary tab-local draft; clear or migrate it when the real workflow replaces it. `my88Booking`, `my88SelectedServices`, `my88Profile`, `my88Login`, and language storage remain in place. Never trust browser-side estimates for payment or availability.
- Repository has no `.git` directory, so no commit was created. No production deployment was made.
