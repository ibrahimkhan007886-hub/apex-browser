#!/usr/bin/env python3
"""R40 music+SFX patch — applies identical edits to admin + team index.html.
Content-anchored (no line numbers — other R40 workers are editing the same
freeze). Every replacement asserts exactly-1 occurrence per file.
Run: python3 patch.py
"""
import sys
import re


def J(s):
    """Decode JS-style \\uXXXX escapes (incl. surrogate pairs) to real chars.
    OLD strings in this file are written with double backslashes, so Python
    leaves literal \\uXXXX text in them; J() turns that into the characters
    actually present in index.html (e.g. \\uD83C\\uDFB5 -> U+1F3B5)."""
    s = re.sub(r'\\u([0-9A-Fa-f]{4})', lambda m: chr(int(m.group(1), 16)), s)
    out = []
    i = 0
    while i < len(s):
        c = ord(s[i])
        if 0xD800 <= c <= 0xDBFF and i + 1 < len(s) and 0xDC00 <= ord(s[i + 1]) <= 0xDFFF:
            out.append(chr(0x10000 + ((c - 0xD800) << 10) + (ord(s[i + 1]) - 0xDC00)))
            i += 2
        else:
            out.append(s[i])
            i += 1
    return ''.join(out)

FILES = [
    '/home/hatch/workspace/apex-freeze-20261126-r40/admin/index.html',
    '/home/hatch/workspace/apex-freeze-20261126-r40/team/index.html',
]

# ---------------------------------------------------------------- P1: libraries
OLD_MT = """var MT_MUSIC=[['assets/music/01-doctor-calm-morning-clinic.mp3','Calm Morning Clinic'],['assets/music/02-doctor-healing-piano.mp3','Healing Piano'],['assets/music/03-doctor-gentle-care.mp3','Gentle Care'],['assets/music/04-motivation-rise-up.mp3','Rise Up'],['assets/music/05-motivation-morning-drive.mp3','Morning Drive'],['assets/music/06-motivation-never-give-up.mp3','Never Give Up'],['assets/music/07-psychology-deep-mind.mp3','Deep Mind'],['assets/music/08-psychology-calm-thoughts.mp3','Calm Thoughts'],['assets/music/09-inspiration-golden-light.mp3','Golden Light'],['assets/music/10-inspiration-new-beginning.mp3','New Beginning']];"""
NEW_MT = """/* R40-MUS1: bundled music+SFX libraries — REAL royalty-free CC0 tracks (Freesound, no attribution required), replacing the 10 synthesized 45s tone files. Source page + CDN URL + licence per file: apex-agents/music-sfx/SOURCES.md */
var MT_MUSIC=[['assets/music/01-calm-background-music.mp3','Calm Background Music','MrCatfishing',87,'Calm / Ambient'],['assets/music/02-calm-ambient-piano-loop.mp3','Calm Ambient Piano Loop','Jadis0x',86,'Piano / Ambient'],['assets/music/03-calming-piano-loop.mp3','Calming Piano Loop','Seth_Makes_Sounds',109,'Piano / Calm'],['assets/music/04-soft-piano-loop.mp3','Soft Piano Loop','arseniiv',143,'Piano / Calm'],['assets/music/05-ambient-piano-guitar.mp3','Ambient Piano Guitar','deadrobotmusic',162,'Ambient / Piano'],['assets/music/06-day-in-the-park.mp3','Day in the Park','SterlingRay',72,'Piano / Inspirational'],['assets/music/07-piano-ambience-chords.mp3','Piano Ambience Chords','CVLTIV8R',99,'Piano / Ambient']];
var MT_SFX=[['assets/sfx/01-whoosh.mp3','Whoosh','ch_ase',3.3],['assets/sfx/02-transition-swoosh.mp3','Transition Swoosh','adh.dreaming',1.5],['assets/sfx/03-click.mp3','Click','SignatureSoundsOrg',0.5],['assets/sfx/04-pop.mp3','Pop','deraj',0.7],['assets/sfx/05-camera-shutter.mp3','Camera Shutter','Kodack',1.6],['assets/sfx/06-bell-chime.mp3','Bell Chime','Jofae',0.3],['assets/sfx/07-drum-hit.mp3','Drum Hit','robertmcdonald',2.0],['assets/sfx/08-notification.mp3','Notification','qubodup',0.6],['assets/sfx/09-applause.mp3','Applause','crunchymaniac',10.4],['assets/sfx/10-cinematic-impact.mp3','Cinematic Impact','Selector',3.5]];
function r40LibRowHtml(kind,i){var L=(kind==='sfx'?MT_SFX:MT_MUSIC)[i];if(!L)return '';var path=L[0],name=L[1],artist=L[2],dur=L[3],genre=kind==='sfx'?'Sound Effect':(L[4]||'');var durTxt=dur>=60?Math.floor(dur/60)+':'+('0'+Math.round(dur%60)).slice(-2):dur.toFixed(1)+'s';return '<div class="audio-item" draggable="true" data-lib="'+kind+'|'+i+'" title="Drag onto the A2 Music lane or a scene image on the timeline to place it at that time">'+'<span style="flex:1;min-width:0"><b style="font-size:12.5px;display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">\\uD83C\\uDFB5 '+esc(name)+'</b><small style="color:var(--muted)">'+esc(artist)+' \\u00B7 '+esc(genre)+' \\u00B7 '+durTxt+' \\u00B7 CC0, no attribution</small></span>'+'<button class="btn small" data-lib-play="'+kind+'|'+i+'" title="Play this '+(kind==='sfx'?'sound effect':'track')+'">\\u25B6</button>'+'<button class="btn small" data-lib-dl="'+kind+'|'+i+'" title="Download this '+(kind==='sfx'?'sound effect':'track')+' to Downloads">\\u2B07</button>'+(kind==='music'?'<button class="btn small gold" data-music="'+path+'" data-music-name="'+esc(name)+'" title="Use as background music (loops with the voiceover)">Use</button>':'')+'<button class="btn small gold" data-lib-add="'+kind+'|'+i+'" title="Add to My Audio, then drag it to the A2 Music lane">+ My Audio</button></div>';} /* R40-MUS2 */"""

