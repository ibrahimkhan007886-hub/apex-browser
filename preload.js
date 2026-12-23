const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('apexAPI', {
  getState: () => ipcRenderer.invoke('get-state'),
  createProfile: (payload) => ipcRenderer.invoke('create-profile', payload),
  updateProfile: (id, updates) => ipcRenderer.invoke('update-profile', { id, updates }),
  cloneProfile: (id) => ipcRenderer.invoke('clone-profile', id),
  deleteProfile: (id) => ipcRenderer.invoke('delete-profile', id),
  restoreProfile: (id) => ipcRenderer.invoke('restore-profile', id),
  bulkImport: (rawText) => ipcRenderer.invoke('bulk-import', rawText),
  batchLaunch: (ids) => ipcRenderer.invoke('batch-launch', ids),
  batchStop: (ids) => ipcRenderer.invoke('batch-stop', ids),
  batchDelete: (ids) => ipcRenderer.invoke('batch-delete', ids),
  checkProxy: (proxy) => ipcRenderer.invoke('check-proxy', proxy),
  checkProfileProxy: (id) => ipcRenderer.invoke('check-profile-proxy', id),
  checkAllProxies: () => ipcRenderer.invoke('check-all-proxies'),
  launchProfile: (id) => ipcRenderer.invoke('launch-profile', id),
  stopProfile: (id) => ipcRenderer.invoke('stop-profile', id),
  socialAction: (platform) => ipcRenderer.invoke('social-action', platform),
  unlockAdmin: (key) => ipcRenderer.invoke('unlock-admin', key),
  exportCSV: () => ipcRenderer.invoke('export-csv'),
  openExternal: (url) => ipcRenderer.invoke('open-external', url),
  previewFingerprint: (overrides) => ipcRenderer.invoke('preview-fingerprint', overrides),
  getTotp: (secret) => ipcRenderer.invoke('get-totp', secret),
  addExtensionFolder: () => ipcRenderer.invoke('add-extension-folder'),
  removeExtension: (id) => ipcRenderer.invoke('remove-extension', id),
  saveProfileTemplate: (tpl) => ipcRenderer.invoke('save-profile-template', tpl),
  deleteProfileTemplate: (id) => ipcRenderer.invoke('delete-profile-template', id),
  checkAppUpdate: () => ipcRenderer.invoke('check-app-update'),
  downloadAndInstallUpdate: (url) => ipcRenderer.invoke('download-and-install-update', url),
  profileHealthCheck: (id) => ipcRenderer.invoke('profile-health-check', id),
  exportEncryptedProfile: (id, password) => ipcRenderer.invoke('export-encrypted-profile', { id, password }),
  importEncryptedProfile: (password) => ipcRenderer.invoke('import-encrypted-profile', password),

  // Window Synchronizer
  syncStart: (payload) => ipcRenderer.invoke('sync-start', payload),
  syncStop: () => ipcRenderer.invoke('sync-stop'),
  syncStatus: () => ipcRenderer.invoke('sync-status'),
  syncNavigate: (url, ids) => ipcRenderer.invoke('sync-navigate', { url, ids }),
  syncLines: (lines, ids) => ipcRenderer.invoke('sync-lines', { lines, ids }),
  syncArrange: (width, height) => ipcRenderer.invoke('sync-arrange', { width, height }),

  // No-Code RPA
  rpaGetWorkflows: () => ipcRenderer.invoke('rpa-get-workflows'),
  rpaSaveWorkflow: (workflow) => ipcRenderer.invoke('rpa-save-workflow', workflow),
  rpaDeleteWorkflow: (id) => ipcRenderer.invoke('rpa-delete-workflow', id),
  rpaRun: (workflow, profileIds) => ipcRenderer.invoke('rpa-run', { workflow, profileIds }),

  onStatusUpdate: (cb) => ipcRenderer.on('profile-status-update', (_, data) => cb(data)),
  onRpaLog: (cb) => ipcRenderer.on('rpa-log', (_, msg) => cb(msg)),
  onSyncLog: (cb) => ipcRenderer.on('sync-log', (_, msg) => cb(msg)),
  onUpdateProgress: (cb) => ipcRenderer.on('update-progress', (_, pct) => cb(pct))
});
