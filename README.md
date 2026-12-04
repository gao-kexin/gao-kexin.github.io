# GAO Kexin

Personal website: https://gao-kexin.github.io/

Static HTML, CSS, and JavaScript. `index.html` is the homepage; the full-screen research map and interactive project demos are included in `maps/` and `demos/`.

GitHub Pages serves the root of the `main` branch. Changes to the published files are deployed automatically after pushing to `main`.

To preview locally, run `python -m http.server 8000` from this directory and open http://localhost:8000/.

The introduction portrait uses a prepared transparent image. Its small AVIF is embedded in the homepage so it paints without another image request; WebP provides a fallback. The full-size original is retained for editing. To regenerate both image formats and the embedded copy, run `node tools/prepare-portrait.cjs` with `sharp` available. The grid and circular border remain CSS.

The home reading sheet is capped at 1009 CSS pixels, matching the approved 2048px desktop layout. Smaller windows use their available width without rescaling type. `css/split.css` owns that cap and the fixed legacy design scale; `css/responsive-layout.css` reflows components with container queries. Keep these rules identical on first paint and after resizing. Below 1600px, details use a full-width panel; above it, both columns fit without resizing the home sheet. One persistent home scroller preserves position when details open or close, and `js/responsive-layout.js` anchors the current passage during window resizing.

## Published assets

Run `npm ci` once, then `npm run build` after editing homepage CSS/JavaScript or the Mindmap demo. It keeps sources editable and publishes minified bundles with content-based version URLs; source ordering and transition timings are unchanged. GitHub Pages serves the committed output, so no server-side build is required. `npm test` checks the default-map migration and published asset references.

The masthead WOFF2 contains the fixed name's glyphs; other WOFF2 files retain their complete original character sets. `python tools/prepare-web-fonts.py` regenerates them with FontTools and Brotli installed. `npm run images` prepares small, lossless WebP display assets from retained originals; the arrow and demo icons are sized for their actual display resolution.

`js/resource-warmup.js` fetches lightweight demo assets when Projects approaches the viewport and warms the sample's first page image and reading geometry on hover/focus. It respects Save-Data and does not start hidden apps. Requested demos load eagerly while the existing detail transition runs. The reader fetches the bundled PDF by HTTP range and initializes only the requested page. Its original 37-page PDF remains unchanged; a full download is needed only for annotated export. See `reader-src/README.md` for the reader's separate build and verification steps.

Mindmap starts with four blank boxes and one single-line GAE equation. It draws before font loading completes, preloads only the three math faces needed by the example, and refreshes text measurements on font completion. Exact untouched older examples migrate to the new seed; visitor edits and history are retained.
