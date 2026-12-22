const http = require('http');
const fs = require('fs');
const path = require('path');
const os = require('os');
const { ProfileStore } = require('./store');
const { BrowserManager, detectBrowsers } = require('./browser-launcher');
const { parseProxyInput } = require('./proxy-parser');
const { checkProxy, PROXY_PROVIDERS } = require('./proxy-checker');
const { getEditionConfig } = require('../shared/edition');

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
};

function readBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    req.on('data', (c) => chunks.push(c));
    req.on('end', () => resolve(Buffer.concat(chunks)));
    req.on('error', reject);
  });
}

function sendJson(res, status, data) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(data));
}

function startWebServer({ port = 4789, dataRoot } = {}) {
  const resolvedDataRoot = dataRoot || path.join(os.homedir(), '.apex-browser-data');
  const store = new ProfileStore(resolvedDataRoot);
  const browserManager = new BrowserManager(store);
  const sseClients = new Set();

  browserManager.on('status-changed', (payload) => {
    const msg = `data: ${JSON.stringify(payload)}\n\n`;
    for (const client of sseClients) {
      client.write(msg);
    }
  });

  const rendererDir = path.join(__dirname, '..', 'renderer');

  const server = http.createServer(async (req, res) => {
    try {
      const urlObj = new URL(req.url, `http://127.0.0.1:${port}`);
      const pathname = urlObj.pathname;

      if (pathname === '/api/events') {
        res.writeHead(200, {
          'Content-Type': 'text/event-stream',
          'Cache-Control': 'no-cache',
          Connection: 'keep-alive',
        });
        res.write(':\n\n');
        sseClients.add(res);
        req.on('close', () => sseClients.delete(res));
        return;
      }

      if (pathname === '/api/state' && req.method === 'GET') {
        const settings = store.getSettings();
        return sendJson(res, 200, {
          version: '1.0.0',
          edition: getEditionConfig(),
          settings,
          browsers: await detectBrowsers(settings.preferences.customBrowserPath),
          providers: Object.values(PROXY_PROVIDERS).map(({ id, name }) => ({ id, name })),
          statuses: browserManager.getStatusMap(),
        });
      }

      if (pathname === '/api/profiles' && req.method === 'GET') {
        return sendJson(res, 200, {
          profiles: store.listProfiles(),
          statuses: browserManager.getStatusMap(),
          edition: getEditionConfig(),
        });
      }

      if (pathname === '/api/profiles' && req.method === 'POST') {
        const body = JSON.parse((await readBody(req)).toString('utf8') || '{}');
        return sendJson(res, 201, store.createProfile(body));
      }

      if (pathname === '/api/profiles/export-csv' && req.method === 'GET') {
        const csv = store.exportProfilesCsv();
        res.writeHead(200, {
          'Content-Type': 'text/csv; charset=utf-8',
          'Content-Disposition': 'attachment; filename="apex-profiles.csv"',
        });
        return res.end(csv);
      }

      if (pathname === '/api/profiles/import-backup' && req.method === 'POST') {
        const buf = await readBody(req);
        const tmpZip = path.join(os.tmpdir(), `apex-import-${Date.now()}.zip`);
        fs.writeFileSync(tmpZip, buf);
        try {
          const profile = store.importProfileBackupZip(tmpZip);
          return sendJson(res, 201, { profile });
        } finally {
          fs.rmSync(tmpZip, { force: true });
        }
      }

      if (pathname === '/api/profiles/launch-batch' && req.method === 'POST') {
        const body = JSON.parse((await readBody(req)).toString('utf8') || '{}');
        const settings = store.getSettings();
        const results = [];
        for (const id of body.ids || []) {
          try {
            const out = await browserManager.launchProfile(id, settings.preferences.customBrowserPath);
            results.push({ id, ok: true, res: out });
          } catch (err) {
            results.push({ id, ok: false, error: err.message });
          }
        }
        return sendJson(res, 200, results);
      }

      const profileMatch = pathname.match(/^\/api\/profiles\/([^/]+)(?:\/(.+))?$/);
      if (profileMatch) {
        const id = decodeURIComponent(profileMatch[1]);
        const sub = profileMatch[2] || '';

        if (!sub && req.method === 'PATCH') {
          const body = JSON.parse((await readBody(req)).toString('utf8') || '{}');
          return sendJson(res, 200, store.updateProfile(id, body));
        }
        if (!sub && req.method === 'DELETE') {
          await browserManager.stopProfile(id);
          return sendJson(res, 200, { ok: store.deleteProfile(id) });
        }
        if (sub === 'clone' && req.method === 'POST') {
          return sendJson(res, 201, store.cloneProfile(id));
        }
        if (sub === 'launch' && req.method === 'POST') {
          const settings = store.getSettings();
          return sendJson(res, 200, await browserManager.launchProfile(id, settings.preferences.customBrowserPath));
        }
        if (sub === 'stop' && req.method === 'POST') {
          return sendJson(res, 200, { ok: await browserManager.stopProfile(id) });
        }
        if (sub === 'kill-switch/trip' && req.method === 'POST') {
          return sendJson(res, 200, { ok: browserManager.tripKillSwitch(id) });
        }
        if (sub === 'kill-switch/reset' && req.method === 'POST') {
          return sendJson(res, 200, { ok: browserManager.resetKillSwitch(id) });
        }
        if (sub === 'backup' && req.method === 'GET') {
          const tmpZip = path.join(os.tmpdir(), `apex-backup-${Date.now()}.zip`);
          store.exportProfileBackupZip(id, tmpZip, true);
          const data = fs.readFileSync(tmpZip);
          fs.rmSync(tmpZip, { force: true });
          res.writeHead(200, {
            'Content-Type': 'application/zip',
            'Content-Disposition': `attachment; filename="${id}.apexbackup.zip"`,
          });
          return res.end(data);
        }
      }

      if (pathname === '/api/browsers' && req.method === 'GET') {
        const settings = store.getSettings();
        return sendJson(res, 200, await detectBrowsers(settings.preferences.customBrowserPath));
      }

      if (pathname === '/api/proxy/parse' && req.method === 'POST') {
        const body = JSON.parse((await readBody(req)).toString('utf8') || '{}');
        return sendJson(res, 200, parseProxyInput(body.input, body.protocol));
      }

      if (pathname === '/api/proxy/check' && req.method === 'POST') {
        const body = JSON.parse((await readBody(req)).toString('utf8') || '{}');
        return sendJson(res, 200, await checkProxy(body.proxyConfig, body.providerId));
      }

      if (pathname === '/api/settings' && req.method === 'GET') {
        return sendJson(res, 200, store.getSettings());
      }

      if (pathname === '/api/settings' && req.method === 'PATCH') {
        const body = JSON.parse((await readBody(req)).toString('utf8') || '{}');
        return sendJson(res, 200, store.updateSettings(body));
      }

      // Static renderer files
      const relPath = pathname === '/' ? 'index.html' : pathname.replace(/^\/+/, '');
      const fullPath = path.resolve(rendererDir, relPath);
      if (!fullPath.startsWith(path.resolve(rendererDir)) || !fs.existsSync(fullPath)) {
        res.writeHead(404);
        return res.end('Not found');
      }
      const ext = path.extname(fullPath).toLowerCase();
      res.writeHead(200, { 'Content-Type': MIME_TYPES[ext] || 'application/octet-stream' });
      fs.createReadStream(fullPath).pipe(res);
    } catch (err) {
      const status = err.code === 'MAX_PROFILES_REACHED' ? 403 : 400;
      sendJson(res, status, { error: err.message, code: err.code });
    }
  });

  return { server, store, browserManager };
}

module.exports = { startWebServer };
