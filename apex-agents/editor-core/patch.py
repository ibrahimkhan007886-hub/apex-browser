#!/usr/bin/env python3
"""Round 40 worker (clip ops + speed/pitch/flip/split + timeline smoothness).
Applies identical patches to apex-freeze-20261126-r40/{admin,team}/index.html.
Every edit is an exact-anchor replacement (count must be exactly 1 in each
file) — a sibling worker's concurrent edit makes the script FAIL LOUDLY
instead of corrupting the file. index.html ONLY; main.js untouched.
Usage: python3 /tmp/r40-patch.py [--check]   (--check = dry run, no writes)
"""
import sys

F = '/home/hatch/workspace/apex-freeze-20261126-r40/{}/index.html'
CHECK = '--check' in sys.argv

HELPERS = '''
/* ---- R40 CLIP OPERATIONS (Round 40, user items No.4/No.5/No.6) ----
   Clip settings live ON the window object ({start,end,text,speed,pitch,flip,srcDur})
   so they ride along with undo snapshots (edSnapState JSONs S.windows), the render
   snapshot (makeExportSnapshot) and CapCut file times. Speed changes the clip
   LENGTH on the timeline (later clips ripple earlier/later); the picture and the
   clip's own audio advance at the EFFECTIVE rate = speed * 2^(pitch/12) (pitch
   follows speed; the pitch slider adds a resampling shift, picture and audio stay
   in sync). A still-image scene has no motion of its own, so speed only changes
   how long the image holds. */
function clipSpeedOfWin(w){var v=w?+w.speed:NaN;return (isFinite(v)&&v>0)?Math.max(0.25,Math.min(4,v)):1;} /* R40-EC1 */
function clipPitchOfWin(w){var v=w?+w.pitch:NaN;return isFinite(v)?Math.max(-12,Math.min(12,Math.round(v))):0;} /* R40-EC1 */
function clipFlipOfWin(w){return !!(w&&w.flip);} /* R40-EC1 */
function clipEffRateOfWin(w){return clipSpeedOfWin(w)*Math.pow(2,clipPitchOfWin(w)/12);} /* R40-EC1 */
function clipSpeedOf(i){return clipSpeedOfWin((rqWindows()||[])[i]);} /* R40-EC1: render-aware — S._rq snapshot windows during a render, live windows otherwise */
function clipPitchOf(i){return clipPitchOfWin((rqWindows()||[])[i]);} /* R40-EC1 */
function clipFlipOf(i){return clipFlipOfWin((rqWindows()||[])[i]);} /* R40-EC1 */
function clipEffRateOf(i){return clipEffRateOfWin((rqWindows()||[])[i]);} /* R40-EC1 */
function clipCumStart(i){var s=0;for(var k=0;k<i;k++)s+=sceneDur(k);return s;} /* R40-EC1 */
function clipTitleSuffix(i){var w=(S.windows||[])[i],sp=clipSpeedOfWin(w),pi=clipPitchOfWin(w);return (sp!==1?' \\u00b7 '+sp+'\\u00d7':'')+(pi!==0?' \\u00b7 pitch '+(pi>0?'+':'')+pi:'')+(clipFlipOfWin(w)?' \\u00b7 flipped':'');} /* R40-EC2 */
function shiftLaterWindows(from,delta){if(!delta)return;for(var j=from;j<(S.windows||[]).length;j++){S.windows[j].start+=delta;S.windows[j].end+=delta;}} /* R40-EC3 */
function shiftAnchoredAfter(t0,delta){if(!delta)return;(S.extraMedia||[]).forEach(function(it){if((it.start||0)>=t0){it.start+=delta;it.end+=delta;}});(S.myAudio||[]).forEach(function(a){if(a.placed&&(a.start||0)>=t0)a.start+=delta;});if((S.musicStart||0)>=t0)S.musicStart+=delta;} /* R40-EC3: overlays / placed audio / music glued to later scenes move with them */
function selectClip(i){ /* R40-EC2: click a V1 clip = select it (ED.idx); the gold .sel outline follows seeks too (showScene, no rebuild) */
  if(!(S.windows||[]).length)return;
  i=Math.max(0,Math.min(i,(S.windows||[]).length-1));
  ED.idx=i; showScene(i); try{buildMultiTrack();}catch(e){}
}
function setClipSpeed(i,rate,noPush){ /* R40-EC3 */
  var w=(S.windows||[])[i]; if(!w)return false;
  rate=+rate; if(!isFinite(rate)||rate<0.25||rate>4){toast('Speed must be a number from 0.25 to 4');return false;}
  var oldRate=clipSpeedOfWin(w), oldDur=Math.max(0.1,w.end-w.start);
  if(Math.abs(rate-oldRate)<0.001)return true;
  if(!noPush)edPush();
  if(w.srcDur==null||!isFinite(w.srcDur)||w.srcDur<=0)w.srcDur=oldDur*oldRate;
  var newDur=Math.max(0.1,w.srcDur/rate), delta=newDur-oldDur, oldEnd=w.end;
  w.speed=rate; w.end=w.start+newDur;
  shiftLaterWindows(i+1,delta); shiftAnchoredAfter(oldEnd,delta);
  S.capChunks=null; try{buildTimeline();}catch(e){} showScene(i);
  toast('Scene '+(i+1)+' speed '+rate+'x — length '+newDur.toFixed(1)+'s (was '+oldDur.toFixed(1)+'s), total '+fmt(totalDur()));
  return true;
}
function setClipPitch(i,semi,noPush){ /* R40-EC4 */
  var w=(S.windows||[])[i]; if(!w)return false;
  semi=isFinite(+semi)?Math.max(-12,Math.min(12,Math.round(+semi))):0;
  if(!noPush)edPush();
  w.pitch=semi; showScene(i);
  toast('Scene '+(i+1)+' pitch '+(semi>0?'+':'')+semi+' semitones'+(semi===0?' — pitch follows speed':''));
  return true;
}
function setClipFlip(i){ /* R40-EC4 */
  var w=(S.windows||[])[i]; if(!w)return false;
  edPush(); w.flip=!w.flip; showScene(i); try{buildMultiTrack();}catch(e){}
  toast('Scene '+(i+1)+(w.flip?' flipped left-right':' flip off'));
  return w.flip;
}
function rippleCloseFrom(from){ /* R40-EC5: re-time windows from `from` so they are contiguous — the gap left by a deleted clip closes and later scenes move up */
  var ws=S.windows||[]; if(from>=ws.length)return 0;
  var oldStart=ws[from]?ws[from].start:0;
  var expect=from>0?ws[from-1].end:0, delta=expect-oldStart;
  for(var j=from;j<ws.length;j++){var d=Math.max(0.1,ws[j].end-ws[j].start);ws[j].start=expect;ws[j].end=expect+d;expect+=d;}
  if(delta)shiftAnchoredAfter(oldStart,delta);
  return delta;
}
function deleteClipAt(i){ /* R40-EC5 */
  var ws=S.windows||[]; if(!ws.length)return false;
  i=Math.max(0,Math.min(i,ws.length-1));
  edPush();
  var si=S.images.indexOf(imgForPrompt(i)); if(si>=0)S.images.splice(si,1);
  ws.splice(i,1); reindexImages();
  rippleCloseFrom(i);
  S.capChunks=null; try{buildTimeline();}catch(e){} showScene(Math.max(0,Math.min(i,ws.length-1)));
  toast('Scene '+(i+1)+' deleted — later scenes moved up');
  return true;
}
function splitClipAtPlayhead(i,tAbs){ /* R40-EC6: the tlSplit handler logic, named so it is testable + reusable (button, context menu, keyboard). Split a clip, delete the unwanted part, ripple closes the gap. */
  if(!(S.windows||[]).length){toast('Make images first');return false;}
  var w=S.windows[i]; if(!w){toast('Split needs transcript timecodes — do Step 2 Transcribe first');return false;}
  var _cur=imgForPrompt(i); if(!_cur||_cur.status!=='done'||!_cur.url){toast('Scene '+(i+1)+' has no image yet — split needs its image first');return false;}
  var tt=(tAbs!=null?tAbs:(w.start+(w.end-w.start)/2));
  /* BRAND-VIDEO 2026-11-28 (M10): ED._tAbs is CUMULATIVE timeline time, but window start/end are ABSOLUTE source times — after a middle part is deleted the two differ, so map the playhead to absolute source time for the cut. */
  var _cum=0; for(var _ci=0;_ci<i;_ci++)_cum+=sceneDur(_ci);
  var _abs=w.start+Math.max(0,Math.min((w.end-w.start),(tt-_cum)));
  if(_abs<=w.start+0.3||_abs>=w.end-0.3){toast('Play the preview (or seek) into the middle of Scene '+(i+1)+' — Split cuts at the playhead');return false;}
  edPush();
  var _oldDur=w.end-w.start, _rate=clipSpeedOfWin(w);
  var w2={start:_abs,end:w.end,text:w.text};
  if(w.speed!=null)w2.speed=w.speed; if(w.pitch!=null)w2.pitch=w.pitch; if(w.flip)w2.flip=w.flip;
  w2.srcDur=(w.end-_abs)*_rate; w.srcDur=(_abs-w.start)*_rate;
  w.end=_abs; S.windows.splice(i+1,0,w2);
  var si=S.images.indexOf(_cur);var _dup={url:_cur.url,promptIdx:i+1,status:'done',kind:_cur.kind};if(_cur.videoOffset!=null)_dup.videoOffset=_cur.videoOffset+(_abs-w.start);S.images.splice(si+1,0,_dup);
  reindexImages(); /* FIX 2026-11-25: renumber promptIdx after the split, or later scenes pair with the wrong windows. */
  S.capChunks=null; try{buildTimeline();}catch(e){} showScene(i+1); toast('Split — Scene '+(i+1)+' cut at '+fmt(tt));
  return true;
}
function trimClipToPlayhead(i){ /* R40-EC7: shorten the selected clip so it ENDS at the playhead; later clips ripple earlier (gap closes) */
  var w=(S.windows||[])[i]; if(!w)return false;
  var tAbs=(ED._tAbs!=null?ED._tAbs:clipCumStart(i));
  var within=tAbs-clipCumStart(i), dur=Math.max(0.1,w.end-w.start);
  if(within<=0.3||within>=dur-0.3){toast('Move the playhead into the middle of Scene '+(i+1)+' — Trim cuts the clip at the playhead');return false;}
  edPush();
  var oldEnd=w.end, cut=dur-within;
  w.end=w.start+within; if(w.srcDur!=null)w.srcDur=within*clipSpeedOfWin(w);
  shiftLaterWindows(i+1,-cut); shiftAnchoredAfter(oldEnd,-cut);
  S.capChunks=null; try{buildTimeline();}catch(e){} showScene(i);
  toast('Scene '+(i+1)+' trimmed to '+within.toFixed(1)+'s — later scenes moved up');
  return true;
}
function moveClip(i,dir){ /* R40-EC8: swap the clip with its neighbour (settings travel with the window); first/last clip cannot move further */
  var ws=S.windows||[]; if(ws.length<2)return false;
  var j=i+dir; if(j<0||j>=ws.length){toast(dir<0?'Scene 1 is already first':'Last scene is already last');return false;}
  edPush();
  var tmp=ws[i]; ws[i]=ws[j]; ws[j]=tmp;
  var a=imgForPrompt(i), b=imgForPrompt(j);
  if(a)a.promptIdx=j; if(b)b.promptIdx=i; reindexImages();
  S.capChunks=null; try{buildTimeline();}catch(e){} showScene(j);
  toast('Scene '+(i+1)+' moved to position '+(j+1));
  return true;
}
function clipNotesFor(){ /* R40-EC9: honest per-scene CapCut notes — the draft cannot carry speed/pitch/flip, so timeline.txt lists them (Fade Out precedent) */
  var out=[];
  (S.windows||[]).forEach(function(w,i){
    var sp=clipSpeedOfWin(w), pi=clipPitchOfWin(w), fl=clipFlipOfWin(w);
    if(sp===1&&pi===0&&!fl)return;
    var bits=[];
    if(sp!==1)bits.push('speed '+sp+'x');
    if(pi!==0)bits.push('pitch '+(pi>0?'+':'')+pi+' semitones');
    if(fl)bits.push('flipped left-right');
    out.push('NOTE: Scene '+(i+1)+' — APEX clip '+bits.join(', ')+'. The CapCut draft plays this clip at 1x with no pitch shift and no flip — in CapCut, select the clip and set '+bits.join(' / ')+' by hand.');
  });
  return out;
}
function openClipSpeedDialog(){ /* R40-EC10: Ctrl+R / Speed button / context menu */
  var w=(S.windows||[])[ED.idx]; if(!w){toast('Make images first');return;}
  var d=$('clipSpeedDlg'); if(!d)return;
  d.classList.remove('hidden');
  var t=$('clipSpeedTitle'); if(t)t.textContent='Clip Speed — Scene '+(ED.idx+1)+' ('+fmt(clipCumStart(ED.idx))+'–'+fmt(clipCumStart(ED.idx)+sceneDur(ED.idx))+')';
  var inp=$('clipSpeedInput'); if(inp)inp.value=String(clipSpeedOfWin(w));
  var pi=$('clipPitchInput'); if(pi)pi.value=String(clipPitchOfWin(w));
  var pv=$('clipPitchVal'); if(pv)pv.textContent=String(clipPitchOfWin(w));
  var fb=$('clipFlipBtn'); if(fb)fb.textContent='Flip: '+(clipFlipOfWin(w)?'On':'Off');
  var info=$('clipSpeedInfo'); if(info)info.textContent='now '+clipSpeedOfWin(w)+'x · pitch '+(clipPitchOfWin(w)>0?'+':'')+clipPitchOfWin(w)+' · '+(clipFlipOfWin(w)?'flipped':'not flipped');
  if(inp)inp.focus();
}
function closeClipSpeedDialog(){var d=$('clipSpeedDlg');if(d)d.classList.add('hidden');}
function applyClipSpeedDialog(){ /* R40-EC10 */
  var w=(S.windows||[])[ED.idx]; if(!w){closeClipSpeedDialog();return;}
  var inp=$('clipSpeedInput'), rate=inp?parseFloat(inp.value):NaN;
  if(!isFinite(rate)||rate<0.25||rate>4){toast('Speed must be a number from 0.25 to 4 — nothing changed');return;}
  var piEl=$('clipPitchInput'), semi=piEl?parseInt(piEl.value,10):0;
  edPush();
  setClipSpeed(ED.idx,rate,true);
  setClipPitch(ED.idx,semi,true);
  var fb=$('clipFlipBtn'), wantFlip=fb&&fb.textContent.indexOf('On')>=0;
  if(w.flip!==wantFlip)w.flip=wantFlip;
  showScene(ED.idx); try{buildMultiTrack();}catch(e){} closeClipSpeedDialog();
  toast('Scene '+(ED.idx+1)+' — speed '+rate+'x, pitch '+(semi>0?'+':'')+semi+(wantFlip?', flipped':''));
}
function showClipCtxMenu(x,y,i){ /* R40-EC10 */
  var m=$('clipCtxMenu'); if(!m)return;
  selectClip(i);
  m.classList.remove('hidden');
  m.style.left=Math.min(window.innerWidth-190,x)+'px'; m.style.top=Math.min(window.innerHeight-240,y)+'px';
}
function hideClipCtxMenu(){var m=$('clipCtxMenu');if(m)m.classList.add('hidden');}
function wireClipDialog(){ /* R40-EC10: Speed/Flip/Move/Trim buttons + dialog + right-click menu — once */
  if(document._r40ClipBound)return; document._r40ClipBound=true;
  var b=$('tlSpeed'); if(b)b.addEventListener('click',function(){openClipSpeedDialog();});
  var f=$('tlFlip'); if(f)f.addEventListener('click',function(){setClipFlip(ED.idx);});
  var ml=$('tlMoveL'); if(ml)ml.addEventListener('click',function(){moveClip(ED.idx,-1);});
  var mr=$('tlMoveR'); if(mr)mr.addEventListener('click',function(){moveClip(ED.idx,1);});
  var tr=$('tlTrim'); if(tr)tr.addEventListener('click',function(){trimClipToPlayhead(ED.idx);});
  var ap=$('clipSpeedApply'); if(ap)ap.addEventListener('click',function(){applyClipSpeedDialog();});
  var cl=$('clipSpeedClose'); if(cl)cl.addEventListener('click',function(){closeClipSpeedDialog();});
  var fb=$('clipFlipBtn'); if(fb)fb.addEventListener('click',function(){fb.textContent=(fb.textContent.indexOf('On')>=0)?'Flip: Off':'Flip: On';});
  var pi=$('clipPitchInput'); if(pi)pi.addEventListener('input',function(){var pv=$('clipPitchVal');if(pv)pv.textContent=pi.value;});
  document.querySelectorAll('[data-clipspeed]').forEach(function(btn){btn.addEventListener('click',function(){var inp=$('clipSpeedInput');if(inp)inp.value=btn.getAttribute('data-clipspeed');});});
  var cm=$('clipCtxMenu');
  if(cm)cm.addEventListener('click',function(ev){
    var t=ev.target.closest('[data-clipctx]'); if(!t)return;
    var act=t.getAttribute('data-clipctx'); hideClipCtxMenu();
    if(act==='speed')openClipSpeedDialog();
    else if(act==='split')splitClipAtPlayhead(ED.idx,ED._tAbs);
    else if(act==='trim')trimClipToPlayhead(ED.idx);
    else if(act==='flip')setClipFlip(ED.idx);
    else if(act==='moveL')moveClip(ED.idx,-1);
    else if(act==='moveR')moveClip(ED.idx,1);
    else if(act==='delete')deleteClipAt(ED.idx);
  });
  document.addEventListener('click',function(ev){if(ev.target&&ev.target.closest&&ev.target.closest('#clipCtxMenu'))return;hideClipCtxMenu();});
  document.addEventListener('contextmenu',function(ev){
    var sc=ev.target&&ev.target.closest?ev.target.closest('[data-scene]'):null;
    if(!sc)return;
    var ev2=$('editorView'); if(ev2&&ev2.classList.contains('hidden'))return;
    ev.preventDefault(); showClipCtxMenu(ev.clientX,ev.clientY,parseInt(sc.getAttribute('data-scene'),10));
  });
}
function wireClipKeys(){ /* R40-EC11: capture phase, so Ctrl+R never reloads the app and Ctrl+Arrow never moves captions instead */
  if(document._r40ClipKeys)return; document._r40ClipKeys=true;
  window.addEventListener('keydown',function(ev){
    var tag=(ev.target&&ev.target.tagName)||'';
    if(tag==='INPUT'||tag==='TEXTAREA'||tag==='SELECT'||(ev.target&&ev.target.isContentEditable))return;
    var ev2=$('editorView'); if(!ev2||ev2.classList.contains('hidden'))return;
    if(!(S.windows||[]).length)return;
    var k=(ev.key||'').toLowerCase();
    if((ev.ctrlKey||ev.metaKey)&&k==='r'){ev.preventDefault();ev.stopPropagation();openClipSpeedDialog();return;}
    if(ev.key==='Delete'||ev.key==='Backspace'){ev.preventDefault();ev.stopPropagation();deleteClipAt(ED.idx);return;}
    if((ev.ctrlKey||ev.metaKey)&&(ev.key==='ArrowLeft'||ev.key==='ArrowRight')){ev.preventDefault();ev.stopPropagation();moveClip(ED.idx,ev.key==='ArrowLeft'?-1:1);return;}
  },true);
}
/* R40-EC12: timeline rebuild scheduler — zoom drags fire an input event per mousemove; coalesce them to one rebuild per animation frame instead of one full innerHTML rebuild per event. */
var _mtPend=false;
function scheduleTimelineBuild(){if(_mtPend)return;_mtPend=true;var _raf=(typeof requestAnimationFrame!=='undefined')?requestAnimationFrame:function(f){return setTimeout(f,16)};_raf(function(){_mtPend=false;try{buildMultiTrack();}catch(e){}});}
function mtVisibleRange(){ /* R40-EC13: visible time window of #mtScroll (+10% buffer each side); null = no layout info (headless / first paint / fully zoomed out), render everything. */
  var _ms=$('mtScroll'), td=totalDur();
  if(!_ms||!_ms.scrollWidth||!_ms.clientWidth||_ms.scrollWidth<=_ms.clientWidth)return null;
  var f0=_ms.scrollLeft/_ms.scrollWidth, f1=(_ms.scrollLeft+_ms.clientWidth)/_ms.scrollWidth, buf=0.1;
  return {start:Math.max(0,(f0-buf)*td), end:Math.min(td,(f1+buf)*td)};
}
function mtCacheKey(_vr){ /* R40-EC13: cheap numeric fingerprint of everything buildMultiTrack renders — an unchanged key means the DOM already shows this state, so skip the rebuild (and the 61 thumbnail re-decodes that come with it). */
  var h=7, ws=S.windows||[];
  h=h*31+ws.length;
  for(var i=0;i<ws.length;i++){var w=ws[i];h=(h*31+Math.round((w.end-w.start)*100)+Math.round(clipSpeedOfWin(w)*100)+clipPitchOfWin(w)*7+(w.flip?13:0)+String(w.text||'').length)%2147483647;}
  h=h*31+((S.capChunks||[]).length)+(S._capVer||0)*3;
  var ims=S.images||[], dn=0; for(var k=0;k<ims.length;k++){if(ims[k]&&ims[k].status==='done')dn++;}
  h=h*31+ims.length*5+dn;
  var ex=extraMediaList(), eh=0; for(var e=0;e<ex.length;e++){eh+=Math.round((ex[e].start||0)*10)+Math.round((ex[e].end||0)*10);}
  h=h*31+ex.length*11+eh+((S._selExtra==null)?0:S._selExtra+1);
  h=h*31+Math.round((S.tlZoom||1)*100)+ED.idx;
  h=h*31+(S.audioURL?1:0)+Math.round(S.audioDur||0)+(S.musicURL?2:0)+Math.round((S.musicStart||0)*10)+((S.myAudio||[]).length)*3;
  var tr=S.tracks||{}; h=h*31+((tr.v1&&tr.v1.eye)?1:0)+((tr.v1&&tr.v1.lock)?2:0)+((tr.v1&&tr.v1.mute)?4:0)+((tr.a1&&tr.a1.eye)?8:0)+((tr.a1&&tr.a1.mute)?16:0)+((tr.a2&&tr.a2.eye)?32:0)+((tr.a2&&tr.a2.mute)?64:0)+((tr.t1&&tr.t1.eye)?128:0)+((tr.t1&&tr.t1.mute)?256:0)+((tr.v2&&tr.v2.eye)?512:0)+((tr.v2&&tr.v2.mute)?1024:0)+((tr.v2&&tr.v2.lock)?2048:0);
  try{var _p=ensureProject(), _cs=String((_p.capPreset||'')+(_p.capColor||'')+(_p.capFont||''));for(var _ci=0;_ci<_cs.length;_ci++)h=(h*31+_cs.charCodeAt(_ci))%2147483647;}catch(e){}
  if(_vr)h=h*31+Math.round(_vr.start)+Math.round(_vr.end)*3;
  return h;
}
'''