# ---------------------------------------------------------------- P2: panel goldboxes
OLD_GOLD = """'<div class="goldbox"><h3>\\uD83C\\uDFB5 Background Music Library \\u2014 10 Free Tracks</h3>'+
    '<p class="note">10 free royalty-free music tracks \\u2014 saved inside the app (original, no copyright strike). Doctor / Health, Motivation, Psychology, Inspiration. <b>Music only shows when you press Background Music \\u2014 otherwise it stays hidden.</b></p>'+
    '<button class="btn gold" id="btnMusicLibraryToggle" style="width:100%;text-align:center">\\uD83C\\uDFB5 Background Music \\u2014 Show 10 Tracks</button>'+
    '<div id="musicLibraryList" class="hidden" style="margin-top:10px">'+"""
OLD_GOLD_TAIL = """    '<p class="note">Change Voice Volume and Music Volume with separate sliders \\u2014 voice louder, music softer, or the other way. The selected track plays on loop in the preview and in APEX Export.</p></div></div>'+"""
NEW_GOLD = """'<div class="goldbox"><h3>\\uD83C\\uDFB5 Background Music Library \\u2014 7 Free Tracks</h3>'+
    '<p class="note">7 real royalty-free tracks (CC0 \\u2014 Freesound, no attribution needed) saved inside the app. Slow piano / ambient beds for health, inspiration and philosophy videos. Press \\u25B6 to listen, \\u2B07 to download, Use for background music, or + My Audio to drag it onto the timeline at any time.</p>'+
    '<button class="btn gold" id="btnMusicLibraryToggle" style="width:100%;text-align:center">\\uD83C\\uDFB5 Background Music \\u2014 Show 7 Tracks</button>'+
    '<div id="musicLibraryList" class="hidden" style="margin-top:10px">'+MT_MUSIC.map(function(m,i){return r40LibRowHtml('music',i)}).join('')+
    '<p class="note">Change Voice Volume and Music Volume with separate sliders \\u2014 voice louder, music softer, or the other way. The selected track plays on loop in the preview and in APEX Export.</p></div></div>'+
    '<div class="goldbox"><h3>\\uD83D\\uDD0A Sound Effects Library \\u2014 10 Free SFX</h3>'+ /* R40-MUS3 */
    '<p class="note">10 free sound effects (CC0 \\u2014 Freesound, no attribution needed) saved inside the app. Press \\u25B6 to listen, \\u2B07 to download, or + My Audio \\u2014 then drag the clip with the mouse onto the A2 Music lane or a scene image on the timeline to place it at that exact time.</p>'+
    '<button class="btn gold" id="btnSfxLibraryToggle" style="width:100%;text-align:center">\\uD83D\\uDD0A Sound Effects \\u2014 Show 10 SFX</button>'+
    '<div id="sfxLibraryList" class="hidden" style="margin-top:10px">'+MT_SFX.map(function(m,i){return r40LibRowHtml('sfx',i)}).join('')+
    '<p class="note">SFX sit on the A2 Music lane like music clips \\u2014 cut them, move them, or lower only one part with its own volume slider in My Audio.</p></div></div>'+"""

# ---------------------------------------------------------------- P3: My Audio list
OLD_MYAU_SMALL = """'<span style="flex:1;min-width:0"><b style="font-size:12.5px;display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">'+esc(a.name)+'</b><small style="color:var(--muted)">'+(a.dur?fmt(a.dur):'--')+(a.placed?' \\u00B7 on A2 at '+fmt(a.start||0):'')+'</small></span>'+"""
NEW_MYAU_SMALL = """'<span style="flex:1;min-width:0"><b style="font-size:12.5px;display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">'+esc(a.name)+'</b><small style="color:var(--muted)">'+(a.dur?fmt(a.dur):'--')+(a.placed?' \\u00B7 on A2 at '+fmt(a.start||0):'')+((a.off||0)>0?' \\u00B7 part from '+fmt(a.off)+' into the file':'')+((a.vol!=null&&a.vol<1)?' \\u00B7 vol '+Math.round(a.vol*100)+'%':'')+'</small></span>'+"""
OLD_MYAU_TAIL = """    '<button class="btn small" data-myau-del="'+i+'" title="Remove from My Audio">\\u2715</button></div>';
  }).join('')+'<p class="note" style="margin-top:4px">Drag a clip onto the A2 Music lane on the timeline \\u2014 it lands at that time. Or press + A2 to place it at the playhead.</p>';"""
