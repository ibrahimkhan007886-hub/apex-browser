const { spawn } = require('child_process');
const { startWebServer } = require('../src/main/web-server');

const editionArg = (process.argv[2] || '').toLowerCase();
if (editionArg === 'public' || editionArg === 'admin') {
  process.env.APEX_EDITION = editionArg;
}

const port = Number(process.env.APEX_PORT) || 4789;
const { server, browserManager } = startWebServer({ port });

server.listen(port, '127.0.0.1', () => {
  const url = `http://127.0.0.1:${port}`;
  console.log(`Apex Browser Local Web Dashboard running at ${url}`);
  if (process.platform === 'win32') {
    spawn('cmd', ['/c', 'start', '', url], { detached: true, stdio: 'ignore' }).unref();
  }
});

process.on('SIGINT', async () => {
  await browserManager.stopAll();
  server.close(() => process.exit(0));
});
