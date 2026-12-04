import { extractReadingLayout, pdfjsLib } from './pdf-engine.js';
import { alignTextLayer } from './text-layer-layout.js';
import { textAdvancesForPage } from './text-advances.js';
import { createWordIndex } from './word-selection.js';
import { initialPages } from './sample-source.js';
export { OPENVLA_ID } from './sample-source.js';

const GAP = 16;
const cancelled = () => Object.assign(new Error('PDF page rendering was cancelled'), { name: 'AbortError' });
const isCancellation = error => ['AbortError', 'AbortException', 'RenderingCancelledException'].includes(error?.name);
const validScale = value => {
  if (!Number.isFinite(value) || value <= 0) throw new RangeError('Invalid PDF scale');
  return value;
};

/** Keeps the whole document's geometry, and rasterizes only requested pages. */
export class ContinuousDocument {
  constructor({ container, onRendered, onVisible, onError }) {
    this.container = container;
    this.onRendered = onRendered;
    this.onVisible = onVisible;
    this.onError = onError;
    this.records = [];
    this.doc = null;
    this.scale = 1;
    this.activeIndex = -1;
    this._generation = 0;
    this._jobs = new Map();
    this._visiblePlan = null;
    this._visiblePromise = null;
  }

  async initialize(doc, scale, initialIndex = 0, sample = false) {
    validScale(scale);
    this.destroy();
    const generation = this._generation;
    this.doc = doc;
    this.sample = sample;
    this.scale = scale;
    try {
      const pages = await initialPages(doc, initialIndex, sample);
      if (generation !== this._generation || this.doc !== doc) throw cancelled();
      const document = this.container.ownerDocument, fragment = document.createDocumentFragment();
      this.records = pages.map(({page, base}, index) => {
        const viewport = base;
        const element = document.createElement('div');
        element.className = 'pdf-page';
        element.dataset.pageIndex = String(index);
        element.dataset.ready = 'false';
        element.style.cssText = 'position:relative;box-sizing:border-box;margin-left:auto;margin-right:auto;';
        const content = document.createElement('div');
        content.className = 'pdf-content';
        content.style.cssText = 'position:absolute;left:0;top:0;transform-origin:0 0;';
        content.style.width = viewport.width + 'px';
        content.style.height = viewport.height + 'px';
        element.append(content); fragment.append(element);
        const record = { index, page, base, viewport, element, content, lines: [], layout: null, textLineMap: new WeakMap(), excludedText: new WeakSet(), nativeAnnotations: [], annotationRevision: 0, renderedAnnotationRevision: -1, ready: false };
        this._empty(record);
        return record;
      });
      this.container.replaceChildren(fragment);
      this._sizeSlots();
      if (this.records.length) {
        const index=Math.max(0,Math.min(this.records.length-1,Math.trunc(initialIndex)||0));
        this.activate(index);
        this.prefetchPreviewWindow(index);
      }
      return this;
    } catch (error) {
      if (generation !== this._generation || this.doc !== doc) throw cancelled();
      if (!isCancellation(error)) this._report(error);
      throw error;
    }
  }

  getRecord(index) { return this.records[index]; }

  deferBackground() { this._inputUntil=performance.now()+600; }

  setScale(scale) {
    validScale(scale);
    if (scale === this.scale) return;
    this.scale = scale;
    this._sizeSlots();
  }

  _sizeSlots() {
    let height = 0, width = 0;
    for (const record of this.records) {
      const gap = record.index === this.records.length - 1 ? 0 : GAP * this.scale;
      // Local styles avoid invalidating the thousands of glyphs underneath
      // each page when only the page box and its transform have changed.
      record.element.style.width = record.base.width*this.scale+'px';
      record.element.style.height = record.base.height*this.scale+'px';
      record.element.style.marginBottom = gap+'px';
      record.content.style.transform = this.scale===1?'':`scale(${this.scale})`;
      record.top = height;
      height += record.base.height * this.scale + gap;
      width = Math.max(width, record.base.width * this.scale);
    }
    this.container.style.width = width + 'px';
    this.container.style.height = height + 'px';
  }

