// Studies — exams and deadlines on a month calendar, with a countdown list.
import { h, uid, toISO, todayISO, fromISO, daysUntil, fmtDate, MONTHS } from '../util.js';

const TYPES = { exam: 'Exam', deadline: 'Deadline', other: 'Other' };

export default {
  type: 'calendar', title: 'Exams & deadlines', size: [820, 520],
  render(ctx) {
    const events = ctx.data.events;
    const s = ctx.state;
    const now = new Date();
    if (s.y == null) { s.y = now.getFullYear(); s.m = now.getMonth(); s.sel = todayISO(); s.type = 'exam'; s.course = ''; }

    const byDate = {};
    for (const e of events) (byDate[e.date] = byDate[e.date] || []).push(e);
    Object.values(byDate).forEach((l) => l.sort((a, b) => (a.time || '').localeCompare(b.time || '')));

    // Month grid starts on Monday.
    const first = new Date(s.y, s.m, 1);
    const start = new Date(s.y, s.m, 1 - ((first.getDay() + 6) % 7));
    const today = todayISO();
    const days = [];
    for (let i = 0; i < 42; i++) {
      const d = new Date(start.getFullYear(), start.getMonth(), start.getDate() + i);
      if (i >= 35 && d.getMonth() !== s.m) break;
      const iso = toISO(d);
      days.push(h('button', {
        class: 'cal-day' + (d.getMonth() !== s.m ? ' out' : '') + (iso === today ? ' today' : '') + (iso === s.sel ? ' sel' : ''),
        onclick: () => { s.sel = iso; ctx.rerender(); },
      }, h('span', { class: 'd' }, d.getDate()),
        (byDate[iso] || []).slice(0, 3).map((e) => h('span', { class: `cal-ev ${e.type}${e.done ? ' done' : ''}`, title: e.title }, e.title)),
        (byDate[iso] || []).length > 3 ? h('span', { class: 'mono muted' }, `+${byDate[iso].length - 3}`) : null));
    }
    const shift = (n) => { const d = new Date(s.y, s.m + n, 1); s.y = d.getFullYear(); s.m = d.getMonth(); ctx.rerender(); };

    const add = (e) => {
      e.preventDefault();
      const f = e.target.elements;
      if (!f.title.value.trim() || !f.date.value) return;
      events.push({ id: uid(), title: f.title.value.trim(), date: f.date.value, time: f.time.value, type: f.type.value, course: f.course.value.trim(), done: false });
      s.sel = f.date.value; s.type = f.type.value; s.course = f.course.value.trim();
      ctx.update();
    };

    const upcoming = events.filter((e) => !e.done && e.date >= today).sort((a, b) => (a.date + (a.time || '')).localeCompare(b.date + (b.time || '')));
    const overdue = events.filter((e) => !e.done && e.date < today && e.type === 'deadline');
    const nextExam = upcoming.find((e) => e.type === 'exam');

    const evRow = (e) => {
      const d = daysUntil(e.date);
      return h('div', { class: 'item' + (e.done ? ' done' : '') },
        h('input', { type: 'checkbox', class: 'check', checked: e.done, title: 'Done', onchange: () => { e.done = !e.done; ctx.update(); } }),
        h('div', { class: 't' },
          h('div', {}, e.title),
          h('div', { class: 'mono muted' }, `${TYPES[e.type]}${e.course ? ' · ' + e.course : ''} · ${fmtDate(e.date, true)}${e.time ? ' ' + e.time : ''}`)),
        h('div', { class: 'countdown' + (e.type === 'exam' ? ' blue' : '') }, d < 0 ? Math.abs(d) : d, h('small', {}, d < 0 ? 'days late' : d === 1 ? 'day' : 'days')),
        h('button', { class: 'x', onclick: () => { events.splice(events.indexOf(e), 1); ctx.update(); } }, '×'));
    };
    const selList = byDate[s.sel] || [];

    return h('div', { class: 'app' },
      h('form', { class: 'row wrap', onsubmit: add },
        h('input', { name: 'title', class: 'field grow', placeholder: 'Exam or deadline', 'data-k': 'new', style: { minWidth: '140px' } }),
        h('input', { name: 'course', class: 'field', placeholder: 'Course', value: s.course, style: { width: '100px' } }),
        h('select', { name: 'type', class: 'field' }, Object.entries(TYPES).map(([v, l]) => h('option', { value: v, selected: v === s.type }, l))),
        h('input', { name: 'date', type: 'date', class: 'field', value: s.sel }),
        h('input', { name: 'time', type: 'time', class: 'field' }),
        h('button', { class: 'btn ghost' }, 'Add')),
      h('div', { class: 'cal-wrap' },
        h('div', {},
          h('div', { class: 'row', style: { marginBottom: '10px' } },
            h('span', { style: { fontSize: '17px', fontWeight: 500 } }, MONTHS[s.m]), h('span', { class: 'muted num' }, s.y),
            h('span', { class: 'grow' }),
            h('button', { class: 'btn ghost', onclick: () => shift(-1) }, '←'),
            h('button', { class: 'btn ghost', onclick: () => { s.y = now.getFullYear(); s.m = now.getMonth(); s.sel = today; ctx.rerender(); } }, 'Today'),
            h('button', { class: 'btn ghost', onclick: () => shift(1) }, '→')),
          h('div', { class: 'cal-grid', style: { border: 0 } }, ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d) => h('div', { class: 'cal-dow' }, d))),
          h('div', { class: 'cal-grid' }, days),
          h('div', { style: { marginTop: '12px' } },
            h('div', { class: 'eyebrow' }, fmtDate(s.sel, true)),
            selList.length ? h('div', { class: 'list' }, selList.map(evRow)) : h('div', { class: 'empty' }, 'Nothing on this day.'))),
        h('div', {},
          nextExam ? h('div', { style: { borderTop: '1px solid var(--ink)', paddingTop: '10px', marginBottom: '18px' } },
            h('div', { class: 'eyebrow' }, 'Next exam'),
            h('div', { style: { fontSize: '44px', lineHeight: 1, color: 'var(--blue)', margin: '8px 0 4px', fontVariantNumeric: 'tabular-nums' } }, daysUntil(nextExam.date),
              h('span', { style: { fontSize: '13px', color: 'var(--grey)', marginLeft: '6px' } }, 'days')),
            h('div', {}, nextExam.title), h('div', { class: 'mono muted' }, fmtDate(nextExam.date, true))) : null,
          overdue.length ? h('div', { style: { marginBottom: '14px' } }, h('div', { class: 'eyebrow' }, 'Overdue'), h('div', { class: 'list' }, overdue.map(evRow))) : null,
          h('div', { class: 'eyebrow' }, 'Coming up'),
          upcoming.length ? h('div', { class: 'list' }, upcoming.slice(0, 12).map(evRow)) : h('div', { class: 'empty' }, 'Nothing coming up.'))));
  },
};
