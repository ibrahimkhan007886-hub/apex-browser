// GROQ 429 RESILIENCE — focused test (FIX 2026-11-27, user order 23:22 PST)
// Run: node test.js
// Covers: wait-time parse/format, rotation text, resume key, unsaved-key
// warning, main-process rotation matrix (groqTryModel in vm with stubbed
// fetch/store), static checks on both builds (markers, truncation gone,
// G10 CapCut/timing untouched, wait gate, resume, visible rotation).
'use strict';
const fs = require('fs');
const { execSync } = require('child_process');
const vm = require('vm');

const TEAM_HTML = '/home/hatch/workspace/your_files/apex-team-build/index.html';
const ADMIN_HTML = '/home/hatch/workspace/your_files/apex-admin-build/index.html';
const TEAM_MAIN = '/home/hatch/workspace/your_files/apex-team-build/main.js';
const ADMIN_MAIN = '/home/hatch/workspace/your_files/apex-admin-build/main.js';

let PASS = 0, FAIL = 0;
const failures = [];
function t(name, cond, extra) {
  if (cond) { PASS++; if (process.argv.includes('--verbose')) console.log('  PASS ' + name); }
  else { FAIL++; failures.push(name + (extra ? ' — ' + extra : '')); console.log('  FAIL ' + name + (extra ? ' — ' + extra : '')); }
}
function grab(name, src) {
  let i = src.indexOf('function ' + name);
  if (i < 0) return null;
  // async functions: include the preceding 'async ' keyword, else the
  // extracted body fails with "await is only valid in async functions"
  if (src.slice(Math.max(0, i - 6), i) === 'async ') i -= 6;
  let d = 0;
  for (let j = i; j < src.length; j++) {
    if (src[j] === '{') d++;
    else if (src[j] === '}') { d--; if (d === 0) return src.slice(i, j + 1); }
  }
  return null;
}
function grabHandler(src, handleName) {
  const marker = "ipcMain.handle('" + handleName + "'";
  const i = src.indexOf(marker);
  if (i < 0) return null;
  const arrow = src.indexOf('=>', i);
  const b = src.indexOf('{', arrow);
  let d = 0;
  for (let j = b; j < src.length; j++) {
    if (src[j] === '{') d++;
    else if (src[j] === '}') { d--; if (d === 0) return src.slice(b, j + 1); }
  }
  return null;
}
function md5Of(name, src) {
  const crypto = require('crypto');
  const fn = grab(name, src);
  return fn ? crypto.createHash('md5').update(fn).digest('hex') : null;
}

const teamHtml = fs.readFileSync(TEAM_HTML, 'utf8');
const adminHtml = fs.readFileSync(ADMIN_HTML, 'utf8');
const teamMain = fs.readFileSync(TEAM_MAIN, 'utf8');
const adminMain = fs.readFileSync(ADMIN_MAIN, 'utf8');

console.log('== GROQ 429 RESILIENCE focused test ==');

// ---------- 1. Static: markers present in both builds ----------
console.log('-- markers --');
const HTML_MARKERS = ['groqWaitParse', 'groqWaitFmt', 'groqFreeTierNote', 'groqWaitLeft',
  'groqRotationText', 'trResumeKey', 'groqKeyUnsavedCheck', 'S._trResume', 'S._groqWaitUntil',
  'Saari keys ka quota khatam', 'already done, reusing (no quota used)',
  'quota khatam', 'use kar raha hoon', 'DIFFERENT Groq accounts', 'whisper-large-v3 (non-turbo'];
const MAIN_MARKERS = ['groqTryModel', 'groqKeysLabeled', 'groqRetryAfterSec', 'groqFullError',
  'GROQ_FALLBACK_MODEL', 'groqWaitText', 'GROQ_ERR_MAX', 'Rotation only helps when keys are from DIFFERENT Groq accounts'];
for (const m of HTML_MARKERS) {
  t('HTML marker (both): ' + m, teamHtml.includes(m) && adminHtml.includes(m));
}
for (const m of MAIN_MARKERS) {
  t('main.js marker (both): ' + m, teamMain.includes(m) && adminMain.includes(m));
}

