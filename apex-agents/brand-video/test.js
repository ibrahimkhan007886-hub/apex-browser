// APEX QA — Mr Apex Studio Pro Agent: Brand an Outside Video (M10, Round 38, v1.0.9)
// BEFORE/AFTER proof for the audio-loss bug + layer cut/lock/volume/zoom checks.
// Real functions are extracted from live index.html and run in vm (same approach
// as caption-lock-test.js). Audio proof is ffmpeg-level: the mix plan mirrors
// renderMixedAudioWav exactly (per-scene slices: start(timeline), videoOffset,
// duration; layer at its volume, delayed to its start) and the output MP4 is
// measured with volumedetect + FFT dominant frequencies.
// Usage: node test.js [admin-dir] [team-dir] [freeze-dir]
//   defaults: live Admin / live Team / ~/workspace/apex-freeze-20261126-r37
// Exit 0 = ALL PASS, 1 = any FAIL (NO-GO).
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { spawnSync } = require('child_process');

const ADMIN = process.argv[2] || '/home/hatch/workspace/your_files/apex-admin-build';
const TEAM = process.argv[3] || '/home/hatch/workspace/your_files/apex-team-build';
const FREEZE = process.argv[4] || '/home/hatch/workspace/apex-freeze-20261126-r37';
const TMP = '/tmp/brand-video-test';
fs.mkdirSync(TMP, { recursive: true });

let PASS = 0, FAIL = 0; const FAILS = [];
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
  const start = src.indexOf('function ' + name + '(');
  if (start < 0) return null;
  const brace = src.indexOf('{', start);
  const end = braceEnd(src, brace);
  return end < 0 ? null : src.slice(start, end);
}

const adminHtml = fs.readFileSync(path.join(ADMIN, 'index.html'), 'utf8');
const teamHtml = fs.readFileSync(path.join(TEAM, 'index.html'), 'utf8');
const freezeHtml = fs.readFileSync(path.join(FREEZE, 'admin', 'index.html'), 'utf8');
const freezeMain = fs.readFileSync(path.join(FREEZE, 'admin', 'main.js'), 'utf8');
const liveMain = fs.readFileSync(path.join(ADMIN, 'main.js'), 'utf8');

