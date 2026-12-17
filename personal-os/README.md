# KIHL — Personal OS

A private desktop for your laptop: five workspaces, movable windows, and real Claude Code sessions.
Everything stays on your computer.

---

## Start it (one command)

**First time only:** install **Node.js** (the "LTS" button) from https://nodejs.org.
Claude Code must also be installed and logged in (`claude` works in your Terminal).

Then, every time:

- **Mac:** double-click **`Start Personal OS.command`** in this folder.
  (The very first time, macOS may block it: right-click → Open → Open.)
- **Windows:** double-click **`Start Personal OS.bat`**.
- **Or in Terminal**, inside this folder:

  ```
  npm start
  ```

The first start takes about a minute (it downloads its building blocks). After that it opens
**http://localhost:4711** in your browser by itself. Keep the black Terminal window open while
you work; close it (or press `Ctrl+C`) to stop the app.

---

## What each step does

1. **Node.js** is the engine that runs the app on your laptop. You install it once.
2. **`npm start`** (or double-clicking the start file) does three things:
   - the first time only, it downloads the parts the app is built from (into `node_modules/`);
   - it starts a small local server, reachable **only from your own laptop**;
   - it opens the app in your browser.
3. **Your data** is saved automatically to `data/db.json` while you type. A safety copy is made
   once a day in `data/backups/` (the last 14 days are kept).
4. **Workspace folders**: each workspace has its own folder, in your home folder under
   `PersonalOS/` (e.g. `PersonalOS/KIHL`). Every Claude session or terminal you open in a workspace
   starts in that folder, so Claude works on that workspace's files. "Folder ↗" in the sidebar opens it.

---

## Using it

| Where | What |
|---|---|
| Sidebar | Switch workspace (or `Alt+1` … `Alt+5`). "Open in …" lists that workspace's windows. |
| Windows | Drag by the top bar. Resize from any edge or corner. Double-click the bar for full size. Positions are remembered. |
| **New Claude session** | A real terminal running `claude` in the workspace folder. Open as many as you like, in any workspace; they keep running when you switch workspace. Shortcut `Alt+N`. |
| **Plain terminal** | Same, without starting Claude. |
| **Talk to Claude** (bottom bar) | Type and press Enter: a new Claude session starts with your message, in the current workspace. `Alt+K` jumps to it. |

Every workspace has **To do**, **Notes** and **Links**. Extra windows:

- **KIHL** — *Drops*: one tab per drop, pieces with colour, status, units, sold, price and cost;
  totals for sell-through, revenue and margin. *Sneak peeks*: each teaser moves through
  Concept → Shoot → Edit → Copy → Scheduled → Posted, with overall progress.
- **Studies** — *Exams & deadlines*: month calendar, countdown to the next exam, overdue deadlines.
- **Training** — *Workout log*: date, exercise, kg, sets × reps. Your last entry stays filled in, so
  the next set is one Enter away. PRs are marked; *Progress* shows best and trend per exercise.
- **Investments** — *Watchlist*: ticker, price, target and the gap between them. Prices are typed
  in by you; nothing is fetched from the internet.

Good to know: closing a Claude window or reloading the page ends that session (the app asks first).
Your to-dos, notes and other data are never affected by that.

---

## Optional settings

Copy `config.example.json` to `config.json` and edit it to choose your own folders
(e.g. point KIHL to an existing folder), change the port, or stop the browser opening by itself.
Restart the app afterwards.

## If something goes wrong

- **"command not found: claude"** inside a Claude window → install Claude Code, then restart the app.
- **"Personal OS already seems to be running"** → it is; just open http://localhost:4711.
- **Mac: "posix_spawnp failed"** → run `npm install` once in this folder, then start again.
- **Anything else** → close the Terminal window, double-click the start file again.

## For the curious: how it is built

- `server.js` — local server: saves data, runs terminals with **node-pty**, only accepts requests from this app on `localhost`.
- `public/` — the app itself (plain HTML, CSS and JavaScript, no build step). Terminals are drawn with **xterm.js**.
- `public/js/apps/` — one file per window type. Adding a window = adding a file there and listing it in `index.js`.
