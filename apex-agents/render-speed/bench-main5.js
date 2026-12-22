// Render-speed benchmark 5 — slow path: fps gate must bail at the probe.
// Runs bench5.html (50ms/frame busy-wait = ~20fps slow regime) in the app's Electron.
// Usage: xvfb-run -a <electron> bench-main5.js   (from this dir)
const { app, BrowserWindow } = require('electron');
const path = require('path');
app.commandLine.appendSwitch('no-sandbox');
app.commandLine.appendSwitch('disable-dev-shm-usage');
app.whenReady().then(() => {
  const win = new BrowserWindow({ show: false, width: 1400, height: 900, webPreferences: { nodeIntegration: false, contextIsolation: true } });
  win.webContents.on('console-message', (_e, _level, msg) => {
    if (String(msg).indexOf('BENCH') === 0) console.log(String(msg).slice(5));
  });
  win.loadFile(path.join(__dirname, 'bench5.html'));
  // Bail happens at f=90 (~5s); 30s is plenty — no need for bench-main4's 120s.
  setTimeout(() => { try { app.quit(); } catch (e) {} }, 30000);
});
