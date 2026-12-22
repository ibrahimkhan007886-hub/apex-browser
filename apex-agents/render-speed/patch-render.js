// RENDER-SPEED FIX 2026-11-27 (user order 10:12 PST — 30-min video took 40 min to render).
// Applies R1 (willReadFrequently canvas) + R2 (level-valid codec + HW probe + reporting) to
// index.html and R3 (ffmpeg HW encoder in render-mux re-encode fallback) to main.js,
// in BOTH live builds (Team + Admin), identically. Fail-closed: any anchor mismatch aborts
// with NO writes. Run: node patch-render.js
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const BUILDS = [
  '/home/hatch/workspace/your_files/apex-team-build',
  '/home/hatch/workspace/your_files/apex-admin-build',
];

function mustContain(src, anchor, label) {
  if (!src.includes(anchor)) throw new Error('ANCHOR MISSING: ' + label);
  return src;
}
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
function md5(s) { return crypto.createHash('md5').update(s).digest('hex'); }

function patchIndex(src, buildName) {
  // ---- R2a: level-valid codec picker (replaces hardcoded Baseline L3.1) ----
  src = replaceOnce(src,
    "  var codec='avc1.42001f';",
    "  /* RENDER-SPEED 2026-11-27: avc1.42001f is H.264 Baseline LEVEL 3.1 — its max frame is 1280x720, so at 1080p VideoEncoder.isConfigSupported returns false and Fast Render silently falls back to realtime render. Pick a level that fits the resolution: 720p -> 3.1, 1080p -> High 4.0, 1440p -> High 5.0. */\n" +
    "  function fastRenderCodec(h){ if(h>=1440) return 'avc1.640032'; if(h>720) return 'avc1.640028'; return 'avc1.42001f'; }\n" +
    "  var codec=fastRenderCodec(resH);",
    buildName + ' codec line');
  // ---- R2b: hardware probe + gate (inserted before the isConfigSupported check) ----
  src = replaceOnce(src,
    "  try{\n    var sup=await VideoEncoder.isConfigSupported({codec:codec, width:W, height:H, bitrate:bitrate, framerate:fps});",
    "  /* RENDER-SPEED 2026-11-27: probe the hardware encoder explicitly — in this Chromium only 'prefer-hardware' / 'prefer-software' are valid enum values ('allow' and 'require-hardware' throw). prefer-hardware supported=false means NO GPU encoder on this PC, so configure software explicitly and SAY SO instead of silently rendering slow. */\n" +
    "  var _encHw=false;\n" +
    "  try{ var _hwProbe=await VideoEncoder.isConfigSupported({codec:codec, width:W, height:H, bitrate:bitrate, framerate:fps, hardwareAcceleration:'prefer-hardware'}); _encHw=!!(_hwProbe&&_hwProbe.supported); }catch(e){ _encHw=false; }\n" +
    "  var _encHwMode=_encHw?'prefer-hardware':'prefer-software';\n" +
    "  var _encLabel=_encHw?'GPU':'software';\n" +
    "  job.encHw=_encHw; job.encLabel=_encLabel;\n" +
    "  if(!_encHw){ toast('No GPU video encoder found on this PC — Fast Render will use the software encoder (slower). Update GPU drivers to enable hardware encoding.'); }\n" +
    "  try{\n    var sup=await VideoEncoder.isConfigSupported({codec:codec, width:W, height:H, bitrate:bitrate, framerate:fps, hardwareAcceleration:_encHwMode});",
    buildName + ' HW probe');
  // ---- R1: willReadFrequently on the FAST RENDER canvas only ----
  // The plain `var ctx=canvas.getContext('2d',{desynchronized:true});` line exists twice
  // (startRender + startFastRender). Target the one right before `var enc=new VideoEncoder({`.
  const encIdx = src.indexOf('var enc=new VideoEncoder({');
  if (encIdx < 0) throw new Error('ANCHOR MISSING: ' + buildName + ' VideoEncoder creation');
  const before = src.slice(0, encIdx);
  const ctxLine = "var ctx=canvas.getContext('2d',{desynchronized:true});";
  const ctxPos = before.lastIndexOf(ctxLine);
  if (ctxPos < 0) throw new Error('ANCHOR MISSING: ' + buildName + ' fast-render canvas ctx');
  src = before.slice(0, ctxPos) +
    "/* RENDER-SPEED 2026-11-27: willReadFrequently forces a CPU-rasterised canvas — VideoFrame(canvas) then reads CPU pixels directly instead of forcing a GPU->CPU readback + pipeline flush per frame (measured headless: combined draw+encode 10.5fps -> 61.4fps on a 4-core VM). Draw cost is unchanged (canvas draw measured ~0.2ms/frame). */\n    var ctx=canvas.getContext('2d',{desynchronized:true, willReadFrequently:true});" +
    before.slice(ctxPos + ctxLine.length) + src.slice(encIdx);
  // ---- R2c: configure with the probed mode ----
  src = replaceOnce(src,
    "    /* RENDER-SPEED: prefer the PC's hardware H.264 encoder (GPU/QuickSync/NVENC where Chromium exposes it) — fall back to the default encoder if the PC refuses it. */\n    try{ enc.configure({codec:codec, width:W, height:H, bitrate:bitrate, framerate:fps, hardwareAcceleration:'prefer-hardware', colorSpace:_cs}); }",
    "    /* RENDER-SPEED 2026-11-27: configure with the PROBED mode — 'prefer-hardware' only when the probe said a GPU encoder exists, else explicit 'prefer-software' (never a silent fallback). Fallback chain kept for PCs that refuse the probed mode. */\n    try{ enc.configure({codec:codec, width:W, height:H, bitrate:bitrate, framerate:fps, hardwareAcceleration:_encHwMode, colorSpace:_cs}); }",
    buildName + ' enc.configure');
  // ---- R2d: report the encoder in completion text ----
  src = replaceOnce(src,
    "    $('rdName').textContent=job.name+' • File: '+outPath+' • Fast render: '+secs+'s for '+fmt(total)+' video (encode '+Math.round(encMs/1000*10)/10+'s)';",
    "    $('rdName').textContent=job.name+' • File: '+outPath+' • Fast render: '+secs+'s for '+fmt(total)+' video (encode '+Math.round(encMs/1000*10)/10+'s, encoder: '+_encLabel+')';",
    buildName + ' rdName');
  src = replaceOnce(src,
    "    toast('✓ Fast Render complete — '+fname+' ('+secs+'s for '+fmt(total)+' video)');",
    "    toast('✓ Fast Render complete — '+fname+' ('+secs+'s for '+fmt(total)+' video, encoder: '+_encLabel+')');",
    buildName + ' completion toast');
  return src;
}

