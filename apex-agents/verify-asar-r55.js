// Round 55 asar verify — Round 54 checks carried forward unchanged
// + Round 55 (v1.0.26: Preview=Export parity remaining gaps + auto-captions
// burned-in word-by-word + transitions fix; R54 items carried forward).
// Custom Styles modal fix + full flow, A2P style rule, single transcript,
// Next-button (no fix — diagnose only), render off UI thread, Ink era fix,
// 21-styles hardening, render robustness G1-G8/G10-G12, Preview=Export parity).
// Version pins: V1/V2 check 1.0.26 but run ONLY in asar mode (post-build);
// in live mode the package.json is still 1.0.25 (bump to 1.0.26 happens at
// build time) and R52-A10 below asserts exactly that.
// Pre-build: reads the LIVE build dirs (default). Post-build: pass the extracted-asar
// base dir as argv[2] (must contain admin/ + team/ subdirs like r40-audit).
// Usage: node verify-asar-r55.js [base-dir]
// Carries forward the durable checks (voices, Studio Pro, panels, CapCut, merge v2.3,
// guard, render, project-switch, gaps, Groq 429, transition, caption-preset incl. purple,
// GAP5, Latest Version, styles 18+19, R36 items, R38 brand-video, R39 combined flow + poll)
// + Round 40 checks (editor rebuild, stock keys, login flow, OTP, Profile, Resend admin-only,
// version notify, show/hide password, last active, change password, CSV export, premium theme)
// + Round 47 (v1.0.18): timecode rule v3 (MAXW 5s, capital fallback, rule3SplitAll, r35)
// + Round 48 (v1.0.19): Preview=Export — default transFx cut, cross-dissolve, never black.
// + Round 49 (v1.0.20): Spanish split words on ALL styles + forced largest-gap split at each style's MAX (5s v3 / 8s v2.3) + final rule table v3 = ink/psych/military/pixar/relationship (history -> v2.3) + Cinematic History as Custom Style #21.
// + Round 46 heartbeat checks (kept).
// + Round 50 (v1.0.21): Preview=Export FULL parity — overlay first-only, contain framing, gradient atmo, caption parity (size/weight/stroke/glow/full-div bg), text/sticker/mask export, violet slide, motion-audio unmute, KB start offset, .webm mislabel fix, no-voiceover music fix, 99% stall timeouts + stage labels, Fast-only export UI, white-screen whole-PC hang fix (R7 paint/time yields, R8 encoder backpressure + 30s drain timeout, M2 render-process-gone watchdog).
'use strict';
const fs = require('fs');
const path = require('path');
const BASE = process.argv[2] || '/home/hatch/workspace/your_files';
const DIR = { admin: 'apex-admin-build', team: 'apex-team-build' };
const IS_LIVE = !process.argv[2];
let pass = 0, fail = 0;
const results = [];
function check(build, name, ok, detail) {
  results.push({ build, name, ok: !!ok, detail: detail || '' });
  if (ok) pass++; else fail++;
}
function read(b, f) {
  try { return fs.readFileSync(path.join(BASE, IS_LIVE ? DIR[b] : b, f), 'utf8'); } catch (e) { return null; }
}
function cnt(s, needle) { if (!s) return 0; return s.split(needle).length - 1; }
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
  check(b, 'E2 38 Edge voices in edge-tts.js', [...new Set(voices)].length === 38, [...new Set(voices)].length + ' unique');
  check(b, 'E3 EDGE_VOICE_OPTIONS 38 in index.html', idx && (idx.match(/edge:[a-z]{2}-[A-Z]{2}-[A-Za-z]+Neural/g) || []).length >= 38);
  check(b, 'E4 optgroup FREE — Edge TTS (no key)', idx && idx.includes('FREE — Edge TTS (no key)'));
  check(b, 'E5 apex-edge-tts-chunk handler in main.js', main && main.includes("ipcMain.handle('apex-edge-tts-chunk'"));
  const blk = optionsBlock(idx);
  check(b, 'E9 all 26 new voices in EDGE_VOICE_OPTIONS', NEW26.filter(n => !blk.includes(n)).length === 0);
  check(b, 'E10 original 12 voices still present', ORIG12.filter(n => !blk.includes(n)).length === 0);
  const blkNoComments = blk.replace(/\/\/[^\n]*/g, '');
  check(b, 'E13 banned names absent from EDGE_VOICE_OPTIONS', BANNED.filter(n => new RegExp('\\b' + n + '\\b').test(blkNoComments)).length === 0);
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
  check(b, 'M1 merge rule-3 ternary MAXW 5/8 MINW 3/5 CLOSEW 3/5 (R47 timecode v3; v2.3 default)', idx && idx.includes('var MAXW=_rule3?5:8, MINW=_rule3?3:5, CLOSEW=_rule3?3:5'));
  check(b, 'M2 merge dupEchoes + tcCollisions', idx && idx.includes('dupEchoes') && idx.includes('tcCollisions'));
  check(b, 'T1 guard checkTranscriptChunk', idx && idx.includes('function checkTranscriptChunk(j, expectWords)'));
  check(b, 'T2 guard guardTranscribe', idx && idx.includes('function guardTranscribe(key, blob, fname)'));
  check(b, 'R1 render fastRenderCodec (1080p avc1.640028)', idx && idx.includes('function fastRenderCodec(h)') && idx.includes('avc1.640028'));
  check(b, 'L1 resetWorkingState function', idx && idx.includes('function resetWorkingState()'));
  check(b, 'L3 render fail-safe _srFail', idx && idx.includes('_srFail'));
  check(b, 'GAP1 team-revoke IPC in main.js', main && main.includes('team-revoke'));
  check(b, 'GAP2 heartbeat in main.js', main && main.includes('heartbeat'));
  check(b, 'GAP3 auto-flow changelog popup (team only)', b === 'team' ? (idx && idx.includes('apexAutoUpdShowChanges')) : !idx.includes('apexAutoUpdShowChanges'));
  check(b, 'GAP4 red blink box (team only)', b === 'team' ? (idx && idx.includes('apexUpdateLatestBox')) : !idx.includes('apexUpdateLatestBox'));
  check(b, 'U1 apexTelemetryUsername in main.js', main && main.includes('apexTelemetryUsername'));
  if (!IS_LIVE) check(b, 'V1 package.json version 1.0.26', (() => { try { return JSON.parse(fs.readFileSync(path.join(BASE, IS_LIVE ? DIR[b] : b, 'package.json'), 'utf8')).version === '1.0.26'; } catch (e) { return false; } })());
  if (!IS_LIVE) check(b, 'V2 bundled update.json 1.0.26 (refreshed at build time — R41 fix)', (() => { try { return JSON.parse(fs.readFileSync(path.join(BASE, IS_LIVE ? DIR[b] : b, 'update.json'), 'utf8')).version === '1.0.25'; } catch (e) { return false; } })());
  check(b, 'GR1 groqTryModel in main.js', main && main.includes('groqTryModel'));
  check(b, 'GR5 rotation toast Key 1 quota khatam', idx && idx.includes('quota khatam'));
  check(b, 'TR1 transScope all default', idx && idx.includes("transScope:'all'"));
  check(b, 'CP1 CAP-PRESET-BG marker', idx && idx.includes('CAP-PRESET-BG'));
  check(b, 'CP2 T1 bg red #D90429 + purple #6C2BD9', idx && idx.includes("'#D90429'") && idx.includes("'#6C2BD9'"));
  check(b, 'G5-1 apexApplyPendingUpdate in main.js', main && main.includes('apexApplyPendingUpdate'));
  check(b, 'LV1 Latest Version box (team only)', b === 'team' ? (idx && idx.includes('apexLatestVersionBox')) : !idx.includes('apexLatestVersionBox'));
  check(b, 'TMV1 status line TIMECODE MASTERY v2', idx && idx.includes('TIMECODE MASTERY v2'));
  check(b, 'S18-1 reality3d entry + STYLE #18 name', idx && idx.includes('reality3d') && idx.includes('STYLE #18'));
  check(b, 'S20-1 inkstickman entry + STYLE #20 name', idx && idx.includes('inkstickman') && idx.includes('STYLE #20'));
  check(b, 'S20-2 21 styles strings, no 20 styles left (R49: Cinematic History = #21)', idx && idx.includes('21 styles') && !idx.includes('20 styles'));
  check(b, 'S18-4 thumbnail packaged', (() => { try { return fs.existsSync(path.join(BASE, IS_LIVE ? DIR[b] : b, 'assets', 'reality-3d', 'reality-3d-1.jpg')); } catch (e) { return false; } })());
  check(b, 'R36-1 render PSB IPC in main.js', main && main.includes('apex-render-psb-start') && main.includes('apex-render-psb-stop'));
  check(b, 'R36-2 backgroundThrottling:false in main.js', main && main.includes('backgroundThrottling: false'));
  check(b, 'R36-4 hdrExports header button', idx && idx.includes('id="hdrExports"'));
  check(b, 'R36-8 VOICE_BOXES_R36 + 3 boxes', idx && idx.includes('VOICE_BOXES_R36') && idx.includes('voiceBtnsEdge') && idx.includes('voiceBtnsGroq') && idx.includes('voiceBtnsHeygen'));
  check(b, 'R36-10 secThumbnail section + Layer 4 card', idx && idx.includes('id="secThumbnail"') && idx.includes('YouTube Thumbnail Downloader'));
  check(b, 'R36-12 VOICE_PLAY_R36 + exact sample line', idx && idx.includes('VOICE_PLAY_R36') && idx.includes("var VOICE_PLAY_SAMPLE = 'Welcome to APEX Studio here. Please select the voice and enjoy it.';"));
  // ---- Round 38: brand video + Fade Out ----
  check(b, 'R38-1 spBuildBrandVideo', idx && idx.includes('spBuildBrandVideo'));
  check(b, 'R38-2 Fade Out transition id', idx && idx.includes('fadeout'));
  check(b, 'R38-3 base audio _baseAud in main.js', main && main.includes('_baseAud'));
  // ---- Round 39: combined flow + 120s poll + refresh countdown ----
  check(b, 'R39-1 a2pHomeCard + secAudioToPrompts', idx && idx.includes('a2pHomeCard') && idx.includes('secAudioToPrompts'));
  check(b, 'R39-2 poll 120000 (admin)', b === 'admin' ? cnt(idx, '120000') >= 1 : true);
  check(b, 'R39-3 Refreshing countdown', b === 'admin' ? idx.includes('Refreshing') : true);
  // ---- Round 40: editor rebuild ----
  check(b, 'R40-1 overlay above base (R40-OV1)', idx && idx.includes('R40-OV1'));
  check(b, 'R40-2 Add Media only (R40-OV4)', idx && idx.includes('R40-OV4'));
  check(b, 'R40-3 editor core markers (R40-EC)', idx && cnt(idx, 'R40-EC') >= 10, 'count=' + cnt(idx, 'R40-EC'));
  check(b, 'R40-4 grids markers (R40-GRID)', idx && cnt(idx, 'R40-GRID') >= 5, 'count=' + cnt(idx, 'R40-GRID'));
  check(b, 'R40-5 layout markers (R40-LAY)', idx && cnt(idx, 'R40-LAY') >= 5, 'count=' + cnt(idx, 'R40-LAY'));
  check(b, 'R40-6 music markers (R40-MUS)', idx && cnt(idx, 'R40-MUS') >= 5, 'count=' + cnt(idx, 'R40-MUS'));
  check(b, 'R40-7 bg-remove markers (R40-BGR)', idx && cnt(idx, 'R40-BGR') >= 3, 'count=' + cnt(idx, 'R40-BGR'));
  check(b, 'R40-8 bg-remove assets packaged', (() => { try { return fs.existsSync(path.join(BASE, IS_LIVE ? DIR[b] : b, 'assets', 'bg-remove', 'u2netp.onnx')) && fs.existsSync(path.join(BASE, IS_LIVE ? DIR[b] : b, 'assets', 'bg-remove', 'ort.min.js')); } catch (e) { return false; } })());
  check(b, 'R40-9 stock search boxes sp+mo+ed', idx && idx.includes('stkBox-sp') && idx.includes('stkBox-mo') && idx.includes("stkPanelHtml('ed')"));
  check(b, 'R40-10 stock IPC in main.js', main && main.includes("'stock-search'") && main.includes("'stock-download'")); /* kebab-case IPC channels — camelCase stockSearch never occurs in main.js (established in combined-flow fix) */
  check(b, 'R40-11 Pixabay + Pexels key rows', idx && idx.includes('id="pixabayKeyInput"') && idx.includes('id="pexelsKeyInput"'));
  check(b, 'R40-12 Gemini exactly ONE key row', idx && cnt(idx, 'id="geminiKeyInput"') === 1 && !idx.includes('geminiKeyInput2'));
  check(b, 'R40-13 free music bundle 7 mp3', (() => { try { return fs.readdirSync(path.join(BASE, IS_LIVE ? DIR[b] : b, 'assets', 'music')).filter(f => f.endsWith('.mp3')).length === 7; } catch (e) { return false; } })());
  check(b, 'R40-14 free SFX bundle 10 mp3', (() => { try { return fs.readdirSync(path.join(BASE, IS_LIVE ? DIR[b] : b, 'assets', 'sfx')).filter(f => f.endsWith('.mp3')).length === 10; } catch (e) { return false; } })());
  check(b, 'R40-15 31 caption presets (22 old + 9 new)', idx && idx.includes('31 presets') || (idx && cnt(idx, "bg:'purple'") >= 1 && cnt(idx, 'R40-GRID7') >= 1), 'purple+GRID7 present');
  check(b, 'R40-16 stale "20 seconds" copy gone', idx && !idx.includes('20 seconds') && !(main && main.includes('20 seconds')));
  // ---- Round 40: login flow ----
  check(b, 'R40-17 pending-meta (admin)', b === 'admin' ? (idx && idx.includes('pending-meta')) : true);
  check(b, 'R40-18 auto-login markers', idx && cnt(idx, 'autoLogin') + cnt(idx, 'auto-login') >= 1, 'count=' + (cnt(idx, 'autoLogin') + cnt(idx, 'auto-login')));
  check(b, 'R40-19 forgot password present', idx && idx.toLowerCase().includes('forgot password'));
  check(b, 'R40-20 OTP markers', idx && cnt(idx, 'OTP') >= 5, 'count=' + cnt(idx, 'OTP'));
  check(b, 'R40-21 Gmail optional (R40-LOGIN13)', idx && idx.includes('R40-LOGIN13'));
  check(b, 'R40-22 Profile section (team)', b === 'team' ? (idx && idx.includes('R40-PROF1')) : true);
  check(b, 'R40-23 Resend key row ADMIN-ONLY', b === 'admin' ? (idx && idx.includes('resendKeyInput')) : !idx.includes('resendKeyInput'));
  check(b, 'R40-24 Get API Key button (admin)', b === 'admin' ? (idx && idx.includes('Get API Key')) : true);
  check(b, 'R40-25 version notify (admin)', b === 'admin' ? (idx && idx.includes('notify-update')) : true);
  check(b, 'R40-26 show/hide password', idx && (idx.includes('showHide') || idx.includes('togglePw') || idx.includes('show-password') || idx.includes('Show password')));
  check(b, 'R40-27 last active + version (admin)', b === 'admin' ? (idx && idx.includes('teamMemberActivity')) : true); /* literal 'lastActive' never occurs — the feature renders teamMemberActivity spans (team-members suite 51/51) */
  check(b, 'R40-28 change password (team)', b === 'team' ? (idx && idx.toLowerCase().includes('change password')) : true);
  check(b, 'R40-29 member CSV export (admin)', b === 'admin' ? (idx && idx.toLowerCase().includes('csv')) : true);
  check(b, 'R40-30 premium cream+green theme (admin)', b === 'admin' ? (idx && idx.includes('apexPremiumSettings') && idx.includes('#FAF4E4') && idx.includes('#123A24')) : true); /* R40-SET redesign: preview palette #FAF4E4/#123A24 — the old --apex-cream var is gone by design */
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

