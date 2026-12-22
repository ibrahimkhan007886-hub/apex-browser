# VOICE BOXES — Round 36 (v1.0.7, NO version bump) — 2026-11-28.
# User order (Step 1 Script to Audio screenshots): voice selection belongs in
# the FIRST "upload script" section of Step 1; voices in SEPARATE boxes per
# group (free Edge TTS / Groq / HeyGen-tools) instead of one combined dropdown;
# VOICE LOCK — audio must come in EXACTLY the selected voice, no substitution;
# this voice UI is ONLY for script-to-audio (Step 1).
#
# What the source had before this patch (verified in both builds):
#   * Top of paneTTS: Language + a Listen-only #ttsVoice browser-voice dropdown.
#   * Lower "Script to Audio — Groq / Edge TTS" subsection: a #voiceMode
#     group-filter dropdown + ONE combined #ttsGroqVoice dropdown (8 Groq
#     labels + 2 HeyGen options in the list, 38 Edge voices in an optgroup).
#   * Generation ($('btnGroqTTS') handler) read $('ttsGroqVoice').value.
#   * TWO silent voice substitutions in that handler:
#       (1) Edge auto-switch: selected Edge voice replaced by
#           EDGE_VOICE_DEFAULTS[detected-lang] (dead code today — `isEdge` is
#           only declared BELOW the block, so it was undefined there — but a
#           live substitution path in source all the same).
#       (2) Groq voice + non-English script + Gemini backup key -> Gemini TTS
#           spoke with a DIFFERENT prebuilt voice (Aoede/Kore/Leda/Charon/
#           Fenrir/Puck), and main.js groq-tts-chunk falls back to Gemini the
#           same way when Groq fails (provider 'gemini' in the response).
#     main.js is NOT touched by this patch (index.html only, per the task);
#     the Gemini-fallback substitution is stopped renderer-side instead.
#
# Fix (this patch, BOTH builds, byte-identical logic, index.html only):
#   (1) MOVE: the voice picker moves into the FIRST section of paneTTS (right
#       after the Language/Listen grid, before the Script box) as #voiceBoxes:
#       three boxes — FREE Edge TTS (38) / Groq Orpheus (8) / HeyGen (2).
#       The old #voiceMode select moves into the boxes header; the old
#       #ttsGroqVoice select moves into #voiceBoxes as a HIDDEN select — it
#       stays the single backing value the generation code reads, so voice
#       names, labels, values and the TTS routing are untouched.
#   (2) BOXES: buttons are rendered from the SAME VOICE_OPTIONS /
#       EDGE_VOICE_OPTIONS arrays (exact names/labels/values, regrouped only).
#       A box click sets #ttsGroqVoice.value + syncVoice, and marks every
#       button with that value selected (troy/austin each have two labels).
#       HeyGen box is hidden while VOICE_MODE is 'free' (as before, HeyGen
#       options only exist in ALL mode) and needs the HeyGen key in Settings.
#   (3) VOICE LOCK in the btnGroqTTS handler:
#       (a) Edge auto-switch REMOVED — selected Edge voice is used as-is.
#       (b) Groq voice + non-English + Gemini key now ERRORS (naming the
#           selected voice) instead of speaking via Gemini's different voice.
#       (c) Any chunk returning provider 'gemini' now THROWS a voice-lock
#           error, aborting the whole generation — no mixed-voice file.
#       (d) The browser-mode Gemini fallback (which mapped the Groq voice to a
#           Gemini prebuilt voice) now THROWS fail-closed instead; it is
#           unreachable since (b) errors earlier, but must never substitute.
#       On any lock failure NO audio is made and the message names the voice.
#   (4) Step-1-only: #ttsVoice (Listen preview) and every other voice UI are
#       untouched. NOT touched: Home sections, render-loop/circle/transition
#       code, any CapCut/timing code (G10), main.js, package.json (1.0.7).
#       No freeze, no build, no upload, no link.
# Fail-closed: every anchor must exist exactly once or the patch aborts with
# NO writes to that build. The patch itself is NOT applied here — the build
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

