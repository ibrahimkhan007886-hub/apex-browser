// RENDER-SPEED FIX 2026-11-27 — focused test for patch-render.js.
// R36 FULL FIX 2026-11-28 — patch-r36-fullfix.py (background render throttle):
// R56 2026-12-07: R36 checks now run on the LIVE text (the patch script can no longer
// apply — its anchor is gone because the fix is already in the live code). They verify
// the fix's presence, not the patch. Static markers (both builds) + G10 md5 (CapCut/timing untouched) + syntax +
// fastRenderCodec unit test + ffmpeg HW-probe behaviour + live Electron combined-loop test.
// Run: node test.js   (exit 0 = all pass)
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { execFileSync, spawnSync } = require('child_process');
const vm = require('vm');

const BUILDS = [
  '/home/hatch/workspace/your_files/apex-team-build',
  '/home/hatch/workspace/your_files/apex-admin-build',
];
const DIR = '/home/hatch/workspace/apex-agents/render-speed';
let pass = 0, fail = 0;
function check(label, ok, extra) {
  if (ok) { pass++; console.log('PASS', label, extra || ''); }
  else { fail++; console.log('FAIL', label, extra || ''); }
}
function md5(s) { return crypto.createHash('md5').update(s).digest('hex'); }
function grab(name, src) {
  const i = src.indexOf('function ' + name);
  if (i < 0) return '';
  let d = 0;
  for (let j = i; j < src.length; j++) {
    if (src[j] === '{') d++;
    else if (src[j] === '}') { d--; if (d === 0) return src.slice(i, j + 1); }
  }
  return src.slice(i);
}
function count(src, sub) { return src.split(sub).length - 1; }

// Pre-patch G10 snapshots (taken 2026-11-27 before patch-render.js ran)
const G10_INDEX = {
  buildWindows: 'a53569514a249df1cccf7a5400960916', // R56 2026-12-07: re-pinned to authorized R56 (live==R56, G10 wrapper GO; changed from V8 ab860c49… SOLELY by the authorized Ember bounds line). V8 was R51.
  placeImageFile: 'b67663f9c55a061b5b36643868050ab7',
  extendLastWindowToAudio: '1aa6189893f9d40c2e02d045496c7973',
  buildCapChunks: '2fbf06964df70d003a494a2872ed3144',
};
const G10_MAIN = { createCapCutDraft: 'e8774a8850d57973920cd23e5d0ab64b' };

