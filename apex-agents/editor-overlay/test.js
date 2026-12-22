#!/usr/bin/env node
/* EDITOR OVERLAY — Round 40 worker test (No.1 overlay on top + resize/corner/shape,
   No.2 Media panel = ONLY Add Media, No.3 Added badge + layers).
   ROOT CAUSE (No.1): in the playerBox DOM, #sceneVid came AFTER #extraOverlay,
   so an outside-uploaded (brand) video painted OVER the overlay in preview —
   the overlay was invisible on outside media even though Fast Render export
   (drawRenderFrame draws base first, overlay after) and the CapCut draft
   (reaction video track in main.js) already had it on top.
   FIX: #extraOverlay moved AFTER #sceneVid in the DOM + z-index 3 (CSS + inline),
   4 corner resize handles (drag to resize 20–100%), corner preset buttons,
   shape buttons apply instantly via extraRectFor + applyExtraMedia.
   No.2: spAddReactionBtn/spAddReactionFile REMOVED from the Media panel (both
   builds); upload via Add Media now sets _needsChoice and the panel shows a
   chooser — Overlay (video becomes a reaction-style overlay; P16: arrives FULL/Box,
   Circle picked manually — the R40 circle default is superseded) /
   Main video (setExtraAsMain replaces the current scene's media) /
   Cut in timeline (insertExtraClip). addExtraMediaFiles(files,true) engine kept.
   No.3: extraMediaAddedBadge() renders '✓ Added' ONLY on media in S.extraMedia
   with a real time span; per-layer show/hide (it.hidden, skipped in preview
   pick, export frame, CapCut args and both render audio mixes; dimmed on the
   V2 lane); lock + up/down ordering already existed and are pinned here.
   G10 LOCK: buildWindows / HOLD / extendLastWindowToAudio / placeImageFile /
   createCapCutDraft / capcutVerifySceneTiming must be byte-identical to the
   known hashes (same naive brace-match as apex-agents/g10-verify.py).
   Usage: node test.js [adminDir] [teamDir]  (defaults: live build dirs)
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

// Brace-matched function extraction — same string/regex-aware scanner as
// team-poll/test.js (a bare brace counter breaks on braces in strings).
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
// G10 naive brace-match (exactly apex-agents/g10-verify.py bm).
function bm(s, start) {
  const i = s.indexOf('{', start); let depth = 0;
  for (let j = i; j < s.length; j++) {
    if (s[j] === '{') depth++;
    else if (s[j] === '}') { depth--; if (depth === 0) return s.slice(start, j + 1); }
  }
  throw new Error('unbalanced braces');
}

const adminHtml = fs.readFileSync(path.join(ADMIN, 'index.html'), 'utf8');
const teamHtml = fs.readFileSync(path.join(TEAM, 'index.html'), 'utf8');
const adminMain = fs.readFileSync(path.join(ADMIN, 'main.js'), 'utf8');
const teamMain = fs.readFileSync(path.join(TEAM, 'main.js'), 'utf8');
for (const [label, html] of [['Admin', adminHtml], ['Team', teamHtml]]) {
  // ---- OV1: overlay ON TOP of outside-uploaded media (preview) ----
  check('OV1-' + label + '-dom', html.indexOf('id="sceneVid"') >= 0 &&
    html.indexOf('id="extraOverlay"') > html.indexOf('id="sceneVid"'),
    label + ': #extraOverlay comes AFTER #sceneVid in the playerBox DOM');
  check('OV1-' + label + '-zcss', html.includes('#extraOverlay{z-index:3}'),
    label + ': #extraOverlay{z-index:3} CSS rule present');
  check('OV1-' + label + '-zinline', html.includes('id="extraOverlay" style="position:absolute;inset:0;pointer-events:none;overflow:hidden;display:none;z-index:3"'),
    label + ': extraOverlay inline style carries z-index:3');
  check('OV1-' + label + '-apply', html.includes("ov.style.display='block'") && html.includes('R40-OV1'),
    label + ': applyExtraMedia shows the overlay + R40-OV1 marker present');
  // resize handles
  check('OV1-' + label + '-handles', html.includes('.rx-handle') && html.includes('data-rx-handle') &&
    html.includes("drag={resize:true"),
    label + ': 4 corner resize handles (CSS + data-rx-handle + resize drag) present');
  check('OV1-' + label + '-resizeclamp', html.includes('Math.max(20,Math.min(100,') && html.includes('Math.round(_ns/5)*5'),
    label + ': resize clamps 20–100% and snaps to 5%');
  // corner presets
  check('OV1-' + label + '-corners', ['Top-left', 'Top-right', 'Bottom-left', 'Bottom-right'].every((t) => html.includes(t)) &&
    html.includes("data-extra-corner"),
    label + ': 4 corner preset buttons present');
  check('OV1-' + label + '-cornerxy', html.includes("cp2[1]==='tl'||cp2[1]==='bl')?10:90") &&
    html.includes("cp2[1]==='tl'||cp2[1]==='tr')?12:88"),
    label + ': corner presets map tl/tr/bl/br to 10/90% x, 12/88% y');
  // export: overlay drawn AFTER the base frame in drawRenderFrame
  const baseDraw = html.indexOf('ctx.drawImage(_src,dx,dy,dw,dh)'); // R51 2026-11-30: base-frame var renamed im->_src before R51 (identical pre-R51 backup)
  const ovDraw = html.indexOf('/* Add Media V2 overlay');
  check('OV1-' + label + '-export', baseDraw >= 0 && ovDraw > baseDraw,
    label + ': Fast Render draws the overlay AFTER the base frame');
  check('OV1-' + label + '-exportshape', html.includes("if(_sh==='circle'){ctx.beginPath();ctx.arc("),
    label + ': export clips a circle overlay');
  // CapCut draft: reaction video track (main.js, locked — read-only check)
  check('OV1-' + label + '-capcut', adminMain.includes("tracks.push({ id: reactionTrackId") &&
    adminMain.includes('reactionSegs.length') &&
    html.includes("shape:(x.shape||'box')") && html.includes('reactions:reactions'),
    label + ': overlay video reaches the CapCut draft as a reaction track (shape/x/y/size carried)');
  // ---- OV2: shape applies instantly ----
  check('OV2-' + label + '-buttons', ['◯ Circle', '▢ Box', '▣ Frame', '1:1 Square'].every((t) => html.includes(t)),
    label + ': Circle / Box / Frame / 1:1 Square shape buttons present');
  check('OV2-' + label + '-instant', html.includes("data-extra-shape") &&
    html.slice(html.indexOf("var sh=ev.target.closest('[data-extra-shape]')"), html.indexOf("var sh=ev.target.closest('[data-extra-shape]')") + 600).includes('applyExtraMedia(ED._tAbs)'),
    label + ': shape pick calls applyExtraMedia() at once (no rebuild)');
  check('OV2-' + label + '-circlecss', html.includes("sh==='circle'?'border-radius:50%;'"),
    label + ': preview paints circle as border-radius:50%');
  // ---- OV4: Media panel = ONLY Add Media ----
  check('OV4-' + label + '-noreaction', countIn(html, 'id="spAddReactionBtn"') === 0 && countIn(html, 'id="spAddReactionFile"') === 0,
    label + ': separate Add Reaction Video button + input GONE (0 elements; one R40-OV4 comment still names them)');
  check('OV4-' + label + '-addmedia', countIn(html, 'id="spAddMediaBtn"') === 1,
    label + ': exactly one Add Media button');
  check('OV4-' + label + '-enginekept', html.includes('function addExtraMediaFiles(files,isReaction)'),
    label + ': reaction engine addExtraMediaFiles(files,isReaction) kept, not deleted');
  check('OV4-' + label + '-chooser', html.includes('data-extra-choice') && html.includes('_needsChoice') &&
    html.includes('Where should it go?') && html.includes("data-extra-choice=\"'+i+'|overlay") &&
    html.includes("data-extra-choice=\"'+i+'|main") && html.includes("data-extra-choice=\"'+i+'|insert"),
    label + ': Add Media chooser offers Overlay / Main video / Cut in timeline');
  check('OV4-' + label + '-mainfn', html.includes('function setExtraAsMain(i)') && html.includes('function insertExtraClip(i)'),
    label + ': chooser destinations wired (setExtraAsMain + insertExtraClip)');
  // P16 (2026-11-29, user order — SUPERSEDES the R40 circle default): the chooser
  // Overlay choice sets role='reaction' but does NOT force shape='circle' any more —
  // the overlay arrives FULL (Box); the user picks Circle / Box / Frame manually.
  // Old check (itC2.role='reaction';itC2.shape='circle') is stale — deleted, not skipped.
  check('OV4-' + label + '-chooserfull', html.includes("itC2.role='reaction'") &&
    html.includes('P16: shape NOT forced') && !html.includes("itC2.shape='circle'"),
    label + ': chooser Overlay sets role reaction, shape NOT forced to circle (P16: arrives full/Box, Circle picked manually)');
  // ---- OV3: Added badge ----
  check('OV3-' + label + '-helper', html.includes('function extraMediaAddedBadge(it)') && html.includes('✓ Added'),
    label + ': extraMediaAddedBadge() renders the ✓ Added badge');
  check('OV3-' + label + '-used', html.includes('extraMediaAddedBadge(it)'),
    label + ': badge is rendered in the media-bin list rows');
  // ---- OV5: layers — lock / show-hide / order ----
  check('OV5-' + label + '-lock', html.includes('data-extra-lock') && html.includes('itL.locked=!itL.locked'),
    label + ': per-layer lock button + toggle present');
  check('OV5-' + label + '-hide', html.includes('data-extra-hide') && html.includes('itH.hidden=!itH.hidden') &&
    html.includes('Layer hidden — preview, export and CapCut skip it'),
    label + ': per-layer show/hide button + toggle present');
  check('OV5-' + label + '-order', html.includes("data-extra-layer=\"'+i+'|up") && html.includes("data-extra-layer=\"'+i+'|down") &&
    html.includes('Layer moved up'),
    label + ': layer up/down ordering buttons present');
  check('OV5-' + label + '-hideskip', html.includes("if(!c.hidden&&c.mode==='overlay'") &&
    html.includes("if(!_it||_it.hidden||_it.mode!=='overlay'") &&
    html.includes("x&&!x.hidden&&x.kind==='video'&&x.mode==='overlay'"),
    label + ': hidden layers skipped in preview pick, export frame and CapCut/render filters');
  check('OV5-' + label + '-dim', html.includes("it.hidden?';opacity:.45'"),
    label + ': hidden layers dimmed on the V2 timeline lane');
  // ---- markers ----
  for (const m of ['R40-OV1', 'R40-OV2', 'R40-OV3', 'R40-OV4', 'R40-OV5'])
    check('MK-' + label + '-' + m, html.includes(m), label + ': marker ' + m + ' present');
}

// ---- G10 lock (both builds, official hashes) ----
const KNOWN = {
  buildWindows: 'a53569514a249df1cccf7a5400960916', // R56 2026-12-08 re-pin (test-only, W9): R56 authorized Ember 8–12s bounds line; V8 ab860c49… was R51; V6 a53d88b1… was R45
  'HOLD-loop': '33bdced6b23ff8c6e15364e86cf445cf',
  extendLastWindowToAudio: '1aa6189893f9d40c2e02d045496c7973',
  placeImageFile: 'b67663f9c55a061b5b36643868050ab7',
  createCapCutDraft: 'e8774a8850d57973920cd23e5d0ab64b',
  'preflight(capcutVerifySceneTiming)': '50b0eac6a74be57f131091ec15923528',
};
function g10Regions(html, main) {
  const out = {};
  out.buildWindows = md5(bm(html, html.indexOf('function buildWindows')));
  const i = html.indexOf('/* FIX 2026-11-26 (WAPCut-style HOLD — editor showed');
  const k = html.indexOf('  for(var _hi=0;_hi<wins.length;_hi++){', i);
  const ret = html.indexOf('  return wins;', i);
  out['HOLD-loop'] = md5(html.slice(k, ret));
  out.extendLastWindowToAudio = md5(bm(html, html.indexOf('function extendLastWindowToAudio')));
  out.placeImageFile = md5(bm(html, html.indexOf('function placeImageFile')));
  out.createCapCutDraft = md5(bm(main, main.indexOf('function createCapCutDraft')));
  out['preflight(capcutVerifySceneTiming)'] = md5(bm(main, main.indexOf('function capcutVerifySceneTiming')));
  return out;
}
for (const [label, html, main] of [['Admin', adminHtml, adminMain], ['Team', teamHtml, teamMain]]) {
  const r = g10Regions(html, main);
  for (const k of Object.keys(KNOWN))
    check('G10-' + label + '-' + k, r[k] === KNOWN[k], label + ': ' + k + ' == known hash ' + KNOWN[k].slice(0, 8) + '…');
  check('G10-' + label + '-nomainmarker', countIn(main, 'R40-OV') === 0, label + ': main.js untouched by R40 (0 markers)');
}
check('G2-markers', countIn(adminHtml, 'R40-OV') === countIn(teamHtml, 'R40-OV'),
  'Admin and Team carry the same R40 marker count (' + countIn(adminHtml, 'R40-OV') + ')');

// ---- vm: real overlay functions from the Admin source ----
const fns = ['extraShapeOf', 'sceneIdxAt', 'extraRectFor', 'setExtraPosFor', 'activeExtraItem',
  'extraVolOf', 'extraMediaAddedBadge', 'extraMediaList', 'extraMediaListHtml',
  'extraThumbHtml', 'extraCaptureThumb', 'extraCropLabel', /* R41-P6: extraMediaListHtml renders rows via these; without them the vm crashes */
  'imgForPrompt', 'reindexImages', 'setExtraAsMain'];