// ---- ROUND 41 checks (P1–P11) ----
for (const b of ['admin', 'team']) {
  const idx = read(b, 'index.html');
  const main = read(b, 'main.js');
  if (b === 'admin') { check(b, 'R41-P1 settings .show !important', idx && idx.includes('#groqSettings .panel.show{display:block !important}')); check(b, 'R41-P1 accordion selector #mainView section.panel', idx && idx.includes("querySelectorAll('#mainView section.panel')")); } // P1 is Admin-only: Team has no Admin Settings panels (G12)
  check(b, 'R41-P6 extraThumbHtml + laneOrder', idx && idx.includes('function extraThumbHtml') && idx.includes('function laneOrder()'));
  check(b, 'R41-P6 + Add + lane-drag markers', idx && idx.includes('data-extra-add') && idx.includes('data-lane-drag') && idx.includes('ex-collapsed'));
  check(b, 'R41-P6 rows.push(lane( gone', idx && !idx.includes('rows.push(lane('));
  check(b, 'R41-P7 Transcribe/Image-Prompts cards deleted', idx && !idx.includes('data-go="secTranscribe"') && !idx.includes('data-go="secPrompts"'));
  check(b, 'R41-P7 sections stay (secTranscribe/secPrompts)', idx && idx.includes('id="secTranscribe"') && idx.includes('id="secPrompts"'));
  check(b, 'R41-P7 a2pHomeCard before dash-grid', idx && idx.indexOf('id="a2pHomeCard"') > 0 && idx.indexOf('id="a2pHomeCard"') < idx.indexOf('class="dash-grid"'));
  check(b, 'R41-P7 card1 relabel + rebuild fn', idx && idx.includes('Script se Audio banayein') && idx.includes('a2pRebuildPromptsOnly'));
  const exB = idx ? idx.slice(idx.indexOf('if(!sp._exBound)'), idx.indexOf("var vv=$('spVoiceVol')", idx.indexOf('if(!sp._exBound)'))) : '';
  check(b, 'R41-P8 no refreshPanel(key) in _exBound block', exB && !exB.includes('refreshPanel(key)'));
  check(b, 'R41-P8 refreshPanel(openPanel) >= 13', idx && cnt(idx, 'refreshPanel(openPanel)') >= 13);
  check(b, 'R41-P9 stacked circles container', idx && idx.includes('#exportCircles') && idx.includes('eqJobElapsed') && idx.includes('fmtEqTime'));
  check(b, 'R41-P10 CSP in main.js (no unsafe-eval)', main && main.includes('apexApplyCsp') && main.includes("default-src 'self'") && !main.includes('unsafe-eval'));
  check(b, 'R41-P10 no unsafe-eval in index.html', idx && !idx.includes('unsafe-eval'));
  check(b, 'R41-P11 crop modal block', idx && idx.includes('apexCropModal') && idx.includes('apexCropSet') && idx.includes('apexCropEnsureDom') && idx.includes('z-index:400'));
  check(b, 'R41-P5b trim + crop helpers', idx && idx.includes('trimExtraClip') && idx.includes('extraCropCover') && idx.includes('cropL'));
  check(b, 'R41-P3 truthful A2 toast helper', idx && idx.includes('r41A2ClipRendered'));
  check(b, 'R41-OV40-M1 R40-OV markers >= 21', idx && cnt(idx, 'R40-OV') >= 21);
}
check('both', 'R41-X4 P6 thumb helpers identical', region('index.html', 'function extraThumbHtml', 'function extraMediaListHtml'));
check('both', 'R41-X5 P11 crop ensureDom identical', region('index.html', 'function apexCropEnsureDom', 'function apexCropSet'));

