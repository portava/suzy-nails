# Suzy Nails & Foot Massage website

Website for Suzy Nails & Foot Massage, 109 Trần Phú, Đà Nẵng.
Pages: English (`index.html`), Korean (`ko/`), Chinese (`zh/`), Japanese (`ja/`), Vietnamese (`vi/`). The old `ko.html`, `zh.html`, `ja.html` and `vi.html` only forward to the new addresses.

- Edit text, photos and layout in `src/template.html`, then run `node src/build.js` (needs Playwright) to rebuild the five pages, the text menus and `sitemap.xml`.
- Business name, address and phone for the schema are at `NAP` in `src/build.js`. They follow the Google Maps listing.
- Every push to `main` publishes the site with GitHub Pages (`.github/workflows/pages.yml`).
