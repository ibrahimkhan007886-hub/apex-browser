const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const AdmZip = require('adm-zip');
const { getEditionConfig } = require('../shared/edition');

const PROFILE_COLORS = [
  '#3B82F6',
  '#10B981',
  '#F59E0B',
  '#EF4444',
  '#8B5CF6',
  '#EC4899',
  '#06B6D4',
  '#84CC16',
];

const DEFAULT_SETTINGS = {
  account: {
    username: 'local-user',
    twoFactorEnabled: false,
    plan: 'Free',
  },
  preferences: {
    cloudSaving: false,
    serverLocation: 'United States',
    autoProxyCheck: true,
    fitToScreenOnStart: true,
    confirmBeforeClosing: true,
    colorfulStatusLabels: true,
    language: 'English',
    customBrowserPath: '',
  },
};

function createDefaultProfile(overrides = {}) {
  const now = new Date().toISOString();
  const id = overrides.id || crypto.randomUUID();
  const proxy = {
    enabled: false,
    protocol: 'http',
    host: '',
    port: '',
    username: '',
    password: '',
    rotating: false,
    rotationUrl: '',
    killSwitch: true,
    provider: 'ipwhois',
    lastCheck: null,
    ...(overrides.proxy || {}),
  };

  const privacy = {
    webrtcMode: 'disable_non_proxied_udp', // 'disable_non_proxied_udp' | 'default'
    geolocationMode: 'prompt', // 'prompt' | 'allow' | 'block'
    customDnsNote: '',
    ...(overrides.privacy || {}),
  };

  const launchOptions = {
    browserEngine: 'auto', // 'auto' | 'chrome' | 'edge' | 'brave' | 'custom'
    windowWidth: 1280,
    windowHeight: 800,
    startUrl: 'https://www.google.com',
    savePasswords: true,
    saveHistory: true,
    restoreSession: true,
    showProfileBadge: true,
    language: 'en-US',
    extensionsPaths: [],
    extraFlags: '',
    ...(overrides.launchOptions || {}),
  };

  return {
    id,
    name: overrides.name || 'New Profile',
    group: overrides.group || 'Default',
    tags: Array.isArray(overrides.tags) ? overrides.tags : [],
    notes: overrides.notes || '',
    color: overrides.color || PROFILE_COLORS[Math.floor(Math.random() * PROFILE_COLORS.length)],
    pinned: Boolean(overrides.pinned),
    disabled: Boolean(overrides.disabled),
    browserVersion: overrides.browserVersion || 'Auto-detect',
    createdAt: overrides.createdAt || now,
    updatedAt: overrides.updatedAt || now,
    proxy,
    privacy,
    launchOptions,
  };
}

class ProfileStore {
  constructor(baseDir) {
    this.baseDir = baseDir;
    this.profilesFile = path.join(baseDir, 'profiles.json');
    this.settingsFile = path.join(baseDir, 'settings.json');
    this.profilesDataDir = path.join(baseDir, 'profile-data');
    this._ensureDirs();
    this.profiles = this._loadJson(this.profilesFile, []);
    this.settings = this._mergeSettings(this._loadJson(this.settingsFile, DEFAULT_SETTINGS));
  }

  _ensureDirs() {
    fs.mkdirSync(this.baseDir, { recursive: true });
    fs.mkdirSync(this.profilesDataDir, { recursive: true });
  }

  _loadJson(filePath, fallback) {
    try {
      if (!fs.existsSync(filePath)) return JSON.parse(JSON.stringify(fallback));
      return JSON.parse(fs.readFileSync(filePath, 'utf8'));
    } catch {
      return JSON.parse(JSON.stringify(fallback));
    }
  }

  _saveJson(filePath, data) {
    const tmpPath = `${filePath}.tmp`;
    fs.writeFileSync(tmpPath, JSON.stringify(data, null, 2), 'utf8');
    fs.renameSync(tmpPath, filePath);
  }

