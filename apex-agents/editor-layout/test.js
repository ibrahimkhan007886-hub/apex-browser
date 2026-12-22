#!/usr/bin/env node
/* EDITOR LAYOUT — WapCut-studio lane layout, Round 40 No.7 + No.10 (2026-11-28).
   Verifies with REAL code in BOTH builds and in ALL THREE editors (Studio Pro,
   Make Video, Image to Video — all three open the ONE shared editor:
   openEditor -> buildTimeline -> buildMultiTrack, so one patched timeline
   covers all three; the E-section proves that convergence):
   (a) lane order: captions (T1) on TOP, image slab (V1) in the MIDDLE,
       audio (A1/A2) at the BOTTOM — DOM order in buildMultiTrack;
   (b) per-image select / remove / lengthen controls exist on the V1 slab
       (selected outline, duration badge, edge-resize handle, remove x);
   (c) manual cut / paste / remove / move-back / move-forward handlers exist
       per lane (V1 images, T1 captions, A2 audio) + V1 lengthen/shorten
       (drag edge + -0.5s/+0.5s), wired through the clip toolbar above the lanes;
   (d) G10 lock: the 6 locked timing regions are byte-identical to the
       authorized hashes (same naive brace-match as g10-verify.py);
   (e) F-section runs the REAL extracted LAY functions in vm with stubbed
       app state and checks ripple resize, move swaps, cut/paste, remove,
       render guard and the toolbar/drag wiring end to end.
   Usage: node test.js [adminDir] [teamDir]
   Defaults (team-poll pattern): the live build dirs. Run against the freeze
   dirs for the Round 40 gate — 100% PASS required. Exit 1 on any FAIL. */
'use strict';
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const vm = require('vm');

const ADMIN = process.argv[2] || '/home/hatch/workspace/your_files/apex-admin-build';
const TEAM = process.argv[3] || '/home/hatch/workspace/your_files/apex-team-build';

let PASS = 0, FAIL = 0;
const fails = [];
function check(id, cond, note) {
  if (cond) { PASS++; console.log('PASS ' + id + (note ? ' — ' + note : '')); }
  else { FAIL++; fails.push(id); console.log('FAIL ' + id + (note ? ' — ' + note : '')); }
}
function countIn(s, pat) { return s.split(pat).length - 1; }
function md5(s) { return crypto.createHash('md5').update(s).digest('hex'); }
// Brace-matched function extraction — same comment/regex-aware scanner as
// combined-flow/test.js (a bare brace counter breaks on apostrophes in
// comments and braces inside template literals / regexes).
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
  const i = src.indexOf('function ' + name);
  if (i < 0) return '';
  const e = braceEnd(src, src.indexOf('{', i));
  return e < 0 ? '' : src.slice(i, e);
}
// Naive brace-match, exactly as g10-verify.py does it (the G10 authority).
function bm(s, start) {
  let i = s.indexOf('{', start), depth = 0;
  for (let j = i; j < s.length; j++) {
    if (s[j] === '{') depth++;
    else if (s[j] === '}') { depth--; if (depth === 0) return s.slice(start, j + 1); }
  }
  throw new Error('unbalanced braces');
}

const adminHtml = fs.readFileSync(path.join(ADMIN, 'index.html'), 'utf8');
const teamHtml = fs.readFileSync(path.join(TEAM, 'index.html'), 'utf8');
const adminMain = fs.readFileSync(path.join(ADMIN, 'main.js'), 'utf8');
const teamMain = fs.readFileSync(path.join(TEAM, 'main.js'), 'utf8');

function buildMultiTrackOf(html) { return extractFn(html, 'buildMultiTrack'); }
const aMT = buildMultiTrackOf(adminHtml);
const tMT = buildMultiTrackOf(teamHtml);

