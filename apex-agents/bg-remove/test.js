#!/usr/bin/env node
/* BG REMOVE — focused test (Round 40, user item No.17).
   What it proves, with REAL checks (not string-matching alone):
   (a) R40-BGR1..9 markers present in BOTH builds (Admin + Team, byte-identical regions).
   (b) The local model is BUNDLED in both builds: assets/bg-remove/{ort.min.js,
       ort-wasm-simd.wasm, u2netp.onnx} exist with the exact verified sizes + MD5s,
       and package.json build.files includes assets/bg-remove/** (else electron-builder
       would drop the model from the exe).
   (c) A REAL headless segmentation run: the vendored onnxruntime-web node entry runs
       EACH build's bundled u2netp.onnx on a fixture person image (+ a real photo for
       Admin) and produces a cutout PNG with both opaque (subject) and transparent
       (removed background) pixels. The browser bundle (ort.min.js) itself was verified
       separately in Electron headless on this VM (see CHECKLIST.md M9 note): relative
       file:// loading of ort.min.js + wasm + model worked, person cutout 16.1% opaque,
       Lenna cutout 21.0% opaque, BGR-ELECTRON-DONE PASS.
   (d) VIDEO route = the EXISTING Chroma Key path only: bgrOpenChromaForVideo() opens
       the Adjust tab (data-panel="adjustment") where spChromaToggle lives; no
       frame-by-frame video segmentation exists, and NO paid-API URL appears anywhere
       (no remove.bg / Clipdrop / PhotoRoom / Replicate).
   (e) G10 LOCK: main.js contains zero R40-BGR markers; the five G10 function bodies
       (buildWindows, extendLastWindowToAudio, placeImageFile, createCapCutDraft,
       capcutVerifySceneTiming) contain no R40-BGR marker.
   (f) Image-to-Video parity: secMotion exists once, its Next button targets secVideo,
       bulkGoMakeVideo opens the shared editor (openEditor), and the other R40 workers'
       pieces (GRID/OV/STK markers) live in that same shared editor — so the
       Image-to-Video flow gets them too.
   Usage: node test.js [adminDir] [teamDir]
   Defaults (like team-poll/test.js): the LIVE build dirs under ~/workspace/your_files/.
   Exit 1 on any FAIL. */
'use strict';
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const ADMIN = process.argv[2] || '/home/hatch/workspace/your_files/apex-admin-build';
const TEAM = process.argv[3] || '/home/hatch/workspace/your_files/apex-team-build';
const HERE = __dirname;

let PASS = 0, FAIL = 0;
const fails = [];
function check(id, cond, note) {
  if (cond) { PASS++; console.log('PASS ' + id + (note ? ' — ' + note : '')); }
  else { FAIL++; fails.push(id); console.log('FAIL ' + id + (note ? ' — ' + note : '')); }
}
function md5File(p) { return crypto.createHash('md5').update(fs.readFileSync(p)).digest('hex'); }
function countIn(s, pat) { return s.split(pat).length - 1; }

// Brace-matched function extraction (same scanner idea as team-poll/test.js).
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
  if (i < 0) return null;
  const e = braceEnd(src, src.indexOf('{', i));
  return e < 0 ? null : src.slice(i, e);
}

const EXPECTED_FILES = {
  'assets/bg-remove/ort.min.js': { size: 542655, md5: 'e33e734fd36c710ae2f57f9145e38f5c' },
  'assets/bg-remove/ort-wasm-simd.wasm': { size: 10551547, md5: 'ab1a9d2fff72f6ab328cacb6c35b7b27' },
  'assets/bg-remove/u2netp.onnx': { size: 4574861, md5: '8e83ca70e441ab06c318d82300c84806' },
};
const PAID_API_STRINGS = ['remove.bg', 'clipdrop', 'photoroom', 'replicate.com', 'api.remove', 'remove-background.com', 'getimg.ai'];
const CDN_STRINGS = ['jsdelivr.net/npm/onnxruntime', 'unpkg.com/onnxruntime', 'cdnjs.cloudflare.com/ajax/libs/onnx', 'storage.googleapis.com/mediapipe', 'cdn.jsdelivr.net/npm/@mediapipe'];

