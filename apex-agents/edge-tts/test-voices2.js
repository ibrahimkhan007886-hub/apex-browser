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
  {
    "short": "andrew",
    "full": "en-US-AndrewNeural",
    "lang": "en",
    "gender": "M",
    "niche": "Motivation"
  },
  {
    "short": "jacob",
    "full": "en-US-JacobNeural",
    "lang": "en",
    "gender": "M",
    "niche": "Motivation"
  },
  {
    "short": "ava",
    "full": "en-US-AvaNeural",
    "lang": "en",
    "gender": "F",
    "niche": "Reels/Lifestyle"
  },
  {
    "short": "allison",
    "full": "en-US-AllisonNeural",
    "lang": "en",
    "gender": "F",
    "niche": "Reels/Lifestyle"
  },
  {
    "short": "olivia",
    "full": "en-GB-OliviaNeural",
    "lang": "en",
    "gender": "F",
    "niche": "British Storyteller"
  },
  {
    "short": "noah",
    "full": "en-GB-NoahNeural",
    "lang": "en",
    "gender": "M",
    "niche": "British Storyteller"
  },
  {
    "short": "mia",
    "full": "en-GB-MiaNeural",
    "lang": "en",
    "gender": "F",
    "niche": "British Storyteller"
  },
  {
    "short": "ethan",
    "full": "en-GB-EthanNeural",
    "lang": "en",
    "gender": "M",
    "niche": "British Storyteller"
  },
  {
    "short": "hollie",
    "full": "en-GB-HollieNeural",
    "lang": "en",
    "gender": "F",
    "niche": "British Storyteller"
  },
  {
    "short": "abbi",
    "full": "en-GB-AbbiNeural",
    "lang": "en",
    "gender": "F",
    "niche": "British Storyteller"
  },
  {
    "short": "alfie",
    "full": "en-GB-AlfieNeural",
    "lang": "en",
    "gender": "M",
    "niche": "British Storyteller"
  },
  {
    "short": "candela",
    "full": "es-MX-CandelaNeural",
    "lang": "es",
    "gender": "F",
    "niche": "Spanish"
  },
  {
    "short": "cecilio",
    "full": "es-MX-CecilioNeural",
    "lang": "es",
    "gender": "M",
    "niche": "Spanish"
  },
  {
    "short": "gerardo",
    "full": "es-MX-GerardoNeural",
    "lang": "es",
    "gender": "M",
    "niche": "Spanish"
  },
  {
    "short": "marina",
    "full": "es-MX-MarinaNeural",
    "lang": "es",
    "gender": "F",
    "niche": "Spanish"
  },
  {
    "short": "abril",
    "full": "es-ES-AbrilNeural",
    "lang": "es",
    "gender": "F",
    "niche": "Spanish"
  },
  {
    "short": "arnau",
    "full": "es-ES-ArnauNeural",
    "lang": "es",
    "gender": "M",
    "niche": "Spanish"
  },
  {
    "short": "luciano",
    "full": "es-ES-LucianoNeural",
    "lang": "es",
    "gender": "M",
    "niche": "Spanish"
  },
  {
    "short": "saul",
    "full": "es-ES-SaulNeural",
    "lang": "es",
    "gender": "M",
    "niche": "Spanish"
  },
  {
    "short": "triana",
    "full": "es-ES-TrianaNeural",
    "lang": "es",
    "gender": "F",
    "niche": "Spanish"
  },
  {
    "short": "vera",
    "full": "es-ES-VeraNeural",
    "lang": "es",
    "gender": "F",
    "niche": "Spanish"
  },
  {
    "short": "ximena",
    "full": "es-ES-XimenaNeural",
    "lang": "es",
    "gender": "F",
    "niche": "Spanish"
  }
];


const TEST_TEXT = {
  en: 'The truth is simple. Most people never learn it.',
  es: 'La verdad es simple. La mayoría nunca la aprende.',
  ur: 'سچائی بہت سادہ ہے۔ زیادہ تر لوگ اسے کبھی نہیں سیکھتے۔'
};

const OUT_DIR = path.join(__dirname, 'faceless-samples2');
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
  const outJson = path.join(__dirname, 'test-results-faceless2.json');
  fs.writeFileSync(outJson, JSON.stringify({ testedAt: new Date().toISOString(), total: results.length, passed: results.filter(r => r.ok).length, failed: results.filter(r => !r.ok).length, results }, null, 2));
  console.log('\nTOTAL: ' + results.length + '  PASS: ' + results.filter(r => r.ok).length + '  FAIL: ' + results.filter(r => !r.ok).length);
  console.log('Results: ' + outJson);
}

main().catch((e) => { console.error('FATAL: ' + String((e && e.message) || e)); process.exit(1); });
