// APEX QA — Transition Apply All functional tests (Mr Video Agent)
// User order 2026-11-27 23:28 PST: "jab koi ek transition select kare to
// Apply All par set hona chahiye ek saath" — picking a transition applies it
// to ALL scenes at once. Real code (index.html se extract karke vm me chalaya)
// R51-D (user order 2026-11-30 13:36): pick is now SELECTION ONLY — one tap on
// Apply to All Scenes / This Scene Only (fixed row, bottom of the list) applies
// it. Scope stays where put (no auto-revert). T3–T7/T11/T15/T16/T18/T19 rewritten.
// — marker grep nahi, behaviour test hai. Panels test.js pattern.
// Round 36 (Worker 3, 2026-11-28): patch-r36.py is applied to TEMP copies of
// the live source inside this test (live files untouched) — T14 detanim
// apply-all, T15 Dynamic Auto toast, T16 RANDOM warning, T17 M22 auto-apply.
// Usage: node test.js [base-dir]  (default ~/workspace/your_files)
//   base-dir must contain apex-admin-build/ + apex-team-build/
// Exit 0 = ALL PASS, 1 = koi FAIL (NO-GO).
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const crypto = require('crypto');
const os = require('os');
const { execFileSync } = require('child_process');

const BASE = process.argv[2] || '/home/hatch/workspace/your_files';
const BUILDS = { admin: path.join(BASE, 'apex-admin-build'), team: path.join(BASE, 'apex-team-build') };
// ---- Round 36: apply patch-r36.py to TEMP copies (live source untouched by
// the test) — the test validates the patch itself, not pre-patched files. ----
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'trans-r36-'));
for (const [bname, dir] of Object.entries(BUILDS)) {
  const td = path.join(TMP, path.basename(dir));
  fs.mkdirSync(td, { recursive: true });
  fs.copyFileSync(path.join(dir, 'index.html'), path.join(td, 'index.html'));
  fs.copyFileSync(path.join(dir, 'main.js'), path.join(td, 'main.js'));
  BUILDS[bname] = td;
}
try {
  execFileSync('python3', [path.join(__dirname, 'patch-r36.py'),
    path.join(TMP, 'apex-admin-build', 'index.html'),
    path.join(TMP, 'apex-team-build', 'index.html')], { stdio: 'pipe' });
  console.log('patch-r36 applied to temp copies in ' + TMP);
} catch (e) {
  // Live source may ALREADY be patched (patch-r36.py ran on the builds):
  // then the anchors are gone but the new code is present — test as-is.
  const aHtml = fs.readFileSync(path.join(TMP, 'apex-admin-build', 'index.html'), 'utf8');
  if (aHtml.indexOf('setSceneTrans(p,ED.idx,_id)') >= 0 && aHtml.indexOf('a different transition on every scene') >= 0) {
    console.log('temp copies already contain the Round 36 patch (live source patched) — testing as-is');
  } else {
    console.log('FAIL PATCH — patch-r36.py failed on temp copies: ' + ((e.stdout || '') + (e.stderr || e.message)));
    process.exit(1);
  }
}
let PASS = 0, FAIL = 0;
const FAILS = [];
function ok(id, desc, cond, extra) {
  if (cond) { PASS++; console.log('PASS ' + id + ' — ' + desc); }
  else { FAIL++; FAILS.push(id); console.log('FAIL ' + id + ' — ' + desc + (extra ? ' :: ' + extra : '')); }
}
function countIn(hay, needle) {
  if (!hay || !needle) return 0; let n = 0, i = 0;
  for (;;) { const j = hay.indexOf(needle, i); if (j < 0) break; n++; i = j + needle.length; }
  return n;
}
// ---- balanced-brace extraction (panels/test.js pattern) ----
function braceEnd(src, i) {
  let d = 0, q = null, esc = false;
  for (; i < src.length; i++) {
    const c = src[i];
    if (q) {
      if (esc) esc = false;
      else if (c === '\\') esc = true;
      else if (c === q) q = null;
      continue;
    }
    if (c === "'" || c === '"' || c === '`') { q = c; continue; }
    if (c === '/') {
      const nx = src[i + 1];
      if (nx === '/') { while (i < src.length && src[i] !== '\n') i++; continue; }
      if (nx === '*') { i += 2; while (i < src.length && !(src[i] === '*' && src[i + 1] === '/')) i++; i++; continue; }
      let j = i - 1;
      while (j >= 0 && /\s/.test(src[j])) j--;
      const pc = j < 0 ? '' : src[j];
      let word = '';
      if (pc && /[a-zA-Z_$]/.test(pc)) { let k = j; while (k >= 0 && /[a-zA-Z0-9_$]/.test(src[k])) k--; word = src.slice(k + 1, j + 1); }
      const regexStart = !pc || '=(:,!&|?;{}[]+-*%^~<>'.indexOf(pc) >= 0 ||
        ['return', 'typeof', 'case', 'delete', 'void', 'in', 'of', 'new', 'else', 'do'].indexOf(word) >= 0;
      if (regexStart) {
        i++;
        let inClass = false;
        for (; i < src.length; i++) {
          const rc = src[i];
          if (rc === '\\') { i++; continue; }
          if (rc === '[') inClass = true;
          else if (rc === ']') inClass = false;
          else if (rc === '/' && !inClass) break;
          else if (rc === '\n') break;
        }
        while (i + 1 < src.length && /[a-z]/i.test(src[i + 1])) i++;
        continue;
      }
      continue;
    }
    if (c === '{' || c === '[') d++;
    else if (c === '}' || c === ']') { d--; if (d === 0) return i + 1; }
  }
  return -1;
}
function extractFn(src, name) {
  const m = src.indexOf('function ' + name + '(');
  if (m < 0) return null;
  const b = src.indexOf('{', m);
  const e = braceEnd(src, b);
  return e < 0 ? null : src.slice(m, e);
}
function extractHandlerFn(src, anchor) {
  const a = src.indexOf(anchor);
  if (a < 0) return null;
  const f = src.indexOf('function(){', a);
  if (f < 0) return null;
  const b = src.indexOf('{', f);
  const e = braceEnd(src, b);
  if (e < 0) return null;
  return src.slice(b + 1, e - 1);
}
function fnMd5(src, name, altFile) {
  let s = src;
  if (s.indexOf('function ' + name + '(') < 0 && altFile) s = altFile;
  const m = s.indexOf('function ' + name + '(');
  if (m < 0) return 'NOT-FOUND';
  const b = s.indexOf('{', m);
  const e = braceEnd(s, b);
  if (e < 0) return 'UNBALANCED';
  return crypto.createHash('md5').update(s.slice(m, e)).digest('hex');
}

