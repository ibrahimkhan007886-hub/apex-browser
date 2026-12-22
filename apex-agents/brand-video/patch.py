# Brand-video (M10, Round 38) patch — W2 Mr Studio Pro scope ONLY.
# Applies byte-identical logic to Admin + Team index.html (G2 parity).
# Every replacement asserts its anchor occurs EXACTLY once per file; any
# mismatch aborts that file BEFORE writing (no partial patch).
# NEVER touches: buildWindows/commaSplit/splitNoPunctUnit/HOLD/extendLastWindowToAudio/
# placeImageFile/createCapCutDraft/preflight (G10), Cancel/Recent code (W1 area),
# main.js, update.json, Home Layer 4 / preset #19 (other workers).
import sys

ADMIN = '/home/hatch/workspace/your_files/apex-admin-build/index.html'
TEAM = '/home/hatch/workspace/your_files/apex-team-build/index.html'

REPS = []  # (id, old, new) — old must occur exactly once
BETWEEN = []  # (id, start_marker, end_marker, new_text) — span replaced

def rep(rid, old, new):
    REPS.append((rid, old, new))

def btw(rid, start, end, new):
    BETWEEN.append((rid, start, end, new))

# ---------- R01: 3-column Studio Pro grid ----------
rep('R01-grid',
    '''    <div style="display:grid;grid-template-columns:1fr 1fr;gap:14px">''',
    '''    <div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:14px">''')

# ---------- R02: 3rd drop zone ----------
rep('R02-zone3',
    '''        <p class="note" id="spImgStatus">Drop timestamped images (e.g. 0-03.png)</p>
      </div>
    </div>''',
    '''        <p class="note" id="spImgStatus">Drop timestamped images (e.g. 0-03.png)</p>
      </div>
      <div id="spVideoZone" style="border:2px dashed var(--gold-dim,#8a742a);border-radius:14px;padding:22px;text-align:center;cursor:pointer;background:rgba(255,210,33,.04)">
        <div style="font-size:14px;font-weight:700">🎬 3. Outside Video</div>
        <p class="note">MP4, WebM or MOV — brand a video from outside APEX</p>
        <div style="font-size:26px;line-height:1">⬇</div>
        <p style="margin:8px 0 2px"><b>Drop an outside video</b></p>
        <p class="note">or <a href="#" id="spVideoBrowse">click to browse</a></p>
        <p class="note" id="spVideoStatus">No video loaded yet — no audio or images needed</p>
      </div>
    </div>''')

# ---------- R03: section sub mentions the video option ----------
rep('R03-sub',
    '''press "Generate Captions from Audio".</p>''',
    '''press "Generate Captions from Audio". Or drop an outside video in 3. Outside Video to brand it — no audio or images needed.</p>''')

# ---------- R04: video file input ----------
rep('R04-input',
    '''    <input type="file" id="spFolderInput" webkitdirectory class="hidden">''',
    '''    <input type="file" id="spFolderInput" webkitdirectory class="hidden">
    <input type="file" id="spVideoInput" accept="video/*,.mp4,.webm,.mov,.m4v" class="hidden">''')

# ---------- R05: SP state gains video fields ----------
rep('R05-sp-state',
    '''var SP={audio:null,images:[],audioDur:0,capWords:null,capSegs:null};''',
    '''var SP={audio:null,images:[],audioDur:0,capWords:null,capSegs:null,video:null,videoDur:0,videoURL:null,videoName:''};''')

# ---------- R06: brand-video entry functions (after spMaybeAutoOpen) ----------
rep('R06-brand-fns',
    '''function spMaybeAutoOpen(){
  if(!SP.audio || !SP.images.length || SP._autoBuilt) return;
  if(SP._autoTimer) clearTimeout(SP._autoTimer);
  SP._autoTimer=setTimeout(function(){ SP._autoTimer=null; if(SP._autoBuilt) return; SP._autoBuilt=true; spBuildStudio(); },1500);
}''',
    '''function spMaybeAutoOpen(){
  if(!SP.audio || !SP.images.length || SP._autoBuilt) return;
  if(SP._autoTimer) clearTimeout(SP._autoTimer);
  SP._autoTimer=setTimeout(function(){ SP._autoTimer=null; if(SP._autoBuilt) return; SP._autoBuilt=true; spBuildStudio(); },1500);
}
/* ---- BRAND AN OUTSIDE VIDEO 2026-11-28 (M10, user 09:14 + 09:27) ----
   3rd drop zone in Studio Pro: drop any outside video (MP4/WebM/MOV) and the
   NORMAL Make Video editor opens with it — no voiceover audio, no storyboard
   images, no script/transcribe needed. The video becomes ONE project: 1 window
   = the whole video, 1 scene (kind:'video', videoOffset:0). Its own audio is
   the soundtrack (see the audio fixes in showScene/playScene/drawRenderFrame/
   renderMixedAudioWav/startRender — previously every video element was muted
   and both renders mixed voiceover+music only, so an added video exported
   SILENT). resetWorkingState() is the established clean reset (same as New
   Project) — no old audio/images/music leak into the brand project. */
function spIsVideo(f){return (f.type&&f.type.indexOf('video/')===0)||/\.(mp4|webm|mov|m4v)$/i.test(f.name||'')}
function spSetVideo(f){
  if(!f) return;
  if(!spIsVideo(f)){toast('That is not a video file — drop an MP4, WebM or MOV file');return}
  SP.video=f; SP.videoName=f.name||'';
  if(SP.videoURL)URL.revokeObjectURL(SP.videoURL);
  SP.videoURL=URL.createObjectURL(f);
  SP.videoDur=0;
  var st=$('spVideoStatus'); if(st) st.innerHTML='<b>'+esc(f.name)+'</b> · Size: '+(f.size/1048576).toFixed(2)+' MB · Duration: <b id="spViDur">…</b>';
  var v=document.createElement('video'); v.preload='metadata';
  v.onloadedmetadata=function(){SP.videoDur=v.duration||0;var d=$('spViDur');if(d)d.textContent=fmt(SP.videoDur);toast('Outside video ready — the editor opens by itself, no audio or images needed');spMaybeAutoOpenBrand();};
  v.onerror=function(){toast('Could not read that video file — try an MP4 (H.264) file');};
  v.src=SP.videoURL;
}
function spMaybeAutoOpenBrand(){
  if(!SP.video || SP.audio || SP.images.length || SP._autoBuiltBrand) return;
  if(SP._autoTimerBrand) clearTimeout(SP._autoTimerBrand);
  SP._autoTimerBrand=setTimeout(function(){ SP._autoTimerBrand=null; if(SP._autoBuiltBrand) return; SP._autoBuiltBrand=true; spBuildBrandVideo(); },1500);
}
async function spBuildBrandVideo(){
  if(SP._autoTimerBrand){ clearTimeout(SP._autoTimerBrand); SP._autoTimerBrand=null; }
  SP._autoBuiltBrand=true;
  if(!SP.video){ toast('Add an outside video first — drop an MP4, WebM or MOV file in 3. Outside Video'); return; }
  var btn=$('spBuildBtn'); if(btn) btn.disabled=true;
  var st=$('spStatus'); if(st) st.textContent='Opening your video in the editor…';
  try{
    var dur=SP.videoDur||0;
    if(!dur){ try{ dur=await new Promise(function(res){ var t=document.createElement('video'); var done=false; var fin=function(v){ if(!done){done=true;res(v);} }; var to=setTimeout(function(){fin(0)},5000); t.preload='metadata'; t.onloadedmetadata=function(){clearTimeout(to);fin(t.duration||0);}; t.onerror=function(){clearTimeout(to);fin(0);}; t.src=SP.videoURL; }); }catch(e){ dur=0; } if(dur) SP.videoDur=dur; }
    if(!dur){ toast('Could not read the video duration — try an MP4 (H.264) file'); if(btn)btn.disabled=false; if(st)st.textContent=''; SP._autoBuiltBrand=false; return; }
    resetWorkingState();
    S._selExtra=null;
    S.windows=[{start:0,end:dur,text:''}]; S.allWords=[]; S.capChunks=null;
    S.prompts=[{tc:'#0-00',text:'',full:''}];
    S.images=[{url:SP.videoURL,promptIdx:0,status:'done',kind:'video',videoOffset:0,name:SP.videoName||'outside-video.mp4'}];
    var p=newProjectObject((SP.videoName||'Brand Video').replace(/\.[^.]+$/,''));
    S.project=p; S.projects.unshift(p); S.lastProjectId=p.id; fixProj(p);
    p.brandVideo=true; p.capOn=false;
    p.aspect=(($('spAspect')||{}).value)||'16:9';
    var tr=(($('spTrans')||{}).value)||'slowfade'; p.transFx=tr; p.sceneTrans={}; p.transScope='all';
    p.transition=(tr==='cut'?'none':tr==='slowfade'?'fade':tr==='zoomin'?'zoom':'slide');
    p.atmoFx=(($('spAtmo')||{}).value)||'none'; p.sceneFx={};
    var cam=(($('spCam')||{}).value)||'dynamic';
    p.kenburns=(cam==='dynamic'?'in':cam);
    p.transRandom=(cam==='dynamic');
    if(st) st.textContent='Video ready — '+fmt(dur)+' total. Opening the editor…';
    buildTimeline(); saveProjectSnapshot();
    openEditor();
  }catch(err){ toast('Brand video failed — '+(err&&err.message?err.message:'unknown error')); }
  if(btn) btn.disabled=false;
}''')

