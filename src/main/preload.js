const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('apexApi', {
  getAppState: () => ipcRenderer.invoke('app:get-state'),
  listProfiles: () => ipcRenderer.invoke('profiles:list'),
  createProfile: (payload) => ipcRenderer.invoke('profiles:create', payload),
  updateProfile: (id, patch) => ipcRenderer.invoke('profiles:update', id, patch),
  cloneProfile: (id) => ipcRenderer.invoke('profiles:clone', id),
  deleteProfile: (id) => ipcRenderer.invoke('profiles:delete', id),
  exportCsv: () => ipcRenderer.invoke('profiles:export-csv'),
  exportBackup: (id) => ipcRenderer.invoke('profiles:export-backup', id),
  importBackup: () => ipcRenderer.invoke('profiles:import-backup'),
  launchProfile: (id) => ipcRenderer.invoke('browser:launch', id),
  launchBatch: (ids) => ipcRenderer.invoke('browser:launch-batch', ids),
  stopProfile: (id) => ipcRenderer.invoke('browser:stop', id),
  tripKillSwitch: (id) => ipcRenderer.invoke('browser:trip-kill-switch', id),
  resetKillSwitch: (id) => ipcRenderer.invoke('browser:reset-kill-switch', id),
  detectBrowsers: () => ipcRenderer.invoke('browser:detect'),
  pickBrowserBinary: () => ipcRenderer.invoke('browser:pick-binary'),
  pickExtensionDir: () => ipcRenderer.invoke('browser:pick-extension'),
  parseProxy: (input, protocol) => ipcRenderer.invoke('proxy:parse', input, protocol),
  checkProxy: (proxyConfig, providerId) => ipcRenderer.invoke('proxy:check', proxyConfig, providerId),
  getSettings: () => ipcRenderer.invoke('settings:get'),
  updateSettings: (patch) => ipcRenderer.invoke('settings:update', patch),
  onStatusChanged: (callback) => {
    const listener = (_event, payload) => callback(payload);
    ipcRenderer.on('browser:status-changed', listener);
    return () => ipcRenderer.removeListener('browser:status-changed', listener);
  },
});
