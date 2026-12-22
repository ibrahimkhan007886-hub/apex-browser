// VOICE BOXES — Round 36 (v1.0.7) — test for apex-agents/voice-boxes/patch.py
// Run: node test.js   (exit 0 = all pass)
// Applies the patch IN MEMORY: for each build, if the live index.html is already
// patched it is used as-is; otherwise it is copied to /tmp and patch.py runs on
// the copy — live source is never written by this test. Then:
//   (a) static markers in the patched source (both builds),
//   (b) G10 md5s (CapCut/timing untouched) + untouched voice helpers + inline-script
//       syntax + main.js untouched by the patch,
//   (c) extract-and-vm behavioural tests with a fake DOM:
//       three boxes (38 Edge + 8 Groq + 2 HeyGen = 48), box clicks set the single
//       generation voice value, HeyGen box key-gated by voice group, duplicate
//       values (troy/austin) mark both labels,
//   (d) extract-and-vm GENERATION-LOCK tests running the REAL btnGroqTTS handler:
//       Edge voice is never switched; Groq voice + non-English + Gemini key
//       ERRORS naming the voice; a Gemini-provider chunk aborts the generation;
//       happy-path Groq passes the exact voice through; HeyGen without a key
//       errors instead of calling HeyGen.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { execFileSync, spawnSync } = require('child_process');
const vm = require('vm');

const DIR = '/home/hatch/workspace/apex-agents/voice-boxes';
const PATCH = path.join(DIR, 'patch.py');
const BUILDS = [
  '/home/hatch/workspace/your_files/apex-admin-build',
  '/home/hatch/workspace/your_files/apex-team-build',
];
const TMP = '/tmp/voice-boxes-test';
let pass = 0, fail = 0;
function check(label, ok, extra) {
  if (ok) { pass++; console.log('PASS', label, extra || ''); }
  else { fail++; console.log('FAIL', label, extra || ''); }
}
function md5(s) { return crypto.createHash('md5').update(s, 'utf8').digest('hex'); }

// String/comment-aware brace matcher: returns the function text starting at
// `start` (index of `function NAME` or `async function`), or '' if unbalanced.
function sliceBalanced(src, start) {
  const i = src.indexOf('{', start);
  if (i < 0) return '';
  let d = 0, inStr = null, inLine = false, inBlock = false;
  for (let j = i; j < src.length; j++) {
    const c = src[j], n = src[j + 1];
    if (inLine) { if (c === '\n') inLine = false; continue; }
    if (inBlock) { if (c === '*' && n === '/') { inBlock = false; j++; } continue; }
    if (inStr) { if (c === '\\') { j++; continue; } if (c === inStr) inStr = null; continue; }
    if (c === '/' && n === '/') { inLine = true; continue; }
    if (c === '/' && n === '*') { inBlock = true; continue; }
    if (c === "'" || c === '"' || c === '`') { inStr = c; continue; }
    if (c === '{') d++;
    else if (c === '}') { d--; if (d === 0) return src.slice(start, j + 1); }
  }
  return '';
}
function grabFunction(src, name) {
  const m = new RegExp('function ' + name + '\\s*\\(').exec(src);
  if (!m) return '';
  return sliceBalanced(src, m.index);
}
// Plain brace counter, same as export-circle/test.js (proven against the G10
// baselines). The baselines above were recorded with THIS counter, so md5
// comparisons must use it — the string-aware slicer above can legitimately
// return a different (more correct) span for functions whose strings contain
// braces, which would false-fail the unchanged checks.
function plainGrab(name, src) {
  const i = src.indexOf('function ' + name);
  if (i < 0) return '';
  let d = 0;
  for (let j = i; j < src.length; j++) {
    if (src[j] === '{') d++;
    else if (src[j] === '}') { d--; if (d === 0) return src.slice(i, j + 1); }
  }
  return src.slice(i);
}

// Pre-patch baselines (recorded 2026-11-28 from live source, before patch.py ran;
// this patch touches none of these functions).
// R56 TEST-ONLY FIX (2026-12-07): buildWindows re-pinned to the authorized R56 hash
// a53569514a249df1cccf7a5400960916 (live==R56; the R56 Ember bounds line is the ONLY
// buildWindows change — the R44 V6 a53d88b1… pin was stale).
const G10_INDEX = {
  buildWindows: 'a53569514a249df1cccf7a5400960916', /* R56 authorized: Ember ternary */
  placeImageFile: 'b67663f9c55a061b5b36643868050ab7',
  extendLastWindowToAudio: '1aa6189893f9d40c2e02d045496c7973',
  buildCapChunks: '2fbf06964df70d003a494a2872ed3144',
};
const G10_MAIN = { createCapCutDraft: 'e8774a8850d57973920cd23e5d0ab64b' };
const UNTOUCHED_VOICE = {
  fillVoices: '28c54ed559f3dd6145aa323819af16c3',
  syncVoice: 'c4ed1a1a30cfa3773d97ce77100da226',
  fillVoiceSelect: '3f0397547227db4a2256f1b2c0b9f0d2',
  voiceListForMode: 'f179e544203a63109f4e8c290e2c0788',
};

