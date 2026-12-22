// ROUND 38 REPRO — Timecode Mastery v2.2, FIX 2c REVISED (2026-11-28, user 10:12 PST).
// REVISED spec (replaces the 10:06 reading — "object word" REMOVED, it is unreliable):
// 1. NO object-word guessing. Split candidates are CLOSED WORD LISTS ONLY:
//    (a) comma + predicate-start (v2.1); (b) capitalised word after a real pause (v2.1);
//    (c) conjunction "and/but/or/so" FOLLOWED BY a subject pronoun (he/she/it/they/we/
//    you/I/this/that/there) — "and he..." is a complete clause.
// 2. COMPLETENESS CHECK after every split (fail-closed): both halves >=3s AND each half
//    holds a subject word + a verb word (closed lists) AND neither half ends with a
//    hanging word (and/but/or/to/of/in/on/with/a/the). ANY check fails -> DO NOT SPLIT —
//    window stays whole + flagged.
// 3. PREFER split points with a real Groq word gap >=0.35s (a real pause = natural break).
// Windows are either PERFECT splits or whole + flagged — never fragments.
// Repro cases use NO commas + NO capitals + CONTIGUOUS timings (gap 0) so the v2.1
// fallbacks (pause/capital + largest-gap) CANNOT split them — only 2c can.
// Usage: node r38-v22-repro-test.js [build-dir]  (default: Admin build)
// Exit 0 = all v2.2 expectations met; exit 1 = any fail.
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
// R56 TEST-ONLY FIX (2026-12-07): buildWindows now calls tcRuleEmber() (authorized R56 Ember Ink 8–12s rule) — extracted into the vm sandbox; S.style unset here so it returns false and the v2.3 path is exercised unchanged. No product code touched.

// Build word timings: words[i] starts after gaps[i] (gap BEFORE word i),
// each word lasts wd seconds. baseGap 0 + wd 0.5 = contiguous (gap 0) timings.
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

function makeSandbox() {
  const sandbox = { S: { audioDur: 60 }, console };
  vm.createContext(sandbox);
  for (const n of ['tc', 'normWord', 'splitClauses', 'splitNoPunctUnit', 'tcInkActive', 'tcRule3', 'tcRuleEmber', 'buildWindows']) {
    vm.runInContext(FNS[n], sandbox, { filename: n + '.js' });
  }
  return sandbox;
}
function runE2E(segs, words, audioDur) {
  const sandbox = makeSandbox();
  sandbox.S.audioDur = audioDur;
  const wins = vm.runInContext(
    'buildWindows(' + JSON.stringify(segs) + ',' + JSON.stringify(words) + ')',
    sandbox
  );
  return { wins, report: sandbox.S.winReport };
}
function runUnit(unit) {
  const sandbox = makeSandbox();
  return vm.runInContext('splitNoPunctUnit(' + JSON.stringify(unit) + ')', sandbox);
}
function unitFrom(text, wd, withTimes) {
  const ws = text.split(/\s+/).filter(Boolean);
  const total = ws.length * wd;
  const wmap = withTimes ? ws.map((w, i) => ({ word: w, start: +(i * wd).toFixed(3), end: +((i + 1) * wd).toFixed(3) })) : [];
  return { start: 0, end: total, text, wmap };
}

function r1(x) { return Math.round(x * 10) / 10; }
let fails = 0;
function expect(id, desc, ok, detail) {
  console.log((ok ? 'PASS' : 'FAIL') + ' ' + id + ' — ' + desc + (detail ? ' | ' + detail : ''));
  if (!ok) fails++;
}
function wordsOk(pieces, text) {
  return pieces.map((p) => p.text).join(' ') === text;
}

// ---------- C1 (e2e): 22-word 11s run-on, "and he" at 5.0s, gaps 0 → split at "and" ----------
const T1 = 'the old farmer walked slowly down the long dusty road and he carried a heavy wooden bucket full of cold spring water';
const w1 = makeWords(T1, 0, 0.5, 0, {});
const r1res = runE2E([{ text: T1, start: 0, end: 11 }], w1.words, 11);
console.log('\n== C1 e2e 11s run-on, valid "and he..." ==');
r1res.wins.forEach((w, i) => console.log('  [' + i + '] ' + r1(w.start) + 's-' + r1(w.end) + 's (' + r1(w.end - w.start) + 's) :: ' + w.text));
expect('C1', '11s run-on → 2 windows', r1res.wins.length === 2, 'got ' + r1res.wins.length);
expect('C1a', 'split AT "and" (2nd window starts with "and he")', r1res.wins.length === 2 && r1res.wins[1].text.indexOf('and he ') === 0, r1res.wins[1] ? r1res.wins[1].text.slice(0, 20) : '-');
expect('C1b', 'pieces 5.0s + 6.0s (both 5-8s under v2.3)', r1res.wins.length === 2 && r1(r1res.wins[0].end - r1res.wins[0].start) === 5.0 && r1(r1res.wins[1].end - r1res.wins[1].start) === 6.0);
expect('C1c', 'words byte-identical', wordsOk(r1res.wins, T1));

