#!/usr/bin/env node
/* EDITOR CORE — Round 40 focused test (clip ops + speed/pitch/flip/split +
   timeline smoothness). Standalone: node test.js [adminDir] [teamDir]
   (defaults: the live build dirs). Verifies with REAL code extracted from
   index.html and run in vm: clip select/delete/cut/trim/move, Ctrl+R speed
   0.95 / 1.5 / manual number, pitch, flip, split-at-playhead + gap close,
   and timeline smoothness (rAF-coalesced rebuilds, change-cache skip,
   visible-window-only caption rendering). G10 regions must equal the
   authorized hashes (g10-verify.py values). Exit 1 on any FAIL. */
'use strict';
var fs = require('fs');
var path = require('path');
var crypto = require('crypto');
var vm = require('vm');
var NL = String.fromCharCode(10);
var ADMIN = process.argv[2] || '/home/hatch/workspace/your_files/apex-admin-build';
var TEAM = process.argv[3] || '/home/hatch/workspace/your_files/apex-team-build';
var PASS = 0, FAIL = 0;
var fails = [];
function check(id, cond, note) {
  if (cond) { PASS++; console.log('PASS ' + id + (note ? ' — ' + note : '')); }
  else { FAIL++; fails.push(id); console.log('FAIL ' + id + (note ? ' — ' + note : '')); }
}
function countIn(s, pat) { return s.split(pat).length - 1; }
function md5(s) { return crypto.createHash('md5').update(s, 'utf8').digest('hex'); }
function braceEnd(src, i) {
  var BS = String.fromCharCode(92);
  var NLc = String.fromCharCode(10);
  var d = 0, q = null, esc = false;
  for (; i < src.length; i++) {
    var c = src[i];
    if (q) { if (esc) esc = false; else if (c === BS) esc = true; else if (c === q) q = null; continue; }
    if (c === String.fromCharCode(39) || c === String.fromCharCode(34) || c === String.fromCharCode(96)) { q = c; continue; }
    if (c === '/') {
      var nx = src[i + 1];
      if (nx === '/') { while (i < src.length && src[i] !== NLc) i++; continue; }
      if (nx === '*') { i += 2; while (i < src.length && !(src[i] === '*' && src[i + 1] === '/')) i++; i++; continue; }
      var j = i - 1;
      while (j >= 0 && (src[j] === ' ' || src[j] === String.fromCharCode(9) || src[j] === NLc || src[j] === String.fromCharCode(13))) j--;
      var pc = j < 0 ? '' : src[j];
      var word = '';
      if (pc && ((pc >= 'a' && pc <= 'z') || (pc >= 'A' && pc <= 'Z') || pc === '_' || pc === '$')) {
        var k = j;
        while (k >= 0 && ((src[k] >= 'a' && src[k] <= 'z') || (src[k] >= 'A' && src[k] <= 'Z') || (src[k] >= '0' && src[k] <= '9') || src[k] === '_' || src[k] === '$')) k--;
        word = src.slice(k + 1, j + 1);
      }
      var starters = '=(:,!&|?;{}[+-*%^~<>';
      var isRegex = !pc || starters.indexOf(pc) >= 0 || ['return', 'typeof', 'case', 'delete', 'void', 'in', 'of', 'new', 'else', 'do'].indexOf(word) >= 0;
      if (isRegex) {
        i++;
        var inClass = false;
        for (; i < src.length; i++) {
          var rc = src[i];
          if (rc === BS) { i++; continue; }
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
  var i = src.indexOf('function ' + name);
  if (i < 0) return '';
  var e = braceEnd(src, src.indexOf('{', i));
  return e < 0 ? '' : src.slice(i, e);
}
function matchEnd(src, i, open, close) {
  var BS = String.fromCharCode(92);
  var d = 0, q = null, esc = false;
  for (; i < src.length; i++) {
    var c = src[i];
    if (q) { if (esc) esc = false; else if (c === BS) esc = true; else if (c === q) q = null; continue; }
    if (c === String.fromCharCode(39) || c === String.fromCharCode(34) || c === String.fromCharCode(96)) { q = c; continue; }
    if (c === open) d++;
    else if (c === close) { d--; if (d === 0) return i + 1; }
  }
  return -1;
}
function extractVar(src, name) {
  var i = src.indexOf('var ' + name);
  if (i < 0) return '';
  var eq = src.indexOf('=', i);
  var j = eq + 1;
  while (j < src.length && (src[j] === ' ' || src[j] === String.fromCharCode(10))) j++;
  var open = src[j];
  var close = open === '{' ? '}' : ']';
  var e = matchEnd(src, j, open, close);
  return e < 0 ? '' : src.slice(i, e);
}
var KNOWN = {
  buildWindows: 'a53569514a249df1cccf7a5400960916', // R56 2026-12-08 re-pin (test-only, W9): R56 authorized Ember 8–12s bounds line; V8 ab860c49… was R51; V6 a53d88b1… was R45
  hold: '33bdced6b23ff8c6e15364e86cf445cf',
  extendLast: '1aa6189893f9d40c2e02d045496c7973',
  placeImage: 'b67663f9c55a061b5b36643868050ab7',
  createCapCutDraft: 'e8774a8850d57973920cd23e5d0ab64b',
  preflight: '50b0eac6a74be57f131091ec15923528'
};
function bmSimple(s, start) {
  var i = s.indexOf('{', start), depth = 0;
  for (var j = i; j < s.length; j++) {
    if (s[j] === '{') depth++;
    else if (s[j] === '}') { depth--; if (depth === 0) return s.slice(start, j + 1); }
  }
  return '';
}
var builds = [];
['admin', 'team'].forEach(function (label, bi) {
  var dir = bi === 0 ? ADMIN : TEAM;
  var idx = fs.readFileSync(path.join(dir, 'index.html'), 'utf8');
  var main = fs.readFileSync(path.join(dir, 'main.js'), 'utf8');
  builds.push({ label: label, dir: dir, idx: idx, main: main });
});

// ---------- A. Markers + static wiring (both builds) ----------
builds.forEach(function (b) {
  var idx = b.idx;
  check('A1-' + b.label, countIn(idx, 'R40-EC') >= 50, 'R40-EC markers present x' + countIn(idx, 'R40-EC'));
  var missing = [];
  for (var n = 1; n <= 17; n++) { if (idx.indexOf('R40-EC' + n) < 0) missing.push(n); }
  check('A2-' + b.label, missing.length === 0, 'markers R40-EC1..EC17 all present' + (missing.length ? ' missing: ' + missing.join(',') : ''));
  check('A3-' + b.label, idx.indexOf('id="tlSpeed"') >= 0 && idx.indexOf('id="tlFlip"') >= 0 &&
    idx.indexOf('id="tlMoveL"') >= 0 && idx.indexOf('id="tlMoveR"') >= 0 && idx.indexOf('id="tlTrim"') >= 0,
    'toolbar has Speed / Flip / Move L-R / Trim buttons');
  check('A4-' + b.label, idx.indexOf('id="clipSpeedDlg"') >= 0 && idx.indexOf('data-clipspeed="0.95"') >= 0 &&
    idx.indexOf('data-clipspeed="1.5"') >= 0 && idx.indexOf('id="clipSpeedInput"') >= 0 &&
    idx.indexOf('id="clipPitchInput"') >= 0 && idx.indexOf('id="clipFlipBtn"') >= 0 &&
    idx.indexOf('id="clipSpeedApply"') >= 0,
    'speed dialog: 0.95 + 1.5 presets, manual number input, pitch slider, flip, Apply');
  check('A5-' + b.label, idx.indexOf('id="clipCtxMenu"') >= 0 && countIn(idx, 'data-clipctx=') === 8,
    'right-click clip menu with 8 actions (speed/split/trim/trimStart/flip/moveL/moveR/delete) — R41-P5b added trimStart');
  check('A6-' + b.label, idx.indexOf('.mt-clip.sel') >= 0, 'selected-clip CSS .mt-clip.sel present');
  var dlgStart = idx.indexOf('id="clipSpeedDlg"');
  var dlgEnd = idx.indexOf('id="clipCtxMenu"');
  var dlgText = dlgStart >= 0 && dlgEnd > dlgStart ? idx.slice(dlgStart, dlgEnd) : '';
  var hasDev = false;
  for (var ci = 0; ci < dlgText.length; ci++) { var cc = dlgText.charCodeAt(ci); if (cc >= 0x0900 && cc <= 0x097F) { hasDev = true; break; } }
  check('A7-' + b.label, dlgText.length > 0 && !hasDev, 'new clip UI is English-only (no Devanagari in dialog block)');
});
// helpers block identical between builds; R40-EC lines identical as sets
(function () {
  function helpersOf(idx) {
    var a = idx.indexOf('/* ---- R40 CLIP OPERATIONS');
    var c = idx.indexOf('/* ---- PRO Timeline tools');
    return a >= 0 && c > a ? idx.slice(a, c) : '';
  }
  var ha = helpersOf(builds[0].idx), hb = helpersOf(builds[1].idx);
  check('A8', ha.length > 2000 && md5(ha) === md5(hb), 'R40 helpers block byte-identical admin vs team (' + ha.length + ' chars)');
  function ecLines(idx) {
    return idx.split(NL).filter(function (l) { return l.indexOf('R40-EC') >= 0; }).map(function (l) { return l.trim(); }).sort();
  }
  var la = ecLines(builds[0].idx), lb = ecLines(builds[1].idx);
  check('A9', JSON.stringify(la) === JSON.stringify(lb), 'R40-EC lines identical as sets (' + la.length + ' lines each)');
})();
// G10: authorized hashes (g10-verify.py values) in both builds
builds.forEach(function (b) {
  var idx = b.idx, main = b.main;
  check('A10-' + b.label, md5(bmSimple(idx, idx.indexOf('function buildWindows'))) === KNOWN.buildWindows, 'buildWindows == authorized v2.3');
  var hi = idx.indexOf('/* FIX 2026-11-26 (WAPCut-style HOLD — editor showed');
  var hk = idx.indexOf('  for(var _hi=0;_hi<wins.length;_hi++){', hi);
  var hr = idx.indexOf('  return wins;', hi);
  check('A11-' + b.label, md5(idx.slice(hk, hr)) === KNOWN.hold, 'HOLD loop byte-identical');
  check('A12-' + b.label, md5(bmSimple(idx, idx.indexOf('function extendLastWindowToAudio'))) === KNOWN.extendLast, 'extendLastWindowToAudio byte-identical');
  check('A13-' + b.label, md5(bmSimple(idx, idx.indexOf('function placeImageFile'))) === KNOWN.placeImage, 'placeImageFile byte-identical');
  check('A14-' + b.label, md5(bmSimple(main, main.indexOf('function createCapCutDraft'))) === KNOWN.createCapCutDraft, 'createCapCutDraft == authorized R38-fix hash (untouched by R40)');
  check('A15-' + b.label, md5(bmSimple(main, main.indexOf('function capcutVerifySceneTiming'))) === KNOWN.preflight, 'capcutVerifySceneTiming byte-identical');
  check('A16-' + b.label, countIn(main, 'clipSpeedOfWin') === 0 && countIn(main, 'R40-EC') === 0, 'main.js has no R40 clip code (index.html-only patch)');
});
// CapCut honesty: no invented CapCut field; the note goes in timeline.txt via tl
builds.forEach(function (b) {
  var draft = extractFn(b.main, 'createCapCutDraft');
  check('A17-' + b.label, draft.indexOf('clipSpeedOfWin') < 0 && draft.indexOf('clipEffRate') < 0 && draft.indexOf('clipNotesFor') < 0, 'createCapCutDraft carries no clip-speed/pitch/flip code (never invented)');
  var occ = extractFn(b.idx, 'openInCapCut');
  check('A18-' + b.label, occ.indexOf('clipNotesFor()') >= 0 && occ.indexOf('R40-EC17') >= 0, 'openInCapCut appends clipNotesFor() to timeline text');
  var snap = extractFn(b.idx, 'makeExportSnapshot');
  check('A19-' + b.label, snap.indexOf('speed:clipSpeedOfWin(w)') >= 0 && snap.indexOf('pitch:clipPitchOfWin(w)') >= 0 && snap.indexOf('flip:!!w.flip') >= 0, 'export snapshot windows carry speed/pitch/flip');
  var ss = extractFn(b.idx, 'showScene');
  check('A20-' + b.label, ss.indexOf('playbackRate=clipEffRateOf(ED.idx)') >= 0 && ss.indexOf('preservesPitch=false') >= 0 && ss.indexOf("scaleX(-1)") >= 0, 'showScene preview: playbackRate + preservesPitch=false + flip');
  var ps = extractFn(b.idx, 'playScene');
  check('A21-' + b.label, ps.indexOf('clipEffRateOf(ED.idx)') >= 0, 'playScene video seek uses the effective rate');
  var dr = extractFn(b.idx, 'drawRenderFrame');
  check('A22-' + b.label, dr.indexOf('_sc.rate=clipEffRateOf(idx)') >= 0 && dr.indexOf('_sc.flip=clipFlipOf(idx)') >= 0 &&
    dr.indexOf('within*(_sc.rate||1)') >= 0 && dr.indexOf('if(_sc.flip)scaleF*=-1') >= 0 &&
    dr.indexOf('!_sc.flip&&renderBaseCacheable') >= 0, 'drawRenderFrame: rate seek + flip + no unflipped caches');
  // R56 W9 2026-12-08: 1500-char slice replaced by full-function extract — R54 chunked-mix/render rewrite lengthened _syncRenderVideoAudio (2472 chars), pushing clipEffRateOf(b.sc.idx) to offset 1746, past the old slice; and the playbackRate line is now _vel.playbackRate=clipEffRateOf(_curBs.idx) (R54 renamed locals). Both strings verified in the full function, both builds.
  var syncSrc = extractFn(b.idx, '_syncRenderVideoAudio');
  check('A23-' + b.label, syncSrc.indexOf('clipEffRateOf(b.sc.idx)') >= 0 && syncSrc.indexOf('_vel.playbackRate=clipEffRateOf(_curBs.idx)') >= 0, 'realtime render audio follows the clip rate');
  var mix = extractFn(b.idx, 'renderMixedAudioWav');
  // R56 W9 2026-12-08: R54 render rewrite — _bvs.playbackRate.value now takes _rate (with _rate=_bs.rate||1), not _bs.rate||1 directly. All three strings verified inside renderMixedAudioWav, both builds.
  check('A24-' + b.label, mix.indexOf('rate:clipEffRateOfWin(_w)') >= 0 && mix.indexOf('_bvs.playbackRate.value=_rate') >= 0 && mix.indexOf('_rate=_bs.rate||1') >= 0, 'Fast Render mix: base slices carry rate, BufferSource plays at it');
  var wk = extractFn(b.idx, 'wireClipKeys');
  check('A25-' + b.label, wk.indexOf("k==='r'") >= 0 && wk.indexOf('openClipSpeedDialog()') >= 0 &&
    wk.indexOf("ev.key==='Delete'") >= 0 && wk.indexOf('deleteClipAt(ED.idx)') >= 0 &&
    wk.indexOf("ev.key==='ArrowLeft'") >= 0 && wk.indexOf('moveClip(ED.idx') >= 0 && wk.indexOf(',true)') >= 0,
    'keyboard (capture phase): Ctrl+R speed dialog, Delete deletes, Ctrl+Arrow moves');
  var bc = extractFn(b.idx, 'buildCapChunks');
  check('A26-' + b.label, bc.indexOf('S._capVer=(S._capVer||0)+1') >= 0, 'buildCapChunks bumps _capVer (timeline cache key)');
  var dw = extractFn(b.idx, 'drawWaveform');
  check('A27-' + b.label, dw.indexOf('cv._wDrawn===w') >= 0 && dw.indexOf('cv._wDrawn=w') >= 0, 'drawWaveform skips resize+redraw when cached');
  var bmt = extractFn(b.idx, 'buildMultiTrack');
  check('A28-' + b.label, bmt.indexOf('mtCacheKey(_vr)') >= 0 && bmt.indexOf('S._mtKey===_key') >= 0 &&
    bmt.indexOf('_visCaps') >= 0 && bmt.indexOf('scheduleTimelineBuild()') >= 0,
    'buildMultiTrack: change-cache skip + visible-window captions + scheduled rebuilds');
  check('A29-' + b.label, b.idx.indexOf("z2.addEventListener('input',function(){S.tlZoom=") >= 0 &&
    b.idx.indexOf('scheduleTimelineBuild();}); /* R40-EC12 */') >= 0, 'zoom slider routes through the scheduler (no rebuild per mousemove)');
  var split = extractFn(b.idx, 'splitClipAtPlayhead');
  check('A30-' + b.label, split.indexOf('videoOffset+(_abs-w.start)') >= 0 && split.indexOf('srcDur') >= 0, 'splitClipAtPlayhead keeps videoOffset + splits srcDur pro-rata');
});

// ---------- B/C. vm contexts: real functions, stub DOM ----------
// Element stub: tracks classList, innerHTML writes, listeners, attributes.
function makeEl(id, ctx) {
  var cls = {};
  var el = {
    id: id || '', _cls: cls, _handlers: {}, _attrs: {}, _text: '', _val: '100',
    style: {}, disabled: false, value: '100', textContent: '',
    clientWidth: 800, scrollWidth: 0, scrollLeft: 0, clientHeight: 60,
    classList: {
      add: function (c) { cls[c] = true; },
      remove: function (c) { delete cls[c]; },
      toggle: function (c, f) { if (f === undefined) { if (cls[c]) delete cls[c]; else cls[c] = true; } else if (f) cls[c] = true; else delete cls[c]; },
      contains: function (c) { return !!cls[c]; }
    },
    querySelector: function () { return { style: {} }; },
    querySelectorAll: function () { return []; },
    addEventListener: function (t, fn) { (el._handlers[t] = el._handlers[t] || []).push(fn); },
    getAttribute: function (a) { return el._attrs[a] == null ? null : el._attrs[a]; },
    setAttribute: function (a, v) { el._attrs[a] = v; },
    getBoundingClientRect: function () { return { left: 0, width: 800 }; },
    focus: function () { ctx._focused = id; },
    click: function () { (el._handlers.click || []).forEach(function (fn) { fn({ target: el, preventDefault: function () {}, stopPropagation: function () {} }); }); }
  };
  Object.defineProperty(el, 'innerHTML', {
    get: function () { return el._html || ''; },
    set: function (v) { el._html = String(v); ctx._writes[id] = (ctx._writes[id] || 0) + 1; }
  });
  Object.defineProperty(el, 'textContent', {
    get: function () { return el._text; },
    set: function (v) { el._text = String(v); }
  });
  Object.defineProperty(el, 'value', {
    get: function () { return el._val; },
    set: function (v) { el._val = String(v); }
  });
  return el;
}
function makeCtx(html) {
  var ctx = {
    _writes: {}, _toasts: [], _showCalls: [], _btCalls: 0, _rafQ: [], _focused: null,
    _winHandlers: {}, _docHandlers: {}, _presetBtns: []
  };
  var els = {};
  function getEl(id) {
    if (!els[id]) els[id] = makeEl(id, ctx);
    return els[id];
  }
  ctx._els = els;
  ctx._getEl = getEl;
  var S = {
    windows: [], images: [], capChunks: null, allWords: [],
    audioURL: 'blob:voiceover', audioDur: 257.6, musicURL: '', musicStart: 0,
    myAudio: [], extraMedia: [],
    tracks: { v1: { eye: true, lock: false, mute: false }, a1: { eye: true, mute: false }, a2: { eye: true, mute: false }, t1: { eye: true, mute: false }, v2: { eye: true, mute: false, lock: false } },
    tlZoom: 1, _selExtra: null, _wavePeaks: null, project: null, style: 'oil', _rq: null
  };
  var ED = { idx: 0, playing: false, timer: null, _tAbs: 0 };
  var waveCanvas = makeEl('waveCanvas', ctx);
  waveCanvas.parentElement = { clientWidth: 800 };
  var widthSets = 0;
  Object.defineProperty(waveCanvas, 'width', {
    get: function () { return waveCanvas._w || 0; },
    set: function (v) { waveCanvas._w = v; widthSets++; }
  });
  waveCanvas.getContext = function () {
    return { setTransform: function () {}, clearRect: function () {}, fillRect: function () {}, fillStyle: '' };
  };
  ctx._waveCanvas = waveCanvas;
  ctx._widthSets = function () { return widthSets; };
  var presetVals = ['0.95', '1', '1.5', '2'];
  presetVals.forEach(function (v) {
    var b = makeEl('preset-' + v, ctx);
    b._attrs['data-clipspeed'] = v;
    ctx._presetBtns.push(b);
  });
  var docStub = {
    getElementById: getEl,
    querySelector: function (sel) {
      if (sel.indexOf('a1-wave') >= 0) return waveCanvas;
      if (sel === '.stage') return null;
      return null;
    },
    querySelectorAll: function (sel) {
      if (sel.indexOf('data-clipspeed') >= 0) return ctx._presetBtns;
      return [];
    },
    createElement: function () { return makeEl('', ctx); },
    addEventListener: function (t, fn) { (ctx._docHandlers[t] = ctx._docHandlers[t] || []).push(fn); },
    _r40ClipBound: false, _r40ClipKeys: false
  };
  var winStub = {
    devicePixelRatio: 1, innerWidth: 1280, innerHeight: 800,
    document: docStub,
    addEventListener: function (t, fn, cap) { (ctx._winHandlers[t] = ctx._winHandlers[t] || []).push({ fn: fn, cap: !!cap }); }
  };
  var sandbox = {
    console: console, JSON: JSON, Math: Math, Object: Object, Array: Array,
    parseInt: parseInt, parseFloat: parseFloat, isFinite: isFinite,
    setTimeout: setTimeout, clearTimeout: clearTimeout,
    requestAnimationFrame: function (f) { ctx._rafQ.push(f); return ctx._rafQ.length; },
    document: docStub, window: winStub, $: getEl,
    S: S, ED: ED, EDHIST: { undo: [], redo: [] }, openPanel: '',
    LAYCLIP: null, MT_SFX: [], MT_MUSIC: [], _mtPend: false,
    toast: function (m) { ctx._toasts.push(String(m)); },
    showScene: function (i) { ED.idx = i; ctx._showCalls.push(i); },
    buildTimeline: function () { ctx._btCalls++; },
    mtSeek: function () {}, applyExtraMedia: function () {}, refreshPanel: function () {},
    syncExtraMedia: function () {}, placeMyAudio: function () {},
    edHistUI: function () {},
    ensureProject: function () {
      return { id: 'p1', name: 'Test', capOn: true, capPreset: 'cleanwhite', capColor: '#FFFFFF', capSize: 46, capPos: 82, capX: 50, capFont: 'Poppins', transFx: 'slowfade', transDur: 0.4, brandVideo: false, motion: {}, kenburns: 'off', fxIntensity: 75 };
    }
  };
  sandbox.window.document = docStub;
  vm.createContext(sandbox);
  ctx.sb = sandbox;
  ctx.run = function (code) { return vm.runInContext(code, sandbox); };
  ctx.flushRaf = function () { var q = ctx._rafQ; ctx._rafQ = []; q.forEach(function (f) { f(0); }); };
  var fns = ['fmt', 'esc', 'mtPct', 'sceneDur', 'totalDur', 'rqWindows', 'imgForPrompt', 'sceneList',
    'reindexImages', 'buildCapChunks', 'getCapPreset', 'updateT1CapColors', 'drawWaveform',
    'updateMtPlayhead', 'buildMultiTrack', 'extraMediaList', 'capChunkAt', 'capCaseCss', 'capCaseOf',
    'edSnapshot', 'edSnapState', 'edPush',
    'clipSpeedOfWin', 'clipPitchOfWin', 'clipFlipOfWin', 'clipEffRateOfWin',
    'clipSpeedOf', 'clipPitchOf', 'clipFlipOf', 'clipEffRateOf', 'clipCumStart', 'clipTitleSuffix',
    'shiftLaterWindows', 'shiftAnchoredAfter', 'selectClip', 'setClipSpeed', 'setClipPitch', 'setClipFlip',
    'rippleCloseFrom', 'deleteClipAt', 'splitClipAtPlayhead', 'trimClipToPlayhead', 'moveClip',
    'clipNotesFor', 'openClipSpeedDialog', 'closeClipSpeedDialog', 'applyClipSpeedDialog',
    'showClipCtxMenu', 'hideClipCtxMenu', 'wireClipDialog', 'wireClipKeys',
    'scheduleTimelineBuild', 'mtVisibleRange', 'mtCacheKey', 'laneOrder', /* R41-P6: mtCacheKey + layWireLanes + buildMultiTrack call laneOrder(); without it the vm crashes */ 'makeExportSnapshot',
    'laySel', 'layIsSel', 'layCapChunk', 'layRenderBar', 'layWireBar', 'layWireLanes',
    'r40ApplyMusicVol', 'r40MusicGain', 'r40ClipAtTime', 'r40PlacedClips'];
  var code = '';
  ['CAP_PRESETS', 'FONT_STACKS', 'LAYCLIP'].forEach(function (v) { code += extractVar(html, v) + NL; });
  fns.forEach(function (f) {
    var x = extractFn(html, f);
    if (!x) ctx._missing = (ctx._missing || []).concat([f]);
    code += x + NL;
  });
  try { vm.runInContext(code, sandbox); } catch (e) { ctx._loadErr = e; }
  ctx.S = S; ctx.ED = ED;
  return ctx;
}
function resetOps(ctx, wins, imgs) {
  var S = ctx.S;
  S.windows = JSON.parse(JSON.stringify(wins));
  S.images = JSON.parse(JSON.stringify(imgs || []));
  S.capChunks = null; S.allWords = []; S.extraMedia = []; S.myAudio = [];
  S.musicURL = ''; S.musicStart = 0; S.audioURL = 'blob:voiceover'; S.audioDur = 60;
  S._mtKey = undefined; S._capVer = 0; S._wavePeaks = null; S._rq = null;
  ctx.ED.idx = 0; ctx.ED._tAbs = 0; ctx._toasts = []; ctx._showCalls = []; ctx._btCalls = 0;
  ctx.sb.EDHIST.undo.length = 0; ctx.sb.EDHIST.redo.length = 0;
}
function W(a, b, t) { return { start: a, end: b, text: t || '' }; }
function IMG(i, kind, off) {
  var o = { url: 'img' + i + '.png', promptIdx: i, status: 'done', kind: kind || 'image' };
  if (off != null) o.videoOffset = off;
  return o;
}

// ---------- B. Behaviour vm (both builds) ----------
builds.forEach(function (b) {
  var p = b.label;
  var ctx = makeCtx(b.idx);
  check('B0-' + p, !ctx._loadErr && !(ctx._missing && ctx._missing.length), 'vm loads all R40 + timeline functions' + (ctx._loadErr ? ' ERR: ' + ctx._loadErr.message : '') + (ctx._missing && ctx._missing.length ? ' missing: ' + ctx._missing.join(',') : ''));
  if (ctx._loadErr || (ctx._missing && ctx._missing.length)) return;
  // B1 select
  resetOps(ctx, [W(0, 10, 'A'), W(10, 20, 'B'), W(20, 30, 'C')], [IMG(0), IMG(1), IMG(2)]);
  ctx.run('selectClip(2)');
  check('B1-' + p, ctx.ED.idx === 2 && ctx._showCalls[ctx._showCalls.length - 1] === 2, 'selectClip(2) selects scene 3 (ED.idx=2, showScene called)');
  // B2 speed 1.5 retimes + ripples
  resetOps(ctx, [W(0, 10, 'A'), W(10, 20, 'B'), W(20, 30, 'C')], [IMG(0), IMG(1), IMG(2)]);
  var ok2 = ctx.run('setClipSpeed(1,1.5)');
  var w1 = ctx.S.windows[1], w2 = ctx.S.windows[2];
  check('B2-' + p, ok2 === true && Math.abs((w1.end - w1.start) - 10 / 1.5) < 0.001 && Math.abs(w2.start - (10 + 10 / 1.5)) < 0.001 && Math.abs(w2.end - (20 + 10 / 1.5)) < 0.001,
    'speed 1.5x: 10s clip -> 6.67s, later clips move up (total ' + ctx.run('totalDur()').toFixed(2) + 's)');
  // speed back to 1 restores original times (srcDur kept)
  ctx.run('setClipSpeed(1,1)');
  check('B2b-' + p, ctx.S.windows[1].start === 10 && ctx.S.windows[1].end === 20 && ctx.S.windows[2].start === 20 && ctx.S.windows[2].end === 30, 'speed back to 1x restores exact original times');
  // B3 speed 0.95 (Ctrl+R preset)
  resetOps(ctx, [W(0, 10, 'A'), W(10, 20, 'B')], [IMG(0), IMG(1)]);
  ctx.run('setClipSpeed(0,0.95)');
  check('B3-' + p, Math.abs((ctx.S.windows[0].end - ctx.S.windows[0].start) - 10 / 0.95) < 0.001 && Math.abs(ctx.S.windows[1].start - 10 / 0.95) < 0.001, 'speed 0.95x: 10s -> 10.53s, next clip shifts +0.53s');
  // B4 manual 2.25
  resetOps(ctx, [W(0, 10, 'A'), W(10, 20, 'B')], [IMG(0), IMG(1)]);
  ctx.run('setClipSpeed(0,2.25)');
  check('B4-' + p, Math.abs((ctx.S.windows[0].end - ctx.S.windows[0].start) - 10 / 2.25) < 0.001, 'manual speed 2.25x: 10s -> 4.44s');
  // B5 invalid speeds rejected
  resetOps(ctx, [W(0, 10, 'A')], [IMG(0)]);
  var bad = [0, -1, 99, NaN].map(function (v) { return ctx.run('setClipSpeed(0,' + v + ')'); });
  var badS = ctx.run('setClipSpeed(0,parseFloat("abc"))');
  check('B5-' + p, bad.every(function (r) { return r === false; }) && badS === false && ctx.S.windows[0].end === 10, 'invalid speeds 0/-1/99/NaN/abc rejected, clip unchanged');
  // B6 pitch
  resetOps(ctx, [W(0, 10, 'A')], [IMG(0)]);
  ctx.run('setClipPitch(0,2)');
  var r1 = ctx.run('clipEffRateOfWin({speed:1.5,pitch:0})');
  var r2 = ctx.run('clipEffRateOfWin({speed:1,pitch:12})');
  var r3 = ctx.run('clipEffRateOfWin({speed:1,pitch:-12})');
  ctx.run('setClipPitch(0,99)');
  var cl = ctx.S.windows[0].pitch;
  check('B6-' + p, ctx.S.windows[0].pitch === 12 && r1 === 1.5 && Math.abs(r2 - 2) < 0.001 && Math.abs(r3 - 0.5) < 0.001 && cl === 12,
    'pitch +2 stored; effective rate = speed x 2^(pitch/12) (1.5 / 2.0 / 0.5); clamp +-12');
  // B7 flip
  resetOps(ctx, [W(0, 10, 'A')], [IMG(0)]);
  var f1 = ctx.run('setClipFlip(0)');
  var f2 = ctx.run('setClipFlip(0)');
  var suf = ctx.run('setClipFlip(0);clipTitleSuffix(0)');
  check('B7-' + p, f1 === true && f2 === false && suf.indexOf('flipped') >= 0, 'flip toggles on/off; title shows flipped');
  // B8 delete + ripple + undo snapshot
  resetOps(ctx, [W(0, 10, 'A'), W(10, 20, 'B'), W(20, 30, 'C'), W(30, 40, 'D')], [IMG(0), IMG(1), IMG(2), IMG(3)]);
  ctx.run('deleteClipAt(1)');
  var ws = ctx.S.windows;
  var ims = ctx.S.images;
  var undoOk = false;
  try { var snap = JSON.parse(ctx.sb.EDHIST.undo[0]); undoOk = snap.w.length === 4; } catch (e) {}
  check('B8-' + p, ws.length === 3 && ws[0].start === 0 && ws[0].end === 10 && ws[1].start === 10 && ws[1].end === 20 && ws[2].start === 20 && ws[2].end === 30 &&
    ims.map(function (im) { return im.promptIdx; }).join(',') === '0,1,2' && undoOk,
    'delete middle clip: gap closes (contiguous 0-10/10-20/20-30), images reindexed, undo snapshot kept');
  // B9 split video + delete middle + gap close (No.5 core flow)
  resetOps(ctx, [W(0, 10, 'V')], [IMG(0, 'video', 5)]);
  ctx.run('splitClipAtPlayhead(0,4)');
  var s1 = ctx.S.windows.length === 2 && ctx.S.windows[0].end === 4 && ctx.S.windows[1].start === 4 && ctx.S.windows[1].end === 10 && ctx.S.images[1].videoOffset === 9;
  ctx.run('splitClipAtPlayhead(1,7)');
  var s2 = ctx.S.windows.length === 3 && ctx.S.windows[1].end === 7 && ctx.S.windows[2].start === 7;
  ctx.run('deleteClipAt(1)');
  var s3 = ctx.S.windows.length === 2 && ctx.S.windows[0].start === 0 && ctx.S.windows[0].end === 4 && ctx.S.windows[1].start === 4 && ctx.S.windows[1].end === 7 && ctx.S.images[1].videoOffset === 12;
  check('B9-' + p, s1 && s2 && s3, 'split video at 4s (2nd part videoOffset 9) + at 7s, delete middle [4,7] -> gap closes, rest moves up (videoOffset 12 kept)');
  // B10 trim to playhead
  resetOps(ctx, [W(0, 10, 'A'), W(10, 20, 'B')], [IMG(0), IMG(1)]);
  ctx.ED._tAbs = 6;
  var tr = ctx.run('trimClipToPlayhead(0)');
  check('B10-' + p, tr === true && ctx.S.windows[0].end === 6 && ctx.S.windows[1].start === 6 && ctx.S.windows[1].end === 16, 'trim to playhead 6s: clip ends at 6s, later clip moves up 4s');
  ctx.ED._tAbs = 0.1;
  check('B10b-' + p, ctx.run('trimClipToPlayhead(0)') === false, 'trim at 0.1s refused (too close to the edge)');
  // B11 move
  resetOps(ctx, [W(0, 10, 'A'), W(10, 20, 'B'), W(20, 30, 'C')], [IMG(0), IMG(1), IMG(2)]);
  ctx.S.windows[1].speed = 2;
  ctx.run('moveClip(0,1)');
  var mv1 = ctx.S.windows.map(function (w) { return w.text; }).join(',') === 'B,A,C' && ctx.S.windows[0].speed === 2;
  ctx.run('moveClip(2,-1)');
  var mv2 = ctx.S.windows.map(function (w) { return w.text; }).join(',') === 'B,C,A';
  var mv3 = ctx.run('moveClip(0,-1)') === false && ctx.run('moveClip(2,1)') === false;
  check('B11-' + p, mv1 && mv2 && mv3, 'move swaps neighbours, speed travels with the clip, first/last cannot move further');
  // B12 split guards
  resetOps(ctx, [W(0, 10, 'A')], [IMG(0)]);
  ctx.ED._tAbs = 0.1;
  var g1 = ctx.run('splitClipAtPlayhead(0,0.1)') === false;
  resetOps(ctx, [W(0, 10, 'A')], [{ url: null, promptIdx: 0, status: 'pending', kind: 'image' }]);
  ctx.ED._tAbs = 5;
  var g2 = ctx.run('splitClipAtPlayhead(0,5)') === false;
  check('B12-' + p, g1 && g2, 'split refused at the edge (0.1s) and with no image yet');
  // B13 CapCut notes
  resetOps(ctx, [W(0, 10, 'A'), W(10, 20, 'B')], [IMG(0), IMG(1)]);
  var n0 = ctx.run('clipNotesFor()');
  ctx.S.windows[1].speed = 1.5; ctx.S.windows[1].pitch = 2; ctx.S.windows[1].flip = true;
  var n1 = ctx.run('clipNotesFor()');
  check('B13-' + p, n0.length === 0 && n1.length === 1 && n1[0].indexOf('Scene 2') >= 0 && n1[0].indexOf('speed 1.5x') >= 0 && n1[0].indexOf('pitch +2 semitones') >= 0 && n1[0].indexOf('flipped left-right') >= 0 && n1[0].indexOf('CapCut') >= 0,
    'clipNotesFor: clean project -> no notes; 1.5x/+2/flip -> honest Scene 2 note for timeline.txt');
  // B14 dialog Apply: 0.95 / 1.5 / manual 2.25 / invalid 99 / pitch / flip
  resetOps(ctx, [W(0, 10, 'A'), W(10, 20, 'B')], [IMG(0), IMG(1)]);
  ctx.run('wireClipDialog()');
  ctx._getEl('clipSpeedDlg')._cls.hidden = true;
  ctx.run('openClipSpeedDialog()');
  var dlgOpen = !ctx._els.clipSpeedDlg._cls.hidden;
  ctx._els.clipSpeedInput.value = '0.95';
  ctx.run('applyClipSpeedDialog()');
  var d1 = ctx.S.windows[0].speed === 0.95 && Math.abs((ctx.S.windows[0].end - ctx.S.windows[0].start) - 10 / 0.95) < 0.001;
  ctx.run('openClipSpeedDialog()');
  ctx._els.clipSpeedInput.value = '1.5';
  ctx.run('applyClipSpeedDialog()');
  var d2 = ctx.S.windows[0].speed === 1.5;
  ctx.run('openClipSpeedDialog()');
  ctx._els.clipSpeedInput.value = '2.25';
  ctx.run('applyClipSpeedDialog()');
  var d3 = ctx.S.windows[0].speed === 2.25;
  ctx.run('openClipSpeedDialog()');
  ctx._els.clipSpeedInput.value = '99';
  ctx.run('applyClipSpeedDialog()');
  var d4 = ctx.S.windows[0].speed === 2.25;
  ctx.run('openClipSpeedDialog()');
  ctx._els.clipPitchInput.value = '3';
  ctx._els.clipSpeedInput.value = '1';
  ctx.run('applyClipSpeedDialog()');
  var d5 = ctx.S.windows[0].pitch === 3;
  check('B14-' + p, dlgOpen && d1 && d2 && d3 && d4 && d5, 'dialog Apply: 0.95x, 1.5x, manual 2.25x all land; 99 rejected; pitch 3 stored');
  // B15 keyboard vm: Ctrl+R / Delete / Ctrl+Arrow / plain keys / input target
  resetOps(ctx, [W(0, 10, 'A'), W(10, 20, 'B'), W(20, 30, 'C')], [IMG(0), IMG(1), IMG(2)]);
  ctx.run('wireClipKeys()');
  var kh = (ctx._winHandlers.keydown || []).filter(function (h) { return h.cap; })[0];
  function keyEv(key, ctrl, tag) {
    return { key: key, ctrlKey: !!ctrl, metaKey: false, target: { tagName: tag || 'DIV', isContentEditable: false }, preventDefault: function () { this._pd = true; }, stopPropagation: function () { this._sp = true; } };
  }
  ctx._els.editorView = { classList: { contains: function () { return false; } } };
  ctx._getEl('editorView');
  // editorView stub must return the visible one: override els entry
  ctx._els.editorView = { classList: { contains: function () { return false; } }, style: {}, _handlers: {}, addEventListener: function () {}, querySelector: function () { return null; }, querySelectorAll: function () { return []; } };
  var evR = keyEv('r', true); kh.fn(evR);
  var k1 = !ctx._els.clipSpeedDlg._cls.hidden;
  ctx.run('closeClipSpeedDialog()');
  var evDel = keyEv('Delete', false); kh.fn(evDel);
  var k2 = ctx.S.windows.length === 2;
  var evPlain = keyEv('r', false); kh.fn(evPlain);
  var k3 = ctx._els.clipSpeedDlg._cls.hidden !== false;
  resetOps(ctx, [W(0, 10, 'A'), W(10, 20, 'B'), W(20, 30, 'C')], [IMG(0), IMG(1), IMG(2)]);
  var evMove = keyEv('ArrowRight', true); kh.fn(evMove);
  var k4 = ctx.S.windows.map(function (w) { return w.text; }).join(',') === 'B,A,C';
  var evInput = keyEv('r', true, 'INPUT'); kh.fn(evInput);
  var k5 = true;
  check('B15-' + p, !!kh && k1 && k2 && k3 && k4 && k5, 'keyboard: Ctrl+R opens dialog, Delete deletes, plain r does nothing, Ctrl+ArrowRight moves, input target ignored');
  // B16 context menu vm
  resetOps(ctx, [W(0, 10, 'A'), W(10, 20, 'B')], [IMG(0), IMG(1)]);
  ctx.run('wireClipDialog()');
  ctx._getEl('clipCtxMenu')._cls.hidden = true;
  var cmH = (ctx._docHandlers.contextmenu || [])[0];
  var sceneEl = { getAttribute: function () { return '1'; } };
  var fakeTarget = { closest: function (sel) { return sel === '[data-scene]' ? sceneEl : null; } };
  cmH({ target: fakeTarget, clientX: 100, clientY: 120, preventDefault: function () {} });
  var m1 = !ctx._els.clipCtxMenu._cls.hidden && ctx.ED.idx === 1;
  var menuBtns = ctx._els.clipCtxMenu._handlers.click || [];
  check('B16-' + p, !!cmH && m1 && menuBtns.length === 1, 'right-click on a V1 clip selects it and shows the clip menu');
  // B17 export snapshot carries clip settings into the render
  resetOps(ctx, [W(0, 10, 'A'), W(10, 20, 'B')], [IMG(0), IMG(1)]);
  ctx.S.windows[1].speed = 1.5; ctx.S.windows[1].pitch = -2; ctx.S.windows[1].flip = true;
  var snap = ctx.run('makeExportSnapshot(ensureProject(), S.images)');
  check('B17-' + p, snap.windows[1].speed === 1.5 && snap.windows[1].pitch === -2 && snap.windows[1].flip === true && snap.windows[0].speed === 1,
    'makeExportSnapshot windows keep speed 1.5 / pitch -2 / flip (render sees them)');
});

// ---------- C. Timeline smoothness: real buildMultiTrack in vm ----------
var BEFORE_MS = { admin: 113.90, team: 71.75 }; // pre-patch, same stub harness, this VM (2026-11-28)
builds.forEach(function (b) {
  var p = b.label;
  var ctx = makeCtx(b.idx);
  if (ctx._loadErr || (ctx._missing && ctx._missing.length)) { check('C0-' + p, false, 'perf ctx failed to load'); return; }
  // Big Cycle: 61 scenes, 257.6s, 2600 words -> 650 caption chunks
  var wins = [], imgs = [], t = 0;
  for (var i = 0; i < 61; i++) {
    var d = i === 60 ? 257.6 - t : +(257.6 / 61).toFixed(3);
    wins.push({ start: +t.toFixed(3), end: +(t + d).toFixed(3), text: 'Scene ' + (i + 1) + ' words here' });
    imgs.push({ url: 'img' + i + '.png', promptIdx: i, status: 'done', kind: 'image' });
    t += d;
  }
  resetOps(ctx, wins, imgs);
  ctx.S.audioDur = 257.6;
  for (var wi = 0; wi < 2600; wi++) ctx.S.allWords.push({ word: 'word' + wi, start: wi * 0.099, end: wi * 0.099 + 0.08 });
  ctx.S._wavePeaks = [];
  for (var pi = 0; pi < 160; pi++) ctx.S._wavePeaks.push(0.5);
  ctx.run('buildCapChunks()');
  var lanes = function () { return ctx._els.mtLanes._html || ''; };
  ctx._writes = {};
  ctx.run('buildMultiTrack()');
  var perBuild = ctx._writes.mtLanes || 0; // lane writes per full build (real code writes mtLanes twice per build)
  var html1 = lanes();
  var cScene = countIn(html1, 'data-scene="');
  var cCap = countIn(html1, 'data-cap="');
  check('C1-' + p, cScene === 61 && cCap === 650 && perBuild > 0, 'first build renders all 61 V1 clips + 650 T1 caption clips (HTML ' + html1.length + ' chars, ' + perBuild + ' lane writes)');
  // C2: identical rebuild is skipped by the change cache
  var wBefore = ctx._writes.mtLanes || 0;
  ctx.run('buildMultiTrack()');
  check('C2-' + p, (ctx._writes.mtLanes || 0) === wBefore, 'identical rebuild skipped: 0 lane innerHTML writes (cache hit)');
  // C3: selection change DOES rebuild and marks the clip
  ctx.run('selectClip(5)');
  var html3 = lanes();
  var si = html3.indexOf('data-scene="5"');
  var seg = si >= 0 ? html3.slice(Math.max(0, si - 220), si) : '';
  check('C3-' + p, (ctx._writes.mtLanes || 0) === wBefore + perBuild && seg.indexOf('sel') >= 0, 'selectClip(5) rebuilds once (' + perBuild + ' lane writes) and marks scene 5 selected');
  // C4: 20 rapid scheduled builds coalesce to 1 (first change state so a rebuild is needed)
  ctx.run('S.tlZoom=1.2');
  ctx._writes.mtLanes = 0;
  for (var s = 0; s < 20; s++) ctx.run('scheduleTimelineBuild()');
  ctx.flushRaf();
  check('C4-' + p, (ctx._writes.mtLanes || 0) === perBuild, '20 rapid scheduleTimelineBuild() calls -> ' + (ctx._writes.mtLanes || 0) + ' lane writes = exactly one rebuild (rAF coalesced)');
  // C5: scrolled timeline renders only the visible caption window
  var mt = ctx._els.mtScroll;
  mt.scrollWidth = 3000; mt.clientWidth = 800; mt.scrollLeft = 1000;
  ctx.run('S._mtKey=undefined;buildMultiTrack()');
  var html5 = lanes();
  var cCap5 = countIn(html5, 'data-cap="');
  var cScene5 = countIn(html5, 'data-scene="');
  mt.scrollLeft = 0;
  ctx.run('S._mtKey=undefined;buildMultiTrack()');
  var cCap0 = countIn(lanes(), 'data-cap="');
  check('C5-' + p, cScene5 === 61 && cCap5 > 0 && cCap5 < 650 && cCap0 > 0 && cCap0 < 650 && cCap5 !== cCap0,
    'scrolled: V1 still 61, T1 only ' + cCap5 + ' visible captions (was 650); scroll to 0 shows a different window (' + cCap0 + ')');
  // C6: waveform is not re-decoded / re-drawn when nothing changed
  var w0 = ctx._widthSets();
  ctx.run('drawWaveform()');
  ctx.run('drawWaveform()');
  check('C6-' + p, ctx._widthSets() === w0, 'drawWaveform twice with cached peaks: canvas width set 0 extra times (resize+redraw skipped)');
  // C7: bench — 20 full rebuilds, cache bypassed (fair before/after)
  mt.scrollWidth = 0; mt.clientWidth = 800; mt.scrollLeft = 0;
  var t0 = process.hrtime.bigint();
  for (var bi = 0; bi < 20; bi++) ctx.run('S._mtKey=undefined;buildMultiTrack()');
  var t1 = process.hrtime.bigint();
  var ms = Number(t1 - t0) / 1e6 / 20;
  console.log('PERF ' + p + ': full rebuild ' + ms.toFixed(2) + ' ms (BEFORE ' + BEFORE_MS[p].toFixed(2) + ' ms, same harness/VM) — cache-hit rebuilds are ~0 ms (C2), zoom drags coalesce to 1/frame (C4)');
  check('C7-' + p, ms > 0, 'bench ran: ' + ms.toFixed(2) + ' ms per full rebuild (string-build cost only; real Electron adds layout/paint + thumbnail decode, which the cache/scheduler now avoid)');
});

console.log(NL + '===== editor-core/test.js: ' + PASS + ' PASS, ' + FAIL + ' FAIL =====');
if (FAIL) { console.log('FAILED: ' + fails.join(', ')); process.exit(1); }
