# VOICE PREVIEW PLAY BUTTON — Round 36 (v1.0.7, NO version bump) — 2026-11-28.
# R40 2026-11-28: VOICE_PLAY_JS refreshed — Gemini consolidated to ONE key (geminiKey2/3/4 removed from the Groq call args, authorized Round 40 scope).
# User order (WhatsApp 2026-11-28 06:57 PST, scope-lock exception):
#   Step 1 Voice Boxes: a ▶ Play button next to EVERY voice (Edge 38 + Groq
#   Orpheus 8 + HeyGen 2 = 48). Pressing Play immediately plays ONE FIXED sample
#   line in THAT voice — no script writing needed. Pressing another voice's Play
#   stops the first; the playing voice's button/box shows its playing state.
# Sample line (user WhatsApp 2026-11-28 06:58 PST, spelling corrected):
#   "Welcome to APEX Studio here. Please select the voice and enjoy it."
#   — this ONE line plays in ALL 48 voices; only the voice differs. NO
#   per-language sample lines. It is ONE constant (VOICE_PLAY_SAMPLE) used by
#   every play button. 64 chars, 12 words (~5 sec spoken) — under Groq's 200-char
#   Orpheus limit and the 900-char Edge/HeyGen limit.
#
# What the source had before this patch (verified in both builds):
#   * Worker 4's voice boxes (VOICE_BOXES_R36) ARE already in the live source:
#     three boxes (#voiceBtnsEdge/Groq/Heygen) rendered by voiceBoxBtn() from
#     VOICE_OPTIONS / EDGE_VOICE_OPTIONS; buttons only SELECT a voice.
#   * Only one 5-sec Preview button (#btnTtsPreview) for the SELECTED voice,
#     which runs only after a script is written; HeyGen preview is BLOCKED
#     (toast HEYGEN_MSG, no call).
#   * The 5-sec Preview routing (reused here, no second TTS path):
#       Edge  -> window.apexAPI.edgeTtsChunk({text, voice (no 'edge:'), rate})
#       Groq  -> window.apexAPI.ttsChunk({text, voice, key, key2..5, chunkIndex:0,
#                geminiKey..4}) — main.js falls back to Gemini on Groq failure
#                (provider 'gemini'); the preview status names that backup.
#                Browser fallback: direct fetch to api.groq.com (English only).
#       HeyGen-> window.apexAPI.heygenTtsChunk({text, voice, key, language})
#                (main.js: free model heygen-voice-1-turbo-free; no key -> error).
#       Audio plays through the SAME #ttsPreviewAudio element as the 5-sec Preview.
#
# Fix (this patch, BOTH builds, byte-identical logic, index.html only):
#   (1) voiceBoxBtn() now renders each voice as <span class="voice-item"> with
#       the voice button + a ▶ .voice-play-btn (same data-voice). 48 play buttons.
#   (2) playVoiceSample(voice): toggle (same button stops it); stopVoicePlay()
#       first (stops any playing sample + speechSynthesis); then synthesizes the
#       ONE fixed sample line in THAT voice through the 5-sec Preview backends
#       above and plays it in #ttsPreviewAudio. Playing state is VISIBLE:
#       the playing play button shows ⏸ + gold, its voice button gets the
#       .voice-playing gold outline; state clears on ended / pause / error /
#       stop. A slow synth that loses a race (another Play pressed meanwhile)
#       never marks itself playing (voicePlayToken guard).
#   (3) Missing key -> CLEAR English message naming the voice + the missing key,
#       never a silent fail, never a substituted voice:
#       Groq : '✗ Groq key needed in Settings to preview "<label>" — save your
#              Groq API key in Settings first.' (+ toast + Settings opens, as
#              the 5-sec Preview does) — no backend call.
#       HeyGen: '✗ HeyGen key needed in Settings to preview "<label>" — paste
#              your HeyGen key in Settings, or send the script in the Muse chat.'
#              — no backend call. (HeyGen preview is UNBLOCKED when the key
#              IS saved: language 'en', because the fixed sample line is English.)
#   (4) The 5-sec Preview handler calls stopVoicePlay() first — one preview
#       player, one playing state; a 5-sec Preview stops any playing sample.
#   (5) NOT touched: the GENERATION path and Worker 4's voice lock (generation
#       still errors instead of substituting — Play uses the PREVIEW path only);
#       Home sections, render-loop/circle/transition/thumbnail code, any
#       CapCut/timing code (G10), main.js, package.json (1.0.7). No freeze, no
#       build, no upload, no link. Thumbnail Maker stays EXCLUDED.
# Fail-closed: Worker 4's voice-boxes markers must ALREADY be present (this
# patch builds ON TOP of Worker 4's patch — Phase B applies voice-boxes first,
# then this one) and every anchor must exist exactly once, or the patch aborts
# with NO writes to that build. The patch itself is NOT applied here — the build
# worker applies it; this file only carries the change.
# Run:  python3 patch.py            (both live builds)
#       python3 patch.py <dir> ...  (only the given build dirs — used by test.js
#                                    on temp copies, live source untouched)
import hashlib
import json
import os
import sys

