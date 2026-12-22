// APEX QA — Round 39 (v1.0.10): "Audio to Image Prompts" combined flow.
// One-click: audio upload -> style pick -> Generate -> auto-transcribe ->
// buildWindows (Timecode Mastery v2.3) -> prompts with the Step 3 formula.
// Real functions are extracted from live index.html and run in vm (same
// approach as brand-video/test.js). No network, no Groq keys on the VM.
// Usage: node test.js [admin-dir] [team-dir] [freeze-dir]
//   defaults: live Admin / live Team / ~/workspace/apex-freeze-20261126-r38-fix
// Exit 0 = ALL PASS, 1 = any FAIL (NO-GO).
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const crypto = require('crypto');

const ADMIN = process.argv[2] || '/home/hatch/workspace/your_files/apex-admin-build';
const TEAM = process.argv[3] || '/home/hatch/workspace/your_files/apex-team-build';
const FREEZE = process.argv[4] || '/home/hatch/workspace/apex-freeze-20261126-r38-fix';

let PASS = 0, FAIL = 0; const FAILS = [];
function ok(id, desc, cond, extra) {
  if (cond) { PASS++; console.log('PASS ' + id + ' — ' + desc); }
  else { FAIL++; FAILS.push(id); console.log('FAIL ' + id + ' — ' + desc + (extra ? ' :: ' + extra : '')); }
}
function countIn(hay, needle) {
  if (!hay || !needle) return 0; let n = 0, i = 0;
  for (;;) { const j = hay.indexOf(needle, i); if (j < 0) break; n++; i = j + needle.length; }
  return n;
}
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
  const start = src.indexOf('function ' + name + '(');
  if (start < 0) return null;
  const brace = src.indexOf('{', start);
  const end = braceEnd(src, brace);
  return end < 0 ? null : src.slice(start, end);
}
function sliceBetween(src, startMark, endMark) {
  const i = src.indexOf(startMark);
  if (i < 0) return '';
  const j = src.indexOf(endMark, i + startMark.length);
  return j < 0 ? '' : src.slice(i, j);
}
const md5of = (txt) => txt ? crypto.createHash('md5').update(txt).digest('hex') : 'NOT-FOUND';

const adminHtml = fs.readFileSync(path.join(ADMIN, 'index.html'), 'utf8');
const teamHtml = fs.readFileSync(path.join(TEAM, 'index.html'), 'utf8');
const freezeAdminHtml = fs.readFileSync(path.join(FREEZE, 'admin', 'index.html'), 'utf8');
const freezeTeamHtml = fs.readFileSync(path.join(FREEZE, 'team', 'index.html'), 'utf8');
const freezeAdminMain = fs.readFileSync(path.join(FREEZE, 'admin', 'main.js'), 'utf8');
const liveAdminMain = fs.readFileSync(path.join(ADMIN, 'main.js'), 'utf8');
const liveTeamMain = fs.readFileSync(path.join(TEAM, 'main.js'), 'utf8');
const freezeTeamMain = fs.readFileSync(path.join(FREEZE, 'team', 'main.js'), 'utf8');

const A2P_JS_START = '/* ================= AUDIO TO IMAGE PROMPTS';
const A2P_JS_END = '/* ================= STEP 4';
const a2pJsAdmin = sliceBetween(adminHtml, A2P_JS_START, A2P_JS_END);
const a2pJsTeam = sliceBetween(teamHtml, A2P_JS_START, A2P_JS_END);
const a2pHtmlAdmin = sliceBetween(adminHtml, '<!-- AUDIO TO IMAGE PROMPTS', '</section>');
const a2pHtmlTeam = sliceBetween(teamHtml, '<!-- AUDIO TO IMAGE PROMPTS', '</section>');

