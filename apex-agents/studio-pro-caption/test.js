// APEX QA — Studio Pro FINAL FLOW functional tests (Mr Apex Studio Pro Agent)
// Rewritten 2026-11-26 for the FINAL FLOW (user 23:32 PST):
//  drag-drop audio+images -> editor AUTO-OPENS (debounced) ->
//  Captions tab -> "Generate Captions from Audio" (Groq transcribe, no script).
//  Script-paste box is GONE from Studio Pro (spStudioScript = 0).
// Real code (live source index.html se extract karke vm me chalaya) — behaviour test.
// Usage: node test.js [team-dir] [admin-dir] [electron-dir]
//   defaults: live source ~/workspace/your_files/apex-{team,admin}-build,
//             ~/workspace/your_files/apex-ai-media-electron
// Exit 0 = ALL PASS, 1 = koi FAIL (NO-GO).
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const TEAM = process.argv[2] || '/home/hatch/workspace/your_files/apex-team-build';
const ADMIN = process.argv[3] || '/home/hatch/workspace/your_files/apex-admin-build';
const ELEC = process.argv[4] || '/home/hatch/workspace/your_files/apex-ai-media-electron';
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
      const regexStart = !pc || '=(:,!&|?;{}[+-*%^~<>'.indexOf(pc) >= 0 ||
        ['return', 'typeof', 'case', 'delete', 'void', 'in', 'of', 'new', 'else', 'do'].indexOf(word) >= 0;
      // NOTE: ']' set se hata diya — ']' ke baad '/' hamesha DIVISION hota hai
      // (regex kabhi ']' ke baad start nahi hota); warna 'cd[i] / chans' jaisa
      // division regex samajh kar function ka closing brace kha jata hai.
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
  const start = (src.slice(Math.max(0, m - 6), m) === 'async ') ? m - 6 : m;
  const b = src.indexOf('{', m);
  const e = braceEnd(src, b);
  return e < 0 ? null : src.slice(start, e);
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

function makeEl(id) {
  const el = {
    id: id || '', value: '', textContent: '', innerHTML: '', src: '', volume: 1,
    style: {}, dataset: {}, _h: {}, _cls: {}, disabled: false,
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
    clientWidth: 960, scrollHeight: 40
  };
  return el;
}

const teamHtml = fs.readFileSync(path.join(TEAM, 'index.html'), 'utf8');
const adminHtml = fs.readFileSync(path.join(ADMIN, 'index.html'), 'utf8');
const elecHtml = fs.readFileSync(path.join(ELEC, 'index.html'), 'utf8');
const teamMain = fs.readFileSync(path.join(TEAM, 'main.js'), 'utf8');
const adminMain = fs.readFileSync(path.join(ADMIN, 'main.js'), 'utf8');