function patchedSource(dir) {
  const live = fs.readFileSync(path.join(dir, 'index.html'), 'utf8');
  if (live.includes('VOICE_BOXES_R36')) return live; // already patched on disk
  const tag = path.basename(dir);
  const tmpDir = path.join(TMP, tag);
  fs.mkdirSync(tmpDir, { recursive: true });
  fs.writeFileSync(path.join(tmpDir, 'index.html'), live);
  fs.writeFileSync(path.join(tmpDir, 'package.json'), fs.readFileSync(path.join(dir, 'package.json'), 'utf8'));
  const r = spawnSync('python3', [PATCH, tmpDir], { encoding: 'utf8' });
  if (r.status !== 0) throw new Error('patch.py failed on temp copy of ' + tag + ': ' + (r.stderr || r.stdout));
  return fs.readFileSync(path.join(tmpDir, 'index.html'), 'utf8');
}

// ---- fake DOM: enough of the browser for the voice code + the TTS handler ----
function makeEl(tag, id) {
  const cls = new Set();
  const listeners = {};
  const el = {
    tagName: (tag || 'div').toUpperCase(), id: id || '', children: [],
    style: {}, textContent: '', title: '', value: '', disabled: false, type: '',
    _html: '', _attrs: {},
    classList: {
      add: (c) => cls.add(c), remove: (c) => cls.delete(c),
      toggle: (c, f) => { if (f === undefined) { cls.has(c) ? cls.delete(c) : cls.add(c); } else if (f) cls.add(c); else cls.delete(c); },
      contains: (c) => cls.has(c),
    },
    setAttribute: (k, v) => { el._attrs[k] = String(v); },
    getAttribute: (k) => (k in el._attrs ? el._attrs[k] : null),
    addEventListener: (t, fn) => { (listeners[t] = listeners[t] || []).push(fn); },
    fire: (t, ev) => { (listeners[t] || []).forEach((fn) => fn.call(el, ev || {})); },
    appendChild: (ch) => { el.children.push(ch); return ch; },
    querySelector: (sel) => {
      const m = /option\[value="([^"]*)"\]/.exec(sel || '');
      const walk = (node) => {
        for (const ch of node.children) {
          if (m && ch.tagName === 'OPTION' && ch.value === m[1]) return ch;
          const r = walk(ch);
          if (r) return r;
        }
        return null;
      };
      return walk(el);
    },
  };
  Object.defineProperty(el, 'className', {
    get: () => [...cls].join(' '),
    set: (v) => { cls.clear(); String(v || '').split(/\s+/).filter(Boolean).forEach((c) => cls.add(c)); },
  });
  Object.defineProperty(el, 'innerHTML', {
    get: () => el._html,
    set: (v) => { el._html = String(v); if (v === '') el.children = []; },
  });
  Object.defineProperty(el, 'options', {
    get: () => {
      const out = [];
      const walk = (node) => { for (const ch of node.children) { if (ch.tagName === 'OPTION') out.push(ch); walk(ch); } };
      walk(el);
      return out;
    },
  });
  return el;
}