NEW_MYAU_TAIL = """    '<button class="btn small" data-myau-del="'+i+'" title="Remove from My Audio">\\u2715</button></div>'+
    '<div style="display:flex;gap:6px;align-items:center;margin:2px 0 8px"><span class="note" style="margin:0;white-space:nowrap">Clip volume</span><input type="range" min="0" max="100" step="5" value="'+Math.round((a.vol!=null?a.vol:1)*100)+'" data-myau-vol="'+i+'" style="flex:1" title="Volume of ONLY this clip (0% = silent in preview and export)"><span class="val" data-myau-volval="'+i+'">'+Math.round((a.vol!=null?a.vol:1)*100)+'%</span>'+(a.placed?'<button class="btn small" data-myau-cut="'+i+'" title="Cut this clip at the playhead \\u2014 the part after the cut can be removed or made quieter">\\u2702 Cut at playhead</button>':'')+'</div>'; /* R40-MUS12: per-clip volume + cut */
  }).join('')+'<p class="note" style="margin-top:4px">Drag a clip onto the A2 Music lane on the timeline \\u2014 it lands at that time. Or press + A2 to place it at the playhead. Cut a placed clip at the playhead (\\u2702) to remove the music after the cut, or lower only that part with its volume slider.</p>';"""

# ---------------------------------------------------------------- P4: placeMyAudio defaults
OLD_PLACE = """  a.start=t; a.placed=true;
  S.musicURL=a.url; S.musicFile={name:a.name}; S.musicStart=t;"""
NEW_PLACE = """  if(a.off==null)a.off=0; if(a.vol==null)a.vol=1; /* R40-MUS4: per-clip source offset + own volume (cut parts carry these) */
  a.start=t; a.placed=true;
  S.musicURL=a.url; S.musicFile={name:a.name}; S.musicStart=t;"""

# ---------------------------------------------------------------- P5: import defaults
OLD_IMPORT = """var it={name:ff.name,url:URL.createObjectURL(ff),dur:0,kind:(/sfx|sound.?effect|effect/i.test(ff.name)?'sfx':'music'),start:0,placed:false};"""
NEW_IMPORT = """var it={name:ff.name,url:URL.createObjectURL(ff),dur:0,kind:(/sfx|sound.?effect|effect/i.test(ff.name)?'sfx':'music'),start:0,placed:false,off:0,vol:1}; /* R40-MUS4 */"""