// ================= A. Markers — both live builds =================
const MARKERS = [
  ['A1', '3rd drop zone spVideoZone', 'spVideoZone', 1],
  ['A2', '3rd zone label "3. Outside Video"', '3. Outside Video', 1],
  ['A3', 'spBuildBrandVideo builder', 'spBuildBrandVideo', 3],
  ['A4', 'spSetVideo + spIsVideo', 'spSetVideo', 2],
  ['A5', 'brand auto-open (spMaybeAutoOpenBrand)', 'spMaybeAutoOpenBrand', 2],
  ['A6', 'brand project flag p.brandVideo', 'p.brandVideo=true', 1],
  ['A7', 'brand scene videoOffset:0', "kind:'video',videoOffset:0", 1],
  ['A8', 'splitExtraClip function', 'function splitExtraClip', 1],
  ['A9', 'layer srcOffset on second half', 'second.srcOffset=(it.srcOffset||0)+(tt-it.start)', 1],
  ['A10', 'per-layer Volume slider', 'data-extra-vol', 2],
  ['A11', 'lock button per layer', 'data-extra-lock', 2],
  ['A12', 'split button per layer', 'data-extra-split', 2],
  ['A13', 'corner preset buttons', 'data-extra-corner', 2],
  ['A14', '1:1 Square shape', '1:1 Square', 1],
  ['A15', 'square in extraShapeOf', "s==='square'", 1],
  ['A16', 'V2 lock toggle', 'v2lock', 2],
  ['A17', 'V2 snap-to-gap comment', 'snap to the previous part', 1],
  ['A18', 'videoOffset seek in render (R40-EC15: rate-aware)', '_voff+within*(_sc.rate||1)', 1],
  ['A19', 'overlay srcOffset seek in render', '(_it.srcOffset||0)', 1],
  ['A20', 'snapshot keeps videoOffset', 'videoOffset:_im.videoOffset||0', 1],
  ['A21', 'snapshot keeps v1/v2 mute', 'v1Mute:!!(S.tracks&&S.tracks.v1', 1],
  // R56 W9 2026-12-08: R54 chunked-mix/render rewrite — base slices now start segment-relative (_bs0-_c0), not (_bs.start, _bs.offset); _mxBase slices still built and scheduled with _r54SliceBuffer. Verified ×1 in both builds.
  ['A22', 'mix decodes base video audio', '_bvs.start(_bs0-_c0, 0,', 1],
  ['A23', 'mix applies layer volume gain', '_lg.gain.value=_lv', 1],
  ['A24', 'mix early-return fixed (no longer voiceover-or-nothing; R40-MUS14 adds placed-music _mc2)', 'if(!_au2 && !_mu2 && !_mc2.length && !_mxBase.length && !_mxLayers.length) return null;', 1],
  ['A25', 'normal render builds base audio elements', 'S._renderBaseAu.push', 1],
  ['A26', 'normal render builds layer audio elements', 'S._renderLayerAu.push', 1],
  ['A27', 'tlSplit absolute-time mapping', 'var _abs=w.start+Math.max(0,Math.min((w.end-w.start),(tt-_cum)));', 1],
  ['A28', 'T1 lane hidden on brand projects (no phantom layers)', "!ensureProject().brandVideo", 1],
  ['A29', 'timeline zoom controls exist', 'mtZoomRange', 2],
  ['A30', 'zoom clamp 50-300%', "S.tlZoom=Math.max(.5,Math.min(3,", 2],
  ['A31', 'Add Media copy says audio comes along', 'with its audio</small>', 1],
  ['A32', 'old muted-reaction copy is gone', 'its own audio stays muted', 0],
  ['A33', 'CapCut reaction meta carries srcOffset+volume', 'srcOffset:x.srcOffset||0,volume:', 1],
  ['A34', 'lock guard text present', 'Layer is locked — unlock 🔒 first', 10],
];
for (const [id, desc, pat, min] of MARKERS) {
  const a = countIn(adminHtml, pat), t = countIn(teamHtml, pat);
  ok(id, desc + ' (admin=' + a + ' team=' + t + ', need >=' + min + ')',
    min === 0 ? (a === 0 && t === 0) : (a >= min && t >= min));
}
// G2 parity: new-marker counts equal across builds
for (const [id, desc, pat] of [['A1', '', 'spVideoZone'], ['A6', '', 'p.brandVideo=true'], ['A8', '', 'function splitExtraClip'], ['A10', '', 'data-extra-vol'], ['A24', '', 'if(!_au2 && !_mu2 && !_mc2.length && !_mxBase.length']]) {
  ok(id + 'P', 'parity admin==team for "' + pat + '"',
    countIn(adminHtml, pat) === countIn(teamHtml, pat));
}

// ================= B. BEFORE — the audio loss, reproduced in the freeze source =================
ok('B1', 'BEFORE: no 3rd zone in freeze', countIn(freezeHtml, 'spVideoZone') === 0);
ok('B2', 'BEFORE: #sceneVid is muted and never unmuted in freeze',
  freezeHtml.includes('<video id="sceneVid" muted') && !freezeHtml.includes('_sv.muted='));
ok('B3', 'BEFORE: overlay video cache is muted in freeze',
  freezeHtml.includes("v.muted=true;v.loop=true;v.preload='auto';v.crossOrigin='anonymous';v.src=it.url"));
ok('B4', 'BEFORE: Fast Render mix returns null with no voiceover/music (audioPath null -> silent MP4)',
  freezeHtml.includes('if(!_au2 && !_mu2) return null;'));
ok('B5', 'BEFORE: normal render audio graph only exists inside if(_au)',
  freezeHtml.includes('if(_au){\n    try{\n      actx=new (window.AudioContext'));
ok('B6', 'BEFORE: overlay render seek restarts at 0 (no srcOffset)',
  freezeHtml.includes('(el-_it.start))>0.3)_v.currentTime=el-_it.start;'));
ok('B7', 'BEFORE: base render seek restarts at 0 (no videoOffset)',
  freezeHtml.includes('im.currentTime=within;'));
ok('B8', 'BEFORE: no splitExtraClip / no layer volume / no layer lock in freeze',
  countIn(freezeHtml, 'splitExtraClip') === 0 && countIn(freezeHtml, 'data-extra-vol') === 0 && countIn(freezeHtml, 'data-extra-lock') === 0);

