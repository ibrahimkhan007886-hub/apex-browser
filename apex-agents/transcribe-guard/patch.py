# TRANSCRIBE GUARD PATCH -- 2026-11-27 (user permission 10:11 PST).
# Applies the guard to BOTH live builds (Team + Admin), fail-closed:
# every anchor must occur exactly once per file or the script aborts
# without writing anything. Run: python3 patch.py
# Verifies after patching: guard markers present in both builds +
# G10 protected functions (buildWindows, placeImageFile,
# extendLastWindowToAudio, buildCapChunks) byte-identical via md5.
import hashlib
import re
import sys

TEAM = '/home/hatch/workspace/your_files/apex-team-build/index.html'
ADMIN = '/home/hatch/workspace/your_files/apex-admin-build/index.html'

with open('/tmp/trg-dict.txt', encoding='utf-8') as f:
    DICT = [w.strip() for w in f if w.strip()]

# --- dictionary as a wrapped JS array literal ---
lines = []
row = []
for w in DICT:
    row.append("'%s'" % w)
    if len(row) == 8:
        lines.append('  ' + ','.join(row) + ',')
        row = []
if row:
    lines.append('  ' + ','.join(row))
DICT_JS = '[\n' + '\n'.join(lines) + '\n]'

HELPERS = r"""/* ---- TRANSCRIPT GUARD (FIX 2026-11-27, breath-hold 311 — Whisper garbles
   Spanish words by cutting them at the FIRST accented character ("todavía"→
   "todav", "oxígeno"→"ox", "respiración"→"respiraci"). APEX code never
   truncates anything — the corruption is already inside Groq's response
   (segments[].text AND words[] truncate identically, so the old
   wordMismatches check stayed 0 and nothing warned). APEX cannot repair
   missing letters, so this guard DETECTS + RETRIES + WARNS — a garbled
   transcript is NEVER silent again. Scope: Step 2 transcribe only.
   Known limits: (1) a word whose ONLY accent is its first letter ("él",
   "órgano", "época") cannot be caught by the prefix rule; (2) Whisper
   recognition errors ("bazo"→"vaso") are NOT truncation — code cannot fix
   them, remedy is script-restore; (3) whether word timestamps trigger the
   truncation needs a live Groq A/B test (no key on this VM). ---- */
var TRANSCRIPT_ACCENT_WORDS = __DICT__;
var TRANSCRIPT_STOP_WORDS = {a:1,ni:1,si:1,su:1,se:1,as:1,el:1,la:1,los:1,las:1,en:1,de:1,un:1,una:1,unos:1,unas:1,con:1,por:1,para:1,es:1,son:1,fue:1,al:1,lo:1,le:1,les:1,me:1,te:1,nos:1,os:1,ya:1,no:1,yo:1,tu:1,mi:1,mis:1,tus:1,sus:1,del:1,que:1,pero:1,como:1,esta:1,este:1,esto:1,esa:1,ese:1,eso:1,cada:1,todo:1,todos:1,otra:1,otro:1,bien:1,mal:1,muy:1,hoy:1,dos:1,tres:1,vez:1};
function normTranscriptText(s){ return String(s||'').toLowerCase().replace(/[^a-z0-9\u00c0-\u00ff\u0100-\u024f\u1e00-\u1eff ]/g,'').replace(/\s+/g,' ').trim(); }
function isTruncatedAccentWord(tok){
  if(!tok||TRANSCRIPT_STOP_WORDS[tok]) return null;
  for(var i=0;i<TRANSCRIPT_ACCENT_WORDS.length;i++){
    var w=TRANSCRIPT_ACCENT_WORDS[i];
    if(w.length>tok.length&&w.indexOf(tok)===0&&'áéíóúüñ'.indexOf(w.charAt(tok.length))>=0) return w;
  }
  return null;
}
function scanAccentTruncationsInWords(words){
  var out=[];
  (words||[]).forEach(function(w){
    var tok=normWord(w.word);
    if(!tok) return;
    var expect=isTruncatedAccentWord(tok);
    if(expect) out.push({word:String(w.word).trim(),expect:expect,start:w.start||0,end:w.end||0});
  });
  return out;
}
function scanAccentTruncationsInText(text){
  var out=[];
  String(text||'').split(/\s+/).forEach(function(raw){
    var tok=normWord(raw);
    if(!tok) return;
    var expect=isTruncatedAccentWord(tok);
    if(expect) out.push({word:raw.trim(),expect:expect});
  });
  return out;
}
function checkTranscriptChunk(j, expectWords){
  var out={suspect:false,reasons:[],flagged:[],segWords:0,wordWords:0,topWords:0};
  if(!j||typeof j!=='object') return out;
  var segText='', wordText='', topText='';
  if(j.segments&&j.segments.length) segText=j.segments.map(function(s){ return String(s.text||''); }).join(' ');
  if(j.words&&j.words.length) wordText=j.words.map(function(w){ return String(w.word||''); }).join(' ');
  if(j.text) topText=String(j.text);
  var sn=normTranscriptText(segText), wn=normTranscriptText(wordText), tn=normTranscriptText(topText);
  out.segWords=sn?sn.split(' ').length:0;
  out.wordWords=wn?wn.split(' ').length:0;
  out.topWords=tn?tn.split(' ').length:0;
  function countMismatch(a,b){ if(!a||!b) return false; var d=Math.abs(a-b); return d>Math.max(2,Math.round(0.05*Math.max(a,b))); }
  if(j.segments&&j.segments.length&&j.words&&j.words.length&&countMismatch(out.segWords,out.wordWords)){ out.suspect=true; out.reasons.push('segments-words-count '+out.segWords+' vs '+out.wordWords); }
  if(j.segments&&j.segments.length&&j.text&&countMismatch(out.segWords,out.topWords)){ out.suspect=true; out.reasons.push('segments-text-count '+out.segWords+' vs '+out.topWords); }
  if(j.words&&j.words.length&&j.text&&countMismatch(out.wordWords,out.topWords)){ out.suspect=true; out.reasons.push('words-text-count '+out.wordWords+' vs '+out.topWords); }
  if(j.words&&j.words.length){ out.flagged=scanAccentTruncationsInWords(j.words); }
  else if(segText){ out.flagged=scanAccentTruncationsInText(segText); }
  if(out.flagged.length){ out.suspect=true; out.reasons.push(out.flagged.length+' truncated word(s): '+out.flagged.map(function(f){ return f.word+'→'+f.expect; }).join(', ')); }
  if(expectWords!==false&&j.segments&&j.segments.length&&!(j.words&&j.words.length)){ out.suspect=true; out.reasons.push('no word timestamps'); }
  return out;
}
function guardTranscribe(key, blob, fname){
  return groqTranscribeBlob(key, blob, fname).then(function(res){
    if(!res.ok) return {res:res, chk:null, note:null};
    var chk=checkTranscriptChunk(res.j);
    if(!chk.suspect) return {res:res, chk:chk, note:null};
    return groqTranscribeBlob(key, blob, fname).then(function(res2){
      if(res2.ok){
        var chk2=checkTranscriptChunk(res2.j);
        if(!chk2.suspect) return {res:res2, chk:chk2, note:{status:'retried-clean', flagged:chk.flagged, reasons:chk.reasons}};
        return groqTranscribeBlob(key, blob, fname, true).then(function(res3){
          if(res3.ok&&res3.j&&res3.j.segments&&res3.j.segments.length) return {res:res3, chk:checkTranscriptChunk(res3.j, false), note:{status:'retried-text-only', flagged:chk.flagged, reasons:chk.reasons}};
          return {res:res, chk:chk, note:{status:'retry-failed', flagged:chk.flagged, reasons:chk.reasons}};
        }, function(){ return {res:res, chk:chk, note:{status:'retry-failed', flagged:chk.flagged, reasons:chk.reasons}}; });
      }
      return {res:res, chk:chk, note:{status:'retry-failed', flagged:chk.flagged, reasons:chk.reasons}};
    }, function(){ return {res:res, chk:chk, note:{status:'retry-failed', flagged:chk.flagged, reasons:chk.reasons}}; });
  });
}
"""