# ---------- R07: normal build cancels a pending brand auto-open ----------
rep('R07-cancel-brand-timer',
    '''async function spBuildStudio(){
  if(SP._autoTimer){ clearTimeout(SP._autoTimer); SP._autoTimer=null; }''',
    '''async function spBuildStudio(){
  if(SP._autoTimer){ clearTimeout(SP._autoTimer); SP._autoTimer=null; }
  if(SP._autoTimerBrand){ clearTimeout(SP._autoTimerBrand); SP._autoTimerBrand=null; }''')

# ---------- R08: Build button routes video-only to the brand flow ----------
rep('R08-build-route',
    '''  var b=$('spBuildBtn'); if(b) b.addEventListener('click',function(){ spBuildStudio(); });''',
    '''  var b=$('spBuildBtn'); if(b) b.addEventListener('click',function(){ if(SP.video&&!SP.audio&&!SP.images.length){ spBuildBrandVideo(); }else{ spBuildStudio(); } });''')

# ---------- R09: Clear also clears the video ----------
rep('R09-clear-video',
    '''SP.audio=null; SP.images=[]; SP.audioDur=0; SP.capWords=null; SP.capSegs=null; SP._autoBuilt=false;''',
    '''SP.audio=null; SP.images=[]; SP.audioDur=0; SP.capWords=null; SP.capSegs=null; SP._autoBuilt=false; SP.video=null; SP.videoDur=0; if(SP.videoURL){try{URL.revokeObjectURL(SP.videoURL)}catch(e){}} SP.videoURL=null; SP.videoName=''; SP._autoBuiltBrand=false; if(SP._autoTimerBrand){ clearTimeout(SP._autoTimerBrand); SP._autoTimerBrand=null; }''')

# ---------- R10: Clear resets the video status line ----------
rep('R10-clear-status',
    '''var s2=$('spImgStatus'); if(s2)s2.textContent='Drop timestamped images (e.g. 0-03.png)';''',
    '''var s2=$('spImgStatus'); if(s2)s2.textContent='Drop timestamped images (e.g. 0-03.png)'; var s2v=$('spVideoStatus'); if(s2v)s2v.textContent='No video loaded yet — no audio or images needed';''')

# ---------- R11: wire the 3rd drop zone ----------
rep('R11-wire-zone3',
    '''  spWireDrop('spImgZone','spImgInput',function(files){ spAddImageFiles(files); });''',
    '''  spWireDrop('spImgZone','spImgInput',function(files){ spAddImageFiles(files); });
  spWireDrop('spVideoZone','spVideoInput',function(files){ if(files&&files.length) spSetVideo(files[0]); });''')

# ---------- R12: V2 track gains a lock field ----------
rep('R12-v2lock-field',
    '''tracks:{v1:{eye:true,lock:false,mute:false},a1:{eye:true,mute:false},a2:{eye:true,mute:false},t1:{eye:true,mute:false},v2:{eye:true,mute:false}},tlZoom:1, myAudio:[], extraMedia:[], musicStart:0,''',
    '''tracks:{v1:{eye:true,lock:false,mute:false},a1:{eye:true,mute:false},a2:{eye:true,mute:false},t1:{eye:true,mute:false},v2:{eye:true,mute:false,lock:false}},tlZoom:1, myAudio:[], extraMedia:[], musicStart:0,''')

# ---------- R13: showScene — brand video scenes play WITH audio, from videoOffset ----------
rep('R13-showscene-audio',
    '''  if(_hasImg&&_curIm.kind==='video'){img.style.display='none';if(_sv){_sv.style.display='block';if(_sv.src!==_curIm.url)_sv.src=_curIm.url;try{_sv.currentTime=0;}catch(e){}}}''',
    '''  if(_hasImg&&_curIm.kind==='video'){img.style.display='none';if(_sv){_sv.style.display='block';if(_sv.src!==_curIm.url)_sv.src=_curIm.url;/* BRAND-VIDEO AUDIO 2026-11-28 (M10): a brand/inserted video scene (videoOffset set) plays WITH its audio; motion-video scenes (no videoOffset) stay muted as before. */var _bvAud=(_curIm.videoOffset!=null);_sv.muted=!_bvAud||!!(S.tracks&&S.tracks.v1&&S.tracks.v1.mute);_sv.volume=1;try{_sv.currentTime=(_curIm.videoOffset||0);}catch(e){}}}''')

# ---------- R14: playScene captures the scene's audio flag + offset ----------
rep('R14-playscene-vars',
    '''  var p=ensureProject(),dur=sceneDur(ED.idx)*1000,t0=performance.now();
  showScene(ED.idx);
  var img=$('sceneImg');''',
    '''  var p=ensureProject(),dur=sceneDur(ED.idx)*1000,t0=performance.now();
  showScene(ED.idx);
  var _bvIm2=imgForPrompt(ED.idx);var _bvAud2=!!(_bvIm2&&_bvIm2.kind==='video'&&_bvIm2.videoOffset!=null);var _bvOff2=(_bvIm2&&_bvIm2.videoOffset)||0;
  var img=$('sceneImg');''')

# ---------- R15: preview play loop seeks to offset and unmutes brand scenes ----------
rep('R15-playscene-loop',
    '''    var _sv2=$('sceneVid'); if(_sv2 && _sv2.style.display!=='none'){var _want2=el/1000; if(Math.abs((_sv2.currentTime||0)-_want2)>0.3){try{_sv2.currentTime=_want2;}catch(e){}} _sv2.play().catch(function(){});}''',
    '''    var _sv2=$('sceneVid'); if(_sv2 && _sv2.style.display!=='none'){_sv2.muted=!_bvAud2||!!(S.tracks&&S.tracks.v1&&S.tracks.v1.mute);var _want2=_bvOff2+el/1000; if(Math.abs((_sv2.currentTime||0)-_want2)>0.3){try{_sv2.currentTime=_want2;}catch(e){}} _sv2.play().catch(function(){});}''')

# ---------- R16: square shape joins circle/frame/box ----------
rep('R16-shape-square',
    '''function extraShapeOf(it){var s=it&&it.shape;return (s==='circle'||s==='frame')?s:'box'}''',
    '''function extraShapeOf(it){var s=it&&it.shape;return (s==='circle'||s==='frame'||s==='square')?s:'box'}''')