  _children(viewport) {
    const document = this.container.ownerDocument;
    const canvas = document.createElement('canvas');
    canvas.className = 'pdf-canvas'; canvas.width = 0; canvas.height = 0;
    canvas.style.cssText = 'display:block;pointer-events:none;';
    canvas.style.width = viewport.width + 'px'; canvas.style.height = viewport.height + 'px';
    const annotationsLayer = document.createElement('div'); annotationsLayer.className = 'annotations-layer';
    const focusLayer = document.createElement('div'); focusLayer.className = 'focus-layer'; focusLayer.hidden = true;
    for (const side of ['top', 'bottom', 'left', 'right']) {
      const shade = document.createElement('div'); shade.className = 'shade ' + side; focusLayer.append(shade);
    }
    const outline = document.createElement('div'); outline.className = 'line-outline'; focusLayer.append(outline);
    const textLayer = document.createElement('div'); textLayer.className = 'textLayer';
    textLayer.style.setProperty('--total-scale-factor', String(viewport.scale * (viewport.userUnit || 1)));
    textLayer.style.setProperty('--scale-factor', String(viewport.scale));
    return { canvas, annotationsLayer, focusLayer, outline, textLayer };
  }

  _empty(record) {
    record.preview?.remove();
    record.preview = null;
    record.previewPromise = null;
    if (record.canvas) { record.canvas.width = 0; record.canvas.height = 0; }
    const children = this._children(record.viewport);
    // Raster eviction must not alter the reading mask. Its lightweight DOM
    // keeps the locked aperture (or full-page shade) while pixels reload.
    if (record.focusLayer) { children.focusLayer = record.focusLayer; children.outline = record.outline; }
    record.content.replaceChildren(children.canvas, children.annotationsLayer, children.focusLayer, children.textLayer);
    Object.assign(record, children, { ready: false, textLineMap: new WeakMap(), excludedText: new WeakSet(), wordIndex: null });
    record.element.dataset.ready = 'false';
  }

  ensure(index) { return this._ensure(index, false); }

  prefetchPreviewWindow(index) {
    if(!this.sample)return;
    // Give the visible page the connection first. One neighbor is enough to
    // keep the next turn ready without downloading six page images at startup.
    this.ensurePreview(index).then(()=>{
      if(this.doc && this.records[index]?.ready) this.ensurePreview(index+1);
    });
  }

  ensurePreview(index) {
    const record=this.records[index];
    if(!this.sample||!record||record.annotationRevision||record.canvas.width)return Promise.resolve(null);
    if(record.previewPromise)return record.previewPromise;
    const img=this.container.ownerDocument.createElement('img');
    img.className='pdf-preview';img.alt='';img.draggable=false;
    img.src=new URL('./openvla-pages/'+(index+1)+'.webp',location.href).href;
    const pending=img.decode().then(()=>{
      if(record.previewPromise!==pending||this.records[index]!==record||record.annotationRevision)return null;
      record.preview=img;record.content.prepend(img);return img;
    }).catch(()=>null);
    record.previewPromise=pending;
    return pending;
  }

  _prepared(record) {
    if(!this.sample)return Promise.resolve(null);
    if(typeof DecompressionStream==='undefined')return Promise.resolve(null);
    record.prepared ||= fetch(new URL('./openvla-pages/'+(record.index+1)+'.data',location.href))
      .then(response=>response.ok?new Response(response.body.pipeThrough(new DecompressionStream('gzip'))).json():null)
      .then(data=>data?.width===record.base.width&&data.height===record.base.height&&data.rotation===record.base.rotation?data:null)
      .catch(()=>null);
    return record.prepared;
  }

  // Keep the current bitmap, text and reading aperture until the replacement is
  // ready. Annotation edits invalidate only their own pages, not the document.
  rerenderAnnotations(indices) {
    const pending = [];
    for (const index of new Set(indices)) {
      const record = this.records[index];
      if (!record) continue;
      record.annotationRevision++;
      const job = this._jobs.get(index);
      if (job) this._cancelJob(job);
      if (record.canvas.width || record.ready) pending.push(this._ensure(index, false).catch(error => {
        if (!isCancellation(error)) throw error;
      }));
    }
    return Promise.all(pending);
  }

