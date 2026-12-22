// Round 27 asar verify — checks EXTRACTED asars in /tmp/asar-r27/{admin,team}.
// Usage: node verify-asar-r27.js
// Markers are real code identifiers (the Edge TTS patch uses no EDG-Mn labels).
'use strict';
const fs = require('fs');
const path = require('path');
const BASE = '/tmp/asar-r27';
let pass = 0, fail = 0;
const results = [];
function check(build, name, ok, detail) {
  results.push({ build, name, ok: !!ok, detail: detail || '' });
  if (ok) pass++; else fail++;
}
function read(b, f) {
  try { return fs.readFileSync(path.join(BASE, b, f), 'utf8'); } catch (e) { return null; }
}
for (const b of ['admin', 'team']) {
  const idx = read(b, 'index.html');
  const main = read(b, 'main.js');
  const edge = read(b, 'edge-tts.js');
  check(b, 'E1 edge-tts.js present', edge !== null);
  const voices = edge ? (edge.match(/[a-z]{2}-[A-Z]{2}-[A-Za-z]+Neural/g) || []) : [];
  const uniq = [...new Set(voices)];
  check(b, 'E2 12 Edge voices in edge-tts.js', uniq.length === 12, uniq.length + ' unique: ' + uniq.join(','));
  check(b, 'E3 EDGE_VOICE_OPTIONS 12 in index.html', idx && (idx.match(/edge:[a-z]{2}-[A-Z]{2}-[A-Za-z]+Neural/g) || []).length >= 12, 'matches=' + (idx ? (idx.match(/edge:[a-z]{2}-[A-Z]{2}-[A-Za-z]+Neural/g) || []).length : 0));
  check(b, 'E4 optgroup FREE — Edge TTS (no key)', idx && idx.includes('FREE — Edge TTS (no key)'));
  check(b, 'E5 apex-edge-tts-chunk handler in main.js', main && main.includes("ipcMain.handle('apex-edge-tts-chunk'"));
  check(b, 'E6 edgeTtsChunk IPC call in index.html (gen+preview)', idx && (idx.match(/apexAPI\.edgeTtsChunk/g) || []).length >= 2, 'calls=' + (idx ? (idx.match(/apexAPI\.edgeTtsChunk/g) || []).length : 0));
  check(b, 'E7 offline error Internet needed in edge-tts.js', edge && edge.includes('Internet needed'));
  check(b, 'E8 isEdgeVoice + EDGE_VOICE_DEFAULTS', idx && idx.includes('function isEdgeVoice') && idx.includes('EDGE_VOICE_DEFAULTS'));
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
  check(b, 'G1 Groq voices untouched (troy etc.)', idx && idx.includes("voice") && idx.includes('troy'));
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
console.log('ROUND 27 ASAR VERIFY — ' + pass + ' PASS, ' + fail + ' FAIL');
for (const r of results) console.log((r.ok ? 'PASS' : 'FAIL') + ' [' + r.build + '] ' + r.name + (r.detail ? ' — ' + r.detail : ''));
process.exit(fail ? 1 : 0);