# ---------- R17: square forces 1:1 like circle (no rounding) ----------
rep('R17-rect-square',
    '''  if(extraShapeOf(it)==='circle'){var s=Math.min(ow,oh);ow=s;oh=s;}''',
    '''  if(extraShapeOf(it)==='circle'||extraShapeOf(it)==='square'){var s=Math.min(ow,oh);ow=s;oh=s;}''')

# ---------- R18: per-layer volume helper ----------
rep('R18-vol-helper',
    '''function applyExtraMedia(tAbs){''',
    '''function extraVolOf(it){return (it&&(it.volume!=null?it.volume:0));}
function applyExtraMedia(tAbs){''')

# ---------- R19: overlay video seeks from srcOffset + plays with its volume ----------
rep('R19-overlay-audio',
    '''  if(it.kind==='video'){
    imEl.style.display='none';vdEl.style.display='block';vdEl.style.cssText=st;
    if(vdEl.src!==it.url)vdEl.src=it.url;
    var want=tm-it.start; if(Math.abs((vdEl.currentTime||0)-want)>0.3){try{vdEl.currentTime=want;}catch(e){}}
    if(ED.playing){vdEl.play().catch(function(){});}else{vdEl.pause();}
  }else{''',
    '''  if(it.kind==='video'){
    imEl.style.display='none';vdEl.style.display='block';vdEl.style.cssText=st;
    if(vdEl.src!==it.url)vdEl.src=it.url;
    var want=(tm-it.start)+(it.srcOffset||0); if(Math.abs((vdEl.currentTime||0)-want)>0.3){try{vdEl.currentTime=want;}catch(e){}}
    /* BRAND-VIDEO AUDIO 2026-11-28 (M10): a layer video plays with its own audio (Volume slider below; new layers default 100%, old layers without a volume stay muted as before). */
    var _evol=extraVolOf(it);vdEl.volume=Math.min(1,_evol);vdEl.muted=(_evol<=0)||!!(S.tracks&&S.tracks.v2&&S.tracks.v2.mute)||!!(S.tracks&&S.tracks.v1&&S.tracks.v1.mute);
    if(ED.playing){vdEl.play().catch(function(){});}else{vdEl.pause();}
  }else{''')

# ---------- R20: preview drag refuses a locked layer ----------
rep('R20-drag-lock',
    '''    var act=activeExtraItem(ED._tAbs||0); if(!act)return;''',
    '''    var act=activeExtraItem(ED._tAbs||0); if(!act)return;
    if(act.it.locked){toast('Layer is locked — unlock 🔒 first');return;}''')

# ---------- R21: brand defaults in Add Media ----------
rep('R21-add-brand-flag',
    '''  var td=totalDur(), base=ED._tAbs||0, added=0;''',
    '''  var td=totalDur(), base=ED._tAbs||0, added=0;
  var _bvAdd=!!(ensureProject()&&ensureProject().brandVideo);''')

# ---------- R22: new layers carry volume + srcOffset + locked; brand = full-timeline, small ----------
rep('R22-add-item-fields',
    '''    var it={id:'ex'+Date.now()+'_'+fi+'_'+Math.floor(Math.random()*1000),name:f.name,kind:kind,url:URL.createObjectURL(f),dur:0,mode:'overlay',start:Math.min(base,Math.max(0,td-1)),end:0,pos:'center',size:50,opacity:1,y:50,natW:1280,natH:720,role:isReaction?'reaction':'extra',shape:isReaction?'circle':'box',x:null,scenePos:{}};''',
    '''    var it={id:'ex'+Date.now()+'_'+fi+'_'+Math.floor(Math.random()*1000),name:f.name,kind:kind,url:URL.createObjectURL(f),dur:0,mode:'overlay',start:(_bvAdd?0:Math.min(base,Math.max(0,td-1))),end:0,pos:'center',size:(_bvAdd&&kind==='video'?30:50),opacity:1,y:50,natW:1280,natH:720,role:isReaction?'reaction':'extra',shape:isReaction?'circle':'box',x:null,scenePos:{},volume:(kind==='video'?1:0),srcOffset:0,locked:false};''')

# ---------- R23: inserted clips play with audio (videoOffset:0) ----------
rep('R23-insert-offset',
    '''  S.images.splice(atScene,0,{url:it.url,promptIdx:atScene,status:'done',kind:'video'});''',
    '''  S.images.splice(atScene,0,{url:it.url,promptIdx:atScene,status:'done',kind:'video',videoOffset:0});''')

# ---------- R24: splitExtraClip — cut a layer at the playhead ----------
rep('R24-split-fn',
    '''function extraMediaListHtml(){''',
    '''/* ---- BRAND-VIDEO 2026-11-28 (M10): split a LAYER at the playhead ----
   The layer item {start,end} becomes TWO items — [start,t] and [t,end] — same
   url/kind/shape/size/pos. The second half carries srcOffset so its video
   continues from the right source time instead of restarting at 0. Both halves
   share one object URL, so delete must NOT revoke it while the other half
   still uses it (see the data-extra-del handler). Undo works: edSnapState
   snapshots S.extraMedia (JSON), so one Undo restores the single item. */
function splitExtraClip(i,t){
  var it=extraMediaList()[i]; if(!it){toast('Select a layer first');return false;}
  if(it.locked){toast('Layer is locked — unlock 🔒 first');return false;}
  if(it.mode!=='overlay'){toast('Split works on overlay layers — this one is an insert clip');return false;}
  var tt=(t!=null?t:(ED._tAbs||0));
  if(tt<=it.start+0.3||tt>=it.end-0.3){toast('Move the playhead into the middle of the layer to split it');return false;}
  edPush();
  var second=JSON.parse(JSON.stringify(it));
  second.id='ex'+Date.now()+'_'+Math.floor(Math.random()*1000);
  second.start=tt; second.srcOffset=(it.srcOffset||0)+(tt-it.start);
  it.end=tt;
  S.extraMedia.splice(i+1,0,second);
  S._selExtra=i+1;
  syncExtraMedia();
  try{buildMultiTrack()}catch(e){}
  if(openPanel==='media')refreshPanel('media');
  applyExtraMedia(ED._tAbs);
  toast('✂ Layer split at '+fmt(tt)+' — two parts, same video continues');
  return true;
}
function extraMediaListHtml(){''')

# ---------- R25: row gains Lock + Split buttons, locked state in the caption ----------
rep('R25-row-lock-split',
    '''    '<button class="btn small" data-extra-mode="'+i+'" title="Switch Overlay / Insert">'+(it.mode==='insert'?'Insert':'Overlay')+'</button>'+\n    '<button class="btn small" data-extra-del="'+i+'" title="Remove">✕</button></div>'+\n''',
    '''    '<button class="btn small" data-extra-mode="'+i+'" title="Switch Overlay / Insert">'+(it.mode==='insert'?'Insert':'Overlay')+'</button>'+\n    '<button class="btn small'+(it.locked?' gold':'')+'" data-extra-lock="'+i+'" title="Lock/unlock this layer">'+(it.locked?'🔒 Locked':'🔓 Lock')+'</button>'+\n    '<button class="btn small" data-extra-split="'+i+'" title="Split this layer at the playhead">✂ Split</button>'+\n    '<button class="btn small" data-extra-del="'+i+'" title="Remove">✕</button></div>'+\n''')
rep('R25b-row-locked-tag',
    '''+' · '+fmt(it.start)+'–'+fmt(it.end)+' · '+(it.pos||'center')+' · '+(it.shape||'box')+'</small></span>'+\n''',
    '''+' · '+fmt(it.start)+'–'+fmt(it.end)+' · '+(it.pos||'center')+' · '+(it.shape||'box')+(it.locked?' · 🔒 Locked':'')+'</small></span>'+\n''')

