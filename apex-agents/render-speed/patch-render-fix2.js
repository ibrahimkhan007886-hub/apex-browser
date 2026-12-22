// RENDER-SPEED FIX 2026-11-28 (user order 2026-11-28 00:01 PST — "mujhe to render speed
// increase karna hai" + "ab kijiye aap").
// ADAPTIVE fix — safe in BOTH regimes, does NOT depend on the user's toast answers
// (GPU/software, resolution, minimised, Ken Burns — still unanswered).
//   (1) Probe-driven canvas: GPU encoder present -> GPU-backed canvas (R1 revert on that path);
//       software encoder -> CPU canvas (willReadFrequently kept). Base-cache + keyed canvases
//       follow the same raster mode (a GPU-backed cache drawn into a CPU canvas costs a full
//       GPU->CPU readback every frame — diagnosis 2026-11-27).
//   (2) FPS-gated fallback: measure the REAL end-to-end fps; bail to realtime render when the
//       fast loop would finish SLOWER than realtime (early probe frames 16-90 + rolling check
//       every 300 frames). Worst case = probe cost + realtime duration, never the 0.22x stall.
// R2 (codec picker) + R3 (stream-copy mux) UNTOUCHED. G10 CapCut/timing UNTOUCHED.
// Applies to index.html in BOTH live builds (Team + Admin), identically. Fail-closed:
// any anchor mismatch aborts with NO writes. Run: node patch-render-fix2.js
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const BUILDS = [
  '/home/hatch/workspace/your_files/apex-team-build',
  '/home/hatch/workspace/your_files/apex-admin-build',
];

function mustNotContain(src, anchor, label) {
  if (src.includes(anchor)) throw new Error('UNEXPECTED PRESENT (already patched?): ' + label);
  return src;
}
function replaceOnce(src, oldText, newText, label) {
  const i = src.indexOf(oldText);
  if (i < 0) throw new Error('ANCHOR MISSING: ' + label);
  if (src.indexOf(oldText, i + 1) >= 0) throw new Error('ANCHOR NOT UNIQUE: ' + label);
  return src.slice(0, i) + newText + src.slice(i + oldText.length);
}
function replaceSpan(src, startMarker, endMarker, replacement, label) {
  const a = src.indexOf(startMarker);
  if (a < 0) throw new Error('ANCHOR MISSING (span start): ' + label);
  const b = src.indexOf(endMarker, a);
  if (b < 0) throw new Error('ANCHOR MISSING (span end): ' + label);
  const end = b + endMarker.length;
  if (src.indexOf(startMarker, end) >= 0) throw new Error('ANCHOR NOT UNIQUE: ' + label);
  return src.slice(0, a) + replacement + src.slice(end);
}
function md5(s) { return crypto.createHash('md5').update(s).digest('hex'); }

