// Window manager: movable, resizable windows inside a workspace "desk".

import { h } from './util.js';

let zTop = 10;
const MIN_W = 240, MIN_H = 140;

export function createWindow({ desk, num, title, x, y, w, h: hh, flush, onClose, onGeometry, onFocus, onResize, extraButtons = [] }) {
  const body = h('div', { class: 'win-body' + (flush ? ' flush' : '') });
  const status = h('span', { class: 'win-status' });
  const titleEl = h('span', { class: 'win-title' }, title);
  const bar = h('div', { class: 'win-bar' },
    h('span', { class: 'win-num' }, num),
    titleEl,
    status,
    ...extraButtons,
    h('button', { class: 'win-btn', title: 'Full size (or double-click the bar)', onclick: () => toggleMax() }, '□'),
    h('button', { class: 'win-btn close', title: 'Close', onclick: () => close() }, '×'),
  );
  const el = h('div', { class: 'win' }, bar, body,
    ...['n', 's', 'e', 'w', 'ne', 'nw', 'se', 'sw'].map((d) => h('div', { class: 'rz ' + d, 'data-dir': d })));

  const geo = { x, y, w, h: hh };
  const apply = () => Object.assign(el.style, { left: geo.x + 'px', top: geo.y + 'px', width: geo.w + 'px', height: geo.h + 'px' });
  apply();
  desk.append(el);

  const win = {
    el, body, setTitle: (t) => (titleEl.textContent = t),
    setStatus: (t, live) => { status.textContent = t; status.classList.toggle('live', !!live); },
    focus, close, geo,
  };

  function focus() {
    desk.querySelectorAll('.win.focus').forEach((n) => n !== el && n.classList.remove('focus'));
    el.classList.add('focus');
    el.style.zIndex = ++zTop;
    onFocus && onFocus(win);
  }
  function close() {
    if (onClose && onClose(win) === false) return;
    ro.disconnect();
    el.remove();
  }
  function toggleMax() { el.classList.toggle('max'); focus(); }

  el.addEventListener('pointerdown', focus, true);
  bar.addEventListener('dblclick', (e) => { if (!e.target.closest('button')) toggleMax(); });

  // Drag by the title bar, resize by the edges.
  function startDrag(e, mode) {
    if (e.button !== 0 || el.classList.contains('max')) return;
    e.preventDefault();
    const sx = e.clientX, sy = e.clientY, start = { ...geo };
    const bounds = desk.getBoundingClientRect();
    document.body.classList.add('dragging');
    const move = (ev) => {
      const dx = ev.clientX - sx, dy = ev.clientY - sy;
      if (mode === 'move') {
        geo.x = Math.min(Math.max(start.x + dx, -start.w + 80), bounds.width - 80);
        geo.y = Math.min(Math.max(start.y + dy, 0), bounds.height - 30);
      } else {
        if (mode.includes('e')) geo.w = Math.max(MIN_W, start.w + dx);
        if (mode.includes('s')) geo.h = Math.max(MIN_H, start.h + dy);
        if (mode.includes('w')) { geo.w = Math.max(MIN_W, start.w - dx); geo.x = start.x + start.w - geo.w; }
        if (mode.includes('n')) { geo.h = Math.max(MIN_H, start.h - dy); geo.y = Math.max(0, start.y + start.h - geo.h); }
      }
      apply();
    };
    const up = () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      document.body.classList.remove('dragging');
      onGeometry && onGeometry(geo);
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
  }
  bar.addEventListener('pointerdown', (e) => { if (!e.target.closest('button')) startDrag(e, 'move'); });
  el.querySelectorAll('.rz').forEach((r) => r.addEventListener('pointerdown', (e) => startDrag(e, r.dataset.dir)));

  const ro = new ResizeObserver(() => onResize && onResize(win));
  ro.observe(body);

  focus();
  return win;
}

/** Finds a free spot so new windows cascade instead of stacking exactly. */
export function nextSpot(desk, w, hh) {
  const r = desk.getBoundingClientRect();
  const n = desk.querySelectorAll('.win').length;
  const x = 40 + ((n * 28) % Math.max(60, r.width - w - 80));
  const y = 32 + ((n * 28) % Math.max(60, r.height - hh - 60));
  return { x, y, w: Math.min(w, r.width - 60), h: Math.min(hh, r.height - 50) };
}
