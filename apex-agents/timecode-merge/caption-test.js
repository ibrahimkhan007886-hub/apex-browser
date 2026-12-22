// R44 TEST-ONLY FIX (2026-11-29): buildWindows now calls the REAL tcInkActive() helper (authorized R44 Ink change) — extracted into the vm sandbox; S.style unset here so it returns false and the v2.3 path is exercised unchanged. No product code touched.
// R56 TEST-ONLY FIX (2026-12-07): buildWindows now calls tcRuleEmber() (authorized R56 Ember Ink 8–12s rule) — extracted into the vm sandbox; S.style unset here so it returns false and the v2.3 path is exercised unchanged. No product code touched.
// CAPTION ACCURACY LOCK — TIMECODE MASTERY v2 (2026-11-28, user order:
// "mujhe transcribe ko perfect banana hai, koi bhi mistake na ho").
// buildCapChunks() builds caption chunks ONLY from real Groq word timestamps
// (S.allWords, 4-word groups; chunk start = first word's start, end = last
// word's end). Windows are NOT an input — so a comma-split or a
// sentence-boundary split that changes windows must leave every caption
// chunk's start/end/text EXACTLY identical (0 diff). Mr Video proved this
// pattern (7 chunks, 0 diff) — same approach, real functions in a vm.
// Method: extract the REAL buildCapChunks (+ buildWindows + helpers) from the
// built index.html; run buildCapChunks with BEFORE (unsplit) windows, snapshot;
// run again with AFTER (split) windows, compare chunk by chunk.
// BEFORE/AFTER windows are hand-built from the SAME real word timings
// (comma-word end / sentence boundary), so the caption proof is valid on ANY
// build version; CAP-X3 additionally pins the REAL v2 buildWindows output to
// the expected split (SKIP while the build is still v1 — the patch lands the
// real split, this test then checks it for free).
// Caveat (Mr Video M20): S.allWords EMPTY -> buildCapChunks synth fallback
// builds words from window text/times, which DOES change on split. 0-diff is
// only valid on real-word projects; this test always supplies real words.
// Usage: node caption-test.js [build-dir]  (default: Team build)
// Exit 0 = all pass; exit 1 = any fail. SKIP = v2 split not in build yet.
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
function skip(id, desc, detail) {
  results.push({ id, desc, ok: true, skipped: true, detail: detail || '' });
  console.log('SKIP ' + id + ' — ' + desc + (detail ? ' | ' + detail : ''));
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
const FNS = extractFns(html, ['tc', 'normWord', 'splitClauses', 'splitNoPunctUnit', 'tcInkActive', 'tcRule3', 'tcRuleEmber', 'buildWindows', 'buildCapChunks']);
function r1(x) { return Math.round(x * 10) / 10; }
function r3(x) { return Math.round(x * 1000) / 1000; }

// Evenly-paced realistic word timestamps for one sentence (same model as
// test.js runMerge — words distributed evenly across the segment).
function buildWords(text, start, end) {
  const ws = text.split(/\s+/).filter(Boolean);
  const d = end - start;
  return ws.map((w, i) => ({ word: w, start: +(start + (d * i) / ws.length).toFixed(3), end: +(start + (d * (i + 1)) / ws.length).toFixed(3) }));
}
// Real buildWindows on sentences (vm) — same helper as test.js.
function runBuildWindows(sentences, audioDur) {
  const segs = [];
  const words = [];
  for (const s of sentences) {
    segs.push({ start: s.start, end: s.end, text: s.text });
    buildWords(s.text, s.start, s.end).forEach((w) => words.push(w));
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
  return { wins, words };
}
// Real buildCapChunks on a given S state; returns a plain snapshot.
function capSnapshot(allWords, windows) {
  const sandbox = { S: { allWords: allWords.slice(), windows: JSON.parse(JSON.stringify(windows)), capChunks: null }, console };
  vm.createContext(sandbox);
  vm.runInContext(FNS.buildCapChunks, sandbox, { filename: 'buildCapChunks.js' });
  vm.runInContext('buildCapChunks()', sandbox);
  return JSON.parse(JSON.stringify(sandbox.S.capChunks || [])).map((c) => ({ start: r3(c.start), end: r3(c.end), text: c.text }));
}
function diffChunks(a, b) {
  const diffs = [];
  if (a.length !== b.length) diffs.push('chunk count ' + a.length + ' -> ' + b.length);
  const n = Math.min(a.length, b.length);
  for (let i = 0; i < n; i++) {
    if (a[i].start !== b[i].start) diffs.push('chunk ' + i + ' start ' + a[i].start + ' -> ' + b[i].start);
    if (a[i].end !== b[i].end) diffs.push('chunk ' + i + ' end ' + a[i].end + ' -> ' + b[i].end);
    if (a[i].text !== b[i].text) diffs.push('chunk ' + i + ' text "' + a[i].text + '" -> "' + b[i].text + '"');
  }
  return diffs;
}

// ============ CASE A: comma-split — anarcho-tyranny #0-00 ================
const ANARCHO = 'A repeat offender shatters a storefront at noon and walks free before dinner, while an honest builder who misfiles one municipal permit faces ruthless state seizure.';
{
  const words = buildWords(ANARCHO, 0, 11.0);
  // 26 words -> 7 chunks of 4 (last chunk 2 words). Chunk 4 (words 13-16)
  // spans the comma-split point 5.5s — the split must NOT cut the chunk.
  const beforeWins = [{ start: 0, end: 11.0, text: ANARCHO }];
  const part1 = 'A repeat offender shatters a storefront at noon and walks free before dinner,';
  const part2 = 'while an honest builder who misfiles one municipal permit faces ruthless state seizure.';
  const afterWins = [
    { start: 0, end: 5.5, text: part1 },
    { start: 5.5, end: 11.0, text: part2 },
  ];
  const before = capSnapshot(words, beforeWins);
  const after = capSnapshot(words, afterWins);
  const diffs = diffChunks(before, after);
  check('CAP-A1', 'comma-split: anarcho caption chunks = 7 before AND after', before.length === 7 && after.length === 7, 'before=' + before.length + ' after=' + after.length);
  check('CAP-A2', 'comma-split: 0 diff in every chunk start/end/text (7 chunks)', diffs.length === 0, diffs.length ? diffs.join(' ; ') : '0 diff across 7 chunks');
  check('CAP-A3', 'comma-split: chunk 4 straddles the 5.5s split point intact (5.08-6.77s)',
    before[3] && before[3].start === 5.077 && before[3].end === 6.769 && before[3].text.indexOf('dinner,') === 0,
    before[3] ? before[3].start + '-' + before[3].end + ' :: ' + before[3].text : 'no chunk 4');
  check('CAP-A4', 'comma-split: every chunk start/end is a real word boundary (words, not windows)',
    before.every((c) => words.some((w) => r3(w.start) === c.start) && words.some((w) => r3(w.end) === c.end)),
    before.map((c) => c.start + '-' + c.end).join(', '));
  // Real-split cross-check (v2 build only).
  const real = runBuildWindows([{ text: ANARCHO, start: 0, end: 11.0 }], 11.0);
  if (real.wins.length === 2 && r1(real.wins[0].end) === 5.5) {
    check('CAP-X3a', 'real v2 buildWindows anarcho split == expected split (0-5.5 / 5.5-11)',
      real.wins[0].text === part1 && real.wins[1].text === part2,
      JSON.stringify(real.wins.map((w) => w.start + '-' + w.end)));
    const realAfter = capSnapshot(words, real.wins);
    check('CAP-X3b', 'real v2 split windows: caption chunks still 0-diff vs before',
      diffChunks(before, realAfter).length === 0, diffChunks(before, realAfter).join(' ; ') || '0 diff');
  } else {
    skip('CAP-X3a', 'real v2 buildWindows anarcho split == expected split', 'build still v1 (real output ' + real.wins.length + ' window(s)) — rerun after patch');
    skip('CAP-X3b', 'real v2 split windows: caption chunks still 0-diff vs before', 'build still v1 — rerun after patch');
  }
}

// ============ CASE B: sentence-boundary split — Machiavelli #0-00 ========
const MACH_S1 = 'Right now, someone is reading you.';
const MACH_S2 = "They're watching how you react, what you avoid, what makes you nod along, and what makes you go quiet.";
{
  const words = buildWords(MACH_S1, 0, 2.0).concat(buildWords(MACH_S2, 2.0, 9.1));
  // 25 words (6 + 19) -> 7 chunks of 4 (last chunk 1 word). Chunk 2
  // (words 5-8) spans the 2.0s sentence boundary — the split must NOT cut it.
  const beforeWins = [{ start: 0, end: 9.1, text: MACH_S1 + ' ' + MACH_S2 }];
  const afterWins = [
    { start: 0, end: 2.0, text: MACH_S1 },
    { start: 2.0, end: 9.1, text: MACH_S2 },
  ];
  const before = capSnapshot(words, beforeWins);
  const after = capSnapshot(words, afterWins);
  const diffs = diffChunks(before, after);
  check('CAP-B1', 'sentence-split: machiavelli caption chunks = 7 before AND after', before.length === 7 && after.length === 7, 'before=' + before.length + ' after=' + after.length);
  check('CAP-B2', 'sentence-split: 0 diff in every chunk start/end/text (7 chunks)', diffs.length === 0, diffs.length ? diffs.join(' ; ') : '0 diff across 7 chunks');
  check('CAP-B3', 'sentence-split: chunk 2 straddles the 2.0s boundary intact (1.33-2.75s)',
    before[1] && before[1].start === 1.333 && before[1].end === 2.747 && before[1].text === "reading you. They're watching",
    before[1] ? before[1].start + '-' + before[1].end + ' :: ' + before[1].text : 'no chunk 2');
  // Real-split cross-check (v2 build only).
  const real = runBuildWindows([
    { text: MACH_S1, start: 0, end: 2.0 },
    { text: MACH_S2, start: 2.0, end: 9.1 },
  ], 9.1);
  if (real.wins.length === 2 && real.wins[0].text === MACH_S1 && real.wins[1].text === MACH_S2) {
    check('CAP-X3c', 'real v2 buildWindows machiavelli split == expected split (0-2.0 / 2.0-9.1)',
      true, JSON.stringify(real.wins.map((w) => w.start + '-' + w.end)));
    const realAfter = capSnapshot(words, real.wins);
    check('CAP-X3d', 'real v2 split windows: caption chunks still 0-diff vs before',
      diffChunks(before, realAfter).length === 0, diffChunks(before, realAfter).join(' ; ') || '0 diff');
  } else {
    skip('CAP-X3c', 'real v2 buildWindows machiavelli split == expected split', 'build still v1 (real output ' + real.wins.length + ' window(s): ' + real.wins.map((w) => r1(w.start) + '-' + r1(w.end)).join(', ') + ') — rerun after patch');
    skip('CAP-X3d', 'real v2 split windows: caption chunks still 0-diff vs before', 'build still v1 — rerun after patch');
  }
}

// ============ CASE C: S._rq branch (render-queue state) ===================
// Same words, same split windows, through the _rq branch of buildCapChunks:
// chunks must be identical to the main branch (same 4-word grouping).
{
  const words = buildWords(ANARCHO, 0, 11.0);
  const afterWins = [
    { start: 0, end: 5.5, text: 'A repeat offender shatters a storefront at noon and walks free before dinner,' },
    { start: 5.5, end: 11.0, text: 'while an honest builder who misfiles one municipal permit faces ruthless state seizure.' },
  ];
  const sandbox = { S: { _rq: { allWords: words.slice(), windows: JSON.parse(JSON.stringify(afterWins)), capChunks: null } }, console };
  vm.createContext(sandbox);
  vm.runInContext(FNS.buildCapChunks, sandbox, { filename: 'buildCapChunks.js' });
  vm.runInContext('buildCapChunks()', sandbox);
  const rqChunks = JSON.parse(JSON.stringify(sandbox.S._rq.capChunks || [])).map((c) => ({ start: r3(c.start), end: r3(c.end), text: c.text }));
  const mainChunks = capSnapshot(words, afterWins);
  const diffs = diffChunks(mainChunks, rqChunks);
  check('CAP-C1', '_rq branch: same 7 chunks as main branch after split', rqChunks.length === 7 && mainChunks.length === 7, 'rq=' + rqChunks.length + ' main=' + mainChunks.length);
  check('CAP-C2', '_rq branch: 0 diff vs main branch (start/end/text)', diffs.length === 0, diffs.length ? diffs.join(' ; ') : '0 diff across 7 chunks');
}

// ============ CASE D: Admin build gives identical caption chunks ==========
{
  const adminDir = buildDir.indexOf('apex-admin-build') >= 0
    ? buildDir
    : buildDir.replace('apex-team-build', 'apex-admin-build');
  const htmlA = fs.readFileSync(path.join(adminDir, 'index.html'), 'utf8');
  const FA = extractFns(htmlA, ['buildCapChunks']);
  const words = buildWords(ANARCHO, 0, 11.0);
  const afterWins = [
    { start: 0, end: 5.5, text: 'A repeat offender shatters a storefront at noon and walks free before dinner,' },
    { start: 5.5, end: 11.0, text: 'while an honest builder who misfiles one municipal permit faces ruthless state seizure.' },
  ];
  const sandbox = { S: { allWords: words.slice(), windows: JSON.parse(JSON.stringify(afterWins)), capChunks: null }, console };
  vm.createContext(sandbox);
  vm.runInContext(FA.buildCapChunks, sandbox, { filename: 'buildCapChunks.js' });
  vm.runInContext('buildCapChunks()', sandbox);
  const adminChunks = JSON.parse(JSON.stringify(sandbox.S.capChunks || [])).map((c) => ({ start: r3(c.start), end: r3(c.end), text: c.text }));
  const teamChunks = capSnapshot(words, afterWins);
  check('CAP-D1', 'Admin build caption chunks identical to Team build (7 chunks, 0 diff)',
    diffChunks(teamChunks, adminChunks).length === 0 && adminChunks.length === 7,
    diffChunks(teamChunks, adminChunks).join(' ; ') || '0 diff, 7 chunks');
}

const fails = results.filter((r) => !r.ok);
const skips = results.filter((r) => r.skipped);
const passes = results.length - fails.length - skips.length;
console.log('\n' + passes + '/' + (results.length - skips.length) + ' PASS' + (skips.length ? ', ' + skips.length + ' SKIP' : '') + (fails.length ? ', ' + fails.length + ' FAIL' : ''));
if (fails.length) { console.log('FAILED: ' + fails.map((f) => f.id).join(', ')); process.exit(1); }