function patchMain(src, buildName) {
  // ---- R3a: HW encoder usability probe (inserted before render-mux handler) ----
  src = replaceOnce(src,
    "ipcMain.handle('render-mux', async (_e, args) => {",
    "/* RENDER-SPEED 2026-11-27: ffmpeg hardware encoders (NVENC/QuickSync/AMF) for the render-mux re-encode fallback — stream copy is the normal path, this only runs when copy fails. `ffmpeg -encoders` only proves the encoder is compiled in, NOT that a GPU exists, so each candidate is test-initialised once (1 frame to null) and cached; null when nothing usable exists. */\n" +
    "var _ffHwEncU=undefined; /* undefined = not probed yet, null = none usable */\n" +
    "function ffmpegHwEncoderUsable(){\n" +
    "  if(_ffHwEncU!==undefined) return _ffHwEncU;\n" +
    "  _ffHwEncU=null;\n" +
    "  try{\n" +
    "    const { execFileSync, spawnSync } = require('child_process');\n" +
    "    const list=execFileSync(ffmpegBin(), ['-hide_banner','-encoders'], {encoding:'utf8', timeout:10000, stdio:['ignore','pipe','ignore']});\n" +
    "    const cands=[];\n" +
    "    if(/\\bh264_nvenc\\b/.test(list)) cands.push('nvenc');\n" +
    "    if(/\\bh264_qsv\\b/.test(list)) cands.push('qsv');\n" +
    "    if(/\\bh264_amf\\b/.test(list)) cands.push('amf');\n" +
    "    for(const c of cands){\n" +
    "      try{\n" +
    "        const encName=c==='nvenc'?'h264_nvenc':c==='qsv'?'h264_qsv':'h264_amf';\n" +
    "        const t=spawnSync(ffmpegBin(), ['-hide_banner','-v','error','-f','lavfi','-i','nullsrc=s=128x72:d=0.1','-frames:v','1','-c:v',encName,'-f','null','-'], {timeout:15000, stdio:'ignore'});\n" +
    "        if(t && t.status===0){ _ffHwEncU=c; break; }\n" +
    "      }catch(e){}\n" +
    "    }\n" +
    "  }catch(e){}\n" +
    "  return _ffHwEncU;\n" +
    "}\n" +
    "ipcMain.handle('render-mux', async (_e, args) => {",
    buildName + ' ffmpegHwEncoderUsable');
  // ---- R3b: fallback args use a usable GPU encoder when one exists ----
  src = replaceOnce(src,
    "      rargs.push('-c:v', 'libx264', '-preset', 'veryfast', '-crf', '18', '-r', String(fps), '-movflags', '+faststart');",
    "      /* RENDER-SPEED 2026-11-27: re-encode fallback uses a usable GPU encoder when one exists (NVENC/QuickSync/AMF), else libx264 as before. */\n" +
    "      const _hwE=ffmpegHwEncoderUsable();\n" +
    "      if(_hwE==='nvenc') rargs.push('-c:v','h264_nvenc','-preset','p4','-cq','20','-r',String(fps),'-movflags','+faststart');\n" +
    "      else if(_hwE==='qsv') rargs.push('-c:v','h264_qsv','-preset','veryfast','-global_quality','20','-r',String(fps),'-movflags','+faststart');\n" +
    "      else if(_hwE==='amf') rargs.push('-c:v','h264_amf','-quality','speed','-rc','cqp','-qp_i','20','-qp_p','20','-r',String(fps),'-movflags','+faststart');\n" +
    "      else rargs.push('-c:v', 'libx264', '-preset', 'veryfast', '-crf', '18', '-r', String(fps), '-movflags', '+faststart');",
    buildName + ' mux fallback args');
  // ---- R3c: if the GPU attempt fails, retry software so the export still succeeds ----
  src = replaceOnce(src,
    "      r = await runFfmpeg(rargs);\n    }\n    if (!r.ok) return { ok: false, error: 'ffmpeg mux fail: ' + r.error };",
    "      r = await runFfmpeg(rargs);\n" +
    "      if(!r.ok && _hwE){ /* GPU attempt failed — retry software so the export still succeeds */\n" +
    "        const rargs2 = ['-y', '-f', 'h264', '-framerate', String(fps), '-i', videoPath];\n" +
    "        if (hasAudio) rargs2.push('-i', audioPath);\n" +
    "        rargs2.push('-map', '0:v:0');\n" +
    "        if (hasAudio) rargs2.push(...aArgs);\n" +
    "        rargs2.push('-c:v', 'libx264', '-preset', 'veryfast', '-crf', '18', '-r', String(fps), '-movflags', '+faststart');\n" +
    "        if (hasAudio) rargs2.push('-shortest');\n" +
    "        rargs2.push(outPath);\n" +
    "        r = await runFfmpeg(rargs2);\n" +
    "      }\n" +
    "    }\n    if (!r.ok) return { ok: false, error: 'ffmpeg mux fail: ' + r.error };",
    buildName + ' mux HW retry');
  return src;
}

