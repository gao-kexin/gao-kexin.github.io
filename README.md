# GAO Kexin

Personal website: https://gao-kexin.github.io/

Static HTML, CSS, and JavaScript. `index.html` is the homepage; the full-screen research map and interactive project demos are included in `maps/` and `demos/`.

GitHub Pages serves the root of the `main` branch. Changes to the published files are deployed automatically after pushing to `main`.

To preview locally, run `python -m http.server 8000` from this directory and open http://localhost:8000/.

The introduction portrait uses a prepared transparent image. Its small AVIF is embedded in the homepage so it paints without another image request; WebP provides a fallback. The full-size original is retained for editing. To regenerate both image formats and the embedded copy, run `node tools/prepare-portrait.cjs` with `sharp` available. The grid and circular border remain CSS.

The home reading sheet is capped at 1009 CSS pixels, matching the approved 2048px desktop layout. Smaller windows use their available width without rescaling type. `css/split.css` owns that cap and the fixed legacy design scale; `css/responsive-layout.css` reflows components with container queries. Keep these rules identical on first paint and after resizing. Below 1600px, details use a full-width panel; above it, both columns fit without resizing the home sheet. One persistent home scroller preserves position when details open or close, and `js/responsive-layout.js` anchors the current passage during window resizing.
