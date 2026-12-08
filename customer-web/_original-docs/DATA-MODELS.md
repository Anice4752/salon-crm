# Local data models

All repositories use `{version: 1, value: ...}`; invalid JSON and unsupported versions are rejected rather than silently overwritten. No migration of future versions is implemented yet.

- `my88.local.bookings`: array of draft request records with `recordId`, `status: draft`, `updatedAt`, contact fields, selected service keys/names, stylist, requested date/time, optional note, package fields and optional estimate fields. Saving the same ID updates it; max 100. A draft is not a booking.
- `my88.local.selections`: unique array of service keys.
- `my88.local.interests`: unique array of restored product IDs; not an order or inventory reservation.
- `my88.local.profile`: whitelisted identity/contact and selected optional profile fields. Allergy and health fields are excluded.
- `my88.local.auth`: versioned email, random salt and PBKDF2 verifier; never plaintext password. This data is not strong account security and must not be reused as a production authentication scheme.
- Existing `my88Booking`, `my88BookingDraft`, `my88SelectedServices`, `my88Profile`, `my88Login` remain session-scoped compatibility keys.

Free-text booking notes are stored with the request and cannot be reliably classified by code: the form explicitly asks users not to enter health or other sensitive information. The separate registration health controls are transient and never copied to storage or submitted. Before public use, replace free-text handling with a privacy-reviewed server workflow and enforce retention/deletion policies.

## Local booking requests

The existing `my88.local.bookings` repository also stores `pending_confirmation` and `cancelled_locally` requests. `recordId` and `referenceCode` are local identifiers only; `ownerId` is the existing local session's phone identifier, not proof of ownership. Confirming an existing request updates the same record; cancelled records cannot be reactivated. The account view filters requests by the current local session identifier. Guest requests remain unlinked. No record claims salon receipt, confirmed availability, payment or completed service. `draft` records remain supported for previously saved data.