# ---------- R26: corner presets row ----------
rep('R26-corner-row',
    ''''<button class="btn small'+(it.pos==='right'?' gold':'')+'" data-extra-pos="'+i+'|right">Right ▶</button></div>'+''',
    ''''<button class="btn small'+(it.pos==='right'?' gold':'')+'" data-extra-pos="'+i+'|right">Right ▶</button></div>'+'<div style="display:flex;gap:4px;margin:2px 0 8px;align-items:center"><span class="note" style="margin:0">Corner:</span><button class="btn small" data-extra-corner="'+i+'|tl">↖ Top-left</button><button class="btn small" data-extra-corner="'+i+'|tr">↗ Top-right</button><button class="btn small" data-extra-corner="'+i+'|bl">↙ Bottom-left</button><button class="btn small" data-extra-corner="'+i+'|br">↘ Bottom-right</button></div>'+''')

# ---------- R27: 1:1 Square shape button ----------
rep('R27-square-btn',
    ''''<button class="btn small'+((it.shape||'box')==='frame'?' gold':'')+'" data-extra-shape="'+i+'|frame">▣ Frame</button></div>'+\n''',
    ''''<button class="btn small'+((it.shape||'box')==='frame'?' gold':'')+'" data-extra-shape="'+i+'|frame">▣ Frame</button><button class="btn small'+((it.shape||'box')==='square'?' gold':'')+'" data-extra-shape="'+i+'|square">1:1 Square</button></div>'+\n''')

# ---------- R28: layer audio copy + Volume slider (video layers only) ----------
rep('R28-note-audio',
    '''+(it.role==='reaction'?' Reaction video — its own audio stays muted, like the preview.':'')+'</p>'+\n''',
    '''+(it.kind==='video'?' Layer video plays with its own audio — use Volume below (0% = muted).':'')+'</p>'+\n''')
rep('R28b-vol-slider',
    '''    '<div class="lblrow"><label class="f" style="margin:0">Opacity</label><span class="val">'+Math.round((it.opacity!=null?it.opacity:1)*100)+'%</span></div><input type="range" min="0.1" max="1" step="0.05" value="'+(it.opacity!=null?it.opacity:1)+'" data-extra-op="'+i+'">'+\n    '<div class="lblrow"><label class="f" style="margin:0">Height</label>''',
    '''    '<div class="lblrow"><label class="f" style="margin:0">Opacity</label><span class="val">'+Math.round((it.opacity!=null?it.opacity:1)*100)+'%</span></div><input type="range" min="0.1" max="1" step="0.05" value="'+(it.opacity!=null?it.opacity:1)+'" data-extra-op="'+i+'">'+\n    (it.kind==='video'?'<div class="lblrow"><label class="f" style="margin:0">Volume</label><span class="val">'+Math.round(extraVolOf(it)*100)+'%</span></div><input type="range" min="0" max="150" step="5" value="'+Math.round(extraVolOf(it)*100)+'" data-extra-vol="'+i+'">':'')+\n    '<div class="lblrow"><label class="f" style="margin:0">Height</label>''')

# ---------- R29: wireSide click — lock guards + lock/split/corner handlers ----------
rep('R29a-mode-lock',
    '''var md=ev.target.closest('[data-extra-mode]');if(md){var mi=parseInt(md.getAttribute('data-extra-mode'),10);var itm=extraMediaList()[mi];if(itm){if(itm.mode==='overlay'){insertExtraClip(mi);}''',
    '''var md=ev.target.closest('[data-extra-mode]');if(md){var mi=parseInt(md.getAttribute('data-extra-mode'),10);var itm=extraMediaList()[mi];if(itm){if(itm.locked){toast('Layer is locked — unlock 🔒 first');return;}if(itm.mode==='overlay'){insertExtraClip(mi);}''')
rep('R29b-layer-lock',
    '''var ly=ev.target.closest('[data-extra-layer]');if(ly){var lp=ly.getAttribute('data-extra-layer').split('|');var li=parseInt(lp[0],10);var dir=lp[1];var ni=dir==='up'?li-1:li+1;''',
    '''var ly=ev.target.closest('[data-extra-layer]');if(ly){var lp=ly.getAttribute('data-extra-layer').split('|');var li=parseInt(lp[0],10);var dir=lp[1];var _li0=extraMediaList()[li];if(_li0&&_li0.locked){toast('Layer is locked — unlock 🔒 first');return;}var ni=dir==='up'?li-1:li+1;''')
rep('R29c-del-lock-shared',
    '''var dl=ev.target.closest('[data-extra-del]');if(dl){var di=parseInt(dl.getAttribute('data-extra-del'),10);var da=extraMediaList()[di];if(da){edPush();try{URL.revokeObjectURL(da.url)}catch(e){}S.extraMedia.splice(di,1);''',
    '''var dl=ev.target.closest('[data-extra-del]');if(dl){var di=parseInt(dl.getAttribute('data-extra-del'),10);var da=extraMediaList()[di];if(da){if(da.locked){toast('Layer is locked — unlock 🔒 first');return;}edPush();var _shared=S.extraMedia.some(function(o,j){return j!==di&&o.url===da.url;});if(!_shared){try{URL.revokeObjectURL(da.url)}catch(e){}}if(S._selExtra===di)S._selExtra=null;else if(S._selExtra!=null&&S._selExtra>di)S._selExtra--;S.extraMedia.splice(di,1);''')
rep('R29d-pos-lock',
    '''var ps=ev.target.closest('[data-extra-pos]');if(ps){var pp=ps.getAttribute('data-extra-pos').split('|');var it2=extraMediaList()[parseInt(pp[0],10)];if(it2){it2.pos=pp[1];''',
    '''var ps=ev.target.closest('[data-extra-pos]');if(ps){var pp=ps.getAttribute('data-extra-pos').split('|');var it2=extraMediaList()[parseInt(pp[0],10)];if(it2){if(it2.locked){toast('Layer is locked — unlock 🔒 first');return;}it2.pos=pp[1];''')
rep('R29e-shape-lock',
    '''var sh=ev.target.closest('[data-extra-shape]');if(sh){var sq=sh.getAttribute('data-extra-shape').split('|');var it6=extraMediaList()[parseInt(sq[0],10)];if(it6){it6.shape=sq[1];''',
    '''var sh=ev.target.closest('[data-extra-shape]');if(sh){var sq=sh.getAttribute('data-extra-shape').split('|');var it6=extraMediaList()[parseInt(sq[0],10)];if(it6){if(it6.locked){toast('Layer is locked — unlock 🔒 first');return;}it6.shape=sq[1];''')
rep('R29f-new-handlers',
    '''toast('Reaction shape: '+sq[1]+' — preview, export and CapCut note follow it');}return;}''',
    '''toast('Reaction shape: '+sq[1]+' — preview, export and CapCut note follow it');}return;}
      var lk=ev.target.closest('[data-extra-lock]');if(lk){var li2=parseInt(lk.getAttribute('data-extra-lock'),10);var itL=extraMediaList()[li2];if(itL){itL.locked=!itL.locked;syncExtraMedia();try{buildMultiTrack()}catch(e){}refreshPanel(key);toast(itL.locked?'🔒 Layer locked — it cannot move or be edited':'🔓 Layer unlocked');}return;}
      var spl=ev.target.closest('[data-extra-split]');if(spl){var si2=parseInt(spl.getAttribute('data-extra-split'),10);splitExtraClip(si2,ED._tAbs);return;}
      var cn=ev.target.closest('[data-extra-corner]');if(cn){var cp2=cn.getAttribute('data-extra-corner').split('|');var itC=extraMediaList()[parseInt(cp2[0],10)];if(itC){if(itC.locked){toast('Layer is locked — unlock 🔒 first');return;}var _cnm={tl:'top-left',tr:'top-right',bl:'bottom-left',br:'bottom-right'};var _cx=(cp2[1]==='tl'||cp2[1]==='bl')?10:90,_cy=(cp2[1]==='tl'||cp2[1]==='tr')?12:88;setExtraPosFor(itC,ED.idx,_cx,_cy);syncExtraMedia();refreshPanel(key);applyExtraMedia(ED._tAbs);toast('Layer moved to the '+_cnm[cp2[1]]+' corner');}return;}''')