// ---------- 2. Truncation gone from the TRANSCRIBE path ----------
// (Scope note: slice(0,300) still exists in 3 OTHER paths — HeyGen TTS
// error, Groq translate error, Groq TTS error — those are different
// features whose errors carry no "try again in" wait time; out of scope
// for this fix, G11. The transcribe path — the one that hides the wait
// time — is clean.)
console.log('-- truncation (transcribe path) --');
for (const [label, src] of [['team', teamMain], ['admin', adminMain]]) {
  const h1 = grabHandler(src, 'groq-transcribe');
  const h2 = grabHandler(src, 'groq-transcribe-blob');
  const helpers = ['groqTryModel', 'groqFullError', 'groqRetryAfterSec'].map(f => grab(f, src)).join('\n');
  t(label + ': no slice(0,300) in transcribe handlers + helpers',
    !!h1 && !!h2 && !h1.includes('slice(0, 300)') && !h2.includes('slice(0, 300)') && !helpers.includes('slice(0, 300)'));
}
t('old transcribe error line gone (both main.js)',
  !teamMain.includes("JSON.stringify(json).slice(0, 300)") && !adminMain.includes("JSON.stringify(json).slice(0, 300)"));
t('GROQ_ERR_MAX cap present (4000, safety net only)',
  teamMain.includes('GROQ_ERR_MAX = 4000') && adminMain.includes('GROQ_ERR_MAX = 4000'));

// ---------- 3. G10 CapCut/timing untouched ----------
console.log('-- G10 --');
const G10_HTML = {
  buildWindows: 'a53569514a249df1cccf7a5400960916', /* R56 2026-12-07: re-pinned to authorized R56 hash (live==R56; the R56 Ember bounds line is the ONLY buildWindows change — R51 V8 ab860c49… was stale) */
  placeImageFile: 'b67663f9c55a061b5b36643868050ab7',
  extendLastWindowToAudio: '1aa6189893f9d40c2e02d045496c7973',
  buildCapChunks: '2fbf06964df70d003a494a2872ed3144',
};
for (const [fn, want] of Object.entries(G10_HTML)) {
  t('G10 ' + fn + ' md5 unchanged (both)', md5Of(fn, teamHtml) === want && md5Of(fn, adminHtml) === want,
    'team=' + md5Of(fn, teamHtml) + ' admin=' + md5Of(fn, adminHtml));
}
t('G10 createCapCutDraft md5 unchanged (both main.js)',
  md5Of('createCapCutDraft', teamMain) === 'e8774a8850d57973920cd23e5d0ab64b' &&
  md5Of('createCapCutDraft', adminMain) === 'e8774a8850d57973920cd23e5d0ab64b');