MARKER = "VOICE_BOXES_R36"


def md5(s):
    return hashlib.md5(s.encode("utf-8")).hexdigest()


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


# ---- (1) The three voice boxes, inserted at the top of paneTTS ----
VOICE_BOXES_HTML = """      <div id="voiceBoxes" class="voice-boxes-wrap">
        <style>
        /* VOICE_BOXES_R36 (Round 36, v1.0.7, Step 1 script-to-audio only) */
        .voice-boxes-wrap{margin-top:14px;border:1px solid var(--line);border-radius:12px;padding:12px;background:#0b1224}
        .voice-boxes-head{display:flex;flex-wrap:wrap;gap:10px;align-items:center;justify-content:space-between}
        .voice-boxes-head b{font-size:14px}
        .voice-boxes{display:grid;grid-template-columns:repeat(3,1fr);gap:10px;margin-top:10px}
        @media(max-width:760px){.voice-boxes{grid-template-columns:1fr}}
        .voice-box{border:1px solid var(--line);border-radius:10px;padding:10px;background:#0a1120}
        .voice-box h4{margin:0 0 8px;font-size:13px}
        .voice-btns{display:flex;flex-wrap:wrap;gap:6px}
        .voice-btn{border:1px solid var(--line);background:#101a30;color:var(--text);border-radius:999px;padding:5px 10px;font-size:12px;font-weight:700;cursor:pointer;text-align:left}
        .voice-btn:hover{border-color:var(--gold)}
        .voice-btn.selected{background:var(--gold);color:#111;border-color:var(--gold)}
        </style>
        <div class="voice-boxes-head">
          <b>🎙 Voice — pick a voice from a box (script-to-audio only)</b>
          <label style="font-size:13px;font-weight:700;color:var(--muted)">Voice Group — kaunsi voices dikhayein?
            <select id="voiceMode">
              <option value="free" selected>APEX FREE VOICE — only free voices</option>
              <option value="all">APEX VOICE ALL — saari voices</option>
            </select>
          </label>
        </div>
        <div class="voice-boxes">
          <div class="voice-box" id="voiceBoxEdge"><h4>FREE — Edge TTS (no key, no credits)</h4><div class="voice-btns" id="voiceBtnsEdge"></div></div>
          <div class="voice-box" id="voiceBoxGroq"><h4>Groq Orpheus — English only (Groq key needed)</h4><div class="voice-btns" id="voiceBtnsGroq"></div></div>
          <div class="voice-box" id="voiceBoxHeygen"><h4>HeyGen — needs your HeyGen key in Settings</h4><div class="voice-btns" id="voiceBtnsHeygen"></div></div>
        </div>
        <span class="note">Selected voice: <b id="voiceBoxesSel">—</b> — audio is made in EXACTLY this voice (voice lock — no substitution). FREE = Groq Orpheus voices (Groq key needed, English only) + Edge TTS free voices (no key — Spanish, English, Hindi and Urdu). ALL = + HeyGen voices (IBRAHIM KNIGHT / my vioce spanish — they need your HeyGen key). APEX VALENTINO, Apex Horror, APEX PSYCHOLOGY 2D, APEX BRAIN and APEX KNIGHT are only names/labels — Groq Orpheus has no custom voice clone, they speak with that same Orpheus voice (troy / daniel / austin / hannah / diana / autumn). Edge TTS voices are Microsoft's free online voices — no key, no credits, internet needed.</span>
        <select id="ttsGroqVoice" class="hidden">
          <option value="troy">APEX VALENTINO — deep (troy)</option>
          <option value="daniel">Apex Horror — deep, dramatic (daniel)</option>
          <option value="austin">Austin — calm, steady (austin)</option>
          <option value="hannah">Hannah — clear, warm (hannah)</option>
          <option value="diana">Diana — clear, friendly (diana)</option>
          <option value="autumn">APEX PSYCHOLOGY 2D — calm (autumn)</option>
          <option value="troy">APEX BRAIN — deep (troy)</option>
          <option value="austin">APEX KNIGHT — steady, deep (austin)</option>
          <option value="heygen:ibrahim-knight">IBRAHIM KNIGHT — HeyGen voice (needs your HeyGen key)</option>
          <option value="heygen:my-vioce-spanish">my vioce spanish — HeyGen voice (needs your HeyGen key)</option>
        </select>
      </div>
"""