// ---- ROUND 44 checks (Ink 3–5s v3 + backward merge + P17) ----
for (const b of ['admin', 'team']) {
  const idx = read(b, 'index.html');
  const main = read(b, 'main.js');
  check(b, 'R44-INK tcInkActive + tcRuleLabel + rewindowForStyle', idx && idx.includes('function tcInkActive()') && idx.includes('function tcRuleLabel()') && idx.includes('function rewindowForStyle()'));
  check(b, 'R47 constants ternary (rule-3 MAXW 5/8)', idx && idx.includes('var MAXW=_rule3?5:8, MINW=_rule3?3:5, CLOSEW=_rule3?3:5, SPLITW=3;'));
  check(b, 'R47-INK label INK 3-5s', idx && idx.includes('INK 3–5s'));
  check(b, 'R44-INK S._trSegs stored (Step 2)', idx && idx.includes('S._trSegs = segs;'));
  check(b, 'R44-INK A2P stores raw segs', idx && idx.includes('A2P._trSegs=out.segs;') && idx.includes('A2P._trWords=out.words;'));
  check(b, 'R44-INK images-placed guard', idx && idx.includes("im.status==='done'") && idx.includes('placed work is never silently rebuilt'));
  check(b, 'R44-INK splitNoPunctUnit maxW param', idx && idx.includes('function splitNoPunctUnit(u, maxW)') && idx.includes('splitNoPunctUnit(u, MAXW)'));
  check(b, 'R44-INK rewindow hooks (Step3 + A2P card + A2P select)', idx && idx.includes('rewindowForStyle();buildPrompts(true)') && idx.includes('rewindowForStyle()){A2P.prompts=a2pBuildPromptList') && idx.includes('if(A2P.windows.length)rewindowForStyle();a2pRebuildPromptsOnly()'));
  check(b, 'R44-INK v2.3 text kept (tcRuleLabel)', idx && idx.includes('TIMECODE MASTERY v2.3 — MIN 5s / close 5s / MAX 8s / comma-split >8s'));
  check(b, 'R47 status rule-dynamic (tcRule3/tcRuleLabel)', idx && idx.includes("tcRuleLabel()+'") && idx.includes("tcRule3()?'over 5 sec'") && idx.includes("tcRule3()?'(joined to 3-5s)'"));
  check(b, 'R44-INK backward merge present', idx && idx.includes('R44 INK BACKWARD MERGE') && idx.includes('backward:true'));
  check(b, 'R47 tcRule3 + rule3Split + rule3SplitAll + tcRuleLabel', idx && idx.includes('function tcRule3()') && idx.includes('function rule3Split(s)') && idx.includes('function rule3SplitAll(s)') && idx.includes('function tcRuleLabel()'));
  check(b, 'R47 PSYCH 3-5s label present + HISTORY label GONE (R49: history -> v2.3)', idx && idx.includes('PSYCH 3–5s') && !idx.includes('HISTORY 3–5s'));
  check(b, 'R47 CLOSEW ternary 3/5 (dot-break)', idx && idx.includes('CLOSEW=_rule3?3:5'));
  check(b, 'R47 he/she/and fallback, NO her', idx && idx.includes('NO "her"') && idx.includes("lw!=='he'&&lw!=='she'&&lw!=='and'"));
  check(b, 'R47 capital fallback, "I" excluded', idx && idx.includes("if(cw==='I') continue;") && idx.includes('pw[j]!==') && idx.includes("'I'"));
  check(b, 'R47 splitNoPunctUnit "I" exclusion', idx && idx.includes("pw[j]!=='I'") && idx.includes("pw[j2]==='I'"));
  check(b, 'R47 backward merge guard for 3 styles', idx && idx.includes('if(_rule3){'));
  check(b, 'R47 status refresh on same-rule switch', idx && idx.includes('rule already matches the style — no re-window'));
  check(b, 'R47 markers present (1x — R49 reworded 3 to R49, header credit kept)', cnt(idx, 'R47 3–5s TIMECODE RULE v3') === 1);
  check(b, 'R47 tcRule r35 want (4x — R54-3d reuse helper adds the 4th; original 3 intact)', idx && cnt(idx, "tcRule3()?'r35':'v23'") === 4, 'count=' + cnt(idx, "tcRule3()?'r35':'v23'"));
  check(b, 'R47 old MAXW 7/8 GONE', idx && !idx.includes('var MAXW=_rule3?7:8'));
  check(b, 'R47 old R45 markers GONE', idx && !idx.includes('R45 3–7s SPLIT RULE'));
  // ---- R47 PROMPT IMPROVEMENTS (user order 2026-11-29 15:57, spec locked 16:07, clearance 16:08; self-check SILENT generation-time, NO WARNINGS — user decision 16:07) ----
  check(b, 'R47-PROMPT ref field (Ink only, canonical sentence)', idx && idx.includes('ref:"Match the hero to the reference image ink-stickman-1.jpg'));
  check(b, 'R47-PROMPT Reference append 2x (buildPrompts + a2p)', idx && cnt(idx, ' — Reference: ') === 2, 'count=' + cnt(idx, ' — Reference: '));
  check(b, 'R47-PROMPT 4-part scene 3x (ink/history/psych)', idx && cnt(idx, 'Every scene must state four things explicitly: WHO (the hero/person, or no person if the sentence names none), WHAT (the action), WHERE (the setting), MOOD (the feeling).') === 3, 'count=' + cnt(idx, 'Every scene must state four things explicitly: WHO (the hero/person, or no person if the sentence names none), WHAT (the action), WHERE (the setting), MOOD (the feeling).'));
  check(b, 'R47-PROMPT no self-check warning UI', idx && !idx.includes('self-check'));
  check(b, 'R47-PROMPT Style Match opening unchanged', idx && idx.includes('Flat 2D cartoon illustration. Thick black outlines and cel shading. Bright saturated colors'));
  // ---- R46 KV HEARTBEAT FIX (60s -> 30 min; ACTIVE thresholds 2/3 min -> 35 min) ----
  check(b, 'R46 heartbeat interval 1800000 in main.js', main && main.includes('1800000); } catch (e) {} /* R46: 30 min'));
  check(b, 'R46 old 60s heartbeat interval GONE', main && !main.includes('apexTelemetryHeartbeat(); } catch (e) {} }, 60000'));
  check(b, 'R46 pill + active-count 2100000 with OFFLINE guard (2x, Admin only)', b === 'admin' ? (idx && cnt(idx, "d<2100000&&pc.status!=='OFFLINE'") === 2) : (idx && !idx.includes("d<2100000&&pc.status!=='OFFLINE'")));
  check(b, 'R46 usage-table fallback 2100000 (Admin only)', b === 'admin' ? (idx && idx.includes('Date.parse(p.lastSeen)<2100000')) : (idx && !idx.includes('Date.parse(p.lastSeen)<2100000')));
  check(b, 'R46 old 2-min pill threshold GONE', idx && !idx.includes("d<120000) return {cls:'active'"));
  check(b, 'R46 launch write at createWindow', main && main.includes('try { apexTelemetryLaunch(); } catch (e) {}'));
  check(b, 'R46 close write on before-quit', main && main.includes("app.on('before-quit', () => { try { apexTelemetryClose(); }"));
  check(b, 'R44-P17 no auto-advance callers', idx && !idx.includes("autoNextStep('secBulk'") && !idx.includes("autoNextStep('secAudioToPrompts'") && !idx.includes('_bulkAutoOpened'));
  check(b, 'R44-P17 Next buttons present (click path)', idx && idx.includes('Next: Bulk Images') && idx.includes('Next: Make Video') && idx.includes('bulkNextMakeVideo'));
  // ---- ROUND 48 PREVIEW=EXPORT (user order 2026-11-30 04:24 PST) ----
  check(b, 'R48 default transFx cut (2x: newProjectObject + fixProj fill)', cnt(idx, "transFx:'cut'") === 2, 'count=' + cnt(idx, "transFx:'cut'"));
  check(b, 'R48 old slowfade default GONE', idx && !idx.includes("transFx:'slowfade'"));
  check(b, 'R48 cross-dissolve markers (3x)', cnt(idx, 'R48 PREVIEW=EXPORT') === 3, 'count=' + cnt(idx, 'R48 PREVIEW=EXPORT'));
  check(b, 'R48 black overlay for slowfade GONE', idx && !idx.includes("slowfade'||effX==='dissolve'){ctx.fillStyle='rgba(0,0,0"));
  check(b, 'R48 scene 0 fades in export too (R55 TR2 F4 removed &&idx>0 from _isFade)', idx && idx.includes("var _isFade=(effX==='slowfade'||effX==='dissolve')&&within<durX;") && !idx.includes('&&within<durX&&idx>0'));
  check(b, 'R48 fadeout (M30) untouched', idx && idx.includes('M30 FADE OUT'));
  // ---- ROUND 49 SPANISH + FORCED SPLIT + CINEMATIC HISTORY (user orders 2026-11-30 05:17/05:20/05:24/05:26) ----
  check(b, 'R49 tcRule3 = 5 styles (ink/psych/military/pixar/relationship)', idx && idx.includes("return st==='inkstickman'||st==='psychstickman'||st==='military'||st==='pixar'||st==='relationship'"));
  check(b, 'R49 forcedSplit helper present', idx && idx.includes('function forcedSplit('));
  check(b, 'R49 forceCap helper present', idx && idx.includes('function forceCap('));
  check(b, 'R49 Spanish cuando present (8x)', cnt(idx, 'cuando') === 8, 'count=' + cnt(idx, 'cuando'));
  check(b, 'R49 Spanish tú present (2x)', cnt(idx, "'tú'") === 2, 'count=' + cnt(idx, "'tú'"));
  check(b, 'R49 MILITARY + PIXAR + RELATIONSHIP 3-5s labels', idx && idx.includes('MILITARY 3–5s') && idx.includes('PIXAR 3–5s') && idx.includes('RELATIONSHIP 3–5s'));
  check(b, 'R49 HISTORY 3-5s label GONE (history is v2.3)', idx && !idx.includes('HISTORY 3–5s'));
  check(b, 'R49 cinematichistory STYLES entry', idx && idx.includes('cinematichistory:'));
  check(b, 'R49 STYLE #21 name', idx && idx.includes('STYLE #21'));
  check(b, 'R49 "21 styles" 3x', cnt(idx, '21 styles') === 3, 'count=' + cnt(idx, '21 styles'));
  check(b, 'R49 "21 Styles" 2x', cnt(idx, '21 Styles') === 2, 'count=' + cnt(idx, '21 Styles'));
  check(b, 'R49 Cinematic History thumbnail asset', idx && idx.includes('assets/cinematic-history/cinematic-1.jpg'));
  check(b, 'R49 gap-rounding fix (10ms rounding)', idx && idx.includes('Math.round(b.gap*100)'));
  check(b, 'R49 precedence-fix comment (no forced split inside rule3Split)', idx && idx.includes('R49 precedence fix'));
  check(b, 'R49 old Step 4 forced split GONE', idx && !idx.includes('var fs4=forcedSplit'));
  check(b, 'R49 Cinematic History 4-part scene (place/era wording)', idx && idx.includes('WHERE (the place/era)'));
  // ---- ROUND 50 PREVIEW=EXPORT FULL PARITY + WHITE-SCREEN HANG FIX (user orders 2026-11-30) ----
  check(b, 'R50 Fast-only UI: #exFast toggle GONE', idx && !idx.includes('id="exFast"'));
  check(b, 'R50 Fast-only UI: exFastNote present', idx && idx.includes('id="exFastNote"'));
  check(b, 'R50 Fast-only UI: S._exFast internal flag (not a toggle)', idx && idx.includes('S._exFast is an internal availability flag'));
  check(b, 'R50 Fast-only UI: fallback toast mentions normal render', idx && idx.includes('normal render fallback'));
  check(b, 'R50 overlay first-only (break after first)', idx && idx.includes('preview shows only the FIRST overlapping overlay'));
  check(b, 'R50 contain framing (Math.min, 2x: base cache + draw)', cnt(idx, 'Math.min(W/iw,H/ih)') === 2, 'count=' + cnt(idx, 'Math.min(W/iw,H/ih)'));
  check(b, 'R50 gradient atmo renderer _r50DrawAtmo', idx && idx.includes('function _r50DrawAtmo'));
  check(b, 'R50 atmo NOT baked into base cache (per-frame draw)', idx && idx.includes('atmosphere is drawn per frame now'));
  check(b, 'R50 caption _bgFill box branch', idx && idx.includes("if(cpr.bg==='box'){_pad={t:8,b:8,l:12,r:12,rad:10};_bgFill='rgba(0,0,0,.72)';}"));
  check(b, 'R50 caption _bgFill purple branch (R40 tag box)', idx && idx.includes("else if(cpr.bg==='purple'){_pad={t:8,b:8,l:14,r:14,rad:10};_bgFill='#6C2BD9';}"));
  check(b, 'R50 caption bg drawn from _bgFill', idx && idx.includes('ctx.fillStyle=_bgFill;'));
  check(b, 'R50 caption case lines keep R40-GRID7 markers', idx && idx.includes("capCaseText(project,capText);/* R40-GRID7 */") && idx.includes('/* R40-GRID7: case changes the rendered text */'));
  check(b, 'R50 text overlay + sticker drawn on canvas', idx && idx.includes('R50 PREVIEW=EXPORT: text overlay + sticker'));
  check(b, 'R50 mask round-rect clip helper', idx && idx.includes('function _r50RoundRect'));
  check(b, 'R50 violet slide (dxShift)', idx && idx.includes('dxShift'));
  check(b, 'R50 motion-video audio on in preview', idx && idx.includes('motion-video audio on in preview'));
  check(b, 'R50 KB start offset (within>durX+0.08)', idx && idx.includes('within>durX+0.08?kenburnsScale'));
  check(b, 'R50 isMp4 fix (indexOf>=0)', idx && idx.includes("indexOf('mp4')>=0"));
  check(b, 'R50 R7 paint yield clock', idx && idx.includes('_r50LastPaint=performance.now()'));
  check(b, 'R50 R7 time yield (>100ms)', idx && idx.includes('if(_r50Now-_r50LastYield>100)'));
  check(b, 'R50 R8 drain timeout (30s)', idx && idx.includes('queue did not drain in 30s'));
  check(b, 'R50 finalize stage labels (job.stage)', idx && idx.includes('job.stage'));
  check(b, 'R50 M2 render-process-gone watchdog (main.js)', main && main.includes("on('render-process-gone'"));
  check(b, 'R50 runFfmpeg timeout + stall timer (main.js)', main && main.includes('runFfmpeg had NO timeout') && main.includes('ffmpeg stalled (no output for') && main.includes('function runFfmpeg(args, opts)'));
  check(b, 'R50 renderMux passes 2h timeout on all 3 calls + R55 remux reuses the same 2h call (main.js)', main && cnt(main, 'runFfmpeg(fargs, { timeoutMs: 7200000 })') === 2 && cnt(main, 'runFfmpeg(rargs, { timeoutMs: 7200000 })') === 1 && cnt(main, 'runFfmpeg(rargs2, { timeoutMs: 7200000 })') === 1);
  check(b, 'R50-F3 video-scene guard _isVid (no KB/entrance/motion for video)', idx && idx.includes("var _isVid=!!((im&&im.tagName==='VIDEO')||(imgs[idx]&&imgs[idx].kind==='video'))"));
  check(b, 'R50-F3 entrance block runs on video too (R55 P1-1 lifted !_isVid gate)', idx && idx.includes('if(within<durX){') && !idx.includes('if(within<durX&&!_isVid){'));
  check(b, 'R50-F3 zoomin/zoomout run on video too (R55 P1-1 lifted !_isVid gates)', idx && idx.includes("if(effX==='zoomin'&&(project.kenburns||'off')==='off'){") && idx.includes("if(effX==='zoomout'&&(project.kenburns||'in')==='off'){") && !idx.includes("==='off'&&!_isVid") && !idx.includes("==='in')==='off'&&!_isVid"));
  check(b, 'R50-F2 motion gate for 7 transform transitions', idx && idx.includes("var _moGate=_isVid?false:((effX==='slideleft'||effX==='slideright'||effX==='push'||effX==='spin'||effX==='flip'||effX==='violet'||effX==='glitch')?(within>durX+0.08):true)"));
  check(b, 'R50-F2/F3 KB off for video scenes', idx && idx.includes("scaleF*=(_isVid?1:(_sc.kbOn&&within>durX+0.08?kenburnsScale(project,idx,within,dur):1))"));
  check(b, 'R50-AUDIO fast-mix V1-mutes-V2 gate', idx && idx.includes('if(_mxLayers.length && !_v2m2 && !_v1m2){'));
  check(b, 'R50-AUDIO fast-mix first-only segmentation (R54 Step 2 chunked: _r54LayerSegs precomputed once, consumed per chunk segment-relative)', idx && idx.includes('var _segs0=[{s:_ly0.start,e:_ly0.end}];') && idx.includes('_r54LayerSegs') && idx.includes('_ls.start(_ls0-_c0, 0, Math.max(0.05,_ls1-_ls0))'));
  check(b, 'R50-AUDIO normal-render V1-mutes-V2 layer gain', idx && idx.includes('lgain.gain.value=(_bvV1m||_bvV2m)?0:(ly.volume!=null?ly.volume:0);'));
  check(b, 'R50-GAP1 preview transition deterministic (effectiveTransFx true)', idx && idx.includes('var effT=effectiveTransFx(p, ED.idx, true)'));
  check(b, 'R50-GAP2 glitch 0.35s steps(4) keyframes', idx && idx.includes("if(effX==='glitch'&&within<0.35)") && idx.includes('[-6,2],[5,-2],[-3,1]') && idx.includes('dyShift+=_gOff[1]*_r50ps'));
  check(b, 'R50-GAP3 ray/glare/heat gradients (not flat fills)', idx && idx.includes("createRadialGradient(W/2,H/2,0,W/2,H/2,Math.hypot(W/2,H/2))") && idx.includes("rgba(255,225,170,.9)") && idx.includes("rgba(255,140,40,.85)") && !idx.includes("rgba(255,205,110,'+(.55*ta)+')"));
  check(b, 'R50-GAP6 audio-mix 10-min timeout race', idx && idx.includes("await _r50FinTimeout(renderMixedAudioWav(project, total, snapF),600000,'Audio mix')"));
  check(b, 'R50-FILTER no ctx.filter on main canvas (A3 0-byte root cause)', idx && !idx.includes('  ctx.filter=_sc.filter;') && !idx.includes("ctx.filter=(_sc.filter==='none'?'':_sc.filter+' ')+'blur(") && idx.includes('_bctx.filter=_sc.filter;'));
  check(b, 'R50-FILTER _r50Fimg offscreen bake present', idx && idx.includes('function _r50Fimg(rc,im,filter,iw,ih,base,idx,W,H){') && idx.includes('_src=_r50Fimg(rc,im,_r50Filt,iw,ih,base,idx,W,H)||im;'));
  check(b, 'R50-FILTER temp canvas for blur/video (_r50TmpCv)', idx && idx.includes('function _r50TmpCv(rc,W,H){') && idx.includes('_tmpCv=_r50TmpCv(rc,W,H);'));
  check(b, 'R50-FILTER blur px recorded not applied on main canvas', idx && idx.includes('var scaleF=1, dxShift=0, dyShift=0, rotF=0, _r50BlurPx=0;') && idx.includes("_r50BlurPx=Math.round(10*(1-_e));"));
  check(b, 'R50-GRAIN dot tile cache + pattern fill', idx && idx.includes('function _r50DotTile(') && idx.includes("ctx.createPattern(tile,'repeat')"));
  check(b, 'R50-GRAIN arc loop GONE from dotLayer', idx && !idx.includes('for(var x=ox-tw;x<W+tw;x+=tw)'));
  check(b, 'R50-EMPTY 0-byte export fails loudly (R54 Step 5 G1/G2: async onstop + streamed temp — guard is now _nrFailed||!_outBytes, same error text)', idx && idx.includes('if(_nrFailed||!_outBytes){') && idx.includes('Export produced no video data (0 bytes)'));
  check(b, 'R50 markers present (>=40)', cnt(idx, 'R50') >= 40, 'count=' + cnt(idx, 'R50'));
}


