const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const os = require('os');
const http = require('http');
const net = require('net');

const { parseProxyInput, formatProxySingleField } = require('../src/main/proxy-parser');
const { FailClosedProxyRelay } = require('../src/main/proxy-relay');
const { ProfileStore } = require('../src/main/store');
const { BrowserManager, applyChromiumProfilePreferences } = require('../src/main/browser-launcher');
const { startWebServer } = require('../src/main/web-server');

function makeTempDir(prefix) {
  return fs.mkdtempSync(path.join(os.tmpdir(), prefix));
}

test('Proxy parser auto-splits ip:port:user:pass and protocol URLs', () => {
  const p1 = parseProxyInput('198.51.100.10:8080:alice:p@ss:123', 'socks5');
  assert.deepEqual(p1, {
    protocol: 'socks5',
    host: '198.51.100.10',
    port: 8080,
    username: 'alice',
    password: 'p@ss:123',
  });

  const p2 = parseProxyInput('https://bob:secret@proxy.example.com:8443');
  assert.deepEqual(p2, {
    protocol: 'https',
    host: 'proxy.example.com',
    port: 8443,
    username: 'bob',
    password: 'secret',
  });

  assert.equal(formatProxySingleField(p1), '198.51.100.10:8080:alice:p@ss:123');
  assert.throws(() => parseProxyInput('127.0.0.1:99999'), /Invalid proxy host or port/);
});

