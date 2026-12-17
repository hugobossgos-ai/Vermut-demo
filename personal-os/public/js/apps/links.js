import { h, uid } from '../util.js';

const host = (u) => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch { return u; } };
const normal = (u) => (/^[a-z]+:\/\//i.test(u) ? u : 'https://' + u);

export default {
  type: 'links', title: 'Links', size: [380, 380],
  render(ctx) {
    const links = ctx.data.links;
    const add = (e) => {
      e.preventDefault();
      const f = e.target.elements;
      const url = f.url.value.trim();
      if (!url) return;
      links.push({ id: uid(), url: normal(url), title: f.title.value.trim() || host(normal(url)) });
      f.url.value = ''; f.title.value = '';
      ctx.update();
    };
    return h('div', { class: 'app' },
      h('form', { class: 'row wrap', onsubmit: add },
        h('input', { name: 'url', class: 'field grow', placeholder: 'Paste a link', 'data-k': 'url', style: { minWidth: '140px' } }),
        h('input', { name: 'title', class: 'field', placeholder: 'Name (optional)', style: { width: '120px' } }),
        h('button', { class: 'btn ghost' }, 'Add')),
      h('div', { class: 'list' },
        links.length ? links.map((l, i) => h('div', { class: 'item' },
          h('span', { class: 'mono muted', style: { width: '18px' } }, String(i + 1).padStart(2, '0')),
          h('a', { class: 't', href: l.url, target: '_blank', rel: 'noopener', style: { textDecoration: 'none' } },
            h('span', {}, l.title), ' ', h('span', { class: 'mono muted' }, host(l.url))),
          h('button', { class: 'x', title: 'Remove', onclick: () => { links.splice(i, 1); ctx.update(); } }, '×')))
          : h('div', { class: 'empty' }, 'No links yet.')));
  },
};
