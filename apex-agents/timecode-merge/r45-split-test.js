// R45 3–5s SPLIT RULE for 5 styles — Mr Image Prompt area check (Round 45, v1.0.16).
// USER ORDER 2026-11-29 14:01/14:04/14:05 PST (supersedes the R44 Ink-only rule), AS
// REVISED BY R49 (2026-11-30): styles inkstickman + psychstickman + military + pixar +
// relationship -> MIN 3s / close 3s (first dot/comma after 3s; if none by 5s, first
// dot/comma after 5s) / MAX 5s. If NO dot/comma at all, break at 5s on he / she / and
// (+ R49 Spanish y/o/pero/cuando/porque/mientras/aunque/si) ONLY (NO "her").
// Both halves >=3s AND subject+verb, else whole + flagged (fail-closed).
// LONG flag for windows kept whole over 5s. Merge MAX guard (never past 5s).
// #11-40 backward merge (prev+short <= 5s). HISTORY is NOT rule-3 since R49 — it is
// Timecode Mastery v2.3 like every other style. Global Timecode Mastery v2.3 (MIN 5s /
// MAX 8s) UNCHANGED for every other style.
// R56 TEST-ONLY FIX (2026-12-07): the R45-era 3–7s / history-is-rule-3 expectations
// below were already stale at R54 (verified: r54 freeze tcRule3() already excludes
// history and tcRuleLabel() already returns 3–5s) — every expectation is updated to
// the live R49 3–5s outcomes, verified by running the REAL buildWindows from the live
// builds (ground-truth probe 2026-12-07). Also: buildWindows now calls tcRuleEmber()
// (authorized R56) — extracted into the vm sandbox; buildPrompts now calls inkRefFor()
// — inkRefFor + inkEraRef + the INK_REF/INK_ERA live values are extracted into the
// prompts sandbox. No product code touched.
// Runs the REAL tcRule3 / tcRuleLabel / buildWindows / buildPrompts extracted
// from each live build in a vm. Datasets + expectations mirror the coordinator's
// live probe (probe-p45-split.js, 108/108 PASS both builds) — this test is the
// independent vm re-run of the same cases, not a copy of its verdict.
// Exit 0 = ALL PASS, 1 = any FAIL (NO-GO).
// Usage: node r45-split-test.js   (defaults: live Admin + live Team)
'use strict';
const fs = require('fs');
const vm = require('vm');

const ADMIN = '/home/hatch/workspace/your_files/apex-admin-build/index.html';
const TEAM = '/home/hatch/workspace/your_files/apex-team-build/index.html';

let pass = 0, fail = 0;
const failures = [];
function check(id, desc, ok, detail) {
  if (ok) { pass++; console.log('PASS ' + id + ' — ' + desc + (detail ? ' | ' + detail : '')); }
  else { fail++; failures.push(id); console.log('FAIL ' + id + ' — ' + desc + (detail ? ' | ' + detail : '')); }
}
function approx(got, exp, tol) {
  if (got.length !== exp.length) return { ok: false, detail: 'len ' + got.length + ' != ' + exp.length + ' got=' + JSON.stringify(got) };
  for (let i = 0; i < got.length; i++) if (Math.abs(got[i] - exp[i]) > tol) return { ok: false, detail: 'at ' + i + ' got ' + got[i] + ' != ' + exp[i] + ' got=' + JSON.stringify(got) };
  return { ok: true };
}
function durs(wins) { return wins.map((w) => +((w.end - w.start).toFixed(2))); }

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