for (const dir of BUILDS) {
  const idx = fs.readFileSync(path.join(dir, 'index.html'), 'utf8');
  const main = fs.readFileSync(path.join(dir, 'main.js'), 'utf8');
  const tag = path.basename(dir);
  // --- R1 FIX 2026-11-28: adaptive canvas (probe-driven raster mode), not unconditional CPU ---
  check(tag + ' R1 adaptive canvas ternary (GPU vs CPU by _encHw)', idx.includes("getContext('2d', _encHw?{desynchronized:true}:{desynchronized:true, willReadFrequently:true})"));
  check(tag + ' R1 willReadFrequently x7 (3 old: fast canvas + base cache + keyed; +4 R40 BG-remove bgrSegmentDataURL canvases, all getImageData/putImageData)', count(idx, 'willReadFrequently:true') === 7, 'count=' + count(idx, 'willReadFrequently:true'));
  check(tag + ' R1 realtime canvas unchanged', count(idx, "var ctx=canvas.getContext('2d',{desynchronized:true});") === 1);
  check(tag + ' R1 rc._cpuCanvas set in fast render', idx.includes('_cpuCanvas:!_encHw'));
  check(tag + ' R1 base cache follows rc._cpuCanvas', idx.includes("(rc&&rc._cpuCanvas)?_bc.getContext('2d',{willReadFrequently:true})"));
  check(tag + ' R1 keyed canvas cpu param', idx.includes('function keyedSceneCanvas(im,W,H,filter,ch,cpu)'));
  check(tag + ' R1 keyed call passes rc._cpuCanvas', idx.includes('project.chroma,rc&&rc._cpuCanvas)'));
  // --- R2: codec picker + HW probe + reporting ---
  check(tag + ' R2 fastRenderCodec present', idx.includes('function fastRenderCodec(h)'));
  check(tag + ' R2 old hardcoded codec gone', !idx.includes("var codec='avc1.42001f'"));
  check(tag + ' R2 1080p codec avc1.640028', idx.includes("'avc1.640028'"));
  check(tag + ' R2 1440p codec avc1.640032', idx.includes("'avc1.640032'"));
  check(tag + ' R2 HW probe prefer-hardware', idx.includes("hardwareAcceleration:'prefer-hardware'}); _encHw="));
  check(tag + ' R2 software toast', idx.includes('No GPU video encoder found on this PC'));
  check(tag + ' R2 encoder label in rdName', idx.includes("encoder: '+_encLabel+')"));
  check(tag + ' R2 encoder label in toast', idx.includes("encoder: '+_encLabel+')"));
  check(tag + ' R2 _encHwMode configure', idx.includes("hardwareAcceleration:_encHwMode, colorSpace:_cs"));
  check(tag + ' RENDER-SPEED count >= 10 (VID-M6)', count(idx, 'RENDER-SPEED') >= 10, 'count=' + count(idx, 'RENDER-SPEED'));
  // --- R3: main.js HW encoder fallback ---
  check(tag + ' R3 ffmpegHwEncoderUsable present', main.includes('function ffmpegHwEncoderUsable()'));
  check(tag + ' R3 nvenc fallback args', main.includes("h264_nvenc','-preset','p4','-cq','20'"));
  check(tag + ' R3 qsv fallback args', main.includes("h264_qsv','-preset','veryfast','-global_quality','20'"));
  check(tag + ' R3 amf fallback args', main.includes("h264_amf','-quality','speed','-rc','cqp'"));
  check(tag + ' R3 HW-fail retry to libx264', main.includes('GPU attempt failed — retry software'));
  check(tag + ' R3 stream-copy path unchanged', main.includes("'-c:v', 'copy', '-bsf:v', setts"));
  // --- R4 FIX 2026-11-28: fps gate (probe + rolling, bail to realtime) ---
  check(tag + ' R4 fastRenderShouldBail present', idx.includes('function fastRenderShouldBail('));
  check(tag + ' R4 probe warmup skip f=15', idx.includes('if(f===15){ _frProbeT0=performance.now(); }'));
  check(tag + ' R4 probe at f=90 (totalFrames>120)', idx.includes('if(f===90 && totalFrames>120)'));
  check(tag + ' R4 rolling check every 300', idx.includes('if(f>90 && f%300===0 && f<totalFrames-30)'));
  check(tag + ' R4 FAST-TOO-SLOW thrown x2', count(idx, "throw new Error('FAST-TOO-SLOW')") === 2);
  check(tag + ' R4 gate bail is not a failure (plain message)', idx.includes("if(e&&e.message==='FAST-TOO-SLOW'){ failBack('Fast Render is slower than normal render on this PC ('"));
  // --- G10: CapCut/timing untouched ---
  for (const [fn, want] of Object.entries(G10_INDEX)) {
    check(tag + ' G10 ' + fn + ' unchanged', md5(grab(fn, idx)) === want);
  }
  for (const [fn, want] of Object.entries(G10_MAIN)) {
    check(tag + ' G10 ' + fn + ' unchanged', md5(grab(fn, main)) === want);
  }
  // --- Syntax: node --check main.js + extracted inline scripts of index.html ---
  const tmpMain = '/tmp/render-test-main.js';
  fs.writeFileSync(tmpMain, main);
  try { execFileSync('node', ['--check', tmpMain], { stdio: 'pipe' }); check(tag + ' main.js syntax', true); }
  catch (e) { check(tag + ' main.js syntax', false, String(e.message).slice(0, 200)); }
  const scripts = [...idx.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m => m[1]).filter(s => s.trim().length > 100);
  let synOk = true, synErr = '';
  scripts.forEach((body, i) => {
    const f = '/tmp/render-test-inline-' + i + '.js';
    fs.writeFileSync(f, body);
    try { execFileSync('node', ['--check', f], { stdio: 'pipe' }); }
    catch (e) { synOk = false; synErr += 'block' + i + ': ' + String(e.stderr || e.message).slice(0, 160) + ' | '; }
  });
  check(tag + ' index.html inline scripts syntax (' + scripts.length + ' blocks)', synOk, synErr);
}

