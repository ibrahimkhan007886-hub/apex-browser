#!/usr/bin/env node
/* TEAM PARITY AUDIT — Round 40 (APEX AI MEDIA v1.0.11), Mr Team Agent.
   Verifies the Team build got EVERYTHING the Admin build got in Round 40,
   and that nothing Admin-only leaked into Team.
   Usage: node test.js [adminDir] [teamDir]  (defaults: live build dirs,
   same convention as ../team-poll/test.js)
   Freeze audited: ~/workspace/apex-freeze-20261126-r40 (admin/ + team/).
   Method: real file reads only — R40 marker counts admin vs team
   (every individual marker), feature anchor strings (count-equal + >0),
   bundled-asset file lists, Admin-only ids absent in team/, Team-specific
   Settings/login checks, G10 locked-region hashes for team/ (same naive
   brace-match extraction as ../g10-verify.py).
   Behaviour (VM) is NOT re-proven here: each feature agent's own test.js
   was run against this same freeze and passed 100% — overlay 108/108,
   core 112/112, grids 211/211, layout 123/123, stock 132/132,
   music-sfx 194/194, bg-remove 108/108. This test is the parity layer
   on top of those.
   KNOWN NON-PARITY NOTE (not a fail, recorded here + in CHECKLIST.md):
   ../caption-preset/test.js reports 12 FAILs on this freeze — 6 in Admin
   and the SAME 6 in Team (T1a/T1b/T2-purpletag/T3-purpletag/T6b/
   T9-buildCapChunks). All 12 are stale M26-era expectations in that test,
   not Team gaps: CAP_PRESETS is now 31 (R40 added presets 23-31),
   purpletag now maps to #6C2BD9 in BOTH builds, and buildCapChunks hash
   is 2fbf0696... in BOTH builds (changed by R40 caption work, identically).
   This test therefore asserts buildCapChunks admin md5 == team md5 and
   CAP_PRESETS == 31 with identical 23-31 names, NOT the stale values.
   The caption-preset test needs updating by its owner; do NOT edit it here.
   Exit 1 on any FAIL. */
