// ROUND 37 REPRO — the 3 failing transcribe windows (2026-11-28).
// R56 TEST-ONLY FIX (2026-12-07): buildWindows now calls tcRuleEmber() (authorized R56 Ember Ink 8–12s rule) — extracted into the vm sandbox; S.style unset here so it returns false and the v2.3 path is exercised unchanged. No product code touched.
// UPDATED 2026-11-28 for Timecode Mastery v2.3 (MIN 5s / MAX 8s): #4-10 comma-half
// 4.9s is now SHORT+flagged (cannot reach 5s); #4-22 is 3 windows (last two v2.2
// pieces merge 4.7+3.1=7.8s); the SEQUENCE proves #4-21 merges into the 6.9s window.
// Feeds EXACT user sentences + realistic word timings through the REAL
// buildWindows extracted from a build's index.html (same extraction as
// test.js). Words byte-identical; only window BOUNDARIES may change.
// Usage: node r37-repro-test.js [build-dir]  (default: Admin build)
// Exit 0 = all R37 expectations met; exit 1 = any fail.
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const buildDir = process.argv[2] || '/home/hatch/workspace/your_files/apex-admin-build';
const html = fs.readFileSync(path.join(buildDir, 'index.html'), 'utf8');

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

// Build word timings: words[i] starts after gaps[i] (gap BEFORE word i),
// each word lasts wd seconds. gaps: {index: gapSeconds} overrides base gap.
function makeWords(text, start, wd, baseGap, gaps) {
  const ws = text.split(/\s+/).filter(Boolean);
  const words = [];
  let t = start;
  ws.forEach((w, i) => {
    if (i > 0) t += (gaps && gaps[i] !== undefined) ? gaps[i] : baseGap;
    words.push({ word: w, start: +t.toFixed(3), end: +(t + wd).toFixed(3) });
    t += wd;
  });
  return { words, end: words.length ? words[words.length - 1].end : start };
}

function run(segs, words, audioDur) {
  const sandbox = { S: { audioDur }, console };
  vm.createContext(sandbox);
  for (const n of ['tc', 'normWord', 'splitClauses', 'splitNoPunctUnit', 'tcInkActive', 'tcRule3', 'tcRuleEmber', 'buildWindows']) {
    vm.runInContext(FNS[n], sandbox, { filename: n + '.js' });
  }
  const wins = vm.runInContext(
    'buildWindows(' + JSON.stringify(segs) + ',' + JSON.stringify(words) + ')',
    sandbox
  );
  return { wins, report: sandbox.S.winReport };
}

function r1(x) { return Math.round(x * 10) / 10; }
function show(label, res) {
  console.log('\n== ' + label + ' ==');
  res.wins.forEach((w, i) => {
    console.log('  [' + i + '] ' + (w.tc || '?') + ' ' + r1(w.start) + 's-' + r1(w.end) + 's (' + r1(w.end - w.start) + 's)' +
      (w.longSentence ? ' LONG' : '') + (w.shortWindow ? ' SHORT' : '') + ' :: ' + w.text);
  });
  console.log('  winReport: total=' + res.report.total + ' long=' + res.report.longSentences.length +
    ' short=' + res.report.shortWindows.length + ' merged=' + res.report.mergedWindows.length +
    ' splitSentences=' + res.report.splitSentences + ' noPunctSplits=' + res.report.noPunctSplits);
  // byte-identity: every input word must survive in exactly the joined text
  const joined = res.wins.map((w) => w.text).join(' ');
  return joined;
}

let fails = 0;
function expect(id, desc, ok, detail) {
  console.log((ok ? 'PASS' : 'FAIL') + ' ' + id + ' — ' + desc + (detail ? ' | ' + detail : ''));
  if (!ok) fails++;
}

// ---------- CASE 1: #4-10, 10.9s, predicate-start comma after "person," ----------
const T410 = 'Pulling back from people, from hobbies, from the things that once defined a person, can be one of the quietest signals that someone is turning inward, not out of sadness necessarily.';
const w410 = makeWords(T410, 0, 0.32, 0.0327, {}); // 31 words -> 10.901s
// ---------- CASE 2: #4-21, 1.2s ----------
const T421 = "Often it's energy.";
const w421 = makeWords(T421, 0, 0.36, 0.06, {}); // 3 words -> 1.20s
// ---------- CASE 3: #4-22, 18.1s, NO punctuation, SMALL gaps (0.04-0.20s) ----
// Capital gaps: Even 0.07, There 0.20 (largest), Some 0.18; largest-gap
// fallback inside last piece: "let" 0.19 (left would be 2.92s < MIN 3s, so
// must be skipped), then "world" 0.15 -> left 4.55s / right 3.08s.
const T422 = 'Conversation costs something Even love costs something and at some point the account runs low There also a deeper layer and it harder to say out loud Some people begin in their own way to let go of the world before the world lets go of them.';
const w422 = makeWords(T422, 0, 0.33, 0.04, { 3: 0.07, 15: 0.20, 27: 0.18, 35: 0.19, 39: 0.15, 40: 0.20 }); // 47 words -> 18.10s

console.log('Build: ' + buildDir);
console.log('Input durations: #4-10=' + w410.end + 's #4-21=' + w421.end + 's #4-22=' + w422.end + 's');

// Isolated runs (one segment each) — clean before/after picture per window.
const r410 = run([{ start: 0, end: w410.end, text: T410 }], w410.words, w410.end);
const j410 = show('#4-10 isolated (10.9s)', r410);
expect('R37-410a', '#4-10 -> 2 windows split after "person,"', r410.wins.length === 2 && r410.wins[0].text.trim().endsWith('person,'),
  'got ' + r410.wins.length + ' windows');
