// muse-tts.js — Muse-side Edge TTS helper (FREE, no key, no credits)
// Generates MP3 narration from a script in one of the 38 tested-working
// Edge TTS voices (12 original + 26 faceless additions, all real-tested
// 2026-11-27 — see test-results-faceless.json / test-results-faceless2.json).
// Runs on THIS VM only — it uses the VM-tested proxy transport (see
// ProxyEdgeTTS below); on the user's Windows PC the APEX app does its
// own synthesis, no proxy needed.
// Usage:
//   node muse-tts.js --voice christopher --text "Hello..." --out out.mp3
//   node muse-tts.js --voice dalia --file script.txt --out out.mp3 --rate -5%
//   node muse-tts.js --list            (show the 38 voices, niche-wise)
//   node muse-tts.js --help
// Defaults: voice=jorge, rate=-5% (speed 0.95, user delivery standard).
// Rate accepts SSML percent ("-5%", "+10%") or a speed decimal ("0.95").
// Long scripts are split into <=900-char chunks at sentence boundaries
// (decimals protected), synthesized sequentially, and concatenated into one MP3.
// HONEST RULE: these are stock Microsoft voices. NEVER present one as
// ElevenLabs Adam/Josh/etc. — the skill maps "closest FREE match for X-style".
'use strict';
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const { EdgeTTS, Constants } = require('@andresaya/edge-tts');
const WebSocket = require('ws');
const { HttpsProxyAgent } = require('https-proxy-agent');

const MAX_CHARS = 900;