# ---------------------------------------------------------------- P6: R40 music functions + clip-aware sync
OLD_SYNC = """function musicSyncToVoice(){
  var ma=document.getElementById('musicAudio'), a=$('mainAudio');
  if(!ma||!a) return;
  if(!S.musicURL||!ma.src) return;
  var off=S.musicStart||0;
  if(a.currentTime<off){ if(!ma.paused) ma.pause(); return; }
  var want=ma.duration?((a.currentTime-off)%ma.duration):0;
  if(ma.paused){ try{ma.currentTime=want;}catch(e){} ma.play().catch(function(){}); }
  else if(Math.abs(ma.currentTime-want)>1.5){ try{ma.currentTime=want;}catch(e){} }
}"""
NEW_SYNC = """/* ---- R40-MUS5: Background Music + SFX library — play / download / drag-to-place / per-cut volume ---- */
function r40PlacedClips(){return (S.myAudio||[]).filter(function(a){return a&&a.placed&&a.url;}).sort(function(x,y){return (x.start||0)-(y.start||0);});}
function r40ClipAtTime(t){var cs=r40PlacedClips();for(var i=0;i<cs.length;i++){var c=cs[i];if(t>=(c.start||0)&&t<(c.start||0)+(c.dur||0))return c;}return null;}
function r40MusicGain(){var p=ensureProject();var mv=(p.musicVol!=null?p.musicVol:0.25);if(S.tracks&&S.tracks.a2&&S.tracks.a2.mute)return 0;var t=0;try{var _ma=$('mainAudio');t=(_ma&&!_ma.paused&&_ma.currentTime!=null)?_ma.currentTime:(ED._tAbs||0);}catch(e){t=ED._tAbs||0;}var c=r40ClipAtTime(t);if(c)return mv*(c.vol!=null?c.vol:1);return mv;}
function r40ApplyMusicVol(){var ma=document.getElementById('musicAudio');if(ma){try{ma.volume=r40MusicGain();}catch(e){}}}
function r40StopLibPreview(){try{if(S._libPrev){S._libPrev.pause();S._libPrev=null;}}catch(e){}try{if(S._auPrev){S._auPrev.pause();S._auPrev=null;}}catch(e){}if(openPanel==='audio'){try{refreshPanel('audio');}catch(e){}}}
function r40PreviewLib(kind,idx,btn){var L=(kind==='sfx'?MT_SFX:MT_MUSIC)[idx];if(!L){toast('Track not found in the library');return;}var url=L[0],name=L[1];if(S._libPrev&&S._libPrev._r40key===kind+'|'+idx){r40StopLibPreview();return;}r40StopLibPreview();var au=new Audio(url);au._r40key=kind+'|'+idx;S._libPrev=au;if(btn)btn.textContent='\\u23F8';au.onended=function(){if(S._libPrev===au)S._libPrev=null;if(openPanel==='audio'){try{refreshPanel('audio');}catch(e){}}};au.onerror=function(){S._libPrev=null;toast('\\u2717 Could not play "'+name+'" \\u2014 the file is missing from the app ('+url+'). Reinstall or re-download the app.');if(openPanel==='audio'){try{refreshPanel('audio');}catch(e){}}};au.play().catch(function(){S._libPrev=null;toast('\\u2717 Could not play "'+name+'" \\u2014 the file is missing from the app ('+url+'). Reinstall or re-download the app.');if(openPanel==='audio'){try{refreshPanel('audio');}catch(e){}}});}
function r40DownloadLib(kind,idx){var L=(kind==='sfx'?MT_SFX:MT_MUSIC)[idx];if(!L){toast('Track not found in the library');return;}var url=L[0],name=L[1];var fname=url.split('/').pop();fetch(url).then(function(r){if(!r.ok)throw new Error('HTTP '+r.status);return r.blob();}).then(function(b){var u=URL.createObjectURL(b);var a=document.createElement('a');a.href=u;a.download=fname;document.body.appendChild(a);a.click();setTimeout(function(){document.body.removeChild(a);URL.revokeObjectURL(u);},500);toast('\\u2B07 Downloaded: '+fname);}).catch(function(){toast('\\u2717 Could not download "'+name+'" \\u2014 the file is missing from the app ('+url+'). Reinstall or re-download the app.');});}
function r40AddLibToMyAudio(kind,idx){var L=(kind==='sfx'?MT_SFX:MT_MUSIC)[idx];if(!L){toast('Track not found in the library');return;}var it={name:L[1]+(kind==='sfx'?' (SFX)':' (built-in track)'),url:L[0],dur:L[3]||0,kind:kind,start:0,placed:false,off:0,vol:1};S.myAudio.push(it);toast('Added to My Audio: '+L[1]+' \\u2014 drag it onto the A2 Music lane or a scene image');if(openPanel==='audio')refreshPanel('audio');}
function r40PlaceLibAt(kind,idx,t){var L=(kind==='sfx'?MT_SFX:MT_MUSIC)[idx];if(!L){toast('Track not found in the library');return;}var it={name:L[1]+(kind==='sfx'?' (SFX)':' (built-in track)'),url:L[0],dur:L[3]||0,kind:kind,start:0,placed:false,off:0,vol:1};S.myAudio.push(it);placeMyAudio(S.myAudio.length-1,t);} /* R40-MUS6 */
function cutMyAudio(i){var a=(S.myAudio||[])[i];if(!a){toast('Pick an audio clip first');return;}if(!a.placed){toast('"'+a.name+'" is not on the timeline yet \\u2014 place it on A2 first (+ A2 or drag it there), then cut it');return;}var t=ED._tAbs||0;var st=a.start||0,en=st+(a.dur||0);if(!(t>st&&t<en)){toast('Move the playhead inside "'+a.name+'" ('+fmt(st)+'\\u2013'+fmt(en)+') to cut it \\u2014 playhead is at '+fmt(t));return;}edPush();var off0=a.off||0;var part2={name:a.name+' (part 2)',url:a.url,dur:en-t,kind:a.kind||'music',start:t,placed:true,off:off0+(t-st),vol:(a.vol!=null?a.vol:1)};a.dur=t-st;S.myAudio.splice(i+1,0,part2);try{buildMultiTrack();}catch(e){}if(openPanel==='audio')refreshPanel('audio');toast('\\u2702 "'+a.name+'" cut at '+fmt(t)+' \\u2014 delete part 2 to remove the music after the cut, or lower part 2 volume to quiet only that part');} /* R40-MUS7 */
function musicSyncToVoice(){
  var ma=document.getElementById('musicAudio'), a=$('mainAudio');
  if(!ma||!a) return;
  /* R40-MUS8: placed A2 clips drive the music — the clip covering the voiceover time plays from its own offset at its own volume; anywhere with no clip, the music stops (so a cut + deleted part really removes the music there). No placed clips = the old single-track loop. */
  var _placed=r40PlacedClips();
  if(_placed.length){
    var c=r40ClipAtTime(a.currentTime);
    if(!c){ if(!ma.paused)ma.pause(); return; }
    if(ma.getAttribute('data-r40src')!==c.url){ ma.src=c.url; ma.setAttribute('data-r40src',c.url); ma.loop=false; }
    var want=(c.off||0)+(a.currentTime-(c.start||0));
    ma.volume=r40MusicGain();
    if(ma.paused){ try{ma.currentTime=want;}catch(e){} ma.play().catch(function(){}); }
    else if(Math.abs(ma.currentTime-want)>1.5){ try{ma.currentTime=want;}catch(e){} }
    return;
  }
  ma.removeAttribute('data-r40src'); ma.loop=true;
  if(!S.musicURL||!ma.src) return;
  var off=S.musicStart||0;
  if(a.currentTime<off){ if(!ma.paused) ma.pause(); return; }
  var want2=ma.duration?((a.currentTime-off)%ma.duration):0;
  ma.volume=r40MusicGain();
  if(ma.paused){ try{ma.currentTime=want2;}catch(e){} ma.play().catch(function(){}); }
  else if(Math.abs(ma.currentTime-want2)>1.5){ try{ma.currentTime=want2;}catch(e){} }
}"""

