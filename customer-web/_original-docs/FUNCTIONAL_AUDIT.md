# Functional audit before implementation — 25 November 2026

Source of truth is this static HTML/CSS/vanilla JS workspace. Netlify reference homepage was reachable in the in-app browser and has the same basic structure; it is a comparison only, not an authorized deployment target. No `.git` repository exists. A pre-change snapshot was made at `/tmp/my88-before-functional-20261125.zip` (temporary, not a permanent backup).

- P1: booking and selected services are stored in sessionStorage only; there is no persistent request history or explicit save-draft action. LINE opening does not transmit data. No notes field exists.
- P1: login is a local presentation state with no authentication; password and health fields are disabled. Account has no profile editing or local history. Never store passwords or health details or claim server authentication.
- P1: store has category filters but no search, interest list or prepared inquiry. Gift selection opens LINE without preparing an inquiry.
- P2: portfolio filtering works but has no enlarged image view. Receipt is a request summary and uses the current session booking; official payment/receipt API is absent.
- P2: archived service prices are explicitly unverified illustrative data. They must not be presented as verified salon pricing; preserve unknown-price behavior where appropriate.
- P2: all 17 routes are present; restored stylist and gallery content is illustrative. Existing local font and fly-to-cart behavior must remain. Full quality and cross-device checks are outstanding.
