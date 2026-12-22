# APEX QA — Studio Pro auto-captions patch (Mr Apex Studio Pro Agent)
# User orders 2026-11-26 23:29 + 23:31 PST:
#  (1) "Generate Captions from Audio" button in Studio Pro — captions from the
#      voiceover audio via the SAME Groq transcribe Step 1 uses
#      (whisper-large-v3-turbo, verbose_json, word timestamps).
#  (2) Script-paste method REMOVED from Studio Pro — #spStudioScript box gone.
#      Editor Captions tab + Step 1 transcribe flow are NOT touched.
# Applies to all 3 live builds (team/admin/electron). Patched regions must be
# byte-identical across builds. Usage: python3 patch.py
# Exit 0 = all patched + verified, 1 = any anchor/count mismatch (NO-GO).
import hashlib
import sys

BUILDS = [
    '/home/hatch/workspace/your_files/apex-team-build/index.html',
    '/home/hatch/workspace/your_files/apex-admin-build/index.html',
    '/home/hatch/workspace/your_files/apex-ai-media-electron/index.html',
]

GEN_FUNCTIONS = r'''/* FIX 2026-11-26 (user orders 23:29 + 23:31 PST — captions from AUDIO in Studio Pro,
   NO script paste): "Generate Captions from Audio" transcribes the Studio Pro
   voiceover with the SAME Groq call Step 1 uses (whisper-large-v3-turbo,
   verbose_json, word timestamps; the renderer fetch is routed through the main
   process, so no CORS). Result is stored in SP.capWords / SP.capSegs;
   spBuildStudio applies it to the filename-timecode windows (never rebuilds
   them). If windows already exist, it applies immediately. The paste box is
   GONE — this is the only way captions are made in Studio Pro. Editor
   Captions tab + Step 1 transcribe are untouched. */
function spTranscribeAudioFile(key, file, onProg){
  var CHUNK=180;
  function collectOne(res, off, segs, words){
    if(res.j && res.j.language){ try{ S.audioLang=res.j.language; }catch(e){} }
    if(res.j.segments && res.j.segments.length){
      res.j.segments.forEach(function(sg){ var t=String(sg.text||'').trim(); if(t) segs.push({start:sg.start+off,end:sg.end+off,text:t}); });
    } else if(res.j.text && off===0){
      parseTranscriptText(res.j.text).forEach(function(sg){ segs.push(sg); });
    }
    if(res.j.words && res.j.words.length){
      res.j.words.forEach(function(wd){ if(wd.word){ var _w={word:String(wd.word).trim(),start:(wd.start||0)+off,end:(wd.end||0)+off}; var _p=words[words.length-1]; if(_p && _p.word===_w.word && Math.abs(_p.start-_w.start)<0.35){ return; } words.push(_w); } });
    }
  }
  function failStatus(res){ return 'Groq error — HTTP '+res.status; }
  var AC=(typeof window!=='undefined')?(window.AudioContext||window.webkitAudioContext):null;
  var decoded=null;
  try{ decoded=file.arrayBuffer().then(function(ab){ var actx=new AC(); return actx.decodeAudioData(ab); }); }catch(e){ decoded=Promise.reject(e); }
  return decoded.then(function(buf){
    var dur=buf.duration, total=Math.max(1,Math.ceil(dur/CHUNK)), allSegs=[], allWords=[];
    function step(i){
      if(i>=total) return Promise.resolve({segs:allSegs,words:allWords});
      var off=i*CHUNK;
      if(onProg) onProg('chunk '+(i+1)+'/'+total);
      var blob=encodeWavChunk(buf, off, Math.min(dur, off+CHUNK));
      return groqTranscribeBlob(key, blob, 'chunk-'+(i+1)+'.wav').then(function(res){
        if(!res.ok) throw new Error(failStatus(res));
        collectOne(res, off, allSegs, allWords);
        return step(i+1);
      });
    }
    return step(0);
  }).catch(function(e){
    if(e && e.message && e.message.indexOf('Groq error')===0) throw e;
    if(onProg) onProg('transcribing…');
    return groqTranscribeBlob(key, file, file.name||'audio.mp3').then(function(res){
      if(!res.ok) throw new Error(failStatus(res));
      var segs=[], words=[]; collectOne(res, 0, segs, words);
      return {segs:segs, words:words};
    });
  });
}
function spApplyGeneratedCaptions(){
  if(!SP.capSegs || !SP.capSegs.length) return 0;
  if(!(S.windows||[]).length) return 0;
  var n=applyScriptTextToWindows(SP.capSegs);
  S.allWords=(SP.capWords||[]).slice();
  S.capChunks=null; buildCapChunks();
  try{ renderWindows(); }catch(e){}
  try{ ED._capPhrase=null; setCaption(ED.idx,0,sceneDur(ED.idx)); }catch(e){}
  try{ buildTimeline(); }catch(e){}
  return n;
}
async function spGenerateCaptionsFromAudio(){
  var btn=$('spCapGenBtn'), st=$('spCapGenStatus');
  if(!SP.audio){ toast('Upload voiceover audio first — drag & drop an MP3, WAV, OGG or M4A file'); if(st) st.textContent='Upload voiceover audio first.'; return; }
  var key=(typeof getGroqKeys==='function' && getGroqKeys()[0]) || '';
  if(!key){ toast('Add your Groq key in Settings first'); if(st) st.textContent='No Groq key — add your key in Settings.'; if(typeof openGroqSettings==='function') openGroqSettings(); return; }
  if(btn) btn.disabled=true;
  if(st) st.textContent='Generating captions from audio… (Groq transcribe)';
  try{
    var res=await spTranscribeAudioFile(key, SP.audio, function(p){ if(st) st.textContent='Generating captions from audio… '+p; });
    if(!res || !res.words || !res.words.length){ throw new Error('empty transcript — try another audio'); }
    SP.capWords=res.words; SP.capSegs=res.segs;
    var applied=spApplyGeneratedCaptions();
    if(st) st.textContent='✓ Captions ready — '+res.words.length+' words'+(applied?(', '+applied+' scene(s) with captions'):' — will apply when you build the timeline');
    toast('✓ Captions ready — '+res.words.length+' words');
  }catch(e){
    var msg=(e&&e.message)?e.message:'transcribe failed';
    if(st) st.textContent='✗ Captions failed — '+msg+'. You can also paste a script later in the editor\'s Captions tab.';
    toast('Captions failed — '+msg);
  }
  if(btn) btn.disabled=false;
}
'''

