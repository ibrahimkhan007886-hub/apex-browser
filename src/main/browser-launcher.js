const fs = require('fs');
const path = require('path');
const { spawn, execFile } = require('child_process');
const { EventEmitter } = require('events');
const { FailClosedProxyRelay } = require('./proxy-relay');

function getBrowserCandidates(customPath = '') {
  const localAppData = process.env.LOCALAPPDATA || '';
  const programFiles = process.env.ProgramFiles || 'C:\\Program Files';
  const programFilesX86 = process.env['ProgramFiles(x86)'] || 'C:\\Program Files (x86)';

  const list = [];
  if (customPath && fs.existsSync(customPath)) {
    list.push({ id: 'custom', name: 'Custom Browser', path: customPath });
  }

  const known = [
    { id: 'chrome', name: 'Google Chrome', path: path.join(programFiles, 'Google', 'Chrome', 'Application', 'chrome.exe') },
    { id: 'chrome', name: 'Google Chrome (x86)', path: path.join(programFilesX86, 'Google', 'Chrome', 'Application', 'chrome.exe') },
    { id: 'chrome', name: 'Google Chrome (User)', path: path.join(localAppData, 'Google', 'Chrome', 'Application', 'chrome.exe') },
    { id: 'brave', name: 'Brave Browser', path: path.join(programFiles, 'BraveSoftware', 'Brave-Browser', 'Application', 'brave.exe') },
    { id: 'brave', name: 'Brave Browser (User)', path: path.join(localAppData, 'BraveSoftware', 'Brave-Browser', 'Application', 'brave.exe') },
    { id: 'edge', name: 'Microsoft Edge', path: path.join(programFilesX86, 'Microsoft', 'Edge', 'Application', 'msedge.exe') },
    { id: 'edge', name: 'Microsoft Edge (x64)', path: path.join(programFiles, 'Microsoft', 'Edge', 'Application', 'msedge.exe') },
  ];

  for (const item of known) {
    if (item.path && fs.existsSync(item.path)) {
      list.push(item);
    }
  }
  return list;
}

