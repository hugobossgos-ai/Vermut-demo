// KIHL Personal OS — local server.
// Serves the app, saves your data to ./data/db.json and runs real terminals (node-pty).
// It only listens on your own laptop (127.0.0.1) — nothing is reachable from the internet.

const fs = require('fs');
const os = require('os');
const path = require('path');
const http = require('http');
const { execFile } = require('child_process');
const express = require('express');
const { WebSocketServer } = require('ws');
const pty = require('node-pty');

const ROOT = __dirname;
const DATA_DIR = path.join(ROOT, 'data');
const DB_FILE = path.join(DATA_DIR, 'db.json');
const CONFIG_FILE = path.join(ROOT, 'config.json');
const WORKSPACES = ['KIHL', 'Studies', 'Training', 'Investments', 'Admin'];

// ---------- config ----------
const config = { port: 4711, baseFolder: path.join(os.homedir(), 'PersonalOS'), folders: {}, openBrowser: true };
if (fs.existsSync(CONFIG_FILE)) {
  try { Object.assign(config, JSON.parse(fs.readFileSync(CONFIG_FILE, 'utf8'))); }
  catch (e) { console.error('  config.json has a typo, using defaults:', e.message); }
}
const expandHome = (p) => (p.startsWith('~') ? path.join(os.homedir(), p.slice(1)) : p);
const folderFor = (ws) => path.resolve(expandHome(config.folders[ws] || path.join(config.baseFolder, ws)));
for (const ws of WORKSPACES) fs.mkdirSync(folderFor(ws), { recursive: true });
fs.mkdirSync(DATA_DIR, { recursive: true });

// ---------- data ----------
function readDb() {
  try { return JSON.parse(fs.readFileSync(DB_FILE, 'utf8')); } catch { return null; }
}
function writeDb(obj) {
  const tmp = DB_FILE + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(obj, null, 2));
  fs.renameSync(tmp, DB_FILE); // atomic: never leaves a half-written file
}
// One safety copy per day, kept for 14 days.
if (fs.existsSync(DB_FILE)) {
  const day = new Date().toISOString().slice(0, 10);
  const bdir = path.join(DATA_DIR, 'backups');
  fs.mkdirSync(bdir, { recursive: true });
  const target = path.join(bdir, `db-${day}.json`);
  if (!fs.existsSync(target)) fs.copyFileSync(DB_FILE, target);
  fs.readdirSync(bdir).sort().slice(0, -14).forEach((f) => fs.unlinkSync(path.join(bdir, f)));
}

// ---------- security: only this app (on this laptop) may talk to the server ----------
const allowedHosts = new Set([`localhost:${config.port}`, `127.0.0.1:${config.port}`]);
const allowedOrigins = new Set([...allowedHosts].map((h) => `http://${h}`));
function trusted(req) {
  if (!allowedHosts.has(req.headers.host)) return false; // blocks DNS-rebinding tricks
  const origin = req.headers.origin;
  if (req.method === 'GET' && !req.headers.upgrade) return true;
  return !!origin && allowedOrigins.has(origin); // blocks other websites
}

const app = express();
app.disable('x-powered-by');
app.use((req, res, next) => (trusted(req) ? next() : res.status(403).send('Forbidden')));
app.use(express.json({ limit: '20mb' }));
app.use(express.text({ limit: '20mb', type: 'text/plain' })); // sendBeacon on close

app.use('/vendor/xterm', express.static(path.join(ROOT, 'node_modules/@xterm/xterm')));
app.use('/vendor/addon-fit', express.static(path.join(ROOT, 'node_modules/@xterm/addon-fit')));
app.use('/vendor/addon-web-links', express.static(path.join(ROOT, 'node_modules/@xterm/addon-web-links')));
app.use(express.static(path.join(ROOT, 'public')));

app.get('/api/meta', (req, res) => {
  res.json({
    workspaces: WORKSPACES.map((name) => ({ name, folder: folderFor(name) })),
    platform: process.platform,
    user: os.userInfo().username,
  });
});
app.get('/api/data', (req, res) => res.json(readDb()));
const saveHandler = (req, res) => {
  const body = typeof req.body === 'string' ? JSON.parse(req.body) : req.body;
  if (!body || typeof body !== 'object' || !body.workspaces) return res.status(400).end();
  writeDb(body);
  res.json({ ok: true });
};
app.put('/api/data', saveHandler);
app.post('/api/data', saveHandler);

