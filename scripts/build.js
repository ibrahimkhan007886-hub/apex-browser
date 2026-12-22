const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');

const edition = (process.argv[2] || 'public').toLowerCase();
if (edition !== 'public' && edition !== 'admin') {
  console.error('Usage: node scripts/build.js <public|admin>');
  process.exit(1);
}

const rootDir = path.join(__dirname, '..');
const editionConfigPath = path.join(rootDir, 'config', 'edition.json');
fs.writeFileSync(editionConfigPath, JSON.stringify({ edition }, null, 2) + '\n', 'utf8');

const builderBin = path.join(
  rootDir,
  'node_modules',
  '.bin',
  process.platform === 'win32' ? 'electron-builder.cmd' : 'electron-builder'
);

const productName = edition === 'admin' ? 'Apex Browser Admin' : 'Apex Browser';
const outputDir = path.join('dist', edition);

const res = spawnSync(
  builderBin,
  [
    '--win',
    'nsis',
    'portable',
    '--x64',
    `--config.productName=${productName}`,
    `--config.directories.output=${outputDir}`,
  ],
  {
    cwd: rootDir,
    stdio: 'inherit',
    shell: process.platform === 'win32',
  }
);

process.exit(res.status ?? 1);
