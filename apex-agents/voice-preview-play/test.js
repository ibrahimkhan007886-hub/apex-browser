// VOICE PREVIEW PLAY BUTTON — Round 36 (v1.0.7) — test for apex-agents/voice-preview-play/patch.py
// Run: node test.js   (exit 0 = all pass)
// Applies Worker 4's patch THEN this patch IN MEMORY: for each build, the live
// index.html is copied to /tmp and the patches run on the copy — live source is
// never written by this test. Then:
//   (a) static markers in the patched source (both builds) — one fixed sample
//       line, 48 play buttons in the markup logic, CSS, version 1.0.7,
//       G10 md5s + untouched voice helpers + inline-script syntax,
//       generation handler byte-identical before/after THIS patch (voice lock
//       untouched) + 5-sec Preview only gains the stopVoicePlay() line;
//   (b) extract-and-vm behavioural tests with a fake DOM:
//       48 play buttons (38 Edge + 8 Groq + 2 HeyGen), each playing the fixed
//       sample in the right voice (stubbed backends — assert the backend got
//       the exact voice + the exact sample line); second Play stops the first;
//       toggle stops; playing state visible + cleared on end/stop; missing
//       Groq key -> clear message, no audio; missing HeyGen key -> clear
//       message, no audio; HeyGen with key -> HeyGen preview path;
//       browser (no apexAPI) Groq fallback; slow-synth race; Gemini-backup label;
//   (c) Worker 4's generation-lock scenarios re-run against the MY-patched
//       source (Edge never switched; Groq+non-English+Gemini errors; Gemini
//       provider aborts; Groq happy-path exact passthrough; HeyGen without key).
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { execFileSync, spawnSync } = require('child_process');
const vm = require('vm');

const DIR = '/home/hatch/workspace/apex-agents/voice-preview-play';
const PATCH = path.join(DIR, 'patch.py');
const W4_PATCH = '/home/hatch/workspace/apex-agents/voice-boxes/patch.py';
const BUILDS = [
  '/home/hatch/workspace/your_files/apex-admin-build',
  '/home/hatch/workspace/your_files/apex-team-build',
];
const TMP = '/tmp/voice-preview-play-test';
const SAMPLE = 'Welcome to APEX Studio here. Please select the voice and enjoy it.';
let pass = 0, fail = 0;
function check(label, ok, extra) {
  if (ok) { pass++; console.log('PASS', label, extra || ''); }
  else { fail++; console.log('FAIL', label, extra || ''); }
}
function md5(s) { return crypto.createHash('md5').update(s, 'utf8').digest('hex'); }
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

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
// Plain brace counter, same as voice-boxes/test.js (proven against the G10
// baselines). The baselines were recorded with THIS counter, so md5
// comparisons must use it.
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

// Pre-patch baselines (recorded 2026-11-28 from live source, before the
// voice-boxes patch; this patch touches none of these functions).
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

// Reverses the voice-play patch IN MEMORY (strings taken from patch.py itself,
// so this cannot drift from the patch). Used only when the live source is
// ALREADY patched: the pre/post comparisons in main() need the true pre-patch
// source as preSrc — using the patched source as its own baseline made the
// "5-sec Preview unchanged except the stopVoicePlay() line" check fail
// spuriously (preSrc === src can never equal src-minus-one-line). Proven:
// reversing live source then re-running patch.py reproduces live byte-for-byte
// (md5-verified both builds, 2026-11-28).
function reverseVoicePlay(src) {
  const py = fs.readFileSync(PATCH, 'utf8');
  function pyStr(name) {
    const m = py.match(new RegExp(name + ' = """([\\s\\S]*?)"""'));
    if (!m) throw new Error('reverseVoicePlay: could not extract ' + name + ' from patch.py');
    return m[1];
  }
  const PLAY_CSS = pyStr('PLAY_CSS');
  const BTN_NEW = pyStr('VOICE_BOX_BTN_NEW');
  const PLAY_JS = pyStr('VOICE_PLAY_JS');
  const SEL_LINE = "        .voice-btn.selected{background:var(--gold);color:#111;border-color:var(--gold)}";
  const BTN_OLD = "  list.forEach(function(o){\n    var b=document.createElement('button');\n    b.type='button'; b.className='voice-btn'; b.setAttribute('data-voice',o.v);\n    b.textContent=o.l; b.title=o.l;\n    b.addEventListener('click',function(){ setVoiceBox(o.v); });\n    box.appendChild(b);\n  });";
  const STOP_LINE = "  if(typeof stopVoicePlay==='function') stopVoicePlay(); /* VOICE PLAY R36: one preview player — a 5-sec Preview stops any playing voice sample first */\n";
  function repOnce(s, old, nw, label) {
    const i = s.indexOf(old);
    if (i < 0) throw new Error('reverseVoicePlay: ' + label + ' not found');
    if (s.indexOf(old, i + 1) >= 0) throw new Error('reverseVoicePlay: ' + label + ' not unique');
    return s.slice(0, i) + nw + s.slice(i + old.length);
  }
  let out = src;
  out = repOnce(out, PLAY_CSS, SEL_LINE, 'play CSS');
  out = repOnce(out, BTN_NEW, BTN_OLD, 'voiceBoxBtn');
  out = repOnce(out, '\n' + PLAY_JS, '', 'voice-play JS block');
  out = repOnce(out, STOP_LINE, '', 'stopVoicePlay line');
  return out;
}