// --- fastRenderCodec unit test (extracted from patched index.html, run in node) ---
{
  const idx = fs.readFileSync(path.join(BUILDS[0], 'index.html'), 'utf8');
  const m = idx.match(/function fastRenderCodec\(h\)\{[^}]*\}/);
  check('fastRenderCodec extractable', !!m);
  if (m) {
    const sandbox = {};
    vm.createContext(sandbox);
    vm.runInContext(m[0], sandbox);
    const f = sandbox.fastRenderCodec;
    check('fastRenderCodec(720) = avc1.42001f', f(720) === 'avc1.42001f', f(720));
    check('fastRenderCodec(1080) = avc1.640028', f(1080) === 'avc1.640028', f(1080));
    check('fastRenderCodec(1440) = avc1.640032', f(1440) === 'avc1.640032', f(1440));
    check('fastRenderCodec(480) = avc1.42001f', f(480) === 'avc1.42001f', f(480));
  }
}

// --- fastRenderShouldBail unit test (extracted from patched index.html, run in node) ---
// 16-min video, 30fps: totalFrames=28800, totalSecs=960. Early probe threshold = fps*1.05 = 31.5.
{
  const idx = fs.readFileSync(path.join(BUILDS[0], 'index.html'), 'utf8');
  const m = idx.match(/function fastRenderShouldBail\(fpsMeasured, framesDone, totalFrames, totalSecs, projFps, isHidden\)\{[^}]*\}/);
  check('fastRenderShouldBail extractable', !!m);
  if (m) {
    const sandbox = {};
    vm.createContext(sandbox);
    vm.runInContext(m[0], sandbox);
    const f = sandbox.fastRenderShouldBail;
    check('gate: slow probe 20fps bails', f(20, 90, 28800, 960, 30) === true);
    check('gate: probe 31fps bails (below 31.5)', f(31, 90, 28800, 960, 30) === true);
    check('gate: probe 31.5fps does NOT bail (at threshold)', f(31.5, 90, 28800, 960, 30) === false);
    check('gate: probe 35fps does NOT bail', f(35, 90, 28800, 960, 30) === false);
    check('gate: probe 61fps (VM regime) does NOT bail', f(61, 90, 28800, 960, 30) === false);
    check('gate: rolling 10fps at 50% bails (1440s remaining > 1008s)', f(10, 14400, 28800, 960, 30) === true);
    check('gate: rolling 25fps at 50% does NOT bail (576s remaining)', f(25, 14400, 28800, 960, 30) === false);
    check('gate: rolling 5fps at 94% does NOT bail (360s remaining)', f(5, 27000, 28800, 960, 30) === false);
    check('gate: fps 0 never bails (no data)', f(0, 90, 28800, 960, 30) === false);
    check('gate: 24fps project, probe 15fps bails (threshold 25.2)', f(15, 90, 28800, 960, 24) === true);
    check('gate: 24fps project, probe 30fps does NOT bail', f(30, 90, 28800, 960, 24) === false);
    // R36: hidden never bails (backgrounded probe measures the throttle, not the PC)
    check('gate R36: hidden probe 20fps does NOT bail', f(20, 90, 28800, 960, 30, true) === false);
    check('gate R36: hidden rolling 10fps at 50% does NOT bail', f(10, 14400, 28800, 960, 30, true) === false);
    check('gate R36: visible probe 20fps still bails', f(20, 90, 28800, 960, 30, false) === true);
  }
}