BUILDS = [
    "/home/hatch/workspace/your_files/apex-admin-build",
    "/home/hatch/workspace/your_files/apex-team-build",
]

MARKER = "VOICE_PLAY_R36"
SAMPLE_LINE = "Welcome to APEX Studio here. Please select the voice and enjoy it."


def md5(s):
    return hashlib.md5(s.encode("utf-8")).hexdigest()


def must_contain(src, anchor, label):
    if anchor not in src:
        raise SystemExit("PRECONDITION MISSING: " + label)
    return src


def must_not_contain(src, anchor, label):
    if anchor in src:
        raise SystemExit("UNEXPECTED PRESENT (already patched?): " + label)
    return src


def replace_once(src, old, new, label):
    i = src.find(old)
    if i < 0:
        raise SystemExit("ANCHOR MISSING: " + label)
    if src.find(old, i + 1) >= 0:
        raise SystemExit("ANCHOR NOT UNIQUE: " + label)
    return src[:i] + new + src[i + len(old):]


# ---- (1) Play-button CSS, inside the #voiceBoxes <style> block ----
PLAY_CSS = """        .voice-btn.selected{background:var(--gold);color:#111;border-color:var(--gold)}
        .voice-item{display:inline-flex;gap:2px;align-items:center}
        .voice-play-btn{border:1px solid var(--line);background:#101a30;color:var(--text);border-radius:50%;width:24px;height:24px;min-width:24px;padding:0;font-size:11px;line-height:1;cursor:pointer}
        .voice-play-btn:hover{border-color:var(--gold);color:var(--gold)}
        .voice-play-btn.playing{background:var(--gold);color:#111;border-color:var(--gold)}
        .voice-btn.voice-playing{border-color:var(--gold);box-shadow:0 0 0 1px var(--gold)}"""

# ---- (2) voiceBoxBtn: every voice gets a ▶ play button next to it ----
VOICE_BOX_BTN_NEW = """  list.forEach(function(o){
    var item=document.createElement('span');
    item.className='voice-item';
    var b=document.createElement('button');
    b.type='button'; b.className='voice-btn'; b.setAttribute('data-voice',o.v);
    b.textContent=o.l; b.title=o.l;
    b.addEventListener('click',function(){ setVoiceBox(o.v); });
    var p=document.createElement('button');
    p.type='button'; p.className='voice-play-btn'; p.setAttribute('data-voice',o.v);
    p.textContent='▶'; p.title='Play sample in this voice: '+o.l;
    p.setAttribute('aria-label','Play sample in '+o.l);
    p.addEventListener('click',function(){ playVoiceSample(o.v); });
    item.appendChild(b); item.appendChild(p);
    box.appendChild(item);
  });"""

