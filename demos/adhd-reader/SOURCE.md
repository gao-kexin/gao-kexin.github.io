# ADHD Reader

Original repository: https://github.com/julyseaweed/adhd-reader-chrome
Commit: 297fb002c8197352ec53afba3a9b6e1f1d1c1538 (v0.1.21)

The app bundle is built from the upstream source with portfolio performance fixes and English interface copy retained in the local portfolio `reader-src/`. Reader controls, reading order, text-selection geometry, annotations, dictionary and PDF.js assets follow the original app. The portfolio opens the bundled paper through the original `url` query parameter.

Performance changes: keep the page bitmap, selectable text, and annotations in one fixed coordinate system. Zoom transforms that page in the next frame without rerasterizing or blocking line navigation. Page navigation moves to the target as soon as requested; a page image can appear before its selectable text is attached.

The bundled paper has pre-rendered page images and compressed reading geometry in `openvla-pages/`. The exact bundled URL uses HTTP range requests and a pinned fingerprint, so the reader can initialize only the requested page instead of downloading and parsing the whole PDF first. Local copies with the same fingerprint also reuse the prepared assets. Tests verify the original file's hash, page geometry, and annotation types. The sample's existing annotations are links, so it skips the editable-annotation scan that would otherwise fetch unrelated PDF objects.

Sample drafts store the source URL and annotation metadata without requiring the entire original in IndexedDB. Export fetches the remaining original bytes on demand and preserves all 37 pages. Other PDFs retain the regular PDF.js and export-validation pipeline. Build with `node reader-src/build.mjs` after installing dependencies in `reader-src/`.

Sample paper: Moo Jin Kim et al., *OpenVLA: An Open-Source Vision-Language-Action Model* (2024), https://arxiv.org/abs/2406.09246v3. Original unmodified PDF from https://arxiv.org/pdf/2406.09246v3, distributed under https://creativecommons.org/licenses/by/4.0/. The project cover is a screenshot of the reader displaying this paper.

The website demo uses English for controls, tooltips, accessibility labels, dialogs, loading states, and error messages. Its existing Chinese dictionary and translation results remain document content. These interface changes apply only to the portfolio demo, not to the original Chrome or Zotero apps.
