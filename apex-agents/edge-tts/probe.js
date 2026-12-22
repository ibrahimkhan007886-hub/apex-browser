// EDGE TTS PROBE — real network test from this VM (Node 24, CJS require).
// Verifies: @andresaya/edge-tts works, Spanish sample MP3 is valid, all 12
// curated APEX voice names exist on the live service. NOT part of the app.
const { EdgeTTS } = require('@andresaya/edge-tts');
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

(async () => {
  const tts = new EdgeTTS();
  // Main Spanish sample (senior-health style sentence, rate -5% like the app's 0.95)
  const es = await tts.generate(
    'Hola, bienvenidos a nuestro canal. Hoy vamos a hablar de un tema muy importante para su salud después de los sesenta años.',
    'es-MX-JorgeNeural', { rate: '-5%' });
  fs.writeFileSync('sample-es-jorge.mp3', es.audio);
  console.log('ES SAMPLE bytes:', es.audio.length, 'duration(s):', tts.getDuration());
  // Verify every curated voice name with a tiny phrase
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
