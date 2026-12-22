// Render-speed benchmark — runs the Fast Render loop shapes headless in the app's own Electron 33.
// Measures: draw-only fps, VideoFrame copy cost, VideoEncoder fps (prefer-hardware vs prefer-software),
// require-hardware probe, combined draw+encode fps, and the caption-cache fix (A2) vs current (A).
// Usage: xvfb-run -a <electron> bench-main.js   (from this dir)
const { app, BrowserWindow } = require('electron');
const path = require('path');
app.commandLine.appendSwitch('no-sandbox');
app.commandLine.appendSwitch('disable-dev-shm-usage');
app.whenReady().then(() => {
  const win = new BrowserWindow({ show: false, width: 1400, height: 900, webPreferences: { nodeIntegration: false, contextIsolation: true } });
  win.webContents.on('console-message', (_e, _level, msg) => {
    if (String(msg).indexOf('BENCH') === 0) console.log(String(msg).slice(5));
  });
  win.loadFile(path.join(__dirname, 'bench4.html'));
  setTimeout(() => { try { app.quit(); } catch (e) {} }, 120000);
});
