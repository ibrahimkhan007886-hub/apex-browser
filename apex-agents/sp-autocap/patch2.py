# APEX QA — Studio Pro FINAL FLOW patch (Mr Apex Studio Pro Agent)
# User order 2026-11-26 23:32 PST (supersedes 23:29 + 23:31 orders):
#  (1) Studio Pro: audio + images drag-drop hote hi editor AUTOMATIC khul jaye
#      (debounced 1.5s; manual Build button fallback rehta hai).
#  (2) "Generate Captions from Audio" button ab EDITOR ke CAPTIONS tab me hai
#      (primary/prominent) — Studio Pro section se hata diya.
#  (3) Script-paste Studio Pro se hata hua hai (patch.py se) — barkarar.
# Applies to all 3 live builds. Patched regions byte-identical across builds.
# Usage: python3 patch2.py — exit 0 = OK, 1 = anchor mismatch (NO-GO).
import hashlib
import sys

BUILDS = [
    '/home/hatch/workspace/your_files/apex-team-build/index.html',
    '/home/hatch/workspace/your_files/apex-admin-build/index.html',
    '/home/hatch/workspace/your_files/apex-ai-media-electron/index.html',
]

AUTO_OPEN_FN = r'''/* FIX 2026-11-26 (user order 23:32 PST — FINAL FLOW): as soon as BOTH the
   voiceover audio and the storyboard images are dropped in Studio Pro, the
   editor opens BY ITSELF (debounced 1.5s so a second image batch still lands
   first). Manual "Build Timeline & Open Studio" stays as fallback. */
function spMaybeAutoOpen(){
  if(!SP.audio || !SP.images.length || SP._autoBuilt) return;
  if(SP._autoTimer) clearTimeout(SP._autoTimer);
  SP._autoTimer=setTimeout(function(){ SP._autoTimer=null; if(SP._autoBuilt) return; SP._autoBuilt=true; spBuildStudio(); },1500);
}
'''

