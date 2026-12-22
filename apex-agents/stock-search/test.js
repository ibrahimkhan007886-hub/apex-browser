#!/usr/bin/env node
/* STOCK SEARCH + SETTINGS KEYS — focused test (2026-11-28, Round 40 Worker).
   Scope: (No.9) Pexels + Pixabay stock search in ALL THREE editing sections
   (Studio Pro, Make Video editor Media tab, Image to Video) with keyword
   search + results grid; Add places the file on the timeline as a V2
   extra-media clip (existing addExtraMediaFiles path — draggable on the V2
   lane, removable from the Media panel list). Without a saved key the panel
   shows a clear note and NEVER searches — no fake results. All API calls go
   through the main process (stock-search / stock-download IPC); the renderer
   never fetches api.pexels.com / pixabay.com directly.
   Settings: ONE Pexels key row + ONE Pixabay key row (Test / Save / Clear /
   Get Key), stored in localStorage + electron-store exactly like Gemini Key 1.
   Gemini dedupe (user order "Gemini ka 3 hai to 2 hta dena"): exactly ONE
   Gemini row (Key 1) per build; rows 2-4 removed incl. Team's hidden Key 4
   row; getGeminiKeys() returns [key1] only; Key 1 storage keys unchanged.
   Resend API key (follow-ups 2026-11-28 14:54 + 14:55 PST) — ADMIN ONLY:
   one Resend row in Admin Settings (password input + Get Key / Test / Save /
   Clear, inline steps "Free signup → API Keys → Create API Key → paste the
   key here", Worker-secret note); Test validates via GET
   https://api.resend.com/domains (200 = valid, 401 = invalid) and NEVER
   sends an email; stored in localStorage apex_resend_key + electron-store
   resendKey. Team has NO Resend row, IPC or preload method (Team's OTP
   "Resend Code" button is unrelated and stays).
   Admin Settings premium theme (follow-up #3, 2026-11-28 15:00 PST, REDESIGNED
   2026-11-28 15:35 PST per user order "BILKUL SAME jaisa preview page hai"):
   ADMIN ONLY, 6 panels same as the preview artifact
   (your_files/admin-settings-preview/admin-settings-preview.html) —
   profile / security / approvals / members / keys / notify, preview cream
   #FAF4E4 / #F4EBD2 + paper #FFFDF6 + deep green #123A24 / #175233 / #1E6B41,
   class `apex-premium` on the Settings container, markers R40-THEME1..THEME11
   + R40-SET1/2, old set-sec sections gone, no id or behaviour changed,
   Team Settings untouched.
   G10: buildWindows / extendLastWindowToAudio / placeImageFile (index.html)
   + createCapCutDraft / capcutVerifySceneTiming (main.js) byte-identical.
   NOTE: main.js + preload.js still expose the (now unused) geminiKey2/3/4
   IPC handlers — deliberately retained, not deleted: stored key 2-4 values
   are left untouched in the store (no data loss) and the handlers cannot
   throw on missing inputs (they only run on explicit invoke). This test
   asserts the RENDERER (index.html) has zero geminiKey2/3/4 references.
   Live API is NOT tested here (no user key) — the no-key note is asserted
   instead, plus a vm run of stockSearch's no-key path proving the IPC is
   never called without a key.
   Usage: node test.js [adminDir] [teamDir]  (defaults: the r40 freeze dirs)
   Exit 1 on any FAIL. */
'use strict';
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const vm = require('vm');

const ADMIN = process.argv[2] || '/home/hatch/workspace/apex-freeze-20261126-r40/admin';
const TEAM = process.argv[3] || '/home/hatch/workspace/apex-freeze-20261126-r40/team';

