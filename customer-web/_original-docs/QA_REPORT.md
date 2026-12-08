# QA report — 22 November 2026

Environment: local static server, in-app browser. Automated DOM checks measured document width; they are not a substitute for visual/device testing.

| Test | Result |
| --- | --- |
| JavaScript syntax: all external scripts and extracted inline scripts (`node --check`) | Pass |
| Local HTML `src`/`href` file references and duplicate IDs | Pass; all referenced local files exist and no duplicate IDs detected by the parser |
| Responsive overflow, 320 / 375 / 390 / 430 px | Pass for all 17 pages reached in the automated sweep; page navigation timed out during the later 768 px sweep |
| Responsive overflow, 768 / 1024 / 1440 px | Pass for index, services, booking, summary, register, account, store, gift voucher and portfolio |
| Two-service booking | Pass: cut + color showed ฿1,850 and 240 minutes, with unconfirmed status on summary |
| Return from summary, change draft name, return to services and continue | Pass: name, date, time and two selections restored |
| One-service preview | Pass: cut showed starting ฿350 and 60 minutes |
| Thai/English switch | Partial: booking and new dynamic estimate verified; full-site translation coverage not verified |
| Browser console | No errors observed during sampled booking/service interactions; not an exhaustive per-page console audit |
| Menu, search, keyboard navigation, registration, account, copy to clipboard, gift, receipt, gallery and all individual links | Not exhaustively exercised in this round |
| HTML standards validation | Not run; basic local references and duplicate IDs checked only |
| Screenshots, physical mobile devices and cross-browser testing | Not completed; visual regression remains required |

The browser's image check included lazy-loaded images that had not entered the viewport, so it does not establish broken images. File existence was checked separately. The browser also requested an unspecified `/favicon.ico`, which returned 404; adding a verified brand favicon remains open. The site must still be tested with real loaded images, keyboard/screen readers and actual mobile browsers before sign-off.