'use strict';
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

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
function read(p) { return fs.readFileSync(p, 'utf8'); }
// Same naive brace-match as g10-verify.py (locked regions contain no
// unbalanced braces in strings, so this matches the authorized hashes).
function bm(s, start) {
  let i = s.indexOf('{', start); let depth = 0;
  for (let j = i; j < s.length; j++) {
    if (s[j] === '{') depth++;
    else if (s[j] === '}') { depth--; if (depth === 0) return s.slice(start, j + 1); }
  }
  throw new Error('unbalanced braces');
}
function g10regions(dir) {
  const idx = read(path.join(dir, 'index.html'));
  const main = read(path.join(dir, 'main.js'));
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

const adminHtml = read(path.join(ADMIN, 'index.html'));
const teamHtml = read(path.join(TEAM, 'index.html'));
const adminMain = read(path.join(ADMIN, 'main.js'));
const teamMain = read(path.join(TEAM, 'main.js'));
const adminPre = read(path.join(ADMIN, 'preload.js'));
const teamPre = read(path.join(TEAM, 'preload.js'));
const adminPkg = JSON.parse(read(path.join(ADMIN, 'package.json')));
const teamPkg = JSON.parse(read(path.join(TEAM, 'package.json')));

// ---- V: version ----
check('V1', teamPkg.version === '1.0.22', 'team/package.json version is 1.0.22 (got ' + teamPkg.version + ')'); // R52 2026-12-01 (test-only): re-pinned 1.0.21→1.0.22 — live shipped 1.0.22 in R51; bump to 1.0.23 at R52 build time
check('V2', adminPkg.version === '1.0.22', 'admin/package.json version is 1.0.22 (got ' + adminPkg.version + ')'); // R52 2026-12-01 (test-only): re-pinned 1.0.21→1.0.22

// ---- MK: every R40 marker, count-equal admin vs team (index.html) ----
const MARKERS = [
  'R40-OV1', 'R40-OV2', 'R40-OV3', 'R40-OV4', 'R40-OV5',
  'R40-EC1', 'R40-EC2', 'R40-EC3', 'R40-EC4', 'R40-EC5', 'R40-EC6',
  'R40-EC7', 'R40-EC8', 'R40-EC9', 'R40-EC10', 'R40-EC11', 'R40-EC12',
  'R40-EC13', 'R40-EC14', 'R40-EC15', 'R40-EC16', 'R40-EC17',
  'R40-LAY1', 'R40-LAY2', 'R40-LAY3', 'R40-LAY4', 'R40-LAY5', 'R40-LAY6',
  'R40-LAY7', 'R40-LAY8', 'R40-LAY9', 'R40-LAY10', 'R40-LAY11', 'R40-LAY12',
  'R40-GRID1', 'R40-GRID2', 'R40-GRID3', 'R40-GRID4', 'R40-GRID5',
  'R40-GRID6', 'R40-GRID7',
  'R40-STK1', 'R40-STK2', 'R40-STK3',
  'R40-MUS1', 'R40-MUS2', 'R40-MUS3', 'R40-MUS4', 'R40-MUS5', 'R40-MUS6',
  'R40-MUS7', 'R40-MUS8', 'R40-MUS9', 'R40-MUS10', 'R40-MUS11',
  'R40-MUS12', 'R40-MUS13', 'R40-MUS14',
  'R40-BGR1', 'R40-BGR2', 'R40-BGR3', 'R40-BGR4', 'R40-BGR5', 'R40-BGR6',
  'R40-BGR7', 'R40-BGR8', 'R40-BGR9',
];
for (const m of MARKERS) {
  const a = countIn(adminHtml, m), t = countIn(teamHtml, m);
  // R51-D 2026-11-30: R40-GRID5 retired with the old "Apply to all images" button — expect identical absence (0/0), not presence.
  if (m === 'R40-GRID5') { check('MK-' + m, a === 0 && t === 0, m + ' retired in both builds (Admin 0 / Team 0)'); continue; }
  check('MK-' + m, a === t && a > 0, m + ' count identical (Admin ' + a + ' / Team ' + t + ')');
}
// Marker families in main.js / preload.js must also match.
for (const fam of ['R40-OV', 'R40-EC', 'R40-LAY', 'R40-GRID', 'R40-STK', 'R40-MUS', 'R40-BGR']) {
  check('MK-main-' + fam, countIn(adminMain, fam) === countIn(teamMain, fam),
    fam + ' in main.js identical (Admin ' + countIn(adminMain, fam) + ' / Team ' + countIn(teamMain, fam) + ')');
  check('MK-pre-' + fam, countIn(adminPre, fam) === countIn(teamPre, fam),
    fam + ' in preload.js identical (Admin ' + countIn(adminPre, fam) + ' / Team ' + countIn(teamPre, fam) + ')');
}
// R40-EC lines identical as sets (same check as editor-core A9).
{
  const la = adminHtml.split('\n').filter((l) => l.indexOf('R40-EC') >= 0).map((l) => l.trim()).sort();
  const lb = teamHtml.split('\n').filter((l) => l.indexOf('R40-EC') >= 0).map((l) => l.trim()).sort();
  check('MK-EC-lines', JSON.stringify(la) === JSON.stringify(lb), 'R40-EC lines identical as sets (' + la.length + ' lines each)');
}

// ---- OV: No.1 overlay / No.2 Add Media / No.3 badge+layers / No.5 ----
// Anchor strings must be count-equal (>0) in both builds.
const OV_ANCHORS = [
  ['OV1-zcss', '#extraOverlay{z-index:3}'],
  ['OV1-handles', 'data-rx-handle'],
  ['OV1-corners', 'Top-left'],
  ['OV2-circle-btn', '◯ Circle'],
  ['OV2-square-btn', '1:1 Square'],
  ['OV3-badge', '✓ Added'],
  ['OV3-helper', 'function extraMediaAddedBadge(it)'],
  ['OV5-lock', 'data-extra-lock'],
  ['OV5-hide', 'data-extra-hide'],
  ['OV4-engine', 'function addExtraMediaFiles(files,isReaction)'],
  ['OV4-mainfn', 'function setExtraAsMain(i)'],
  ['OV4-insertfn', 'function insertExtraClip(i)'],
];
for (const [id, pat] of OV_ANCHORS) {
  const a = countIn(adminHtml, pat), t = countIn(teamHtml, pat);
  check(id, a === t && a > 0, "'" + pat + "' count identical (Admin " + a + ' / Team ' + t + ')');
}
check('OV4-noreaction', countIn(teamHtml, 'id="spAddReactionBtn"') === 0 && countIn(teamHtml, 'id="spAddReactionFile"') === 0,
  'Team: Reaction button/file input gone (only R40-OV4 removal comments mention them)');
check('OV4-noreaction-admin', countIn(adminHtml, 'id="spAddReactionBtn"') === 0 && countIn(adminHtml, 'id="spAddReactionFile"') === 0,
  'Admin: Reaction button/file input gone too');
check('OV4-addmedia', countIn(teamHtml, 'id="spAddMediaBtn"') === 1 && countIn(adminHtml, 'id="spAddMediaBtn"') === 1,
  'Add Media button exactly once in each build');

// ---- EC: No.4 clip ops + Ctrl+R speed + pitch / No.5 flip+split / No.6 smoothness ----
const EC_ANCHORS = [
  ['EC-speed-preset', 'data-clipspeed="0.95"'],
  ['EC-pitch', 'preservesPitch'],
  ['EC-flip', 'scaleX(-1)'],
  ['EC-split', 'splitClip'],
  ['EC-scheduler', 'scheduleTimelineBuild'],
];
for (const [id, pat] of EC_ANCHORS) {
  const a = countIn(adminHtml, pat), t = countIn(teamHtml, pat);
  check(id, a === t && a > 0, "'" + pat + "' count identical (Admin " + a + ' / Team ' + t + ')');
}

// ---- LAY: No.7/No.10 WapCut layout + manual ops ----
check('LAY-secMotion', countIn(teamHtml, 'id="secMotion"') === 1 && countIn(adminHtml, 'id="secMotion"') === 1,
  'secMotion section exactly once in each build');
check('LAY-secVideo', countIn(teamHtml, 'id="secVideo"') === 1 && countIn(adminHtml, 'id="secVideo"') === 1,
  'secVideo section exactly once in each build');

// ---- GRID/CAP: No.8 presets 23-31 / No.14 Aa grid + small/caps / No.11-13 grids ----
{
  const capRe = /CAP_PRESETS\s*=\s*(\[.*?\n\]);/s;
  const am = adminHtml.match(capRe), tm = teamHtml.match(capRe);
  check('CAP-src', !!am && !!tm && am[1] === tm[1], 'CAP_PRESETS source byte-identical Admin vs Team');
  if (am && tm) {
    const names = (s) => [...s.matchAll(/name\s*:\s*['"]([^'"]+)/g)].map((x) => x[1]);
    const an = names(am[1]), tn = names(tm[1]);
    check('CAP-count', an.length === 31 && tn.length === 31, '31 caption presets in each build (got Admin ' + an.length + ' / Team ' + tn.length + ')');
    const exp23_31 = ['Purple Tag Box', 'Pink Neon Bold', 'Cyan Minimal', 'Yellow Keyword', 'Golden Bloom', 'Gold Neon Halo', 'Green Pop Keyword', 'Red Lead Accent', 'Yellow Lead Modern'];
    check('CAP-23-31', JSON.stringify(an.slice(22)) === JSON.stringify(exp23_31) && JSON.stringify(tn.slice(22)) === JSON.stringify(exp23_31),
      'presets 23-31 identical: ' + an.slice(22).join(' | '));
  }
  check('CAP-chunks-hash', md5(bm(adminHtml, adminHtml.indexOf('function buildCapChunks'))) === md5(bm(teamHtml, teamHtml.indexOf('function buildCapChunks'))),
    'buildCapChunks md5 identical Admin vs Team (current hash 2fbf0696…, NOT the stale M26 hash — see header note)');
}
const GRID_ANCHORS = [
  ['GRID-applyall', 'Apply to All Scenes'], // R51-D 2026-11-30: old 'Apply to all images' button folded into the fixed Apply row
  ['GRID-smallcaps', 'small-caps'],
  ['GRID-purpletag', '#6C2BD9'],
];
for (const [id, pat] of GRID_ANCHORS) {
  const a = countIn(adminHtml, pat), t = countIn(teamHtml, pat);
  check(id, a === t && a > 0, "'" + pat + "' count identical (Admin " + a + ' / Team ' + t + ')');
}

// ---- STK: No.9 stock search panels + key rows ----
check('STK-main-markers', countIn(adminMain, 'R40-STK') === countIn(teamMain, 'R40-STK') && countIn(adminMain, 'R40-STK') > 0,
  'R40-STK in main.js identical (Admin ' + countIn(adminMain, 'R40-STK') + ' / Team ' + countIn(teamMain, 'R40-STK') + ')');
check('STK-pre-marker', countIn(adminPre, 'R40-STK') === countIn(teamPre, 'R40-STK') && countIn(adminPre, 'R40-STK') > 0,
  'R40-STK in preload.js identical (Admin ' + countIn(adminPre, 'R40-STK') + ' / Team ' + countIn(teamPre, 'R40-STK') + ')');
check('STK-nokey', teamHtml.includes('No stock key saved') && adminHtml.includes('No stock key saved'),
  'stock no-key note "No stock key saved" present in both builds');
check('STK-keyrows', countIn(teamHtml, 'id="pixabayKeyInput"') === 1 && countIn(teamHtml, 'id="pexelsKeyInput"') === 1,
  'Team Settings: exactly 1 Pixabay key row + 1 Pexels key row');

// ---- MUS/SFX: No.15/16 panels + bundled tracks ----
const MUS_ANCHORS = [
  ['MUS-panel', 'R40-MUS1'],
  ['MUS-sfx', 'R40-MUS14'],
];
for (const [id, pat] of MUS_ANCHORS) {
  const a = countIn(adminHtml, pat), t = countIn(teamHtml, pat);
  check(id, a === t && a > 0, "'" + pat + "' count identical (Admin " + a + ' / Team ' + t + ')');
}
function listDir(d) { return fs.existsSync(d) ? fs.readdirSync(d).sort() : null; }
for (const sub of ['music', 'sfx', 'bg-remove']) {
  const a = listDir(path.join(ADMIN, 'assets', sub));
  const t = listDir(path.join(TEAM, 'assets', sub));
  check('ASSET-' + sub, !!a && !!t && JSON.stringify(a) === JSON.stringify(t),
    'assets/' + sub + ' file list identical in team/ (' + (t ? t.length + ' files: ' + t.join(', ') : 'MISSING') + ')');
}
check('ASSET-music-count', (listDir(path.join(TEAM, 'assets', 'music')) || []).length === 7, 'team assets/music has 7 bundled tracks');
check('ASSET-sfx-count', (listDir(path.join(TEAM, 'assets', 'sfx')) || []).length === 10, 'team assets/sfx has 10 bundled SFX');
check('ASSET-bgr-count', (listDir(path.join(TEAM, 'assets', 'bg-remove')) || []).length === 3, 'team assets/bg-remove has 3 files (ort.min.js + ort-wasm-simd.wasm + u2netp.onnx)');
for (const sub of ['music', 'sfx', 'bg-remove']) {
  const a = listDir(path.join(ADMIN, 'assets', sub)) || [];
  let same = true;
  for (const f of a) {
    if (!fs.existsSync(path.join(TEAM, 'assets', sub, f))) { same = false; break; }
    if (md5(fs.readFileSync(path.join(ADMIN, 'assets', sub, f))) !== md5(fs.readFileSync(path.join(TEAM, 'assets', sub, f)))) { same = false; break; }
  }
  check('ASSET-' + sub + '-bytes', same, 'assets/' + sub + ' files byte-identical admin vs team');
}

// ---- BGR: No.17 BG remove ----
check('BGR-btn', countIn(teamHtml, 'spBgRemoveBtn') === countIn(adminHtml, 'spBgRemoveBtn') && countIn(teamHtml, 'spBgRemoveBtn') > 0,
  'spBgRemoveBtn count identical (Admin ' + countIn(adminHtml, 'spBgRemoveBtn') + ' / Team ' + countIn(teamHtml, 'spBgRemoveBtn') + ')');
check('BGR-restore', countIn(teamHtml, 'data-extra-bgrestore') === countIn(adminHtml, 'data-extra-bgrestore') && countIn(teamHtml, 'data-extra-bgrestore') > 0,
  'data-extra-bgrestore count identical both builds');

// ---- ADM: Admin-only must NOT leak into Team ----
const ADMIN_ONLY = [
  'teamApprovalsSection', 'teamApprovalsList', 'teamApprovalsRefresh',
  'teamAdminKeyInput', 'teamAdminKeySave', 'teamApprovalsImport',
  'teamApprovalsPinRow', 'hdrUsage', 'apexUsageBox', 'apexCentralUsageBox',
  'admUsageRefresh', 'btnCentralUsageRefresh', 'teamApprovalsStatus',
];
for (const mid of ADMIN_ONLY) {
  check('ADM-no-' + mid, countIn(teamHtml, mid) === 0 && countIn(adminHtml, mid) > 0,
    mid + ' absent in Team (present in Admin x' + countIn(adminHtml, mid) + ')');
}
check('ADM-no-workerkey-text', countIn(teamHtml, 'Worker Admin Key') === 0, '"Worker Admin Key" text absent in Team');
check('ADM-no-approvals-heading', countIn(teamHtml, 'Team Approvals') === 0, '"Team Approvals" heading absent in Team');
check('ADM-no-startpoll', countIn(teamHtml, 'startPoll') === 0, 'Team has no startPoll (Admin-only auto-poll)');
check('ADM-no-latestversion-section', countIn(teamHtml, 'apexLatestVersionBox') >= 1 && countIn(adminHtml, 'apexLatestVersionBox') === 0,
  'Latest Version section is Team-only (apexLatestVersionBox: Team ' + countIn(teamHtml, 'apexLatestVersionBox') + ' (div + getElementById) / Admin 0 — Admin\'s single "Latest Version" hit is only the shared Download button label)');

// ---- TM: Team-specific — login flow + Settings keys ----
check('TM-auth-exists', fs.existsSync(path.join(TEAM, 'team-auth.js')), 'team/team-auth.js exists');
check('TM-auth-identical', md5(read(path.join(TEAM, 'team-auth.js'))) === md5(read(path.join(ADMIN, 'team-auth.js'))),
  'team-auth.js byte-identical admin vs team (md5 ' + md5(read(path.join(TEAM, 'team-auth.js'))) + ')');
check('TM-login-ipc', teamMain.includes('team-login') && teamMain.includes('team-signup') && teamPre.includes('team-login') && teamPre.includes('team-signup'),
  'team login/signup IPC present in team main.js + preload.js');
check('TM-gemini-one', countIn(teamHtml, 'id="geminiKeyInput"') === 1, 'Team Settings: exactly 1 Gemini key row (id="geminiKeyInput" x1)');
check('TM-gemini-no234', countIn(teamHtml, 'geminiKeyInput2') === 0 && countIn(teamHtml, 'geminiKeyInput3') === 0 && countIn(teamHtml, 'geminiKeyInput4') === 0 &&
  countIn(teamHtml, 'geminiKey2') === 0 && countIn(teamHtml, 'geminiKey3') === 0,
  'Team Settings: no leftover Gemini rows 2-4 (incl. hidden — no geminiKeyInput2/3/4, no geminiKey2/3)');
check('TM-gemini-label', teamHtml.includes('Gemini Backup Key (1)'), 'Team Settings Gemini heading says "(1)"');
check('TM-usage-comment', teamHtml.includes('no usage/telemetry UI anywhere'),
  'Team carries the no-usage-UI comment (sole "Usage" hit is that comment, not a panel)');

// ---- G10: locked regions at authorized hashes in the Team build ----
const KNOWN = {
  buildWindows: 'ab860c498e0d50fd49c7e0dbeb7759fa', // R45 FINAL re-pin (test-only): V6 3-style 3-7s split rule; V5 b7c288d0… R44 Ink-only superseded
  'HOLD-loop': '33bdced6b23ff8c6e15364e86cf445cf',
  extendLastWindowToAudio: '1aa6189893f9d40c2e02d045496c7973',
  placeImageFile: 'b67663f9c55a061b5b36643868050ab7',
  createCapCutDraft: 'e8774a8850d57973920cd23e5d0ab64b',
  'preflight(capcutVerifySceneTiming)': '50b0eac6a74be57f131091ec15923528',
};
{
  const rt = g10regions(TEAM);
  for (const k of Object.keys(KNOWN)) {
    check('G10-team-' + k, rt[k] === KNOWN[k], 'team ' + k + ' == authorized ' + KNOWN[k].slice(0, 8) + '… (got ' + (rt[k] || 'MISSING').slice(0, 8) + '…)');
  }
  const ra = g10regions(ADMIN);
  for (const k of Object.keys(KNOWN)) {
    check('G10-admin-' + k, ra[k] === KNOWN[k], 'admin ' + k + ' == authorized ' + KNOWN[k].slice(0, 8) + '…');
  }
}

console.log('\n===== team-parity/test.js (Round 40): ' + PASS + ' PASS, ' + FAIL + ' FAIL =====');
if (FAIL) { console.log('FAILED: ' + fails.join(', ')); process.exit(1); }