  _mergeSettings(loaded) {
    return {
      account: { ...DEFAULT_SETTINGS.account, ...(loaded.account || {}) },
      preferences: { ...DEFAULT_SETTINGS.preferences, ...(loaded.preferences || {}) },
    };
  }

  getEdition() {
    return getEditionConfig();
  }

  getProfileDataDir(profileId) {
    const dir = path.join(this.profilesDataDir, profileId);
    fs.mkdirSync(dir, { recursive: true });
    return dir;
  }

  listProfiles() {
    return [...this.profiles].sort((a, b) => {
      if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
      return new Date(b.updatedAt) - new Date(a.updatedAt);
    });
  }

  getProfile(id) {
    return this.profiles.find((p) => p.id === id) || null;
  }

  createProfile(payload = {}) {
    const edition = this.getEdition();
    if (edition.maxProfiles !== null && this.profiles.length >= edition.maxProfiles) {
      const err = new Error(
        `Maximum profiles used (${this.profiles.length}/${edition.maxProfiles} in Public Edition). Upgrade or use Admin Edition for unlimited profiles.`
      );
      err.code = 'MAX_PROFILES_REACHED';
      throw err;
    }

    const profile = createDefaultProfile(payload);
    this.getProfileDataDir(profile.id);
    this.profiles.push(profile);
    this._saveJson(this.profilesFile, this.profiles);
    return profile;
  }

  updateProfile(id, patch = {}) {
    const idx = this.profiles.findIndex((p) => p.id === id);
    if (idx === -1) throw new Error('Profile not found');

    const current = this.profiles[idx];
    const updated = {
      ...current,
      ...patch,
      id: current.id,
      proxy: patch.proxy ? { ...current.proxy, ...patch.proxy } : current.proxy,
      privacy: patch.privacy ? { ...current.privacy, ...patch.privacy } : current.privacy,
      launchOptions: patch.launchOptions
        ? { ...current.launchOptions, ...patch.launchOptions }
        : current.launchOptions,
      updatedAt: new Date().toISOString(),
    };

    this.profiles[idx] = updated;
    this._saveJson(this.profilesFile, this.profiles);
    return updated;
  }

  cloneProfile(id) {
    const source = this.getProfile(id);
    if (!source) throw new Error('Profile not found');

    const clonePayload = JSON.parse(JSON.stringify(source));
    delete clonePayload.id;
    clonePayload.name = `${source.name} (Copy)`;
    clonePayload.pinned = false;
    clonePayload.createdAt = new Date().toISOString();
    clonePayload.updatedAt = clonePayload.createdAt;

    const cloned = this.createProfile(clonePayload);
    // Copy user-data-dir safely if present
    const srcDir = path.join(this.profilesDataDir, source.id);
    const dstDir = this.getProfileDataDir(cloned.id);
    if (fs.existsSync(srcDir)) {
      this._copyDirFiltered(srcDir, dstDir);
    }
    return cloned;
  }