// ================= Section L: lane layout + per-clip controls (both builds) ====
for (const [tag, html, mt] of [['A', adminHtml, aMT], ['T', teamHtml, tMT]]) {
  const p = tag + 'L';
  check(p + '1', mt.length > 5000, 'buildMultiTrack present (' + mt.length + 'B)');
  // L1: DOM order — captions first, images middle, audio last.
  // R41-P6: lane order is no longer hardcoded rows.push() calls — it comes
  // from laneOrder() (default ['t1','v1','a1','a2','v2'], drag-reorderable,
  // Admin :6030 / Team :5389) and buildMultiTrack renders laneOrder().map(...).
  check(p + '2', html.indexOf("var d=['t1','v1','a1','a2','v2'];") > 0 && mt.indexOf('laneOrder().map') > 0,
    'lane order via laneOrder() default T1 < V1 < A1 < A2 < V2, rendered with laneOrder().map(...) — captions top, images middle, audio bottom');
  check(p + '3', mt.indexOf('R40-LAY3') > 0, 'R40-LAY3 lane-order marker present');
  // L2: V1 slab — duration badge + edge-resize handle + remove x + selected outline.
  check(p + '4', mt.indexOf('mt-dur') > 0 && mt.indexOf("'+fmt(d)+'</span>") > 0,
    'V1 clip shows its duration (mt-dur badge with fmt(d))');
  check(p + '5', mt.indexOf('data-rsz') > 0 && mt.indexOf('mt-rsz') > 0,
    'V1 clip has an edge-resize handle (data-rsz / mt-rsz)');
  check(p + '6', mt.indexOf('data-lay-x="v1"') > 0 && mt.indexOf('mt-x') > 0,
    'selected V1 clip has a remove x (data-lay-x / mt-x)');
  check(p + '7', mt.indexOf("(i===ED.idx?' sel':'')") > 0,
    'selected V1 clip gets the .sel outline (existing .mt-clip.sel CSS)');
  check(p + '8', mt.indexOf('R40-LAY4') > 0, 'R40-LAY4 V1-slab marker present');
  // L2b: the reported parse bug (2026-11-28): closing quote after </span> must exist.
  check(p + '9', mt.indexOf("</span>'+(i===ED.idx?") > 0 && mt.indexOf('</span>+(i===ED.idx?') < 0,
    'R40-LAY4 line parses: closing quote present after </span> (was: SyntaxError Unexpected token class)');
  // L3: selection outlines on the other lanes.
  check(p + '10', mt.indexOf("layIsSel('t1',i)") > 0, 'T1 caption clip gets .sel when selected');
  check(p + '11', mt.indexOf("layIsSel('a1',0)") > 0, 'A1 voiceover clip gets .sel when selected');
  check(p + '12', mt.indexOf("data-myau=\"'+S.myAudio.indexOf(a)+'\"") > 0 && mt.indexOf("layIsSel('a2',S.myAudio.indexOf(a))") > 0,
    'A2 audio clip carries its myAudio index (data-myau) + .sel when selected');
  // L4: clip toolbar above the lanes.
  check(p + '13', html.indexOf('id="layClipBar"') > 0, '#layClipBar toolbar div present in the editor');
  check(p + '14', mt.indexOf('layRenderBar();') > 0 && mt.indexOf('R40-LAY5') > 0,
    'buildMultiTrack calls layRenderBar() (R40-LAY5) — toolbar follows selection');
  check(p + '15', mt.indexOf('layWireBar();') > 0 && mt.indexOf('layWireLanes();') > 0 && mt.indexOf('R40-LAY12') > 0,
    'buildMultiTrack wires layWireBar() + layWireLanes() (R40-LAY12)');
  // L5: CSS for the new lane chrome.
  check(p + '16', html.indexOf('.mt-dur{') > 0 && html.indexOf('.mt-rsz{') > 0 && html.indexOf('.mt-x{') > 0 && html.indexOf('.lay-bar{') > 0,
    'CSS present: .mt-dur + .mt-rsz + .mt-x + .lay-bar');
  // L6: all R40-LAY markers present.
  let allMarkers = true;
  for (let n = 1; n <= 12; n++) if (html.indexOf('R40-LAY' + n) < 0) allMarkers = false;
  check(p + '17', allMarkers, 'markers R40-LAY1..R40-LAY12 all present');
  // L7: the toolbar + ops functions exist.
  for (const fn of ['laySel', 'layIsSel', 'layRenderBar', 'layCut', 'layPaste', 'layRemove', 'layMove', 'layResizeScene', 'layWireBar', 'layWireLanes']) {
    check(p + '18-' + fn, html.indexOf('function ' + fn) > 0, 'function ' + fn + ' present');
  }
  // L8: ops surface per lane in the toolbar renderer.
  const rb = extractFn(html, 'layRenderBar');
  check(p + '19', rb.indexOf("data-lay-op=\"cut\"") > 0 || rb.indexOf("'cut'") > 0, 'toolbar renders Cut');
  check(p + '20', rb.indexOf("'paste'") > 0, 'toolbar renders Paste');
  check(p + '21', rb.indexOf("'remove'") > 0, 'toolbar renders Remove');
  check(p + '22', rb.indexOf("'back'") > 0 && rb.indexOf("'fwd'") > 0, 'toolbar renders Move back / Move forward');
  check(p + '23', rb.indexOf("'shorter'") > 0 && rb.indexOf("'longer'") > 0, 'toolbar renders -0.5s / +0.5s lengthen-shorten');
}
// L9: G2 — the patched timeline is byte-identical in both builds.
check('L24', md5(aMT) === md5(tMT), 'buildMultiTrack byte-identical admin vs team');
{
  const layEndOf = (html) => {
    const lw = html.indexOf('function layWireLanes');
    return braceEnd(html, html.indexOf('{', lw));
  };
  const aLay = adminHtml.slice(adminHtml.indexOf('var LAYCLIP=null;'), layEndOf(adminHtml));
  const tLay = teamHtml.slice(teamHtml.indexOf('var LAYCLIP=null;'), layEndOf(teamHtml));
  check('L25', aLay.length > 10000 && md5(aLay) === md5(tLay), 'LAY ops block byte-identical admin vs team (' + aLay.length + 'B)');
}
check('L26', adminMain.indexOf('R40-LAY') < 0 && teamMain.indexOf('R40-LAY') < 0,
  'main.js untouched by this worker (no R40-LAY markers)');