# ---------- R30: wireSide input — lock guards + Volume handler ----------
rep('R30a-size-lock',
    '''var sz=ev.target.closest('[data-extra-size]');if(sz){var it3=extraMediaList()[parseInt(sz.getAttribute('data-extra-size'),10)];if(it3){it3.size=parseInt(sz.value,10);''',
    '''var sz=ev.target.closest('[data-extra-size]');if(sz){var it3=extraMediaList()[parseInt(sz.getAttribute('data-extra-size'),10)];if(it3){if(it3.locked){toast('Layer is locked — unlock 🔒 first');refreshPanel(key);return;}it3.size=parseInt(sz.value,10);''')
rep('R30b-op-lock',
    '''var op=ev.target.closest('[data-extra-op]');if(op){var it4=extraMediaList()[parseInt(op.getAttribute('data-extra-op'),10)];if(it4){it4.opacity=parseFloat(op.value);''',
    '''var op=ev.target.closest('[data-extra-op]');if(op){var it4=extraMediaList()[parseInt(op.getAttribute('data-extra-op'),10)];if(it4){if(it4.locked){toast('Layer is locked — unlock 🔒 first');refreshPanel(key);return;}it4.opacity=parseFloat(op.value);''')
rep('R30c-y-lock',
    '''var yy=ev.target.closest('[data-extra-y]');if(yy){var it5=extraMediaList()[parseInt(yy.getAttribute('data-extra-y'),10)];if(it5){it5.y=parseInt(yy.value,10);''',
    '''var yy=ev.target.closest('[data-extra-y]');if(yy){var it5=extraMediaList()[parseInt(yy.getAttribute('data-extra-y'),10)];if(it5){if(it5.locked){toast('Layer is locked — unlock 🔒 first');refreshPanel(key);return;}it5.y=parseInt(yy.value,10);''')
rep('R30d-vol-handler',
    '''}syncExtraMedia();applyExtraMedia(ED._tAbs);}return;}
    });
  }
  var vv=$('spVoiceVol');''',
    '''}syncExtraMedia();applyExtraMedia(ED._tAbs);}return;}
      var vl=ev.target.closest('[data-extra-vol]');if(vl){var itV=extraMediaList()[parseInt(vl.getAttribute('data-extra-vol'),10)];if(itV){if(itV.locked){toast('Layer is locked — unlock 🔒 first');refreshPanel(key);return;}itV.volume=parseFloat(vl.value)/100;var _lv4=vl.previousElementSibling;if(_lv4){var _vv4=_lv4.querySelector('.val');if(_vv4)_vv4.textContent=Math.round(itV.volume*100)+'%';}syncExtraMedia();applyExtraMedia(ED._tAbs);}return;}
    });
  }
  var vv=$('spVoiceVol');''')

# ---------- R31: no phantom T1 lane on brand-video projects ----------
rep('R31-t1-gate',
    '''  if(caps.length||(S.windows||[]).length) rows.push(lane('t1','💬 T1 · Captions','Text / subtitles',''',
    '''  if(caps.length||((S.windows||[]).length&&!ensureProject().brandVideo)) rows.push(lane('t1','💬 T1 · Captions','Text / subtitles',''')

# ---------- R32: V2 clips show selection + lock ----------
rep('R32-v2clips',
    '''  var v2clips=extraMediaList().map(function(it,i){return '<div class="mt-clip" draggable="true" data-extra="'+i+'" style="left:'+mtPct(it.start)+'%;width:'+Math.max(1.2,mtPct((it.end-it.start)||1))+'%;background:#7c3aed" title="'+esc(it.name)+' — '+fmt(it.start)+'–'+fmt(it.end)+' ('+it.mode+')">🎞 '+esc(it.name)+'</div>';}).join('');''',
    '''  var v2clips=extraMediaList().map(function(it,i){return '<div class="mt-clip" draggable="true" data-extra="'+i+'" style="left:'+mtPct(it.start)+'%;width:'+Math.max(1.2,mtPct((it.end-it.start)||1))+'%;background:#7c3aed'+(S._selExtra===i?';outline:2px solid #FFD21F;outline-offset:-2px':'')+'" title="'+esc(it.name)+' — '+fmt(it.start)+'–'+fmt(it.end)+' ('+it.mode+')'+(it.locked?' · 🔒 locked':'')+'">'+(it.locked?'🔒 ':'')+'🎞 '+esc(it.name)+'</div>';}).join('');''')

# ---------- R33: V2 lane gains a lock toggle ----------
rep('R33-v2lock-btn',
    '''ticBtn('v2mute','🔊',!S.tracks.v2.mute,'Extra clip audio on/off'),v2clips));''',
    '''ticBtn('v2mute','🔊',!S.tracks.v2.mute,'Extra clip audio on/off')+ticBtn('v2lock','🔒',!S.tracks.v2.lock,'Lock/unlock extra media track'),v2clips));''')

# ---------- R34: V1 mute also mutes the scene video + re-syncs the overlay ----------
rep('R34-v1mute-scenevid',
    '''else if(key==='v1mute'){_tr.v1.mute=!_tr.v1.mute;var _a=$('mainAudio');if(_a)_a.volume=_tr.v1.mute?0:(ensureProject().voiceVol!=null?ensureProject().voiceVol:1);var _m=document.getElementById('musicAudio');if(_m)_m.volume=_tr.v1.mute?0:(ensureProject().musicVol!=null?ensureProject().musicVol:0.25);}''',
    '''else if(key==='v1mute'){_tr.v1.mute=!_tr.v1.mute;var _a=$('mainAudio');if(_a)_a.volume=_tr.v1.mute?0:(ensureProject().voiceVol!=null?ensureProject().voiceVol:1);var _m=document.getElementById('musicAudio');if(_m)_m.volume=_tr.v1.mute?0:(ensureProject().musicVol!=null?ensureProject().musicVol:0.25);var _svm=$('sceneVid');if(_svm)_svm.muted=!!_tr.v1.mute;applyExtraMedia(ED._tAbs);}''')

# ---------- R35: V2 mute re-syncs via applyExtraMedia; V2 lock toggle ----------
rep('R35-v2mute-v2lock',
    '''else if(key==='v2mute'){_tr.v2.mute=!_tr.v2.mute;var _ovv=$('extraOverlayVid');if(_ovv)_ovv.muted=_tr.v2.mute;}''',
    '''else if(key==='v2mute'){_tr.v2.mute=!_tr.v2.mute;applyExtraMedia(ED._tAbs);}
        else if(key==='v2lock'){_tr.v2.lock=!_tr.v2.lock;}''')

# ---------- R36: V2 click selects the layer (Split then targets it); locked V2 refuses ----------
rep('R36-v2click-select',
    '''      var ex=ev.target.closest('[data-extra]');
      if(ex){var itx=extraMediaList()[parseInt(ex.getAttribute('data-extra'),10)];if(itx){mtSeek(itx.start);if(openPanel!=='media'){var _rb=document.querySelector('#edRail button[data-panel="media"]');if(_rb)_rb.click();}else{refreshPanel('media');}}return;}''',
    '''      var ex=ev.target.closest('[data-extra]');
      if(ex){var _exi=parseInt(ex.getAttribute('data-extra'),10);var itx=extraMediaList()[_exi];if(itx){S._selExtra=_exi;if(S.tracks&&S.tracks.v2&&S.tracks.v2.lock){toast('V2 track is locked — unlock 🔒 first');buildMultiTrack();return;}mtSeek(itx.start);if(openPanel!=='media'){var _rb=document.querySelector('#edRail button[data-panel="media"]');if(_rb)_rb.click();}else{refreshPanel('media');}buildMultiTrack();}return;}''')

