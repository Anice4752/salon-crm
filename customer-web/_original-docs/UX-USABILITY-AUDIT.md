# MY88 SALON — Usability audit and retest

Date: 25 November 2026. This is a **single evaluator's simulated walkthrough**, not research with real customers and not a measurement of customer satisfaction or completion rate. The persona is an adult familiar with ordinary mobile and desktop browsing; no ability is inferred from age. Scenarios used synthetic contact information on isolated localhost origins. No message, call, booking or payment was sent to the business.

## A. First impression

**Observed:** The home hero says “Hair Salon” and names the salon; a Thai booking CTA and telephone/LINE links are present. Service categories appear further down. The live Netlify site uses English navigation labels while the current local build shows Thai labels. On an immediately captured local screenshot, the hero copy and CTA were initially invisible while the entry animation played; after it completed they appeared. After the change, they were visible in the immediate capture. The live site is an older build: its BOOK NOW takes the visitor through Services, while the local build opens Booking directly.

**Inference, not a user finding:** An initially blank hero and English-only navigation may delay a first-time Thai reader; a real-user study is needed to establish whether and how often that happens.

## B. Task completion

“Complete” below means only that the indicated interface steps worked during this walkthrough, not that a real business transaction occurred.

| Scenario | Before: observed result | Issue | Change | After: observed result |
| --- | --- | --- | --- | --- |
| A Booking | Local home → booking → select combined wash/cut → summary → local save worked. | Button said “ยืนยันการจอง” before the page explained local-only storage; no standalone wash service was found. | Renamed action and made unsent status visible before saving. | Repeated local flow; local save explicitly says the shop has not received it. A wash-only option and real submission remain unverified. |
| B Price | Search “ทำสี” returned one service; price and duration said ask the salon. | No verified starting price for a decision. | No price invented. | Search and “สอบถามร้าน” still work; salon data needed. |
| C Add/remove | Starting with wash/cut, added treatment, opened cart and removed it; count changed 1 → 2 → 1. | Cart is a separate step; no verified total. | Preserved the cart and existing feedback. | Repeated add, open, remove and continue to Booking; selected count persisted. |
| D Edit | 11:00 → edit → 14:00 → summary retained the service and contact. | Local save does not tell the salon about the edit. | Clarified the local-only action and next contact step. | Repeated edit and local save; summary showed 14:00. |
| E Cancel | Modal and local-cancel result explained that the salon was not notified. | A salon-confirmed appointment cannot be cancelled here. | Preserved explicit local-only warning. | Repeated local cancel; status remained local. Other-record preservation covered by repository tests, not a live appointment. |
| F Register | Required-field error, synthetic local registration and login worked. The first step presented many optional fields; health inputs were not saved. | Unnecessary scanning and possible misunderstanding that health answers reach the salon. | Grouped optional fields, collapsed health controls with explicit skip/non-storage copy, renamed final action, added login-page feedback. | Repeated empty-form error, registration and login. Optional group was collapsed; health step said it could be skipped. Wrong password showed an error. |
| G History | Normal local account showed an empty state but also offered a demo toggle; demo was not opened in the first-round ordinary account. | Sample data was accessible in the ordinary account despite being labelled. | Restricted fixture and receipt to the reserved local test account. | Ordinary account showed empty and no demo button, even with the preview query. A separate designated test account opened sample details and the demo bill, then returned to Account. |
| H Store | Filter, product detail and interest list worked; LINE requires copying/pasting and sending manually. | Numeric catalog values require verification; interest is not an order. | Added clearer reference-price wording. | Opened detail, added interest and saw manual-send notice. No order/message was sent. |
| I Gift | Selected a package and saw an inquiry text and contact link. | Voucher/package terms and prices need confirmation, and there is no checkout. | Marked displayed amounts as reference prices and asked for current terms. | Repeated selection and confirmed the reference-price notice; no purchase/message sent. |
| J Contact | Telephone, LINE, opening times and map link were visible. LINE link opened an Add LINE friend page. | Ownership of the LINE account, telephone answer and current opening hours could not be independently verified. | No business details invented. | Source scan found the same displayed telephone/LINE targets where present. No call or message was placed. |

## C. Issues by severity

- **Critical:** No data loss or false confirmed transaction was observed in the exercised paths. This does not establish the absence of other defects.
- **High, reduced:** “ยืนยันการจอง” could imply a booking had been sent; the button and preceding explanation now state local saving. This is still not an online booking system.
- **High, reduced:** The ordinary account exposed an opt-in sample-history UI. The anonymized fixture is now enabled only for the reserved test identity on a local host; the gate is a display/test safeguard, not security.
- **High, unresolved:** Local login and storage are not secure account authentication; guest records are not linked to a member account. Booking/availability and cancellation are not transmitted to the salon.
- **Medium, reduced:** Registration asked the reader to inspect optional details and health fields even though health data is not sent. Optional sections are grouped and the health step says it can be skipped.
- **Medium, unresolved:** No verified wash-only listing, prices, stock, voucher terms or service availability were supplied. Restored product/gift catalog values must be checked with the owner before real use.
- **Low, reduced:** Hero text was absent in the immediate captured frame due to the animation; its copy now renders without that entry animation.

## D. Changes

`booking-summary.html` and `booking-confirmation.js` clarify local save and the next contact step; `register.html`, `login.html` and `ux-usability.css` group optional content and show feedback; `index.html` loads the hero override; `service-history-data.js`, `service-history.js`, `account.html` and `receipt.html` limit the sample history to the designated local test account; `store.html`, `gift-voucher.html` and `gift-packages.html` clarify reference pricing. Automated coverage is in `tests/service-history.test.cjs`.

## E. Before / after interaction comparison

Counts are the evaluator's exercised route, not average user timings, and omit text-entry keystrokes: local booking used 4 actions in both rounds (open booking, select a service, review, save); edit used 3 (edit, choose a time, review); local cancellation used 2 (open confirmation, cancel). The change clarifies the action rather than claiming a click reduction. Registration retains 3 steps, but collapses optional fields. The live Netlify booking path still includes the older Services step; local changes have not been deployed.

## F. Remaining issues and testing limits

1. Connect a real authenticated backend, ownership checks, booking submission, availability and cancellation acknowledgement before serving real customers. Local profile/session and the demo gate are not security boundaries.
2. Obtain verified service prices, current product/voucher offerings and terms, real staff details, consented portfolio images, contact details and business hours from the owner. The displayed restored mock catalogs must not be treated as confirmed business facts.
3. The free-text booking note can contain sensitive information despite its warning; privacy-reviewed handling and retention are needed.
4. Verify the actual LINE account identity with the owner. The inspected link resolved to LINE's Add friend page; no message was sent. Telephone and Maps ownership were not independently verified.
5. Width checks after changes covered 7 local pages at 1440, 1280, 768, 390 and 375 CSS pixels; document width equalled viewport and no console error was observed in those page loads. This is not a complete visual/accessibility audit at every state, a screen-reader test, a physical iPhone/Android test, or a measured timing study. A representative booking flow was also exercised at 390 px.
6. Product and voucher actions only prepare inquiries. They do not reserve stock, purchase or pay. No real user participated in this audit.

## G. Assessment

The tested local interface now gives a clearer explanation before and after local saving, keeps ordinary accounts separate from mock history and reduces optional-form clutter. It remains a frontend prototype for booking and membership; it cannot yet provide the online confirmation or verified prices a real customer may expect. Conduct moderated tests with actual participants after the business information and backend are available.
