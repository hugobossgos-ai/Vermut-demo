// KIHL — Sneak-peek progress: each teaser moves through fixed stages.
import { h, uid, fmtDate, daysUntil, todayISO } from '../util.js';

export const STAGES = ['Concept', 'Shoot', 'Edit', 'Copy', 'Scheduled', 'Posted'];

export default {
  type: 'peeks', title: 'Sneak peeks', size: [440, 440],
  render(ctx) {
    const peeks = ctx.data.peeks;
    const drops = ctx.data.drops;
    const pct = (p) => Math.round((p.stages.filter(Boolean).length / STAGES.length) * 100);
    const avg = peeks.length ? Math.round(peeks.reduce((a, p) => a + pct(p), 0) / peeks.length) : 0;
    const posted = peeks.filter((p) => p.stages[STAGES.length - 1]).length;
    const sorted = [...peeks].sort((a, b) => (a.date || '9').localeCompare(b.date || '9'));

    const add = (e) => {
      e.preventDefault();
      const f = e.target.elements;
      if (!f.title.value.trim()) return;
      peeks.push({ id: uid(), title: f.title.value.trim(), date: f.date.value, drop: f.drop.value, stages: STAGES.map(() => false) });
      f.title.value = '';
      ctx.update();
    };

    return h('div', { class: 'app' },
      h('div', {},
        h('div', { class: 'row', style: { justifyContent: 'space-between', marginBottom: '6px' } },
          h('span', { class: 'eyebrow' }, 'Overall progress'),
          h('span', { class: 'num' }, `${avg}% · ${posted}/${peeks.length} posted`)),
        h('div', { class: 'bar' }, h('i', { style: { width: avg + '%' } }))),
      h('form', { class: 'row wrap', onsubmit: add },
        h('input', { name: 'title', class: 'field grow', placeholder: 'New sneak peek', 'data-k': 'new', style: { minWidth: '130px' } }),
        h('input', { name: 'date', type: 'date', class: 'field', value: todayISO() }),
        h('select', { name: 'drop', class: 'field' }, h('option', { value: '' }, 'No drop'), drops.map((d) => h('option', { value: d.name }, d.name))),
        h('button', { class: 'btn ghost' }, 'Add')),
      sorted.length ? h('div', {}, sorted.map((p) => {
        const d = p.date ? daysUntil(p.date) : null;
        const last = p.stages.lastIndexOf(true);
        return h('div', { class: 'peek' },
          h('div', { class: 'row' },
            h('span', { class: 'grow', style: { fontWeight: 500 } }, p.title),
            p.drop ? h('span', { class: 'pill' }, p.drop) : null,
            h('span', { class: 'mono ' + (d != null && d >= 0 && d <= 3 && !p.stages[5] ? 'blue' : 'muted') }, p.date ? fmtDate(p.date) : 'No date'),
            h('button', { class: 'x', onclick: () => { peeks.splice(peeks.indexOf(p), 1); ctx.update(); } }, '×')),
          h('div', { class: 'stages' }, STAGES.map((s, i) => h('button', {
            class: 'stage' + (p.stages[i] ? ' on' : '') + (i === last ? ' last' : ''),
            onclick: () => { p.stages[i] = !p.stages[i]; ctx.update(); },
          }, s))),
          h('div', { class: 'bar ink' }, h('i', { style: { width: pct(p) + '%' } })));
      })) : h('div', { class: 'empty' }, 'No sneak peeks planned.'));
  },
};
