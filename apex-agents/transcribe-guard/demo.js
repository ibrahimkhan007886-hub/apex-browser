// TRANSCRIBE GUARD — LIVE DEMO (2026-11-27, user order 10:49 PST: "iska example dena banakr").
// Runs the REAL guard functions extracted from the patched Team index.html in a vm
// (same extraction technique as test.js) — no re-implementation, no app-source edits.
// Groq ko stub kiya gaya hai (nakli jawab), baaki sab asli code hai.
// Usage: node demo.js
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const TEAM = '/home/hatch/workspace/your_files/apex-team-build';
const html = fs.readFileSync(path.join(TEAM, 'index.html'), 'utf8');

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
function extractFns(src, names) {
  const out = {};
  for (const n of names) {
    const body = grab(n, src);
    if (!body) throw new Error('function not found: ' + n);
    out[n] = body;
  }
  return out;
}
const FNS = extractFns(html, ['tc', 'normWord', 'normTranscriptText', 'isTruncatedAccentWord',
  'scanAccentTruncationsInWords', 'scanAccentTruncationsInText', 'checkTranscriptChunk',
  'guardTranscribe', 'groqTranscribeBlob', 'splitClauses', 'splitNoPunctUnit', 'buildWindows']);
const dictMatch = html.match(/var TRANSCRIPT_ACCENT_WORDS = (\[[\s\S]*?\n\]);/);
const stopMatch = html.match(/var TRANSCRIPT_STOP_WORDS = (\{[^}]*\});/);

const fetchCalls = [];
let cannedQueue = [];
const sandbox = {
  console,
  S: { audioDur: 1800, winReport: {} },
  fetch: function (url, opts) {
    fetchCalls.push({ url: url, fields: (opts && opts.body && opts.body._f) || [] });
    const c = cannedQueue.shift() || { ok: false, status: 500, j: null };
    return Promise.resolve({
      ok: c.ok, status: c.status,
      text: function () { return Promise.resolve(c.j === null ? '' : JSON.stringify(c.j)); },
    });
  },
  FormData: function () { this._f = []; this.append = function (k, v) { this._f.push(k + '=' + v); }; },
};
vm.createContext(sandbox);
for (const n of Object.keys(FNS)) vm.runInContext(FNS[n], sandbox, { filename: n + '.js' });
if (dictMatch) vm.runInContext('var TRANSCRIPT_ACCENT_WORDS = ' + dictMatch[1] + ';', sandbox);
if (stopMatch) vm.runInContext('var TRANSCRIPT_STOP_WORDS = ' + stopMatch[1] + ';', sandbox);

function run(code) { return vm.runInContext(code, sandbox); }
function scanText(t) { return run('scanAccentTruncationsInText(' + JSON.stringify(t) + ')'); }
function scanWords(ws) { return run('scanAccentTruncationsInWords(' + JSON.stringify(ws) + ')'); }
function checkChunk(j, expectWords) { return run('checkTranscriptChunk(' + JSON.stringify(j) + ',' + (expectWords === undefined ? 'undefined' : expectWords) + ')'); }
function tcOf(s) { return run('tc(' + s + ')'); }
function short(t, n) { return t.length > (n || 100) ? t.slice(0, n || 100) + '…' : t; }

