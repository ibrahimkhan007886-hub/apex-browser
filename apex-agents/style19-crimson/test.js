// Round 38 — Preset #19 Crimson Renaissance Oil Painting (RED THEME, user 2026-11-28).
// Usage: node test.js  (defaults: live Admin + Team builds, v1.0.26 as baseline) // R56 2026-12-07 (W7): re-baselined r51->v1.0.26 (R54 Step 7 state)
//   Re-baselined R41: r40 freeze (taoist carries the R40 M4-fix prefix
//   "NO CHARACTER IS FIXED in this style — do NOT fix any character. " —
//   do NOT revert the prefix in code, it would reintroduce the M4 fail).
// PASS: 22 styles in both builds (R56: preset #22 emberink added); crimson entry matches the R54-era Style Match verbatim
// (Style Match x2, Negative Prompt verbatim, no fixed character, no caption wording);
// the other 21 presets match the v1.0.26 baseline, inkstickman included (see below);
// card image exists.
// R56 W7 inkstickman note: inkstickman.ref differs vs the r51 freeze by the
// R54 Step 3f Ink era fix (fix-r54h.py, user-approved 2026-12-02 03:59:
// "fur clothing" -> era-neutral "clothing follows the sentence..."), NOT by
// Step 7 hardening. R56 coordinator 2026-12-08 AUTHORIZED the Step 3f
// re-baseline (verified vs R54 checklist line 38: fix-r54h 15/15,
// probe-r54-ink 47/47; fix-r54i's own post-condition requires the neutral ref
// intact; live entry byte-identical to the v1.0.26 baseline in both builds,
// verified before re-pinning) — inkstickman is now checked vs v1.0.26 like
// the other entries, not vs the r51 freeze.
const fs = require('fs');
const H = process.env.HOME + '/workspace';
const LOCK = H + '/your_files/crimson-renaissance-oil-painting-style-match.txt';
const ADMIN = H + '/your_files/apex-admin-build/index.html';
const TEAM = H + '/your_files/apex-team-build/index.html';
const FADMIN = H + '/apex-freeze-20261126-r51/admin/index.html';
const FTEAM = H + '/apex-freeze-20261126-r51/team/index.html';
// R56 W7: v1.0.26 baseline = R56 W1's pre-patch originals (byte-identical to
// ~/workspace/r55-build/stage/{admin,team}/index.html, verified 2026-12-07).
const V26ADMIN = H + '/r56-diag/work/w1-test/orig/admin/index.html';
const V26TEAM = H + '/r56-diag/work/w1-test/orig/team/index.html';

// R56 W7 re-pin (2026-12-07): STYLE_MATCH is the R54-era core — R54 Step 7
// (fix-r54i.py, user-approved 2026-12-02 04:24) changed ONE phrase inside the
// twice-repeated core: "Realistic period figures in Renaissance clothing" ->
// "Realistic figures in clothing of the era the sentence describes"
// (live crimsonrenaissance.style: 873 -> 903 chars; verified OLD x0 / NEW x2
// in both builds, byte-identical live vs v1.0.26). Literal pin (not derived
// from live STYLES) so the check still catches drift; cf. R54 checklist
// line 64 precedent (STYLE_MATCH_R54 for cinematic).
const STYLE_MATCH = 'Classical Renaissance oil painting. Rich deep crimson red background dominates every image, with warm golden amber candlelight. Realistic figures in clothing of the era the sentence describes. Dramatic chiaroscuro and soft visible brushstrokes. Psychological power, strategy and intrigue mood. One main subject, clean composition with empty space. Cinematic 16:9 composition. No text ever.';
// Pre-R54 wording, kept ONLY for the lock-file drift check below: the lock
// file still carries the old text (known drift, R54 checklist line 64
// precedent — Step 7 deliberately left lock files drifted, follow-up).
const STYLE_MATCH_R51 = 'Classical Renaissance oil painting. Rich deep crimson red background dominates every image, with warm golden amber candlelight. Realistic period figures in Renaissance clothing. Dramatic chiaroscuro and soft visible brushstrokes. Psychological power, strategy and intrigue mood. One main subject, clean composition with empty space. Cinematic 16:9 composition. No text ever.';
const NEG = 'No text, no words, no letters, no numbers, no captions, no subtitles, no typography, no watermark, no logo, no cartoon, no flat 2D, no vector, no anime, no illustration, no photography, no photorealism, no modern clothing, no modern objects, no blurry face, no distorted hands, no extra limbs, no extra fingers, no deformed body, no crowded scene, no bright white background, no collage, no panels, no borders.';
const CAPTIONS = ['ACTUALLY MOVES THROUGH PEOPLE', 'TO HAPPEN TRY SAYING LESS ABOUT IT', 'THOSE ARE OFTEN THE ONES WHO END UP AHEAD'];

