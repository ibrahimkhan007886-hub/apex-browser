#!/usr/bin/env node
/* EDITOR GRIDS — focused test (Round 40, 2026-11-28).
   Scope: No.8 caption styles (18 screenshot styles), No.11 effects grid,
   No.12 transitions grid + Apply to all images, No.13 filters grid,
   No.14 Aa colour grid + small/caps. Both builds, byte-identical regions.
   Verifies with REAL code: CAP_PRESETS / TRANS_FX / EFFECTS / category
   tables are eval'd in vm; the panel grid expressions are eval'd in vm
   with stub projects and their rendered HTML is asserted on; capCase
   helpers, combinedFilter, setSceneTrans and capcutCapBg run in vm.
   Usage: node test.js [adminDir] [teamDir]
   Defaults: the live build dirs (like team-poll/test.js).
   Exit 1 on any FAIL. */
'use strict';
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const vm = require('vm');

const ADMIN = process.argv[2] || '/home/hatch/workspace/your_files/apex-admin-build';
const TEAM = process.argv[3] || '/home/hatch/workspace/your_files/apex-team-build';

let PASS = 0, FAIL = 0;
const fails = [];
function check(id, cond, note) {
  if (cond) { PASS++; console.log('PASS ' + id + (note ? ' — ' + note : '')); }
  else { FAIL++; fails.push(id); console.log('FAIL ' + id + (note ? ' — ' + note : '')); }
}
function countIn(s, pat) { return s.split(pat).length - 1; }
function md5(s) { return crypto.createHash('md5').update(s).digest('hex'); }
function braceEnd(src, i) {
  let d = 0, q = null, esc = false;
  for (; i < src.length; i++) {
    const c = src[i];
    if (q) { if (esc) esc = false; else if (c === '\\') esc = true; else if (c === q) q = null; continue; }
    if (c === "'" || c === '"' || c === '`') { q = c; continue; }
    if (c === '/') {
      const nx = src[i + 1];
      if (nx === '/') { while (i < src.length && src[i] !== '\n') i++; continue; }
      if (nx === '*') { i += 2; while (i < src.length && !(src[i] === '*' && src[i + 1] === '/')) i++; i++; continue; }
      let j = i - 1; while (j >= 0 && /\s/.test(src[j])) j--;
      const pc = j < 0 ? '' : src[j];
      let word = '';
      if (pc && /[a-zA-Z_$]/.test(pc)) { let k = j; while (k >= 0 && /[a-zA-Z0-9_$]/.test(src[k])) k--; word = src.slice(k + 1, j + 1); }
      const regexStart = !pc || '=(:,!&|?;{}[+-*%^~<>'.indexOf(pc) >= 0 ||
        ['return', 'typeof', 'case', 'delete', 'void', 'in', 'of', 'new', 'else', 'do'].indexOf(word) >= 0;
      if (regexStart) {
        i++; let inClass = false;
        for (; i < src.length; i++) {
          const rc = src[i];
          if (rc === '\\') { i++; continue; }
          if (rc === '[') inClass = true; else if (rc === ']') inClass = false;
          else if (rc === '/' && !inClass) break;
        }
        continue;
      }
    }
    if (c === '{') d++;
    else if (c === '}') { d--; if (d === 0) return i + 1; }
  }
  return -1;
}
function extractFn(src, name) {
  const i = src.indexOf('function ' + name);
  if (i < 0) return '';
  const e = braceEnd(src, src.indexOf('{', i));
  return e < 0 ? '' : src.slice(i, e);
}
function vmEval(code, sandbox, label) {
  const sbx = Object.assign({}, sandbox);
  vm.createContext(sbx);
  try { return { ok: true, val: vm.runInContext(code, sbx) }; }
  catch (e) { return { ok: false, err: String(e && e.message || e), label: label }; }
}
function sliceBetween(src, start, end) {
  const i = src.indexOf(start);
  if (i < 0) return '';
  const j = src.indexOf(end, i + start.length);
  if (j < 0) return '';
  return src.slice(i, j + end.length);
}
function findLine(lines, pred) { return lines.find((l) => pred(l)) || ''; }
function lineIdx(lines, pred) { return lines.findIndex((l) => pred(l)); }

// ---------- the 18 screenshot styles (No.8) ----------
const SHOT_STYLES = ['Poppins Yellow', 'Classic Minimal', 'Broadcast Classic',
  'Cinema Sub-Box', 'Clean Outline', 'Timeless Classic', 'Broadcast Lower',
  'Montserrat White', 'MrBeast Viral', 'Purple Tag Box', 'Pink Neon Bold',
  'Cyan Minimal', 'Yellow Keyword', 'Golden Bloom', 'Gold Neon Halo',
  'Green Pop Keyword', 'Red Lead Accent', 'Yellow Lead Modern'];