function patchIndex(src, buildName) {
  mustNotContain(src, 'fastRenderShouldBail', buildName + ' already patched?');
  mustNotContain(src, 'FAST-TOO-SLOW', buildName + ' already patched?');
  mustNotContain(src, '_cpuCanvas', buildName + ' already patched?');

  // ---- A: keyedSceneCanvas gains a cpu flag (chroma-key canvas follows the raster mode) ----
  src = replaceOnce(src,
    "function keyedSceneCanvas(im,W,H,filter,ch){var cv=document.createElement('canvas');cv.width=W;cv.height=H;var c=cv.getContext('2d');if(!c)return null;",
    "function keyedSceneCanvas(im,W,H,filter,ch,cpu){var cv=document.createElement('canvas');cv.width=W;cv.height=H;var c=cpu?cv.getContext('2d',{willReadFrequently:true}):cv.getContext('2d');if(!c)return null;",
    buildName + ' keyedSceneCanvas cpu param');

  // ---- B: drawRenderFrame passes rc._cpuCanvas into the keyed canvas ----
  src = replaceOnce(src,
    "if(!_keyedCv){_keyedCv=keyedSceneCanvas(im,W,H,_sc.filter,project.chroma);",
    "if(!_keyedCv){_keyedCv=keyedSceneCanvas(im,W,H,_sc.filter,project.chroma,rc&&rc._cpuCanvas); /* RENDER-SPEED FIX 2026-11-28: keyed canvas follows the main canvas raster mode */",
    buildName + ' keyed canvas call');

  // ---- C: base-cache canvas follows rc._cpuCanvas ----
  src = replaceOnce(src,
    "_bc.width=W;_bc.height=H;var _bctx=_bc.getContext('2d');",
    "_bc.width=W;_bc.height=H;var _bctx=(rc&&rc._cpuCanvas)?_bc.getContext('2d',{willReadFrequently:true}):_bc.getContext('2d'); /* RENDER-SPEED FIX 2026-11-28: base cache uses the same raster mode as the main canvas — a GPU-backed cache drawn into a CPU canvas costs a full GPU->CPU readback every frame */",
    buildName + ' base cache canvas');

  // ---- D: fps-gate decision helper (pure, unit-tested) — next to fastRenderCodec ----
  src = replaceOnce(src,
    "  function fastRenderCodec(h){ if(h>=1440) return 'avc1.640032'; if(h>720) return 'avc1.640028'; return 'avc1.42001f'; }",
    "  /* RENDER-SPEED FIX 2026-11-28: fps-gate decision — pure function, unit-tested in render-speed/test.js.\n" +
    "     Returns true when the fast loop should bail to realtime render. Early probe (framesDone<=120):\n" +
    "     bail when the measured fps is below the project fps x 1.05 — the fast loop would finish slower\n" +
    "     than realtime, and bailing early costs only the probe window. Rolling check (later): bail when\n" +
    "     the REMAINING fast time at the measured fps exceeds a full realtime re-render (x 1.05 margin) —\n" +
    "     bailing late is only worth it when staying is clearly slower. fps<=0 never bails (no data). */\n" +
    "  function fastRenderShouldBail(fpsMeasured, framesDone, totalFrames, totalSecs, projFps){\n" +
    "    if(!fpsMeasured||fpsMeasured<=0) return false;\n" +
    "    if(framesDone<=120) return fpsMeasured<projFps*1.05;\n" +
    "    return (totalFrames-framesDone)/fpsMeasured>totalSecs*1.05;\n" +
    "  }\n" +
    "  function fastRenderCodec(h){ if(h>=1440) return 'avc1.640032'; if(h>720) return 'avc1.640028'; return 'avc1.42001f'; }",
    buildName + ' fastRenderShouldBail helper');

  // ---- E: fast-render rc carries _cpuCanvas (4-space indent = startFastRender, not startRender) ----
  src = replaceOnce(src,
    "    await preloadExtraMedia((snapF&&snapF.extraMedia)||S.extraMedia);\n    var capCache={};\n    var rc={scene:{},base:{},baseOrder:[]}; /* RENDER-SPEED: per-render cache (scene values + static base frames) */",
    "    await preloadExtraMedia((snapF&&snapF.extraMedia)||S.extraMedia);\n    var capCache={};\n    var rc={scene:{},base:{},baseOrder:[],_cpuCanvas:!_encHw}; /* RENDER-SPEED FIX 2026-11-28: base-cache + keyed canvases use the same raster mode as the main canvas (see adaptive canvas below) */",
    buildName + ' fast-render rc._cpuCanvas');

  // ---- F: adaptive canvas — replaces the unconditional R1 CPU canvas (old comment + line, span) ----
  src = replaceSpan(src,
    "/* RENDER-SPEED 2026-11-27: willReadFrequently forces a CPU-rasterised canvas",
    "var ctx=canvas.getContext('2d',{desynchronized:true, willReadFrequently:true});",
    "/* RENDER-SPEED FIX 2026-11-28 (adaptive canvas — replaces the unconditional R1 CPU canvas):\n" +
    "       the canvas raster mode follows the PROBED encoder (_encHw, probed above) instead of a guess.\n" +
    "       GPU encoder present -> GPU-backed canvas: drawImage/filter/Ken Burns run on hardware and\n" +
    "       VideoFrame is zero-copy into the HW encoder (the unconditional willReadFrequently of R1 made\n" +
    "       a real-GPU PC draw everything in software — ~6.7 fps on the user's 16-min video, the\n" +
    "       2026-11-27 regression). Software encoder -> CPU canvas (willReadFrequently): VideoFrame\n" +
    "       reads CPU pixels directly instead of a GPU->CPU readback + pipeline flush per frame (the\n" +
    "       SwiftShader regime, where R1 measured 10.5 -> 61 fps). */\n" +
    "    var ctx=canvas.getContext('2d', _encHw?{desynchronized:true}:{desynchronized:true, willReadFrequently:true});",
    buildName + ' adaptive canvas');

  // ---- G1: fps-gate state before the loop ----
  src = replaceOnce(src,
    "    var tEnc0=performance.now();\n    for(var f=0; f<totalFrames; f++){",
    "    /* RENDER-SPEED FIX 2026-11-28 (fps gate — regression-proof, toast-independent): measure the REAL\n" +
    "       end-to-end fps (draw + VideoFrame + encode + yields) and bail to realtime render when the fast\n" +
    "       loop would finish SLOWER than realtime. Probe: frames 16-90 (skip warmup — first base-cache\n" +
    "       build + encoder init); rolling check every 300 frames after that. Either bail throws\n" +
    "       FAST-TOO-SLOW, cleaned up by the catch below, which falls back to startRender — so the worst\n" +
    "       case is probe cost + realtime duration, never the 0.22x stall the user saw. The gate also\n" +
    "       covers regimes no probe can see: software-encoder bottleneck, background-window setTimeout\n" +
    "       clamping (~1000ms), Ken Burns-heavy scenes. */\n" +
    "    var _frSlowFps=0;\n" +
    "    var _frProbeT0=0, _frWinT0=performance.now(), _frWinF0=0;\n" +
    "    var tEnc0=performance.now();\n    for(var f=0; f<totalFrames; f++){",
    buildName + ' fps gate state');

  // ---- G2: probe + rolling checks inside the loop (after the encErr throw) ----
  src = replaceOnce(src,
    "      if(encErr) throw encErr;\n      if(f%_yieldEvery===0){",
    "      if(encErr) throw encErr;\n" +
    "      if(f===15){ _frProbeT0=performance.now(); }\n" +
    "      if(f===90 && totalFrames>120){\n" +
    "        var _frProbeFps=75/Math.max(0.001,(performance.now()-_frProbeT0)/1000);\n" +
    "        if(fastRenderShouldBail(_frProbeFps,90,totalFrames,total,fps)){ _frSlowFps=_frProbeFps; throw new Error('FAST-TOO-SLOW'); }\n" +
    "        _frWinT0=performance.now(); _frWinF0=90;\n" +
    "      }\n" +
    "      if(f>90 && f%300===0 && f<totalFrames-30){\n" +
    "        var _frWinFps=(f-_frWinF0)/Math.max(0.001,(performance.now()-_frWinT0)/1000);\n" +
    "        if(fastRenderShouldBail(_frWinFps,f,totalFrames,total,fps)){ _frSlowFps=_frWinFps; throw new Error('FAST-TOO-SLOW'); }\n" +
    "        _frWinT0=performance.now(); _frWinF0=f;\n" +
    "      }\n" +
    "      if(f%_yieldEvery===0){",
    buildName + ' fps gate checks');

  // ---- H: catch special-case — a gate bail is NOT a failure ----
  src = replaceOnce(src,
    "    S._rq=null; S.renderJob=null; updateExportQueueUI();\n    failBack('Fast Render fail — '+(e && e.message ? e.message : e));",
    "    S._rq=null; S.renderJob=null; updateExportQueueUI();\n" +
    "    /* RENDER-SPEED FIX 2026-11-28: an fps-gate bail is NOT a failure — the fast loop was measured\n" +
    "       slower than realtime, so fall back with a plain message (no 'fail' wording, no error toast). */\n" +
    "    if(e&&e.message==='FAST-TOO-SLOW'){ failBack('Fast Render is slower than normal render on this PC ('+Math.round(_frSlowFps)+' fps)'); }\n" +
    "    else failBack('Fast Render fail — '+(e && e.message ? e.message : e));",
    buildName + ' gate bail catch');

  return src;
}