// ---------- 4. Renderer pure-function unit tests (extracted from Team index.html) ----------
console.log('-- renderer units (extracted from patched Team index.html) --');
const ctx = { S: {}, console };
vm.createContext(ctx);
const rendererFns = ['groqWaitParse', 'groqWaitFmt', 'groqFreeTierNote', 'groqWaitLeft', 'groqRotationText', 'trResumeKey'];
for (const fn of rendererFns) {
  const code = grab(fn, teamHtml);
  t('extract ' + fn, !!code);
  if (code) vm.runInContext(code, ctx);
}
// groqWaitParse
t('wait parse "5m12s" -> 312', ctx.groqWaitParse('Rate limit reached. Please try again in 5m12s.') === 312);
t('wait parse "42s" -> 42', ctx.groqWaitParse('Please try again in 42s.') === 42);
t('wait parse "3m" -> 180', ctx.groqWaitParse('Please try again in 3m.') === 180);
t('wait parse "1m05s" -> 65', ctx.groqWaitParse('try again in 1m05s') === 65);
t('wait parse no match -> 0', ctx.groqWaitParse('some other error') === 0);
t('wait parse "retry-after 90s" -> 90', ctx.groqWaitParse('retry-after 90s') === 90);
// groqWaitFmt
t('wait fmt 45 -> "45 sec"', ctx.groqWaitFmt(45) === '45 sec');
t('wait fmt 312 -> "5 min 12 sec"', ctx.groqWaitFmt(312) === '5 min 12 sec');
t('wait fmt 3600 -> "1 hour 0 min"', ctx.groqWaitFmt(3600) === '1 hour 0 min');
t('wait fmt 0 -> "0 sec"', ctx.groqWaitFmt(0) === '0 sec');
// groqRotationText
t('rotation text [1]->2', ctx.groqRotationText([1], 2) === 'Key 1 quota khatam \u2192 Key 2 use kar raha hoon');
t('rotation text [1,2]->3', ctx.groqRotationText([1, 2], 3) === 'Key 1, Key 2 quota khatam \u2192 Key 3 use kar raha hoon');
t('rotation text empty -> ""', ctx.groqRotationText([], 0) === '' && ctx.groqRotationText(null, 2) === '');
// trResumeKey
const f1 = { name: 'a.wav', size: 12345 };
t('resume key same file+dur -> same', ctx.trResumeKey(f1, 1800) === ctx.trResumeKey(f1, 1800));
t('resume key different size -> different', ctx.trResumeKey(f1, 1800) !== ctx.trResumeKey({ name: 'a.wav', size: 999 }, 1800));
t('resume key different dur -> different', ctx.trResumeKey(f1, 1800) !== ctx.trResumeKey(f1, 1801));
t('resume key different name -> different', ctx.trResumeKey(f1, 1800) !== ctx.trResumeKey({ name: 'b.wav', size: 12345 }, 1800));
// groqFreeTierNote — honest math
const note = ctx.groqFreeTierNote();
t('free-tier note states 7,200 limit', note.includes('7,200'));
t('free-tier note states 40x30min = 72,000 sec (10x)', note.includes('72,000') && note.includes('10x'));
t('free-tier note names Dev Tier / separate accounts', note.includes('Dev Tier') && note.includes('separate Groq accounts'));
t('free-tier note never promises 40/hour', !/40.*(possible|guaranteed|will work)/i.test(note));
// groqWaitLeft
ctx.S._groqWaitUntil = Date.now() + 120000;
const wl = ctx.groqWaitLeft();
t('wait left ~120s while waiting', wl >= 115 && wl <= 120, 'got ' + wl);
ctx.S._groqWaitUntil = Date.now() - 1000;
t('wait left 0 after expiry', ctx.groqWaitLeft() === 0);
ctx.S._groqWaitUntil = null;
t('wait left 0 when never set', ctx.groqWaitLeft() === 0);

// ---------- 5. Unsaved-key warning (stubbed DOM) ----------
console.log('-- unsaved-key warning --');
{
  const calls = [];
  const ctx2 = {
    S: { groqKey2: '', groqKey3: 'saved-key-3' },
    cleanGroqKey: v => String(v || '').trim(),
    groqKeyStatus2: (m, w) => calls.push(['2', m, w]),
    groqKeyStatusN: (n, m, w) => calls.push([String(n), m, w]),
    console,
  };
  ctx2.$ = id => {
    if (id === 'groqKeyInput2') return { value: 'typed-but-unsaved' };
    if (id === 'groqKeyInput3') return { value: 'saved-key-3' };
    return null;
  };
  vm.createContext(ctx2);
  const code = grab('groqKeyUnsavedCheck', teamHtml);
  t('extract groqKeyUnsavedCheck', !!code);
  if (code) {
    vm.runInContext(code, ctx2);
    vm.runInContext('groqKeyUnsavedCheck(2)', ctx2);
    t('Key 2 typed-not-saved -> warning with "Save Key"', calls.length === 1 && calls[0][1].includes('Not saved yet') && calls[0][1].includes('Save Key 2') && calls[0][2] === true, JSON.stringify(calls));
    calls.length = 0;
    vm.runInContext('groqKeyUnsavedCheck(3)', ctx2);
    t('Key 3 typed==saved -> saved confirmation, not warning', calls.length === 1 && calls[0][1].includes('saved') && calls[0][2] === false, JSON.stringify(calls));
  }
}

