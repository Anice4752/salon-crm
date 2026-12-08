> Update: About, Gift Voucher and Store mock content was restored afterward. See `CONTENT_RESTORE_REPORT.md`; the earlier statements about those pages are historical.

# MY88 SALON — content and frontend handoff

## Implemented

- Preserved the existing 17 routes and shared navigation. Unverified fictional staff profiles, reviews, ratings, portfolio examples, product listings, package prices, service prices and durations are no longer presented to customers as facts.
- The store, gift, portfolio and old stylist URLs now lead to direct enquiry states. The LINE page opens the existing salon LINE contact instead of imitating a chat.
- Account, registration, login and receipt routes explain that their online functions are unavailable and offer contact. The old browser-only simulated login/registration and fabricated receipt were removed from the customer experience; no existing stored keys are deleted. These flows must not be treated as real authentication or receipts.
- The service search, category filter, multi-selection and booking request remain. Prices and durations are deliberately withheld pending verified data. The request is saved in the existing tab-local booking keys and is not transmitted until the customer copies it and sends it in LINE. It remains explicitly unconfirmed.
- Refined shared enquiry states, mobile sizing, hierarchy, bilingual copy and navigation. The skip link and reduced-motion handling remain. Removed unsupported privacy/terms labels that looked like links without destinations.
- `booking-catalog.js`, `gift-packages.js`, `registration-ui.js`, `portfolio.js` and legacy translation entries remain as development source but are not connected to the replaced customer pages. They contain old illustrative data and must not be connected to production UI without verification.

## Integration and business review still required

1. The owner must verify all existing business details, hours, service availability, address, phone, LINE URL, photographs and descriptive claims before launch. The repository alone does not prove their current accuracy or image rights.
2. Connect a verified service catalog, pricing, duration and availability API. Supply real loading, empty, error and success states based on API responses. Never use old browser estimates for pricing, transactions or confirmed availability.
3. Implement real authentication, registration, account/history and receipt retrieval before enabling those experiences. Agree on privacy, consent, retention and security with the backend team. This frontend does not create a booking or process payment.
4. Provide approved product and gift data, actual stylist profiles and rights-cleared portfolio content to restore their richer experiences. Existing `package` and `stylist` query keys are intentionally not presented as verified selections; callers must be updated when real data is available.
5. `my88SelectedServices`, `my88Booking`, `my88BookingDraft`, `my88Profile`, `my88Login` and language storage names are retained. New booking records retain legacy estimate fields as `null`; consumers must tolerate null and treat all browser values as untrusted.
6. Full accessibility, bilingual copy, live API states, multiple browsers, real-device and visual regression testing remain necessary. This is an integration-ready frontend iteration, not evidence that the business website is ready for public launch.

## QA performed

- All external JavaScript and inline scripts checked with `node --check`; local HTML file references, duplicate IDs, static internal pages and fragments checked with a parser.
- Browser DOM checks across all 17 routes at 320, 375, 390, 430, 768, 1024 and 1440 px: no document-level horizontal overflow detected. Browser-visible text scanned in Thai and English for demo/placeholder terms; none detected in the sampled default states.
- Tested selection of two services, booking form submission, unconfirmed summary and clipboard feedback. Tested one-service selection with keyboard, search including no-results/reset, mobile menu and search, empty booking summary and the language toggle. No console errors observed in sampled interactions.
- Responsive results are automated width checks plus a sampled mobile screenshot inspection, not comprehensive visual QA. External links and actual LINE delivery, real mobile browsers, full keyboard/screen-reader coverage, all control combinations and API states were not tested. Browser's automatic request for `/favicon.ico` returned 404; supply an approved favicon before launch.
