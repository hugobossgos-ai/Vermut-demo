// KIHL — Drop tracker: drops → pieces, with status and numbers.
import { h, uid, num, fmtNum, fmtMoney, fmtDate, daysUntil } from '../util.js';

const DROP_STATUS = ['Planning', 'Sampling', 'Production', 'Ready', 'Live', 'Sold out', 'Archived'];
const PIECE_STATUS = ['Design', 'Pattern', 'Sample', 'Approved', 'Production', 'Ready', 'Live'];

export default {
  type: 'drops', title: 'Drops', size: [760, 470],
  render(ctx) {
    const drops = ctx.data.drops;
    if (!drops.find((d) => d.id === ctx.state.sel)) ctx.state.sel = drops[0] && drops[0].id;
    const drop = drops.find((d) => d.id === ctx.state.sel);

    const newDrop = () => {
      const d = { id: uid(), name: `Drop ${String(drops.length + 1).padStart(2, '0')}`, date: '', status: 'Planning', pieces: [] };
      drops.push(d); ctx.state.sel = d.id; ctx.update();
    };

    const tabs = h('div', { class: 'tabs' },
      drops.map((d) => h('button', { class: 'tab' + (d === drop ? ' on' : ''), onclick: () => { ctx.state.sel = d.id; ctx.rerender(); } }, d.name || 'Untitled')),
      h('button', { class: 'tab', onclick: newDrop }, '+ Drop'));

    if (!drop) return h('div', { class: 'app' }, tabs, h('div', { class: 'empty' }, 'No drops yet. Start one with “+ Drop”.'));

    const set = (obj, key, numeric) => (e) => { obj[key] = numeric ? num(e.target.value) : e.target.value; ctx.update(); };
    const P = drop.pieces;
    const t = P.reduce((a, p) => ({
      units: a.units + num(p.units), sold: a.sold + num(p.sold),
      rev: a.rev + num(p.sold) * num(p.price), margin: a.margin + num(p.sold) * (num(p.price) - num(p.cost)),
      ready: a.ready + (['Ready', 'Live'].includes(p.status) ? 1 : 0),
    }), { units: 0, sold: 0, rev: 0, margin: 0, ready: 0 });
    const through = t.units ? (t.sold / t.units) * 100 : 0;
    const dleft = drop.date ? daysUntil(drop.date) : null;

    const head = h('div', { class: 'row wrap', style: { gap: '14px' } },
      h('input', { class: 'field', style: { fontSize: '17px', fontWeight: 500, width: '180px' }, value: drop.name, 'data-k': 'dname', onchange: set(drop, 'name') }),
      h('label', { class: 'row' }, h('span', { class: 'eyebrow' }, 'Release'),
        h('input', { type: 'date', class: 'field', value: drop.date, 'data-k': 'ddate', onchange: set(drop, 'date') })),
      h('select', { class: 'field', 'data-k': 'dstatus', onchange: set(drop, 'status') },
        DROP_STATUS.map((s) => h('option', { selected: s === drop.status }, s))),
      h('span', { class: 'grow' }),
      dleft != null ? h('span', { class: 'pill ' + (dleft >= 0 && dleft <= 14 ? 'bfill' : 'ink') },
        dleft > 0 ? `${dleft} days to release` : dleft === 0 ? 'Release today' : `Released ${fmtDate(drop.date)}`) : null);

    const stats = h('div', { class: 'stats' },
      stat(P.length, 'Pieces'), stat(`${t.ready}/${P.length}`, 'Ready'),
      stat(fmtNum(t.units), 'Units'), stat(fmtNum(t.sold), 'Sold'),
      stat(fmtNum(through) + '%', 'Sell-through', true), stat(fmtMoney(t.rev), 'Revenue'), stat(fmtMoney(t.margin), 'Margin'));

    const cell = (p, key, opts = {}) => h('td', { class: opts.numeric ? 'r' : '' },
      h('input', { class: 'field' + (opts.numeric ? ' num' : ''), type: opts.numeric ? 'number' : 'text', min: opts.numeric ? 0 : null, step: 'any',
        style: opts.numeric ? { textAlign: 'right', width: opts.w || '64px' } : {}, placeholder: opts.ph || '',
        value: p[key] ?? '', 'data-k': p.id + key, onchange: set(p, key, opts.numeric) }));

    const table = h('div', { class: 'tbl-scroll' }, h('table', { class: 'tbl' },
      h('thead', {}, h('tr', {},
        h('th', {}, 'Piece'), h('th', {}, 'Colour'), h('th', {}, 'Status'),
        h('th', { class: 'r' }, 'Units'), h('th', { class: 'r' }, 'Sold'), h('th', { class: 'r' }, 'Price €'), h('th', { class: 'r' }, 'Cost €'),
        h('th', { class: 'r' }, 'Revenue'), h('th', {}))),
      h('tbody', {}, P.map((p) => h('tr', {},
        cell(p, 'name', { ph: 'Piece name' }), cell(p, 'colour', { ph: '—' }),
        h('td', {}, h('select', { class: 'field', 'data-k': p.id + 'st', onchange: set(p, 'status') },
          PIECE_STATUS.map((s) => h('option', { selected: s === p.status }, s)))),
        cell(p, 'units', { numeric: true }), cell(p, 'sold', { numeric: true }),
        cell(p, 'price', { numeric: true }), cell(p, 'cost', { numeric: true }),
        h('td', { class: 'r num' }, fmtMoney(num(p.sold) * num(p.price))),
        h('td', {}, h('button', { class: 'x', title: 'Remove piece', onclick: () => { P.splice(P.indexOf(p), 1); ctx.update(); } }, '×'))))),
      P.length ? h('tfoot', {}, h('tr', {},
        h('td', { class: 'eyebrow', colspan: 3 }, 'Total'),
        h('td', { class: 'r num' }, fmtNum(t.units)), h('td', { class: 'r num' }, fmtNum(t.sold)),
        h('td', {}), h('td', {}), h('td', { class: 'r num' }, fmtMoney(t.rev)), h('td', {}))) : null));

    const addPiece = () => {
      const p = { id: uid(), name: '', colour: '', status: 'Design', units: '', sold: '', price: '', cost: '' };
      P.push(p); ctx.focus(p.id + 'name'); ctx.update();
    };

    return h('div', { class: 'app' }, tabs, head, stats, table,
      h('div', { class: 'row' },
        h('button', { class: 'btn', onclick: addPiece }, '+ Piece'),
        h('span', { class: 'grow' }),
        h('button', { class: 'linkish', onclick: () => { if (confirm(`Delete ${drop.name} and all its pieces?`)) { drops.splice(drops.indexOf(drop), 1); ctx.update(); } } }, 'Delete drop')));
  },
};

function stat(v, l, accent) {
  return h('div', { class: 'stat' + (accent ? ' accent' : '') }, h('div', { class: 'v' }, v), h('div', { class: 'l' }, l));
}