# ---- (1b) The old lower voice picker: voiceMode + combined dropdown ----
OLD_LOWER_VOICE_PICKER = """        <div>
          <label class="f" for="voiceMode">Voice Group — kaunsi voices dikhayein?</label>
          <select id="voiceMode">
            <option value="free" selected>APEX FREE VOICE — only free voices</option>
            <option value="all">APEX VOICE ALL — saari voices</option>
          </select>
          <span class="note">FREE = Groq Orpheus voices (Groq key needed, English only) + Edge TTS free voices (no key — Spanish, English, Hindi and Urdu). ALL = + HeyGen voices (IBRAHIM KNIGHT / my vioce spanish — they need your HeyGen key).</span>
        </div>
        <div>
          <label class="f" for="ttsGroqVoice">Voice — Groq, Edge TTS (free) or HeyGen</label>
          <select id="ttsGroqVoice">
            <option value="troy">APEX VALENTINO — deep (troy)</option>
            <option value="daniel">Apex Horror — deep, dramatic (daniel)</option>
            <option value="austin">Austin — calm, steady (austin)</option>
            <option value="hannah">Hannah — clear, warm (hannah)</option>
            <option value="diana">Diana — clear, friendly (diana)</option>
            <option value="autumn">APEX PSYCHOLOGY 2D — calm (autumn)</option>
            <option value="troy">APEX BRAIN — deep (troy)</option>
            <option value="austin">APEX KNIGHT — steady, deep (austin)</option>
            <option value="heygen:ibrahim-knight">IBRAHIM KNIGHT — HeyGen voice (needs your HeyGen key)</option>
            <option value="heygen:my-vioce-spanish">my vioce spanish — HeyGen voice (needs your HeyGen key)</option>
          </select>
          <span class="note">APEX VALENTINO, Apex Horror, APEX PSYCHOLOGY 2D, APEX BRAIN and APEX KNIGHT are only names/labels — Groq Orpheus has no custom voice clone, they speak with that same Orpheus voice (troy / daniel / austin / hannah / diana / autumn). They are not a clone of any other creator voice. HeyGen voices need your HeyGen key in Settings, otherwise send the script in the Muse chat. Edge TTS voices are Microsoft's free online voices — no key, no credits, internet needed; they speak Spanish, English, Hindi and Urdu.</span>
        </div>
"""

