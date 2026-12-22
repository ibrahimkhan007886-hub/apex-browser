#!/usr/bin/env node
/* TEAM SETTINGS — LATEST VERSION SECTION AT BOTTOM (2026-11-28, user order 00:04 PST).
   Team Settings ke SABSE NEECHE "Latest Version" section:
   T1  section position (last in settings-card, after GAP 4 blink box + apexAdminSection)
   T2  states (null / error / !configured / updateAvailable / up-to-date) — real fn in vm
   T3  Download button -> api.downloadUpdateBg (existing flow) + success/fail states
   T4  fallback when downloadUpdateBg missing -> apexDoDownload
   T5  wrapper: apexFillUpdateBox calls original + section render (no new check)
   T6  no new check mechanism in the new block (no fetch / apex-check-update invoke)
   T7  GAP 4 blink box untouched (logic + element intact)
   T8  Admin untouched (no section ids/functions)
   T9  G10 — no CapCut/timing line changed vs Round 30 freeze (both builds)
   T10 new code compiles; T11 marker counts; T12 init null-state when no checkUpdate API
   Exit 1 on any FAIL. */
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const crypto = require('crypto');

const HOME = '/home/hatch';
const TEAM = path.join(HOME, 'workspace', 'your_files', 'apex-team-build');
const ADMIN = path.join(HOME, 'workspace', 'your_files', 'apex-admin-build');

let PASS = 0, FAIL = 0;
const fails = [];
function ok(id, desc, cond, note) {
  if (cond) { PASS++; console.log('PASS ' + id + ' — ' + desc + (note ? ' (' + note + ')' : '')); }
  else { FAIL++; fails.push(id); console.log('FAIL ' + id + ' — ' + desc + (note ? ' (' + note + ')' : '')); }
}
function countIn(s, pat) { return s.split(pat).length - 1; }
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
  const m = src.indexOf('function ' + name + '(');
  if (m < 0) return null;
  const b = src.indexOf('{', m);
  const e = braceEnd(src, b);
  return e < 0 ? null : src.slice(m, e);
}
function fnMd5(html, name, mainJs) {
  let s = html;
  if (s.indexOf('function ' + name + '(') < 0 && mainJs) s = mainJs;
  const m = s.indexOf('function ' + name + '(');
  if (m < 0) return 'NOT-FOUND';
  const b = s.indexOf('{', m);
  const e = braceEnd(s, b);
  if (e < 0) return 'UNBALANCED';
  return crypto.createHash('md5').update(s.slice(m, e)).digest('hex');
}
// G10 baseline (freeze r35, refreshed 2026-11-28 — buildWindows ONLY changed by authorized Round 35 Timecode Mastery v2; other 4 values unchanged vs r34) — must not change. R45 FINAL re-pin 2026-11-29 (test-only): buildWindows = a53d88b1… (3-style split rule inkstickman+history+psychstickman; V5 b7c288d0… R44 Ink-only superseded, authorized task hash V6). R52 re-pin 2026-12-01 (test-only): buildWindows = ab860c49… (V8 — R49 authorized Spanish split words + forced split + final rule table; live==R51/R52 freeze, function unchanged since R51).
const G10 = {
  admin: { buildWindows: 'ab860c498e0d50fd49c7e0dbeb7759fa', placeImageFile: 'b67663f9c55a061b5b36643868050ab7', extendLastWindowToAudio: '1aa6189893f9d40c2e02d045496c7973', buildCapChunks: '2fbf06964df70d003a494a2872ed3144', createCapCutDraft: 'e8774a8850d57973920cd23e5d0ab64b' },
  team: { buildWindows: 'ab860c498e0d50fd49c7e0dbeb7759fa', placeImageFile: 'b67663f9c55a061b5b36643868050ab7', extendLastWindowToAudio: '1aa6189893f9d40c2e02d045496c7973', buildCapChunks: '2fbf06964df70d003a494a2872ed3144', createCapCutDraft: 'e8774a8850d57973920cd23e5d0ab64b' },
};

const teamHtml = fs.readFileSync(path.join(TEAM, 'index.html'), 'utf8');
const teamMain = fs.readFileSync(path.join(TEAM, 'main.js'), 'utf8');
const adminHtml = fs.readFileSync(path.join(ADMIN, 'index.html'), 'utf8');
const adminMain = fs.readFileSync(path.join(ADMIN, 'main.js'), 'utf8');