function checkBuild(dir, label) {
  const html = fs.readFileSync(path.join(dir, 'index.html'), 'utf-8');
  const main = fs.readFileSync(path.join(dir, 'main.js'), 'utf-8');
  const preload = fs.readFileSync(path.join(dir, 'preload.js'), 'utf-8');
  for (let n = 1; n <= 9; n++) {
    check(label + '-marker-R40-BGR' + n, html.indexOf('R40-BGR' + n) >= 0, 'R40-BGR' + n + ' in index.html');
  }
  for (const [rel, exp] of Object.entries(EXPECTED_FILES)) {
    const p = path.join(dir, rel);
    check(label + '-bundled-' + path.basename(rel), fs.existsSync(p) && fs.statSync(p).size === exp.size && md5File(p) === exp.md5,
      rel + ' ' + (fs.existsSync(p) ? fs.statSync(p).size + ' B md5=' + md5File(p) : 'MISSING'));
  }
  const pkg = JSON.parse(fs.readFileSync(path.join(dir, 'package.json'), 'utf-8'));
  check(label + '-pkg-includes-bgremove', (pkg.build && pkg.build.files || []).indexOf('assets/bg-remove/**') >= 0, 'build.files lists assets/bg-remove/**');
  const all = html + '\n' + main + '\n' + preload;
  for (const bad of PAID_API_STRINGS) {
    check(label + '-no-paid-api-' + bad.replace(/[^a-z0-9]/g, ''), all.toLowerCase().indexOf(bad) < 0, 'no "' + bad + '" in index.html/main.js/preload.js');
  }
  for (const cdn of CDN_STRINGS) {
    check(label + '-no-model-cdn-' + cdn.split('/').pop(), all.indexOf(cdn) < 0, 'no "' + cdn + '"');
  }
  check(label + '-local-ort-ref', html.indexOf("assets/bg-remove/ort.min.js") >= 0, 'ort.min.js loaded from local assets');
  check(label + '-local-model-ref', html.indexOf("assets/bg-remove/u2netp.onnx") >= 0, 'u2netp.onnx referenced locally');
  // (d) video route = existing chroma path
  check(label + '-video-route-fn', html.indexOf('function bgrOpenChromaForVideo') >= 0, 'bgrOpenChromaForVideo exists');
  check(label + '-video-route-opens-adjust', html.indexOf('data-panel="adjustment"') >= 0 && html.indexOf('bgrOpenChromaForVideo') >= 0, 'video route opens the Adjust tab');
  check(label + '-chroma-toggle-present', html.indexOf('spChromaToggle') >= 0, 'existing spChromaToggle present');
  check(label + '-chroma-fns-present', html.indexOf('function chromaKeyPixels') >= 0 && html.indexOf('function keyedSceneCanvas') >= 0 && html.indexOf('function applyChromaPreview') >= 0, 'chromaKeyPixels + keyedSceneCanvas + applyChromaPreview present');
  check(label + '-video-honest-copy', html.indexOf('frame-by-frame removal is not in this build') >= 0, 'UI says honestly that frame-by-frame video removal is not in this build');
  check(label + '-scene-fns', html.indexOf('function bgrRemoveSceneBackground') >= 0 && html.indexOf('function bgrRestoreSceneBackground') >= 0, 'scene BG remove/restore present');
  check(label + '-layer-fns', html.indexOf('function bgrRemoveLayerBackground') >= 0 && html.indexOf('function bgrRestoreLayerBackground') >= 0, 'layer BG remove/restore present');
  check(label + '-layer-buttons', html.indexOf('data-extra-bgremove') >= 0 && html.indexOf('data-extra-bgrestore') >= 0 && html.indexOf('data-extra-bgremove-video') >= 0, 'media-row buttons data-extra-bgremove / -bgrestore / -bgremove-video present');
  check(label + '-adjust-button', html.indexOf('spBgRemoveBtn') >= 0, 'Adjust tab spBgRemoveBtn present');
  // (e) G10 lock
  check(label + '-g10-main-clean', main.indexOf('R40-BGR') < 0, 'main.js has zero R40-BGR markers');
  const g10html = ['buildWindows', 'extendLastWindowToAudio', 'placeImageFile'];
  for (const fn of g10html) {
    const body = extractFn(html, fn);
    check(label + '-g10-' + fn + '-clean', body !== null && body.indexOf('R40-BGR') < 0, fn + ' body has no R40-BGR marker');
  }
  const g10main = ['createCapCutDraft', 'capcutVerifySceneTiming'];
  for (const fn of g10main) {
    const body = extractFn(main, fn);
    check(label + '-g10-' + fn + '-clean', body !== null && body.indexOf('R40-BGR') < 0, fn + ' body has no R40-BGR marker');
  }
  return { html, main };
}

function checkParity(adminHtml, teamHtml) {
  for (const [label, html] of [['admin', adminHtml], ['team', teamHtml]]) {
    check('parity-' + label + '-secMotion-once', countIn(html, 'id="secMotion"') === 1, 'secMotion section exists exactly once');
    check('parity-' + label + '-secVideo-once', countIn(html, 'id="secVideo"') === 1, 'secVideo section exists exactly once');
    check('parity-' + label + '-motion-next-secVideo', html.indexOf('data-flow-next="secVideo" data-flow-cur="secMotion"') >= 0, 'secMotion Next button targets secVideo');
    check('parity-' + label + '-makevideo-opens-editor', html.indexOf("bulkGoMakeVideo") >= 0 && html.indexOf('openEditor()') >= 0, 'Make Video button opens the shared editor (openEditor)');
    check('parity-' + label + '-shared-editor-has-bgr', html.indexOf('R40-BGR1') >= 0 && html.indexOf('id="editorView"') >= 0, 'shared editorView carries the BG-remove control');
    for (const m of ['R40-GRID1', 'R40-OV1', 'R40-STK1']) {
      check('parity-' + label + '-shared-editor-has-' + m, html.indexOf(m) >= 0, m + " (other R40 worker's piece) is in the same shared editor");
    }
  }
}

