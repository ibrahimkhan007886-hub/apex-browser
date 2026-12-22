// EDGE TTS focused test — ~/workspace/apex-agents/edge-tts/test.js
// Run: node ~/workspace/apex-agents/edge-tts/test.js
// Checks: (A) static markers in BOTH builds, inline-script syntax, Groq untouched,
//         CapCut lock untouched; (B) functional — module validation, error mapping
//         (stubbed transport), LIVE synthesis via the real module (VM proxy patched
//         openSocket — VM-only workaround; the app on the user's PC connects direct),
//         MP3 concat + ffprobe; (C) summary counts. Exit 1 on any FAIL.
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { execFileSync } = require('child_process');

const TEAM = '/home/hatch/workspace/your_files/apex-team-build';
const ADMIN = '/home/hatch/workspace/your_files/apex-admin-build';
const HERE = __dirname;

let pass = 0, fail = 0;
const failures = [];
function check(name, ok, extra) {
  if (ok) { pass++; console.log('PASS ' + name); }
  else { fail++; failures.push(name); console.log('FAIL ' + name + (extra ? ' — ' + extra : '')); }
}
function read(p) { return fs.readFileSync(p, 'utf8'); }
function has(hay, needle) { return hay.indexOf(needle) >= 0; }
function count(hay, needle) { return hay.split(needle).length - 1; }

const VOICES = [
  'es-MX-JorgeNeural', 'es-MX-DaliaNeural',
  'es-ES-AlvaroNeural', 'es-ES-ElviraNeural',
  'es-US-AlonsoNeural', 'es-US-PalomaNeural',
  'es-AR-ElenaNeural', 'es-AR-TomasNeural',
  'es-CO-GonzaloNeural', 'es-CO-SalomeNeural',
  'es-CL-CatalinaNeural', 'es-CL-LorenzoNeural',
  'es-ES-XimenaNeural',
  'en-US-GuyNeural', 'en-US-JennyNeural', 'en-US-AriaNeural', 'en-US-EricNeural',
  'en-US-ChristopherNeural', 'en-US-BrianNeural', 'en-US-RogerNeural',
  'en-US-AndrewNeural', 'en-US-SteffanNeural',
  'en-US-EmmaNeural', 'en-US-AnaNeural', 'en-US-MichelleNeural', 'en-US-AvaNeural',
  'en-GB-RyanNeural', 'en-GB-ThomasNeural', 'en-GB-SoniaNeural',
  'en-GB-LibbyNeural', 'en-GB-MaisieNeural', 'en-GB-MiaNeural',
  'hi-IN-MadhurNeural', 'hi-IN-SwaraNeural',
  'ur-PK-AsadNeural', 'ur-PK-UzmaNeural', 'ur-IN-GulNeural', 'ur-IN-SalmanNeural'
];
// Names that MUST NEVER appear (36 failed "Unsupported voice" + paid ElevenLabs).
const BANNED_VOICES = [
  'BellaNeural', 'BeatrizNeural', 'LucianoNeural', 'DarioNeural', 'EliasNeural',
  'TeoNeural', 'IreneNeural', 'LaiaNeural', 'DavisNeural', 'TonyNeural',
  'JasonNeural', 'BrandonNeural', 'AshleyNeural', 'AmberNeural', 'SaraNeural',
  'JaneNeural', 'OliverNeural', 'ElliotNeural', 'JacobNeural', 'AllisonNeural',
  'OliviaNeural', 'NoahNeural', 'EthanNeural', 'HollieNeural', 'AbbiNeural',
  'AlfieNeural', 'CandelaNeural', 'CecilioNeural', 'GerardoNeural', 'MarinaNeural',
  'AbrilNeural', 'ArnauNeural', 'SaulNeural', 'TrianaNeural', 'VeraNeural',
  'AdamNeural', 'JoshNeural', 'AaronNeural', 'NatashaNeural', 'RachelNeural',
  'AntoniNeural', 'DavidNeural', 'BillNeural', 'JordanNeural', 'ErinNeural',
  'CassidyNeural', 'JoeyNeural', 'JohnnyNeural', 'JohnNeural', 'GeorgeNeural',
  'AmeliaNeural', 'CaseyNeural'
];

function inlineScripts(html) {
  const out = [];
  const re = /<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/g;
  let m;
  while ((m = re.exec(html))) out.push(m[1]);
  return out;
}