test('Public edition enforces 10 profile limit while Admin allows unlimited', () => {
  const prev = process.env.APEX_EDITION;
  const dir = makeTempDir('apex-edition-');
  try {
    process.env.APEX_EDITION = 'public';
    const pubStore = new ProfileStore(dir);
    for (let i = 1; i <= 10; i++) {
      pubStore.createProfile({ name: `Profile ${i}` });
    }
    assert.throws(
      () => pubStore.createProfile({ name: 'Profile 11' }),
      (err) => err.code === 'MAX_PROFILES_REACHED'
    );

    process.env.APEX_EDITION = 'admin';
    const adminStore = new ProfileStore(dir);
    const p11 = adminStore.createProfile({ name: 'Profile 11' });
    const p12 = adminStore.createProfile({ name: 'Profile 12' });
    assert.equal(p11.name, 'Profile 11');
    assert.equal(p12.name, 'Profile 12');
  } finally {
    if (prev === undefined) delete process.env.APEX_EDITION;
    else process.env.APEX_EDITION = prev;
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('ProfileStore CRUD, clone, CSV export, and ZIP backup/import', () => {
  const prev = process.env.APEX_EDITION;
  process.env.APEX_EDITION = 'admin';
  const dir = makeTempDir('apex-store-');
  const exportDir = makeTempDir('apex-export-');

  try {
    const store = new ProfileStore(dir);
    const created = store.createProfile({
      name: 'Channel A',
      group: 'Clients',
      tags: ['usa', 'main'],
      pinned: true,
      proxy: { enabled: true, protocol: 'socks5', host: '198.51.100.5', port: 1080 },
    });

    // Write dummy cookie file inside profile user-data
    const dataDir = store.getProfileDataDir(created.id);
    fs.writeFileSync(path.join(dataDir, 'session-marker.txt'), 'keep-me', 'utf8');

    const cloned = store.cloneProfile(created.id);
    assert.equal(cloned.name, 'Channel A (Copy)');
    assert.equal(
      fs.readFileSync(path.join(store.getProfileDataDir(cloned.id), 'session-marker.txt'), 'utf8'),
      'keep-me'
    );

    const csv = store.exportProfilesCsv();
    assert.match(csv, /Channel A/);
    assert.match(csv, /socks5:\/\/198\.51\.100\.5:1080/);

    const zipPath = path.join(exportDir, 'backup.zip');
    store.exportProfileBackupZip(created.id, zipPath, true);
    assert.ok(fs.existsSync(zipPath));

    const imported = store.importProfileBackupZip(zipPath);
    assert.equal(imported.name, 'Channel A (Imported)');
    assert.equal(
      fs.readFileSync(path.join(store.getProfileDataDir(imported.id), 'session-marker.txt'), 'utf8'),
      'keep-me'
    );
  } finally {
    if (prev === undefined) delete process.env.APEX_EDITION;
    else process.env.APEX_EDITION = prev;
    fs.rmSync(dir, { recursive: true, force: true });
    fs.rmSync(exportDir, { recursive: true, force: true });
  }
});

test('FailClosedProxyRelay routes through HTTP upstream and blocks direct fallback when proxy dies', async () => {
  let directHits = 0;
  const targetServer = http.createServer((req, res) => {
    directHits += 1;
    res.writeHead(200, { 'Content-Type': 'text/plain' });
    res.end('ok-via-proxy');
  });
  await new Promise((r) => targetServer.listen(0, '127.0.0.1', r));
  const targetPort = targetServer.address().port;

  let upstreamHits = 0;
  const upstreamProxy = http.createServer((req, res) => {
    const auth = req.headers['proxy-authorization'] || '';
    const expected = 'Basic ' + Buffer.from('user1:pass1').toString('base64');
    if (auth !== expected) {
      res.writeHead(407);
      return res.end('Proxy Auth Required');
    }
    upstreamHits += 1;
    const targetUrl = new URL(req.url);
    const fwd = http.request(
      {
        host: targetUrl.hostname,
        port: Number(targetUrl.port),
        method: req.method,
        path: targetUrl.pathname,
      },
      (tRes) => {
        res.writeHead(tRes.statusCode, tRes.headers);
        tRes.pipe(res);
      }
    );
    req.pipe(fwd);
  });
  await new Promise((r) => upstreamProxy.listen(0, '127.0.0.1', r));
  const upstreamPort = upstreamProxy.address().port;

  const relay = new FailClosedProxyRelay({
    profileId: 'test-http',
    upstream: {
      protocol: 'http',
      host: '127.0.0.1',
      port: upstreamPort,
      username: 'user1',
      password: 'pass1',
    },
    killSwitchEnabled: true,
  });

  const relayPort = await relay.start();

  try {
    // 1. Valid request passes through upstream proxy
    const res1 = await new Promise((resolve, reject) => {
      const req = http.request(
        {
          host: '127.0.0.1',
          port: relayPort,
          method: 'GET',
          path: `http://127.0.0.1:${targetPort}/hello`,
          headers: { Host: `127.0.0.1:${targetPort}` },
        },
        (r) => {
          let body = '';
          r.on('data', (c) => (body += c));
          r.on('end', () => resolve({ status: r.statusCode, body }));
        }
      );
      req.on('error', reject);
      req.end();
    });
    assert.equal(res1.status, 200);
    assert.equal(res1.body, 'ok-via-proxy');
    assert.equal(upstreamHits, 1);
    assert.equal(directHits, 1);

    // 2. Kill upstream proxy mid-session -> relay must trip kill-switch and NEVER hit target directly
    await new Promise((r) => upstreamProxy.close(r));

    const res2 = await new Promise((resolve, reject) => {
      const req = http.request(
        {
          host: '127.0.0.1',
          port: relayPort,
          method: 'GET',
          path: `http://127.0.0.1:${targetPort}/hello`,
          headers: { Host: `127.0.0.1:${targetPort}` },
        },
        (r) => {
          let body = '';
          r.on('data', (c) => (body += c));
          r.on('end', () => resolve({ status: r.statusCode, headers: r.headers, body }));
        }
      );
      req.on('error', reject);
      req.end();
    });

    assert.equal(res2.status, 502);
    assert.equal(relay.killSwitchTripped, true);
    assert.equal(directHits, 1, 'Target server must NEVER receive a direct fallback request');
  } finally {
    await relay.stop();
    await new Promise((r) => targetServer.close(r));
  }
});

test('FailClosedProxyRelay handles SOCKS5 auth and remote domain ATYP=0x03', async () => {
  const targetServer = http.createServer((_req, res) => {
    res.writeHead(200);
    res.end('socks5-ok');
  });
  await new Promise((r) => targetServer.listen(0, '127.0.0.1', r));
  const targetPort = targetServer.address().port;

  let requestedDomain = '';
  const socksServer = net.createServer((client) => {
    let stage = 'greeting';
    client.on('data', (chunk) => {
      if (stage === 'greeting') {
        // Expect auth method 0x02 supported
        client.write(Buffer.from([0x05, 0x02]));
        stage = 'auth';
      } else if (stage === 'auth') {
        const uLen = chunk[1];
        const user = chunk.slice(2, 2 + uLen).toString('utf8');
        const pLen = chunk[2 + uLen];
        const pass = chunk.slice(3 + uLen, 3 + uLen + pLen).toString('utf8');
        if (user === 'suser' && pass === 'spass') {
          client.write(Buffer.from([0x01, 0x00]));
          stage = 'connect';
        } else {
          client.write(Buffer.from([0x01, 0x01]));
          client.destroy();
        }
      } else if (stage === 'connect') {
        const atyp = chunk[3];
        assert.equal(atyp, 0x03, 'Relay should send domain ATYP=0x03 for remote DNS');
        const len = chunk[4];
        requestedDomain = chunk.slice(5, 5 + len).toString('utf8');
        const port = chunk.readUInt16BE(5 + len);
        const upstreamTarget = net.connect({ host: '127.0.0.1', port }, () => {
          client.write(Buffer.from([0x05, 0x00, 0x00, 0x01, 127, 0, 0, 1, 0, 0]));
          stage = 'tunnel';
          client.pipe(upstreamTarget);
          upstreamTarget.pipe(client);
        });
      }
    });
  });
  await new Promise((r) => socksServer.listen(0, '127.0.0.1', r));
  const socksPort = socksServer.address().port;

  const relay = new FailClosedProxyRelay({
    profileId: 'test-socks5',
    upstream: {
      protocol: 'socks5',
      host: '127.0.0.1',
      port: socksPort,
      username: 'suser',
      password: 'spass',
    },
  });
  const relayPort = await relay.start();

  try {
    const res = await new Promise((resolve, reject) => {
      const req = http.request(
        {
          host: '127.0.0.1',
          port: relayPort,
          method: 'GET',
          path: `http://localhost:${targetPort}/`,
          headers: { Host: `localhost:${targetPort}` },
        },
        (r) => {
          let body = '';
          r.on('data', (c) => (body += c));
          r.on('end', () => resolve({ status: r.statusCode, body }));
        }
      );
      req.on('error', reject);
      req.end();
    });
    assert.equal(res.status, 200);
    assert.equal(res.body, 'socks5-ok');
    assert.equal(requestedDomain, 'localhost');
  } finally {
    await relay.stop();
    await new Promise((r) => socksServer.close(r));
    await new Promise((r) => targetServer.close(r));
  }
});

test('BrowserManager builds leak-safe Chromium flags and writes Preferences', () => {
  const dir = makeTempDir('apex-browser-');
  try {
    const store = new ProfileStore(dir);
    const manager = new BrowserManager(store);
    const profile = store.createProfile({
      name: 'Work Profile',
      privacy: { webrtcMode: 'disable_non_proxied_udp', geolocationMode: 'block' },
      launchOptions: { windowWidth: 1440, windowHeight: 900, savePasswords: false, restoreSession: true },
    });

    const pDir = store.getProfileDataDir(profile.id);
    applyChromiumProfilePreferences(pDir, profile);

    const prefs = JSON.parse(fs.readFileSync(path.join(pDir, 'Default', 'Preferences'), 'utf8'));
    assert.equal(prefs.profile.name, 'Work Profile');
    assert.equal(prefs.profile.default_content_setting_values.geolocation, 2);
    assert.equal(prefs.credentials_enable_service, false);
    assert.equal(prefs.session.restore_on_startup, 1);

    const args = manager.buildLaunchArgs(profile, pDir, 54321);
    assert.ok(args.includes(`--user-data-dir=${pDir}`));
    assert.ok(args.includes('--proxy-server=http://127.0.0.1:54321'));
    assert.ok(args.includes('--host-resolver-rules=MAP * ~NOTFOUND , EXCLUDE 127.0.0.1'));
    assert.ok(args.includes('--force-webrtc-ip-handling-policy=disable_non_proxied_udp'));
    assert.ok(args.includes('--window-size=1440,900'));
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('Web server API manages profiles end-to-end', async () => {
  const dir = makeTempDir('apex-web-');
  const { server } = startWebServer({ dataRoot: dir });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const port = server.address().port;

  try {
    const createRes = await fetch(`http://127.0.0.1:${port}/api/profiles`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'Web API Profile' }),
    });
    assert.equal(createRes.status, 201);
    const created = await createRes.json();
    assert.equal(created.name, 'Web API Profile');

    const listRes = await fetch(`http://127.0.0.1:${port}/api/profiles`);
    const listed = await listRes.json();
    assert.equal(listed.profiles.length, 1);

    const delRes = await fetch(`http://127.0.0.1:${port}/api/profiles/${created.id}`, {
      method: 'DELETE',
    });
    assert.equal(delRes.status, 200);
  } finally {
    await new Promise((r) => server.close(r));
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