// G10 baseline (freeze r35, refreshed 2026-11-28 — buildWindows ONLY changed by authorized Round 35 Timecode Mastery v2; other 4 values unchanged vs r34) — must not change
// R45 FINAL (2026-11-29, test-only): buildWindows hash re-pinned to authorized V6 a53d88b1… (3-style 3–7s split rule: ink+history+psych; V5 b7c288d0… was R44 Ink-only; v2.3 91011c28… behaviour unchanged for non-rule-3 styles).
// R48 (2026-11-30, test-only): buildWindows hash re-pinned to authorized V7 fc10e34a… (Round 47 timecode rule v3, MIN 3/MAX 5; V6 was R45). No other G10 value changes in R48.
// R49 (2026-11-30, test-only): buildWindows hash re-pinned to authorized V8 ab860c49… (Spanish split words on ALL styles + forced largest-gap split at each style's MAX + final rule table v3 = ink/psych/military/pixar/relationship, history -> v2.3 + precedence fix: no forced split inside rule3Split, force-cap lives in closeSent; V7 was R47). No other G10 value changes in R49.
// R56 (2026-12-07, test-only): buildWindows hash re-pinned to authorized a5356951… (Ember Ink rule: tcRuleEmber() + bounds MAXW/MINW/CLOSEW 12/8/8 for emberink, 8/5/5 otherwise; V8 was R49). Body diff vs V8 verified to be ONLY that bounds line + R56 comments (coordinator G10 NOTE; live md5 a53569514a249df1cccf7a5400960916, admin==team). No other G10 value changes in R56.
// Round 38-fix (M29+M30, 2026-11-28): createCapCutDraft changed by AUTHORIZED
// fix — brand-video base audio (has_audio/volume) + motion-only cover fallback
// + Fade Out honest unmapped note. New authorized hash e8774a88… (both builds).
const G10 = {
  admin: { buildWindows: 'a53569514a249df1cccf7a5400960916', placeImageFile: 'b67663f9c55a061b5b36643868050ab7', extendLastWindowToAudio: '1aa6189893f9d40c2e02d045496c7973', buildCapChunks: '2fbf06964df70d003a494a2872ed3144', createCapCutDraft: 'e8774a8850d57973920cd23e5d0ab64b' },
  team: { buildWindows: 'a53569514a249df1cccf7a5400960916', placeImageFile: 'b67663f9c55a061b5b36643868050ab7', extendLastWindowToAudio: '1aa6189893f9d40c2e02d045496c7973', buildCapChunks: '2fbf06964df70d003a494a2872ed3144', createCapCutDraft: 'e8774a8850d57973920cd23e5d0ab64b' },
};

function makeProject(over) {
  const p = Object.assign({
    transFx: 'slowfade', transDur: 0.4, transRandom: false, transition: 'none',
    sceneTrans: {}, transScope: 'all', capPreset: 'sentence', capFont: 'Poppins',
    capAlign: 'center', voiceVol: 1, musicVol: 0.25, atmoFx: 'none', fxIntensity: 75,
    atmoGenre: 'none', aspect: '16:9',
  }, over || {});
  return p;
}
function runHandler(ctx, body) {
  // body = click-handler statements; b/p/ED/S/key + stubs live in ctx
  vm.runInContext('(function(){' + body + '})()', ctx);
}
function makeCtx(p, edIdx, nWindows, btnAttrs, btnText) {
  const toasts = [];
  const ctx = {
    console: console, JSON: JSON, Math: Math,
    p: p, ED: { idx: edIdx }, S: { windows: new Array(nWindows).fill({}) },
    key: 'transitions', toasts: toasts,
    refreshPanel: function () {}, showScene: function () {},
    toast: function (m) { toasts.push(m); },
    b: { getAttribute: function (k) { return btnAttrs[k] || null; }, textContent: btnText || '', querySelector: function (sel) { return { textContent: btnText || '' }; } },
  };
  vm.createContext(ctx);
  return ctx;
}
// Round 36: Details-panel (wireDetails) handlers get their project via
// ensureProject(), not a closure `p` — same ctx plus that stub.
function makeDetCtx(p, edIdx, nWindows, btnAttrs, btnText) {
  const ctx = makeCtx(p, edIdx, nWindows, btnAttrs, btnText);
  ctx.ensureProject = function () { return p; };
  return ctx;
}

