// EDGE TTS PROBE v2 — VM-only proxy workaround (subclass overrides openSocket
// to route `ws` through the sandbox egress proxy). The APP does NOT need this:
// on the user's Windows PC there is no egress proxy, direct WSS works.
// Verifies: live synthesis works, Spanish sample MP3 valid, all 12 curated
// APEX voice names exist. NOT part of the app.
const { EdgeTTS, Constants } = require('@andresaya/edge-tts');
const WebSocket = require('ws');
const { HttpsProxyAgent } = require('https-proxy-agent');
const fs = require('fs');

const VOICES = [
  'es-MX-JorgeNeural', 'es-MX-DaliaNeural',
  'es-ES-AlvaroNeural', 'es-ES-ElviraNeural',
  'es-US-AlonsoNeural', 'es-US-PalomaNeural',
  'en-US-GuyNeural', 'en-US-JennyNeural', 'en-US-AriaNeural', 'en-US-EricNeural',
  'hi-IN-MadhurNeural', 'hi-IN-SwaraNeural'
];
const PHRASES = {
  es: 'Hola, ¿cómo estás? Bienvenidos a nuestro canal.',
  en: 'Hello, how are you? Welcome to our channel.',
  hi: 'नमस्ते, आप कैसे हैं? हमारे चैनल में आपका स्वागत है।'
};

class ProxyEdgeTTS extends EdgeTTS {
  openSocket(url) {
    this.ws = new WebSocket(url, {
      headers: { ...Constants.getBaseHeaders(), ...Constants.WSS_HEADERS, ...(this.options.headers || {}) },
      agent: new HttpsProxyAgent(process.env.HTTPS_PROXY || process.env.https_proxy)
    });
    return this.ws;
  }
}

(async () => {
  const tts = new ProxyEdgeTTS();
  const es = await tts.generate(
    'Hola, bienvenidos a nuestro canal. Hoy vamos a hablar de un tema muy importante para su salud después de los sesenta años.',
    'es-MX-JorgeNeural', { rate: '-5%' });
  fs.writeFileSync('sample-es-jorge.mp3', es.audio);
  console.log('ES SAMPLE bytes:', es.audio.length, 'duration(s):', es.duration);
  for (const v of VOICES) {
    const lang = v.slice(0, 2);
    try {
      const r = await tts.generate(PHRASES[lang] || PHRASES.en, v);
      console.log('OK  ', v, r.audio.length, 'bytes');
    } catch (e) {
      console.log('FAIL', v, String((e && e.message) || e).slice(0, 160));
    }
  }
  console.log('PROBE DONE');
})().catch((e) => { console.error('FATAL', e); process.exit(1); });