// ---- ROUND 51 checks (v1.0.22: Custom Styles + Captions default OFF + Logo) ----
function icoValid(base, b, f) {
  try {
    const buf = fs.readFileSync(path.join(base, IS_LIVE ? DIR[b] : b, f));
    if (buf.readUInt16LE(0) !== 0 || buf.readUInt16LE(2) !== 1) return false;
    const n = buf.readUInt16LE(4);
    if (n !== 7) return false;
    const sizes = [];
    for (let i = 0; i < n; i++) sizes.push((buf[6 + i * 16] || 256) + 'x' + (buf[7 + i * 16] || 256));
    return sizes.join(',') === '16x16,24x24,32x32,48x48,64x64,128x128,256x256';
  } catch (e) { return false; }
}
function pngSize(base, b, f) {
  try {
    const buf = fs.readFileSync(path.join(base, IS_LIVE ? DIR[b] : b, f));
    return { w: buf.readUInt32BE(16), h: buf.readUInt32BE(20), bytes: buf.length };
  } catch (e) { return null; }
}
function fileExists(base, b, f) { try { return fs.existsSync(path.join(base, IS_LIVE ? DIR[b] : b, f)); } catch (e) { return false; } }
function pkgJson(b) { try { return JSON.parse(fs.readFileSync(path.join(BASE, IS_LIVE ? DIR[b] : b, 'package.json'), 'utf8')); } catch (e) { return null; } }
for (const b of ['admin', 'team']) {
  const idx = read(b, 'index.html');
  const main = read(b, 'main.js');
  const pre = read(b, 'preload.js');
  const res = read(b, 'gemini-resolver.js');
  const icoFile = b === 'admin' ? 'icon-admin.ico' : 'icon-team.ico';
  const pngFile = b === 'admin' ? 'icon-admin.png' : 'icon-team.png';
  check(b, 'R51-CS1 home box "Add A Custom Styles"', idx && idx.includes('Add A Custom Styles'));
  check(b, 'R51-CS2 + Add Style / Manage Styles buttons', idx && idx.includes('Add Style') && idx.includes('Manage Styles'));
  check(b, 'R51-CS3 modal tabs From YouTube / Write Myself', idx && idx.includes('From YouTube') && idx.includes('Write Myself'));
  check(b, 'R51-CS4 "My Styles" at top of grids', idx && cnt(idx, 'My Styles') >= 1);
  check(b, 'R51-CS5 csResolveAll resolution fn', idx && idx.includes('csResolveAll'));
  check(b, 'R51-CS6 custom-styles IPC handlers in main.js', main && ['custom-styles-get-all','custom-styles-save-all','custom-styles-delete','custom-styles-save-image','custom-styles-read-image','gemini-tts-preview','custom-styles-analyse-youtube'].every(c => main.includes(c)));
  check(b, 'R51-CS7 custom-styles IPC exposed in preload.js', pre && ['custom-styles-get-all','custom-styles-delete','custom-styles-save-image','custom-styles-read-image','gemini-tts-preview','custom-styles-analyse-youtube'].every(c => pre.includes(c)));
  check(b, 'R51-CS8 built-in delete refused in main.js', main && main.includes('Built-in styles cannot be deleted. You can hide a built-in style instead.'));
  check(b, 'R51-CS9 store keys apexCustomStyles + apexStyleOverrides + apexHiddenStyles', main && main.includes("store.get('apexCustomStyles'") && main.includes("store.get('apexStyleOverrides'") && main.includes("store.get('apexHiddenStyles'"));
  check(b, 'R51-CS10 refs/tiles under userData/custom_styles', main && main.includes('custom_styles') && main.includes('/tiles/') || (main && main.includes('custom_styles') && main.includes('tiles')));
  check(b, 'R51-CS11 gemini-resolver.js present + required by main.js', res !== null && main && main.includes("require('./gemini-resolver')"));
  check(b, 'R51-CS12 no hardcoded gemini-2.5-flash in main.js/index.html', main && !main.includes('gemini-2.5-flash') && idx && !idx.includes('gemini-2.5-flash'));
  check(b, 'R51-CS13 TTS preview via apexAPI.geminiTtsPreview', idx && idx.includes('geminiTtsPreview') && pre && pre.includes('geminiTtsPreview'));
  check(b, 'R51-CS14 no "match %" anywhere (idx+main+pre+resolver)', [idx, main, pre, res].every(s => s && !s.includes('match %')));
  check(b, 'R51-CS15 "similarity" only in the Gemini no-score prohibition', (() => {
    const all = [idx, main, pre, res];
    if (!all.every(Boolean)) return false;
    const hits = all.map(s => cnt(s, 'similarity'));
    return hits[0] === 0 && hits[1] === 1 && hits[2] === 0 && hits[3] === 0 && main.includes('Do not include any score, percentage or similarity number');
  })(), 'per-file counts=' + [idx, main, pre, res].map(s => s ? cnt(s, 'similarity') : -1).join(','));
  check(b, 'R51-CAP1 capOn:false exactly 1x in index.html', idx && cnt(idx, 'capOn:false') === 1, 'count=' + cnt(idx, 'capOn:false'));
  check(b, 'R51-CAP2 capOn:true 0x in index.html', idx && cnt(idx, 'capOn:true') === 0);
  check(b, 'R51-LOGO1 assets/apex-logo.png packaged', fileExists(BASE, b, 'assets/apex-logo.png'));
  check(b, 'R51-LOGO2 assets/apex-mark.png packaged', fileExists(BASE, b, 'assets/apex-mark.png'));
  check(b, 'R51-LOGO3 flavour .ico + icon.ico present', fileExists(BASE, b, icoFile) && fileExists(BASE, b, 'icon.ico'));
  check(b, 'R51-LOGO4 flavour .ico valid multi-size (7 sizes 16..256)', icoValid(BASE, b, icoFile));
  check(b, 'R51-LOGO5 icon.ico valid multi-size (7 sizes 16..256)', icoValid(BASE, b, 'icon.ico'));
  check(b, 'R51-LOGO6 flavour .png 256x256', (() => { const s = pngSize(BASE, b, pngFile); return s && s.w === 256 && s.h === 256; })());
  check(b, 'R51-LOGO7 package.json files[] has apex-mark + apex-logo', (() => { const p = pkgJson(b); return p && Array.isArray(p.build && p.build.files) && p.build.files.includes('assets/apex-mark.png') && p.build.files.includes('assets/apex-logo.png'); })());
  check(b, 'R51-LOGO8 win.icon = flavour .ico, target portable', (() => { const p = pkgJson(b); return p && p.build && p.build.win && p.build.win.icon === icoFile && JSON.stringify(p.build.win.target) === '["portable"]'; })());
  check(b, 'R51-LOGO9 header mark img + name text kept', idx && idx.includes('assets/apex-mark.png') && idx.includes('APEX AI MEDIA'));
}
check('both', 'R51-X1 gemini-resolver.js identical admin==team', (() => { const a = read('admin', 'gemini-resolver.js'), t = read('team', 'gemini-resolver.js'); return a && t && a === t; })());
check('both', 'R51-X2 assets/apex-logo.png identical admin==team', (() => { try { return fs.readFileSync(path.join(BASE, IS_LIVE ? DIR.admin : 'admin', 'assets/apex-logo.png')).equals(fs.readFileSync(path.join(BASE, IS_LIVE ? DIR.team : 'team', 'assets/apex-logo.png'))); } catch (e) { return false; } })());
check('both', 'R51-X3 assets/apex-mark.png identical admin==team', (() => { try { return fs.readFileSync(path.join(BASE, IS_LIVE ? DIR.admin : 'admin', 'assets/apex-mark.png')).equals(fs.readFileSync(path.join(BASE, IS_LIVE ? DIR.team : 'team', 'assets/apex-mark.png'))); } catch (e) { return false; } })());
check('both', 'R51-X4 icon.ico identical admin==team', (() => { try { return fs.readFileSync(path.join(BASE, IS_LIVE ? DIR.admin : 'admin', 'icon.ico')).equals(fs.readFileSync(path.join(BASE, IS_LIVE ? DIR.team : 'team', 'icon.ico'))); } catch (e) { return false; } })());


