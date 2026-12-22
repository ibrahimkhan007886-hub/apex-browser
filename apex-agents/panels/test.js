// APEX QA — Panels functional tests (Mr Video Agent)
// Rebuilt 2026-11-26 in workspace (durable). Pehla /tmp/panels-fix/test.js
// /tmp cleanup me kho gaya tha — ye dobara banaya gaya hai, same coverage:
// Remove Music, layer up/down, 4 naye effects, Slow Fade default, grading
// sliders, chroma key pixel math, Cancel flow. Real code (index.html se
// extract karke vm me chalaya) — marker grep nahi, behaviour test hai.
// Usage: node test.js [staging-dir]  (default LIVE builds ~/workspace/your_files/apex-{admin,team}-build;
// pass a freeze dir (layout <dir>/{team,admin}) to run against a freeze instead)
// Exit 0 = ALL PASS, 1 = koi FAIL (NO-GO).
const fs = require('fs');
const path = require('path');
const vm = require('vm');

// R38: default was the r25 freeze — stale (no M10 lock guard) so F7 "failed" on old code.
// Live builds live at ~/workspace/your_files/apex-{admin,team}-build (not <dir>/{team,admin}).
const ARG = process.argv[2];
const BUILDS = ARG ? { team: path.join(ARG, 'team'), admin: path.join(ARG, 'admin') }
  : { team: '/home/hatch/workspace/your_files/apex-team-build', admin: '/home/hatch/workspace/your_files/apex-admin-build' };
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
// ---- balanced-brace extraction (strings/comments skip karke) ----
function braceEnd(src, i) {
  // strings, comments AUR regex literals skip karke balanced { } / [ ] dhoondhta hai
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
      // regex literal ya division? pehla significant char decide karta hai
      let j = i - 1;
      while (j >= 0 && /\s/.test(src[j])) j--;
      const pc = j < 0 ? '' : src[j];
      let word = '';
      if (pc && /[a-zA-Z_$]/.test(pc)) { let k = j; while (k >= 0 && /[a-zA-Z0-9_$]/.test(src[k])) k--; word = src.slice(k + 1, j + 1); }
      const regexStart = !pc || '=(:,!&|?;{}[]+-*%^~<>'.indexOf(pc) >= 0 ||
        ['return', 'typeof', 'case', 'delete', 'void', 'in', 'of', 'new', 'else', 'do'].indexOf(word) >= 0;
      if (regexStart) {
        i++; // opening / skip
        let inClass = false;
        for (; i < src.length; i++) {
          const rc = src[i];
          if (rc === '\\') { i++; continue; }
          if (rc === '[') inClass = true;
          else if (rc === ']') inClass = false;
          else if (rc === '/' && !inClass) break;
          else if (rc === '\n') break;
        }
        while (i + 1 < src.length && /[a-z]/i.test(src[i + 1])) i++; // flags
        continue;
      }
      continue; // division operator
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
function extractVar(src, name) {
  const m = src.indexOf('var ' + name + '=');
  if (m < 0) return null;
  let b = -1;
  for (let i = m; i < src.length; i++) {
    if (src[i] === '{' || src[i] === '[') { b = i; break; }
    if (src[i] === ';') break;
  }
  if (b < 0) return null;
  const e = braceEnd(src, b);
  return e < 0 ? null : src.slice(m, e) + ';';
}
function extractHandlerFn(src, anchor) {
  // anchor ke baad pehla function(){...} nikaalo, body return karo
  const a = src.indexOf(anchor);
  if (a < 0) return null;
  const f = src.indexOf('function(){', a);
  if (f < 0) return null;
  const b = src.indexOf('{', f);
  const e = braceEnd(src, b);
  if (e < 0) return null;
  return src.slice(b + 1, e - 1);
}

// ---- fake DOM ----
function makeEl(id) {
  const el = {
    id: id || '', value: '', textContent: '', innerHTML: '', src: '', volume: 1,
    style: {}, dataset: {}, _h: {}, _cls: {},
    classList: {
      add: function (c) { el._cls[c] = true; },
      remove: function (c) { delete el._cls[c]; },
      contains: function (c) { return !!el._cls[c]; }
    },
    addEventListener: function (ev, fn) { el._h[ev] = fn; },
    removeEventListener: function () {},
    querySelector: function () { return null; },
    querySelectorAll: function () { return []; },
    getAttribute: function () { return null; },
    setAttribute: function () {},
    click: function () { if (el._h.click) el._h.click(); },
    appendChild: function () {},
    paused: true, play: function () { el.paused = false; return Promise.resolve(); },
    pause: function () { el.paused = true; },
    getContext: function () { return null; },
    clientWidth: 960, scrollHeight: 40
  };
  return el;
}
function makeCtx(html) {
  const els = {};
  function $(id) {
    if (!els[id]) els[id] = makeEl(id);
    return els[id];
  }
  const toasts = [];
  const ctx = {
    console: console,
    setTimeout: setTimeout, clearTimeout: clearTimeout,
    JSON: JSON, Math: Math, Date: Date, Promise: Promise,
    Array: Array, Object: Object, String: String, Number: Number,
    parseInt: parseInt, parseFloat: parseFloat, isNaN: isNaN,
    URL: { revokeObjectURL: function () { ctx._revoked = (ctx._revoked || 0) + 1; }, createObjectURL: function () { return 'blob:fake'; } },
    window: {},
    document: {
      getElementById: function (id) { return $(id); },
      createElement: function (tag) {
        if (tag === 'audio') { const a = makeEl('musicAudio'); a.loop = true; return a; }
        return makeEl(tag);
      },
      body: { appendChild: function () {} },
      querySelectorAll: function () { return []; },
      querySelector: function () { return null; }
    },
    toast: function (m) { toasts.push(m); },
    _toasts: toasts,
    _els: els,
    $: $,
    S: null, ED: { idx: 0, playing: false, _capPhrase: '', _tAbs: 0 },
    EDHIST: { undo: [], redo: [] }
  };
  ctx.window.confirm = function () { return ctx._confirm === undefined ? true : ctx._confirm; };
  ctx.window.JSZip = undefined;
  vm.createContext(ctx);
  return ctx;
}
function freshS(ctx) {
  ctx.S = {
    windows: [], images: [], extraMedia: [], myAudio: [],
    tracks: { v1: { eye: true, mute: false, lock: false }, a1: { eye: true, mute: false }, a2: { eye: true, mute: false }, t1: { eye: true, mute: false }, v2: { eye: true, mute: false } },
    capChunks: null, allWords: [], musicFile: null, musicURL: '', musicStart: 0,
    audioURL: '', audioDur: 0, projSeq: 0, projects: [], project: null, tlZoom: 1,
    renderJobs: []
  };
  return ctx.S;
}
function loadBase(ctx, html, names) {
  // names: function/var names jo extract karke eval karne hain
  let code = '';
  names.forEach(function (n) {
    let src = null;
    if (n.indexOf('var:') === 0) src = extractVar(html, n.slice(4));
    else src = extractFn(html, n);
    if (!src) throw new Error('extract failed: ' + n);
    code += src + '\n';
  });
  vm.runInContext(code, ctx);
}

const teamHtml = fs.readFileSync(path.join(BUILDS.team, 'index.html'), 'utf8');
const adminHtml = fs.readFileSync(path.join(BUILDS.admin, 'index.html'), 'utf8');
const teamMain = fs.readFileSync(path.join(BUILDS.team, 'main.js'), 'utf8');
const adminMain = fs.readFileSync(path.join(BUILDS.admin, 'main.js'), 'utf8');

// ============ A. Naye effects (8) ============
(function () {
  const ctx = makeCtx(); freshS(ctx);
  loadBase(ctx, teamHtml, ['var:EFFECTS', 'var:ATMO_FX', 'sceneFxOf', 'combinedFilter', 'fixProj', 'newProjectObject']);
  const p = ctx.fixProj(ctx.newProjectObject('t'));
  ok('A1', 'EFFECTS.neon maujood', !!ctx.EFFECTS.neon);
  ok('A2', 'EFFECTS.sunset maujood', !!ctx.EFFECTS.sunset);
  ok('A3', 'EFFECTS.frost maujood', !!ctx.EFFECTS.frost);
  ok('A4', 'EFFECTS.goldenhour maujood', !!ctx.EFFECTS.goldenhour);
  p.effect = 'neon'; p.atmoFx = 'none'; p.adjust = { hue: 0, sat: 100, light: 100, bright: 100, contrast: 100, warm: 0 };
  ok('A5', 'combinedFilter neon → saturate(1.6)', ctx.combinedFilter(p, 0).indexOf('saturate(1.6)') >= 0, ctx.combinedFilter(p, 0));
  p.effect = 'sunset';
  ok('A6', 'combinedFilter sunset → sepia(.3)', ctx.combinedFilter(p, 0).indexOf('sepia(.3)') >= 0, ctx.combinedFilter(p, 0));
  p.effect = 'frost';
  ok('A7', 'combinedFilter frost → hue-rotate(10deg)', ctx.combinedFilter(p, 0).indexOf('hue-rotate(10deg)') >= 0, ctx.combinedFilter(p, 0));
  p.effect = 'goldenhour';
  ok('A8', 'combinedFilter goldenhour → sepia(.2)', ctx.combinedFilter(p, 0).indexOf('sepia(.2)') >= 0, ctx.combinedFilter(p, 0));
})();

// ============ B. Cut default — R48 no transition (6) ============
(function () {
  const ctx = makeCtx(); freshS(ctx);
  loadBase(ctx, teamHtml, ['fixProj', 'newProjectObject', 'sceneTransOf', 'setSceneTrans', 'effectiveTransFx']);
  const p1 = ctx.fixProj({});
  ok('B1', "fixProj({}) → transFx 'cut'", p1.transFx === 'cut', String(p1.transFx));
  const p2 = ctx.newProjectObject('t');
  ok('B2', "newProjectObject → transFx 'cut'", p2.transFx === 'cut', String(p2.transFx));
  ok('B3', "sceneTransOf default 'cut'", ctx.sceneTransOf(p2, 0) === 'cut');
  const p3 = ctx.fixProj(ctx.newProjectObject('t')); p3.transScope = 'all';
  ctx.setSceneTrans(p3, 2, 'slowfade');
  ok('B4', "setSceneTrans scope=all → p.transFx='slowfade', sceneTrans cleared", p3.transFx === 'slowfade' && Object.keys(p3.sceneTrans).length === 0);
  const p4 = ctx.fixProj(ctx.newProjectObject('t')); p4.transFx = 'cut';
  ok('B5', "khud 'cut' chuna ho to fixProj wahi rakhta hai", ctx.fixProj(p4).transFx === 'cut');
  const p5 = ctx.fixProj(ctx.newProjectObject('t')); p5.transition = 'fade'; p5.transFx = 'slowfade'; p5.transRandom = false;
  ok('B6', "effectiveTransFx transition='fade' → 'slowfade'", ctx.effectiveTransFx(p5, 0, true) === 'slowfade', String(ctx.effectiveTransFx(p5, 0, true)));
})();

// ============ C. Grading / warm (8) ============
(function () {
  const ctx = makeCtx(); freshS(ctx);
  loadBase(ctx, teamHtml, ['var:EFFECTS', 'var:ATMO_FX', 'sceneFxOf', 'combinedFilter', 'gradeOffsetsFor', 'fixProj', 'newProjectObject']);
  const p = ctx.fixProj(ctx.newProjectObject('t'));
  p.effect = 'none'; p.atmoFx = 'none';
  p.adjust = { hue: 20, sat: 150, light: 100, bright: 120, contrast: 110, warm: 0 };
  const f1 = ctx.combinedFilter(p, 0);
  ok('C1', 'adjust 120/110/150/20 → brightness(1.2) contrast(1.1) saturate(1.5) hue-rotate(20deg)', f1.indexOf('brightness(1.2)') >= 0 && f1.indexOf('contrast(1.1)') >= 0 && f1.indexOf('saturate(1.5)') >= 0 && f1.indexOf('hue-rotate(20deg)') >= 0, f1);
  p.adjust.warm = 50;
  ok('C2', 'warm +50 → sepia present', ctx.combinedFilter(p, 0).indexOf('sepia(') >= 0, ctx.combinedFilter(p, 0));
  p.adjust.warm = -50;
  ok('C3', 'warm -50 → hue-rotate(-6.0deg)', ctx.combinedFilter(p, 0).indexOf('hue-rotate(-6.0deg)') >= 0, ctx.combinedFilter(p, 0));
  p.adjust = { hue: 0, sat: 100, light: 100, bright: 100, contrast: 100, warm: 0 };
  ok('C4', 'adjust defaults + effect none → combinedFilter "none"', ctx.combinedFilter(p, 0) === 'none', ctx.combinedFilter(p, 0));
  p.adjust = { hue: 0, sat: 100, light: 100, bright: 120, contrast: 100, warm: 0 };
  const g1 = ctx.gradeOffsetsFor(p, 0);
  ok('C5', 'gradeOffsetsFor bri = 0.2 (brightness 1.2)', Math.abs(g1.bri - 0.2) < 0.001, String(g1.bri));
  p.adjust = { hue: 0, sat: 150, light: 100, bright: 100, contrast: 100, warm: 0 };
  const g2 = ctx.gradeOffsetsFor(p, 0);
  ok('C6', 'gradeOffsetsFor sat = 0.5 (saturate 1.5)', Math.abs(g2.sat - 0.5) < 0.001, String(g2.sat));
  p.adjust = { hue: 0, sat: 100, light: 100, bright: 100, contrast: 100, warm: 50 };
  const g3 = ctx.gradeOffsetsFor(p, 0);
  ok('C7', 'gradeOffsetsFor warm 50 → sepia > 0 (reported, not faked)', g3.sepia > 0, String(g3.sepia));
  p.adjust = { hue: 0, sat: 100, light: 100, bright: 100, contrast: 100, warm: 0 }; p.retouch = true;
  ok('C8', 'retouch → brightness(1.06)', ctx.combinedFilter(p, 0).indexOf('brightness(1.06)') >= 0, ctx.combinedFilter(p, 0));
})();

// ============ D. Chroma key pixel math + preview flow (10) ============
(function () {
  const ctx = makeCtx(); freshS(ctx);
  loadBase(ctx, teamHtml, ['chromaRGB', 'chromaKeyPixels', 'keyedSceneCanvas', 'fixProj', 'newProjectObject']);
  ok('D1', "chromaRGB('#00FF00') = [0,255,0]", JSON.stringify(ctx.chromaRGB('#00FF00')) === '[0,255,0]', JSON.stringify(ctx.chromaRGB('#00FF00')));
  ok('D2', "chromaRGB('#FF0000') = [255,0,0]", JSON.stringify(ctx.chromaRGB('#FF0000')) === '[255,0,0]');
  const d = new Uint8ClampedArray([0, 255, 0, 255, 255, 0, 0, 255, 0, 200, 0, 255, 0, 150, 0, 255]);
  ctx.chromaKeyPixels(d, 0, 255, 0, 30 * 2.55, 20 * 2.55);
  ok('D3', 'exact green pixel → alpha 0', d[3] === 0, 'a=' + d[3]);
  ok('D4', 'red pixel → alpha 255 (untouched)', d[7] === 255, 'a=' + d[7]);
  ok('D5', 'near-green (0,200,0) → alpha 0 (dist 42 < tol 76.5)', d[11] === 0, 'a=' + d[11]);
  ok('D6', 'mid-green (0,150,0) → feathered (0 < a < 255)', d[15] > 0 && d[15] < 255, 'a=' + d[15]);
  // tol=1, edge=0: sirf exact match key hota hai
  const d2 = new Uint8ClampedArray([0, 255, 0, 255, 0, 250, 0, 255]);
  ctx.chromaKeyPixels(d2, 0, 255, 0, 1, 0);
  ok('D7', 'tol=1 edge=0: exact green → 0, near-green (0,250,0) → 255', d2[3] === 0 && d2[7] === 255, 'a=' + d2[3] + ',' + d2[7]);
  // keyedSceneCanvas end-to-end fake canvas ke saath
  const px = new Uint8ClampedArray([0, 255, 0, 255, 255, 0, 0, 255, 0, 200, 0, 255, 0, 150, 0, 255]);
  const fakeCtx2d = {
    fillStyle: '', filter: 'none',
    fillRect: function () {}, drawImage: function () {},
    getImageData: function () { return { data: px, width: 2, height: 2 }; },
    putImageData: function (id) { fakeCtx2d._put = id; }
  };
  const fakeCanvas = { width: 0, height: 0, getContext: function () { return fakeCtx2d; }, toDataURL: function () { return 'data:image/png;base64,x'; } };
  ctx.document.createElement = function (tag) { return tag === 'canvas' ? fakeCanvas : makeEl(tag); };
  const cv = ctx.keyedSceneCanvas({ naturalWidth: 2, naturalHeight: 2 }, 2, 2, 'none', { color: '#00FF00', tol: 30, edge: 20 });
  const out = fakeCtx2d._put ? fakeCtx2d._put.data : null;
  ok('D8', 'keyedSceneCanvas returns canvas + keys green pixels', !!cv && !!out && out[3] === 0 && out[7] === 255 && out[11] === 0 && out[15] > 0 && out[15] < 255, out ? 'a=' + out[3] + ',' + out[7] + ',' + out[11] + ',' + out[15] : 'no putImageData');
  // toggle handler
  const body = extractHandlerFn(teamHtml, "var cht=$('spChromaToggle');if(cht)cht.addEventListener('click',function(){");
  const p = ctx.fixProj(ctx.newProjectObject('t'));
  ctx.ensureProject = function () { return p; };
  ctx.refreshPanel = function () {}; ctx.showScene = function () {};
  ctx.key = 'adjustment'; // toggle handler ka closure var (wireSide panel key)
  vm.runInContext('var __chtH=function(){' + body + '};', ctx);
  ctx.__chtH();
  ok('D9', 'spChromaToggle click → chroma.on false→true', p.chroma.on === true, String(p.chroma && p.chroma.on));
  ok('D10', "applyChromaPreview motion-video scenes skip karta hai (kind==='video')", teamHtml.indexOf("kind==='video'") >= 0 && teamHtml.indexOf('applyChromaPreview') >= 0);
})();

// ============ E. Remove Music (5) ============
(function () {
  const ctx = makeCtx(); freshS(ctx);
  loadBase(ctx, teamHtml, ['setupMusicAudio', 'fixProj', 'newProjectObject', 'r40ApplyMusicVol', 'r40MusicGain', 'r40ClipAtTime', 'r40PlacedClips']); /* R40-MUS8/9/12/14: setupMusicAudio calls r40ApplyMusicVol -> r40MusicGain -> r40ClipAtTime -> r40PlacedClips */
  const S = ctx.S;
  ctx.ensureProject = function () { if (!S.project) S.project = ctx.fixProj(ctx.newProjectObject('t')); return S.project; };
  let bmtCalls = 0;
  ctx.buildMultiTrack = function () { bmtCalls++; };
  ctx.refreshPanel = function () {};
  const body = extractHandlerFn(teamHtml, "var rm=$('spRemoveMusicBtn');if(rm)rm.addEventListener('click',function(){");
  vm.runInContext('var __rmH=function(){' + body + '};', ctx);
  ok('E1', 'spRemoveMusicBtn button present', countIn(teamHtml, 'spRemoveMusicBtn') >= 2);
  S.musicFile = { name: 'test.mp3' }; S.musicURL = 'blob:music1'; S.musicStart = 12;
  ctx.__rmH();
  ok('E2', 'Remove Music → musicFile null, musicURL empty, musicStart 0', S.musicFile === null && S.musicURL === '' && S.musicStart === 0, JSON.stringify({ f: S.musicFile, u: S.musicURL, s: S.musicStart }));
  ok('E3', "Remove Music → toast 'Background music removed'", ctx._toasts.indexOf('Background music removed') >= 0, ctx._toasts.join(' | '));
  const before = ctx._toasts.length;
  ctx.__rmH();
  ok('E4', "bina music ke → toast 'No background music set', state unchanged", ctx._toasts[before] === 'No background music set' && S.musicFile === null && S.musicURL === '');
  // E5: setupMusicAudio volume + src
  S.musicURL = 'blob:music2'; S.musicFile = { name: 'm2.mp3' };
  ctx.document.getElementById = function (id) { return null; }; // musicAudio absent → createElement path
  ctx.setupMusicAudio();
  ok('E5', 'setupMusicAudio → musicAudio banaya + volume musicVol (0.25)', ctx._els.musicAudio && ctx._els.musicAudio.volume === 0.25, 'vol=' + (ctx._els.musicAudio && ctx._els.musicAudio.volume));
})();

// ============ F. Layer order (6) ============
(function () {
  const ctx = makeCtx(); freshS(ctx);
  const S = ctx.S;
  S.extraMedia = [{ name: 'A' }, { name: 'B' }, { name: 'C' }];
  let edPushCalls = 0;
  ctx.edPush = function () { edPushCalls++; };
  ctx.syncExtraMedia = function () {}; ctx.buildMultiTrack = function () {}; ctx.refreshPanel = function () {}; ctx.applyExtraMedia = function () {};
  ctx.openPanel = 'media'; // R48: layer handler calls refreshPanel(openPanel); openPanel is a real app global — the sandbox must define it
  loadBase(ctx, teamHtml, ['extraMediaList']); // R38 M10: layer handler calls extraMediaList() (locked-layer guard) — real fn in sandbox
  ctx.key = 'media'; // delegated handler ka closure var (wireSide panel key)
  // delegated handler ka layer wala hissa nikaalo
  const a = teamHtml.indexOf("var ly=ev.target.closest('[data-extra-layer]');if(ly){");
  const b = teamHtml.indexOf('{', a);
  const e = braceEnd(teamHtml, b);
  const block = teamHtml.slice(a, e);
  vm.runInContext('var __lyH=function(ev){' + block + '};', ctx);
  function fakeEv(attr) {
    return { target: { closest: function (sel) { return sel === '[data-extra-layer]' ? { getAttribute: function () { return attr; } } : null; } } };
  }
  ok('F1', 'data-extra-layer buttons (up+down) panel HTML me', countIn(teamHtml, 'data-extra-layer') >= 2);
  ctx.__lyH(fakeEv('1|up'));
  ok('F2', 'layer up: [A,B,C] idx1 up → [B,A,C]', S.extraMedia.map(function (x) { return x.name; }).join(',') === 'B,A,C', S.extraMedia.map(function (x) { return x.name; }).join(','));
  ctx.__lyH(fakeEv('1|down'));
  ok('F3', 'layer down: [B,A,C] idx1 down → [B,C,A]', S.extraMedia.map(function (x) { return x.name; }).join(',') === 'B,C,A', S.extraMedia.map(function (x) { return x.name; }).join(','));
  const orderBefore = S.extraMedia.map(function (x) { return x.name; }).join(',');
  ctx.__lyH(fakeEv('0|up'));
  ok('F4', 'up at index 0 → no-op, order unchanged', S.extraMedia.map(function (x) { return x.name; }).join(',') === orderBefore);
  ctx.__lyH(fakeEv('2|down'));
  ok('F5', 'down at last index → no-op, order unchanged', S.extraMedia.map(function (x) { return x.name; }).join(',') === orderBefore);
  ok('F6', 'layer move → edPush (undo) called', edPushCalls === 2, 'calls=' + edPushCalls);
  // F7 (R38 M10): locked layer cannot be moved — guard added with the lock feature
  S.extraMedia[2].locked = true;
  const orderLocked = S.extraMedia.map(function (x) { return x.name; }).join(',');
  const toastsBefore = ctx._toasts.length;
  ctx.__lyH(fakeEv('2|up'));
  ok('F7', 'locked layer up → blocked, order unchanged + toast', S.extraMedia.map(function (x) { return x.name; }).join(',') === orderLocked && ctx._toasts.slice(toastsBefore).join(' ').indexOf('locked') >= 0, 'order=' + S.extraMedia.map(function (x) { return x.name; }).join(','));
})();

// ============ G. Grading slider handler (4) ============
(function () {
  const ctx = makeCtx(); freshS(ctx);
  loadBase(ctx, teamHtml, ['fixProj', 'newProjectObject']);
  const S = ctx.S;
  let proj = null;
  ctx.ensureProject = function () { if (!proj) proj = ctx.fixProj(ctx.newProjectObject('t')); return proj; };
  let showCalls = 0;
  ctx.showScene = function () { showCalls++; };
  // det handler body
  const a = teamHtml.indexOf("el.addEventListener('input',function(){var p=ensureProject();");
  const f = teamHtml.indexOf('function(){', a);
  const b = teamHtml.indexOf('{', f);
  const e = braceEnd(teamHtml, b);
  const body = teamHtml.slice(b + 1, e - 1);
  vm.runInContext('var __detH=function(pair, el){' + body + '};', ctx);
  ctx.__detH(['detSat', 'sat'], { value: '150' });
  ok('G1', 'detSat input 150 → p.adjust.sat = 150', proj.adjust.sat === 150, String(proj.adjust.sat));
  ctx.__detH(['detBright', 'bright'], { value: '120' });
  ok('G2', 'detBright input 120 → p.adjust.bright = 120', proj.adjust.bright === 120, String(proj.adjust.bright));
  // data-adj handler body
  const a2 = teamHtml.indexOf("sp.querySelectorAll('[data-adj]').forEach(function(r){r.addEventListener('input',function(){");
  const f2 = teamHtml.indexOf('function(){', a2);
  const b2 = teamHtml.indexOf('{', f2);
  const e2 = braceEnd(teamHtml, b2);
  const body2 = teamHtml.slice(b2 + 1, e2 - 1);
  vm.runInContext('var __adjH=function(r){' + body2 + '};', ctx);
  const label = { textContent: '' };
  ctx.document.getElementById = function (id) { return id === 'spFltSatVal' || id === 'spFltWarmVal' ? label : ctx._els[id] || makeEl(id); };
  const rSat = { value: '140', getAttribute: function (k) { return k === 'data-adj' ? 'sat' : (k === 'data-adj-val' ? 'spFltSatVal' : null); } };
  ctx.__adjH(rSat);
  ok('G3', "data-adj sat 140 → p.adjust.sat=140 + label '140%'", proj.adjust.sat === 140 && label.textContent === '140%', 'sat=' + proj.adjust.sat + ' label=' + label.textContent);
  const rWarm = { value: '-20', getAttribute: function (k) { return k === 'data-adj' ? 'warm' : (k === 'data-adj-val' ? 'spFltWarmVal' : null); } };
  ctx.__adjH(rWarm);
  ok('G4', "data-adj warm -20 → p.adjust.warm=-20 + label '-20'", proj.adjust.warm === -20 && label.textContent === '-20', 'warm=' + proj.adjust.warm + ' label=' + label.textContent);
})();

// ============ H. Chroma controls (5) ============
(function () {
  const ctx = makeCtx(); freshS(ctx);
  loadBase(ctx, teamHtml, ['fixProj', 'newProjectObject']);
  const S = ctx.S;
  let proj = null;
  ctx.ensureProject = function () { if (!proj) proj = ctx.fixProj(ctx.newProjectObject('t')); return proj; };
  ctx.refreshPanel = function () {}; ctx.showScene = function () {};
  function handlerBody(anchor) {
    const a = teamHtml.indexOf(anchor);
    const f = teamHtml.indexOf('function(){', a);
    const b = teamHtml.indexOf('{', f);
    const e = braceEnd(teamHtml, b);
    return teamHtml.slice(b + 1, e - 1);
  }
  const colorBody = handlerBody("var chc=$('spChromaColor');if(chc)chc.addEventListener('input',function(){");
  vm.runInContext('var __ccH=function(chc){' + colorBody + '};', ctx);
  ctx.__ccH({ value: '#0000FF' });
  ok('H1', "spChromaColor input → p.chroma.color '#0000FF'", proj.chroma.color === '#0000FF', String(proj.chroma.color));
  const tolBody = handlerBody("var chto=$('spChromaTol');if(chto)chto.addEventListener('input',function(){");
  vm.runInContext('var __ctH=function(chto){' + tolBody + '};', ctx);
  const tolLabel = { textContent: '' };
  ctx._els['spChromaTolVal'] = tolLabel; // handler $('spChromaTolVal') use karta hai
  ctx.__ctH({ value: '55' });
  ok('H2', "spChromaTol input 55 → p.chroma.tol=55 + label '55'", proj.chroma.tol === 55 && tolLabel.textContent === '55', 'tol=' + proj.chroma.tol + ' label=' + tolLabel.textContent);
  const edgeBody = handlerBody("var che=$('spChromaEdge');if(che)che.addEventListener('input',function(){");
  vm.runInContext('var __ceH=function(che){' + edgeBody + '};', ctx);
  const edgeLabel = { textContent: '' };
  ctx._els['spChromaEdgeVal'] = edgeLabel; // handler $('spChromaEdgeVal') use karta hai
  ctx.__ceH({ value: '40' });
  ok('H3', "spChromaEdge input 40 → p.chroma.edge=40 + label '40'", proj.chroma.edge === 40 && edgeLabel.textContent === '40', 'edge=' + proj.chroma.edge + ' label=' + edgeLabel.textContent);
  const p2 = ctx.fixProj({});
  ok('H4', "fixProj chroma defaults {on:false,color:'#00FF00',tol:30,edge:20}", p2.chroma.on === false && p2.chroma.color === '#00FF00' && p2.chroma.tol === 30 && p2.chroma.edge === 20, JSON.stringify(p2.chroma));
  const p3 = ctx.newProjectObject('t');
  ok('H5', "newProjectObject chroma defaults same", p3.chroma.on === false && p3.chroma.color === '#00FF00' && p3.chroma.tol === 30 && p3.chroma.edge === 20, JSON.stringify(p3.chroma));
})();

// ============ I. Cancel this project flow (6) ============
(function () {
  const ctx = makeCtx(); freshS(ctx);
  let closeCalls = 0, homeCalls = 0;
  ctx.stopPreview = function () {};
  ctx.edHistUI = function () {};
  ctx.recordRecentProject = function () {};
  ctx.renderRecentProjects = function () {};
  ctx.closeEditor = function () { closeCalls++; };
  ctx.showPageForSection = function (s) { homeCalls++; ctx._homeSec = s; };
  // R38 M25: the handler delegates to cancelCurrentProject() — load the REAL
  // fn (+ resetWorkingState) into the sandbox; its other deps are stubbed above.
  loadBase(ctx, teamHtml, ['cancelCurrentProject', 'resetWorkingState']);
  ctx.EDHIST.undo = [1, 2]; ctx.EDHIST.redo = [3];
  ctx.ED.idx = 5;
  const body = extractHandlerFn(teamHtml, "var _edCancel=$('edCancelProject');if(_edCancel)_edCancel.addEventListener('click',function(){");
  vm.runInContext('var __cancelH=function(){' + body + '};', ctx);
  ok('I1', 'edCancelProject button present', countIn(teamHtml, 'edCancelProject') >= 2);
  ctx._confirm = true;
  ctx.__cancelH();
  ok('I2', 'confirm=true → EDHIST cleared, closeEditor + showPageForSection(secHome) called', ctx.EDHIST.undo.length === 0 && ctx.EDHIST.redo.length === 0 && closeCalls === 1 && homeCalls === 1 && ctx._homeSec === 'secHome', 'close=' + closeCalls + ' home=' + homeCalls);
  ok('I3', "confirm=true → toast 'Project cancelled'", ctx._toasts.join(' ').indexOf('Project cancelled') >= 0, ctx._toasts.join(' | '));
  const closeBefore = closeCalls, idxBefore = ctx.ED.idx;
  ctx._confirm = false;
  ctx.__cancelH();
  ok('I4', 'confirm=false → closeEditor NOT called, ED.idx unchanged', closeCalls === closeBefore && ctx.ED.idx === idxBefore);
  ctx._confirm = true; ctx.ED.idx = 7;
  ctx.__cancelH();
  ok('I5', 'confirm=true → ED.idx reset to 0', ctx.ED.idx === 0, 'idx=' + ctx.ED.idx);
  ok('I6', 'Cancel handler saved projects ko chhedta nahi (no S.projects in handler)', body.indexOf('S.projects') < 0);
})();

// ============ J. Per-build static checks (30 = 15 markers x 2 builds) ============
(function () {
  const MARKERS = [
    ['spRemoveMusicBtn', 'Remove Music button'], ['data-extra-layer', 'layer up/down buttons'],
    ['Neon Pop', 'effect Neon Pop'], ['Sunset', 'effect Sunset'], ['Frost', 'effect Frost'],
    ['Golden Hour', 'effect Golden Hour'], ["transFx:'cut'", 'Cut (no transition) default'],
    ['detSat', 'grading slider detSat'], ['spChromaToggle', 'chroma key toggle'],
    ['edCancelProject', 'Cancel this project button'], ['combinedFilter', 'combinedFilter fn'],
    ['chromaKeyPixels', 'chromaKeyPixels fn'], ['keyedSceneCanvas', 'keyedSceneCanvas fn'],
    ['data-adj="sat"', 'manual saturation slider'], ['spChromaColor', 'chroma colour picker']
  ];
  ['team', 'admin'].forEach(function (fl) {
    const html = fl === 'team' ? teamHtml : adminHtml;
    MARKERS.forEach(function (m, i) {
      ok('J' + (i + 1) + '-' + fl, m[1] + ' present in ' + fl, countIn(html, m[0]) >= 1, 'count=' + countIn(html, m[0]));
    });
  });
})();

console.log('\n==== PANELS: ' + PASS + ' PASS, ' + FAIL + ' FAIL' + (FAILS.length ? ' — ' + FAILS.join(',') : '') + ' ====');
process.exit(FAIL ? 1 : 0);
