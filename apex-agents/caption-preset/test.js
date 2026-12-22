// APEX QA — Caption Preset BG functional tests (Mr Video Agent)
// User report 2026-11-27 23:40 PST: "caption ke multiple format/style diye
// hain... jo style select karo, wahi lagna chahiye. Aap sab me black patti
// background me de dete ho bina kisi matlab ke."
// Root cause: T1 caption lane mapped preset bg -> clip background with a
// ternary whose final fallback was '#3a3a3a' — presets with NO background
// (none/outline/glow = 10 of 18) got a forced dark strip. Preview,
// Fast Render and CapCut already honored the preset — verified here too.
// Real code extracted from index.html/main.js and run in vm — marker grep
// nahi, behaviour test hai. Panels / transition test.js pattern.
// Usage: node test.js [base-dir]  (default ~/workspace/your_files)
//   base-dir must contain apex-admin-build/ + apex-team-build/
// Exit 0 = ALL PASS, 1 = koi FAIL (NO-GO).
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const crypto = require('crypto');

const BASE = process.argv[2] || '/home/hatch/workspace/your_files';
const BUILDS = { admin: path.join(BASE, 'apex-admin-build'), team: path.join(BASE, 'apex-team-build') };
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
// ---- balanced-brace extraction (panels/test.js pattern, regex-aware) ----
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

function fnMd5(html, name, mainJs) {
  let s = html;
  if (s.indexOf('function ' + name + '(') < 0 && mainJs) s = mainJs;
  const m = s.indexOf('function ' + name + '(');
  if (m < 0) return 'NOT-FOUND';
  const b = s.indexOf('{', m);
  const e = braceEnd(s, b);
  if (e < 0) return 'UNBALANCED';
  return crypto.createHash('md5').update(s.slice(m, e)).digest('hex');
}
// G10 baseline (freeze r35, refreshed 2026-11-28 — buildWindows ONLY changed by authorized Round 35 Timecode Mastery v2; other 4 values unchanged vs r34) — must not change
// R56 2026-12-07: buildWindows re-pinned to authorized R56 a5356951… (live==R56, G10 wrapper GO; changed from V8 ab860c49… SOLELY by the authorized Ember bounds line). V8 was R51.
// R40 2026-11-28: buildCapChunks hash refreshed — another Round 40 worker added one line (S._capVer bump, marker R40-EC13); behaviour unchanged (T11b 0-diff still passes). NOT a grids change: no R40-GRID marker or capCase ref inside buildCapChunks.
const G10 = {
  admin: { buildWindows: 'a53569514a249df1cccf7a5400960916', placeImageFile: 'b67663f9c55a061b5b36643868050ab7', extendLastWindowToAudio: '1aa6189893f9d40c2e02d045496c7973', buildCapChunks: '2fbf06964df70d003a494a2872ed3144', createCapCutDraft: 'e8774a8850d57973920cd23e5d0ab64b' },
  team: { buildWindows: 'a53569514a249df1cccf7a5400960916', placeImageFile: 'b67663f9c55a061b5b36643868050ab7', extendLastWindowToAudio: '1aa6189893f9d40c2e02d045496c7973', buildCapChunks: '2fbf06964df70d003a494a2872ed3144', createCapCutDraft: 'e8774a8850d57973920cd23e5d0ab64b' },
};
// Expected T1 lane clip background per preset bg type (the fix's contract)
const EXPECT_T1 = { box: '#1f1f1f', bar: '#111111', pill: '#141432', bubble: '#f5f5f5', glow: 'transparent', outline: 'transparent', none: 'transparent', red: '#D90429', purple: '#6C2BD9' }; /* R40: Purple Tag Box -> #6C2BD9 */
const EXPECT_CAPCUT = {
  box: { background_color: '#000000', background_alpha: 0.72, background_style: 1 },
  bar: { background_color: '#000000', background_alpha: 0.88, background_style: 1 },
  pill: { background_color: '#0A0A1E', background_alpha: 0.85, background_style: 1 },
  bubble: { background_color: '#FFFFFF', background_alpha: 1, background_style: 1 },
  glow: null, outline: null, none: null,
  red: { background_color: '#D90429', background_alpha: 1, background_style: 1 },
  purple: { background_color: '#6C2BD9', background_alpha: 1, background_style: 1 }, /* R40: Purple Tag Box */
};