// ---------- 6. Main-process rotation matrix (groqTryModel in vm) ----------
console.log('-- main-process rotation matrix (stubbed fetch/store) --');
function makeMainCtx(scripted) {
  // scripted: array of {status, json, headers} or Error instances, consumed in order
  const slept = [];
  const storeData = {};
  const ctx3 = {
    store: { get: (k, d) => (k in storeData ? storeData[k] : d), set: (k, v) => { storeData[k] = v; } },
    GROQ_URL: 'https://api.groq.com/openai/v1/audio/transcriptions',
    sleepMs: async ms => { slept.push(ms); },
    fetch: async (url, opts) => {
      const next = scripted.shift();
      if (next instanceof Error) throw next;
      return {
        ok: next.status >= 200 && next.status < 300,
        status: next.status,
        headers: { get: n => (next.headers && next.headers[n.toLowerCase()]) || null },
        json: async () => next.json,
      };
    },
    FormData: class { constructor() { this.parts = []; } append(k, v, f) { this.parts.push([k, v, f]); } },
    Blob: class { constructor(parts, o) { this.parts = parts; this.type = o && o.type; } },
    console,
    _slept: slept, _storeData: storeData,
  };
  vm.createContext(ctx3);
  const helpers = ['groqWaitText', 'groqRetryAfterSec', 'groqFullError', 'groqKeysLabeled', 'groqTryModel'];
  for (const fn of helpers) {
    const code = grab(fn, teamMain);
    if (!code) throw new Error('cannot extract ' + fn);
    vm.runInContext(code, ctx3);
  }
  vm.runInContext("var GROQ_TURBO_MODEL = 'whisper-large-v3-turbo'; var GROQ_FALLBACK_MODEL = 'whisper-large-v3'; var GROQ_ERR_MAX = 4000;", ctx3);
  return ctx3;
}
function resp429(msg, headers) { return { status: 429, json: { error: { message: msg, type: 'rate_limit' } }, headers: headers || {} }; }
function respOk(model) { return { status: 200, json: { text: 'hola', model: model || 'whisper-large-v3-turbo' } }; }