// ---- datasets (same as probe-p45-split.js) ----
function build(list, gap) {
  const segs = [], words = [];
  let t = 0;
  list.forEach((it) => {
    const ws = it.text.split(/\s+/).filter(Boolean);
    const pitch = (it.dur - 0.30) / Math.max(1, ws.length - 1);
    const st = t;
    ws.forEach((w, i) => { const s = t + i * pitch; words.push({ word: w, start: +s.toFixed(3), end: +(s + 0.30).toFixed(3) }); });
    segs.push({ start: +st.toFixed(3), end: +(t + it.dur).toFixed(3), text: it.text });
    t = t + it.dur + gap;
  });
  return { segs, words, totalEnd: +(t - gap).toFixed(3) };
}
function buildZero(list) {
  const segs = [], words = [];
  let t = 0;
  list.forEach((it) => {
    const ws = it.text.split(/\s+/).filter(Boolean);
    const pitch = it.dur / ws.length;
    const st = t;
    ws.forEach((w, i) => { const s = t + i * pitch; words.push({ word: w, start: +s.toFixed(3), end: +(s + pitch).toFixed(3) }); });
    segs.push({ start: +st.toFixed(3), end: +(t + it.dur).toFixed(3), text: it.text });
    t = t + it.dur + 0.10;
  });
  return { segs, words, totalEnd: +(t - 0.10).toFixed(3) };
}
const MAIN_TEXTS = [
  'Ancient humans walked far each day to find food and water.',
  'The tribe gathered berries near the river every morning at dawn.',
  'Children played beside the warm fire while elders told old stories.',
  'Hunters tracked the great mammoth across the wide cold snowy plain.',
  'Women carried water from the spring.',
  'The cave stayed warm all winter.',
  'Old men carved sharp stone tools.',
  'The old farmer woke early and worked in the fields, and he rested beside the river every single evening today.',
  'The old hunter tracked the great mammoth across the wide plain, and he rested beside the cold river every single long evening today now.',
  'Night fell fast here.'
];
const MAIN = build(MAIN_TEXTS.map((s) => ({ text: s, dur: +(((s.split(/\s+/).length - 1) * 0.35 + 0.30).toFixed(2)) })), 0.10);
const LOVE = build([
  { text: 'You feel it before you understand it completely now today friend.', dur: 5.0 },
  { text: 'You swipe left.', dur: 0.9 },
  { text: 'You swipe right.', dur: 0.9 },
  { text: 'The heart learns slowly what the eyes already know today.', dur: 5.5 },
  { text: 'Distance makes the feeling grow stronger every day.', dur: 4.0 },
  { text: 'Silence speaks louder than words here.', dur: 3.0 }
], 0.10);
const FIRST = build([
  { text: 'Wait here now.', dur: 1.5 },
  { text: 'The whole story changes when the morning light returns slowly.', dur: 6.0 },
  { text: 'Nothing stays the same after that long night.', dur: 4.0 }
], 0.10);
const CASE_A = build([
  { text: 'Ancient humans walked far each day to find food and water.', dur: 3.80 },
  { text: 'The cave stayed warm all winter today now here.', dur: 3.00 }
], 0.10);
const CASE_B = build([
  { text: 'The old farmer walked slowly through the wide green fields, the morning light looked warm on his face and the birds flew home today now.', dur: 8.70 }
], 0.10);
const CASE_B2 = build([
  { text: 'The old farmer walked slowly through the wide green fields under the warm morning sun, the light looked warm on his face today now.', dur: 8.35 }
], 0.10);
const CASE_C = buildZero([
  { text: 'The hunter walked far across the wide cold valley every morning before sunrise while the camp slept quietly under the stars and he carried the heavy spear home slowly today now friend.', dur: 11.15 }
]);
const CASE_D = buildZero([
  { text: 'The river flowed slowly past the quiet village while children played near the warm fire under the tall trees through the long cold winter every single morning.', dur: 9.45 }
]);
const CASE_E = build([
  { text: 'You feel it before you understand it completely now today friend here now today.', dur: 5.0 },
  { text: 'The heart learns slowly now today.', dur: 2.0 },
  { text: 'Distance makes the feeling grow stronger every single day here now today friend always quietly slowly forever more.', dur: 7.0 }
], 0.10);
const CASE_F1 = build([
  { text: 'The heart learns slowly now today.', dur: 2.0 },
  { text: 'Distance makes the feeling grow stronger every single day here now today friend always.', dur: 5.5 }
], 0.10);
const CASE_F2 = build([
  { text: 'The heart learns slowly now today.', dur: 2.0 },
  { text: 'Distance makes the feeling grow stronger every single day here now today.', dur: 4.5 }
], 0.10);
const CASE_G = buildZero([
  { text: 'The hunter walked far across the wide cold valley every morning before sunrise while the camp slept quietly under the stars watching her from the tall grass every single day.', dur: 10.45 }
]);
// BW — backward-merge POSITIVE case (R56, live 3–5s rule): a 3.0s window closes at its
// dot (CLOSEW 3s); a 1.5s SHORT cannot merge forward (1.5+4.0=5.5 > MAX 5s) but merges
// BACKWARD (3.0+1.5=4.5 <= MAX 5s); the 4.0s sentence is unsplittable (no comma, no
// he/she/and, no capital split point) so it stays whole. Durations below are the
// build() timings (0.10s gaps between sentences; last window HOLD-extends to audioDur).
const BW = build([
  { text: 'Ancient humans walked far today now.', dur: 3.0 },
  { text: 'You swipe left.', dur: 1.5 },
  { text: 'The river flowed slowly past the quiet village today.', dur: 4.0 }
], 0.10);

const RULE3_DURS = [3.90, 3.90, 3.90, 3.90, 4.30, 2.15, 3.50, 3.55, 3.85, 4.60, 1.85]; // R56 (R49 3–5s): 11 windows — S5+S6 merge to 4.30s, S7 2.15s SHORT (cannot merge fwd: next piece 3.50s would make 5.65s > 5s; cannot merge bwd: 4.30+2.15=6.45s > 5s), MED split 3.50+3.55, LONGb split 3.85+4.60, S10 1.85s SHORT
const V23_DURS = [7.80, 7.80, 6.45, 7.05, 3.85, 6.45];

