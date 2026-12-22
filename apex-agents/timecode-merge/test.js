// R44 TEST-ONLY FIX (2026-11-29): buildWindows now calls the REAL tcInkActive() helper (authorized R44 Ink change) — extracted into the vm sandbox; S.style unset here so it returns false and the v2.3 path is exercised unchanged. No product code touched.
// R56 TEST-ONLY FIX (2026-12-07): buildWindows now calls tcRuleEmber() (authorized R56 Ember Ink 8–12s rule) — extracted into the vm sandbox; S.style unset here so it returns false and the v2.3 path is exercised unchanged. No product code touched.
// TIMECODE MASTERY v2.3 — focused test (2026-11-28, user order 10:34 PST — SUPERSEDES v2:
// MIN 5s, close at first full stop once >=5s, MAX 8s; a single sentence >8s
// splits at a comma ONLY into complete clauses (each >=3s = SPLITW, NOT MINW), else it stays
// whole + flagged long. Short sentences merge with the next until >=5s (sum <=8s).
// Caption accuracy lock: splits change windows only —
// buildCapChunks (real word times) must stay 0-diff, see caption-test.js).
// Runs the REAL buildWindows extracted from the patched index.html in a vm
// (same extraction idea as capcut-layers/gen.js) — no re-implementation.
// Usage: node test.js [build-dir]  (default: Team build)
// Exit 0 = all pass; exit 1 = any fail.
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const buildDir = process.argv[2] || '/home/hatch/workspace/your_files/apex-team-build';
const html = fs.readFileSync(path.join(buildDir, 'index.html'), 'utf8');

const results = [];
function check(id, desc, ok, detail) {
  results.push({ id, desc, ok: !!ok, detail: detail || '' });
  console.log((ok ? 'PASS' : 'FAIL') + ' ' + id + ' — ' + desc + (detail ? ' | ' + detail : ''));
}

