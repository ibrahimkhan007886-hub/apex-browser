// TRANSCRIBE GUARD — focused test (2026-11-27, user permission 10:11 PST).
// Runs the REAL guard functions extracted from the patched index.html in a vm
// (same extraction idea as timecode-merge/test.js) — no re-implementation.
// Usage: node test.js [build-dir]  (default: Team build; Admin checked too)
// Exit 0 = all pass; exit 1 = any fail.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const vm = require('vm');
const { execFileSync } = require('child_process');

const TEAM = '/home/hatch/workspace/your_files/apex-team-build';
const ADMIN = '/home/hatch/workspace/your_files/apex-admin-build';
const buildDir = process.argv[2] || TEAM;
const html = fs.readFileSync(path.join(buildDir, 'index.html'), 'utf8');

const results = [];
function check(id, desc, ok, detail) {
  results.push({ id, desc, ok: !!ok, detail: detail || '' });
  console.log((ok ? 'PASS' : 'FAIL') + ' ' + id + ' — ' + desc + (detail ? ' | ' + detail : ''));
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

// ---- extract top-level functions by brace-matching (like render-speed grab) ----
// Slicing to the next `^function` breaks for guardTranscribe: the next
// top-level function after it is normWord, far past the click handler.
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
  'guardTranscribe', 'groqTranscribeBlob', 'splitClauses', 'splitNoPunctUnit', 'tcInkActive', 'tcRule3', 'tcRuleEmber', 'buildWindows']);
// R56 TEST-ONLY FIX (2026-12-07): buildWindows now calls tcRuleEmber() (authorized R56 Ember Ink 8–12s rule) — extracted into the vm sandbox; S.style unset here so it returns false and the v2.3 path is exercised unchanged. No product code touched.
// dict + stoplist are extracted separately by regex below.
const dictMatch = html.match(/var TRANSCRIPT_ACCENT_WORDS = (\[[\s\S]*?\n\]);/);
const stopMatch = html.match(/var TRANSCRIPT_STOP_WORDS = (\{[^}]*\});/);