for (const [buildPath, label] of [[ADMIN, 'ADMIN'], [TEAM, 'TEAM']]) {
  const html = fs.readFileSync(buildPath, 'utf8');
  const FNS = extractFns(html, ['tc', 'normWord', 'splitClauses', 'splitNoPunctUnit', 'tcInkActive', 'tcRule3', 'tcRuleEmber', 'tcRuleLabel', 'buildWindows', 'buildPrompts']);
  const STYLES = extractStyles(html);
  const bwSrc = FNS.buildWindows;

  function runWindows(style, built) {
    const sandbox = { S: { audioDur: built.totalEnd + 0.5, style }, console };
    vm.createContext(sandbox);
    for (const n of ['tc', 'normWord', 'splitClauses', 'splitNoPunctUnit', 'tcInkActive', 'tcRule3', 'tcRuleEmber', 'tcRuleLabel', 'buildWindows']) {
      vm.runInContext(FNS[n], sandbox, { filename: n + '.js' });
    }
    const wins = vm.runInContext('buildWindows(' + JSON.stringify(built.segs) + ',' + JSON.stringify(built.words) + ')', sandbox);
    return {
      wins, report: sandbox.S.winReport,
      rule3: vm.runInContext('tcRule3()', sandbox),
      ruleLabel: vm.runInContext('tcRuleLabel()', sandbox),
      shorts: (sandbox.S.winReport.shortWindows || []).length,
      longs: (sandbox.S.winReport.longSentences || []).length,
      backward: (sandbox.S.winReport.mergedWindows || []).filter((m) => m.backward).length,
      merged: (sandbox.S.winReport.mergedWindows || []).length,
    };
  }
  // R56 TEST-ONLY FIX: buildPrompts calls the REAL inkRefFor() (live, R49-era) when the
  // style has a ref (inkstickman only) — extract it + its dependencies (inkEraRef and the
  // INK_REF_MODERN/ANCIENT + INK_ERA_MODERN/ANCIENT/ANCIENT_PHRASES live values) or the
  // sandbox crashes with ReferenceError: inkRefFor is not defined.
  const IRF = extractFns(html, ['inkRefFor', 'inkEraRef']);
  const INK_REFS = ['INK_REF_MODERN', 'INK_REF_ANCIENT', 'INK_ERA_MODERN', 'INK_ERA_ANCIENT', 'INK_ERA_ANCIENT_PHRASES'].map((n) => {
    const m = n.indexOf('ERA_') >= 0
      ? html.match(new RegExp('var ' + n + '=\\[[^\\]]*\\];'))
      : html.match(new RegExp("var " + n + "='[^']*';"));
    if (!m) throw new Error('live value not found: ' + n);
    return m[0];
  }).join('\n');
  const bpStart = html.indexOf('function buildPrompts(');
  const bpBrace = html.indexOf('{', bpStart);
  const bpSrc = html.slice(bpStart, braceEnd(html, bpBrace));
  function promptsFor(wins, style) {
    const el = () => ({ textContent: '', innerHTML: '', classList: { remove() {}, add() {}, toggle() {} }, style: {} });
    const sb2 = { S: { windows: wins.map((w) => ({ ...w })), prompts: [], style, images: [] }, STYLES, $: () => el(), toast: () => {}, prepareBulk: () => {}, esc: (s) => s, tc: (s) => '0-' + String(Math.floor(s)).padStart(2, '0'), window: {} };
    sb2.window.apexAPI = undefined;
    vm.createContext(sb2);
    vm.runInContext(IRF.inkEraRef, sb2);
    vm.runInContext(IRF.inkRefFor, sb2);
    vm.runInContext(INK_REFS, sb2);
    vm.runInContext(bpSrc + '\nbuildPrompts(false);', sb2);
    return sb2.S.prompts;
  }

  // --- M1-M10: tcRule3() + tcRuleLabel() per style ---
  check('M1-' + label, 'tcRule3/tcRuleLabel extracted from live ' + label, !!(FNS.tcRule3 && FNS.tcRuleLabel));
  const rInk = runWindows('inkstickman', MAIN);
  const rHist = runWindows('history', MAIN);
  const rPsych = runWindows('psychstickman', MAIN);
  const rOil = runWindows('oil', MAIN);
  const rWb = runWindows('whiteboard', MAIN);
  check('M2-' + label, 'tcRule3() true for inkstickman', rInk.rule3 === true);
  check('M3-' + label, 'tcRule3() FALSE for history (R49: history moved to v2.3)', rHist.rule3 === false);
  check('M4-' + label, 'tcRule3() true for psychstickman', rPsych.rule3 === true);
  check('M5-' + label, 'tcRule3() false for oil (v2.3)', rOil.rule3 === false);
  check('M6-' + label, 'tcRule3() false for whiteboard (v2.3)', rWb.rule3 === false);
  check('M7-' + label, "tcRuleLabel() == 'INK 3–5s' for inkstickman (R49 rule)", rInk.ruleLabel === 'INK 3–5s', 'got: ' + rInk.ruleLabel);
  check('M8-' + label, "tcRuleLabel() == v2.3 label for history (R49: history is v2.3)", rHist.ruleLabel === 'TIMECODE MASTERY v2.3 — MIN 5s / close 5s / MAX 8s / comma-split >8s', 'got: ' + rHist.ruleLabel);
  check('M9-' + label, "tcRuleLabel() == 'PSYCH 3–5s' for psychstickman (R49 rule)", rPsych.ruleLabel === 'PSYCH 3–5s', 'got: ' + rPsych.ruleLabel);
  check('M10-' + label, 'tcRuleLabel() == v2.3 label for oil', rOil.ruleLabel === 'TIMECODE MASTERY v2.3 — MIN 5s / close 5s / MAX 8s / comma-split >8s', 'got: ' + rOil.ruleLabel);

  // --- V1-V4: v2.3 baseline UNCHANGED on MAIN ---
  const va = approx(durs(rOil.wins), V23_DURS, 0.06);
  check('V1-' + label, 'v2.3 MAIN count==6 (unchanged from R44)', rOil.wins.length === 6, 'count=' + rOil.wins.length);
  check('V2-' + label, 'v2.3 MAIN displays as expected (unchanged from R44)', va.ok, va.detail || JSON.stringify(durs(rOil.wins)));
  check('V3-' + label, 'v2.3 MAIN only LONGa flagged short (1)', rOil.shorts === 1, 'shorts=' + rOil.shorts);
  check('V4-' + label, 'v2.3 MAIN no backward merge (v2.3 unchanged)', rOil.backward === 0, 'backward=' + rOil.backward);

  // --- R1-R10: rule-3 MAIN, ink + psych only (history is v2.3 since R49) ---
  for (const [r, key] of [[rInk, 'ink'], [rPsych, 'psych']]) {
    const a = approx(durs(r.wins), RULE3_DURS, 0.06);
    check('R1-' + label + '-' + key, 'rule-3 MAIN count==11 (' + key + ')', r.wins.length === 11, 'count=' + r.wins.length);
    check('R2-' + label + '-' + key, 'rule-3 MAIN displays as expected (' + key + ')', a.ok, a.detail || JSON.stringify(durs(r.wins)));
    check('R3-' + label + '-' + key, 'rule-3 MAIN TWO shorts (S7 2.15s + S10 1.85s — merge blocked both ways by MAX 5s) (' + key + ')', r.shorts === 2, 'shorts=' + r.shorts);
    check('R4-' + label + '-' + key, 'rule-3 MAIN ZERO longs (' + key + ')', r.longs === 0, 'longs=' + r.longs);
    check('R5-' + label + '-' + key, 'rule-3 MAIN backward==0 (no prev+short fits in MAX 5s on MAIN) (' + key + ')', r.backward === 0, 'backward=' + r.backward);
  }
  // history runs the SAME v2.3 path as oil on MAIN (identical windows, shorts, merges)
  const hA = approx(durs(rHist.wins), V23_DURS, 0.06);
  check('R1-' + label + '-hist', 'history MAIN count==6 (v2.3, R49)', rHist.wins.length === 6, 'count=' + rHist.wins.length);
  check('R2-' + label + '-hist', 'history MAIN displays as v2.3 (== oil)', hA.ok, hA.detail || JSON.stringify(durs(rHist.wins)));
  check('R3-' + label + '-hist', 'history MAIN shorts==1 (v2.3 comma half)', rHist.shorts === 1, 'shorts=' + rHist.shorts);
  check('R4-' + label + '-hist', 'history MAIN ZERO longs', rHist.longs === 0, 'longs=' + rHist.longs);
  check('R5-' + label + '-hist', 'history MAIN backward==0 (v2.3 never backward-merges)', rHist.backward === 0, 'backward=' + rHist.backward);
  // backward merge DOES still fire under MAX 5s when prev+short fits (BW dataset, R56)
  // Live: [4.70s, 4.50s] — the merged window spans S1 + gap + S2 (3.0+0.1+1.5+0.1), and
  // the last window HOLD-extends to audioDur (4.0+0.5).
  const bw = runWindows('inkstickman', BW);
  check('R9-' + label, 'rule-3 BW: 2 windows [4.70s, 4.50s], zero shorts (1.5s SHORT backward-merged: 3.0+1.5=4.5 <= MAX 5s)',
    bw.wins.length === 2 && Math.abs(durs(bw.wins)[0] - 4.70) <= 0.06 && Math.abs(durs(bw.wins)[1] - 4.50) <= 0.06 && bw.shorts === 0,
    'got ' + JSON.stringify(durs(bw.wins)) + ' shorts=' + bw.shorts);
  check('R10-' + label, 'rule-3 BW: mergedWindows has exactly one backward:true entry; window 1 == BW1+BW2, window 2 == BW3',
    bw.backward === 1 && bw.wins[0].text === 'Ancient humans walked far today now. You swipe left.' && bw.wins[1].text === 'The river flowed slowly past the quiet village today.',
    'backward=' + bw.backward + ' w1=' + (bw.wins[0] ? bw.wins[0].text.slice(0, 50) : 'none'));
  check('R6-' + label, 'rule-3 MAIN MED split at comma (window 8 starts "and he rested")', /^and he rested beside the river/.test(rInk.wins[7].text || ''), (rInk.wins[7].text || '').slice(0, 80));
  check('R7-' + label, 'rule-3 MAIN last window holds SHORT text', /Night fell fast here/.test(rInk.wins[rInk.wins.length - 1].text || ''), (rInk.wins[rInk.wins.length - 1].text || '').slice(0, 80));
  check('R8-' + label, 'rule-3 MAIN joined window text == joined sentences (0 dropped words)',
    rInk.wins.map((w) => w.text).join(' ') === MAIN_TEXTS.join(' '));

  // --- L1-L8: Love case under the R49 3–5s rule (inkstickman) ---
  // Live: 6 windows [5.10, 2.00 SHORT, 3.47, 2.13 SHORT, 4.10, 3.50], shorts=2,
  // backward=0. S1 5.0s closes alone (CLOSEW 3s); swipe 1.8s SHORT cannot merge forward
  // (next piece 3.47s would make 5.47s > 5s) nor backward (5.10+2.00=7.10 > 5s); the
  // 5.5s heart sentence force-splits 3.47+2.13 (2.13s SHORT: 3.47+2.13=5.60 > 5s blocks
  // both merges); S5/S6 stay separate (dot-break at CLOSEW 3s).
  const love = runWindows('inkstickman', LOVE);
  const loveA = approx(durs(love.wins), [5.10, 2.00, 3.47, 2.13, 4.10, 3.50], 0.06);
  check('L1-' + label, 'Love rule-3 count==6 (S1 alone; swipe SHORT; heart split 3.47+2.13; S5/S6 separate)', love.wins.length === 6, 'count=' + love.wins.length);
  check('L2-' + label, 'Love rule-3 displays as expected', loveA.ok, loveA.detail || JSON.stringify(durs(love.wins)));
  check('L3-' + label, 'Love rule-3 two shorts (swipe 2.00s + heart tail 2.13s)', love.shorts === 2, 'shorts=' + love.shorts);
  check('L4-' + label, 'Love rule-3 backward merge does NOT fire (prev+short > MAX 5s in both cases)', love.backward === 0, 'backward=' + love.backward);
  check('L5-' + label, 'Love first window is S1 alone (5.10s); second window holds swipe text', /You feel it before you understand it completely now today friend/.test(love.wins[0].text || '') && /You swipe left/.test(love.wins[1].text || '') && /You swipe right/.test(love.wins[1].text || ''), (love.wins[0].text || '').slice(0, 80) + ' | ' + (love.wins[1].text || '').slice(0, 80));
  check('L6-' + label, 'Love swipe window stays 2.00s SHORT (no forward/backward merge)', Math.abs(durs(love.wins)[1] - 2.00) <= 0.06 && love.wins[1].shortWindow === true, 'secondDur=' + durs(love.wins)[1]);
  check('L7-' + label, 'Love S5 alone (dot-break, no merge with S6)', /Distance makes the feeling grow stronger every day/.test(love.wins[4].text || '') && !/Silence speaks/.test(love.wins[4].text || ''), (love.wins[4].text || '').slice(0, 120));
  check('L8-' + label, 'Love S6 alone as 6th window', /Silence speaks louder than words here/.test(love.wins[5].text || ''), (love.wins[5].text || '').slice(0, 120));

  // --- F1-F2: first-window SHORT edge (history is v2.3 since R49) ---
  // Live v2.3: 2 windows — S1+S2 merge to 7.70s (1.5+6.0=7.5 <= MAX 8s), S3 alone
  // 4.50s SHORT (cannot merge forward; no previous merge possible after the merge).
  const first = runWindows('history', FIRST);
  check('F1-' + label, 'first-short edge count==2 (v2.3: S1+S2 merge to 7.70s, S3 SHORT alone)', first.wins.length === 2, 'count=' + first.wins.length);
  check('F2-' + label, 'first-short edge: 1 short (last window 4.50s SHORT, flagged)', first.shorts === 1 && first.wins[1].shortWindow === true, JSON.stringify({ shorts: first.shorts, w1short: first.wins[1].shortWindow }));

  // --- A1-A4: Case A dot-break (history is v2.3 since R49) ---
  // Live v2.3: 1 window — S1+S2 merge to 7.40s (3.80+3.00+gap <= MAX 8s); no dot-break
  // split (dot-break at CLOSEW 3s is a rule-3 behaviour; v2.3 closes at 5s).
  const cA = runWindows('history', CASE_A);
  const cAa = approx(durs(cA.wins), [7.40], 0.06);
  check('A1-' + label, 'case A v2.3 count==1 (S1+S2 merge to 7.40s, no dot-break under v2.3)', cA.wins.length === 1, 'count=' + cA.wins.length);
  check('A2-' + label, 'case A v2.3 displays as expected', cAa.ok, cAa.detail || JSON.stringify(durs(cA.wins)));
  check('A3-' + label, 'case A first window holds BOTH sentences', (cA.wins[0].text || '') === 'Ancient humans walked far each day to find food and water. The cave stayed warm all winter today now here.', (cA.wins[0].text || '').slice(0, 80));
  check('A4-' + label, 'case A zero shorts/longs', cA.shorts === 0 && cA.longs === 0, 'shorts=' + cA.shorts + ' longs=' + cA.longs);
  // rule-3 dot-break still works on the same case under inkstickman: 2 windows [3.90, 3.50]
  const cAi = runWindows('inkstickman', CASE_A);
  const cAia = approx(durs(cAi.wins), [3.90, 3.50], 0.06);
  check('A5-' + label, 'case A rule-3 (ink) dot-break count==2', cAi.wins.length === 2, 'count=' + cAi.wins.length);
  check('A6-' + label, 'case A rule-3 (ink) displays as expected', cAia.ok, cAia.detail || JSON.stringify(durs(cAi.wins)));

  // --- B1-B9: Cases B / B2 comma-split (B is v2.3 since R49; B2 stays rule-3) ---
  // Live v2.3 (history): 2 windows [5.60, 3.60 SHORT] — the 8.70s no-comma sentence
  // splits via the v2.3 no-punct largest-gap fallback (NOT at the comma: there is none
  // until "fields," — the split falls after "on", second half starts "his face").
  const cB = runWindows('history', CASE_B);
  const cBa = approx(durs(cB.wins), [5.60, 3.60], 0.06);
  check('B1-' + label, 'case B v2.3 count==2', cB.wins.length === 2, 'count=' + cB.wins.length);
  check('B2-' + label, 'case B v2.3 displays as expected', cBa.ok, cBa.detail || JSON.stringify(durs(cB.wins)));
  check('B3-' + label, 'case B first half ends at the no-punct split ("warm on")', /warm on$/.test(cB.wins[0].text || ''), (cB.wins[0].text || '').slice(0, 100));
  check('B4-' + label, 'case B second half starts "his face"', /^his face/.test(cB.wins[1].text || ''), (cB.wins[1].text || '').slice(0, 100));
  check('B5-' + label, 'case B zero longs (split, not kept whole)', cB.longs === 0, 'longs=' + cB.longs);
  // Live rule-3 3–5s (psychstickman): 3 windows [3.15, 2.10 SHORT, 3.60] — comma-split
  // at "sun," lands in window 2 (2.10s SHORT: the "fields" piece cannot merge forward,
  // 2.10+3.60=5.70 > 5s, nor backward, 3.15+2.10=5.25 > 5s).
  const cB2 = runWindows('psychstickman', CASE_B2);
  const cB2a = approx(durs(cB2.wins), [3.15, 2.10, 3.60], 0.06);
  check('B6-' + label, 'case B2 late-comma split count==3 (rule-3 3–5s)', cB2.wins.length === 3, 'count=' + cB2.wins.length);
  check('B7-' + label, 'case B2 late-comma displays as expected', cB2a.ok, cB2a.detail || JSON.stringify(durs(cB2.wins)));
  check('B8-' + label, 'case B2 middle window ends at the comma ("sun,")', /sun,$/.test(cB2.wins[1].text || ''), (cB2.wins[1].text || '').slice(0, 100));
  check('B9-' + label, 'case B2 zero longs', cB2.longs === 0, 'longs=' + cB2.longs);

  // --- C1-C6: Case C he/she/and fallback + v2.3 contrast (inkstickman, rule-3 3–5s) ---
  // Live rule-3: 3 windows [4.18, 3.14, 4.33], shorts=0, longs=0. The 11.15s run-on
  // splits via rule3SplitAll: first split after "before", then the he/and fallback
  // fires at "and he carried" (window 3 starts there, window 2 ends "stars").
  const cC = runWindows('inkstickman', CASE_C);
  const cCa = approx(durs(cC.wins), [4.18, 3.14, 4.33], 0.06);
  check('C1-' + label, 'case C he/she/and fallback count==3 (rule-3 3–5s)', cC.wins.length === 3, 'count=' + cC.wins.length);
  check('C2-' + label, 'case C fallback displays as expected', cCa.ok, cCa.detail || JSON.stringify(durs(cC.wins)));
  check('C3-' + label, 'case C second window ends "stars" (split at "and")', /stars$/.test(cC.wins[1].text || ''), (cC.wins[1].text || '').slice(0, 120));
  check('C4-' + label, 'case C third window starts "and he carried"', /^and he carried/.test(cC.wins[2].text || ''), (cC.wins[2].text || '').slice(0, 120));
  check('C5-' + label, 'case C zero longs under MAX 5s (every piece <= 5s)', cC.longs === 0, 'longs=' + cC.longs);
  // v2.3 contrast: the same run-on splits via the no-punct largest-gap fallback into
  // 2 windows [7.67, 3.98 SHORT] — no LONG flag (the R45-era whole+LONG outcome is gone).
  const cCv23 = runWindows('oil', CASE_C);
  const cCv23a = approx(durs(cCv23.wins), [7.67, 3.98], 0.06);
  check('C6-' + label, 'case C v2.3 contrast: 2 windows via largest-gap fallback (7.67 + 3.98 SHORT), longs==0', cCv23.wins.length === 2 && cCv23.longs === 0 && cCv23a.ok, 'count=' + cCv23.wins.length + ' longs=' + cCv23.longs + ' durs=' + JSON.stringify(durs(cCv23.wins)));

  // --- D1: Case D (history is v2.3 since R49) ---
  // Live v2.3: 2 windows [6.30, 3.65 SHORT] via the no-punct largest-gap fallback; no LONG.
  const cD = runWindows('history', CASE_D);
  const cDa = approx(durs(cD.wins), [6.30, 3.65], 0.06);
  check('D1-' + label, 'case D v2.3: 2 windows (6.30 + 3.65 SHORT), no LONG flag', cD.wins.length === 2 && cD.longs === 0 && cDa.ok, 'count=' + cD.wins.length + ' longs=' + cD.longs + ' durs=' + JSON.stringify(durs(cD.wins)));

  // --- E1-E5: Case E #11-40 backward merge (history is v2.3 since R49) ---
  // Live v2.3: 3 windows [5.10, 2.10 SHORT, 7.50], shorts=1, backward=0. S1 5.0s closes
  // alone; the 2.0s heart sentence stays SHORT (forward merge 2.0+7.0=9.0 > MAX 8s;
  // v2.3 has no backward merge); S3 7.0s stays whole.
  const cE = runWindows('history', CASE_E);
  const cEa = approx(durs(cE.wins), [5.10, 2.10, 7.50], 0.06);
  check('E1-' + label, 'case E v2.3 count==3', cE.wins.length === 3, 'count=' + cE.wins.length);
  check('E2-' + label, 'case E v2.3 displays as expected', cEa.ok, cEa.detail || JSON.stringify(durs(cE.wins)));
  check('E3-' + label, 'case E v2.3 backward==0 (no backward merge under v2.3)', cE.backward === 0, 'backward=' + cE.backward);
  check('E4-' + label, 'case E one short (the 2.0s heart sentence)', cE.shorts === 1, 'shorts=' + cE.shorts);
  check('E5-' + label, 'case E second window holds the 2s sentence', /The heart learns slowly/.test(cE.wins[1].text || ''), (cE.wins[1].text || '').slice(0, 120));

  // --- F6-F13: Cases F1/F2 merge MAX guard (history is v2.3 since R49) ---
  // Live v2.3: F1 merges to ONE window (2.0+5.5=7.5 <= MAX 8s; HOLD extends the last
  // window to audioDur, 8.10s). F2 unchanged (2.0+4.5=6.5 <= 7s under the old rule and
  // <= 8s under v2.3 — still one window, 7.10s).
  const cF1 = runWindows('history', CASE_F1);
  const cF1a = approx(durs(cF1.wins), [8.10], 0.06);
  check('F6-' + label, 'case F1 v2.3 merge: count==1 (2.0+5.5=7.5<=8, HOLD to 8.10s)', cF1.wins.length === 1, 'count=' + cF1.wins.length);
  check('F7-' + label, 'case F1 displays as expected', cF1a.ok, cF1a.detail || JSON.stringify(durs(cF1.wins)));
  check('F8-' + label, 'case F1 zero shorts (merged)', cF1.shorts === 0, 'shorts=' + cF1.shorts);
  check('F9-' + label, 'case F1 no backward merge (first window has no previous)', cF1.backward === 0, 'backward=' + cF1.backward);
  const cF2 = runWindows('history', CASE_F2);
  const cF2a = approx(durs(cF2.wins), [7.10], 0.06);
  check('F10-' + label, 'case F2 merge guard allow: count==1 (2.0+4.5=6.5<=7)', cF2.wins.length === 1, 'count=' + cF2.wins.length);
  check('F11-' + label, 'case F2 displays as expected', cF2a.ok, cF2a.detail || JSON.stringify(durs(cF2.wins)));
  check('F12-' + label, 'case F2 zero shorts (merged)', cF2.shorts === 0, 'shorts=' + cF2.shorts);
  check('F13-' + label, 'case F2 merged recorded', cF2.merged >= 1, 'merged=' + cF2.merged);

  // --- G1: Case G "her" exclusion (inkstickman, rule-3 3–5s) ---
  // Live rule-3: 3 windows [4.88, 3.48, 2.59 SHORT], longs=0, shorts=1. The sentence
  // splits at "while" and "from" — NEVER at "her": "watching her from" stays intact
  // inside window 2, proving "her" is still excluded from the fallback list.
  const cG = runWindows('inkstickman', CASE_G);
  const cGa = approx(durs(cG.wins), [4.88, 3.48, 2.59], 0.06);
  check('G1-' + label, 'case G "her" exclusion: 3 windows, "watching her from" intact in window 2 (no split at "her"), longs==0', cG.wins.length === 3 && /watching her from/.test(cG.wins[1].text || '') && cG.longs === 0 && cGa.ok, 'count=' + cG.wins.length + ' longs=' + cG.longs + ' durs=' + JSON.stringify(durs(cG.wins)));

  // --- P1-P3: prompts == rule-3 windows, verbatim ---
  const prompts = promptsFor(rInk.wins, 'inkstickman');
  check('P1-' + label, 'rule-3 buildPrompts: prompts == windows (11, zero dropped)', prompts.length === rInk.wins.length, prompts.length + ' vs ' + rInk.wins.length);
  const pmatch = prompts.length === rInk.wins.length && prompts.every((p, i) => p.text === rInk.wins[i].text && p.full.indexOf(rInk.wins[i].text) >= 0);
  check('P2-' + label, 'rule-3 buildPrompts: every prompt carries its window sentence VERBATIM (100%)', pmatch, prompts.map((p) => (p.text || '').slice(0, 30)).join(' | '));
  const flat = prompts.every((p) => p.full.indexOf('Flat 2D cartoon illustration') >= 0);
  const notext = prompts.every((p) => p.full.indexOf('No text ever') >= 0);
  check('P3-' + label, 'rule-3 buildPrompts: every prompt has Flat 2D + No text ever (preset #20 intact under R45)', flat && notext, 'flat=' + flat + ' notext=' + notext);

  // --- X1-X10: static markers in the live source (R49 3–5s rule + R56 Ember) ---
  check('X1-' + label, 'tcRule3() helper defined (5 styles, R49)', html.indexOf("function tcRule3(){ var st=(typeof S!=='undefined'&&S&&S.style)||(typeof A2P!=='undefined'&&A2P&&A2P.style); return st==='inkstickman'||st==='psychstickman'||st==='military'||st==='pixar'||st==='relationship'; }") >= 0);
  check('X2-' + label, 'CLOSEW=_rule3?3:(_ruleE?8:5) present (R49 close 3s, R56 Ember 8s)', html.indexOf('CLOSEW=_rule3?3:(_ruleE?8:5)') >= 0);
  check('X3-' + label, 'MAXW=_rule3?5:(_ruleE?12:8) present (R49 MAX 5s, R56 Ember 12s)', html.indexOf('MAXW=_rule3?5:(_ruleE?12:8)') >= 0);
  check('X4-' + label, 'MINW=_rule3?3:(_ruleE?8:5) present (R49 MIN 3s, R56 Ember 8s)', html.indexOf('MINW=_rule3?3:(_ruleE?8:5)') >= 0);
  check('X5-' + label, 'rule3Split(s) defined inside buildWindows', bwSrc.indexOf('function rule3Split(s){') >= 0);
  check('X6-' + label, 'closeSent() calls rule3SplitAll() for _rule3 sentences >3s (R49)', bwSrc.indexOf('if(_rule3 && (s.end-s.start)>3){') >= 0 && bwSrc.indexOf('var sp3=rule3SplitAll(s);') >= 0);
  check('X7-' + label, 'he/she/and (+R49 ES y/o/pero/cuando/porque/mientras/aunque/si) fallback list, "her" still excluded', bwSrc.indexOf("if(lw!=='he'&&lw!=='she'&&lw!=='and'&&lw!=='y'&&lw!=='o'&&lw!=='pero'&&lw!=='cuando'&&lw!=='porque'&&lw!=='mientras'&&lw!=='aunque'&&lw!=='si') continue;") >= 0);
  check('X8-' + label, '"her" removal comment present (user removed it 14:05 PST)', bwSrc.indexOf('NO "her"') >= 0);
  check('X9-' + label, 'backward merge guard is if(_rule3) (all 5 styles)', bwSrc.indexOf('if(_rule3)') >= 0);
  check('X10-' + label, 'rewindowForStyle same-rule status refresh (r35/r812/v23, no stale style name)', html.indexOf('rule already matches the style') >= 0 && html.indexOf("var want=tcRule3()?'r35':(tcRuleEmber()?'r812':'v23');") >= 0);
}

console.log('\n===== r45-split-test.js: ' + pass + ' PASS, ' + fail + ' FAIL =====');
if (fail) { console.log('FAILURES: ' + failures.join(', ')); process.exit(1); }
