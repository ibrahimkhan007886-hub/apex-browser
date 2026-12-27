const { app, BrowserWindow, ipcMain, shell, dialog, safeStorage } = require('electron');
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
const https = require('https');
const { generateFingerprint } = require('./src/fingerprint');
const { parseProxyString, checkProxy } = require('./src/proxy');
const { launchProfile, stopProfile, isProfileRunning, getActiveSessions } = require('./src/browserLauncher');
const { WindowSynchronizer } = require('./src/synchronizer');
const { BUILTIN_TEMPLATES, runRpaWorkflow } = require('./src/rpaEngine');
const { exportEncryptedProfile, importEncryptedProfile, calculateTrustScore } = require('./src/profileShare');
const { generateTOTP } = require('./src/totp');
const { getHardwareDeviceId, sendTelemetryHeartbeat, verifyLicenseKey } = require('./src/licenseClient');
const { encryptDbForDisk, decryptDbFromDisk } = require('./src/secretStorage');

const synchronizer = new WindowSynchronizer(getActiveSessions);

const IS_ADMIN_BUILD = process.env.APEX_EDITION === 'admin';
const DATA_ROOT = path.join(app.getPath('userData'), 'ApexBrowserData');
const DB_PATH = path.join(DATA_ROOT, 'db.json');

const SOCIAL_LINKS = {
  instagram: 'https://www.instagram.com/khanibrahim.2?avpt=MXgzY2MxMHV6NWR5bA%3D%3D&utm_source=qr',
  facebook: 'https://www.facebook.com/share/1Fk1BCNm3Q/?mibextid=wwXIfr',
  youtube: 'https://www.youtube.com/@ibrahimkhan' // Replace with your YouTube channel URL later
};

let mainWindow = null;

function loadDB() {
  fs.mkdirSync(DATA_ROOT, { recursive: true });
  if (!fs.existsSync(DB_PATH)) {
    const initial = {
      profiles: [],
      trash: [],
      groups: ['Social Media', 'YouTube', 'Facebook', 'Instagram'],
      socialUnlock: {
        instagram: false,
        facebook: false,
        youtube: false,
        unlocked10: false
      },
      adminUnlocked: IS_ADMIN_BUILD,
      plan: IS_ADMIN_BUILD ? 'Admin (Unlimited)' : 'Free (10 Profiles)',
      settings: {
        cloudSaving: false,
        savePasswords: true,
        saveHistory: true,
        restoreSessions: true,
        autoProxyCheck: true,
        openIpCheckOnLaunch: true,
        confirmBeforeClose: true
      }
    };
    fs.writeFileSync(DB_PATH, JSON.stringify(initial, null, 2));
    return initial;
  }
  return decryptDbFromDisk(JSON.parse(fs.readFileSync(DB_PATH, 'utf-8')), safeStorage);
}

function saveDB(db) {
  fs.mkdirSync(DATA_ROOT, { recursive: true });
  const encrypted = encryptDbForDisk(db, safeStorage);
  fs.writeFileSync(DB_PATH, JSON.stringify(encrypted, null, 2));
}

function getProfileLimit(db) {
  if (IS_ADMIN_BUILD || db.adminUnlocked) return Infinity;
  if (db.licenseActive && typeof db.licenseMaxProfiles === 'number') return db.licenseMaxProfiles;
  if (db.socialUnlock?.unlocked10) return 15;
  return 10;
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1360,
    height: 860,
    minWidth: 1100,
    minHeight: 700,
    title: 'Apex Browser by Ibrahim Khan',
    icon: path.join(__dirname, 'icon.ico'),
    backgroundColor: '#0b0b0e',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true
    }
  });

  mainWindow.setMenuBarVisibility(false);
  mainWindow.loadFile('index.html');
}