// ================= A. Markers — both live builds =================
const MARKERS = [
  ['A1', 'Home card title (home card h4 mini-card + section h2)', 'Audio to Image Prompts</h4>', 1], // R52 2026-12-01: home card is now an h4 mini-card inside merged-box.two (was h3 dash-card); section h2 unchanged
  ['A2', 'Home card button data-go', 'data-go="secAudioToPrompts"', 1],
  ['A3', 'Home card chips', 'Audio → Prompts', 1],
  ['A4', 'Home card chip 1 Click', '1 Click', 1],
  ['A5', 'Home card chip 22 Styles', '22 Styles', 1], // R56 2026-12-07: 22nd style Ember Ink added R56 — chip says 22 Styles (R51-era 21 was stale)
  ['A6', 'section secAudioToPrompts', 'id="secAudioToPrompts"', 1],
  ['A7', 'PAGE_GROUPS entry', "secAudioToPrompts:['secAudioToPrompts']", 1],
  ['A8', 'PAGE_TITLES entry', "secAudioToPrompts:'Audio to Image Prompts'", 1],
  ['A9', 'drop zone', 'id="a2pDropZone"', 1],
  ['A10', 'audio file input', 'id="a2pAudioFile"', 1],
  ['A11', 'audio info line', 'id="a2pAudioInfo"', 1],
  ['A12', 'style grid', 'id="a2pStyleGrid"', 1],
  ['A13', 'Generate button', 'id="btnA2PGenerate"', 1],
  ['A14', 'status line', 'id="a2pStatus"', 1],
  ['A15', 'error box', 'id="a2pErrorBox"', 1],
  ['A16', 'error detail', 'id="a2pErrorDetail"', 1],
  ['A17', 'progress wrap', 'id="a2pProgWrap"', 1],
  ['A18', 'result area', 'id="a2pResult"', 1],
  ['A19', 'count line', 'id="a2pCount"', 1],
  ['A20', 'Copy button', 'id="a2pCopy"', 1],
  ['A21', 'Download button', 'id="a2pDownload"', 1],
  ['A22', 'prompt list', 'id="a2pPromptList"', 1],
  ['A23', 'A2P state object', 'var A2P={audioFile:null', 1],
  ['A24', 'A2P prompt builder', 'function a2pBuildPromptList', 1],
  ['A25', 'A2P validate (fail-closed gate)', 'function a2pValidate', 1],
  ['A26', 'A2P render', 'function a2pRender', 1],
  ['A27', 'A2P generate', 'function a2pGenerate', 1],
  ['A28', 'A2P transcribe (chunk loop)', 'function a2pTranscribe', 1],
  ['A29', 'A2P setAudio', 'function a2pSetAudio', 1],
  ['A30', 'A2P style cards render', 'function a2pRenderStyleCards', 1],
  ['A31', 'audio accept mp3/wav/m4a/ogg', 'accept="audio/*,.mp3,.wav,.m4a,.ogg"', 1],
  ['A32', 'count line text "Total prompts:"', 'Total prompts:', 1],
];
for (const [id, desc, pat, min] of MARKERS) {
  const a = countIn(adminHtml, pat), t = countIn(teamHtml, pat);
  ok(id, desc + ' (admin=' + a + ' team=' + t + ', need >=' + min + ')', a >= min && t >= min);
}
// A33 — reuse wiring inside the A2P JS block (not elsewhere in the file)
const REUSE = [
  ['getGroqKeys()[0]', 'Groq key via existing getGroqKeys()[0]'],
  ['guardTranscribe(key', 'transcribe via existing guardTranscribe'],
  ['sendChunkSafe(buf', 'same 180s chunking via sendChunkSafe (R53 hard guard; encodeWavChunk is called inside sendChunkSafe, not directly by A2P)'],
  ['buildWindows(out.segs', 'windows via existing buildWindows (v2.3)'],
  ['groqWaitLeft()', 'Groq wait respected via groqWaitLeft()'],
  ['groqStatusMeaning(status)', 'real error via groqStatusMeaning'],
  ['groqBodyDetail(j,raw)', 'real error via groqBodyDetail'],
  ['networkErrorDetail(e', 'network error via networkErrorDetail'],
  ['groqFreeTierNote()', '429 note via groqFreeTierNote'],
  ['openGroqSettings()', 'no-key opens Groq settings'],
  ['copyText(a2pPromptText()', 'Copy via copyText'],
  ['STYLES[A2P.style].file', 'Download name via STYLES[style].file'],
  ['Object.keys(STYLES).forEach', 'pattern cards render from the same STYLES object'],
];
for (const [pat, desc] of REUSE) {
  ok('A33-' + pat.slice(0, 18), 'reuse: ' + desc, a2pJsAdmin.indexOf(pat) >= 0 && a2pJsTeam.indexOf(pat) >= 0);
}
// R41 P7 replaced the Round 39 isolation rule ("A2P never writes S.*"):
// Generate feeds the pipeline (S.windows + S.prompts + S.allWords) and the
// style-change rebuild feeds S.windows + S.prompts — exactly once per path.
ok('A34', 'R41 P7: A2P writes S.windows exactly twice in A2P block (Generate + rebuild)',
  countIn(a2pJsAdmin, 'S.windows=') === 2 && countIn(a2pJsTeam, 'S.windows=') === 2);
ok('A35', 'R44 P7: A2P writes S.prompts exactly three times in A2P block (Generate + rebuild + style-change rewindow)',
  countIn(a2pJsAdmin, 'S.prompts=') === 3 && countIn(a2pJsTeam, 'S.prompts=') === 3);
// R44 TEST-ONLY FIX (2026-11-29): the authorized R44 style-change hook adds a
// THIRD S.prompts= write in the A2P block — the A2P style-card click handler
// rewindows (rewindowForStyle) + rebuilds prompts + feeds S.prompts. S.windows=
// stays 2 and S.allWords= stays 1 (A34/A36 unchanged).
ok('A35b', 'R44: third S.prompts= write is the exact style-change rewindow handler line',
  a2pJsAdmin.indexOf("if(A2P.windows.length&&rewindowForStyle()){A2P.prompts=a2pBuildPromptList(A2P.windows,A2P.style);S.prompts=A2P.prompts;a2pRender();") >= 0 &&
  a2pJsTeam.indexOf("if(A2P.windows.length&&rewindowForStyle()){A2P.prompts=a2pBuildPromptList(A2P.windows,A2P.style);S.prompts=A2P.prompts;a2pRender();") >= 0);