// ---- T1: section position — last in settings-card ----
{
  const boxIdx = teamHtml.indexOf('id="apexLatestVersionBox"');
  const blinkIdx = teamHtml.indexOf('id="apexUpdateLatestBox"');
  const adminSecIdx = teamHtml.indexOf('id="apexAdminSection"');
  const cardClose = teamHtml.indexOf('</div>\n</div>\n\n<!-- ================= MAIN VIEW ================= -->');
  ok('T1a', 'Latest Version box exists in Team Settings', boxIdx > 0);
  ok('T1b', 'box is AFTER GAP 4 blink box', boxIdx > blinkIdx && blinkIdx > 0, 'box@' + boxIdx + ' blink@' + blinkIdx);
  ok('T1c', 'box is AFTER apexAdminSection (last section)', boxIdx > adminSecIdx && adminSecIdx > 0, 'box@' + boxIdx + ' adminSec@' + adminSecIdx);
  ok('T1d', 'box is BEFORE settings-card close (inside Settings)', cardClose > 0 && boxIdx < cardClose);
  const tail = teamHtml.slice(adminSecIdx, cardClose);
  ok('T1e', 'nothing after the Latest Version section except card close', /btnDownloadLatestVersion/.test(tail) && tail.indexOf('</div>\n</div>') === tail.lastIndexOf('</div>\n</div>'));
  ok('T1f', 'section heading "Latest Version" present', teamHtml.indexOf('<h3 style="margin-top:10px">⬇ Latest Version</h3>') > 0);
  ok('T1g', 'initial text is "checking…" (filled by existing auto-check)', teamHtml.indexOf('Latest version: checking…') > 0);
}

// ---- stub DOM + vm context for the real functions ----
class Cls {
  constructor() { this.s = new Set(); }
  add(c) { this.s.add(c); }
  remove(c) { this.s.delete(c); }
  contains(c) { return this.s.has(c); }
}
function mkEl(hidden) {
  const el = { textContent: '', innerHTML: '', disabled: false, classList: new Cls(), _listeners: {} };
  if (hidden) el.classList.add('hidden');
  el.addEventListener = function (t, fn) { el._listeners[t] = fn; };
  return el;
}
function makeCtx() {
  const els = {
    apexLatestVersionBox: mkEl(false),
    btnDownloadLatestVersion: mkEl(true),
    latestVersionStatus: mkEl(false),
  };
  const calls = { downloadBg: [], doDownload: [] };
  const ctx = {
    console,
    document: { getElementById: function (id) { return els[id] || null; } },
    apexEsc: function (s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); },
    _updDlUrl: null,
    _autoUpdLast: null,
    _latestVerAvailable: null,
    _latestVerDownloaded: null,
    api: {
      checkUpdate: function () { return Promise.resolve(null); },
      downloadUpdateBg: function (url, ver) { calls.downloadBg.push([url, ver]); return Promise.resolve({ ok: true, path: '/tmp/x.exe', already: false }); },
    },
    apexDoDownload: function (url, ver, st) { calls.doDownload.push([url, ver]); if (st) st.textContent = 'fallback-download'; },
    _els: els, _calls: calls,
  };
  ctx.window = ctx;
  return ctx;
}
const renderSrc = extractFn(teamHtml, 'apexFillLatestVersionSection');
const dlSrc = extractFn(teamHtml, 'apexDownloadLatestVersion');
ok('T10a', 'apexFillLatestVersionSection found in Team index.html', !!renderSrc);
ok('T10b', 'apexDownloadLatestVersion found in Team index.html', !!dlSrc);
let renderOk = false, dlOk = false;
try { if (renderSrc) { new Function(renderSrc); renderOk = true; } } catch (e) { renderOk = false; }
try { if (dlSrc) { new Function(dlSrc); dlOk = true; } } catch (e) { dlOk = false; }
ok('T10c', 'apexFillLatestVersionSection compiles', renderOk);
ok('T10d', 'apexDownloadLatestVersion compiles', dlOk);

function loadFns(ctx) {
  vm.createContext(ctx);
  vm.runInContext(renderSrc + '\n' + dlSrc, ctx);
  return ctx;
}

