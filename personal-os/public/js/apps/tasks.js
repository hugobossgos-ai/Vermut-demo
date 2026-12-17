import { h, uid } from '../util.js';

export default {
  type: 'tasks', title: 'To do', size: [360, 420],
  render(ctx) {
    const list = ctx.data.tasks;
    const open = list.filter((t) => !t.done);
    const done = list.filter((t) => t.done);

    const add = (e) => {
      e.preventDefault();
      const input = e.target.elements.t;
      const text = input.value.trim();
      if (!text) return;
      list.unshift({ id: uid(), text, done: false, created: Date.now() });
      input.value = '';
      ctx.update();
    };
    const row = (t) => h('div', { class: 'item' + (t.done ? ' done' : '') },
      h('input', { type: 'checkbox', class: 'check', checked: t.done, onchange: () => { t.done = !t.done; t.doneAt = Date.now(); ctx.update(); } }),
      h('span', { class: 't', contenteditable: 'plaintext-only', spellcheck: 'false', 'data-k': 't' + t.id,
        onkeydown: (e) => { if (e.key === 'Enter') { e.preventDefault(); e.target.blur(); } },
        onblur: (e) => { const v = e.target.textContent.trim(); if (v && v !== t.text) { t.text = v; ctx.save(); } } }, t.text),
      h('button', { class: 'x', title: 'Delete', onclick: () => { list.splice(list.indexOf(t), 1); ctx.update(); } }, '×'));

    return h('div', { class: 'app' },
      h('form', { class: 'row', onsubmit: add },
        h('input', { name: 't', class: 'field grow', placeholder: 'Add a task, press Enter', 'data-k': 'new' })),
      h('div', { class: 'row' },
        h('span', { class: 'eyebrow grow' }, `${open.length} open`),
        done.length ? h('button', { class: 'linkish', onclick: () => { ctx.data.tasks = open; ctx.update(); } }, `Clear ${done.length} done`) : null),
      h('div', { class: 'list' },
        open.length ? open.map(row) : h('div', { class: 'empty' }, 'Nothing open.'),
        done.map(row)));
  },
};
