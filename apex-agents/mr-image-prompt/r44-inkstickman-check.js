// R44 Ink Stickman Cartoon preset #20 verification — Mr Image Prompt area.
// Re-created for Round 44 (R43 /tmp script was ephemeral and is gone).
// Static + real-buildPrompts vm checks against BOTH live builds.
// 76 checks total (34 per build + 8 global). Exit 0 = ALL PASS.
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const crypto = require('crypto');

const ROOT = '/home/hatch/workspace';
const ADMIN = path.join(ROOT, 'your_files', 'apex-admin-build');
const TEAM = path.join(ROOT, 'your_files', 'apex-team-build');
const LOCK = path.join(ROOT, 'your_files', 'ink-stickman-cartoon-style-match.txt');
const MASTER = path.join(ROOT, 'your_files', 'Master_Prompt_Ink_Stickman_Cartoon.txt');

let pass = 0, fail = 0;
const failures = [];
function check(id, ok, detail) {
  if (ok) { pass++; console.log('PASS ' + id + (detail ? ' — ' + detail : '')); }
  else { fail++; failures.push(id); console.log('FAIL ' + id + (detail ? ' — ' + detail : '')); }
}
function countIn(hay, needle) {
  if (!hay || !needle) return 0; let n = 0, i = 0;
  for (;;) { const j = hay.indexOf(needle, i); if (j < 0) break; n++; i = j + needle.length; }
  return n;
}
function md5of(buf) { return crypto.createHash('md5').update(buf).digest('hex'); }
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
function extractFn(src, name) {
  const start = src.indexOf('function ' + name + '(');
  if (start < 0) return null;
  const brace = src.indexOf('{', start);
  const end = braceEnd(src, brace);
  return end < 0 ? null : src.slice(start, end);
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
function styleEntry(html, key) {
  const st = extractStyles(html);
  return st[key];
}

const SENTENCES = [
  'Ancient humans woke before sunrise and gathered around the fire.',
  'They hunted mammoths with stone-tipped spears across the frozen plain.',
  'The central bank raised interest rates to fight rising inflation.',
  'A family saved ten percent of every paycheck for twenty years.',
  'After seventy, weak leg muscles make every staircase a risk.',
  'Drinking water before breakfast helps the kidneys wake up gently.',
];

const entries = {};
for (const [dir, label] of [[ADMIN, 'ADMIN'], [TEAM, 'TEAM']]) {
  const html = fs.readFileSync(path.join(dir, 'index.html'), 'utf8');
  const st = extractStyles(html);
  const keys = Object.keys(st);
  const e = st.inkstickman;
  entries[label] = e;
  const p = (id, ok, detail) => check(id + '-' + label, ok, detail);

  p('P20-01', !!e, 'inkstickman key present');
  p('P20-02', keys[keys.length - 1] === 'inkstickman' && keys[keys.indexOf('inkstickman') - 1] === 'cinematichistory', 'inkstickman LAST, after cinematichistory'); // R52 2026-12-01 (test-only): predecessor crimsonrenaissance→cinematichistory — R49 added preset #21 cinematichistory before inkstickman
  p('P20-03', e && e.img === 'assets/ink-stickman/ink-stickman-1.jpg', 'img=' + (e && e.img));
  p('P20-04', e && e.name === 'STYLE #20 — INK STICKMAN CARTOON — FLAT 2D EXPLAINER', 'name=' + (e && e.name));
  p('P20-05', e && /flat 2d cartoon/i.test(e.desc || ''), 'desc flat 2D cartoon');
  p('P20-06', e && /no fixed character/i.test(e.desc || ''), 'desc no fixed character');
  p('P20-07', e && (e.char || '').indexOf('NO CHARACTER IS FIXED') === 0, 'char starts NO CHARACTER IS FIXED');
  p('P20-08', e && (e.style || '').indexOf('Flat 2D cartoon illustration') >= 0, 'style has Flat 2D cartoon illustration');
  p('P20-09', e && countIn(e.style || '', 'Flat 2D cartoon illustration') >= 2, 'style Flat 2D x2 (REPEAT clause)');
  p('P20-10', e && (e.style || '').indexOf('No text ever') >= 0, 'style has No text ever');
  p('P20-11', e && (e.style || '').indexOf('REPEAT') >= 0, 'style has REPEAT');
  p('P20-12', e && (e.scene || '').indexOf('One sentence = one image') >= 0, 'scene One sentence = one image');
  p('P20-13', e && /sentence/i.test(e.scene || ''), 'scene sentence-wise');
  p('P20-14', e && !!e.neg, 'neg present');
  p('P20-15', e && /No text/i.test(e.neg || ''), 'neg bans text');
  p('P20-16', e && /photoreal/i.test(e.neg || ''), 'neg bans photorealism');
  p('P20-17', e && e.file === 'Final_Ink_Stickman_Cartoon_Image_Prompts.txt', 'file=' + (e && e.file));
  p('P20-18', countIn(html, '"21 Styles"') === 2 || countIn(html, '21 Styles') === 2, '"21 Styles" x2 (got ' + countIn(html, '21 Styles') + ')');
  p('P20-19', countIn(html, '21 styles') === 3, '"21 styles" x3 lowercase (got ' + countIn(html, '21 styles') + ')');
  p('P20-20', countIn(html, '19 Styles') === 0, '"19 Styles" = 0');
  p('P20-21', countIn(html, '19 styles') === 0, '"19 styles" = 0');
  const assetPath = path.join(dir, 'assets', 'ink-stickman', 'ink-stickman-1.jpg');
  const assetExists = fs.existsSync(assetPath);
  const assetBuf = assetExists ? fs.readFileSync(assetPath) : Buffer.alloc(0);
  p('P20-22', assetExists, 'asset exists');
  p('P20-23', assetExists && assetBuf.length === 370482, 'asset 370,482 B (got ' + assetBuf.length + ')');
  p('P20-24', assetExists && md5of(assetBuf) === 'dd7622de15d248182f0df24f6141dd74', 'asset MD5 dd7622de…');
  let pkgOk = false;
  try { pkgOk = fs.readFileSync(path.join(dir, 'package.json'), 'utf8').indexOf('assets/ink-stickman/**') >= 0; } catch (e2) { pkgOk = false; }
  p('P20-25', pkgOk, 'package.json build.files has assets/ink-stickman/**');
  // real buildPrompts in vm over 6 sentences
  const bpSrc = extractFn(html, 'buildPrompts');
  const el = () => ({ textContent: '', innerHTML: '', classList: { remove() {}, add() {}, toggle() {} }, style: {} });
  const wins = SENTENCES.map((t, i) => ({ start: i * 5, end: i * 5 + 4.5, text: t, tc: '#0-0' + i }));
  const sb = { S: { windows: wins, prompts: [], style: 'inkstickman', images: [] }, STYLES: st, $: () => el(), toast: () => {}, prepareBulk: () => {}, esc: (s) => s, tc: (s) => '0-' + String(Math.floor(s)).padStart(2, '0'), window: {} };
  sb.window.apexAPI = undefined;
  vm.createContext(sb);
  vm.runInContext(bpSrc + '\nbuildPrompts(false);', sb);
  const prompts = sb.S.prompts;
  p('P20-26', prompts.length === 6, 'real buildPrompts: 6 prompts (got ' + prompts.length + ')');
  const verbatim = prompts.length === 6 && prompts.every((pr, i) => pr.full.indexOf(SENTENCES[i]) >= 0);
  p('P20-27', verbatim, 'sentence verbatim 6/6');
  p('P20-28', prompts.length === 6 && prompts.every((pr) => pr.full.indexOf('Flat 2D cartoon illustration') >= 0), 'Flat 2D 6/6');
  p('P20-29', prompts.length === 6 && prompts.every((pr) => pr.full.indexOf('No text ever') >= 0), 'No text ever 6/6');
  p('P20-30', prompts.length === 6 && prompts.every((pr) => pr.full.indexOf('Character Match') >= 0), 'Character Match 6/6');
  p('P20-31', prompts.length === 6 && prompts.every((pr) => pr.full.indexOf('Negative Prompt') >= 0), 'Negative Prompt 6/6');
  p('P20-32', prompts.length === 6 && prompts[0].tc === '#0-00', 'first tc #0-00 (got ' + (prompts[0] && prompts[0].tc) + ')');
  p('P20-33', prompts.length === 6 && prompts[0].full.indexOf(e.scene) === 0, 'full starts with scene');
  p('P20-34', countIn(html, 'NO CHARACTER IS FIXED') === 10, '"NO CHARACTER IS FIXED" x10 (got ' + countIn(html, 'NO CHARACTER IS FIXED') + ')'); // R52 2026-12-01 (test-only): x9→x10 — 10th is cinematichistory (R49 preset #21)
}

// ---- global checks (8) ----
check('P20-G1', fs.existsSync(LOCK), 'lock file ink-stickman-cartoon-style-match.txt exists');
check('P20-G2', fs.existsSync(MASTER), 'master prompt Master_Prompt_Ink_Stickman_Cartoon.txt exists');
check('P20-G3', JSON.stringify(entries.ADMIN) === JSON.stringify(entries.TEAM), 'inkstickman entry byte-identical Admin vs Team');
const aMd5 = fs.existsSync(path.join(ADMIN, 'assets', 'ink-stickman', 'ink-stickman-1.jpg')) ? md5of(fs.readFileSync(path.join(ADMIN, 'assets', 'ink-stickman', 'ink-stickman-1.jpg'))) : '';
const tMd5 = fs.existsSync(path.join(TEAM, 'assets', 'ink-stickman', 'ink-stickman-1.jpg')) ? md5of(fs.readFileSync(path.join(TEAM, 'assets', 'ink-stickman', 'ink-stickman-1.jpg'))) : '';
check('P20-G4', aMd5 !== '' && aMd5 === tMd5, 'asset MD5 identical both builds (' + aMd5.slice(0, 8) + ')');
for (const [dir, label] of [[ADMIN, 'ADMIN'], [TEAM, 'TEAM']]) {
  const html = fs.readFileSync(path.join(dir, 'index.html'), 'utf8');
  check('P20-G5-' + label, Object.keys(extractStyles(html)).length === 21, 'STYLES count 21'); // R52 2026-12-01 (test-only): 20→21 — R49 added preset #21 cinematichistory
}
const lockText = fs.readFileSync(LOCK, 'utf8');
for (const [dir, label] of [[ADMIN, 'ADMIN'], [TEAM, 'TEAM']]) {
  const e = entries[label];
  // Lock file's first lines are `#` header comments; the Style Match text
  // starts at "Flat 2D cartoon illustration..." — verify the entry's style
  // text appears verbatim in the lock file.
  check('P20-G6-' + label, !!e && lockText.indexOf(e.style.slice(0, 60)) >= 0, 'style text verbatim in lock file');
}

console.log('\n===== r44-inkstickman-check.js: ' + pass + ' PASS, ' + fail + ' FAIL =====');
if (fail) { console.log('FAILURES: ' + failures.join(', ')); process.exit(1); }
