# Service history handoff

## Source and identity mapping

Reviewed `dashboard-customer.html`, `dashboard-customer-list.html`, `customer-records.js`, `customer-profile.js`, `customer-list.js`, `shared-data.js`, and the relevant dashboard markup/styles in a separate dashboard project. The static profile is `CUS-0148`, represented as `sample` by `SalonData.customer('sample')`; it contains three original history rows and an overview of 3 visits, ฿4,110, 41 points and Gold. The separately listed records are `list-1` to `list-5`. There is no source-backed mapping between any of those entries and the static profile.

The dashboard's `customer-profile.js` extracts the same static `sampleRows` before choosing a `list-*` profile and then renders those rows for that profile. Therefore it is unsafe to assume that the rows belong to every listed customer; do not reuse that behavior. Dashboard edits may be in another origin's localStorage (`my88-customer-CUS-0148-v1` or `my88-customer-list-*-v1`) and were not read or migrated. The fixture reflects the original files, not unverified browser edits.

`service-history-data.js` contains only the 3 customer-visible mock records, stripped of customer name/contact, health, chemical formula, internal inventory data and photos. The first bill's ฿3,450 − ฿240 − ฿500 = ฿2,710 is directly from the dashboard. Times, subtotals, discounts and product details not present for other records are omitted. Categories are presentation filters inferred from the service labels, not database categories. The UI labels the preview and bill as non-transactional. It is never linked to the local profile or selected automatically in ordinary account mode. `?historyPreview=1` explicitly selects the anonymized preview when returning from its bill.

## Interface

`MY88ServiceHistory.getHistory(mode)` resolves `{customerId, membershipTier, loyaltyPoints, records}`. `mode: 'preview'` gives a cloned anonymized fixture only for the designated local test account `ux-demo@my88.invalid` on localhost/127.0.0.1; ordinary accounts and public hosts receive empty records. This client-side gate is not authentication or authorization. `getPreviewRecord(id)` returns a fixture record only under the same local test-account gate. No real customer identifier is supplied by the current local-only login. All ordinary accounts therefore show an empty state until a secure service exists. The account page's session marker is **not authentication or authorization** and must never be trusted by an API.

A history record currently has `id`, `customerId`, `date`, optional `time`, `service`, `services[]`, `category`, `stylist`, `appointmentId`, `receiptId`, optional `subtotal`, `discounts[]`, `voucher`, `totalPaid`, `paymentMethod`, optional `products[]` and optional customer-safe `result`. Overview visit count, total and latest date are computed from the returned records; in a paginated API return aggregate totals separately and identify whether they are filtered or lifetime. Do not infer a payment or completion from a booking draft.

## Future API and access requirements

- Use a server-validated session, e.g. `GET /me/service-history?from=&to=&category=&search=&sort=&cursor=`, and determine customer ID server-side. Return only that identity's authorized, completed records and separately scoped aggregate/loyalty values.
- `GET /me/service-history/{id}` and `GET /me/receipts/{id}` must check ownership on every request, including related appointment, bill, voucher and image references. Never rely on a supplied customer ID, phone/name matching, browser storage or this fixture as authorization.
- Keep appointments, requests, completed service records and receipts distinct; link using backend-issued stable IDs and authoritative statuses. A real bill or receipt must come from a verified transaction response, not the preview URL.
- Return only customer-safe fields. Keep staff notes, formulas, medical/allergy records and internal inventory fields out of the customer DTO. Serve authorized images through access-controlled URLs only after checking consent; no preview photos are included.
- Add explicit loading, empty, error and retry handling to the API adapter; preserve the existing UI contract or map backend response DTOs into it. Do not import the whole admin data file into the customer site.