const src = fns.map((n) => extractFn(adminHtml, n)).join('\n');
for (const n of fns) check('VM-extract-' + n, src.includes('function ' + n), 'extracted real ' + n + ' from Admin index.html');

const S = {
  extraMedia: [], windows: [{ start: 0, end: 10 }, { start: 10, end: 20 }],
  images: [], tracks: { v2: { eye: true, lock: false }, v1: { mute: false } },
};
const ED = { idx: 0, _tAbs: 5 };
const toasts = [];
const sandbox = {
  S, ED,
  console,
  setTimeout: function () { return 0; }, /* R41-P6: extraCaptureThumb schedules a 5s busy-reset; never fires in the vm */
  document: { createElement: () => ({ style: {} }), getElementById: () => null },
  openPanel: 'media',
  syncExtraMedia: () => {},
  toast: (t) => toasts.push(t),
  edPush: () => {},
  buildMultiTrack: () => {},
  refreshPanel: () => {},
  showScene: () => {},
  esc: (s) => String(s),
  fmt: (t) => String(t),
};
sandbox.window = sandbox;
vm.createContext(sandbox);
vm.runInContext(src, sandbox);
const R = vm.runInContext(`({
  rectFor: extraRectFor,
  shapeOf: extraShapeOf,
  setPos: setExtraPosFor,
  active: activeExtraItem,
  badge: extraMediaAddedBadge,
  listHtml: extraMediaListHtml,
  setMain: setExtraAsMain
})`, sandbox);