function patchedSource(dir) {
  const live = fs.readFileSync(path.join(dir, 'index.html'), 'utf8');
  const tag = path.basename(dir);
  const tmpDir = path.join(TMP, tag);
  let src = live;
  if (!src.includes('VOICE_BOXES_R36')) {
    fs.mkdirSync(tmpDir, { recursive: true });
    fs.writeFileSync(path.join(tmpDir, 'index.html'), src);
    fs.writeFileSync(path.join(tmpDir, 'package.json'), fs.readFileSync(path.join(dir, 'package.json'), 'utf8'));
    const r = spawnSync('python3', [W4_PATCH, tmpDir], { encoding: 'utf8' });
    if (r.status !== 0) throw new Error('W4 patch failed on temp copy of ' + tag + ': ' + (r.stderr || r.stdout));
    src = fs.readFileSync(path.join(tmpDir, 'index.html'), 'utf8');
  }
  let preSrc;
  if (src.includes('VOICE_PLAY_R36')) {
    // Already patched on disk: preSrc is the reversed (true pre-patch) source.
    preSrc = reverseVoicePlay(src);
  } else {
    preSrc = src; // Worker-4-only source: generation handler must match this after MY patch
    fs.mkdirSync(tmpDir, { recursive: true });
    fs.writeFileSync(path.join(tmpDir, 'index.html'), src);
    fs.writeFileSync(path.join(tmpDir, 'package.json'), fs.readFileSync(path.join(dir, 'package.json'), 'utf8'));
    const r = spawnSync('python3', [PATCH, tmpDir], { encoding: 'utf8' });
    if (r.status !== 0) throw new Error('voice-play patch failed on temp copy of ' + tag + ': ' + (r.stderr || r.stdout));
    src = fs.readFileSync(path.join(tmpDir, 'index.html'), 'utf8');
  }
  return { src, preSrc };
}