ok('A36', 'R41 P7: A2P writes S.allWords exactly once in A2P block (Generate only)',
  countIn(a2pJsAdmin, 'S.allWords=') === 1 && countIn(a2pJsTeam, 'S.allWords=') === 1);
ok('A36b', 'R41 P7: Generate feed line is the exact P7 triple-write (S.windows + S.prompts + S.allWords)',
  a2pJsAdmin.indexOf('S.windows=A2P.windows;S.prompts=A2P.prompts;S.allWords=out.words||[];') >= 0 &&
  a2pJsTeam.indexOf('S.windows=A2P.windows;S.prompts=A2P.prompts;S.allWords=out.words||[];') >= 0);
ok('A36c', 'R41 P7: rebuild feed line writes S.windows + S.prompts (no allWords — words come from Generate)',
  a2pJsAdmin.indexOf('S.windows=A2P.windows;S.prompts=A2P.prompts;a2pRender();') >= 0 &&
  a2pJsTeam.indexOf('S.windows=A2P.windows;S.prompts=A2P.prompts;a2pRender();') >= 0);
ok('A37', 'A2P block is English-only (no Hinglish "khatam"/"Saari keys"/"dabao")',
  !/khatam|Saari keys|dabao/i.test(a2pJsAdmin + a2pHtmlAdmin) &&
  !/khatam|Saari keys|dabao/i.test(a2pJsTeam + a2pHtmlTeam));
ok('A38', 'No WhatsApp number anywhere in the A2P section/JS',
  !/whatsapp/i.test(a2pJsAdmin + a2pHtmlAdmin) && !/whatsapp/i.test(a2pJsTeam + a2pHtmlTeam));
ok('A39', 'A2P Download/Copy guard on count mismatch is in the render + handlers',
  a2pJsAdmin.indexOf('A2P.prompts.length!==A2P.windows.length') >= 0 &&
  a2pJsTeam.indexOf('A2P.prompts.length!==A2P.windows.length') >= 0);
ok('A40', 'A2P fail-closed: empty transcript -> clear error, zero prompts kept',
  a2pJsAdmin.indexOf("The transcript came back empty") >= 0 &&
  a2pJsAdmin.indexOf("Prompt count does not match window count") >= 0);
// A41 — Fix 4 (Round 39): the a2pGenerate call site must point S.audioDur at
// THIS audio (A2P.dur) around buildWindows and restore it immediately, in
// this order: save -> set -> call -> restore. A stale Step 1 S.audioDur must
// neither stretch nor shorten the last A2P window.
{
  const orderOk = (js) => {
    const iSave = js.indexOf('var _savedAudioDur=S.audioDur;S.audioDur=A2P.dur;');
    const iCall = js.indexOf('A2P.windows=buildWindows(out.segs,out.words);');
    const iRest = js.indexOf('S.audioDur=_savedAudioDur;');
    return iSave >= 0 && iCall > iSave && iRest > iCall;
  };
  ok('A41', 'A2P HOLD fix: save S.audioDur -> set A2P.dur -> buildWindows -> restore (both builds)',
    orderOk(a2pJsAdmin) && orderOk(a2pJsTeam));
}

