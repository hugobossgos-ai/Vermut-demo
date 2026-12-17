// KIHL Personal OS — main screen: sidebar, workspace desks, windows, Talk to Claude.

import { h, toast } from './util.js';
import { store } from './store.js';
import { createWindow, nextSpot } from './wm.js';
import { mountTerminal } from './terminal.js';
import { APPS, WORKSPACE_APPS, DEFAULT_LAYOUT } from './apps/index.js';

const $ = (s) => document.querySelector(s);
let meta;                     // workspace names + folders from the server
const desks = {};             // ws name → desk element
const openApps = {};          // ws name → { type → window }
const terminals = {};         // ws name → Set of terminal windows
let termCount = 0;

// ---------- boot ----------
(async function boot() {
  meta = await (await fetch('/api/meta')).json();
  await store.load();

  for (const { name } of meta.workspaces) {
    openApps[name] = {};
    terminals[name] = new Set();
    const desk = h('div', { class: 'desk', 'data-ws': name },
      h('div', { class: 'desk-cross a' }), h('div', { class: 'desk-cross b' }),
      h('div', { class: 'desk-cross c' }), h('div', { class: 'desk-cross d' }),
      h('div', { class: 'desk-empty' }, h('b', {}, 'Empty desk.'), 'Open a window from the sidebar, or type below to start a Claude session in this workspace.'));
    desks[name] = desk;
    $('#desks').append(desk);
  }

  // Build each desk once it is first shown (so sizes are known).
  switchTo(store.db.active);
  setInterval(tickClock, 15000); tickClock();
  bindTalk();
  bindKeys();
  $('#open-folder').onclick = () => fetch('/api/open-folder', {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ws: store.db.active }),
  });
})();

// ---------- workspaces ----------
const built = new Set();
function switchTo(name) {
  store.db.active = name;
  store.save();
  for (const [n, d] of Object.entries(desks)) d.classList.toggle('on', n === name);
  if (!built.has(name)) { built.add(name); restoreLayout(name); }
  // Terminals in a hidden desk can't measure themselves; refit when shown.
  requestAnimationFrame(() => terminals[name].forEach((t) => t.term.refit()));
  renderSidebar();
  $('#talk-ws').textContent = 'in ' + name;
  $('#talk-input').placeholder = `Talk to Claude about ${name}…`;
}

function renderSidebar() {
  const active = store.db.active;
  const names = meta.workspaces.map((w) => w.name);
  const idx = names.indexOf(active);

  $('#label-nums').replaceChildren(...names.map((_, i) => h('span', { class: i === idx ? 'on' : '' }, i + 1)));
  $('#ws-list').replaceChildren(...names.map((n, i) => {
    const runs = [...terminals[n]].filter((t) => t.live).length;
    return h('button', { class: 'ws-item' + (n === active ? ' on' : ''), onclick: () => switchTo(n), title: `Alt+${i + 1}` },
      h('span', { class: 'n' }, String(i + 1).padStart(2, '0')),
      h('span', { class: 'name' }, n),
      h('span', { class: 'runs' }, runs ? `${runs} ●` : ''));
  }));

  $('#side-ws').textContent = active;
  const types = WORKSPACE_APPS[active];
  $('#launcher').replaceChildren(
    ...types.map((t) => h('button', { class: 'launch' + (openApps[active][t] ? ' is-open' : ''), onclick: () => openApp(active, t) },
      h('span', {}, APPS[t].title), h('span', { class: 'k' }, openApps[active][t] ? '●' : '+'))),
    h('button', { class: 'launch claude', onclick: () => openTerminal(active, 'claude') },
      h('span', {}, 'New Claude session'), h('span', { class: 'k' }, '⌥N')),
    h('button', { class: 'launch shell', onclick: () => openTerminal(active, 'shell') },
      h('span', {}, 'Plain terminal'), h('span', { class: 'k' }, '›_')));
}

// ---------- app windows ----------
function saveLayout(ws) {
  store.db.layout[ws] = Object.entries(openApps[ws]).map(([type, w]) => ({ type, ...w.geo }));
  store.save();
}

function restoreLayout(ws) {
  const saved = store.db.layout[ws];
  const items = saved || DEFAULT_LAYOUT(ws, desks[ws].getBoundingClientRect());
  for (const it of items) if (APPS[it.type]) openApp(ws, it.type, it, true);
  if (!saved) saveLayout(ws);
}