app.whenReady().then(() => {
  createWindow();
  // Send silent live telemetry heartbeat & re-check saved license
  setTimeout(async () => {
    const ver = app.getVersion() || '1.4.0';
    await sendTelemetryHeartbeat(ver).catch(() => {});
    const db = loadDB();
    if (db.licenseKey) {
      const res = await verifyLicenseKey(db.licenseKey, ver).catch(() => null);
      if (res && res.ok) {
        db.licenseActive = true;
        db.licenseMaxProfiles = res.max_profiles || 50;
        db.licenseExpiresAt = res.expires_at;
        db.plan = `${String(res.plan || 'Pro').toUpperCase()} (${res.max_profiles >= 9999 ? 'Unlimited' : res.max_profiles + ' Profiles'})`;
        saveDB(db);
      } else if (res && res.error && !/timeout/i.test(res.error)) {
        db.licenseActive = false;
        db.licenseMaxProfiles = null;
        db.plan = IS_ADMIN_BUILD ? 'Admin (Unlimited)' : 'Free (10 Profiles)';
        saveDB(db);
      }
    }
  }, 1500);
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});

// IPC Handlers
ipcMain.handle('get-state', () => {
  const db = loadDB();
  const profiles = db.profiles.map((p) => ({
    ...p,
    status: isProfileRunning(p.id) ? 'Launched' : 'Ready'
  }));
  return {
    ...db,
    profiles,
    limit: getProfileLimit(db),
    isAdmin: IS_ADMIN_BUILD || db.adminUnlocked,
    deviceId: getHardwareDeviceId(),
    socialLinks: SOCIAL_LINKS
  };
});

ipcMain.handle('create-profile', (event, payload) => {
  const db = loadDB();
  const limit = getProfileLimit(db);
  if (db.profiles.length >= limit) {
    return {
      ok: false,
      limitReached: true,
      error: limit === 3
        ? 'Free limit (3 profiles) reached! Follow/Subscribe our Social Media pages in "Social Unlock" to unlock 10 profiles FREE.'
        : '10 profiles limit reached! Upgrade to Pro/Business or Admin for more.'
    };
  }

  const id = 'prof_' + crypto.randomBytes(6).toString('hex');
  const fp = payload.fingerprint || generateFingerprint(id, { os: payload.os || 'Windows' });
  const parsedProxy = payload.proxyRaw ? parseProxyString(payload.proxyRaw) : (payload.proxy || null);

  const profile = {
    id,
    name: payload.name || `Profile ${db.profiles.length + 1}`,
    engine: payload.engine || 'camoufox',
    group: payload.group || '',
    tags: payload.tags || [],
    remark: payload.remark || '',
    cookiesRaw: payload.cookiesRaw || '',
    startupTabs: payload.startupTabs || '',
    extensions: Array.isArray(payload.extensions) ? payload.extensions : [],
    randomFingerprintOnStartup: Boolean(payload.randomFingerprintOnStartup),
    pinned: false,
    disabled: false,
    gmails: Array.isArray(payload.gmails) ? payload.gmails.slice(0, 3) : [],
    totpSecret: payload.totpSecret || '',
    proxyRaw: payload.proxyRaw || '',
    proxy: parsedProxy,
    backupProxyRaw: payload.backupProxyRaw || '',
    backupProxy: payload.backupProxyRaw ? parseProxyString(payload.backupProxyRaw) : null,
    proxyStatus: parsedProxy ? 'unchecked' : 'none',
    proxyInfo: null,
    webrtcMode: payload.webrtcMode || 'altered',
    fingerprint: fp,
    browserVersion: fp.chromeMajor,
    lastEdit: new Date().toISOString().split('T')[0],
    createdAt: Date.now()
  };

  db.profiles.unshift(profile);
  saveDB(db);
  return { ok: true, profile };
});