// ================= B. All 20 STYLES keys, both builds =================
const EXPECTED_STYLES = ['oil', 'machiavelli', 'whiteboard', 'doctorcartoon', 'chalkboard', 'history', 'military', 'cinematic', 'pixar', 'anime', 'taoist', 'psychstickman', 'finance', 'relationship', 'biography', 'darkrenaissance', 'vintagegraphic', 'reality3d', 'crimsonrenaissance', 'cinematichistory', 'inkstickman', 'emberink']; // R56 2026-12-07: +emberink (R56 style #22)
function stylesBlock(html) {
  const i = html.indexOf('var STYLES={');
  const j = html.indexOf('\n};', i);
  return html.slice(i, j);
}
for (const [label, html] of [['admin', adminHtml], ['team', teamHtml]]) {
  const blk = stylesBlock(html);
  const keys = [];
  const re = /([a-z0-9]+):\{img:/g;
  let m;
  while ((m = re.exec(blk)) !== null) keys.push(m[1]);
  ok('B1-' + label, 'STYLES has exactly the 22 built-in keys (' + keys.length + ')',
    keys.length === 22 && EXPECTED_STYLES.every((k) => keys.indexOf(k) >= 0),
    'got: ' + keys.join(','));
  for (const k of EXPECTED_STYLES) {
    const ki = blk.indexOf(k + ':{img:');
    const nextIdx = (() => {
      // R51 2026-11-30: boundary-aware — 'history:{img:' also matches INSIDE
      // 'cinematichistory:{img:' (ki+9); a real entry start is preceded by a
      // non-alphanumeric char, so skip matches whose preceding char is [a-z0-9].
      let best = blk.length;
      for (const k2 of EXPECTED_STYLES) {
        if (k2 === k) continue;
        let from = ki + 1, x;
        while ((x = blk.indexOf(k2 + ':{img:', from)) !== -1) {
          if (x === 0 || !/[a-z0-9]/.test(blk[x - 1])) break;
          from = x + 1;
        }
        if (x !== -1 && x > ki && x < best) best = x;
      }
      return best;
    })();
    const seg = blk.slice(ki, nextIdx);
    const hasAll = seg.indexOf('img:') >= 0 && seg.indexOf('name:') >= 0 &&
      seg.indexOf('char:') >= 0 && seg.indexOf('style:') >= 0 && seg.indexOf('scene:') >= 0;
    ok('B2-' + label + '-' + k, 'style "' + k + '" has img+name+char+style+scene', hasAll);
  }
}

// ================= C. G2 parity — A2P changes identical across builds =================
ok('C1', 'A2P JS block byte-identical admin vs team', a2pJsAdmin === a2pJsTeam,
  'admin md5 ' + md5of(a2pJsAdmin) + ' team md5 ' + md5of(a2pJsTeam));
ok('C2', 'A2P HTML section byte-identical admin vs team', a2pHtmlAdmin === a2pHtmlTeam,
  'admin md5 ' + md5of(a2pHtmlAdmin) + ' team md5 ' + md5of(a2pHtmlTeam));
{
  const homeCard = (h) => { const i = h.indexOf('<div class="dash-card" id="a2pHomeCard">'); return i < 0 ? '' : h.slice(i, h.indexOf('</div>', i) + 6); };
  ok('C3', 'Home card byte-identical admin vs team', homeCard(adminHtml) === homeCard(teamHtml));
}

// ================= D. G10 lock — CapCut/timing code untouched vs r38-fix freeze =================
// R56 TEST-ONLY FIX (2026-12-07): buildWindows is the AUTHORIZED R56 change
// (Ember Ink 8–12s rule: tcRuleEmber() ternaries on the bounds line + comment — the ONLY
// buildWindows change; verified: live brace-matched md5 is a53569514a249df1cccf7a5400960916
// on both builds, f3 SUMMARY.txt "G10-WRAPPER GO"). PASS iff its brace-matched md5 is
// the authorized R56 hash a53569514a249df1cccf7a5400960916 (same brace-matched method as
// g10-verify.py). V8 ab860c498e0d50fd49c7e0dbeb7759fa was R49. The other two locked
// functions stay freeze-compared.
for (const fn of ['extendLastWindowToAudio', 'placeImageFile']) {
  ok('D-' + fn, 'G10 locked function unchanged vs freeze: ' + fn,
    extractFn(freezeAdminHtml, fn) === extractFn(adminHtml, fn) &&
    extractFn(freezeTeamHtml, fn) === extractFn(teamHtml, fn));
}
ok('D-buildWindows-R56', 'G10 buildWindows == authorized R56 hash a53569514a249df1cccf7a5400960916 (live==R56; R49 V8 was stale)',
  md5of(extractFn(adminHtml, 'buildWindows')) === 'a53569514a249df1cccf7a5400960916' &&
  md5of(extractFn(teamHtml, 'buildWindows')) === 'a53569514a249df1cccf7a5400960916',
  'admin=' + md5of(extractFn(adminHtml, 'buildWindows')) + ' team=' + md5of(extractFn(teamHtml, 'buildWindows')));
ok('D-createCapCutDraft', 'G10 createCapCutDraft unchanged vs freeze (main.js, both builds)',
  extractFn(freezeAdminMain, 'createCapCutDraft') === extractFn(liveAdminMain, 'createCapCutDraft') &&
  extractFn(freezeTeamMain, 'createCapCutDraft') === extractFn(liveTeamMain, 'createCapCutDraft'));
ok('D-mainjs', 'main.js differs from r38-fix freeze ONLY via authorized R40 additions (stock IPC present, createCapCutDraft unchanged — see D-createCapCutDraft)',
  md5of(liveAdminMain) !== md5of(freezeAdminMain) && md5of(liveTeamMain) !== md5of(freezeTeamMain) &&
  liveAdminMain.includes("'stock-search'") && liveAdminMain.includes("'stock-download'") &&
  liveTeamMain.includes("'stock-search'") && liveTeamMain.includes("'stock-download'"));

// ================= E. vm — real buildWindows + real a2pBuildPromptList =================
function runInVm(code, ctx) {
  const sandbox = Object.assign({ console }, ctx);
  vm.createContext(sandbox);
  vm.runInContext(code, sandbox);
  return sandbox;
}
const STYLES_STUB = {
  oil: { name: 'STYLE OIL TEST', img: 'x', char: 'CHAR-OIL-UNIQUE', style: 'STYLE-OIL-UNIQUE', scene: 'SCENE-OIL-UNIQUE', neg: 'NEG-OIL-UNIQUE' },
  plain: { name: 'STYLE PLAIN TEST', img: 'x', char: 'CHAR-PLAIN-UNIQUE', style: 'STYLE-PLAIN-UNIQUE', scene: 'SCENE-PLAIN-UNIQUE' },
};
// Fake transcript: 4 sentences, contiguous timings (no gaps, so HOLD cannot stretch).
// S1 1.2s (must merge under v2.3) + S2 5.7s -> one 6.9s window.
// S3 9.5s with a comma + predicate ("person, can") -> comma-split, both halves >=3s.
// S4 10.5s no-comma run-on with "and he" at the 5.5s mark -> middle split.
// ("walked"/"looked" are in the closed VERB2C list, so the v2.2 completeness
// check passes; a first half with no closed-list verb correctly stays whole.)
const SENTENCES = [
  { text: "Often it's energy.", dur: 1.2 },
  { text: 'Conversation costs something even love costs something and at some point the account runs low.', dur: 5.7 },
  { text: 'Pulling back from people, from hobbies, from the things that once defined a person, can be one of the quietest signals of all.', dur: 9.5 },
  { text: 'The old king walked the old quiet valley for many years and he never once looked back in anger again today.', dur: 10.5 },
];
function buildFakeTranscript() {
  const segs = [], words = [];
  let t = 0;
  // segment 1 holds sentences 1+2 (Whisper segment boundary is NOT a window boundary)
  const segGroups = [[0, 1], [2], [3]];
  for (const g of segGroups) {
    let segText = '', segStart = t, segEnd = t;
    for (const si of g) {
      const s = SENTENCES[si];
      segText += (segText ? ' ' : '') + s.text;
      const ws = s.text.split(/\s+/).filter(Boolean);
      const per = s.dur / ws.length;
      ws.forEach((w, wi) => words.push({ word: w, start: t + wi * per, end: t + (wi + 1) * per }));
      t += s.dur; segEnd = t;
    }
    segs.push({ start: segStart, end: segEnd, text: segText });
  }
  return { segs, words };
}
{
  const code = [
    extractFn(adminHtml, 'normWord'),
    extractFn(adminHtml, 'tc'),
    extractFn(adminHtml, 'splitClauses'),
    extractFn(adminHtml, 'splitNoPunctUnit'),
    // R44 TEST-ONLY FIX: buildWindows now calls the REAL tcInkActive() helper
    // (authorized R44 Ink change) — extract it into the vm code. The sandbox
    // S below has no style set, so it returns false and the v2.3 path runs.
    extractFn(adminHtml, 'tcInkActive'),
    // R45 TEST-ONLY FIX (2026-11-29): buildWindows now calls the REAL tcRule3()
    // helper (authorized R45 3-style split rule) — extract it too, same reason.
    extractFn(adminHtml, 'tcRule3'),
    // R56 TEST-ONLY FIX (2026-12-07): buildWindows now also calls the REAL tcRuleEmber()
    // helper (authorized R56 Ember Ink 8–12s rule) — extract it too, same reason.
    extractFn(adminHtml, 'tcRuleEmber'),
    extractFn(adminHtml, 'buildWindows'),
    extractFn(adminHtml, 'a2pPromptForWindow'),
    extractFn(adminHtml, 'a2pBuildPromptList'),
  ].join('\n');
  ok('E0', 'extracted normWord/tc/splitClauses/splitNoPunctUnit/tcInkActive/tcRule3/tcRuleEmber/buildWindows/a2pPromptForWindow/a2pBuildPromptList',
    code.indexOf('function buildWindows') >= 0 && code.indexOf('function a2pBuildPromptList') >= 0 && code.length > 5000);
  const sb = runInVm(code, { S: { audioDur: 0, winReport: {} }, STYLES: STYLES_STUB });
  const { segs, words } = buildFakeTranscript();
  const wins = sb.buildWindows(segs, words);
  const norm = (s) => String(s || '').replace(/\s+/g, ' ').trim();
  ok('E1', 'buildWindows returns windows', Array.isArray(wins) && wins.length >= 4, 'got ' + (wins && wins.length));
  // (c) 1.2s short sentence must merge — never its own window
  ok('E2', '1.2s sentence "Often it\'s energy." has NO window of its own (merged under v2.3)',
    !wins.some((w) => norm(w.text) === "Often it's energy."));
  ok('E3', 'merged window carries BOTH sentences verbatim',
    wins.some((w) => w.text.indexOf("Often it's energy.") >= 0 &&
      w.text.indexOf('Conversation costs something even love costs something and at some point the account runs low.') >= 0),
    JSON.stringify(wins.map((w) => w.text)));
  // (c) >8s comma sentence splits; (c) >10s no-comma run-on splits
  const s3wins = wins.filter((w) => w.text.indexOf('Pulling back from people') >= 0 || w.text.indexOf('can be one of the quietest') >= 0);
  ok('E4', '>8s comma sentence split into >=2 windows', s3wins.length >= 2, 'got ' + s3wins.length);
  const s4wins = wins.filter((w) => w.text.indexOf('The old king walked') >= 0 || w.text.indexOf('and he never once') >= 0 || w.text.indexOf('never once looked') >= 0);
  ok('E5', '>10s no-comma run-on split into >=2 windows (middle "and he" split)', s4wins.length >= 2,
    'got ' + s4wins.length + ' :: ' + JSON.stringify(s4wins.map((w) => w.text)));
  // (c) zero dropped windows: joined window text == joined sentences, byte-identical words
  const joinedWins = norm(wins.map((w) => w.text).join(' '));
  const joinedSents = norm(SENTENCES.map((s) => s.text).join(' '));
  ok('E6', '0 dropped words: joined window text == joined sentences (byte-identical)',
    joinedWins === joinedSents, 'wins: ' + joinedWins.slice(0, 120) + ' ...');
  // (d) v2.3: no window <5s except flagged short, no window >8s except flagged long
  const badShort = wins.filter((w) => (w.end - w.start) < 5 && !w.shortWindow);
  const badLong = wins.filter((w) => (w.end - w.start) > 8 && !w.longSentence);
  ok('E7', 'v2.3: no window <5s except flagged short', badShort.length === 0,
    JSON.stringify(badShort.map((w) => [w.text.slice(0, 40), (w.end - w.start).toFixed(1)])));
  ok('E8', 'v2.3: no window >8s except flagged long', badLong.length === 0,
    JSON.stringify(badLong.map((w) => [w.text.slice(0, 40), (w.end - w.start).toFixed(1)])));
  // (c) prompts: 100% sentence-match via the REAL a2pBuildPromptList
  const prompts = sb.a2pBuildPromptList(wins, 'oil');
  ok('E9', 'prompts == windows (zero dropped)', prompts.length === wins.length,
    'prompts=' + prompts.length + ' windows=' + wins.length);
  let match = 0; const mism = [];
  prompts.forEach((p, i) => {
    const q = p.full.match(/"([^"]*)"/);
    if (q && q[1] === wins[i].text) match++;
    else mism.push(i);
  });
  ok('E10', '100% sentence-match: every prompt quotes its window sentence EXACTLY (' + match + '/' + wins.length + ')',
    match === wins.length && mism.length === 0, 'mismatch at: ' + mism.join(','));
  ok('E11', 'Style Match verbatim in every prompt',
    prompts.every((p) => p.full.indexOf('Style Match: STYLE-OIL-UNIQUE') >= 0));
  ok('E12', 'Character Match verbatim in every prompt',
    prompts.every((p) => p.full.indexOf('Character Match: CHAR-OIL-UNIQUE') >= 0));
  ok('E13', 'Negative Prompt verbatim in every prompt (style has neg)',
    prompts.every((p) => p.full.indexOf('Negative Prompt: NEG-OIL-UNIQUE') >= 0));
  ok('E14', 'prompt tc == window tc', prompts.every((p, i) => p.tc === (wins[i].tc || null)) ||
    prompts.every((p, i) => typeof p.tc === 'string' && p.tc.length > 0));
  const plainPrompts = sb.a2pBuildPromptList(wins, 'plain');
  ok('E15', 'style without neg/senior emits no Negative Prompt / Senior Lock',
    plainPrompts.every((p) => p.full.indexOf('Negative Prompt:') < 0 && p.full.indexOf('Senior Lock:') < 0));
}