function mkItem(o) {
  return Object.assign({ id: 'ex1', name: 'react.mp4', kind: 'video', url: 'blob:x', mode: 'overlay',
    start: 0, end: 8, pos: 'center', size: 50, opacity: 1, y: 50, natW: 1280, natH: 720,
    role: 'extra', shape: 'box', x: null, scenePos: {}, volume: 1, srcOffset: 0, locked: false }, o || {});
}
// OV1 vm: resize changes the rect
const r50 = R.rectFor(mkItem({ size: 50 }), 0, 800, 450);
const r80 = R.rectFor(mkItem({ size: 80 }), 0, 800, 450);
check('VM-OV1-resize', r80.w > r50.w && r80.w === 640, 'size 50 → w ' + r50.w + ', size 80 → w ' + r80.w + ' (rect follows size)');
// OV1 vm: corner preset clamps + saves per-scene
const itC = mkItem({});
R.setPos(itC, 0, 200, -20);
check('VM-OV1-corner', itC.scenePos[0].x === 95 && itC.scenePos[0].y === 5 && itC.x === 95 && itC.y === 5,
  'setExtraPosFor(200,-20) clamps to x=95,y=5 and saves scenePos + default');
R.setPos(itC, 0, 10, 12);
check('VM-OV1-corner-tl', itC.scenePos[0].x === 10 && itC.scenePos[0].y === 12,
  'top-left corner preset lands at x=10,y=12');
