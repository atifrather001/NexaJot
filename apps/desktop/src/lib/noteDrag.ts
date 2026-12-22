import type { App } from '../stores/app';

/** Pixels the mouse must travel before a press on a note becomes a drag. */
const THRESHOLD = 6;
/** Distance from the top/bottom of the sidebar at which it scrolls by itself. */
const EDGE = 36;

/**
 * Drag one or more notes from the list onto a notebook in the sidebar (any
 * element with `data-drop-notebook`). Uses pointer events rather than HTML5
 * drag and drop so it behaves the same in WKWebView and WebView2, and so a
 * note can't be dropped into the editor as text.
 */
export function startNoteDrag(app: App, e: PointerEvent, ids: () => string[]) {
  if (e.button !== 0 || e.pointerType !== 'mouse' || e.shiftKey || e.ctrlKey || e.metaKey) return;
  const card = e.currentTarget as HTMLElement;
  const { clientX: startX, clientY: startY, pointerId } = e;
  let dragged: string[] | null = null;
  let x = startX;
  let y = startY;
  let scrollTimer: number | undefined;

  const update = () => {
    const target = document.elementFromPoint(x, y)?.closest<HTMLElement>('[data-drop-notebook]');
    app.setNoteDrag({ ids: dragged!, x, y, over: target?.dataset.dropNotebook ?? null });
  };
  const autoScroll = () => {
    const box = document.querySelector<HTMLElement>('.sidebar-scroll');
    if (!box) return;
    const r = box.getBoundingClientRect();
    if (x < r.left || x > r.right) return;
    const before = box.scrollTop;
    if (y < r.top + EDGE) box.scrollTop -= 8;
    else if (y > r.bottom - EDGE) box.scrollTop += 8;
    if (box.scrollTop !== before) update();
  };
  const move = (ev: PointerEvent) => {
    if (ev.pointerId !== pointerId) return;
    x = ev.clientX;
    y = ev.clientY;
    if (!dragged) {
      if (Math.hypot(x - startX, y - startY) < THRESHOLD) return;
      dragged = ids();
      // Keeps events coming when the mouse leaves the window.
      try { card.setPointerCapture(pointerId); } catch { /* pointer already gone */ }
      document.body.classList.add('note-dragging');
      scrollTimer = window.setInterval(autoScroll, 16);
    }
    update();
  };
  const finish = (drop: boolean) => {
    window.removeEventListener('pointermove', move);
    window.removeEventListener('pointerup', up);
    window.removeEventListener('pointercancel', cancel);
    window.removeEventListener('blur', cancel);
    document.removeEventListener('keydown', onKey, true);
    window.clearInterval(scrollTimer);
    if (!dragged) return;
    document.body.classList.remove('note-dragging');
    const over = app.noteDrag()?.over;
    app.setNoteDrag(null);
    if (drop && over) void app.moveNotes(dragged, over);
  };
  const up = (ev: PointerEvent) => {
    if (ev.pointerId !== pointerId) return;
    if (dragged) swallowNextClick();
    finish(true);
  };
  const cancel = () => finish(false);
  const onKey = (ev: KeyboardEvent) => {
    if (ev.key !== 'Escape' || !dragged) return;
    ev.preventDefault();
    ev.stopPropagation();
    // The button is still down: releasing it must not open the note.
    window.addEventListener('pointerup', swallowNextClick, { once: true, capture: true });
    finish(false);
  };
  window.addEventListener('pointermove', move);
  window.addEventListener('pointerup', up);
  window.addEventListener('pointercancel', cancel);
  window.addEventListener('blur', cancel);
  document.addEventListener('keydown', onKey, true);
}

/** The browser fires a click right after the release that ends a drag. */
function swallowNextClick() {
  const stop = (ev: MouseEvent) => { ev.preventDefault(); ev.stopPropagation(); };
  document.addEventListener('click', stop, { capture: true, once: true });
  setTimeout(() => document.removeEventListener('click', stop, true), 0);
}