// ---- fake DOM: enough of the browser for the voice code + the TTS handler ----
function makeEl(tag, id) {
  const cls = new Set();
  const listeners = {};
  const el = {
    tagName: (tag || 'div').toUpperCase(), id: id || '', children: [],
    style: {}, textContent: '', title: '', value: '', disabled: false, type: '',
    _html: '', _attrs: {}, src: '',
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
  // voice-play player element (same #ttsPreviewAudio the 5-sec Preview uses)
  const au = reg('audio', 'ttsPreviewAudio');
  au._playCalls = 0; au._pauseCalls = 0; au._playing = false;
  au.play = () => { au._playing = true; au._playCalls++; return Promise.resolve(); };
  au.pause = () => { au._playing = false; au._pauseCalls++; };
  els.ttsLang.value = 'es';
  els.ttsGroqLang.value = 'es';
  const calls = { toast: [], setGenProgress: [], setAudio: [], showGenPlayer: 0, setTab: [], openGroq: 0, fetch: [] };
  const sb = {
    S: { groqKey: '', heygenKey: '', ttsRunning: false, audioDur: 0, audioURL: null, audioFile: null },
    document: {
      getElementById: (id) => els[id] || null,
      createElement: (tag) => { const e = makeEl(tag); allEls.push(e); return e; },
      querySelectorAll: (sel) => {
        if (sel === '#voiceBoxes .voice-play-btn') return allEls.filter((e) => e.classList.contains('voice-play-btn'));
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
  // Slice C: the voice-boxes JS block (includes the VOICE_PLAY_R36 block after it).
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

function boxButtons(allEls, hostId, cls) {
  const host = allEls.find((e) => e.id === hostId);
  if (!host) return [];
  const out = [];
  const walk = (n) => { for (const ch of n.children) { if (ch.classList.contains(cls || 'voice-btn')) out.push(ch); walk(ch); } };
  walk(host);
  return out;
}
function clickVoice(allEls, value) {
  const btn = allEls.find((e) => e.classList.contains('voice-btn') && e.getAttribute('data-voice') === value);
  if (!btn) throw new Error('no voice button for ' + value);
  btn.fire('click');
  return btn;
}
function clickPlay(allEls, value) {
  const btn = allEls.find((e) => e.classList.contains('voice-play-btn') && e.getAttribute('data-voice') === value);
  if (!btn) throw new Error('no play button for ' + value);
  btn.fire('click');
  return btn;
}
function playingBtns(allEls) {
  return allEls.filter((e) => e.classList.contains('voice-play-btn') && e.classList.contains('playing'));
}

// ---- play scenario: fresh base + stubbed backends + stubbed key getters ----
function playBase(src, cfg) {
  const { sb, els, allEls, calls } = buildBase(src);
  const apiCalls = { ttsChunk: [], edgeTtsChunk: [], heygenTtsChunk: [] };
  const keys = { groq: cfg.groqKeys || [], gemini: cfg.geminiKeys || [], heygen: cfg.heygenKey || '' };
  const audioB64 = Buffer.from([1, 2, 3, 4, 5, 6]).toString('base64');
  let edgeImpl = cfg.edgeTtsChunkImpl;
  let groqImpl = cfg.ttsChunkImpl;
  let heyImpl = cfg.heygenTtsChunkImpl;
  if (cfg.apexAPI === undefined) {
    sb.window.apexAPI = {
      ttsChunk: async (args) => { apiCalls.ttsChunk.push(args); return groqImpl ? groqImpl(args) : { ok: true, status: 200, audioBase64: audioB64, provider: 'groq' }; },
      edgeTtsChunk: async (args) => { apiCalls.edgeTtsChunk.push(args); return edgeImpl ? edgeImpl(args) : { ok: true, audioBase64: audioB64 }; },
      heygenTtsChunk: async (args) => { apiCalls.heygenTtsChunk.push(args); return heyImpl ? heyImpl(args) : { ok: true, status: 200, audioBase64: audioB64, contentType: 'audio/wav' }; },
    };
  } else {
    sb.window.apexAPI = cfg.apexAPI;
    // apexAPI stubs passed in still record through these wrappers where given
    if (sb.window.apexAPI) {
      const raw = sb.window.apexAPI;
      sb.window.apexAPI = {
        ttsChunk: raw.ttsChunk ? async (a) => { apiCalls.ttsChunk.push(a); return raw.ttsChunk(a); } : undefined,
        edgeTtsChunk: raw.edgeTtsChunk ? async (a) => { apiCalls.edgeTtsChunk.push(a); return raw.edgeTtsChunk(a); } : undefined,
        heygenTtsChunk: raw.heygenTtsChunk ? async (a) => { apiCalls.heygenTtsChunk.push(a); return raw.heygenTtsChunk(a); } : undefined,
      };
    }
  }
  Object.assign(sb, {
    // Mirror the real getGroqKeys(): S.groqKey + the Settings input + cfg keys.
    getGroqKeys: () => { const out = []; [sb.S.groqKey, els.groqKeyInput.value].concat(keys.groq).forEach((k) => { k = String(k || '').trim(); if (k && out.indexOf(k) < 0) out.push(k); }); return out; },
    getGeminiKeys: () => keys.gemini.slice(),
    getHeyGenKey: () => keys.heygen,
    cleanGroqKey: (k) => String(k || '').replace(/\s+/g, ''),
    openGroqSettings: () => { calls.openGroq++; },
    fetch: cfg.fetchImpl || (async (url, opts) => { calls.fetch.push({ url, opts }); return { ok: true, status: 200, blob: async () => new Blob([1, 2, 3]), text: async () => '' }; }),
  });
  // Real helpers the play code uses (defined later in the real script).
  const helpers = ['b64ToBuf', 'groqTtsErrMsg'].map((n) => grabFunction(src, n)).filter(Boolean).join('\n');
  if (helpers) vm.runInContext(helpers, sb);
  if (cfg.groqKeyInput) els.groqKeyInput.value = cfg.groqKeyInput;
  if (cfg.sbGroqKey) sb.S.groqKey = cfg.sbGroqKey;
  return { sb, els, allEls, calls, apiCalls };
}
async function playVoice(sb, value) {
  return vm.runInContext('playVoiceSample(' + JSON.stringify(value) + ')', sb);
}

// ---- generation-lock scenario (Worker 4's harness, vs the MY-patched source) ----
async function runHandlerScenario(src, cfg) {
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
  sb.btnGenerateAudio = els.btnGenerateAudio;
  const heygenMsg = /var HEYGEN_MSG = '[^']*';/.exec(src);
  const h0 = src.indexOf("$('btnGroqTTS').addEventListener('click', async function(){");
  const fnText = sliceBalanced(src, src.indexOf('async function', h0));
  vm.runInContext([
    'var S_ttsBlob = null; var S_ttsExt = \'wav\';',
    helpers,
    heygenMsg ? heygenMsg[0] : '',
    'var __handler = ' + fnText + ';',
  ].join('\n'), sb);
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
const EDGE_B64 = Buffer.from([1, 2, 3, 4, 5, 6]).toString('base64');

async function main() {
  for (const dir of BUILDS) {
    const tag = path.basename(dir);
    const live = fs.readFileSync(path.join(dir, 'index.html'), 'utf8');
    const mainJs = fs.readFileSync(path.join(dir, 'main.js'), 'utf8');
    const pkg = JSON.parse(fs.readFileSync(path.join(dir, 'package.json'), 'utf8'));
    const { src, preSrc } = patchedSource(dir);

    // ---- static markers (patched source) ----
    check(tag + ' marker VOICE_PLAY_R36 present', src.includes('VOICE_PLAY_R36'));
    check(tag + ' Worker 4 marker VOICE_BOXES_R36 still present', src.includes('VOICE_BOXES_R36'));
    check(tag + ' ONE sample constant, exact user line', src.includes("var VOICE_PLAY_SAMPLE = 'Welcome to APEX Studio here. Please select the voice and enjoy it.';"));
    check(tag + ' sample line used by every play path (constant referenced 4x: edge/groq/fetch/heygen)', (src.match(/VOICE_PLAY_SAMPLE/g) || []).length >= 5, 'refs=' + (src.match(/VOICE_PLAY_SAMPLE/g) || []).length);
    check(tag + ' NO per-language sample lines (one constant for all 48 voices)', !/VOICE_PLAY_SAMPLE_[A-Z]/.test(src) && (src.match(/var VOICE_PLAY_SAMPLE = /g) || []).length === 1);
    check(tag + ' play-button CSS present (.voice-play-btn + .playing + .voice-playing + .voice-item)', ['.voice-item{', '.voice-play-btn{', '.voice-play-btn.playing{', '.voice-btn.voice-playing{'].every((s) => src.includes(s)));
    check(tag + ' voiceBoxBtn creates a play button per voice', src.includes("p.className='voice-play-btn'") && src.includes("p.addEventListener('click',function(){ playVoiceSample(o.v); });"));
    check(tag + ' no new element IDs (play buttons use classes + data-voice only)', !/id="voicePlay/.test(src));
    check(tag + ' version stays 1.0.26', pkg.version === '1.0.26', 'version=' + pkg.version); // R56: live version is 1.0.26; the bump to 1.0.27 happens at build time (R28-era 1.0.15 pin was stale)
    check(tag + ' patch.py writes index.html only', fs.readFileSync(PATCH, 'utf8').includes('idx_path = os.path.join(d, "index.html")') && !fs.readFileSync(PATCH, 'utf8').includes('main.js"), "w'));
    check(tag + ' patch asserts Worker 4 precondition (fails loudly without boxes)', fs.readFileSync(PATCH, 'utf8').includes('Worker 4 voice boxes not applied yet'));
    for (const [fn, want] of Object.entries(G10_INDEX)) {
      check(tag + ' G10 ' + fn + ' unchanged', md5(plainGrab(fn, src)) === want);
    }
    check(tag + ' G10 createCapCutDraft (main.js) unchanged', md5(plainGrab('createCapCutDraft', mainJs)) === G10_MAIN.createCapCutDraft);
    for (const [fn, want] of Object.entries(UNTOUCHED_VOICE)) {
      check(tag + ' untouched voice helper ' + fn, md5(plainGrab(fn, src)) === want);
    }
    // Generation handler byte-identical before/after THIS patch (voice lock untouched).
    const genSlice = (s) => {
      const a = s.indexOf("$('btnGroqTTS').addEventListener('click', async function(){");
      const b = s.indexOf('/* ---- 5 sec Preview', a);
      return s.slice(a, b);
    };
    check(tag + ' LOCK static: generation handler identical pre/post this patch', genSlice(src) === genSlice(preSrc));
    check(tag + ' LOCK static: handler still assigns voice exactly once (the read)', (genSlice(src).match(/\bvoice\s*=/g) || []).length === 1);
    check(tag + ' LOCK static: Gemini-provider chunk still throws', genSlice(src).includes("if(res.provider === 'gemini') throw new Error('VOICE LOCK:"));
    // 5-sec Preview: only the stopVoicePlay() line was added.
    const prevSlice = (s) => {
      const a = s.indexOf("$('btnTtsPreview').addEventListener('click', async function(){");
      const b = s.indexOf('/* ---- HeyGen key: Settings wiring', a);
      return s.slice(a, b);
    };
    const prevDiff = prevSlice(src).replace("  if(typeof stopVoicePlay==='function') stopVoicePlay(); /* VOICE PLAY R36: one preview player — a 5-sec Preview stops any playing voice sample first */\n", '');
    check(tag + ' 5-sec Preview handler unchanged except the stopVoicePlay() line', prevDiff === prevSlice(preSrc));
    check(tag + ' 5-sec Preview still calls stopVoicePlay first', prevSlice(src).indexOf('stopVoicePlay()') < prevSlice(src).indexOf("var txt = $('ttsText').value.trim();"));
    // R56 TEST-ONLY FIX (2026-12-07): the Gemini voice mapping moved to main.js
    // GEMINI_TTS_VOICES no later than R54 (r54 freeze: mapping in main.js, 0
    // `autumn:'Aoede'` in index.html). No Aoede mapping remains in index.html at all.
    check(tag + ' no Aoede mapping left in index.html (mapping lives in main.js GEMINI_TTS_VOICES)', (src.match(/autumn:'Aoede'/g) || []).length === 0 && /const GEMINI_TTS_VOICES = \{[^}]*autumn: 'Aoede'/.test(mainJs));
    const scripts = [...src.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) => m[1]).filter((s) => s.trim().length > 100);
    let synOk = true, synErr = '';
    scripts.forEach((body, i) => {
      const f = '/tmp/voice-preview-play-syntax-' + tag + '-' + i + '.js';
      fs.writeFileSync(f, body);
      try { execFileSync('node', ['--check', f], { stdio: 'pipe' }); }
      catch (e) { synOk = false; synErr += 'block' + i + ': ' + String(e.stderr || e.message).slice(0, 160) + ' | '; }
    });
    check(tag + ' index.html inline scripts syntax (' + scripts.length + ' blocks)', synOk, synErr);

    // ---- vm: 48 play buttons ----
    const { sb, els, allEls } = buildBase(src);
    const edgeBtns = boxButtons(allEls, 'voiceBtnsEdge', 'voice-btn');
    const groqBtns = boxButtons(allEls, 'voiceBtnsGroq', 'voice-btn');
    const heyBtns = boxButtons(allEls, 'voiceBtnsHeygen', 'voice-btn');
    const edgePlay = boxButtons(allEls, 'voiceBtnsEdge', 'voice-play-btn');
    const groqPlay = boxButtons(allEls, 'voiceBtnsGroq', 'voice-play-btn');
    const heyPlay = boxButtons(allEls, 'voiceBtnsHeygen', 'voice-play-btn');
    check(tag + ' vm: Edge box has 38 play buttons', edgePlay.length === 38, 'n=' + edgePlay.length);
    check(tag + ' vm: Groq box has 8 play buttons', groqPlay.length === 8, 'n=' + groqPlay.length);
    check(tag + ' vm: HeyGen box has 2 play buttons', heyPlay.length === 2, 'n=' + heyPlay.length);
    check(tag + ' vm: 48 play buttons total', edgePlay.length + groqPlay.length + heyPlay.length === 48);
    const pvals = (list) => list.map((b) => b.getAttribute('data-voice'));
    check(tag + ' vm: play buttons carry the same voices as the voice buttons, in order', JSON.stringify(pvals(edgePlay)) === JSON.stringify(pvals(edgeBtns)) && JSON.stringify(pvals(groqPlay)) === JSON.stringify(pvals(groqBtns)) && JSON.stringify(pvals(heyPlay)) === JSON.stringify(pvals(heyBtns)));
    check(tag + ' vm: every play button shows ▶ and a Play title', [...edgePlay, ...groqPlay, ...heyPlay].every((b) => b.textContent === '▶' && b.title.indexOf('Play sample in this voice:') === 0));
    check(tag + ' vm: no voice is playing initially', playingBtns(allEls).length === 0 && vm.runInContext('voicePlayCurrent', sb) === null);
    check(tag + ' vm: sample constant is the exact user line', vm.runInContext('VOICE_PLAY_SAMPLE', sb) === SAMPLE);

    // ---- vm: clicking a voice button does NOT play anything ----
    {
      const p = playBase(src, { groqKeys: ['gsk_test1'] });
      clickVoice(p.allEls, 'edge:es-MX-DaliaNeural');
      await sleep(30);
      check(tag + ' vm: voice-button click selects but does NOT call any TTS backend', p.apiCalls.ttsChunk.length === 0 && p.apiCalls.edgeTtsChunk.length === 0 && p.apiCalls.heygenTtsChunk.length === 0 && p.els.ttsPreviewAudio._playCalls === 0);
    }

    // ---- vm: Play Edge (Jorge) — exact voice + exact sample, state visible ----
    {
      const p = playBase(src, {});
      await playVoice(p.sb, 'edge:es-MX-JorgeNeural');
      check(tag + ' vm PLAY Edge Jorge: edgeTtsChunk got exact voice + exact sample', p.apiCalls.edgeTtsChunk.length === 1 && p.apiCalls.edgeTtsChunk[0].voice === 'es-MX-JorgeNeural' && p.apiCalls.edgeTtsChunk[0].text === SAMPLE, 'voice=' + (p.apiCalls.edgeTtsChunk[0] || {}).voice);
      check(tag + ' vm PLAY Edge Jorge: rate 0.95 passed', p.apiCalls.edgeTtsChunk[0].rate === 0.95);
      check(tag + ' vm PLAY Edge Jorge: audio element plays', p.els.ttsPreviewAudio._playCalls === 1 && String(p.els.ttsPreviewAudio.src).indexOf('blob:') === 0, 'src=' + String(p.els.ttsPreviewAudio.src).slice(0, 20));
      check(tag + ' vm PLAY Edge Jorge: playing state visible (⏸ + gold on play btn, outline on voice btn)', playingBtns(p.allEls).length === 1 && playingBtns(p.allEls)[0].getAttribute('data-voice') === 'edge:es-MX-JorgeNeural' && playingBtns(p.allEls)[0].textContent === '⏸' && p.allEls.find((e) => e.classList.contains('voice-btn') && e.getAttribute('data-voice') === 'edge:es-MX-JorgeNeural').classList.contains('voice-playing'));
      check(tag + ' vm PLAY Edge Jorge: status names the voice + Edge', p.els.ttsGroqStatus.textContent.indexOf('Jorge') >= 0 && p.els.ttsGroqStatus.textContent.indexOf('Edge TTS') >= 0, 'status=' + p.els.ttsGroqStatus.textContent.slice(0, 70));
      check(tag + ' vm PLAY Edge Jorge: no Groq/HeyGen call', p.apiCalls.ttsChunk.length === 0 && p.apiCalls.heygenTtsChunk.length === 0);
      // ended -> state cleared
      p.els.ttsPreviewAudio.fire('ended');
      check(tag + ' vm PLAY Edge Jorge: audio ended -> playing state cleared', playingBtns(p.allEls).length === 0 && vm.runInContext('voicePlayCurrent', p.sb) === null);
    }

    // ---- vm: Play Groq (troy) — exact voice + exact sample ----
    {
      const p = playBase(src, { groqKeys: ['gsk_test1'] });
      await playVoice(p.sb, 'troy');
      check(tag + ' vm PLAY Groq troy: ttsChunk got exact voice + exact sample + chunkIndex 0', p.apiCalls.ttsChunk.length === 1 && p.apiCalls.ttsChunk[0].voice === 'troy' && p.apiCalls.ttsChunk[0].text === SAMPLE && p.apiCalls.ttsChunk[0].chunkIndex === 0, 'voice=' + (p.apiCalls.ttsChunk[0] || {}).voice);
      check(tag + ' vm PLAY Groq troy: Groq key passed through', p.apiCalls.ttsChunk[0].key === 'gsk_test1');
      check(tag + ' vm PLAY Groq troy: audio plays + state on troy (BOTH troy labels play — VALENTINO + BRAIN are the same voice)', p.els.ttsPreviewAudio._playCalls === 1 && playingBtns(p.allEls).length === 2 && playingBtns(p.allEls).every((b) => b.getAttribute('data-voice') === 'troy'));
      check(tag + ' vm PLAY Groq troy: status names Groq TTS', p.els.ttsGroqStatus.textContent.indexOf('Groq TTS') >= 0, 'status=' + p.els.ttsGroqStatus.textContent.slice(0, 70));
    }

    // ---- vm: second Play stops the first; toggle stops; stopVoicePlay clears ----
    {
      const p = playBase(src, {});
      await playVoice(p.sb, 'edge:es-MX-JorgeNeural');
      const pauseBefore = p.els.ttsPreviewAudio._pauseCalls;
      await playVoice(p.sb, 'edge:en-US-GuyNeural');
      check(tag + ' vm STOP-FIRST: second Play paused the first audio', p.els.ttsPreviewAudio._pauseCalls > pauseBefore);
      check(tag + ' vm STOP-FIRST: only Guy is playing now', playingBtns(p.allEls).length === 1 && playingBtns(p.allEls)[0].getAttribute('data-voice') === 'edge:en-US-GuyNeural');
      check(tag + ' vm STOP-FIRST: Jorge play button back to ▶', p.allEls.find((e) => e.classList.contains('voice-play-btn') && e.getAttribute('data-voice') === 'edge:es-MX-JorgeNeural').textContent === '▶');
      check(tag + ' vm STOP-FIRST: Guy edge call used Guy voice + sample', p.apiCalls.edgeTtsChunk.length === 2 && p.apiCalls.edgeTtsChunk[1].voice === 'en-US-GuyNeural' && p.apiCalls.edgeTtsChunk[1].text === SAMPLE);
      await playVoice(p.sb, 'edge:en-US-GuyNeural'); // toggle: same button stops it
      check(tag + ' vm TOGGLE: clicking the playing voice again stops it', playingBtns(p.allEls).length === 0 && vm.runInContext('voicePlayCurrent', p.sb) === null && p.els.ttsPreviewAudio._playing === false);
      check(tag + ' vm TOGGLE: toggle made no extra backend call', p.apiCalls.edgeTtsChunk.length === 2);
    }

    // ---- vm: click wiring — a real Play-button click plays (not just direct calls) ----
    {
      const p = playBase(src, { groqKeys: ['gsk_test1'] });
      clickPlay(p.allEls, 'daniel');
      await sleep(50);
      check(tag + ' vm WIRING: Play-button click plays Groq daniel', p.apiCalls.ttsChunk.length === 1 && p.apiCalls.ttsChunk[0].voice === 'daniel' && p.apiCalls.ttsChunk[0].text === SAMPLE && p.els.ttsPreviewAudio._playCalls === 1);
    }

    // ---- vm: all 48 voices, one by one — right backend, right voice, exact sample ----
    {
      const p = playBase(src, { groqKeys: ['gsk_test1'], heygenKey: 'hg_test_key' });
      const all = [...pvals(edgePlay), ...pvals(groqPlay), ...pvals(heyPlay)];
      let okAll = true, bad = '';
      for (const v of all) {
        await playVoice(p.sb, v);
        const e = p.apiCalls.edgeTtsChunk, g = p.apiCalls.ttsChunk, h = p.apiCalls.heygenTtsChunk;
        let ok = false;
        if (v.indexOf('edge:') === 0) ok = e.length > 0 && e[e.length - 1].voice === v.replace(/^edge:/, '') && e[e.length - 1].text === SAMPLE;
        else if (v.indexOf('heygen:') === 0) ok = h.length > 0 && h[h.length - 1].voice === v && h[h.length - 1].text === SAMPLE;
        else ok = g.length > 0 && g[g.length - 1].voice === v && g[g.length - 1].text === SAMPLE;
        if (!ok || playingBtns(p.allEls).length !== p.allEls.filter((e) => e.classList.contains('voice-play-btn') && e.getAttribute('data-voice') === v).length || !playingBtns(p.allEls).every((b) => b.getAttribute('data-voice') === v)) { okAll = false; bad = v; break; }
      }
      check(tag + ' vm ALL-48: every voice plays the exact sample in its own voice', okAll, bad ? 'failed at ' + bad : '48/48');
      check(tag + ' vm ALL-48: backend call counts (38 Edge + 8 Groq + 2 HeyGen)', p.apiCalls.edgeTtsChunk.length === 38 && p.apiCalls.ttsChunk.length === 8 && p.apiCalls.heygenTtsChunk.length === 2, 'edge=' + p.apiCalls.edgeTtsChunk.length + ' groq=' + p.apiCalls.ttsChunk.length + ' heygen=' + p.apiCalls.heygenTtsChunk.length);
    }

    // ---- vm: missing Groq key -> clear message, no audio ----
    {
      const p = playBase(src, { groqKeys: [], geminiKeys: [] });
      await playVoice(p.sb, 'troy');
      check(tag + ' vm NO-GROQ-KEY: no backend call, no audio', p.apiCalls.ttsChunk.length === 0 && p.els.ttsPreviewAudio._playCalls === 0);
      check(tag + ' vm NO-GROQ-KEY: clear message names the voice + the Groq key', p.els.ttsGroqStatus.textContent.indexOf('Groq key needed') >= 0 && p.els.ttsGroqStatus.textContent.indexOf('APEX VALENTINO') >= 0, 'status=' + p.els.ttsGroqStatus.textContent.slice(0, 90));
      check(tag + ' vm NO-GROQ-KEY: toast + Settings opened (as the 5-sec Preview does)', p.calls.toast.some((m) => m.indexOf('Save your Groq API Key') >= 0) && p.calls.openGroq === 1);
      check(tag + ' vm NO-GROQ-KEY: no playing state', playingBtns(p.allEls).length === 0);
    }

    // ---- vm: missing HeyGen key -> clear message, no audio; with key -> HeyGen path ----
    {
      const p = playBase(src, { groqKeys: ['gsk_test1'], heygenKey: '' });
      await playVoice(p.sb, 'heygen:ibrahim-knight');
      check(tag + ' vm NO-HEYGEN-KEY: no HeyGen call, no audio', p.apiCalls.heygenTtsChunk.length === 0 && p.els.ttsPreviewAudio._playCalls === 0);
      check(tag + ' vm NO-HEYGEN-KEY: clear message names the voice + the HeyGen key', p.els.ttsGroqStatus.textContent.indexOf('HeyGen key needed') >= 0 && p.els.ttsGroqStatus.textContent.indexOf('IBRAHIM KNIGHT') >= 0, 'status=' + p.els.ttsGroqStatus.textContent.slice(0, 100));
      const p2 = playBase(src, { groqKeys: ['gsk_test1'], heygenKey: 'hg_test_key' });
      await playVoice(p2.sb, 'heygen:my-vioce-spanish');
      check(tag + ' vm HEYGEN-WITH-KEY: heygenTtsChunk got exact voice + sample + key + language en', p2.apiCalls.heygenTtsChunk.length === 1 && p2.apiCalls.heygenTtsChunk[0].voice === 'heygen:my-vioce-spanish' && p2.apiCalls.heygenTtsChunk[0].text === SAMPLE && p2.apiCalls.heygenTtsChunk[0].key === 'hg_test_key' && p2.apiCalls.heygenTtsChunk[0].language === 'en', JSON.stringify(p2.apiCalls.heygenTtsChunk[0] || {}));
      check(tag + ' vm HEYGEN-WITH-KEY: audio plays + state on the HeyGen voice', p2.els.ttsPreviewAudio._playCalls === 1 && playingBtns(p2.allEls).length === 1 && playingBtns(p2.allEls)[0].getAttribute('data-voice') === 'heygen:my-vioce-spanish');
    }

    // ---- vm: Groq backend failure / Gemini backup label / slow-synth race / browser fallback ----
    {
      const p = playBase(src, { groqKeys: ['gsk_test1'], ttsChunkImpl: () => ({ ok: false, status: 429, error: '429 = Groq limit' }) });
      await playVoice(p.sb, 'troy');
      check(tag + ' vm GROQ-FAIL: no audio, state cleared, fail message shown', p.els.ttsPreviewAudio._playCalls === 0 && playingBtns(p.allEls).length === 0 && p.els.ttsGroqStatus.textContent.indexOf('Preview fail') >= 0, 'status=' + p.els.ttsGroqStatus.textContent.slice(0, 80));
      const p2 = playBase(src, { groqKeys: [], geminiKeys: ['AIza_test'], ttsChunkImpl: () => ({ ok: true, status: 200, audioBase64: EDGE_B64, provider: 'gemini' }) });
      await playVoice(p2.sb, 'troy');
      check(tag + ' vm GEMINI-BACKUP: Gemini-provider answer still plays, status names the backup', p2.els.ttsPreviewAudio._playCalls === 1 && p2.els.ttsGroqStatus.textContent.indexOf('(Gemini backup)') >= 0, 'status=' + p2.els.ttsGroqStatus.textContent.slice(0, 80));
      const p3 = playBase(src, { groqKeys: [], geminiKeys: ['AIza_test'] });
      await playVoice(p3.sb, 'troy');
      check(tag + ' vm GEMINI-ONLY-KEYS: Groq key missing but Gemini key saved -> ttsChunk still tried (main.js backup)', p3.apiCalls.ttsChunk.length === 1 && p3.els.ttsPreviewAudio._playCalls === 1);
    }
    {
      // Slow Jorge synth loses the race to fast Guy — Guy stays playing.
      let resolveJorge = null;
      const jorgeSlow = new Promise((res) => { resolveJorge = res; });
      const p = playBase(src, {
        edgeTtsChunkImpl: (args) => {
          if (args.voice === 'es-MX-JorgeNeural') return jorgeSlow;
          return { ok: true, audioBase64: EDGE_B64 };
        },
      });
      const jorgeP = playVoice(p.sb, 'edge:es-MX-JorgeNeural');
      await sleep(20);
      await playVoice(p.sb, 'edge:en-US-GuyNeural');
      resolveJorge({ ok: true, audioBase64: EDGE_B64 });
      await jorgeP;
      await sleep(20);
      check(tag + ' vm RACE: slow first synth resolving late does not steal the playing state', playingBtns(p.allEls).length === 1 && playingBtns(p.allEls)[0].getAttribute('data-voice') === 'edge:en-US-GuyNeural');
    }
    {
      // No apexAPI (browser mode): direct Groq fetch fallback, exact voice + sample.
      const p = playBase(src, { groqKeys: [], geminiKeys: [], sbGroqKey: 'gsk_test1', apexAPI: {} });
      await playVoice(p.sb, 'austin');
      check(tag + ' vm BROWSER-FALLBACK: direct Groq fetch with exact voice + sample', p.calls.fetch.length === 1 && String(p.calls.fetch[0].url).indexOf('api.groq.com/openai/v1/audio/speech') >= 0 && JSON.parse(p.calls.fetch[0].opts.body).voice === 'austin' && JSON.parse(p.calls.fetch[0].opts.body).input === SAMPLE, 'url=' + (p.calls.fetch[0] || {}).url);
      check(tag + ' vm BROWSER-FALLBACK: audio plays', p.els.ttsPreviewAudio._playCalls === 1);
      const p2 = playBase(src, { groqKeys: [], geminiKeys: [], apexAPI: {} });
      await playVoice(p2.sb, 'austin');
      check(tag + ' vm BROWSER-FALLBACK-NO-KEY: no fetch, clear Groq-key message', p2.calls.fetch.length === 0 && p2.els.ttsGroqStatus.textContent.indexOf('Groq key needed') >= 0);
    }
    {
      // Edge backend unavailable -> clear fail, no silent anything.
      const p = playBase(src, { apexAPI: {} });
      await playVoice(p.sb, 'edge:es-MX-JorgeNeural');
      check(tag + ' vm EDGE-UNAVAILABLE: fail message, no audio, no state', p.els.ttsPreviewAudio._playCalls === 0 && playingBtns(p.allEls).length === 0 && p.els.ttsGroqStatus.textContent.indexOf('Preview fail') >= 0);
    }

    // ---- vm: generation lock re-run on the MY-patched source (Worker 4 S1–S5) ----
    let r = await runHandlerScenario(src, { clickVoice: 'edge:en-US-GuyNeural', script: SPANISH, lang: 'es', groqKeys: [], geminiKeys: [] });
    check(tag + ' LOCK vm S1: Edge TTS called with the SELECTED voice (Guy, not Jorge)', r.apiCalls.edgeTtsChunk.length === 1 && r.apiCalls.edgeTtsChunk[0].voice === 'en-US-GuyNeural', 'voice=' + (r.apiCalls.edgeTtsChunk[0] || {}).voice);
    check(tag + ' LOCK vm S1: audio made + loaded (Spanish file)', /✓ Audio is made/.test(r.status) && r.calls.setAudio.length === 1, 'status=' + r.status.slice(0, 60));
    r = await runHandlerScenario(src, { clickVoice: 'troy', script: SPANISH, lang: 'es', groqKeys: ['gsk_test1'], geminiKeys: ['AIza_test'] });
    check(tag + ' LOCK vm S2: Groq+Spanish+Gemini -> NO backend call at all', r.apiCalls.ttsChunk.length === 0 && r.apiCalls.edgeTtsChunk.length === 0 && r.apiCalls.heygenTtsChunk.length === 0);
    check(tag + ' LOCK vm S2: error names the selected voice + language, no audio', /Voice lock/.test(r.status) && r.status.indexOf('APEX VALENTINO') >= 0 && r.ttsBlob === null && r.calls.setAudio.length === 0, 'status=' + r.status.slice(0, 90));
    r = await runHandlerScenario(src, {
      clickVoice: 'troy', script: ENGLISH, lang: 'en', groqKeys: ['gsk_test1'], geminiKeys: ['AIza_test'],
      ttsChunkImpl: () => ({ ok: true, status: 200, audioBase64: Buffer.from([1, 2, 3, 4]).toString('base64'), provider: 'gemini' }),
    });
    check(tag + ' LOCK vm S3: Gemini-provider chunk -> TTS fail naming the voice, no audio', /✗ TTS fail/.test(r.status) && /VOICE LOCK/.test(r.status) && r.ttsBlob === null, 'status=' + r.status.slice(0, 90));
    r = await runHandlerScenario(src, { clickVoice: 'troy', script: ENGLISH, lang: 'en', groqKeys: ['gsk_test1'], geminiKeys: ['AIza_test'] });
    check(tag + ' LOCK vm S4: Groq called with exactly troy, audio made', r.apiCalls.ttsChunk.length === 1 && r.apiCalls.ttsChunk[0].voice === 'troy' && r.ttsBlob !== null);
    r = await runHandlerScenario(src, { voiceMode: 'all', clickVoice: 'heygen:ibrahim-knight', script: SPANISH, lang: 'es', groqKeys: [], geminiKeys: [] });
    check(tag + ' LOCK vm S5: HeyGen selected without key -> no HeyGen call, key message, no audio', r.apiCalls.heygenTtsChunk.length === 0 && r.status.indexOf('Send the script to me') >= 0 && r.ttsBlob === null, 'status=' + r.status.slice(0, 80));
  }
}

main().then(() => {
  console.log('\n' + pass + ' PASS, ' + fail + ' FAIL');
  process.exit(fail ? 1 : 0);
}).catch((e) => {
  console.log('HARNESS ERROR', e && e.stack ? e.stack : e);
  process.exit(1);
});