# NOTE: \\u00b7 / \\u00d7 above are literal backslash-u escapes in the JS source
# (python triple-quote keeps \\u as backslash+u). clipTitleSuffix returns them
# as JS string escapes — correct in the final file.

EDITS = []

# E1 — toolbar buttons after Duplicate
EDITS.append((
    '<button class="btn small" id="tlDup" title="Duplicate the selected clip">⧉ Duplicate</button>\n',
    '<button class="btn small" id="tlDup" title="Duplicate the selected clip">⧉ Duplicate</button>\n'
    '        <button class="btn small" id="tlSpeed" title="Clip speed and pitch — Ctrl+R">⚡ Speed</button>\n'
    '        <button class="btn small" id="tlFlip" title="Flip the selected clip left/right">⇋ Flip</button>\n'
    '        <button class="btn small" id="tlMoveL" title="Move the selected clip one scene earlier">◀ Move</button>\n'
    '        <button class="btn small" id="tlMoveR" title="Move the selected clip one scene later">Move ▶</button>\n'
    '        <button class="btn small" id="tlTrim" title="Trim the selected clip to the playhead">✂ Trim</button>\n',
))
# E2 — speed dialog + context menu after the tlTools row
EDITS.append((
    '<label class="f" style="margin:0 0 0 4px">Zoom</label><input type="range" id="tlZoom2" min="50" max="300" step="10" value="100">\n      </div>\n',
    '<label class="f" style="margin:0 0 0 4px">Zoom</label><input type="range" id="tlZoom2" min="50" max="300" step="10" value="100">\n      </div>\n'
    '      <div id="clipSpeedDlg" class="hidden" style="margin:8px 0;padding:10px 12px;border:1px solid var(--gold);border-radius:10px;background:#0b1224">\n'
    '        <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap"><b id="clipSpeedTitle">Clip Speed — Scene 1</b><span class="note" id="clipSpeedInfo" style="margin:0"></span></div>\n'
    '        <div style="display:flex;gap:6px;margin:8px 0;flex-wrap:wrap">\n'
    '          <button class="btn small" data-clipspeed="0.95">0.95×</button>\n'
    '          <button class="btn small" data-clipspeed="1">1× (normal)</button>\n'
    '          <button class="btn small" data-clipspeed="1.5">1.5×</button>\n'
    '          <button class="btn small" data-clipspeed="2">2×</button>\n'
    '        </div>\n'
    '        <div class="row" style="gap:8px;align-items:center"><label class="f" style="margin:0">Manual speed (0.25–4×)</label><input id="clipSpeedInput" type="number" min="0.25" max="4" step="0.05" value="1" style="width:90px"></div>\n'
    '        <div class="row" style="gap:8px;align-items:center;margin-top:6px"><label class="f" style="margin:0">Pitch shift (−12…+12 semitones, 0 = pitch follows speed)</label><input id="clipPitchInput" type="range" min="-12" max="12" step="1" value="0" style="flex:1"><b id="clipPitchVal">0</b></div>\n'
    '        <div style="display:flex;gap:6px;margin-top:8px;flex-wrap:wrap">\n'
    '          <button class="btn small" id="clipFlipBtn">Flip: Off</button>\n'
    '          <button class="btn gold small" id="clipSpeedApply">Apply to this clip</button>\n'
    '          <button class="btn small" id="clipSpeedClose">Close</button>\n'
    '        </div>\n'
    '        <p class="note" style="margin:8px 0 0">Speed changes this clip\'s length on the timeline — later clips move up. Video pitch follows speed; the pitch slider adds a resampling shift (picture and audio stay in sync). CapCut cannot take speed, pitch or flip in the draft — the exact values are listed in timeline.txt.</p>\n'
    '      </div>\n'
    '      <div id="clipCtxMenu" class="hidden" style="position:fixed;z-index:99;background:#0b1224;border:1px solid var(--gold);border-radius:8px;padding:4px;min-width:170px">\n'
    '        <button class="btn small" data-clipctx="speed" style="display:block;width:100%;text-align:left">⚡ Speed / Pitch… (Ctrl+R)</button>\n'
    '        <button class="btn small" data-clipctx="split" style="display:block;width:100%;text-align:left">✂ Split at playhead</button>\n'
    '        <button class="btn small" data-clipctx="trim" style="display:block;width:100%;text-align:left">✂ Trim to playhead</button>\n'
    '        <button class="btn small" data-clipctx="flip" style="display:block;width:100%;text-align:left">⇋ Flip left/right</button>\n'
    '        <button class="btn small" data-clipctx="moveL" style="display:block;width:100%;text-align:left">◀ Move one scene earlier</button>\n'
    '        <button class="btn small" data-clipctx="moveR" style="display:block;width:100%;text-align:left">Move one scene later ▶</button>\n'
    '        <button class="btn small" data-clipctx="delete" style="display:block;width:100%;text-align:left">🗑 Delete clip</button>\n'
    '      </div>\n',
))
# E4 — helpers block before the Timeline tools section
EDITS.append((
    '/* ---- PRO Timeline tools: Split / Delete / Delete Left-Right / Duplicate / Slip / Snap / FIT ---- */',
    HELPERS + '/* ---- PRO Timeline tools: Split / Delete / Delete Left-Right / Duplicate / Slip / Snap / FIT ---- */',
))
# E5a — buildMultiTrack: cache check at the top
EDITS.append((
    "function buildMultiTrack(){\n  var wrap=$('multiTrack'); if(!wrap)return;\n  var imgs=sceneList(), td=totalDur();",
    "function buildMultiTrack(){\n  var wrap=$('multiTrack'); if(!wrap)return;\n"
    "  var _vr=mtVisibleRange(); /* R40-EC13 */\n"
    "  var _key=mtCacheKey(_vr); /* R40-EC13 */\n"
    "  if(S._mtKey===_key){var _st2=0;for(var _k2=0;_k2<ED.idx;_k2++)_st2+=sceneDur(_k2);updateMtPlayhead(_st2);return;} /* R40-EC13: nothing changed — skip the full innerHTML rebuild (thumbnails stay decoded) */\n"
    "  S._mtKey=_key;\n"
    "  var imgs=sceneList(), td=totalDur();",
))
# E5b-sel SKIPPED 2026-11-28: the R40-LAY worker already added (i===ED.idx?' sel':'') to V1 clips — do not duplicate it.
EDITS.append((
    "+fmt(st+d)+(_pend?' (image pending)':'')+'\">'",
    "+fmt(st+d)+(_pend?' (image pending)':'')+clipTitleSuffix(i)+'\">'",
))
# E5c — T1 captions: only the visible window gets DOM nodes (index preserved)
EDITS.append((
    "var t1clips=caps.map(function(c,i){return '",
    "var _visCaps=[];caps.forEach(function(c,i){if(!_vr||((c.end||0)>=_vr.start&&(c.start||0)<=_vr.end))_visCaps.push({c:c,i:i});}); /* R40-EC13: only caption clips in (or near) the visible window get DOM nodes — a 4-min project has ~650 caption clips; the rest render when scrolled into view */\n"
    "  var t1clips=_visCaps.map(function(o){var c=o.c,i=o.i;return '",
))
# E5d — zoom buttons route through the scheduler
EDITS.append((
    "var _zo=function(z){S.tlZoom=Math.max(.5,Math.min(3,z));buildMultiTrack();};",
    "var _zo=function(z){S.tlZoom=Math.max(.5,Math.min(3,z));scheduleTimelineBuild();}; /* R40-EC12 */",
))
# E5e — scroll listener (rAF-throttled) next to the sticky-preview binding
EDITS.append((
    "    },{passive:true});}\n  }\n\n}",
    "    },{passive:true});}\n"
    "    var _ms=$('mtScroll');\n"
    "    if(_ms && !_ms._r40ScrollBound){_ms._r40ScrollBound=true;var _scRaf=0;_ms.addEventListener('scroll',function(){if(_scRaf)return;_scRaf=requestAnimationFrame(function(){_scRaf=0;scheduleTimelineBuild();});},{passive:true});} /* R40-EC13: scrolling re-renders only the newly visible caption window (rAF-throttled) */\n"
    "  }\n\n}",
))
# E6 — V1 click selects the clip (not just shows the scene)
EDITS.append((
    "if(sc){if(S.tracks.v1.lock){toast('V1 track is locked — unlock 🔒 first');return;}S._selExtra=null;showScene(parseInt(sc.getAttribute('data-scene'),10));return;}",
    "if(sc){if(S.tracks.v1.lock){toast('V1 track is locked — unlock 🔒 first');return;}S._selExtra=null;selectClip(parseInt(sc.getAttribute('data-scene'),10));return;} /* R40-EC2 */",
))
# E7 — waveform: skip resize+redraw when the cached peaks are already drawn
EDITS.append((
    "  var wrap=cv.parentElement,w=(wrap&&wrap.clientWidth)||800,h=56;",
    "  var wrap=cv.parentElement,w=(wrap&&wrap.clientWidth)||800,h=56;\n  if(S._wavePeaks&&cv._wDrawn===w)return; /* R40-EC14: cached waveform — skip the canvas resize (which clears it) + redraw */",
))
EDITS.append((
    "  if(S._wavePeaks){bars(S._wavePeaks);return;}",
    "  if(S._wavePeaks){bars(S._wavePeaks);cv._wDrawn=w;return;}",
))
# E8 — showScene: selection highlight follows seeks without a rebuild
EDITS.append((
    "var _st=0;for(var _q=0;_q<ED.idx;_q++)_st+=sceneDur(_q); updateMtPlayhead(_st); ED._tAbs=_st; applyExtraMedia(_st);",
    "var _st=0;for(var _q=0;_q<ED.idx;_q++)_st+=sceneDur(_q); updateMtPlayhead(_st); ED._tAbs=_st; applyExtraMedia(_st);\n"
    "  try{document.querySelectorAll('#mtLanes [data-scene]').forEach(function(c){c.classList.toggle('sel',parseInt(c.getAttribute('data-scene'),10)===ED.idx);});S._mtKey=mtCacheKey(mtVisibleRange());}catch(e){} /* R40-EC2/EC13: selection highlight follows seeks without a full timeline rebuild */",
))
# E9 — showScene: preview video plays at the clip's effective rate, pitch follows speed, flip applied
EDITS.append((
    "_sv.muted=!_bvAud||!!(S.tracks&&S.tracks.v1&&S.tracks.v1.mute);_sv.volume=1;",
    "_sv.muted=!_bvAud||!!(S.tracks&&S.tracks.v1&&S.tracks.v1.mute);_sv.volume=1;try{_sv.playbackRate=clipEffRateOf(ED.idx);_sv.preservesPitch=false;}catch(e){}_sv.style.transform=clipFlipOf(ED.idx)?'scaleX(-1)':''; /* R40-EC15: clip speed/pitch/flip in preview */",
))
# E10 — applyMotion keeps the flip (motion transform would otherwise wipe it)
EDITS.append((
    "function applyMotion(){var img=$('sceneImg');if(!img)return;var m=motionOf(ensureProject(),ED.idx);img.style.transform=motionTransform(m);}",
    "function applyMotion(){var img=$('sceneImg');if(!img)return;var m=motionOf(ensureProject(),ED.idx);img.style.transform=motionTransform(m)+(clipFlipOf(ED.idx)?' scaleX(-1)':'');} /* R40-EC15 */",
))
# E11 — playScene frame loop re-applies motion: keep the flip there too
EDITS.append((
    "if(_imF)_imF.style.transform=motionTransform(_moF);}",
    "if(_imF)_imF.style.transform=motionTransform(_moF)+(clipFlipOf(ED.idx)?' scaleX(-1)':''); /* R40-EC15 */}",
))
# E12 — playScene: video seek advances at the effective rate
EDITS.append((
    "var _want2=_bvOff2+el/1000;",
    "var _want2=_bvOff2+el/1000*clipEffRateOf(ED.idx); /* R40-EC15: video advances at the clip's effective rate */",
))
# E14 — tlDelete delegates to deleteClipAt (ripple closes the gap)
EDITS.append((
    "  $('tlDelete').addEventListener('click',function(){\n    if(!(S.windows||[]).length){toast('Nothing to delete');return;}\n    edPush();\n    var i=ED.idx,si=S.images.indexOf(imgForPrompt(i));if(si>=0)S.images.splice(si,1);if(S.windows[i])S.windows.splice(i,1);\n    reindexImages();\n    mut();buildTimeline();showScene(Math.max(0,Math.min(i,(S.windows||[]).length-1)));toast('Scene '+(i+1)+' deleted');\n  });",
    "  $('tlDelete').addEventListener('click',function(){\n    deleteClipAt(ED.idx); /* R40-EC5 */\n  });",
))
# E15 — Delete Left ripples the remaining scenes to the start
EDITS.append((
    "    reindexImages();\n    mut();buildTimeline();showScene(0);toast('Deleted '+i+' scene'+(i>1?'s':'')+' left of the playhead');",
    "    reindexImages();\n    rippleCloseFrom(0); /* R40-EC5: gap closes, remaining scenes move up */\n    mut();buildTimeline();showScene(0);toast('Deleted '+i+' scene'+(i>1?'s':'')+' left of the playhead');",
))
# E16 — zoom slider + dialog/keyboard wiring at the end of wireTimelineTools
EDITS.append((
    "var z2=$('tlZoom2');if(z2)z2.addEventListener('input',function(){S.tlZoom=Math.max(.5,Math.min(3,parseFloat(z2.value)/100));buildMultiTrack();});",
    "var z2=$('tlZoom2');if(z2)z2.addEventListener('input',function(){S.tlZoom=Math.max(.5,Math.min(3,parseFloat(z2.value)/100));scheduleTimelineBuild();}); /* R40-EC12 */\n  wireClipDialog();wireClipKeys(); /* R40-EC10/EC11 */",
))
# E17 — drawRenderFrame: per-scene rate/flip on the cached _sc
EDITS.append((
    "kbOn:(project.kenburns||'off')!=='off'}; if(rc){ if(!rc.scene)rc.scene={}; rc.scene[idx]=_sc; } }",
    "kbOn:(project.kenburns||'off')!=='off'}; if(rc){ if(!rc.scene)rc.scene={}; rc.scene[idx]=_sc; } }\n  if(_sc){_sc.rate=clipEffRateOf(idx);_sc.flip=clipFlipOf(idx);} /* R40-EC15: per-scene clip rate/flip, cached per render */",
))
# E18 — drawRenderFrame: video seek at the effective rate
EDITS.append((
    "if(Math.abs((im.currentTime||0)-(_voff+within))>0.3)im.currentTime=_voff+within;",
    "if(Math.abs((im.currentTime||0)-(_voff+within*(_sc.rate||1)))>0.3)im.currentTime=_voff+within*(_sc.rate||1); /* R40-EC15 */",
))
# E19 — drawRenderFrame: flip mirrors the frame (after motion/Ken Burns scale)
EDITS.append((
    "rotF+=((_moR.rot||0)*Math.PI/180);",
    "rotF+=((_moR.rot||0)*Math.PI/180);\n  if(_sc.flip)scaleF*=-1; /* R40-EC15: clip flip — mirrors the frame (dw goes negative, dx recentres) */",
))
# E20 — drawRenderFrame: no base-cache / no keyed canvas on flipped scenes (both draw unflipped)
EDITS.append((
    "if(_chOn&&im&&im.tagName!=='VIDEO'&&im.complete&&im.naturalWidth&&!(imgs[idx]&&imgs[idx].kind==='video')){",
    "if(_chOn&&!_sc.flip&&im&&im.tagName!=='VIDEO'&&im.complete&&im.naturalWidth&&!(imgs[idx]&&imgs[idx].kind==='video')){ /* R40-EC15: flipped scenes skip the keyed canvas (it draws unflipped) */",
))
EDITS.append((
    "var _useBase=!!(rc&&_imReady&&!(im&&im.tagName==='VIDEO')&&!(imgs[idx]&&imgs[idx].kind==='video')&&!_chOn&&renderBaseCacheable(project, idx, within, durX));",
    "var _useBase=!!(rc&&_imReady&&!(im&&im.tagName==='VIDEO')&&!(imgs[idx]&&imgs[idx].kind==='video')&&!_chOn&&!_sc.flip&&renderBaseCacheable(project, idx, within, durX)); /* R40-EC15: flipped scenes skip the base cache (it draws unflipped) */",
))
# E21 — realtime render: base video audio follows the clip rate
EDITS.append((
    "if(on){var want=b.sc.offset+within;",
    "if(on){var want=b.sc.offset+within*clipEffRateOf(b.sc.idx); /* R40-EC15 */",
))
EDITS.append((
    "vel.muted=false;vel.volume=1;",
    "vel.muted=false;vel.volume=1;vel.playbackRate=clipEffRateOf(bs.idx);vel.preservesPitch=false; /* R40-EC15 */",
))
# E22 — Fast Render mix: base slices carry their rate; BufferSource plays at it
EDITS.append((
    "if(_mim&&_mim.kind==='video'&&_mim.url)_mxBase.push({url:_mim.url,offset:(_mim.videoOffset||0),start:_acc,dur:_md});",
    "if(_mim&&_mim.kind==='video'&&_mim.url)_mxBase.push({url:_mim.url,offset:(_mim.videoOffset||0),start:_acc,dur:_md,rate:clipEffRateOfWin(_w)}); /* R40-EC15 */",
))
EDITS.append((
    "var _bvs=off.createBufferSource(); _bvs.buffer=_bb;",
    "var _bvs=off.createBufferSource(); _bvs.buffer=_bb; _bvs.playbackRate.value=_bs.rate||1; /* R40-EC15: clip audio advances at the effective rate (pitch follows speed) */",
))
# E23 — export snapshot keeps clip settings (else renders would lose them)
EDITS.append((
    "windows:(S.windows||[]).map(function(w){return {start:w.start,end:w.end,text:w.text}}),",
    "windows:(S.windows||[]).map(function(w){return {start:w.start,end:w.end,text:w.text,speed:clipSpeedOfWin(w),pitch:clipPitchOfWin(w),flip:!!w.flip}}), /* R40-EC16 */",
))
# E24 — buildCapChunks bumps the caption version (timeline cache key input)
EDITS.append((
    "    S.capChunks.push({start: g[0].start, end: g[g.length - 1].end, text: g.map(function(x){ return x.word; }).join(' '), words: g});\n  }\n}",
    "    S.capChunks.push({start: g[0].start, end: g[g.length - 1].end, text: g.map(function(x){ return x.word; }).join(' '), words: g});\n  }\n  S._capVer=(S._capVer||0)+1; /* R40-EC13 */\n}",
))
# E25 — CapCut: honest per-scene speed/pitch/flip notes in timeline.txt (Fade Out precedent; createCapCutDraft untouched)
EDITS.append((
    "var tl=files.map(function(f,i){return (i+1)+\". \"+f.name+(f.isMotionVideo?\" 🎬 motion video\":\"\")+\" | \"+fmt(f.start)+\" - \"+fmt(f.end)+\" | \"+(f.text||\"\")}).join(\"\\n\");",
    "var tl=files.map(function(f,i){return (i+1)+\". \"+f.name+(f.isMotionVideo?\" 🎬 motion video\":\"\")+\" | \"+fmt(f.start)+\" - \"+fmt(f.end)+\" | \"+(f.text||\"\")}).join(\"\\n\");\n"
    "    var _clipNotes=clipNotesFor(); if(_clipNotes.length)tl+=String.fromCharCode(10)+_clipNotes.join(String.fromCharCode(10)); /* R40-EC17: CapCut cannot take clip speed/pitch/flip — list them honestly in timeline.txt */",
))