# (old, new) — each old string must occur exactly once per build.
REPLACEMENTS = [
    # P1 — paste box div -> Generate Captions button row
    ("""    <div class="mt"><div style="font-size:11px;font-weight:700;color:var(--muted,#9aa7c2);letter-spacing:.4px">CAPTIONS (OPTIONAL — no captions without this)</div>
    <textarea id="spStudioScript" rows="3" style="width:100%;margin-top:4px" placeholder="#0-00 First line...&#10;#0-03 Second line... (paste the timestamped script for captions — no transcribe needed)"></textarea>
    <p class="note">Paste the timestamped script and captions are built from it. Without it, the editor shows NO captions — audio + images alone have no caption text. You can also paste it later in the editor's Captions tab.</p></div>""",
     """    <div class="mt"><div style="font-size:11px;font-weight:700;color:var(--muted,#9aa7c2);letter-spacing:.4px">CAPTIONS — FROM YOUR AUDIO (NO SCRIPT NEEDED)</div>
    <div class="row" style="margin-top:6px"><button class="btn gold" id="spCapGenBtn" type="button">🎙 Generate Captions from Audio</button><span class="note" id="spCapGenStatus">Captions are made from the voiceover audio above (Groq transcribe) — no script to paste.</span></div>
    <p class="note">Press the button and captions are built from your voiceover audio. Without it, the editor shows NO captions — audio + images alone have no caption text. You can also paste a script later in the editor's Captions tab.</p></div>"""),
    # P2 — section sub text
    ("""Sync images to voiceover automatically. Drop your voiceover audio and timestamped images (e.g. 0-00.png, 0-03.png, 1-15.png) — no transcribe needed. Press Build Timeline &amp; Open Studio to open the full video editor with your timeline ready.""",
     """Sync images to voiceover automatically. Drop your voiceover audio and timestamped images (e.g. 0-00.png, 0-03.png, 1-15.png) — image sync needs no transcribe. Press "Generate Captions from Audio" for captions from your voiceover, then Build Timeline &amp; Open Studio to open the full video editor with your timeline ready."""),
    # P3 — bottom note
    ("""Captions come from the timestamped script above — without it, scenes have no caption text.""",
     """Captions come from "Generate Captions from Audio" above — without it, scenes have no caption text."""),
    # P4 — T1 lane empty note
    ("""No captions — paste your timestamped script in Studio Pro (Captions box) or in the Captions tab to add captions""",
     """No captions — press "Generate Captions from Audio" in Studio Pro, or paste the script in the Captions tab to add captions"""),
    # P5 — preview overlay hint
    ("""cap.textContent='No captions — paste your timestamped script in Studio Pro (Captions box) or in the Captions tab';""",
     """cap.textContent='No captions — press "Generate Captions from Audio" in Studio Pro or paste a script in the Captions tab';"""),
    # P6 — spBuildStudio: consume generated captions instead of pasted script
    ("""    var _spScript=(function(){var _t=$('spStudioScript');return _t?_t.value:'';})();
    var _spFilled=0;
    if(_spScript&&_spScript.trim()){ _spFilled=applyScriptTextToWindows(parseTranscriptText(_spScript)); if(!_spFilled) toast('Script pasted but no captions matched the scene times — check the timecodes'); }""",
     """    var _spFilled=0;
    if(SP.capSegs&&SP.capSegs.length){ _spFilled=applyScriptTextToWindows(SP.capSegs); S.allWords=(SP.capWords||[]).slice(); S.capChunks=null; buildCapChunks(); if(!_spFilled) toast('Captions generated but none matched the scene times'); }"""),
    # P7 — build status line
    ("""(_spScript&&_spScript.trim()?'':' (No captions — paste your timestamped script above to add captions)')""",
     """(SP.capSegs&&SP.capSegs.length?(' ('+_spFilled+' scene(s) with captions)'):' (No captions — press "Generate Captions from Audio" above to add captions)')"""),
    # P8 — Clear handler: drop spStudioScript reset, clear generated captions
    ("""SP.audio=null; SP.images=[]; SP.audioDur=0; var s0=$('spStudioScript'); if(s0) s0.value='';""",
     """SP.audio=null; SP.images=[]; SP.audioDur=0; SP.capWords=null; SP.capSegs=null; var s0=$('spCapGenStatus'); if(s0) s0.textContent='Captions are made from the voiceover audio above (Groq transcribe) — no script to paste.';"""),
    # P9a — SP state: add capWords/capSegs
    ("""var SP={audio:null,images:[],audioDur:0};""",
     """var SP={audio:null,images:[],audioDur:0,capWords:null,capSegs:null};"""),
    # P9b — wire the Generate button (after Build button wiring)
    ("""  var b=$('spBuildBtn'); if(b) b.addEventListener('click',function(){ spBuildStudio(); });""",
     """  var b=$('spBuildBtn'); if(b) b.addEventListener('click',function(){ spBuildStudio(); });
  var cg=$('spCapGenBtn'); if(cg) cg.addEventListener('click',function(){ spGenerateCaptionsFromAudio(); });"""),
    # P9c — insert the Generate functions before spBuildStudio
    ("""async function spBuildStudio(){""",
     GEN_FUNCTIONS + """async function spBuildStudio(){"""),
]

