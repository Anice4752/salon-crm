# MY88 SALON — Tablet responsive review

## Findings and changes

- The home hero previously occupied the full 1,376 px viewport at 1032 × 1376. Its tablet height now scales with the viewport and is capped at 760 px; content can still increase its height. The image focal point and spacing were adjusted within the existing design system.
- The tablet search control was 36 px wide. Search and the booking control now have a minimum 44 px touch area. Service selection, cart clearing, history filters and applicable dialog close controls also receive tablet touch-target improvements.
- The existing compact navigation remains in use where space is limited. The service cart is hidden while that menu is open and returns after the menu closes.
- Existing two-column service, product and portfolio grids, the single-column booking layout at narrower tablet widths, and the gift package summary were inspected and retained where they already fit.
- Shared changes are in `luxury.css`; the HTML pages referencing it were updated to request its new version. Mobile and desktop layouts remain outside the tablet-specific rule. A separate coarse-pointer condition covers larger tablets without changing a desktop with a mouse.

## Verification

- Browser viewport emulation: 768 × 1024, 820 × 1180, 834 × 1194, 1032 × 1376, 1024 × 768, 1180 × 820, 1194 × 834, 1376 × 1032, plus 393 × 852 and 1440 × 900. No horizontal overflow was measured on the home page.
- At 768 × 1024, 1032 × 1376 and 1194 × 834, checked horizontal overflow across the homepage, about, services, booking, booking summary, store, gift voucher, gift packages, portfolio, login, register, receipt, LINE and stylist pages. Account redirected to login without an authenticated session and was not visually audited as a signed-in user.
- In an isolated local test origin, selected two services, opened the cart and menu, closed the menu with Escape, carried the selection into booking, edited the booking, saved a local request and cancelled it. The request remains local and was not sent to the salon.
- Opened and closed product and portfolio dialogs; measured their close controls at least 44 × 44 px. No console errors were observed in the browser checks.
- `node --test tests/*.test.cjs`: 13 tests passed, including local account, cart and service-history data tests.
- Before and after screenshots were visually compared in the browser; screenshots were not saved as files.

## Remaining checks

- Viewport emulation does not reproduce a physical iPad's touch hardware, Safari, virtual keyboard or safe-area behavior. Check these on actual devices before release.
- Signed-in account and service-history interactions were not manually exercised during this tablet pass. Account and service-history automated data tests passed, but they do not replace visual testing with a signed-in test account.
- Booking confirmation is a local device request, not a server-confirmed appointment; backend integration remains separate.