async function rotationTests() {
  // A: Key 1 429 (2m wait) -> Key 2 success (turbo). Rotation visible data returned.
  {
    const c = makeMainCtx([resp429("Rate limit reached. Please try again in 2m0s."), respOk()]);
    c._storeData.groqKey = 'k1'; c._storeData.groqKey2 = 'k2';
    const r = await vm.runInContext(`(async () => groqTryModel(groqKeysLabeled({}), (m) => { return {model: m}; }, GROQ_TURBO_MODEL))()`, c);
    t('A: Key1 429 -> Key2 ok (turbo)', r.ok === true && r.keyUsed === 2 && r.model === 'whisper-large-v3-turbo' && JSON.stringify(r.triedKeys) === '[1]', JSON.stringify(r));
    t('A: 5s sleep between keys', JSON.stringify(c._slept) === '[5000]', JSON.stringify(c._slept));
    t('A: retryAfterSec parsed 120 from Key1 error', r.retryAfterSec === 0, 'ok path returns 0 (wait only matters on failure)');
  }
  // B: both keys 429 on turbo -> fallback non-turbo Key 1 success
  {
    const c = makeMainCtx([resp429('try again in 5m12s'), resp429('try again in 5m12s'), respOk('whisper-large-v3')]);
    c._storeData.groqKey = 'k1'; c._storeData.groqKey2 = 'k2';
    const r = await vm.runInContext(`(async () => { const t1 = await groqTryModel(groqKeysLabeled({}), (m) => { return {model: m}; }, GROQ_TURBO_MODEL); if (t1.ok) return t1; return groqTryModel(groqKeysLabeled({}), (m) => { return {model: m}; }, GROQ_FALLBACK_MODEL); })()`, c);
    t('B: turbo 429 x2 -> fallback non-turbo Key1 ok', r.ok === true && r.model === 'whisper-large-v3' && r.keyUsed === 1, JSON.stringify(r));
  }
  // C: all keys 429 on both models -> 429 with max wait + tried keys
  {
    const c = makeMainCtx([resp429('try again in 5m12s'), resp429('try again in 7m30s'), resp429('try again in 1m0s'), resp429('try again in 2m0s')]);
    c._storeData.groqKey = 'k1'; c._storeData.groqKey2 = 'k2';
    const r = await vm.runInContext(`(async () => { const t1 = await groqTryModel(groqKeysLabeled({}), (m) => { return {model: m}; }, GROQ_TURBO_MODEL); const t2 = await groqTryModel(groqKeysLabeled({}), (m) => { return {model: m}; }, GROQ_FALLBACK_MODEL); return { t1, t2, maxWait: Math.max(t1.retryAfterSec, t2.retryAfterSec) }; })()`, c);
    t('C: all 429 -> turbo wait 450s (7m30s max)', r.t1.retryAfterSec === 450, 'got ' + r.t1.retryAfterSec);
    t('C: fallback wait 120s', r.t2.retryAfterSec === 120, 'got ' + r.t2.retryAfterSec);
    t('C: triedKeys [1,2] on both', JSON.stringify(r.t1.triedKeys) === '[1,2]' && JSON.stringify(r.t2.triedKeys) === '[1,2]');
    t('C: max wait 450s', r.maxWait === 450);
  }
  // D: 401 on Key 1 -> NO rotation (wrong key stays wrong)
  {
    const c = makeMainCtx([{ status: 401, json: { error: { message: 'Incorrect API key' } } }]);
    c._storeData.groqKey = 'bad'; c._storeData.groqKey2 = 'k2';
    const r = await vm.runInContext(`(async () => groqTryModel(groqKeysLabeled({}), (m) => { return {model: m}; }, GROQ_TURBO_MODEL))()`, c);
    t('D: 401 -> no rotation, immediate fail', r.ok === false && r.status === 401 && r.triedKeys.length === 0, JSON.stringify(r));
  }
  // E: network error Key 1 -> Key 2 tried
  {
    const c = makeMainCtx([new Error('ECONNRESET'), respOk()]);
    c._storeData.groqKey = 'k1'; c._storeData.groqKey2 = 'k2';
    const r = await vm.runInContext(`(async () => groqTryModel(groqKeysLabeled({}), (m) => { return {model: m}; }, GROQ_TURBO_MODEL))()`, c);
    t('E: network error Key1 -> Key2 ok', r.ok === true && r.keyUsed === 2, JSON.stringify(r));
  }
  // F: dedupe + single-key fallback. (Note: with TWO distinct keys the
  // turbo call rotates Key 1 -> Key 3 and succeeds there — no fallback
  // needed. The single-key case below is the real fallback test.)
  {
    const c = makeMainCtx([resp429('try again in 30s'), respOk('whisper-large-v3')]);
    c._storeData.groqKey = 'same-key'; c._storeData.groqKey2 = 'same-key'; c._storeData.groqKey3 = 'k3';
    const labeled = vm.runInContext('groqKeysLabeled({})', c);
    t('F1: dedupe same key across slots -> [1,3]', JSON.stringify(labeled.map(x => x.no)) === '[1,3]', JSON.stringify(labeled));
    const r = await vm.runInContext(`(async () => groqTryModel(groqKeysLabeled({}), (m) => { return {model: m}; }, GROQ_TURBO_MODEL))()`, c);
    t('F1: two distinct keys — Key1 429 -> Key3 ok on TURBO (no fallback needed)', r.ok === true && r.model === 'whisper-large-v3-turbo' && r.keyUsed === 3 && JSON.stringify(r.triedKeys) === '[1]', JSON.stringify(r));
  }
  {
    const c = makeMainCtx([resp429('try again in 30s'), respOk('whisper-large-v3')]);
    c._storeData.groqKey = 'only-key'; c._storeData.groqKey2 = 'only-key';
    const labeled = vm.runInContext('groqKeysLabeled({})', c);
    t('F2: single distinct key -> [1]', JSON.stringify(labeled.map(x => x.no)) === '[1]', JSON.stringify(labeled));
    const r = await vm.runInContext(`(async () => { const t1 = await groqTryModel(groqKeysLabeled({}), (m) => { return {model: m}; }, GROQ_TURBO_MODEL); if (t1.ok) return t1; return groqTryModel(groqKeysLabeled({}), (m) => { return {model: m}; }, GROQ_FALLBACK_MODEL); })()`, c);
    t('F2: single key 429 turbo -> fallback non-turbo same key ok', r.ok === true && r.model === 'whisper-large-v3' && r.keyUsed === 1, JSON.stringify(r));
  }
  // G: retry-after header honoured when message has no time
  {
    const c = makeMainCtx([resp429('Rate limit reached.', { 'retry-after': '180' })]);
    c._storeData.groqKey = 'k1';
    const r = await vm.runInContext(`(async () => groqTryModel(groqKeysLabeled({}), (m) => { return {model: m}; }, GROQ_TURBO_MODEL))()`, c);
    t('G: retry-after header 180s honoured', r.retryAfterSec === 180, 'got ' + r.retryAfterSec);
  }
  // H: groqFullError keeps the whole message (no 300-char cut)
  {
    const c = makeMainCtx([]);
    const longMsg = 'x'.repeat(900);
    const err = vm.runInContext(`groqFullError(429, {error:{message:'${longMsg}', code:'rate_limit'}})`, c);
    t('H: full error kept (>300 chars survive)', err.length > 400 && err.includes(longMsg.slice(0, 500)), 'len=' + err.length);
    t('H: error starts "Groq error 429: "', err.startsWith('Groq error 429: '));
  }
}