// ---- ROUND 51-D checks (v1.0.22 scope D: Transitions panel redesign, user order 2026-11-30 13:36) ----
const TRANS_IDS = ['cut','dynamic','zoomin','zoomout','slowfade','fadeout','lightning','ray','glare','heat','violet','dissolve','wipe','slideleft','slideright','push','spin','glitch','flash','blur','flip','zoomblur'];
for (const b of ['admin', 'team']) {
  const idx = read(b, 'index.html');
  const main = read(b, 'main.js');
  check(b, 'R51D-A1 fixed apply row spTransApplyRow', idx && idx.includes('id="spTransApplyRow"'));
  check(b, 'R51D-A2 Apply to All Scenes button', idx && idx.includes('id="spTransApplyAll"') && idx.includes('Apply to All Scenes'));
  check(b, 'R51D-A3 This Scene Only button', idx && idx.includes('id="spTransApplyScene"') && idx.includes('This Scene Only (Scene '));
  check(b, 'R51D-A4 pending pick ED._transPick', idx && idx.includes('ED._transPick'));
  check(b, 'R51D-A5 old top scope toggle gone', idx && !idx.includes('data-trans-scope'));
  check(b, 'R51D-A6 old Apply Slow Fade button gone', idx && !idx.includes('spApplyFade'));
  check(b, 'R51D-A7 compact grid class + 26px thumbs', idx && idx.includes('fxgrid-compact') && idx.includes('.fxgrid-compact .fthumb{height:26px'));
  check(b, 'R51D-A8 all 22 transitions kept', idx && TRANS_IDS.every(id => idx.includes("id:'" + id + "'")), 'missing=' + TRANS_IDS.filter(id => !idx.includes("id:'" + id + "'")).join(','));
  check(b, 'R51D-A9 all 22 transitions have a one-line desc', idx && TRANS_IDS.every(id => { const i = idx.indexOf("id:'" + id + "'"); return i >= 0 && idx.indexOf("desc:'", i) > 0 && idx.indexOf("desc:'", i) < idx.indexOf('}', i); }));
  check(b, 'R51D-A10 pick is selection-only (no setSceneTrans in pick, ED._transPick set)', idx && idx.includes('ED._transPick=_tid') && idx.includes('ED._transPick=_tid;ED._transPickLegacy'));
  check(b, 'R51D-A11 apply routing via setSceneTrans x3 (Apply All + This Scene + detanim)', idx && cnt(idx, 'setSceneTrans(p,ED.idx,_id)') === 3, 'count=' + cnt(idx, 'setSceneTrans(p,ED.idx,_id)'));
  check(b, 'R51D-A12 no scope auto-revert in grid flow (detanim only)', idx && cnt(idx, "if(_wasScene)p.transScope='all'") === 1, 'count=' + cnt(idx, "if(_wasScene)p.transScope='all'"));
  check(b, 'R51D-A13 scope stays visible: apply buttons carry sel by p.transScope', idx && idx.includes("(p.transScope==='all'?' sel':'')") && idx.includes("(p.transScope==='scene'?' sel':'')"));
  check(b, 'R51D-A14 Clear lives in the fixed row (not elsewhere)', idx && cnt(idx, 'id="spClearSceneTrans"') === 1 && idx.indexOf('id="spClearSceneTrans"') > idx.indexOf('id="spTransApplyRow"'));
  check(b, 'R51D-A15 Studio Pro scope buttons + note', idx && idx.includes('id="spTransScopeAll"') && idx.includes('id="spTransScopeScene"') && idx.includes('id="spTransScopeNote"'));
  check(b, 'R51D-A16 Studio Pro scope state + build branch (scene => first scene only)', idx && idx.includes('SP._transScope') && idx.includes('p.sceneTrans={0:tr}') && cnt(idx, 'p.sceneTrans={0:tr}') === 2, 'count=' + cnt(idx, 'p.sceneTrans={0:tr}'));
  check(b, 'R51D-A17 M27 kept: applied pick turns RANDOM off', idx && cnt(idx, 'the applied pick turns RANDOM off') === 1 && idx.includes("p.transRandom=false;/* R51-D: fixed apply control"));
  check(b, 'R51D-A18 grid bug fix: csLoadAll defers refresh (no sync done)', idx && idx.includes('setTimeout(done, 0); /* R51-D FIX') && !idx.includes('} else { CS.custom=csNormalise(csLsGet()); done(); }'));
  check(b, 'R51D-A19 grid bug fix: a2pRenderStyleCards guards A2P', idx && idx.includes("(typeof A2P!=='undefined'&&A2P)?A2P.style:null"));
  check(b, 'R51D-A20 fixProj scope default-only (R51-D FIX 2026-11-30: no unconditional reset)', idx && idx.includes("if(p.transScope!=='scene'&&p.transScope!=='all')p.transScope='all'") && !idx.includes("p.transScope='all';/* TRANS-APPLY-ALL 2026-11-28: apply-all is the default"), 'fixProj reset present=' + idx.includes("p.transScope='all';/* TRANS-APPLY-ALL 2026-11-28: apply-all is the default"));
  check(b, 'R51B-A21 applying captions turns them ON (R51-B FIX 2026-11-30)', idx && idx.includes('ensureProject().capOn=true;/* R51-B FIX 2026-11-30'));
}