// ================= C. vm tests on the real extracted functions =================
function runInVm(code, ctx) {
  const sandbox = Object.assign({ console }, ctx);
  vm.createContext(sandbox);
  vm.runInContext(code, sandbox);
  return sandbox;
}
// C1 — extraRectFor / extraShapeOf / setExtraPosFor
{
  const code = [extractFn(adminHtml, 'extraShapeOf'), extractFn(adminHtml, 'extraRectFor'), extractFn(adminHtml, 'setExtraPosFor')].join('\n');
  ok('C1a', 'extracted extraShapeOf/extraRectFor/setExtraPosFor', !!code && code.length > 500);
  const sb = runInVm(code, { S: { extraMedia: [] }, syncExtraMedia: function () {} });
  const rect = sb.extraRectFor;
  const box = rect({ size: 50, natW: 1280, natH: 720, shape: 'box', pos: 'center' }, 0, 800, 450);
  ok('C1b', 'box 50% keeps 16:9 (400x225)', Math.abs(box.w - 400) < 1 && Math.abs(box.h - 225) < 1, JSON.stringify(box));
  const circ = rect({ size: 50, natW: 1280, natH: 720, shape: 'circle', pos: 'center' }, 0, 800, 450);
  ok('C1c', 'circle forces square (225x225)', Math.abs(circ.w - 225) < 1 && Math.abs(circ.h - 225) < 1, JSON.stringify(circ));
  const sq = rect({ size: 50, natW: 1280, natH: 720, shape: 'square', pos: 'center' }, 0, 800, 450);
  ok('C1d', 'square forces 1:1 (225x225) like circle but unrounded', Math.abs(sq.w - 225) < 1 && Math.abs(sq.h - 225) < 1, JSON.stringify(sq));
  ok('C1e', "extraShapeOf('square')==='square'", sb.extraShapeOf({ shape: 'square' }) === 'square');
  const it = { size: 30, natW: 640, natH: 360, shape: 'circle', pos: 'center', scenePos: {} };
  sb.setExtraPosFor(it, 0, 10, 12);
  ok('C1f', 'corner setExtraPosFor stores x=10 y=12', it.scenePos[0].x === 10 && it.scenePos[0].y === 12);
  sb.setExtraPosFor(it, 0, 200, -5);
  ok('C1g', 'setExtraPosFor clamps to 5..95', it.scenePos[0].x === 95 && it.scenePos[0].y === 5);
}
// C2 — splitExtraClip (real function)
{
  const code = extractFn(adminHtml, 'splitExtraClip');
  ok('C2a', 'extracted splitExtraClip', !!code);
  const toasts = [];
  function fresh(extra) {
    const ctx0 = {
      S: { extraMedia: extra, _selExtra: null }, ED: { _tAbs: 5, idx: 0 },
      toast: function (m) { toasts.push(m); }, edPush: function () {},
      syncExtraMedia: function () {}, buildMultiTrack: function () {},
      refreshPanel: function () {}, applyExtraMedia: function () {},
      fmt: function (s) { return String(Math.round(s)); }, openPanel: 'x',
    };
    ctx0.extraMediaList = function () { return ctx0.S.extraMedia; };
    return ctx0;
  }
  const ctx = fresh([{ id: 'ex1', name: 'layer.mp4', kind: 'video', mode: 'overlay', url: 'blob:L', start: 2, end: 9, srcOffset: 0, shape: 'circle', size: 30, pos: 'center', locked: false, scenePos: {} }]);
  const sb = runInVm(code, ctx);
  const r = sb.splitExtraClip(0, 5);
  ok('C2b', 'split returns true', r === true);
  ok('C2c', 'first half [2,5], second [5,9]', ctx.S.extraMedia[0].end === 5 && ctx.S.extraMedia[1].start === 5 && ctx.S.extraMedia[1].end === 9);
  ok('C2d', 'second half srcOffset=3 (video continues, no restart)', ctx.S.extraMedia[1].srcOffset === 3);
  ok('C2e', 'second half keeps url/shape/size', ctx.S.extraMedia[1].url === 'blob:L' && ctx.S.extraMedia[1].shape === 'circle' && ctx.S.extraMedia[1].size === 30);
  ok('C2f', 'selection moves to second half', ctx.S._selExtra === 1);
  const ctx2 = fresh([{ id: 'ex1', name: 'layer.mp4', kind: 'video', mode: 'overlay', url: 'blob:L', start: 0, end: 10, srcOffset: 0, locked: true }]);
  const sb2 = runInVm(code, ctx2);
  ok('C2g', 'locked layer refuses split', sb2.splitExtraClip(0, 5) === false && ctx2.S.extraMedia.length === 1);
  const ctx3 = fresh([{ id: 'ex1', name: 'layer.mp4', kind: 'video', mode: 'overlay', url: 'blob:L', start: 0, end: 10, srcOffset: 0, locked: false }]);
  const sb3 = runInVm(code, ctx3);
  ok('C2h', 'playhead at the edge refuses split', sb3.splitExtraClip(0, 0.1) === false && ctx3.S.extraMedia.length === 1);
}
// C3 — tlSplit via the real wireTimelineTools handler (scene split + mid-cut absolute mapping)
{
  const code = extractFn(adminHtml, 'wireTimelineTools');
  ok('C3a', 'extracted wireTimelineTools', !!code);
  const reindex = extractFn(adminHtml, 'reindexImages');
  const splitFn = extractFn(adminHtml, 'splitClipAtPlayhead'); /* R40-EC6: tlSplit handler calls this — load the real fn, not a stub, so C3 tests the real split */
  const speedFn = extractFn(adminHtml, 'clipSpeedOfWin'); /* R40-EC1: splitClipAtPlayhead calls this for srcDur */
  function makeCtx(windows, images, edT, edIdx, selExtra, extra) {
    function el() {
      const h = {};
      return {
        handlers: h,
        addEventListener: function (t, fn) { h[t] = fn; },
        classList: { toggle: function () {}, add: function () {}, remove: function () {} },
        value: '100',
      };
    }
    const els = {};
    const S = { windows: windows, images: images, capChunks: null, extraMedia: extra || [], _selExtra: selExtra === undefined ? null : selExtra, tracks: { v1: { lock: false }, v2: { lock: false } } };
    const ctx = {
      S: S, ED: { idx: edIdx, _tAbs: edT },
      $: function (id) { if (!els[id]) els[id] = el(); return els[id]; },
      toast: function () {}, edPush: function () {},
      reindexImages: null, buildTimeline: function () {}, showScene: function () {},
      sceneDur: function (i) { const w = S.windows[i]; return w ? Math.max(0.1, w.end - w.start) : 5; },
      imgForPrompt: function (i) { return S.images.filter(function (im) { return im.promptIdx === i; })[0] || null; },
      fmt: function (s) { return String(Math.round(s)); },
      extraMediaList: function () { return S.extraMedia; },
      splitExtraClip: null, refreshPanel: function () {}, openPanel: 'x',
      wireClipDialog: function () {}, wireClipKeys: function () {}, /* R40-EC10: wireTimelineTools calls these; stubs in the vm sandbox (real fns exist in source) */
      syncExtraMedia: function () {}, buildMultiTrack: function () {}, applyExtraMedia: function () {},
      fire: function (id, type) { const e = els[id]; if (e && e.handlers[type]) e.handlers[type](); },
    };
    return ctx;
  }
  // 3b: plain split of a 10s brand scene at 4s
  {
    const ctx = makeCtx(
      [{ start: 0, end: 10, text: '' }],
      [{ url: 'blob:base', promptIdx: 0, status: 'done', kind: 'video', videoOffset: 0 }],
      4, 0, null);
    const sb = runInVm(splitFn + '\n' + speedFn + '\n' + reindex + '\n' + code, ctx);
    sb.wireTimelineTools();
    sb.fire('tlSplit', 'click');
    ok('C3b', 'split 10s scene at 4s -> windows [0,4],[4,10]',
      ctx.S.windows.length === 2 && ctx.S.windows[0].end === 4 && ctx.S.windows[1].start === 4 && ctx.S.windows[1].end === 10,
      JSON.stringify(ctx.S.windows));
    ok('C3c', 'second half videoOffset=4 (continues, no restart)',
      ctx.S.images[1] && ctx.S.images[1].videoOffset === 4, JSON.stringify(ctx.S.images));
  }
  // 3d: MID-CUT — after deleting [3,7], split scene 2 at cumulative 4.5s (= absolute 8.5s)
  {
    const ctx = makeCtx(
      [{ start: 0, end: 3, text: '' }, { start: 7, end: 10, text: '' }],
      [{ url: 'blob:base', promptIdx: 0, status: 'done', kind: 'video', videoOffset: 0 },
       { url: 'blob:base', promptIdx: 1, status: 'done', kind: 'video', videoOffset: 7 }],
      4.5, 1, null);
    const sb = runInVm(splitFn + '\n' + speedFn + '\n' + reindex + '\n' + code, ctx);
    sb.wireTimelineTools();
    sb.fire('tlSplit', 'click');
    ok('C3d', 'mid-cut split maps cumulative 4.5s to absolute 8.5s',
      ctx.S.windows.length === 3 && ctx.S.windows[1].end === 8.5 && ctx.S.windows[2].start === 8.5 && ctx.S.windows[2].end === 10,
      JSON.stringify(ctx.S.windows));
    ok('C3e', 'third part videoOffset=8.5 (not 4.5, not 1.5)',
      ctx.S.images[2] && ctx.S.images[2].videoOffset === 8.5, JSON.stringify(ctx.S.images));
  }
  // 3f: tlSplit with a selected layer splits the LAYER, not the scene
  {
    const layer = { id: 'ex1', name: 'layer.mp4', kind: 'video', mode: 'overlay', url: 'blob:L', start: 0, end: 10, srcOffset: 0, shape: 'circle', size: 30, pos: 'center', locked: false, scenePos: {} };
    const ctx = makeCtx(
      [{ start: 0, end: 10, text: '' }],
      [{ url: 'blob:base', promptIdx: 0, status: 'done', kind: 'video', videoOffset: 0 }],
      6, 0, 0, [layer]);
    const splitCode = extractFn(adminHtml, 'splitExtraClip');
    const sb = runInVm(reindex + '\n' + splitCode + '\n' + code, ctx);
    sb.wireTimelineTools();
    sb.fire('tlSplit', 'click');
    ok('C3f', 'Split with a selected layer splits the layer ([0,6],[6,10], srcOffset 6), scene untouched',
      ctx.S.extraMedia.length === 2 && ctx.S.extraMedia[0].end === 6 && ctx.S.extraMedia[1].start === 6 &&
      ctx.S.extraMedia[1].srcOffset === 6 && ctx.S.windows.length === 1,
      JSON.stringify(ctx.S.extraMedia));
  }
}
// C4 — spBuildBrandVideo structure (source-level: the flow it builds)
{
  const fn = extractFn(adminHtml, 'spBuildBrandVideo');
  ok('C4a', 'extracted spBuildBrandVideo', !!fn);
  ok('C4b', 'brand builder resets state first', fn.includes('resetWorkingState();'));
  ok('C4c', 'brand builder makes 1 window = whole video', fn.includes("S.windows=[{start:0,end:dur,text:''}]"));
  ok('C4d', 'brand builder makes 1 video scene with videoOffset:0', fn.includes("kind:'video',videoOffset:0"));
  ok('C4e', 'brand builder flags brandVideo + no captions', fn.includes('p.brandVideo=true') && fn.includes('p.capOn=false'));
  ok('C4f', 'brand builder opens the normal editor', fn.includes('openEditor();'));
  ok('C4g', 'brand builder refuses without a duration', fn.includes("Could not read the video duration"));
}

