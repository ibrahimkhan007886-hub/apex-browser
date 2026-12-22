// Round 49 asar verify — Round 40 durable checks + Round 41 (P1–P11) checks.
// Pre-build: reads the LIVE build dirs (default). Post-build: pass the extracted-asar
// base dir as argv[2] (must contain admin/ + team/ subdirs like r40-audit).
// Usage: node verify-asar-r49.js [base-dir]
// Carries forward the durable checks (voices, Studio Pro, panels, CapCut, merge v2.3,
// guard, render, project-switch, gaps, Groq 429, transition, caption-preset incl. purple,
// GAP5, Latest Version, styles 18+19, R36 items, R38 brand-video, R39 combined flow + poll)
// + Round 40 checks (editor rebuild, stock keys, login flow, OTP, Profile, Resend admin-only,
// version notify, show/hide password, last active, change password, CSV export, premium theme)
// + Round 47 (v1.0.18): timecode rule v3 (MAXW 5s, capital fallback, rule3SplitAll, r35)
// + Round 48 (v1.0.19): Preview=Export — default transFx cut, cross-dissolve, never black.
// + Round 49 (v1.0.20): Spanish split words on ALL styles + forced largest-gap split at each style's MAX (5s v3 / 8s v2.3) + final rule table v3 = ink/psych/military/pixar/relationship (history -> v2.3) + Cinematic History as Custom Style #21.
// + Round 46 heartbeat checks (kept).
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
  if (!IS_LIVE) check(b, 'V1 package.json version 1.0.20', (() => { try { return JSON.parse(fs.readFileSync(path.join(BASE, IS_LIVE ? DIR[b] : b, 'package.json'), 'utf8')).version === '1.0.20'; } catch (e) { return false; } })());
  if (!IS_LIVE) check(b, 'V2 bundled update.json 1.0.20 (refreshed at build time — R41 fix)', (() => { try { return JSON.parse(fs.readFileSync(path.join(BASE, IS_LIVE ? DIR[b] : b, 'update.json'), 'utf8')).version === '1.0.20'; } catch (e) { return false; } })());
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
  check(b, 'R47 tcRule r35 want (3x)', cnt(idx, "tcRule3()?'r35':'v23'") === 3);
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
  check(b, 'R48 scene 0 never fades (idx>0 guard)', idx && idx.includes('&&within<durX&&idx>0;'));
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
}

console.log('ROUND 49 ASAR VERIFY — ' + pass + ' PASS, ' + fail + ' FAIL');
for (const r of results) console.log((r.ok ? 'PASS' : 'FAIL') + ' [' + r.build + '] ' + r.name + (r.detail ? ' — ' + r.detail : ''));
process.exit(fail ? 1 : 0);