# ---------- R37: V1 click deselects any layer ----------
rep('R37-scene-click-deselect',
    '''      if(sc){if(S.tracks.v1.lock){toast('V1 track is locked — unlock 🔒 first');return;}showScene(parseInt(sc.getAttribute('data-scene'),10));return;}''',
    '''      if(sc){if(S.tracks.v1.lock){toast('V1 track is locked — unlock 🔒 first');return;}S._selExtra=null;showScene(parseInt(sc.getAttribute('data-scene'),10));return;}''')

# ---------- R38: V2 dragstart refuses locked layers / locked V2 ----------
rep('R38-dragstart-lock',
    '''    L.addEventListener('dragstart',function(ev){var it=ev.target.closest('[data-extra]');if(!it)return;ev.dataTransfer.setData('text/apex-extra',it.getAttribute('data-extra'));ev.dataTransfer.setData('text/plain',it.getAttribute('data-extra'));ev.dataTransfer.effectAllowed='copyMove';});''',
    '''    L.addEventListener('dragstart',function(ev){var it=ev.target.closest('[data-extra]');if(!it)return;var _di=parseInt(it.getAttribute('data-extra'),10);var _dit=extraMediaList()[_di];if((_dit&&_dit.locked)||(S.tracks&&S.tracks.v2&&S.tracks.v2.lock)){ev.preventDefault();toast('Layer is locked — unlock 🔒 first');return;}ev.dataTransfer.setData('text/apex-extra',it.getAttribute('data-extra'));ev.dataTransfer.setData('text/plain',it.getAttribute('data-extra'));ev.dataTransfer.effectAllowed='copyMove';});''')

# ---------- R39: V2 drop refuses locked layers + snaps to the gap ----------
rep('R39-drop-snap',
    '''      if(laneId==='v2'){var exi=ev.dataTransfer.getData('text/apex-extra');if(exi===''||exi==null)return;var itx=extraMediaList()[parseInt(exi,10)];if(!itx)return;var _dd=(itx.end-itx.start)||5;edPush();itx.start=Math.max(0,Math.min(totalDur()-0.5,t));itx.end=itx.start+_dd;syncExtraMedia();buildMultiTrack();applyExtraMedia(ED._tAbs);return;}''',
    '''      if(laneId==='v2'){var exi=ev.dataTransfer.getData('text/apex-extra');if(exi===''||exi==null)return;var itx=extraMediaList()[parseInt(exi,10)];if(!itx)return;if(itx.locked||(S.tracks&&S.tracks.v2&&S.tracks.v2.lock)){toast('Layer is locked — unlock 🔒 first');return;}var _dd=(itx.end-itx.start)||5;/* BRAND-VIDEO 2026-11-28 (M10): snap to the previous part's end (or 0) within 0.5s, so a deleted middle part's gap closes in one drag. */var _pe=0;extraMediaList().forEach(function(o){if(o!==itx&&(o.end||0)<=t+0.5)_pe=Math.max(_pe,o.end||0);});if(Math.abs(t-_pe)<0.5)t=_pe;edPush();itx.start=Math.max(0,Math.min(totalDur()-0.5,t));itx.end=itx.start+_dd;syncExtraMedia();buildMultiTrack();applyExtraMedia(ED._tAbs);return;}''')

# ---------- R40: tlSplit — layer-first, absolute-time mapping, videoOffset on halves ----------
rep('R40a-split-layer-first',
    '''  $('tlSplit').addEventListener('click',function(){
    if(!(S.windows||[]).length){toast('Make images first');return;}''',
    '''  $('tlSplit').addEventListener('click',function(){
    if(S._selExtra!=null){var _lx=extraMediaList()[S._selExtra];if(_lx){splitExtraClip(S._selExtra,ED._tAbs);return;}S._selExtra=null;}
    if(!(S.windows||[]).length){toast('Make images first');return;}''')
rep('R40b-split-abs-offset',
    '''    var tt=(ED._tAbs!=null?ED._tAbs:(w.start+(w.end-w.start)/2));
    if(tt<=w.start+0.3||tt>=w.end-0.3){toast('Play the preview (or seek) into the middle of Scene '+(i+1)+' — Split cuts at the playhead');return;}
    edPush();
    var w2={start:tt,end:w.end,text:w.text};w.end=tt;S.windows.splice(i+1,0,w2);
    var si=S.images.indexOf(_cur);S.images.splice(si+1,0,{url:_cur.url,promptIdx:i+1,status:'done',kind:_cur.kind});''',
    '''    var tt=(ED._tAbs!=null?ED._tAbs:(w.start+(w.end-w.start)/2));
    /* BRAND-VIDEO 2026-11-28 (M10): ED._tAbs is CUMULATIVE timeline time, but window start/end are ABSOLUTE source times — after a middle part is deleted the two differ, so map the playhead to absolute source time for the cut. Contiguous windows: identical, no behaviour change. */
    var _cum=0;for(var _ci=0;_ci<i;_ci++)_cum+=sceneDur(_ci);
    var _abs=w.start+Math.max(0,Math.min((w.end-w.start),(tt-_cum)));
    if(_abs<=w.start+0.3||_abs>=w.end-0.3){toast('Play the preview (or seek) into the middle of Scene '+(i+1)+' — Split cuts at the playhead');return;}
    edPush();
    var w2={start:_abs,end:w.end,text:w.text};w.end=_abs;S.windows.splice(i+1,0,w2);
    var si=S.images.indexOf(_cur);var _dup={url:_cur.url,promptIdx:i+1,status:'done',kind:_cur.kind};if(_cur.videoOffset!=null)_dup.videoOffset=_cur.videoOffset+(_abs-w.start);S.images.splice(si+1,0,_dup);''')

# ---------- R41: render seeks the base video from its source offset ----------
rep('R41-render-seek',
    '''  if(im&&im.tagName==='VIDEO'){try{if(Math.abs((im.currentTime||0)-within)>0.3)im.currentTime=within;}catch(e){}}''',
    '''  if(im&&im.tagName==='VIDEO'){var _voff=(imgs[idx]&&imgs[idx].videoOffset)||0;try{if(Math.abs((im.currentTime||0)-(_voff+within))>0.3)im.currentTime=_voff+within;}catch(e){}}''')

# ---------- R42: render seeks overlay video from its srcOffset ----------
rep('R42-overlay-seek',
    '''if(_v){try{if(Math.abs((_v.currentTime||0)-(el-_it.start))>0.3)_v.currentTime=el-_it.start;}catch(e){}try{ctx.drawImage(_v,_ox,_oy,_ow,_oh);}catch(e){}}''',
    '''if(_v){var _wantO=(el-_it.start)+(_it.srcOffset||0);try{if(Math.abs((_v.currentTime||0)-_wantO)>0.3)_v.currentTime=_wantO;}catch(e){}try{ctx.drawImage(_v,_ox,_oy,_ow,_oh);}catch(e){}}''')

# ---------- R43: export snapshot keeps videoOffset ----------
rep('R43-snap-offset',
    '''return _im?{url:_im.url,promptIdx:i,kind:_im.kind||'image',status:_im.status}:{url:null,promptIdx:i,kind:'image',status:'pending'}}),''',
    '''return _im?{url:_im.url,promptIdx:i,kind:_im.kind||'image',status:_im.status,videoOffset:_im.videoOffset||0}:{url:null,promptIdx:i,kind:'image',status:'pending',videoOffset:0}}),''')

# ---------- R44: export snapshot keeps V1/V2 mute ----------
rep('R44-snap-mutes',
    '''    a1Mute:!!(S.tracks&&S.tracks.a1&&S.tracks.a1.mute),
    a2Mute:!!(S.tracks&&S.tracks.a2&&S.tracks.a2.mute),''',
    '''    a1Mute:!!(S.tracks&&S.tracks.a1&&S.tracks.a1.mute),
    a2Mute:!!(S.tracks&&S.tracks.a2&&S.tracks.a2.mute),
    v1Mute:!!(S.tracks&&S.tracks.v1&&S.tracks.v1.mute),
    v2Mute:!!(S.tracks&&S.tracks.v2&&S.tracks.v2.mute),''')