const results = [];
for (const dir of BUILDS) {
  const idxPath = path.join(dir, 'index.html');
  const idx0 = fs.readFileSync(idxPath, 'utf8');
  const idx1 = patchIndex(idx0, dir);
  // Post-patch invariants:
  // - willReadFrequently:true exactly 3x (fast canvas ternary + base cache + keyed canvas)
  const wrfCount = (idx1.match(/willReadFrequently:true/g) || []).length;
  if (wrfCount !== 3) throw new Error(dir + ': willReadFrequently count = ' + wrfCount + ' (expected 3)');
  // - realtime canvas literal unchanged (exactly 1x, startRender only)
  const rtCount = (idx1.split("var ctx=canvas.getContext('2d',{desynchronized:true});").length - 1);
  if (rtCount !== 1) throw new Error(dir + ': realtime canvas literal count = ' + rtCount + ' (expected 1)');
  // - old hardcoded codec still gone; R2/R3 markers intact
  if (idx1.includes("var codec='avc1.42001f'")) throw new Error(dir + ': old hardcoded codec present');
  if (!idx1.includes('function fastRenderCodec(h)')) throw new Error(dir + ': fastRenderCodec missing');
  if (!idx1.includes("hardwareAcceleration:_encHwMode, colorSpace:_cs")) throw new Error(dir + ': _encHwMode configure missing');
  if (!idx1.includes('function fastRenderShouldBail')) throw new Error(dir + ': fastRenderShouldBail missing');
  if ((idx1.match(/FAST-TOO-SLOW/g) || []).length !== 4) throw new Error(dir + ': FAST-TOO-SLOW count != 4 (2 throws + 1 catch check + 1 gate comment)');
  results.push({ dir, idxMd5: md5(idx1) });
  fs.writeFileSync(idxPath, idx1);
  console.log('PATCHED', dir);
}
// Cross-build identity: patched regions must be byte-identical
const t1 = fs.readFileSync(path.join(BUILDS[0], 'index.html'), 'utf8');
const t2 = fs.readFileSync(path.join(BUILDS[1], 'index.html'), 'utf8');
function region(src, startMarker, endMarker) {
  const a = src.indexOf(startMarker);
  const b = src.indexOf(endMarker, a);
  return src.slice(a, b);
}
const checks = [
  ['adaptive canvas block', '/* RENDER-SPEED FIX 2026-11-28 (adaptive canvas', 'var enc=new VideoEncoder({'],
  ['fps gate helper', '/* RENDER-SPEED FIX 2026-11-28: fps-gate decision', 'function fastRenderCodec(h)'],
  ['fps gate state', '/* RENDER-SPEED FIX 2026-11-28 (fps gate', 'var tEnc0=performance.now();'],
  ['base cache canvas', 'var _bctx=(rc&&rc._cpuCanvas)', "if(_keyedCv){ctx.filter='none'"],
];
for (const [label, a, b] of checks) {
  const m1 = md5(region(t1, a, b)), m2 = md5(region(t2, a, b));
  if (m1 !== m2) throw new Error('CROSS-BUILD MISMATCH: ' + label);
  console.log('IDENTICAL', label, m1);
}
console.log('DONE', JSON.stringify(results));