function buildBase(src) {
  const allEls = [];
  const els = {};
  function reg(tag, id) { const e = makeEl(tag, id); allEls.push(e); if (id) els[id] = e; return e; }
  ['ttsVoice', 'ttsGroqVoice', 'voiceMode', 'ttsLang', 'ttsGroqLang'].forEach((id) => reg('select', id));
  ['voiceBtnsEdge', 'voiceBtnsGroq', 'voiceBtnsHeygen'].forEach((id) => reg('div', id));
  ['voiceBoxEdge', 'voiceBoxGroq', 'voiceBoxHeygen'].forEach((id) => reg('div', id));
  reg('div', 'voiceBoxes');
  reg('span', 'voiceBoxesSel');
  // handler-only elements
  reg('textarea', 'ttsText');
  reg('input', 'ttsRate').value = '0.95';
  reg('span', 'ttsGroqStatus');
  reg('span', 'genAudioStatus');
  reg('input', 'groqKeyInput').value = '';
  reg('button', 'btnGroqTTS');
  reg('button', 'btnGenerateAudio');
  reg('button', 'btnDownloadTTS');
  reg('div', 'ttsGroqProgWrap');
  reg('i', 'ttsGroqProg');
  els.ttsLang.value = 'es';
  els.ttsGroqLang.value = 'es';
  const calls = { toast: [], setGenProgress: [], setAudio: [], showGenPlayer: 0, setTab: [], openGroq: 0 };
  const sb = {
    S: { groqKey: '', heygenKey: '', ttsRunning: false, audioDur: 0, audioURL: null, audioFile: null },
    document: {
      getElementById: (id) => els[id] || null,
      createElement: (tag) => { const e = makeEl(tag); allEls.push(e); return e; },
      querySelectorAll: (sel) => {
        if (sel === '#voiceBoxes .voice-btn') return allEls.filter((e) => e.classList.contains('voice-btn'));
        return [];
      },
      addEventListener: () => {},
    },
    window: { innerWidth: 1280, innerHeight: 800, apexAPI: null },
    localStorage: { getItem: () => null, setItem: () => {} },
    toast: (m) => { calls.toast.push(String(m)); },
    setTimeout: (cb) => { try { cb(); } catch (e) {} return 1; },
    clearTimeout: () => {},
    console,
    atob: (s) => Buffer.from(String(s), 'base64').toString('binary'),
    btoa: (s) => Buffer.from(String(s), 'binary').toString('base64'),
    Blob, File, URL,
    __calls: calls, __els: els, __allEls: allEls,
  };
  sb.$ = (id) => sb.document.getElementById(id);
  vm.createContext(sb);
  // Slice A: voice lists + helpers (VOICE_OPTIONS .. bindVoiceSync).
  const a0 = src.indexOf('var VOICE_OPTIONS=[');
  const a1 = src.indexOf('/* TTS voices: first the 10 app voices');
  // Slice B: voice init calls.
  const b0 = src.indexOf("fillVoiceSelect($('ttsGroqVoice'));");
  const b1 = src.indexOf("if($('ttsGroqVoice')) syncVoice($('ttsGroqVoice').value,'ttsGroqVoice');");
  // Slice C: the voice-boxes JS block.
  const c0 = src.indexOf('/* ---- VOICE_BOXES_R36');
  const c1 = src.indexOf("$('ttsLang').addEventListener", c0);
  const code = [
    src.slice(a0, a1),
    src.slice(b0, b1) + "if($('ttsGroqVoice')) syncVoice($('ttsGroqVoice').value,'ttsGroqVoice');",
    src.slice(c0, c1),
  ].join('\n');
  vm.runInContext(code, sb);
  return { sb, els, allEls, calls };
}

function boxButtons(allEls, hostId) {
  // Buttons rendered into a given box container: find by walking the host's children.
  const host = allEls.find((e) => e.id === hostId);
  if (!host) return [];
  const out = [];
  const walk = (n) => { for (const ch of n.children) { if (ch.classList.contains('voice-btn')) out.push(ch); walk(ch); } };
  walk(host);
  return out;
}
function clickVoice(allEls, value) {
  const btn = allEls.find((e) => e.classList.contains('voice-btn') && e.getAttribute('data-voice') === value);
  if (!btn) throw new Error('no voice button for ' + value);
  btn.fire('click');
  return btn;
}