// ================= Section E: all THREE editors share the one patched timeline ====
for (const [tag, html] of [['A', adminHtml], ['T', teamHtml]]) {
  const p = tag + 'E';
  check(p + '1', html.indexOf('id="secStudioPro"') > 0, 'Studio Pro section (secStudioPro) present');
  check(p + '2', extractFn(html, 'spBuildStudio').indexOf('openEditor()') > 0,
    'Studio Pro build (spBuildStudio) opens the shared editor');
  check(p + '3', html.indexOf('id="secVideo"') > 0 && html.indexOf('bulkGoMakeVideo') > 0,
    'Make Video section (secVideo) + bulkGoMakeVideo button present');
  check(p + '4', html.indexOf('id="secMotion"') > 0 && html.indexOf('function placeMotionVideoFile') > 0,
    'Image to Video section (secMotion) + placeMotionVideoFile present');
  check(p + '5', countIn(html, 'openEditor()') === 5,
    '5 openEditor() occurrences = 4 call sites (Studio Pro, Make Video, brand video, reopen project) + 1 definition — one shared editor');
  check(p + '6', extractFn(html, 'openEditor').indexOf('buildTimeline()') > 0,
    'openEditor() -> buildTimeline()');
  check(p + '7', extractFn(html, 'buildTimeline').indexOf('buildMultiTrack()') > 0,
    'buildTimeline() -> buildMultiTrack() — the patched lanes serve all three editors');
  check(p + '8', buildMultiTrackOf(html).indexOf("im.kind==='video'?'<video") > 0,
    'V1 slab renders motion videos as video clips (Image to Video flow)');
}

