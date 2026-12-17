// macOS: npm sometimes installs node-pty's helper without "execute" permission,
// which makes every terminal fail with "posix_spawnp failed". This fixes that.
const fs = require('fs');
const path = require('path');
const dir = path.join(__dirname, '..', 'node_modules', 'node-pty', 'prebuilds');
if (fs.existsSync(dir)) {
  for (const arch of fs.readdirSync(dir)) {
    const helper = path.join(dir, arch, 'spawn-helper');
    try { if (fs.existsSync(helper)) fs.chmodSync(helper, 0o755); } catch {}
  }
}
