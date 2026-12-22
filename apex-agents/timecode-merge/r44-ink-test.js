// R44 INK 3–5s RULE + BACKWARD MERGE — Mr Image Prompt area check (Round 44, v1.0.15).
// SPEC (R49, 2026-11-30, supersedes the void R44/R45 3–7s spec — verified against the
// r54 freeze, whose tcRule3()/tcRuleLabel() already return the 3–5s rule, so these
// expectations were already stale at R54):
//   style == inkstickman (or psychstickman/military/pixar/relationship) -> MIN 3s /
//   close 3s / MAX 5s, merge while <3s and sum <=5s, never mid-sentence; a SHORT window
//   (<3s) that cannot merge forward (next would cross MAX 5s) merges BACKWARD into the
//   previous window if prev+short <=5s; first-window SHORT stays SHORT + flagged.
//   Every other style (incl. history) stays Timecode Mastery v2.3 (MIN 5s / close 5s /
//   MAX 8s, NO backward merge).
// Runs the REAL tcInkActive / tcRuleLabel / buildWindows / buildPrompts extracted
// from each live build in a vm. Exit 0 = ALL PASS, 1 = any FAIL (NO-GO).
// Usage: node r44-ink-test.js   (defaults: live Admin + live Team)
//
// TEST-ONLY FIX HISTORY (no product code touched):
// - 2026-11-29 (this pass): old 3–5s expectations replaced with FINAL 3–7s +
//   backward-merge cases (K19–K23). Also fixed a structural bug in the void
//   version: check() took (id, ok, detail) but most calls passed
//   (id, desc, ok, detail), so the desc string landed in `ok` and K5/K7–K10/
//   K15–K17 could NEVER fail (vacuous PASS). check() is now (id, desc, ok,
//   detail) like timecode-merge/test.js, and every call passes all four.
// - R56 TEST-ONLY FIX (2026-12-07): (a) R49 changed the rule to 3–5s (MIN 3 / close 3 /
//   MAX 5, 5 styles; history OUT to v2.3) — K5/K7–K9/K19/K20/K22 expectations updated to
//   the live 3–5s outcomes, verified by running the REAL buildWindows from the live
//   builds (Ink SENTS -> 4 windows [3.4, 2.6, 4.3, 4.7]; Love -> [5.0, 1.8 SHORT, 3.5,
//   2.0 SHORT], no backward merge — 5.0+1.8=6.8 > MAX 5). (b) buildWindows now calls
//   tcRuleEmber() (authorized R56) — extracted into the vm sandbox. (c) buildPrompts now
//   calls inkRefFor() (R49-era Ink era reference) — inkRefFor + inkEraRef + the
//   INK_REF_MODERN/ANCIENT + INK_ERA_MODERN/ANCIENT/ANCIENT_PHRASES live values are
//   extracted into the prompts sandbox. No product code touched.
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ADMIN = '/home/hatch/workspace/your_files/apex-admin-build/index.html';
const TEAM = '/home/hatch/workspace/your_files/apex-team-build/index.html';

let pass = 0, fail = 0;
const failures = [];
function check(id, desc, ok, detail) {
  if (ok) { pass++; console.log('PASS ' + id + ' — ' + desc + (detail ? ' | ' + detail : '')); }
  else { fail++; failures.push(id); console.log('FAIL ' + id + ' — ' + desc + (detail ? ' | ' + detail : '')); }
}
function r1(x) { return Math.round(x * 10) / 10; }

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
function extractStyles(html) {
  const i = html.indexOf('var STYLES={');
  const j = html.indexOf('\n};', i);
  const src = html.slice(i, j + 3);
  const sandbox = {};
  vm.createContext(sandbox);
  vm.runInContext(src + '\nthis.STYLES=STYLES;', sandbox);
  return sandbox.STYLES;
}
function braceEnd(src, i) {
  let d = 0, q = null, esc = false;
  for (; i < src.length; i++) {
    const c = src[i];
    if (q) { if (esc) esc = false; else if (c === '\\') esc = true; else if (c === q) q = null; continue; }
    if (c === "'" || c === '"' || c === '`') { q = c; continue; }
    if (c === '{') d++;
    else if (c === '}') { d--; if (d === 0) return i + 1; }
  }
  return -1;
}