// ================= Section G: G10 lock (naive bm, g10-verify.py method) ====
const KNOWN_G10 = {
  buildWindows: 'a53569514a249df1cccf7a5400960916', // R56 2026-12-08 re-pin (test-only, W9): R56 authorized Ember 8–12s bounds line; V8 ab860c49… was R51; V6 a53d88b1… was R45
  'HOLD-loop': '33bdced6b23ff8c6e15364e86cf445cf',
  extendLastWindowToAudio: '1aa6189893f9d40c2e02d045496c7973',
  placeImageFile: 'b67663f9c55a061b5b36643868050ab7',
  createCapCutDraft: 'e8774a8850d57973920cd23e5d0ab64b',
  'preflight(capcutVerifySceneTiming)': '50b0eac6a74be57f131091ec15923528',
};
function g10Regions(html, main) {
  const out = {};
  out.buildWindows = md5(bm(html, html.indexOf('function buildWindows')));
  const i = html.indexOf('/* FIX 2026-11-26 (WAPCut-style HOLD — editor showed');
  const k = html.indexOf('  for(var _hi=0;_hi<wins.length;_hi++){', i);
  const ret = html.indexOf('  return wins;', i);
  out['HOLD-loop'] = md5(html.slice(k, ret));
  out.extendLastWindowToAudio = md5(bm(html, html.indexOf('function extendLastWindowToAudio')));
  out.placeImageFile = md5(bm(html, html.indexOf('function placeImageFile')));
  out.createCapCutDraft = md5(bm(main, main.indexOf('function createCapCutDraft')));
  out['preflight(capcutVerifySceneTiming)'] = md5(bm(main, main.indexOf('function capcutVerifySceneTiming')));
  return out;
}
for (const [tag, html, main] of [['A', adminHtml, adminMain], ['T', teamHtml, teamMain]]) {
  const r = g10Regions(html, main);
  for (const k of Object.keys(KNOWN_G10)) {
    check(tag + 'G-' + k, r[k] === KNOWN_G10[k], 'G10 ' + k + ' ' + r[k].slice(0, 12) + '… (authorized hash)');
  }
  const g10Src = extractFn(html, 'buildWindows') + extractFn(html, 'extendLastWindowToAudio') +
    extractFn(html, 'placeImageFile') + extractFn(main, 'createCapCutDraft');
  check(tag + 'G-nolay', g10Src.indexOf('R40-LAY') < 0 && g10Src.indexOf('layResizeScene') < 0,
    'no R40-LAY marker and no lay* code inside any G10 region');
}

