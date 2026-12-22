// test-voices.js — Faceless-voice candidate test (Muse-side, Edge TTS only)
// Synthesizes one short sentence per candidate voice, saves the MP3,
// ffprobe-verifies it, and writes results JSON. Only WORKING voices
// survive into muse-tts.js. Run: node test-voices.js
// (Uses the same VM proxy transport as muse-tts.js / probe2.js.)
'use strict';
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const { EdgeTTS, Constants } = require('@andresaya/edge-tts');
const WebSocket = require('ws');
const { HttpsProxyAgent } = require('https-proxy-agent');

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

// Candidate = { short, full, lang, gender, niche }
// Niche = faceless YouTube use. Only tested-working ones get kept.
const CANDIDATES = [
  // --- English US, male: documentary / history / motivation ---
  { short: 'christopher', full: 'en-US-ChristopherNeural', lang: 'en', gender: 'M', niche: 'Documentary/History' },
  { short: 'brian',       full: 'en-US-BrianNeural',       lang: 'en', gender: 'M', niche: 'Documentary/History' },
  { short: 'roger',       full: 'en-US-RogerNeural',       lang: 'en', gender: 'M', niche: 'Documentary/History' },
  { short: 'davis',       full: 'en-US-DavisNeural',       lang: 'en', gender: 'M', niche: 'Horror/Mystery' },
  { short: 'steffan',     full: 'en-US-SteffanNeural',     lang: 'en', gender: 'M', niche: 'Horror/Mystery' },
  { short: 'tony',        full: 'en-US-TonyNeural',        lang: 'en', gender: 'M', niche: 'Motivation' },
  { short: 'jason',       full: 'en-US-JasonNeural',       lang: 'en', gender: 'M', niche: 'Motivation' },
  { short: 'brandon',     full: 'en-US-BrandonNeural',     lang: 'en', gender: 'M', niche: 'Motivation' },
  // --- English US, female: education / reels / tech news ---
  { short: 'emma',        full: 'en-US-EmmaNeural',        lang: 'en', gender: 'F', niche: 'Education' },
  { short: 'ana',         full: 'en-US-AnaNeural',         lang: 'en', gender: 'F', niche: 'Education' },
  { short: 'ashley',      full: 'en-US-AshleyNeural',      lang: 'en', gender: 'F', niche: 'Reels/Lifestyle' },
  { short: 'michelle',    full: 'en-US-MichelleNeural',    lang: 'en', gender: 'F', niche: 'Reels/Lifestyle' },
  { short: 'amber',       full: 'en-US-AmberNeural',       lang: 'en', gender: 'F', niche: 'Reels/Lifestyle' },
  { short: 'sara',        full: 'en-US-SaraNeural',        lang: 'en', gender: 'F', niche: 'Tech News' },
  { short: 'jane',        full: 'en-US-JaneNeural',        lang: 'en', gender: 'F', niche: 'Tech News' },
  // --- British storyteller ---
  { short: 'ryan',        full: 'en-GB-RyanNeural',        lang: 'en', gender: 'M', niche: 'British Storyteller' },
  { short: 'thomas',      full: 'en-GB-ThomasNeural',      lang: 'en', gender: 'M', niche: 'British Storyteller' },
  { short: 'oliver',      full: 'en-GB-OliverNeural',      lang: 'en', gender: 'M', niche: 'British Storyteller' },
  { short: 'elliot',      full: 'en-GB-ElliotNeural',      lang: 'en', gender: 'M', niche: 'British Storyteller' },
  { short: 'sonia',       full: 'en-GB-SoniaNeural',       lang: 'en', gender: 'F', niche: 'British Storyteller' },
  { short: 'libby',       full: 'en-GB-LibbyNeural',       lang: 'en', gender: 'F', niche: 'British Storyteller' },
  { short: 'maisie',      full: 'en-GB-MaisieNeural',      lang: 'en', gender: 'F', niche: 'British Storyteller' },
  { short: 'bella',       full: 'en-GB-BellaNeural',       lang: 'en', gender: 'F', niche: 'British Storyteller' },
  // --- Spanish, more countries ---
  { short: 'beatriz',     full: 'es-MX-BeatrizNeural',     lang: 'es', gender: 'F', niche: 'Spanish' },
  { short: 'luciano',     full: 'es-MX-LucianoNeural',     lang: 'es', gender: 'M', niche: 'Spanish' },
  { short: 'dario',       full: 'es-ES-DarioNeural',       lang: 'es', gender: 'M', niche: 'Spanish' },
  { short: 'elias',       full: 'es-ES-EliasNeural',       lang: 'es', gender: 'M', niche: 'Spanish' },
  { short: 'teo',         full: 'es-ES-TeoNeural',         lang: 'es', gender: 'M', niche: 'Spanish' },
  { short: 'irene',       full: 'es-ES-IreneNeural',       lang: 'es', gender: 'F', niche: 'Spanish' },
  { short: 'laia',        full: 'es-ES-LaiaNeural',        lang: 'es', gender: 'F', niche: 'Spanish' },
  { short: 'elena',       full: 'es-AR-ElenaNeural',       lang: 'es', gender: 'F', niche: 'Spanish' },
  { short: 'tomas',       full: 'es-AR-TomasNeural',       lang: 'es', gender: 'M', niche: 'Spanish' },
  { short: 'gonzalo',     full: 'es-CO-GonzaloNeural',     lang: 'es', gender: 'M', niche: 'Spanish' },
  { short: 'salome',      full: 'es-CO-SalomeNeural',      lang: 'es', gender: 'F', niche: 'Spanish' },
  { short: 'catalina',    full: 'es-CL-CatalinaNeural',    lang: 'es', gender: 'F', niche: 'Spanish' },
  { short: 'lorenzo',     full: 'es-CL-LorenzoNeural',     lang: 'es', gender: 'M', niche: 'Spanish' },
  // --- Urdu (new language for Muse-side) ---
  { short: 'asad',        full: 'ur-PK-AsadNeural',        lang: 'ur', gender: 'M', niche: 'Urdu' },
  { short: 'uzma',        full: 'ur-PK-UzmaNeural',        lang: 'ur', gender: 'F', niche: 'Urdu' },
  { short: 'gul',         full: 'ur-IN-GulNeural',         lang: 'ur', gender: 'F', niche: 'Urdu' },
  { short: 'salman',      full: 'ur-IN-SalmanNeural',      lang: 'ur', gender: 'M', niche: 'Urdu' }
];

