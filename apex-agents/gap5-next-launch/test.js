// APEX QA — GAP 5 Next-Launch Auto-Apply functional tests (Mr Update Agent)
// User decision 2026-11-28 00:00 PST: "Agli baar khulte hi... Asa kr do" —
// update download ke baad koi Restart & Update prompt/countdown nahi; member
// jab app dobara khole, naya version laga hua mile. 30s countdown NOT chosen.
// Root change: background download sirf pending record karta hai
// ('apexAutoUpdatePending' {version, path}); agle launch par window khulne se
// PEHLE apexApplyPendingUpdate() naya exe launch + purana band karta hai.
// Real code extracted from main.js/index.html and run in vm — marker grep
// nahi, behaviour test hai. Caption/transition test.js pattern.
// Usage: node test.js [base-dir]  (default ~/workspace/your_files)
// Exit 0 = ALL PASS, 1 = koi FAIL (NO-GO).
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const crypto = require('crypto');
const { spawnSync } = require('child_process');

const BASE = process.argv[2] || '/home/hatch/workspace/your_files';
const BUILDS = { admin: path.join(BASE, 'apex-admin-build'), team: path.join(BASE, 'apex-team-build') };
let PASS = 0, FAIL = 0;
const FAILS = [];
function ok(id, desc, cond, extra) {
  if (cond) { PASS++; console.log('PASS ' + id + ' — ' + desc); }
  else { FAIL++; FAILS.push(id); console.log('FAIL ' + id + ' — ' + desc + (extra ? ' :: ' + extra : '')); }
}
function countIn(hay, needle) {
  if (!hay || !needle) return 0; let n = 0, i = 0;
  for (;;) { const j = hay.indexOf(needle, i); if (j < 0) break; n++; i = j + needle.length; }
  return n;
}
// ---- balanced-brace extraction (panels/test.js pattern, regex-aware) ----
function braceEnd(src, i) {
  let d = 0, q = null, esc = false;
  for (; i < src.length; i++) {
    const c = src[i];
    if (q) {
      if (esc) esc = false;
      else if (c === '\\') esc = true;
      else if (c === q) q = null;
      continue;
    }
    if (c === "'" || c === '"' || c === '`') { q = c; continue; }
    if (c === '/') {
      const nx = src[i + 1];
      if (nx === '/') { while (i < src.length && src[i] !== '\n') i++; continue; }
      if (nx === '*') { i += 2; while (i < src.length && !(src[i] === '*' && src[i + 1] === '/')) i++; i++; continue; }
      let j = i - 1;
      while (j >= 0 && /\s/.test(src[j])) j--;
      const pc = j < 0 ? '' : src[j];
      let word = '';
      if (pc && /[a-zA-Z_$]/.test(pc)) { let k = j; while (k >= 0 && /[a-zA-Z0-9_$]/.test(src[k])) k--; word = src.slice(k + 1, j + 1); }
      const regexStart = !pc || '=(:,!&|?;{}[]+-*%^~<>'.indexOf(pc) >= 0 ||
        ['return', 'typeof', 'case', 'delete', 'void', 'in', 'of', 'new', 'else', 'do'].indexOf(word) >= 0;
      if (regexStart) {
        i++;
        let inClass = false;
        for (; i < src.length; i++) {
          const rc = src[i];
          if (rc === '\\') { i++; continue; }
          if (rc === '[') inClass = true;
          else if (rc === ']') inClass = false;
          else if (rc === '/' && !inClass) break;
          else if (rc === '\n') break;
        }
        while (i + 1 < src.length && /[a-z]/i.test(src[i + 1])) i++;
        continue;
      }
      continue;
    }
    if (c === '{' || c === '[') d++;
    else if (c === '}' || c === ']') { d--; if (d === 0) return i + 1; }
  }
  return -1;
}
function extractFn(src, name) {
  let m = src.indexOf('function ' + name + '(');
  if (m < 0) return null;
  if (src.slice(m - 6, m) === 'async ') m -= 6; // async function: keep the keyword
  const b = src.indexOf('{', m);
  const e = braceEnd(src, b);
  if (e < 0) return null;
  return src.slice(m, e);
}
function md5(s) { return crypto.createHash('md5').update(s).digest('hex'); }
// G10 baseline (freeze r35, refreshed 2026-11-28 — buildWindows ONLY changed by authorized Round 35 Timecode Mastery v2; other 4 values unchanged vs r34) — must not change. R45 FINAL re-pin 2026-11-29 (test-only): buildWindows = a53d88b1… (3-style split rule inkstickman+history+psychstickman; V5 b7c288d0… R44 Ink-only superseded, authorized task hash V6). R52 re-pin 2026-12-01 (test-only): buildWindows = ab860c49… (V8 — R49 authorized Spanish split words + forced split + final rule table; live==R51/R52 freeze, function unchanged since R51). R56 re-pin 2026-12-08 (test-only, W9): buildWindows = a5356951… (R56 authorized Ember 8–12s bounds line only; G10 wrapper GO).
const G10 = {
  admin: { buildWindows: 'a53569514a249df1cccf7a5400960916', placeImageFile: 'b67663f9c55a061b5b36643868050ab7', extendLastWindowToAudio: '1aa6189893f9d40c2e02d045496c7973', buildCapChunks: '2fbf06964df70d003a494a2872ed3144', createCapCutDraft: 'e8774a8850d57973920cd23e5d0ab64b' },
  team: { buildWindows: 'a53569514a249df1cccf7a5400960916', placeImageFile: 'b67663f9c55a061b5b36643868050ab7', extendLastWindowToAudio: '1aa6189893f9d40c2e02d045496c7973', buildCapChunks: '2fbf06964df70d003a494a2872ed3144', createCapCutDraft: 'e8774a8850d57973920cd23e5d0ab64b' },
};
const G10_FILES = { buildWindows: 'index.html', placeImageFile: 'index.html', extendLastWindowToAudio: 'index.html', buildCapChunks: 'index.html', createCapCutDraft: 'main.js' };