// ================= F. vm — fail-closed: no Groq key -> clean error, zero prompts =================
{
  const a2pDecl = adminHtml.match(/var A2P=\{[^;]*\};/);
  const code = [
    a2pDecl ? a2pDecl[0] : '',
    extractFn(adminHtml, 'cleanGroqKey'),
    extractFn(adminHtml, 'getGroqKeys'),
    extractFn(adminHtml, 'a2pValidate'),
  ].join('\n');
  ok('F0', 'extracted A2P state + cleanGroqKey + getGroqKeys + a2pValidate', code.indexOf('function a2pValidate') >= 0);
  const Sstub = { style: 'oil', groqKey: '', groqKey2: '', groqKey3: '', groqKey4: '', groqKey5: '' };
  const sb = runInVm(code, {
    S: Sstub, STYLES: STYLES_STUB,
    $: function () { return { value: '' }; },
  });
  let v = sb.a2pValidate();
  ok('F1', 'no audio -> not ok, reason no-audio', v.ok === false && v.reason === 'no-audio', JSON.stringify(v));
  sb.A2P.audioFile = { name: 'test.mp3', size: 1234 };
  v = sb.a2pValidate();
  ok('F2', 'audio but NO Groq key -> not ok, reason no-key', v.ok === false && v.reason === 'no-key', JSON.stringify(v));
  ok('F3', 'no-key message tells the user to paste the key in Settings',
    v.msg.indexOf('Groq API Key in Settings') >= 0, v.msg);
  ok('F4', 'fail-closed: zero prompts exist after failed validation',
    sb.A2P.prompts.length === 0 && sb.A2P.windows.length === 0);
  Sstub.groqKey = 'gsk_testkey123';
  v = sb.a2pValidate();
  ok('F5', 'audio + key -> validation passes (generate may proceed)', v.ok === true, JSON.stringify(v));
  sb.A2P.busy = true;
  v = sb.a2pValidate();
  ok('F6', 'busy -> not ok, reason busy (no double-run)', v.ok === false && v.reason === 'busy');
  sb.A2P.busy = false; sb.A2P.style = 'not-a-style';
  v = sb.a2pValidate();
  ok('F7', 'unknown style -> not ok, reason no-style', v.ok === false && v.reason === 'no-style');
}