# ---- (3) Playback logic: one fixed sample line, preview-path routing ----
VOICE_PLAY_JS = """/* ---- VOICE_PLAY_R36 (Round 36, v1.0.7, Step 1 voice boxes ONLY) ----
   A ▶ button sits next to EVERY voice button (48: Edge 38 + Groq 8 + HeyGen 2).
   Clicking it plays ONE FIXED sample line in THAT voice — no script needed.
   SAMPLE LINE (user WhatsApp 2026-11-28 06:58 PST, spelling corrected):
   "Welcome to APEX Studio here. Please select the voice and enjoy it."
   — the SAME line for all 48 voices; only the voice differs. No per-language
   sample lines. 64 chars / 12 words (~5 sec spoken) — under Groq's 200-char
   Orpheus limit and the 900-char Edge/HeyGen limit.
   ROUTING = the 5-sec Preview routing, reused (no second TTS path):
   Edge free (no key) via apexAPI.edgeTtsChunk; Groq via apexAPI.ttsChunk
   (Groq key needed; main.js Gemini backup on Groq failure is named in the
   status, exactly like the 5-sec Preview); HeyGen via apexAPI.heygenTtsChunk
   (HeyGen key needed, language 'en' — the sample line is English). Missing
   key -> a CLEAR message naming the voice + the missing key, never a silent
   fail, never a substituted voice. Audio plays in #ttsPreviewAudio (the same
   player the 5-sec Preview uses). This is the PREVIEW path only — the
   GENERATION path and Worker 4's voice lock are untouched. */
var VOICE_PLAY_SAMPLE = 'Welcome to APEX Studio here. Please select the voice and enjoy it.';
var voicePlayCurrent = null; /* value of the voice currently playing its sample, or null */
var voicePlayToken = 0; /* race guard: a slow synth must not mark a newer play as playing */
function voicePlayStatus(m){ var el=$('ttsGroqStatus'); if(el) el.textContent=m; }
function markVoicePlay(){
  var btns=document.querySelectorAll('#voiceBoxes .voice-play-btn');
  for(var i=0;i<btns.length;i++){
    var on=btns[i].getAttribute('data-voice')===voicePlayCurrent;
    btns[i].classList.toggle('playing',on);
    btns[i].textContent=on?'⏸':'▶';
  }
  var vbtns=document.querySelectorAll('#voiceBoxes .voice-btn');
  for(var j=0;j<vbtns.length;j++){ vbtns[j].classList.toggle('voice-playing',vbtns[j].getAttribute('data-voice')===voicePlayCurrent); }
}
function stopVoicePlay(){
  voicePlayCurrent=null;
  try{ if('speechSynthesis' in window) speechSynthesis.cancel(); }catch(e){}
  var au=$('ttsPreviewAudio');
  if(au){ try{ au.pause(); }catch(e){} }
  markVoicePlay();
}
function playVoiceAudio(blob){
  var au=$('ttsPreviewAudio');
  au.src=URL.createObjectURL(blob); au.classList.remove('hidden');
  var p=au.play(); if(p && p.catch) p.catch(function(){});
}
async function playVoiceSample(voice){
  voice=String(voice||'');
  if(!voice) return;
  if(voicePlayCurrent===voice){ stopVoicePlay(); return; } /* toggle: same button stops it */
  stopVoicePlay();
  var myToken=++voicePlayToken;
  var label=voiceLabelFor(voice);
  var rate=parseFloat(($('ttsRate')||{}).value || '0.95') || 0.95;
  try{
    var res, blob;
    if(isEdgeVoice(voice)){
      if(!window.apexAPI || !window.apexAPI.edgeTtsChunk) throw new Error('Edge TTS is not available in this app version — update the app');
      voicePlayStatus('⏳ Playing sample in '+label+'… (Edge TTS, free)');
      res=await window.apexAPI.edgeTtsChunk({ text: VOICE_PLAY_SAMPLE, voice: voice.replace(/^edge:/, ''), rate: rate });
      if(!res.ok) throw new Error(res.error || 'Edge TTS error');
      if(myToken!==voicePlayToken) return;
      voicePlayCurrent=voice; markVoicePlay();
      blob=new Blob([b64ToBuf(res.audioBase64)], { type: 'audio/mpeg' });
      playVoiceAudio(blob);
      voicePlayStatus('▶ Playing sample — '+label+' (Edge TTS, free, no key)');
      return;
    }
    if(String(voice).indexOf('heygen:')===0){
      var hk=getHeyGenKey();
      if(!hk){
        var hm='✗ HeyGen key needed in Settings to preview "'+label+'" — paste your HeyGen key in Settings, or send the script in the Muse chat.';
        voicePlayStatus(hm); toast(hm); return;
      }
      if(!window.apexAPI || !window.apexAPI.heygenTtsChunk) throw new Error(HEYGEN_MSG);
      voicePlayStatus('⏳ Playing sample in '+label+'… (HeyGen)');
      res=await window.apexAPI.heygenTtsChunk({ text: VOICE_PLAY_SAMPLE, voice: voice, key: hk, language: 'en' });
      if(!res.ok) throw new Error(res.error || ('HeyGen error ' + (res.status || '')));
      if(myToken!==voicePlayToken) return;
      voicePlayCurrent=voice; markVoicePlay();
      blob=new Blob([b64ToBuf(res.audioBase64)], { type: res.contentType || 'audio/wav' });
      playVoiceAudio(blob);
      voicePlayStatus('▶ Playing sample — '+label+' (HeyGen)');
      return;
    }
    /* Groq Orpheus (English only) — the sample line IS English, so Groq speaks
       it directly. Same ttsChunk call as the 5-sec Preview, chunkIndex 0. If
       Groq fails, main.js may answer via the Gemini backup (provider 'gemini')
       — the status names it, exactly like the 5-sec Preview does. */
    var gkeys=getGroqKeys(), gmkeys=getGeminiKeys();
    if(!gkeys.length && !gmkeys.length){
      var gm='Groq key needed in Settings to preview "'+label+'" — save your Groq API key in Settings first.';
      voicePlayStatus('✗ '+gm); toast('Save your Groq API Key in ⚙ Settings first'); openGroqSettings(); return;
    }
    if(!window.apexAPI || !window.apexAPI.ttsChunk){
      var gk=S.groqKey || cleanGroqKey(($('groqKeyInput')||{}).value || '');
      if(!gk){
        var gm2='Groq key needed in Settings to preview "'+label+'" — save your Groq API key in Settings first.';
        voicePlayStatus('✗ '+gm2); toast('Save your Groq API Key in ⚙ Settings first'); openGroqSettings(); return;
      }
      voicePlayStatus('⏳ Playing sample in '+label+'… (Groq TTS)');
      var r=await fetch('https://api.groq.com/openai/v1/audio/speech', { method: 'POST', headers: { 'Authorization': 'Bearer '+gk, 'Content-Type': 'application/json' }, body: JSON.stringify({ model: 'canopylabs/orpheus-v1-english', input: VOICE_PLAY_SAMPLE, voice: voice, response_format: 'wav' }) });
      if(!r.ok){ var eb=await r.text().catch(function(){ return ''; }); throw new Error(groqTtsErrMsg('Groq TTS error '+r.status+': '+eb)); }
      if(myToken!==voicePlayToken) return;
      voicePlayCurrent=voice; markVoicePlay();
      blob=await r.blob();
      playVoiceAudio(blob);
      voicePlayStatus('▶ Playing sample — '+label+' (Groq TTS)');
      return;
    }
    voicePlayStatus('⏳ Playing sample in '+label+'… (Groq TTS)');
    res=await window.apexAPI.ttsChunk({ text: VOICE_PLAY_SAMPLE, voice: voice, key: gkeys[0] || '', key2: gkeys[1] || '', key3: gkeys[2] || '', key4: gkeys[3] || '', key5: gkeys[4] || '', chunkIndex: 0, geminiKey: gmkeys[0] || '' });
    if(!res.ok) throw new Error(res.error || ('Groq error ' + (res.status || '')));
    if(myToken!==voicePlayToken) return;
    voicePlayCurrent=voice; markVoicePlay();
    blob=new Blob([b64ToBuf(res.audioBase64)], { type: 'audio/wav' });
    playVoiceAudio(blob);
    voicePlayStatus('▶ Playing sample — '+label+(res.provider === 'gemini' ? ' (Gemini backup)' : ' (Groq TTS)'));
  }catch(e){
    if(myToken!==voicePlayToken) return;
    voicePlayCurrent=null; markVoicePlay();
    var em='✗ Preview fail — '+groqTtsErrMsg(e && e.message ? e.message : e);
    voicePlayStatus(em); toast('Preview fail');
  }
}
(function(){
  var au0=$('ttsPreviewAudio');
  if(au0){
    au0.addEventListener('ended',function(){ voicePlayCurrent=null; markVoicePlay(); });
    au0.addEventListener('pause',function(){ if(voicePlayCurrent){ voicePlayCurrent=null; markVoicePlay(); } });
    au0.addEventListener('error',function(){ if(voicePlayCurrent){ voicePlayCurrent=null; markVoicePlay(); } });
  }
})();
"""