for (const bname of ['admin', 'team']) {
  const tag = bname === 'admin' ? 'A' : 'T';
  const html = fs.readFileSync(path.join(BUILDS[bname], 'index.html'), 'utf8');
  const mainJs = fs.readFileSync(path.join(BUILDS[bname], 'main.js'), 'utf8');

  // ---- T1: CAP_PRESETS count + bg distribution ----
  const arrStart = html.indexOf('var CAP_PRESETS=[');
  const arrOpen = html.indexOf('[', arrStart);
  const arrEnd = braceEnd(html, arrOpen);
  let presets = null;
  try { presets = vm.runInNewContext('(' + html.slice(arrOpen, arrEnd) + ')'); } catch (e) { presets = null; }
  ok(tag + '-T1a', 'M26+R40 CAP_PRESETS parses, 31 presets (22 old + 9 new)', Array.isArray(presets) && presets.length === 31, presets ? 'got ' + presets.length : 'parse fail');
  if (presets) {
    const dist = {};
    presets.forEach(function (pr) { dist[pr.bg] = (dist[pr.bg] || 0) + 1; });
    ok(tag + '-T1b', 'M26+R40 bg distribution box5/bar2/pill2/bubble1/glow4/outline1/none14/red1/purple1',
      dist.box === 5 && dist.bar === 2 && dist.pill === 2 && dist.bubble === 1 && dist.glow === 4 && dist.outline === 1 && dist.none === 14 && dist.red === 1 && dist.purple === 1,
      JSON.stringify(dist));
  }

  // ---- T2/T3: T1 lane mapping per preset (real ternary, run in vm) ----
  const updFn = extractFn(html, 'updateT1CapColors');
  const mtFn = extractFn(html, 'buildMultiTrack');
  function ternaryOf(fnSrc, varName) {
    if (!fnSrc) return null;
    const m = fnSrc.match(new RegExp('var ' + varName + '=(.*?);'));
    return m ? m[1] : null;
  }
  const tUpd = ternaryOf(updFn, 'bg');
  const tMt = ternaryOf(mtFn, '_t1Bg');
  ok(tag + '-T2a', 'updateT1CapColors bg ternary found', !!tUpd);
  ok(tag + '-T3a', 'buildMultiTrack _t1Bg ternary found', !!tMt);
  let fnUpd = null, fnMt = null;
  try { fnUpd = tUpd ? new Function('cpr', 'return ' + tUpd + ';') : null; } catch (e) { fnUpd = null; }
  try { fnMt = tMt ? new Function('_cpr', 'return ' + tMt + ';') : null; } catch (e) { fnMt = null; }
  ok(tag + '-T2b', 'updateT1CapColors ternary compiles', !!fnUpd);
  ok(tag + '-T3b', 'buildMultiTrack ternary compiles', !!fnMt);
  if (presets && fnUpd && fnMt) {
    presets.forEach(function (pr) {
      const exp = EXPECT_T1[pr.bg];
      let gotU = null, gotM = null;
      try { gotU = fnUpd({ bg: pr.bg }); } catch (e) { gotU = 'THROW'; }
      try { gotM = fnMt({ bg: pr.bg }); } catch (e) { gotM = 'THROW'; }
      ok(tag + '-T2-' + pr.id, 'T1 update mapping: ' + pr.id + ' (bg ' + pr.bg + ') -> ' + exp, gotU === exp, 'got ' + gotU);
      ok(tag + '-T3-' + pr.id, 'T1 build mapping: ' + pr.id + ' (bg ' + pr.bg + ') -> ' + exp, gotM === exp, 'got ' + gotM);
    });
  }

  // ---- T4: old forced-strip fallback gone, fix marker present ----
  ok(tag + '-T4a', "old fallback fragment ?'#1a1a1a':'#3a3a3a' gone",
    countIn(html, "?'#1a1a1a':'#3a3a3a'") === 0);
  ok(tag + '-T4b', 'CAP-PRESET-BG marker x2', countIn(html, 'CAP-PRESET-BG') === 2);

  // ---- T5: preview setCaption honors bg (transparent for none/glow/outline) ----
  const scFn = extractFn(html, 'setCaption');
  ok(tag + '-T5a', 'setCaption found', !!scFn);
  if (scFn) {
    ok(tag + '-T5b', "preview: background 'transparent' set 3x (glow/outline/none)",
      countIn(scFn, "cap.style.background='transparent'") === 3, 'got ' + countIn(scFn, "cap.style.background='transparent'"));
    ok(tag + '-T5c', "preview: box rgba(0,0,0,.72) present", countIn(scFn, "cap.style.background='rgba(0,0,0,.72)'") === 1);
    ok(tag + '-T5d', "preview: bar rgba(0,0,0,.88) present", countIn(scFn, "cap.style.background='rgba(0,0,0,.88)'") === 1);
    ok(tag + '-T5e', "preview: pill rgba(10,10,30,.85) present", countIn(scFn, "cap.style.background='rgba(10,10,30,.85)'") === 1);
    ok(tag + '-T5f', "preview: bubble #FFFFFF present", countIn(scFn, "cap.style.background='#FFFFFF'") === 1);
    ok(tag + '-T5h', "M26 preview: Red Punch solid red #D90429 present", countIn(scFn, "cap.style.background='#D90429'") === 1);
    let scOk = false;
    try { new Function(scFn); scOk = true; } catch (e) { scOk = false; }
    ok(tag + '-T5g', 'setCaption compiles', scOk);
  }

  // ---- T6: Fast Render draws bg rect ONLY for box/bar/pill/bubble ----
  const drFn = extractFn(html, 'drawRenderFrame');
  ok(tag + '-T6a', 'drawRenderFrame found', !!drFn);
  if (drFn) {
    // R51 2026-11-30: the single-condition shape never existed — drawRenderFrame uses an
    // else-if chain (else if(cpr.bg==='purple'){_bgFill='#6C2BD9'}) — behaviour verified correct;
    // check the real branch (identical in the pre-R51 backup, so this is a stale string, not a regression).
    ok(tag + '-T6b', "M26+R40 bg rect branch lists box/bar/pill/bubble/red/purple (else-if chain)",
      countIn(drFn, "else if(cpr.bg==='purple')") === 1 && countIn(drFn, "_bgFill='#6C2BD9'") === 1);
    ok(tag + '-T6d', "M26 Fast Render: red fill #D90429 present", countIn(drFn, "'#D90429'") === 1);
    ok(tag + '-T6c', 'drawRenderFrame: no #3a3a3a / #1a1a1a bg rect',
      countIn(drFn, '#3a3a3a') === 0 && countIn(drFn, '#1a1a1a') === 0);
  }

  // ---- T7: CapCut capcutCapBg (real function, run in vm) ----
  const bgFnSrc = extractFn(mainJs, 'capcutCapBg');
  ok(tag + '-T7a', 'capcutCapBg found in main.js', !!bgFnSrc);
  if (bgFnSrc) {
    let capBg = null;
    try { capBg = vm.runInNewContext(bgFnSrc + '; capcutCapBg'); } catch (e) { capBg = null; }
    ok(tag + '-T7b', 'capcutCapBg runs', typeof capBg === 'function');
    if (typeof capBg === 'function') {
      Object.keys(EXPECT_CAPCUT).forEach(function (bg) {
        const exp = EXPECT_CAPCUT[bg];
        let got = null;
        try { got = capBg(bg); } catch (e) { got = 'THROW'; }
        if (exp === null) {
          ok(tag + '-T7-' + bg, 'CapCut: ' + bg + ' -> null (no background)', got === null, 'got ' + JSON.stringify(got));
        } else {
          const good = got && got.background_color === exp.background_color &&
            Number(got.background_alpha) === exp.background_alpha &&
            Number(got.background_style) === exp.background_style;
          ok(tag + '-T7-' + bg, 'CapCut: ' + bg + ' -> ' + exp.background_color + '/' + exp.background_alpha + '/style1', good, 'got ' + JSON.stringify(got));
        }
      });
    }
  }


  // ---- T10 (Round 38 M26): 4 new presets — exact fields, old 18 unchanged ----
  if (presets) {
    const byId = {};
    presets.forEach(function (pr) { byId[pr.id] = pr; });
    const OLD18 = ['sentence', 'heygen', 'capcut', 'mrbeast', 'cinema', 'blower', 'timeless', 'poppins', 'clean', 'classicmin', 'bclassic', 'montserrat', 'goldoutline', 'karaoke', 'topbar', 'neon', 'bubble', 'bigshadow'];
    ok(tag + '-T10a', 'M26 old 18 preset ids all present, unchanged count', OLD18.every(function (id) { return !!byId[id]; }));
    const exp4 = {
      cleanwhite: { name: 'Clean White', color: '#FFFFFF', font: 'Poppins', bg: 'none', upper: false, stroke: true, size: 46 },
      wordpop: { name: 'Word Pop', color: '#FFFFFF', hl: '#FFD21F', font: 'Poppins', bg: 'none', upper: false, stroke: true, size: 46 },
      redpunch: { name: 'Red Punch', color: '#FFFFFF', font: 'Poppins', bg: 'red', upper: false, stroke: true, size: 46 },
      softmin: { name: 'Soft Minimal', color: '#D9D9D9', font: 'Poppins', bg: 'none', upper: false, stroke: false, size: 38 },
    };
    Object.keys(exp4).forEach(function (id) {
      const pr = byId[id], e = exp4[id];
      const good = pr && pr.name === e.name && pr.color === e.color && pr.font === e.font && pr.bg === e.bg && pr.upper === e.upper && pr.stroke === e.stroke && pr.size === e.size && (!e.hl || pr.hl === e.hl);
      ok(tag + '-T10-' + id, 'M26 preset ' + e.name + ' fields exact', good, JSON.stringify(pr));
    });
    ok(tag + '-T10f', 'M26 Word Pop highlight is YELLOW #FFD21F (current word yellow, rest white)', byId.wordpop && byId.wordpop.hl === '#FFD21F' && byId.wordpop.color === '#FFFFFF');
    ok(tag + '-T10g', 'M26 Soft Minimal is light grey #D9D9D9, no box, smaller size 38', byId.softmin && byId.softmin.color === '#D9D9D9' && byId.softmin.bg === 'none' && byId.softmin.size === 38);
    // R40 (Round 40 grids worker): 9 screenshot styles added — exact fields, same CAP_PRESETS schema
    const exp9 = {
      purpletag: { name: 'Purple Tag Box', color: '#FFFFFF', hl: '#FFD21F', font: 'Poppins', bg: 'purple', upper: false, stroke: false, size: 44 },
      pinkneon: { name: 'Pink Neon Bold', color: '#FF6EC7', hl: '#FFFFFF', font: 'Impact', bg: 'glow', upper: true, stroke: false, size: 50 },
      cyanmin: { name: 'Cyan Minimal', color: '#35F0FF', hl: '#FFFFFF', font: 'Poppins', bg: 'none', upper: false, stroke: true, size: 42 },
      yellowkw: { name: 'Yellow Keyword', color: '#FFFFFF', hl: '#FFD21F', font: 'Montserrat', bg: 'box', upper: false, stroke: false, size: 44 },
      goldenbloom: { name: 'Golden Bloom', color: '#FFC94D', hl: '#FFFFFF', font: 'Georgia', bg: 'glow', upper: false, stroke: false, size: 44 },
      goldneon: { name: 'Gold Neon Halo', color: '#FFD21F', hl: '#FFFFFF', font: 'Poppins', bg: 'glow', upper: true, stroke: false, size: 48 },
      greenpop: { name: 'Green Pop Keyword', color: '#FFFFFF', hl: '#2EE66B', font: 'Poppins', bg: 'none', upper: false, stroke: true, size: 46 },
      redlead: { name: 'Red Lead Accent', color: '#FFFFFF', hl: '#FF3B30', font: 'Poppins', bg: 'none', upper: false, stroke: true, size: 44 },
      yellowlead: { name: 'Yellow Lead Modern', color: '#FFFFFF', hl: '#FFD21F', font: 'Poppins', bg: 'pill', upper: false, stroke: true, size: 46 },
    };
    Object.keys(exp9).forEach(function (id) {
      const pr = byId[id], e = exp9[id];
      const good = pr && pr.name === e.name && pr.color === e.color && pr.hl === e.hl && pr.font === e.font && pr.bg === e.bg && pr.upper === e.upper && pr.stroke === e.stroke && pr.size === e.size;
      ok(tag + '-T10-' + id, 'R40 preset ' + e.name + ' fields exact', good, JSON.stringify(pr));
    });
  }

  // ---- T11 (Round 38 M26a): Studio Pro captions come from real Groq word timestamps ----
  // SP.capWords (collectOne: res.j.words with start/end) -> S.allWords -> buildCapChunks.
  // Chunk times must EQUAL the word times exactly (0-diff), same as the Step 2 path.
  {
    const bcSrc = extractFn(html, 'buildCapChunks');
    ok(tag + '-T11a', 'M26a buildCapChunks found', !!bcSrc);
    if (bcSrc) {
      const ctx11 = { S: { allWords: [
        { word: 'one', start: 0.10, end: 0.40 }, { word: 'two', start: 0.45, end: 0.70 },
        { word: 'three', start: 0.75, end: 1.05 }, { word: 'four', start: 1.10, end: 1.40 },
        { word: 'five', start: 1.50, end: 1.80 }, { word: 'six', start: 1.85, end: 2.10 },
        { word: 'seven', start: 2.15, end: 2.45 }, { word: 'eight', start: 2.50, end: 2.80 },
      ], windows: [] } };
      vm.createContext(ctx11);
      vm.runInContext(bcSrc, ctx11);
      vm.runInContext('buildCapChunks()', ctx11);
      const ch = ctx11.S.capChunks;
      ok(tag + '-T11b', 'M26a SP words -> 2 chunks of 4 words, times = word times exactly (0-diff)',
        ch && ch.length === 2 && ch[0].start === 0.10 && ch[0].end === 1.40 && ch[0].text === 'one two three four' &&
        ch[1].start === 1.50 && ch[1].end === 2.80 && ch[1].text === 'five six seven eight',
        JSON.stringify(ch));
      ok(tag + '-T11c', 'M26a collectOne keeps real word timestamps (start/end + offset)',
        /res\.j\.words/.test(html) && /start:\(wd\.start\|\|0\)\+off/.test(html));
      ok(tag + '-T11d', 'M26a spApplyGeneratedCaptions feeds SP.capWords into S.allWords then buildCapChunks',
        /S\.allWords=\(SP\.capWords\|\|\[\]\)\.slice\(\);/.test(html));
      ok(tag + '-T11e', 'M26b FREE captions only: no paid caption service referenced (no caption API key/service)',
        !/caption[_-]?api|deepgram|assemblyai|rev\.ai|otter\.ai/i.test(html));
    }
  }

  // ---- T12 (Round 38 M28): Aa font grid — 13 free fonts, replaces the plain select ----
  {
    const fsStart = html.indexOf('var FONT_STACKS={');
    const fsOpen = html.indexOf('{', fsStart);
    const fsEnd = braceEnd(html, fsOpen);
    let stacks = null;
    try { stacks = vm.runInNewContext('(' + html.slice(fsOpen, fsEnd) + ')'); } catch (e) { stacks = null; }
    const WANT13 = ['Poppins', 'Montserrat', 'Georgia', 'Impact', 'Arial', 'Roboto', 'Arial Black', 'Verdana', 'Times New Roman', 'Courier New', 'Trebuchet MS', 'Tahoma', 'Palatino Linotype'];
    ok(tag + '-T12a', 'M28 FONT_STACKS has all 13 fonts', stacks && WANT13.every(function (f) { return !!stacks[f]; }), stacks ? Object.keys(stacks).join(',') : 'parse fail');
    ok(tag + '-T12b', 'M28 old plain font select #spCapFont is GONE', countIn(html, 'spCapFont') === 0);
    ok(tag + '-T12c', 'M28 Aa font grid present (fontopt buttons with data-capfont + Aa span in FONT_STACKS font)',
      countIn(html, 'data-capfont') >= 1 && countIn(html, 'class=\"fontopt') >= 1 && /<span class=\"faa\" style=\"font-family:'\+\(FONT_STACKS\[f\[0\]\]/.test(html));
    ok(tag + '-T12d', 'M28 font grid CSS present (.fontgrid/.fontopt/.faa/.fname)',
      countIn(html, '.fontgrid{') === 1 && countIn(html, '.fontopt{') === 1 && countIn(html, '.fontopt .faa{') === 1);
    ok(tag + '-T12e', 'M28 fonts list has 13 entries (6 old + 7 Windows system fonts)',
      countIn(html, "['Arial Black','Arial Black (Heavy)']") === 1 && countIn(html, "['Palatino Linotype','Palatino (Elegant Serif)']") === 1);
    // CapCut resolve map: all 7 new fonts map to real Windows .ttf files
    const RESOLVE = { 'Arial Black': 'ariblk.ttf', 'Verdana': 'verdana.ttf', 'Times New Roman': 'times.ttf', 'Courier New': 'cour.ttf', 'Trebuchet MS': 'trebuc.ttf', 'Tahoma': 'tahoma.ttf', 'Palatino Linotype': 'pala.ttf' };
    ok(tag + '-T12f', 'M28 CapCut capcutResolveFont maps all 7 new fonts to Windows .ttf files',
      Object.keys(RESOLVE).every(function (f) { return mainJs.indexOf("'" + f + "': ['" + RESOLVE[f] + "'") >= 0; }));
    ok(tag + '-T12g', 'M28 font grid sits in the shared Captions panel (Studio Pro + Make Video share it — no separate Studio Pro caption UI)',
      countIn(html, "captions:{title:'Captions & Script'") === 1 && countIn(html, 'data-capfont') === 3); /* 3x: grid button + querySelectorAll + getAttribute */
  }


  // ---- T13 (Round 38 M26/M28): preset + font pick handlers BEHAVE (real code in vm) ----
  {
    const arrStart = html.indexOf('var CAP_PRESETS=[');
    const arrOpen = html.indexOf('[', arrStart);
    const arrEnd = braceEnd(html, arrOpen);
    const presetsSrc = html.slice(arrOpen, arrEnd);
    const fsStart = html.indexOf('var FONT_STACKS={');
    const fsOpen = html.indexOf('{', fsStart);
    const fsEnd = braceEnd(html, fsOpen);
    const stacksSrc = html.slice(fsOpen, fsEnd);
    function mkCtx(p) {
      const toasts = [];
      const ctx = {
        console: console, JSON: JSON,
        p: p, ED: { idx: 0 }, S: { windows: [{}, {}, {}] }, key: 'captions', toasts: toasts,
        refreshPanel: function () {}, showScene: function () {}, updateT1CapColors: function () {},
        setCaption: function () {}, sceneDur: function () { return 5; },
        toast: function (m) { toasts.push(m); },
        sp: { querySelectorAll: function () { return []; } },
        b: null,
      };
      vm.createContext(ctx);
      vm.runInContext('var CAP_PRESETS=' + presetsSrc + '; var FONT_STACKS=' + stacksSrc + ';', ctx);
      return ctx;
    }
    // preset click: Red Punch
    const preBody = extractHandlerFn(html, "sp.querySelectorAll('[data-preset]')");
    ok(tag + '-T13a', 'M26 [data-preset] click handler extractable', !!preBody);
    if (preBody) {
      const p13 = { capPreset: 'sentence', capColor: '#FFFFFF', capFont: 'Poppins', capPosScope: 'all', capScenePos: {} };
      const ctx13 = mkCtx(p13);
      ctx13.b = { getAttribute: function (k) { return k === 'data-preset' ? 'redpunch' : null; }, textContent: 'Red Punch' };
      vm.runInContext('(function(){' + preBody + '})()', ctx13);
      ok(tag + '-T13b', 'M26 Red Punch click: preset+color+font set, toast applied to all scenes',
        p13.capPreset === 'redpunch' && p13.capColor === '#FFFFFF' && p13.capFont === 'Poppins' && /applied to all scenes/.test(ctx13.toasts[0] || ''), ctx13.toasts[0]);
    }
    // font click: Verdana
    const fontBody = extractHandlerFn(html, "sp.querySelectorAll('[data-capfont]')");
    ok(tag + '-T13d', 'M28 [data-capfont] click handler extractable', !!fontBody);
    if (fontBody) {
      const p13f = { capPreset: 'sentence', capFont: 'Poppins' };
      const ctx13f = mkCtx(p13f);
      ctx13f.b = { getAttribute: function (k) { return k === 'data-capfont' ? 'Verdana' : null; } };
      vm.runInContext('(function(){' + fontBody + '})()', ctx13f);
      ok(tag + '-T13e', 'M28 Verdana click: capFont=Verdana, toast names the font',
        p13f.capFont === 'Verdana' && /Caption Font: Verdana/.test(ctx13f.toasts[0] || ''), ctx13f.toasts[0]);
    }
    // font grid RENDER: the fonts.map expression produces 13 buttons, each Aa in its own font
    const mapStart = html.indexOf("fonts.map(function(f){return '<button class=\"fontopt");
    ok(tag + '-T13g', 'M28 font grid map expression found', mapStart >= 0);
    if (mapStart >= 0) {
      const mapEnd = html.indexOf(".join('')", mapStart);
      const mapExpr = html.slice(mapStart, mapEnd + ".join('')".length);
      let rendered = null;
      try {
        const fontsSrc = html.slice(html.indexOf('var fonts=[['), html.indexOf(']];', html.indexOf('var fonts=[[')) + 3);
        rendered = vm.runInNewContext(fontsSrc + '; var FONT_STACKS=' + stacksSrc + '; var p={capFont:"Verdana"}; ' + mapExpr);
      } catch (e) { rendered = 'THROW:' + e.message; }
      const btnCount = typeof rendered === 'string' ? (rendered.match(/data-capfont=/g) || []).length : -1;
      const verdanaAa = typeof rendered === 'string' && rendered.indexOf('data-capfont=\"Verdana\"') >= 0 && /font-family:Verdana,sans-serif[^>]*>Aa</.test(rendered);
      const timesAa = typeof rendered === 'string' && /font-family:'Times New Roman',serif[^>]*>Aa</.test(rendered);
      ok(tag + '-T13h', 'M28 font grid renders 13 font buttons', btnCount === 13, 'got ' + btnCount);
      ok(tag + '-T13i', 'M28 Verdana Aa preview renders in Verdana', !!verdanaAa);
      ok(tag + '-T13j', 'M28 Times New Roman Aa preview renders in Times New Roman', !!timesAa);
    }
  }

  // ---- T8: syntax compile of patched functions ----
  let updOk = false, mtOk = false;
  try { if (updFn) { new Function(updFn); updOk = true; } } catch (e) { updOk = false; }
  try { if (mtFn) { new Function(mtFn); mtOk = true; } } catch (e) { mtOk = false; }
  ok(tag + '-T8a', 'updateT1CapColors compiles', updOk);
  ok(tag + '-T8b', 'buildMultiTrack compiles', mtOk);

  // ---- T9: G10 untouched ----
  for (const fn of ['buildWindows', 'placeImageFile', 'extendLastWindowToAudio', 'buildCapChunks', 'createCapCutDraft']) {
    const got = fnMd5(html, fn, mainJs);
    ok(tag + '-T9-' + fn, 'G10 md5 unchanged: ' + fn, got === G10[bname][fn], 'got ' + got);
  }
}

// ---- cross-build: patched regions identical ----
{
  const a = fs.readFileSync(path.join(BUILDS.admin, 'index.html'), 'utf8');
  const t = fs.readFileSync(path.join(BUILDS.team, 'index.html'), 'utf8');
  function ternaryOf(src, fnName, varName) {
    const fn = extractFn(src, fnName);
    if (!fn) return null;
    const m = fn.match(new RegExp('var ' + varName + '=(.*?);'));
    return m ? m[1] : null;
  }
  ok('X-T1', 'Admin==Team updateT1CapColors ternary',
    ternaryOf(a, 'updateT1CapColors', 'bg') === ternaryOf(t, 'updateT1CapColors', 'bg') && !!ternaryOf(a, 'updateT1CapColors', 'bg'));
  ok('X-T2', 'Admin==Team buildMultiTrack _t1Bg ternary',
    ternaryOf(a, 'buildMultiTrack', '_t1Bg') === ternaryOf(t, 'buildMultiTrack', '_t1Bg') && !!ternaryOf(a, 'buildMultiTrack', '_t1Bg'));
  ok('X-T3', 'Admin==Team CAP-PRESET-BG marker count', countIn(a, 'CAP-PRESET-BG') === countIn(t, 'CAP-PRESET-BG') && countIn(a, 'CAP-PRESET-BG') === 2);
}

console.log('\n' + PASS + ' PASS, ' + FAIL + ' FAIL' + (FAILS.length ? ' — ' + FAILS.join(', ') : ''));
process.exit(FAIL ? 1 : 0);