function extractStyles(src) {
  const i = src.indexOf('var STYLES={');
  if (i < 0) throw new Error('STYLES not found');
  let d = 0, j = src.indexOf('{', i);
  for (let k = j; k < src.length; k++) {
    if (src[k] === '{') d++;
    else if (src[k] === '}') { d--; if (d === 0) return eval('(' + src.slice(j, k + 1) + ')'); }
  }
  throw new Error('STYLES braces unbalanced');
}
function countOcc(h, n) { let c = 0, i = 0; while ((i = h.indexOf(n, i)) >= 0) { c++; i += n.length; } return c; }

let fail = 0;
function t(ok, msg) { console.log((ok ? 'PASS ' : 'FAIL ') + msg); if (!ok) fail++; }

// lock file cross-check — R56 W7: the lock file still carries the PRE-R54
// wording (known drift, R54 checklist line 64 precedent); assert the drift
// explicitly instead of pretending the lock matches live code. NEG is
// unchanged by Step 7, so it must still match verbatim.
const lock = fs.readFileSync(LOCK, 'utf8');
t(lock.includes(STYLE_MATCH_R51) && !lock.includes(STYLE_MATCH), 'lock file KNOWN DRIFT: still carries pre-R54 Style Match (Step 7 left it; follow-up), not the R54-era text');
t(lock.includes(NEG), 'lock file contains Negative Prompt');