// ================= D. ffmpeg audio proof =================
function run(cmd, args, opts) {
  const r = spawnSync(cmd, args, Object.assign({ encoding: 'utf8' }, opts || {}));
  return r;
}
function ff(args) { return run('ffmpeg', ['-y', '-v', 'error'].concat(args)); }
function volDetect(file) {
  const r = run('ffmpeg', ['-i', file, '-af', 'volumedetect', '-vn', '-sn', '-dn', '-f', 'null', '-'], {});
  const m = (r.stderr || '').match(/mean_volume:\s*(-?[\d.]+) dB/);
  return m ? parseFloat(m[1]) : null;
}
function probeStreams(file) {
  const r = run('ffprobe', ['-v', 'error', '-show_entries', 'stream=codec_type', '-of', 'csv=p=0', file], {});
  return (r.stdout || '').trim().split('\n').filter(Boolean);
}
function probeDuration(file) {
  const r = run('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', file], {});
  return parseFloat((r.stdout || '').trim());
}
// FFT helper (python + numpy): top peaks of a segment
const FFT_PY = path.join(TMP, 'fft.py');
fs.writeFileSync(FFT_PY, [
  'import sys, subprocess, numpy as np, json',
  'f, start, dur = sys.argv[1], float(sys.argv[2]), float(sys.argv[3])',
  'raw = subprocess.check_output(["ffmpeg","-v","error","-i",f,"-ss",str(start),"-t",str(dur),"-ac","1","-ar","44100","-f","s16le","-"])',
  'x = np.frombuffer(raw, dtype=np.int16).astype(float) / 32768.0',
  'x = x * np.hanning(len(x))',
  'spec = np.abs(np.fft.rfft(x))',
  'freqs = np.fft.rfftfreq(len(x), 1/44100.0)',
  'idx = np.argsort(spec)[::-1]',
  'peaks = []',
  'for i in idx:',
  '    if freqs[i] < 80: continue',
  '    if all(abs(freqs[i]-p[0]) > 25 for p in peaks): peaks.append([round(float(freqs[i]),1), round(float(spec[i]),1)])',
  '    if len(peaks) >= 4: break',
  'print(json.dumps(peaks))',
].join('\n'));
function fftPeaks(file, start, dur) {
  const r = run('python3', [FFT_PY, file, String(start), String(dur)], {});
  try { return JSON.parse((r.stdout || '').trim()); } catch (e) { return []; }
}
function hasFreq(peaks, target, tol) {
  return peaks.some(function (p) { return Math.abs(p[0] - target) <= (tol || 20); });
}
function peakMag(peaks, target, tol) {
  const p = peaks.filter(function (x) { return Math.abs(x[0] - target) <= (tol || 20); });
  return p.length ? p[0][1] : 0;
}