function openApp(ws, type, geo, silent) {
  if (openApps[ws][type]) { openApps[ws][type].focus(); return; }
  const def = APPS[type];
  const desk = desks[ws];
  const g = geo || nextSpot(desk, def.size[0], def.size[1]);
  const num = String(WORKSPACE_APPS[ws].indexOf(type) + 1).padStart(2, '0');
  let unsub = () => {};

  const win = createWindow({
    desk, num, title: def.title, x: g.x, y: g.y, w: g.w, h: g.h, flush: def.flush,
    onGeometry: () => saveLayout(ws),
    onClose: () => { unsub(); delete openApps[ws][type]; saveLayout(ws); renderSidebar(); },
  });
  win.id = ws + ':' + type;
  openApps[ws][type] = win;

  // ctx = what a window gets: its data, and two ways to save.
  //   ctx.save()   → save quietly (while typing)
  //   ctx.update() → save and redraw this window
  const ctx = {
    ws, state: {},
    get data() { return store.ws(ws); },
    save: () => store.commit(win.id),
    // (redraw right away when a new field must get the cursor, so no keystroke is lost)
    update: () => { store.commit(win.id); ctx.state._focus ? draw() : schedule(); },
    rerender: () => schedule(),
    focus: (key) => { ctx.state._focus = key; },   // focus this field after the next redraw
  };
  let pending = false;
  function schedule() {
    if (pending) return;
    pending = true;
    requestAnimationFrame(() => { pending = false; draw(); });
  }
  function draw() {
    // Keep the cursor where it was when the window redraws.
    const a = document.activeElement;
    const key = a && win.body.contains(a) && a.dataset.k;
    const isField = key && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName);
    const typed = isField ? a.value : null;
    let sel = null;
    try { if (isField) sel = [a.selectionStart, a.selectionEnd]; } catch {}
    const scroll = win.body.scrollTop;
    win.body.replaceChildren(def.render(ctx));
    win.body.scrollTop = scroll;
    const want = ctx.state._focus || key;
    ctx.state._focus = null;
    if (want) {
      const n = win.body.querySelector(`[data-k="${CSS.escape(want)}"]`);
      if (n) {
        if (want === key && isField && n.value !== typed) n.value = typed; // keep what you were typing
        n.focus();
        if (want === key && sel && sel[0] != null) try { n.setSelectionRange(...sel); } catch {}
      }
    }
  }
  unsub = store.subscribe((src) => { if (src !== win.id) schedule(); });
  draw();
  if (!silent) saveLayout(ws);
  renderSidebar();
}

// ---------- terminal windows ----------
function openTerminal(ws, mode, prompt) {
  const desk = desks[ws];
  const n = ++termCount;
  const g = nextSpot(desk, 720, 460);
  const label = mode === 'claude' ? 'Claude' : 'Terminal';
  const rec = { live: false, term: null };
  const win = createWindow({
    desk, num: 'C' + n, title: `${label} — ${ws}`, ...g, flush: true,
    onClose: () => {
      if (rec.live && !confirm('This session is still running. Close it?')) return false;
      rec.term.dispose(); terminals[ws].delete(rec); renderSidebar();
    },
    onResize: () => rec.term && rec.term.refit(),
    onFocus: () => rec.term && rec.term.focus(),
  });
  if (prompt) win.setTitle(`${label} — ${prompt.slice(0, 48)}${prompt.length > 48 ? '…' : ''}`);
  win.setStatus('starting');
  rec.term = mountTerminal(win, {
    ws, mode, prompt,
    onState: (s) => { rec.live = s === 'live'; win.setStatus(rec.live ? 'running' : 'ended', rec.live); renderSidebar(); },
  });
  terminals[ws].add(rec);
  renderSidebar();
}

// ---------- Talk to Claude ----------
function bindTalk() {
  $('#talk').addEventListener('submit', (e) => {
    e.preventDefault();
    const input = $('#talk-input');
    const text = input.value.trim();
    openTerminal(store.db.active, 'claude', text);
    input.value = '';
    if (!text) toast('New Claude session');
  });
}

function bindKeys() {
  const names = () => meta.workspaces.map((w) => w.name);
  window.addEventListener('keydown', (e) => {
    if (!e.altKey || e.metaKey || e.ctrlKey) return;
    const k = e.code;
    if (/^Digit[1-5]$/.test(k)) { e.preventDefault(); switchTo(names()[+k.slice(5) - 1]); }
    else if (k === 'KeyN') { e.preventDefault(); openTerminal(store.db.active, 'claude'); }
    else if (k === 'KeyK') { e.preventDefault(); $('#talk-input').focus(); }
  }, true);
}

function tickClock() {
  const d = new Date();
  $('#clock').textContent = d.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' }).toUpperCase()
    + ' ' + d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
}

window.addEventListener('beforeunload', (e) => {
  const running = Object.values(terminals).some((s) => [...s].some((t) => t.live));
  if (running) { e.preventDefault(); e.returnValue = ''; }
});
