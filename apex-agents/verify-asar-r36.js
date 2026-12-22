// Round 36 asar verify — checks EXTRACTED asars in /tmp/asar-r36/{admin,team}
// (from the rebuilt 1.0.7 exes). Usage: node verify-asar-r36.js
// Markers are real code identifiers (r28 Edge checks kept; r29 merge/guard/render added).
'use strict';
const fs = require('fs');
const path = require('path');
const BASE = '/tmp/asar-r36';
let pass = 0, fail = 0;
const results = [];
function check(build, name, ok, detail) {
  results.push({ build, name, ok: !!ok, detail: detail || '' });
  if (ok) pass++; else fail++;
}
function read(b, f) {
  try { return fs.readFileSync(path.join(BASE, b, f), 'utf8'); } catch (e) { return null; }
}
const NEW26 = ['Christopher','Brian','Roger','Andrew','Steffan','Emma','Ana','Michelle','Ava','Ryan','Thomas','Sonia','Libby','Maisie','Mia','Elena','Tomas','Gonzalo','Salome','Catalina','Lorenzo','Ximena','Asad','Uzma','Gul','Salman'];
const ORIG12 = ['Jorge','Dalia','Alvaro','Elvira','Alonso','Paloma','Guy','Jenny','Aria','Eric','Madhur','Swara'];
const BANNED_FAILED = ['Davis','Tony','Jason','Brandon','Ashley','Amber','Sara','Jane','Oliver','Elliot','Bella','Beatriz','Luciano','Dario','Elias','Teo','Irene','Laia','Jacob','Allison','Olivia','Noah','Ethan','Hollie','Abbi','Alfie','Candela','Cecilio','Gerardo','Marina','Abril','Arnau','Saul','Triana','Vera'];
const BANNED_ELEVEN = ['Adam','Josh','Aaron','Natasha','Bella','Rachel','Antoni','David','Bill','Jordan','Erin','Cassidy','Joey','Johnny','John','Brandon','Casey','George','Amelia'];
const BANNED = [...new Set([...BANNED_FAILED, ...BANNED_ELEVEN])];
function optionsBlock(idx) {
  if (!idx) return '';
  const s = idx.indexOf('var EDGE_VOICE_OPTIONS=[');
  if (s < 0) return '';
  const e = idx.indexOf('function isEdgeVoice', s);
  return idx.slice(s, e > 0 ? e : s + 20000);
}
for (const b of ['admin', 'team']) {
  const idx = read(b, 'index.html');
  const main = read(b, 'main.js');
  const edge = read(b, 'edge-tts.js');
  check(b, 'E1 edge-tts.js present', edge !== null);
  const voices = edge ? (edge.match(/[a-z]{2}-[A-Z]{2}-[A-Za-z]+Neural/g) || []) : [];
  const uniq = [...new Set(voices)];
  check(b, 'E2 38 Edge voices in edge-tts.js', uniq.length === 38, uniq.length + ' unique');
  const optMatches = idx ? (idx.match(/edge:[a-z]{2}-[A-Z]{2}-[A-Za-z]+Neural/g) || []) : [];
  check(b, 'E3 EDGE_VOICE_OPTIONS 38 in index.html', optMatches.length >= 38, 'matches=' + optMatches.length);
  check(b, 'E4 optgroup FREE — Edge TTS (no key)', idx && idx.includes('FREE — Edge TTS (no key)'));
  check(b, 'E5 apex-edge-tts-chunk handler in main.js', main && main.includes("ipcMain.handle('apex-edge-tts-chunk'"));
  check(b, 'E6 edgeTtsChunk IPC call in index.html (gen+preview)', idx && (idx.match(/apexAPI\.edgeTtsChunk/g) || []).length >= 2, 'calls=' + (idx ? (idx.match(/apexAPI\.edgeTtsChunk/g) || []).length : 0));
  check(b, 'E7 offline error Internet needed in edge-tts.js', edge && edge.includes('Internet needed'));
  check(b, 'E8 isEdgeVoice + EDGE_VOICE_DEFAULTS', idx && idx.includes('function isEdgeVoice') && idx.includes('EDGE_VOICE_DEFAULTS'));
  const blk = optionsBlock(idx);
  const missing26 = NEW26.filter(n => !blk.includes(n));
  check(b, 'E9 all 26 new voices in EDGE_VOICE_OPTIONS', missing26.length === 0, missing26.length ? 'missing: ' + missing26.join(',') : 'all 26 present');
  const missing12 = ORIG12.filter(n => !blk.includes(n));
  check(b, 'E10 original 12 voices still present', missing12.length === 0, missing12.length ? 'missing: ' + missing12.join(',') : 'all 12 present');
  const urduOk = blk.includes('ur-PK-AsadNeural') && blk.includes('ur-PK-UzmaNeural') && blk.includes('ur-IN-GulNeural') && blk.includes('ur-IN-SalmanNeural');
  check(b, 'E11 Urdu voices (Asad/Uzma/Gul/Salman) in options', urduOk);
  const urduDetect = (idx && (idx.includes("'ur'") || idx.includes('"ur"') || idx.includes('ur-PK') || idx.includes('ur-IN'))) || false;
  check(b, 'E12 Urdu lang handling present (ur detect/default)', urduDetect);
  const blkNoComments = blk.replace(/\/\/[^\n]*/g, '');
  const bannedInBlk = BANNED.filter(n => new RegExp('\\b' + n + '\\b').test(blkNoComments));
  check(b, 'E13 banned names absent from EDGE_VOICE_OPTIONS', bannedInBlk.length === 0, bannedInBlk.length ? 'found: ' + bannedInBlk.join(',') : 'none');
  const bannedInEdge = edge ? BANNED.filter(n => new RegExp('\\b' + n + '\\b').test(edge)) : ['(no edge-tts.js)'];
  check(b, 'E14 banned names absent from edge-tts.js', bannedInEdge.length === 0, bannedInEdge.length ? 'found: ' + bannedInEdge.join(',') : 'none');
  check(b, 'S1 spMaybeAutoOpen (auto-open)', idx && idx.includes('spMaybeAutoOpen'));
  check(b, 'S2 spCapGenBtn (Captions tab Generate)', idx && idx.includes('spCapGenBtn'));
  check(b, 'S3 spStudioScript == 0 (paste box removed)', idx && !idx.includes('spStudioScript'));
  check(b, 'S4 secMotion on Home', idx && idx.includes('secMotion'));
  check(b, 'P1 Remove Music button', idx && idx.includes('Remove Music'));
  check(b, 'P2 chromaKeyPixels', idx && idx.includes('chromaKeyPixels'));
  check(b, 'P3 Cancel this project button', idx && idx.includes('Cancel this project'));
  check(b, 'C1 audio clip:null in main.js', main && main.includes('audio segments MUST have clip:null'));
  check(b, 'C2 extendLastWindowToAudio in index.html', idx && idx.includes('extendLastWindowToAudio'));
  check(b, 'C3 duration/fps fail-closed self-check in main.js', main && main.includes('content.duration === totalUs && content.fps'));
  check(b, 'G1 Groq voices untouched (troy etc.)', idx && idx.includes('voice') && idx.includes('troy'));
  // ---- Round 29: merge ----
  check(b, 'M1 merge MAXW=7/MINW=3/CLOSEW=5 (v2)', idx && idx.includes('var MAXW=7, MINW=3, CLOSEW=5;'));
  check(b, 'M2 merge dupEchoes + tcCollisions', idx && idx.includes('dupEchoes') && idx.includes('tcCollisions'));
  check(b, 'M3 merge mergedWindows report', idx && idx.includes('mergedWindows'));
  // ---- Round 29: transcribe guard ----
  check(b, 'T1 guard checkTranscriptChunk', idx && idx.includes('function checkTranscriptChunk(j, expectWords)'));
  check(b, 'T2 guard guardTranscribe', idx && idx.includes('function guardTranscribe(key, blob, fname)'));
  check(b, 'T3 guard transcriptSuspect report', idx && idx.includes('S.winReport.transcriptSuspect'));
  // ---- Round 29: render fix ----
  check(b, 'R1 render fastRenderCodec (1080p avc1.640028)', idx && idx.includes("function fastRenderCodec(h)") && idx.includes('avc1.640028'));
  check(b, 'R2 render willReadFrequently canvas', idx && (idx.match(/willReadFrequently/g) || []).length >= 2, 'matches=' + (idx ? (idx.match(/willReadFrequently/g) || []).length : 0));
  check(b, 'R3 render ffmpegHwEncoderUsable in main.js', main && main.includes('function ffmpegHwEncoderUsable()'));
  // ---- Round 30: project-switch state leak ----
  check(b, 'L1 resetWorkingState function', idx && idx.includes('function resetWorkingState()'));
  check(b, 'L2 bulk generation token _bulkGen', idx && idx.includes('_bulkGen'));
  check(b, 'L3 render fail-safe _srFail', idx && idx.includes('_srFail'));
  check(b, 'L4 startNewProject calls resetWorkingState', idx && idx.includes('resetWorkingState()'));
  // ---- Round 31: Team gaps GAP 1-4 + Usage username column ----
  check(b, 'GAP1 team-revoke IPC in main.js', main && main.includes('team-revoke'));
  check(b, 'GAP1 team-approved-list IPC in main.js', main && main.includes('team-approved-list'));
  check(b, 'GAP2 heartbeat in main.js', main && main.includes('heartbeat'));
  check(b, 'GAP3 auto-flow changelog popup (team only)', b === 'team' ? (idx && idx.includes('apexAutoUpdShowChanges')) : !idx.includes('apexAutoUpdShowChanges'));
  check(b, 'GAP4 red blink box (team only)', b === 'team' ? (idx && idx.includes('apexUpdateLatestBox')) : !idx.includes('apexUpdateLatestBox'));
  check(b, 'U1 apexTelemetryUsername in main.js', main && main.includes('apexTelemetryUsername'));
  check(b, 'U2 Username column (admin only)', b === 'admin' ? (idx && idx.includes('Username')) : !idx.includes('id="usageUsername"'));
  check(b, 'V1 package.json version 1.0.7', (() => { try { return JSON.parse(fs.readFileSync(require('path').join(BASE, b, 'package.json'), 'utf8')).version === '1.0.7'; } catch (e) { return false; } })());
  check(b, 'V2 bundled update.json version 1.0.7', (() => { try { return JSON.parse(fs.readFileSync(require('path').join(BASE, b, 'update.json'), 'utf8')).version === '1.0.7'; } catch (e) { return false; } })());
  // ---- Round 32: Groq 429 resilience ----
  check(b, 'GR1 groqTryModel in main.js', main && main.includes('groqTryModel'));
  check(b, 'GR2 _groqWaitUntil in index.html', idx && idx.includes('_groqWaitUntil'));
  check(b, 'GR3 _trResume (resume-from-failed-chunk)', idx && idx.includes('_trResume'));
  check(b, 'GR4 groqFullError (no truncation)', main && main.includes('groqFullError'));
  check(b, 'GR5 rotation toast Key 1 quota khatam', idx && idx.includes('quota khatam'));
  // ---- Round 32: Transition Apply All ----
  check(b, 'TR1 transScope all default', idx && idx.includes("transScope:'all'"));
  // ---- Round 32: Caption preset bg fix ----
  check(b, 'CP1 CAP-PRESET-BG marker', idx && idx.includes('CAP-PRESET-BG'));
  check(b, 'CP2 T1 bg fallback transparent', idx && idx.includes("'transparent'"));
  // ---- Round 33: GAP 5 next-launch auto-apply ----
  check(b, 'G5-1 apexApplyPendingUpdate in main.js', main && main.includes('apexApplyPendingUpdate'));
  check(b, 'G5-2 apexAutoUpdatePending record in main.js', main && main.includes('apexAutoUpdatePending'));
  check(b, 'G5-3 no Restart popup (apexUpdRestartPopup absent)', idx && !idx.includes('apexUpdRestartPopup'));
  // ---- Round 33: render speed adaptive fix ----
  check(b, 'R4 fastRenderShouldBail in index.html', idx && idx.includes('fastRenderShouldBail'));
  check(b, 'R5 probe-driven canvas (_cpuCanvas / _encHw)', idx && idx.includes('_cpuCanvas') && idx.includes('_encHw'));
  // ---- Round 33: Team Settings Latest Version section (team only) ----
  check(b, 'LV1 Latest Version box (team only)', b === 'team' ? (idx && idx.includes('apexLatestVersionBox')) : !idx.includes('apexLatestVersionBox'));
  check(b, 'LV2 apexFillLatestVersionSection (team only)', b === 'team' ? (idx && idx.includes('apexFillLatestVersionSection')) : !idx.includes('apexFillLatestVersionSection'));
  // ---- Round 34: Timecode Mastery v1 (kept) + Round 35: v2 ----
  check(b, 'TMV1 CLOSEW=5 constant', idx && idx.includes('CLOSEW=5'));
  check(b, 'TMV2 merge condition close-at-5', idx && idx.includes('_cd<CLOSEW && (_cd<MINW || _d<3)'));
  check(b, 'TMV3 status line TIMECODE MASTERY v2', idx && idx.includes('TIMECODE MASTERY v2'));
  check(b, 'TMV3b no TIMECODE MASTERY v1 string left', idx && !idx.includes('TIMECODE MASTERY v1'));
  check(b, 'TMV4 short window text under 3 sec', idx && idx.includes('under 3 sec'));
  check(b, 'TMV5 old text every window 5-10 sec absent', idx && !idx.includes('every window 5-10 sec'));
  check(b, 'TMV6 close at 5s text', idx && idx.includes('close at 5s'));
  // ---- Round 35: Timecode Mastery v2 (new) ----
  check(b, 'TMV7 UI copy max 7 seconds present', idx && idx.includes('max 7 seconds'));
  check(b, 'TMV8 stale max 10 seconds UI copy absent', idx && !idx.includes('max 10 seconds'));
  check(b, 'TMV9 COMMA-SPLIT marker present', idx && idx.includes('COMMA-SPLIT'));
  check(b, 'TMV10 splitClauses function present', idx && idx.includes('function splitClauses(text)'));
  check(b, 'TMV11 MAXW=7 constant', idx && idx.includes('var MAXW=7, MINW=3, CLOSEW=5;'));
  check(b, 'TMV12 bundled update.json carries Timecode Mastery v2', (() => { try { return JSON.parse(fs.readFileSync(require('path').join(BASE, b, 'update.json'), 'utf8')).changes.join(' ').includes('Timecode Mastery v2'); } catch (e) { return false; } })());
  check(b, 'TMV13 merged windows are 3-7s (comment)', idx && idx.includes('3-7s, close at 5s'));
  // ---- Round 34: Style #18 REALITY 3D (verbatim) ----
  check(b, 'S18-1 reality3d entry + STYLE #18 name', idx && idx.includes('reality3d') && idx.includes('STYLE #18'));
  check(b, 'S18-2 Style Match VERBATIM', idx && idx.includes('Photorealistic 3D render, 4K quality, ultra detailed, dark navy blue background, cinematic warm golden light with teal glow accents, realistic skin, fabric, food and nature texture, one main subject, clean composition with empty space, shallow depth of field, 16:9, no text ever.'));
  check(b, 'S18-3 Negative Prompt VERBATIM', idx && idx.includes('No cartoon, no flat 2D, no vector, no anime, no illustration, no painting, no text, no words, no letters, no numbers, no watermark, no logo, no blurry face, no distorted hands, no extra limbs, no extra fingers, no deformed body, no crowded scene, no bright white background.'));
  check(b, 'S18-4 thumbnail packaged', (() => { try { return fs.existsSync(require('path').join(BASE, b, 'assets', 'reality-3d', 'reality-3d-1.jpg')); } catch (e) { return false; } })());
  check(b, 'S18-5 18 Styles count', idx && idx.includes('18 Styles') && !idx.includes('17 Styles'));
  // ---- Round 36: render background FULL FIX ----
  check(b, 'R36-1 render PSB IPC in main.js', main && main.includes('apex-render-psb-start') && main.includes('apex-render-psb-stop'));
  check(b, 'R36-2 backgroundThrottling:false in main.js', main && main.includes('backgroundThrottling: false'));
  check(b, 'R36-3 apexYield in index.html', idx && (idx.match(/apexYield/g) || []).length >= 2, 'matches=' + (idx ? (idx.match(/apexYield/g) || []).length : 0));
  // ---- Round 36: export circle auto-hide ----
  check(b, 'R36-4 hdrExports header button', idx && idx.includes('id="hdrExports"'));
  check(b, 'R36-5 EXPORT_CIRCLE_HIDE_MS=5000', idx && idx.includes('EXPORT_CIRCLE_HIDE_MS=5000'));
  // ---- Round 36: transition Apply All fix ----
  check(b, 'R36-6 setSceneTrans routes detanim (no direct writer)', idx && idx.includes('setSceneTrans') && !idx.includes("p.transFx=b.getAttribute('data-detanim')"));
  check(b, 'R36-7 RANDOM warning 6x', idx && (idx.match(/RANDOM is ON: preview varies per scene/g) || []).length === 6, 'matches=' + (idx ? (idx.match(/RANDOM is ON: preview varies per scene/g) || []).length : 0));
  // ---- Round 36: voice boxes + voice lock ----
  check(b, 'R36-8 VOICE_BOXES_R36 + 3 boxes', idx && idx.includes('VOICE_BOXES_R36') && idx.includes('voiceBtnsEdge') && idx.includes('voiceBtnsGroq') && idx.includes('voiceBtnsHeygen'));
  check(b, 'R36-9 voice lock error present', idx && idx.includes('VOICE LOCK'));
  // ---- Round 36: thumbnail downloader + Home Layer 4 ----
  check(b, 'R36-10 secThumbnail section + Layer 4 card', idx && idx.includes('id="secThumbnail"') && idx.includes('YouTube Thumbnail Downloader'));
  check(b, 'R36-11 thumb-dl-fetch IPC in main.js + bridge in preload', main && main.includes("ipcMain.handle('thumb-dl-fetch'") && (() => { try { return fs.readFileSync(path.join(BASE, b, 'preload.js'), 'utf8').includes('thumbDlFetch'); } catch (e) { return false; } })());
  // ---- Round 36: voice preview play ----
  check(b, 'R36-12 VOICE_PLAY_R36 + exact sample line', idx && idx.includes('VOICE_PLAY_R36') && idx.includes("var VOICE_PLAY_SAMPLE = 'Welcome to APEX Studio here. Please select the voice and enjoy it.';"));
  check(b, 'R36-13 voice-play-btn class present', idx && idx.includes('voice-play-btn'));
}
// Cross-build: patched regions byte-identical
function region(file, start, end) {
  const a = read('admin', file), t = read('team', file);
  if (!a || !t) return false;
  const ra = a.slice(a.indexOf(start), a.indexOf(end, a.indexOf(start)));
  const rt = t.slice(t.indexOf(start), t.indexOf(end, t.indexOf(start)));
  return ra.length > 0 && ra === rt;
}
check('both', 'X1 EDGE_VOICE_OPTIONS block identical', region('index.html', 'var EDGE_VOICE_OPTIONS=[', 'function isEdgeVoice'));
check('both', 'X2 edge-tts.js identical', (() => { const a = read('admin', 'edge-tts.js'), t = read('team', 'edge-tts.js'); return a && t && a === t; })());
check('both', 'X3 audio clip:null line identical', (() => {
  const a = read('admin', 'main.js'), t = read('team', 'main.js');
  if (!a || !t) return false;
  const la = a.split('\n').find(l => l.includes('audio segments MUST have clip:null'));
  const lt = t.split('\n').find(l => l.includes('audio segments MUST have clip:null'));
  return !!la && la === lt;
})());
check('both', 'X4 buildWindows (merge) identical', (() => {
  function grab(src, name) {
    const i = src.indexOf('function ' + name);
    if (i < 0) return null;
    let d = 0;
    for (let j = i; j < src.length; j++) {
      if (src[j] === '{') d++;
      else if (src[j] === '}') { d--; if (d === 0) return src.slice(i, j + 1); }
    }
    return src.slice(i);
  }
  const a = read('admin', 'index.html'), t = read('team', 'index.html');
  if (!a || !t) return false;
  const ga = grab(a, 'buildWindows(segs, words)'), gt = grab(t, 'buildWindows(segs, words)');
  return !!ga && ga === gt;
})());
check('both', 'X5 guardTranscribe identical', (() => {
  function grab(src, name) {
    const i = src.indexOf('function ' + name);
    if (i < 0) return null;
    let d = 0;
    for (let j = i; j < src.length; j++) {
      if (src[j] === '{') d++;
      else if (src[j] === '}') { d--; if (d === 0) return src.slice(i, j + 1); }
    }
    return src.slice(i);
  }
  const a = read('admin', 'index.html'), t = read('team', 'index.html');
  if (!a || !t) return false;
  const ga = grab(a, 'guardTranscribe(key, blob, fname)'), gt = grab(t, 'guardTranscribe(key, blob, fname)');
  const ca = grab(a, 'checkTranscriptChunk(j, expectWords)'), ct = grab(t, 'checkTranscriptChunk(j, expectWords)');
  return !!ga && ga === gt && !!ca && ca === ct;
})());
check('both', 'X6 fastRenderCodec line identical', (() => {
  const a = read('admin', 'index.html'), t = read('team', 'index.html');
  if (!a || !t) return false;
  const la = a.split('\n').find(l => l.includes('function fastRenderCodec'));
  const lt = t.split('\n').find(l => l.includes('function fastRenderCodec'));
  return !!la && la === lt;
})());
check('both', 'X7 resetWorkingState identical', (() => {
  function grab(src, name) {
    const i = src.indexOf('function ' + name);
    if (i < 0) return null;
    let d = 0;
    for (let j = i; j < src.length; j++) {
      if (src[j] === '{') d++;
      else if (src[j] === '}') { d--; if (d === 0) return src.slice(i, j + 1); }
    }
    return src.slice(i);
  }
  const a = read('admin', 'index.html'), t = read('team', 'index.html');
  if (!a || !t) return false;
  const ga = grab(a, 'resetWorkingState()'), gt = grab(t, 'resetWorkingState()');
  return !!ga && ga === gt;
})());
check('both', 'X8 apexTelemetryUsername identical', (() => {
  const a = read('admin', 'main.js'), t = read('team', 'main.js');
  function grab(src, name) {
    const i = src.indexOf('function ' + name);
    if (i < 0) return null;
    let d = 0;
    for (let j = i; j < src.length; j++) {
      if (src[j] === '{') d++; else if (src[j] === '}') { d--; if (d === 0) return src.slice(i, j + 1); }
    }
    return src.slice(i);
  }
  const ga = grab(a, 'apexTelemetryUsername()'), gt = grab(t, 'apexTelemetryUsername()');
  return !!ga && ga === gt;
})());
check('both', 'X9 groqTryModel identical', (() => {
  const a = read('admin', 'main.js'), t = read('team', 'main.js');
  function grab(src, name) {
    const i = src.indexOf('function ' + name);
    if (i < 0) return null;
    let d = 0;
    for (let j = i; j < src.length; j++) {
      if (src[j] === '{') d++;
      else if (src[j] === '}') { d--; if (d === 0) return src.slice(i, j + 1); }
    }
    return src.slice(i);
  }
  const ga = grab(a, 'groqTryModel'), gt = grab(t, 'groqTryModel');
  return !!ga && ga === gt;
})());
check('both', 'X10 voice-play block identical', (() => {
  const a = read('admin', 'index.html'), t = read('team', 'index.html');
  if (!a || !t) return false;
  const grab = (s) => { const i = s.indexOf('/* ---- VOICE_PLAY_R36'); if (i < 0) return null; const j = s.indexOf('})();', i); return s.slice(i, j + 5); };
  const ga = grab(a), gt = grab(t);
  return !!ga && ga === gt;
})());
check('both', 'X11 thumbnail renderer block identical', (() => {
  const a = read('admin', 'index.html'), t = read('team', 'index.html');
  if (!a || !t) return false;
  const grab = (s) => { const i = s.indexOf('/* ---- Thumbnail Downloader (R36'); if (i < 0) return null; const j = s.indexOf('/* ---- WhatsApp Support', i); return s.slice(i, j); };
  const ga = grab(a), gt = grab(t);
  return !!ga && ga === gt;
})());
console.log('ROUND 36 ASAR VERIFY — ' + pass + ' PASS, ' + fail + ' FAIL');
for (const r of results) console.log((r.ok ? 'PASS' : 'FAIL') + ' [' + r.build + '] ' + r.name + (r.detail ? ' — ' + r.detail : ''));
process.exit(fail ? 1 : 0);