async function runHandlerScenario(src, cfg) {
  // Fresh base + REAL handler + REAL helpers; keys and backends stubbed per scenario.
  const { sb, els, allEls, calls } = buildBase(src);
  const keys = { groq: cfg.groqKeys || [], gemini: cfg.geminiKeys || [] };
  const apiCalls = { ttsChunk: [], edgeTtsChunk: [], heygenTtsChunk: [] };
  sb.window.apexAPI = {
    ttsChunk: async (args) => { apiCalls.ttsChunk.push(args); return cfg.ttsChunkImpl ? cfg.ttsChunkImpl(args) : { ok: true, status: 200, audioBase64: Buffer.from([1, 2, 3, 4]).toString('base64'), provider: 'groq' }; },
    edgeTtsChunk: async (args) => { apiCalls.edgeTtsChunk.push(args); return cfg.edgeTtsChunkImpl ? cfg.edgeTtsChunkImpl(args) : { ok: true, audioBase64: Buffer.from([1, 2, 3, 4]).toString('base64') }; },
    heygenTtsChunk: async (args) => { apiCalls.heygenTtsChunk.push(args); return { ok: false, error: 'no heygen stub' }; },
  };
  Object.assign(sb, {
    getGeminiKeys: () => keys.gemini.slice(),
    getGroqKeys: () => keys.groq.slice(),
    groqKeyForIndex: (i) => (keys.groq.length ? keys.groq[((i || 0) % keys.groq.length + keys.groq.length) % keys.groq.length] : ''),
    groqKeyNoForIndex: (i) => (keys.groq.length ? ((i || 0) % keys.groq.length) + 1 : 0),
    getHeyGenKey: () => '',
    cleanGroqKey: (k) => String(k || '').replace(/\s+/g, ''),
    openGroqSettings: () => { calls.openGroq++; },
    setGenProgress: (pct, label) => { calls.setGenProgress.push(label || String(pct)); },
    hideGenProgress: () => {},
    syncAllGroqKeysToStore: () => {},
    syncAllGeminiKeysToStore: () => {},
    setAudio: (f) => { calls.setAudio.push(f); sb.S.audioDur = 5; sb.S.audioFile = f; sb.S.audioURL = 'blob:fake'; },
    showGenPlayer: () => { calls.showGenPlayer++; },
    setTab: (up) => { calls.setTab.push(up); },
  });
  const helpers = ['ttsWordCount', 'chunkScriptForTTS', 'detectScriptLang', 'syncTtsLangs', 'groqTtsErrMsg',
    'b64ToBuf', 'bufToB64', 'combineWavBuffers', 'setGenStatus', 'fmt']
    .map((n) => grabFunction(src, n)).filter(Boolean).join('\n');
  sb.btnGenerateAudio = els.btnGenerateAudio; // bare global the handler reads
  const heygenMsg = /var HEYGEN_MSG = '[^']*';/.exec(src);
  const h0 = src.indexOf("$('btnGroqTTS').addEventListener('click', async function(){");
  const fnText = sliceBalanced(src, src.indexOf('async function', h0));
  vm.runInContext([
    'var S_ttsBlob = null; var S_ttsExt = \'wav\';',
    helpers,
    heygenMsg ? heygenMsg[0] : '',
    'var __handler = ' + fnText + ';',
  ].join('\n'), sb);
  // Select the voice exactly as a user would (box click), or set the group first.
  if (cfg.voiceMode) { els.voiceMode.value = cfg.voiceMode; els.voiceMode.fire('change'); }
  if (cfg.clickVoice) clickVoice(allEls, cfg.clickVoice);
  els.ttsText.value = cfg.script;
  els.ttsGroqLang.value = cfg.lang;
  els.ttsLang.value = cfg.lang;
  await vm.runInContext('__handler.call(__btn)', Object.assign(sb, { __btn: els.btnGroqTTS }));
  const ttsBlob = vm.runInContext('S_ttsBlob', sb);
  return { sb, els, calls, apiCalls, ttsBlob, status: els.ttsGroqStatus.textContent || '' };
}

const SPANISH = 'El corazón después de los sesenta años necesita cuidado en la mañana y la salud es lo más importante para la familia.';
const ENGLISH = 'The heart after sixty needs care in the morning and health is the most important thing for the family.';

