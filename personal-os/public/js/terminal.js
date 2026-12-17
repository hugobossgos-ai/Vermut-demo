// A terminal window: a real shell on your laptop (node-pty), shown with xterm.js.
// Mode "claude" types `claude` for you, so a Claude Code session starts in the workspace folder.

const THEME = {
  background: '#111111', foreground: '#ECEAE4', cursor: '#ECEAE4', cursorAccent: '#111111',
  selectionBackground: 'rgba(76,110,230,.45)',
  black: '#111111', brightBlack: '#5E5D59',
  red: '#E0E0DC', brightRed: '#FFFFFF',          // kept monochrome on purpose
  green: '#BDBBB5', brightGreen: '#E6E4DE',
  yellow: '#D4D2CC', brightYellow: '#F2F0EB',
  blue: '#5B7BE0', brightBlue: '#8AA3F0',         // KIHL blue, lifted for a dark ground
  magenta: '#A9A7A1', brightMagenta: '#D4D2CC',
  cyan: '#9FB2EE', brightCyan: '#C4D0F5',
  white: '#ECEAE4', brightWhite: '#FFFFFF',
};

export function mountTerminal(win, { ws, mode, prompt, onState }) {
  const wrap = document.createElement('div');
  wrap.className = 'term-wrap';
  const restart = document.createElement('button');
  restart.className = 'term-ended';
  restart.textContent = 'Session ended — start again';
  win.body.append(wrap, restart);

  const FitAddon = window.FitAddon.FitAddon || window.FitAddon;
  const WebLinksAddon = window.WebLinksAddon.WebLinksAddon || window.WebLinksAddon;

  const term = new window.Terminal({
    fontFamily: '"SF Mono", ui-monospace, Menlo, "JetBrains Mono", Consolas, monospace',
    fontSize: 12.5, lineHeight: 1.2, letterSpacing: 0,
    cursorBlink: true, cursorStyle: 'bar', allowProposedApi: true,
    scrollback: 5000, theme: THEME, macOptionIsMeta: true,
  });
  const fit = new FitAddon();
  term.loadAddon(fit);
  term.loadAddon(new WebLinksAddon((e, uri) => window.open(uri, '_blank', 'noopener')));
  term.open(wrap);

  let sock = null;
  let firstPrompt = prompt;

  const send = (m) => sock && sock.readyState === 1 && sock.send(JSON.stringify(m));
  const safeFit = () => {
    if (!wrap.offsetWidth || !wrap.offsetHeight) return; // hidden workspace
    try { fit.fit(); } catch {}
  };

  function connect() {
    restart.classList.remove('show');
    safeFit();
    sock = new WebSocket(`ws://${location.host}/pty`);
    sock.onopen = () => send({ type: 'spawn', ws, mode, prompt: firstPrompt || '', cols: term.cols, rows: term.rows });
    firstPrompt = ''; // a restart begins a clean session
    sock.onmessage = (ev) => {
      const m = JSON.parse(ev.data);
      if (m.t === 'o') term.write(m.d);
      else if (m.t === 'ready') onState('live');
      else if (m.t === 'x') { onState('ended'); restart.classList.add('show'); }
    };
    sock.onclose = () => { onState('ended'); restart.classList.add('show'); };
  }

  term.onData((d) => send({ type: 'input', data: d }));
  term.onResize(({ cols, rows }) => send({ type: 'resize', cols, rows }));
  restart.onclick = () => { if (sock) sock.onclose = null; sock && sock.close(); term.reset(); connect(); term.focus(); };

  let raf = 0;
  const refit = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(safeFit); };

  connect();
  setTimeout(() => term.focus(), 50);

  return {
    refit,
    focus: () => term.focus(),
    dispose() { if (sock) { sock.onclose = null; sock.close(); } term.dispose(); },
  };
}