OLD_SETUP_VOL = """  if(S.musicURL){ma.src=S.musicURL;}
  ma.volume=(p.musicVol!=null?p.musicVol:0.25);"""
NEW_SETUP_VOL = """  if(S.musicURL){ma.src=S.musicURL;}
  r40ApplyMusicVol(); /* R40-MUS8: clip volume included */"""

# ---------------------------------------------------------------- P7: mute handlers
OLD_V1MUTE = """var _m=document.getElementById('musicAudio');if(_m)_m.volume=_tr.v1.mute?0:(ensureProject().musicVol!=null?ensureProject().musicVol:0.25);"""
NEW_V1MUTE = """r40ApplyMusicVol(); /* R40-MUS9 */"""
OLD_A2MUTE = """var ma=document.getElementById('musicAudio');if(ma)ma.volume=_tr.a2.mute?0:(ensureProject().musicVol!=null?ensureProject().musicVol:0.25);"""
NEW_A2MUTE = """r40ApplyMusicVol(); /* R40-MUS9 */"""
OLD_SPMVOL = """var ma=document.getElementById('musicAudio');if(ma)ma.volume=p2.musicVol});"""
NEW_SPMVOL = """r40ApplyMusicVol(); /* R40-MUS9 */});"""

# ---------------------------------------------------------------- P8: panel wiring
OLD_DRAGSTART = """sp.addEventListener('dragstart',function(ev){var it=ev.target.closest('[data-myau]');if(!it)return;ev.dataTransfer.setData('text/apex-audio',it.getAttribute('data-myau'));ev.dataTransfer.setData('text/plain',it.getAttribute('data-myau'));ev.dataTransfer.effectAllowed='copyMove';});"""
NEW_DRAGSTART = """sp.addEventListener('dragstart',function(ev){var lb=ev.target.closest('[data-lib]');if(lb){ev.dataTransfer.setData('text/apex-library',lb.getAttribute('data-lib'));ev.dataTransfer.setData('text/plain',lb.getAttribute('data-lib'));ev.dataTransfer.effectAllowed='copy';return;}var it=ev.target.closest('[data-myau]');if(!it)return;ev.dataTransfer.setData('text/apex-audio',it.getAttribute('data-myau'));ev.dataTransfer.setData('text/plain',it.getAttribute('data-myau'));ev.dataTransfer.effectAllowed='copyMove';}); /* R40-MUS10: library rows drag to the timeline */"""
OLD_MYAUPLAY = """if(pa){if(S._auPrev){"""
NEW_MYAUPLAY = """if(pa){if(S._libPrev){try{S._libPrev.pause();}catch(e){}S._libPrev=null;}if(S._auPrev){"""
OLD_MYAU_DEL = """S.myAudio.splice(di,1);toast('Removed from My Audio');}try{buildMultiTrack()}catch(e){}if(openPanel==='audio')refreshPanel('audio');return;}"""
NEW_MYAU_DEL = """S.myAudio.splice(di,1);toast('Removed from My Audio');}try{buildMultiTrack()}catch(e){}if(openPanel==='audio')refreshPanel('audio');return;}
      var lp=ev.target.closest('[data-lib-play]');if(lp){var _lk=lp.getAttribute('data-lib-play').split('|');r40PreviewLib(_lk[0],parseInt(_lk[1],10),lp);return;} /* R40-MUS11 */
      var ld=ev.target.closest('[data-lib-dl]');if(ld){var _lk2=ld.getAttribute('data-lib-dl').split('|');r40DownloadLib(_lk2[0],parseInt(_lk2[1],10));return;}
      var la=ev.target.closest('[data-lib-add]');if(la){var _lk3=la.getAttribute('data-lib-add').split('|');r40AddLibToMyAudio(_lk3[0],parseInt(_lk3[1],10));return;}
      var ct=ev.target.closest('[data-myau-cut]');if(ct){cutMyAudio(parseInt(ct.getAttribute('data-myau-cut'),10));return;}"""