  _ensure(index, automatic) {
    const record = this.records[index];
    if (!record || !this.doc) return Promise.reject(new RangeError('PDF page is not available'));
    if (record.ready && record.renderedAnnotationRevision === record.annotationRevision) return Promise.resolve(record);
    const existing = this._jobs.get(index);
    if (existing && !existing.cancelled && existing.generation === this._generation && existing.annotationRevision === record.annotationRevision) {
      if (!automatic) existing.automatic = false;
      return existing.promise;
    }
    if (existing) this._cancelJob(existing);
    const job = { index, generation: this._generation, annotationRevision: record.annotationRevision, annotationOnly: record.ready, automatic, cancelled: false, renderTask: null, textTask: null, promise: null };
    this._jobs.set(index, job);
    const check = () => {
      if (job.cancelled || job.generation !== this._generation || job.annotationRevision !== record.annotationRevision || this.records[index] !== record) throw cancelled();
    };
    job.promise = (async () => {
      const viewport = record.base;
      const children = this._children(viewport);
      try {
        check();
        record.pagePromise ||= record.page ? Promise.resolve(record.page) : this.doc.getPage(index + 1).catch(error=>{record.pagePromise=null;throw error});
        // Start page metadata, reading geometry and pixels together.
        record.pagePromise.catch(()=>{});
        const preparedPromise=this._prepared(record);
        const preview=this.sample && !job.annotationRevision ? await this.ensurePreview(index) : null;
        record.page = await record.pagePromise;
        check();
        if(preview)children.canvas.hidden=true;
        else {
        const ratio = Math.min(2.6, Math.sqrt(3000000 / (viewport.width * viewport.height)));
        children.canvas.width = Math.max(1, Math.floor(viewport.width * ratio));
        children.canvas.height = Math.max(1, Math.floor(viewport.height * ratio));
        job.renderTask = record.page.render({ canvasContext: children.canvas.getContext('2d'), viewport, annotationMode: pdfjsLib.AnnotationMode.ENABLE_STORAGE, transform: ratio !== 1 ? [ratio, 0, 0, ratio, 0, 0] : null });
        // Yield between PDF.js drawing chunks so input can preempt painting.
        // Neighbor-page preparation runs below visible-page work.
        job.renderTask.onContinue = resume => {
          const run=()=>{
            if(job.cancelled)return;
            const neighbor=job.automatic&&!this._visiblePlan?.visibleIndices.includes(index);
            const delay=neighbor?(this._inputUntil||0)-performance.now():0;
            if(delay>0){setTimeout(run,delay);return}
            resume();
          };
          const scheduler=this.container.ownerDocument.defaultView?.scheduler;
          if(scheduler?.postTask)scheduler.postTask(run,{priority:job.automatic?'background':'user-visible'}).catch(error=>this._report(error));
          else setTimeout(run,0);
        };
        await job.renderTask.promise; check();
        if(!job.annotationOnly&&!record.canvas.width){
          record.canvas.replaceWith(children.canvas);
          record.canvas=children.canvas;
          if(this.activeIndex===index)children.canvas.id='pdf-canvas';
        }
        }
        if (job.annotationOnly) {
          // A deletion changes the annotation appearance, not text geometry.
          // Preserve the live Range, word index and guide while swapping pixels.
          const oldCanvas = record.canvas;
          record.preview?.remove();record.preview=null;
          oldCanvas.replaceWith(children.canvas);
          Object.assign(record, { canvas: children.canvas, renderedAnnotationRevision: job.annotationRevision, error: null });
          oldCanvas.width = 0; oldCanvas.height = 0;
          if (this.activeIndex === index) this.activate(index);
          this._notify(this.onRendered, record);
          return record;
        }
        // Text and glyph positions are immutable for this PDF page. Keep the
        // exact selectable DOM through zooms; only its CSS scale must change.
        const prepared=await preparedPromise;check();
        record.textContentPromise ||= prepared?Promise.resolve(prepared.textContent):record.page.getTextContent().catch(error=>{record.textContentPromise=null;throw error});
        // The pinned paper contains links but no editable PDF annotations.
        // Resolving all link destinations can pull unrelated pages over the network.
        const [textContent, nativeAnnotations] = await Promise.all([record.textContentPromise, this.sample ? [] : record.page.getAnnotations({ intent: 'display' })]);
        check();
        record.layoutPromise ||= prepared?Promise.resolve(prepared.layout):extractReadingLayout(record.page,viewport,textContent).catch(error=>{record.layoutPromise=null;throw error});
        const [layout, textAdvances] = await Promise.all([
          record.layoutPromise,
          prepared?new Map(prepared.advances):textAdvancesForPage(record.page, textContent, pdfjsLib.OPS),
        ]);
        check();
        const language = textContent.lang || this.container.ownerDocument.documentElement.lang || 'und';
        children.textLayer.lang = language;
        job.textTask = new pdfjsLib.TextLayer({ textContentSource: { ...textContent, lang: language }, container: children.textLayer, viewport });
        await job.textTask.render(); check();
        await alignTextLayer(children.textLayer, job.textTask.textDivs, textContent, viewport, textAdvances, { check });
        const textDivs = job.textTask.textDivs;
        const wordIndex = createWordIndex(textDivs, textContent);
        check();
        const textLineMap = new WeakMap(), excludedText = new WeakSet();
        layout.lines.forEach((line, lineIndex) => line.items.forEach(item => {
          const div = textDivs[item.textDivIndex];
          if (div) textLineMap.set(div, lineIndex);
        }));
        layout.excludedLines.forEach(line => line.items.forEach(item => {
          const div = textDivs[item.textDivIndex];
          if (div) excludedText.add(div);
        }));
        check();
        const oldCanvas = record.canvas;
        record.content.replaceChildren(...(preview?[preview]:[]),children.canvas, children.annotationsLayer, children.focusLayer, children.textLayer);
        Object.assign(record, children, { viewport, renderedAnnotationRevision: job.annotationRevision, lines: layout.lines, layout, textLineMap, excludedText, wordIndex, nativeAnnotations, ready: true, error: null });
        record.element.dataset.ready = 'true';
        if (oldCanvas!==children.canvas) { oldCanvas.width = 0; oldCanvas.height = 0; }
        if (this.activeIndex === index) this.activate(index);
        this._notify(this.onRendered, record);
        return record;
      } catch (error) {
        if(record.canvas!==children.canvas){children.canvas.width=0;children.canvas.height=0;}
        if (job.cancelled || job.generation !== this._generation) throw cancelled();
        if (!isCancellation(error)) { record.error = error; this._report(error, record); }
        throw error;
      } finally {
        if (this._jobs.get(index) === job) this._jobs.delete(index);
      }
    })();
    return job.promise;
  }