ipcMain.handle('update-profile', (event, { id, updates }) => {
  const db = loadDB();
  const idx = db.profiles.findIndex((p) => p.id === id);
  if (idx === -1) return { ok: false, error: 'Profile not found' };

  const current = db.profiles[idx];
  if (updates.proxyRaw !== undefined) {
    updates.proxy = updates.proxyRaw ? parseProxyString(updates.proxyRaw) : null;
    updates.proxyStatus = updates.proxy ? 'unchecked' : 'none';
  }
  if (updates.backupProxyRaw !== undefined) {
    updates.backupProxy = updates.backupProxyRaw ? parseProxyString(updates.backupProxyRaw) : null;
  }
  if (updates.gmails) {
    updates.gmails = updates.gmails.slice(0, 3);
  }
  db.profiles[idx] = {
    ...current,
    ...updates,
    lastEdit: new Date().toISOString().split('T')[0]
  };
  saveDB(db);
  return { ok: true, profile: db.profiles[idx] };
});

ipcMain.handle('clone-profile', (event, id) => {
  const db = loadDB();
  const limit = getProfileLimit(db);
  if (db.profiles.length >= limit) {
    return { ok: false, error: `Profile limit (${limit}) reached!` };
  }
  const src = db.profiles.find((p) => p.id === id);
  if (!src) return { ok: false, error: 'Profile not found' };

  const newId = 'prof_' + crypto.randomBytes(6).toString('hex');
  const cloned = {
    ...JSON.parse(JSON.stringify(src)),
    id: newId,
    name: `${src.name} (Copy)`,
    fingerprint: generateFingerprint(newId), // New unique fingerprint
    lastEdit: new Date().toISOString().split('T')[0],
    createdAt: Date.now()
  };
  db.profiles.unshift(cloned);
  saveDB(db);
  return { ok: true, profile: cloned };
});

ipcMain.handle('delete-profile', (event, id) => {
  const db = loadDB();
  const idx = db.profiles.findIndex((p) => p.id === id);
  if (idx === -1) return { ok: false };
  const [removed] = db.profiles.splice(idx, 1);
  db.trash.unshift(removed);
  saveDB(db);
  return { ok: true };
});

ipcMain.handle('check-proxy', async (event, proxyRawOrObj) => {
  const proxy = typeof proxyRawOrObj === 'string' ? parseProxyString(proxyRawOrObj) : proxyRawOrObj;
  if (!proxy) return { ok: false, error: 'Invalid proxy format. Use ip:port:username:password' };
  return await checkProxy(proxy);
});

ipcMain.handle('check-profile-proxy', async (event, id) => {
  const db = loadDB();
  const idx = db.profiles.findIndex((p) => p.id === id);
  if (idx === -1) return { ok: false, error: 'Profile not found' };
  const profile = db.profiles[idx];
  if (!profile.proxy) return { ok: false, error: 'No proxy attached' };

  const res = await checkProxy(profile.proxy);
  db.profiles[idx].proxyStatus = res.ok ? 'ok' : 'dead';
  db.profiles[idx].proxyInfo = res.ok
    ? { ip: res.ip, country: res.country, countryCode: res.countryCode, city: res.city, ping: res.ping }
    : { error: res.error };
  saveDB(db);
  return res;
});

ipcMain.handle('check-all-proxies', async () => {
  const db = loadDB();
  let updated = 0;
  for (let i = 0; i < db.profiles.length; i++) {
    const p = db.profiles[i];
    if (!p.proxy || !p.proxy.host || !p.proxy.port) continue;
    const res = await checkProxy(p.proxy);
    db.profiles[i].proxyStatus = res.ok ? 'ok' : 'dead';
    db.profiles[i].proxyInfo = res.ok
      ? { ip: res.ip, country: res.country, countryCode: res.countryCode, city: res.city, ping: res.ping }
      : { error: res.error };
    updated++;
  }
  if (updated > 0) saveDB(db);
  return { ok: true, updated };
});