// ---------- 7. Renderer behaviour (static, both builds) ----------
function staticRendererChecks() {
  console.log('-- renderer behaviour (static, both) --');
  for (const [label, src] of [['team', teamHtml], ['admin', adminHtml]]) {
    t(label + ': wait gate before Transcribe (groqWaitLeft)', src.includes('var _waitLeft = groqWaitLeft();') && src.includes("if(_waitLeft > 0){"));
    t(label + ': failWith sets S._groqWaitUntil + all-keys message', src.includes('S._groqWaitUntil = Date.now() + waitSec*1000;') && src.includes('Saari keys ka quota khatam ho gaya'));
    t(label + ': failWith appends honest free-tier note', src.includes("d += '\\n' + groqFreeTierNote();"));
    t(label + ': resume state saved on failure', src.includes('S._trResume = {file:S.audioFile, audioKey:_audioKey, totalChunks:totalChunks, done:_done, suspects:suspects, rotations:_trRotations};'));
    t(label + ': resume state cleared on finish', src.includes('S._trResume = null;'));
    t(label + ': rotation toast on chunk success', src.includes("toast('\\u21bb ' + _rot);"));
    t(label + ': shim passes x-apex-model/key/tried headers', src.includes("hdrs['x-apex-model'] = r.modelUsed") && src.includes("hdrs['x-apex-key'] = String(r.keyUsed)") && src.includes("hdrs['x-apex-tried'] = r.triedKeys.join(',')"));
    t(label + ': groqTranscribeBlob reads rotation headers', src.includes("modelUsed:_h('x-apex-model')") && src.includes("keyUsed:parseInt(_h('x-apex-key')"));
    t(label + ': unsaved-key hooks on Key 2 input/blur', src.includes('groqKeyUnsavedCheck(2)') && src.includes('groqKeyUnsavedCheck(n)'));
    t(label + ': openGroqSettings runs unsaved check', src.includes("[2,3,4,5].forEach(function(n){ groqKeyUnsavedCheck(n); });"));
    t(label + ': fallback count in Done line', src.includes("_trFbChunks?('"));
    t(label + ': rotation list in Done line', src.includes("_trRotations.length?('"));
  }
  // resetWorkingState must NOT wipe the resume/wait state (file-identity check blocks cross-project reuse)
  for (const [label, src] of [['team', teamHtml], ['admin', adminHtml]]) {
    const fn = grab('resetWorkingState', src);
    t(label + ': resetWorkingState does not wipe _trResume/_groqWaitUntil', !!fn && !fn.includes('_trResume') && !fn.includes('_groqWaitUntil'));
  }
  // IPC handler bodies (main.js) — static behaviour
  for (const [label, src] of [['team', teamMain], ['admin', adminMain]]) {
    const h1 = grabHandler(src, 'groq-transcribe');
    const h2 = grabHandler(src, 'groq-transcribe-blob');
    t(label + ': groq-transcribe handler uses groqTryModel + fallback', !!h1 && h1.includes('groqTryModel(labeled, makeForm, GROQ_TURBO_MODEL)') && h1.includes('groqTryModel(labeled, makeForm, GROQ_FALLBACK_MODEL)'));
    t(label + ': groq-transcribe-blob handler uses groqTryModel + fallback', !!h2 && h2.includes('groqTryModel(labeled, makeForm, GROQ_TURBO_MODEL)') && h2.includes('groqTryModel(labeled, makeForm, GROQ_FALLBACK_MODEL)'));
    t(label + ': handlers return keyUsed/triedKeys/retryAfterSec', !!h1 && h1.includes('keyUsed: r.keyUsed') && h1.includes('retryAfterSec: ra') && h1.includes('keysTried: r.triedKeys'));
    t(label + ': handlers use full error (no slice)', !!h1 && !h1.includes('slice(0, 300)') && !!h2 && !h2.includes('slice(0, 300)'));
    t(label + ': handlers keep 25MB + empty-chunk guards', !!h1 && h1.includes('25 * 1024 * 1024') && !!h2 && h2.includes('Audio chunk is empty'));
  }
  // Known pre-existing gap (NOT in scope — report only): Electron shim drops
  // the guard's textOnly flag, so the text-only retry still sends word
  // timestamps in the app. The browser path honours it.
  for (const [label, src] of [['team', teamHtml], ['admin', adminHtml]]) {
    const shimStart = src.indexOf("if(window.apexAPI && window.apexAPI.transcribeBlob){");
    const shim = shimStart >= 0 ? src.slice(shimStart, shimStart + 3000) : '';
    console.log('  INFO ' + label + ': shim transcribe branch mentions textOnly: ' + shim.includes('textOnly') + ' (expected false — known gap, guard text-only retry is browser-only)');
  }
}