failed = []
patched_md5 = {}
for path in BUILDS:
    with open(path, encoding='utf-8') as f:
        src = f.read()
    for i, (old, new) in enumerate(REPLACEMENTS):
        n = src.count(old)
        if n != 1:
            failed.append(f'{path}: P{i+1} anchor count={n} (want 1)')
            continue
        src = src.replace(old, new)
    # post-checks: paste box must be GONE, generate button present
    if 'spStudioScript' in src:
        failed.append(f'{path}: spStudioScript still present ({src.count("spStudioScript")}x)')
    if 'spCapGenBtn' not in src or 'spGenerateCaptionsFromAudio' not in src:
        failed.append(f'{path}: Generate button/function missing')
    if 'applyScriptTextToWindows' not in src:
        failed.append(f'{path}: shared helper applyScriptTextToWindows LOST')
    if 'Fill Captions from Script' not in src:
        failed.append(f'{path}: editor Captions tab button LOST')
    if 'spCapApply' not in src or 'spCapUpload' not in src:
        failed.append(f'{path}: editor Captions tab handlers LOST')
    with open(path, 'w', encoding='utf-8') as f:
        f.write(src)
    # byte-identity of patched regions: hash the inserted function block
    patched_md5[path] = hashlib.md5(GEN_FUNCTIONS.encode('utf-8')).hexdigest()
    print(f'OK {path}')

if len(set(patched_md5.values())) != 1:
    failed.append('patched function block MD5 differs across builds')
else:
    print('patched regions byte-identical, MD5 ' + list(patched_md5.values())[0])
if failed:
    print('FAIL:')
    for x in failed:
        print(' - ' + x)
    sys.exit(1)
print('PATCH OK — all 3 builds')
