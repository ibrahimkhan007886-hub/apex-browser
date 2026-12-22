#!/usr/bin/env python3
# EDGE TTS patch — applies the identical change to apex-team-build and
# apex-admin-build (G2: Admin/Team same). Asserts every anchor first; if any
# anchor is missing or has an unexpected count, NOTHING is written.
# Scope: Audio/voices only (G11). Groq/HeyGen flows untouched except for
# routing guards. CapCut/timing code untouched (G10).
import sys

BUILDS = [
    '/home/hatch/workspace/your_files/apex-team-build',
    '/home/hatch/workspace/your_files/apex-admin-build',
]

EDGE_BLOCK = """/* ---- EDGE TTS (FREE — no key, no credits) — 12 Microsoft voices ----
   Values are 'edge:<ShortName>'. Shown in #ttsGroqVoice under the optgroup
   'FREE — Edge TTS (no key)'. Groq/HeyGen lists above are untouched.
   Voices verified live 2026-11-27 (real synthesis, all 12 OK). */
var EDGE_VOICE_OPTIONS=[
  {v:'edge:es-MX-JorgeNeural',l:'Jorge — male, Mexican Spanish'},
  {v:'edge:es-MX-DaliaNeural',l:'Dalia — female, Mexican Spanish'},
  {v:'edge:es-ES-AlvaroNeural',l:'Alvaro — male, Spain Spanish'},
  {v:'edge:es-ES-ElviraNeural',l:'Elvira — female, Spain Spanish'},
  {v:'edge:es-US-AlonsoNeural',l:'Alonso — male, US Spanish'},
  {v:'edge:es-US-PalomaNeural',l:'Paloma — female, US Spanish'},
  {v:'edge:en-US-GuyNeural',l:'Guy — male, American English'},
  {v:'edge:en-US-JennyNeural',l:'Jenny — female, American English'},
  {v:'edge:en-US-AriaNeural',l:'Aria — female, American English'},
  {v:'edge:en-US-EricNeural',l:'Eric — male, American English'},
  {v:'edge:hi-IN-MadhurNeural',l:'Madhur — male, Hindi'},
  {v:'edge:hi-IN-SwaraNeural',l:'Swara — female, Hindi'}
];
var EDGE_VOICE_LANG={};
EDGE_VOICE_OPTIONS.forEach(function(o){ var m=o.v.match(/^edge:([a-z]{2})-/); if(m) EDGE_VOICE_LANG[o.v]=m[1]; });
var EDGE_VOICE_DEFAULTS={es:'edge:es-MX-JorgeNeural',en:'edge:en-US-GuyNeural',hi:'edge:hi-IN-MadhurNeural'};
function isEdgeVoice(v){ return String(v||'').indexOf('edge:')===0; }
function edgeVoiceLang(v){ return EDGE_VOICE_LANG[v]||''; }
function combineMp3Buffers(bufs){
  // Edge TTS returns one standalone MP3 stream per chunk — MP3 frames concat
  // cleanly (no header rewrite needed). Order = chunk order.
  var parts = bufs.map(function(b){ return new Uint8Array(b); });
  var total = parts.reduce(function(a,p){ return a + p.length; }, 0);
  var out = new Uint8Array(total), pos = 0;
  parts.forEach(function(p){ out.set(p, pos); pos += p.length; });
  return new Blob([out], { type: 'audio/mpeg' });
}
"""

MAIN_IPC = """
// ---- EDGE TTS (FREE — no key, no credits): one chunk, MP3 back ----
// Microsoft Edge "Read Aloud" voices via ./edge-tts.js (@andresaya/edge-tts).
// No key is needed; offline -> clear 'Internet needed' error (see edge-tts.js).
// Groq stays the primary TTS — this handler only runs for edge:* voices.
ipcMain.handle('apex-edge-tts-chunk', async (_e, args) => {
  try {
    return await edgeTts.edgeTtsChunk(args || {});
  } catch (err) {
    return { ok: false, error: 'Edge TTS error: ' + (err && err.message ? err.message : err) };
  }
});
"""

