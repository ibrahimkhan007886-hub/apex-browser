const path = require('path');
const fs = require('fs');
const { app, BrowserWindow, ipcMain, dialog } = require('electron');
const { ProfileStore } = require('./store');
const { BrowserManager, detectBrowsers } = require('./browser-launcher');
const { parseProxyInput } = require('./proxy-parser');
const { checkProxy, PROXY_PROVIDERS } = require('./proxy-checker');
const { getEditionConfig } = require('../shared/edition');

let mainWindow = null;
let store = null;
let browserManager = null;
let isQuitting = false;

function createWindow() {
  const edition = getEditionConfig();
  mainWindow = new BrowserWindow({
    width: 1360,
    height: 860,
    minWidth: 1080,
    minHeight: 700,
    title: `Apex Browser — ${edition.label}`,
    backgroundColor: '#0b0f19',
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

  mainWindow.loadFile(path.join(__dirname, '..', 'renderer', 'index.html'));

  mainWindow.on('close', async (e) => {
    if (isQuitting) return;
    const settings = store.getSettings();
    const runningCount = browserManager.getRunningIds().length;
    if (settings.preferences.confirmBeforeClosing && runningCount > 0) {
      e.preventDefault();
      const result = await dialog.showMessageBox(mainWindow, {
        type: 'question',
        buttons: ['Close All & Exit', 'Cancel'],
        defaultId: 1,
        title: 'Confirm Exit',
        message: `${runningCount} browser profile(s) are currently running.`,
        detail: 'Closing Apex Browser will stop active proxy relays and close launched profiles.',
      });
      if (result.response === 0) {
        isQuitting = true;
        await browserManager.stopAll();
        app.quit();
      }
    } else if (runningCount > 0) {
      e.preventDefault();
      isQuitting = true;
      await browserManager.stopAll();
      app.quit();
    }
  });
}

function registerIpcHandlers() {
  ipcMain.handle('app:get-state', async () => {
    const edition = getEditionConfig();
    const settings = store.getSettings();
    const browsers = await detectBrowsers(settings.preferences.customBrowserPath);
    return {
      version: app.getVersion(),
      edition,
      settings,
      browsers,
      providers: Object.values(PROXY_PROVIDERS).map(({ id, name }) => ({ id, name })),
      statuses: browserManager.getStatusMap(),
    };
  });

  ipcMain.handle('profiles:list', () => ({
    profiles: store.listProfiles(),
    statuses: browserManager.getStatusMap(),
    edition: getEditionConfig(),
  }));

  ipcMain.handle('profiles:create', (_e, payload) => store.createProfile(payload));
  ipcMain.handle('profiles:update', (_e, id, patch) => store.updateProfile(id, patch));
  ipcMain.handle('profiles:clone', (_e, id) => store.cloneProfile(id));
  ipcMain.handle('profiles:delete', async (_e, id) => {
    await browserManager.stopProfile(id);
    return store.deleteProfile(id);
  });

  ipcMain.handle('profiles:export-csv', async () => {
    const { canceled, filePath } = await dialog.showSaveDialog(mainWindow, {
      title: 'Export Profiles to CSV',
      defaultPath: 'apex-profiles.csv',
      filters: [{ name: 'CSV Files', extensions: ['csv'] }],
    });
    if (canceled || !filePath) return { canceled: true };
    fs.writeFileSync(filePath, store.exportProfilesCsv(), 'utf8');
    return { canceled: false, filePath };
  });

  ipcMain.handle('profiles:export-backup', async (_e, id) => {
    const profile = store.getProfile(id);
    if (!profile) throw new Error('Profile not found');
    const safeName = (profile.name || 'profile').replace(/[^a-zA-Z0-9_-]/g, '_');
    const { canceled, filePath } = await dialog.showSaveDialog(mainWindow, {
      title: 'Export Profile Backup',
      defaultPath: `${safeName}.apexbackup.zip`,
      filters: [{ name: 'Apex Backup ZIP', extensions: ['zip'] }],
    });
    if (canceled || !filePath) return { canceled: true };
    store.exportProfileBackupZip(id, filePath, true);
    return { canceled: false, filePath };
  });

  ipcMain.handle('profiles:import-backup', async () => {
    const { canceled, filePaths } = await dialog.showOpenDialog(mainWindow, {
      title: 'Import Profile Backup',
      properties: ['openFile'],
      filters: [{ name: 'ZIP Backup', extensions: ['zip'] }],
    });
    if (canceled || !filePaths || !filePaths[0]) return { canceled: true };
    const profile = store.importProfileBackupZip(filePaths[0]);
    return { canceled: false, profile };
  });

  ipcMain.handle('browser:launch', async (_e, id) => {
    const settings = store.getSettings();
    return browserManager.launchProfile(id, settings.preferences.customBrowserPath);
  });

  ipcMain.handle('browser:launch-batch', async (_e, ids = []) => {
    const settings = store.getSettings();
    const results = [];
    for (const id of ids) {
      try {
        const res = await browserManager.launchProfile(id, settings.preferences.customBrowserPath);
        results.push({ id, ok: true, res });
      } catch (err) {
        results.push({ id, ok: false, error: err.message });
      }
    }
    return results;
  });

  ipcMain.handle('browser:stop', (_e, id) => browserManager.stopProfile(id));
  ipcMain.handle('browser:trip-kill-switch', (_e, id) => browserManager.tripKillSwitch(id));
  ipcMain.handle('browser:reset-kill-switch', (_e, id) => browserManager.resetKillSwitch(id));

  ipcMain.handle('browser:detect', async () => {
    const settings = store.getSettings();
    return detectBrowsers(settings.preferences.customBrowserPath);
  });

  ipcMain.handle('browser:pick-binary', async () => {
    const { canceled, filePaths } = await dialog.showOpenDialog(mainWindow, {
      title: 'Select Chromium-Based Browser Executable',
      properties: ['openFile'],
      filters: [{ name: 'Executables', extensions: ['exe'] }],
    });
    if (canceled || !filePaths || !filePaths[0]) return null;
    return filePaths[0];
  });

  ipcMain.handle('browser:pick-extension', async () => {
    const { canceled, filePaths } = await dialog.showOpenDialog(mainWindow, {
      title: 'Select Unpacked Chrome Extension Folder',
      properties: ['openDirectory'],
    });
    if (canceled || !filePaths || !filePaths[0]) return null;
    return filePaths[0];
  });

  ipcMain.handle('proxy:parse', (_e, input, protocol) => parseProxyInput(input, protocol));
  ipcMain.handle('proxy:check', (_e, proxyConfig, providerId) => checkProxy(proxyConfig, providerId));
  ipcMain.handle('settings:get', () => store.getSettings());
  ipcMain.handle('settings:update', (_e, patch) => store.updateSettings(patch));
}

app.whenReady().then(() => {
  const dataRoot = path.join(app.getPath('userData'), 'apex-data');
  store = new ProfileStore(dataRoot);
  browserManager = new BrowserManager(store);

  browserManager.on('status-changed', (payload) => {
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send('browser:status-changed', payload);
    }
  });

  registerIpcHandlers();
  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', async () => {
  if (process.platform !== 'darwin') {
    await browserManager.stopAll();
    app.quit();
  }
});
