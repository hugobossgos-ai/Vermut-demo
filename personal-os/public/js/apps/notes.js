import { h, uid } from '../util.js';

const stamp = (ms) => new Date(ms).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });

export default {
  type: 'notes', title: 'Notes', size: [560, 420], flush: true,
  render(ctx) {
    const notes = ctx.data.notes;
    if (!ctx.state.sel || !notes.find((n) => n.id === ctx.state.sel)) ctx.state.sel = notes[0] && notes[0].id;
    const cur = notes.find((n) => n.id === ctx.state.sel);

    const create = () => {
      const n = { id: uid(), title: '', body: '', updated: Date.now() };
      notes.unshift(n);
      ctx.state.sel = n.id;
      ctx.focus('title');
      ctx.update();
    };
    const titleOf = (n) => n.title || n.body.split('\n')[0].slice(0, 40) || 'Untitled';
    const liTitle = {};

    const list = h('div', { class: 'notes-list' },
      h('button', { class: 'note-add', onclick: create }, '+ New note'),
      notes.map((n) => h('button', { class: 'note-li' + (n.id === ctx.state.sel ? ' on' : ''), onclick: () => { ctx.state.sel = n.id; ctx.rerender(); } },
        liTitle[n.id] = h('span', { class: 'nt' }, titleOf(n)),
        h('span', { class: 'nd' }, stamp(n.updated)))));

    let editor;
    if (!cur) {
      editor = h('div', { class: 'note-ed' }, h('div', { class: 'empty', style: { padding: '16px' } }, 'No notes yet.'));
    } else {
      const meta = h('span', {}, '');
      const words = () => { const w = cur.body.trim() ? cur.body.trim().split(/\s+/).length : 0; meta.textContent = `${w} words`; };
      words();
      const touch = () => { cur.updated = Date.now(); liTitle[cur.id].textContent = titleOf(cur); words(); ctx.save(); };
      const title = h('input', { class: 'note-title', placeholder: 'Title', value: cur.title, 'data-k': 'title', oninput: (e) => { cur.title = e.target.value; touch(); } });
      editor = h('div', { class: 'note-ed' },
        title,
        h('textarea', { class: 'note-body', placeholder: 'Write…', 'data-k': 'body', value: cur.body, oninput: (e) => { cur.body = e.target.value; touch(); } }),
        h('div', { class: 'note-meta' }, meta,
          h('button', { class: 'linkish', onclick: () => { if (confirm('Delete this note?')) { notes.splice(notes.indexOf(cur), 1); ctx.update(); } } }, 'Delete')));
    }
    return h('div', { class: 'notes' }, list, editor);
  },
};