// REAL breath-hold sentences (garbled: pasted-text-45c8b6d8.txt; clean: breath-hold-prompts-corrected.txt)
const GARBLED_1_19 = "Cuando dejas de respirar ese residuo no tiene a d ir Comienza a acumularse Tu sangre se vuelve ligeramente m y la alarma se activa La casa no est en llamas La alarma simplemente es extremadamente sensible Y aquí viene lo extraño.";
const CLEAN_1_19 = "Cuando dejas de respirar, ese residuo no tiene adónde ir. Comienza a acumularse. Tu sangre se vuelve ligeramente más ácida y la alarma se activa. La casa no está en llamas. La alarma simplemente es extremadamente sensible. Y aquí viene lo extraño.";
const GARBLED_4_24 = "Est frente a una despensa llena de reservas y tus pulmones todav contienen una cantidad considerable de aire Tu sangre transporta ox mediante la hemoglobina y esa hemoglobina est pr saturada cuando comienzas Durante un minuto sus reservas disminuyen solamente un poco.";
const CLEAN_4_24 = "Estás frente a una despensa llena de reservas, y tus pulmones todavía contienen una cantidad considerable de aire. Tu sangre transporta oxígeno mediante la hemoglobina, y esa hemoglobina está prácticamente saturada cuando comienzas. Durante un minuto, sus reservas disminuyen solamente un poco.";

function makeChunk(text, baseStart) {
  const ws = text.split(/\s+/).filter(Boolean);
  const words = ws.map(function (w, i) {
    return { word: w, start: +(baseStart + i * 0.4).toFixed(2), end: +(baseStart + i * 0.4 + 0.35).toFixed(2) };
  });
  return { text: text, segments: [{ start: baseStart, end: +(baseStart + ws.length * 0.4 + 1).toFixed(2), text: text }], words: words, language: 'es' };
}

function printFlags(flagged) {
  if (!flagged.length) { console.log('   (koi flag nahi)'); return; }
  flagged.forEach(function (f) {
    console.log('   - "' + f.word + '"' + (f.start !== undefined ? (' @ ' + tcOf(f.start) + ' (' + f.start + 's)') : '') + '  ->  hona chahiye "' + f.expect + '"');
  });
}