// --- ffmpeg HW probe behaviour on this VM (no GPU): expect null ---
{
  const ffmpeg = '/usr/bin/ffmpeg';
  let usable = null;
  try {
    const list = execFileSync(ffmpeg, ['-hide_banner', '-encoders'], { encoding: 'utf8', timeout: 10000, stdio: ['ignore', 'pipe', 'ignore'] });
    const cands = [];
    if (/\bh264_nvenc\b/.test(list)) cands.push('nvenc');
    if (/\bh264_qsv\b/.test(list)) cands.push('qsv');
    if (/\bh264_amf\b/.test(list)) cands.push('amf');
    for (const c of cands) {
      const encName = c === 'nvenc' ? 'h264_nvenc' : c === 'qsv' ? 'h264_qsv' : 'h264_amf';
      const t = spawnSync(ffmpeg, ['-hide_banner', '-v', 'error', '-f', 'lavfi', '-i', 'nullsrc=s=128x72:d=0.1', '-frames:v', '1', '-c:v', encName, '-f', 'null', '-'], { timeout: 15000, stdio: 'ignore' });
      if (t && t.status === 0) { usable = c; break; }
    }
    check('ffmpeg HW probe returns null on GPU-less VM (candidates seen: ' + cands.join(',') + ')', usable === null, 'usable=' + usable);
  } catch (e) { check('ffmpeg HW probe runs without throw', false, String(e.message).slice(0, 120)); }
}

// --- Live Electron combined-loop test (patched shape): fps must beat realtime (30) ---
{
  try {
    const out = execFileSync('timeout', ['180', 'xvfb-run', '-a', '/home/hatch/workspace/your_files/apex-team-build/node_modules/electron/dist/electron', '--no-sandbox', '--disable-dev-shm-usage', path.join(DIR, 'bench-main4.js')], { encoding: 'utf8', timeout: 200000, cwd: DIR });
    const line = out.split('\n').find(l => l.includes('"test":"R4-combined-patched"'));
    const res = line ? JSON.parse(line.slice(line.indexOf('{'))) : null;
    check('live combined patched shape ran', !!res, line || out.slice(0, 200));
    if (res) {
      check('live combined fps > 30 (faster than realtime)', res.fps > 30, 'fps=' + res.fps + ' msPerFrame=' + res.msPerFrame + ' chunks=' + res.chunks + ' err=' + res.error);
      check('live combined produced 240 chunks, no encoder error', res.chunks === 240 && !res.error, 'chunks=' + res.chunks);
      check('live gate did NOT bail on healthy path', res.gateBailed === false && res.probeFps > 31.5, 'probeFps=' + res.probeFps + ' gateBailed=' + res.gateBailed);
    }
  } catch (e) {
    check('live combined patched shape ran', false, String(e.message).slice(0, 300) + ' | ' + String(e.stdout || '').slice(-300));
  }
}

// --- Live Electron slow-path test: fps gate MUST bail at the probe (bench5: 50ms/frame busy-wait
// stands in for the slow regime — SwiftShader 1080p photographic + Ken Burns, or a throttled window) ---
{
  try {
    const out = execFileSync('timeout', ['120', 'xvfb-run', '-a', '/home/hatch/workspace/your_files/apex-team-build/node_modules/electron/dist/electron', '--no-sandbox', '--disable-dev-shm-usage', path.join(DIR, 'bench-main5.js')], { encoding: 'utf8', timeout: 140000, cwd: DIR });
    const line = out.split('\n').find(l => l.includes('"test":"R5-gate-bailed"'));
    const res = line ? JSON.parse(line.slice(line.indexOf('{'))) : null;
    check('live slow path: gate bailed at probe', !!res, line || out.slice(0, 200));
    if (res) {
      check('live slow path: probe fps < 31.5 (below realtime)', res.probeFps < 31.5, 'probeFps=' + res.probeFps + ' frames=' + res.frames);
      check('live slow path: bailed early (frame 90, not 240)', res.frames === 90, 'frames=' + res.frames);
    }
  } catch (e) {
    check('live slow path: gate bailed at probe', false, String(e.message).slice(0, 300) + ' | ' + String(e.stdout || '').slice(-300));
  }
}