app.post('/api/open-folder', (req, res) => {
  const ws = req.body && req.body.ws;
  if (!WORKSPACES.includes(ws)) return res.status(400).end();
  const cmd = process.platform === 'darwin' ? 'open' : process.platform === 'win32' ? 'explorer' : 'xdg-open';
  execFile(cmd, [folderFor(ws)], () => {});
  res.json({ ok: true });
});

// ---------- terminals ----------
const server = http.createServer(app);
const wss = new WebSocketServer({ noServer: true });
server.on('upgrade', (req, socket, head) => {
  if (!req.url.startsWith('/pty') || !trusted(req)) { socket.destroy(); return; }
  wss.handleUpgrade(req, socket, head, (ws) => wss.emit('connection', ws));
});

function shellCommand(mode, hasPrompt) {
  if (process.platform === 'win32') {
    const shell = 'powershell.exe';
    const run = mode === 'claude' ? (hasPrompt ? 'claude $env:KIHL_PROMPT\r' : 'claude\r') : '';
    return { shell, args: ['-NoLogo'], run };
  }
  const shell = process.env.SHELL || (process.platform === 'darwin' ? '/bin/zsh' : '/bin/bash');
  // "-l" = login shell, so your normal PATH (and the `claude` command) is available.
  const run = mode === 'claude' ? (hasPrompt ? 'claude "$KIHL_PROMPT"\r' : 'claude\r') : '';
  return { shell, args: ['-l'], run };
}

let live = 0;
wss.on('connection', (sock) => {
  let term = null;
  const send = (msg) => sock.readyState === 1 && sock.send(JSON.stringify(msg));

  sock.on('message', (raw) => {
    let msg;
    try { msg = JSON.parse(raw); } catch { return; }

    if (msg.type === 'spawn' && !term) {
      if (!WORKSPACES.includes(msg.ws)) return;
      const prompt = typeof msg.prompt === 'string' ? msg.prompt.slice(0, 20000) : '';
      const { shell, args, run } = shellCommand(msg.mode === 'shell' ? 'shell' : 'claude', !!prompt);
      const env = { ...process.env, TERM: 'xterm-256color', COLORTERM: 'truecolor', KIHL_WORKSPACE: msg.ws };
      if (prompt) env.KIHL_PROMPT = prompt;
      try {
        term = pty.spawn(shell, args, {
          name: 'xterm-256color',
          cols: Math.max(20, msg.cols | 0 || 80),
          rows: Math.max(5, msg.rows | 0 || 24),
          cwd: folderFor(msg.ws),
          env,
        });
      } catch (e) {
        send({ t: 'o', d: `\r\nCould not start a terminal: ${e.message}\r\n` });
        return;
      }
      live++;
      term.onData((d) => send({ t: 'o', d }));
      term.onExit(({ exitCode }) => { live--; send({ t: 'x', code: exitCode }); term = null; });
      if (run) term.write(run);
      send({ t: 'ready', cwd: folderFor(msg.ws) });
    } else if (msg.type === 'input' && term) {
      term.write(String(msg.data));
    } else if (msg.type === 'resize' && term) {
      try { term.resize(Math.max(20, msg.cols | 0), Math.max(5, msg.rows | 0)); } catch {}
    }
  });

  sock.on('close', () => { if (term) { try { term.kill(); } catch {} } });
});

server.on('error', (e) => {
  if (e.code === 'EADDRINUSE') {
    console.log(`\n  Personal OS already seems to be running. Open http://localhost:${config.port}\n`);
    process.exit(0);
  }
  throw e;
});

server.listen(config.port, '127.0.0.1', () => {
  const url = `http://localhost:${config.port}`;
  console.log(`\n  KIHL — Personal OS is running.\n\n  Open:     ${url}\n  Folders:  ${config.baseFolder}\n  Data:     ${DB_FILE}\n\n  Keep this window open. Press Ctrl+C to stop.\n`);
  if (config.openBrowser && !process.env.KIHL_NO_BROWSER) {
    const cmd = process.platform === 'darwin' ? 'open' : process.platform === 'win32' ? 'cmd' : 'xdg-open';
    const args = process.platform === 'win32' ? ['/c', 'start', '', url] : [url];
    execFile(cmd, args, () => {});
  }
});

const shutdown = () => { console.log('\n  Stopped. Your data is saved.\n'); process.exit(0); };
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