async function runStates() {
  // ---- T2: states ----
  {
    const ctx = loadFns(makeCtx());
    const E = ctx._els;
    const call = (r) => vm.runInContext('apexFillLatestVersionSection(' + JSON.stringify(r) + ')', ctx);
    call(null);
    ok('T2a', 'null -> unknown + button hidden', E.apexLatestVersionBox.textContent.indexOf('unknown') >= 0 && E.btnDownloadLatestVersion.classList.contains('hidden'), E.apexLatestVersionBox.textContent);
    call({ currentVersion: '1.0.4', configured: true, updateAvailable: false, error: 'Version file HTTP 503' });
    ok('T2b', 'error -> unknown + error shown (not hidden) + button hidden', E.apexLatestVersionBox.textContent.indexOf('unknown') >= 0 && E.apexLatestVersionBox.textContent.indexOf('HTTP 503') >= 0 && E.btnDownloadLatestVersion.classList.contains('hidden'), E.apexLatestVersionBox.textContent);
    call({ currentVersion: '1.0.4', configured: false, updateAvailable: false });
    ok('T2c', '!configured -> unknown + no update URL + button hidden', E.apexLatestVersionBox.textContent.indexOf('unknown') >= 0 && E.apexLatestVersionBox.textContent.indexOf('no update URL') >= 0 && E.btnDownloadLatestVersion.classList.contains('hidden'));
    ctx._updDlUrl = 'https://example.com/team-v1.0.5.exe';
    call({ currentVersion: '1.0.4', configured: true, updateAvailable: true, latestVersion: '1.0.5', downloadUrl: 'https://example.com/team-v1.0.5.exe' });
    ok('T2d', 'updateAvailable -> "New Version Available: v1.0.5" + current shown', E.apexLatestVersionBox.innerHTML.indexOf('New Version Available: v1.0.5') >= 0 && E.apexLatestVersionBox.innerHTML.indexOf('v1.0.4') >= 0, E.apexLatestVersionBox.innerHTML);
    ok('T2e', 'updateAvailable + URL -> Download button visible', !E.btnDownloadLatestVersion.classList.contains('hidden'));
    call({ currentVersion: '1.0.5', configured: true, updateAvailable: false, latestVersion: '1.0.5' });
    ok('T2f', 'up-to-date -> "you are on the latest version" + button hidden', E.apexLatestVersionBox.textContent.indexOf('you are on the latest version') >= 0 && E.btnDownloadLatestVersion.classList.contains('hidden'), E.apexLatestVersionBox.textContent);
    ctx._updDlUrl = null;
    call({ currentVersion: '1.0.4', configured: true, updateAvailable: true, latestVersion: '1.0.5', downloadUrl: '' });
    ok('T2g', 'updateAvailable but NO download URL -> button hidden', E.btnDownloadLatestVersion.classList.contains('hidden'));
  }

  // ---- T3: Download flow (bg) ----
  {
    const ctx = loadFns(makeCtx());
    const E = ctx._els;
    ctx._updDlUrl = 'https://example.com/team-v1.0.5.exe';
    vm.runInContext("apexFillLatestVersionSection({currentVersion:'1.0.4',configured:true,updateAvailable:true,latestVersion:'1.0.5',downloadUrl:'https://example.com/team-v1.0.5.exe'})", ctx);
    ok('T3a', 'button visible before download', !E.btnDownloadLatestVersion.classList.contains('hidden'));
    vm.runInContext('apexDownloadLatestVersion()', ctx);
    await new Promise(function (res) { setTimeout(res, 20); });
    ok('T3b', 'downloadUpdateBg called with (url, latestVersion)', ctx._calls.downloadBg.length === 1 && ctx._calls.downloadBg[0][0] === 'https://example.com/team-v1.0.5.exe' && ctx._calls.downloadBg[0][1] === '1.0.5', JSON.stringify(ctx._calls.downloadBg));
    ok('T3c', 'success -> status "Downloaded — ... next time you open the app"', E.latestVersionStatus.textContent.indexOf('Downloaded') === 0 && E.latestVersionStatus.textContent.indexOf('next time you open the app') >= 0, E.latestVersionStatus.textContent);
    ok('T3d', 'success -> button hidden after download', E.btnDownloadLatestVersion.classList.contains('hidden'));
    ok('T3e', 'success -> button re-enabled', E.btnDownloadLatestVersion.disabled === false);
    vm.runInContext("apexFillLatestVersionSection({currentVersion:'1.0.4',configured:true,updateAvailable:true,latestVersion:'1.0.5',downloadUrl:'https://example.com/team-v1.0.5.exe'})", ctx);
    ok('T3f', 're-render after download -> button STAYS hidden, downloaded text shown', E.btnDownloadLatestVersion.classList.contains('hidden') && E.latestVersionStatus.textContent.indexOf('Downloaded') === 0);
    // failure path
    const ctx2 = loadFns(makeCtx());
    ctx2.api.downloadUpdateBg = function (url, ver) { ctx2._calls.downloadBg.push([url, ver]); return Promise.resolve({ ok: false, error: 'Download HTTP 500' }); };
    const E2 = ctx2._els;
    ctx2._updDlUrl = 'https://example.com/team-v1.0.5.exe';
    vm.runInContext("apexFillLatestVersionSection({currentVersion:'1.0.4',configured:true,updateAvailable:true,latestVersion:'1.0.5',downloadUrl:'https://example.com/team-v1.0.5.exe'})", ctx2);
    vm.runInContext('apexDownloadLatestVersion()', ctx2);
    await new Promise(function (res) { setTimeout(res, 20); });
    ok('T3g', 'failure -> status "Download failed: ..." + button visible again', E2.latestVersionStatus.textContent.indexOf('Download failed: Download HTTP 500') === 0 && !E2.btnDownloadLatestVersion.classList.contains('hidden'), E2.latestVersionStatus.textContent);
    // no URL at all
    const ctx3 = loadFns(makeCtx());
    vm.runInContext('apexDownloadLatestVersion()', ctx3);
    ok('T3h', 'no URL -> "No download URL" status, no bg call', ctx3._els.latestVersionStatus.textContent.indexOf('No download URL') === 0 && ctx3._calls.downloadBg.length === 0);
  }

  // ---- T4: fallback when downloadUpdateBg missing ----
  {
    const ctx = loadFns(makeCtx());
    delete ctx.api.downloadUpdateBg;
    ctx._updDlUrl = 'https://example.com/team-v1.0.5.exe';
    vm.runInContext('apexDownloadLatestVersion()', ctx);
    ok('T4a', 'no bg IPC -> apexDoDownload fallback called with (url, ver)', ctx._calls.doDownload.length === 1 && ctx._calls.doDownload[0][0] === 'https://example.com/team-v1.0.5.exe', JSON.stringify(ctx._calls.doDownload));
  }

  // ---- T5: wrapper calls original + section ----
  {
    const ctx = makeCtx();
    vm.createContext(ctx);
    vm.runInContext(renderSrc, ctx);
    vm.runInContext('var _origCalls=[]; var apexFillUpdateBox=function(r){ _origCalls.push(r); };', ctx);
    const wrapStart = teamHtml.indexOf('var _apexFillUpdateBoxOrig=apexFillUpdateBox;');
    const wrapEnd = teamHtml.indexOf('(function(){ var b=document.getElementById(\'btnDownloadLatestVersion\');');
    const wrapSrc = teamHtml.slice(wrapStart, wrapEnd);
    ok('T5a', 'wrapper snippet found', wrapStart > 0 && wrapEnd > wrapStart);
    try { vm.runInContext(wrapSrc, ctx); } catch (e) { ok('T5b', 'wrapper evals', false, String(e)); }
    vm.runInContext("apexFillUpdateBox({currentVersion:'1.0.4',configured:true,updateAvailable:false,latestVersion:'1.0.4'})", ctx);
    const origCalled = vm.runInContext('_origCalls.length', ctx);
    ok('T5c', 'wrapper calls ORIGINAL apexFillUpdateBox', origCalled === 1, 'calls=' + origCalled);
    ok('T5d', 'wrapper ALSO renders the section (up-to-date text)', ctx._els.apexLatestVersionBox.textContent.indexOf('you are on the latest version') >= 0, ctx._els.apexLatestVersionBox.textContent);
  }
}

