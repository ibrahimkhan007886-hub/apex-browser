#!/usr/bin/env node
/**
 * Style #18 — REALITY 3D (Dark Navy Cinematic) focused test.
 * Item B, Round 34 — Mr Image Prompt Agent area only.
 *
 * Loads the REAL STYLES object + buildPrompts + fillMatch + style-card loop
 * from BOTH live builds (Admin + Team index.html) and asserts:
 *  T1  key `reality3d` exists
 *  T2  name contains REALITY 3D
 *  T3  style text equals the master prompt's Style Match WORD-FOR-WORD
 *  T4  negative prompt present + equals master file word-for-word
 *  T5  negative prompt is wired into the REAL buildPrompts (generated prompt
 *      contains it) and is NOT appended for styles without a neg field
 *  T6  generated #M-SS prompt contains the Style Match verbatim
 *  T7  fillMatch shows the Style Match verbatim (styleMatch textContent)
 *  T8  no fixed-character wording in char (NO CHARACTER IS FIXED; no
 *      "FIXED in every image" / "Same face" / "DO NOT CHANGE THE CHARACTER")
 *  T9  exactly 22 styles total (R56 2026-12-07: preset #22 emberink added;
 *      re-pinned R56 W7 from 21 — verified the +1 is exactly the authorized
 *      emberink entry, all other keys unchanged vs v1.0.26)
 *  T10 the other 20 entries are BYTE-UNCHANGED vs the v1.0.26 baseline
 *      (re-baselined R56 W7 from the R51 freeze: every diff vs r51 is exactly
 *      an authorized R54 Step 7 pair in fix-r54i.py/fix-r54i2.py, verified
 *      field-by-field both builds — inkstickman included via T10-ink below)
 *  T10-ink inkstickman byte-unchanged vs the v1.0.26 baseline (R56
 *      coordinator 2026-12-08: Step 3f re-baseline AUTHORIZED — the ref diff
 *      ("fur clothing" -> era-neutral "clothing follows the sentence...") is
 *      R54 Step 3f (fix-r54h.py, user-approved 2026-12-02 03:59, R54
 *      checklist line 38; verify-r54h 15/15, probe-r54-ink 47/47 both builds),
 *      verified authorized, not a regression; live entry byte-identical to
 *      the v1.0.26 baseline in both builds, verified before re-pinning.
 *  T10b taoist.char starts with the R40 M4-fix prefix (guards the fix)
 *  T10b taoist.char starts with the R40 M4-fix prefix (guards the fix)
 *  T11 style card is created for reality3d (img = assets path, name shown)
 *  T12 thumbnail file exists in BOTH builds
 *  T13 scene implements rule 1 + rule 10 (1 sentence = 1 image, scene
 *      accuracy mandatory, multi-niche subject by sentence)
 *
 * Run: node test.js   (exit 0 = all pass, exit 1 = any fail)
 */
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.resolve(__dirname, '..', '..');
const ADMIN = path.join(ROOT, 'your_files', 'apex-admin-build', 'index.html');
const TEAM = path.join(ROOT, 'your_files', 'apex-team-build', 'index.html');
const FREEZE_ADMIN = path.join(ROOT, 'apex-freeze-20261126-r51', 'admin', 'index.html'); // R51 2026-11-30: re-baselined r40->r51 (21 styles incl. cinematichistory; history/psychstickman changed after R40) — retained for reference only since R56 coordinator 2026-12-08 (T10-ink re-baselined to v1.0.26; no check uses the r51 freeze now)
const FREEZE_TEAM = path.join(ROOT, 'apex-freeze-20261126-r51', 'team', 'index.html');
// R56 W7: v1.0.26 baseline = R56 W1's pre-patch originals (byte-identical to
// ~/workspace/r55-build/stage/{admin,team}/index.html, verified 2026-12-07).
const V1026_ADMIN = path.join(ROOT, 'r56-diag', 'work', 'w1-test', 'orig', 'admin', 'index.html');
const V1026_TEAM = path.join(ROOT, 'r56-diag', 'work', 'w1-test', 'orig', 'team', 'index.html');
const MASTER = path.join(ROOT, 'your_files', 'reality-3d-style-match.txt');