HELPERS = HELPERS.replace('__DICT__', DICT_JS)

# --- replacements: (old, new) — each old must occur exactly once per file ---
R = []

R.append((
"""function groqTranscribeBlob(key, blob, fname){
  var fd = new FormData();
  fd.append('file', blob, fname);
  fd.append('model', 'whisper-large-v3-turbo');
  fd.append('response_format', 'verbose_json');
  fd.append('timestamp_granularities[]', 'segment');
  fd.append('timestamp_granularities[]', 'word');""",
"""function groqTranscribeBlob(key, blob, fname, textOnly){
  var fd = new FormData();
  fd.append('file', blob, fname);
  fd.append('model', 'whisper-large-v3-turbo');
  fd.append('response_format', 'verbose_json');
  fd.append('timestamp_granularities[]', 'segment');
  /* TRANSCRIPT GUARD (FIX 2026-11-27): textOnly = text-only retry — word
     timestamps dropped, so a second garbled attempt falls back to clean
     segment text instead of garbled words. */
  if(!textOnly) fd.append('timestamp_granularities[]', 'word');"""))

R.append((
"""    .then(function(r){ return r.text().then(function(t){ var j = null; try{ j = JSON.parse(t); }catch(e){} return {ok:r.ok, status:r.status, j:j, raw:t}; }); });
}
$('btnTranscribeApi').addEventListener('click', function(){""",
"""    .then(function(r){ return r.text().then(function(t){ var j = null; try{ j = JSON.parse(t); }catch(e){} return {ok:r.ok, status:r.status, j:j, raw:t}; }); });
}
""" + HELPERS + """$('btnTranscribeApi').addEventListener('click', function(){"""))

