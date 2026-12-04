(() => {
  'use strict';
  // Warm cached resources, not hidden running apps. Never compete with first paint.
  if (navigator.connection?.saveData) return;
  const prefetched = new Set();
  function prefetch(url) {
    const href = new URL(url, location.href).href;
    if (prefetched.has(href)) return;
    prefetched.add(href);
    const link = document.createElement('link');
    link.rel = 'prefetch'; link.href = href; link.fetchPriority = 'low';
    document.head.append(link);
  }
  const resources = {
    mindmap: ['./demos/mindmap.bundle.js?v=__MINDMAP_JS_VERSION__','./demos/mindmap.bundle.css?v=__MINDMAP_CSS_VERSION__','./demos/assets/mindmap-icon.webp'],
    adhd: ['./demos/adhd-reader/assets/app.js?v=range-open-1','./demos/adhd-reader/assets/app.css?v=english-ui-1','./demos/adhd-reader/vendor/pdf.worker.min.mjs'],
    todo: ['./demos/todo.html?v=fast-display-1','./demos/todo.js?v=short-feedback-3','./demos/todo.css?v=clear-compact-2'],
  };
  function warm(key, intent = false) {
    resources[key]?.forEach(prefetch);
    if (key === 'mindmap') ['Math-Italic','Main-Regular','Size2-Regular'].forEach(face=>prefetch(`./demos/vendor/katex/fonts/KaTeX_${face}.woff2`));
    if (key === 'adhd' && intent) {
      prefetch('./demos/adhd-reader/openvla-pages/1.webp');
      prefetch('./demos/adhd-reader/openvla-pages/1.data');
    }
  }
  const project = element => element.closest('.project-card')?.querySelector('[data-project-open]')?.dataset.projectOpen;
  const intent = event => {
    const key = project(event.target);
    if (key) warm(key, true);
    const map = event.target.closest('a[href*="maps/Research-Map-"]');
    if (map) prefetch(map.href);
  };
  document.addEventListener('pointerover', intent, {passive:true});
  document.addEventListener('focusin', intent);
  // Prepare lightweight demos as the visitor approaches Projects.
  // Preview only the first page on explicit interest; the original loads by range.
  const observer = new IntersectionObserver(entries => {
    for (const entry of entries) if (entry.isIntersecting) {
      const key = project(entry.target);
      if (key) warm(key);
      observer.unobserve(entry.target);
    }
  }, {root:document.querySelector('.split-panel-left'),rootMargin:'500px'});
  document.querySelectorAll('.project-card').forEach(card=>observer.observe(card));
})();