OLD_MLT = """mlt.textContent = l.classList.contains('hidden') ? '\\uD83C\\uDFB5 Background Music \\u2014 Show 10 Tracks' : '\\uD83C\\uDFB5 Background Music \\u2014 Hide Tracks'; });"""
NEW_MLT = """mlt.textContent = l.classList.contains('hidden') ? '\\uD83C\\uDFB5 Background Music \\u2014 Show 7 Tracks' : '\\uD83C\\uDFB5 Background Music \\u2014 Hide Tracks'; });
  var slt=$('btnSfxLibraryToggle'); if(slt) slt.addEventListener('click', function(){ var l=$('sfxLibraryList'); if(!l) return; l.classList.toggle('hidden'); slt.textContent = l.classList.contains('hidden') ? '\\uD83D\\uDD0A Sound Effects \\u2014 Show 10 SFX' : '\\uD83D\\uDD0A Sound Effects \\u2014 Hide SFX'; }); /* R40-MUS3 */
  sp.addEventListener('input',function(ev){var vs=ev.target.closest('[data-myau-vol]');if(!vs)return;var vi=parseInt(vs.getAttribute('data-myau-vol'),10);var va=(S.myAudio||[])[vi];if(!va)return;va.vol=parseFloat(vs.value)/100;var vl=document.querySelector('[data-myau-volval="'+vi+'"]');if(vl)vl.textContent=Math.round(va.vol*100)+'%';r40ApplyMusicVol();}); /* R40-MUS12: per-clip volume slider */
  sp.addEventListener('change',function(ev){var vs=ev.target.closest('[data-myau-vol]');if(!vs)return;try{buildMultiTrack();}catch(e){}});"""
OLD_DATAMUSIC = """S.musicURL=mp; S.musicStart=0; S.musicFile={name: mn + ' (built-in free track)'};"""
NEW_DATAMUSIC = """S.musicURL=mp; S.musicStart=0; S.musicFile={name: mn + ' (built-in free track)'}; (S.myAudio||[]).forEach(function(a){a.placed=false;}); /* R40-MUS13: "Use" = the whole-timeline background track — placed clips step aside (they stay in My Audio) so the chosen track is what plays */"""

# ---------------------------------------------------------------- P9: A2 lane clip label
OLD_A2 = """title="'+esc(a.name)+' \\u2014 starts '+fmt(a.start||0)+'">\\uD83C\\uDFB5 '+esc(a.name)+'</div>'}).join('');}"""
NEW_A2 = """title="'+esc(a.name)+' \\u2014 starts '+fmt(a.start||0)+((a.vol!=null&&a.vol<1)?' \\u00B7 volume '+Math.round(a.vol*100)+'%':'')+'">\\uD83C\\uDFB5 '+esc(a.name)+((a.vol!=null&&a.vol<1)?' \\u00B7 '+Math.round(a.vol*100)+'%':'')+'</div>'}).join('');} /* R40-MUS12 */"""

# ---------------------------------------------------------------- P10: timeline drag/drop
OLD_DRAGOVER = """L.addEventListener('dragover',function(ev){var ln=ev.target.closest('.mt-lane');if(!ln||(ln.getAttribute('data-lane')!=='a2'&&ln.getAttribute('data-lane')!=='v2'))return;ev.preventDefault();ln.classList.add('drop-ok');});"""
NEW_DRAGOVER = """L.addEventListener('dragover',function(ev){var ln=ev.target.closest('.mt-lane');if(!ln)return;var _ld=ln.getAttribute('data-lane');if(_ld!=='a2'&&_ld!=='v2'){var _isLib=false;try{var _ty=ev.dataTransfer.types||[];for(var _ti=0;_ti<_ty.length;_ti++){if(_ty[_ti]==='text/apex-library')_isLib=true;}}catch(e){}if(!(_ld==='v1'&&_isLib))return;}ev.preventDefault();ln.classList.add('drop-ok');}); /* R40-MUS10: library audio can also drop on the V1 scene lane (the timecode image) */"""
OLD_DROP = """      if(laneId!=='a2')return;var idx=ev.dataTransfer.getData('text/apex-audio');if(idx===''||idx==null)return;placeMyAudio(parseInt(idx,10),t);});"""
NEW_DROP = """      var _lib=ev.dataTransfer.getData('text/apex-library');if(_lib){if(laneId!=='a2'&&laneId!=='v1')return;var _lp=_lib.split('|');r40PlaceLibAt(_lp[0],parseInt(_lp[1],10),t);return;} /* R40-MUS10: drop a library track/SFX on the A2 lane or on a scene image (V1) — it lands at that time */
      if(laneId!=='a2')return;var idx=ev.dataTransfer.getData('text/apex-audio');if(idx===''||idx==null)return;placeMyAudio(parseInt(idx,10),t);});"""

# ---------------------------------------------------------------- P11: export snapshot
OLD_SNAP = """    audioURL:S.audioURL, musicURL:S.musicURL, musicStart:S.musicStart||0,"""
NEW_SNAP = """    audioURL:S.audioURL, musicURL:S.musicURL, musicStart:S.musicStart||0,
    my:(S.myAudio||[]).filter(function(a){return a&&a.placed&&a.url;}).map(function(a){return {url:a.url,name:a.name,start:a.start||0,dur:a.dur||0,off:a.off||0,vol:(a.vol!=null?a.vol:1)};}), /* R40-MUS14: placed A2 clips (with cut offsets + per-cut volumes) travel with the export snapshot */"""