// ---- Voice map: short name -> { full, lang, gender, niche, label } ----
// Every entry below passed a real live synthesis test on this VM
// (valid MP3, ffprobe duration > 0). 36 other candidate names FAILED
// with "Unsupported voice" on the free endpoint and were dropped —
// see test-voices.js / test-voices2.js and the results JSON files.
const NICHE_ORDER = ['Documentary/History', 'Motivation', 'Horror/Mystery', 'Tech News', 'Education', 'Reels/Lifestyle', 'British Storyteller', 'Spanish', 'Hindi', 'Urdu'];
const VOICES = {
  // --- Original 12 (APEX Round 27, verified 12/12) ---
  jorge:   { full: 'es-MX-JorgeNeural',   lang: 'es', gender: 'M', niche: 'Spanish', label: 'Jorge (M, Spanish, Mexico)' },
  dalia:   { full: 'es-MX-DaliaNeural',   lang: 'es', gender: 'F', niche: 'Spanish', label: 'Dalia (F, Spanish, Mexico)' },
  alvaro:  { full: 'es-ES-AlvaroNeural',  lang: 'es', gender: 'M', niche: 'Spanish', label: 'Alvaro (M, Spanish, Spain)' },
  elvira:  { full: 'es-ES-ElviraNeural',  lang: 'es', gender: 'F', niche: 'Spanish', label: 'Elvira (F, Spanish, Spain)' },
  alonso:  { full: 'es-US-AlonsoNeural',  lang: 'es', gender: 'M', niche: 'Spanish', label: 'Alonso (M, Spanish, USA)' },
  paloma:  { full: 'es-US-PalomaNeural',  lang: 'es', gender: 'F', niche: 'Spanish', label: 'Paloma (F, Spanish, USA)' },
  guy:     { full: 'en-US-GuyNeural',     lang: 'en', gender: 'M', niche: 'Documentary/History', label: 'Guy (M, English, USA)' },
  jenny:   { full: 'en-US-JennyNeural',   lang: 'en', gender: 'F', niche: 'Education', label: 'Jenny (F, English, USA)' },
  aria:    { full: 'en-US-AriaNeural',    lang: 'en', gender: 'F', niche: 'Tech News', label: 'Aria (F, English, USA)' },
  eric:    { full: 'en-US-EricNeural',    lang: 'en', gender: 'M', niche: 'Motivation', label: 'Eric (M, English, USA)' },
  madhur:  { full: 'hi-IN-MadhurNeural',  lang: 'hi', gender: 'M', niche: 'Hindi', label: 'Madhur (M, Hindi, India)' },
  swara:   { full: 'hi-IN-SwaraNeural',   lang: 'hi', gender: 'F', niche: 'Hindi', label: 'Swara (F, Hindi, India)' },
  // --- Faceless additions (tested 2026-11-27, all PASS) ---
  christopher: { full: 'en-US-ChristopherNeural', lang: 'en', gender: 'M', niche: 'Documentary/History', label: 'Christopher (M, English, USA)' },
  brian:       { full: 'en-US-BrianNeural',       lang: 'en', gender: 'M', niche: 'Documentary/History', label: 'Brian (M, English, USA)' },
  roger:       { full: 'en-US-RogerNeural',       lang: 'en', gender: 'M', niche: 'Documentary/History', label: 'Roger (M, English, USA)' },
  steffan:     { full: 'en-US-SteffanNeural',     lang: 'en', gender: 'M', niche: 'Horror/Mystery', label: 'Steffan (M, English, USA)' },
  andrew:      { full: 'en-US-AndrewNeural',      lang: 'en', gender: 'M', niche: 'Motivation', label: 'Andrew (M, English, USA)' },
  emma:        { full: 'en-US-EmmaNeural',        lang: 'en', gender: 'F', niche: 'Education', label: 'Emma (F, English, USA)' },
  ana:         { full: 'en-US-AnaNeural',         lang: 'en', gender: 'F', niche: 'Education', label: 'Ana (F, English, USA)' },
  michelle:    { full: 'en-US-MichelleNeural',    lang: 'en', gender: 'F', niche: 'Reels/Lifestyle', label: 'Michelle (F, English, USA)' },
  ava:         { full: 'en-US-AvaNeural',         lang: 'en', gender: 'F', niche: 'Reels/Lifestyle', label: 'Ava (F, English, USA)' },
  ryan:        { full: 'en-GB-RyanNeural',        lang: 'en', gender: 'M', niche: 'British Storyteller', label: 'Ryan (M, English, UK)' },
  thomas:      { full: 'en-GB-ThomasNeural',      lang: 'en', gender: 'M', niche: 'British Storyteller', label: 'Thomas (M, English, UK)' },
  sonia:       { full: 'en-GB-SoniaNeural',       lang: 'en', gender: 'F', niche: 'British Storyteller', label: 'Sonia (F, English, UK)' },
  libby:       { full: 'en-GB-LibbyNeural',       lang: 'en', gender: 'F', niche: 'British Storyteller', label: 'Libby (F, English, UK)' },
  maisie:      { full: 'en-GB-MaisieNeural',      lang: 'en', gender: 'F', niche: 'British Storyteller', label: 'Maisie (F, English, UK)' },
  mia:         { full: 'en-GB-MiaNeural',         lang: 'en', gender: 'F', niche: 'British Storyteller', label: 'Mia (F, English, UK)' },
  elena:       { full: 'es-AR-ElenaNeural',       lang: 'es', gender: 'F', niche: 'Spanish', label: 'Elena (F, Spanish, Argentina)' },
  tomas:       { full: 'es-AR-TomasNeural',       lang: 'es', gender: 'M', niche: 'Spanish', label: 'Tomas (M, Spanish, Argentina)' },
  gonzalo:     { full: 'es-CO-GonzaloNeural',     lang: 'es', gender: 'M', niche: 'Spanish', label: 'Gonzalo (M, Spanish, Colombia)' },
  salome:      { full: 'es-CO-SalomeNeural',      lang: 'es', gender: 'F', niche: 'Spanish', label: 'Salome (F, Spanish, Colombia)' },
  catalina:    { full: 'es-CL-CatalinaNeural',    lang: 'es', gender: 'F', niche: 'Spanish', label: 'Catalina (F, Spanish, Chile)' },
  lorenzo:     { full: 'es-CL-LorenzoNeural',     lang: 'es', gender: 'M', niche: 'Spanish', label: 'Lorenzo (M, Spanish, Chile)' },
  ximena:      { full: 'es-ES-XimenaNeural',      lang: 'es', gender: 'F', niche: 'Spanish', label: 'Ximena (F, Spanish, Spain)' },
  asad:        { full: 'ur-PK-AsadNeural',        lang: 'ur', gender: 'M', niche: 'Urdu', label: 'Asad (M, Urdu, Pakistan)' },
  uzma:        { full: 'ur-PK-UzmaNeural',        lang: 'ur', gender: 'F', niche: 'Urdu', label: 'Uzma (F, Urdu, Pakistan)' },
  gul:         { full: 'ur-IN-GulNeural',         lang: 'ur', gender: 'F', niche: 'Urdu', label: 'Gul (F, Urdu, India)' },
  salman:      { full: 'ur-IN-SalmanNeural',      lang: 'ur', gender: 'M', niche: 'Urdu', label: 'Salman (M, Urdu, India)' }
};
// Accept full Neural names too.
for (const [short, v] of Object.entries(VOICES)) VOICES[v.full.toLowerCase()] = v;