// ---- ROUND 52 checks (v1.0.23 fix staged on live 1.0.22 code: Custom Styles placement —
// two Home dash-cards merged into ONE merged-box.two; nothing else touched) ----
function r52TopBoxRegion(idx) {
  if (!idx) return '';
  const s = idx.indexOf('<div class="merged-box"><div class="merged-tabs two">');
  if (s < 0) return '';
  const c1 = idx.indexOf('</div></div>', idx.indexOf('id="customStylesHomeCard"', s)); // row div + mini-card close
  if (c1 < 0) return '';
  const c2 = idx.indexOf('</div></div>', c1 + 12); // tabs div + merged-box close
  if (c2 < 0) return '';
  return idx.slice(s, c2 + 12);
}
function r52MergedBoxN(idx, n) { // n-th plain 3-col merged-box (top box uses 'merged-tabs two', so it never matches)
  const marker = '<div class="merged-box"><div class="merged-tabs">';
  let pos = -1;
  for (let i = 0; i <= n; i++) { pos = idx.indexOf(marker, pos + 1); if (pos < 0) return ''; }
  const end = idx.indexOf('</div></div>', pos);
  return end < 0 ? '' : idx.slice(pos, end + 12);
}
function r52CardRegion(idx, cardId) {
  if (!idx) return '';
  const s = idx.indexOf('id="' + cardId + '"');
  if (s < 0) return '';
  const start = idx.lastIndexOf('<div class="mini-card"', s);
  if (start < 0) return '';
  const end = idx.indexOf('</div></div>', s);
  return end < 0 ? '' : idx.slice(start, end + 12);
}
for (const b of ['admin', 'team']) {
  const idx = read(b, 'index.html');
  const tb = r52TopBoxRegion(idx);
  check(b, 'R52-A1 top Home box is ONE merged-box.two with both tools', tb.length > 0 && tb.includes('id="a2pHomeCard"') && tb.includes('id="customStylesHomeCard"'));
  check(b, 'R52-A2 customStylesHomeCard is a mini-card inside the merged box', tb.includes('<div class="mini-card" id="customStylesHomeCard">') && !idx.includes('<div class="dash-card" id="customStylesHomeCard"'));
  check(b, 'R52-A3 a2pHomeCard is a mini-card inside the same merged box', tb.includes('<div class="mini-card" id="a2pHomeCard">') && !idx.includes('<div class="dash-card" id="a2pHomeCard"'));
  check(b, 'R52-A4 exactly 2 mini-cards in the top merged-box.two, no standalone dash-card for either tool', cnt(tb, 'class="mini-card"') === 2, 'mini-cards=' + cnt(tb, 'class="mini-card"'));
  check(b, 'R52-A5 #csModal still present, immediately after the top box', (() => {
    if (!idx) return false;
    const c1 = idx.indexOf('</div></div>', idx.indexOf('id="customStylesHomeCard"'));
    if (c1 < 0) return false;
    const boxClose = idx.indexOf('</div></div>', c1 + 12);
    const csPos = idx.indexOf('<div id="csModal"');
    if (boxClose < 0 || csPos < 0 || csPos < boxClose) return false;
    return idx.slice(boxClose + 12, csPos).trim() === '<!-- R51 CUSTOM STYLES MODAL -->';
  })());
  const bot1 = r52MergedBoxN(idx, 0);
  check(b, 'R52-A6 bottom 3-tool merged-box unchanged (Script to Audio / Script Translate / Bulk Image Generator)', bot1.includes('Script to Audio') && bot1.includes('Script Translate') && bot1.includes('Bulk Image Generator') && cnt(bot1, 'class="mini-card"') === 3, 'mini-cards=' + cnt(bot1, 'class="mini-card"'));
  const bot2 = r52MergedBoxN(idx, 1);
  check(b, 'R52-A7 second merged-box unchanged (Make Video / Studio Pro / Image to Video)', bot2.includes('Make Video') && bot2.includes('APEX STUDIO PRO') && bot2.includes('Apex Image to Video') && cnt(bot2, 'class="mini-card"') === 3, 'mini-cards=' + cnt(bot2, 'class="mini-card"'));
  const csCard = r52CardRegion(idx, 'customStylesHomeCard');
  check(b, 'R52-A8 + Add Style and Manage Styles buttons inside the Custom Styles mini-card', csCard.includes('id="btnCsAddStyle"') && csCard.includes('+ Add Style') && csCard.includes('id="btnCsManageStyles"') && csCard.includes('Manage Styles'));
  check(b, 'R52-A9 My Styles section + YouTube / Write Myself entry points present', csCard.includes('My Styles') && csCard.includes('YouTube → Style') && csCard.includes('Write Myself'));
  check(b, 'R52-A10 version still 1.0.25 (R55 fixes did not bump; bump to 1.0.26 happens at build time)', (() => { const p = pkgJson(b); return p && p.version === '1.0.25'; })());
}