ipcMain.handle('launch-profile', async (event, id) => {
  const db = loadDB();
  const profile = db.profiles.find((p) => p.id === id);
  if (!profile) return { ok: false, error: 'Profile not found' };
  if (profile.disabled) return { ok: false, error: 'Profile is disabled' };

  const globalExts = (db.extensions || []).filter((e) => e.enabled).map((e) => e.path);
  const profileWithExts = { ...profile, extensions: [...new Set([...(profile.extensions || []), ...globalExts])] };

  const result = await launchProfile(profileWithExts, DATA_ROOT, (statusMsg) => {
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send('profile-status-update', { id, statusMsg });
    }
  });
  return result;
});

ipcMain.handle('stop-profile', async (event, id) => {
  return await stopProfile(id);
});

ipcMain.handle('social-action', (event, platform) => {
  const db = loadDB();
  if (SOCIAL_LINKS[platform]) {
    shell.openExternal(SOCIAL_LINKS[platform]);
  }
  db.socialUnlock[platform] = true;
  if (db.socialUnlock.instagram && db.socialUnlock.facebook) {
    db.socialUnlock.unlocked10 = true;
    db.plan = 'Unlocked (10 Profiles Free)';
  }
  saveDB(db);
  return { ok: true, socialUnlock: db.socialUnlock, limit: getProfileLimit(db) };
});

ipcMain.handle('unlock-admin', async (event, key) => {
  const cleanKey = String(key || '').trim();
  if (cleanKey === 'APEX-IBRAHIM-ADMIN') {
    const db = loadDB();
    db.adminUnlocked = true;
    db.plan = 'Admin (Unlimited)';
    saveDB(db);
    return { ok: true, plan: db.plan };
  }
  const ver = app.getVersion() || '1.4.0';
  const res = await verifyLicenseKey(cleanKey, ver);
  if (res && res.ok) {
    const db = loadDB();
    db.licenseKey = cleanKey;
    db.licenseActive = true;
    db.licenseMaxProfiles = res.max_profiles || 50;
    db.licenseExpiresAt = res.expires_at;
    db.plan = `${String(res.plan || 'Pro').toUpperCase()} (${res.max_profiles >= 9999 ? 'Unlimited' : res.max_profiles + ' Profiles'})`;
    saveDB(db);
    return { ok: true, plan: db.plan, expiresAt: res.expires_at };
  }
  return { ok: false, error: (res && res.error) || 'Invalid License Key' };
});

ipcMain.handle('export-csv', async () => {
  const db = loadDB();
  const { filePath } = await dialog.showSaveDialog(mainWindow, {
    defaultPath: 'apex-profiles.csv',
    filters: [{ name: 'CSV', extensions: ['csv'] }]
  });
  if (!filePath) return { ok: false };
  const header = 'Name,Proxy,Group,Tags,BrowserVersion,LastEdit\n';
  const rows = db.profiles.map((p) =>
    `"${p.name}","${p.proxyRaw || 'No Proxy'}","${p.group || ''}","${(p.tags || []).join(';')}","${p.browserVersion}","${p.lastEdit}"`
  ).join('\n');
  fs.writeFileSync(filePath, header + rows);
  return { ok: true, filePath };
});

ipcMain.handle('open-external', (event, url) => {
  shell.openExternal(url);
});

ipcMain.handle('preview-fingerprint', (event, overrides) => {
  return generateFingerprint('preview_' + Date.now(), overrides || {});
});

ipcMain.handle('get-totp', (event, secret) => {
  try {
    if (!secret || !String(secret).trim()) return { ok: false, error: 'No 2FA secret key set for this profile.' };
    const { code, remaining } = generateTOTP(secret);
    return { ok: true, code, remaining };
  } catch (err) {
    return { ok: false, error: err.message };
  }
});

