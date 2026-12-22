// R44 TEST-ONLY FIX (2026-11-29): buildWindows now calls the REAL tcInkActive() helper (authorized R44 Ink change) — extracted into the vm sandbox; S.style unset here so it returns false and the v2.3 path is exercised unchanged. No product code touched.
// ROUND 38 REPRO — Timecode Mastery v2.3 (Mr Audio M17, user-approved 2026-11-28 10:34 PST).
// MIN 5s / MAX 8s (supersedes v2 MIN 3s / MAX 7s). Close at first full stop after 5s;
// short sentence merges with next until >=5s (sum <=8s); >8s sentence -> comma-split
// (predicate-start, halves >= SPLITW 3s — NOT MINW 5s, a 9s sentence must still split
// 4+5); no-comma -> pause/capital (v2.1); >10s -> middle check per REVISED M16
// (closed lists only, NO object guessing, completeness check, fail = whole + flagged);
// captions 0-diff (buildCapChunks untouched — see caption-test.js 14/14).
// HARMS-CLEARED: (1) merged window's prompt carries BOTH sentences VERBATIM (V2 below
// runs the REAL buildPrompts); (2) combined-scene prompt + word-exact captions in sync
// + slow Ken Burns (V6 defaults); (3) slow Ken Burns + slow Fade as DEFAULT (V6);
// (4) old projects keep old windows — openProject never calls buildWindows (V6b: fixProj
// does not force kenburns onto a project that has none).
// Usage: node r38-v23-repro-test.js  (runs BOTH builds) — exit 0 = all v2.3 checks pass.
const fs = require('fs');
const vm = require('vm');
const H = process.env.HOME + '/workspace';
const ADMIN = H + '/your_files/apex-admin-build/index.html';
const TEAM = H + '/your_files/apex-team-build/index.html';
const NEG = 'No text, no words, no letters, no numbers, no captions, no subtitles, no typography, no watermark, no logo, no cartoon, no flat 2D, no vector, no anime, no illustration, no photography, no photorealism, no modern clothing, no modern objects, no blurry face, no distorted hands, no extra limbs, no extra fingers, no deformed body, no crowded scene, no bright white background, no collage, no panels, no borders.';
// R56 TEST-ONLY FIX (2026-12-07): STYLE_MATCH is no longer a hardcoded R38-era constant —
// the live crimson style text changed in the R55 era ("Realistic period figures in Renaissance
// clothing." -> "Realistic figures in clothing of the era the sentence describes."; verified:
// r54 freeze still has the OLD wording, R56 patch scripts contain 0 "crimson"). It is now
// derived per build from live STYLES.crimsonrenaissance.style (see V2 below), so it cannot
// go stale again. No product code touched.