// Name match: 'Clean Outline' matches existing 'Clean Outline Minimal';
// 'Broadcast Lower' matches existing 'Broadcast Lower Third'.
function stylePresent(presets, shot) {
  return presets.some((pr) => pr.name === shot || pr.name.indexOf(shot) === 0);
}
const OLD22 = [
  ['sentence', 'Sentence Highlight', '#FFFFFF', 'Poppins', 'box', true, true, 46, '#FFD21F'],
  ['heygen', 'HeyGen Style', '#FFFFFF', 'Poppins', 'box', false, true, 44, '#FFD21F'],
  ['capcut', 'APEX Viral', '#FFFFFF', 'Impact', 'none', true, true, 52, '#FFD21F'],
  ['mrbeast', 'MrBeast Viral', '#FFD21F', 'Impact', 'none', true, true, 56, '#FFFFFF'],
  ['cinema', 'Cinema Sub-Box', '#FFFFFF', 'Georgia', 'box', false, false, 40, '#FFD21F'],
  ['blower', 'Broadcast Lower Third', '#FFFFFF', 'Poppins', 'bar', false, false, 42, '#FFD21F'],
  ['timeless', 'Timeless Classic', '#F5E7C1', 'Georgia', 'none', false, false, 44, '#FFFFFF'],
  ['poppins', 'Poppins Yellow', '#FFD21F', 'Poppins', 'none', false, true, 44, '#FFFFFF'],
  ['clean', 'Clean Outline Minimal', '#FFFFFF', 'Poppins', 'none', false, false, 42, '#FFFFFF'],
  ['classicmin', 'Classic Minimal', '#FFFFFF', 'Poppins', 'none', false, false, 40, '#FFFFFF'],
  ['bclassic', 'Broadcast Classic', '#FFFFFF', 'Arial', 'box', false, false, 42, '#FFD21F'],
  ['montserrat', 'Montserrat White', '#FFFFFF', 'Montserrat', 'none', false, true, 44, '#FFFFFF'],
  ['goldoutline', 'Gold Outline', '#FFD21F', 'Poppins', 'outline', false, true, 46, '#FFFFFF'],
  ['karaoke', 'Karaoke Pop', '#FFFFFF', 'Montserrat', 'pill', false, true, 44, '#FFD21F'],
  ['topbar', 'Top Strip', '#FFFFFF', 'Arial', 'bar', false, false, 40, '#FFD21F'],
  ['neon', 'Neon Glow', '#35F0FF', 'Poppins', 'glow', true, false, 48, '#FFFFFF'],
  ['bubble', 'Speech Bubble', '#1A1A1A', 'Georgia', 'bubble', false, false, 42, '#FF3B30'],
  ['bigshadow', 'Big Soft Shadow', '#FFFFFF', 'Impact', 'none', true, false, 54, '#FFD21F'],
  ['cleanwhite', 'Clean White', '#FFFFFF', 'Poppins', 'none', false, true, 46, '#FFFFFF'],
  ['wordpop', 'Word Pop', '#FFFFFF', 'Poppins', 'none', false, true, 46, '#FFD21F'],
  ['redpunch', 'Red Punch', '#FFFFFF', 'Poppins', 'red', false, true, 46, '#FFFFFF'],
  ['softmin', 'Soft Minimal', '#D9D9D9', 'Poppins', 'none', false, false, 38, '#FFFFFF'],
];
const NEW9 = [
  ['purpletag', 'Purple Tag Box', '#FFFFFF', 'Poppins', 'purple', false, false, 44, '#FFD21F'],
  ['pinkneon', 'Pink Neon Bold', '#FF6EC7', 'Impact', 'glow', true, false, 50, '#FFFFFF'],
  ['cyanmin', 'Cyan Minimal', '#35F0FF', 'Poppins', 'none', false, true, 42, '#FFFFFF'],
  ['yellowkw', 'Yellow Keyword', '#FFFFFF', 'Montserrat', 'box', false, false, 44, '#FFD21F'],
  ['goldenbloom', 'Golden Bloom', '#FFC94D', 'Georgia', 'glow', false, false, 44, '#FFFFFF'],
  ['goldneon', 'Gold Neon Halo', '#FFD21F', 'Poppins', 'glow', true, false, 48, '#FFFFFF'],
  ['greenpop', 'Green Pop Keyword', '#FFFFFF', 'Poppins', 'none', false, true, 46, '#2EE66B'],
  ['redlead', 'Red Lead Accent', '#FFFFFF', 'Poppins', 'none', false, true, 44, '#FF3B30'],
  ['yellowlead', 'Yellow Lead Modern', '#FFFFFF', 'Poppins', 'pill', false, true, 46, '#FFD21F'],
];
const OLD_TRANS = ['cut', 'dynamic', 'zoomin', 'zoomout', 'slowfade', 'fadeout',
  'lightning', 'ray', 'glare', 'heat', 'violet', 'dissolve', 'wipe', 'slideleft',
  'slideright', 'push', 'spin', 'glitch', 'flash', 'blur', 'flip', 'zoomblur'];
const OLD_EFFECTS = {
  none: 'none', cinematic: 'contrast(1.15) saturate(1.1) brightness(.94)',
  warm: 'sepia(.28) saturate(1.2) brightness(1.03)',
  cool: 'saturate(.9) hue-rotate(12deg) brightness(.98)',
  bw: 'grayscale(1) contrast(1.1)', vivid: 'saturate(1.55) contrast(1.08)',
  dark: 'brightness(.72) contrast(1.2) saturate(.9)',
  glow: 'brightness(1.08) saturate(1.25) drop-shadow(0 0 12px rgba(255,220,120,.35))',
  blur: 'blur(2px) saturate(1.1)', retro: 'sepia(.55) contrast(1.05) brightness(.97) saturate(.9)',
  soft: 'brightness(1.06) saturate(1.12) contrast(.96)',
  neon: 'saturate(1.6) contrast(1.15) brightness(1.05) hue-rotate(-6deg)',
  sunset: 'sepia(.3) saturate(1.4) brightness(1.02) hue-rotate(-10deg)',
  frost: 'brightness(1.12) saturate(.85) hue-rotate(10deg) contrast(.98)',
  goldenhour: 'sepia(.2) saturate(1.35) brightness(1.06) contrast(1.04)',
};
const G10_KNOWN = {
  // R56 2026-12-07: buildWindows re-pinned to authorized R56 a5356951… (live==R56, G10 wrapper GO; changed from V8 ab860c49… SOLELY by the authorized Ember bounds line). V8 was R51.
  buildWindows: 'a53569514a249df1cccf7a5400960916',
  'HOLD-loop': '33bdced6b23ff8c6e15364e86cf445cf',
  extendLastWindowToAudio: '1aa6189893f9d40c2e02d045496c7973',
  placeImageFile: 'b67663f9c55a061b5b36643868050ab7',
  createCapCutDraft: 'e8774a8850d57973920cd23e5d0ab64b',
  'preflight(capcutVerifySceneTiming)': '50b0eac6a74be57f131091ec15923528',
};
function g10regions(idx, main) {
  function bm(s, start) {
    const i = s.indexOf('{', start); let depth = 0;
    for (let j = i; j < s.length; j++) {
      if (s[j] === '{') depth++;
      else if (s[j] === '}') { depth--; if (depth === 0) return s.slice(start, j + 1); }
    }
    throw new Error('unbalanced braces');
  }
  const out = {};
  out.buildWindows = md5(bm(idx, idx.indexOf('function buildWindows')));
  const hi = idx.indexOf('/* FIX 2026-11-26 (WAPCut-style HOLD — editor showed');
  const k = idx.indexOf('  for(var _hi=0;_hi<wins.length;_hi++){', hi);
  const ret = idx.indexOf('  return wins;', hi);
  out['HOLD-loop'] = md5(idx.slice(k, ret));
  out.extendLastWindowToAudio = md5(bm(idx, idx.indexOf('function extendLastWindowToAudio')));
  out.placeImageFile = md5(bm(idx, idx.indexOf('function placeImageFile')));
  out.createCapCutDraft = md5(bm(main, main.indexOf('function createCapCutDraft')));
  out['preflight(capcutVerifySceneTiming)'] = md5(bm(main, main.indexOf('function capcutVerifySceneTiming')));
  return out;
}