REPLACEMENTS = [
    # Q1a — Studio Pro captions div: button hatao, sirf note rakho
    (r"""    <div class="mt"><div style="font-size:11px;font-weight:700;color:var(--muted,#9aa7c2);letter-spacing:.4px">CAPTIONS — FROM YOUR AUDIO (NO SCRIPT NEEDED)</div>
    <div class="row" style="margin-top:6px"><button class="btn gold" id="spCapGenBtn" type="button">🎙 Generate Captions from Audio</button><span class="note" id="spCapGenStatus">Captions are made from the voiceover audio above (Groq transcribe) — no script to paste.</span></div>
    <p class="note">Press the button and captions are built from your voiceover audio. Without it, the editor shows NO captions — audio + images alone have no caption text. You can also paste a script later in the editor's Captions tab.</p></div>""",
     r"""    <div class="mt"><div style="font-size:11px;font-weight:700;color:var(--muted,#9aa7c2);letter-spacing:.4px">CAPTIONS — FROM YOUR AUDIO</div>
    <p class="note">Captions are made from your voiceover audio — after the editor opens, go to the Captions tab and press "Generate Captions from Audio". No script to paste.</p></div>"""),
    # Q1b — Studio Pro button wiring hatao
    (r"""  var cg=$('spCapGenBtn'); if(cg) cg.addEventListener('click',function(){ spGenerateCaptionsFromAudio(); });
""", ""),
    # Q2 — section sub text: auto-open flow
    (r"""Sync images to voiceover automatically. Drop your voiceover audio and timestamped images (e.g. 0-00.png, 0-03.png, 1-15.png) — image sync needs no transcribe. Press "Generate Captions from Audio" for captions from your voiceover, then Build Timeline &amp; Open Studio to open the full video editor with your timeline ready.""",
     r"""Sync images to voiceover automatically. Drop your voiceover audio and timestamped images (e.g. 0-00.png, 0-03.png, 1-15.png) — image sync needs no transcribe. As soon as both are ready, the editor opens by itself — no button needed. Captions: in the editor, open the Captions tab and press "Generate Captions from Audio"."""),
    # Q3 — bottom note
    (r"""Captions come from "Generate Captions from Audio" above — without it, scenes have no caption text.""",
     r"""Captions come from "Generate Captions from Audio" in the editor's Captions tab — without it, scenes have no caption text."""),
    # Q4 — T1 lane empty note
    (r"""No captions — press "Generate Captions from Audio" in Studio Pro, or paste the script in the Captions tab to add captions""",
     r"""No captions — press "Generate Captions from Audio" in the Captions tab to add captions"""),
    # Q5 — preview overlay hint
    (r"""cap.textContent='No captions — press "Generate Captions from Audio" in Studio Pro or paste a script in the Captions tab';""",
     r"""cap.textContent='No captions — press "Generate Captions from Audio" in the Captions tab';"""),
    # Q6 — spBuildStudio status line
    (r"""(SP.capSegs&&SP.capSegs.length?(' ('+_spFilled+' scene(s) with captions)'):' (No captions — press "Generate Captions from Audio" above to add captions)')""",
     r"""(SP.capSegs&&SP.capSegs.length?(' ('+_spFilled+' scene(s) with captions)'):' (No captions — open the Captions tab and press "Generate Captions from Audio")')"""),
    # Q7 — Clear handler: auto-open flags reset (spCapGenStatus ab Captions tab me hai)
    (r"""SP.audio=null; SP.images=[]; SP.audioDur=0; SP.capWords=null; SP.capSegs=null; var s0=$('spCapGenStatus'); if(s0) s0.textContent='Captions are made from the voiceover audio above (Groq transcribe) — no script to paste.';""",
     r"""SP.audio=null; SP.images=[]; SP.audioDur=0; SP.capWords=null; SP.capSegs=null; SP._autoBuilt=false; if(SP._autoTimer){ clearTimeout(SP._autoTimer); SP._autoTimer=null; }"""),
    # Q8a — spMaybeAutoOpen insert karo (spBuildStudio se pehle)
    (r"""async function spBuildStudio(){""",
     AUTO_OPEN_FN + r"""async function spBuildStudio(){"""),
    # Q8b — spBuildStudio start: double-build guard
    (r"""async function spBuildStudio(){
  if(!SP.audio){ toast('Add a voiceover audio first — drag & drop an MP3, WAV, OGG or M4A file'); return; }""",
     r"""async function spBuildStudio(){
  if(SP._autoTimer){ clearTimeout(SP._autoTimer); SP._autoTimer=null; }
  SP._autoBuilt=true;
  if(!SP.audio){ toast('Add a voiceover audio first — drag & drop an MP3, WAV, OGG or M4A file'); return; }"""),
    # Q8c — spSetAudio ke end par auto-open check
    (r"""syncEditorAudio(); toast('Voiceover ready — now add your storyboard images');""",
     r"""syncEditorAudio(); toast('Voiceover ready — now add your storyboard images'); spMaybeAutoOpen();"""),
    # Q8d — spAddImageFiles ke end par auto-open check
    (r"""  if(n) toast(n+' image(s) added to Studio Pro');
  else if(arr.length) toast('No images in that drop — drop .png / .jpg / .webp files or a ZIP of images');
}""",
     r"""  if(n) toast(n+' image(s) added to Studio Pro');
  else if(arr.length) toast('No images in that drop — drop .png / .jpg / .webp files or a ZIP of images');
  spMaybeAutoOpen();
}"""),
    # Q9a — Captions tab panel: Generate button (PRIMARY, prominent) + status
    (r"""    return '<button class="capbox'+(p.capOn?' on':'')+'" data-cap="toggle"><b>'+(p.capOn?'\u2713 Captions ON':'Captions OFF')+'</b><small>Transcript text shows on every scene</small></button>'+\n""",
     r"""    return '<button class="capbox'+(p.capOn?' on':'')+'" data-cap="toggle"><b>'+(p.capOn?'\u2713 Captions ON':'Captions OFF')+'</b><small>Transcript text shows on every scene</small></button>'+\n    '<button class="btn gold" id="spCapGenBtn" type="button" style="width:100%;text-align:center;margin-top:10px">🎙 Generate Captions from Audio<small>Transcribes your voiceover with Groq — no script to paste</small></button>'+\n    '<span class="note" id="spCapGenStatus" style="display:block;margin-top:4px">'+(SP.capWords?('✓ Captions ready — '+SP.capWords.length+' words'):'Captions are made from the voiceover audio (Groq transcribe).')+'</span>'+\n"""),
    # Q9b — Captions tab wiring: Generate button
    (r"""  var capApply=$('spCapApply');if(capApply)capApply.addEventListener('click',function(){var v=$('spCapScript').value.trim();if(!v){toast('Paste the timestamped script first');return}loadCaptionSegs(parseTranscriptText(v),'inline script')});""",
     r"""  var capApply=$('spCapApply');if(capApply)capApply.addEventListener('click',function(){var v=$('spCapScript').value.trim();if(!v){toast('Paste the timestamped script first');return}loadCaptionSegs(parseTranscriptText(v),'inline script')});
  var capGen=$('spCapGenBtn');if(capGen)capGen.addEventListener('click',function(){spGenerateCaptionsFromAudio();});"""),
    # Q10 — Generate: audio source SP.audio ya S.audioFile (editor normal flow me SP.audio null hota hai)
    (r"""  if(!SP.audio){ toast('Upload voiceover audio first — drag & drop an MP3, WAV, OGG or M4A file'); if(st) st.textContent='Upload voiceover audio first.'; return; }""",
     r"""  var _af=SP.audio||S.audioFile; if(!_af){ toast('Upload voiceover audio first — add audio in Step 1 or Studio Pro'); if(st) st.textContent='Upload voiceover audio first.'; return; }"""),
    (r"""    var res=await spTranscribeAudioFile(key, SP.audio, function(p){ if(st) st.textContent='Generating captions from audio… '+p; });""",
     r"""    var res=await spTranscribeAudioFile(key, _af, function(p){ if(st) st.textContent='Generating captions from audio… '+p; });"""),
]

failed = []
for path in BUILDS:
    with open(path, encoding='utf-8') as f:
        src = f.read()
    for i, (old, new) in enumerate(REPLACEMENTS):
        n = src.count(old)
        if n != 1:
            failed.append(f'{path}: Q{i+1} anchor count={n} (want 1)')
            continue
        src = src.replace(old, new)
    # post-checks
    if 'spStudioScript' in src:
        failed.append(f'{path}: spStudioScript still present ({src.count("spStudioScript")}x)')
    if src.count('spCapGenBtn') != 2:  # 1x panel HTML + 1x wiring
        failed.append(f'{path}: spCapGenBtn count={src.count("spCapGenBtn")} (want 2)')
    if 'spMaybeAutoOpen' not in src:
        failed.append(f'{path}: spMaybeAutoOpen missing')
    if 'applyScriptTextToWindows' not in src:
        failed.append(f'{path}: shared helper LOST')
    if 'Fill Captions from Script' not in src:
        failed.append(f'{path}: editor Captions tab button LOST')
    with open(path, 'w', encoding='utf-8') as f:
        f.write(src)
    print(f'OK {path}')

print('AUTO_OPEN_FN MD5 ' + hashlib.md5(AUTO_OPEN_FN.encode('utf-8')).hexdigest())
if failed:
    print('FAIL:')
    for x in failed:
        print(' - ' + x)
    sys.exit(1)
print('PATCH2 OK — all 3 builds')