let pass = 0, fail = 0;
const failures = [];
function check(id, ok, detail) {
  if (ok) { pass++; console.log(`PASS ${id}${detail ? ' — ' + detail : ''}`); }
  else { fail++; failures.push(id); console.log(`FAIL ${id}${detail ? ' — ' + detail : ''}`); }
}

/* ---------- brace-matching extractor (string-aware) ---------- */
function extractBalanced(src, openIdx) {
  let depth = 0, inStr = false, esc = false;
  for (let j = openIdx; j < src.length; j++) {
    const c = src[j];
    if (inStr) {
      if (esc) esc = false;
      else if (c === '\\') esc = true;
      else if (c === '"') inStr = false;
    } else {
      if (c === '"') inStr = true;
      else if (c === '{') depth++;
      else if (c === '}') { depth--; if (depth === 0) return src.slice(openIdx, j + 1); }
    }
  }
  throw new Error('unbalanced braces from index ' + openIdx);
}

function extractStyles(src) {
  const i = src.indexOf('var STYLES={');
  if (i < 0) throw new Error('var STYLES={ not found');
  return extractBalanced(src, src.indexOf('{', i));
}

/* Extract one entry's raw source text: `  <key>:{...},` */
function extractEntry(src, key) {
  const i = src.indexOf('  ' + key + ':{');
  if (i < 0) return null;
  const open = src.indexOf('{', i);
  return extractBalanced(src, open);
}

function evalStyles(src) {
  const code = extractStyles(src);
  return vm.runInNewContext('(' + code + ')', {}, { filename: 'STYLES' });
}

function extractFunction(src, name) {
  const i = src.indexOf('function ' + name + '(');
  if (i < 0) throw new Error('function ' + name + ' not found');
  const body = extractBalanced(src, src.indexOf('{', i));
  return src.slice(i, src.indexOf('{', i)) + body;
}

/* ---------- master prompt file: Style Match + Negative Prompt ---------- */
const master = fs.readFileSync(MASTER, 'utf8');
function paragraphStarting(prefix) {
  const lines = master.split('\n');
  for (let i = 0; i < lines.length; i++) {
    if (lines[i].startsWith(prefix)) {
      const para = [lines[i]];
      for (let j = i + 1; j < lines.length && lines[j].trim() !== ''; j++) para.push(lines[j]);
      return para.join('\n').trim();
    }
  }
  throw new Error('master paragraph not found: ' + prefix);
}
const MASTER_STYLE = paragraphStarting('Photorealistic 3D render, 4K quality');
const MASTER_NEG = paragraphStarting('No cartoon, no flat 2D');

/* ---------- per-build checks ---------- */
const builds = [
  { label: 'Admin', html: ADMIN, v1026: V1026_ADMIN },
  { label: 'Team', html: TEAM, v1026: V1026_TEAM },
];