// Extensions Manager (Global Team Extensions)
ipcMain.handle('add-extension-folder', async () => {
  const { filePaths } = await dialog.showOpenDialog(mainWindow, {
    properties: ['openDirectory'],
    title: 'Select Unpacked Chrome Extension Folder (containing manifest.json)'
  });
  if (!filePaths || !filePaths.length) return { ok: false, cancelled: true };
  const extPath = filePaths[0];
  const manifestPath = path.join(extPath, 'manifest.json');
  if (!fs.existsSync(manifestPath)) {
    return { ok: false, error: 'Selected folder does not contain manifest.json' };
  }
  let name = path.basename(extPath);
  try {
    const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
    if (manifest.name && !manifest.name.startsWith('__MSG_')) name = manifest.name;
  } catch (_) {}

  const db = loadDB();
  if (!Array.isArray(db.extensions)) db.extensions = [];
  if (!db.extensions.some((e) => e.path === extPath)) {
    db.extensions.push({ id: 'ext_' + crypto.randomBytes(4).toString('hex'), name, path: extPath, enabled: true });
    saveDB(db);
  }
  return { ok: true, extensions: db.extensions };
});

ipcMain.handle('remove-extension', (event, id) => {
  const db = loadDB();
  db.extensions = (db.extensions || []).filter((e) => e.id !== id);
  saveDB(db);
  return { ok: true, extensions: db.extensions };
});

// Profile Templates
ipcMain.handle('save-profile-template', (event, tpl) => {
  const db = loadDB();
  if (!Array.isArray(db.profileTemplates)) db.profileTemplates = [];
  const item = {
    id: 'ptpl_' + crypto.randomBytes(4).toString('hex'),
    name: tpl.name || 'Custom Template',
    os: tpl.os || 'Windows',
    group: tpl.group || '',
    startupTabs: tpl.startupTabs || '',
    webrtcMode: tpl.webrtcMode || 'altered',
    proxyRaw: tpl.proxyRaw || '',
    noise: tpl.noise || {}
  };
  db.profileTemplates.unshift(item);
  saveDB(db);
  return { ok: true, templates: db.profileTemplates };
});

ipcMain.handle('delete-profile-template', (event, id) => {
  const db = loadDB();
  db.profileTemplates = (db.profileTemplates || []).filter((t) => t.id !== id);
  saveDB(db);
  return { ok: true, templates: db.profileTemplates };
});

// Built-in Check for Updates (Checks latest GitHub Release & triggers installer download)
ipcMain.handle('check-app-update', async () => {
  const currentVersion = app.getVersion() || '1.3.0';
  return await new Promise((resolve) => {
    const req = https.get(
      'https://api.github.com/repos/ibrahimkhan007886-hub/apex-browser/releases/latest',
      { headers: { 'User-Agent': 'Apex-Browser-Updater' }, timeout: 10000 },
      (res) => {
        let data = '';
        res.on('data', (c) => (data += c));
        res.on('end', () => {
          try {
            const json = JSON.parse(data);
            const latestTag = String(json.tag_name || '').replace(/^v/i, '');
            const exeAsset = (json.assets || []).find((a) => a.name && a.name.endsWith('.exe'));
            resolve({
              ok: true,
              currentVersion,
              latestVersion: latestTag || currentVersion,
              publishedAt: json.published_at || '',
              downloadUrl: exeAsset ? exeAsset.browser_download_url : json.html_url
            });
          } catch (e) {
            resolve({ ok: false, error: 'Failed to parse update info' });
          }
        });
      }
    );
    req.on('error', (err) => resolve({ ok: false, error: err.message }));
    req.on('timeout', () => { req.destroy(); resolve({ ok: false, error: 'Update check timed out' }); });
  });
});