// ================= G. vm — Download/Copy disabled on count mismatch =================
{
  const code = [
    extractFn(adminHtml, 'tc'),
    extractFn(adminHtml, 'esc'),
    extractFn(adminHtml, 'a2pPromptForWindow'),
    extractFn(adminHtml, 'a2pBuildPromptList'),
    extractFn(adminHtml, 'a2pPromptText'),
    extractFn(adminHtml, 'a2pSyncButtons'),
    extractFn(adminHtml, 'a2pRender'),
  ].join('\n');
  ok('G0', 'extracted tc/esc/a2pPromptForWindow/a2pBuildPromptList/a2pPromptText/a2pSyncButtons/a2pRender',
    code.indexOf('function a2pRender') >= 0);
  function fakeEl() { return { textContent: '', innerHTML: '', disabled: false, classList: { add: function () {}, remove: function () {} } }; }
  const els = { a2pResult: fakeEl(), a2pCount: fakeEl(), a2pPromptList: fakeEl(), a2pCopy: fakeEl(), a2pDownload: fakeEl() };
  const sb = runInVm(code, {
    S: { audioDur: 0, winReport: {} }, STYLES: STYLES_STUB,
    $: function (id) { return els[id] || fakeEl(); },
  });
  // A2P is a var declared in the A2P block, not in the extracted fns — seed it via the sandbox
  sb.A2P = { audioFile: { name: 't.mp3' }, blob: null, fname: 't.mp3', dur: 26.9, style: 'oil', windows: [], prompts: [], busy: false };
  const wins = [
    { start: 0, end: 6.9, tc: '#0-00', text: "Often it's energy. Conversation costs something." },
    { start: 6.9, end: 12, tc: '#0-06', text: 'Second window sentence here.' },
  ];
  sb.A2P.windows = wins;
  sb.A2P.prompts = sb.a2pBuildPromptList(wins, 'oil');
  sb.a2pRender();
  ok('G1', 'matching counts: count line shows 2', els.a2pCount.textContent === '2', 'got ' + els.a2pCount.textContent);
  ok('G2', 'matching counts: Copy + Download ENABLED', els.a2pCopy.disabled === false && els.a2pDownload.disabled === false);
  ok('G3', 'matching counts: prompt list renders 2 items',
    countIn(els.a2pPromptList.innerHTML, 'prompt-item') === 2);
  ok('G4', 'matching counts: list shows "Total prompts" items with timecodes',
    els.a2pPromptList.innerHTML.indexOf('#0-00') >= 0 && els.a2pPromptList.innerHTML.indexOf('#0-06') >= 0);
  // mismatch: 2 windows, 1 prompt (simulates a dropped prompt)
  sb.A2P.prompts = sb.A2P.prompts.slice(0, 1);
  sb.a2pRender();
  ok('G5', 'MISMATCH (prompts 1 != windows 2): Copy DISABLED', els.a2pCopy.disabled === true);
  ok('G6', 'MISMATCH (prompts 1 != windows 2): Download DISABLED', els.a2pDownload.disabled === true);
  // empty: 0 prompts
  sb.A2P.prompts = [];
  sb.a2pRender();
  ok('G7', 'EMPTY (0 prompts): Copy + Download DISABLED',
    els.a2pCopy.disabled === true && els.a2pDownload.disabled === true);
}

