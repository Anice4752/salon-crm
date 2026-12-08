# MY88 local web fonts

- IBM Plex Sans Thai 400, 500, 600, 700 (Thai subset), copyright IBM Corp.; SIL Open Font License 1.1: `OFL-ibmplexsansthai.txt`.
- Manrope variable 400–700 (Latin and Latin Extended subsets), copyright The Manrope Project Authors; SIL Open Font License 1.1: `OFL-manrope.txt`.
- Cormorant Garamond variable 400–700 (Latin and Latin Extended subsets) and italic 400 (Latin), copyright The Cormorant Project Authors; SIL Open Font License 1.1: `OFL-cormorantgaramond.txt`.

WOFF2 subset files downloaded from Google Fonts (`fonts.gstatic.com`); CSS metadata from `fonts.googleapis.com/css2`, and license texts from the Google Fonts repository `https://github.com/google/fonts/tree/main/ofl/`. These files are served locally at runtime. `typography.css` defines their weights, character coverage and `font-display: swap`. The Thai subset is used for Thai glyphs; Latin UI and numbers use Manrope, with Cormorant reserved for editorial display. Sans/serif generic fallbacks exist only if a local asset cannot be loaded or lacks a glyph.