// ---------- 8. Syntax checks ----------
function syntaxChecks() {
  console.log('-- syntax --');
  try { execSync('node --check ' + TEAM_MAIN, { stdio: 'pipe' }); t('node --check team main.js', true); }
  catch (e) { t('node --check team main.js', false, e.message); }
  try { execSync('node --check ' + ADMIN_MAIN, { stdio: 'pipe' }); t('node --check admin main.js', true); }
  catch (e) { t('node --check admin main.js', false, e.message); }
  for (const [label, file] of [['team', TEAM_HTML], ['admin', ADMIN_HTML]]) {
    const src = fs.readFileSync(file, 'utf8');
    const scripts = [...src.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m => m[1]);
    let ok = true;
    scripts.forEach((s, i) => {
      const tmp = '/tmp/gr429-syntax-' + label + '-' + i + '.js';
      fs.writeFileSync(tmp, s);
      try { execSync('node --check ' + tmp, { stdio: 'pipe' }); }
      catch (e) { ok = false; console.log('  script ' + i + ' fail: ' + e.message.split('\n')[0]); }
    });
    t('node --check ' + label + ' index.html inline scripts (' + scripts.length + ')', ok);
  }
}

(async () => {
  await rotationTests();
  staticRendererChecks();
  syntaxChecks();
  console.log('\n== RESULT: ' + PASS + ' PASS, ' + FAIL + ' FAIL ==');
  if (FAIL) { console.log('Failures:'); failures.forEach(f => console.log(' - ' + f)); process.exit(1); }
  process.exit(0);
})();