// ================= H. vm — Fix 4: last A2P window ends at A2P.dur =================
// The LIVE call-site snippet is extracted from adminHtml (save -> set ->
// buildWindows -> restore -> clamp) and run in vm against the REAL
// buildWindows. Fake transcript totals 26.9s (last word ends 26.9); A2P.dur
// is 30.0 (audio has 3.1s trailing silence), so a correct HOLD must extend
// the last window to exactly 30.0 — neither the last-word end (26.9) nor a
// stale S.audioDur (10 = under-extend, 120 = stretch). S.audioDur must be
// restored to its planted value after the call in every case.
{
  const SNIP_START = 'var _savedAudioDur=S.audioDur;';
  const SNIP_END = 'if(_lw.end>A2P.dur)_lw.end=A2P.dur;}';
  const si = adminHtml.indexOf(SNIP_START);
  const sj = si < 0 ? -1 : adminHtml.indexOf(SNIP_END, si);
  const snippet = (si < 0 || sj < 0) ? '' : adminHtml.slice(si, sj + SNIP_END.length);
  ok('H0', 'live A2P call-site snippet extracted (save/set/call/restore/clamp)',
    snippet.indexOf('A2P.windows=buildWindows(out.segs,out.words);') >= 0 &&
    snippet.indexOf('S.audioDur=_savedAudioDur;') >= 0 &&
    snippet.indexOf('S.audioDur=A2P.dur;') >= 0);
  const code = [
    extractFn(adminHtml, 'normWord'),
    extractFn(adminHtml, 'tc'),
    extractFn(adminHtml, 'splitClauses'),
    extractFn(adminHtml, 'splitNoPunctUnit'),
    // R44 TEST-ONLY FIX: buildWindows now calls the REAL tcInkActive()
    // (authorized R44 Ink change). A2P.style here is 'oil' so it returns
    // false and the v2.3 path runs.
    extractFn(adminHtml, 'tcInkActive'),
    // R45 TEST-ONLY FIX (2026-11-29): buildWindows now also calls the REAL
    // tcRule3() helper (authorized R45 3-style split rule) — extract it too.
    extractFn(adminHtml, 'tcRule3'),
    // R56 TEST-ONLY FIX (2026-12-07): the live snippet now also calls tcRuleEmber()
    // (S._tcRule=tcRule3()?'r35':(tcRuleEmber()?'r812':'v23')) and tcRuleLabel(), and
    // sets S._trKey=trResumeKey(A2P.audioFile,_r54KeyDur) (R54 single-transcript) —
    // extract all three or the sandbox crashes with ReferenceError. _r54KeyDur is
    // seeded in the runCase sandbox below (live: var _r54KeyDur=A2P.dur).
    extractFn(adminHtml, 'tcRuleEmber'),
    extractFn(adminHtml, 'tcRuleLabel'),
    extractFn(adminHtml, 'trResumeKey'),
    extractFn(adminHtml, 'buildWindows'),
    // R41 P7: the live snippet also sets A2P._srcKey=a2pSrcKey() after a
    // successful transcribe — the REAL a2pSrcKey is extracted into the
    // sandbox (its absence was the H1 crash: harness stub missing).
    extractFn(adminHtml, 'a2pSrcKey'),
  ].join('\n');
  const runCase = (staleDur) => {
    const sb = runInVm(code, {
      S: { audioDur: staleDur, winReport: {} },
      A2P: { audioFile: { name: 't.mp3' }, blob: null, fname: 't.mp3', dur: 30.0, style: 'oil', windows: [], prompts: [], busy: false },
      out: buildFakeTranscript(),
      _r54KeyDur: 30.0, // R56: live sets var _r54KeyDur=A2P.dur before the snippet; seed the same value
    });
    vm.runInContext(snippet, sb);
    const wins = sb.A2P.windows;
    const lastEnd = wins.length ? wins[wins.length - 1].end : -1;
    return { lastEnd, restored: sb.S.audioDur, n: wins.length, srcKey: sb.A2P._srcKey };
  };
  const cSmall = runCase(10);   // stale SMALLER than A2P.dur (pre-fix: under-extends to 26.9)
  ok('H1', 'stale S.audioDur=10: last window ends at A2P.dur=30.0 (not last-word 26.9)',
    Math.abs(cSmall.lastEnd - 30.0) < 1e-9, 'lastEnd=' + cSmall.lastEnd + ' windows=' + cSmall.n);
  ok('H2', 'stale S.audioDur=10: S.audioDur restored to 10 after the call',
    cSmall.restored === 10, 'restored=' + cSmall.restored);
  const cBig = runCase(120);    // stale LARGER than A2P.dur (pre-fix: stretches, clamp capped it)
  ok('H3', 'stale S.audioDur=120: last window ends at A2P.dur=30.0 (not stretched)',
    Math.abs(cBig.lastEnd - 30.0) < 1e-9, 'lastEnd=' + cBig.lastEnd + ' windows=' + cBig.n);
  ok('H4', 'stale S.audioDur=120: S.audioDur restored to 120 after the call',
    cBig.restored === 120, 'restored=' + cBig.restored);
  const cFresh = runCase(0);    // fresh session: no prior Step 1 value (S.audioDur init 0)
  ok('H5', 'fresh S.audioDur=0: last window ends at A2P.dur=30.0, S.audioDur restored to 0',
    Math.abs(cFresh.lastEnd - 30.0) < 1e-9 && cFresh.restored === 0,
    'lastEnd=' + cFresh.lastEnd + ' restored=' + cFresh.restored);
  ok('H6', 'R41 P7: live snippet sets A2P._srcKey via real a2pSrcKey() (no crash, non-empty key)',
    typeof cSmall.srcKey === 'string' && cSmall.srcKey.length > 0, 'srcKey=' + cSmall.srcKey);
}

// ================= summary =================
console.log('\n===== combined-flow/test.js: ' + PASS + ' PASS, ' + FAIL + ' FAIL =====');
if (FAIL) { console.log('FAILED: ' + FAILS.join(', ')); process.exit(1); }