# ---------- R46: Fast Render surfaces a decode warning ----------
rep('R46-mix-warn-toast',
    '''    try{ audioBlob=await renderMixedAudioWav(project, total, snapF); }catch(e){ audioBlob=null; }''',
    '''    try{ audioBlob=await renderMixedAudioWav(project, total, snapF); }catch(e){ audioBlob=null; }
    if(S._lastMixAudioWarn){ toast(S._lastMixAudioWarn); S._lastMixAudioWarn=''; }''')

# ---------- R48: render fail releases base/layer audio elements ----------
rep('R48-fail-cleanup',
    '''    try{if(S._renderAudio){S._renderAudio.pause();S._renderAudio=null}}catch(e){}''',
    '''    try{if(S._renderAudio){S._renderAudio.pause();S._renderAudio=null}}catch(e){}
    try{(S._renderBaseAu||[]).forEach(function(b){b.el.pause();});(S._renderLayerAu||[]).forEach(function(l){l.el.pause();});S._renderBaseAu=[];S._renderLayerAu=[];}catch(e){}''')

# ---------- R49: render done releases base/layer audio elements ----------
rep('R49-done-cleanup',
    '''    if(S._renderAudio){S._renderAudio.pause();S._renderAudio=null}if(S._renderMusicT){clearTimeout(S._renderMusicT);S._renderMusicT=null}if(S._renderMusic){S._renderMusic.pause();S._renderMusic=null}''',
    '''    if(S._renderAudio){S._renderAudio.pause();S._renderAudio=null}if(S._renderMusicT){clearTimeout(S._renderMusicT);S._renderMusicT=null}if(S._renderMusic){S._renderMusic.pause();S._renderMusic=null}try{(S._renderBaseAu||[]).forEach(function(b){b.el.pause();});(S._renderLayerAu||[]).forEach(function(l){l.el.pause();});S._renderBaseAu=[];S._renderLayerAu=[];}catch(e){}''')

# ---------- R50: draw loop syncs render audio elements ----------
rep('R50-draw-sync',
    '''    try{ drawRenderFrame(ctx, project, imgs, preImgs, el, W, H, capCache, rc); }
    catch(_derr){ try{rec.stop()}catch(e){} _srFail(_derr); return; }''',
    '''    try{ drawRenderFrame(ctx, project, imgs, preImgs, el, W, H, capCache, rc); }
    catch(_derr){ try{rec.stop()}catch(e){} _srFail(_derr); return; }
    try{_syncRenderVideoAudio(el);}catch(e){}''')

# ---------- R51: the render-audio sync helper ----------
rep('R51-sync-fn',
    '''  rec.start(250);''',
    '''  /* BRAND-VIDEO AUDIO 2026-11-28 (M10): keep the base-scene + layer video audio
     elements in sync with the render clock — the current scene's element plays
     from its source offset, all others stay paused. */
  function _syncRenderVideoAudio(el){
    var acc=0,idx=0;for(var i=0;i<(S.windows||[]).length;i++){var d=sceneDur(i);if(el<acc+d){idx=i;break}acc+=d;idx=i}
    var within=el-acc;
    (S._renderBaseAu||[]).forEach(function(b){
      var on=(b.sc.idx===idx);
      if(on){var want=b.sc.offset+within;if(Math.abs((b.el.currentTime||0)-want)>0.5){try{b.el.currentTime=want;}catch(e){}}if(b.el.paused){b.el.play().catch(function(){});}}
      else if(!b.el.paused){b.el.pause();}
    });
    var actL=null;if(S.tracks&&S.tracks.v2&&S.tracks.v2.eye){for(var _li=0;_li<_bvLayers.length;_li++){var _lc=_bvLayers[_li];if(el>=_lc.start&&el<_lc.end){actL=_lc;break;}}}
    (S._renderLayerAu||[]).forEach(function(l){
      var on2=(actL===l.it);
      if(on2){var want2=(el-l.it.start)+(l.it.srcOffset||0);if(Math.abs((l.el.currentTime||0)-want2)>0.5){try{l.el.currentTime=want2;}catch(e){}}if(l.el.paused){l.el.play().catch(function(){});}}
      else if(!l.el.paused){l.el.pause();}
    });
  }
  rec.start(250);''')

# ---------- R52: Add Media copy says the audio comes along ----------
rep('R52-addmedia-copy',
    '''Extra image / video — overlay or insert clip</small>''',
    '''Extra image / video — overlay or insert clip, with its audio</small>''')

# ---------- R53: CapCut reaction meta carries srcOffset + volume (main.js ignores unknown fields today) ----------
rep('R53-reaction-meta',
    '''scenePos:x.scenePos||{},startScene:_sc}})''',
    '''scenePos:x.scenePos||{},startScene:_sc,srcOffset:x.srcOffset||0,volume:(x.volume!=null?x.volume:0)}})''')

# ---------- R45: renderMixedAudioWav mixes base + layer video audio (Fast Render) ----------
btw('R45-mix-audio',
    '''async function renderMixedAudioWav(project, total, snap){''',
    '''async function sendBlobChunked(api, openArgs, blob){''',
    '''async function renderMixedAudioWav(project, total, snap){
  var _au2=snap?snap.audioURL:S.audioURL, _mu2=snap?snap.musicURL:S.musicURL, _ms2=snap?snap.musicStart:(S.musicStart||0);
  var _a1m2=snap?snap.a1Mute:(S.tracks&&S.tracks.a1&&S.tracks.a1.mute), _a2m2=snap?snap.a2Mute:(S.tracks&&S.tracks.a2&&S.tracks.a2.mute);
  var _v1m2=snap?snap.v1Mute:(S.tracks&&S.tracks.v1&&S.tracks.v1.mute), _v2m2=snap?snap.v2Mute:(S.tracks&&S.tracks.v2&&S.tracks.v2.mute);
  /* BRAND-VIDEO AUDIO 2026-11-28 (M10): base scene videos + layer videos carry
     their own audio into the Fast Render mix. Previously this function returned
     null whenever there was no voiceover/music, so the mux got no audio at all
     and any added video exported SILENT (user-hit bug). Each scene is mixed as
     one slice: BufferSource.start(timelineStart, videoOffset, sceneDuration),
     so a deleted middle part leaves a real gap — the audio follows the cut. */
  S._lastMixAudioWarn='';
  var _mxImgs=(snap&&snap.imgs)||sceneList();
  var _mxWins=(snap&&snap.windows)||S.windows||[];
  var _mxBase=[];{var _acc=0;for(var _mi=0;_mi<_mxImgs.length;_mi++){var _mim=_mxImgs[_mi];var _w=_mxWins[_mi];var _md=_w?Math.max(0.1,(_w.end||0)-(_w.start||0)):5;if(_mim&&_mim.kind==='video'&&_mim.url)_mxBase.push({url:_mim.url,offset:(_mim.videoOffset||0),start:_acc,dur:_md});_acc+=_md;}}
  var _mxLayers=((snap&&snap.extraMedia)||S.extraMedia||[]).filter(function(x){return x&&x.kind==='video'&&x.mode==='overlay';});
  if(!_au2 && !_mu2 && !_mxBase.length && !_mxLayers.length) return null;
  var actx=new (window.AudioContext||window.webkitAudioContext)();
  async function dec(url){ var ab=await (await fetch(url)).arrayBuffer(); return await actx.decodeAudioData(ab); }
  var _decCache={};
  async function decCached(url){ if(_decCache[url]) return _decCache[url]; var b=await dec(url); _decCache[url]=b; return b; }
  var sr=44100, len=Math.max(1,Math.ceil(total*sr));
  var off=new OfflineAudioContext(2, len, sr);
  if(_au2 && !_a1m2){
    try{ var buf=await dec(_au2); var vs=off.createBufferSource(); vs.buffer=buf; var vg=off.createGain(); vg.gain.value=(project.voiceVol!=null?project.voiceVol:1); vs.connect(vg); vg.connect(off.destination); vs.start(0); }catch(e){}
  }
  if(_mu2 && !_a2m2){
    try{ var mbuf=await dec(_mu2); var ms=off.createBufferSource(); ms.buffer=mbuf; ms.loop=true; var mg=off.createGain(); mg.gain.value=(project.musicVol!=null?project.musicVol:0.25); ms.connect(mg); mg.connect(off.destination); ms.start(_ms2||0); }catch(e){}
  }
  if(_mxBase.length && !_v1m2){
    for(var _bi2=0;_bi2<_mxBase.length;_bi2++){ var _bs=_mxBase[_bi2];
      try{ var _bb=await decCached(_bs.url); if(_bs.offset>=_bb.duration){ S._lastMixAudioWarn='Base video audio starts past the end of its file — that scene may be silent in the export'; continue; } var _bvs=off.createBufferSource(); _bvs.buffer=_bb; var _bvg=off.createGain(); _bvg.gain.value=1; _bvs.connect(_bvg); _bvg.connect(off.destination); _bvs.start(_bs.start, _bs.offset, Math.max(0.05,_bs.dur)); }
      catch(e){ S._lastMixAudioWarn='Base video audio could not be decoded — the exported video may be silent in places'; }
    }
  }
  if(_mxLayers.length && !_v2m2){
    for(var _li2=0;_li2<_mxLayers.length;_li2++){ var _ly=_mxLayers[_li2]; var _lv=(_ly.volume!=null?_ly.volume:0); if(!(_lv>0)) continue;
      try{ var _lb=await decCached(_ly.url); var _lo=_ly.srcOffset||0; if(_lo>=_lb.duration) continue; var _ls=off.createBufferSource(); _ls.buffer=_lb; var _lg=off.createGain(); _lg.gain.value=_lv; _ls.connect(_lg); _lg.connect(off.destination); _ls.start(_ly.start, _lo, Math.max(0.05,(_ly.end-_ly.start))); }
      catch(e){ S._lastMixAudioWarn='A layer video audio could not be decoded — that layer may be silent in the export'; }
    }
  }
  var rendered=await off.startRendering();
  try{ actx.close(); }catch(e){}
  return encodeWavFromRendered(rendered);
}
''')