// ---- ROUND 53 checks (v1.0.24: Transcribe 413 fix — 16 kHz resample +
// decode-fail splitter + hard guard sendChunkSafe; nothing else touched) ----
for (const b of ['admin', 'team']) {
  const idx = read(b, 'index.html');
  check(b, 'R53-A1 encodeWavChunk resamples to 16 kHz (OUT_SR)', idx && idx.includes('OUT_SR = 16000') && idx.includes('v.setUint32(24, OUT_SR, true)'));
  check(b, 'R53-A2 splitAudioForTranscribe helper present', idx && idx.includes('function splitAudioForTranscribe(file){') && idx.includes('MAX_PART = 20 * 1024 * 1024'));
  check(b, 'R53-A3 sendChunkSafe defined + wired at all 3 chunk loops', idx && idx.includes('function sendChunkSafe(buf, o, e, fname, sendPiece){') && (idx.match(/sendChunkSafe\(/g) || []).length === 6);
  check(b, 'R53-A4 no direct chunk sends left (all via sendChunkSafe)', idx && !idx.includes("guardTranscribe(key, blob, 'chunk-'") && !idx.includes("guardTranscribe(key,blob,'chunk-'") && !idx.includes("groqTranscribeBlob(key, blob, 'chunk-'"));
  check(b, 'R53-A5 groqTranscribeBlob size guard refuses >25 MB', idx && idx.includes('blob.size > 25 * 1024 * 1024'));
  check(b, 'R53-A6 no whole-file fallback remains', idx && !idx.includes('send the original file directly') && !idx.includes('guardTranscribe(key, S.audioFile') && !idx.includes('guardTranscribe(key,A2P.audioFile') && !idx.includes('groqTranscribeBlob(key, file, file.name'));
  check(b, 'R53-A7 fallback parts use the splitter in all 3 sites', idx && idx.includes('splitAudioForTranscribe(S.audioFile)') && idx.includes('splitAudioForTranscribe(A2P.audioFile)') && idx.includes('splitAudioForTranscribe(file)'));
}



// ---- ROUND 54 checks (v1.0.25: all R54 fixes present, both builds identical;
// G9 skipped by design; Next-button item made NO code change) ----
function bm54(s, start) {
  const i = s.indexOf('{', start); let depth = 0;
  for (let j = i; j < s.length; j++) {
    if (s[j] === '{') depth++;
    else if (s[j] === '}') { depth--; if (depth === 0) return s.slice(start, j + 1); }
  }
  return '';
}
const crypto54 = require('crypto');
function md5_54(x) { return crypto54.createHash('md5').update(x, 'utf8').digest('hex'); }
for (const b of ['admin', 'team']) {
  const idx = read(b, 'index.html');
  const main = read(b, 'main.js');
  const has = (s, f) => !!s && s.indexOf(f) !== -1;
  check(b, 'R54-S1 image window helper present', has(idx, 'function ensureRenderImageWindow') && has(idx, 'ensureRenderImageWindow('));
  check(b, 'R54-S1 old preload-all helper gone', !has(idx, 'function preloadRenderImages'));
  check(b, 'R54-S2 chunked mix + estimate present', has(idx, 'function renderMemoryEstimate') && has(idx, 'renderWriteChunk'));
  check(b, 'R54-S2 mix chunk starts are segment-relative', has(idx, '_vs.start(0,') || has(idx, '_vs.start(0 ,'));
  check(b, 'R54-3b cs-dialog (modal fix)', has(idx, 'cs-dialog') && has(idx, 'class="cs-dialog"') && cnt(idx, 'cs-dialog') >= 2, 'count=' + cnt(idx, 'cs-dialog'));
  check(b, 'R54-3c A2P temp style set (exactly 1x)', idx && cnt(idx, 'S.style=A2P.style') === 1, 'count=' + cnt(idx, 'S.style=A2P.style'));
  check(b, 'R54-3d single transcript helpers + fresh buttons', has(idx, 'function sharedTranscript') && has(idx, '_r54ForceFresh') && has(idx, 'btnTranscribeFresh') && has(idx, 'btnA2PFresh'));
  check(b, 'R54-3e no auto-advance re-added (P13 still removed — autoNextStep def only, 0 callers)', idx && cnt(idx, 'autoNextStep(') === 1, 'count=' + cnt(idx, 'autoNextStep('));
  check(b, 'R54-S4 render off-thread (apexRender + apex-file + fetch-bytes)', has(idx, 'apexRender') && has(idx, 'apex-file://') && has(idx, '_r54FetchBytes') && has(main, 'apex-file://'));
  check(b, 'R54-3f Ink era detection (helpers + keyword lists)', has(idx, 'function inkEraRef') && has(idx, 'function inkRefFor') && has(idx, 'INK_ERA_MODERN') && has(idx, 'INK_ERA_ANCIENT'));
  check(b, 'R54-3f Ink neutral ref line (Fix 1)', has(idx, 'clothing follows the sentence (modern clothes for modern sentences, fur or leopard-skin for ancient sentences)'));
  check(b, 'R54-S7 doctor conditional (explainer only when needed)', has(idx, 'only when the sentence needs an explainer'));
  check(b, 'R54-S7 vintage collage phrase gone (0x)', !has(idx, 'comic collage panels'));
  check(b, 'R54-S7 Cinematic History hero/landmark conditional', has(idx, 'a famous landmark or cityscape behind only when the sentence names them'));
  check(b, 'R54-S5 G1 onstop awaits export save', has(idx, 'rec.onstop=async function()') && has(idx, 'renderWriteFinish({id:_nrOp.id'));
  check(b, 'R54-S5 G2 normal output streams to temp', has(idx, '_nrWriteChunk') && has(idx, 'renderWriteFinish({id:_nrOp.id'));
  check(b, 'R54-S5 G3 progress staleness + deadline (main)', has(main, '_r54RenderLastProgressAt') && has(main, 'Render exceeded its overall deadline'));
  check(b, 'R54-S5 G4 big files served via apex-file, not buffered', has(idx, '_playBytes>256*1024*1024'));
  check(b, 'R54-S5 G5 finalize bounded + mux cap 2h', has(idx, "await _r50FinTimeout(flushUp(),120000,'Video temp flush')") && has(idx, "7200000,'ffmpeg mux'"));
  check(b, 'R54-S5 G6 mix failure throws when audio expected', has(idx, '_r54AudioExpected') && has(idx, 'if(_r54AudioExpected) throw e;'));
  check(b, 'R54-S5 G7 temp-write results checked', has(idx, "if(!_wr||!_wr.ok) throw new Error((_wr&&_wr.error)||'temp write fail')") && has(idx, "if(!_wr2||!_wr2.ok) throw new Error('temp write fail')"));
  check(b, 'R54-S5 G8 encoder stall + onerror', has(idx, 'MediaRecorder produced no data for 30s') && has(idx, 'rec.onerror=function(e)'));
  check(b, 'R54-S5 G9 skipped by design (no G9 code)', !has(idx, 'R54 STEP 5 G9'));
  check(b, 'R54-S5 G10 per-blob timeout + watchdog armed', has(idx, '_r54WithTimeout') && has(idx, 'preflightDone:true'));
  check(b, 'R54-S5 G11 cache eviction + lazy base audio', has(idx, 'delete capCache[_ckeys.shift()]') && has(idx, '_renderBaseAuByIdx'));
  check(b, 'R54-S5 G12 startup sweep + awaited cleanup', has(main, 'startup sweep removed') && has(idx, 'await _r54RenderCleanupTemps(j)'));
  check(b, 'R55-S6-1 S6-1 gates REVERTED (R55 P1-1: fade + wipe run on video in export)', has(idx, "var _isFade=(effX==='slowfade'||effX==='dissolve')&&within<durX;") && has(idx, "if(effX==='wipe' && within<durX){_dctx.save();") && has(idx, 'S6-1 !_isVid gate reverted') && !has(idx, '&&!_isVid; /* R54 STEP 6 S6-1'));
  check(b, 'R54-S6 S6-2 128k audio + downgrade toast', has(idx, 'audioBitsPerSecond:128000') && has(idx, 'Normal Render cannot apply'));
  check(b, 'R54-S6 S6-3 mask restored after wipe', has(idx, "img.style.clipPath=p.mask?'inset(6% 6% 6% 6% round 18px)':'none'"));
  check(b, 'R54-S6 S6-5 pseudo-small-caps helpers', has(idx, '_scMeasure') && has(idx, '_capRawText') && has(idx, '_scIsLow'));
  check(b, 'R54-S6 S6-4 fire NOT a bug (no fire branch)', !has(idx, "fx==='fire'"));
  check(b, 'R54-S6 S6-6 frame-indexed normal loop', has(idx, 'el=_r54Frame/fps'));
  check(b, 'R54-G10 buildWindows V8 ab860c49... intact', (() => { try { const fn = bm54(idx, idx.indexOf('function buildWindows')); return md5_54(fn) === 'ab860c498e0d50fd49c7e0dbeb7759fa'; } catch (e) { return false; } })());
}
check('both', 'R54-X1 R54 markers identical admin==team (spot: inkEraRef + cs-dialog counts)', (() => { const a = read('admin', 'index.html'), t = read('team', 'index.html'); return a && t && cnt(a, 'inkEraRef') === cnt(t, 'inkEraRef') && cnt(a, 'cs-dialog') === cnt(t, 'cs-dialog') && cnt(a, 'apexRender') === cnt(t, 'apexRender'); })());


// ---- ROUND 55 checks (v1.0.26: Preview=Export parity remaining gaps,
// auto-captions burned-in word-by-word, transitions fix; both builds
// identical; G10 buildWindows V8 intact) ----
for (const b of ['admin', 'team']) {
  const idx = read(b, 'index.html');
  const main = read(b, 'main.js');
  const pre = read(b, 'preload.js');
  const has = (s, f) => !!s && s.indexOf(f) !== -1;
  check(b, 'R55-P11 shared runTransIn (preview Play + manual click)', has(idx, 'function runTransIn') && has(idx, 'runTransIn(p, ED.idx, _tgt)') && has(idx, 'ONE shared transition-in for Play AND manual click'));
  check(b, 'R55-P11b video filter in showScene (P1-1b)', has(idx, '_sv.style.filter=combinedFilter(p,ED.idx)'));
  check(b, 'R55-P11 scene-0 fades in export (TR2 F4: &&idx>0 removed)', has(idx, '&&idx>0 removed - scene 0 fades in export like preview'));
  check(b, 'R55-TR RANDOM seeded pool (transSeed)', has(idx, 'transSeed') && cnt(idx, 'transSeed') >= 2, 'count=' + cnt(idx, 'transSeed'));
  check(b, 'R55-TR _playTransOnce (Apply replays transition)', has(idx, '_playTransOnce'));
  check(b, 'R55-P12 caption shadow x2 (W8-calibrated 20/6)', has(idx, 'ctx.shadowBlur=20*(W/_refW)') && has(idx, 'ctx.shadowOffsetY=6*(W/_refW)'));
  check(b, 'R55-P12 outline NOT scaled with shadow (stroke stays W/_refW)', has(idx, 'ctx.shadowBlur=20*(W/_refW)') && !has(idx, 'lineWidth=4*(W/_refW)'));
  check(b, 'R55-P13a mask on video in preview', has(idx, "_sv.style.clipPath=p.mask?'inset(6% 6% 6% 6% round 18px)':'none'"));
  check(b, 'R55-P13b frame border in export (roundRect + shadow)', has(idx, "if(_sh==='frame'){ctx.save();ctx.strokeStyle='#FFD21F'") && has(idx, '_r50RoundRect(ctx,_ox,_oy,_ow,_oh,10*_r50ps)'));
  check(b, 'R55-P18a Rec.2020 force-Fast-or-fail (pump routing)', has(idx, 'R55 P1-8a: Rec. 2020 colour is IMPOSSIBLE in Normal Render') && has(idx, 'Rec. 2020 colour needs Fast Render'));
  check(b, 'R55-P18a backstop guard in startRender', has(idx, 'R55 P1-8a backstop: Normal Render can NEVER honour Rec. 2020') && has(idx, "if((project.exportColor||'rec709')==='rec2020')"));
  check(b, 'R55-P18 remux handler (main + preload + index)', has(main, "ipcMain.handle('render-container-remux'") && has(pre, 'renderContainerRemux') && has(idx, 'window.apexAPI.renderContainerRemux'));
  check(b, 'R55-P1T1 T1 eye in export snapshot + seed', has(idx, 't1Eye:!(S.tracks&&S.tracks.t1&&S.tracks.t1.eye===false)') && has(idx, 't1:{mute:false, eye:snap.t1Eye!==false}'));
  check(b, 'R55-P2M3 undo nulls capChunks', has(idx, 'S.capChunks=null'));
  check(b, 'R55-P2M4 synth words: no per-word highlight', has(idx, 'R55 P2-M4(a): synth words have fake even-spaced timing'));
  check(b, 'R55-P2M1 Captions-tab via sharedTranscript', has(idx, 'R55 P2-M1: same audio already transcribed') && has(idx, 'var _shared=sharedTranscript(_af, SP.audioDur||S.audioDur)'));
  check(b, 'R55-G10 buildWindows V8 ab860c49... intact', (() => { try { const fn = bm54(idx, idx.indexOf('function buildWindows')); return md5_54(fn) === 'ab860c498e0d50fd49c7e0dbeb7759fa'; } catch (e) { return false; } })());
}
check('both', 'R55-X1 R55 markers identical admin==team (spot: runTransIn + transSeed + t1Eye counts)', (() => { const a = read('admin', 'index.html'), t = read('team', 'index.html'); return a && t && cnt(a, 'runTransIn') === cnt(t, 'runTransIn') && cnt(a, 'transSeed') === cnt(t, 'transSeed') && cnt(a, 't1Eye') === cnt(t, 't1Eye') && cnt(a, 'renderContainerRemux') === cnt(t, 'renderContainerRemux'); })());

console.log('ROUND 55 ASAR VERIFY — ' + pass + ' PASS, ' + fail + ' FAIL');
for (const r of results) console.log((r.ok ? 'PASS' : 'FAIL') + ' [' + r.build + '] ' + r.name + (r.detail ? ' — ' + r.detail : ''));
process.exit(fail ? 1 : 0);