# (file, anchor, replacement, expected_count)
EDITS = [
('main.js',
 "const teamAuth = require('./team-auth');",
 "const teamAuth = require('./team-auth');\nconst edgeTts = require('./edge-tts'); // FREE Edge TTS voices (no key) — see edge-tts.js",
 1),
('main.js',
 "// ---- TTS chunks ko jod kar ek MP3 banao: speed 0.95 + loudnorm I=-16 (ffmpeg ho to) ----",
 MAIN_IPC.strip('\n') + "\n\n// ---- TTS chunks ko jod kar ek MP3 banao: speed 0.95 + loudnorm I=-16 (ffmpeg ho to) ----",
 1),
('main.js',
 """    // ffmpeg nahi hai: combined WAV hi save karo, MP3 ka daava mat karo
    const save = await dialog.showSaveDialog(win, { defaultPath: baseName + '.wav', filters: [{ name: 'WAV audio', extensions: ['wav'] }] });
    if (save.canceled || !save.filePath) return { ok: false, canceled: true };
    fs.copyFileSync(inputPath, save.filePath);
    return { ok: true, filePath: save.filePath, format: 'wav', speed: 1, loudnorm: false, durationSec: Math.round(durationSec) || 0, note: 'ffmpeg was not found on this PC — so no MP3 was made, a WAV was saved (speed 0.95 / loudnorm not applied). For MP3, install ffmpeg and Generate again.' };""",
 """    // ffmpeg nahi hai: combined file hi save karo — MP3 input ho to .mp3, WAV ho to .wav.
    // MP3 ka daava mat karo: speed 0.95 / loudnorm bina ffmpeg ke nahi lagte.
    const isMp3Input = String(inputPath).toLowerCase().endsWith('.mp3');
    const save = await dialog.showSaveDialog(win, { defaultPath: baseName + (isMp3Input ? '.mp3' : '.wav'), filters: [{ name: isMp3Input ? 'MP3 audio' : 'WAV audio', extensions: [isMp3Input ? 'mp3' : 'wav'] }] });
    if (save.canceled || !save.filePath) return { ok: false, canceled: true };
    fs.copyFileSync(inputPath, save.filePath);
    if (isMp3Input) return { ok: true, filePath: save.filePath, format: 'mp3', speed: 1, loudnorm: false, durationSec: Math.round(durationSec) || 0, note: 'ffmpeg was not found on this PC — MP3 saved without speed 0.95 / loudnorm. For speed + loudnorm, install ffmpeg and Generate again.' };
    return { ok: true, filePath: save.filePath, format: 'wav', speed: 1, loudnorm: false, durationSec: Math.round(durationSec) || 0, note: 'ffmpeg was not found on this PC — so no MP3 was made, a WAV was saved (speed 0.95 / loudnorm not applied). For MP3, install ffmpeg and Generate again.' };""",
 1),
('preload.js',
 "  ttsChunk: (args) => ipcRenderer.invoke('groq-tts-chunk', args),",
 "  ttsChunk: (args) => ipcRenderer.invoke('groq-tts-chunk', args),\n  // Edge TTS (FREE, no key) — one chunk, MP3 back (main: apex-edge-tts-chunk)\n  edgeTtsChunk: (args) => ipcRenderer.invoke('apex-edge-tts-chunk', args),",
 1),
('index.html',
 "];\nvar LANG_NAMES=",
 "];\n" + EDGE_BLOCK + "var LANG_NAMES=",
 1),
('index.html',
 "  voiceListForMode().forEach(function(o){ var op=document.createElement('option'); op.value=o.v; op.textContent=o.l; sel.appendChild(op); });",
 """  voiceListForMode().forEach(function(o){ var op=document.createElement('option'); op.value=o.v; op.textContent=o.l; sel.appendChild(op); });
  if(sel.id==='ttsGroqVoice'){ /* Edge TTS free voices — only in the Make Audio select, never in Listen */
    var eg=document.createElement('optgroup'); eg.label='FREE — Edge TTS (no key)';
    EDGE_VOICE_OPTIONS.forEach(function(o){ var op=document.createElement('option'); op.value=o.v; op.textContent=o.l; eg.appendChild(op); });
    sel.appendChild(eg);
  }""",
 1),
('index.html',
 '<label class="f" for="ttsGroqVoice">Voice (Groq Orpheus — English only)</label>',
 '<label class="f" for="ttsGroqVoice">Voice — Groq, Edge TTS (free) or HeyGen</label>',
 1),
('index.html',
 '<span class="note">FREE = Groq Orpheus voices (only a Groq key is needed — English only). ALL = + HeyGen voices (IBRAHIM KNIGHT / my vioce spanish — they need your HeyGen key).</span>',
 '<span class="note">FREE = Groq Orpheus voices (Groq key needed, English only) + Edge TTS free voices (no key — Spanish, English, Hindi). ALL = + HeyGen voices (IBRAHIM KNIGHT / my vioce spanish — they need your HeyGen key).</span>',
 1),
('index.html',
 'they speak with that same Orpheus voice (troy / daniel / austin / hannah / diana / autumn). They are not a clone of any other creator voice. HeyGen voices need your HeyGen key in Settings, otherwise send the script in the Muse chat.</span>',
 'they speak with that same Orpheus voice (troy / daniel / austin / hannah / diana / autumn). They are not a clone of any other creator voice. HeyGen voices need your HeyGen key in Settings, otherwise send the script in the Muse chat. Edge TTS voices are Microsoft\'s free online voices — no key, no credits, internet needed; they speak Spanish, English and Hindi.</span>',
 1),
('index.html',
 '<h3 style="margin:0 0 8px">🎙 Script to Audio — Groq TTS (MP3 File)</h3>',
 '<h3 style="margin:0 0 8px">🎙 Script to Audio — Groq / Edge TTS (MP3 File)</h3>',
 1),
('index.html',
 '(audio will still be made even if no HeyGen voice exists in future).',
 '(audio will still be made even if no HeyGen voice exists in future). Edge TTS voices (below, FREE group) need no key at all — they are Microsoft\'s free online voices.',
 1),
('index.html',
 'var S_ttsBlob = null;',
 'var S_ttsBlob = null;\nvar S_ttsExt = \'wav\'; // last generated audio format: wav (Groq/HeyGen) or mp3 (Edge TTS)',
 1),
('index.html',
 "  var isHeyGen = String(voice).indexOf('heygen:') === 0;",
 "  var isHeyGen = String(voice).indexOf('heygen:') === 0;\n  var isEdge = isEdgeVoice(voice);",
 1),
('index.html',
 """  var _det = detectScriptLang(txt);
  if(_det && _det !== lang){
    lang = _det; syncTtsLangs(lang);
    setGenStatus('ℹ Script looks like ' + (LANG_NAMES[lang]||lang) + ' — Language set to ' + (LANG_NAMES[lang]||lang) + ' (Groq Orpheus is English-only).');
  }""",
 """  var _det = detectScriptLang(txt);
  if(_det && _det !== lang){
    lang = _det; syncTtsLangs(lang);
    setGenStatus('ℹ Script looks like ' + (LANG_NAMES[lang]||lang) + ' — Language set to ' + (LANG_NAMES[lang]||lang) + ' (Groq Orpheus is English-only).');
  }
  /* EDGE TTS: the voice carries the language — if the script is clearly another
     language, switch to that language's default Edge voice (never speak Spanish
     text with an English Edge voice). No key is needed for Edge. */
  if(isEdge){
    lang = edgeVoiceLang(voice) || lang;
    if(_det && _det !== lang && EDGE_VOICE_DEFAULTS[_det]){
      voice = EDGE_VOICE_DEFAULTS[_det]; lang = _det;
      var _evEl=$('ttsGroqVoice'); if(_evEl) _evEl.value=voice; syncVoice(voice,'ttsGroqVoice');
      setGenStatus('ℹ Script looks like ' + (LANG_NAMES[lang]||lang) + ' — Edge voice switched to ' + voice.replace('edge:','') + ' (free, no key).');
    }
    syncTtsLangs(lang);
  }""",
 1),
('index.html',
 "if(!isHeyGen && lang !== 'en' && !gkeyTTS){",
 "if(!isHeyGen && !isEdge && lang !== 'en' && !gkeyTTS){",
 1),
('index.html',
 "    toast('Groq TTS is English-only — save a Gemini backup key for ' + (LANG_NAMES[lang]||lang) + ' TTS');\n    return;\n  }\n  if(!isHeyGen && lang !== 'en' && gkeyTTS){",
 "    toast('Groq TTS is English-only — save a Gemini backup key for ' + (LANG_NAMES[lang]||lang) + ' TTS');\n    return;\n  }\n  if(!isHeyGen && !isEdge && lang !== 'en' && gkeyTTS){",
 1),
('index.html',
 "if(!getGroqKeys().length && (isHeyGen || !gkeyTTS)){",
 "if(!isEdge && !getGroqKeys().length && (isHeyGen || !gkeyTTS)){",
 1),
('index.html',
 "var chunks = chunkScriptForTTS(txt, isHeyGen ? 900 : 200); // Orpheus max 200 chars, HeyGen max 900",
 "var chunks = chunkScriptForTTS(txt, (isHeyGen || isEdge) ? 900 : 200); // Orpheus max 200 chars, HeyGen/Edge max 900",
 1),
('index.html',
 "setGroqStatus('⏳ ' + chunks.length + ' chunks — ' + (isHeyGen ? 'HeyGen TTS' : 'Groq TTS (Orpheus, English)') + ' is making the audio… (up to 10,000 words takes time)' + (isHeyGen ? '' : ' · ' + getGroqKeys().length + ' Groq key(s) saved — chunk 1 starts on Key ' + groqKeyNoForIndex(0) + ', 429 par agli key'));",
 "setGroqStatus('⏳ ' + chunks.length + ' chunks — ' + (isHeyGen ? 'HeyGen TTS' : (isEdge ? 'Edge TTS (free, no key)' : 'Groq TTS (Orpheus, English)')) + ' is making the audio… (up to 10,000 words takes time)' + ((isHeyGen || isEdge) ? '' : ' · ' + getGroqKeys().length + ' Groq key(s) saved — chunk 1 starts on Key ' + groqKeyNoForIndex(0) + ', 429 par agli key'));",
 1),
('index.html',
 "var TTS_PARALLEL = isHeyGen ? 1 : 4;",
 "var TTS_PARALLEL = (isHeyGen || isEdge) ? 1 : 4;",
 1),
('index.html',
 """  async function ttsOneChunk(i){
    var res;
    if(isHeyGen){""",
 """  async function ttsOneChunk(i){
    var res;
    if(isEdge){
      if(window.apexAPI && window.apexAPI.edgeTtsChunk){
        res = await window.apexAPI.edgeTtsChunk({ text: chunks[i], voice: voice.replace(/^edge:/, ''), rate: parseFloat($('ttsRate').value || '0.95') });
        if(!res.ok) throw new Error(res.error || 'Edge TTS error');
        bufs[i] = b64ToBuf(res.audioBase64); b64s[i] = res.audioBase64; return;
      }
      throw new Error('Edge TTS is not available in this app version — update the app');
    }
    if(isHeyGen){""",
 1),
('index.html',
 "setGroqStatus('⏳ Chunk ' + (batchStart+1) + '-' + Math.min(chunks.length, batchStart+TTS_PARALLEL) + '/' + chunks.length + ' — ' + (isHeyGen ? 'HeyGen TTS' : 'Groq TTS') + ' (' + TTS_PARALLEL + ' parallel)…');",
 "setGroqStatus('⏳ Chunk ' + (batchStart+1) + '-' + Math.min(chunks.length, batchStart+TTS_PARALLEL) + '/' + chunks.length + ' — ' + (isHeyGen ? 'HeyGen TTS' : (isEdge ? 'Edge TTS' : 'Groq TTS')) + ' (' + TTS_PARALLEL + ' parallel)…');",
 1),
('index.html',
 "  S_ttsBlob = combineWavBuffers(bufs);",
 "  S_ttsExt = isEdge ? 'mp3' : 'wav';\n  S_ttsBlob = isEdge ? combineMp3Buffers(bufs) : combineWavBuffers(bufs);",
 1),
('index.html',
 "  var ttsFile = new File([S_ttsBlob], 'apex-script-audio-' + (LANG_FILE[lang]||'english') + '.wav', { type: 'audio/wav' });",
 "  var ttsFile = new File([S_ttsBlob], 'apex-script-audio-' + (LANG_FILE[lang]||'english') + '.' + S_ttsExt, { type: isEdge ? 'audio/mpeg' : 'audio/wav' });",
 1),
('index.html',
 "setGroqStatus('✓ Done — ' + words + ' words, ' + chunks.length + ' chunks, duration ' + durTxt + ' — ' + (saved.format === 'mp3' ? 'MP3 (speed 0.95, loudnorm I=-16)' : 'WAV (ffmpeg not found, so no MP3 was made)') + ' saved: ' + saved.filePath + (saved.note ? ' — ' + saved.note : ''));",
 "setGroqStatus('✓ Done — ' + words + ' words, ' + chunks.length + ' chunks, duration ' + durTxt + ' — ' + (saved.format === 'mp3' ? (saved.loudnorm ? 'MP3 (speed 0.95, loudnorm I=-16)' : 'MP3 (no ffmpeg — speed/loudnorm not applied)') : 'WAV (ffmpeg not found, so no MP3 was made)') + ' saved: ' + saved.filePath + (saved.note ? ' — ' + saved.note : ''));",
 1),
('index.html',
 "download('apex-script-audio.wav', S_ttsBlob);",
 "download('apex-script-audio.' + (S_ttsExt || 'wav'), S_ttsBlob);",
 2),
('index.html',
 "  if(String(voice).indexOf('heygen:') === 0){ toast(HEYGEN_MSG); if(statusEl) statusEl.textContent = 'ℹ ' + HEYGEN_MSG; return; }",
 """  if(String(voice).indexOf('heygen:') === 0){ toast(HEYGEN_MSG); if(statusEl) statusEl.textContent = 'ℹ ' + HEYGEN_MSG; return; }
  /* EDGE TTS preview — free, no key: first ~25 words through Edge, played in the preview player */
  if(isEdgeVoice(voice)){
    var first25e = String(txt).split(/\\s+/).filter(Boolean).slice(0, 25).join(' ');
    if(first25e.length > 900){ first25e = first25e.slice(0, 900).replace(/\\s+\\S*$/, ''); }
    if(statusEl) statusEl.textContent = '⏳ Making the 5 sec Preview… (Edge TTS, free — first ~25 words)';
    try{
      if(!window.apexAPI || !window.apexAPI.edgeTtsChunk) throw new Error('Edge TTS is not available in this app version — update the app');
      var resE = await window.apexAPI.edgeTtsChunk({ text: first25e, voice: voice.replace(/^edge:/, ''), rate: parseFloat($('ttsRate').value || '0.95') });
      if(!resE.ok) throw new Error(resE.error || 'Edge TTS error');
      var blobE = new Blob([b64ToBuf(resE.audioBase64)], { type: 'audio/mpeg' });
      var auE = $('ttsPreviewAudio'); auE.src = URL.createObjectURL(blobE); auE.classList.remove('hidden'); auE.play().catch(function(){});
      if(statusEl) statusEl.textContent = '▶ 5 sec Preview is playing — ' + voice.replace('edge:', '') + ' (Edge TTS, free, no key)';
    }catch(e){ if(statusEl) statusEl.textContent = '✗ Preview fail — ' + (e && e.message ? e.message : e); toast('Preview fail'); }
    return;
  }""",
 1),
]

def main():
    for base in BUILDS:
        print('== ' + base + ' ==')
        files = {}
        # 1) assert all anchors first (no writes yet)
        for (fname, anchor, _rep, expected) in EDITS:
            if fname not in files:
                files[fname] = open(base + '/' + fname, encoding='utf-8').read()
            n = files[fname].count(anchor)
            if n != expected:
                print(f'  ABORT {fname}: anchor count {n} != expected {expected}: {anchor[:90]!r}')
                sys.exit(1)
        # 2) apply
        for (fname, anchor, rep, _expected) in EDITS:
            files[fname] = files[fname].replace(anchor, rep)
        for fname, text in files.items():
            open(base + '/' + fname, 'w', encoding='utf-8').write(text)
            print(f'  patched {fname} ({len(EDITS) if fname=="index.html" else 0} edits in file)')
        print('  OK — all anchors applied')

if __name__ == '__main__':
    main()
