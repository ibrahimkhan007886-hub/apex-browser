// ---- EDGE TTS (FREE — no key, no credits) — main-process wrapper ----
// Microsoft Edge "Read Aloud" online voices via @andresaya/edge-tts (MIT,
// npm v1.9.1 — maintained; it tracks Microsoft's endpoint/token changes).
// WSS to api.msedgeservices.com, MP3 out (24kHz 48kbps mono), one WebSocket
// connection per chunk (upstream pattern). Node 20 (Electron 33) has no stable
// global WebSocket — the package uses `ws` internally.
// HONEST CAVEAT: unofficial/free endpoint — no key, no SLA. Microsoft can
// change or close it any time; if it fails, Groq stays the primary TTS and
// the error says so. Renderer (Chromium, not Edge) would get 403 — that is
// why synthesis runs HERE in main, never in the renderer.
// 38 voices: Spanish first (senior-health channel), then English (Documentary/Motivation/Horror/Education/Reels/British), Hindi, Urdu. All live-tested 2026-11-27.
'use strict';

const EDGE_TTS_VOICES = [
  // Spanish (13): original 6 + faceless 7 — all live-tested 2026-11-27
  'es-MX-JorgeNeural', 'es-MX-DaliaNeural',
  'es-ES-AlvaroNeural', 'es-ES-ElviraNeural',
  'es-US-AlonsoNeural', 'es-US-PalomaNeural',
  'es-AR-ElenaNeural', 'es-AR-TomasNeural',
  'es-CO-GonzaloNeural', 'es-CO-SalomeNeural',
  'es-CL-CatalinaNeural', 'es-CL-LorenzoNeural',
  'es-ES-XimenaNeural',
  // English — Documentary/History (3) + Motivation (1) + Horror (1)
  'en-US-ChristopherNeural', 'en-US-BrianNeural', 'en-US-RogerNeural',
  'en-US-AndrewNeural', 'en-US-SteffanNeural',
  // English — Education (2) + Reels/Lifestyle (2)
  'en-US-EmmaNeural', 'en-US-AnaNeural', 'en-US-MichelleNeural', 'en-US-AvaNeural',
  // English — British Storyteller (6)
  'en-GB-RyanNeural', 'en-GB-ThomasNeural', 'en-GB-SoniaNeural',
  'en-GB-LibbyNeural', 'en-GB-MaisieNeural', 'en-GB-MiaNeural',
  // English originals (4) + Hindi originals (2)
  'en-US-GuyNeural', 'en-US-JennyNeural', 'en-US-AriaNeural', 'en-US-EricNeural',
  'hi-IN-MadhurNeural', 'hi-IN-SwaraNeural',
  // Urdu (4) — new language 2026-11-27
  'ur-PK-AsadNeural', 'ur-PK-UzmaNeural', 'ur-IN-GulNeural', 'ur-IN-SalmanNeural'
];
const EDGE_TTS_VOICE_LANG = {
  'es-MX-JorgeNeural': 'es', 'es-MX-DaliaNeural': 'es',
  'es-ES-AlvaroNeural': 'es', 'es-ES-ElviraNeural': 'es',
  'es-US-AlonsoNeural': 'es', 'es-US-PalomaNeural': 'es',
  'es-AR-ElenaNeural': 'es', 'es-AR-TomasNeural': 'es',
  'es-CO-GonzaloNeural': 'es', 'es-CO-SalomeNeural': 'es',
  'es-CL-CatalinaNeural': 'es', 'es-CL-LorenzoNeural': 'es',
  'es-ES-XimenaNeural': 'es',
  'en-US-ChristopherNeural': 'en', 'en-US-BrianNeural': 'en', 'en-US-RogerNeural': 'en',
  'en-US-AndrewNeural': 'en', 'en-US-SteffanNeural': 'en',
  'en-US-EmmaNeural': 'en', 'en-US-AnaNeural': 'en',
  'en-US-MichelleNeural': 'en', 'en-US-AvaNeural': 'en',
  'en-GB-RyanNeural': 'en', 'en-GB-ThomasNeural': 'en', 'en-GB-SoniaNeural': 'en',
  'en-GB-LibbyNeural': 'en', 'en-GB-MaisieNeural': 'en', 'en-GB-MiaNeural': 'en',
  'en-US-GuyNeural': 'en', 'en-US-JennyNeural': 'en',
  'en-US-AriaNeural': 'en', 'en-US-EricNeural': 'en',
  'hi-IN-MadhurNeural': 'hi', 'hi-IN-SwaraNeural': 'hi',
  'ur-PK-AsadNeural': 'ur', 'ur-PK-UzmaNeural': 'ur',
  'ur-IN-GulNeural': 'ur', 'ur-IN-SalmanNeural': 'ur'
};
const EDGE_TTS_MAX_CHARS = 900; // sentence chunks, like HeyGen (no 200-char Orpheus limit)

let _EdgeTTS = null;
function edgeTtsClass() {
  if (!_EdgeTTS) { const m = require('@andresaya/edge-tts'); _EdgeTTS = m.EdgeTTS; }
  return _EdgeTTS;
}

// UI speed slider 0.7–1.2 -> SSML prosody rate ('-5%' for 0.95). Clamped to +/-50%.
function rateToSsml(rate) {
  const r = Math.max(0.5, Math.min(1.5, Number(rate) || 0.95));
  const pct = Math.round((r - 1) * 100);
  return (pct >= 0 ? '+' : '') + pct + '%';
}

async function edgeTtsChunk(args) {
  const text = String((args && args.text) || '').trim();
  const voice = String((args && args.voice) || '').trim();
  if (!text) return { ok: false, error: 'Script chunk is empty' };
  if (EDGE_TTS_VOICES.indexOf(voice) < 0) return { ok: false, error: 'Voice is wrong: ' + voice + ' — pick an Edge TTS voice from the list' };
  if (text.length > EDGE_TTS_MAX_CHARS) return { ok: false, error: 'Chunk is over 900 characters (' + text.length + ') — the app should split the chunk' };
  try {
    const Cls = edgeTtsClass();
    const tts = new Cls();
    const res = await tts.generate(text, voice, { rate: rateToSsml(args && args.rate), timeout: 60000 });
    const audio = res && res.audio ? Buffer.from(res.audio) : null;
    if (!audio || !audio.length) return { ok: false, error: 'Edge TTS returned empty audio — try again' };
    return { ok: true, audioBase64: audio.toString('base64'), contentType: 'audio/mpeg', provider: 'edge', durationSec: Math.round((res.duration || 0) * 10) / 10 || 0 };
  } catch (err) {
    const m = String((err && err.message) || err);
    if (/ENOTFOUND|EAI_AGAIN|ECONNREFUSED|ETIMEDOUT|EPROTO|network|fetch failed|socket hang up/i.test(m)) return { ok: false, error: 'Internet needed for Edge TTS voices — check your connection, then try again' };
    if (/403|unauthorized|forbidden/i.test(m)) return { ok: false, error: 'Edge TTS refused the connection (403) — Microsoft may have changed the free service; Groq voices still work' };
    if (/No audio|NO_AUDIO/i.test(m)) return { ok: false, error: 'Edge TTS returned no audio for this chunk — try again' };
    return { ok: false, error: 'Edge TTS error: ' + m.slice(0, 200) };
  }
}

module.exports = { EDGE_TTS_VOICES, EDGE_TTS_VOICE_LANG, EDGE_TTS_MAX_CHARS, edgeTtsChunk, rateToSsml };