  activate(index) {
    const record = this.records[index];
    if (!record) return null;
    const aliases = { element: 'page-wrap', canvas: 'pdf-canvas', textLayer: 'text-layer', focusLayer: 'focus-layer', outline: 'line-outline', annotationsLayer: 'annotations-layer' };
    for (const other of new Set([this.records[this.activeIndex], record])) {
      if (!other) continue;
      other.element.classList.toggle('active', other === record);
      for (const [field, id] of Object.entries(aliases)) {
        if (other === record) other[field].id = id;
        else other[field].removeAttribute('id');
      }
    }
    this.activeIndex = index;
    return record;
  }

  ensureVisible(area) {
    if (!this.doc || !this.records.length) return Promise.resolve();
    const bounds = area.getBoundingClientRect();
    const top = bounds.top + area.clientTop, bottom = top + area.clientHeight;
    const cursor = top + area.clientHeight * .35;
    const documentTop = this.container.getBoundingClientRect().top;
    const positions = this.records.map(record => ({ record, rect: {top:documentTop+record.top, bottom:documentTop+record.top+record.base.height*this.scale} }));
    const distance = item => Math.max(item.rect.top - cursor, cursor - item.rect.bottom, 0);
    const visible = positions.filter(({ rect }) => rect.bottom > top && rect.top < bottom);
    const closest = [...(visible.length ? visible : positions)].sort((a, b) => distance(a) - distance(b) || Math.abs((a.rect.top + a.rect.bottom) / 2 - cursor) - Math.abs((b.rect.top + b.rect.bottom) / 2 - cursor));
    const cursorIndex = closest[0].record.index;
    const wanted = (visible.length ? closest : closest.slice(0, 1)).map(item => item.record.index);
    for (const item of (visible.length ? visible : closest.slice(0, 1))) {
      for (const index of [item.record.index - 1, item.record.index + 1]) if (index >= 0 && index < this.records.length && !wanted.includes(index)) wanted.push(index);
    }
    const visibleIndices=visible.length ? visible.map(item => item.record.index) : [cursorIndex];
    this._visiblePlan = { generation: this._generation, wanted, cursorIndex, visibleIndices, failed: new Set(), notified: false };
    for(const job of this._jobs.values())if(job.automatic&&!wanted.includes(job.index))this._cancelJob(job);
    this._evictFar(visibleIndices);
    for(const index of wanted){this.ensurePreview(index);this._prepared(this.records[index]);}
    this._emitVisible(this._visiblePlan);
    if (!this._visiblePromise) {
      const promise = this._drainVisible(this._generation);
      this._visiblePromise = promise;
      promise.finally(() => { if (this._visiblePromise === promise) this._visiblePromise = null; }).catch(() => {});
    }
    return this._visiblePromise;
  }

