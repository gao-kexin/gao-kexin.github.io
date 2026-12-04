# GAO Kexin

Personal website: https://gao-kexin.github.io/

Static HTML, CSS, and JavaScript. `index.html` is the homepage; the full-screen research map and interactive project demos are included in `maps/` and `demos/`.

GitHub Pages serves the root of the `main` branch. Changes to the published files are deployed automatically after pushing to `main`.

To preview locally, run `python -m http.server 8000` from this directory and open http://localhost:8000/.

The introduction portrait uses a prepared transparent image. Its small AVIF is embedded in the homepage so it paints without another image request; WebP provides a fallback. The full-size original is retained for editing. To regenerate both image formats and the embedded copy, run `node tools/prepare-portrait.cjs` with `sharp` available. The grid and circular border remain CSS.