function extractFns(src, names) {
  const starts = []; const re = /^function ([A-Za-z_$][\w$]*)\s*\(/gm; let m;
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
function extractStyles(src) {
  const i = src.indexOf('var STYLES={');
  let d = 0, j = src.indexOf('{', i);
  for (let k = j; k < src.length; k++) {
    if (src[k] === '{') d++;
    else if (src[k] === '}') { d--; if (d === 0) return eval('(' + src.slice(j, k + 1) + ')'); }
  }
  throw new Error('STYLES braces unbalanced');
}
function extractFn(src, name) {
  const i = src.indexOf('function ' + name + '(');
  if (i < 0) throw new Error(name + ' not found');
  let d = 0, j = src.indexOf('{', i);
  for (let k = j; k < src.length; k++) {
    if (src[k] === '{') d++;
    else if (src[k] === '}') { d--; if (d === 0) return src.slice(i, k + 1); }
  }
  throw new Error(name + ' braces unbalanced');
}
function countOcc(h, n) { let c = 0, i = 0; while ((i = h.indexOf(n, i)) >= 0) { c++; i += n.length; } return c; }
function makeWords(text, start, wd, baseGap, gaps) {
  const ws = text.split(/\s+/).filter(Boolean); const words = []; let t = start;
  ws.forEach((w, i) => { if (i > 0) t += (gaps && gaps[i] !== undefined) ? gaps[i] : baseGap;
    words.push({ word: w, start: +t.toFixed(3), end: +(t + wd).toFixed(3) }); t += wd; });
  return { words, end: words.length ? words[words.length - 1].end : start };
}
function r1(x) { return Math.round(x * 10) / 10; }

let fails = 0;
function expect(id, desc, ok, detail) {
  console.log((ok ? 'PASS' : 'FAIL') + ' ' + id + ' — ' + desc + (detail ? ' | ' + detail : ''));
  if (!ok) fails++;
}

// ---- fixtures (same as r37 repro + v2.1 proofs) ----
const T410 = 'Pulling back from people, from hobbies, from the things that once defined a person, can be one of the quietest signals that someone is turning inward, not out of sadness necessarily.';
const T421 = "Often it's energy.";
const T422 = 'Conversation costs something Even love costs something and at some point the account runs low There also a deeper layer and it harder to say out loud Some people begin in their own way to let go of the world before the world lets go of them.';
const T_ANARCHO = 'A repeat offender shatters a storefront at noon and walks free before dinner, while an honest builder who misfiles one municipal permit faces ruthless state seizure.';
const S1_MACH = 'Right now, someone is reading you.';
const S2_MACH = "They're watching how you react, what you avoid, what makes you nod along, and what makes you go quiet.";
const T1_RUNON = 'the old farmer walked slowly down the long dusty road and he carried a heavy wooden bucket full of cold spring water';
const T4_RUNON = 'the old farmer walked slowly down the long dusty road and he carried a heavy wooden bucket full of cold spring water and he stopped beside the river and he drank deeply from the clear stream';
const T_SPLIT9 = 'The old farmer walked slowly down the road each morning, while his wife stayed home and cooked breakfast for the children.';

for (const [buildPath, label] of [[ADMIN, 'ADMIN'], [TEAM, 'TEAM']]) {
  const html = fs.readFileSync(buildPath, 'utf8');
  const FNS = extractFns(html, ['tc', 'normWord', 'splitClauses', 'splitNoPunctUnit', 'tcInkActive', 'tcRule3', 'tcRuleEmber', 'buildWindows', 'newProjectObject', 'fixProj']);
  function runMerge(sentences, audioDur) {
    const segs = []; const words = [];
    for (const s of sentences) {
      segs.push({ start: s.start, end: s.end, text: s.text });
      const ws = s.text.split(/\s+/).filter(Boolean); const n = ws.length, d = s.end - s.start;
      ws.forEach((w, i) => { words.push({ word: w, start: +(s.start + (d * i) / n).toFixed(3), end: +(s.start + (d * (i + 1)) / n).toFixed(3) }); });
    }
    return run(segs, words, audioDur);
  }
  function run(segs, words, audioDur) {
    const sandbox = { S: { audioDur }, console };
    vm.createContext(sandbox);
    for (const n of ['tc', 'normWord', 'splitClauses', 'splitNoPunctUnit', 'tcInkActive', 'tcRule3', 'tcRuleEmber', 'buildWindows']) vm.runInContext(FNS[n], sandbox);
    const wins = vm.runInContext('buildWindows(' + JSON.stringify(segs) + ',' + JSON.stringify(words) + ')', sandbox);
    return { wins, report: sandbox.S.winReport };
  }
  console.log('\n===== ' + label + ' =====');

  // V1: #4-21 merges into the next window (>=5s total)
  const w410 = makeWords(T410, 0, 0.32, 0.0327, {});
  const w421b = makeWords(T421, w410.end, 0.36, 0.06, {});
  const dur421 = w421b.end - w410.end; // 1.2s (w421b.end is ABSOLUTE — never use it as a duration)
  const w422b = makeWords(T422, w410.end + dur421, 0.33, 0.04, { 3: 0.07, 15: 0.20, 27: 0.18, 35: 0.19, 39: 0.15, 40: 0.20 });
  const seq = run([
    { start: 0, end: w410.end, text: T410 },
    { start: w410.end, end: w410.end + dur421, text: T421 },
    { start: w410.end + dur421, end: w422b.end, text: T422 },
  ], w410.words.concat(w421b.words, w422b.words), w422b.end);
  seq.wins.forEach((w, i) => console.log('  seq[' + i + '] ' + r1(w.start) + 's-' + r1(w.end) + 's (' + r1(w.end - w.start) + 's)' + (w.shortWindow ? ' SHORT' : '') + (w.longSentence ? ' LONG' : '') + ' :: ' + w.text.slice(0, 70)));
  expect('V1', label + ': #4-21 "Often it\'s energy." (1.2s) MERGES into next window (>=5s total)', seq.wins.length === 5 && seq.wins[2].text.indexOf("Often it's energy.") === 0 && r1(seq.wins[2].end - seq.wins[2].start) === 6.9 && seq.report.mergedWindows.length === 1, 'windows=' + seq.wins.length + ' merged=' + seq.report.mergedWindows.length);
  expect('V1a', label + ': merged window holds BOTH sentences verbatim', seq.wins[2].text.indexOf("Often it's energy.") === 0 && seq.wins[2].text.indexOf('Conversation costs something Even love costs something and at some point the account runs low') > 0, seq.wins[2].text.slice(0, 80));
  expect('V1b', label + ': words byte-identical across the sequence', seq.wins.map((w) => w.text).join(' ') === T410 + ' ' + T421 + ' ' + T422);

  // V2: merged window's prompt carries BOTH sentences verbatim (REAL buildPrompts, crimson #19)
  const STYLES = extractStyles(html);
  // R56: STYLE_MATCH derived from the LIVE crimson style text (see header note) — the
  // merged prompt must carry the CURRENT style text verbatim x2, whatever it says.
  // The live style value repeats its base text after "REPEAT — the style never changes:",
  // so the x2-counted constant is the base text BEFORE that marker (the full value
  // occurs only x1 in the prompt).
  const STYLE_MATCH = STYLES.crimsonrenaissance.style.split(' REPEAT ')[0];
  const bpSrc = extractFn(html, 'buildPrompts');
  const el = () => ({ textContent: '', innerHTML: '', classList: { remove() {}, add() {}, toggle() {} }, style: {} });
  const sb2 = { S: { windows: seq.wins.map((w) => ({ ...w })), prompts: [], style: 'crimsonrenaissance', images: [] }, STYLES, $: () => el(), toast: () => {}, prepareBulk: () => {}, esc: (s) => s, tc: (s) => '0-' + String(Math.floor(s)).padStart(2, '0'), window: {} };
  sb2.window.apexAPI = undefined;
  vm.createContext(sb2);
  vm.runInContext(bpSrc + '\nbuildPrompts(false);', sb2);
  const mergedPrompt = sb2.S.prompts[2] ? sb2.S.prompts[2].full : '';
  console.log('  merged prompt w2: ' + mergedPrompt.slice(0, 200) + '...');
  expect('V2', label + ': merged prompt carries BOTH sentences verbatim', mergedPrompt.indexOf("Often it's energy.") >= 0 && mergedPrompt.indexOf('Conversation costs something Even love costs something and at some point the account runs low') >= 0, 'prompt has both=' + (mergedPrompt.indexOf("Often it's energy.") >= 0) + '/' + (mergedPrompt.indexOf('Conversation costs something') >= 0));
  expect('V2a', label + ': merged prompt carries Style Match verbatim x2 + Negative Prompt', countOcc(mergedPrompt, STYLE_MATCH) === 2 && mergedPrompt.includes(NEG), 'styleMatch x' + countOcc(mergedPrompt, STYLE_MATCH));
  expect('V2b', label + ': prompts == windows (zero dropped)', sb2.S.prompts.length === seq.wins.length, sb2.S.prompts.length + ' vs ' + seq.wins.length);

  // V3: no window <5s / >8s except flagged exceptions
  const allRuns = [seq, runMerge([{ text: T_ANARCHO, start: 0, end: 11.0 }], 11.0),
    runMerge([{ text: S1_MACH, start: 0, end: 2.0 }, { text: S2_MACH, start: 2.0, end: 9.1 }], 9.1)];
  const w1 = makeWords(T1_RUNON, 0, 0.5, 0, {});
  allRuns.push(run([{ text: T1_RUNON, start: 0, end: 11 }], w1.words, 11));
  const w4 = makeWords(T4_RUNON, 0, 0.5, 0, {});
  allRuns.push(run([{ text: T4_RUNON, start: 0, end: 17 }], w4.words, 17));
  const bad = [];
  allRuns.forEach((r) => r.wins.forEach((w) => { const d = w.end - w.start; if (!((d >= 5 && d <= 8) || w.shortWindow || w.longSentence)) bad.push(r1(d) + 's'); }));
  expect('V3', label + ': no window <5s or >8s except flagged (short/long) exceptions', bad.length === 0, 'violations: ' + (bad.join(',') || 'none'));

  // V4: v2.1 proof cases re-checked under 5-8s
  const an = runMerge([{ text: T_ANARCHO, start: 0, end: 11.0 }], 11.0);
  expect('V4a', label + ': anarcho #0-00 -> 5.5s + 5.5s (comma-split at "while")', an.wins.length === 2 && r1(an.wins[0].end - an.wins[0].start) === 5.5 && r1(an.wins[1].end - an.wins[1].start) === 5.5 && an.report.longSentences.length === 0 && an.report.shortWindows.length === 0, an.wins.map((w) => r1(w.end - w.start)).join(','));
  const ma = runMerge([{ text: S1_MACH, start: 0, end: 2.0 }, { text: S2_MACH, start: 2.0, end: 9.1 }], 9.1);
  expect('V4b', label + ': machiavelli #0-00 -> 2.0s SHORT + 7.1s (in 5-8s, NOT long)', ma.wins.length === 2 && r1(ma.wins[0].end - ma.wins[0].start) === 2.0 && ma.wins[0].shortWindow === true && Math.abs(r1(ma.wins[1].end - ma.wins[1].start) - 7.1) <= 0.3 && ma.report.longSentences.length === 0, ma.wins.map((w) => r1(w.end - w.start)).join(',') + ' long=' + ma.report.longSentences.length);
  const r410 = run([{ start: 0, end: w410.end, text: T410 }], w410.words, w410.end);
  expect('V4c', label + ': #4-10 -> 4.9s SHORT + 6.0s (comma-split, predicate-start)', r410.wins.length === 2 && r1(r410.wins[0].end - r410.wins[0].start) === 4.9 && r410.wins[0].shortWindow === true && r1(r410.wins[1].end - r410.wins[1].start) === 6.0, r410.wins.map((w) => r1(w.end - w.start)).join(','));
  const r422 = run([{ start: 0, end: 18.1, text: T422 }], makeWords(T422, 0, 0.33, 0.04, { 3: 0.07, 15: 0.20, 27: 0.18, 35: 0.19, 39: 0.15, 40: 0.20 }).words, 18.1);
  expect('V4d', label + ': #4-22 -> 5.7s + 4.6s SHORT + 7.8s', r422.wins.length === 3 && r1(r422.wins[0].end - r422.wins[0].start) === 5.7 && r1(r422.wins[1].end - r422.wins[1].start) === 4.6 && r422.wins[1].shortWindow === true && r1(r422.wins[2].end - r422.wins[2].start) === 7.8 && r422.report.longSentences.length === 0, r422.wins.map((w) => r1(w.end - w.start)).join(','));

  // V5: comma-split halves floor is SPLITW 3s (9s sentence, comma at ~4.3s -> splits 4.3+4.7)
  const r9 = runMerge([{ text: T_SPLIT9, start: 0, end: 9.0 }], 9.0);
  console.log('  split9: ' + r9.wins.map((w) => r1(w.start) + '-' + r1(w.end) + ' (' + r1(w.end - w.start) + 's)' + (w.shortWindow ? ' SHORT' : '')).join(' | '));
  expect('V5', label + ': 9s sentence splits at "while" comma into 4.3s + 4.7s (halves >=3s SPLITW; MINW 5s would have blocked it)', r9.wins.length === 2 && r9.wins[0].text.trim().endsWith('morning,') && r9.wins[1].text.indexOf('while his wife') === 0 && Math.abs(r1(r9.wins[0].end - r9.wins[0].start) - 4.3) <= 0.2, r9.wins.map((w) => r1(w.end - w.start)).join(','));
  expect('V5a', label + ': split9 words byte-identical', r9.wins.map((w) => w.text).join(' ') === T_SPLIT9);

  // V6: defaults — slow Ken Burns + CUT (no transition) for NEW projects, R48; old projects as-is (harm 4)
  const sb3 = { S: { projSeq: 0 }, console };
  vm.createContext(sb3);
  vm.runInContext(FNS.newProjectObject, sb3);
  vm.runInContext(FNS.fixProj, sb3);
  const np = vm.runInContext('newProjectObject("Test")', sb3);
  expect('V6', label + ': new project defaults kenburns="in" (slow Ken Burns) + transFx="cut" (no transition, R48)', np.kenburns === 'in' && np.transFx === 'cut', 'kenburns=' + np.kenburns + ' transFx=' + np.transFx);
  const old = vm.runInContext('fixProj({})', sb3);
  expect('V6a', label + ': fixProj does NOT force kenburns onto an old project (undefined stays undefined -> renders as before)', old.kenburns === undefined, 'kenburns=' + old.kenburns);
  expect('V6b', label + ': fixProj still defaults transFx cut + scope all (M27 intact, R48)', old.transFx === 'cut' && old.transScope === 'all', 'transFx=' + old.transFx + ' scope=' + old.transScope);
}

console.log('\n' + (fails === 0 ? 'V2.3 REPRO: ALL PASS (both builds)' : fails + ' V2.3 CHECK(S) FAIL'));
process.exit(fails ? 1 : 0);