  async _drainVisible(generation) {
    while (generation === this._generation) {
      const plan = this._visiblePlan;
      if (!plan || plan.generation !== generation) return;
      const index = plan.wanted.find(index => !plan.failed.has(index) && (!this.records[index].ready || this.records[index].renderedAnnotationRevision !== this.records[index].annotationRevision));
      if (index === undefined) { this._emitVisible(plan); return; }
      const delay=plan.visibleIndices.includes(index)?0:(this._inputUntil||0)-performance.now();
      if(delay>0){await new Promise(resolve=>setTimeout(resolve,delay));continue}
      try { await this._ensure(index, true); }
      catch (error) {
        if (generation !== this._generation) return;
        if (this._visiblePlan === plan) plan.failed.add(index);
      }
      if (this._visiblePlan) this._emitVisible(this._visiblePlan);
    }
  }

  _emitVisible(plan) {
    const record = this.records[plan.cursorIndex];
    if (plan.notified || !record?.ready) return;
    plan.notified = true;
    this._notify(this.onVisible, record.index);
    this._evictFar(plan.visibleIndices);
  }

  _hasSelection(record) {
    const selection = this.container.ownerDocument.getSelection?.();
    if (!selection || selection.isCollapsed) return false;
    for (let i = 0; i < selection.rangeCount; i++) {
      try { if (selection.getRangeAt(i).intersectsNode(record.element)) return true; }
      catch { /* A detached range has no page to protect. */ }
    }
    return false;
  }

  _evictFar(visibleIndices) {
    const protectedIndices = [...visibleIndices, this.activeIndex];
    for (const record of this.records) {
      if (protectedIndices.some(index => Math.abs(record.index - index) <= 3) || this._hasSelection(record)) continue;
      const job = this._jobs.get(record.index);
      if (job && !job.automatic) continue;
      if (job) this._cancelJob(job);
      if (record.canvas.width || record.previewPromise || record.textLayer.childElementCount) this._empty(record);
    }
  }

  _cancelJob(job) {
    job.cancelled = true;
    try { job.renderTask?.cancel(); } catch { /* Already completed. */ }
    try { job.textTask?.cancel(); } catch { /* Already completed. */ }
  }

  cancel(index) {
    if (Number.isInteger(index)) {
      const job = this._jobs.get(index);
      if (job) this._cancelJob(job);
      return;
    }
    this._visiblePlan = null;
    for (const job of this._jobs.values()) this._cancelJob(job);
  }

  destroy() {
    this._generation++;
    this.cancel();
    this._jobs.clear(); this._visiblePromise = null;
    for (const record of this.records) { record.canvas.width = 0; record.canvas.height = 0; }
    this.records = []; this.doc = null; this.activeIndex = -1;
    this.container.replaceChildren();
    this.container.style.width = ''; this.container.style.height = '';
  }

  _notify(callback, ...args) {
    try {
      const result = callback?.(...args);
      if (result?.catch) result.catch(error => this._report(error));
    } catch (error) { this._report(error); }
  }

  _report(error, record) {
    try { this.onError?.(error, record); }
    catch (callbackError) { console.error(callbackError); }
  }
}