for (const b of builds) {
  const src = fs.readFileSync(b.html, 'utf8');
  const STYLES = evalStyles(src);
  const keys = Object.keys(STYLES);
  const e = STYLES.reality3d;

  check(`[${b.label}] T1 reality3d key exists`, !!e);
  if (!e) continue;
  check(`[${b.label}] T2 name contains REALITY 3D`, /REALITY 3D/.test(e.name), e.name);
  check(`[${b.label}] T3 style == master Style Match word-for-word`, e.style === MASTER_STYLE,
    e.style === MASTER_STYLE ? `${e.style.length} chars` : `got ${JSON.stringify(e.style)}`);
  check(`[${b.label}] T4a neg field present`, typeof e.neg === 'string' && e.neg.length > 0);
  check(`[${b.label}] T4b neg == master Negative Prompt word-for-word`, e.neg === MASTER_NEG);
  check(`[${b.label}] T5a buildPrompts wires st.neg`, /st\.neg\?\s*"[^"]*Negative Prompt: "\s*\+\s*st\.neg/.test(src),
    'source contains st.neg ? " — Negative Prompt: " + st.neg');
  check(`[${b.label}] T8 char has NO CHARACTER IS FIXED`, /NO CHARACTER IS FIXED/.test(e.char));
  check(`[${b.label}] T8b char has no fixed-character lock wording`,
    !/FIXED in every image|Same face, same hair|DO NOT CHANGE THE CHARACTER|Character consistency is mandatory/.test(e.char));
  check(`[${b.label}] T9 exactly 22 styles`, keys.length === 22, `${keys.length} keys`); // R56 2026-12-07: 22nd style emberink added (R51: 21 incl. cinematichistory R49/R50)
  check(`[${b.label}] T13 scene: 1 sentence = 1 image + scene accuracy + multi-niche`,
    /One sentence = one image/.test(e.scene) && /Scene accuracy is mandatory/.test(e.scene) &&
    /health, finance, history, psychology, story or science/.test(e.scene));
  check(`[${b.label}] T12 thumbnail exists`,
    fs.existsSync(path.join(path.dirname(b.html), 'assets', 'reality-3d', 'reality-3d-1.jpg')) &&
    e.img === 'assets/reality-3d/reality-3d-1.jpg', e.img);
  check(`[${b.label}] T11b no senior field (none/absent)`, !('senior' in e) || !e.senior);

  /* T10 — other entries byte-unchanged vs the v1.0.26 baseline
     (R56 W7 re-baseline from the R51 freeze: every diff vs r51 is exactly an
     authorized R54 Step 7 pair in fix-r54i.py/fix-r54i2.py, verified
     field-by-field both builds, and every v1.0.26 entry is byte-identical
     live — R56 touched nothing else. inkstickman included here since the
     R56 coordinator 2026-12-08 Step 3f authorization; T10-ink below is the
     explicit named guard for its era-neutral ref line.) */
  const v1026Src = fs.readFileSync(b.v1026, 'utf8');
  const v1026Styles = evalStyles(v1026Src);
  const v1026Keys = Object.keys(v1026Styles);
  let allSame = v1026Keys.length === 21;
  const diffs = [];
  for (const k of v1026Keys) {
    if (k === 'reality3d') continue; // the entry under test — T1–T13 cover it
    const liveEntry = extractEntry(src, k);
    const baseEntry = extractEntry(v1026Src, k);
    if (liveEntry === null || liveEntry !== baseEntry) { allSame = false; diffs.push(k); }
  }
  check(`[${b.label}] T10 other entries byte-unchanged vs v1.0.26 baseline (incl. inkstickman)`, allSame,
    diffs.length ? 'changed: ' + diffs.join(', ') : '20/20 identical');
  /* T10-ink — inkstickman vs v1.0.26 baseline (R56 coordinator 2026-12-08:
     Step 3f re-baseline AUTHORIZED — the ref diff ("fur clothing" ->
     era-neutral "clothing follows the sentence...") is the R54 Step 3f Ink
     era fix (fix-r54h.py, user-approved 2026-12-02 03:59, R54 checklist
     line 38; verify-r54h 15/15, probe-r54-ink 47/47 both builds). Verified
     authorized, not a regression; live entry byte-identical to the v1.0.26
     baseline in both builds, verified before re-pinning. Guards the
     era-neutral ref line against future drift.) */
  const v1026EntryInk = extractEntry(v1026Src, 'inkstickman');
  const liveEntryInk = extractEntry(src, 'inkstickman');
  check(`[${b.label}] T10-ink inkstickman byte-unchanged vs v1.0.26 baseline (R54 Step 3f era-neutral ref intact)`,
    liveEntryInk !== null && liveEntryInk === v1026EntryInk,
    liveEntryInk === v1026EntryInk ? 'identical' : 'changed: ref is not the R54 Step 3f era-neutral line');
  check(`[${b.label}] T10b taoist carries R40 M4-fix prefix`,
    STYLES.taoist.char.indexOf('NO CHARACTER IS FIXED in this style — do NOT fix any character. ') === 0,
    'do NOT revert — reverts the M4 fail');

  /* T5b/T6/T7 — run the REAL buildPrompts + fillMatch in a vm sandbox */
  const bpSrc = extractFunction(src, 'buildPrompts');
  const fmSrc = extractFunction(src, 'fillMatch');
  const els = {};
  function mkEl() {
    return {
      textContent: '', innerHTML: '',
      classList: { remove() {}, add() {}, toggle() {} },
    };
  }
  const sandbox = {
    console,
    S: {
      style: 'reality3d',
      windows: [{ tc: '#0-01', start: 0, text: 'My mother stopped asking for her coffee.' }],
      prompts: [],
    },
    STYLES,
    $: (id) => (els[id] || (els[id] = mkEl())),
    tc: () => '#0-00',
    esc: (s) => s,
    toast: () => {},
    prepareBulk: () => {},
    updDoctorRef: () => {},
    document: { querySelectorAll: () => [] },
    window: {},
  };
  vm.createContext(sandbox);
  vm.runInContext(bpSrc, sandbox);
  vm.runInContext('buildPrompts(false);', sandbox);
  const full = sandbox.S.prompts[0] && sandbox.S.prompts[0].full;
  check(`[${b.label}] T6 generated prompt contains Style Match verbatim`,
    typeof full === 'string' && full.includes(MASTER_STYLE));
  check(`[${b.label}] T5b generated prompt applies Negative Prompt`,
    typeof full === 'string' && full.includes('Negative Prompt: ' + MASTER_NEG),
    typeof full === 'string' ? full.slice(-120) : 'no prompt generated');
  check(`[${b.label}] T5c generated prompt starts with scene + sentence (#M-SS format)`,
    typeof full === 'string' && full.startsWith(e.scene + ' "My mother stopped asking for her coffee."'));

  // Same real buildPrompts, different style: no Negative Prompt appended.
  sandbox.S.style = 'darkrenaissance';
  sandbox.S.prompts = [];
  vm.runInContext('buildPrompts(false);', sandbox);
  const full2 = sandbox.S.prompts[0] && sandbox.S.prompts[0].full;
  check(`[${b.label}] T5d other styles unaffected (no Negative Prompt appended)`,
    typeof full2 === 'string' && !full2.includes('Negative Prompt:'));

  // fillMatch: styleMatch textContent must be the Style Match verbatim.
  sandbox.S.style = 'reality3d';
  vm.runInContext(fmSrc + '\nfillMatch();', sandbox);
  check(`[${b.label}] T7 fillMatch shows Style Match verbatim`,
    els.styleMatch && els.styleMatch.textContent === MASTER_STYLE);

  /* T11 — style-card loop creates a card for reality3d */
  const cardEls = [];
  const cardSandbox = {
    STYLES,
    S: { style: 'reality3d', windows: [], prompts: [] },
    $: () => ({ appendChild: (el) => cardEls.push(el) }),
    document: {
      createElement: () => ({
        className: '', innerHTML: '',
        setAttribute(k, v) { this['data-' + k] = v; },
        addEventListener() {},
      }),
      querySelectorAll: () => [],
    },
  };
  vm.createContext(cardSandbox);
  // R51-A 2026-11-30: the grid renderer is now renderStyleGrid() (My Styles section on
  // top, builtins after) — the old forEach slice's '});' boundary no longer closes the
  // loop, so extract the function + its call instead.
  const gridStart = src.indexOf("var styleGrid=$('styleGrid');");
  const gridEnd = src.indexOf('renderStyleGrid();', gridStart) + 'renderStyleGrid();'.length;
  vm.runInContext(src.slice(gridStart, gridEnd), cardSandbox);
  const card = cardEls.find((c) => c['data-data-style'] === 'reality3d');
  check(`[${b.label}] T11 style card created for reality3d`,
    !!card && card.innerHTML.includes('assets/reality-3d/reality-3d-1.jpg') &&
    card.innerHTML.includes('STYLE #18'));
}

console.log(`\n${pass} passed, ${fail} failed${failures.length ? ' — ' + failures.join(', ') : ''}`);
process.exit(fail ? 1 : 0);