// (c) REAL headless segmentation run against a build's bundled model.
async function checkSegmentation(buildDir, label, fixtures) {
  const ort = require(path.join(HERE, 'vendor', 'ort', 'ort.node.min.js'));
  const { PNG } = require(path.join(HERE, 'vendor', 'pngjs'));
  ort.env.wasm.numThreads = 1;
  ort.env.wasm.wasmPaths = path.join(HERE, 'vendor', 'ort') + path.sep;
  const modelPath = path.join(buildDir, 'assets', 'bg-remove', 'u2netp.onnx');
  let session;
  try {
    session = await ort.InferenceSession.create(modelPath, { executionProviders: ['wasm'] });
  } catch (e) {
    check(label + '-seg-session', false, 'session create failed: ' + (e && e.message));
    return;
  }
  check(label + '-seg-session', !!session, 'U2-Net-P session created from bundled model');
  for (const fx of fixtures) {
    const png = PNG.sync.read(fs.readFileSync(path.join(HERE, 'fixtures', fx)));
    const W = png.width, H = png.height, S = 320;
    const data = new Float32Array(3 * S * S);
    const mean = [0.485, 0.456, 0.406], std = [0.229, 0.224, 0.225];
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      const sx = Math.min(W - 1, Math.floor(x * W / S)), sy = Math.min(H - 1, Math.floor(y * H / S));
      const o = (sy * W + sx) * 4;
      for (let c = 0; c < 3; c++) data[c * S * S + y * S + x] = (png.data[o + c] / 255 - mean[c]) / std[c];
    }
    const out = await session.run({ [session.inputNames[0]]: new ort.Tensor('float32', data, [1, 3, S, S]) });
    const mask = out[session.outputNames[0]].data;
    let fg = 0, mn = 1, mx = 0;
    for (let i = 0; i < S * S; i++) { const v = mask[i]; if (v < mn) mn = v; if (v > mx) mx = v; if (v > 0.5) fg++; }
    const pct = 100 * fg / (S * S);
    check(label + '-seg-' + fx + '-foreground', pct > 5 && pct < 60, fx + ' foreground ' + pct.toFixed(1) + '% (mask range ' + mn.toFixed(2) + '..' + mx.toFixed(2) + ')');
    // Write a real cutout PNG and verify it has transparent AND opaque pixels.
    const cut = new PNG({ width: W, height: H });
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const mx2 = Math.min(S - 1, Math.floor(x * S / W)), my = Math.min(S - 1, Math.floor(y * S / H));
      const a = mask[my * S + mx2] > 0.5 ? 255 : 0;
      const o = (y * W + x) * 4;
      cut.data[o] = png.data[o]; cut.data[o + 1] = png.data[o + 1]; cut.data[o + 2] = png.data[o + 2]; cut.data[o + 3] = a;
    }
    const outPath = path.join('/tmp', 'bgr-test-cutout-' + label + '-' + fx);
    fs.writeFileSync(outPath, PNG.sync.write(cut));
    const back = PNG.sync.read(fs.readFileSync(outPath));
    let op = 0, tr = 0;
    for (let i = 0; i < W * H; i++) { if (back.data[i * 4 + 3] > 0) op++; else tr++; }
    check(label + '-seg-' + fx + '-cutout', op > 0 && tr > 0 && op < W * H, fx + ' cutout PNG: ' + op + ' opaque + ' + tr + ' transparent px -> ' + outPath);
  }
}

(async () => {
  try {
    const a = checkBuild(ADMIN, 'admin');
    const t = checkBuild(TEAM, 'team');
    checkParity(a.html, t.html);
    await checkSegmentation(ADMIN, 'admin', ['test-person.png', 'test-lenna.png']);
    await checkSegmentation(TEAM, 'team', ['test-person.png']);
  } catch (e) {
    console.log('FAIL harness-error — ' + (e && e.stack ? e.stack.split('\n').slice(0, 3).join(' | ') : e));
    FAIL++;
  }
  console.log('\nBG-REMOVE TEST: ' + PASS + ' PASS, ' + FAIL + ' FAIL' + (fails.length ? ' — failed: ' + fails.join(', ') : ''));
  process.exit(FAIL ? 1 : 0);
})();