// Synthetic transcript (evenly-paced words, same model as timecode-merge/test.js):
// S1 3.4s sentence, S2 2.6s sentence, S3 9.0s comma sentence (21 words, comma after word 10).
const S1 = 'The old farmer walked slowly down the road.';
const S2 = 'He carried a heavy wooden bucket.';
const S3 = 'The old farmer walked slowly down the road each morning, while his wife stayed home and cooked breakfast for the children.';
const S3A = 'The old farmer walked slowly down the road each morning,';
const S3B = 'while his wife stayed home and cooked breakfast for the children.';
const SENTS = [
  { text: S1, start: 0, end: 3.4 },
  { text: S2, start: 3.4, end: 6.0 },
  { text: S3, start: 6.0, end: 15.0 },
];
// Love case (backward-merge demo, user example 2026-11-29 12:47 PST):
// A 5.0s closes alone; B1+B2 merge to a 1.8s SHORT window (next C 5.5s would make
// 7.3s > MAX 7s, so no forward merge); C 5.5s alone.
const LA = 'You feel it before you understand it completely now.';
const LB1 = 'You swipe left.';
const LB2 = 'You swipe right.';
const LC = 'Love grows slowly when two people truly listen every day now.';
const LOVE = [
  { text: LA, start: 0, end: 5.0 },
  { text: LB1, start: 5.0, end: 5.9 },
  { text: LB2, start: 5.9, end: 6.8 },
  { text: LC, start: 6.8, end: 12.3 },
];
// First-window SHORT edge: D1 1.5s has no previous window, so it stays SHORT + flagged.
const FD1 = 'Night fell fast here.';
const FD2 = 'The old farmer walked slowly down the road each morning today.';
const FIRST = [
  { text: FD1, start: 0, end: 1.5 },
  { text: FD2, start: 1.5, end: 7.5 },
];
// Backward-merge POSITIVE case (R56, live 3–5s rule): A 3.0s window closes at its dot
// (CLOSEW 3s); B 1.5s SHORT cannot merge forward (1.5+4.0=5.5 > MAX 5s) but merges
// BACKWARD (3.0+1.5=4.5 <= MAX 5s); C 4.0s is unsplittable (no comma, no he/she/and,
// no capital split point) so it stays whole. Verified live 2026-12-07: 2 windows
// [4.5s, 4.0s], mergedWindows has one backward:true entry (dur 4.5), zero shorts.
const BW1 = 'Ancient humans walked far today now.';
const BW2 = 'You swipe left.';
const BW3 = 'The river flowed slowly past the quiet village today.';
const BW = [
  { text: BW1, start: 0, end: 3.0 },
  { text: BW2, start: 3.0, end: 4.5 },
  { text: BW3, start: 4.5, end: 8.5 },
];
function buildSegsWords(sents) {
  const segs = [], words = [];
  for (const s of sents) {
    segs.push({ start: s.start, end: s.end, text: s.text });
    const ws = s.text.split(/\s+/).filter(Boolean);
    const n = ws.length, d = s.end - s.start;
    ws.forEach((w, i) => {
      words.push({ word: w, start: +(s.start + (d * i) / n).toFixed(3), end: +(s.start + (d * (i + 1)) / n).toFixed(3) });
    });
  }
  return { segs, words };
}