const builds = {};
for (const [tag, dir] of [['A', ADMIN], ['T', TEAM]]) {
  const html = fs.readFileSync(path.join(dir, 'index.html'), 'utf8');
  const main = fs.readFileSync(path.join(dir, 'main.js'), 'utf8');
  const lines = html.split('\n');
  builds[tag] = { dir, html, main, lines };

  // ---- markers ----
  for (let m = 1; m <= 7; m++) {
    // R51-D 2026-11-30: R40-GRID5 is GONE by design — its two comments lived on the old
    // "Apply to all images" button, removed by the user-ordered transitions redesign
    // (folded into the fixed Apply row); the other six grid markers are untouched.
    if (m === 5) { check(tag + 'M5', !html.includes('R40-GRID5'), 'R40-GRID5 retired with the old Apply button (absent)'); continue; }
    check(tag + 'M' + m, html.includes('R40-GRID' + m), 'marker R40-GRID' + m + ' in index.html');
  }
  check(tag + 'M2m', main.includes('R40-GRID2'), 'marker R40-GRID2 in main.js (capcutCapBg purple)');

  // ---- eval CAP_PRESETS / TRANS_FX / EFFECTS / category tables ----
  const capSrc = sliceBetween(html, 'var CAP_PRESETS=[', '\n];');
  const capR = vmEval(capSrc + '\nCAP_PRESETS', {});
  check(tag + 'C1', capR.ok && Array.isArray(capR.val), 'CAP_PRESETS evals in vm' + (capR.ok ? '' : ' — ' + capR.err));
  const presets = capR.ok ? capR.val : [];
  check(tag + 'C2', presets.length === 31, 'CAP_PRESETS has 31 entries (22 old + 9 new), got ' + presets.length);
  let oldOk = true, oldBad = '';
  for (const row of OLD22) {
    const pr = presets.find((x) => x.id === row[0]);
    const good = pr && pr.name === row[1] && pr.color === row[2] && pr.font === row[3] &&
      pr.bg === row[4] && pr.upper === row[5] && pr.stroke === row[6] && pr.size === row[7] && pr.hl === row[8];
    if (!good) { oldOk = false; oldBad = row[0]; break; }
  }
  check(tag + 'C3', oldOk, 'old 22 presets byte-identical in fields' + (oldOk ? '' : ' — first mismatch: ' + oldBad));
  let newOk = true, newBad = '';
  for (const row of NEW9) {
    const pr = presets.find((x) => x.id === row[0]);
    const good = pr && pr.name === row[1] && pr.color === row[2] && pr.font === row[3] &&
      pr.bg === row[4] && pr.upper === row[5] && pr.stroke === row[6] && pr.size === row[7] && pr.hl === row[8];
    if (!good) { newOk = false; newBad = row[0]; break; }
  }
  check(tag + 'C4', newOk, '9 new No.8 presets present with exact fields' + (newOk ? '' : ' — first mismatch: ' + newBad));
  const missing = SHOT_STYLES.filter((s) => !stylePresent(presets, s));
  check(tag + 'C5', missing.length === 0, 'all 18 screenshot styles exist as presets' + (missing.length ? ' — missing: ' + missing.join(', ') : ''));
  const dupIds = presets.map((p) => p.id).filter((id, i, a) => a.indexOf(id) !== i);
  check(tag + 'C6', dupIds.length === 0, 'no duplicate preset ids');

  const trSrc = sliceBetween(html, 'var TRANS_FX=[', '\n];');
  const trR = vmEval(trSrc + '\nTRANS_FX', {});
  const trans = trR.ok ? trR.val : [];
  check(tag + 'C7', trR.ok && trans.length === 22, 'TRANS_FX evals, 22 entries, got ' + trans.length);
  check(tag + 'C8', OLD_TRANS.every((id) => trans.filter((x) => x.id === id).length === 1),
    'all 22 old TRANS_FX ids present exactly once');

  const efSrc = sliceBetween(html, 'var EFFECTS={', '};');
  const efR = vmEval(efSrc + '\nEFFECTS', {});
  const effects = efR.ok ? efR.val : {};
  check(tag + 'C9', efR.ok && Object.keys(effects).length === 17, 'EFFECTS evals, 17 entries (15 old + honey + midnight), got ' + Object.keys(effects).length);
  let effOk = true;
  for (const k of Object.keys(OLD_EFFECTS)) { if (effects[k] !== OLD_EFFECTS[k]) { effOk = false; break; } }
  check(tag + 'C10', effOk, 'old 15 EFFECTS filter strings unchanged');
  check(tag + 'C11', effects.honey === 'sepia(.25) saturate(1.3) brightness(1.04) contrast(1.03)' &&
    effects.midnight === 'brightness(.8) contrast(1.25) saturate(.85)',
    'new own effects honey + midnight present (APEX CSS filters, no CapCut assets)');

  // category tables: every id in exactly one category, full coverage
  function catTable(varName) {
    const line = findLine(lines, (l) => l.indexOf('var ' + varName + '=') === 0);
    const r = vmEval(line + '\n' + varName, {});
    return r.ok ? r.val : null;
  }
  const tCats = catTable('TRANS_CAT_ORDER');
  const eCats = catTable('EFFECT_CAT_ORDER');
  const fCats = catTable('FILTER_CAT_ORDER');
  function catCovers(cats, ids, label) {
    if (!cats) return false;
    const flat = cats.reduce((a, g) => a.concat(g[1]), []);
    return flat.length === ids.length && ids.every((id) => flat.filter((x) => x === id).length === 1);
  }
  check(tag + 'C12', catCovers(tCats, OLD_TRANS), 'TRANS_CAT_ORDER covers all 22 transitions exactly once, categories: ' + (tCats || []).map((g) => g[0]).join(','));
  check(tag + 'C13', catCovers(eCats, Object.keys(effects)), 'EFFECT_CAT_ORDER covers all 17 effects exactly once, categories: ' + (eCats || []).map((g) => g[0]).join(','));
  check(tag + 'C14', catCovers(fCats, ['none', 'cinematic', 'vivid', 'warm', 'cool', 'honey', 'goldenhour', 'sunset', 'bw', 'dark', 'midnight', 'frost']),
    'FILTER_CAT_ORDER covers all 12 filters exactly once, categories: ' + (fCats || []).map((g) => g[0]).join(','));
  check(tag + 'C15', !/capcut\.com|CapCut[\s-]?(effect|filter|preset)/i.test(html.slice(html.indexOf('R40-GRID1'), html.indexOf('R40-GRID1') + 20000)),
    'no CapCut asset/name copied in the R40 regions');

  // ---- G10 ----
  let g10 = null;
  try { g10 = g10regions(html, main); } catch (e) { g10 = null; }
  check(tag + 'G10', !!g10, 'G10 regions extract' + (g10 ? '' : ' — extraction threw'));
  if (g10) {
    for (const k of Object.keys(G10_KNOWN)) {
      check(tag + 'G10-' + k, g10[k] === G10_KNOWN[k], k + ' ' + (g10[k] || '?') + (g10[k] === G10_KNOWN[k] ? ' == known' : ' != known ' + G10_KNOWN[k]));
    }
  }

  // ---- shared-panel scope: one PANELS serves Studio Pro + Make Video; Image to Video has no second panel set ----
  check(tag + 'S1', countIn(html, 'var PANELS={') === 1, 'single PANELS definition (Studio Pro opens the same editor)');
  check(tag + 'S2', countIn(html, 'data-panel="captions"') === 1 && countIn(html, 'data-panel="effects"') === 1 &&
    countIn(html, 'data-panel="transitions"') === 1 && countIn(html, 'data-panel="filters"') === 1,
    'one rail button each for Captions / Effects / Transitions / Filters');
  check(tag + 'S3', html.includes("t.innerHTML=TRANS_FX.map(function(x){return '<option value=\"'+x.id+'\">'+x.name+'</option>';}).join('');"),
    'Studio Pro spTrans dropdown is TRANS_FX-driven (same transitions)');

  // ---- No.12 transitions grid: eval the rendered grid in vm ----
  const tLine = findLine(lines, (l) => l.includes('TRANS_CAT_ORDER.map(function(g)'));
  const tExpr = tLine.slice(tLine.indexOf('TRANS_CAT_ORDER.map'), tLine.lastIndexOf('}).join(\'\')') + '}).join(\'\')'.length);
  const tHtml = vmEval('(' + tExpr + ')', { TRANS_FX: trans, TRANS_CAT_ORDER: tCats, curT: 'slowfade', _selT: 'slowfade' }); // R51-D 2026-11-30: grid marks the pick via _selT (was curT) — stub it or the eval throws ReferenceError
  check(tag + 'T1', tHtml.ok, 'transitions grid expression evals in vm' + (tHtml.ok ? '' : ' — ' + tHtml.err));
  if (tHtml.ok) {
    const h = tHtml.val;
    check(tag + 'T2', countIn(h, 'data-tfx=') === 22, 'grid renders 22 transition cards, got ' + countIn(h, 'data-tfx='));
    check(tag + 'T3', OLD_TRANS.every((id) => countIn(h, 'data-tfx="' + id + '"') === 1), 'each transition id rendered exactly once');
    check(tag + 'T4', ['Auto', 'Fade', 'Zoom', 'Slide', 'Light', 'Motion', 'Classic'].every((c) => h.includes('>' + c + '<')),
      'all 7 category headings present');
    check(tag + 'T5', countIn(h, 'class="fxcard sel"') === 1 && h.includes('data-tfx="slowfade"'), 'current transition (Slow Fade) marked sel');
    check(tag + 'T6', countIn(h, 'class="fthumb"') === 22 && countIn(h, 'class="fname"') === 22,
      'every card has a rendered thumbnail + a name under it');
  }
  const tGridIdx = lineIdx(lines, (l) => l.includes('TRANS_CAT_ORDER.map(function(g)'));
  const tRowIdx = lineIdx(lines, (l) => l.includes('id="spTransApplyRow"'));
  const tClearIdx = lineIdx(lines, (l) => l.includes('id="spClearSceneTrans"'));
  // R51-D 2026-11-30: old "Apply to all images" button removed by the user-ordered redesign —
  // the fixed Apply row (sticky bottom) is the line directly below the grid and holds both buttons.
  check(tag + 'T7', tRowIdx === tGridIdx + 1, 'fixed Apply row (spTransApplyRow) is the line directly below the transitions grid');
  check(tag + 'T8', tRowIdx > 0 && lines[tRowIdx + 1].includes('id="spTransApplyAll"') && lines[tRowIdx + 1].includes('id="spTransApplyScene"') && tClearIdx === tRowIdx + 2 && lines[tClearIdx].includes('id="spClearSceneTrans"'),
    'Apply row holds both buttons (Apply All + This Scene Only, next line) and Clear sits inside it');
  const tfxHandler = findLine(lines, (l) => l.includes('[data-tfx]') && l.includes('addEventListener'));
  // R51-D 2026-11-30: picking a transition is SELECTION ONLY (no apply until a button tap) —
  // the old auto-apply behaviour this check encoded was removed by user order.
  check(tag + 'T9', tfxHandler.includes('ED._transPick=_tid') && !tfxHandler.includes('setSceneTrans(p,ED.idx') && tfxHandler.includes('showScene(ED.idx)') &&
    tfxHandler.includes('refreshPanel(key)'),
    'picking a transition sets ED._transPick only (no setSceneTrans) + refreshPanel + showScene');
  const taaLine = findLine(lines, (l) => l.includes("spTransApplyAll')"));
  // R51-D 2026-11-30: the old "Apply to all images" button is gone; its function lives in the
  // fixed row's Apply to All Scenes button (same setSceneTrans machinery, toast says "scenes").
  check(tag + 'T10', taaLine.includes('setSceneTrans(p,ED.idx,_id)') && taaLine.includes('showScene(ED.idx)') &&
    taaLine.includes("p.transScope='all'") && taaLine.includes('applied to all') && taaLine.includes('scenes'),
    'Apply to All Scenes re-uses setSceneTrans (TRANS-APPLY-ALL machinery) + shows immediately + honest toast');

  // ---- No.11 effects grid: eval the rendered grid in vm ----
  const eOptsLine = findLine(lines, (l) => l.includes('var opts=') && l.includes("'Neon Pop'"));
  const eOpts = vmEval(eOptsLine + '\nopts', {});
  check(tag + 'E1', eOpts.ok && eOpts.val.length === 17, 'effects opts has 17 entries (15 old + Honey Glow + Midnight), got ' + (eOpts.ok ? eOpts.val.length : '?'));
  const eLine = findLine(lines, (l) => l.includes('EFFECT_CAT_ORDER.map(function(g)'));
  const eExpr = eLine.slice(eLine.indexOf('EFFECT_CAT_ORDER.map'), eLine.lastIndexOf('}).join(\'\')') + '}).join(\'\')'.length);
  const gradLine = findLine(lines, (l) => l.indexOf('var FX_SAMPLE_GRAD=') === 0);
  const gradR = vmEval(gradLine + '\nFX_SAMPLE_GRAD', {});
  const eHtml = vmEval('(' + eExpr + ')', {
    EFFECT_CAT_ORDER: eCats, opts: eOpts.ok ? eOpts.val : [], sf: { effect: 'neon', atmoFx: 'none' },
    EFFECTS: effects, FX_SAMPLE_GRAD: gradR.ok ? gradR.val : '',
  });
  check(tag + 'E2', eHtml.ok, 'effects grid expression evals in vm' + (eHtml.ok ? '' : ' — ' + eHtml.err));
  if (eHtml.ok) {
    const h = eHtml.val;
    check(tag + 'E3', countIn(h, 'data-effect=') === 17, 'grid renders 17 effect cards, got ' + countIn(h, 'data-effect='));
    check(tag + 'E4', Object.keys(effects).every((id) => countIn(h, 'data-effect="' + id + '"') === 1),
      'each effect id rendered exactly once');
    check(tag + 'E5', ['Trending', 'Classic', 'Light', 'Mood'].every((c) => h.includes('>' + c + '<')),
      'effect categories Trending / Classic / Light / Mood present');
    check(tag + 'E6', countIn(h, 'filter:') === 17, 'every card thumb carries its real effect filter (rendered mini-preview, not a blank box)');
    check(tag + 'E7', h.includes('filter:' + effects.neon) && h.includes('filter:' + effects.sunset),
      'Neon Pop + Sunset thumbs use their own EFFECTS filter strings');
    check(tag + 'E8', countIn(h, 'class="fxcard sel"') === 1, 'current effect marked sel');
  }
  check(tag + 'E9', html.includes("ATMO_LIST.map(function(k){var d=ATMO_FX[k];return '<button class=\"fxcard"),
    'atmosphere FX grid untouched (still ATMO_LIST cards)');
  const atmoLine = findLine(lines, (l) => l.includes('[data-atmo]') && l.includes('addEventListener'));
  check(tag + 'E10', atmoLine.includes('setSceneFx'), 'atmosphere picks still flow through setSceneFx');

  // ---- No.13 filters grid: eval the rendered grid in vm ----
  const fOptsLine = findLine(lines, (l) => l.includes('var opts=') && l.includes("'No filter'"));
  const fOpts = vmEval(fOptsLine + '\nopts', {});
  check(tag + 'F1', fOpts.ok && fOpts.val.length === 12, 'filters opts has 12 entries (was 7), got ' + (fOpts.ok ? fOpts.val.length : '?'));
  const fLine = findLine(lines, (l) => l.includes('FILTER_CAT_ORDER.map(function(g)'));
  const fExpr = fLine.slice(fLine.indexOf('FILTER_CAT_ORDER.map'), fLine.lastIndexOf('}).join(\'\')') + '}).join(\'\')'.length);
  const fHtml = vmEval('(' + fExpr + ')', {
    FILTER_CAT_ORDER: fCats, opts: fOpts.ok ? fOpts.val : [], p: { effect: 'vivid' },
    EFFECTS: effects, FX_SAMPLE_GRAD: gradR.ok ? gradR.val : '',
  });
  check(tag + 'F2', fHtml.ok, 'filters grid expression evals in vm' + (fHtml.ok ? '' : ' — ' + fHtml.err));
  if (fHtml.ok) {
    const h = fHtml.val;
    check(tag + 'F3', countIn(h, 'data-effect=') === 12, 'grid renders 12 filter cards, got ' + countIn(h, 'data-effect='));
    check(tag + 'F4', ['none', 'cinematic', 'vivid', 'warm', 'cool', 'honey', 'goldenhour', 'sunset', 'bw', 'dark', 'midnight', 'frost']
      .every((id) => countIn(h, 'data-effect="' + id + '"') === 1), 'each filter id rendered exactly once');
    check(tag + 'F5', ['Everyday', 'Warm & Golden', 'Cool & Dark'].every((c) => h.includes('>' + c + '<')),
      'filter categories Everyday / Warm & Golden / Cool & Dark present');
    check(tag + 'F6', countIn(h, 'Before | After') === 12, 'every filter card labels its before/after preview');
    check(tag + 'F7', countIn(h, '<i style="background:') === 24, 'every card has two preview halves (plain + filtered)');
    check(tag + 'F8', h.includes('filter:' + effects.vivid), 'Vivid after-half uses the real Vivid filter string');
    check(tag + 'F9', countIn(h, 'class="fxcard sel"') === 1, 'current filter marked sel');
  }
  check(tag + 'F10', html.includes('Manual Color Grading') && html.includes('data-adj="sat"'),
    'manual colour-grading sliders still follow the filters grid');

  // ---- No.14 Aa colour grid + small/caps: eval the rendered controls in vm ----
  const colorsLine = findLine(lines, (l) => l.indexOf('var colors=') >= 0 && l.includes('#A3E635'));
  const colorsR = vmEval(colorsLine + '\ncolors', {});
  const colors = colorsR.ok ? colorsR.val : [];
  check(tag + 'N1', colorsR.ok && colors.length === 18, 'Aa colour grid has 18 colours, got ' + colors.length);
  const need = ['#FFFFFF', '#FFD21F', '#FF3B30', '#FF7A00', '#35A7FF', '#2EE66B', '#9AA0A6', '#000000'];
  check(tag + 'N2', need.every((c) => colors.some((x) => x[0] === c)),
    'grid includes white, yellow, red, orange, blue, green, grey, black');
  const swLine = findLine(lines, (l) => l.includes('colors.map(function(c){return'));
  const swExpr = swLine.slice(swLine.indexOf("'<div class=\"swatches\">'"), swLine.lastIndexOf("+'</div>'") + 9);
  const swHtml = vmEval('(' + swExpr + ')', { colors: colors, p: { capColor: '#FF3B30' } });
  check(tag + 'N3', swHtml.ok, 'Aa swatch grid expression evals in vm' + (swHtml.ok ? '' : ' — ' + swHtml.err));
  if (swHtml.ok) {
    const h = swHtml.val;
    check(tag + 'N4', countIn(h, 'data-color=') === 18, 'grid renders 18 colour buttons, got ' + countIn(h, 'data-color='));
    check(tag + 'N5', countIn(h, '>Aa<') === 18, 'every button shows Aa in its own colour');
    check(tag + 'N6', need.every((c) => h.includes('data-color="' + c + '"') && h.includes('color:' + c)),
      'each required colour appears as a data-color button with an Aa in that colour');
    check(tag + 'N7', countIn(h, 'class="swatch sel"') === 1, 'current colour marked sel');
  }
  check(tag + 'N8', html.includes('Caption Colour — Aa Colour Grid (tap a colour)'), 'Aa colour grid label present');
  const caseRowLine = findLine(lines, (l) => l.includes('data-capcase'));
  const caseExpr = caseRowLine.slice(caseRowLine.indexOf("'<div class=\"row\">'"), caseRowLine.lastIndexOf("'</div>'") + 8);
  const caseHtml = vmEval('(' + caseExpr + ')', { p: { capCase: 'smallcaps' } });
  check(tag + 'N9', caseHtml.ok, 'small/caps row expression evals in vm' + (caseHtml.ok ? '' : ' — ' + caseHtml.err));
  if (caseHtml.ok) {
    const h = caseHtml.val;
    check(tag + 'N10', countIn(h, 'data-capcase=') === 4, '4 case buttons (Normal / ALL CAPS / lowercase / Small Caps), got ' + countIn(h, 'data-capcase='));
    check(tag + 'N11', ['Normal Aa', 'ALL CAPS', 'lowercase', 'Small Caps'].every((t) => h.includes('>' + t + '<')),
      'all four case labels present');
    check(tag + 'N12', h.includes('data-capcase="smallcaps"') && countIn(h, 'class="opt sel"') === 1,
      'current case (Small Caps) marked sel');
  }
  check(tag + 'N13', html.includes('Caption Case — Small / Caps'), 'small/caps section label present');
  const caseWire = findLine(lines, (l) => l.includes('[data-capcase]') && l.includes('addEventListener'));
  check(tag + 'N14', caseWire.includes("p.capCase=b.getAttribute('data-capcase')") &&
    caseWire.includes('showScene(ED.idx)') && caseWire.includes('updateT1CapColors'),
    'case pick sets p.capCase + refreshes preview + T1 lane');
  check(tag + 'N15', countIn(html, "p.capCase=pr.upper?'upper':'none'") === 2,
    'both preset pick paths reset case to the preset\'s own upper flag');

  // ---- capCase behaviour in vm ----
  const helpers = extractFn(html, 'capCaseOf') + '\n' + extractFn(html, 'capCaseCss') + '\n' + extractFn(html, 'capCaseText');
  const getPr = extractFn(html, 'getCapPreset');
  const capSbx = { CAP_PRESETS: presets };
  const hR = vmEval(helpers + '\n' + getPr + '\n[capCaseCss({capCase:"upper",capPreset:"sentence"}),capCaseCss({capCase:"lower",capPreset:"sentence"}),capCaseCss({capCase:"smallcaps",capPreset:"sentence"}),capCaseCss({capCase:"none",capPreset:"sentence"}),capCaseCss({capCase:"none",capPreset:"cinema"}),capCaseText({capCase:"upper",capPreset:"sentence"},"Hello World"),capCaseText({capCase:"lower",capPreset:"sentence"},"Hello World"),capCaseText({capCase:"smallcaps",capPreset:"sentence"},"Hello World"),capCaseText({capCase:"none",capPreset:"cinema"},"Hello World"),capCaseText({capCase:"none",capPreset:"sentence"},"Hello World")]', capSbx);
  check(tag + 'N16', hR.ok, 'capCase helpers run in vm' + (hR.ok ? '' : ' — ' + hR.err));
  if (hR.ok) {
    const v = hR.val;
    check(tag + 'N17', v[0] === 'uppercase' && v[1] === 'lowercase' && v[2] === 'none' &&
      v[3] === 'uppercase' && v[4] === 'none',
      'capCaseCss: upper->uppercase, lower->lowercase, smallcaps->none (font-variant carries it), none falls back to preset upper');
    check(tag + 'N18', v[5] === 'HELLO WORLD' && v[6] === 'hello world' && v[7] === 'HELLO WORLD' &&
      v[8] === 'Hello World' && v[9] === 'HELLO WORLD',
      'capCaseText: upper/lower/smallcaps(=uppercase canvas form)/preset-fallback all transform');
  }
  check(tag + 'N19', html.includes('cap.style.textTransform=capCaseCss(p)') && html.includes('capCaseText(project,capText)') &&
    html.includes("capKey=idx+'|'+capCaseOf(project)+'|'+capText"),
    'preview setCaption + Fast Render drawRenderFrame + render cache key all follow capCase');
  check(tag + 'N20', html.includes("capCase:'none'") && countIn(html, "capCase:'none'") === 2,
    'capCase defaults in newProjectObject + fixProj migration');
  check(tag + 'N21', html.includes("upper:((p.capCase==='upper')?true:((p.capCase==='lower'||p.capCase==='smallcaps')?false:!!_pr.upper)),capCase:(p.capCase||'none')"),
    'CapCut draft capPreset carries the manual case pick (upper computed from capCase)');

  // ---- purple bg end-to-end (preview + thumb + T1 + Fast Render + CapCut) ----
  check(tag + 'P1', html.includes("else if(cpr.bg==='purple'){cap.style.background='#6C2BD9'"),
    'preview setCaption renders purple tag background');
  check(tag + 'P2', html.includes("pr.bg==='purple'?';background:#6C2BD9"),
    'preset-grid thumb renders purple tag background');
  check(tag + 'P3', html.includes("(cpr.bg==='purple')?'#6C2BD9'") && html.includes("(_cpr.bg==='purple')?'#6C2BD9'"),
    'T1 lane (updateT1CapColors + buildMultiTrack) renders purple tag background');
  // R51 2026-11-30: P4's old ternary shape never existed in drawRenderFrame — the purple bg
  // is an else-if chain (else if(cpr.bg==='purple'){_bgFill='#6C2BD9'}) — behaviour verified
  // correct (fill drawn when _bgFill set); check the real branch instead of the imagined ternary.
  const drFn = extractFn(html, 'drawRenderFrame');
  check(tag + 'P4', !!drFn && drFn.includes("else if(cpr.bg==='purple')") && drFn.includes("_bgFill='#6C2BD9'"),
    'Fast Render drawRenderFrame renders purple tag background (else-if branch sets _bgFill #6C2BD9)');
  const bgFn = extractFn(main, 'capcutCapBg');
  const bgR = vmEval(bgFn + '\n[capcutCapBg("purple"),capcutCapBg("red"),capcutCapBg("box"),capcutCapBg("none")]', {});
  check(tag + 'P5', bgR.ok, 'capcutCapBg runs in vm' + (bgR.ok ? '' : ' — ' + bgR.err));
  if (bgR.ok) {
    check(tag + 'P6', bgR.val[0] && bgR.val[0].background_color === '#6C2BD9' && bgR.val[0].background_style === 1,
      'CapCut draft: purple bg -> solid #6C2BD9 box (same native fields as red)');
    check(tag + 'P7', bgR.val[1] && bgR.val[1].background_color === '#D90429' && bgR.val[2] &&
      bgR.val[2].background_color === '#000000' && bgR.val[3] === null,
      'CapCut draft: red / box / none backgrounds unchanged');
  }

  // ---- effect/filter apply paths (existing machinery, not rewritten) ----
  const cfSrc = extractFn(html, 'sceneFxOf') + '\n' + extractFn(html, 'combinedFilter') + '\n' + extractFn(html, 'gradeOffsetsFor');
  const cfR = vmEval(cfSrc + '\nvar _p={effect:"honey",adjust:{bright:100,contrast:100,sat:100,hue:0,warm:0}};\nvar _p2={effect:"midnight",adjust:{bright:100,contrast:100,sat:100,hue:0,warm:0}};\n[combinedFilter(_p,0),combinedFilter(_p2,0),gradeOffsetsFor(_p,0).sepia,gradeOffsetsFor({effect:"neon",adjust:{bright:100,contrast:100,sat:100,hue:0,warm:0}},0).sat]',
    { ED: { idx: 0 }, ATMO_FX: { none: { filter: '' } }, EFFECTS: effects });
  check(tag + 'E11', cfR.ok, 'combinedFilter + gradeOffsetsFor run in vm' + (cfR.ok ? '' : ' — ' + cfR.err));
  if (cfR.ok) {
    check(tag + 'E12', cfR.val[0].indexOf('sepia(.25)') >= 0 && cfR.val[1].indexOf('brightness(.8)') >= 0,
      'new effects flow through the existing combinedFilter apply path');
    check(tag + 'E13', Math.abs(cfR.val[2] - 0.25) < 1e-9, 'Honey Glow grade parses as sepia 0.25 for CapCut keyframes');
  }
  const stSrc = extractFn(html, 'sceneTransOf') + '\n' + extractFn(html, 'setSceneTrans') + '\n' + extractFn(html, 'effectiveTransFx');
  const stR = vmEval(stSrc + '\nvar p={transScope:"all",transFx:"slowfade",sceneTrans:{2:"zoomin"},transRandom:true,transition:"none"};\nvar _ct=sceneTransOf(p,0);setSceneTrans(p,0,_ct);\n[p.transFx,JSON.stringify(p.sceneTrans),effectiveTransFx(p,0,true),effectiveTransFx(p,4,true)]',
    { ED: { idx: 0 } });
  check(tag + 'T11', stR.ok, 'setSceneTrans + effectiveTransFx run in vm' + (stR.ok ? '' : ' — ' + stR.err));
  if (stR.ok) {
    // R56 2026-12-07: expectation corrected for R55 TR2 F5 (stale pre-R55 expectation).
    // With transRandom ON, effectiveTransFx returns a deterministic per-scene pool pick
    // even on the deterministic path — scene 4 = pool[4] = zoomout, NOT slowfade.
    // setSceneTrans itself keeps the current transition and clears per-scene overrides
    // (val[0]==='slowfade', val[1]==='{}'); scene 0 resolves to slowfade, scene 4 to
    // its pool pick. Real handler behaviour (picks turn random off, all scenes get the
    // pick) is proven by transition-apply-all 204/204.
    check(tag + 'T12', stR.val[0] === 'slowfade' && stR.val[1] === '{}' && stR.val[2] === 'slowfade' && stR.val[3] === 'zoomout',
      'Apply-to-all logic: current transition kept, per-scene overrides cleared, scene 0 resolves to it, scene 4 to its deterministic transRandom pool pick (zoomout)');
  }

  // ---- English-only in the R40-added lines ----
  const r40Lines = lines.filter((l) => l.includes('R40-GRID'));
  check(tag + 'L1', r40Lines.length >= 20 && !/[\u0900-\u097F]/.test(r40Lines.join('\n')),
    'R40-added lines are English-only (no Devanagari), ' + r40Lines.length + ' marker lines');
  builds[tag].presets = presets; builds[tag].trans = trans; builds[tag].effects = effects;
  builds[tag].tCats = tCats; builds[tag].eCats = eCats; builds[tag].fCats = fCats;
  builds[tag].capSrc = capSrc; builds[tag].trSrc = trSrc; builds[tag].efSrc = efSrc;
}