expect('R37-410b', '#4-10: 2 windows — 4.9s comma-half SHORT+flagged (cannot reach 5s), 6.0s in 5-8s', r410.wins.length === 2 && r1(r410.wins[0].end - r410.wins[0].start) === 4.9 && r410.wins[0].shortWindow === true && r1(r410.wins[1].end - r410.wins[1].start) === 6.0 && r410.report.shortWindows.length === 1,
  r410.wins.map((w) => r1(w.end - w.start)).join(','));
expect('R37-410c', '#4-10 words byte-identical (no word lost/added)', j410 === T410, 'joined==input: ' + (j410 === T410));
expect('R37-410d', '#4-10 NOT split at ", not" (contrast fragment kept)', r410.wins.length === 2 && r410.wins[1].text.indexOf('inward, not out of sadness') >= 0,
  r410.wins[1] ? r410.wins[1].text.slice(-45) : 'no window 2');

const r421 = run([{ start: 0, end: w421.end, text: T421 }], w421.words, w421.end);
const j421 = show('#4-21 isolated (1.2s)', r421);
expect('R37-421a', '#4-21 alone: 1 window, 1.2s, short+flagged (no neighbour to merge with)',
  r421.wins.length === 1 && r1(r421.wins[0].end - r421.wins[0].start) === 1.2 && r421.report.shortWindows.length === 1,
  'got ' + r421.wins.length + ' windows, short=' + r421.report.shortWindows.length);
expect('R37-421b', '#4-21 words byte-identical', j421 === T421, 'joined==input: ' + (j421 === T421));

const r422 = run([{ start: 0, end: w422.end, text: T422 }], w422.words, w422.end);
const j422 = show('#4-22 isolated (18.1s, no punctuation)', r422);
expect('R37-422a', '#4-22 -> 3 windows under v2.3 (5.7s + 4.6s + 7.8s — last two v2.2 pieces merge 4.7+3.1=7.8s; >8s recursion no longer fires at 7.8s)',
  r422.wins.length === 3, 'got ' + r422.wins.length + ' windows');
expect('R37-422b', '#4-22 every window 5-8s except the flagged 4.6s SHORT', r422.wins.length === 3 && r422.wins.every((w) => ((w.end - w.start) >= 5 && (w.end - w.start) <= 8) || w.shortWindow),
  r422.wins.map((w) => r1(w.end - w.start)).join(','));
expect('R37-422c', '#4-22 piece 2 starts "There", piece 3 starts "Some"',
  r422.wins[1] && r422.wins[1].text.indexOf('There also') === 0 && r422.wins[2] && r422.wins[2].text.indexOf('Some people') === 0,
  r422.wins.map((w) => w.text.slice(0, 20)).join(' | '));
expect('R37-422d', '#4-22 words byte-identical (no word lost/added)', j422 === T422, 'joined==input: ' + (j422 === T422));
expect('R37-422e', '#4-22 no long windows left', r422.report.longSentences.length === 0, 'long=' + r422.report.longSentences.length);

// Combined sequence (as in the real transcript: #4-10, then #4-21, then #4-22
// back-to-back) — shows the #4-21 merge math against real neighbours.
const w421b = makeWords(T421, w410.end, 0.36, 0.06, {});
const w422b = makeWords(T422, w410.end + w421.end, 0.33, 0.04, { 3: 0.07, 15: 0.20, 27: 0.18, 35: 0.19, 39: 0.15, 40: 0.20 });
const audioEnd = w422b.end;
const rSeq = run([
  { start: 0, end: w410.end, text: T410 },
  { start: w410.end, end: w410.end + w421.end, text: T421 },
  { start: w410.end + w421.end, end: audioEnd, text: T422 },
], w410.words.concat(w421b.words, w422b.words), audioEnd);
const jSeq = show('#4-10 + #4-21 + #4-22 SEQUENCE (back-to-back)', rSeq);
expect('R37-SEQa', 'sequence: words byte-identical overall', jSeq === T410 + ' ' + T421 + ' ' + T422, 'joined==input: ' + (jSeq === T410 + ' ' + T421 + ' ' + T422));
expect('R37-SEQb', 'sequence: every window 5-8s except flagged SHORTs (4.9s comma-half, 4.6s piece)',
  rSeq.wins.every((w) => ((w.end - w.start) >= 5 && (w.end - w.start) <= 8) || w.shortWindow),
  rSeq.wins.map((w) => r1(w.end - w.start) + (w.shortWindow ? ' SHORT' : '')).join(','));
expect('R37-SEQc', 'sequence: #4-21 MERGED — window 2 is 6.9s holding \'Often it\'s energy.\' + #4-22 piece 1, verbatim',
  rSeq.wins.length === 5 && rSeq.wins[2].text.indexOf("Often it's energy.") === 0 && rSeq.wins[2].text.indexOf('Conversation costs something') > 0 && r1(rSeq.wins[2].end - rSeq.wins[2].start) === 6.9 && rSeq.report.mergedWindows.length === 1,
  rSeq.wins[2] ? r1(rSeq.wins[2].end - rSeq.wins[2].start) + 's :: ' + rSeq.wins[2].text.slice(0, 60) : 'no window 2');
console.log('\n#4-21 merge math (sequence, v2.3): #4-21 spoken 1.2s; window before it is #4-10 piece 2 (6.0s, >= CLOSEW 5s so it closes, no merge into it); next window is #4-22 piece 1 (5.7s): 1.2+5.7=6.9s. Merge fires iff sum <= 8s — merged window 2 = 6.9s, merged=1.');

console.log('\n' + (fails === 0 ? 'ALL R37 CHECKS PASS' : fails + ' R37 CHECK(S) FAIL'));
process.exit(fails ? 1 : 0);