  _copyDirFiltered(src, dst) {
    fs.mkdirSync(dst, { recursive: true });
    const skipNames = new Set(['SingletonLock', 'SingletonSocket', 'SingletonCookie', 'lockfile']);
    for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
      if (skipNames.has(entry.name)) continue;
      const srcPath = path.join(src, entry.name);
      const dstPath = path.join(dst, entry.name);
      if (entry.isDirectory()) {
        this._copyDirFiltered(srcPath, dstPath);
      } else if (entry.isFile()) {
        try {
          fs.copyFileSync(srcPath, dstPath);
        } catch {
          // Skip transient locked cache files
        }
      }
    }
  }

  deleteProfile(id) {
    const idx = this.profiles.findIndex((p) => p.id === id);
    if (idx === -1) return false;
    this.profiles.splice(idx, 1);
    this._saveJson(this.profilesFile, this.profiles);

    const dataDir = path.join(this.profilesDataDir, id);
    if (fs.existsSync(dataDir)) {
      fs.rmSync(dataDir, { recursive: true, force: true });
    }
    return true;
  }

  exportProfilesCsv() {
    const headers = ['ID', 'Name', 'Group', 'Tags', 'Pinned', 'Disabled', 'Proxy', 'BrowserVersion', 'LastEdit'];
    const escapeCsv = (val) => `"${String(val ?? '').replace(/"/g, '""')}"`;
    const rows = this.listProfiles().map((p) => {
      const proxyStr =
        p.proxy && p.proxy.enabled && p.proxy.host
          ? `${p.proxy.protocol}://${p.proxy.host}:${p.proxy.port}`
          : 'Direct';
      return [
        p.id,
        p.name,
        p.group,
        (p.tags || []).join('; '),
        p.pinned ? 'Yes' : 'No',
        p.disabled ? 'Yes' : 'No',
        proxyStr,
        p.browserVersion || '',
        p.updatedAt,
      ]
        .map(escapeCsv)
        .join(',');
    });
    return [headers.join(','), ...rows].join('\r\n');
  }

  exportProfileBackupZip(id, destinationZipPath, includeUserData = true) {
    const profile = this.getProfile(id);
    if (!profile) throw new Error('Profile not found');

    const zip = new AdmZip();
    zip.addFile('profile.json', Buffer.from(JSON.stringify(profile, null, 2), 'utf8'));

    if (includeUserData) {
      const dataDir = path.join(this.profilesDataDir, id);
      if (fs.existsSync(dataDir)) {
        this._addFolderToZip(zip, dataDir, 'user-data');
      }
    }

    zip.writeZip(destinationZipPath);
    return destinationZipPath;
  }

  _addFolderToZip(zip, folderPath, zipPrefix) {
    const skipNames = new Set(['Cache', 'Code Cache', 'GPUCache', 'SingletonLock', 'SingletonCookie', 'SingletonSocket']);
    for (const entry of fs.readdirSync(folderPath, { withFileTypes: true })) {
      if (skipNames.has(entry.name)) continue;
      const fullPath = path.join(folderPath, entry.name);
      const entryZipPath = `${zipPrefix}/${entry.name}`;
      if (entry.isDirectory()) {
        this._addFolderToZip(zip, fullPath, entryZipPath);
      } else if (entry.isFile()) {
        try {
          zip.addLocalFile(fullPath, zipPrefix);
        } catch {
          // Ignore locked temp files
        }
      }
    }
  }

  importProfileBackupZip(sourceZipPath) {
    const zip = new AdmZip(sourceZipPath);
    const profileEntry = zip.getEntry('profile.json');
    if (!profileEntry) {
      throw new Error('Invalid backup archive: missing profile.json');
    }

    const parsed = JSON.parse(profileEntry.getData().toString('utf8'));
    delete parsed.id;
    parsed.name = `${parsed.name || 'Imported Profile'} (Imported)`;
    const created = this.createProfile(parsed);
    const targetDir = this.getProfileDataDir(created.id);

    for (const entry of zip.getEntries()) {
      if (!entry.entryName.startsWith('user-data/') || entry.isDirectory) continue;
      const rel = entry.entryName.slice('user-data/'.length);
      const safeTarget = path.resolve(targetDir, rel);
      if (!safeTarget.startsWith(path.resolve(targetDir) + path.sep)) continue;
      fs.mkdirSync(path.dirname(safeTarget), { recursive: true });
      fs.writeFileSync(safeTarget, entry.getData());
    }

    return created;
  }

  getSettings() {
    return this.settings;
  }

  updateSettings(patch = {}) {
    this.settings = this._mergeSettings({
      account: { ...this.settings.account, ...(patch.account || {}) },
      preferences: { ...this.settings.preferences, ...(patch.preferences || {}) },
    });
    this._saveJson(this.settingsFile, this.settings);
    return this.settings;
  }
}

module.exports = {
  ProfileStore,
  createDefaultProfile,
  PROFILE_COLORS,
  DEFAULT_SETTINGS,
};
