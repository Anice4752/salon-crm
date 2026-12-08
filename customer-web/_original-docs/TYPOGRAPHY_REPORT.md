# MY88 typography system

## Fonts and license

- IBM Plex Sans Thai: Thai subset, static 400 / 500 / 600 / 700.
- Manrope: Latin and Latin Extended variable subsets, 400–700.
- Cormorant Garamond: Latin and Latin Extended variable subsets, 400–700, plus Latin italic 400 for the existing editorial subtitle.

WOFF2 files and the three SIL Open Font License 1.1 texts are in `assets/fonts/`; source and attribution are in `assets/fonts/README.md`. Files were obtained from Google Fonts and its official font repository, then hosted in this project. Browser runtime does not request Google Fonts CSS or fonts. Total WOFF2 assets are 181,996 bytes; actual transfer is demand-driven by the browser and requested glyphs/weights.

## Implementation

`typography.css` defines local `@font-face` rules, character ranges, `font-display: swap`, tokens and shared type rules. Manrope is first in the UI stack, followed by the Thai subset of IBM Plex Sans Thai; editorial display uses Cormorant followed by IBM Plex Sans Thai and Manrope. Generic fallback is deliberately retained for missing assets or unsupported glyphs. No `local()` font sources are used. Existing Georgia and Inter rules in `styles.css`, `luxury.css` and the inline account styles were changed to use shared tokens; editorial selectors are explicitly scoped to the display font. Thai letter spacing and line height were adjusted for readability. All 17 HTML pages load the shared typography stylesheet; only the homepage preloads Manrope Latin and IBM Plex Sans Thai 400. Cache-busting stylesheet query versions were updated; actual long-lived cache headers must be configured by the eventual host.

## Verification

- In-app browser: computed body stack `Manrope, IBM Plex Sans Thai, sans-serif`; homepage hero stack `Cormorant Garamond, IBM Plex Sans Thai, Manrope, serif`. `document.fonts.check` reported the three families loaded for sampled Thai/Latin text.
- Local HTTP server returned 200 for the active WOFF2 files; subsequent requests returned 304. No external Google Fonts references remain in HTML/CSS. Full waterfall, performance timing and cumulative layout shift were not measured.
- All 17 pages were checked at 320, 375, 390, 430, 768, 1024 and 1440 px with no document-level horizontal overflow or clipped button/input/select detected by the DOM checks. The homepage was visually inspected at mobile width; this does not prove every glyph, line, card or responsive state is visually flawless.
- Sampled service search, selection to booking, store filter, gift package selection and language switch worked; no console errors were observed in those interactions.
- Cross-device consistency on physical macOS Safari, Windows, iOS, iPadOS and Android browsers, screen readers, font fallback on network failure, full visual regression and quantitative CLS/performance testing remain unverified. Font rendering can differ by browser and OS.