function downloadWithRedirects(url, destPath, onProgress) {
  return new Promise((resolve, reject) => {
    const get = (targetUrl, redirects = 0) => {
      if (redirects > 6) return reject(new Error('Too many redirects'));
      https.get(targetUrl, { headers: { 'User-Agent': 'Apex-Browser-Updater' } }, (res) => {
        if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
          return get(res.headers.location, redirects + 1);
        }
        if (res.statusCode !== 200) {
          return reject(new Error(`Download failed (HTTP ${res.statusCode})`));
        }
        const total = parseInt(res.headers['content-length'] || '0', 10);
        let received = 0;
        const file = fs.createWriteStream(destPath);
        res.on('data', (chunk) => {
          received += chunk.length;
          if (total > 0 && onProgress) {
            onProgress(Math.round((received / total) * 100));
          }
        });
        res.pipe(file);
        file.on('finish', () => {
          file.close(() => resolve(destPath));
        });
        file.on('error', (err) => {
          try { fs.unlinkSync(destPath); } catch (_) {}
          reject(err);
        });
      }).on('error', reject);
    };
    get(url);
  });
}

ipcMain.handle('download-and-install-update', async (event, downloadUrl) => {
  if (!downloadUrl) return { ok: false, error: 'Missing download URL' };
  const os = require('os');
  const { spawn } = require('child_process');
  const dest = path.join(os.tmpdir(), 'Apex-Browser-Update.exe');
  try {
    await downloadWithRedirects(downloadUrl, dest, (pct) => {
      if (mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.webContents.send('update-progress', pct);
      }
    });
    const child = spawn(dest, [], { detached: true, stdio: 'ignore' });
    child.unref();
    setTimeout(() => app.quit(), 600);
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err.message };
  }
});

// Profile Trust Score / Health Check
ipcMain.handle('profile-health-check', async (event, id) => {
  const db = loadDB();
  const idx = db.profiles.findIndex((p) => p.id === id);
  if (idx === -1) return { ok: false, error: 'Profile not found' };
  const profile = db.profiles[idx];
  const proxyRes = profile.proxy ? await checkProxy(profile.proxy) : null;
  if (profile.proxy && proxyRes) {
    db.profiles[idx].proxyStatus = proxyRes.ok ? 'ok' : 'dead';
    db.profiles[idx].proxyInfo = proxyRes.ok
      ? { ip: proxyRes.ip, country: proxyRes.country, countryCode: proxyRes.countryCode, city: proxyRes.city, ping: proxyRes.ping }
      : { error: proxyRes.error };
    saveDB(db);
  }
  const report = calculateTrustScore(profile, proxyRes);
  return { ok: true, profileName: profile.name, ...report };
});

// Encrypted Profile Share (.apexprofile Export & Import)
ipcMain.handle('export-encrypted-profile', async (event, { id, password }) => {
  const db = loadDB();
  const profile = db.profiles.find((p) => p.id === id);
  if (!profile) return { ok: false, error: 'Profile not found' };

  let cookies = [];
  const session = getActiveSessions().get(id);
  if (session) {
    cookies = await session.context.cookies().catch(() => []);
  }

  const { filePath } = await dialog.showSaveDialog(mainWindow, {
    defaultPath: `${profile.name.replace(/[^a-z0-9_-]/gi, '_')}.apexprofile`,
    filters: [{ name: 'Apex Encrypted Profile', extensions: ['apexprofile'] }]
  });
  if (!filePath) return { ok: false, cancelled: true };

  try {
    const encrypted = exportEncryptedProfile(profile, password, cookies);
    fs.writeFileSync(filePath, encrypted, 'utf8');
    return { ok: true, filePath };
  } catch (err) {
    return { ok: false, error: err.message };
  }
});