// --- R36 FULL FIX 2026-11-28: verified on the LIVE text, not via the patch script ---
// R56 2026-12-07: patch-r36-fullfix.py --print can no longer apply — its anchor
// ('if(el<total && job.active){requestAnimationFrame(draw)}') is gone because the R36
// fix is ALREADY in the live code (backgroundThrottling + powerSaveBlocker in main.js,
// apexYield + hidden-aware gate + setTimeout fallback in index.html), and R54 STEP 5/6
// later rewrote the realtime loop to setTimeout ALWAYS. The old --print check was an
// inverted/stale expectation: it failed exactly because the fix is present. These
// checks now assert the fix's presence directly on the live files (nothing written).
function liveText(file) {
  return fs.readFileSync(file, 'utf8');
}
for (const dir of BUILDS) {
  const tag = path.basename(dir);
  let idxP, mainP, preP;
  try {
    idxP = liveText(path.join(dir, 'index.html'));
    mainP = liveText(path.join(dir, 'main.js'));
    preP = liveText(path.join(dir, 'preload.js'));
    check(tag + ' R36 fix present in live files (3 files read)', true);
  } catch (e) {
    check(tag + ' R36 fix present in live files (3 files read)', false, String(e.message).slice(0, 200));
    continue;
  }
  // (a) backgroundThrottling:false in main.js createWindow webPreferences
  check(tag + ' R36 backgroundThrottling:false in main.js', mainP.includes('backgroundThrottling: false'));
  check(tag + ' R36 backgroundThrottling x1', count(mainP, 'backgroundThrottling: false') === 1);
  // (b) powerSaveBlocker in main process: import + per-render start/stop + IPC + before-quit
  check(tag + ' R36 powerSaveBlocker imported', /powerSaveBlocker[^}]*\} = require\('electron'\)/.test(mainP)); // R51 2026-11-30: import now also carries `session` (…, powerSaveBlocker, session } = …) — match semantically
  check(tag + ' R36 powerSaveBlocker.start prevent-app-suspension', mainP.includes("powerSaveBlocker.start('prevent-app-suspension')"));
  check(tag + ' R36 psb start/stop helpers present', mainP.includes('function apexRenderPsbStart()') && mainP.includes('function apexRenderPsbStop()'));
  check(tag + ' R36 psb IPC handlers', mainP.includes("ipcMain.handle('apex-render-psb-start'") && mainP.includes("ipcMain.handle('apex-render-psb-stop'"));
  check(tag + ' R36 psb released on before-quit', mainP.includes('apexRenderPsbStop(); } catch (e) {} });'));
  check(tag + ' R36 psb NOT app-lifetime (no start in createWindow)', !/function createWindow\(\) \{[^}]*powerSaveBlocker/.test(mainP));
  // (d) preload exposes the PSB calls
  check(tag + ' R36 preload renderPsbStart/Stop', preP.includes("renderPsbStart: () => ipcRenderer.invoke('apex-render-psb-start')") && preP.includes("renderPsbStop: () => ipcRenderer.invoke('apex-render-psb-stop')"));
  // (e) MessageChannel yield replaces both setTimeout(0) yields in the fast loop
  check(tag + ' R36 apexYield defined', idxP.includes('function apexYield()'));
  check(tag + ' R36 MessageChannel yield present', idxP.includes('new MessageChannel()'));
  check(tag + ' R36 fast loop yields via apexYield x4', count(idxP, 'await apexYield();') === 4, 'count=' + count(idxP, 'await apexYield();')); // R51 2026-11-30: was x2 in R36 — R50 added a 3rd yield site (_r50LastYield 100ms gate); R56 2026-12-07: 4th site added by R54 STEP 5/6 (_r54WriteTempBytes/_r54EvictPcm path) — verified in live code, not a regression
  check(tag + ' R36 setTimeout(r,0) gone from index.html', count(idxP, 'setTimeout(r,0)') === 0);
  // (f) fps gate background-aware: never bails while hidden, checkpoints reset instead
  check(tag + ' R36 gate takes isHidden + never bails hidden', idxP.includes('function fastRenderShouldBail(fpsMeasured, framesDone, totalFrames, totalSecs, projFps, isHidden)') && idxP.includes('if(isHidden) return false;'));
  check(tag + ' R36 probe resets while hidden (no bail)', idxP.includes('if(document.hidden){ _frProbeT0=performance.now();'));
  check(tag + ' R36 rolling resets while hidden (no bail)', idxP.includes('if(document.hidden){ _frWinT0=performance.now();'));
  check(tag + ' R36 FAST-TOO-SLOW still thrown x2 when visible', count(idxP, "throw new Error('FAST-TOO-SLOW')") === 2);
  // (g) realtime path: R54 STEP 5/6 rewrote the loop to setTimeout ALWAYS (rAF is throttled
  // to ~1 Hz in the hidden render window and document.hidden is FALSE there, so the old
  // hidden-branch never engaged) — R56 2026-12-07: the R36 hidden-fallback ternary is gone
  // by design; assert the current shape instead: setTimeout drives the loop, no rAF draw.
  check(tag + ' R36 realtime loop uses setTimeout (R54 always-timer)', idxP.includes('if(_r54Frame<totalFrames && job.active){ setTimeout(draw, 1000/fps); }'));
  check(tag + ' R36 realtime loop has no rAF draw fallback', count(idxP, 'requestAnimationFrame(draw)') === 0);
  // (h) PSB wired into both render paths: 2 starts, 3 stops
  check(tag + ' R36 psb start x2 (both render paths)', count(idxP, 'apexRenderPsb(true)') === 2, 'count=' + count(idxP, 'apexRenderPsb(true)'));
  check(tag + ' R36 psb stop x4 (realtime done/fail + fast done + fail path)', count(idxP, 'apexRenderPsb(false)') === 4, 'count=' + count(idxP, 'apexRenderPsb(false)')); // R51 2026-11-30: was x3 in R36 — a 4th release was added later on a render-fail path; patch script post-condition already re-pinned to 4
  // G10 on the LIVE text: the R36 fix must not have touched CapCut/timing code
  for (const [fn, want] of Object.entries(G10_INDEX)) {
    check(tag + ' R36 G10 ' + fn + ' unchanged in live text', md5(grab(fn, idxP)) === want);
  }
  for (const [fn, want] of Object.entries(G10_MAIN)) {
    check(tag + ' R36 G10 ' + fn + ' unchanged in live text', md5(grab(fn, mainP)) === want);
  }
  // Syntax of the LIVE texts (written to /tmp, never to the builds)
  const tmpMainP = '/tmp/r36-test-main.js';
  fs.writeFileSync(tmpMainP, mainP);
  try { execFileSync('node', ['--check', tmpMainP], { stdio: 'pipe' }); check(tag + ' R36 live main.js syntax', true); }
  catch (e) { check(tag + ' R36 live main.js syntax', false, String(e.message).slice(0, 200)); }
  const tmpPreP = '/tmp/r36-test-preload.js';
  fs.writeFileSync(tmpPreP, preP);
  try { execFileSync('node', ['--check', tmpPreP], { stdio: 'pipe' }); check(tag + ' R36 live preload.js syntax', true); }
  catch (e) { check(tag + ' R36 live preload.js syntax', false, String(e.message).slice(0, 200)); }
  const scriptsP = [...idxP.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m => m[1]).filter(s => s.trim().length > 100);
  let synOkP = true, synErrP = '';
  scriptsP.forEach((body, i) => {
    const f = '/tmp/r36-test-inline-' + i + '.js';
    fs.writeFileSync(f, body);
    try { execFileSync('node', ['--check', f], { stdio: 'pipe' }); }
    catch (e) { synOkP = false; synErrP += 'block' + i + ': ' + String(e.stderr || e.message).slice(0, 160) + ' | '; }
  });
  check(tag + ' R36 live index.html inline scripts syntax (' + scriptsP.length + ' blocks)', synOkP, synErrP);
}