// ---- cross-build identity (G2): the R40 regions must be byte-identical ----
const A = builds.A, T = builds.T;
check('X1', A.capSrc === T.capSrc, 'CAP_PRESETS source identical Admin vs Team');
check('X2', A.trSrc === T.trSrc, 'TRANS_FX source identical Admin vs Team');
check('X3', A.efSrc === T.efSrc, 'EFFECTS source identical Admin vs Team');
check('X4', JSON.stringify(A.tCats) === JSON.stringify(T.tCats), 'TRANS_CAT_ORDER identical');
check('X5', JSON.stringify(A.eCats) === JSON.stringify(T.eCats), 'EFFECT_CAT_ORDER identical');
check('X6', JSON.stringify(A.fCats) === JSON.stringify(T.fCats), 'FILTER_CAT_ORDER identical');
check('X7', JSON.stringify(A.presets) === JSON.stringify(T.presets), 'preset values identical');
check('X8', JSON.stringify(A.trans) === JSON.stringify(T.trans), 'transition values identical');
check('X9', JSON.stringify(A.effects) === JSON.stringify(T.effects), 'effect values identical');
for (const m of ['R40-GRID1', 'R40-GRID2', 'R40-GRID3', 'R40-GRID4', 'R40-GRID5', 'R40-GRID6', 'R40-GRID7']) {
  // R51-D 2026-11-30: R40-GRID5 is absent in BOTH builds by design (old Apply button removed).
  if (m === 'R40-GRID5') { check('X-' + m, countIn(A.html, m) === 0 && countIn(T.html, m) === 0, m + ' retired in both builds (Admin 0 / Team 0)'); continue; }
  check('X-' + m, countIn(A.html, m) === countIn(T.html, m) && countIn(A.html, m) > 0,
    m + ' count identical both builds (Admin ' + countIn(A.html, m) + ' / Team ' + countIn(T.html, m) + ')');
}
check('X10', md5(extractFn(A.main, 'capcutCapBg')) === md5(extractFn(T.main, 'capcutCapBg')),
  'capcutCapBg identical Admin vs Team');

console.log('\n===== editor-grids/test.js: ' + PASS + ' PASS, ' + FAIL + ' FAIL =====');
if (FAIL) { console.log('FAILED: ' + fails.join(', ')); process.exit(1); }