# ---- (2) Box rendering + selection JS (same <script> block as the voice code) ----
VOICE_BOXES_JS = """/* ---- VOICE_BOXES_R36 (Round 36, v1.0.7, Step 1 script-to-audio ONLY) ----
   The three boxes in #voiceBoxes are the ONLY voice picker for script-to-audio
   now (the old combined #ttsGroqVoice dropdown is hidden but kept as the single
   backing value — the Generate Audio code still reads $('ttsGroqVoice').value,
   so voice names/labels/values and the TTS routing are untouched).
   VOICE LOCK: a box click sets exactly one voice value; generation never
   substitutes another voice (lock checks in the btnGroqTTS handler below). */
function voiceLabelFor(v){
  var _vl=VOICE_OPTIONS.concat(EDGE_VOICE_OPTIONS);
  for(var _vi=0;_vi<_vl.length;_vi++){ if(_vl[_vi].v===v) return _vl[_vi].l; }
  return String(v||'');
}
function voiceBoxBtn(list,hostId){
  var box=$(hostId); if(!box) return;
  box.innerHTML='';
  list.forEach(function(o){
    var b=document.createElement('button');
    b.type='button'; b.className='voice-btn'; b.setAttribute('data-voice',o.v);
    b.textContent=o.l; b.title=o.l;
    b.addEventListener('click',function(){ setVoiceBox(o.v); });
    box.appendChild(b);
  });
}
function markVoiceBoxes(){
  var g=$('ttsGroqVoice'); var cur=g?g.value:'';
  var btns=document.querySelectorAll('#voiceBoxes .voice-btn');
  for(var i=0;i<btns.length;i++){ btns[i].classList.toggle('selected',btns[i].getAttribute('data-voice')===cur); }
  var sel=$('voiceBoxesSel'); if(sel) sel.textContent=cur?voiceLabelFor(cur):'—';
}
function fillVoiceBoxes(){
  voiceBoxBtn(EDGE_VOICE_OPTIONS,'voiceBtnsEdge');
  voiceBoxBtn(VOICE_OPTIONS.filter(function(o){ return o.v.indexOf('heygen:')!==0; }),'voiceBtnsGroq');
  voiceBoxBtn(VOICE_OPTIONS.filter(function(o){ return o.v.indexOf('heygen:')===0; }),'voiceBtnsHeygen');
  var hb=$('voiceBoxHeygen'); if(hb) hb.classList.toggle('hidden',VOICE_MODE!=='all');
  markVoiceBoxes();
}
function setVoiceBox(v){
  var g=$('ttsGroqVoice'); if(!g) return;
  if(!g.querySelector('option[value="'+v+'"]')) return;
  g.value=v; syncVoice(v,'ttsGroqVoice'); markVoiceBoxes();
}
fillVoiceBoxes();
(function(){ var _vg=$('ttsGroqVoice'); if(_vg) _vg.addEventListener('change',function(){ markVoiceBoxes(); }); })();
"""


