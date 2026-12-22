// Round 38 — Preset #19 wiring verification (user 2026-11-28 09:38 PST):
// "tool me add krna taki jb me tools ki madad se images script bane to 100%
//  accuracy ke sath banaye image prompt jo ki sentence wise match ho."
// Runs the REAL buildPrompts() code extracted from each live build (not a copy)
// with S.style='crimsonrenaissance' over a small test script, then checks:
//  - every prompt's quoted sentence == its window sentence EXACTLY (verbatim)
//  - every prompt carries the v2 Style Match verbatim (x2) + Negative Prompt verbatim
//  - zero reference-caption wording, zero dropped windows (prompts == windows)
// Usage: node accuracy-test.js  →  exit 0 iff 100% sentence-match on both builds.
const fs = require('fs');
const vm = require('vm');
const H = process.env.HOME + '/workspace';
const ADMIN = H + '/your_files/apex-admin-build/index.html';
const TEAM = H + '/your_files/apex-team-build/index.html';
// R56 W7 re-pin (2026-12-07): STYLE_MATCH is the R54-era core — R54 Step 7
// (fix-r54i.py, user-approved 2026-12-02 04:24) changed ONE phrase inside the
// twice-repeated core: "Realistic period figures in Renaissance clothing" ->
// "Realistic figures in clothing of the era the sentence describes"
// (live crimsonrenaissance.style: 873 -> 903 chars; verified OLD x0 / NEW x2
// in both builds, and byte-identical live vs v1.0.26). The pre-R54 wording is
// NOT in live code any more — the old constant made this check fail 12x.
// Literal pin (not derived from live STYLES) so the check still catches drift;
// cf. R54 checklist line 64 precedent (STYLE_MATCH_R54 for cinematic).
const STYLE_MATCH = 'Classical Renaissance oil painting. Rich deep crimson red background dominates every image, with warm golden amber candlelight. Realistic figures in clothing of the era the sentence describes. Dramatic chiaroscuro and soft visible brushstrokes. Psychological power, strategy and intrigue mood. One main subject, clean composition with empty space. Cinematic 16:9 composition. No text ever.';
const NEG = 'No text, no words, no letters, no numbers, no captions, no subtitles, no typography, no watermark, no logo, no cartoon, no flat 2D, no vector, no anime, no illustration, no photography, no photorealism, no modern clothing, no modern objects, no blurry face, no distorted hands, no extra limbs, no extra fingers, no deformed body, no crowded scene, no bright white background, no collage, no panels, no borders.';
const CAPTIONS = ['ACTUALLY MOVES THROUGH PEOPLE', 'TO HAPPEN TRY SAYING LESS ABOUT IT', 'THOSE ARE OFTEN THE ONES WHO END UP AHEAD'];
// Small test script — 6 windows, incl. person-name, number, apostrophe, long sentence.
const WINDOWS = [
  { tc: '0-00', start: 0, text: 'Power never announces itself, it moves quietly through the room.' },
  { tc: '0-04', start: 4, text: 'Machiavelli wrote that a prince must learn to be both lion and fox.' },
  { tc: '0-09', start: 9, text: 'In 1532, the book was printed and the court never forgot it.' },
  { tc: '0-14', start: 14, text: "The minister studied the old map, his finger tracing the border." },
  { tc: '0-19', start: 19, text: 'Silence, he knew, was often louder than any speech.' },
  { tc: '0-24', start: 24, text: 'When the crowd rose, the thinker stayed seated and watched.' },
];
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

let fail = 0;
function t(ok, msg) { console.log((ok ? 'PASS ' : 'FAIL ') + msg); if (!ok) fail++; }

for (const [p, label] of [[ADMIN, 'ADMIN'], [TEAM, 'TEAM']]) {
  const src = fs.readFileSync(p, 'utf8');
  const STYLES = extractStyles(src);
  const fnSrc = extractFn(src, 'buildPrompts');
  // Minimal DOM stubs — buildPrompts only writes status/count/list + telemetry.
  const el = () => ({ textContent: '', innerHTML: '', classList: { remove() {}, add() {}, toggle() {} }, style: {} });
  const sandbox = {
    S: { windows: WINDOWS.map(w => ({ ...w })), prompts: [], style: 'crimsonrenaissance', images: [] },
    STYLES,
    $: () => el(),
    toast: () => {},
    prepareBulk: () => {},
    esc: s => s,
    tc: s => '0-' + String(Math.floor(s)).padStart(2, '0'),
    window: {},
  };
  sandbox.window.apexAPI = undefined;
  vm.createContext(sandbox);
  vm.runInContext(fnSrc + '\nbuildPrompts(false);', sandbox);
  const prompts = sandbox.S.prompts;
  t(prompts.length === WINDOWS.length, label + ': prompts == windows (' + prompts.length + ' == ' + WINDOWS.length + ', zero dropped)');
  let sentOK = 0;
  prompts.forEach((pr, i) => {
    const w = WINDOWS[i];
    const m = pr.full.match(/"([^"]*)"/);
    const sent = m ? m[1] : null;
    const ok = sent === w.text;
    if (ok) sentOK++;
    else console.log('  SENTENCE MISMATCH window ' + i + ': prompt has ' + JSON.stringify(sent) + ' vs window ' + JSON.stringify(w.text));
    t(pr.tc === w.tc, label + ' w' + i + ': tc matches (' + pr.tc + ')');
    t(countOcc(pr.full, STYLE_MATCH) === 2, label + ' w' + i + ': Style Match verbatim x2');
    t(pr.full.includes(NEG), label + ' w' + i + ': Negative Prompt verbatim');
    t(!CAPTIONS.some(c => pr.full.includes(c)), label + ' w' + i + ': no caption wording');
    t(pr.full.includes('NO CHARACTER IS FIXED'), label + ' w' + i + ': Character Match (no fixed character) present');
  });
  const pct = Math.round(sentOK / WINDOWS.length * 100);
  t(sentOK === WINDOWS.length, label + ': sentence-match ' + sentOK + '/' + WINDOWS.length + ' = ' + pct + '% (pass = 100%)');
  console.log(label + ' sample prompt w0: ' + prompts[0].full.slice(0, 220) + '...');
}
console.log(fail === 0 ? 'ACCURACY 100% — ALL PASS' : 'ACCURACY ' + fail + ' FAILURES');
process.exit(fail === 0 ? 0 : 1);
