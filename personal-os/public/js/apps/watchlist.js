// Investments — watchlist: ticker, price you check, target, and how far away it is.
import { h, uid, num, fmtNum, fmtDate, todayISO } from '../util.js';

export default {
  type: 'watchlist', title: 'Watchlist', size: [700, 420],
  render(ctx) {
    const list = ctx.data.watchlist;
    const s = ctx.state;
    s.sort = s.sort || 'gap';

    const gap = (w) => (num(w.price) && num(w.target) ? (num(w.target) / num(w.price) - 1) * 100 : null);
    const sorted = [...list].sort((a, b) => {
      if (s.sort === 'ticker') return a.ticker.localeCompare(b.ticker);
      const ga = gap(a), gb = gap(b);
      return (ga == null ? 1e9 : Math.abs(ga)) - (gb == null ? 1e9 : Math.abs(gb));
    });

    const add = (e) => {
      e.preventDefault();
      const f = e.target.elements;
      const t = f.ticker.value.trim().toUpperCase();
      if (!t) return;
      list.push({ id: uid(), ticker: t, name: f.name.value.trim(), price: f.price.value, target: f.target.value, note: '', updated: todayISO() });
      e.target.reset();
      ctx.update();
    };
    const set = (w, key) => (e) => { w[key] = e.target.value; if (key === 'price') w.updated = todayISO(); ctx.update(); };
    const inp = (w, key, o = {}) => h('input', {
      class: 'field' + (o.n ? ' num' : ''), type: o.n ? 'number' : 'text', step: 'any', value: w[key] ?? '', placeholder: o.ph || '',
      style: { width: o.w || '100%', textAlign: o.n ? 'right' : 'left' }, 'data-k': w.id + key, onchange: set(w, key),
    });

    const near = list.filter((w) => { const g = gap(w); return g != null && Math.abs(g) <= 5; }).length;

    return h('div', { class: 'app' },
      h('form', { class: 'row wrap', onsubmit: add },
        h('input', { name: 'ticker', class: 'field', placeholder: 'Ticker', 'data-k': 'new', style: { width: '80px', textTransform: 'uppercase' } }),
        h('input', { name: 'name', class: 'field grow', placeholder: 'Company', style: { minWidth: '110px' } }),
        h('input', { name: 'price', type: 'number', step: 'any', class: 'field', placeholder: 'Price', style: { width: '80px' } }),
        h('input', { name: 'target', type: 'number', step: 'any', class: 'field', placeholder: 'Target', style: { width: '80px' } }),
        h('button', { class: 'btn ghost' }, 'Add')),
      h('div', { class: 'row' },
        h('span', { class: 'eyebrow grow' }, `${list.length} names · ${near} within 5% of target`),
        h('span', { class: 'eyebrow' }, 'Sort'),
        [['gap', 'Closest'], ['ticker', 'A–Z']].map(([k, l]) => h('button', { class: 'linkish' + (s.sort === k ? ' blue' : ''), style: { color: s.sort === k ? 'var(--blue)' : '' }, onclick: () => { s.sort = k; ctx.rerender(); } }, l))),
      list.length ? h('div', { class: 'tbl-scroll' }, h('table', { class: 'tbl' },
        h('thead', {}, h('tr', {}, h('th', {}, 'Ticker'), h('th', {}, 'Company'), h('th', { class: 'r' }, 'Price'), h('th', { class: 'r' }, 'Target'), h('th', { class: 'r' }, 'Gap'), h('th', {}, 'Note'), h('th', {}, 'Checked'), h('th', {}))),
        h('tbody', {}, sorted.map((w) => {
          const g = gap(w);
          return h('tr', {},
            h('td', { style: { fontWeight: 500, fontFamily: 'var(--mono)', fontSize: '12px' } }, w.ticker),
            h('td', {}, inp(w, 'name', { ph: '—' })),
            h('td', {}, inp(w, 'price', { n: true, w: '78px' })),
            h('td', {}, inp(w, 'target', { n: true, w: '78px' })),
            h('td', { class: 'r num ' + (g == null ? 'muted' : Math.abs(g) <= 5 ? 'blue' : '') }, g == null ? '—' : `${g > 0 ? '+' : ''}${fmtNum(g, 1)}%`),
            h('td', {}, inp(w, 'note', { ph: '—' })),
            h('td', { class: 'mono muted', style: { whiteSpace: 'nowrap' } }, w.updated ? fmtDate(w.updated) : '—'),
            h('td', {}, h('button', { class: 'x', onclick: () => { list.splice(list.indexOf(w), 1); ctx.update(); } }, '×')));
        }))))
        : h('div', { class: 'empty' }, 'Add a ticker to start your watchlist.'),
      h('div', { class: 'mono muted', style: { marginTop: 'auto' } }, 'Prices are typed in by you — nothing is fetched. “Gap” = how much the price must move to hit your target.'));
  },
};