# ---------- R47: startRender mixes base + layer video audio live (normal render) ----------
btw('R47-normal-render-audio',
    '''  var stream=canvas.captureStream(fps);
  /* audio track (uploaded audio) mixed in */''',
    '''  var wantMp4=(project.exportFmt||'webm')==='mp4';''',
    '''  var stream=canvas.captureStream(fps);
  /* audio track (uploaded audio) mixed in */
  var actx=null;
  /* BRAND-VIDEO AUDIO 2026-11-28 (M10): base scene videos + layer videos carry
     their own audio into the normal render. Previously this block ran ONLY when
     a voiceover existed (if(_au)), and even then only voiceover+music were
     connected — so any added video exported SILENT (user-hit bug). One element
     per video scene / layer video, played + paused by _syncRenderVideoAudio in
     the draw loop; muted=false is REQUIRED (a muted element captures silence
     through createMediaElementSource), the GainNode carries the mute/volume. */
  var _bvImgs=(snap&&snap.imgs)||sceneList();
  var _bvLayers=((snap&&snap.extraMedia)||S.extraMedia||[]).filter(function(x){return x&&x.kind==='video'&&x.mode==='overlay';});
  var _bvV1m=snap?snap.v1Mute:(S.tracks&&S.tracks.v1&&S.tracks.v1.mute);
  var _bvV2m=snap?snap.v2Mute:(S.tracks&&S.tracks.v2&&S.tracks.v2.mute);
  var _bvBaseScenes=[];{var _acc0=0;for(var _bi=0;_bi<_bvImgs.length;_bi++){var _bim=_bvImgs[_bi];var _bd=sceneDur(_bi);if(_bim&&_bim.kind==='video'&&_bim.url)_bvBaseScenes.push({url:_bim.url,offset:(_bim.videoOffset||0),idx:_bi});_acc0+=_bd;}}
  S._renderBaseAu=[]; S._renderLayerAu=[];
  if(_au||_mu||_bvBaseScenes.length||_bvLayers.length){
    try{
      actx=new (window.AudioContext||window.webkitAudioContext)();
      var dest=actx.createMediaStreamDestination();
      if(_au){
        var ael=document.createElement('audio');ael.src=_au;ael.crossOrigin='anonymous';
        var src=actx.createMediaElementSource(ael);
        var vg=actx.createGain();vg.gain.value=(_a1m?0:(project.voiceVol!=null?project.voiceVol:1));
        src.connect(vg);vg.connect(dest);dest.stream.getAudioTracks().forEach(function(t){stream.addTrack(t)});
        S._renderAudio=ael;
        if(_mu){var mel=document.createElement('audio');mel.src=_mu;mel.crossOrigin='anonymous';mel.loop=true;var msrc=actx.createMediaElementSource(mel);var mg=actx.createGain();mg.gain.value=(_a2m?0:(project.musicVol!=null?project.musicVol:0.25));msrc.connect(mg);mg.connect(dest);S._renderMusic=mel;}
      }else{
        dest.stream.getAudioTracks().forEach(function(t){stream.addTrack(t)});
      }
      _bvBaseScenes.forEach(function(bs){try{var vel=document.createElement('video');vel.src=bs.url;vel.crossOrigin='anonymous';vel.muted=false;vel.volume=1;vel.preload='auto';vel.loop=false;var vsrc=actx.createMediaElementSource(vel);var vgain=actx.createGain();vgain.gain.value=_bvV1m?0:1;vsrc.connect(vgain);vgain.connect(dest);S._renderBaseAu.push({el:vel,sc:bs});}catch(e){}});
      _bvLayers.forEach(function(ly){try{var lel=document.createElement('video');lel.src=ly.url;lel.crossOrigin='anonymous';lel.muted=false;lel.volume=1;lel.preload='auto';lel.loop=true;var lsrc=actx.createMediaElementSource(lel);var lgain=actx.createGain();lgain.gain.value=_bvV2m?0:(ly.volume!=null?ly.volume:0);lsrc.connect(lgain);lgain.connect(dest);S._renderLayerAu.push({el:lel,it:ly});}catch(e){}});
    }catch(e){S._renderAudio=null;S._renderBaseAu=[];S._renderLayerAu=[];}
  }
''')

# ---------- apply ----------
def apply(path):
    with open(path, 'r', encoding='utf-8') as f:
        src = f.read()
    orig = src
    for rid, old, new in REPS:
        n = src.count(old)
        if n != 1:
            print('ABORT %s: %s anchor count=%d (want 1)' % (path, rid, n))
            return False
        src = src.replace(old, new, 1)
    for rid, start, end, new in BETWEEN:
        i = src.find(start)
        j = src.find(end, i + len(start)) if i >= 0 else -1
        if i < 0 or j < 0 or src.count(start) != 1 or src.count(end) != 1:
            print('ABORT %s: %s between-markers start=%d end=%d' % (path, rid, i, j))
            return False
        src = src[:i] + new + src[j:]
    if src == orig:
        print('ABORT %s: no change' % path)
        return False
    with open(path, 'w', encoding='utf-8') as f:
        f.write(src)
    print('OK %s: %d reps + %d between-blocks applied (%d -> %d bytes)'
          % (path, len(REPS), len(BETWEEN), len(orig), len(src)))
    return True

if __name__ == '__main__':
    ok = True
    for p in (ADMIN, TEAM):
        if not apply(p):
            ok = False
    sys.exit(0 if ok else 1)