// ---------- C2 (unit, NO timings): same sentence, proportional 4/5/7s marks ----------
const u2 = unitFrom(T1, 0.5, false);
const p2 = runUnit(u2);
console.log('\n== C2 unit, no timings ==');
p2.forEach((p, i) => console.log('  [' + i + '] ' + r1(p.start) + 's-' + r1(p.end) + 's (' + r1(p.end - p.start) + 's) :: ' + p.text));
expect('C2', 'no-timings 11s run-on → 2 pieces', p2.length === 2, 'got ' + p2.length);
expect('C2a', 'split AT "and he" (2nd piece starts with "and he")', p2.length === 2 && p2[1].text.indexOf('and he ') === 0, p2[1] ? p2[1].text.slice(0, 20) : '-');
expect('C2b', 'pieces 5.0s + 6.0s', p2.length === 2 && r1(p2[0].end - p2[0].start) === 5.0 && r1(p2[1].end - p2[1].start) === 6.0);
expect('C2c', 'words byte-identical', wordsOk(p2, T1));

// ---------- C3a: "fish and chips" — "and" NOT followed by a pronoun must NOT split ----------
const T3a = 'the hungry children ate fish and chips with salt and pepper every single day after school and drank cold milk slowly';
const u3a = unitFrom(T3a, 0.5, true);
const p3a = runUnit(u3a);
console.log('\n== C3a "fish and chips": and + non-pronoun in band ==');
p3a.forEach((p, i) => console.log('  [' + i + '] ' + r1(p.start) + 's-' + r1(p.end) + 's (' + r1(p.end - p.start) + 's) :: ' + p.text));
expect('C3a', '"and pepper" (4.5s) is NOT a split — stays whole 10.5s', p3a.length === 1 && r1(p3a[0].end - p3a[0].start) === 10.5, 'got ' + p3a.length + ' piece(s)');
expect('C3a1', 'words byte-identical', wordsOk(p3a, T3a));

// ---------- C3b: first half ending with "to" must NOT split ----------
const T3b = 'the old farmer walked slowly down the long dusty road to and he carried a heavy wooden bucket full of cold spring water';
const u3b = unitFrom(T3b, 0.5, true);
const p3b = runUnit(u3b);
console.log('\n== C3b first half ends "to" ==');
p3b.forEach((p, i) => console.log('  [' + i + '] ' + r1(p.start) + 's-' + r1(p.end) + 's (' + r1(p.end - p.start) + 's) :: ' + p.text));
expect('C3b', 'first half "...road to" hangs — stays whole 11.5s', p3b.length === 1 && r1(p3b[0].end - p3b[0].start) === 11.5, 'got ' + p3b.length + ' piece(s)');
expect('C3b1', 'words byte-identical', wordsOk(p3b, T3b));

// ---------- C3c: second half ending with "to" must NOT split ----------
const T3c = 'the very old farmer walked very slowly down the very long dusty country road and he really wanted to go to';
const u3c = unitFrom(T3c, 0.5, true);
const p3c = runUnit(u3c);
console.log('\n== C3c second half ends "to" ==');
p3c.forEach((p, i) => console.log('  [' + i + '] ' + r1(p.start) + 's-' + r1(p.end) + 's (' + r1(p.end - p.start) + 's) :: ' + p.text));
expect('C3c', 'second half "...wanted to go to" hangs — stays whole 10.5s', p3c.length === 1 && r1(p3c[0].end - p3c[0].start) === 10.5, 'got ' + p3c.length + ' piece(s)');
expect('C3c1', 'words byte-identical', wordsOk(p3c, T3c));