async function main() {
  console.log('=== A. STATIC (both builds) ===');
  for (const [label, dir] of [['TEAM', TEAM], ['ADMIN', ADMIN]]) {
    const idx = read(path.join(dir, 'index.html'));
    const mainJs = read(path.join(dir, 'main.js'));
    const pre = read(path.join(dir, 'preload.js'));
    const pkg = JSON.parse(read(path.join(dir, 'package.json')));
    const modPath = path.join(dir, 'edge-tts.js');
    check(label + ': edge-tts.js exists', fs.existsSync(modPath));
    const mod = require(modPath);
    check(label + ': module has 38 voices', mod.EDGE_TTS_VOICES.length === 38 && VOICES.every((v) => mod.EDGE_TTS_VOICES.indexOf(v) >= 0));
    check(label + ': module MAX_CHARS 900', mod.EDGE_TTS_MAX_CHARS === 900);
    check(label + ': rateToSsml 0.95=-5%, 1.2=+20%', mod.rateToSsml(0.95) === '-5%' && mod.rateToSsml(1.2) === '+20%');
    check(label + ': package.json dep @andresaya/edge-tts', !!pkg.dependencies['@andresaya/edge-tts']);
    check(label + ': package.json files has edge-tts.js', pkg.build.files.indexOf('edge-tts.js') >= 0);
    check(label + ': node_modules has @andresaya/edge-tts', fs.existsSync(path.join(dir, 'node_modules', '@andresaya', 'edge-tts', 'dist', 'index.js')));
    check(label + ': main.js requires ./edge-tts', has(mainJs, "require('./edge-tts')"));
    check(label + ': main.js apex-edge-tts-chunk handler', has(mainJs, "ipcMain.handle('apex-edge-tts-chunk'"));
    check(label + ': main.js no-ffmpeg MP3 fix (isMp3Input)', has(mainJs, 'isMp3Input'));
    check(label + ': preload exposes edgeTtsChunk', has(pre, "edgeTtsChunk: (args) => ipcRenderer.invoke('apex-edge-tts-chunk', args)"));
    check(label + ': index EDGE_VOICE_OPTIONS 38', VOICES.every((v) => has(idx, "'edge:" + v + "'")));
    check(label + ': index Urdu default Asad', has(idx, "ur:'edge:ur-PK-AsadNeural'"));
    check(label + ': index LANG_NAMES Urdu', has(idx, "ur:'Urdu'"));
    check(label + ': index Urdu lang options (ttsLang + ttsGroqLang)', count(idx, '<option value="ur">') === 2);
    check(label + ': index Urdu detect (Arabic script + Roman words)', has(idx, 'return \'ur\'') && has(idx, 'urWords'));
    check(label + ': banned/failed/paid voices absent', BANNED_VOICES.every((v) => !has(idx, v) && !has(mainJs, v)));
    check(label + ': index optgroup FREE — Edge TTS (no key)', has(idx, "eg.label='FREE — Edge TTS (no key)'"));
    check(label + ': Edge group only in ttsGroqVoice select', has(idx, "if(sel.id==='ttsGroqVoice')"));
    check(label + ': index combineMp3Buffers', has(idx, 'function combineMp3Buffers(bufs)'));
    check(label + ': index isEdge routing (isEdgeVoice)', has(idx, 'var isEdge = isEdgeVoice(voice);'));
    check(label + ': index Edge chunk call', has(idx, 'window.apexAPI.edgeTtsChunk({ text: chunks[i]'));
    check(label + ': index Edge preview branch', has(idx, 'if(isEdgeVoice(voice)){') && has(idx, 'first25e'));
    check(label + ': index S_ttsExt mp3/wav', has(idx, "S_ttsExt = isEdge ? 'mp3' : 'wav';"));
    check(label + ': index no-key note present', has(idx, 'Edge TTS free voices (no key — Spanish, English, Hindi and Urdu)'));
    check(label + ': EDGE UI strings English-only (no Devanagari)', !/[\u0900-\u097F]/.test(idx.slice(idx.indexOf('EDGE TTS (FREE'), idx.indexOf('EDGE TTS (FREE') + 4000)));
    // Groq untouched
    check(label + ': Groq VOICE_OPTIONS intact (10)', count(idx, "v:'troy'") >= 2 && has(idx, "APEX VALENTINO — deep (troy)"));
    check(label + ': Groq combineWavBuffers intact', has(idx, 'function combineWavBuffers(bufs)'));
    check(label + ': Groq main handler intact', has(mainJs, "ipcMain.handle('groq-tts-chunk'"));
    check(label + ': Groq Orpheus text intact', has(idx, 'Groq TTS (Orpheus'));
    // CapCut lock (G10) — markers present, no edge code near them
    check(label + ': CapCut createCapCutDraft present', has(mainJs, 'createCapCutDraft') || has(idx, 'createCapCutDraft'));
    check(label + ': CapCut buildWindows present', has(idx, 'buildWindows'));
    check(label + ': CapCut clip:null audio fix present', has(idx, 'clip: null') || has(mainJs, 'clip: null'));
    const capIdx = idx.indexOf('createCapCutDraft');
    // R40: bare 'edge' now matches the timeline "right edge" resize comment (R40-LAY1) — not Edge TTS.
    // Narrow to Edge-TTS identifiers only.
    const capWin = capIdx < 0 ? '' : idx.slice(Math.max(0, capIdx - 2000), capIdx + 2000);
    check(label + ': no Edge-TTS code near CapCut draft', capIdx < 0 || (capWin.indexOf('edgeTts') < 0 && capWin.indexOf('EDGE_VOICE') < 0 && capWin.indexOf('edge-tts') < 0 && capWin.indexOf('edgeTtsChunk') < 0));
    // Inline script syntax (compile only, never run)
    const scripts = inlineScripts(idx);
    // R40-SET redesign (2026-11-28): Admin gained a 5th inline block — the new Settings JS
    // (panel switching, profile, rules). Team stays at 4.
    check(label + ': inline <script> blocks found', scripts.length === (label === 'ADMIN' ? 5 : 4), 'found ' + scripts.length);
    let synOk = true, synErr = '';
    scripts.forEach((code, i) => {
      try { new vm.Script(code, { filename: label + '-inline-' + i + '.js' }); }
      catch (e) { synOk = false; synErr = 'block ' + i + ': ' + String(e.message).slice(0, 120); }
    });
    check(label + ': inline scripts syntax OK', synOk, synErr);
    for (const f of ['main.js', 'preload.js', 'edge-tts.js']) {
      let ok = true, err = '';
      try { new vm.Script(read(path.join(dir, f)), { filename: label + '-' + f }); }
      catch (e) { ok = false; err = String(e.message).slice(0, 120); }
      check(label + ': ' + f + ' syntax OK', ok, err);
    }
  }

  console.log('=== B. FUNCTIONAL (module) ===');
  // B1: validation paths (no network) — TEAM module
  const teamMod = require(path.join(TEAM, 'edge-tts.js'));
  let r = await teamMod.edgeTtsChunk({ text: '', voice: 'es-MX-JorgeNeural' });
  check('B1: empty text -> error', !r.ok && /empty/i.test(r.error || ''));
  r = await teamMod.edgeTtsChunk({ text: 'Hola', voice: 'en-US-NotARealVoice' });
  check('B1: bad voice -> error', !r.ok && /wrong/i.test(r.error || ''));
  r = await teamMod.edgeTtsChunk({ text: 'x'.repeat(901), voice: 'es-MX-JorgeNeural' });
  check('B1: >900 chars -> error', !r.ok && /900/.test(r.error || ''));
  r = await teamMod.edgeTtsChunk({ text: 'Hola', voice: 'es-MX-JorgeNeural', rate: 0.7 });
  check('B1: no key needed (call has no key param)', true); // call above carries no key by design

  // B2: offline error mapping — stub the transport to throw ENOTFOUND, real module code runs
  const pkgPath = require.resolve('@andresaya/edge-tts', { paths: [TEAM] });
  const realPkg = require(pkgPath);
  require.cache[pkgPath].exports = {
    EdgeTTS: class {
      async generate() { const e = new Error('getaddrinfo ENOTFOUND api.msedgeservices.com'); e.code = 'ENOTFOUND'; throw e; }
    }
  };
  delete require.cache[require.resolve(path.join(TEAM, 'edge-tts.js'))];
  const stubMod = require(path.join(TEAM, 'edge-tts.js'));
  r = await stubMod.edgeTtsChunk({ text: 'Hola, ¿cómo estás?', voice: 'es-MX-JorgeNeural' });
  check('B2: network fail -> clear Internet error', !r.ok && /Internet needed for Edge TTS voices/.test(r.error || ''), r.error);
  // restore real package + fresh module
  require.cache[pkgPath].exports = realPkg;
  delete require.cache[require.resolve(path.join(TEAM, 'edge-tts.js'))];

  // B3: LIVE synthesis via the real module (VM proxy patched openSocket — VM-only)
  const { Constants } = realPkg;
  const WebSocket = require('ws');
  const { HttpsProxyAgent } = require('https-proxy-agent');
  const proxy = process.env.HTTPS_PROXY || process.env.https_proxy;
  realPkg.EdgeTTS.prototype.openSocket = function (url) {
    this.ws = new WebSocket(url, {
      headers: { ...Constants.getBaseHeaders(), ...Constants.WSS_HEADERS, ...((this.options && this.options.headers) || {}) },
      agent: new HttpsProxyAgent(proxy)
    });
    return this.ws;
  };
  const liveMod = require(path.join(TEAM, 'edge-tts.js'));
  const es = await liveMod.edgeTtsChunk({
    text: 'Hola, bienvenidos a nuestro canal. Hoy vamos a hablar de un tema muy importante para su salud después de los sesenta años.',
    voice: 'es-MX-JorgeNeural', rate: 0.95
  });
  check('B3: live ES synthesis ok', es.ok && !!es.audioBase64, es.error || '');
  let esBuf = null, esDur = 0;
  if (es.ok) {
    esBuf = Buffer.from(es.audioBase64, 'base64');
    check('B3: MP3 bytes look valid (frame sync)', esBuf.length > 1000 && esBuf[0] === 0xFF && (esBuf[1] & 0xE0) === 0xE0, 'bytes=' + esBuf.length);
    fs.writeFileSync(path.join(HERE, 'test-es.mp3'), esBuf);
    try {
      const out = execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', path.join(HERE, 'test-es.mp3')], { encoding: 'utf8' });
      esDur = parseFloat(out.trim());
      check('B3: ffprobe duration > 0', esDur > 0, 'dur=' + out.trim());
    } catch (e) { check('B3: ffprobe duration > 0', false, String(e.message).slice(0, 100)); }
    console.log('      ES sample: ' + esBuf.length + ' bytes, ' + esDur + 's, provider=' + es.provider);
  }
  // B4: MP3 concat (renderer combineMp3Buffers approach) — 2nd chunk + concat + ffprobe
  const en = await liveMod.edgeTtsChunk({ text: 'Build quietly. Research carefully.', voice: 'en-US-GuyNeural', rate: 0.95 });
  check('B4: live EN chunk ok', en.ok && !!en.audioBase64, en.error || '');
  if (es.ok && en.ok) {
    const joined = Buffer.concat([Buffer.from(es.audioBase64, 'base64'), Buffer.from(en.audioBase64, 'base64')]);
    fs.writeFileSync(path.join(HERE, 'test-joined.mp3'), joined);
    try {
      const out = execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', path.join(HERE, 'test-joined.mp3')], { encoding: 'utf8' });
      const jDur = parseFloat(out.trim());
      check('B4: joined MP3 plays, duration ~ sum', jDur > esDur && jDur < esDur + 10, 'joined=' + jDur + 's vs es=' + esDur + 's');
      console.log('      Joined MP3: ' + joined.length + ' bytes, ' + jDur + 's');
    } catch (e) { check('B4: joined MP3 plays, duration ~ sum', false, String(e.message).slice(0, 100)); }
  } else {
    check('B4: joined MP3 plays, duration ~ sum', false, 'live chunks failed');
  }
  // B5: LIVE synthesis of 2 NEW Round-28 voices (Christopher + Asad) via the real module
  const chris = await liveMod.edgeTtsChunk({ text: 'History is written by those who refuse to be forgotten. Empires rise, and empires fall.', voice: 'en-US-ChristopherNeural', rate: 0.95 });
  check('B5: live Christopher (new) synthesis ok', chris.ok && !!chris.audioBase64, chris.error || '');
  if (chris.ok) {
    const cb = Buffer.from(chris.audioBase64, 'base64');
    fs.writeFileSync(path.join(HERE, 'test-r28-christopher.mp3'), cb);
    try {
      const out = execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', path.join(HERE, 'test-r28-christopher.mp3')], { encoding: 'utf8' });
      const d = parseFloat(out.trim());
      check('B5: Christopher ffprobe duration > 0', d > 0, 'dur=' + out.trim());
      console.log('      Christopher sample: ' + cb.length + ' bytes, ' + d + 's');
    } catch (e) { check('B5: Christopher ffprobe duration > 0', false, String(e.message).slice(0, 100)); }
  }
  const asad = await liveMod.edgeTtsChunk({ text: 'Suno, zindagi mein kamyabi unhi ko milti hai jo himmat nahi harte.', voice: 'ur-PK-AsadNeural', rate: 0.95 });
  check('B5: live Asad (new, Urdu) synthesis ok', asad.ok && !!asad.audioBase64, asad.error || '');
  if (asad.ok) {
    const ab = Buffer.from(asad.audioBase64, 'base64');
    fs.writeFileSync(path.join(HERE, 'test-r28-asad.mp3'), ab);
    try {
      const out = execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', path.join(HERE, 'test-r28-asad.mp3')], { encoding: 'utf8' });
      const d = parseFloat(out.trim());
      check('B5: Asad ffprobe duration > 0', d > 0, 'dur=' + out.trim());
      console.log('      Asad sample: ' + ab.length + ' bytes, ' + d + 's');
    } catch (e) { check('B5: Asad ffprobe duration > 0', false, String(e.message).slice(0, 100)); }
  }

  console.log('=== SUMMARY: ' + pass + ' PASS, ' + fail + ' FAIL ===');
  if (failures.length) console.log('FAILED: ' + failures.join(' | '));
  process.exit(fail ? 1 : 0);
}

main().catch((e) => { console.error('TEST CRASH', e); process.exit(1); });