for (const [bname, dir] of Object.entries(BUILDS)) {
  const html = fs.readFileSync(path.join(dir, 'index.html'), 'utf8');
  const mainJs = fs.readFileSync(path.join(dir, 'main.js'), 'utf8');
  const tag = bname.toUpperCase();

  // ---- script compiles (all blocks) ----
  const blocks = [...html.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/g)];
  let compileOk = blocks.length > 0;
  blocks.forEach((m) => { try { new vm.Script(m[1]); } catch (e) { compileOk = false; } });
  ok(tag + '-T0', 'all script blocks compile (' + blocks.length + ' blocks)', compileOk);

  // ---- extract real functions ----
  const sceneTransOfSrc = extractFn(html, 'sceneTransOf');
  const setSceneTransSrc = extractFn(html, 'setSceneTrans');
  const fixProjSrc = extractFn(html, 'fixProj');
  const effTransSrc = extractFn(html, 'effectiveTransFx');
  ok(tag + '-T1a', 'sceneTransOf/setSceneTrans/fixProj/effectiveTransFx extractable',
    !!(sceneTransOfSrc && setSceneTransSrc && fixProjSrc && effTransSrc));

  // ---- T1: default scope is 'all' ----
  ok(tag + '-T1b', "project literal default transScope:'all'",
    countIn(html, "transScope:'all',fxScope:'scene'") === 1);
  ok(tag + '-T1c', "no leftover transScope:'scene' default",
    countIn(html, "transScope:'scene'") === 0);
  ok(tag + '-T1d', 'fixProj migrates scope (TRANS-APPLY-ALL marker)',
    countIn(html, 'TRANS-APPLY-ALL 2026-11-28') === 1);

  // ---- T2: fixProj behaviour (real fn, vm) ----
  const ctx2 = { console: console };
  vm.createContext(ctx2);
  vm.runInContext(fixProjSrc + '\n' + sceneTransOfSrc + '\n' + setSceneTransSrc + '\n' + effTransSrc, ctx2);
  const fresh = {};
  vm.runInContext('fixProj(__p)', Object.assign(ctx2, { __p: fresh }));
  ok(tag + '-T2a', 'fixProj: fresh project gets transScope all', fresh.transScope === 'all');
  ok(tag + '-T2b', 'fixProj: fresh project gets sceneTrans {}', fresh.sceneTrans && typeof fresh.sceneTrans === 'object');
  const saved = { transScope: 'scene', sceneTrans: { 2: 'wipe', 4: 'spin' }, transFx: 'slowfade' };
  vm.runInContext('fixProj(__p2)', Object.assign(ctx2, { __p2: saved }));
  ok(tag + '-T2c', "fixProj: saved 'scene' scope PERSISTS (R51-D FIX 2026-11-30 — no unconditional reset)",
    saved.transScope === 'scene');
  const bad = { transScope: 'bogus', sceneTrans: {}, transFx: 'cut' };
  vm.runInContext('fixProj(__p2b)', Object.assign(ctx2, { __p2b: bad }));
  ok(tag + '-T2e', "fixProj: invalid scope value migrates to 'all'", bad.transScope === 'all');
  ok(tag + '-T2d', 'fixProj: existing per-scene overrides NOT erased by migration',
    saved.sceneTrans && saved.sceneTrans[2] === 'wipe' && saved.sceneTrans[4] === 'spin');

  // ---- T3 (R51-D): data-tfx pick is SELECTION ONLY, then Apply All applies ----
  const tfxBody = extractHandlerFn(html, "sp.querySelectorAll('[data-tfx]')");
  const applyAllBody = extractHandlerFn(html, "var taa=$('spTransApplyAll')");
  const applySceneBody = extractHandlerFn(html, "var tas=$('spTransApplyScene')");
  ok(tag + '-T3a', 'data-tfx pick handler extractable', !!tfxBody);
  ok(tag + '-T3a2', 'Apply All handler extractable', !!applyAllBody);
  ok(tag + '-T3a3', 'This Scene Only handler extractable', !!applySceneBody);
  if (tfxBody && applyAllBody) {
    const p3 = makeProject({ transFx: 'slowfade', sceneTrans: { 0: 'wipe', 3: 'spin' }, transScope: 'all' });
    const ctx3 = makeCtx(p3, 1, 5, { 'data-tfx': 'zoomin' }, 'Zoom In');
    vm.runInContext(sceneTransOfSrc + '\n' + setSceneTransSrc, ctx3);
    runHandler(ctx3, tfxBody);
    ok(tag + '-T3b-pick', 'pick zoomin: selection only (transFx + overrides untouched, pick stored)',
      p3.transFx === 'slowfade' && Object.keys(p3.sceneTrans).length === 2 && ctx3.ED._transPick === 'zoomin' && /Picked Zoom In/.test(ctx3.toasts[0] || ''), ctx3.toasts[0]);
    vm.runInContext(effTransSrc, ctx3);
    runHandler(ctx3, applyAllBody);
    ok(tag + '-T3b', 'Apply All zoomin: transFx=zoomin', p3.transFx === 'zoomin');
    ok(tag + '-T3c', 'Apply All zoomin: old per-scene overrides cleared', Object.keys(p3.sceneTrans).length === 0);
    ok(tag + '-T3d', 'Apply All zoomin: toast names all 5 scenes',
      ctx3.toasts.length === 2 && /applied to all 5 scenes/.test(ctx3.toasts[1]), ctx3.toasts[1]);
    const allSame = [0, 1, 2, 3, 4].every((i) => vm.runInContext('sceneTransOf(p,' + i + ')', ctx3) === 'zoomin');
    ok(tag + '-T3e', 'Apply All zoomin: sceneTransOf = zoomin for every scene', allSame);
    const effAll2 = [0, 1, 2, 3, 4].every((i) => vm.runInContext('effectiveTransFx(p,' + i + ',true)', ctx3) === 'zoomin');
    ok(tag + '-T3f', 'Apply All zoomin: effectiveTransFx (Fast Render/CapCut path) = zoomin for every scene', effAll2);
  }

  // ---- T4 (R51-D): data-tfx pick + This Scene Only — scope STAYS scene (no auto-revert) ----
  if (tfxBody && applySceneBody) {
    const p4 = makeProject({ transFx: 'slowfade', sceneTrans: {}, transScope: 'scene' });
    const ctx4 = makeCtx(p4, 1, 5, { 'data-tfx': 'wipe' }, 'Wipe');
    vm.runInContext(sceneTransOfSrc + '\n' + setSceneTransSrc + '\n' + effTransSrc, ctx4);
    runHandler(ctx4, tfxBody);
    ok(tag + '-T4a-pick', 'pick wipe (scene): selection only, scope still scene',
      p4.transFx === 'slowfade' && Object.keys(p4.sceneTrans).length === 0 && p4.transScope === 'scene' && ctx4.ED._transPick === 'wipe');
    runHandler(ctx4, applySceneBody);
    ok(tag + '-T4a', 'This Scene Only: only sceneTrans[1]=wipe', p4.sceneTrans[1] === 'wipe' && Object.keys(p4.sceneTrans).length === 1);
    ok(tag + '-T4b', 'This Scene Only: global transFx untouched', p4.transFx === 'slowfade');
    ok(tag + '-T4c', 'This Scene Only: scope STAYS scene (R51-D, no auto-revert)', p4.transScope === 'scene');
    ok(tag + '-T4d', 'This Scene Only: toast says Scene 2 only',
      ctx4.toasts.length === 2 && /Scene 2 only/.test(ctx4.toasts[1]), ctx4.toasts[1]);
    ok(tag + '-T4e', 'This Scene Only: other scenes still use global',
      vm.runInContext('sceneTransOf(p,0)', ctx4) === 'slowfade' && vm.runInContext('sceneTransOf(p,1)', ctx4) === 'wipe');
    // T5 (R51-D): next pick + Apply All applies to all again and clears the override
    ctx4.b = { getAttribute: function (k) { return k === 'data-tfx' ? 'spin' : null; }, textContent: 'Spin', querySelector: function (sel) { return { textContent: 'Spin' }; } };
    runHandler(ctx4, tfxBody);
    runHandler(ctx4, applyAllBody);
    ok(tag + '-T5a', 'next pick + Apply All: transFx=spin', p4.transFx === 'spin');
    ok(tag + '-T5b', 'next pick + Apply All: earlier override cleared', Object.keys(p4.sceneTrans).length === 0);
    ok(tag + '-T5c', 'next pick + Apply All: toast applied to all 5',
      /applied to all 5 scenes/.test(ctx4.toasts[3] || ''), ctx4.toasts[3]);
  }

  // ---- T6 (R51-D): old Cut/Fade/Slide/Zoom options are picks now, same fixed Apply buttons ----
  const transBody = extractHandlerFn(html, "sp.querySelectorAll('[data-trans]')");
  ok(tag + '-T6a', 'data-trans click handler extractable', !!transBody);
  if (transBody && applyAllBody) {
    const p6 = makeProject({ transFx: 'slowfade', sceneTrans: { 0: 'wipe' }, transScope: 'all' });
    const ctx6 = makeCtx(p6, 2, 4, { 'data-trans': 'slide' }, 'SlideSlide in from the side');
    vm.runInContext(sceneTransOfSrc + '\n' + setSceneTransSrc, ctx6);
    runHandler(ctx6, transBody);
    ok(tag + '-T6b-pick', 'old Slide pick: selection only (transFx + transition untouched, pick stored)',
      p6.transFx === 'slowfade' && p6.transition === 'none' && ctx6.ED._transPick === 'slideleft' && ctx6.ED._transPickLegacy === 'slide');
    runHandler(ctx6, applyAllBody);
    ok(tag + '-T6b', 'old Slide Apply All: transFx=slideleft, overrides cleared, legacy transition=slide',
      p6.transFx === 'slideleft' && Object.keys(p6.sceneTrans).length === 0 && p6.transition === 'slide');
    ok(tag + '-T6c', 'old Slide Apply All: toast applied to all 4 scenes',
      ctx6.toasts.length === 2 && /applied to all 4 scenes/.test(ctx6.toasts[1]), ctx6.toasts[1]);
  }
  if (transBody && applySceneBody) {
    const p6b = makeProject({ transFx: 'slowfade', sceneTrans: {}, transScope: 'scene' });
    const ctx6b = makeCtx(p6b, 0, 4, { 'data-trans': 'fade' }, 'FadeSoft fade in');
    vm.runInContext(sceneTransOfSrc + '\n' + setSceneTransSrc, ctx6b);
    runHandler(ctx6b, transBody);
    runHandler(ctx6b, applySceneBody);
    ok(tag + '-T6d', 'old Fade This Scene Only: only sceneTrans[0]=slowfade, scope STAYS scene, legacy transition=fade',
      p6b.sceneTrans[0] === 'slowfade' && p6b.transFx === 'slowfade' && p6b.transScope === 'scene' && p6b.transition === 'fade');
  }

  // ---- T7 (R51-D): old Apply Slow Fade button is GONE (folded into fixed Apply row); duration buttons kept ----
  const afBody = extractHandlerFn(html, "var af=$('spApplyFade')");
  const fs1Body = extractHandlerFn(html, "var fs1=$('spFadeSlow')");
  const fs2Body = extractHandlerFn(html, "var fs2=$('spFadeVSlow')");
  ok(tag + '-T7a', 'spApplyFade handler + button GONE (folded into fixed Apply row)',
    !afBody && countIn(html, 'id="spApplyFade"') === 0 && countIn(html, 'spApplyFade') === 0);
  if (tfxBody && applyAllBody) {
    const p7 = makeProject({ transFx: 'zoomin', sceneTrans: { 1: 'wipe', 2: 'spin' }, transScope: 'scene' });
    const ctx7 = makeCtx(p7, 0, 3, { 'data-tfx': 'slowfade' }, 'Slow Fade');
    vm.runInContext(sceneTransOfSrc + '\n' + setSceneTransSrc, ctx7);
    runHandler(ctx7, tfxBody);
    runHandler(ctx7, applyAllBody);
    ok(tag + '-T7b', 'Slow Fade via fixed Apply All: transFx slowfade + overrides cleared + scope all',
      p7.transFx === 'slowfade' && Object.keys(p7.sceneTrans).length === 0 && p7.transScope === 'all');
    ok(tag + '-T7c', 'Slow Fade via fixed Apply All: toast says applied to all 3 scenes',
      /applied to all 3 scenes/.test(ctx7.toasts[1] || ''), ctx7.toasts[1]);
  }
  if (fs1Body && fs2Body) {
    const p7b = makeProject({ transFx: 'zoomin', sceneTrans: { 1: 'wipe' }, transScope: 'all' });
    const ctx7b = makeCtx(p7b, 0, 3, {}, '');
    runHandler(ctx7b, fs1Body);
    ok(tag + '-T7d', 'Slow Fade 1.0s: transDur 1.0 + overrides cleared',
      p7b.transDur === 1.0 && Object.keys(p7b.sceneTrans).length === 0);
    runHandler(ctx7b, fs2Body);
    ok(tag + '-T7e', 'Very Slow Fade 1.5s: transDur 1.5 + scope all',
      p7b.transDur === 1.5 && p7b.transScope === 'all');
  }

  // ---- T8: new scene falls back to global (last selected) ----
  {
    const ctx8 = { p: makeProject({ transFx: 'dissolve', sceneTrans: {} }) };
    vm.createContext(ctx8);
    vm.runInContext(sceneTransOfSrc, ctx8);
    ok(tag + '-T8a', 'new scene (idx 9, no override) uses global transFx',
      vm.runInContext('sceneTransOf(p,9)', ctx8) === 'dissolve');
  }

  // ---- T9: CapCut draft scenes carry the picked transition ----
  {
    const ctx9 = { p: makeProject({ transFx: 'glare', sceneTrans: {}, transRandom: false, transition: 'none' }) };
    vm.createContext(ctx9);
    vm.runInContext(sceneTransOfSrc + '\n' + effTransSrc, ctx9);
    // draft builder line: trans:_tr where _tr=effectiveTransFx(p,_pi,true)
    const draftTrans = [0, 1, 2, 3].map((i) => vm.runInContext('effectiveTransFx(p,' + i + ',true)', ctx9));
    ok(tag + '-T9a', 'CapCut draft scenes: every scene trans = picked id (glare)',
      draftTrans.every((t) => t === 'glare'), JSON.stringify(draftTrans));
  }

  // ---- T10: Clear-this-scene still works (override removal path kept) ----
  const cstBody = extractHandlerFn(html, "var cst=$('spClearSceneTrans')");
  ok(tag + '-T10a', 'spClearSceneTrans handler extractable', !!cstBody);
  if (cstBody) {
    const p10 = makeProject({ transFx: 'slowfade', sceneTrans: { 1: 'wipe' }, transScope: 'all' });
    const ctx10 = makeCtx(p10, 1, 3, {}, '');
    runHandler(ctx10, cstBody);
    ok(tag + '-T10b', 'clear scene transition: override removed, falls back to global',
      !p10.sceneTrans[1] && ctx10.toasts[0] && /transition cleared/.test(ctx10.toasts[0]));
  }

  // ---- T14 (Round 36a): Details panel data-detanim now applies to ALL ----
  const detBody = extractHandlerFn(html, "[data-detanim]");
  ok(tag + '-T14a', 'data-detanim click handler extractable', !!detBody);
  if (detBody) {
    const p14 = makeProject({ transFx: 'zoomin', sceneTrans: { 0: 'wipe', 3: 'spin' }, transScope: 'all' });
    const ctx14 = makeDetCtx(p14, 1, 5, { 'data-detanim': 'slowfade' }, 'Fade In');
    vm.runInContext(sceneTransOfSrc + '\n' + setSceneTransSrc, ctx14);
    runHandler(ctx14, detBody);
    ok(tag + '-T14b', 'detanim Fade In (all): transFx=slowfade, transition=fade, overrides cleared, toast applied to all 5',
      p14.transFx === 'slowfade' && p14.transition === 'fade' && Object.keys(p14.sceneTrans).length === 0 && ctx14.toasts.length === 1 && /applied to all 5 scenes/.test(ctx14.toasts[0]), ctx14.toasts[0]);
    const p14c = makeProject({ transFx: 'slowfade', sceneTrans: { 2: 'wipe' }, transScope: 'all' });
    const ctx14c = makeDetCtx(p14c, 0, 4, { 'data-detanim': 'violet' }, 'Slide In');
    vm.runInContext(sceneTransOfSrc + '\n' + setSceneTransSrc, ctx14c);
    runHandler(ctx14c, detBody);
    ok(tag + '-T14c', "detanim Slide In: transFx=slideleft (not 'violet'), transition=slide, overrides cleared",
      p14c.transFx === 'slideleft' && p14c.transition === 'slide' && Object.keys(p14c.sceneTrans).length === 0, 'transFx=' + p14c.transFx);
    const p14d = makeProject({ transFx: 'slowfade', sceneTrans: {}, transScope: 'scene' });
    const ctx14d = makeDetCtx(p14d, 1, 5, { 'data-detanim': 'zoomin' }, 'Zoom In');
    vm.runInContext(sceneTransOfSrc + '\n' + setSceneTransSrc, ctx14d);
    runHandler(ctx14d, detBody);
    ok(tag + '-T14d', 'detanim one-shot (scene): only sceneTrans[1]=zoomin, global untouched, scope reverts, toast Scene 2 only',
      p14d.sceneTrans[1] === 'zoomin' && Object.keys(p14d.sceneTrans).length === 1 && p14d.transFx === 'slowfade' && p14d.transScope === 'all' && /Scene 2 only/.test(ctx14d.toasts[0] || ''), ctx14d.toasts[0]);
    ctx14d.b = { getAttribute: function (k) { return k === 'data-detanim' ? 'slowfade' : null; }, textContent: 'Fade In' };
    runHandler(ctx14d, detBody);
    ok(tag + '-T14e', 'detanim next pick after one-shot: apply-all again, override cleared',
      p14d.transFx === 'slowfade' && Object.keys(p14d.sceneTrans).length === 0 && /applied to all 5 scenes/.test(ctx14d.toasts[1] || ''), ctx14d.toasts[1]);
    const p14f = makeProject({ transFx: 'slowfade', sceneTrans: {}, transScope: 'all', transRandom: true });
    const ctx14f = makeDetCtx(p14f, 0, 3, { 'data-detanim': 'slowfade' }, 'Fade In');
    vm.runInContext(sceneTransOfSrc + '\n' + setSceneTransSrc, ctx14f);
    runHandler(ctx14f, detBody);
    ok(tag + '-T14f', 'M27 detanim pick with RANDOM ON: pick turns RANDOM OFF, toast says applied to all + RANDOM turned off',
      /applied to all 3 scenes/.test(ctx14f.toasts[0] || '') && /RANDOM turned off/.test(ctx14f.toasts[0] || '') && !/RANDOM is ON/.test(ctx14f.toasts[0] || '') && p14f.transFx === 'slowfade' && p14f.transRandom === false, ctx14f.toasts[0]);
    ok(tag + '-T14g', 'detanim + both fixed Apply buttons route via setSceneTrans (no direct p.transFx=data-detanim write left)',
      countIn(html, "p.transFx=b.getAttribute('data-detanim')") === 0 && countIn(html, 'setSceneTrans(p,ED.idx,_id)') === 3);
  }

  // ---- T15 (Round 36b, R51-D: pick then Apply All) ----
  if (tfxBody && applyAllBody) {
    const p15 = makeProject({ transFx: 'slowfade', sceneTrans: { 1: 'wipe' }, transScope: 'all' });
    const ctx15 = makeCtx(p15, 0, 4, { 'data-tfx': 'dynamic' }, 'Dynamic Auto');
    vm.runInContext(sceneTransOfSrc + '\n' + setSceneTransSrc + '\n' + effTransSrc, ctx15);
    runHandler(ctx15, tfxBody);
    ok(tag + '-T15a-pick', 'Dynamic Auto pick: selection only (transFx + overrides untouched)',
      p15.transFx === 'slowfade' && Object.keys(p15.sceneTrans).length === 1 && ctx15.ED._transPick === 'dynamic');
    runHandler(ctx15, applyAllBody);
    ok(tag + '-T15a', "Dynamic Auto Apply All: transFx=dynamic, overrides cleared, toast says per-scene (NOT 'applied to all')",
      p15.transFx === 'dynamic' && Object.keys(p15.sceneTrans).length === 0 && ctx15.toasts.length === 2 && /a different transition on every scene/.test(ctx15.toasts[1]) && !/applied to all/.test(ctx15.toasts[1]), ctx15.toasts[1]);
    const dynEff = [0, 1, 2, 3].map((i) => vm.runInContext('effectiveTransFx(p,' + i + ',true)', ctx15));
    ok(tag + '-T15b', 'Dynamic Auto deterministic path: per-scene cycle pool[0..3] = slowfade/zoomin/lightning/glare',
      JSON.stringify(dynEff) === JSON.stringify(['slowfade', 'zoomin', 'lightning', 'glare']), JSON.stringify(dynEff));
    const p15c = makeProject({ transFx: 'slowfade', sceneTrans: {}, transScope: 'all', transRandom: true });
    const ctx15c = makeCtx(p15c, 0, 4, { 'data-tfx': 'dynamic' }, 'Dynamic Auto');
    vm.runInContext(sceneTransOfSrc + '\n' + setSceneTransSrc + '\n' + effTransSrc, ctx15c);
    runHandler(ctx15c, tfxBody);
    ok(tag + '-T15c-pick', 'M27 Dynamic Auto pick with RANDOM ON: RANDOM still on after pick',
      p15c.transRandom === true && ctx15c.ED._transPick === 'dynamic');
    runHandler(ctx15c, applyAllBody);
    ok(tag + '-T15c', 'M27 Dynamic Auto Apply All with RANDOM ON: per-scene toast, no RANDOM warning, RANDOM turns OFF (preview shows the deterministic pool cycle)',
      /a different transition on every scene/.test(ctx15c.toasts[1] || '') && !/RANDOM is ON/.test(ctx15c.toasts[1] || '') && p15c.transRandom === false, ctx15c.toasts[1]);
  }

  // ---- T16 (Round 36c, R51-D: RANDOM turns off at APPLY time, not at pick) ----
  if (tfxBody && applyAllBody) {
    const p16 = makeProject({ transFx: 'slowfade', sceneTrans: {}, transScope: 'all', transRandom: true });
    const ctx16 = makeCtx(p16, 1, 5, { 'data-tfx': 'zoomin' }, 'Zoom In');
    vm.runInContext(sceneTransOfSrc + '\n' + setSceneTransSrc + '\n' + effTransSrc, ctx16);
    runHandler(ctx16, tfxBody);
    ok(tag + '-T16a-pick', 'M27 pick with RANDOM ON: pick does NOT turn RANDOM off yet',
      p16.transRandom === true && p16.transFx === 'slowfade' && ctx16.ED._transPick === 'zoomin');
    runHandler(ctx16, applyAllBody);
    ok(tag + '-T16a', 'M27 Apply All with RANDOM ON: toast says applied to all 5 AND RANDOM turned off',
      /applied to all 5 scenes/.test(ctx16.toasts[1] || '') && /RANDOM turned off/.test(ctx16.toasts[1] || '') && !/RANDOM is ON/.test(ctx16.toasts[1] || ''), ctx16.toasts[1]);
    const pool = ['slowfade', 'zoomin', 'lightning', 'glare', 'zoomout', 'ray', 'dissolve', 'wipe', 'spin', 'flash'];
    ok(tag + '-T16b', 'M27 Apply All with RANDOM ON: apply turns RANDOM OFF — deterministic path = pick AND preview path = pick (every scene shows the pick)',
      p16.transFx === 'zoomin' && p16.transRandom === false && vm.runInContext('effectiveTransFx(p,2,true)', ctx16) === 'zoomin' && vm.runInContext('effectiveTransFx(p,2,false)', ctx16) === 'zoomin');
    const p16b = makeProject({ transFx: 'slowfade', sceneTrans: {}, transScope: 'all', transRandom: false });
    const ctx16b = makeCtx(p16b, 1, 5, { 'data-tfx': 'zoomin' }, 'Zoom In');
    vm.runInContext(sceneTransOfSrc + '\n' + setSceneTransSrc + '\n' + effTransSrc, ctx16b);
    runHandler(ctx16b, tfxBody);
    runHandler(ctx16b, applyAllBody);
    ok(tag + '-T16c', 'pick + Apply All with RANDOM OFF: no RANDOM warning in toast',
      ctx16b.toasts.length === 2 && !/RANDOM/.test(ctx16b.toasts[1]), ctx16b.toasts[1]);
  }
  if (transBody && applyAllBody) {
    const p16d = makeProject({ transFx: 'slowfade', sceneTrans: {}, transScope: 'all', transRandom: true });
    const ctx16d = makeCtx(p16d, 0, 4, { 'data-trans': 'slide' }, 'SlideSlide in from the side');
    vm.runInContext(sceneTransOfSrc + '\n' + setSceneTransSrc, ctx16d);
    runHandler(ctx16d, transBody);
    ok(tag + '-T16d-pick', 'M27 old Slide pick with RANDOM ON: pick only, RANDOM still on',
      p16d.transRandom === true && ctx16d.ED._transPick === 'slideleft');
    runHandler(ctx16d, applyAllBody);
    ok(tag + '-T16d', 'M27 old Slide Apply All with RANDOM ON: RANDOM turns OFF, toast says RANDOM turned off',
      /RANDOM turned off/.test(ctx16d.toasts[1] || '') && !/RANDOM is ON/.test(ctx16d.toasts[1] || '') && p16d.transRandom === false, ctx16d.toasts[1]);
  }
  if (tfxBody && applyAllBody) {
    const p16e = makeProject({ transFx: 'zoomin', sceneTrans: { 1: 'wipe' }, transScope: 'all', transRandom: true });
    const ctx16e = makeCtx(p16e, 0, 3, { 'data-tfx': 'slowfade' }, 'Slow Fade');
    vm.runInContext(sceneTransOfSrc + '\n' + setSceneTransSrc, ctx16e);
    runHandler(ctx16e, tfxBody);
    runHandler(ctx16e, applyAllBody);
    ok(tag + '-T16e', 'M27 Slow Fade via fixed Apply All with RANDOM ON: toast says applied to all 3 AND RANDOM turned off; RANDOM off, transFx slowfade, overrides cleared',
      /applied to all 3 scenes/.test(ctx16e.toasts[1] || '') && /RANDOM turned off/.test(ctx16e.toasts[1] || '') && p16e.transRandom === false && p16e.transFx === 'slowfade' && Object.keys(p16e.sceneTrans).length === 0, ctx16e.toasts[1]);
  }

  // ---- T17 (Round 36d): M22 auto-apply — default transition active, zero clicks ----
  {
    const fns = ['placeImageFile', 'setAudio', 'extendLastWindowToAudio', 'buildWindows'];
    const refs = [];
    fns.forEach((fn) => {
      const src = extractFn(html, fn) || extractFn(mainJs, fn) || '';
      if (!src) refs.push(fn + ':NOT-FOUND');
      else if (/transFx|sceneTrans/.test(src)) refs.push(fn + ':REFERENCES-TRANSITION-STATE');
    });
    ok(tag + '-T17a', 'M22 static: placeImageFile/setAudio/extendLastWindowToAudio/buildWindows never touch transFx/sceneTrans',
      refs.length === 0, refs.join('; '));
    const ctx17 = { console: console };
    vm.createContext(ctx17);
    vm.runInContext(fixProjSrc + '\n' + sceneTransOfSrc + '\n' + setSceneTransSrc + '\n' + effTransSrc, ctx17);
    const p17 = {};
    vm.runInContext('fixProj(__p17)', Object.assign(ctx17, { __p17: p17 }));
    ok(tag + '-T17b', 'M22 defaults (R48): fresh project (images+audio set, zero clicks) has transFx=cut, scope all, sceneTrans empty, RANDOM off',
      p17.transFx === 'cut' && p17.transScope === 'all' && Object.keys(p17.sceneTrans || {}).length === 0 && p17.transRandom === false,
      JSON.stringify({ transFx: p17.transFx, scope: p17.transScope, random: p17.transRandom }));
    const ctx17b = { p: p17 };
    vm.createContext(ctx17b);
    vm.runInContext(sceneTransOfSrc + '\n' + effTransSrc, ctx17b);
    const allCut = [0, 1, 2, 3, 4].every((i) =>
      vm.runInContext('sceneTransOf(p,' + i + ')', ctx17b) === 'cut' &&
      vm.runInContext('effectiveTransFx(p,' + i + ',true)', ctx17b) === 'cut' &&
      vm.runInContext('effectiveTransFx(p,' + i + ',false)', ctx17b) === 'cut');
    ok(tag + '-T17c', 'M22 behaviour (R48): every scene resolves to cut via sceneTransOf + effectiveTransFx (deterministic AND preview paths)',
      allCut);
  }


  // ---- T18 (Round 38 M27, R51-D: pick then Apply All) ----
  if (tfxBody && applyAllBody) {
    const MOST_USED = [
      ['slowfade', 'Fade In'], ['zoomin', 'Zoom In (slow)'], ['zoomout', 'Zoom Out (slow)'], ['dissolve', 'Dissolve (fade family)'],
    ];
    MOST_USED.forEach(function (pair, mi) {
      const tid = pair[0], nm = pair[1];
      const p18 = makeProject({ transFx: 'cut', sceneTrans: { 0: 'wipe', 2: 'spin' }, transScope: 'all', transRandom: true });
      const ctx18 = makeCtx(p18, 0, 5, { 'data-tfx': tid }, nm);
      vm.runInContext(sceneTransOfSrc + '\n' + setSceneTransSrc + '\n' + effTransSrc, ctx18);
      runHandler(ctx18, tfxBody);
      const pickOnly = p18.transFx === 'cut' && Object.keys(p18.sceneTrans).length === 2 && p18.transRandom === true && ctx18.ED._transPick === tid;
      runHandler(ctx18, applyAllBody);
      const prevAll = [0, 1, 2, 3, 4].every((i) => vm.runInContext('effectiveTransFx(p,' + i + ',false)', ctx18) === tid);
      const detAll = [0, 1, 2, 3, 4].every((i) => vm.runInContext('effectiveTransFx(p,' + i + ',true)', ctx18) === tid);
      ok(tag + '-T18' + String.fromCharCode(97 + mi), 'M27 ' + nm + ' (' + tid + ') pick (selection-only) + Apply All with RANDOM ON: RANDOM off, overrides cleared, preview + export = ' + tid + ' on ALL 5 scenes',
        pickOnly && p18.transRandom === false && p18.transFx === tid && Object.keys(p18.sceneTrans).length === 0 && prevAll && detAll && /applied to all 5 scenes/.test(ctx18.toasts[1] || ''), ctx18.toasts[1]);
    });
    // CapCut intro-animation mapping for the 3 most-used (draft carries the pick to every scene)
    const capMap = { slowfade: 'Fade In', zoomin: 'Zoom In', zoomout: 'Zoom Out' };
    const mapOk = Object.keys(capMap).every((k) => mainJs.indexOf(k + ':') >= 0 && mainJs.indexOf(capMap[k]) >= 0);
    ok(tag + '-T18e', 'M27 CapCut intro map has Fade In / Zoom In / Zoom Out for slowfade/zoomin/zoomout', mapOk);
    // Fade Out (M30, Round 38-fix): the id now EXISTS — T18f's old "no fadeout"
    // assertion is superseded; see T19 below for the full Fade Out proof.
    ok(tag + '-T18f', 'M30 Fade Out id exists in TRANS_FX (the M27 open gap is closed)',
      countIn(html, "{id:'fadeout',name:'Fade Out'") === 1);
  }

  // ---- T19 (Round 38-fix M30): Fade Out — exit transition, apply-all + per-scene ----
  if (tfxBody) {
    ok(tag + '-T19a', "M30 TRANS_FX has fadeout once (id 'fadeout', label 'Fade Out')",
      countIn(html, "{id:'fadeout',name:'Fade Out'") === 1 && countIn(html, "'fadeout'") >= 3);
    // T19b (R51-D): pick Fade Out (RANDOM ON) is selection-only, then Apply All applies it
    {
      const p19 = makeProject({ transFx: 'cut', sceneTrans: { 0: 'wipe', 2: 'spin' }, transScope: 'all', transRandom: true });
      const ctx19 = makeCtx(p19, 0, 5, { 'data-tfx': 'fadeout' }, 'Fade Out');
      vm.runInContext(sceneTransOfSrc + '\n' + setSceneTransSrc + '\n' + effTransSrc, ctx19);
      runHandler(ctx19, tfxBody);
      ok(tag + '-T19b-pick', 'M30 pick Fade Out: selection only (transFx still cut, overrides intact, RANDOM still on)',
        p19.transFx === 'cut' && Object.keys(p19.sceneTrans).length === 2 && p19.transRandom === true && ctx19.ED._transPick === 'fadeout' && /Picked Fade Out/.test(ctx19.toasts[0] || ''), ctx19.toasts[0]);
      runHandler(ctx19, applyAllBody);
      const prevAll = [0, 1, 2, 3, 4].every((i) => vm.runInContext('effectiveTransFx(p,' + i + ',false)', ctx19) === 'fadeout');
      const detAll = [0, 1, 2, 3, 4].every((i) => vm.runInContext('effectiveTransFx(p,' + i + ',true)', ctx19) === 'fadeout');
      ok(tag + '-T19b', "M30 Fade Out Apply All with RANDOM ON: RANDOM off, overrides cleared, preview + export = fadeout on ALL 5 scenes",
        p19.transRandom === false && p19.transFx === 'fadeout' && Object.keys(p19.sceneTrans).length === 0 && prevAll && detAll && /applied to all 5 scenes/.test(ctx19.toasts[1] || ''), ctx19.toasts[1]);
    }
    // T19c (R51-D): one-shot per-scene Fade Out via This Scene Only — scope STAYS scene (no auto-revert)
    {
      const p19c = makeProject({ transFx: 'slowfade', sceneTrans: {}, transScope: 'scene' });
      const ctx19c = makeCtx(p19c, 1, 5, { 'data-tfx': 'fadeout' }, 'Fade Out');
      vm.runInContext(sceneTransOfSrc + '\n' + setSceneTransSrc + '\n' + effTransSrc, ctx19c);
      runHandler(ctx19c, tfxBody);
      ok(tag + '-T19c-pick', 'M30 pick Fade Out (scene): selection only, scope still scene',
        p19c.transFx === 'slowfade' && Object.keys(p19c.sceneTrans).length === 0 && p19c.transScope === 'scene' && ctx19c.ED._transPick === 'fadeout');
      runHandler(ctx19c, applySceneBody);
      ok(tag + '-T19c', 'M30 Fade Out This Scene Only: only sceneTrans[1]=fadeout, global untouched, scope STAYS scene, toast Scene 2 only',
        p19c.sceneTrans[1] === 'fadeout' && Object.keys(p19c.sceneTrans).length === 1 && p19c.transFx === 'slowfade' && p19c.transScope === 'scene' && /Scene 2 only/.test(ctx19c.toasts[1] || ''), ctx19c.toasts[1]);
      ok(tag + '-T19d', 'M30 Fade Out This Scene Only: other scenes still use global (slowfade), scene 2 resolves fadeout',
        vm.runInContext('sceneTransOf(p,0)', ctx19c) === 'slowfade' && vm.runInContext('sceneTransOf(p,1)', ctx19c) === 'fadeout' && vm.runInContext('effectiveTransFx(p,1,true)', ctx19c) === 'fadeout');
    }
    // T19e: exit-fade behaviour exists in preview + Fast Render (markers, not just the id)
    ok(tag + '-T19e', "M30 preview exit fade present (playScene: effT==='fadeout' fades transOverlay to black at scene end)",
      countIn(html, "if(effT==='fadeout'&&ovT)") === 1);
    ok(tag + '-T19f', "M30 Fast Render exit fade present (drawRenderFrame: effX==='fadeout' fills black over the last transDur)",
      countIn(html, "if(effX==='fadeout'&&dur-within<durX)") === 1);
    ok(tag + '-T19g', 'M30 fadeout is NOT in the random/dynamic pool (exit effect is never randomly dealt as an entrance)',
      (function () { const m = html.match(/var pool=\[[^\]]*\]/); return !!m && m[0].indexOf('fadeout') === -1; })());
    // T19h: CapCut — NO invented outro id; honest per-scene note instead
    ok(tag + '-T19h', "M30 CapCut: no 'fadeout:' entry in CAPCUT_INTRO_ANIMS/CAPCUT_TRANSITIONS (nothing invented); honest unmapped note exists",
      countIn(mainJs, 'fadeout:') === 0 && mainJs.indexOf("transition 'Fade Out' is an exit fade") >= 0 && mainJs.indexOf('no verified outro-animation id') >= 0);
    // T19i: old transitions unchanged — all 21 pre-M30 TRANS_FX ids still present exactly once
    {
      const OLD = ['cut', 'dynamic', 'zoomin', 'zoomout', 'slowfade', 'lightning', 'ray', 'glare', 'heat', 'violet', 'dissolve', 'wipe', 'slideleft', 'slideright', 'push', 'spin', 'glitch', 'flash', 'blur', 'flip', 'zoomblur'];
      const missing = OLD.filter((id) => countIn(html, "{id:'" + id + "',") !== 1);
      ok(tag + '-T19i', 'M30 old transitions unchanged: all 21 pre-existing TRANS_FX ids present exactly once',
        missing.length === 0, missing.length ? ('missing/dup: ' + missing.join(',')) : '');
    }
    ok(tag + '-T19j', 'M30 Studio Pro builders map fadeout to p.transition=fadeout (both builders)',
      countIn(html, "tr==='fadeout'?'fadeout'") === 2);
  }

  // ---- T11 (R51-D): panel text + fixed apply row ----
  ok(tag + '-T11a', 'panel note says pick then Apply (R51-D)',
    countIn(html, 'Pick a transition below, then tap Apply') === 1);
  ok(tag + '-T11b', 'old transitions note (per scene, not whole video) gone',
    countIn(html, 'CapCut popular transitions — applied <b>per scene (per clip)</b>') === 0);
  ok(tag + '-T11c', 'fixed Apply row present (Apply All + This Scene Only, no top toggle)',
    countIn(html, 'id="spTransApplyRow"') === 1 && countIn(html, 'id="spTransApplyAll"') === 1 && countIn(html, 'id="spTransApplyScene"') === 1 && countIn(html, 'data-trans-scope') === 0);
  ok(tag + '-T11d', 'effects panel per-scene note untouched (different panel)',
    countIn(html, 'CapCut popular effects — applied <b>per scene (per clip)</b>') === 1);
  ok(tag + '-T11e', 'Studio Pro builders branch on SP._transScope (both builders)',
    countIn(html, "if(_spScope==='scene'){ p.transFx='cut'; p.sceneTrans={0:tr}; p.transScope='scene'; } else { p.transFx=tr; p.sceneTrans={}; p.transScope='all'; }") === 2);

  // ---- T12: G10 untouched ----
  for (const fn of ['buildWindows', 'placeImageFile', 'extendLastWindowToAudio', 'buildCapChunks', 'createCapCutDraft']) {
    const got = fnMd5(html, fn, mainJs);
    ok(tag + '-T12-' + fn, 'G10 md5 unchanged: ' + fn, got === G10[bname][fn], 'got ' + got);
  }

  // ---- T13: old toast text gone ----
  ok(tag + '-T13a', "old tfx toast '(all scenes)' gone",
    countIn(html, "' (all scenes)'") === 0);
}

