// DOM adapter of src/NodeResizeHandle.tsx at b05f0a8 in julyseaweed/Mindmap.
// Keep the desktop interaction: selected node's right edge resizes its whole column.
const globalShortcutKeys = new Set(['z', 'y', 's', 'n', 'o', 'f', '0', '+', '=', '-', 'c', 'x', 'v']);

export function attachNodeResizeHandle(handle, { getState, onStart, onPreview, onCommit, onCancel }) {
  let gesture = null;
  const clamp = value => {
    const { minWidth, maxWidth } = getState();
    return Math.round(Math.max(minWidth, Math.min(maxWidth, value)));
  };
  function release() {
    const active = gesture;
    if (!active) return null;
    gesture = null;
    document.documentElement.style.cursor = active.cursor;
    document.body.style.userSelect = active.userSelect;
    handle.classList.remove('is-resizing');
    if (handle.hasPointerCapture(active.id)) handle.releasePointerCapture(active.id);
    return active;
  }
  function cancel() { if (release()) onCancel(); }
  function stop(event) { event.stopPropagation(); }
  function suppress(event) { event.preventDefault(); event.stopPropagation(); }
  function pointerDown(event) {
    event.stopPropagation();
    if (event.button !== 0) return;
    event.preventDefault(); cancel();
    const { width, scale } = getState();
    gesture = { id: event.pointerId, x: event.clientX, width, latest: width, scale: Math.max(.01, scale),
      cursor: document.documentElement.style.cursor, userSelect: document.body.style.userSelect };
    document.documentElement.style.cursor = 'col-resize'; document.body.style.userSelect = 'none';
    handle.classList.add('is-resizing'); onStart(); handle.focus({ preventScroll: true });
    try { handle.setPointerCapture(event.pointerId); } catch { cancel(); }
  }
  function pointerMove(event) {
    event.stopPropagation();
    if (gesture?.id !== event.pointerId) return;
    event.preventDefault();
    gesture.latest = clamp(gesture.width + (event.clientX - gesture.x) / gesture.scale);
    onPreview(gesture.latest);
  }
  function pointerUp(event) {
    event.stopPropagation();
    if (gesture?.id !== event.pointerId) return;
    event.preventDefault();
    const active = release(); onCommit(active.latest);
  }
  function pointerCancel(event) {
    event.stopPropagation();
    if (gesture?.id === event.pointerId) cancel();
  }
  function escape(event) {
    if (event.key !== 'Escape' || !gesture) return;
    event.preventDefault(); event.stopPropagation(); cancel();
  }
  function keyDown(event) {
    if ((event.ctrlKey || event.metaKey) && globalShortcutKeys.has(event.key.toLowerCase())) return;
    event.stopPropagation();
    if (gesture) return;
    const { width, minWidth, maxWidth } = getState(), step = event.shiftKey ? 50 : 10;
    const next = event.key === 'ArrowLeft' ? width - step : event.key === 'ArrowRight' ? width + step
      : event.key === 'Home' ? minWidth : event.key === 'End' ? maxWidth : null;
    if (next === null) return;
    event.preventDefault(); onStart(); onCommit(clamp(next));
  }
  const listeners = { pointerdown: pointerDown, pointermove: pointerMove, pointerup: pointerUp,
    pointercancel: pointerCancel, lostpointercapture: pointerCancel, click: stop, dblclick: suppress,
    contextmenu: suppress, keydown: keyDown };
  for (const [type, listener] of Object.entries(listeners)) handle.addEventListener(type, listener);
  window.addEventListener('keydown', escape, true); window.addEventListener('blur', cancel);
  return () => {
    for (const [type, listener] of Object.entries(listeners)) handle.removeEventListener(type, listener);
    window.removeEventListener('keydown', escape, true); window.removeEventListener('blur', cancel);
    cancel();
  };
}