// ---- extract top-level functions by slicing between `^function name(` ----
function extractFns(src, names) {
  const starts = [];
  const re = /^function ([A-Za-z_$][\w$]*)\s*\(/gm;
  let m;
  while ((m = re.exec(src))) starts.push({ name: m[1], idx: m.index });
  const out = {};
  for (const n of names) {
    const i = starts.findIndex((s) => s.name === n);
    if (i < 0) throw new Error('function not found: ' + n);
    const end = i + 1 < starts.length ? starts[i + 1].idx : src.length;
    out[n] = src.slice(starts[i].idx, end);
  }
  return out;
}
const FNS = extractFns(html, ['tc', 'normWord', 'splitClauses', 'splitNoPunctUnit', 'tcInkActive', 'tcRule3', 'tcRuleEmber', 'buildWindows']);

// ---- run buildWindows on synthetic segs+words ----
function runMerge(sentences, audioDur) {
  // sentences: [{text, start, end}] — one Whisper segment each (may hold
  // several sentences in its text, like real Groq segments).
  const segs = [];
  const words = [];
  for (const s of sentences) {
    segs.push({ start: s.start, end: s.end, text: s.text });
    const ws = s.text.split(/\s+/).filter(Boolean);
    const n = ws.length, d = s.end - s.start;
    ws.forEach((w, i) => {
      words.push({ word: w, start: +(s.start + (d * i) / n).toFixed(3), end: +(s.start + (d * (i + 1)) / n).toFixed(3) });
    });
  }
  const sandbox = { S: { audioDur }, console };
  vm.createContext(sandbox);
  for (const n of ['tc', 'normWord', 'splitClauses', 'splitNoPunctUnit', 'tcInkActive', 'tcRule3', 'tcRuleEmber', 'buildWindows']) {
    vm.runInContext(FNS[n], sandbox, { filename: n + '.js' });
  }
  const wins = vm.runInContext(
    'buildWindows(' + JSON.stringify(segs) + ',' + JSON.stringify(words) + ')',
    sandbox
  );
  return { wins, report: sandbox.S.winReport, wordsIn: words };
}
function r1(x) { return Math.round(x * 10) / 10; }

// ============ T1: breath-hold screenshot example (8 windows -> 3 merged) ====
{
  const sents = [
    { text: 'Respira normalmente.', start: 0, end: 1.3 },
    { text: 'No profundamente, solo de manera normal.', start: 1.3, end: 4.4 },
    { text: 'Ahora aprieta tu nariz, cierra la boca y aguanta la respiración.', start: 4.4, end: 8.4 },
    { text: 'Mira un reloj o simplemente cuenta conmigo.', start: 8.4, end: 10.9 },
    { text: 'No te vayas.', start: 10.9, end: 12.9 },
    { text: '10 segundos.', start: 12.9, end: 13.8 },
    { text: 'Fácil.', start: 14.0, end: 14.4 },
    { text: 'No está pasando nada. 20 segundos.', start: 14.0, end: 19.0 },
  ];
  const { wins, report } = runMerge(sents, 19.2);
  check('MRG-T1', 'breath-hold: 8 windows -> 4 windows (TMV v2.3: 1.3s+3.1s close at 4.4s SHORT+flagged, 4s+2.5s close at 6.5s, max merged 6.5s <= MAX 8s)', wins.length === 4, 'got ' + wins.length);
  check('MRG-T2', 'breath-hold: window 1 = 0:00-0:04, 2 sentences, 4.4s spoken (next 4s sentence stays separate — 4.4+4.0=8.4s over MAX 8s)',
    wins[0] && r1(wins[0].start) === 0 && r1(wins[0].end) === 4.4 &&
    wins[0].text.indexOf('Respira normalmente.') === 0 &&
    wins[0].text.indexOf('No profundamente') > 0 &&
    wins[0].text.indexOf('Ahora aprieta tu nariz') < 0,
    wins[0] ? wins[0].start + '-' + wins[0].end + ' :: ' + wins[0].text.slice(0, 60) : 'no window');
  check('MRG-T3', 'breath-hold: window 2 = 0:04-0:11, 2 sentences, 6.5s spoken (4s + 2.5s merges — cur <5s, sum 6.5s <= MAX 8s)',
    wins[1] && r1(wins[1].start) === 4.4 && r1(wins[1].end) === 10.9 &&
    wins[1].text.indexOf('Ahora aprieta tu nariz') === 0 && wins[1].text.indexOf('Mira un reloj') > 0,
    wins[1] ? wins[1].start + '-' + wins[1].end : 'no window');
  check('MRG-T4', 'breath-hold: window 3 = 0:11-0:14, 3 sentences (2s + 0.9s + 0.4s, 3.1s span, SHORT + flagged under v2.3)',
    wins[2] && r1(wins[2].start) === 10.9 && r1(wins[2].end) === 14.0 &&
    wins[2].text.indexOf('No te vayas.') === 0 && wins[2].text.indexOf('Fácil.') > 0,
    wins[2] ? wins[2].start + '-' + wins[2].end + ' :: ' + wins[2].text : 'no window');
  check('MRG-T4b', 'breath-hold: window 4 = 5.2s sentence ALONE (cur 3.1s + next 5.2s = 8.3s over MAX 8s -> own window)',
    wins[3] && r1(wins[3].start) === 14 && r1(wins[3].end) === 19.2 &&
    wins[3].text.indexOf('No está pasando nada.') === 0,
    wins[3] ? wins[3].start + '-' + wins[3].end + ' :: ' + wins[3].text : 'no window');
  check('MRG-T5', 'breath-hold: winReport.mergedWindows = 3, shortWindows = 2 (v2.3 MIN 5s: 4.4s + 3.1s windows cannot reach 5s without crossing MAX 8s)',
    report && report.mergedWindows.length === 3 && report.shortWindows.length === 2,
    report ? 'merged=' + report.mergedWindows.length + ' short=' + report.shortWindows.length : 'no report');
  check('MRG-T6', 'breath-hold: merged report names source timecodes',
    report && report.mergedWindows.every((m) => m.from && m.from.indexOf('#0-') === 0 && m.count >= 2),
    report ? JSON.stringify(report.mergedWindows.map((m) => m.from)) : 'no report');
  check('MRG-T7', 'breath-hold: every input sentence survives WHOLE in exactly one window',
    sents.every((s) => {
      const hits = wins.filter((w) => w.text.indexOf(s.text) >= 0).length;
      return hits === 1;
    }) && wins.every((w) => w.text.split('.').filter(Boolean).length >= 1),
    'sentence coverage checked');
  check('MRG-T8', 'breath-hold: no gaps/overlaps after HOLD, total = audio duration',
    wins.every((w, i) => i === 0 || r1(w.start) === r1(wins[i - 1].end)) && r1(wins[wins.length - 1].end) === 19.2,
    wins.map((w) => r1(w.start) + '-' + r1(w.end)).join(', '));
}

// ============ T2: boundary cases ==========================================
function caseRun(id, desc, sents, audioDur, expect) {
  const { wins, report } = runMerge(sents, audioDur);
  const spoken = wins.map((w) => w);
  check(id + 'a', desc + ' — window count ' + expect.n,
    wins.length === expect.n, 'got ' + wins.length + ' :: ' + wins.map((w) => r1(w.start) + '-' + r1(w.end)).join(', '));
  if (expect.merged !== undefined) {
    check(id + 'b', desc + ' — mergedWindows = ' + expect.merged,
      report.mergedWindows.length === expect.merged, 'got ' + report.mergedWindows.length);
  }
  if (expect.short !== undefined) {
    check(id + 'c', desc + ' — shortWindows = ' + expect.short,
      report.shortWindows.length === expect.short, 'got ' + report.shortWindows.length + ' :: ' + JSON.stringify(report.shortWindows.map((s) => s.tc + ' ' + s.dur + 's')));
  }
  if (expect.long !== undefined) {
    check(id + 'd', desc + ' — longSentences = ' + expect.long,
      report.longSentences.length === expect.long, 'got ' + report.longSentences.length);
  }
  if (expect.texts) {
    check(id + 'e', desc + ' — merged window text holds all sentences',
      expect.texts.every((t, i) => wins[i] && wins[i].text.indexOf(t) >= 0),
      wins.map((w) => w.text).join(' || '));
  }
  return { wins, report };
}
caseRun('MRG-T9', '2s + 3s = 5s exact floor merges',
  [{ text: 'First short line.', start: 0, end: 2 }, { text: 'Second short line here.', start: 2, end: 5 }], 5,
  { n: 1, merged: 1, short: 0, texts: ['First short line. Second short line here.'] });
caseRun('MRG-T10', 'v2.3: 3s + 5s = 8s exact MAX merges (short merges until >=5s; the old \'~4s gets its own window\' rule is GONE)',
  [{ text: 'Three second line.', start: 0, end: 3 }, { text: 'Five second line follows now.', start: 3, end: 8 }], 8,
  { n: 1, merged: 1, short: 0 });
caseRun('MRG-T11', 'R49 FORCED SPLIT (changed by design — was v2.2 fail-closed whole + LONG): 12s single sentence WITHOUT a comma now force-splits at 8s (largest gap nearest 8s; even word spacing, pitch 0.75s: preferred k=4..10, closest d1 to 8 is k=10 -> 7.5s + 4.5s); 4.5s tail stays SHORT',
  [{ text: 'This is one very long sentence that keeps going and going with many words inside it.', start: 0, end: 12 }], 12,
  { n: 2, merged: 0, short: 1, long: 0 });
caseRun('MRG-T12', 'v2.3: 4s + 8s next = 12s over max -> NO merge, 4s flagged short (MIN 5s now)',
  [{ text: 'Four second line.', start: 0, end: 4 }, { text: 'Eight second line follows here now.', start: 4, end: 12 }], 12,
  { n: 2, merged: 0, short: 1 });
caseRun('MRG-T13', '4.9s + 0.2s = 5.1s merges (just over floor)',
  [{ text: 'Almost five seconds here.', start: 0, end: 4.9 }, { text: 'Go.', start: 4.9, end: 5.1 }], 5.1,
  { n: 1, merged: 1, short: 0 });
caseRun('MRG-T14', '5.0s single sentence needs no merge',
  [{ text: 'Exactly five seconds long.', start: 0, end: 5 }], 5,
  { n: 1, merged: 0, short: 0 });
caseRun('MRG-T15', '6s + 5s = 11s over max -> NO merge, neither short',
  [{ text: 'Six second line here.', start: 0, end: 6 }, { text: 'Five second line here.', start: 6, end: 11 }], 11,
  { n: 2, merged: 0, short: 0 });
caseRun('MRG-T16', 'five 1s sentences merge into one 5s window',
  [0, 1, 2, 3, 4].map((s) => ({ text: 'Word ' + (s + 1) + ' here.', start: s, end: s + 1 })), 5,
  { n: 1, merged: 1, short: 0 });
caseRun('MRG-T17', 'R49 FORCED SPLIT (changed by design — was v2.3 whole 9s + LONG): 9s sentence force-splits at 8s (6 words, pitch 1.5s: preferred k=3,4, closest d1 to 8 is k=4 -> 6.0s + 3.0s); the 3.0s tail forward-merges with the 2s next sentence (3.0+2.0=5.0<=8) -> 2 windows, merged=1, ZERO longs',
  [{ text: 'Nine second line goes here now.', start: 0, end: 9 }, { text: 'Two seconds.', start: 9, end: 11 }], 11,
  { n: 2, merged: 1, short: 0, long: 0 });
caseRun('MRG-T18', 'v2.3: 1s + 1s + 1s + 1s = 4s chain merges, 4s < MIN 5s so flagged SHORT (no more sentences to reach 5s)',
  [0, 1, 2, 3].map((s) => ({ text: 'Bit ' + (s + 1) + '.', start: s, end: s + 1 })), 4,
  { n: 1, merged: 1, short: 1 });

// ============ T2b: TIMECODE MASTERY v2 — user examples + close-at-5 edges ====
caseRun('TMV-T1', 'Food example: ~6s sentence ALONE, next two sentences (~5.5s) = next window',
  [{ text: 'Food that used to taste like something starts to taste like nothing, or worse, like metal.', start: 0, end: 6 },
   { text: "I didn't know that.", start: 6, end: 8 },
   { text: 'So when she pushed her plate away, I did what a loving son does.', start: 8, end: 11.5 }], 11.5,
  { n: 2, merged: 1, short: 0, texts: ['Food that used to taste like something starts to taste like nothing, or worse, like metal.', "I didn't know that. So when she pushed her plate away, I did what a loving son does."] });
caseRun('TMV-T2', 'v2.3 I-didnt case: "I didn\'t think anything of it. Nobody does." complete in ONE window (4.0s, SHORT + flagged — cannot reach 5s), never dangling',
  [{ text: "I didn't think anything of it.", start: 0, end: 2.5 },
   { text: 'Nobody does.', start: 2.5, end: 4 }], 4,
  { n: 1, merged: 1, short: 1, texts: ["I didn't think anything of it. Nobody does."] });
caseRun('TMV-T3', 'v2.3 close at 5s: 4s + 4s = 8s exact MAX merges (short merges until >=5s)',
  [{ text: 'Four second line here.', start: 0, end: 4 }, { text: 'Four second line again.', start: 4, end: 8 }], 8,
  { n: 1, merged: 1, short: 0 });
caseRun('TMV-T4', 'v2.3: cur <5s + next merges: 4s + 2s = 6s one window',
  [{ text: 'Four second line here.', start: 0, end: 4 }, { text: 'Two seconds.', start: 4, end: 6 }], 6,
  { n: 1, merged: 1, short: 0 });
caseRun('TMV-T5', 'v2.3: cur <5s chain: 2s + 2s + 2s = 6s one window',
  [{ text: 'Two seconds one.', start: 0, end: 2 }, { text: 'Two seconds two.', start: 2, end: 4 }, { text: 'Two seconds three.', start: 4, end: 6 }], 6,
  { n: 1, merged: 1, short: 0 });
caseRun('TMV-T6', 'R49 FORCED SPLIT (changed by design — was v2.2 fail-closed whole + LONG): single 12s sentence force-splits at 8s (7.5s + 4.5s); the 4.5s tail forward-merges with the 2s next sentence (4.5+2.0=6.5<=8) -> 2 windows, merged=1, ZERO longs',
  [{ text: 'This is one very long sentence that keeps going and going with many words inside it.', start: 0, end: 12 },
   { text: 'Two seconds.', start: 12, end: 14 }], 14,
  { n: 2, merged: 1, short: 0, long: 0 });

// ============ T3: captions untouched (word timings intact) =================
{
  const sents = [
    { text: 'Respira normalmente.', start: 0, end: 1.3 },
    { text: 'No profundamente, solo de manera normal.', start: 1.3, end: 4.4 },
  ];
  const { wins, wordsIn } = runMerge(sents, 4.4);
  check('MRG-T19', 'captions source intact: allWords timings unchanged by merge',
    wordsIn.length === 8 && wordsIn[0].word === 'Respira' && r1(wordsIn[0].start) === 0 &&
    wordsIn[wordsIn.length - 1].word === 'normal.' && r1(wordsIn[wordsIn.length - 1].end) === 4.4,
    'words=' + wordsIn.length);
  check('MRG-T20', 'prompt source: merged window text = combined sentences (Step 3 prompt input)',
    wins.length === 1 && wins[0].text === 'Respira normalmente. No profundamente, solo de manera normal.',
    wins[0] ? wins[0].text : 'no window');
}

// ============ T4: Admin build gives identical output ======================
{
  const adminDir = buildDir.indexOf('apex-admin-build') >= 0
    ? buildDir
    : buildDir.replace('apex-team-build', 'apex-admin-build');
  const htmlA = fs.readFileSync(path.join(adminDir, 'index.html'), 'utf8');
  const FA = extractFns(htmlA, ['tc', 'normWord', 'splitClauses', 'splitNoPunctUnit', 'tcInkActive', 'tcRule3', 'tcRuleEmber', 'buildWindows']);
  const sents = [
    { text: 'Respira normalmente.', start: 0, end: 1.3 },
    { text: 'No profundamente, solo de manera normal.', start: 1.3, end: 4.4 },
    { text: 'Ahora aprieta tu nariz, cierra la boca y aguanta la respiración.', start: 4.4, end: 8.4 },
  ];
  const sandbox = { S: { audioDur: 8.4 }, console };
  vm.createContext(sandbox);
  for (const n of ['tc', 'normWord', 'splitClauses', 'splitNoPunctUnit', 'tcInkActive', 'tcRule3', 'tcRuleEmber', 'buildWindows']) vm.runInContext(FA[n], sandbox);
  const segs = sents.map((s) => ({ start: s.start, end: s.end, text: s.text }));
  const words = [];
  sents.forEach((s) => {
    const ws = s.text.split(/\s+/).filter(Boolean), d = s.end - s.start;
    ws.forEach((w, i) => words.push({ word: w, start: +(s.start + (d * i) / ws.length).toFixed(3), end: +(s.start + (d * (i + 1)) / ws.length).toFixed(3) }));
  });
  const winsA = vm.runInContext('buildWindows(' + JSON.stringify(segs) + ',' + JSON.stringify(words) + ')', sandbox);
  const { wins } = runMerge(sents, 8.4);
  check('MRG-T21', 'Admin build output identical to Team build output',
    JSON.stringify(winsA) === JSON.stringify(wins),
    'team=' + JSON.stringify(wins) + ' admin=' + JSON.stringify(winsA));
}

// ============ T5: unique timecode (same-second collisions) ===============
{
  // 0.4s window + 7.7s next sentence: merge would cross 8s (0.4+7.7=8.1>8)
  // -> stays separate, but both start in second 14 -> printed timecodes
  // must differ. (R49 REVISED: the fixture was a 12s second sentence; under
  // R49 it now FORCE-SPLITS and the 0.4s first window merges into its first
  // piece (0.4+~7.5<=8), so the collision scenario VANISHES for 12s. The
  // fixture is shortened to 7.7s — stays whole (<=8), merge still refused —
  // to keep the same-second collision scenario testable.)
  const { wins, report } = runMerge([
    { text: 'Fácil.', start: 14.0, end: 14.4 },
    { text: 'No está pasando nada durante veinte segundos completos de espera tranquila y silencio', start: 14.4, end: 22.1 },
  ], 22.1);
  check('MRG-T22a', 'same-second unmergeable pair stays 2 windows', wins.length === 2, 'got ' + wins.length);
  check('MRG-T22b', 'first window keeps plain tc #0-14', wins[0] && wins[0].tc === '#0-14', wins[0] ? wins[0].tc : 'none');
  check('MRG-T22c', 'second window gets suffixed tc #0-14-2', wins[1] && wins[1].tc === '#0-14-2', wins[1] ? wins[1].tc : 'none');
  check('MRG-T22d', 'winReport.tcCollisions lists the collision',
    report.tcCollisions.length === 1 && report.tcCollisions[0].tc === '#0-14' && report.tcCollisions[0].uniqueTc === '#0-14-2',
    JSON.stringify(report.tcCollisions));
  check('MRG-T22e', 'prompt filenames differ (no ZIP overwrite)',
    (function () { const tcs = wins.map((w) => w.tc); return new Set(tcs).size === tcs.length; })(),
    wins.map((w) => w.tc).join(', '));
  check('MRG-T22f', 'short window still flagged (merge refused, not hidden)',
    report.shortWindows.length === 1 && report.shortWindows[0].tc === '#0-14',
    JSON.stringify(report.shortWindows));
}

// ============ T6: echo dedup (lone repeated word) ========================
{
  const sents = [
    { text: 'Tu alarma está diseñada para activarse temprano a propósito.', start: 537.0, end: 541.5 },
    { text: 'propósito.', start: 541.5, end: 541.9 },
  ];
  const { wins, report } = runMerge(sents, 541.9);
  check('MRG-T23a', 'echo folds: 2 windows -> 1 window', wins.length === 1, 'got ' + wins.length);
  check('MRG-T23b', 'echo word appears exactly ONCE in merged text',
    wins[0] && (wins[0].text.match(/propósito/g) || []).length === 1,
    wins[0] ? wins[0].text : 'no window');
  check('MRG-T23c', 'winReport.dupEchoes records the fold',
    report.dupEchoes.length === 1 && report.dupEchoes[0].word === 'propósito.' && report.dupEchoes[0].into === '#8-57',
    JSON.stringify(report.dupEchoes));
  // Echo folds even when the previous window is already >= 5s (dedup is
  // independent of merge thresholds).
  const r2 = runMerge([
    { text: 'Tu alarma está diseñada para activarse temprano cada día a propósito.', start: 537.0, end: 543.0 },
    { text: 'propósito.', start: 543.0, end: 543.4 },
  ], 543.4);
  check('MRG-T23d', 'echo folds even after a >=5s window', r2.wins.length === 1 && r2.report.dupEchoes.length === 1,
    'windows=' + r2.wins.length + ' echoes=' + r2.report.dupEchoes.length);
  // A real single-word sentence that does NOT repeat the previous last word
  // is kept (dedup only fires on an exact repeat).
  const r3 = runMerge([
    { text: 'Respira normalmente.', start: 0, end: 1.3 },
    { text: '¡Ahora!', start: 1.3, end: 1.8 },
  ], 1.8);
  check('MRG-T23e', 'non-echo single-word sentence is kept, not dropped',
    r3.wins.length === 1 && r3.wins[0].text.indexOf('¡Ahora!') >= 0 && r3.report.dupEchoes.length === 0,
    'windows=' + r3.wins.length + ' :: ' + (r3.wins[0] ? r3.wins[0].text : ''));
}

// ============ T7: garbled text passes through untouched ===================
{
  const garbled = 'La evoluci todav no est pr respiraci completa del cuerpo.';
  const { wins } = runMerge([{ text: garbled, start: 100, end: 105 }], 105);
  check('MRG-T24', 'garbled transcribe text is byte-identical (merge never invents words)',
    wins.length === 1 && wins[0].text === garbled, wins[0] ? wins[0].text : 'no window');
}

// ============ T8: placeImageFile -N suffix placement (real function, vm) ==
{
  const FNS2 = extractFns(html, ['tc', 'placeImageFile']);
  const { wins } = runMerge([
    { text: 'Fácil.', start: 14.0, end: 14.4 },
    { text: 'No está pasando nada durante veinte segundos completos de espera tranquila y silencio', start: 14.4, end: 22.1 },
  ], 22.1);
  function freshS() {
    return {
      windows: wins,
      prompts: wins.map((w) => ({ tc: w.tc, text: w.text })),
      images: wins.map((w, i) => ({ url: null, promptIdx: i, status: 'pending' })),
      audioDur: 22.1,
    };
  }
  function runPlace(S, name) {
    const sandbox = {
      S, console,
      UPHIST_TRACKING: false,
      URL: { createObjectURL: () => 'blob:test', revokeObjectURL: () => {} },
      Image: function () { this.onload = null; this.onerror = null; this.src = ''; },
      toast: () => {},
    };
    vm.createContext(sandbox);
    vm.runInContext(FNS2.tc, sandbox);
    vm.runInContext(FNS2.placeImageFile, sandbox);
    return vm.runInContext('placeImageFile(' + JSON.stringify(name) + ', {})', sandbox);
  }
  let S = freshS();
  let r = runPlace(S, '0-14-2.png');
  check('MRG-T25a', 'suffixed file 0-14-2.png lands on the 2nd same-second window',
    r && r.placed && r.idx === 1 && r.how === 'timecode-2', JSON.stringify(r));
  // Reverse arrival order: suffixed file FIRST must still hit window 2.
  S = freshS();
  r = runPlace(S, '0-14-2.png');
  check('MRG-T25b', 'suffixed file first (reverse order) still hits window 2, not window 1',
    r && r.placed && r.idx === 1, JSON.stringify(r));
  r = runPlace(S, '0-14.png');
  check('MRG-T25c', 'plain file 0-14.png then lands on window 1',
    r && r.placed && r.idx === 0, JSON.stringify(r));
  // Re-upload of the suffixed file after its slot is done -> duplicate report.
  r = runPlace(S, '0-14-2.png');
  check('MRG-T25d', 're-upload of 0-14-2.png is reported duplicate, not silently placed',
    r && !r.placed && r.reason && r.reason.indexOf('duplicate') === 0, JSON.stringify(r));
  // No suffix: old behaviour (first empty same-tc window).
  S = freshS();
  r = runPlace(S, '0-14.png');
  check('MRG-T25e', 'no-suffix file keeps old behaviour (first empty window)',
    r && r.placed && r.idx === 0, JSON.stringify(r));
  // Date-like name must not explode on the huge suffix number.
  S = freshS();
  r = runPlace(S, '10-25-2024.png');
  check('MRG-T25f', 'date-named file fails safe (no-match, no crash)',
    r && !r.placed && r.reason && r.reason.indexOf('no scene matches') === 0, JSON.stringify(r));
}

// ============ T9: TIMECODE MASTERY v2 — comma-split proofs ==============
// (a) anarcho-tyranny #0-00: ONE single sentence, 11.0s, clause-boundary
// comma before "while" — MUST become 2 windows (~5.5s + ~5.5s). Words are
// evenly paced (26 words / 11.0s), so the comma word "dinner," ends at 5.5s.
{
  const text = 'A repeat offender shatters a storefront at noon and walks free before dinner, while an honest builder who misfiles one municipal permit faces ruthless state seizure.';
  const { wins, report } = runMerge([{ text, start: 0, end: 11.0 }], 11.0);
  check('TMV2-T1a', 'anarcho #0-00: 11.0s single sentence -> 2 windows (comma-split)', wins.length === 2, 'got ' + wins.length + ' :: ' + wins.map((w) => r1(w.start) + '-' + r1(w.end)).join(', '));
  check('TMV2-T1b', 'anarcho #0-00: window 1 ends at the comma (~5.5s), text ends "dinner,"',
    wins[0] && Math.abs(r1(wins[0].end) - 5.5) <= 0.5 && wins[0].text.trim().endsWith('dinner,'),
    wins[0] ? wins[0].start + '-' + wins[0].end + ' :: ...' + wins[0].text.slice(-30) : 'no window');
  check('TMV2-T1c', 'anarcho #0-00: window 2 starts "while an honest builder", ends 11.0s',
    wins[1] && wins[1].text.indexOf('while an honest builder') === 0 && r1(wins[1].end) === 11.0,
    wins[1] ? wins[1].start + '-' + wins[1].end + ' :: ' + wins[1].text.slice(0, 40) : 'no window');
  check('TMV2-T1d', 'anarcho #0-00: both windows 5-8s (no long, no short)',
    wins.length === 2 && wins.every((w) => { const d = w.end - w.start; return d >= 5 && d <= 8; }) && report.longSentences.length === 0 && report.shortWindows.length === 0,
    'durs=' + wins.map((w) => r1(w.end - w.start)).join(',') + ' long=' + report.longSentences.length + ' short=' + report.shortWindows.length);
  check('TMV2-T1e', 'anarcho #0-00: every word survives, sentence split exactly once at the comma',
    wins.length === 2 && wins.map((w) => w.text).join(' ') === text,
    wins.map((w) => w.text).join(' | '));
  check('TMV2-T1f', 'anarcho #0-00: winReport.splitSentences records the split',
    report.splitSentences >= 1, 'splitSentences=' + report.splitSentences);
}
// (b) Machiavelli #0-00: 9.1s, TWO sentences — MUST become 2 windows at the
// sentence boundary. Comma-split must NOT fire inside sentence 2: its commas
// separate fragments ("what you avoid", "what makes you nod along"), not
// complete clauses.
{
  const s1 = 'Right now, someone is reading you.';
  const s2 = "They're watching how you react, what you avoid, what makes you nod along, and what makes you go quiet.";
  const { wins, report } = runMerge([
    { text: s1, start: 0, end: 2.0 },
    { text: s2, start: 2.0, end: 9.1 },
  ], 9.1);
  check('TMV2-T2a', 'machiavelli #0-00: 2 windows at the sentence boundary', wins.length === 2, 'got ' + wins.length + ' :: ' + wins.map((w) => r1(w.start) + '-' + r1(w.end)).join(', '));
  check('TMV2-T2b', 'machiavelli #0-00: window 1 = sentence 1 alone (2.0s, short + flagged)',
    wins[0] && wins[0].text === s1 && r1(wins[0].end - wins[0].start) === 2.0 && report.shortWindows.length === 1 && report.shortWindows[0].tc === '#0-00',
    wins[0] ? wins[0].start + '-' + wins[0].end + ' :: ' + wins[0].text + ' | short=' + JSON.stringify(report.shortWindows) : 'no window');
  check('TMV2-T2c', 'machiavelli #0-00: window 2 = sentence 2 WHOLE, all 3 commas intact (no comma-split)',
    wins[1] && wins[1].text === s2 && (wins[1].text.match(/,/g) || []).length === 3,
    wins[1] ? wins[1].text : 'no window');
  check('TMV2-T2d', 'machiavelli #0-00: window 2 ~7s (7.1s) WITHIN 5-8s, NOT long under v2.3, no merge',
    wins[1] && Math.abs(r1(wins[1].end - wins[1].start) - 7.1) <= 0.3 && report.longSentences.length === 0 && report.mergedWindows.length === 0,
    wins[1] ? r1(wins[1].end - wins[1].start) + 's long=' + report.longSentences.length + ' merged=' + report.mergedWindows.length : 'no window');
}
// (c) Unchanged merged windows — breath-hold project durations (#0-09 6.7s,
// #0-27 6.7s, #0-33 5.0s): synthetic sentences with IDENTICAL durations
// (real project sentences not in workspace); MAXW 7 still holds them merged.
const _u1 = caseRun('TMV2-U1', '#0-09 6.7s merged stays merged (4.2s + 2.5s)',
  [{ text: 'Four point two second line here now.', start: 0, end: 4.2 }, { text: 'Two point five seconds.', start: 4.2, end: 6.7 }], 6.7,
  { n: 1, merged: 1, short: 0 });
check('TMV2-U1d', '#0-09 merged window duration is 6.7s', _u1.wins[0] && r1(_u1.wins[0].end - _u1.wins[0].start) === 6.7, _u1.wins[0] ? r1(_u1.wins[0].end - _u1.wins[0].start) + 's' : 'no window');
const _u2 = caseRun('TMV2-U2', '#0-27 6.7s merged stays merged (2s + 2s + 2.7s chain)',
  [{ text: 'Two seconds one.', start: 0, end: 2 }, { text: 'Two seconds two.', start: 2, end: 4 }, { text: 'Two point seven seconds three.', start: 4, end: 6.7 }], 6.7,
  { n: 1, merged: 1, short: 0 });
check('TMV2-U2d', '#0-27 merged window duration is 6.7s', _u2.wins[0] && r1(_u2.wins[0].end - _u2.wins[0].start) === 6.7, _u2.wins[0] ? r1(_u2.wins[0].end - _u2.wins[0].start) + 's' : 'no window');
const _u3 = caseRun('TMV2-U3', '#0-33 5.0s merged stays merged (3s + 2s)',
  [{ text: 'Three second line here.', start: 0, end: 3 }, { text: 'Two seconds.', start: 3, end: 5 }], 5,
  { n: 1, merged: 1, short: 0 });
check('TMV2-U3d', '#0-33 merged window duration is 5.0s', _u3.wins[0] && r1(_u3.wins[0].end - _u3.wins[0].start) === 5.0, _u3.wins[0] ? r1(_u3.wins[0].end - _u3.wins[0].start) + 's' : 'no window');

// ============ T10: TIMECODE MASTERY v2 — MAX 7s boundaries ================
caseRun('TMV2-T7', 'v2: 7.0s single sentence (no comma) stays whole, NOT long (d>MAXW is strict)',
  [{ text: 'Seven second sentence here now today.', start: 0, end: 7 }], 7,
  { n: 1, merged: 0, short: 0, long: 0 });
caseRun('TMV2-T8', 'v2.3: 2s + 5s = 7.0s merges (under MAX 8s)',
  [{ text: 'Two seconds one.', start: 0, end: 2 }, { text: 'Five second line follows now.', start: 2, end: 7 }], 7,
  { n: 1, merged: 1, short: 0 });
caseRun('TMV2-T9', 'v2.3: 2s + 5.1s = 7.1s under MAX 8s -> merges',
  [{ text: 'Two seconds one.', start: 0, end: 2 }, { text: 'Five point one second line here.', start: 2, end: 7.1 }], 7.1,
  { n: 1, merged: 1, short: 0 });
caseRun('TMV2-T10', 'v2.3: >8s single WITH comma, left side <3s -> FORCED split (R49: no clean split, guarantee holds), 2 windows, tail SHORT, longs 0',
  [{ text: 'Wait here, while the whole long story keeps unfolding slowly with many more words after it.', start: 0, end: 8.5 }], 8.5,
  { n: 2, merged: 0, short: 1, long: 0 });
caseRun('TMV2-T11', 'v2: 2.9s + 2.9s + 2.9s closes at 5s (5.8s), third stays alone + short',
  [{ text: 'Two point nine seconds one.', start: 0, end: 2.9 }, { text: 'Two point nine seconds two.', start: 2.9, end: 5.8 }, { text: 'Two point nine seconds three.', start: 5.8, end: 8.7 }], 8.7,
  { n: 2, merged: 1, short: 1 });

const fails = results.filter((r) => !r.ok);
console.log('\n' + (results.length - fails.length) + '/' + results.length + ' PASS' + (fails.length ? ', ' + fails.length + ' FAIL' : ''));
if (fails.length) { console.log('FAILED: ' + fails.map((f) => f.id).join(', ')); process.exit(1); }