// ---------- C4 (e2e recursion): 34-word 17s run-on, "and he" at 5.0s and 11.0s ----------
const T4 = 'the old farmer walked slowly down the long dusty road and he carried a heavy wooden bucket full of cold spring water and he drank it slowly then he rested under the old tree';
const w4 = makeWords(T4, 0, 0.5, 0, {});
const r4 = runE2E([{ text: T4, start: 0, end: 17 }], w4.words, 17);
console.log('\n== C4 e2e 17s recursion ==');
r4.wins.forEach((w, i) => console.log('  [' + i + '] ' + r1(w.start) + 's-' + r1(w.end) + 's (' + r1(w.end - w.start) + 's) :: ' + w.text));
expect('C4', '17s run-on → 3 windows (recurse)', r4.wins.length === 3, 'got ' + r4.wins.length);
expect('C4a', '2nd + 3rd windows start with "and he"', r4.wins.length === 3 && r4.wins[1].text.indexOf('and he ') === 0 && r4.wins[2].text.indexOf('and he ') === 0);
expect('C4b', 'pieces 5.0s + 6.0s + 6.0s (all 5-8s under v2.3)', r4.wins.length === 3 && r1(r4.wins[0].end - r4.wins[0].start) === 5.0 && r1(r4.wins[1].end - r4.wins[1].start) === 6.0 && r1(r4.wins[2].end - r4.wins[2].start) === 6.0);
expect('C4c', 'words byte-identical', wordsOk(r4.wins, T4));

// ---------- C5 (guard): 9.5s run-on (<=10s) must NOT split via 2c ----------
const T5 = 'the old farmer walked slowly down the long dusty road and he carried a heavy bucket full of water';
const u5 = unitFrom(T5, 0.5, true);
const p5 = runUnit(u5);
console.log('\n== C5 guard, 9.5s stays whole ==');
p5.forEach((p, i) => console.log('  [' + i + '] ' + r1(p.start) + 's-' + r1(p.end) + 's (' + r1(p.end - p.start) + 's) :: ' + p.text));
expect('C5', '9.5s run-on stays whole (2c gate is >10s)', p5.length === 1 && r1(p5[0].end - p5[0].start) === 9.5, 'got ' + p5.length + ' piece(s)');
expect('C5a', 'words byte-identical', wordsOk(p5, T5));

// ---------- C6 (gap preference): "and he" at 4.5s (gap 0) vs "but she" at 6.9s (gap 0.4s) ----------
// Real 0.4s Groq pause before "but" must WIN over the nearer-to-5s "and".
const T6 = 'the old farmer walked slowly down the long dusty and he carried road but she waited quietly for him every single day';
const ws6 = T6.split(/\s+/).filter(Boolean);
const wm6 = ws6.map((w, j) => {
  const st = j < 13 ? j * 0.5 : j * 0.5 + 0.4; // 0.4s pause inserted before word 13 ("but")
  return { word: w, start: +st.toFixed(3), end: +(st + 0.5).toFixed(3) };
});
const u6 = { start: 0, end: 11.4, text: T6, wmap: wm6 };
const p6 = runUnit(u6);
console.log('\n== C6 gap preference: 0.4s pause before "but she" ==');
p6.forEach((p, i) => console.log('  [' + i + '] ' + r1(p.start) + 's-' + r1(p.end) + 's (' + r1(p.end - p.start) + 's) :: ' + p.text));
expect('C6', 'gapped "but she" (6.9s) beats nearer "and he" (4.5s) → 2 pieces', p6.length === 2, 'got ' + p6.length);
expect('C6a', 'split AT "but she" (2nd piece starts with "but she")', p6.length === 2 && p6[1].text.indexOf('but she ') === 0, p6[1] ? p6[1].text.slice(0, 20) : '-');
expect('C6b', 'pieces 6.5s + 4.5s (unit level: 0.4s pause gap sits between pieces; HOLD extends the first window to 6.9s in buildWindows output)', p6.length === 2 && r1(p6[0].end - p6[0].start) === 6.5 && r1(p6[1].end - p6[1].start) === 4.5, p6.length === 2 ? r1(p6[0].end - p6[0].start) + 's + ' + r1(p6[1].end - p6[1].start) + 's' : '-');
expect('C6c', 'words byte-identical', wordsOk(p6, T6));

console.log('\n==== R38-V22 REVISED: ' + (fails === 0 ? 'ALL PASS' : fails + ' FAIL') + ' ====');
process.exit(fails ? 1 : 0);
