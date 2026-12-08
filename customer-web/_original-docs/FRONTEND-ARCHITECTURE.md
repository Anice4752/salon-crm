# Frontend architecture

Static HTML, CSS and vanilla JavaScript; existing navigation, typography, fly-to-cart animation, assets and i18n remain in place. `functional-ui.css` adds styles for local interactions without replacing the design system. No server or database was added.

- `local-data.js`: versioned, local-only repositories for request drafts, selected services, product interests and a whitelisted profile.
- `local-auth.js`: replaceable, device-only single-account adapter using PBKDF2/SHA-256 and a random salt. This is not a secure authentication boundary; storage and session markers are controlled by the browser. No password recovery or cross-device account exists.
- `services.js`, `booking.html` and `booking-summary.html`: service selection, request preview, explicit local save and copy-to-LINE flow. No request is sent automatically.
- `account-local.js`: local profile editing and saved request management. `store-ui.js`: filters, search, product details and inquiry list. `gift-packages.js`: package selection and inquiry copy. `portfolio.js`: filters and native-dialog image view.

The old service catalog is unverified and is not used for active estimates; `MY88_VERIFIED_CATALOG` is the intended future verified source. Historic product and gift catalog content still needs owner validation. Browser storage is origin- and browser-specific and can be cleared by the user or browser. Never rely on it as the authoritative record.