def patch_index(src, build_name):
    must_not_contain(src, MARKER, build_name + " already patched?")
    must_not_contain(src, "voiceBoxes", build_name + " already patched?")
    must_not_contain(src, "voiceLabelFor", build_name + " already patched?")
    must_not_contain(src, "fillVoiceBoxes", build_name + " already patched?")

    # ---- (1) Boxes into the FIRST section of paneTTS (before the Script box) ----
    src = replace_once(
        src,
        "      </div>\n      <label class=\"f mt\" for=\"ttsText\">Script</label>",
        "      </div>\n" + VOICE_BOXES_HTML + "      <label class=\"f mt\" for=\"ttsText\">Script</label>",
        build_name + " voice boxes block at top of paneTTS",
    )

    # ---- (1b) Remove the old lower voice picker (voiceMode + dropdown) ----
    src = replace_once(
        src,
        OLD_LOWER_VOICE_PICKER,
        "        <!-- VOICE BOXES (Round 36): the voice picker moved to the top of Step 1 (#voiceBoxes, first section) — the hidden #ttsGroqVoice select there still holds the single generation voice value. -->\n",
        build_name + " old lower voice picker removed",
    )

    # ---- (2a) Re-render boxes whenever the voice group changes ----
    src = replace_once(
        src,
        "function applyVoiceMode(mode){\n"
        "  VOICE_MODE=(mode==='all')?'all':'free';\n"
        "  ['ttsVoice','ttsGroqVoice'].forEach(function(id){ fillVoiceSelect($(id)); });\n"
        "  var g=$('ttsGroqVoice'); if(g) syncVoice(g.value,'ttsGroqVoice');\n"
        "}",
        "function applyVoiceMode(mode){\n"
        "  VOICE_MODE=(mode==='all')?'all':'free';\n"
        "  ['ttsVoice','ttsGroqVoice'].forEach(function(id){ fillVoiceSelect($(id)); });\n"
        "  var g=$('ttsGroqVoice'); if(g) syncVoice(g.value,'ttsGroqVoice');\n"
        "  fillVoiceBoxes(); /* VOICE BOXES R36: HeyGen box hides/shows with the group */\n"
        "}",
        build_name + " applyVoiceMode re-renders boxes",
    )

    # ---- (2b) Box rendering + selection JS, right after the voice init ----
    src = replace_once(
        src,
        "fillVoiceSelect($('ttsGroqVoice'));\n"
        "bindVoiceSync('ttsVoice'); bindVoiceSync('ttsGroqVoice');\n"
        "if($('ttsGroqVoice')) syncVoice($('ttsGroqVoice').value,'ttsGroqVoice');",
        "fillVoiceSelect($('ttsGroqVoice'));\n"
        "bindVoiceSync('ttsVoice'); bindVoiceSync('ttsGroqVoice');\n"
        "if($('ttsGroqVoice')) syncVoice($('ttsGroqVoice').value,'ttsGroqVoice');\n"
        + VOICE_BOXES_JS,
        build_name + " voice boxes JS",
    )

    # ---- (3a) VOICE LOCK: remove the Edge auto-switch substitution ----
    src = replace_once(
        src,
        "  if(isEdge){\n"
        "    lang = edgeVoiceLang(voice) || lang;\n"
        "    if(_det && _det !== lang && EDGE_VOICE_DEFAULTS[_det]){\n"
        "      voice = EDGE_VOICE_DEFAULTS[_det]; lang = _det;\n"
        "      var _evEl=$('ttsGroqVoice'); if(_evEl) _evEl.value=voice; syncVoice(voice,'ttsGroqVoice');\n"
        "      setGenStatus('ℹ Script looks like ' + (LANG_NAMES[lang]||lang) + ' — Edge voice switched to ' + voice.replace('edge:','') + ' (free, no key).');\n"
        "    }\n"
        "    syncTtsLangs(lang);\n"
        "  }",
        "  /* VOICE LOCK (Round 36): the selected Edge voice is NEVER switched here.\n"
        "     The old code replaced it with EDGE_VOICE_DEFAULTS[_det] when the detected\n"
        "     script language differed — a silent voice substitution. (That block was\n"
        "     also dead code: isEdge is only declared below, so it was undefined here.)\n"
        "     The voice picked in the box is the voice that speaks, whatever the\n"
        "     detected language. Only the language label follows the voice. */\n"
        "  if(isEdge){\n"
        "    lang = edgeVoiceLang(voice) || lang;\n"
        "    syncTtsLangs(lang);\n"
        "  }",
        build_name + " Edge auto-switch substitution removed",
    )

    # ---- (3b) VOICE LOCK: Groq voice + non-English + Gemini key -> ERROR, not Gemini voice ----
    src = replace_once(
        src,
        "  if(!isHeyGen && !isEdge && lang !== 'en' && gkeyTTS){\n"
        "    if(statusEl0) statusEl0.textContent = 'ℹ Groq TTS (Orpheus) is English-only — using Gemini backup voice for ' + (LANG_NAMES[lang]||lang) + '.'; setGenStatus('ℹ Groq TTS (Orpheus) is English-only — using Gemini backup voice for ' + (LANG_NAMES[lang]||lang) + '.');\n"
        "  }",
        "  /* VOICE LOCK (Round 36): a Groq Orpheus voice speaks English ONLY. The old\n"
        "     code fell through to Gemini TTS here, which speaks with a DIFFERENT\n"
        "     (Gemini prebuilt) voice — a silent voice substitution. Now it ERRORS\n"
        "     instead, naming the selected voice, and no audio is made. Pick an Edge\n"
        "     TTS or HeyGen voice for non-English audio. */\n"
        "  if(!isHeyGen && !isEdge && lang !== 'en' && gkeyTTS){\n"
        "    var _vlMsg = '✗ Voice lock — you picked \"' + voiceLabelFor(voice) + '\" (Groq Orpheus, English only) but the script is ' + (LANG_NAMES[lang]||lang) + '. Gemini backup would speak with a DIFFERENT voice, so no audio was made. Pick an Edge TTS or HeyGen voice for ' + (LANG_NAMES[lang]||lang) + ' audio, or set the language to English.';\n"
        "    if(statusEl0) statusEl0.textContent = _vlMsg; setGenStatus(_vlMsg);\n"
        "    toast('Voice lock — pick an Edge or HeyGen voice for ' + (LANG_NAMES[lang]||lang));\n"
        "    return;\n"
        "  }",
        build_name + " Gemini-substitution error (non-English + Groq voice)",
    )

    # ---- (3c) VOICE LOCK: browser-mode Gemini fallback (voice mapping) -> fail-closed ----
    src = replace_once(
        src,
        "    if(!isHeyGen && lang !== 'en' && gkeyTTS){\n"
        "      // Browser mode: Gemini TTS direct (generativelanguage supports CORS with API key)\n"
        "      var gr = await fetch('https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-preview-tts:generateContent?key=' + encodeURIComponent(gkeyTTS), { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ contents: [{ parts: [{ text: chunks[i] }] }], generationConfig: { responseModalities: ['AUDIO'], speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: ({autumn:'Aoede',diana:'Kore',hannah:'Leda',austin:'Charon',daniel:'Fenrir',troy:'Puck'})[voice] || 'Puck' } } } } }) });\n"
        "      if(!gr.ok){ var ebG = await gr.text().catch(function(){ return ''; }); throw new Error('Gemini TTS error ' + gr.status + ': ' + ebG.slice(0,200)); }\n"
        "      var gj = await gr.json().catch(function(){ return null; });\n"
        "      var gparts = gj && gj.candidates && gj.candidates[0] && gj.candidates[0].content && gj.candidates[0].content.parts;\n"
        "      var gb64 = gparts ? gparts.map(function(pt){ return (pt.inlineData && pt.inlineData.data) || ''; }).join('') : '';\n"
        "      if(!gb64) throw new Error('Gemini TTS returned empty audio');\n"
        "      var gwav = pcmB64ToWav(gb64);\n"
        "      usedGeminiTTS = true; bufs[i] = gwav; b64s[i] = bufToB64(gwav); return;\n"
        "    }",
        "    /* VOICE LOCK (Round 36): browser-mode Gemini TTS mapped the selected Groq\n"
        "       voice to a DIFFERENT Gemini prebuilt voice (Puck/Aoede/...) — a silent\n"
        "       substitution. Unreachable now (the handler errors earlier for non-English\n"
        "       + Groq voice), but if any path ever reaches here it must FAIL, never\n"
        "       substitute. */\n"
        "    if(!isHeyGen && lang !== 'en' && gkeyTTS){\n"
        "      throw new Error('VOICE LOCK: \"' + voiceLabelFor(voice) + '\" (Groq, English only) cannot speak ' + (LANG_NAMES[lang]||lang) + ' — Gemini backup would use a DIFFERENT voice, so no audio was made.');\n"
        "    }",
        build_name + " browser Gemini fallback now fail-closed",
    )

    # ---- (3d) VOICE LOCK: a chunk answered by Gemini (main.js Groq-fail fallback) aborts ----
    src = replace_once(
        src,
        "      if(res.provider === 'gemini') usedGeminiTTS = true;",
        "      /* VOICE LOCK (Round 36): main.js falls back to Gemini TTS when Groq fails,\n"
        "         and Gemini speaks with a DIFFERENT prebuilt voice (Puck/Aoede/...) —\n"
        "         a silent substitution, sometimes mixed with Groq chunks in one file.\n"
        "         Abort the whole generation with an error instead. */\n"
        "      if(res.provider === 'gemini') throw new Error('VOICE LOCK: Groq could not make audio in \"' + voiceLabelFor(voice) + '\" — the Gemini backup speaks with a DIFFERENT voice, so no audio was made. Try again later, or pick an Edge TTS voice.');",
        build_name + " Gemini-provider chunk aborts generation",
    )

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
            "%s: index.html md5 %s -> %s | version %s -> %s | voices 48 (8 Groq + 38 Edge + 2 HeyGen)"
            % (
                os.path.basename(d),
                before,
                md5(patched),
                version_before,
                version_after,
            )
        )
        assert version_before == version_after == "1.0.7", "version must stay 1.0.7"
        assert MARKER in patched and "voiceBoxes" in patched
    print("PATCH OK — %d build(s), index.html only" % len(dirs))


if __name__ == "__main__":
    main()