function listVoices() {
  const shorts = Object.keys(VOICES).filter((s) => !s.includes('neural'));
  console.log('Edge TTS free voices (' + shorts.length + ', no key, no credits — all live-tested):');
  for (const niche of NICHE_ORDER) {
    const inNiche = shorts.filter((s) => VOICES[s].niche === niche);
    if (!inNiche.length) continue;
    console.log('  [' + niche + ']');
    for (const short of inNiche) {
      const v = VOICES[short];
      console.log('    ' + short.padEnd(12) + ' ' + v.label + '  [' + v.full + ']');
    }
  }
}

function resolveVoice(name) {
  if (!name) return VOICES.jorge;
  const v = VOICES[String(name).trim().toLowerCase()];
  return v || null;
}

function parseRate(raw) {
  const s = String(raw == null ? '-5%' : raw).trim();
  if (/^[+-]?\d+(\.\d+)?%$/.test(s)) return s; // already SSML percent
  const n = Number(s);
  if (!Number.isNaN(n) && n >= 0.5 && n <= 1.5) {
    const pct = Math.round((n - 1) * 100);
    return (pct >= 0 ? '+' : '') + pct + '%';
  }
  return null;
}

// ---- VM proxy transport (tested by probe2.js) ----
// This VM's egress goes through an authenticated proxy; direct WSS fails
// with EPROTO. The APEX app on the user's PC does NOT need this.
class ProxyEdgeTTS extends EdgeTTS {
  openSocket(url) {
    const proxy = process.env.HTTPS_PROXY || process.env.https_proxy;
    this.ws = new WebSocket(url, {
      headers: { ...Constants.getBaseHeaders(), ...Constants.WSS_HEADERS, ...(this.options.headers || {}) },
      ...(proxy ? { agent: new HttpsProxyAgent(proxy) } : {})
    });
    return this.ws;
  }
}

// ---- Chunking: <=900 chars, sentence boundaries, decimals protected ----
const DECIMAL_PLACEHOLDER = '\u0001';
const ABBREV = ['dr', 'sr', 'mr', 'mrs', 'ms', 'st', 'no', 'vs', 'etc', 'ej', 'es', 'u\\.s', 'u\\.k', 'dra', 'lic', 'ing'];
function splitSentences(text) {
  let t = String(text).replace(/\s+/g, ' ').trim();
  // Protect decimals: 3.5 -> 3<PH>5 so the dot never splits a sentence.
  t = t.replace(/(\d)\.(\d)/g, '$1' + DECIMAL_PLACEHOLDER + '$2');
  // Protect abbreviations: Dr. -> Dr<PH> (restore after split).
  for (const ab of ABBREV) {
    t = t.replace(new RegExp('\\b(' + ab + ')\\.', 'gi'), '$1' + DECIMAL_PLACEHOLDER);
  }
  // Split after . ! ? (optionally closing quote) followed by space + capital/number.
  const parts = t.split(/(?<=[.!?]["'»”)]?)\s+(?=[A-ZÁÉÍÓÚÑ0-9"“¿¡])/);
  return parts.map((s) => s.replace(new RegExp(DECIMAL_PLACEHOLDER, 'g'), '.')).map((s) => s.trim()).filter(Boolean);
}