for (const [p, fl, v26, label] of [[ADMIN, FADMIN, V26ADMIN, 'ADMIN'], [TEAM, FTEAM, V26TEAM, 'TEAM']]) {
  const src = fs.readFileSync(p, 'utf8');
  const st = extractStyles(src);
  const keys = Object.keys(st);
  t(keys.length === 22, label + ': 22 styles (got ' + keys.length + ')'); // R56 2026-12-07: 22nd style emberink added; verified +1 is exactly the authorized emberink entry, all other keys unchanged vs v1.0.26
  t(keys.includes('crimsonrenaissance'), label + ': crimsonrenaissance key present');
  const c = st.crimsonrenaissance || {};
  t((c.name || '').includes('STYLE #19') && (c.name || '').includes('CRIMSON RENAISSANCE'), label + ': name = ' + (c.name || '?'));
  t(countOcc(c.style || '', STYLE_MATCH) === 2, label + ': Style Match verbatim x2 in style field (got ' + countOcc(c.style || '', STYLE_MATCH) + ')');
  t((c.neg || '') === NEG, label + ': Negative Prompt verbatim');
  t((c.char || '').includes('NO CHARACTER IS FIXED'), label + ': char = NO fixed character');
  t((c.scene || '').includes('One sentence = one image'), label + ': scene = sentence-wise');
  t((c.style || '').includes('Single panel only'), label + ': style has single-panel clause');
  t((c.style || '').includes('dominates every image') && (c.style || '').includes('One main subject, clean composition with empty space'), label + ': v2 hardening — red dominates + one main subject');
  t(['no subtitles', 'no typography', 'no photography', 'no photorealism', 'no modern objects', 'no collage', 'no panels', 'no borders'].every(w => (c.neg || '').includes(w)), label + ': v2 negative prompt — expanded bans present');
  t(!(c.neg || '').includes('no painting'), label + ': v2 negative prompt — "no painting" removed (style IS a painting)');
  t((c.file || '') === 'Final_Crimson_Renaissance_Oil_Painting_Image_Prompts.txt', label + ': output file name');
  t(fs.existsSync(H + '/your_files/apex-' + label.toLowerCase() + '-build/' + (c.img || 'MISSING')), label + ': card image exists (' + (c.img || '?') + ')');
  // caption wording must appear NOWHERE in the new entry or the prompt assembly
  const full = (c.scene || '') + ' "Test sentence here." — Character Match: ' + (c.char || '') + ' Style Match: ' + (c.style || '') + ' — Negative Prompt: ' + (c.neg || '');
  t(!CAPTIONS.some(w => full.includes(w)), label + ': no reference caption wording in assembled prompt');
  t(!CAPTIONS.some(w => src.includes(w)), label + ': no reference caption wording anywhere in file');
  t(full.includes('Test sentence here.') && full.includes('16:9') && full.includes('No text ever'), label + ': assembled prompt carries sentence + 16:9 + No text ever');
  t(countOcc(src, '22 Styles') === 2 && !src.includes('21 Styles'), label + ': "22 Styles" x2 (A2P Home card chip + Step 3 heading), "21 Styles" gone'); // R56 2026-12-07: fix-r56-style.py replaced every "21 Styles" -> "22 Styles" (verified 0 "21 Styles" remain, "22 Styles" x2)
  t(src.includes('<span class="chip">22 Styles</span>') && src.includes('Image Prompts — 22 Styles</h2>'), label + ': "22 Styles" at the 2 named locations (Home chip + Step 3 heading)'); // R56 2026-12-07
  // R52 2026-12-01: the A2P home card is now an h4 mini-card inside merged-box.two, so
  // 'Image Prompts</h4>' legitimately occurs exactly once (the a2pHomeCard heading).
  // The old separate Home Image Prompts mini-card stays gone: no 2nd occurrence.
  t(countOcc(src, 'Image Prompts</h4>') === 1 && src.includes('id="a2pHomeCard"><h4>'), label + ': P7 DELETE — Home Image Prompts mini-card gone (was the 3rd "19 Styles" location); R52: single Image Prompts</h4> is the a2pHomeCard mini-card');
  // R56 W7: other presets re-baselined r51 -> v1.0.26. Verified field-by-field
  // (both builds): every diff vs the r51 freeze is exactly an authorized R54
  // Step 7 pair (fix-r54i.py + fix-r54i2.py, old==r51 value, new==v1.0.26
  // value) — 25/26 differing fields — AND every v1.0.26 entry is
  // byte-identical live (R56 touched nothing else: only emberink + count
  // strings). inkstickman included since the R56 coordinator 2026-12-08
  // Step 3f authorization (see header): its ref diff is R54 Step 3f
  // (fix-r54h.py), verified authorized, live byte-identical to v1.0.26.
  const v26st = extractStyles(fs.readFileSync(v26, 'utf8'));
  const v26keys = Object.keys(v26st);
  t(v26keys.length === 21 && v26keys.includes('crimsonrenaissance'), label + ': v1.0.26 baseline has 21 styles, incl. crimson');
  let same = true;
  for (const k of v26keys) { if (k === 'crimsonrenaissance') continue; if (JSON.stringify(st[k]) !== JSON.stringify(v26st[k])) { same = false; console.log('  DIFF in preset: ' + k); } }
  t(same, label + ': other 21 presets byte-identical to v1.0.26 baseline (incl. inkstickman — Step 3f re-baseline authorized 2026-12-08)');
  // R56 coordinator 2026-12-08: Step 3f re-baseline AUTHORIZED (see header
  // for the evidence) — inkstickman now checked vs the v1.0.26 baseline like
  // the other entries. Guards the R54 Step 3f era-neutral ref line.
  t(JSON.stringify(st.inkstickman) === JSON.stringify(v26st.inkstickman), label + ': inkstickman byte-identical to v1.0.26 baseline (R54 Step 3f era-neutral ref intact)');
  t((st.taoist.char || '').indexOf('NO CHARACTER IS FIXED in this style — do NOT fix any character. ') === 0, label + ': taoist carries the R40 M4-fix prefix (do NOT revert — reverts the M4 fail)');
  // distinct from STYLE 02 Dark Renaissance (navy/charcoal) — red-dominant
  t(!(c.style || '').includes('navy') && !(c.style || '').includes('charcoal'), label + ': style is RED-dominant, not navy/charcoal (distinct from STYLE 02)');
}
console.log(fail === 0 ? 'STYLE19 ALL PASS' : 'STYLE19 ' + fail + ' FAILURES');
process.exit(fail === 0 ? 0 : 1);
