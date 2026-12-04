# Website ADHD Reader

Editable source for the demo at `/demos/adhd-reader/`. This fork changes the website only; it does not publish an update to the original Chrome or Zotero apps. Upstream provenance is recorded in `../demos/adhd-reader/SOURCE.md`.

From the website repository root:

```sh
npm ci --prefix reader-src
npm test --prefix reader-src
node reader-src/build.mjs
```

Commit the generated files in `demos/adhd-reader/assets/` with their sources. If changing the app asset version, update both `demos/adhd-reader/index.html` and `js/resource-warmup.js`, then run the homepage's `npm run build`.

## Sample startup

The exact bundled OpenVLA URL loads through PDF.js range requests. The requested page's metadata, prepared bitmap and text geometry load together. Remaining page proxies load when needed. The fixed sample contains 37 unrotated Letter pages and no editable native annotations. `tests/sample-source.test.mjs` verifies these assumptions against the unchanged PDF, including its SHA-256 fingerprint. A replacement paper requires updating those invariants and regenerating prepared assets.

The sample's source URL and reading/annotation state are persisted without waiting for the original file. PDF export downloads the remaining bytes on demand. Imported PDFs keep their normal validation and storage behavior.

## Performance verification

Under the same local 650 KB/s PDF transfer limit, the previous reader showed its page at about 25.9 s and became interactive at 26.6 s. A fresh visit with range loading showed page 1 at 1.0 s and became interactive at 1.25 s. Initial PDF range data was approximately 0.2 MB instead of the full 13.2 MB. These measurements include app loading and initialization; homepage/detail transition timings are unchanged.

Browser checks also cover page 37 navigation, annotation persistence after reload, and annotated export with all 37 pages retained.