(async function main() {
  await runStates();

  // ---- T6: no new check mechanism in the new block ----
  {
    const s = teamHtml.indexOf('/* TEAM LATEST-VERSION SECTION');
    const e = teamHtml.indexOf('function apexCheckUpdateManual(){', s);
    const block = teamHtml.slice(s, e);
    ok('T6a', 'new block has no fetch(', block.indexOf('fetch(') < 0);
    ok('T6b', 'new block invokes no apex-check-update', block.indexOf('apex-check-update') < 0);
    ok('T6c', 'new block references checkUpdate only in the init guard (x1)', countIn(block, 'api.checkUpdate') === 1, 'got ' + countIn(block, 'api.checkUpdate'));
    ok('T6d', 'new block calls existing downloadUpdateBg once (guard + call = 2 refs)', countIn(block, 'api.downloadUpdateBg(_updDlUrl, ver)') === 1 && countIn(block, 'api.downloadUpdateBg') === 2, 'call=' + countIn(block, 'api.downloadUpdateBg(_updDlUrl, ver)') + ' refs=' + countIn(block, 'api.downloadUpdateBg'));
    ok('T6e', 'new block never shows the GAP 3 changelog popup', block.indexOf('apexAutoUpdShowChanges') < 0 && block.indexOf('apexUpdatePopup') < 0);
  }

  // ---- T7: GAP 4 blink box untouched ----
  ok('T7a', 'blink box element still present', teamHtml.indexOf('id="apexUpdateLatestBox"') > 0);
  ok('T7b', 'blink box logic still in apexFillUpdateBox', teamHtml.indexOf("/* RED BLINK BOX (GAP 4, 2026-11-27)") > 0);
  ok('T7c', 'blink box toggles on updateAvailable only', teamHtml.indexOf("if(r&&r.updateAvailable){ lb.classList.remove('hidden');") > 0);

  // ---- T8: Admin untouched ----
  ok('T8a', 'Admin has NO apexLatestVersionBox', countIn(adminHtml, 'apexLatestVersionBox') === 0);
  ok('T8b', 'Admin has NO btnDownloadLatestVersion', countIn(adminHtml, 'btnDownloadLatestVersion') === 0);
  ok('T8c', 'Admin has NO apexFillLatestVersionSection', countIn(adminHtml, 'apexFillLatestVersionSection') === 0);
  ok('T8d', 'Admin has NO TEAM-LATEST-VERSION marker', countIn(adminHtml, 'TEAM-LATEST-VERSION') === 0);

  // ---- T9: G10 untouched (both builds) ----
  for (const bname of ['admin', 'team']) {
    const html = bname === 'admin' ? adminHtml : teamHtml;
    const mainJs = bname === 'admin' ? adminMain : teamMain;
    for (const fn of ['buildWindows', 'placeImageFile', 'extendLastWindowToAudio', 'buildCapChunks', 'createCapCutDraft']) {
      const got = fnMd5(html, fn, mainJs);
      ok('T9-' + bname + '-' + fn, 'G10 md5 unchanged: ' + fn, got === G10[bname][fn], 'got ' + got);
    }
  }

  // ---- T11: marker counts ----
  ok('T11a', 'TEAM-LATEST-VERSION marker x1 in Team', countIn(teamHtml, 'TEAM-LATEST-VERSION') === 1, 'got ' + countIn(teamHtml, 'TEAM-LATEST-VERSION'));
  ok('T11b', 'apexLatestVersionBox x2 (HTML id + getElementById)', countIn(teamHtml, 'apexLatestVersionBox') === 2, 'got ' + countIn(teamHtml, 'apexLatestVersionBox'));
  ok('T11c', 'btnDownloadLatestVersion x4 (HTML id + render + download fn + init)', countIn(teamHtml, 'btnDownloadLatestVersion') === 4, 'got ' + countIn(teamHtml, 'btnDownloadLatestVersion'));
  ok('T11d', 'apexFillLatestVersionSection x3 (def + wrapper + init)', countIn(teamHtml, 'apexFillLatestVersionSection') === 3, 'got ' + countIn(teamHtml, 'apexFillLatestVersionSection'));
  ok('T11e', '"Download New Version" label x1', countIn(teamHtml, 'Download New Version') === 1, 'got ' + countIn(teamHtml, 'Download New Version'));

  // ---- T12: init null-state when no checkUpdate API ----
  ok('T12a', 'init guard renders null state when api.checkUpdate missing', teamHtml.indexOf('if(!api.checkUpdate) apexFillLatestVersionSection(null);') > 0);

  // ---- GAP 5 intact (parallel agent's work must survive my patch) ----
  ok('GAP5a', 'GAP 5 next-launch popup still present (Team)', countIn(teamHtml, 'apexUpdNextLaunchPopup') >= 1, 'got ' + countIn(teamHtml, 'apexUpdNextLaunchPopup'));
  ok('GAP5b', 'GAP 5 restart popup still ABSENT (Team)', countIn(teamHtml, 'apexUpdRestartPopup') === 0);
  ok('GAP5c', 'GAP 5 pending-apply still present (main.js)', countIn(teamMain, 'apexApplyPendingUpdate') >= 1, 'got ' + countIn(teamMain, 'apexApplyPendingUpdate'));

  console.log('\n' + PASS + ' PASS, ' + FAIL + ' FAIL' + (fails.length ? ' — ' + fails.join(',') : ''));
  process.exit(FAIL ? 1 : 0);
})().catch(function (e) { console.error('TEST CRASH', e); process.exit(1); });