// ---- sandbox ----
const fetchCalls = [];
let cannedQueue = [];
const sandbox = {
  console,
  S: { audioDur: 600 },
  fetch: function (url, opts) {
    fetchCalls.push({ url, fields: (opts && opts.body && opts.body._f) || [] });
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

function scanText(t) { return vm.runInContext('scanAccentTruncationsInText(' + JSON.stringify(t) + ')', sandbox); }
function scanWords(ws) { return vm.runInContext('scanAccentTruncationsInWords(' + JSON.stringify(ws) + ')', sandbox); }
function checkChunk(j, expectWords) {
  return vm.runInContext('checkTranscriptChunk(' + JSON.stringify(j) + ',' + (expectWords === undefined ? 'undefined' : expectWords) + ')', sandbox);
}

// ================= A — accent scan TRUE positives (garbled tokens) =================
const TRUNC_CASES = [
  ['todav', 'todavía'], ['ox', 'oxígeno'], ['pr', 'prácticamente'],
  ['respiraci', 'respiración'], ['coraz', 'corazón'], ['tambi', 'también'],
  ['generaci', 'generación'], ['mu', 'muñeca'], ['di', 'dióxido'],
  ['prop', 'propósito'], ['evoluci', 'evolución'], ['f', 'fácil'],
  ['est', 'está'], ['t', 'todavía'],
];
TRUNC_CASES.forEach(function (c, i) {
  const r = scanText(c[0]);
  // expect is indicative only (first dict match) — the flag is what matters.
  // "pr" may name "práctica" instead of "prácticamente", "f" may name
  // "fábrica" instead of "fácil": both are valid truncations of the token.
  check('A' + (i + 1), 'scan flags "' + c[0] + '" as truncated (' + c[1] + ' family)',
    r.length === 1 && r[0].expect.indexOf(c[0]) === 0, JSON.stringify(r));
});
{
  const r = scanWords([{ word: 'todav', start: 1.2, end: 1.6 }, { word: 'respiraci', start: 2.0, end: 2.9 }]);
  check('A15', 'scanWords keeps times + expects',
    r.length === 2 && r[0].start === 1.2 && r[0].expect === 'todavía' && r[1].expect === 'respiración', JSON.stringify(r));
}

// ================= B — NO false positives =================
const CORRECT = ['todavía', 'oxígeno', 'respiración', 'prácticamente', 'propósito', 'dióxido',
  'generación', 'evolución', 'corazón', 'también', 'más', 'muñeca', 'quimiorreceptores',
  'carotídeos', 'fácil', 'difícil', 'después', 'está', 'estás', 'sí', 'tú', 'qué', 'cómo',
  'vaso', 'bazo', 'mayor', 'comprender', 'avisar', 'extra', 'monta', 'recordar',
  'mostrar', 'recibir', 'preferir', 'deber', 'as', 'si', 'su', 'se', 'a', 'ni', 'el',
  'la', 'en', 'de', 'un', 'con', 'por', 'esta', 'todo', 'para'];
{
  const bad = [];
  CORRECT.forEach(function (w) { const r = scanText(w); if (r.length) bad.push(w + '->' + r[0].expect); });
  check('B1', 'correct Spanish words never flagged (' + CORRECT.length + ' words)', bad.length === 0, bad.join(', '));
}
{
  const en = 'The program is practical and the heart rate increases after sixty. ' +
    'A still image shows the doctor explaining the practice of breathing slowly.';
  check('B2', 'English narration: 0 flags', scanText(en).length === 0, JSON.stringify(scanText(en)));
}
{
  // Ground truth: the CORRECT breath-hold script (4,663 words) must scan 100% clean.
  const script = fs.readFileSync('/home/hatch/workspace/your_files/breath-hold-respira-script.txt', 'utf8');
  const r = scanText(script);
  check('B3', 'full correct breath-hold script: 0 flags', r.length === 0, JSON.stringify(r.slice(0, 10)));
}
{
  // Dict must contain the observed words and NOT the false-positive stems.
  const dict = vm.runInContext('TRANSCRIPT_ACCENT_WORDS', sandbox);
  const want = ['todavía', 'oxígeno', 'respiración', 'prácticamente', 'propósito', 'dióxido',
    'generación', 'evolución', 'corazón', 'también', 'más', 'muñeca', 'carotídeos'];
  const missing = want.filter(function (w) { return dict.indexOf(w) < 0; });
  const banned = ['mayoría', 'extraña', 'extraño', 'comprenderás', 'mostraré', 'recordarás',
    'recibirás', 'avisaría', 'preferiría', 'debería'];
  const present = banned.filter(function (w) { return dict.indexOf(w) >= 0; });
  check('B4', 'dict has observed words (' + dict.length + ' words)', missing.length === 0, 'missing: ' + missing.join(','));
  check('B5', 'dict excludes false-positive stems', present.length === 0, 'present: ' + present.join(','));
}

// ================= C — checkTranscriptChunk =================
function makeJ(segTexts, wordList, topText) {
  const segs = segTexts.map(function (t, i) { return { start: i * 5, end: i * 5 + 4.5, text: t }; });
  const words = (wordList || []).map(function (w, i) { return { word: w, start: +(i * 0.4).toFixed(2), end: +(i * 0.4 + 0.35).toFixed(2) }; });
  return { text: topText !== undefined ? topText : segTexts.join(' '), segments: segs, words: words, language: 'es' };
}
{
  const j = makeJ(['Hola todavía respiración.'], ['Hola', 'todavía', 'respiración.']);
  const c = checkChunk(j);
  check('C1', 'clean chunk: not suspect', !c.suspect && c.flagged.length === 0, JSON.stringify(c));
}
{
  const j = makeJ(['Hola todav respiraci.'], ['Hola', 'todav', 'respiraci.']);
  const c = checkChunk(j);
  check('C2', 'garbled chunk (segments+words identically truncated): suspect + flagged',
    c.suspect && c.flagged.length === 2 && c.flagged[0].expect === 'todavía', JSON.stringify(c));
}
{
  const j = makeJ(['Uno dos tres cuatro cinco seis siete ocho nueve diez.'],
    ['Uno', 'dos', 'tres', 'cuatro', 'cinco', 'seis']);
  const c = checkChunk(j);
  check('C3', 'count mismatch segments(10) vs words(6): suspect',
    c.suspect && c.reasons.some(function (r) { return r.indexOf('segments-words-count') === 0; }), JSON.stringify(c.reasons));
}
{
  const j = makeJ(['Hola todavía.'], []);
  const c = checkChunk(j);
  check('C4', 'segments without words: suspect (no word timestamps)',
    c.suspect && c.reasons.indexOf('no word timestamps') >= 0, JSON.stringify(c.reasons));
}
{
  // top-level text clean while segments+words garbled -> still suspect via flagged words
  const j = makeJ(['Hola todav.'], ['Hola', 'todav'], 'Hola todavía.');
  const c = checkChunk(j);
  check('C5', 'top text clean but segments garbled: suspect', c.suspect && c.flagged.length === 1, JSON.stringify(c));
}
{
  const j = makeJ(['Hola todavía.'], []);
  j.words = undefined;
  const c = checkChunk(j, false);
  check('C6', 'text-only retry chunk (expectWords=false): not suspect', !c.suspect, JSON.stringify(c));
}
{
  const c = checkChunk(null);
  check('C7', 'null JSON: not suspect, no crash', !c.suspect, JSON.stringify(c));
}

// ================= D — guardTranscribe retry logic (stubbed fetch) =================
function cleanJ() { return makeJ(['Hola todavía respiración.'], ['Hola', 'todavía', 'respiración.']); }
function garbledJ() { return makeJ(['Hola todav respiraci.'], ['Hola', 'todav', 'respiraci.']); }
function textOnlyJ() { const j = makeJ(['Hola todavía respiración.'], []); j.words = undefined; return j; }
async function runGuard() {
  return vm.runInContext('guardTranscribe("k", {}, "chunk-1.wav")', sandbox);
}
(async function () {
  // D1: clean first try -> 1 call, no note
  fetchCalls.length = 0; cannedQueue = [{ ok: true, status: 200, j: cleanJ() }];
  let out = await runGuard();
  check('D1', 'clean chunk: 1 fetch, no retry, note null',
    fetchCalls.length === 1 && out.note === null && out.res.ok, 'calls=' + fetchCalls.length);
  // D2: suspect -> clean retry -> retried-clean
  fetchCalls.length = 0; cannedQueue = [{ ok: true, status: 200, j: garbledJ() }, { ok: true, status: 200, j: cleanJ() }];
  out = await runGuard();
  check('D2', 'garbled then clean retry: 2 calls, note retried-clean',
    fetchCalls.length === 2 && out.note && out.note.status === 'retried-clean', 'calls=' + fetchCalls.length + ' note=' + JSON.stringify(out.note));
  // D3: suspect, suspect, text-only clean -> retried-text-only, 3rd call has NO word granularity
  fetchCalls.length = 0;
  cannedQueue = [{ ok: true, status: 200, j: garbledJ() }, { ok: true, status: 200, j: garbledJ() }, { ok: true, status: 200, j: textOnlyJ() }];
  out = await runGuard();
  const thirdFields = fetchCalls[2] ? fetchCalls[2].fields.join('|') : '';
  check('D3', 'garbled x2 then text-only clean: 3 calls, note retried-text-only',
    fetchCalls.length === 3 && out.note && out.note.status === 'retried-text-only', 'calls=' + fetchCalls.length + ' note=' + JSON.stringify(out.note && out.note.status));
  check('D4', 'text-only retry drops word granularity',
    thirdFields.indexOf('timestamp_granularities[]=segment') >= 0 && thirdFields.indexOf('timestamp_granularities[]=word') < 0, thirdFields);
  // D5: text-only retry also garbled -> still retried-text-only with flagged words
  fetchCalls.length = 0;
  cannedQueue = [{ ok: true, status: 200, j: garbledJ() }, { ok: true, status: 200, j: garbledJ() }, { ok: true, status: 200, j: garbledJ() }];
  out = await runGuard();
  check('D5', 'all 3 garbled: note retried-text-only, flagged kept',
    out.note && out.note.status === 'retried-text-only' && out.note.flagged.length === 2, JSON.stringify(out.note));
  // D6: first response !ok (429) -> no retry, res passed through
  fetchCalls.length = 0; cannedQueue = [{ ok: false, status: 429, j: { error: 'rate' } }];
  out = await runGuard();
  check('D6', 'first call 429: no retry, res.ok false', fetchCalls.length === 1 && !out.res.ok && out.res.status === 429, 'calls=' + fetchCalls.length);
  // D7: retry1 !ok -> fall back to original, note retry-failed
  fetchCalls.length = 0;
  cannedQueue = [{ ok: true, status: 200, j: garbledJ() }, { ok: false, status: 500, j: null }];
  out = await runGuard();
  check('D7', 'retry1 500: original kept, note retry-failed',
    fetchCalls.length === 2 && out.note && out.note.status === 'retry-failed' && out.res.j.segments[0].text.indexOf('todav') >= 0,
    'calls=' + fetchCalls.length + ' note=' + JSON.stringify(out.note && out.note.status));
  // D8: retry2 !ok -> fall back to original, note retry-failed
  fetchCalls.length = 0;
  cannedQueue = [{ ok: true, status: 200, j: garbledJ() }, { ok: true, status: 200, j: garbledJ() }, { ok: false, status: 500, j: null }];
  out = await runGuard();
  check('D8', 'retry2 500: original kept, note retry-failed', fetchCalls.length === 3 && out.note && out.note.status === 'retry-failed', 'calls=' + fetchCalls.length);
  // D9: text-only retry with NO segments -> fall back to original (never lose the chunk)
  fetchCalls.length = 0;
  const noSegJ = { text: 'Hola todavía.', segments: [], words: [] };
  cannedQueue = [{ ok: true, status: 200, j: garbledJ() }, { ok: true, status: 200, j: garbledJ() }, { ok: true, status: 200, j: noSegJ }];
  out = await runGuard();
  check('D9', 'text-only retry without segments: original kept, note retry-failed',
    out.note && out.note.status === 'retry-failed' && out.res.j.segments.length === 1, JSON.stringify(out.note && out.note.status));

  // ================= E — end-to-end with buildWindows (T24 passthrough lock) =================
  function runWindows(segs, words, audioDur) {
    const sb = { S: { audioDur: audioDur || 60 }, console };
    vm.createContext(sb);
    for (const n of ['tc', 'normWord', 'splitClauses', 'splitNoPunctUnit', 'tcInkActive', 'tcRule3', 'tcRuleEmber', 'buildWindows']) {
      vm.runInContext(FNS[n], sb, { filename: n + '.js' });
    }
    const wins = vm.runInContext('buildWindows(' + JSON.stringify(segs) + ',' + JSON.stringify(words) + ')', sb);
    return { wins, report: sb.S.winReport };
  }
  function segsWordsFromText(text, start) {
    const ws = text.split(/\s+/).filter(Boolean);
    const segs = [{ start: start, end: start + 5, text: text }];
    const words = ws.map(function (w, i) {
      return { word: w, start: +(start + i * 0.5).toFixed(2), end: +(start + i * 0.5 + 0.4).toFixed(2) };
    });
    return { segs, words };
  }
  {
    const g = segsWordsFromText('Hola todav respiraci.', 0);
    const r = runWindows(g.segs, g.words, 60);
    const winText = r.wins.map(function (w) { return w.text; }).join(' ');
    const flags = scanText(winText);
    check('E1', 'garbled text passes through buildWindows byte-identical (no auto-fix)',
      winText.indexOf('todav') >= 0 && winText.indexOf('respiraci') >= 0, winText);
    check('E2', 'final scan flags garbled words in finished windows',
      flags.length === 2 && flags[0].expect === 'todavía', JSON.stringify(flags));
  }
  {
    const g = segsWordsFromText('Hola todavía respiración.', 0);
    const r = runWindows(g.segs, g.words, 60);
    const winText = r.wins.map(function (w) { return w.text; }).join(' ');
    check('E3', 'clean Spanish windows: final scan 0 flags', scanText(winText).length === 0, winText);
  }
  {
    const g = segsWordsFromText('The doctor explains the practice of breathing slowly.', 0);
    const r = runWindows(g.segs, g.words, 60);
    const winText = r.wins.map(function (w) { return w.text; }).join(' ');
    check('E4', 'English windows: final scan 0 flags', scanText(winText).length === 0, winText);
  }

  // ================= F — static checks on BOTH builds =================
  for (const dir of [TEAM, ADMIN]) {
    const tag = path.basename(dir);
    const idx = fs.readFileSync(path.join(dir, 'index.html'), 'utf8');
    const main = fs.readFileSync(path.join(dir, 'main.js'), 'utf8');
    check('F1-' + tag, tag + ': guard markers present',
      idx.includes('function checkTranscriptChunk(j') && idx.includes('function guardTranscribe(key, blob, fname)') &&
      idx.includes('winReport.transcriptSuspect') && idx.includes('retried-text-only') &&
      idx.includes('transcript suspect item(s)'));
    // R56 TEST-ONLY FIX (2026-12-07): the old F2 matched the 2026-11-27 call-site text
    // (guardTranscribe(key, blob, x2 + guardTranscribe(key, S.audioFile,) — that form
    // never existed in the live code: the r54 freeze already shows the current forms.
    // Live call sites (both builds, 6 total: Step 2 + A2P + Captions-tab collectOne,
    // each with a chunk + a fallback call): guardTranscribe(key, b, f) [x2 spaced +
    // x1 unspaced] and guardTranscribe(key, p.blob, p.fname) [x2 spaced + x1 unspaced].
    // The guard IS wired in the step loop + fallback; only the test's string match was stale.
    const bfCount = (idx.split('guardTranscribe(key, b, f)').length - 1) + (idx.split('guardTranscribe(key,b,f)').length - 1);
    const pfCount = (idx.split('guardTranscribe(key, p.blob, p.fname)').length - 1) + (idx.split('guardTranscribe(key,p.blob,p.fname)').length - 1);
    check('F2-' + tag, tag + ': guardTranscribe used in step loop + fallback (current call-site forms)',
      bfCount === 3 && pfCount === 3,
      'guardTranscribe(key, b, f) forms=' + bfCount + ' guardTranscribe(key, p.blob, p.fname) forms=' + pfCount);
    check('F3-' + tag, tag + ': groqTranscribeBlob has textOnly param',
      idx.includes('function groqTranscribeBlob(key, blob, fname, textOnly)') &&
      idx.includes("if(!textOnly) fd.append('timestamp_granularities[]', 'word');"));
    // G10 protected functions unchanged (same md5s as render-speed test)
    const G10 = {
      buildWindows: 'a53569514a249df1cccf7a5400960916', /* R56 2026-12-07: re-pinned to authorized R56 hash (live==R56; the R56 Ember bounds line is the ONLY buildWindows change — R51 V8 ab860c49… was stale) */
      placeImageFile: 'b67663f9c55a061b5b36643868050ab7',
      extendLastWindowToAudio: '1aa6189893f9d40c2e02d045496c7973',
      buildCapChunks: '2fbf06964df70d003a494a2872ed3144',
    };
    let g10ok = true, g10bad = '';
    for (const [fn, want] of Object.entries(G10)) {
      if (md5(grab(fn, idx)) !== want) { g10ok = false; g10bad += fn + ' '; }
    }
    check('F4-' + tag, tag + ': G10 CapCut/timing functions unchanged', g10ok, g10bad);
    check('F5-' + tag, tag + ': G10 createCapCutDraft (main.js) unchanged',
      md5(grab('createCapCutDraft', main)) === 'e8774a8850d57973920cd23e5d0ab64b');
    // syntax: node --check every inline script block
    const scripts = [...idx.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m => m[1]).filter(s => s.trim().length > 100);
    let synOk = true, synErr = '';
    scripts.forEach((body, i) => {
      const f = '/tmp/trg-syn-' + tag + '-' + i + '.js';
      fs.writeFileSync(f, body);
      try { execFileSync('node', ['--check', f], { stdio: 'pipe' }); }
      catch (e) { synOk = false; synErr += 'block' + i + ': ' + String(e.stderr || e.message).slice(0, 160) + ' | '; }
    });
    check('F6-' + tag, tag + ': index.html inline scripts syntax (' + scripts.length + ' blocks)', synOk, synErr);
  }

  const fails = results.filter(function (r) { return !r.ok; });
  console.log('\nTOTAL: ' + (results.length - fails.length) + '/' + results.length + ' PASS, ' + fails.length + ' FAIL');
  process.exit(fails.length ? 1 : 0);
})().catch(function (e) { console.error('TEST CRASH:', e && e.stack || e); process.exit(1); });