// OV2 vm: circle/square force 1:1, box does not
const rCirc = R.rectFor(mkItem({ shape: 'circle', size: 50 }), 0, 800, 450);
const rSq = R.rectFor(mkItem({ shape: 'square', size: 50 }), 0, 800, 450);
const rBox = R.rectFor(mkItem({ shape: 'box', size: 50 }), 0, 800, 450);
check('VM-OV2-circle', rCirc.w === rCirc.h, 'circle rect is square (' + rCirc.w + 'x' + rCirc.h + ')');
check('VM-OV2-square', rSq.w === rSq.h, 'square/1:1 rect is square (' + rSq.w + 'x' + rSq.h + ')');
check('VM-OV2-box', rBox.w !== rBox.h && rBox.w === 400 && rBox.h === 225, 'box keeps 16:9 (' + rBox.w + 'x' + rBox.h + ')');
check('VM-OV2-shapeof', R.shapeOf({ shape: 'circle' }) === 'circle' && R.shapeOf({ shape: 'weird' }) === 'box',
  'extraShapeOf: known shapes pass through, unknown falls back to box');
// OV3 vm: badge only on timeline-placed media
const placed = mkItem({ start: 0, end: 8 });
S.extraMedia = [placed];
check('VM-OV3-badge-on', R.badge(placed).includes('✓ Added'), 'placed item gets the ✓ Added badge');
const ghost = mkItem({ id: 'ex-ghost', name: 'not-added.mp4' });
check('VM-OV3-badge-off', R.badge(ghost) === '', 'media NOT in S.extraMedia gets NO badge');
const html1 = R.listHtml();
check('VM-OV3-list-on', html1.includes('✓ Added') && html1.includes('Where should it go?') === false,
  'list with a placed item shows the badge (chooser only while _needsChoice)');