ipcMain.handle('import-encrypted-profile', async (event, password) => {
  const db = loadDB();
  const limit = getProfileLimit(db);
  if (db.profiles.length >= limit) {
    return { ok: false, error: `Profile limit (${limit}) reached!` };
  }

  const { filePaths } = await dialog.showOpenDialog(mainWindow, {
    properties: ['openFile'],
    filters: [{ name: 'Apex Encrypted Profile', extensions: ['apexprofile'] }]
  });
  if (!filePaths || !filePaths.length) return { ok: false, cancelled: true };

  try {
    const stat = fs.statSync(filePaths[0]);
    if (stat.size > 10 * 1024 * 1024) {
      return { ok: false, error: 'Profile file is too large (max 10 MB).' };
    }
    const raw = fs.readFileSync(filePaths[0], 'utf8');
    const parsed = importEncryptedProfile(raw, password);
    const src = parsed.profile || {};
    const newId = 'prof_' + crypto.randomBytes(6).toString('hex');
    const imported = {
      id: newId,
      name: `${String(src.name || 'Imported Profile').slice(0, 80)} (Shared)`,
      engine: src.engine === 'chromium' ? 'chromium' : 'camoufox',
      group: String(src.group || ''),
      tags: Array.isArray(src.tags) ? src.tags.map(String) : [],
      remark: String(src.remark || ''),
      cookiesRaw: parsed.cookies && parsed.cookies.length ? JSON.stringify(parsed.cookies) : (src.cookiesRaw || ''),
      startupTabs: String(src.startupTabs || ''),
      extensions: [],
      randomFingerprintOnStartup: Boolean(src.randomFingerprintOnStartup),
      pinned: false,
      disabled: false,
      gmails: Array.isArray(src.gmails) ? src.gmails.slice(0, 3).map(String) : [],
      totpSecret: String(src.totpSecret || ''),
      proxyRaw: String(src.proxyRaw || ''),
      proxy: src.proxy || null,
      backupProxyRaw: String(src.backupProxyRaw || ''),
      backupProxy: src.backupProxy || null,
      proxyStatus: src.proxy ? 'unchecked' : 'none',
      proxyInfo: null,
      webrtcMode: src.webrtcMode || 'altered',
      fingerprint: src.fingerprint || generateFingerprint(newId),
      browserVersion: src.browserVersion,
      lastEdit: new Date().toISOString().split('T')[0],
      createdAt: Date.now()
    };
    db.profiles.unshift(imported);
    saveDB(db);
    return { ok: true, profile: imported };
  } catch (err) {
    return { ok: false, error: 'Wrong password or invalid .apexprofile file.' };
  }
});

// Restore from Trash
ipcMain.handle('restore-profile', (event, id) => {
  const db = loadDB();
  const idx = db.trash.findIndex((p) => p.id === id);
  if (idx === -1) return { ok: false, error: 'Profile not found in trash' };
  const limit = getProfileLimit(db);
  if (db.profiles.length >= limit) {
    return { ok: false, error: `Profile limit (${limit}) reached!` };
  }
  const [restored] = db.trash.splice(idx, 1);
  db.profiles.unshift(restored);
  saveDB(db);
  return { ok: true };
});

// Bulk Import (Name,Proxy,Group,Tags per line)
ipcMain.handle('bulk-import', (event, rawText) => {
  const db = loadDB();
  const limit = getProfileLimit(db);
  const lines = String(rawText || '')
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l, idx) => l && !(idx === 0 && /^name\s*,\s*proxy/i.test(l)));

  if (lines.length === 0) return { ok: false, error: 'Paste at least 1 line to import.' };

  let created = 0;
  let skipped = 0;
  for (const line of lines) {
    if (db.profiles.length >= limit) {
      skipped++;
      continue;
    }
    const parts = line.split(',').map((s) => s.trim());
    const name = parts[0] || `Profile ${db.profiles.length + 1}`;
    const proxyRaw = parts[1] || '';
    const group = parts[2] || '';
    const tags = parts[3] ? parts[3].split(';').map((t) => t.trim()).filter(Boolean) : [];
    const id = 'prof_' + crypto.randomBytes(6).toString('hex');
    const fp = generateFingerprint(id);
    const parsedProxy = proxyRaw ? parseProxyString(proxyRaw) : null;

    db.profiles.unshift({
      id,
      name,
      group,
      tags,
      pinned: false,
      disabled: false,
      gmails: [],
      proxyRaw,
      proxy: parsedProxy,
      proxyStatus: parsedProxy ? 'unchecked' : 'none',
      proxyInfo: null,
      webrtcMode: 'altered',
      fingerprint: fp,
      browserVersion: fp.chromeMajor,
      lastEdit: new Date().toISOString().split('T')[0],
      createdAt: Date.now()
    });
    created++;
  }

  saveDB(db);
  return { ok: true, created, skipped };
});