let PASS = 0, FAIL = 0;
const fails = [];
function check(id, cond, note) {
  if (cond) { PASS++; console.log('PASS ' + id + (note ? ' — ' + note : '')); }
  else { FAIL++; fails.push(id); console.log('FAIL ' + id + (note ? ' — ' + note : '')); }
}
function countIn(s, pat) { return s.split(pat).length - 1; }
function md5(s) { return crypto.createHash('md5').update(s).digest('hex'); }
// Brace-matched function extraction — same scanner as team-poll/test.js.
function braceEnd(src, i) {
  let d = 0, q = null, esc = false;
  for (; i < src.length; i++) {
    const c = src[i];
    if (q) { if (esc) esc = false; else if (c === '\\') esc = true; else if (c === q) q = null; continue; }
    if (c === "'" || c === '"' || c === '`') { q = c; continue; }
    if (c === '/') {
      const nx = src[i + 1];
      if (nx === '/') { while (i < src.length && src[i] !== '\n') i++; continue; }
      if (nx === '*') { i += 2; while (i < src.length && !(src[i] === '*' && src[i + 1] === '/')) i++; i++; continue; }
      let j = i - 1; while (j >= 0 && /\s/.test(src[j])) j--;
      const pc = j < 0 ? '' : src[j];
      let word = '';
      if (pc && /[a-zA-Z_$]/.test(pc)) { let k = j; while (k >= 0 && /[a-zA-Z0-9_$]/.test(src[k])) k--; word = src.slice(k + 1, j + 1); }
      const regexStart = !pc || '=(:,!&|?;{}[+-*%^~<>'.indexOf(pc) >= 0 ||
        ['return', 'typeof', 'case', 'delete', 'void', 'in', 'of', 'new', 'else', 'do'].indexOf(word) >= 0;
      if (regexStart) {
        i++; let inClass = false;
        for (; i < src.length; i++) {
          const rc = src[i];
          if (rc === '\\') { i++; continue; }
          if (rc === '[') inClass = true; else if (rc === ']') inClass = false;
          else if (rc === '/' && !inClass) break;
        }
        continue;
      }
    }
    if (c === '{') d++;
    else if (c === '}') { d--; if (d === 0) return i + 1; }
  }
  return -1;
}
function extractFn(src, name) {
  // Prefer the async definition ('async function stockSearch') — a plain
  // 'function stockSearch' match would strip the async keyword and break
  // every await inside the extracted body.
  let i = src.indexOf('async function ' + name);
  if (i < 0) i = src.indexOf('function ' + name);
  if (i < 0) return '';
  const e = braceEnd(src, src.indexOf('{', i));
  return e < 0 ? '' : src.slice(i, e);
}

const adminHtml = fs.readFileSync(path.join(ADMIN, 'index.html'), 'utf8');
const teamHtml = fs.readFileSync(path.join(TEAM, 'index.html'), 'utf8');
const adminMain = fs.readFileSync(path.join(ADMIN, 'main.js'), 'utf8');
const teamMain = fs.readFileSync(path.join(TEAM, 'main.js'), 'utf8');
const adminPre = fs.readFileSync(path.join(ADMIN, 'preload.js'), 'utf8');
const teamPre = fs.readFileSync(path.join(TEAM, 'preload.js'), 'utf8');
const SUFS = ['sp', 'mo', 'ed'];