function wins5(empty) {
  return [
    { start: 0, end: 4, text: empty ? '' : 'The first sentence here now.' },
    { start: 4, end: 9, text: empty ? '' : 'The second sentence follows along.' },
    { start: 9, end: 14, text: empty ? '' : 'Third scene shows the market.' },
    { start: 14, end: 20, text: empty ? '' : 'Fourth scene explains the cycle.' },
    { start: 20, end: 25, text: empty ? '' : 'Fifth scene closes the story.' }
  ];
}
const SENT5 = [
  'The first sentence here now.',
  'The second sentence follows along.',
  'Third scene shows the market.',
  'Fourth scene explains the cycle.',
  'Fifth scene closes the story.'
];
const STARTS5 = [0, 4, 9, 14, 20];
function mockVerbose() {
  const segs = [], words = [];
  SENT5.forEach(function (s, i) {
    const ws = s.split(' ');
    const dur = (i + 1 < STARTS5.length ? STARTS5[i + 1] : 25) - STARTS5[i];
    const per = dur / ws.length;
    segs.push({ start: STARTS5[i], end: STARTS5[i] + dur, text: s });
    ws.forEach(function (w, j) {
      words.push({ word: w, start: STARTS5[i] + j * per, end: STARTS5[i] + (j + 1) * per });
    });
  });
  return { text: SENT5.join(' '), language: 'en', segments: segs, words: words };
}
function makeCtx() {
  const els = {};
  function $(id) { if (!els[id]) els[id] = makeEl(id); return els[id]; }
  const toasts = [];
  /* R56 QA fix 2026-12-07: spTranscribeAudioFile decodes first (R53) — the vm
     has no AudioContext, so stub one whose decodeAudioData resolves a fake
     25s mono 16 kHz buffer (matches SP.audioDur=25 in the A-section). */
  function FakeAC() {}
  FakeAC.prototype.decodeAudioData = function () {
    return Promise.resolve({
      duration: 25, length: 400000, sampleRate: 16000, numberOfChannels: 1,
      getChannelData: function () { return new Float32Array(400000); }
    });
  };
  const ctx = {
    console: console, setTimeout: setTimeout, clearTimeout: clearTimeout,
    JSON: JSON, Math: Math, Date: Date, Promise: Promise,
    Array: Array, Object: Object, String: String, Number: Number,
    parseInt: parseInt, parseFloat: parseFloat, isNaN: isNaN,
    FormData: FormData, Blob: Blob,
    window: { AudioContext: FakeAC, webkitAudioContext: FakeAC },
    document: {
      getElementById: function (id) { return $(id); },
      createElement: function (tag) { return makeEl(tag); },
      body: { appendChild: function () {} },
      querySelectorAll: function () { return []; },
      querySelector: function () { return null; }
    },
    toast: function (m) { toasts.push(m); },
    _toasts: toasts, _els: els, $: $,
    S: null, ED: { idx: 0, playing: false, _capPhrase: '', _tAbs: 0 },
    SP: null, _keys: ['gsk-test-key'], _openedSettings: false,
    getGroqKeys: function () { return ctx._keys; },
    openGroqSettings: function () { ctx._openedSettings = true; }
  };
  vm.createContext(ctx);
  return ctx;
}
function freshS(ctx, windows) {
  ctx.S = {
    windows: windows || [], images: [], extraMedia: [], myAudio: [],
    tracks: { v1: { eye: true, mute: false, lock: false }, a1: { eye: true, mute: false }, a2: { eye: true, mute: false }, t1: { eye: true, mute: false }, v2: { eye: true, mute: false } },
    capChunks: null, allWords: [], musicFile: null, musicURL: '', musicStart: 0,
    audioURL: '', audioDur: 25, audioFile: null, projSeq: 0, projects: [], project: null, tlZoom: 1,
    renderJobs: [], _rq: null
  };
  return ctx.S;
}
function fakeAudioFile() {
  const b = new Blob([new Uint8Array(64)], { type: 'audio/mpeg' });
  b.name = 'test-voiceover.mp3';
  return b;
}
function loadCaptionBase(ctx) {
  let code = '';
  ['var:CAP_PRESETS', 'var:FONT_STACKS', 'var:ASPECTS', 'parseSRT', 'parseTranscriptText',
   'applyScriptTextToWindows', 'buildCapChunks', 'capChunkAt', 'wordsInWindow',
   'captionPhraseAt', 'captionActiveWord', 'rqWindows', 'sceneDur', 'totalDur',
   'mtPct', 'fmt', 'esc', 'getCapPreset', 'capCaseOf', 'capCaseCss', 'capPosFor', 'updateCapXY', 'fitCaption',
   'setCaption', 'newProjectObject', 'fixProj', 'ensureProject', 'sceneList',
   'imgForPrompt', 'extraMediaList', 'updateT1CapColors', 'buildMultiTrack', 'loadCaptionSegs',
   'aspectOf', 'mtVisibleRange' /* R40-EC13: buildMultiTrack/updateT1CapColors call this for the visible window */,
   'mtCacheKey' /* R40-EC13: buildMultiTrack fingerprints state with this; without it the vm crashes */,
   'laneOrder' /* R41-P6: mtCacheKey + buildMultiTrack call laneOrder(); without it the vm crashes (ReferenceError at mtCacheKey) */,
   'clipSpeedOfWin', 'clipPitchOfWin', 'clipFlipOfWin' /* R40-EC1: buildMultiTrack renders clip speed/pitch/flip */,
   'clipTitleSuffix', 'laySel', 'layIsSel' /* R40-EC2/LAY6: buildMultiTrack clip titles + lane selection (pure) */,
   'buildWindows', 'splitClauses', 'normWord', 'commaSplitSentence', 'tStart', 'tEnd', 'closeSent', 'tc', 'splitNoPunctUnit', '_mgFlush' /* R40: loadCaptionSegs rebuilds windows via the real buildWindows (timecode mastery) + its helpers */
  ].forEach(function (n) {
    let src = null;
    if (n.indexOf('var:') === 0) src = extractVar(teamHtml, n.slice(4));
    else src = extractFn(teamHtml, n);
    if (!src) throw new Error('extract failed: ' + n);
    code += src + '\n';
  });
  code += 'function drawWaveform(){}\n';
  code += 'function updateMtPlayhead(tAbs){ if(globalThis.__ph) globalThis.__ph.push(tAbs); }\n';
  code += 'function renderWindows(){}\n';
  code += 'function buildTimeline(){ globalThis.__btCalls=(globalThis.__btCalls||0)+1; }\n';
  /* R40-EC2/EC13/LAY7 wiring/DOM helpers buildMultiTrack references but caption tests never execute
     (click handlers / volume / panel sync) — no-op stubs so the vm does not crash on the name lookup. */
  code += 'function layRenderBar(){}\n';
  code += 'function r40ApplyMusicVol(){}\n';
  code += 'function applyExtraMedia(){}\n';
  code += 'function selectClip(){}\n';
  code += 'function mtSeek(){}\n';
  code += 'function refreshPanel(){}\n';
  code += 'function edPush(){}\n';
  code += 'function syncExtraMedia(){}\n';
  code += 'function r40PlaceLibAt(){}\n';
  code += 'function placeMyAudio(){}\n';
  code += 'function scheduleTimelineBuild(){}\n';
  code += 'function layWireBar(){}\n';
  code += 'function layWireLanes(){}\n';
  vm.runInContext(code, ctx);
  ctx.__btCalls = 0; ctx.__ph = [];
}
function loadGenerateBase(ctx) {
  let code = '';
  ['groqTranscribeBlob', 'encodeWavChunk', 'spTranscribeAudioFile',
   'spApplyGeneratedCaptions', 'spGenerateCaptionsFromAudio', 'spMaybeAutoOpen',
   'trResumeKey', 'sharedTranscript' /* R56 QA fix 2026-12-07: R55 P2-M1 calls
   sharedTranscript() (+trResumeKey) at the top of spGenerateCaptionsFromAudio;
   without them the vm crashes (ReferenceError) — harness gap, NOT an app bug:
   both are plain function declarations in live index.html (Admin 3791/3806) */,
   'sendChunkSafe', 'guardTranscribe', 'checkTranscriptChunk',
   'normTranscriptText', 'scanAccentTruncationsInWords',
   'scanAccentTruncationsInText', 'splitAudioForTranscribe',
   'normWord', 'isTruncatedAccentWord' /* R56 QA fix 2026-12-07: R53
   decode-first transcribe flow — spTranscribeAudioFile now goes through
   sendChunkSafe -> guardTranscribe -> groqTranscribeBlob, with the
   splitAudioForTranscribe decode-fail fallback; without this closure the vm
   dies with "splitAudioForTranscribe is not defined" — harness gap, NOT an
   app bug (live Electron has AudioContext + all of these defined) */
  ].forEach(function (n) {
    const src = extractFn(teamHtml, n);
    if (!src) throw new Error('extract failed: ' + n);
    code += src + '\n';
  });
  /* TRANSCRIPT_STOP_WORDS / TRANSCRIPT_ACCENT_WORDS use 'var NAME = ...'
     (space before =) so extractVar's 'var NAME=' match misses them — loose
     extraction here (same braceEnd machinery). */
  ['TRANSCRIPT_STOP_WORDS', 'TRANSCRIPT_ACCENT_WORDS'].forEach(function (n) {
    const m = teamHtml.indexOf('var ' + n);
    if (m < 0) throw new Error('extract failed: ' + n);
    let b = -1;
    for (let i = m; i < teamHtml.length; i++) {
      if (teamHtml[i] === '{' || teamHtml[i] === '[') { b = i; break; }
      if (teamHtml[i] === ';') break;
    }
    const e = braceEnd(teamHtml, b);
    if (e < 0) throw new Error('extract failed: ' + n);
    code += teamHtml.slice(m, e) + ';\n';
  });
  vm.runInContext(code, ctx);
}
const sleep = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };

async function main() {
  // ============ A. Captions tab Generate (mock transcribe) — 10 ============
  {
    const ctx = makeCtx(); freshS(ctx, wins5(true));
    ctx.SP = { audio: fakeAudioFile(), images: [{ name: '0-00.png' }], audioDur: 25, capWords: null, capSegs: null, _autoBuilt: false, _autoTimer: null };
    ctx.S.audioFile = ctx.SP.audio;
    ctx.fetch = async function () {
      return { ok: true, status: 200, text: async function () { return JSON.stringify(mockVerbose()); } };
    };
    loadCaptionBase(ctx); loadGenerateBase(ctx);
    await ctx.spGenerateCaptionsFromAudio();
    ok('A1', 'Generate → SP.capWords set (>0 words)', (ctx.SP.capWords || []).length > 0, 'words=' + (ctx.SP.capWords || []).length);
    ok('A2', 'Generate → SP.capSegs = 5 segments', (ctx.SP.capSegs || []).length === 5, 'segs=' + (ctx.SP.capSegs || []).length);
    ok('A3', 'Generate → 5/5 windows me caption text', ctx.S.windows.every(function (w) { return String(w.text || '').trim(); }), JSON.stringify(ctx.S.windows.map(function (w) { return w.text; })));
    ok('A4', 'Generate → windows 5 → 5 (NO rebuild)', ctx.S.windows.length === 5);
    ok('A5', 'Generate → S.allWords set (real word times)', (ctx.S.allWords || []).length > 0 && typeof ctx.S.allWords[0].start === 'number', 'allWords=' + (ctx.S.allWords || []).length);
    ok('A6', 'Generate → capChunks > 0', (ctx.S.capChunks || []).length > 0, 'chunks=' + (ctx.S.capChunks || []).length);
    ctx.ED.idx = 0;
    ctx.setCaption(0, 0, 4);
    const cap = ctx._els['capOverlay'];
    ok('A7', 'Generate → preview overlay me real phrase', ctx.ED._capPhrase !== '__nocap__' && (cap.textContent.indexOf('first sentence') >= 0 || cap.innerHTML.indexOf('first sentence') >= 0), 'phrase=' + ctx.ED._capPhrase);
    ctx.S.project = ctx.fixProj(ctx.newProjectObject('t'));
    ctx.buildMultiTrack();
    const lanesHtml = ctx._els['mtLanes'] ? ctx._els['mtLanes'].innerHTML : '';
    ok('A8', 'Generate → T1 lane me caption clips (data-cap)', lanesHtml.indexOf('data-cap="0"') >= 0, lanesHtml.slice(0, 150));
    const ph2 = ctx.captionPhraseAt(2, 0, 5);
    ok('A9', 'Generate → captionPhraseAt(2,0) scene-3 words', ph2.indexOf('Third scene') >= 0, ph2);
    ok('A10', 'Generate → toast + status "Captions ready"', ctx._toasts.join(' ').indexOf('Captions ready') >= 0 && ctx._els['spCapGenStatus'].textContent.indexOf('Captions ready') >= 0, ctx._toasts.join(' | ') + ' || status=' + ctx._els['spCapGenStatus'].textContent);
  }

  // ============ B. Auto-open (spMaybeAutoOpen, real timers) — 5 ============
  {
    const ctx = makeCtx(); freshS(ctx, []);
    loadGenerateBase(ctx);
    ctx._built = 0;
    ctx.spBuildStudio = function () { ctx._built++; };
    ctx.SP = { audio: fakeAudioFile(), images: [{ name: '0-00.png' }], audioDur: 25, capWords: null, capSegs: null, _autoBuilt: false, _autoTimer: null };
    ctx.spMaybeAutoOpen();
    await sleep(1700);
    ok('B1', 'audio+images → 1.5s me editor auto-open (spBuildStudio 1x)', ctx._built === 1, 'built=' + ctx._built);
    ctx.spMaybeAutoOpen();
    await sleep(1700);
    ok('B2', 'dobara call → dobara build NAHI (_autoBuilt guard)', ctx._built === 1, 'built=' + ctx._built);
    const ctx2 = makeCtx(); freshS(ctx2, []);
    loadGenerateBase(ctx2);
    ctx2._built = 0;
    ctx2.spBuildStudio = function () { ctx2._built++; };
    ctx2.SP = { audio: fakeAudioFile(), images: [], audioDur: 25, capWords: null, capSegs: null, _autoBuilt: false, _autoTimer: null };
    ctx2.spMaybeAutoOpen();
    await sleep(1700);
    ok('B3', 'audio only (no images) → auto-open NAHI', ctx2._built === 0, 'built=' + ctx2._built);
    const ctx3 = makeCtx(); freshS(ctx3, []);
    loadGenerateBase(ctx3);
    ctx3._built = 0;
    ctx3.spBuildStudio = function () { ctx3._built++; };
    ctx3.SP = { audio: null, images: [{ name: '0-00.png' }], audioDur: 0, capWords: null, capSegs: null, _autoBuilt: false, _autoTimer: null };
    ctx3.spMaybeAutoOpen();
    await sleep(1700);
    ok('B4', 'images only (no audio) → auto-open NAHI', ctx3._built === 0, 'built=' + ctx3._built);
    const ctx4 = makeCtx(); freshS(ctx4, []);
    loadGenerateBase(ctx4);
    ctx4._built = 0;
    ctx4.spBuildStudio = function () { ctx4._built++; };
    ctx4.SP = { audio: fakeAudioFile(), images: [{ name: '0-00.png' }], audioDur: 25, capWords: null, capSegs: null, _autoBuilt: false, _autoTimer: null };
    ctx4.spMaybeAutoOpen();
    await sleep(500);
    ctx4.spMaybeAutoOpen(); // second drop within window — debounce reset, still 1 build
    await sleep(1700);
    ok('B5', 'debounce: do drops 0.5s apart → sirf 1 build', ctx4._built === 1, 'built=' + ctx4._built);
  }

  // ============ C. Generate errors — 4 ============
  {
    const ctx = makeCtx(); freshS(ctx, wins5(true));
    ctx.SP = { audio: null, images: [], audioDur: 0, capWords: null, capSegs: null, _autoBuilt: false, _autoTimer: null };
    ctx.S.audioFile = null;
    loadCaptionBase(ctx); loadGenerateBase(ctx);
    await ctx.spGenerateCaptionsFromAudio();
    ok('C1', 'no audio → "Upload voiceover audio first" toast, capWords null', ctx._toasts.join(' ').indexOf('Upload voiceover audio first') >= 0 && !ctx.SP.capWords, ctx._toasts.join(' | '));
    const ctx2 = makeCtx(); freshS(ctx2, wins5(true));
    ctx2.SP = { audio: fakeAudioFile(), images: [{ name: '0-00.png' }], audioDur: 25, capWords: null, capSegs: null, _autoBuilt: false, _autoTimer: null };
    ctx2.S.audioFile = ctx2.SP.audio;
    ctx2._keys = [];
    loadCaptionBase(ctx2); loadGenerateBase(ctx2);
    await ctx2.spGenerateCaptionsFromAudio();
    ok('C2', 'no Groq key → "Add your Groq key" toast + Settings khulti hai', ctx2._toasts.join(' ').indexOf('Add your Groq key') >= 0 && ctx2._openedSettings === true, ctx2._toasts.join(' | '));
    const ctx3 = makeCtx(); freshS(ctx3, wins5(true));
    ctx3.SP = { audio: fakeAudioFile(), images: [{ name: '0-00.png' }], audioDur: 25, capWords: null, capSegs: null, _autoBuilt: false, _autoTimer: null };
    ctx3.S.audioFile = ctx3.SP.audio;
    ctx3.fetch = async function () {
      return { ok: false, status: 429, text: async function () { return '{"error":{"message":"rate limit"}}'; } };
    };
    loadCaptionBase(ctx3); loadGenerateBase(ctx3);
    await ctx3.spGenerateCaptionsFromAudio();
    ok('C3', 'transcribe fail (429) → "Captions failed" toast + status me Captions tab hint', ctx3._toasts.join(' ').indexOf('Captions failed') >= 0 && ctx3._els['spCapGenStatus'].textContent.indexOf('Captions tab') >= 0, ctx3._toasts.join(' | ') + ' || status=' + ctx3._els['spCapGenStatus'].textContent);
    ok('C4', 'fail ke baad SP.capWords null rehta hai (khaali captions nahi)', !ctx3.SP.capWords, String(ctx3.SP.capWords));
  }

  // ============ D. Static — paste box GONE, Generate button, tab intact — 7 ============
  {
    ok('D1', 'spStudioScript = 0 (team+admin+electron)', countIn(teamHtml, 'spStudioScript') === 0 && countIn(adminHtml, 'spStudioScript') === 0 && countIn(elecHtml, 'spStudioScript') === 0, 'team=' + countIn(teamHtml, 'spStudioScript') + ' admin=' + countIn(adminHtml, 'spStudioScript') + ' elec=' + countIn(elecHtml, 'spStudioScript'));
    ok('D2', '"Generate Captions from Audio" ≥3 per build', countIn(teamHtml, 'Generate Captions from Audio') >= 3 && countIn(adminHtml, 'Generate Captions from Audio') >= 3 && countIn(elecHtml, 'Generate Captions from Audio') >= 3, 'team=' + countIn(teamHtml, 'Generate Captions from Audio'));
    ok('D3', 'spCapGenBtn Captions tab me (panel HTML + wiring)', countIn(teamHtml, 'spCapGenBtn') >= 2 && countIn(teamHtml, "id=\"spCapGenBtn\"") >= 1, 'count=' + countIn(teamHtml, 'spCapGenBtn'));
    ok('D4', 'editor Captions tab intact: spCapApply + spCapUpload + "Fill Captions from Script"', teamHtml.indexOf('spCapApply') >= 0 && teamHtml.indexOf('spCapUpload') >= 0 && teamHtml.indexOf('Fill Captions from Script') >= 0);
    ok('D5', 'applyScriptTextToWindows shared helper maujood (editor tab use karta hai)', teamHtml.indexOf('function applyScriptTextToWindows(') >= 0);
    ok('D6', 'spMaybeAutoOpen + spBuildStudio me _autoBuilt guard + manual spBuildBtn fallback', teamHtml.indexOf('function spMaybeAutoOpen(') >= 0 && teamHtml.indexOf('SP._autoBuilt=true') >= 0 && teamHtml.indexOf("id=\"spBuildBtn\"") >= 0);
    ok('D7', 'spSetAudio + spAddImageFiles dono se spMaybeAutoOpen call hota hai', countIn(teamHtml, 'spMaybeAutoOpen();') >= 2, 'calls=' + countIn(teamHtml, 'spMaybeAutoOpen();'));
  }

  // ============ E. Hints updated (no paste reference) — 4 ============
  {
    const ctx = makeCtx(); freshS(ctx, wins5(true));
    loadCaptionBase(ctx);
    ctx.S.project = ctx.fixProj(ctx.newProjectObject('t'));
    ctx.S.project.capOn = true; // R51-B 2026-11-30: fresh projects default capOn=false — the overlay hint is only reachable with captions ON
    ctx.buildMultiTrack();
    const lanesHtml = ctx._els['mtLanes'] ? ctx._els['mtLanes'].innerHTML : '';
    ok('E1', "T1 note: 'Generate Captions from Audio' + 'Captions tab'", lanesHtml.indexOf('Generate Captions from Audio') >= 0 && lanesHtml.indexOf('Captions tab') >= 0, lanesHtml.slice(0, 200));
    ok('E2', "T1 note me 'in Studio Pro' paste reference NAHI", lanesHtml.indexOf('in Studio Pro') < 0, lanesHtml.slice(0, 200));
    ctx.ED.idx = 0;
    ctx.setCaption(0, 0, 4);
    const cap = ctx._els['capOverlay'];
    ok('E3', "overlay hint: 'Generate Captions from Audio' + 'Captions tab'", cap.textContent.indexOf('Generate Captions from Audio') >= 0 && cap.textContent.indexOf('Captions tab') >= 0, cap.textContent);
    ok('E4', "hint ke baad ED._capPhrase === '__nocap__' (preview-only)", ctx.ED._capPhrase === '__nocap__', String(ctx.ED._capPhrase));
  }

  // ============ F. Editor Captions tab paste STILL works — 4 ============
  {
    const SCRIPT5 = [
      '#0-00 The first sentence here now.',
      '#0-04 The second sentence follows along.',
      '#0-09 Third scene shows the market.',
      '#0-14 Fourth scene explains the cycle.',
      '#0-20 Fifth scene closes the story.'
    ].join('\n');
    const ctx = makeCtx(); freshS(ctx, wins5(true));
    loadCaptionBase(ctx);
    ctx.ED.idx = 0;
    ctx.loadCaptionSegs(ctx.parseTranscriptText(SCRIPT5), 'script');
    ok('F1', 'Captions tab paste → fills 5/5 windows', ctx.S.windows.every(function (w) { return String(w.text || '').trim(); }), JSON.stringify(ctx.S.windows.map(function (w) { return w.text; })));
    ok('F2', 'windows 5 → 5 (paste se rebuild NAHI hota)', ctx.S.windows.length === 5);
    ctx.buildCapChunks();
    ok('F3', 'paste ke baad buildCapChunks → chunks > 0', (ctx.S.capChunks || []).length > 0, 'chunks=' + (ctx.S.capChunks || []).length);
    const ph4 = ctx.captionPhraseAt(4, 1, 5);
    ok('F4', 'captionPhraseAt(4,1s) → last scene phrase', ph4.indexOf('Fifth scene closes') === 0, ph4);
  }

  // ============ G. CapCut draft untouched — 2 ============
  {
    ok('G1', 'main.js audio clip:null fix maujood (team+admin)', teamMain.indexOf('volume, null)); // FIX 2026-11-26 (CapCut timeline layers missing)') >= 0 && adminMain.indexOf('volume, null)); // FIX 2026-11-26 (CapCut timeline layers missing)') >= 0);
    ok('G2', 'main.js duration/fps self-check maujood (team+admin)', teamMain.indexOf('content.duration === totalUs && content.fps') >= 0 && adminMain.indexOf('content.duration === totalUs && content.fps') >= 0);
  }

  console.log('\n==== STUDIO-PRO-FINAL-FLOW: ' + PASS + ' PASS, ' + FAIL + ' FAIL' + (FAILS.length ? ' — ' + FAILS.join(',') : '') + ' ====');
  process.exit(FAIL ? 1 : 0);
}
main().catch(function (e) { console.log('HARNESS CRASH: ' + (e && e.stack ? e.stack : e)); process.exit(1); });