def _brace_end(s, i):
    d = 0; q = None; esc = False; nl = chr(10); bs = chr(92)
    while i < len(s):
        c = s[i]
        if q:
            if esc: esc = False
            elif c == bs: esc = True
            elif c == q: q = None
            i += 1; continue
        if c == chr(39) or c == chr(34) or c == chr(96):
            q = c; i += 1; continue
        if c == '/':
            nx = s[i+1] if i+1 < len(s) else ''
            if nx == '/':
                while i < len(s) and s[i] != nl: i += 1
                continue
            if nx == '*':
                i += 2
                while i < len(s) and not (s[i] == '*' and s[i+1] == '/'): i += 1
                i += 2; continue
        if c == '{': d += 1
        elif c == '}':
            d -= 1
            if d == 0: return i + 1
        i += 1
    return -1

def replace_tlsplit(s):
    head = "  $('tlSplit').addEventListener('click',function(){"
    i = s.find(head)
    if i < 0: return s, 0
    b = s.find('{', i)
    e = _brace_end(s, b)
    if e < 0 or s[e:e+2] != ');': return s, 0
    e = e + 2
    nl = chr(10)
    new = ("  $('tlSplit').addEventListener('click',function(){" + nl
           + "    if(S._selExtra!=null){var _lx=extraMediaList()[S._selExtra];if(_lx){splitExtraClip(S._selExtra,ED._tAbs);return;}S._selExtra=null;}" + nl
           + "    splitClipAtPlayhead(ED.idx,ED._tAbs); /* R40-EC6 */" + nl
           + "  });")
    return s[:i] + new + s[e:], 1

def main():
    fails = []
    for build in ('admin', 'team'):
        p = F.format(build)
        s = open(p, encoding='utf-8').read()
        orig = s
        for n, (a, b) in enumerate(EDITS):
            c = s.count(a)
            if c != 1:
                fails.append('{} E{} anchor count={} (want 1): {!r}'.format(build, n + 1, c, a[:110]))
                continue
            s = s.replace(a, b)
        s, n13 = replace_tlsplit(s)
        if n13 != 1:
            fails.append('{} E13 tlSplit handler not replaced (n={})'.format(build, n13))
        if 'R40-EC1' in orig:
            fails.append('{} already patched (R40-EC1 present)'.format(build))
        if not CHECK and s != orig:
            open(p, 'w', encoding='utf-8').write(s)
        print('{}: {} edits, {} anchor failures, {} -> {} chars'.format(
            build, len(EDITS), len([f for f in fails if f.startswith(build)]), len(orig), len(s)))
    if fails:
        print('ANCHOR FAILURES:')
        for f in fails:
            print(' -', f)
        sys.exit(1)
    print('PATCH OK' + (' (dry run — nothing written)' if CHECK else ''))

if __name__ == '__main__':
    main()