// --- R36 vm tests on the LIVE text (Team build) ---
// R56 2026-12-07: was "IN-MEMORY patched text" via patch --print; the patch can no
// longer apply (fix already live, R54 rewrote the loop) — run on live text instead.
{
  const idxP = liveText(path.join(BUILDS[0], 'index.html'));
  // gate extracted from live text: hidden never bails, visible still bails
  const m = idxP.match(/function fastRenderShouldBail\(fpsMeasured, framesDone, totalFrames, totalSecs, projFps, isHidden\)\{[^}]*\}/);
  check('R36 live gate extractable (6 params)', !!m);
  if (m) {
    const sandbox = {};
    vm.createContext(sandbox);
    vm.runInContext(m[0], sandbox);
    const f = sandbox.fastRenderShouldBail;
    check('R36 live gate: hidden 5fps never bails', f(5, 90, 28800, 960, 30, true) === false);
    check('R36 live gate: hidden rolling 1fps never bails', f(1, 20000, 28800, 960, 30, true) === false);
    check('R36 live gate: visible 5fps bails', f(5, 90, 28800, 960, 30, false) === true);
    check('R36 live gate: 5-arg call unchanged (35fps no bail)', f(35, 90, 28800, 960, 30) === false);
  }
  // apexYield extracted from live text: resolves in ms via MessageChannel (not a
  // 1000ms-clamped setTimeout), and via the setTimeout fallback when no MessageChannel.
  // Runs in a child node process (test.js is sync CJS) — snippet via vm in the child.
  const yStart = idxP.indexOf('var _apexYieldCh=');
  const yFn = grab('apexYield', idxP);
  check('R36 apexYield helper extractable from live text', yStart >= 0 && !!yFn);
  if (yStart >= 0 && yFn) {
    const snippet = idxP.slice(yStart, idxP.indexOf('function apexYield(){', yStart)) + '\n' + yFn;
    fs.writeFileSync('/tmp/r36-yield-snippet.js', snippet);
    fs.writeFileSync('/tmp/r36-yield-run.js',
      "const vm=require('vm');const {MessageChannel}=require('worker_threads');const fs=require('fs');\n" +
      "const snippet=fs.readFileSync('/tmp/r36-yield-snippet.js','utf8');\n" +
      "(async()=>{const s1={MessageChannel,setTimeout,Promise,console};vm.createContext(s1);vm.runInContext(snippet,s1);\n" +
      "const t0=Date.now();await s1.apexYield();const mcMs=Date.now()-t0;\n" +
      "const s2={setTimeout,Promise,console};vm.createContext(s2);vm.runInContext(snippet,s2);\n" +
      "const t1=Date.now();await s2.apexYield();const fbMs=Date.now()-t1;\n" +
      "console.log(JSON.stringify({mcMs:mcMs,fbMs:fbMs}));process.exit(mcMs<500&&fbMs<500?0:1);})();\n");
    try {
      const out = execFileSync('node', ['/tmp/r36-yield-run.js'], { encoding: 'utf8', timeout: 15000 });
      const res = JSON.parse(out.trim().slice(out.trim().lastIndexOf('{')));
      check('R36 apexYield resolves fast via MessageChannel (<500ms)', res.mcMs < 500, 'mcMs=' + res.mcMs);
      check('R36 apexYield fallback resolves fast via setTimeout (<500ms)', res.fbMs < 500, 'fbMs=' + res.fbMs);
    } catch (e) {
      check('R36 apexYield resolves fast (child run)', false, String(e.message).slice(0, 200) + ' | ' + String(e.stdout || '').slice(-200));
    }
  }
}


console.log('\nRENDER-SPEED TEST: ' + pass + ' PASS, ' + fail + ' FAIL');
process.exit(fail ? 1 : 0);