// ---- stub store/shell/fs/app for apexApplyPendingUpdate (real fn, vm) ----
function makeStubs(opts) {
  opts = opts || {};
  const data = {};
  if (opts.pending) data.apexAutoUpdatePending = opts.pending;
  if (opts.dedupe) data.apexAutoUpdateDownload = opts.dedupe;
  const deleted = [];
  const store = {
    get: function (k, d) { return (k in data) ? data[k] : (d === undefined ? null : d); },
    set: function (k, v) { data[k] = v; },
    delete: function (k) { deleted.push(k); delete data[k]; },
  };
  const opened = [];
  const shell = {
    openPath: async function (p) { opened.push(p); return opts.openErr || ''; },
  };
  let quitCalled = 0;
  const app = { quit: function () { quitCalled++; } };
  const fsStub = {
    existsSync: function (p) { return opts.exists === undefined ? true : opts.exists; },
    statSync: function (p) { return { size: (opts.size === undefined ? 115000000 : opts.size) }; },
  };
  return { data, deleted, store, opened, shell, app, quitCalled: function () { return quitCalled; }, fsStub };
}

async function runApply(mainJs, stubs, version) {
  const applySrc = extractFn(mainJs, 'apexApplyPendingUpdate');
  const verSrc = extractFn(mainJs, 'apexVerNewer');
  if (!applySrc || !verSrc) return { err: 'extract fail' };
  const sandbox = {
    store: stubs.store, shell: stubs.shell, fs: stubs.fsStub, app: stubs.app,
    APEX_VERSION: version || '1.0.4',
  };
  vm.createContext(sandbox);
  vm.runInContext(verSrc + '\n' + applySrc, sandbox);
  const fn = vm.runInContext('apexApplyPendingUpdate', sandbox);
  const r = await fn();
  return { r: r, stubs: stubs };
}

