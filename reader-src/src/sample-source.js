export const OPENVLA_ID = '353c37df34458f12f969b14dfd8b77175b727b9cddea7bb891759beddeefe1be';

export function isBundledSampleURL(value, base = globalThis.location?.href) {
  if (!value || !base) return false;
  try { return new URL(value, base).href === new URL('./openvla.pdf', base).href; }
  catch { return false; }
}

export function sampleRangeOptions(url) {
  // Disable full-response streaming and speculative range fetching. PDF.js asks
  // for the cross-reference table and the objects needed by the requested page.
  return { url, disableStream: true, disableAutoFetch: true, rangeChunkSize: 65536 };
}

export async function initialPages(doc, initialIndex, sample) {
  if (sample) {
    const index = Math.max(0, Math.min(doc.numPages - 1, Math.trunc(initialIndex) || 0));
    const page = await doc.getPage(index + 1);
    const viewport = page.getViewport({ scale: 1 });
    // The pinned sample has 37 identical Letter page boxes (checked at build/test).
    if (doc.numPages === 37 && viewport.width === 612 && viewport.height === 792 && viewport.rotation === 0) {
      return Array.from({ length: doc.numPages }, (_, i) => ({ page: i === index ? page : null, base: viewport }));
    }
  }
  const pages = [];
  for (let start = 0; start < doc.numPages; start += 8) {
    const batch = await Promise.all(Array.from({ length: Math.min(8, doc.numPages - start) }, (_, i) => doc.getPage(start + i + 1)));
    pages.push(...batch.map(page => ({ page, base: page.getViewport({ scale: 1 }) })));
  }
  return pages;
}