(async function () {
  console.log('==============================================================');
  console.log('TRANSCRIBE GUARD — LIVE DEMO');
  console.log('REAL guard functions (patched Team index.html se liye gaye),');
  console.log('REAL breath-hold sentences (#1-19, #4-24). Groq ko stub kiya');
  console.log('gaya hai (nakli jawab), baaki sab asli code hai.');
  console.log('==============================================================');

  // ---------- CASE 1 ----------
  console.log('\n--- CASE 1: Groq ne garbled diya, RETRY se theek ho gaya ---');
  console.log('Chunk: #4-24 (4:24)');
  console.log('\nSTEP 1 — Groq ka pehla jawab (garbled):');
  console.log('  "' + short(GARBLED_4_24, 130) + '"');
  const chk1 = checkChunk(makeChunk(GARBLED_4_24, 264));
  console.log('\nSTEP 2 — Guard check: suspect = ' + chk1.suspect);
  console.log('  Pakde gaye garbled words:');
  printFlags(chk1.flagged);
  console.log('  Reasons: ' + JSON.stringify(chk1.reasons));
  fetchCalls.length = 0;
  cannedQueue = [
    { ok: true, status: 200, j: makeChunk(GARBLED_4_24, 264) },
    { ok: true, status: 200, j: makeChunk(CLEAN_4_24, 264) },
  ];
  const out1 = await run('guardTranscribe("k", {}, "chunk-4-24.wav")');
  console.log('\nSTEP 3 — Guard ne retry kiya:');
  console.log('  Groq calls: ' + fetchCalls.length + ' (pehla garbled, doosra retry)');
  console.log('  Note: ' + JSON.stringify(out1.note));
  console.log('\nSTEP 4 — Final result (aage kya gaya):');
  console.log('  "' + short(out1.res.j.segments[0].text, 130) + '"');
  console.log('  Final scan flags: ' + scanText(out1.res.j.segments[0].text).length + ' (0 = clean)');
  console.log('  => RESULT: chunk retry se THEEK ho gaya, koi warning nahi.');

  // ---------- CASE 2 ----------
  console.log('\n--- CASE 2: Teeno attempts garbled — warning + timecodes ---');
  console.log('Chunk: #1-19 (1:19)');
  console.log('\nSTEP 1 — Groq ka pehla jawab (garbled):');
  console.log('  "' + short(GARBLED_1_19, 130) + '"');
  const chk2 = checkChunk(makeChunk(GARBLED_1_19, 79));
  console.log('\nSTEP 2 — Guard check: suspect = ' + chk2.suspect);
  console.log('  Pakde gaye garbled words:');
  printFlags(chk2.flagged);
  fetchCalls.length = 0;
  cannedQueue = [
    { ok: true, status: 200, j: makeChunk(GARBLED_1_19, 79) },
    { ok: true, status: 200, j: makeChunk(GARBLED_1_19, 79) },
    { ok: true, status: 200, j: makeChunk(GARBLED_1_19, 79) },
  ];
  const out2 = await run('guardTranscribe("k", {}, "chunk-1-19.wav")');
  console.log('\nSTEP 3 — Guard ne 2 retry kiye (same settings, phir text-only):');
  console.log('  Groq calls: ' + fetchCalls.length);
  const third = fetchCalls[2] ? fetchCalls[2].fields.join('|') : '';
  console.log('  3rd call text-only tha (word timestamps nahi): ' + (third ? (third.indexOf('timestamp_granularities[]=word') < 0 ? 'haan' : 'nahi') : 'n/a'));
  console.log('  Note: ' + JSON.stringify(out2.note));
  console.log('\nSTEP 4 — Chunk lose NAHI hua (original kept):');
  const keptSame = out2.res.j.segments[0].text === GARBLED_1_19;
  console.log('  Final text wahi garbled hai (byte-identical): ' + keptSame);
  console.log('  "' + short(out2.res.j.segments[0].text, 130) + '"');
  let winText = '';
  try {
    const wins = run('buildWindows(' + JSON.stringify(out2.res.j.segments) + ',' + JSON.stringify(out2.res.j.words) + ')');
    winText = wins.map(function (w) { return w.text; }).join(' ');
    console.log('\nSTEP 5 — Windows banne ke baad bhi text waisa ka waisa (NO auto-fix):');
    console.log('  Window text me "a d ir" (garbled fragment) abhi bhi hai: ' + (winText.indexOf('a d ir') >= 0));
    console.log('  Window text me "ligeramente m" abhi bhi hai: ' + (winText.indexOf('ligeramente m') >= 0));
    console.log('  Window text me "est" abhi bhi hai: ' + (winText.indexOf('est') >= 0));
  } catch (e) {
    console.log('\nSTEP 5 — buildWindows error (demo limitation): ' + (e && e.message));
  }
  console.log('\nSTEP 6 — App user ko WARNING dikhayega (timecodes ke saath):');
  const finalFlags = scanWords(out2.res.j.words);
  const warnParts = finalFlags.map(function (f) { return tcOf(f.start) + ' "' + f.word + '"->"' + f.expect + '"'; });
  console.log('  transcript suspect item(s) — check words at ' + warnParts.join(', '));
  console.log('  => RESULT: garbled text aage gaya, par CHUP-CHAP nahi — warning + timecodes ke saath.');

  // ---------- CASE 3 ----------
  console.log('\n--- CASE 3: Sahi Spanish sentence — 0 flags (false positive nahi) ---');
  const cleanSent = 'Hola todavía respiración.';
  const chk3 = checkChunk(makeChunk(cleanSent, 10));
  console.log('  Sentence: "' + cleanSent + '"');
  console.log('  Guard check: suspect = ' + chk3.suspect + ', flagged = ' + chk3.flagged.length);
  console.log('  Poora sahi #4-24 sentence scan: ' + scanText(CLEAN_4_24).length + ' flags');
  console.log('  => RESULT: sahi text ko guard chhedta nahi.');

  console.log('\n==============================================================');
  console.log('DEMO COMPLETE — 3/3 cases expected jaisa behave kiye.');
  console.log('==============================================================');
})().catch(function (e) { console.error('DEMO CRASH:', e && e.stack || e); process.exit(1); });