(async function main() {
  for (const bname of ['admin', 'team']) {
    const tag = bname === 'admin' ? 'A' : 'T';
    const html = fs.readFileSync(path.join(BUILDS[bname], 'index.html'), 'utf8');
    const mainJs = fs.readFileSync(path.join(BUILDS[bname], 'main.js'), 'utf8');

    // ---- A1: apexApplyPendingUpdate behaviour (real fn in vm) ----
    const P = 'C:\\Users\\Ibrahim\\Downloads\\APEX-AI-MEDIA-Team-v1.0.5.exe';
    // 1. pending newer + file ok -> apply: openPath + delete pending + quit, true
    let s = makeStubs({ pending: { version: '1.0.5', path: P } });
    let res = await runApply(mainJs, s, '1.0.4');
    ok(tag + '-A1a', 'pending newer + file ok -> apply (true)', res.r === true && s.opened[0] === P && s.quitCalled() === 1, 'r=' + res.r + ' opened=' + JSON.stringify(s.opened));
    ok(tag + '-A1b', 'pending newer -> pending record deleted after apply', !('apexAutoUpdatePending' in s.data) && s.deleted.indexOf('apexAutoUpdatePending') >= 0);
    // 2. pending same version -> NO apply, stale cleared
    s = makeStubs({ pending: { version: '1.0.4', path: P } });
    res = await runApply(mainJs, s, '1.0.4');
    ok(tag + '-A2a', 'pending same version -> no apply (false), no openPath', res.r === false && s.opened.length === 0);
    ok(tag + '-A2b', 'pending same version -> stale record cleared', !('apexAutoUpdatePending' in s.data));
    // 3. pending older version -> NO apply (no loop), cleared
    s = makeStubs({ pending: { version: '1.0.3', path: P } });
    res = await runApply(mainJs, s, '1.0.4');
    ok(tag + '-A3', 'pending older version -> no apply, cleared', res.r === false && s.opened.length === 0 && !('apexAutoUpdatePending' in s.data));
    // 4. pending newer but file missing -> NO apply, cleared, normal launch
    s = makeStubs({ pending: { version: '1.0.5', path: P }, exists: false });
    res = await runApply(mainJs, s, '1.0.4');
    ok(tag + '-A4', 'pending newer + file missing -> no apply, cleared', res.r === false && s.opened.length === 0 && !('apexAutoUpdatePending' in s.data));
    // 5. pending newer but zero-size file -> NO apply, cleared
    s = makeStubs({ pending: { version: '1.0.5', path: P }, size: 0 });
    res = await runApply(mainJs, s, '1.0.4');
    ok(tag + '-A5', 'pending newer + zero-size file -> no apply, cleared', res.r === false && s.opened.length === 0 && !('apexAutoUpdatePending' in s.data));
    // 6. pending newer but path not .exe -> NO apply, cleared
    s = makeStubs({ pending: { version: '1.0.5', path: 'C:\\Users\\Ibrahim\\Downloads\\update-v1.0.5.zip' } });
    res = await runApply(mainJs, s, '1.0.4');
    ok(tag + '-A6', 'pending newer + non-exe path -> no apply, cleared', res.r === false && s.opened.length === 0 && !('apexAutoUpdatePending' in s.data));
    // 7. openPath fails -> NO apply, pending + dedupe cleared, no quit (app keeps running)
    s = makeStubs({ pending: { version: '1.0.5', path: P }, dedupe: { version: '1.0.5', path: P }, openErr: 'Permission denied' });
    res = await runApply(mainJs, s, '1.0.4');
    ok(tag + '-A7a', 'openPath fail -> no apply, no quit', res.r === false && s.quitCalled() === 0);
    ok(tag + '-A7b', 'openPath fail -> pending + dedupe cleared (fresh download next check)', !('apexAutoUpdatePending' in s.data) && !('apexAutoUpdateDownload' in s.data));
    // 8. no pending at all -> false, nothing happens
    s = makeStubs({});
    res = await runApply(mainJs, s, '1.0.4');
    ok(tag + '-A8', 'no pending -> false, no openPath, no quit', res.r === false && s.opened.length === 0 && s.quitCalled() === 0);
    // 9. malformed pending (version only / path only) -> false
    s = makeStubs({ pending: { version: '1.0.5' } });
    res = await runApply(mainJs, s, '1.0.4');
    ok(tag + '-A9a', 'pending without path -> false', res.r === false && s.opened.length === 0);
    s = makeStubs({ pending: { path: P } });
    res = await runApply(mainJs, s, '1.0.4');
    ok(tag + '-A9b', 'pending without version -> false', res.r === false && s.opened.length === 0);
    // 10. double update: latest pending wins (1.0.6 overwrites 1.0.5)
    s = makeStubs({ pending: { version: '1.0.6', path: P.replace('1.0.5', '1.0.6') } });
    res = await runApply(mainJs, s, '1.0.4');
    ok(tag + '-A10', 'double update -> latest pending (1.0.6) applied', res.r === true && s.opened[0].indexOf('1.0.6') >= 0);

    // ---- A2: bg download handler sets pending in BOTH paths ----
    const bgIdx = mainJs.indexOf("ipcMain.handle('apex-download-update-bg'");
    let bgSrc = null;
    if (bgIdx >= 0) { const b = mainJs.indexOf('{', mainJs.indexOf('=>', bgIdx)); const e = braceEnd(mainJs, b); bgSrc = mainJs.slice(bgIdx, e); }
    ok(tag + '-A11', 'bg download handler extracts', !!bgSrc);
    if (bgSrc) {
      ok(tag + '-A12', 'bg handler sets apexAutoUpdatePending in both paths (fresh + already)', countIn(bgSrc, "store.set('apexAutoUpdatePending'") === 2, 'count=' + countIn(bgSrc, "store.set('apexAutoUpdatePending'"));
      ok(tag + '-A13', 'bg handler still sets dedupe record', countIn(bgSrc, "store.set('apexAutoUpdateDownload'") === 1);
    }

    // ---- A3: whenReady gate — pending apply BEFORE window ----
    ok(tag + '-A14', 'whenReady awaits apexApplyPendingUpdate before createWindow', mainJs.indexOf('await apexApplyPendingUpdate()') >= 0 && mainJs.indexOf('await apexApplyPendingUpdate()') < mainJs.indexOf('createWindow();', mainJs.indexOf('await apexApplyPendingUpdate()')));
    ok(tag + '-A15', 'old direct whenReady(createWindow) gone', countIn(mainJs, 'app.whenReady().then(createWindow);') === 0);

    // ---- A4: apex-open-update IPC retained (UPD-M3) ----
    ok(tag + '-A16', 'apex-open-update IPC retained', countIn(mainJs, "ipcMain.handle('apex-open-update'") === 1);

    // ---- A5: manual download flow untouched (immediate apply, user-initiated) ----
    const dlIdx = mainJs.indexOf("ipcMain.handle('apex-download-update'");
    let dlSrc = null;
    if (dlIdx >= 0) { const b = mainJs.indexOf('{', mainJs.indexOf('=>', dlIdx)); const e = braceEnd(mainJs, b); dlSrc = mainJs.slice(dlIdx, e); }
    ok(tag + '-A17', 'manual download handler still opens new exe immediately', !!dlSrc && dlSrc.indexOf('shell.openPath(dest)') >= 0 && dlSrc.indexOf('app.quit()') >= 0, dlSrc ? '' : 'handler not found');

    // ---- A6: G10 untouched ----
    for (const fn of ['buildWindows', 'placeImageFile', 'extendLastWindowToAudio', 'buildCapChunks', 'createCapCutDraft']) {
      const src = fs.readFileSync(path.join(BUILDS[bname], G10_FILES[fn]), 'utf8');
      const fsrc = extractFn(src, fn);
      ok(tag + '-A18-' + fn, 'G10 md5 unchanged: ' + fn, !!fsrc && md5(fsrc) === G10[bname][fn], fsrc ? 'got ' + md5(fsrc) : 'extract fail');
    }

    // ---- A7: node --check both mains ----
    const chk = spawnSync('node', ['--check', path.join(BUILDS[bname], 'main.js')], { encoding: 'utf8' });
    ok(tag + '-A19', 'node --check main.js clean', chk.status === 0, chk.stderr || '');

    if (bname === 'team') {
      // ---- B1: restart popup GONE, next-launch popup present ----
      ok('T-B1a', 'apexUpdRestartPopup absent (Team)', countIn(html, 'apexUpdRestartPopup') === 0, 'count=' + countIn(html, 'apexUpdRestartPopup'));
      ok('T-B1b', 'apexUpdNextLaunchPopup present (def + call)', countIn(html, 'apexUpdNextLaunchPopup') === 2, 'count=' + countIn(html, 'apexUpdNextLaunchPopup'));
      // ---- B2: next-launch popup content (real fn source) ----
      const nlFn = extractFn(html, 'apexUpdNextLaunchPopup');
      ok('T-B2a', 'next-launch popup extracts', !!nlFn);
      if (nlFn) {
        const nlNoComment = nlFn.replace(/\/\*[\s\S]*?\*\//g, ''); // comments me "Restart" shabd allowed hai — sirf user ko dikhne wala text check karo
        ok('T-B2b', 'next-launch popup never calls api.openUpdate', nlNoComment.indexOf('api.openUpdate') < 0);
        ok('T-B2c', 'next-launch popup has NO Restart button/text', nlNoComment.indexOf('Restart & Update') < 0 && nlNoComment.indexOf('Restart') < 0);
        ok('T-B2d', 'next-launch popup says next time you open the app', nlFn.indexOf('next time you open the app') >= 0);
        ok('T-B2e', 'next-launch popup has only an OK button (no restart action)', nlFn.indexOf("textContent='OK'") >= 0 && nlFn.indexOf('Opening new version') < 0);
      }
      // ---- B3: download success branch -> next-launch popup, failure fallback intact ----
      const dlNow = extractFn(html, 'apexAutoUpdDownloadNow');
      ok('T-B3a', 'apexAutoUpdDownloadNow extracts', !!dlNow);
      if (dlNow) {
        ok('T-B3b', 'download success calls apexUpdNextLaunchPopup', dlNow.indexOf('apexUpdNextLaunchPopup(r.latestVersion, res.path)') >= 0);
        ok('T-B3c', 'download success status says next launch', dlNow.indexOf('next time you open the app') >= 0);
        ok('T-B3d', 'download failure still falls back to apexUpdatePopup', dlNow.indexOf('apexUpdatePopup(r)') >= 0);
      }
      // ---- B4: GAP 3 changelog flow intact ----
      ok('T-B4a', 'GAP 3 changelog popup still present', countIn(html, 'apexAutoUpdShowChanges') >= 2);
      ok('T-B4b', 'changelog Download button still starts download', html.indexOf("apexAutoUpdDownloadNow(r)") >= 0);
      ok('T-B4c', 'progress popup still present', !!extractFn(html, 'apexUpdProgressPopup'));
      ok('T-B4d', 'auto check on launch + 4h interval intact', html.indexOf('setInterval(apexAutoUpdCheck, 4*60*60*1000)') >= 0);
      // ---- B5: Settings label updated ----
      ok('T-B5a', 'Settings label no longer promises Restart & Update', html.indexOf('then asks once to Restart') < 0);
      ok('T-B5b', 'Settings label says applies next time you open the app', html.indexOf('applies the next time you open the app') >= 0);
      // ---- B6: OFF-mode manual flow intact ----
      ok('T-B6', 'OFF-mode 4s popup + manual download intact', !!extractFn(html, 'apexUpdatePopup') && !!extractFn(html, 'apexDoDownload'));
    } else {
      // ---- C: Admin — no auto flow, no restart prompt, manual flow intact ----
      ok('A-C1a', 'Admin: apexUpdRestartPopup absent (never existed)', countIn(html, 'apexUpdRestartPopup') === 0);
      ok('A-C1b', 'Admin: apexUpdNextLaunchPopup absent (Team-only UI)', countIn(html, 'apexUpdNextLaunchPopup') === 0);
      ok('A-C1c', 'Admin: no auto-update renderer flow', countIn(html, 'apexAutoUpdDownloadNow') === 0 && countIn(html, 'chkAutoUpdate') === 0);
      ok('A-C2', 'Admin: manual update flow intact (popup + download + launch check)', !!extractFn(html, 'apexUpdatePopup') && !!extractFn(html, 'apexDoDownload') && html.indexOf('apexUpdatePopup(r)') >= 0);
    }
  }

  // ---- D: Admin == Team engine (shared update code) ----
  const teamMain = fs.readFileSync(path.join(BUILDS.team, 'main.js'), 'utf8');
  const adminMain = fs.readFileSync(path.join(BUILDS.admin, 'main.js'), 'utf8');
  const tApply = extractFn(teamMain, 'apexApplyPendingUpdate');
  const aApply = extractFn(adminMain, 'apexApplyPendingUpdate');
  ok('D1', 'apexApplyPendingUpdate identical in Admin + Team', !!tApply && tApply === aApply);
  const tBg = teamMain.indexOf("ipcMain.handle('apex-download-update-bg'");
  const aBg = adminMain.indexOf("ipcMain.handle('apex-download-update-bg'");
  let tBgSrc = null, aBgSrc = null;
  if (tBg >= 0) { const b = teamMain.indexOf('{', teamMain.indexOf('=>', tBg)); tBgSrc = teamMain.slice(tBg, braceEnd(teamMain, b)); }
  if (aBg >= 0) { const b = adminMain.indexOf('{', adminMain.indexOf('=>', aBg)); aBgSrc = adminMain.slice(aBg, braceEnd(adminMain, b)); }
  ok('D2', 'bg download handler identical in Admin + Team', !!tBgSrc && tBgSrc === aBgSrc);

  console.log('\n' + PASS + ' PASS, ' + FAIL + ' FAIL' + (FAILS.length ? ' — ' + FAILS.join(', ') : ''));
  process.exit(FAIL ? 1 : 0);
})().catch(function (e) { console.log('FATAL ' + (e && e.stack || e)); process.exit(1); });