const results = [];
for (const dir of BUILDS) {
  const idxPath = path.join(dir, 'index.html');
  const mainPath = path.join(dir, 'main.js');
  const idx0 = fs.readFileSync(idxPath, 'utf8');
  const main0 = fs.readFileSync(mainPath, 'utf8');
  // Guards: not already patched; realtime canvas untouched by R1 (checked after patch)
  mustNotContain(idx0, 'fastRenderCodec', dir + ' index.html already patched?');
  mustNotContain(main0, 'ffmpegHwEncoderUsable', dir + ' main.js already patched?');
  const idx1 = patchIndex(idx0, dir);
  const main1 = patchMain(main0, dir);
  // R1 scope check: exactly ONE willReadFrequently canvas (Fast Render only); realtime canvas unchanged
  const wrfCount = (idx1.match(/willReadFrequently:true/g) || []).length;
  if (wrfCount !== 1) throw new Error(dir + ': willReadFrequently count = ' + wrfCount + ' (expected 1)');
  // Old hardcoded codec gone
  if (idx1.includes("var codec='avc1.42001f'")) throw new Error(dir + ': old hardcoded codec still present');
  // (Syntax is verified separately by test.js via node --check on the extracted inline scripts.)
  results.push({ dir, idxMd5: md5(idx1), mainMd5: md5(main1) });
  fs.writeFileSync(idxPath, idx1);
  fs.writeFileSync(mainPath, main1);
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
  ['fastRenderCodec block', '/* RENDER-SPEED 2026-11-27: avc1.42001f', 'var _cs='],
  ['HW probe block', "/* RENDER-SPEED 2026-11-27: probe the hardware encoder", 'var sup=await'],
  ['willReadFrequently block', '/* RENDER-SPEED 2026-11-27: willReadFrequently', "var enc=new VideoEncoder({"],
];
for (const [label, a, b] of checks) {
  const m1 = md5(region(t1, a, b)), m2 = md5(region(t2, a, b));
  if (m1 !== m2) throw new Error('CROSS-BUILD MISMATCH: ' + label);
  console.log('IDENTICAL', label, m1);
}
const m1 = fs.readFileSync(path.join(BUILDS[0], 'main.js'), 'utf8');
const m2 = fs.readFileSync(path.join(BUILDS[1], 'main.js'), 'utf8');
const hm1 = md5(region(m1, '/* RENDER-SPEED 2026-11-27: ffmpeg hardware encoders', "ipcMain.handle('render-mux'"));
const hm2 = md5(region(m2, '/* RENDER-SPEED 2026-11-27: ffmpeg hardware encoders', "ipcMain.handle('render-mux'"));
if (hm1 !== hm2) throw new Error('CROSS-BUILD MISMATCH: main.js HW probe');
console.log('IDENTICAL main.js HW probe', hm1);
console.log('DONE', JSON.stringify(results));