# ---------------------------------------------------------------- P12: realtime render
OLD_R1 = """  var _a1m=snap?snap.a1Mute:(S.tracks&&S.tracks.a1&&S.tracks.a1.mute), _a2m=snap?snap.a2Mute:(S.tracks&&S.tracks.a2&&S.tracks.a2.mute);"""
NEW_R1 = """  var _a1m=snap?snap.a1Mute:(S.tracks&&S.tracks.a1&&S.tracks.a1.mute), _a2m=snap?snap.a2Mute:(S.tracks&&S.tracks.a2&&S.tracks.a2.mute);
  var _mc=(((snap&&snap.my)||S.myAudio||[]).filter(function(a){return a&&a.placed&&a.url;})); /* R40-MUS14 */"""
OLD_R2 = """  if(_au||_mu||_bvBaseScenes.length||_bvLayers.length){"""
NEW_R2 = """  if(_au||_mu||_mc.length||_bvBaseScenes.length||_bvLayers.length){ /* R40-MUS14 */"""
OLD_R3 = """if(_mu){var mel=document.createElement('audio');"""
NEW_R3 = """if(_mu&&!_mc.length){var mel=document.createElement('audio');"""
OLD_R4 = """      _bvBaseScenes.forEach(function(bs){"""
NEW_R4 = """      S._renderMusicClips=[]; /* R40-MUS14: one realtime element per placed A2 clip (cut parts + own volumes); driven per-frame by _syncRenderMusic */
      _mc.forEach(function(_cc){try{var cel=document.createElement('audio');cel.src=_cc.url;cel.crossOrigin='anonymous';cel.loop=false;cel.preload='auto';var csrc=actx.createMediaElementSource(cel);var cg=actx.createGain();cg.gain.value=(_a2m?0:((project.musicVol!=null?project.musicVol:0.25)*(_cc.vol!=null?_cc.vol:1)));csrc.connect(cg);cg.connect(dest);S._renderMusicClips.push({el:cel,c:_cc});}catch(e){}});
      _bvBaseScenes.forEach(function(bs){"""
OLD_R5 = """    try{_syncRenderVideoAudio(el);}catch(e){}"""
NEW_R5 = """    try{_syncRenderVideoAudio(el);_syncRenderMusic(el);}catch(e){} /* R40-MUS14 */"""
OLD_R6 = """  rec.start(250);"""
NEW_R6 = """  function _syncRenderMusic(el){ /* R40-MUS14 */
    var act=null;for(var i=0;i<(S._renderMusicClips||[]).length;i++){var rc2=S._renderMusicClips[i];if(el>=rc2.c.start&&el<rc2.c.start+(rc2.c.dur||0)){act=rc2;break;}}
    (S._renderMusicClips||[]).forEach(function(rc2){var on=(rc2===act);if(on){var want=(rc2.c.off||0)+(el-rc2.c.start);if(Math.abs((rc2.el.currentTime||0)-want)>0.5){try{rc2.el.currentTime=want;}catch(e){}}if(rc2.el.paused){rc2.el.play().catch(function(){});}}else if(!rc2.el.paused){rc2.el.pause();}});
  }
  rec.start(250);"""
OLD_R7 = """try{if(S._renderMusic){S._renderMusic.pause();S._renderMusic=null}}catch(e){}"""
NEW_R7 = """try{if(S._renderMusic){S._renderMusic.pause();S._renderMusic=null}}catch(e){}try{(S._renderMusicClips||[]).forEach(function(x){x.el.pause();});S._renderMusicClips=[];}catch(e){} /* R40-MUS14 */"""
OLD_R8 = """S._renderMusic=null}try{(S._renderBaseAu"""
NEW_R8 = """S._renderMusic=null}try{(S._renderMusicClips||[]).forEach(function(x){x.el.pause();});S._renderMusicClips=[];}catch(e){}try{(S._renderBaseAu"""

# ---------------------------------------------------------------- P13: fast render mix
OLD_F1 = """  var _a1m2=snap?snap.a1Mute:(S.tracks&&S.tracks.a1&&S.tracks.a1.mute), _a2m2=snap?snap.a2Mute:(S.tracks&&S.tracks.a2&&S.tracks.a2.mute);"""
NEW_F1 = """  var _a1m2=snap?snap.a1Mute:(S.tracks&&S.tracks.a1&&S.tracks.a1.mute), _a2m2=snap?snap.a2Mute:(S.tracks&&S.tracks.a2&&S.tracks.a2.mute);
  var _mc2=(((snap&&snap.my)||S.myAudio||[]).filter(function(a){return a&&a.placed&&a.url;})); /* R40-MUS14 */"""
OLD_F2 = """  if(!_au2 && !_mu2 && !_mxBase.length && !_mxLayers.length) return null;"""
NEW_F2 = """  if(!_au2 && !_mu2 && !_mc2.length && !_mxBase.length && !_mxLayers.length) return null;"""
OLD_F3 = """  if(_mu2 && !_a2m2){
    try{ var mbuf=await dec(_mu2); var ms=off.createBufferSource(); ms.buffer=mbuf; ms.loop=true; var mg=off.createGain(); mg.gain.value=(project.musicVol!=null?project.musicVol:0.25); ms.connect(mg); mg.connect(off.destination); ms.start(_ms2||0); }catch(e){}
  }"""