R.append((
"""  var CHUNK = 180; /* 3 minute */""",
"""  var CHUNK = 180; /* 3 minute */
  var suspects=[]; /* TRANSCRIPT GUARD: per-chunk suspect records (see guardTranscribe) */"""))

R.append((
"""    S.allWords = words || [];
    S.windows = buildWindows(segs, words);
    buildCapChunks();""",
"""    S.allWords = words || [];
    S.windows = buildWindows(segs, words);
    /* TRANSCRIPT GUARD — final scan (backstop): a truncated word that slipped
       through the chunk checks (identical truncation in segments+words) is
       caught here on the finished windows, with its window timecode. */
    var _finalSuspects=[];
    S.windows.forEach(function(w){
      var _f=scanAccentTruncationsInText(w.text);
      if(_f.length) _finalSuspects.push({status:'final-scan',tc:tc(w.start),start:w.start,end:w.end,flagged:_f});
    });
    if(suspects.length||_finalSuspects.length){ S.winReport.transcriptSuspect=suspects.concat(_finalSuspects); }
    var _unresolved=(S.winReport.transcriptSuspect||[]).filter(function(s){ return s.status!=='retried-clean'; });
    var _suspectWarn=_unresolved.length?(' · ⚠ '+_unresolved.length+' transcript suspect item(s) — check words at '+_unresolved.map(function(s){ return s.tc||'?'; }).join(', ')):((S.winReport.transcriptSuspect||[]).length?(' · ✓ '+(S.winReport.transcriptSuspect||[]).length+' suspect chunk(s) fixed by retry'):'');
    buildCapChunks();"""))

R.append((
""" + (S.audioLang ? ' \\u00b7 Language: ' + (S.audioLang==='es'?'Spanish':S.audioLang==='en'?'English':S.audioLang) + ' \\u2014 captions will be in that same language' : ''));""",
""" + _suspectWarn + (S.audioLang ? ' \\u00b7 Language: ' + (S.audioLang==='es'?'Spanish':S.audioLang==='en'?'English':S.audioLang) + ' \\u2014 captions will be in that same language' : ''));"""))