// ---- cross-build: patched regions identical ----
{
  const a = fs.readFileSync(path.join(BUILDS.admin, 'index.html'), 'utf8');
  const t = fs.readFileSync(path.join(BUILDS.team, 'index.html'), 'utf8');
  const needles = [
    "transScope:'all',fxScope:'scene'",
    'TRANS-APPLY-ALL 2026-11-28',
    'Pick a transition below, then tap Apply',
    // Round 51-D (2026-11-30): fixed Apply row + Studio Pro scope, identical in both builds
    'spTransApplyRow',
    'id="spTransApplyScene"',
    'SP._transScope',
    "if(_wasScene)p.transScope='all'",
    "p.sceneTrans={};p.transScope='all'",
    "p.transFx=tr; p.sceneTrans={}; p.transScope='all';",
    // Round 36 (Worker 3): detanim via setSceneTrans + Dynamic Auto toast + RANDOM warning
    'setSceneTrans(p,ED.idx,_id)',
    'a different transition on every scene',
    // Round 38 (M27): pick turns RANDOM off — old warning text is gone
    'RANDOM turned off',
    'In-animation — applies to all scenes',
    // Round 38-fix (M30): Fade Out id + exit-fade markers, identical in both builds
    "{id:'fadeout',name:'Fade Out'",
    'M30 FADE OUT 2026-11-28',
    "if(effT==='fadeout'&&ovT)",
    "if(effX==='fadeout'&&dur-within<durX)",
    // Round 38-fix (M29): CapCut brandVideo flag from openInCapCut
    'brandVideo:!!p.brandVideo',
  ];
  needles.forEach((n, i) => {
    ok('X-T' + (i + 1), 'Admin==Team patched region: ' + n.slice(0, 40) + '…',
      countIn(a, n) > 0 && countIn(a, n) === countIn(t, n));
  });
}

console.log('\n' + PASS + ' PASS, ' + FAIL + ' FAIL' + (FAILS.length ? ' — ' + FAILS.join(', ') : ''));
process.exit(FAIL ? 1 : 0);