NEW_F3 = """  if(_mc2.length && !_a2m2){ /* R40-MUS14: placed A2 clips mix as slices — cut parts + own volumes; a deleted part leaves a real gap */
    for(var _ci=0;_ci<_mc2.length;_ci++){var _cc=_mc2[_ci];
      try{ var _cb=await decCached(_cc.url); if((_cc.off||0)>=_cb.duration) continue; var _cs=off.createBufferSource(); _cs.buffer=_cb; var _cg=off.createGain(); _cg.gain.value=(project.musicVol!=null?project.musicVol:0.25)*(_cc.vol!=null?_cc.vol:1); _cs.connect(_cg); _cg.connect(off.destination); _cs.start(_cc.start||0, _cc.off||0, Math.max(0.05,_cc.dur||0)); }
      catch(e){ S._lastMixAudioWarn='A placed music clip could not be decoded — it may be silent in the export'; }
    }
  }
  else if(_mu2 && !_a2m2){
    try{ var mbuf=await dec(_mu2); var ms=off.createBufferSource(); ms.buffer=mbuf; ms.loop=true; var mg=off.createGain(); mg.gain.value=(project.musicVol!=null?project.musicVol:0.25); ms.connect(mg); mg.connect(off.destination); ms.start(_ms2||0); }catch(e){}
  }"""

REPLS = [
    ('P1-MT', OLD_MT, NEW_MT),
    ('P3-MYAU-SMALL', OLD_MYAU_SMALL, NEW_MYAU_SMALL),
    ('P3-MYAU-TAIL', OLD_MYAU_TAIL, NEW_MYAU_TAIL),
    ('P4-PLACE', OLD_PLACE, NEW_PLACE),
    ('P5-IMPORT', OLD_IMPORT, NEW_IMPORT),
    ('P6-SYNC', OLD_SYNC, NEW_SYNC),
    ('P6-SETUPVOL', OLD_SETUP_VOL, NEW_SETUP_VOL),
    ('P7-V1MUTE', OLD_V1MUTE, NEW_V1MUTE),
    ('P7-A2MUTE', OLD_A2MUTE, NEW_A2MUTE),
    ('P7-SPMVOL', OLD_SPMVOL, NEW_SPMVOL),
    ('P8-DRAGSTART', OLD_DRAGSTART, NEW_DRAGSTART),
    ('P8-MYAUPLAY', OLD_MYAUPLAY, NEW_MYAUPLAY),
    ('P8-MYAU-DEL', OLD_MYAU_DEL, NEW_MYAU_DEL),
    ('P8-MLT', OLD_MLT, NEW_MLT),
    ('P8-DATAMUSIC', OLD_DATAMUSIC, NEW_DATAMUSIC),
    ('P9-A2', OLD_A2, NEW_A2),
    ('P10-DRAGOVER', OLD_DRAGOVER, NEW_DRAGOVER),
    ('P10-DROP', OLD_DROP, NEW_DROP),
    ('P11-SNAP', OLD_SNAP, NEW_SNAP),
    ('P12-R1', OLD_R1, NEW_R1),
    ('P12-R2', OLD_R2, NEW_R2),
    ('P12-R3', OLD_R3, NEW_R3),
    ('P12-R4', OLD_R4, NEW_R4),
    ('P12-R5', OLD_R5, NEW_R5),
    ('P12-R6', OLD_R6, NEW_R6),
    ('P12-R7', OLD_R7, NEW_R7),
    ('P12-R8', OLD_R8, NEW_R8),
    ('P13-F1', OLD_F1, NEW_F1),
    ('P13-F2', OLD_F2, NEW_F2),
    ('P13-F3', OLD_F3, NEW_F3),
]

fails = []
for path in FILES:
    src = open(path, encoding='utf-8', errors='ignore').read()
    # P2 goldbox: replace the span from OLD_GOLD start to OLD_GOLD_TAIL end.
    i = src.find(J(OLD_GOLD))
    j = src.find(J(OLD_GOLD_TAIL))
    if i < 0 or j < 0 or j < i:
        fails.append(path + ' P2-GOLD not found')
    else:
        j2 = j + len(J(OLD_GOLD_TAIL))
        src = src[:i] + NEW_GOLD + src[j2:]
        print(path.split('/')[-2], 'P2-GOLD ok')
    for name, old, new in REPLS:
        old = J(old)
        n = src.count(old)
        if n != 1:
            fails.append(f'{path} {name}: count={n}')
            print(path.split('/')[-2], name, 'COUNT', n, '!!')
        else:
            src = src.replace(old, new)
            print(path.split('/')[-2], name, 'ok')
    open(path, 'w', encoding='utf-8').write(src)

print()
if fails:
    print('FAILURES:')
    for f in fails:
        print(' -', f)
    sys.exit(1)
print('ALL PATCHES APPLIED')