R.append((
"""      var blob = encodeWavChunk(buf, off, Math.min(dur, off + CHUNK));
      groqTranscribeBlob(key, blob, 'chunk-' + (i + 1) + '.wav').then(function(res){
        if(!res.ok){ failWith(res.status, res.j, res.raw); return; }
        collect(res, off, allSegs, allWords);""",
"""      var blob = encodeWavChunk(buf, off, Math.min(dur, off + CHUNK));
      guardTranscribe(key, blob, 'chunk-' + (i + 1) + '.wav').then(function(out){
        if(!out.res.ok){ failWith(out.res.status, out.res.j, out.res.raw); return; }
        if(out.note){ out.note.chunk=i+1; out.note.tc=tc(off); out.note.start=off; out.note.end=Math.min(dur, off+CHUNK); (out.note.flagged||[]).forEach(function(f){ f.start=(f.start||0)+off; f.end=(f.end||0)+off; }); suspects.push(out.note); }
        collect(out.res, off, allSegs, allWords);"""))

R.append((
"""    groqTranscribeBlob(key, S.audioFile, S.audioFile.name || 'audio.mp3').then(function(res){
      if(!res.ok){ failWith(res.status, res.j, res.raw); return; }
      var segs = [], words = []; collect(res, 0, segs, words); finish(segs, words);
    }).catch(netFail);""",
"""    guardTranscribe(key, S.audioFile, S.audioFile.name || 'audio.mp3').then(function(out){
      if(!out.res.ok){ failWith(out.res.status, out.res.j, out.res.raw); return; }
      var segs = [], words = [];
      if(out.note){ out.note.chunk=1; out.note.tc=tc(0); out.note.start=0; out.note.end=0; (out.note.flagged||[]).forEach(function(f){ f.start=f.start||0; f.end=f.end||0; }); suspects.push(out.note); }
      collect(out.res, 0, segs, words); finish(segs, words);
    }).catch(netFail);"""))


def grab(name, src):
    i = src.index('function ' + name)
    d = 0
    for j in range(i, len(src)):
        if src[j] == '{':
            d += 1
        elif src[j] == '}':
            d -= 1
            if d == 0:
                return src[i:j + 1]
    return src[i:]


G10_INDEX = {
    'buildWindows': 'ab6e7123245e0abf58e703364db0710d',
    'placeImageFile': 'b67663f9c55a061b5b36643868050ab7',
    'extendLastWindowToAudio': '1aa6189893f9d40c2e02d045496c7973',
    'buildCapChunks': '6816c5c0cbdfebe878b1c493ce4b2f83',
}

for path in (TEAM, ADMIN):
    with open(path, encoding='utf-8') as f:
        src = f.read()
    orig = src
    if 'TRANSCRIPT GUARD (FIX 2026-11-27' in src:
        print(path, ': ALREADY PATCHED — aborting')
        sys.exit(1)
    g10_before = {k: hashlib.md5(grab(k, src).encode()).hexdigest() for k in G10_INDEX}
    for old, new in R:
        n = src.count(old)
        if n != 1:
            print('FAIL anchor count=%d in %s:\n%s' % (n, path, old[:120]))
            sys.exit(1)
        src = src.replace(old, new)
    g10_after = {k: hashlib.md5(grab(k, src).encode()).hexdigest() for k in G10_INDEX}
    for k in G10_INDEX:
        if g10_before[k] != G10_INDEX[k] or g10_after[k] != G10_INDEX[k]:
            print('FAIL G10 %s changed in %s (before %s after %s want %s)' % (k, path, g10_before[k], g10_after[k], G10_INDEX[k]))
            sys.exit(1)
    with open(path, 'w', encoding='utf-8') as f:
        f.write(src)
    print('PATCHED', path, '| bytes', len(orig), '->', len(src))

print('OK — both builds patched, G10 intact')
