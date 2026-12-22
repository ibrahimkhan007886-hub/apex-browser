const { spawn } = require('child_process');
const path = require('path');
const fs = require('fs');

const editionArg = (process.argv[2] || '').toLowerCase();
const env = { ...process.env };
if (editionArg === 'public' || editionArg === 'admin') {
  env.APEX_EDITION = editionArg;
}

const electronBin = path.join(
  __dirname,
  '..',
  'node_modules',
  'electron',
  'dist',
  process.platform === 'win32' ? 'electron.exe' : 'electron'
);

if (!fs.existsSync(electronBin)) {
  console.error('Electron binary not found at:', electronBin);
  console.error('Run: node node_modules/electron/install.js');
  console.error('Or run the Local Web Dashboard right now with: npm.cmd run start:web');
  process.exit(1);
}

const child = spawn(electronBin, ['.'], {
  cwd: path.join(__dirname, '..'),
  env,
  stdio: 'inherit',
});

child.on('exit', (code) => process.exit(code ?? 0));