function splitChunks(text) {
  const sentences = splitSentences(text);
  const chunks = [];
  let cur = '';
  const push = () => { if (cur) chunks.push(cur); cur = ''; };
  for (const s of sentences) {
    if (!cur) {
      if (s.length <= MAX_CHARS) { cur = s; continue; }
      // One over-long sentence: split at commas/semicolons, then hard-split.
      const subs = s.split(/(?<=[,;:])\s+/);
      for (const sub of subs) {
        if ((cur + ' ' + sub).trim().length <= MAX_CHARS) { cur = (cur ? cur + ' ' : '') + sub; continue; }
        push();
        if (sub.length <= MAX_CHARS) { cur = sub; continue; }
        let rest = sub;
        while (rest.length > MAX_CHARS) {
          let cut = rest.lastIndexOf(' ', MAX_CHARS);
          if (cut < 100) cut = MAX_CHARS;
          chunks.push(rest.slice(0, cut).trim());
          rest = rest.slice(cut).trim();
        }
        cur = rest;
      }
      continue;
    }
    if ((cur + ' ' + s).length <= MAX_CHARS) { cur += ' ' + s; continue; }
    push();
    if (s.length <= MAX_CHARS) { cur = s; continue; }
    // Over-long sentence after a packed chunk: recurse via the same path.
    const redo = splitChunks(s);
    for (let i = 0; i < redo.length; i++) {
      if (i === 0) { cur = redo[i]; } else { chunks.push(cur); cur = redo[i]; }
    }
  }
  push();
  return chunks;
}

// ---- Synthesis ----
function isNetworkError(e) {
  return /ENOTFOUND|EAI_AGAIN|ECONNREFUSED|ETIMEDOUT|EPROTO|network|fetch failed|socket hang up|403|unauthorized|forbidden/i.test(String((e && e.message) || e));
}

async function synthChunk(text, voiceFull, rate, attempt) {
  const tts = new ProxyEdgeTTS();
  const res = await tts.generate(text, voiceFull, { rate, timeout: 60000 });
  const audio = res && res.audio ? Buffer.from(res.audio) : null;
  if (!audio || !audio.length) throw new Error('Edge TTS returned empty audio for a chunk');
  return audio;
}

function ffprobeDuration(file) {
  try {
    const out = execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', file], { encoding: 'utf8', timeout: 30000 }).trim();
    const d = parseFloat(out);
    return Number.isNaN(d) ? 0 : d;
  } catch (e) {
    return -1; // ffprobe unavailable
  }
}

function parseArgs(argv) {
  const a = {};
  for (let i = 0; i < argv.length; i++) {
    const t = argv[i];
    if (t === '--help' || t === '-h') a.help = true;
    else if (t === '--list') a.list = true;
    else if (t === '--voice') a.voice = argv[++i];
    else if (t === '--text') a.text = argv[++i];
    else if (t === '--file') a.file = argv[++i];
    else if (t === '--out') a.out = argv[++i];
    else if (t === '--rate') a.rate = argv[++i];
    else if (t.startsWith('--voice=')) a.voice = t.slice(8);
    else if (t.startsWith('--text=')) a.text = t.slice(7);
    else if (t.startsWith('--file=')) a.file = t.slice(7);
    else if (t.startsWith('--out=')) a.out = t.slice(6);
    else if (t.startsWith('--rate=')) a.rate = t.slice(7);
    else if (!t.startsWith('--')) { a.text = (a.text ? a.text + ' ' : '') + t; }
  }
  return a;
}