S.extraMedia = [];
check('VM-OV3-list-off', !R.listHtml().includes('✓ Added'), 'after removal the list shows NO badge');
const needy = mkItem({ _needsChoice: true });
S.extraMedia = [needy];
const html2 = R.listHtml();
check('VM-OV3-chooser', html2.includes('Where should it go?') && html2.includes('data-extra-choice="0|overlay') &&
  html2.includes('data-extra-choice="0|main') && html2.includes('data-extra-choice="0|insert'),
  'new Add Media upload shows the Overlay / Main video / Cut in timeline chooser');
// OV5 vm: hidden layers skipped; order governs the preview pick
const vis = mkItem({ id: 'ex-vis', name: 'vis.mp4', start: 0, end: 8 });
const hid = mkItem({ id: 'ex-hid', name: 'hid.mp4', start: 0, end: 8, hidden: true });
S.extraMedia = [hid, vis];
check('VM-OV5-hideskip', R.active(5) && R.active(5).it === vis, 'hidden first layer is skipped — next visible layer is the active one');
S.extraMedia = [vis, hid];
check('VM-OV5-order', R.active(5) && R.active(5).it === vis, 'list order governs the preview pick (first visible wins)');
S.extraMedia = [hid];
check('VM-OV5-allhidden', R.active(5) === null, 'all layers hidden → no active overlay (preview hides it)');
// OV4 vm: setExtraAsMain replaces the current scene's media
S.images = [{ url: 'blob:base', promptIdx: 0, status: 'done', kind: 'video', videoOffset: 0, name: 'outside.mp4' }];
S.extraMedia = [mkItem({ name: 'clip.mp4', url: 'blob:clip' })];
ED.idx = 0;
R.setMain(0);
check('VM-OV4-main', S.images[0].url === 'blob:clip' && S.images[0].kind === 'video' && S.extraMedia.length === 0,
  'Main video: scene 1 media replaced by the uploaded clip, overlay item removed from V2');
check('VM-OV4-main-toast', toasts.some((t) => t.includes('Main video')), 'Main video choice toasts confirmation');

console.log('\n' + PASS + ' PASS, ' + FAIL + ' FAIL' + (fails.length ? ' — failed: ' + fails.join(', ') : ''));
process.exit(FAIL ? 1 : 0);
