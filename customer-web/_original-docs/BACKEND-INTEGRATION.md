# Backend integration handoff

1. Replace `MY88LocalAuth` with server authentication and session management. Add real account lifecycle, recovery, authorization and appropriate privacy/security review; the current verifier and session marker are only device-local flow support.
2. Replace `MY88Data` repository calls with authenticated APIs and defined migration/consent behavior. Do not blindly upload data already stored on a device.
3. Provide verified service catalog, price/duration, business hours, stylists and availability APIs. The current time choices are requests only and do not establish availability.
4. Add booking submission, idempotency, server confirmation and status APIs. Only show a confirmed booking after an authoritative response. LINE links merely open LINE; the customer must paste and send.
5. Provide verified products, voucher terms, inventory, checkout/payment and order APIs if required. Existing store and gift values come from restored illustrative content and must be validated with the owner.
6. Add server-side consent, privacy controls, data retention and secure handling of any health information. Current health form is transient and is not submitted.
7. Supply official receipt generation only after an actual transaction; the current page is a request summary.

The confirmation page currently persists requests and local cancellation only. Neither operation transmits a request or cancellation to the salon; local `ownerId` is not trustworthy authorization. Replace these operations with an authenticated API that enforces ownership and server-side idempotency; clearly distinguish pending submission, server receipt, confirmed appointment and cancellation acknowledged by the salon.