function readExecutableVersion(exePath) {
  return new Promise((resolve) => {
    if (!exePath || !fs.existsSync(exePath)) {
      resolve('Unknown');
      return;
    }
    if (process.platform !== 'win32') {
      resolve('Detected');
      return;
    }
    const escaped = exePath.replace(/'/g, "''");
    execFile(
      'powershell.exe',
      ['-NoProfile', '-NonInteractive', '-Command', `(Get-Item '${escaped}').VersionInfo.ProductVersion`],
      { timeout: 4000 },
      (err, stdout) => {
        if (err || !stdout) {
          resolve('Detected');
          return;
        }
        resolve(stdout.trim() || 'Detected');
      }
    );
  });
}

async function detectBrowsers(customPath = '') {
  const candidates = getBrowserCandidates(customPath);
  const seenPaths = new Set();
  const results = [];

  for (const cand of candidates) {
    const normalized = path.resolve(cand.path).toLowerCase();
    if (seenPaths.has(normalized)) continue;
    seenPaths.add(normalized);
    const version = await readExecutableVersion(cand.path);
    results.push({
      id: cand.id,
      name: cand.name,
      path: cand.path,
      version,
    });
  }
  return results;
}

function resolveBrowserBinary(enginePref = 'auto', customPath = '') {
  const candidates = getBrowserCandidates(customPath);
  if (candidates.length === 0) {
    throw new Error(
      'No Chromium-based browser found (Chrome, Edge, or Brave). Set a custom browser executable path in Browser Management.'
    );
  }
  if (enginePref === 'custom' && customPath && fs.existsSync(customPath)) {
    return candidates[0];
  }
  if (enginePref !== 'auto') {
    const match = candidates.find((c) => c.id === enginePref);
    if (match) return match;
  }
  return candidates[0];
}

function applyChromiumProfilePreferences(profileDataDir, profile) {
  const defaultDir = path.join(profileDataDir, 'Default');
  fs.mkdirSync(defaultDir, { recursive: true });
  const prefsPath = path.join(defaultDir, 'Preferences');

  let prefs = {};
  try {
    if (fs.existsSync(prefsPath)) {
      prefs = JSON.parse(fs.readFileSync(prefsPath, 'utf8'));
    }
  } catch {
    prefs = {};
  }

  const geoMap = { prompt: 0, allow: 1, block: 2 };
  const geoVal = geoMap[(profile.privacy && profile.privacy.geolocationMode) || 'prompt'] ?? 0;
  const launchOpts = profile.launchOptions || {};

  prefs.profile = prefs.profile || {};
  prefs.profile.name = profile.name || 'Apex Profile';
  prefs.profile.default_content_setting_values = prefs.profile.default_content_setting_values || {};
  prefs.profile.default_content_setting_values.geolocation = geoVal;
  prefs.profile.password_manager_enabled = launchOpts.savePasswords !== false;

  prefs.credentials_enable_service = launchOpts.savePasswords !== false;
  prefs.session = prefs.session || {};
  prefs.session.restore_on_startup = launchOpts.restoreSession !== false ? 1 : 5;

  fs.writeFileSync(prefsPath, JSON.stringify(prefs, null, 2), 'utf8');
}

class BrowserManager extends EventEmitter {
  constructor(store) {
    super();
    this.store = store;
    this.sessions = new Map(); // profileId -> { process, relay, browserInfo, startedAt, status, killSwitchReason }
  }

  getRunningIds() {
    return Array.from(this.sessions.keys());
  }

  getStatusMap() {
    const map = {};
    for (const [profileId, sess] of this.sessions.entries()) {
      map[profileId] = {
        running: true,
        status: sess.status,
        startedAt: sess.startedAt,
        relayPort: sess.relay ? sess.relay.port : null,
        killSwitchTripped: sess.relay ? sess.relay.killSwitchTripped : false,
        killSwitchReason: sess.killSwitchReason || '',
        browserName: sess.browserInfo.name,
        browserVersion: sess.browserInfo.version,
      };
    }
    return map;
  }

  async launchProfile(profileId, customBrowserPath = '') {
    const profile = this.store.getProfile(profileId);
    if (!profile) throw new Error('Profile not found');
    if (profile.disabled) throw new Error('Profile is disabled. Enable it before launching.');
    if (this.sessions.has(profileId)) {
      return this.getStatusMap()[profileId];
    }

    const settings = this.store.getSettings();
    const resolvedCustomPath = customBrowserPath || settings.preferences.customBrowserPath || '';
    const browserInfo = resolveBrowserBinary(
      (profile.launchOptions && profile.launchOptions.browserEngine) || 'auto',
      resolvedCustomPath
    );
    const browserVersion = await readExecutableVersion(browserInfo.path);
    browserInfo.version = browserVersion;

    const profileDataDir = this.store.getProfileDataDir(profile.id);
    applyChromiumProfilePreferences(profileDataDir, profile);

    let relay = null;
    if (profile.proxy && profile.proxy.enabled && profile.proxy.host && profile.proxy.port) {
      relay = new FailClosedProxyRelay({
        profileId: profile.id,
        upstream: {
          protocol: profile.proxy.protocol || 'http',
          host: profile.proxy.host,
          port: Number(profile.proxy.port),
          username: profile.proxy.username || '',
          password: profile.proxy.password || '',
        },
        killSwitchEnabled: profile.proxy.killSwitch !== false,
        heartbeatIntervalMs: profile.proxy.killSwitch !== false ? 10000 : 0,
      });

      relay.on('kill-switch', ({ reason }) => {
        const sess = this.sessions.get(profile.id);
        if (sess) {
          sess.status = 'Kill-Switch Offline';
          sess.killSwitchReason = reason;
          this.emit('status-changed', { profileId: profile.id, ...this.getStatusMap()[profile.id] });
        }
      });

      relay.on('kill-switch-reset', () => {
        const sess = this.sessions.get(profile.id);
        if (sess) {
          sess.status = 'Launched';
          sess.killSwitchReason = '';
          this.emit('status-changed', { profileId: profile.id, ...this.getStatusMap()[profile.id] });
        }
      });

      await relay.start();
    }

    const args = this.buildLaunchArgs(profile, profileDataDir, relay ? relay.port : null);
    const child = spawn(browserInfo.path, args, {
      detached: false,
      stdio: 'ignore',
      windowsHide: false,
    });

    const sessionRecord = {
      process: child,
      relay,
      browserInfo,
      startedAt: new Date().toISOString(),
      status: 'Launched',
      killSwitchReason: '',
    };
    this.sessions.set(profile.id, sessionRecord);

    // Save detected browser version on profile record
    this.store.updateProfile(profile.id, { browserVersion });

    child.once('exit', async () => {
      if (sessionRecord.relay) {
        await sessionRecord.relay.stop();
      }
      this.sessions.delete(profile.id);
      this.emit('status-changed', { profileId: profile.id, running: false, status: 'Ready' });
    });

    child.once('error', async () => {
      if (sessionRecord.relay) {
        await sessionRecord.relay.stop();
      }
      this.sessions.delete(profile.id);
      this.emit('status-changed', { profileId: profile.id, running: false, status: 'Ready' });
    });

    this.emit('status-changed', { profileId: profile.id, ...this.getStatusMap()[profile.id] });
    return this.getStatusMap()[profile.id];
  }

  buildLaunchArgs(profile, profileDataDir, relayPort) {
    const opts = profile.launchOptions || {};
    const privacy = profile.privacy || {};
    const args = [
      `--user-data-dir=${profileDataDir}`,
      '--no-first-run',
      '--no-default-browser-check',
      '--disable-background-networking',
    ];

    if (relayPort) {
      args.push(`--proxy-server=http://127.0.0.1:${relayPort}`);
      // Prevent local DNS leaks by routing hostname resolution through the proxy tunnel
      args.push('--host-resolver-rules=MAP * ~NOTFOUND , EXCLUDE 127.0.0.1');
    }

    if (privacy.webrtcMode === 'disable_non_proxied_udp') {
      args.push('--force-webrtc-ip-handling-policy=disable_non_proxied_udp');
    }

    const width = Number(opts.windowWidth) || 1280;
    const height = Number(opts.windowHeight) || 800;
    args.push(`--window-size=${width},${height}`);

    if (opts.language) {
      args.push(`--lang=${opts.language}`);
    }

    if (Array.isArray(opts.extensionsPaths) && opts.extensionsPaths.length > 0) {
      const validExts = opts.extensionsPaths.filter((p) => p && fs.existsSync(p));
      if (validExts.length > 0) {
        args.push(`--load-extension=${validExts.join(',')}`);
      }
    }

    if (opts.extraFlags && String(opts.extraFlags).trim()) {
      const splitFlags = String(opts.extraFlags)
        .trim()
        .split(/\s+/)
        .filter((f) => f.startsWith('--'));
      args.push(...splitFlags);
    }

    if (opts.startUrl && String(opts.startUrl).trim()) {
      args.push(String(opts.startUrl).trim());
    }

    return args;
  }

  async stopProfile(profileId) {
    const sess = this.sessions.get(profileId);
    if (!sess) return false;

    if (sess.process && !sess.process.killed) {
      try {
        if (process.platform === 'win32' && sess.process.pid) {
          spawn('taskkill', ['/PID', String(sess.process.pid), '/T', '/F'], { windowsHide: true });
        } else {
          sess.process.kill('SIGTERM');
        }
      } catch {
        // Ignore if already exited
      }
    }

    if (sess.relay) {
      await sess.relay.stop();
    }
    this.sessions.delete(profileId);
    this.emit('status-changed', { profileId, running: false, status: 'Ready' });
    return true;
  }

  async stopAll() {
    const ids = Array.from(this.sessions.keys());
    for (const id of ids) {
      await this.stopProfile(id);
    }
  }

  tripKillSwitch(profileId, reason = 'Manual kill-switch test') {
    const sess = this.sessions.get(profileId);
    if (!sess || !sess.relay) return false;
    sess.relay.tripKillSwitch(reason);
    return true;
  }

  resetKillSwitch(profileId) {
    const sess = this.sessions.get(profileId);
    if (!sess || !sess.relay) return false;
    sess.relay.resetKillSwitch();
    return true;
  }
}

module.exports = {
  BrowserManager,
  detectBrowsers,
  resolveBrowserBinary,
  applyChromiumProfilePreferences,
};
