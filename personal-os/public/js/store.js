// Everything you type is kept in one file on your laptop: personal-os/data/db.json
// This module loads it once, and saves it (quietly, half a second after each change).

const WS = ['KIHL', 'Studies', 'Training', 'Investments', 'Admin'];

function blank() {
  const workspaces = {};
  for (const w of WS) workspaces[w] = { tasks: [], notes: [], links: [] };
  Object.assign(workspaces.KIHL, { drops: [], peeks: [] });
  Object.assign(workspaces.Studies, { events: [] });
  Object.assign(workspaces.Training, { workouts: [] });
  Object.assign(workspaces.Investments, { watchlist: [] });
  return { version: 1, active: 'KIHL', workspaces, layout: {} };
}

// Fills in anything missing (e.g. after an update adds a new feature).
function migrate(db) {
  const base = blank();
  if (!db || typeof db !== 'object') return base;
  db.workspaces = db.workspaces || {};
  for (const w of WS) db.workspaces[w] = { ...base.workspaces[w], ...(db.workspaces[w] || {}) };
  db.layout = db.layout || {};
  if (!WS.includes(db.active)) db.active = 'KIHL';
  return db;
}

const listeners = new Set();
let timer = null;

export const store = {
  db: null,
  async load() {
    const res = await fetch('/api/data');
    this.db = migrate(await res.json());
  },
  ws(name) { return this.db.workspaces[name]; },
  /** Call after changing data: saves, and tells open windows to redraw. */
  commit(source) {
    listeners.forEach((fn) => fn(source));
    this.save();
  },
  save() {
    clearTimeout(timer);
    timer = setTimeout(() => this.flush(), 400);
  },
  flush() {
    clearTimeout(timer); timer = null;
    return fetch('/api/data', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(this.db) })
      .catch(() => console.warn('Save failed — is the Personal OS server still running?'));
  },
  flushOnClose() {
    if (!timer) return;
    clearTimeout(timer); timer = null;
    navigator.sendBeacon('/api/data', new Blob([JSON.stringify(this.db)], { type: 'text/plain' }));
  },
  subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn); },
};

window.addEventListener('beforeunload', () => store.flushOnClose());