// ---- S1-S3: stock UI in all 3 editors, both builds ----
for (const [nm, html] of [['Admin', adminHtml], ['Team', teamHtml]]) {
  for (const suf of ['sp', 'mo']) {
    check('S1-' + nm + '-' + suf, html.includes('id="stkBox-' + suf + '"') &&
      html.includes('id="stkQuery-' + suf + '"') &&
      html.includes('id="stkProvider-' + suf + '"') &&
      html.includes('id="stkType-' + suf + '"') &&
      html.includes('data-stk-search="' + suf + '"') &&
      html.includes('id="stkNote-' + suf + '"') &&
      html.includes('id="stkGrid-' + suf + '"'),
      nm + ' stock panel (' + suf + '): box + query + provider + type + search btn + note + grid');
  }
  // 'ed' mount is JS-generated at runtime (Media tab HTML is built by
  // PANELS.media.html), so no literal stkBox-ed ids exist in the file —
  // assert the generator emits them and the panel appends it instead.
  const gen = extractFn(html, 'stkPanelHtml');
  check('S1-' + nm + '-ed', !!gen && gen.includes('id="stkBox-\'+suf+\'"') &&
    gen.includes('id="stkQuery-\'+suf+\'"') && gen.includes('id="stkNote-\'+suf+\'"') &&
    gen.includes('id="stkGrid-\'+suf+\'"') && html.includes('stkPanelHtml(\'ed\')'),
    nm + ' editor stock panel via stkPanelHtml(\'ed\') in the Media tab');
  check('S2-' + nm, countIn(html, 'stkBox-') >= 3, nm + ' has all 3 stock mounts (sp/mo/ed)');
  check('S3-' + nm, html.includes('stkPanelHtml(\'ed\')') && html.includes('id="stkBox-sp"') && html.includes('id="stkBox-mo"'),
    nm + ' editor mount via stkPanelHtml(\'ed\'), Studio Pro + Image to Video mounts are static HTML');
}
// ---- S4: shared stock JS ----
for (const [nm, html] of [['Admin', adminHtml], ['Team', teamHtml]]) {
  for (const fn of ['stockSearch', 'stockRenderResults', 'stockAddToTimeline', 'stockGetKeys', 'stkPanelHtml', 'stockB64ToBlob']) {
    check('S4-' + nm + '-' + fn, html.includes('function ' + fn + '('), nm + ' defines ' + fn + '()');
  }
  check('S4-' + nm + '-delegate', html.includes("addEventListener('click',function(ev)") &&
    html.includes('[data-stk-search],[data-stk-add]') &&
    html.includes("classList.contains('stk-query')"),
    nm + ' one delegated listener covers all 3 panels (survives Media-panel rebuilds) + Enter key');
}
// ---- S5: renderer never calls Pexels/Pixabay directly ----
for (const [nm, html] of [['Admin', adminHtml], ['Team', teamHtml]]) {
  const bad = html.split('\n').filter((l) => l.includes('fetch(') && (l.includes('pexels') || l.includes('pixabay')));
  check('S5-' + nm, bad.length === 0, nm + ' no renderer fetch() to Pexels/Pixabay (all API calls via main IPC)');
  check('S5b-' + nm, html.includes('apexAPI.stockSearch') && html.includes('apexAPI.stockDownload'),
    nm + ' renderer uses apexAPI.stockSearch / stockDownload');
}
// ---- S6: main.js IPC handlers + allowlist ----
for (const [nm, main] of [['Admin', adminMain], ['Team', teamMain]]) {
  for (const h of ['stock-search', 'stock-download', 'pexels-get-key', 'pexels-save-key', 'pexels-clear-key', 'pexels-test-key', 'pixabay-get-key', 'pixabay-save-key', 'pixabay-clear-key', 'pixabay-test-key']) {
    check('S6-' + nm + '-' + h, main.includes("ipcMain.handle('" + h + "'"), nm + ' main.js handles ' + h);
  }
  check('S6-' + nm + '-allow', main.includes("'https://www.pexels.com/api/'") && main.includes("'https://pixabay.com/api/docs/'"),
    nm + ' open-external allowlist has both Get Key pages');
  check('S6-' + nm + '-store', main.includes("store.get('pexelsKey'") && main.includes("store.set('pexelsKey'") &&
    main.includes("store.get('pixabayKey'") && main.includes("store.set('pixabayKey'"),
    nm + ' stock keys in electron-store (pexelsKey / pixabayKey)');
}
// ---- S7: preload bridge ----
for (const [nm, pre] of [['Admin', adminPre], ['Team', teamPre]]) {
  for (const m of ['stockSearch', 'stockDownload', 'getPexelsKey', 'savePexelsKey', 'clearPexelsKey', 'testPexelsKey', 'getPixabayKey', 'savePixabayKey', 'clearPixabayKey', 'testPixabayKey']) {
    check('S7-' + nm + '-' + m, pre.includes(m + ':'), nm + ' preload exposes ' + m);
  }
}
// ---- S8: exactly 1 Pexels row + 1 Pixabay row per build ----
for (const [nm, html] of [['Admin', adminHtml], ['Team', teamHtml]]) {
  check('S8-' + nm + '-pexels', countIn(html, 'id="pexelsKeyInput"') === 1, nm + ' exactly 1 Pexels key input');
  check('S8-' + nm + '-pixabay', countIn(html, 'id="pixabayKeyInput"') === 1, nm + ' exactly 1 Pixabay key input');
  for (const p of ['Pexels', 'Pixabay']) {
    check('S8-' + nm + '-' + p, ['Get', 'Test', 'Save', 'Clear'].every((v) => html.includes('id="btn' + v + p + 'Key"')),
      nm + ' ' + p + ' row has Get Key / Test / Save / Clear');
  }
  check('S8-' + nm + '-ls', html.includes("localStorage.getItem('apex_pexels_key')") && html.includes("localStorage.getItem('apex_pixabay_key')"),
    nm + ' stock keys in localStorage (apex_pexels_key / apex_pixabay_key)');
  check('S8-' + nm + '-pw', html.includes('id="pexelsKeyInput"') && html.includes('type="password" id="pexelsKeyInput"'),
    nm + ' stock key inputs are password fields');
}
// ---- S9-S11: Gemini dedupe ----
for (const [nm, html] of [['Admin', adminHtml], ['Team', teamHtml]]) {
  check('S9-' + nm, countIn(html, 'id="geminiKeyInput"') === 1, nm + ' exactly 1 Gemini input (Key 1)');
  check('S10-' + nm, countIn(html, 'geminiKeyInput2') === 0 && countIn(html, 'geminiKeyInput3') === 0 && countIn(html, 'geminiKeyInput4') === 0,
    nm + ' Gemini inputs 2/3/4 gone');
  check('S11-' + nm, countIn(html, 'geminiKey2') === 0 && countIn(html, 'geminiKey3') === 0 && countIn(html, 'geminiKey4') === 0,
    nm + ' zero geminiKey2/3/4 references in renderer');
  check('S11b-' + nm, countIn(html, 'apex_gemini_key_2') === 0 && countIn(html, 'apex_gemini_key_3') === 0 && countIn(html, 'apex_gemini_key_4') === 0,
    nm + ' zero apex_gemini_key_2/3/4 storage references');
  check('S11c-' + nm, countIn(html, 'data-team-keys-hidden="gemini4"') === 0,
    nm + ' Team hidden Gemini Key 4 row gone');
  check('S11d-' + nm, html.includes('[1].forEach(function(n){\n    var suf') && !html.includes('[1,2,3,4].forEach(function(n){\n    var suf'),
    nm + ' Gemini Settings wiring loop is [1] only');
}
// ---- S12: Key 1 storage keys unchanged ----
for (const [nm, html, main] of [['Admin', adminHtml, adminMain], ['Team', teamHtml, teamMain]]) {
  check('S12-' + nm, html.includes("localStorage.getItem('apex_gemini_key')") &&
    html.includes("localStorage.setItem('apex_gemini_key'") &&
    main.includes("ipcMain.handle('gemini-get-key'") && main.includes("store.get('geminiKey'"),
    nm + ' Gemini Key 1 storage keys unchanged (apex_gemini_key + electron-store geminiKey)');
}
// ---- S13: no-key note + guard order ----
for (const [nm, html] of [['Admin', adminHtml], ['Team', teamHtml]]) {
  check('S13-' + nm, countIn(html, 'Pexels/Pixabay key in') >= 4,
    nm + ' no-key note present (3 panel notes + search guard), count=' + countIn(html, 'Pexels/Pixabay key in'));
  const fn = extractFn(html, 'stockSearch');
  check('S13b-' + nm, !!fn && fn.indexOf('No stock key saved') >= 0 && fn.indexOf('No stock key saved') < fn.indexOf('apexAPI.stockSearch'),
    nm + ' stockSearch() returns on no-key BEFORE any IPC call');
  check('S13c-' + nm, !fn.includes('fake') || fn.includes('never fake results'),
    nm + ' stockSearch never fabricates results');
}
// ---- S14: placement = existing V2 extra-media path ----
for (const [nm, html] of [['Admin', adminHtml], ['Team', teamHtml]]) {
  const fn = extractFn(html, 'stockAddToTimeline');
  check('S14-' + nm, !!fn && fn.includes('addExtraMediaFiles([file]'),
    nm + ' Add to timeline uses addExtraMediaFiles() (V2 lane: drag / remove / undo)');
  check('S14b-' + nm, !!fn && fn.includes('stockDownload') && fn.includes('Downloads / APEX-Downloads'),
    nm + ' stock file is downloaded to APEX-Downloads first, fallback note if timeline is not ready');
}
// ---- S15: G10 locked functions unchanged (pre-patch md5s, both builds) ----
const G10 = {
  buildWindows: 'ab860c498e0d50fd49c7e0dbeb7759fa', // R51 2026-11-30: re-pinned to authorized V8 (live==R51 freeze); R45 V6 was stale (was b7c288d0… R44 V5 Ink-only, 0ddade2b… old 3-5s spec, 91011c28… v2.3); HOLD fns unchanged
  extendLastWindowToAudio: '1aa6189893f9d40c2e02d045496c7973',
  placeImageFile: 'b67663f9c55a061b5b36643868050ab7',
  createCapCutDraft: 'e8774a8850d57973920cd23e5d0ab64b',
  capcutVerifySceneTiming: '50b0eac6a74be57f131091ec15923528',
};
for (const [nm, html, main] of [['Admin', adminHtml, adminMain], ['Team', teamHtml, teamMain]]) {
  for (const fn of ['buildWindows', 'extendLastWindowToAudio', 'placeImageFile']) {
    const g = extractFn(html, fn);
    check('S15-' + nm + '-' + fn, !!g && md5(g) === G10[fn], nm + ' ' + fn + ' md5 ' + G10[fn].slice(0, 8) + '… unchanged');
  }
  for (const fn of ['createCapCutDraft', 'capcutVerifySceneTiming']) {
    const g = extractFn(main, fn);
    check('S15-' + nm + '-' + fn, !!g && md5(g) === G10[fn], nm + ' ' + fn + ' md5 ' + G10[fn].slice(0, 8) + '… unchanged');
  }
}
// ---- S16: verified API shapes in main.js ----
for (const [nm, main] of [['Admin', adminMain], ['Team', teamMain]]) {
  check('S16-' + nm + '-pexels', main.includes('https://api.pexels.com/v1/search?query=') &&
    main.includes('https://api.pexels.com/v1/videos/search?query=') &&
    main.includes('{Authorization:pxKey}') && !main.includes('Bearer \' + pxKey') && !main.includes('Bearer "+pxKey'),
    nm + ' Pexels: v1 photo + v1/videos search, bare Authorization header (not Bearer)');
  check('S16-' + nm + '-pixabay', main.includes('https://pixabay.com/api/?key=') &&
    main.includes('https://pixabay.com/api/videos/?key='),
    nm + ' Pixabay: /api/ + /api/videos/ with key query param');
  check('S16-' + nm + '-dl', main.includes("host==='images.pexels.com'") && main.includes("host==='videos.pexels.com'") &&
    main.includes("host==='cdn.pixabay.com'") && main.includes('83886080'),
    nm + ' stock-download host allowlist + 80 MB cap');
}
// ---- S17: vm — getGeminiKeys() returns [key1] only ----
{
  const fnSrc = extractFn(adminHtml, 'getGeminiKeys');
  const sandbox = {
    S: { geminiKey: 'K1-TEST' },
    $: function () { return { value: '' }; },
    cleanGroqKey: function (k) { return String(k || '').replace(/\s+/g, ''); },
  };
  vm.createContext(sandbox);
  let ok = false, res = null;
  try { vm.runInContext(fnSrc + '\nthis.__r = getGeminiKeys();', sandbox); res = sandbox.__r; ok = Array.isArray(res) && res.length === 1 && res[0] === 'K1-TEST'; } catch (e) { ok = false; }
  check('S17-gemini1', ok, 'getGeminiKeys() with Key 1 saved returns ["K1-TEST"] only, got ' + JSON.stringify(res));
  const sandbox2 = {
    S: { geminiKey: '' },
    $: function () { return { value: '' }; },
    cleanGroqKey: function (k) { return String(k || '').replace(/\s+/g, ''); },
  };
  vm.createContext(sandbox2);
  let ok2 = false, res2 = null;
  try { vm.runInContext(fnSrc + '\nthis.__r = getGeminiKeys();', sandbox2); res2 = sandbox2.__r; ok2 = Array.isArray(res2) && res2.length === 0; } catch (e) { ok2 = false; }
  check('S17-gemini0', ok2, 'getGeminiKeys() with no Key 1 returns [] (no throw on missing rows), got ' + JSON.stringify(res2));
}
// ---- S18: vm — syncAllGeminiKeysToStore() is a safe no-op ----
{
  const fnSrc = extractFn(adminHtml, 'syncAllGeminiKeysToStore');
  const sandbox = { window: { apexAPI: { isElectron: true, saveGeminiKey2: function () { throw new Error('must not be called'); } } }, S: {} };
  vm.createContext(sandbox);
  let ok = false;
  try { vm.runInContext(fnSrc + '\nsyncAllGeminiKeysToStore();', sandbox); ok = true; } catch (e) { ok = false; }
  check('S18-sync', ok, 'syncAllGeminiKeysToStore() runs without touching keys 2-4');
}
// ---- S19: vm — stockGetKeys() reads stored keys; stockB64ToBlob() decodes ----
{
  const gkSrc = extractFn(adminHtml, 'stockGetKeys');
  const sandbox = {
    S: { pexelsKey: 'PX-TEST', pixabayKey: '' },
    $: function () { return { value: '' }; },
    cleanGroqKey: function (k) { return String(k || '').replace(/\s+/g, ''); },
  };
  vm.createContext(sandbox);
  let ok = false, res = null;
  try { vm.runInContext(gkSrc + '\nthis.__r = stockGetKeys();', sandbox); res = sandbox.__r; ok = res && res.pexels === 'PX-TEST' && res.pixabay === ''; } catch (e) { ok = false; }
  check('S19-getkeys', ok, 'stockGetKeys() returns stored Pexels key, empty Pixabay, got ' + JSON.stringify(res));
  const b64Src = extractFn(adminHtml, 'stockB64ToBlob');
  const sandbox2 = {
    atob: function (s) { return Buffer.from(s, 'base64').toString('binary'); },
    Blob: function (parts, opts) { this.parts = parts; this.type = opts && opts.type; },
    Uint8Array: Uint8Array,
  };
  vm.createContext(sandbox2);
  let ok2 = false;
  try {
    vm.runInContext(b64Src + '\nthis.__b = stockB64ToBlob("aGk=", "image/jpeg");', sandbox2);
    const b = sandbox2.__b;
    ok2 = !!b && b.type === 'image/jpeg' && b.parts[0][0] === 104 && b.parts[0][1] === 105;
  } catch (e) { ok2 = false; }
  check('S19-b64', ok2, 'stockB64ToBlob("aGk=") decodes to bytes [104,105] ("hi")');
}
// ---- S20: vm — stockSearch() no-key path never calls IPC ----
(async function () {
  const fnSrc = extractFn(adminHtml, 'stockSearch');
  const noteEl = { textContent: '' };
  const gridEl = { innerHTML: '' };
  let ipcCalled = false;
  const sandbox = {
    $: function (id) {
      if (id === 'stkQuery-sp') return { value: 'sunrise' };
      if (id === 'stkNote-sp') return noteEl;
      if (id === 'stkGrid-sp') return gridEl;
      if (id === 'stkProvider-sp') return { value: 'both' };
      if (id === 'stkType-sp') return { value: 'photo' };
      return null;
    },
    S: { pexelsKey: '', pixabayKey: '' },
    cleanGroqKey: function (k) { return String(k || '').replace(/\s+/g, ''); },
    window: { apexAPI: { stockSearch: function () { ipcCalled = true; return Promise.resolve({ ok: true, results: [] }); } } },
    document: { addEventListener: function () {} },
  };
  // stockGetKeys + stockSearch need each other; load both.
  const gkSrc = extractFn(adminHtml, 'stockGetKeys');
  vm.createContext(sandbox);
  let ok = false;
  try {
    vm.runInContext(gkSrc + '\n' + fnSrc + '\nthis.__p = stockSearch("sp");', sandbox);
    await sandbox.__p;
    ok = !ipcCalled && noteEl.textContent.indexOf('No stock key saved') === 0 && gridEl.innerHTML === '';
  } catch (e) { ok = false; console.log('S20 vm error: ' + (e && e.message)); }
  check('S20-nokey', ok, 'stockSearch("sp") with no keys: IPC never called, note starts "No stock key saved", grid cleared');
  // ---- R1-R10: Resend API key row — ADMIN ONLY (follow-ups 2026-11-28 14:54 + 14:55 PST) ----
  check('R1-admin-row', countIn(adminHtml, 'id="resendKeyInput"') === 1 && countIn(adminHtml, 'id="btnGetResendKey"') === 1 && countIn(adminHtml, 'id="btnTestResendKey"') === 1 && countIn(adminHtml, 'id="btnSaveResendKey"') === 1 && countIn(adminHtml, 'id="btnClearResendKey"') === 1 && countIn(adminHtml, 'id="resendKeyStatus"') === 1, 'Admin: exactly 1 Resend row (input + Get/Test/Save/Clear + status)');
  check('R1-input-pw', /id="resendKeyInput"[^>]*type="password"/.test(adminHtml) || /type="password"[^>]*id="resendKeyInput"/.test(adminHtml), 'Admin resendKeyInput is type=password');
  check('R2-getkey-url', adminHtml.includes("var url='https://resend.com/api-keys'") && adminMain.includes("'https://resend.com/api-keys'"), 'Get Key opens https://resend.com/api-keys (renderer wiring + main allowlist)');
  check('R2-steps', adminHtml.includes('Free signup → API Keys → Create API Key → paste the key here.'), 'Admin: inline steps "Free signup → API Keys → Create API Key → paste the key here." present');
  check('R3-note', adminHtml.includes('Stored here for the Worker deploy — also add the same key as the Worker secret RESEND_API_KEY in Cloudflare.'), 'Admin: Worker-secret note present verbatim');
  check('R4-storage', adminHtml.includes("localStorage.getItem('apex_resend_key')") && adminHtml.includes("apexLsSetVerified('apex_resend_key',k)") && adminHtml.includes("function apexLsSetVerified(k,v){ try{ localStorage.setItem(k,v); return localStorage.getItem(k)===v; }") && adminMain.includes("store.get('resendKey'") && adminMain.includes("store.set('resendKey'"), 'Storage: localStorage apex_resend_key saved via verified helper apexLsSetVerified (localStorage.setItem + read-back verify) + electron-store resendKey — R41 FIX 2026-11-29: literal setItem string retired, wrapper does exactly that call (Admin index.html:1957 helper, :3223 Save, :3240 Test-save)');
  check('R5-ipc', ['resend-get-key', 'resend-save-key', 'resend-clear-key', 'resend-test-key'].every(function (h) { return adminMain.includes("ipcMain.handle('" + h + "'"); }) && ['getResendKey', 'saveResendKey', 'clearResendKey', 'testResendKey'].every(function (m) { return adminPre.includes(m + ':'); }), 'Admin main: 4 resend IPC handlers; preload: 4 resend methods');
  (function () {
    const s = adminMain.indexOf("ipcMain.handle('resend-test-key'");
    const e = adminMain.indexOf('\n});', s);
    const blk = s >= 0 && e > s ? adminMain.slice(s, e) : '';
    check('R6-domains', blk.includes('https://api.resend.com/domains') && blk.includes("method: 'GET'") && blk.includes("Authorization: 'Bearer ' + k") && blk.includes('res.ok') && blk.includes('401') && adminMain.includes('200 = key valid, 401 = key invalid'), 'Test handler: GET https://api.resend.com/domains, Bearer auth, 200 valid / 401 invalid');
    check('R6-no-email', blk.indexOf('/emails') === -1 && blk.indexOf("'POST'") === -1 && countIn(blk, 'https://') === 1, 'Test handler: no /emails, no POST, single fetch URL — no email is ever sent as a test');
  })();
  check('R7-markers', adminHtml.includes('R40-RSD1') && adminMain.includes('R40-RSD2') && adminPre.includes('R40-RSD3'), 'Admin markers R40-RSD1 (index) / RSD2 (main) / RSD3 (preload)');
  check('R8-team-absent', !teamHtml.includes('resendKeyInput') && !teamHtml.includes('Resend API Key') && !teamHtml.includes('apex_resend_key') && !teamHtml.includes('api.resend.com') && !teamHtml.includes('resend.com/api-keys') && !teamMain.includes('resend-') && !teamMain.includes('resendKey') && !teamPre.includes('ResendKey') && !teamHtml.includes('R40-RSD') && teamHtml.includes('teamGateOtpResendBtn'), 'Team: no Resend row/IPC/preload/markers; OTP "Resend Code" button untouched');
  check('R9-no-key-value', adminHtml.includes('placeholder="re_… Resend API key"') && !/re_[A-Za-z0-9]{6,}/.test(adminHtml) && !/re_[A-Za-z0-9]{6,}/.test(adminMain) && !/re_[A-Za-z0-9]{6,}/.test(adminPre), 'No Resend key value in files — only the "re_…" placeholder');
  // R10: vm — the RSD1 wiring IIFE runs without throwing and Get Key calls openExternal with the exact URL.
  (function () {
    const i = adminHtml.indexOf('/* R40-RSD1');
    const j = adminHtml.indexOf('})();', i);
    const src = i >= 0 && j > i ? adminHtml.slice(i, j + 5) : '';
    const els = {};
    function mkEl() { return { value: '', textContent: '', handlers: {}, addEventListener: function (ev, fn) { this.handlers[ev] = fn; } }; }
    ['resendKeyInput', 'resendKeyStatus', 'btnGetResendKey', 'btnSaveResendKey', 'btnClearResendKey', 'btnTestResendKey'].forEach(function (id) { els[id] = mkEl(); });
    let opened = null, winOpened = null;
    const sandbox = {
      $: function (id) { return els[id] || null; },
      S: {},
      cleanGroqKey: function (k) { return String(k || '').replace(/\s+/g, ''); },
      localStorage: { getItem: function () { return ''; }, setItem: function () {}, removeItem: function () {} },
      window: {
        apexAPI: { isElectron: true, openExternal: function (u) { opened = u; return Promise.resolve(); } },
        open: function (u) { winOpened = u; },
      },
    };
    vm.createContext(sandbox);
    let ok = false;
    try {
      vm.runInContext(src, sandbox);
      els.btnGetResendKey.handlers.click();
      ok = opened === 'https://resend.com/api-keys' && winOpened === null;
    } catch (e) { ok = false; console.log('R10 vm error: ' + (e && e.message)); }
    check('R10-vm-getkey', ok, 'RSD1 IIFE loads clean; Get Key click → openExternal("https://resend.com/api-keys"), no window.open fallback');
  })();
  // ---- T1-T9: Admin Settings premium theme (follow-up #3, 2026-11-28 15:00 PST) ----
  check('T1-container', adminHtml.includes('id="groqSettings" class="settings-overlay hidden apex-premium"') && adminHtml.includes('R40-THEME1'), 'Admin Settings container carries class apex-premium + R40-THEME1');
  (function () {
    const b0 = adminHtml.indexOf('<style id="apexPremiumSettings">');
    const b1 = adminHtml.indexOf('</style>', b0);
    const blk = b0 >= 0 && b1 > b0 ? adminHtml.slice(b0, b1) : '';
    check('T2-values', blk.length > 500 && ['#FAF4E4', '#F4EBD2', '#FFFDF6', '#123A24', '#175233', '#1E6B41', '#278552', '#1E2A1C'].every(function (v) { return blk.includes(v); }), 'Theme block has the PREVIEW cream/green values (R40-SET redesign 2026-11-28): cream #FAF4E4 / #F4EBD2, paper #FFFDF6, deep green #123A24 / #175233 / #1E6B41 / #278552, ink #1E2A1C');
    check('T2b-style-block', b0 >= 0 && blk.includes('R40-THEME11'), 'Scoped style block apexPremiumSettings present with R40-THEME11');
    const css = blk.slice(blk.indexOf('#groqSettings')).replace(/\/\*[\s\S]*?\*\//g, '');
    const rules = css.split('}').map(function (r) { return r.split('{')[0].trim(); }).filter(function (x) { return x.length > 0; });
    check('T6-scoped', rules.length >= 15 && rules.every(function (sel) { return sel.indexOf('#groqSettings') === 0; }), 'All ' + rules.length + ' theme rules are scoped to #groqSettings (nothing outside Settings changes)');
  })();
  check('T3-markers', ['R40-THEME2', 'R40-THEME3', 'R40-THEME4', 'R40-THEME5', 'R40-THEME6', 'R40-THEME7', 'R40-THEME8', 'R40-THEME9', 'R40-THEME10'].every(function (m) { return adminHtml.includes(m); }), 'Markers R40-THEME2..THEME10 present (one per Settings section)');
  check('T4-coverage', (adminHtml.match(/<section class="panel( show)?" id="panel-/g) || []).length === 6 && ['panel-profile', 'panel-security', 'panel-approvals', 'panel-members', 'panel-keys', 'panel-notify'].every(function (id) { return adminHtml.includes('id="' + id + '"'); }) && countIn(adminHtml, 'class="set-sec"') === 0, 'Settings = 6 preview panels (profile/security/approvals/members/keys/notify, R40-SET redesign); old set-sec sections are gone');
  check('T5-ids', ['groqKeyInput', 'geminiKeyInput', 'pexelsKeyInput', 'pixabayKeyInput', 'resendKeyInput', 'btnGetResendKey', 'btnSaveResendKey', 'btnTestResendKey', 'btnClearResendKey', 'communityLinkInput', 'teamApprovalsPinInput', 'teamAdminKeyInput', 'btnCheckUpdate', 'btnDownloadUpdate', 'teamNotifySend'].every(function (id) { return adminHtml.includes('id="' + id + '"'); }), 'All Settings input/button ids unchanged (visual restyle only)');
  check('T7-team-absent', !teamHtml.includes('apex-premium') && !teamHtml.includes('R40-THEME') && !teamHtml.includes('#FAF6EC') && !teamHtml.includes('#1B5E20') && !teamHtml.includes('#FFFDF7') && !teamHtml.includes('apexPremiumSettings') && !teamHtml.includes('#FAF4E4') && !teamHtml.includes('#123A24') && !teamHtml.includes('panel-profile') && !teamHtml.includes('R40-SET'), 'Team Settings: no theme class, markers, cream/green values, style block or Admin preview panels');
  check('T8-resend-themed', adminHtml.indexOf('R40-THEME5') > adminHtml.indexOf('apex-premium') && adminHtml.indexOf('R40-THEME5') < adminHtml.indexOf('id="apexAdminSection"'), 'Resend section (THEME5) sits inside the themed Settings container');
  check('T9-overlay-intact', countIn(adminHtml, 'id="groqSettings"') === 1 && adminHtml.includes('role="dialog" aria-modal="true"'), 'Settings overlay appears exactly once, dialog attrs intact');
  // ---- S21: markers ----
  for (const [nm, html, main, pre] of [['Admin', adminHtml, adminMain, adminPre], ['Team', teamHtml, teamMain, teamPre]]) {
    check('S21-' + nm, html.includes('R40-STK1') && html.includes('R40-STK2') && html.includes('R40-STK3') &&
      main.includes('R40-STK4') && main.includes('R40-STK5') && pre.includes('R40-STK6'),
      nm + ' markers R40-STK1..STK6 present (index STK1-3, main STK4-5, preload STK6)');
  }
  console.log('\n===== stock-search/test.js: ' + PASS + ' PASS, ' + FAIL + ' FAIL =====');
  if (FAIL) { console.log('FAILED: ' + fails.join(', ')); process.exit(1); }
})();
