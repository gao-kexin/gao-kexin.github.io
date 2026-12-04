(() => {
  'use strict';
  const panel = document.querySelector('.split-panel-left');
  const sheet = panel?.querySelector('.editorial-surface');
  if (!sheet) return;
  let anchor = null, frame = 0, resizing = false, finishTimer;
  const candidates = [...sheet.querySelectorAll('.page > section h2, .page > section h3, .page > section p, .portrait-signature')];

  function remember() {
    if (resizing) return;
    if (panel.scrollTop < 1) { anchor = null; return; }
    const line = panel.getBoundingClientRect().top + 24;
    const element = candidates.find(node => {
      const rect = node.getBoundingClientRect();
      return rect.height > 0 && rect.bottom > line && rect.top < line + panel.clientHeight;
    });
    anchor = element ? { element, top: element.getBoundingClientRect().top } : null;
  }
  function restore() {
    frame = 0;
    if (!resizing) return;
    if (anchor) {
      const delta = anchor.element.getBoundingClientRect().top - anchor.top;
      if (Math.abs(delta) > .5) panel.scrollBy({ top: delta, behavior: 'instant' });
    } else panel.scrollTo({ top: 0, behavior: 'instant' });
  }
  function scheduleRestore() {
    if (resizing && !frame) frame = requestAnimationFrame(restore);
  }
  window.addEventListener('resize', () => {
    resizing = true;
    clearTimeout(finishTimer);
    scheduleRestore();
    finishTimer = setTimeout(() => { restore(); resizing = false; remember(); }, 180);
  }, { passive: true });
  new ResizeObserver(scheduleRestore).observe(sheet);
  panel.addEventListener('scroll', remember, { passive: true });
  for (const type of ['wheel', 'touchstart', 'pointerdown', 'keydown']) {
    panel.addEventListener(type, () => { resizing = false; clearTimeout(finishTimer); }, { passive: true });
  }
  document.fonts.ready.then(remember);
})();
