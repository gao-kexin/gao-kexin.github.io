# Mindmap editor core

Source repository: [julyseaweed/Mindmap](https://github.com/julyseaweed/Mindmap)

Pinned commit: [`b05f0a87349ea201d4d0c7fa351553943eeb984a`](https://github.com/julyseaweed/Mindmap/commit/b05f0a87349ea201d4d0c7fa351553943eeb984a)

Updated on: 2026-12-04

These files are copied verbatim from that commit:

| Local file | Upstream path | Purpose |
| --- | --- | --- |
| `core.mjs` | `src/core.mjs` | Document operations, validation, visible tree and layout |
| `text-wrap.mjs` | `src/text-wrap.mjs` | Shared English, Chinese and grapheme-aware text wrapping |
| `tree-connectors.mjs` | `src/tree-connectors.mjs` | Tree branch geometry |
| `node-drag.mjs` | `src/node-drag.mjs` | Branch drop targets and sibling reordering |
| `math-text.mjs` | `src/math-text.mjs` | Source-preserving LaTeX delimiters |
| `formatted-text.css` | `src/formatted-text.css` | Shared formula typography |

The portfolio demo imports these modules so its document behavior follows the desktop app. Browser controls, view state and the embedded presentation belong in the demo adapter outside this directory.

The embedded UI follows the corresponding controls in `src/App.tsx`. Preserve its restrained presentation: no added node counter, promotional document title, reset control or persistent shortcut footer. Document titles come from the map; node editing and deletion belong under the original “More” control.

## Updating

1. Select and record a specific upstream commit.
2. Replace the modules from that commit together, including any new relative imports they require. Keep the upstream algorithms unchanged.
3. Review upstream `src/App.tsx` for corresponding input, editing, history and camera behavior; copying the core alone does not synchronize UI event handling.
4. Run `node --test tests/mindmap-core-parity.test.mjs` from the site checkout, then verify editing, selection, collapse, drag/drop and view preservation in the embedded demo.
5. Update this source record and the demo's asset cache versions before publishing.

## Formula renderer

`formatted-text.mjs` is `src/formatted-text.ts` from the pinned commit with TypeScript types removed and its KaTeX import redirected to the bundled browser module. The website adapter paints immediately, loads only the font faces used by the visible formulas, and invalidates measurement caches when those fonts arrive. It does not wait for every KaTeX font before drawing. The generated stylesheet uses `font-display: swap`. Rendering, measurement, caching, raw-source editing and literal fallback otherwise follow the desktop implementation.

KaTeX 0.19.1, its fonts, and its MIT license are bundled in `../katex/`; the demo does not request a third-party CDN.

The initial map has four empty nodes and one single-line Generalized Advantage Estimation formula, from Schulman et al., [Equation 16](https://arxiv.org/html/1506.02438v6#S3). `../../mindmap-seed.mjs` defines the example and identifies exact earlier defaults. Only untouched earlier seed maps are refreshed; user edits and undo history are preserved.

## Column-width interaction parity

`../../node-resize.mjs` adapts the pinned `src/NodeResizeHandle.tsx` to the buildless browser UI. The selected node’s right-edge handle changes the whole depth column, scales pointer movement with canvas zoom, supports 10 px arrow-key steps (50 px with Shift), and cancels on Escape, pointer cancellation, or focus loss. A completed drag is one undo step; `columnWidths` is retained in history, session restoration, and subsequent node operations. Handle styles follow `src/node-media.css`.

The embedded demo omits the added version label and long shortcut paragraph. Its default math node contains the equation itself.