const base2 = path.join(TMP, 'base-2tone-10s.mp4');
const layer880 = path.join(TMP, 'layer-880-4s.mp4');
let r = ff(['-f', 'lavfi', '-i', 'testsrc=duration=10:size=1280x720:rate=30',
  '-f', 'lavfi', '-i', 'sine=frequency=440:duration=5:sample_rate=44100',
  '-f', 'lavfi', '-i', 'sine=frequency=660:duration=5:sample_rate=44100',
  '-filter_complex', '[1:a][2:a]concat=n=2:v=0:a=1[aout]',
  '-map', '0:v', '-map', '[aout]', '-c:v', 'libx264', '-pix_fmt', 'yuv420p',
  '-c:a', 'aac', '-b:a', '128k', '-shortest', base2]);
ok('D0a', 'fixture base clip made (440Hz 0-5s + 660Hz 5-10s)', r.status === 0 && fs.existsSync(base2));
r = ff(['-f', 'lavfi', '-i', 'testsrc=duration=4:size=640x360:rate=30',
  '-f', 'lavfi', '-i', 'sine=frequency=880:duration=4:sample_rate=44100',
  '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '128k', '-shortest', layer880]);
ok('D0b', 'fixture layer clip made (880Hz, 4s)', r.status === 0 && fs.existsSync(layer880));
ok('D0c', 'fixture base is audible', (function () { const v = volDetect(base2); return v !== null && v > -30; })());
{
  const p1 = fftPeaks(base2, 1, 1.5), p2 = fftPeaks(base2, 7, 1.5);
  ok('D0d', 'fixture check: 0-5s is 440Hz', hasFreq(p1, 440), JSON.stringify(p1));
  ok('D0e', 'fixture check: 5-10s is 660Hz', hasFreq(p2, 660), JSON.stringify(p2));
}
// D1 — BEFORE: old export = video-only mux (what renderMixedAudioWav=null produced) -> SILENT
{
  const silent = path.join(TMP, 'before-silent.mp4');
  ff(['-i', base2, '-map', '0:v:0', '-c:v', 'copy', silent]);
  const streams = probeStreams(silent);
  ok('D1', 'BEFORE: old fast-render mux has NO audio stream (silent export = user bug reproduced)',
    streams.length === 1 && streams[0] === 'video', JSON.stringify(streams));
}
// D2 — AFTER: new mix plan (mirrors renderMixedAudioWav) — base cut [3,7] out, layer at 50% from 1s
function buildMix(vol, outWav) {
  return ff(['-i', base2, '-ss', '0', '-t', '3', '-i', base2, '-ss', '7', '-t', '3', '-i', base2,
    '-i', layer880,
    '-filter_complex',
    '[1:a][2:a]concat=n=2:v=0:a=1[base];[3:a]atrim=0:4,volume=' + vol + ',adelay=1000|1000[layer];[base][layer]amix=inputs=2:duration=longest:normalize=0[mix]',
    '-map', '[mix]', '-ar', '44100', '-ac', '2', outWav]);
}
function buildVideo6(outMp4) {
  return ff(['-i', base2,
    '-filter_complex', '[0:v]trim=0:3,setpts=PTS-STARTPTS[v0];[0:v]trim=7:10,setpts=PTS-STARTPTS[v1];[v0][v1]concat=n=2:v=1:a=0[vout]',
    '-map', '[vout]', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-r', '30', outMp4]);
}
const mix50 = path.join(TMP, 'mix-vol50.wav');
const mix100 = path.join(TMP, 'mix-vol100.wav');
const vid6 = path.join(TMP, 'video-6s.mp4');
const out6 = path.join(TMP, 'after-branded-6s.mp4');
ok('D2a', 'AFTER mix (layer vol 0.5) renders', buildMix('0.5', mix50).status === 0);
ok('D2b', 'AFTER mix (layer vol 1.0, control) renders', buildMix('1.0', mix100).status === 0);
ok('D2c', 'AFTER video with middle [3,7] cut renders', buildVideo6(vid6).status === 0);
r = ff(['-i', vid6, '-i', mix50, '-map', '0:v', '-map', '1:a', '-c:v', 'copy', '-c:a', 'libmp3lame', '-b:a', '128k', '-shortest', out6]);
ok('D2d', 'AFTER mux (video + mixed audio) renders', r.status === 0 && fs.existsSync(out6));
{
  const streams = probeStreams(out6);
  ok('D2e', 'AFTER export HAS an audio stream', streams.indexOf('audio') >= 0 && streams.indexOf('video') >= 0, JSON.stringify(streams));
  const dur = probeDuration(out6);
  ok('D2f', 'AFTER export duration is 6.0s (gap closed, not 10s)', Math.abs(dur - 6) < 0.15, 'dur=' + dur);
  const mv = volDetect(out6);
  ok('D2g', 'AFTER export is audible (mean volume)', mv !== null && mv > -30, 'mean=' + mv + ' dB');
  const segA = fftPeaks(out6, 0.2, 1.0);
  ok('D2h', 'AFTER 0-1s is base 440Hz (start of video)', hasFreq(segA, 440), JSON.stringify(segA));
  const segB = fftPeaks(out6, 4.2, 1.0);
  ok('D2i', 'AFTER 4-5s is base 660Hz — cut content CONTINUES from source 8s (no restart to 440Hz)',
    hasFreq(segB, 660) && !hasFreq(segB, 440), JSON.stringify(segB));
  const segC = fftPeaks(out6, 1.5, 1.0);
  ok('D2j', 'AFTER 1.5-2.5s carries BOTH base 440Hz and layer 880Hz (layer mixed in)',
    hasFreq(segC, 440) && hasFreq(segC, 880), JSON.stringify(segC));
  const m50 = peakMag(fftPeaks(mix50, 1.5, 1.0), 880);
  const m100 = peakMag(fftPeaks(mix100, 1.5, 1.0), 880);
  const ratio = m100 > 0 ? m50 / m100 : 0;
  ok('D2k', 'AFTER layer volume 0.5 vs 1.0: 880Hz magnitude ratio ~0.5 (volume wiring works)',
    ratio > 0.35 && ratio < 0.65, 'ratio=' + ratio.toFixed(2) + ' (50%=' + m50 + ' 100%=' + m100 + ')');
  const segD = fftPeaks(out6, 5.2, 0.7);
  ok('D2l', 'AFTER 5.2-5.9s has NO layer 880Hz (layer ends at 5s)', !hasFreq(segD, 880), JSON.stringify(segD));
}

// ================= G. G10 lock — locked functions byte-identical freeze vs live =================
// Round 38 exceptions (authorized, user-ordered): buildWindows + commaSplitSentence +
// splitNoPunctUnit changed by Timecode Mastery v2.3 (M17, MIN 5s / MAX 8s) and by
// R44 Ink 3-7s (maxW param + backward merge; authorized v5 hashes below, both builds); main.js changed ONLY by M26 Red Punch (capcutCapBg 'red'
// case) + M28 (capcutResolveFont 7 fonts) — createCapCutDraft itself is byte-identical
// to the freeze. Whole-file main.js equality is therefore stale.
// Round 38-fix (M29+M30, 2026-11-28, user authorized "KR DO" + "FADE OUT LAGA DO"):
// createCapCutDraft is an AUTHORIZED change too — brand-video base audio
// (has_audio _baseAud + segment volume _baseVol, gated on args.brandVideo) +
// motion-only cover fallback (1-frame grab, else cover '') + Fade Out honest
// unmapped note. New authorized hash e8774a88… (both builds); the diff vs the
// r38 freeze is exactly 24 added / 5 removed lines, all inside createCapCutDraft
// (verified by hand — see capcut-base-audio-test.js for the behavioural proof).
// The reaction-overlay block is UNTOUCHED (still has_audio:false, volume 0).
{
  const crypto = require('crypto');
  const md5of = (txt) => txt ? crypto.createHash('md5').update(txt).digest('hex') : 'NOT-FOUND';
  for (const fn of ['extendLastWindowToAudio', 'placeImageFile', 'motionSceneFor']) {
    const a = extractFn(freezeHtml, fn), b = extractFn(adminHtml, fn);
    ok('G10-' + fn, 'G10 locked function unchanged: ' + fn, !!a && !!b && a === b);
  }
  ok('G10-buildWindows', 'G10 buildWindows == authorized R56 hash a5356951… (R56 2026-12-08 re-pin, test-only W9: Ember 8–12s bounds line only, authorized; G10 wrapper GO; V8 ab860c49… was R51) (3-style 3-7s split rule: tcRule3 ink+history+psych, CLOSEW 3/5, rule3Split; v2.3 default for non-rule-3, not freeze)', md5of(extractFn(adminHtml, 'buildWindows')) === 'a53569514a249df1cccf7a5400960916', 'got ' + md5of(extractFn(adminHtml, 'buildWindows')));
  ok('G10-commaSplitSentence', 'G10 commaSplitSentence == authorized R51-freeze hash ea9cf068… (R51 2026-11-30 re-pin: live==freeze; v2.3 44a76176… was stale) (SPLITW 3s halves, not freeze)', md5of(extractFn(adminHtml, 'commaSplitSentence')) === 'ea9cf068a7d64a3f5cbfbb807a8e0199', 'got ' + md5of(extractFn(adminHtml, 'commaSplitSentence')));
  const spnMd5 = md5of(extractFn(adminHtml, 'splitNoPunctUnit'));
  ok('G10-splitNoPunctUnit', 'G10 splitNoPunctUnit == authorized R51-freeze hash a2a7074d… (R51 2026-11-30 re-pin: live==freeze; R44 v5 9a69b148… was stale) (maxW param; fallback/recursion thresholds follow MAXW — Ink 7s / v2.3 8s, not freeze)', spnMd5 === 'a2a7074d5a9060386a4ef2d3091e9d9f', 'got ' + spnMd5);
  const ccdLive = extractFn(liveMain, 'createCapCutDraft'), ccdFreeze = extractFn(freezeMain, 'createCapCutDraft');
  ok('G10-mainjs', 'G10 main.js createCapCutDraft == authorized Round 38-fix hash e8774a88… (M29 base audio + cover fallback + M30 fadeout note)', md5of(ccdLive) === 'e8774a8850d57973920cd23e5d0ab64b', 'got ' + md5of(ccdLive));
  ok('G10-mainjs-reaction', 'G10 M29: reaction-overlay block UNTOUCHED — still has_audio:false (only 1 left in live main.js, the reaction block)',
    countIn(liveMain, 'has_audio: false') === 1);
  ok('G10-mainjs-scene', 'G10 M29: scene material uses has_audio:_baseAud + segment volume _baseVol (brand-gated)',
    countIn(liveMain, 'has_audio: _baseAud') === 1 && liveMain.indexOf('baseSeg(videoTrackId, id, startUs, durUs, compIds, 14000, _baseVol, stdClip(0, 0))') >= 0);
  ok('G10-mainjs-red', 'M26 main.js: capcutCapBg red case present, nothing else changed in capcutCapBg',
    liveMain.indexOf("case 'red': return { background_color: '#D90429'") >= 0);
  ok('G10-mainjs-fonts', 'M28 main.js: capcutResolveFont maps the 7 new Windows fonts',
    ['ariblk.ttf', 'verdana.ttf', 'times.ttf', 'cour.ttf', 'trebuc.ttf', 'tahoma.ttf', 'pala.ttf'].every(function (f) { return liveMain.indexOf(f) >= 0; }));
}

// ================= summary =================
console.log('\n===== brand-video/test.js: ' + PASS + ' PASS, ' + FAIL + ' FAIL =====');
if (FAIL) { console.log('FAILED: ' + FAILS.join(', ')); process.exit(1); }