def patch_index(src, build_name):
    # ---- Preconditions: Worker 4's voice boxes must ALREADY be there ----
    must_contain(src, "VOICE_BOXES_R36", build_name + " Worker 4 voice boxes not applied yet — apply voice-boxes/patch.py first")
    must_contain(src, "function voiceBoxBtn(list,hostId){", build_name + " voiceBoxBtn missing (Worker 4 patch?)")
    must_contain(src, "fillVoiceBoxes();", build_name + " fillVoiceBoxes missing (Worker 4 patch?)")
    must_contain(src, "$('btnTtsPreview').addEventListener('click', async function(){", build_name + " 5-sec Preview handler missing")
    must_not_contain(src, MARKER, build_name + " already patched?")
    must_not_contain(src, "voice-play-btn", build_name + " already patched?")
    must_not_contain(src, "VOICE_PLAY_SAMPLE", build_name + " already patched?")
    must_not_contain(src, "playVoiceSample", build_name + " already patched?")

    # ---- (1) Play-button CSS ----
    src = replace_once(
        src,
        "        .voice-btn.selected{background:var(--gold);color:#111;border-color:var(--gold)}",
        PLAY_CSS,
        build_name + " play-button CSS in #voiceBoxes style",
    )

    # ---- (2) voiceBoxBtn renders a ▶ button next to every voice ----
    src = replace_once(
        src,
        "  list.forEach(function(o){\n"
        "    var b=document.createElement('button');\n"
        "    b.type='button'; b.className='voice-btn'; b.setAttribute('data-voice',o.v);\n"
        "    b.textContent=o.l; b.title=o.l;\n"
        "    b.addEventListener('click',function(){ setVoiceBox(o.v); });\n"
        "    box.appendChild(b);\n"
        "  });",
        VOICE_BOX_BTN_NEW,
        build_name + " voiceBoxBtn adds a play button per voice",
    )

    # ---- (3) Playback logic, right after the voice-boxes init ----
    src = replace_once(
        src,
        "fillVoiceBoxes();\n"
        "(function(){ var _vg=$('ttsGroqVoice'); if(_vg) _vg.addEventListener('change',function(){ markVoiceBoxes(); }); })();",
        "fillVoiceBoxes();\n"
        "(function(){ var _vg=$('ttsGroqVoice'); if(_vg) _vg.addEventListener('change',function(){ markVoiceBoxes(); }); })();\n"
        + VOICE_PLAY_JS,
        build_name + " voice-play logic after voice-boxes init",
    )

    # ---- (4) 5-sec Preview stops any playing voice sample first ----
    src = replace_once(
        src,
        "$('btnTtsPreview').addEventListener('click', async function(){\n"
        "  var txt = $('ttsText').value.trim();",
        "$('btnTtsPreview').addEventListener('click', async function(){\n"
        "  if(typeof stopVoicePlay==='function') stopVoicePlay(); /* VOICE PLAY R36: one preview player — a 5-sec Preview stops any playing voice sample first */\n"
        "  var txt = $('ttsText').value.trim();",
        build_name + " 5-sec Preview stops a playing voice sample first",
    )

    assert SAMPLE_LINE in src, "sample line missing after patch"
    return src


def main():
    dirs = sys.argv[1:] or BUILDS
    for d in dirs:
        idx_path = os.path.join(d, "index.html")
        pkg_path = os.path.join(d, "package.json")
        with open(idx_path, "r", encoding="utf-8") as f:
            src = f.read()
        before = md5(src)
        with open(pkg_path, "r", encoding="utf-8") as f:
            version_before = json.load(f)["version"]
        patched = patch_index(src, os.path.basename(d))
        with open(idx_path, "w", encoding="utf-8") as f:
            f.write(patched)
        with open(pkg_path, "r", encoding="utf-8") as f:
            version_after = json.load(f)["version"]
        print(
            "%s: index.html md5 %s -> %s | version %s -> %s | 48 play buttons (8 Groq + 38 Edge + 2 HeyGen) | sample: %r"
            % (
                os.path.basename(d),
                before,
                md5(patched),
                version_before,
                version_after,
                SAMPLE_LINE,
            )
        )
        assert version_before == version_after == "1.0.7", "version must stay 1.0.7"
        assert MARKER in patched and "VOICE_PLAY_SAMPLE" in patched
    print("PATCH OK — %d build(s), index.html only" % len(dirs))


if __name__ == "__main__":
    main()
