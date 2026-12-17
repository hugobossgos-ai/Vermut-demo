// Runs before the app starts: installs the building blocks the first time.
const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');
const root = path.join(__dirname, '..');

const [major] = process.versions.node.split('.').map(Number);
if (major < 18) {
  console.error(`\n  Node.js ${process.versions.node} is too old. Install the LTS version from https://nodejs.org and try again.\n`);
  process.exit(1);
}
if (!fs.existsSync(path.join(root, 'node_modules', 'node-pty'))) {
  console.log('\n  First start: installing building blocks (takes a minute)…\n');
  execSync('npm install --no-audit --no-fund', { cwd: root, stdio: 'inherit' });
}
require('./fix-pty.js');
