// Training — workout log: exercise, kg, sets × reps, date. Plus progress per exercise.
import { h, uid, num, fmtNum, fmtDate, todayISO } from '../util.js';

export default {
  type: 'workouts', title: 'Workout log', size: [560, 520],
  render(ctx) {
    const log = ctx.data.workouts;
    const s = ctx.state;
    s.tab = s.tab || 'log';
    s.form = s.form || { date: todayISO(), exercise: '', kg: '', sets: '3', reps: '8' };
    const f0 = s.form;

    const exercises = [...new Set(log.map((w) => w.exercise))].sort();

    const add = (e) => {
      e.preventDefault();
      const f = e.target.elements;
      const ex = f.exercise.value.trim();
      if (!ex) return;
      Object.assign(f0, { date: f.date.value || todayISO(), exercise: ex, kg: f.kg.value, sets: f.sets.value, reps: f.reps.value });
      log.push({ id: uid(), date: f0.date, exercise: ex, kg: num(f0.kg), sets: num(f0.sets) || 1, reps: num(f0.reps) || 1 });
      ctx.update(); // keeps the values so the next set is one Enter away
    };

    // Personal records: best kg per exercise, by date order.
    const chrono = [...log].sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id));
    const best = {}, isPR = new Set();
    for (const w of chrono) { if (w.kg > (best[w.exercise] ?? -1)) { if (best[w.exercise] != null) isPR.add(w.id); best[w.exercise] = w.kg; } }

    const form = h('form', { class: 'row wrap', onsubmit: add },
      h('input', { name: 'date', type: 'date', class: 'field', value: f0.date }),
      h('input', { name: 'exercise', class: 'field grow', placeholder: 'Exercise', list: 'ex-list', value: f0.exercise, 'data-k': 'ex', style: { minWidth: '120px' } }),
      h('datalist', { id: 'ex-list' }, exercises.map((x) => h('option', { value: x }))),
      h('label', { class: 'row', style: { gap: '4px' } }, h('input', { name: 'kg', type: 'number', step: 'any', min: 0, class: 'field', style: { width: '58px', textAlign: 'right' }, value: f0.kg, placeholder: '0' }), h('span', { class: 'mono muted' }, 'kg')),
      h('label', { class: 'row', style: { gap: '4px' } }, h('input', { name: 'sets', type: 'number', min: 1, class: 'field', style: { width: '40px', textAlign: 'right' }, value: f0.sets }), h('span', { class: 'mono muted' }, '×'),
        h('input', { name: 'reps', type: 'number', min: 1, class: 'field', style: { width: '40px' }, value: f0.reps })),
      h('button', { class: 'btn' }, 'Log'));

    const tabs = h('div', { class: 'tabs' },
      [['log', 'Log'], ['progress', 'Progress']].map(([k, l]) => h('button', { class: 'tab' + (s.tab === k ? ' on' : ''), onclick: () => { s.tab = k; ctx.rerender(); } }, l)));

    let content;
    if (!log.length) content = h('div', { class: 'empty' }, 'No workouts yet. Log your first set above.');
    else if (s.tab === 'log') {
      const byDate = {};
      for (const w of log) (byDate[w.date] = byDate[w.date] || []).push(w);
      const dates = Object.keys(byDate).sort().reverse();
      const weekAgo = new Date(Date.now() - 7 * 864e5).toISOString().slice(0, 10);
      const thisWeek = dates.filter((d) => d > weekAgo).length;
      content = h('div', {},
        h('div', { class: 'stats', style: { marginBottom: '6px' } },
          stat(dates.length, 'Sessions'), stat(thisWeek, 'Last 7 days', true),
          stat(fmtNum(log.reduce((a, w) => a + w.kg * w.sets * w.reps, 0) / 1000, 1) + ' t', 'Total volume')),
        dates.slice(0, s.more ? undefined : 14).map((d) => {
          const items = byDate[d];
          const vol = items.reduce((a, w) => a + w.kg * w.sets * w.reps, 0);
          return h('div', { class: 'session' },
            h('div', { class: 'session-head' }, h('span', { class: 'date' }, fmtDate(d, true)), h('span', { class: 'mono muted' }, `${fmtNum(vol)} kg volume`)),
            items.map((w) => h('div', { class: 'set-row' },
              h('span', {}, w.exercise, isPR.has(w.id) ? h('span', { class: 'pr' }, 'PR') : null),
              h('span', { class: 'num' }, `${fmtNum(w.kg, w.kg % 1 ? 1 : 0)} kg`),
              h('span', { class: 'num' }, `${w.sets} × ${w.reps}`),
              h('button', { class: 'x', onclick: () => { log.splice(log.indexOf(w), 1); ctx.update(); } }, '×'))));
        }),
        dates.length > 14 && !s.more ? h('button', { class: 'linkish', style: { marginTop: '10px' }, onclick: () => { s.more = true; ctx.rerender(); } }, 'Show all sessions') : null);
    } else {
      content = h('table', { class: 'tbl' },
        h('thead', {}, h('tr', {}, h('th', {}, 'Exercise'), h('th', {}, 'Trend'), h('th', { class: 'r' }, 'Best'), h('th', { class: 'r' }, 'Last'), h('th', { class: 'r' }, 'Sessions'))),
        h('tbody', {}, exercises.map((ex) => {
          const rows = chrono.filter((w) => w.exercise === ex);
          const perDay = {};
          for (const w of rows) perDay[w.date] = Math.max(perDay[w.date] ?? 0, w.kg);
          const series = Object.values(perDay);
          const last = rows[rows.length - 1];
          return h('tr', {},
            h('td', { style: { padding: '8px 8px 8px 0' } }, ex),
            h('td', {}, spark(series)),
            h('td', { class: 'r num blue' }, `${fmtNum(best[ex], best[ex] % 1 ? 1 : 0)} kg`),
            h('td', { class: 'r num' }, `${fmtNum(last.kg, last.kg % 1 ? 1 : 0)} · ${last.sets}×${last.reps}`),
            h('td', { class: 'r num muted' }, Object.keys(perDay).length));
        })));
    }
    return h('div', { class: 'app' }, form, tabs, content);
  },
};

function stat(v, l, accent) {
  return h('div', { class: 'stat' + (accent ? ' accent' : '') }, h('div', { class: 'v' }, v), h('div', { class: 'l' }, l));
}

function spark(vals) {
  const W = 90, H = 20;
  if (vals.length < 2) return h('span', { class: 'mono muted' }, '—');
  const min = Math.min(...vals), max = Math.max(...vals), span = max - min || 1;
  const pts = vals.map((v, i) => `${(i / (vals.length - 1)) * W},${H - 2 - ((v - min) / span) * (H - 4)}`).join(' ');
  const [lx, ly] = pts.split(' ').pop().split(',');
  return h('span', { html: `<svg width="${W + 4}" height="${H}" viewBox="-2 0 ${W + 4} ${H}"><polyline points="${pts}" fill="none" stroke="#111" stroke-width="1"/><circle cx="${lx}" cy="${ly}" r="2" fill="#1C3FAA"/></svg>` });
}