async function main() {
  for (const dir of BUILDS) {
    const tag = path.basename(dir);
    const live = fs.readFileSync(path.join(dir, 'index.html'), 'utf8');
    const mainJs = fs.readFileSync(path.join(dir, 'main.js'), 'utf8');
    const pkg = JSON.parse(fs.readFileSync(path.join(dir, 'package.json'), 'utf8'));
    const src = patchedSource(dir);

    // ---- static markers (patched source) ----
    check(tag + ' marker VOICE_BOXES_R36 present', src.includes('VOICE_BOXES_R36'));
    check(tag + ' #voiceBoxes container exists once', src.split('id="voiceBoxes"').length - 1 === 1);
    check(tag + ' three box containers (Edge/Groq/HeyGen)', ['id="voiceBoxEdge"', 'id="voiceBoxGroq"', 'id="voiceBoxHeygen"'].every((s) => src.includes(s)));
    check(tag + ' three button hosts (voiceBtnsEdge/Groq/Heygen)', ['id="voiceBtnsEdge"', 'id="voiceBtnsGroq"', 'id="voiceBtnsHeygen"'].every((s) => src.includes(s)));
    check(tag + ' boxes sit in first section (before Script box + Generate)', src.indexOf('id="voiceBoxes"') < src.indexOf('id="ttsText"') && src.indexOf('id="voiceBoxes"') < src.indexOf('id="btnGroqTTS"'));
    check(tag + ' voiceMode moved into boxes header (once, before Script)', src.split('id="voiceMode"').length - 1 === 1 && src.indexOf('id="voiceMode"') > src.indexOf('id="voiceBoxes"') && src.indexOf('id="voiceMode"') < src.indexOf('id="ttsText"'));
    check(tag + ' ttsGroqVoice is now the hidden backing select only', src.split('<select id="ttsGroqVoice" class="hidden">').length - 1 === 1 && src.split('<select id="ttsGroqVoice">').length - 1 === 0);
    check(tag + ' old combined-dropdown label gone', !src.includes('Voice — Groq, Edge TTS (free) or HeyGen'));
    check(tag + ' old lower voiceMode label gone (moved, not duplicated)', src.split('Voice Group — kaunsi voices dikhayein?').length - 1 === 1);
    check(tag + ' Listen #ttsVoice select untouched (still present)', src.includes('<select id="ttsVoice"><option value="">Default voice</option></select>'));
    check(tag + ' ttsGroqLang (script language) still in lower section', src.split('id="ttsGroqLang"').length - 1 === 1);
    check(tag + ' selected-voice note element present', src.includes('id="voiceBoxesSel"'));
    check(tag + ' voice-box CSS present (no literal \\u escapes)', src.includes('.voice-btn.selected') && !/\.voice-btn[^{]*\{[^}]*\\u/.test(src));
    // ---- voice-lock static proofs ----
    check(tag + ' LOCK: Edge auto-switch assignment gone', !src.includes('voice = EDGE_VOICE_DEFAULTS'));
    check(tag + ' LOCK: "Edge voice switched to" message gone', !src.includes('Edge voice switched to'));
    check(tag + ' LOCK: Gemini-backup status message gone', !src.includes('using Gemini backup voice for'));
    // R56 TEST-ONLY FIX (2026-12-07): the Gemini voice mapping moved out of index.html
    // into main.js (GEMINI_TTS_VOICES) no later than R54 — the r54 freeze main.js already
    // has it and the freeze index.html already has 0 `autumn:'Aoede'` hits (the 2 live
    // "Aoede" hits are lock-explanation comments only). The lock intent is unchanged: the
    // BROWSER must not map Gemini voices in generation; the mapping lives in the main
    // process, and the vm scenarios below still prove the lock (Gemini-provider abort).
    check(tag + ' LOCK: browser Gemini voice-mapping gone from generation (0 in index.html)', (src.match(/autumn:'Aoede'/g) || []).length === 0, 'occurrences=' + (src.match(/autumn:'Aoede'/g) || []).length);
    check(tag + ' LOCK: Gemini voice-mapping lives in main.js GEMINI_TTS_VOICES (autumn: Aoede)', /const GEMINI_TTS_VOICES = \{[^}]*autumn: 'Aoede'/.test(mainJs));
    const hStart0 = src.indexOf("$('btnGroqTTS').addEventListener('click', async function(){");
    const hEnd0 = src.indexOf('/* ---- 5 sec Preview', hStart0);
    const handler0 = src.slice(hStart0, hEnd0);
    check(tag + ' LOCK: no Aoede mapping in the generation handler (mapping is main-process only)', (handler0.match(/autumn:'Aoede'/g) || []).length === 0, 'handlerAoede=' + (handler0.match(/autumn:'Aoede'/g) || []).length);
    const hStart = src.indexOf("$('btnGroqTTS').addEventListener('click', async function(){");
    const hEnd = src.indexOf('/* ---- 5 sec Preview', hStart);
    const handler = src.slice(hStart, hEnd);
    check(tag + ' LOCK: handler assigns voice exactly once (the read)', (handler.match(/\bvoice\s*=/g) || []).length === 1, 'assigns=' + (handler.match(/\bvoice\s*=/g) || []).length);
    check(tag + ' LOCK: exact voice passed to backends (voice: voice)', (handler.match(/voice: voice/g) || []).length >= 3, 'count=' + (handler.match(/voice: voice/g) || []).length);
    check(tag + ' LOCK: Edge passes exact voice (voice.replace edge:)', handler.includes("voice: voice.replace(/^edge:/, '')"));
    check(tag + ' LOCK: Gemini-provider chunk throws', handler.includes("if(res.provider === 'gemini') throw new Error('VOICE LOCK:"));
    check(tag + ' LOCK: non-English + Groq voice errors naming the voice', handler.includes("var _vlMsg = '✗ Voice lock — you picked"));
    check(tag + ' LOCK: browser Gemini fallback throws fail-closed', handler.includes("throw new Error('VOICE LOCK: \"' + voiceLabelFor(voice) + '\" (Groq, English only) cannot speak"));
    check(tag + ' LOCK: no other voice substitution in handler', !handler.includes('EDGE_VOICE_DEFAULTS[_det]') || handler.includes('VOICE LOCK (Round 36): the selected Edge voice is NEVER switched'));
    check(tag + ' version stays 1.0.26', pkg.version === '1.0.26', 'version=' + pkg.version); // R56: live version is 1.0.26; the bump to 1.0.27 happens at build time (R28-era 1.0.15 pin was stale)
    check(tag + ' patch.py writes index.html only', fs.readFileSync(PATCH, 'utf8').includes('idx_path = os.path.join(d, "index.html")') && !fs.readFileSync(PATCH, 'utf8').includes('main.js"), "w'));
    for (const [fn, want] of Object.entries(G10_INDEX)) {
      check(tag + ' G10 ' + fn + ' unchanged', md5(plainGrab(fn, src)) === want);
    }
    check(tag + ' G10 createCapCutDraft (main.js) unchanged', md5(plainGrab('createCapCutDraft', mainJs)) === G10_MAIN.createCapCutDraft);
    for (const [fn, want] of Object.entries(UNTOUCHED_VOICE)) {
      check(tag + ' untouched voice helper ' + fn, md5(plainGrab(fn, src)) === want);
    }
    // Step-1-only: no voice-box ids anywhere else; no second voice picker.
    const boxIds = [...src.matchAll(/id="(voiceBox\w+|voiceBtns\w+|voiceBoxes\w*)"/g)].map((m) => m[1]);
    check(tag + ' Step-1-only: voice-box ids are exactly the 8 known ones', boxIds.sort().join(',') === ['voiceBoxEdge', 'voiceBoxGroq', 'voiceBoxHeygen', 'voiceBoxes', 'voiceBoxesSel', 'voiceBtnsEdge', 'voiceBtnsGroq', 'voiceBtnsHeygen'].sort().join(','), 'found=' + boxIds.join(','));
    const scripts = [...src.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) => m[1]).filter((s) => s.trim().length > 100);
    let synOk = true, synErr = '';
    scripts.forEach((body, i) => {
      const f = '/tmp/voice-boxes-syntax-' + tag + '-' + i + '.js';
      fs.writeFileSync(f, body);
      try { execFileSync('node', ['--check', f], { stdio: 'pipe' }); }
      catch (e) { synOk = false; synErr += 'block' + i + ': ' + String(e.stderr || e.message).slice(0, 160) + ' | '; }
    });
    check(tag + ' index.html inline scripts syntax (' + scripts.length + ' blocks)', synOk, synErr);

    // ---- vm: voice-box UI ----
    const { sb, els, allEls } = buildBase(src);
    check(tag + ' vm: VOICE_OPTIONS is 10 (8 Groq + 2 HeyGen)', sb.VOICE_OPTIONS.length === 10, 'len=' + sb.VOICE_OPTIONS.length);
    check(tag + ' vm: EDGE_VOICE_OPTIONS is 38', sb.EDGE_VOICE_OPTIONS.length === 38, 'len=' + sb.EDGE_VOICE_OPTIONS.length);
    const edgeBtns = boxButtons(allEls, 'voiceBtnsEdge');
    const groqBtns = boxButtons(allEls, 'voiceBtnsGroq');
    const heyBtns = boxButtons(allEls, 'voiceBtnsHeygen');
    check(tag + ' vm: Edge box has 38 buttons', edgeBtns.length === 38, 'n=' + edgeBtns.length);
    check(tag + ' vm: Groq box has 8 buttons', groqBtns.length === 8, 'n=' + groqBtns.length);
    check(tag + ' vm: HeyGen box has 2 buttons', heyBtns.length === 2, 'n=' + heyBtns.length);
    check(tag + ' vm: 48 voice buttons total', edgeBtns.length + groqBtns.length + heyBtns.length === 48);
    const vals = (list) => list.map((b) => b.getAttribute('data-voice'));
    const labels = (list) => list.map((b) => b.textContent);
    check(tag + ' vm: Edge buttons carry exact EDGE values in order', JSON.stringify(vals(edgeBtns)) === JSON.stringify(sb.EDGE_VOICE_OPTIONS.map((o) => o.v)));
    check(tag + ' vm: Edge buttons carry exact EDGE labels', JSON.stringify(labels(edgeBtns)) === JSON.stringify(sb.EDGE_VOICE_OPTIONS.map((o) => o.l)));
    const groqWant = sb.VOICE_OPTIONS.filter((o) => o.v.indexOf('heygen:') !== 0);
    check(tag + ' vm: Groq buttons carry exact Groq values/labels', JSON.stringify(vals(groqBtns)) === JSON.stringify(groqWant.map((o) => o.v)) && JSON.stringify(labels(groqBtns)) === JSON.stringify(groqWant.map((o) => o.l)));
    const heyWant = sb.VOICE_OPTIONS.filter((o) => o.v.indexOf('heygen:') === 0);
    check(tag + ' vm: HeyGen buttons carry exact HeyGen values/labels', JSON.stringify(vals(heyBtns)) === JSON.stringify(heyWant.map((o) => o.v)) && JSON.stringify(labels(heyBtns)) === JSON.stringify(heyWant.map((o) => o.l)));
    check(tag + ' vm: default selected voice is troy (APEX VALENTINO)', els.ttsGroqVoice.value === 'troy' && els.voiceBoxesSel.textContent.indexOf('APEX VALENTINO') === 0, 'value=' + els.ttsGroqVoice.value);
    check(tag + ' vm: HeyGen box hidden in FREE group', els.voiceBoxHeygen.classList.contains('hidden'));
    // Listen select still populated independently (Step-1 Listen untouched).
    vm.runInContext("fillVoiceSelect($('ttsVoice'));", sb);
    check(tag + ' vm: Listen #ttsVoice still fills with 8 free voices', els.ttsVoice.options.length === 8, 'options=' + els.ttsVoice.options.length);

    clickVoice(allEls, 'edge:es-MX-DaliaNeural');
    check(tag + ' vm: click Dalia -> generation value is edge:es-MX-DaliaNeural', els.ttsGroqVoice.value === 'edge:es-MX-DaliaNeural');
    check(tag + ' vm: click Dalia -> note shows Dalia label', els.voiceBoxesSel.textContent === 'Dalia — female, Mexican Spanish');
    check(tag + ' vm: click Dalia -> only Dalia selected', allEls.filter((e) => e.classList.contains('voice-btn') && e.classList.contains('selected')).length === 1);
    clickVoice(allEls, 'edge:en-US-GuyNeural');
    check(tag + ' vm: click Guy -> generation value is edge:en-US-GuyNeural', els.ttsGroqVoice.value === 'edge:en-US-GuyNeural');

    clickVoice(allEls, 'troy');
    const troySel = allEls.filter((e) => e.classList.contains('voice-btn') && e.getAttribute('data-voice') === 'troy' && e.classList.contains('selected'));
    check(tag + ' vm: click APEX BRAIN (troy) -> value troy + BOTH troy labels selected', els.ttsGroqVoice.value === 'troy' && troySel.length === 2, 'selected-troy=' + troySel.length);
    clickVoice(allEls, 'austin');
    const ausSel = allEls.filter((e) => e.classList.contains('voice-btn') && e.getAttribute('data-voice') === 'austin' && e.classList.contains('selected'));
    check(tag + ' vm: click Austin -> value austin + BOTH austin labels selected', els.ttsGroqVoice.value === 'austin' && ausSel.length === 2, 'selected-austin=' + ausSel.length);
    check(tag + ' vm: voiceLabelFor returns the label for a value', sb.voiceLabelFor('edge:es-MX-JorgeNeural') === 'Jorge — male, Mexican Spanish' && sb.voiceLabelFor('nope') === 'nope');

    els.voiceMode.value = 'all'; els.voiceMode.fire('change');
    check(tag + ' vm: group ALL -> HeyGen box visible with 2 buttons', !els.voiceBoxHeygen.classList.contains('hidden') && boxButtons(allEls, 'voiceBtnsHeygen').length === 2);
    clickVoice(allEls, 'heygen:ibrahim-knight');
    check(tag + ' vm: click IBRAHIM KNIGHT -> generation value heygen:ibrahim-knight', els.ttsGroqVoice.value === 'heygen:ibrahim-knight');
    els.voiceMode.value = 'free'; els.voiceMode.fire('change');
    check(tag + ' vm: group back to FREE with HeyGen selected -> value resets to troy, HeyGen box hidden', els.ttsGroqVoice.value === 'troy' && els.voiceBoxHeygen.classList.contains('hidden'), 'value=' + els.ttsGroqVoice.value);

    // ---- vm: generation lock — the REAL btnGroqTTS handler ----
    // S1: Edge voice + Spanish script — the old code switched to Jorge; now Guy speaks.
    let r = await runHandlerScenario(src, { clickVoice: 'edge:en-US-GuyNeural', script: SPANISH, lang: 'es', groqKeys: [], geminiKeys: [] });
    check(tag + ' LOCK vm S1: Edge TTS called with the SELECTED voice (Guy, not Jorge)', r.apiCalls.edgeTtsChunk.length === 1 && r.apiCalls.edgeTtsChunk[0].voice === 'en-US-GuyNeural', 'voice=' + (r.apiCalls.edgeTtsChunk[0] || {}).voice);
    check(tag + ' LOCK vm S1: no Groq/HeyGen call for an Edge voice', r.apiCalls.ttsChunk.length === 0 && r.apiCalls.heygenTtsChunk.length === 0);
    check(tag + ' LOCK vm S1: audio made + loaded (Spanish file)', /✓ Audio is made/.test(r.status) && r.calls.setAudio.length === 1 && r.calls.setAudio[0].name.indexOf('spanish') >= 0, 'status=' + r.status.slice(0, 60) + ' file=' + (r.calls.setAudio[0] || {}).name);
    // S2: Groq voice + Spanish script + Gemini key — old code spoke via Gemini's voice; now it errors.
    r = await runHandlerScenario(src, { clickVoice: 'troy', script: SPANISH, lang: 'es', groqKeys: ['gsk_test1'], geminiKeys: ['AIza_test'] });
    check(tag + ' LOCK vm S2: Groq+Spanish+Gemini -> NO backend call at all', r.apiCalls.ttsChunk.length === 0 && r.apiCalls.edgeTtsChunk.length === 0 && r.apiCalls.heygenTtsChunk.length === 0);
    check(tag + ' LOCK vm S2: error names the selected voice + language', /Voice lock/.test(r.status) && r.status.indexOf('APEX VALENTINO') >= 0 && r.status.indexOf('Spanish') >= 0, 'status=' + r.status.slice(0, 90));
    check(tag + ' LOCK vm S2: no audio made', r.ttsBlob === null && r.calls.setAudio.length === 0);
    // S3: Groq voice + English, Groq fails -> main.js answers via Gemini -> whole generation aborts.
    r = await runHandlerScenario(src, {
      clickVoice: 'troy', script: ENGLISH, lang: 'en', groqKeys: ['gsk_test1'], geminiKeys: ['AIza_test'],
      ttsChunkImpl: () => ({ ok: true, status: 200, audioBase64: Buffer.from([1, 2, 3, 4]).toString('base64'), provider: 'gemini' }),
    });
    check(tag + ' LOCK vm S3: Gemini-provider chunk -> TTS fail naming the voice', /✗ TTS fail/.test(r.status) && /VOICE LOCK/.test(r.status) && r.status.indexOf('APEX VALENTINO') >= 0, 'status=' + r.status.slice(0, 90));
    check(tag + ' LOCK vm S3: backend WAS asked with exactly troy (no silent re-voice)', r.apiCalls.ttsChunk.length === 1 && r.apiCalls.ttsChunk[0].voice === 'troy');
    check(tag + ' LOCK vm S3: no audio made', r.ttsBlob === null && r.calls.setAudio.length === 0);
    // S4: Groq voice + English, Groq answers — exact passthrough, audio made.
    r = await runHandlerScenario(src, { clickVoice: 'troy', script: ENGLISH, lang: 'en', groqKeys: ['gsk_test1'], geminiKeys: ['AIza_test'] });
    check(tag + ' LOCK vm S4: Groq called with exactly the selected voice troy', r.apiCalls.ttsChunk.length === 1 && r.apiCalls.ttsChunk[0].voice === 'troy');
    check(tag + ' LOCK vm S4: audio made + loaded (English file)', /✓ Audio is made/.test(r.status) && r.calls.setAudio.length === 1 && r.calls.setAudio[0].name.indexOf('english') >= 0, 'status=' + r.status.slice(0, 60));
    check(tag + ' LOCK vm S4: output blob exists', r.ttsBlob !== null);
    // S5: HeyGen voice without a HeyGen key — key-gated error, no HeyGen call.
    r = await runHandlerScenario(src, { voiceMode: 'all', clickVoice: 'heygen:ibrahim-knight', script: SPANISH, lang: 'es', groqKeys: [], geminiKeys: [] });
    check(tag + ' LOCK vm S5: HeyGen selected without key -> no HeyGen call', r.apiCalls.heygenTtsChunk.length === 0 && r.apiCalls.ttsChunk.length === 0);
    check(tag + ' LOCK vm S5: HeyGen key message shown', r.status.indexOf('Send the script to me') >= 0, 'status=' + r.status.slice(0, 80));
    check(tag + ' LOCK vm S5: no audio made', r.ttsBlob === null && r.calls.setAudio.length === 0);
  }
}

main().then(() => {
  console.log('\n' + pass + ' PASS, ' + fail + ' FAIL');
  process.exit(fail ? 1 : 0);
}).catch((e) => {
  console.log('HARNESS ERROR', e && e.stack ? e.stack : e);
  process.exit(1);
});