for (const [buildPath, label] of [[ADMIN, 'ADMIN'], [TEAM, 'TEAM']]) {
  const html = fs.readFileSync(buildPath, 'utf8');
  const FNS = extractFns(html, ['tc', 'normWord', 'splitClauses', 'splitNoPunctUnit', 'tcInkActive', 'tcRule3', 'tcRuleEmber', 'tcRuleLabel', 'buildWindows', 'buildPrompts']);
  const STYLES = extractStyles(html);

  function runWindows(style, sents) {
    const { segs, words } = buildSegsWords(sents);
    const sandbox = { S: { audioDur: sents[sents.length - 1].end, style }, console };
    vm.createContext(sandbox);
    for (const n of ['tc', 'normWord', 'splitClauses', 'splitNoPunctUnit', 'tcInkActive', 'tcRule3', 'tcRuleEmber', 'tcRuleLabel', 'buildWindows']) {
      vm.runInContext(FNS[n], sandbox, { filename: n + '.js' });
    }
    const wins = vm.runInContext('buildWindows(' + JSON.stringify(segs) + ',' + JSON.stringify(words) + ')', sandbox);
    const inkActive = vm.runInContext('tcInkActive()', sandbox);
    const ruleLabel = vm.runInContext('tcRuleLabel()', sandbox);
    return { wins, report: sandbox.S.winReport, inkActive, ruleLabel };
  }

  // real buildPrompts in vm over a given window list (inkstickman style)
  // R56 TEST-ONLY FIX: buildPrompts calls the REAL inkRefFor() (live, R49-era) when the
  // style has a ref (inkstickman only) — extract it + its dependencies (inkEraRef and the
  // INK_REF_MODERN/ANCIENT + INK_ERA_MODERN/ANCIENT/ANCIENT_PHRASES live values) or the
  // sandbox crashes with ReferenceError: inkRefFor is not defined.
  const IRF = extractFns(html, ['inkRefFor', 'inkEraRef']);
  const INK_REFS = ['INK_REF_MODERN', 'INK_REF_ANCIENT', 'INK_ERA_MODERN', 'INK_ERA_ANCIENT', 'INK_ERA_ANCIENT_PHRASES'].map((n) => {
    const m = n.indexOf('PHRASES') >= 0 || n.indexOf('ERA_') >= 0
      ? html.match(new RegExp('var ' + n + '=\\[[^\\]]*\\];'))
      : html.match(new RegExp("var " + n + "='[^']*';"));
    if (!m) throw new Error('live value not found: ' + n);
    return m[0];
  }).join('\n');
  const bpStart = html.indexOf('function buildPrompts(');
  const bpBrace = html.indexOf('{', bpStart);
  const bpSrc = html.slice(bpStart, braceEnd(html, bpBrace));
  function promptsFor(wins) {
    const el = () => ({ textContent: '', innerHTML: '', classList: { remove() {}, add() {}, toggle() {} }, style: {} });
    const sb2 = { S: { windows: wins.map((w) => ({ ...w })), prompts: [], style: 'inkstickman', images: [] }, STYLES, $: () => el(), toast: () => {}, prepareBulk: () => {}, esc: (s) => s, tc: (s) => '0-' + String(Math.floor(s)).padStart(2, '0'), window: {} };
    sb2.window.apexAPI = undefined;
    vm.createContext(sb2);
    vm.runInContext(IRF.inkEraRef, sb2);
    vm.runInContext(IRF.inkRefFor, sb2);
    vm.runInContext(INK_REFS, sb2);
    vm.runInContext(bpSrc + '\nbuildPrompts(false);', sb2);
    return sb2.S.prompts;
  }

  // --- K1: helpers exist + Ink detection ---
  check('K1-' + label, 'tcInkActive/tcRuleLabel extracted from live ' + label, !!(FNS.tcInkActive && FNS.tcRuleLabel));
  const ink = runWindows('inkstickman', SENTS);
  const v23 = runWindows('whiteboard', SENTS);
  const none = runWindows(undefined, SENTS);
  check('K2-' + label, 'tcInkActive() true when S.style=inkstickman', ink.inkActive === true);
  check('K3-' + label, 'tcInkActive() false when S.style=whiteboard', v23.inkActive === false);
  check('K4-' + label, 'tcInkActive() false when S.style unset (v2.3 default)', none.inkActive === false);
  check('K5-' + label, "tcRuleLabel() == 'INK 3–5s' when Ink active (R49 rule)", ink.ruleLabel === 'INK 3–5s', 'got: ' + ink.ruleLabel);
  check('K6-' + label, 'tcRuleLabel() == v2.3 label otherwise', v23.ruleLabel === 'TIMECODE MASTERY v2.3 — MIN 5s / close 5s / MAX 8s / comma-split >8s', 'got: ' + v23.ruleLabel);

  // --- K7-K10: Ink windows are 3–5s (R49 spec) ---
  // S1 3.4s closes alone at its full stop (>= CLOSEW 3s); S2 2.6s stays SHORT — it
  // cannot merge forward (S3's first comma piece 4.3s would make 6.9s > MAXW 5s) nor
  // backward (3.4+2.6=6.0s > MAXW 5s); S3 9.0s > MAXW 5s comma-splits into 4.3s + 4.7s.
  check('K7-' + label, 'Ink: 4 windows (S1 alone 3.4s; S2 SHORT 2.6s; S3 comma-split 4.3s + 4.7s)',
    ink.wins.length === 4, 'got ' + ink.wins.length + ': ' + ink.wins.map((w) => r1(w.end - w.start)).join(', '));
  check('K8-' + label, 'Ink: window 1 = S1 alone verbatim, 3.4s; window 2 = S2 alone, 2.6s SHORT',
    ink.wins[0] && r1(ink.wins[0].end - ink.wins[0].start) === 3.4 && ink.wins[0].text === S1 &&
    ink.wins[1] && r1(ink.wins[1].end - ink.wins[1].start) === 2.6 && ink.wins[1].text === S2 && ink.wins[1].shortWindow === true,
    ink.wins[0] ? (ink.wins[0].end - ink.wins[0].start).toFixed(1) + 's :: ' + ink.wins[0].text.slice(0, 50) : 'no window');
  check('K9-' + label, 'Ink: exactly ONE short window on this transcript (S2 2.6s, flagged)',
    ink.report.shortWindows.length === 1 && ink.report.shortWindows[0].dur === 2.6 && ink.wins[1].shortWindow === true,
    'shortWindows=' + JSON.stringify(ink.report.shortWindows.map((s) => s.dur)));
  const inkOver = ink.wins.filter((w) => (w.end - w.start) > 5 && !w.longSentence);
  check('K10-' + label, 'Ink: no window > 5s except flagged long (comma halves 4.3s/4.7s, none long)',
    inkOver.length === 0 && ink.report.longSentences.length === 0,
    'over=' + inkOver.length + ' long=' + ink.report.longSentences.length);

  // --- K11-K13: v2.3 unchanged on the SAME transcript ---
  check('K11-' + label, 'v2.3: 3 windows on the same transcript (S1+S2 merge to 6.0s, S3 comma-splits)',
    v23.wins.length === 3, 'got ' + v23.wins.length + ': ' + v23.wins.map((w) => r1(w.end - w.start)).join(', '));
  check('K12-' + label, 'v2.3: window 1 = S1+S2 merged verbatim, 6.0s (3.4s stays open under MIN 5s)',
    v23.wins[0] && r1(v23.wins[0].end - v23.wins[0].start) === 6.0 && v23.wins[0].text === S1 + ' ' + S2,
    v23.wins[0] ? (v23.wins[0].end - v23.wins[0].start).toFixed(1) + 's :: ' + v23.wins[0].text.slice(0, 50) : 'no window');
  const v23Over = v23.wins.filter((w) => (w.end - w.start) > 8 && !w.longSentence);
  const v23Under = v23.wins.filter((w) => (w.end - w.start) < 5 && !w.shortWindow);
  check('K13-' + label, 'v2.3: no window > 8s unflagged, no window < 5s unflagged (comma halves ARE flagged short, as before)',
    v23Over.length === 0 && v23Under.length === 0, 'over=' + v23Over.length + ' under=' + v23Under.length);

  // --- K14: no sentence dropped under either rule ---
  for (const r of [ink, v23]) {
    const nm = r === ink ? 'Ink' : 'v2.3';
    const joined = r.wins.map((w) => w.text).join(' ');
    check('K14-' + label + '-' + nm, nm + ': joined window text == joined sentences (0 dropped words)',
      joined === S1 + ' ' + S2 + ' ' + S3, 'joined len ' + joined.length);
  }

  // --- K15-K17: real buildPrompts under Ink windows + inkstickman style ---
  const prompts = promptsFor(ink.wins);
  check('K15-' + label, 'Ink buildPrompts: prompts == Ink windows (4, zero dropped)',
    prompts.length === ink.wins.length, prompts.length + ' vs ' + ink.wins.length);
  const match = prompts.length === ink.wins.length && prompts.every((p, i) => p.text === ink.wins[i].text && p.full.indexOf(ink.wins[i].text) >= 0);
  check('K16-' + label, 'Ink buildPrompts: every prompt carries its window sentence VERBATIM (100% sentence-match)',
    match, prompts.map((p) => (p.text || '').slice(0, 30)).join(' | '));
  const flat = prompts.every((p) => p.full.indexOf('Flat 2D cartoon illustration') >= 0);
  const notext = prompts.every((p) => p.full.indexOf('No text ever') >= 0);
  check('K17-' + label, 'Ink buildPrompts: every prompt has Flat 2D + No text ever (preset #20 intact under R44)',
    flat && notext, 'flat=' + flat + ' notext=' + notext);

  // --- K18: splitNoPunctUnit takes the R44 maxW param ---
  check('K18-' + label, 'splitNoPunctUnit(u, maxW) signature present (R44 fallback follows active rule)',
    html.indexOf('function splitNoPunctUnit(u, maxW)') >= 0);

  // --- K19-K21: BACKWARD MERGE under the R49 3–5s rule (Love case) ---
  // Under MAX 5s the R44 Love backward merge CANNOT fire: LA 5.0s + 1.8s SHORT = 6.8s > 5s,
  // and the LC split pieces (3.5s + 2.0s SHORT) cannot merge backward either (3.5+2.0=5.5 > 5s).
  // LC 5.5s itself force-splits (no-comma fallback) into 3.5s + 2.0s SHORT. Live result:
  // 4 windows [5.0s, 1.8s SHORT, 3.5s, 2.0s SHORT], shorts=2, no backward entry.
  const inkLove = runWindows('inkstickman', LOVE);
  const v23Love = runWindows('whiteboard', LOVE);
  check('K19-' + label, 'Ink Love: 4 windows [5.0s, 1.8s SHORT, 3.5s, 2.0s SHORT] (backward merge blocked: 5.0+1.8=6.8 > MAX 5s; LC force-splits 3.5+2.0)',
    inkLove.wins.length === 4 && r1(inkLove.wins[0].end - inkLove.wins[0].start) === 5.0 && r1(inkLove.wins[1].end - inkLove.wins[1].start) === 1.8 && r1(inkLove.wins[2].end - inkLove.wins[2].start) === 3.5 && r1(inkLove.wins[3].end - inkLove.wins[3].start) === 2.0 && inkLove.report.shortWindows.length === 2,
    'got ' + inkLove.wins.map((w) => r1(w.end - w.start)).join(', ') + ' shorts=' + inkLove.report.shortWindows.length);
  const bwEntry = inkLove.report.mergedWindows.filter((m) => m.backward === true);
  check('K20-' + label, 'Ink Love: mergedWindows has NO backward:true entry under MAX 5s; window 2 is the LB1+LB2 SHORT (1.8s), window 3 starts LC ("Love grows slowly")',
    bwEntry.length === 0 && inkLove.wins[1].text === LB1 + ' ' + LB2 && inkLove.wins[2].text.indexOf('Love grows slowly') === 0,
    'backward entries=' + JSON.stringify(bwEntry) + ' w2=' + (inkLove.wins[1] ? inkLove.wins[1].text.slice(0, 40) : 'none'));
  const v23Bw = v23Love.report.mergedWindows.filter((m) => m.backward === true);
  check('K21-' + label, 'v2.3 Love: 2 windows [5.0s, 7.3s] (forward merge, no backward merge — Ink only)',
    v23Love.wins.length === 2 && r1(v23Love.wins[0].end - v23Love.wins[0].start) === 5.0 && r1(v23Love.wins[1].end - v23Love.wins[1].start) === 7.3 && v23Bw.length === 0,
    'got ' + v23Love.wins.map((w) => r1(w.end - w.start)).join(', ') + ' backward=' + v23Bw.length);

  // --- K22: first-window SHORT stays SHORT + flagged (no previous window) ---
  // FD2 6.0s > MAX 5s force-splits (no-comma fallback) into 3.8s + 2.2s SHORT; the 2.2s
  // piece cannot merge backward (3.8+2.2=6.0 > MAX 5s). Live: 3 windows, shorts=[1.5, 2.2].
  const inkFirst = runWindows('inkstickman', FIRST);
  check('K22-' + label, 'Ink first-window SHORT: 3 windows [1.5s SHORT, 3.8s, 2.2s SHORT], shortWindows=[1.5, 2.2], no backward entry',
    inkFirst.wins.length === 3 && inkFirst.wins[0].shortWindow === true && r1(inkFirst.wins[0].end - inkFirst.wins[0].start) === 1.5 && r1(inkFirst.wins[1].end - inkFirst.wins[1].start) === 3.8 && r1(inkFirst.wins[2].end - inkFirst.wins[2].start) === 2.2 && inkFirst.wins[2].shortWindow === true && inkFirst.report.shortWindows.length === 2 && inkFirst.report.mergedWindows.filter((m) => m.backward === true).length === 0,
    'got ' + inkFirst.wins.map((w) => r1(w.end - w.start) + (w.shortWindow ? ' SHORT' : '')).join(', '));

  // --- K23: prompts == windows on the backward-merged Love windows ---
  const lovePrompts = promptsFor(inkLove.wins);
  const loveMatch = lovePrompts.length === inkLove.wins.length && lovePrompts.every((p, i) => p.text === inkLove.wins[i].text && p.full.indexOf(inkLove.wins[i].text) >= 0);
  check('K23-' + label, 'Ink Love buildPrompts: prompts == windows (4), every window sentence carried VERBATIM',
    loveMatch, lovePrompts.map((p) => (p.text || '').slice(0, 40)).join(' | '));

  // --- K24-K25: BACKWARD MERGE positive case (BW dataset, R56) ---
  const inkBw = runWindows('inkstickman', BW);
  const bwEntry2 = inkBw.report.mergedWindows.filter((m) => m.backward === true);
  check('K24-' + label, 'Ink BW: 2 windows [4.5s, 4.0s], zero shorts (1.5s SHORT backward-merged into 3.0s prev: 4.5 <= MAX 5s)',
    inkBw.wins.length === 2 && r1(inkBw.wins[0].end - inkBw.wins[0].start) === 4.5 && r1(inkBw.wins[1].end - inkBw.wins[1].start) === 4.0 && inkBw.report.shortWindows.length === 0,
    'got ' + inkBw.wins.map((w) => r1(w.end - w.start)).join(', ') + ' shorts=' + inkBw.report.shortWindows.length);
  check('K25-' + label, 'Ink BW: mergedWindows has exactly one backward:true entry (dur 4.5s); window 1 text == BW1 + BW2, window 2 == BW3',
    bwEntry2.length === 1 && bwEntry2[0].dur === 4.5 && inkBw.wins[0].text === BW1 + ' ' + BW2 && inkBw.wins[1].text === BW3,
    'backward entries=' + JSON.stringify(bwEntry2));
}

console.log('\n===== r44-ink-test.js: ' + pass + ' PASS, ' + fail + ' FAIL =====');
if (fail) { console.log('FAILURES: ' + failures.join(', ')); process.exit(1); }