// ================= Section F: real LAY functions in vm (admin source) ====
function near(a, b) { return Math.abs(a - b) < 0.001; }
function freshState() {
  const words = [];
  const texts = ['one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'];
  const starts = [0.5, 1.5, 2.5, 3.5, 5.5, 6.5, 7.5, 8.5, 9.5, 10.5, 11.5, 12.5];
  texts.forEach(function (w, i) { words.push({ word: w, start: starts[i], end: starts[i] + 0.5 }); });
  return {
    windows: [{ start: 0, end: 5, text: 'one two three four' }, { start: 5, end: 9, text: 'five six seven eight' }, { start: 9, end: 14, text: 'nine ten eleven twelve' }],
    images: [{ url: 'a.png', promptIdx: 0, status: 'done' }, { url: 'b.png', promptIdx: 1, status: 'done' }, { url: 'c.png', promptIdx: 2, status: 'done' }],
    allWords: words, capChunks: null,
    myAudio: [
      { name: 'tune.mp3', url: 'u1', dur: 30, kind: 'music', start: 2, placed: true },
      { name: 'sfx.mp3', url: 'u2', dur: 5, kind: 'sfx', start: 0, placed: false },
    ],
    audioURL: 'aud', audioDur: 14, audioFile: { name: 'vo.mp3' },
    musicURL: 'u1', musicFile: { name: 'tune.mp3' }, musicStart: 2,
    tracks: { v1: { eye: true, lock: false, mute: false }, a1: { eye: true, mute: false }, a2: { eye: true, mute: false }, t1: { eye: true, mute: false }, v2: { eye: true, mute: false, lock: false } },
    tlZoom: 1, project: { id: 'p1' }, _rq: null, extraMedia: [],
  };
}
function fakeEl(extra) {
  const el = {
    innerHTML: '', textContent: '', disabled: false, style: {}, _listeners: {},
    addEventListener: function (t, f) { (this._listeners[t] = this._listeners[t] || []).push(f); },
    getBoundingClientRect: function () { return { width: 1000, height: 64, left: 0, top: 0 }; },
    setPointerCapture: function () {},
    querySelector: function () { return null; },
    closest: function () { return null; },
    getAttribute: function () { return null; },
  };
  return Object.assign(el, extra || {});
}
const calls = { toast: [], edPush: 0, buildTimeline: 0, buildMultiTrack: 0, showScene: [], setupMusicAudio: 0, placeMyAudio: [], refreshPanel: [] };
const barEl = fakeEl();
const mtEl = fakeEl();
const lanesEl = fakeEl();
const sb = {
  console: console,
  S: freshState(),
  ED: { idx: 0, playing: false, timer: null, startedAt: 0, sceneStart: 0, audioEl: null, _tAbs: 0, _laySel: null },
  openPanel: '',
  toast: function (m) { calls.toast.push(m); },
  edPush: function () { calls.edPush++; },
  buildTimeline: function () { calls.buildTimeline++; },
  showScene: function (i) { calls.showScene.push(i); sb.ED.idx = i; },
  buildMultiTrack: function () { calls.buildMultiTrack++; },
  setupMusicAudio: function () { calls.setupMusicAudio++; },
  placeMyAudio: function (i, t) { calls.placeMyAudio.push([i, t]); },
  refreshPanel: function (k) { calls.refreshPanel.push(k); },
  fmt: function (s) { s = Math.max(0, Math.round(s)); const m = Math.floor(s / 60), ss = s % 60; return m + ':' + (ss < 10 ? '0' : '') + ss; },
  esc: function (t) { return String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;'); },
  ensureProject: function () { return { brandVideo: false }; },
  $: function (id) {
    if (id === 'layClipBar') return barEl;
    if (id === 'multiTrack') return mtEl;
    if (id === 'mtLanes') return lanesEl;
    return null;
  },
  document: { getElementById: function () { return null; } },
};
vm.createContext(sb);
let vmOk = true;
try {
  const helpers = ['buildCapChunks', 'rqWindows', 'sceneDur', 'totalDur', 'reindexImages', 'imgForPrompt', 'mtPct']
    .map(function (n) { return extractFn(adminHtml, n); }).join('\n');
  const layStart = adminHtml.indexOf('var LAYCLIP=null;');
  const layWire = adminHtml.indexOf('function layWireLanes');
  const layEnd = braceEnd(adminHtml, adminHtml.indexOf('{', layWire));
  const layBlock = adminHtml.slice(layStart, layEnd);
  check('F0', helpers.indexOf('function buildCapChunks') >= 0 && layBlock.indexOf('function layWireLanes') >= 0 && layBlock.length > 10000,
    'vm harness: real helpers + LAY block extracted (' + layBlock.length + 'B)');
  vm.runInContext(helpers + '\n' + layBlock, sb);
} catch (e) {
  vmOk = false;
  check('F0', false, 'vm harness failed to load real code: ' + (e && e.message));
}
function vrun(code) { return vm.runInContext(code, sb); }
function resetState() {
  sb.S = freshState();
  sb.ED = { idx: 0, playing: false, timer: null, startedAt: 0, sceneStart: 0, audioEl: null, _tAbs: 0, _laySel: null };
  vrun('LAYCLIP=null;');
  calls.toast.length = 0; calls.edPush = 0; calls.buildTimeline = 0; calls.buildMultiTrack = 0;
  calls.showScene.length = 0; calls.placeMyAudio.length = 0; calls.setupMusicAudio = 0;
  barEl.innerHTML = '';
}
if (vmOk) {
  // F1: V1 lengthen ripples later windows (contiguous, no gaps/overlaps).
  resetState();
  check('F1', vrun('layResizeScene(0,1)') === true &&
    near(sb.S.windows[0].end, 6) && near(sb.S.windows[1].start, 6) && near(sb.S.windows[1].end, 10) &&
    near(sb.S.windows[2].start, 10) && near(sb.S.windows[2].end, 15) && calls.edPush === 1 && calls.buildTimeline === 1,
    'resize +1s ripples: [0,6],[6,10],[10,15], edPush + buildTimeline called');
  // F2: shorten clamps at 0.5s and ripples the rest earlier.
  resetState();
  check('F2', vrun('layResizeScene(1,-10)') === true &&
    near(vrun('sceneDur(1)'), 0.5) && near(sb.S.windows[2].start, 5.5) && near(sb.S.windows[2].end, 10.5),
    'resize -10s clamps to 0.5s: scene 2 = 0.5s, scene 3 shifts to [5.5,10.5]');
  // F3: last scene never runs past the voiceover end (extendLastWindowToAudio rule).
  resetState();
  check('F3', vrun('layResizeScene(2,10)') === false && near(sb.S.windows[2].end, 14),
    'last scene lengthen past audio end (14s) refused, end stays 14');
  // F4: V1 move swaps window+image pairs, durations travel with their images.
  resetState();
  check('F4', vrun('layMoveScene(0,1)') === true &&
    near(sb.S.windows[0].start, 5) && near(sb.S.windows[0].end, 9) &&
    vrun('imgForPrompt(0).url') === 'b.png' && vrun('imgForPrompt(1).url') === 'a.png' &&
    near(vrun('sceneDur(0)'), 4) && sb.ED._laySel.idx === 1,
    'move scene 1 later: windows swap to [5,9],[0,5],[9,14], images b/a/c, selection follows');
  // F5: V1 move at the ends refuses.
  resetState();
  check('F5', vrun('layMoveScene(0,-1)') === false && vrun('layMoveScene(2,1)') === false &&
    near(sb.S.windows[0].start, 0) && near(sb.S.windows[2].end, 14),
    'move past first/last scene refused, windows unchanged');
  // F6: T1 move swaps the two chunks time spans (words keep text).
  resetState();
  vrun('buildCapChunks();');
  check('F6', vrun('layMoveCap(1,1)') === true &&
    (function () { vrun('buildCapChunks();'); const c = sb.S.capChunks; return c[0].text === 'one two three four' && c[1].text === 'nine ten eleven twelve' && c[2].text === 'five six seven eight' && near(c[1].start, 5.5) && near(c[2].start, 9.0); })(),
    'caption 2 moved later: chunk 2 takes chunk 3\'s slot, chunk 3 shifts to 9.0s, chunk 1 untouched');
  // F7: T1 remove deletes only that chunk words from S.allWords.
  resetState();
  vrun('buildCapChunks();');
  check('F7', vrun('layRemoveCap(0)') === true && sb.S.allWords.length === 8 &&
    sb.S.allWords[0].word === 'five' && sb.S.allWords.every(function (w) { return w.word !== 'one'; }),
    'caption 1 removed: 12 -> 8 words, only words five..twelve remain');
  // F8: V1 cut + paste (tlDup pattern: window + image after the selected scene).
  resetState();
  sb.ED._laySel = { lane: 'v1', idx: 1 };
  vrun('layCut();');
  check('F8a', vrun('LAYCLIP.kind') === 'v1' && sb.S.windows.length === 2 && sb.S.images.length === 2,
    'cut scene 2: clipboard holds v1, timeline drops to 2 scenes');
  vrun('layPaste();');
  check('F8b', sb.S.windows.length === 3 && sb.S.images.length === 3 &&
    near(sb.S.windows[2].start, 5) && near(sb.S.windows[2].end, 9) && vrun('imgForPrompt(2).url') === 'b.png',
    'paste puts the cut scene back after the selected scene ([5,9], image b.png)');
  // F9: T1 cut + paste at the playhead.
  resetState();
  sb.ED._laySel = { lane: 't1', idx: 0 };
  vrun('layCut();');
  check('F9a', vrun('LAYCLIP.kind') === 't1' && sb.S.allWords.length === 8,
    'cut caption 1: clipboard holds t1 words, 12 -> 8 words');
  sb.ED._tAbs = 10;
  vrun('layPaste();');
  check('F9b', sb.S.allWords.length === 12 &&
    sb.S.allWords.some(function (w) { return w.word === 'one' && near(w.start, 10); }),
    'paste inserts the cut caption at the playhead (word "one" starts at 10s)');
  // F10: paste refuses a cut from another project.
  resetState();
  vrun("LAYCLIP={kind:'v1',pid:'other',win:{start:0,end:5,text:''},img:null};");
  vrun('layPaste();');
  check('F10', sb.S.windows.length === 3 && calls.toast.some(function (m) { return m.indexOf('another project') >= 0; }),
    'cross-project paste refused with a clear toast, timeline unchanged');
  // F11: render guard blocks every mutating op.
  resetState();
  sb.S._rq = { projectId: 'p1' };
  check('F11', vrun('layResizeScene(0,1)') === false && vrun('layCut()') === undefined &&
    near(sb.S.windows[0].end, 5) && sb.S.windows.length === 3,
    'render in progress: resize + cut both blocked, windows unchanged');
  // F12: selection defaults + layIsSel.
  resetState();
  sb.ED.idx = 1;
  check('F12', (function () { const s = vrun('laySel()'); return s.lane === 'v1' && s.idx === 1 && vrun("layIsSel('v1',1)") === true && vrun("layIsSel('v1',0)") === false; })(),
    'no selection yet: laySel() defaults to the selected V1 scene (ED.idx)');
  // F13: toolbar renders all 7 ops for V1; Paste disabled until something is cut.
  resetState();
  sb.ED._laySel = { lane: 'v1', idx: 0 };
  vrun('layRenderBar();');
  check('F13', barEl.innerHTML.indexOf('Scene 1') >= 0 &&
    ['cut', 'paste', 'remove', 'back', 'fwd', 'shorter', 'longer'].every(function (op) { return barEl.innerHTML.indexOf('data-lay-op="' + op + '"') >= 0; }) &&
    barEl.innerHTML.indexOf('data-lay-op="paste" title="Paste the cut image after the selected scene" disabled') >= 0,
    'V1 toolbar: label + Cut/Paste/Remove/Back/Fwd/-0.5s/+0.5s, Paste disabled with empty clipboard');
  // F14: toolbar for A1 disables every op (single full-length voiceover clip).
  resetState();
  sb.ED._laySel = { lane: 'a1', idx: 0 };
  vrun('layRenderBar();');
  check('F14', barEl.innerHTML.indexOf('A1 Voiceover') >= 0 && (barEl.innerHTML.split('disabled').length - 1) >= 5,
    'A1 toolbar: voiceover label + all 5 op buttons disabled (no clip model for a full-length voiceover)');
  // F15: toolbar for window-fallback captions explains how to make them editable.
  resetState();
  sb.S.allWords = []; sb.S.capChunks = null;
  sb.ED._laySel = { lane: 't1', idx: 0 };
  vrun('layRenderBar();');
  check('F15', barEl.innerHTML.indexOf('Generate Captions from Audio') >= 0,
    'T1 toolbar on scene-text captions: note says to generate captions from audio to edit them');
  // F16: A2 move shifts the placed clip 1s; A2 remove unplaces it + clears music.
  resetState();
  check('F16a', vrun('layMoveAudio(0,1)') === true && near(sb.S.myAudio[0].start, 3) && near(sb.S.musicStart, 3),
    'A2 move forward: clip start 2s -> 3s, musicStart follows');
  check('F16b', vrun('layMoveAudio(0,-1)') === true && near(sb.S.myAudio[0].start, 2),
    'A2 move back: clip start 3s -> 2s');
  check('F16c', vrun('layUnplaceAudio(0)') === true && sb.S.myAudio[0].placed === false && sb.S.musicURL === '' && calls.buildMultiTrack >= 1,
    'A2 remove: clip unplaced, music cleared, lanes rebuilt');
  // F17: toolbar click wiring — Remove button removes the selected V1 scene.
  resetState();
  vrun('layWireBar();');
  const btnEl = { disabled: false, getAttribute: function (k) { return k === 'data-lay-op' ? 'remove' : null; } };
  const clickEv = { target: { closest: function (sel) { return sel === '[data-lay-op]' ? btnEl : null; } } };
  sb.ED._laySel = { lane: 'v1', idx: 0 };
  mtEl._listeners.click[0](clickEv);
  check('F17', sb.S.windows.length === 2 && sb.S.images.length === 2,
    'toolbar Remove click (delegated on #multiTrack) deletes the selected scene');
  // F18: lane click wiring — clicking a V1 clip selects it + rebuilds lanes.
  resetState();
  vrun('layWireLanes();');
  const sceneEl = { getAttribute: function () { return '2'; } };
  const laneClick = { target: { closest: function (sel) { if (sel === '[data-scene]') return sceneEl; return null; } } };
  lanesEl._listeners.click[0](laneClick);
  check('F18', sb.ED._laySel && sb.ED._laySel.lane === 'v1' && sb.ED._laySel.idx === 2 && calls.buildMultiTrack === 1,
    'lane click on scene 3 selects it (outline + toolbar) and rebuilds the lanes');
  // F19: edge-drag resize — pointer drag on the V1 handle lengthens the scene.
  resetState();
  vrun('layWireLanes();');
  const fakeBadge = { textContent: '' };
  const fakeClip = fakeEl({ querySelector: function (sel) { return sel === '.mt-dur' ? fakeBadge : null; } });
  const fakeLane = fakeEl();
  const fakeHandle = fakeEl({
    getAttribute: function (k) { return k === 'data-rsz' ? '0' : null; },
    closest: function (sel) {
      if (sel === '[data-rsz]') return fakeHandle;
      if (sel === '.mt-lane') return fakeLane;
      if (sel === '.mt-clip') return fakeClip;
      return null;
    },
  });
  lanesEl._listeners.pointerdown[0]({ target: fakeHandle, clientX: 100, pointerId: 1, preventDefault: function () {} });
  lanesEl._listeners.pointermove[0]({ target: fakeHandle, clientX: 150 });
  check('F19a', fakeBadge.textContent === '0:06',
    'drag ghost: duration badge follows the drag live (5s -> 0:06 at +50px of 1000px lane, 14s total)');
  lanesEl._listeners.pointerup[0]({});
  check('F19b', near(sb.S.windows[0].end, 5.7) && near(sb.S.windows[1].start, 5.7) && near(sb.S.windows[2].end, 14.7),
    'drag release commits the ripple resize: [0,5.7],[5.7,9.7],[9.7,14.7]');
  // F20: caption accuracy lock still holds — window ops never change caption chunks.
  resetState();
  vrun('buildCapChunks();');
  const before = JSON.stringify(sb.S.capChunks.map(function (c) { return [c.start, c.end, c.text]; }));
  vrun('layResizeScene(0,1);');
  vrun('buildCapChunks();');
  const after = JSON.stringify(sb.S.capChunks.map(function (c) { return [c.start, c.end, c.text]; }));
  check('F20', before === after, 'M9: caption chunks byte-identical before/after a V1 resize (0 diff — chunks come from S.allWords only)');
}

console.log('\n===== editor-layout/test.js: ' + PASS + ' PASS, ' + FAIL + ' FAIL =====');
if (FAIL) { console.log('FAILED: ' + fails.join(', ')); process.exit(1); }