const TEST_TEXT = {
  en: 'The truth is simple. Most people never learn it.',
  es: 'La verdad es simple. La mayoría nunca la aprende.',
  ur: 'سچائی بہت سادہ ہے۔ زیادہ تر لوگ اسے کبھی نہیں سیکھتے۔'
};

const OUT_DIR = path.join(__dirname, 'faceless-samples');
fs.mkdirSync(OUT_DIR, { recursive: true });

function ffprobeDuration(file) {
  try {
    const out = execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', file], { encoding: 'utf8', timeout: 30000 }).trim();
    const d = parseFloat(out);
    return Number.isNaN(d) ? 0 : d;
  } catch (e) { return -1; }
}

async function main() {
  const results = [];
  for (const c of CANDIDATES) {
    const out = path.join(OUT_DIR, c.short + '.mp3');
    let ok = false, bytes = 0, dur = 0, err = '';
    try {
      const tts = new ProxyEdgeTTS();
      const res = await tts.generate(TEST_TEXT[c.lang], c.full, { rate: '-5%', timeout: 60000 });
      const audio = res && res.audio ? Buffer.from(res.audio) : null;
      if (!audio || !audio.length) throw new Error('empty audio returned');
      fs.writeFileSync(out, audio);
      bytes = audio.length;
      dur = ffprobeDuration(out);
      if (dur <= 0) throw new Error('ffprobe duration ' + dur);
      ok = true;
    } catch (e) {
      err = String((e && e.message) || e).slice(0, 160);
      try { if (fs.existsSync(out)) fs.unlinkSync(out); } catch (_) {}
    }
    results.push({ short: c.short, full: c.full, lang: c.lang, gender: c.gender, niche: c.niche, ok, bytes, durationSec: ok ? Math.round(dur * 10) / 10 : null, error: ok ? null : err });
    console.log((ok ? 'PASS ' : 'FAIL ') + c.short.padEnd(12) + (ok ? (bytes + ' B, ' + dur.toFixed(1) + 's') : err));
  }
  const outJson = path.join(__dirname, 'test-results-faceless.json');
  fs.writeFileSync(outJson, JSON.stringify({ testedAt: new Date().toISOString(), total: results.length, passed: results.filter(r => r.ok).length, failed: results.filter(r => !r.ok).length, results }, null, 2));
  console.log('\nTOTAL: ' + results.length + '  PASS: ' + results.filter(r => r.ok).length + '  FAIL: ' + results.filter(r => !r.ok).length);
  console.log('Results: ' + outJson);
}

main().catch((e) => { console.error('FATAL: ' + String((e && e.message) || e)); process.exit(1); });