// Batch Launch / Stop / Delete
ipcMain.handle('batch-launch', async (event, ids) => {
  const db = loadDB();
  let launched = 0;
  let failed = 0;
  for (const id of (ids || [])) {
    const profile = db.profiles.find((p) => p.id === id);
    if (!profile || profile.disabled) {
      failed++;
      continue;
    }
    const res = await launchProfile(profile, DATA_ROOT, (statusMsg) => {
      if (mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.webContents.send('profile-status-update', { id, statusMsg });
      }
    });
    if (res.ok) launched++;
    else failed++;
  }
  return { ok: true, launched, failed };
});

ipcMain.handle('batch-stop', async (event, ids) => {
  for (const id of (ids || [])) {
    await stopProfile(id);
  }
  return { ok: true };
});

ipcMain.handle('batch-delete', (event, ids) => {
  const db = loadDB();
  const idSet = new Set(ids || []);
  const remaining = [];
  for (const p of db.profiles) {
    if (idSet.has(p.id)) db.trash.unshift(p);
    else remaining.push(p);
  }
  db.profiles = remaining;
  saveDB(db);
  return { ok: true };
});

// Window Synchronizer IPC
ipcMain.handle('sync-start', async (event, payload) => {
  return await synchronizer.start(payload, (msg) => {
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send('sync-log', msg);
    }
  });
});

ipcMain.handle('sync-stop', () => synchronizer.stop());
ipcMain.handle('sync-status', () => synchronizer.getStatus());
ipcMain.handle('sync-navigate', async (event, { url, ids }) => synchronizer.navigateAll(url, ids));
ipcMain.handle('sync-lines', async (event, { lines, ids }) => synchronizer.broadcastLines(lines, ids));
ipcMain.handle('sync-arrange', async (event, { width, height }) => {
  const { screen } = require('electron');
  const display = screen.getPrimaryDisplay().workAreaSize;
  return await synchronizer.arrangeGrid(width || display.width, height || display.height);
});

// No-Code RPA IPC
ipcMain.handle('rpa-get-workflows', () => {
  const db = loadDB();
  return { templates: BUILTIN_TEMPLATES, custom: db.rpaWorkflows || [] };
});

ipcMain.handle('rpa-save-workflow', (event, workflow) => {
  const db = loadDB();
  if (!Array.isArray(db.rpaWorkflows)) db.rpaWorkflows = [];
  const item = {
    id: workflow.id || ('rpa_' + crypto.randomBytes(4).toString('hex')),
    name: workflow.name || 'Custom Workflow',
    description: workflow.description || 'Custom RPA automation',
    steps: Array.isArray(workflow.steps) ? workflow.steps : []
  };
  const idx = db.rpaWorkflows.findIndex((w) => w.id === item.id);
  if (idx >= 0) db.rpaWorkflows[idx] = item;
  else db.rpaWorkflows.unshift(item);
  saveDB(db);
  return { ok: true, workflow: item };
});

ipcMain.handle('rpa-delete-workflow', (event, id) => {
  const db = loadDB();
  db.rpaWorkflows = (db.rpaWorkflows || []).filter((w) => w.id !== id);
  saveDB(db);
  return { ok: true };
});

ipcMain.handle('rpa-run', async (event, { workflow, profileIds }) => {
  return await runRpaWorkflow({
    workflow,
    profileIds,
    getSessions: getActiveSessions,
    onLog: (msg) => {
      if (mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.webContents.send('rpa-log', msg);
      }
    }
  });
});