function usage() {
  console.log('Usage: node muse-tts.js --voice <name> (--text "..." | --file script.txt) --out out.mp3 [--rate -5%]');
  console.log('  --voice  one of the 38 free Edge TTS voices (default: jorge). --list shows all, niche-wise.');
  console.log('  --rate   SSML percent like -5% (default) or speed decimal like 0.95.');
  console.log('  Long scripts split into <=900-char chunks at sentence boundaries, then concatenated.');
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  if (args.help) { usage(); listVoices(); return; }
  if (args.list) { listVoices(); return; }

  const voice = resolveVoice(args.voice);
  if (!voice) {
    console.error("ERROR: unknown voice '" + args.voice + "'. Pick one of these 38:");
    listVoices();
    process.exit(2);
  }
  const rate = parseRate(args.rate);
  if (rate === null) {
    console.error("ERROR: bad --rate '" + args.rate + "'. Use SSML percent like -5% or a speed like 0.95.");
    process.exit(2);
  }
  let text = args.text || '';
  if (args.file) {
    if (!fs.existsSync(args.file)) { console.error('ERROR: script file not found: ' + args.file); process.exit(2); }
    text = fs.readFileSync(args.file, 'utf8');
  }
  text = String(text).trim();
  if (!text) { console.error('ERROR: no text. Pass --text "..." or --file script.txt.'); usage(); process.exit(2); }
  if (!args.out) { console.error('ERROR: --out <file.mp3> is required.'); usage(); process.exit(2); }

  const words = text.split(/\s+/).filter(Boolean).length;
  const chunks = splitChunks(text);
  for (const c of chunks) {
    if (c.length > MAX_CHARS) { console.error('ERROR: internal chunk over 900 chars (' + c.length + '). Aborting.'); process.exit(1); }
  }
  console.log('Voice: ' + voice.label + ' [' + voice.full + ']  rate: ' + rate);
  console.log('Words: ' + words + '  chunks: ' + chunks.length + ' (max ' + Math.max(...chunks.map((c) => c.length)) + ' chars)');

  const bufs = [];
  for (let i = 0; i < chunks.length; i++) {
    let lastErr = null;
    let ok = false;
    for (let attempt = 1; attempt <= 2 && !ok; attempt++) {
      try {
        const audio = await synthChunk(chunks[i], voice.full, rate, attempt);
        bufs.push(audio);
        console.log('  chunk ' + (i + 1) + '/' + chunks.length + ': ' + audio.length + ' bytes');
        ok = true;
      } catch (e) {
        lastErr = e;
        if (attempt === 1 && isNetworkError(e)) { console.log('  chunk ' + (i + 1) + ': retry after network error...'); continue; }
        break;
      }
    }
    if (!ok) {
      const m = String((lastErr && lastErr.message) || lastErr);
      if (/ENOTFOUND|EAI_AGAIN|ECONNREFUSED|ETIMEDOUT|EPROTO|network|fetch failed|socket hang up/i.test(m)) {
        console.error('ERROR: network failed — check internet and try again. (' + m.slice(0, 160) + ')');
      } else if (/403|unauthorized|forbidden/i.test(m)) {
        console.error('ERROR: Edge TTS refused the connection (403) — Microsoft may have changed the free service. Groq/HeyGen voices still work.');
      } else {
        console.error('ERROR: synthesis failed on chunk ' + (i + 1) + ': ' + m.slice(0, 200));
      }
      process.exit(1);
    }
  }

  const out = path.resolve(args.out);
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.writeFileSync(out, Buffer.concat(bufs));
  const dur = ffprobeDuration(out);
  const size = fs.statSync(out).size;
  if (dur === 0) { console.error('ERROR: output MP3 failed ffprobe validation (duration 0): ' + out); process.exit(1); }
  console.log('DONE: ' + out);
  console.log('Total: ' + words + ' words, ' + chunks.length + ' chunks, ' + size + ' bytes' + (dur > 0 ? ', duration ' + dur.toFixed(1) + 's' : ' (ffprobe unavailable, duration not checked)'));
  console.log(JSON.stringify({ ok: true, voice: voice.full, rate, words, chunks: chunks.length, bytes: size, durationSec: dur > 0 ? Math.round(dur * 10) / 10 : null, out }));
}

main().catch((e) => { console.error('FATAL: ' + String((e && e.message) || e)); process.exit(1); });
