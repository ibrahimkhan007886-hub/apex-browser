# GROQ 429 RESILIENCE FIX -- 2026-11-27 (user order 23:22 PST: "future me
# koi 40 transcribe bhi nikale to ye error nahi aana chahiye").
# Applies to BOTH live builds (Team + Admin), fail-closed:
# every anchor must occur exactly once per file (or the script aborts
# without writing anything); the two transcribe IPC handlers are replaced
# by span (start marker -> matching "\n});") with sanity checks.
# Run: python3 patch.py
# Verifies after patching: markers present in both builds + G10 protected
# functions (buildWindows, placeImageFile, extendLastWindowToAudio,
# buildCapChunks, createCapCutDraft) byte-identical via md5.
# NOTE: a background worker added a TRANSITION APPLY ALL line to MEMORY.md
# while this patch was being written — that is Mr Video Agent's area (G11),
# NOT touched here.
import hashlib
import sys

TEAM_HTML = '/home/hatch/workspace/your_files/apex-team-build/index.html'
ADMIN_HTML = '/home/hatch/workspace/your_files/apex-admin-build/index.html'
TEAM_MAIN = '/home/hatch/workspace/your_files/apex-team-build/main.js'
ADMIN_MAIN = '/home/hatch/workspace/your_files/apex-admin-build/main.js'

# ================= main.js: shared helpers =================
MAIN_HELPERS = r"""// ---- GROQ 429 RESILIENCE (FIX 2026-11-27, user order 23:22 PST: "future me
// koi 40 transcribe bhi nikale to ye error nahi aana chahiye") ----
// Groq free tier: whisper-large-v3-turbo = 7,200 audio-seconds/hour PER
// Groq account (not per key). 40 x 30-min transcribes = ~72,000 sec =
// 10x the hourly quota — NO code can promise that on the free tier; it
// needs separate Groq accounts (separate orgs) or the Dev Tier. What code
// CAN do: (1) ROTATION — Key 1 quota over -> Key 2 -> Key 3 ... (only
// helps when keys are from DIFFERENT Groq accounts; same account's keys
// share one 7,200/hour); (2) read Groq's own "try again in XmXXs" and
// wait that long instead of retrying into the same wall; (3) fall back
// to whisper-large-v3 (non-turbo, separate 7,200 ASPH allowance) on ASPH
// 429 only — ~2x headroom; (4) never truncate the Groq error, so the
// wait time survives to the UI. Key VALUES are never logged or returned
// — only slot numbers ("Key 1".."Key 5"). ----
var GROQ_TURBO_MODEL = 'whisper-large-v3-turbo';
var GROQ_FALLBACK_MODEL = 'whisper-large-v3';
var GROQ_ERR_MAX = 4000; // full Groq error kept (a rate-limit message is ~400 chars); the cap only guards pathological payloads
function groqWaitText(sec){
  sec = Math.max(0, Math.ceil(sec || 0));
  if (sec < 60) return sec + ' sec';
  var m = Math.floor(sec / 60), s = sec % 60;
  if (m < 60) return s ? (m + ' min ' + s + ' sec') : (m + ' min');
  return Math.floor(m / 60) + ' hour ' + (m % 60) + ' min';
}
function groqRetryAfterSec(json, res){
  // Groq message: "Rate limit reached ... Please try again in 5m12s."
  // or "Please try again in 42s." Also honour a retry-after header.
  var secs = 0;
  try{
    var h = res && res.headers && typeof res.headers.get === 'function' ? res.headers.get('retry-after') : null;
    if (h){ var hv = parseInt(String(h).trim(), 10); if (!isNaN(hv) && hv > 0) secs = hv; }
  }catch(e){}
  try{
    var msg = json && json.error && json.error.message ? String(json.error.message) : '';
    var m = msg.match(/try again in\s+(?:(\d+)\s*m(?:in)?\s*)?(\d+(?:\.\d+)?)\s*s/i);
    if (m) secs = Math.max(secs, (parseInt(m[1] || '0', 10) * 60) + Math.ceil(parseFloat(m[2])));
    else {
      var m2 = msg.match(/try again in\s+(\d+)\s*m(?:in)?/i);
      if (m2) secs = Math.max(secs, parseInt(m2[1], 10) * 60);
      else {
        var m3 = msg.match(/retry[- ]after\s+(\d+)\s*s/i);
        if (m3) secs = Math.max(secs, parseInt(m3[1], 10));
      }
    }
  }catch(e){}
  return secs;
}
function groqFullError(status, json){
  var s = JSON.stringify(json || {});
  if (s.length > GROQ_ERR_MAX) s = s.slice(0, GROQ_ERR_MAX);
  return 'Groq error ' + status + ': ' + s;
}
// Same order + dedupe as groqKeysFrom, but keeps the SLOT number ("Key 1"
// .."Key 5") so the UI can show which key was used. Values never leave.
function groqKeysLabeled(args){
  var out = [];
  var names = ['groqKey', 'groqKey2', 'groqKey3', 'groqKey4', 'groqKey5'];
  var argKeys = [args && args.key, args && args.key2, args && args.key3, args && args.key4, args && args.key5];
  for (var i = 0; i < names.length; i++){
    var k = String(argKeys[i] || store.get(names[i], '')).trim();
    if (k && out.every(function(e){ return e.key !== k; })) out.push({ no: i + 1, key: k });
  }
  return out;
}
// One model, all keys in order. Returns {ok, status, data, json, model,
// retryAfterSec, keyUsed, triedKeys, netErr}. keyUsed = slot number of
// the key that succeeded (0 if none); triedKeys = slot numbers that got
// 429 before the result. Non-429 errors return at once (no rotation —
// a wrong key stays wrong on every key).
async function groqTryModel(labeled, makeForm, model){
  var lastRetryAfter = 0, lastJson = null, triedKeys = [];
  for (let ki = 0; ki < labeled.length; ki++){
    try{
      var form = makeForm(model);
      var res = await fetch(GROQ_URL, { method: 'POST', headers: { Authorization: 'Bearer ' + labeled[ki].key }, body: form });
      var json = await res.json().catch(() => null);
      if (res.ok) return { ok: true, status: 200, data: json, json: json, model: model, retryAfterSec: 0, keyUsed: labeled[ki].no, triedKeys: triedKeys };
      lastJson = json;
      if (res.status === 429){
        triedKeys.push(labeled[ki].no);
        var ra = groqRetryAfterSec(json, res);
        if (ra > lastRetryAfter) lastRetryAfter = ra;
        if (ki + 1 < labeled.length){ await sleepMs(5000); continue; }
        return { ok: false, status: 429, data: null, json: json, model: model, retryAfterSec: lastRetryAfter, keyUsed: 0, triedKeys: triedKeys };
      }
      return { ok: false, status: res.status, data: null, json: json, model: model, retryAfterSec: 0, keyUsed: 0, triedKeys: triedKeys };
    }catch(err){
      if (ki + 1 < labeled.length) continue;
      return { ok: false, status: 0, data: null, json: null, model: model, retryAfterSec: 0, keyUsed: 0, triedKeys: triedKeys, netErr: err };
    }
  }
  return { ok: false, status: 429, data: null, json: lastJson, model: model, retryAfterSec: lastRetryAfter, keyUsed: 0, triedKeys: triedKeys };
}
"""

# ================= main.js: new groq-transcribe handler =================
NEW_TRANSCRIBE = r"""ipcMain.handle('groq-transcribe', async (_e, args) => {
  // GROQ 429 RESILIENCE: rotation + model fallback + full error (helpers above).
  const labeled = groqKeysLabeled(args);
  const filePath = args && args.filePath;
  const fileName = (args && args.fileName) || 'chunk.wav';
  const language = (args && args.language) || ''; // khali = Whisper auto-detect (Spanish audio = Spanish, English = English)
  if (!labeled.length) return { ok: false, status: 0, error: 'No Groq key — save the key in Settings' };
  if (!filePath || !fs.existsSync(filePath)) return { ok: false, status: 0, error: 'Audio chunk file not found: ' + filePath };
  const stat = fs.statSync(filePath);
  if (!stat.size) return { ok: false, status: 0, error: 'audio chunk is empty — a 0-byte file was sent, try again' };
  if (stat.size > 25 * 1024 * 1024) return { ok: false, status: 413, error: '413 = Chunk is over 25 MB (' + Math.round(stat.size / 1048576) + ' MB) — send a smaller chunk' };
  function makeForm(model){
    // Native (Undici) FormData + Blob: npm form-data + Node fetch se multipart
    // toot jata tha (Groq: multipart NextPart EOF, HTTP 400), isliye yahi use karo.
    const form = new FormData();
    form.append('file', new Blob([fs.readFileSync(filePath)], { type: 'audio/wav' }), fileName);
    form.append('model', model);
    form.append('response_format', 'verbose_json');
    form.append('timestamp_granularities[]', 'word');
    form.append('timestamp_granularities[]', 'segment');
    if (language) form.append('language', language);
    return form;
  }
  var r = await groqTryModel(labeled, makeForm, GROQ_TURBO_MODEL);
  if (r.ok) return { ok: true, status: 200, data: r.data, modelUsed: r.model, fallback: false, keyUsed: r.keyUsed, triedKeys: r.triedKeys };
  if (r.status === 429){
    // Turbo quota is per Groq account — whisper-large-v3 (non-turbo) has a
    // SEPARATE 7,200 ASPH allowance. Retry the same chunk there (429 only).
    var r2 = await groqTryModel(labeled, makeForm, GROQ_FALLBACK_MODEL);
    if (r2.ok) return { ok: true, status: 200, data: r2.data, modelUsed: r2.model, fallback: true, keyUsed: r2.keyUsed, triedKeys: r2.triedKeys };
    var ra = Math.max(r.retryAfterSec || 0, r2.retryAfterSec || 0);
    return { ok: false, status: 429, error: 'Groq limit (429) on all ' + labeled.length + ' Groq key(s), turbo + whisper-large-v3 — wait ' + (ra ? groqWaitText(ra) : 'a while') + ' and try again. Rotation only helps when keys are from DIFFERENT Groq accounts — same-account keys share one 7,200 audio-sec/hour limit.', retryAfterSec: ra, fallbackAttempted: true, keysTried: r.triedKeys, detail: groqFullError(429, r.json) };
  }
  if (r.status === 0) return { ok: false, status: 0, error: 'Network error: ' + ((r.netErr && r.netErr.message) || r.netErr || 'request failed') };
  return { ok: false, status: r.status, error: groqFullError(r.status, r.json), retryAfterSec: r.retryAfterSec || 0 };
});"""

# ================= main.js: new groq-transcribe-blob handler =================
NEW_TRANSCRIBE_BLOB = r"""ipcMain.handle('groq-transcribe-blob', async (_e, args) => {
  // GROQ 429 RESILIENCE: rotation + model fallback + full error (helpers above).
  const labeled = groqKeysLabeled(args);
  if (!labeled.length) return { ok: false, status: 0, error: 'No Groq key' };
  const buf = args && args.buffer ? Buffer.from(args.buffer) : null;
  if (!buf || !buf.length) return { ok: false, status: 0, error: 'Audio chunk is empty' };
  if (buf.length > 25 * 1024 * 1024) return { ok: false, status: 413, error: '413 = Chunk is over 25 MB' };
  const lang = (args && args.language) || '';
  const fname = (args && args.fileName) || 'chunk.wav';
  // 0-byte guard upar hai ('Audio chunk is empty'). Native FormData + Blob:
  // npm form-data + Node fetch se multipart toot jata tha (Groq 400 NextPart EOF).
  function makeForm(model){
    const form = new FormData();
    form.append('file', new Blob([buf], { type: 'audio/wav' }), fname);
    form.append('model', model);
    form.append('response_format', 'verbose_json');
    form.append('timestamp_granularities[]', 'word');
    form.append('timestamp_granularities[]', 'segment');
    if (lang) form.append('language', lang);
    return form;
  }
  var r = await groqTryModel(labeled, makeForm, GROQ_TURBO_MODEL);
  if (r.ok) return { ok: true, status: 200, data: r.data, modelUsed: r.model, fallback: false, keyUsed: r.keyUsed, triedKeys: r.triedKeys };
  if (r.status === 429){
    // Turbo quota is per Groq account — whisper-large-v3 (non-turbo) has a
    // SEPARATE 7,200 ASPH allowance. Retry the same chunk there (429 only).
    var r2 = await groqTryModel(labeled, makeForm, GROQ_FALLBACK_MODEL);
    if (r2.ok) return { ok: true, status: 200, data: r2.data, modelUsed: r2.model, fallback: true, keyUsed: r2.keyUsed, triedKeys: r2.triedKeys };
    var ra = Math.max(r.retryAfterSec || 0, r2.retryAfterSec || 0);
    return { ok: false, status: 429, error: 'Groq limit (429) on all ' + labeled.length + ' Groq key(s), turbo + whisper-large-v3 — wait ' + (ra ? groqWaitText(ra) : 'a while') + ' and try again. Rotation only helps when keys are from DIFFERENT Groq accounts — same-account keys share one 7,200 audio-sec/hour limit.', retryAfterSec: ra, fallbackAttempted: true, keysTried: r.triedKeys, detail: groqFullError(429, r.json) };
  }
  if (r.status === 0) return { ok: false, status: 0, error: 'Network error: ' + ((r.netErr && r.netErr.message) || r.netErr || 'request failed') };
  return { ok: false, status: r.status, error: groqFullError(r.status, r.json), retryAfterSec: r.retryAfterSec || 0 };
});"""

# ================= index.html: 429 helpers =================
HTML_HELPERS = r"""/* ---- GROQ 429 RESILIENCE (FIX 2026-11-27, user order 23:22 PST) ----
   Groq free tier: whisper-large-v3-turbo = 7,200 audio-seconds/hour PER
   Groq account (not per key). 40 x 30-min transcribes = ~72,000 sec =
   10x the hourly quota — no code can promise that on the free tier; it
   needs separate Groq accounts (separate orgs) or the Dev Tier. What
   code CAN do: (1) ROTATION — Key 1 quota over -> Key 2 -> Key 3 ...
   (visible in the status line + a toast, so the user SEES it working;
   only helps when keys are from DIFFERENT Groq accounts); (2) read
   Groq's own "try again in XmXXs" and block retry until it passes;
   (3) fall back to whisper-large-v3 (non-turbo, separate 7,200 ASPH
   allowance) on ASPH 429 only; (4) resume from the failed chunk instead
   of re-sending done chunks; (5) never truncate the Groq error; (6) warn
   when Key 2/3 is typed but not saved (Electron rotation reads SAVED
   keys only). ---- */
function groqWaitParse(msg){
  var m = String(msg||'').match(/try again in\s+(?:(\d+)\s*m(?:in)?\s*)?(\d+(?:\.\d+)?)\s*s/i);
  if(m) return (parseInt(m[1]||'0',10)*60)+Math.ceil(parseFloat(m[2]));
  var m2 = String(msg||'').match(/try again in\s+(\d+)\s*m(?:in)?/i);
  if(m2) return parseInt(m2[1],10)*60;
  var m3 = String(msg||'').match(/retry[- ]after\s+(\d+)\s*s/i);
  if(m3) return parseInt(m3[1],10);
  return 0;
}
function groqWaitFmt(sec){
  sec = Math.max(0, Math.ceil(sec||0));
  if(sec < 60) return sec + ' sec';
  var m = Math.floor(sec/60), s = sec % 60;
  if(m < 60) return s ? (m + ' min ' + s + ' sec') : (m + ' min');
  return Math.floor(m/60) + ' hour ' + (m%60) + ' min';
}
function groqFreeTierNote(){
  return 'Free-tier limit: 7,200 audio-seconds/hour per Groq account (not per key). 40 x 30-min transcribes = ~72,000 sec — 10x the hourly limit. This app now rotates keys, falls back to whisper-large-v3 (a separate 7,200/hour) and resumes from the failed chunk, but 40/hour still needs separate Groq accounts or the Dev Tier.';
}
function groqWaitLeft(){
  if(!S._groqWaitUntil) return 0;
  return Math.max(0, Math.ceil((S._groqWaitUntil - Date.now())/1000));
}
function groqRotationText(triedKeys, keyUsed){
  if(!triedKeys || !triedKeys.length || !keyUsed) return '';
  var from = triedKeys.map(function(n){ return 'Key ' + n; }).join(', ');
  return from + ' quota khatam \u2192 Key ' + keyUsed + ' use kar raha hoon';
}
function trResumeKey(file, dur){
  var n = '', s = 0;
  try{ n = file && file.name || ''; s = file && file.size || 0; }catch(e){}
  return 'tr:' + n + ':' + s + ':' + Math.round(dur || 0);
}
/* GROQ 429 RESILIENCE — unsaved Key 2-5 warning: in the Electron app the
   rotation reads SAVED keys only (electron-store). A key typed into the
   box but never saved is never sent — the user thinks they have 3 keys
   and wonders why 429 keeps coming. */
function groqKeyUnsavedCheck(n){
  var inp = $('groqKeyInput' + n); if(!inp) return;
  var typed = cleanGroqKey(inp.value);
  var saved = cleanGroqKey(S['groqKey' + n] || '');
  var msg = '', isWarn = false;
  if(typed && typed !== saved){ msg = '\u26a0 Not saved yet \u2014 press Save Key ' + n + ' or rotation will not use this key'; isWarn = true; }
  else if(saved){ msg = '\u2713 Key ' + n + ' saved \u2014 it stays after refresh, rotation: Key 1 \u2192 2 \u2192 3 \u2192 4 \u2192 5'; }
  else return;
  if(n === 2) groqKeyStatus2(msg, isWarn);
  else groqKeyStatusN(n, msg, isWarn);
}
"""

# ---- index.html replacements: (old, new, scope) scope = 'both'|'team'|'admin' ----
R_HTML = []

# H1 — groqStatusMeaning(429): honest limit text (per-build wording differs)
R_HTML.append((
"""  if(status===429) return '429 = Limit used up / too many requests — wait a while and try again, or check your limit at console.groq.com.';""",
"""  if(status===429) return '429 = Groq free-tier limit \\u2014 7,200 audio-seconds per hour per Groq account (not per key). Wait for the time Groq gives below, then press Transcribe once. Keys from the same Groq account share one limit, so switching keys does not help; a key from a different Groq account has a fresh limit.';""",
'team'))
R_HTML.append((
"""  if(status===429) return '429 = Limit used up / too many requests — wait a while and try again, or check your usage/limit at console.groq.com.';""",
"""  if(status===429) return '429 = Groq free-tier limit \\u2014 7,200 audio-seconds per hour per Groq account (not per key). Wait for the time Groq gives below, then press Transcribe once. Keys from the same Groq account share one limit, so switching keys does not help; a key from a different Groq account has a fresh limit.';""",
'admin'))

# H2 — helpers after groqBodyDetail
R_HTML.append((
"""  if(!parts.length && raw) parts.push('Groq response: '+String(raw).slice(0,400));
  return parts.join('\\n');
}""",
"""  if(!parts.length && raw) parts.push('Groq response: '+String(raw).slice(0,400));
  return parts.join('\\n');
}
""" + HTML_HELPERS.rstrip('\n'),
'both'))

# H3 — groqTranscribeBlob: read rotation/fallback/wait metadata from shim headers
R_HTML.append((
"""    .then(function(r){ return r.text().then(function(t){ var j = null; try{ j = JSON.parse(t); }catch(e){} return {ok:r.ok, status:r.status, j:j, raw:t}; }); });""",
"""    .then(function(r){ return r.text().then(function(t){ var j = null; try{ j = JSON.parse(t); }catch(e){} var _h = function(n){ try{ return r.headers && r.headers.get ? r.headers.get(n) : null; }catch(e){ return null; } }; var _tk = _h('x-apex-tried'); return {ok:r.ok, status:r.status, j:j, raw:t, modelUsed:_h('x-apex-model')||'', fallback:_h('x-apex-fallback')==='1', keyUsed:parseInt(_h('x-apex-key')||'0',10)||0, triedKeys:(_tk||'').split(',').filter(Boolean).map(function(x){ return parseInt(x,10); }).filter(function(x){ return x>0; }), retryAfterSec:((j&&j.error&&j.error.retryAfterSec)||parseInt(_h('x-apex-retry-after')||'0',10)||0)}; }); });""",
'both'))

# H4 — shim: pass rotation/fallback/wait metadata through to the renderer
R_HTML.append((
"""      return file.arrayBuffer().then(function(buf){
        return window.apexAPI.transcribeBlob({buffer: buf, fileName: file.name||'chunk.wav', language: lang, key: key});
      }).then(function(r){
        if(r.ok) return new Response(JSON.stringify(r.data), {status:200, headers:{'Content-Type':'application/json'}});
        return new Response(JSON.stringify({error:{message:r.error||'Groq error', code:'groq_error'}}), {status:r.status||500, headers:{'Content-Type':'application/json'}});
      });""",
"""      return file.arrayBuffer().then(function(buf){
        return window.apexAPI.transcribeBlob({buffer: buf, fileName: file.name||'chunk.wav', language: lang, key: key});
      }).then(function(r){
        /* GROQ 429 RESILIENCE: pass the main-process rotation/fallback/wait
           metadata through so the UI can show it (which key was used, how
           long Groq says to wait). Key VALUES never pass through here. */
        if(r.ok){
          var hdrs = {'Content-Type':'application/json'};
          if(r.modelUsed) hdrs['x-apex-model'] = r.modelUsed;
          if(r.fallback) hdrs['x-apex-fallback'] = '1';
          if(r.keyUsed) hdrs['x-apex-key'] = String(r.keyUsed);
          if(r.triedKeys && r.triedKeys.length) hdrs['x-apex-tried'] = r.triedKeys.join(',');
          return new Response(JSON.stringify(r.data), {status:200, headers: hdrs});
        }
        var eh = {'Content-Type':'application/json'};
        if(r.retryAfterSec) eh['x-apex-retry-after'] = String(r.retryAfterSec);
        if(r.fallbackAttempted) eh['x-apex-fallback'] = '1';
        return new Response(JSON.stringify({error:{message:r.error||'Groq error', code:'groq_error', retryAfterSec:r.retryAfterSec||0, keysTried:r.keysTried||[], fallbackAttempted:!!r.fallbackAttempted}}), {status:r.status||500, headers: eh});
      });""",
'both'))

# H5 — Settings rotation note: caveat in plain sight (per-build markup differs)
R_HTML.append((
"""    <p class="note" style="margin:4px 0 2px">Groq API Keys (3) — rotation Key 1 → 2 → 3, 429 par agli key.</p>""",
"""    <p class="note" style="margin:4px 0 2px">Groq API Keys (3) — rotation Key 1 → 2 → 3, 429 par agli key. Rotation works ONLY if the keys are from DIFFERENT Groq accounts — same account's keys share one 7,200 audio-sec/hour limit.</p>""",
'team'))
R_HTML.append((
"""<p class="set-help" id="helpGroq">5 keys — auto-rotates on 429. Paste → Test → Save. Keys stay saved after restart.</p>""",
"""<p class="set-help" id="helpGroq">5 keys — auto-rotates on 429. Paste → Test → Save. Keys stay saved after restart. Rotation works ONLY if the keys are from DIFFERENT Groq accounts — same account's keys share one 7,200 audio-sec/hour limit.</p>""",
'admin'))

# H6 — unsaved-key warning hooks (Key 2 + Keys 3-5, input + blur) + Settings open
R_HTML.append((
"""  gkIn2.addEventListener('input', function(){ var c = cleanGroqKey(gkIn2.value); if(c !== gkIn2.value) gkIn2.value = c; });""",
"""  gkIn2.addEventListener('input', function(){ var c = cleanGroqKey(gkIn2.value); if(c !== gkIn2.value) gkIn2.value = c; groqKeyUnsavedCheck(2); });""",
'both'))
R_HTML.append((
"""  gkIn2.addEventListener('blur', function(){ gkIn2.value = cleanGroqKey(gkIn2.value); });""",
"""  gkIn2.addEventListener('blur', function(){ gkIn2.value = cleanGroqKey(gkIn2.value); groqKeyUnsavedCheck(2); });""",
'both'))
R_HTML.append((
"""/* Groq Keys 3-5: same as Key 2 — spaces auto-trim on paste, stays hidden as password type */
[3,4,5].forEach(function(n){
  var inp = $('groqKeyInput'+n);
  if(S['groqKey'+n] && inp){ inp.value = S['groqKey'+n]; groqKeyStatusN(n, '\\u2713 Key ' + n + ' saved — it stays after refresh, rotation: Key 1 → 2 → 3 → 4 → 5'); }
  if(inp){
    inp.addEventListener('paste', function(){ setTimeout(function(){ inp.value = cleanGroqKey(inp.value); }, 0); });
    inp.addEventListener('input', function(){ var c = cleanGroqKey(inp.value); if(c !== inp.value) inp.value = c; });
    inp.addEventListener('blur', function(){ inp.value = cleanGroqKey(inp.value); });
  }
});""",
"""/* Groq Keys 3-5: same as Key 2 — spaces auto-trim on paste, stays hidden as password type */
[3,4,5].forEach(function(n){
  var inp = $('groqKeyInput'+n);
  if(S['groqKey'+n] && inp){ inp.value = S['groqKey'+n]; groqKeyStatusN(n, '\\u2713 Key ' + n + ' saved — it stays after refresh, rotation: Key 1 → 2 → 3 → 4 → 5'); }
  if(inp){
    inp.addEventListener('paste', function(){ setTimeout(function(){ inp.value = cleanGroqKey(inp.value); }, 0); });
    inp.addEventListener('input', function(){ var c = cleanGroqKey(inp.value); if(c !== inp.value) inp.value = c; groqKeyUnsavedCheck(n); });
    inp.addEventListener('blur', function(){ inp.value = cleanGroqKey(inp.value); groqKeyUnsavedCheck(n); });
  }
});""",
'both'))
R_HTML.append((
"""function openGroqSettings(){ $('groqSettings').classList.remove('hidden'); setTimeout(function(){ $('groqKeyInput').focus(); }, 30); }""",
"""function openGroqSettings(){ $('groqSettings').classList.remove('hidden'); [2,3,4,5].forEach(function(n){ groqKeyUnsavedCheck(n); }); setTimeout(function(){ $('groqKeyInput').focus(); }, 30); }""",
'both'))

# H7 — wait gate at Transcribe click
R_HTML.append((
"""  if(!S.audioFile){ setTrStatus('Upload audio in Step 1 first', 'err'); return; }
  S.groqKey = key;""",
"""  if(!S.audioFile){ setTrStatus('Upload audio in Step 1 first', 'err'); return; }
  /* GROQ 429 RESILIENCE: Groq's wait is still running — do not start (every
     early retry re-sends done chunks and burns the same quota). */
  var _waitLeft = groqWaitLeft();
  if(_waitLeft > 0){
    setTrStatus('\\u23f3 Groq limit \\u2014 wait ' + groqWaitFmt(_waitLeft) + ', then press Transcribe once', 'err');
    showErrBox('trErrorBox','trErrorDetail','Groq limit (429) \\u2014 wait ' + groqWaitFmt(_waitLeft) + ' before transcribing again.\\n' + groqFreeTierNote());
    return;
  }
  S.groqKey = key;""",
'both'))

# H8 — resume/rotation counters next to suspects
R_HTML.append((
"""  var CHUNK = 180; /* 3 minute */
  var suspects=[]; /* TRANSCRIPT GUARD: per-chunk suspect records (see guardTranscribe) */""",
"""  var CHUNK = 180; /* 3 minute */
  var suspects=[]; /* TRANSCRIPT GUARD: per-chunk suspect records (see guardTranscribe) */
  var _trFbChunks=0; /* GROQ 429 RESILIENCE: chunks that fell back to whisper-large-v3 */
  var _trRotations=[]; /* GROQ 429 RESILIENCE: visible rotation events, e.g. "Key 1 \\u2192 Key 2" */
  var _trLastKey=0; /* GROQ 429 RESILIENCE: slot number of the key used by the last chunk */
  var _trLastRotation=''; /* GROQ 429 RESILIENCE: last rotation text, kept in the status line */""",
'both'))

# H9a — finish(): clear resume state
R_HTML.append((
"""  function finish(segs, words){
    btn.disabled = false;""",
"""  function finish(segs, words){
    S._trResume = null; /* GROQ 429 RESILIENCE: run done — resume state cleared */
    btn.disabled = false;""",
'both'))

# H9b — finish(): fallback + rotation in the Done status line
R_HTML.append((
""" + _suspectWarn + (S.audioLang ? ' \\u00b7 Language: ' + (S.audioLang==='es'?'Spanish':S.audioLang==='en'?'English':S.audioLang) + ' \\u2014 captions will be in that same language' : ''));""",
""" + (_trFbChunks?(' \\u00b7 \\u21bb '+_trFbChunks+' chunk(s) used whisper-large-v3 (turbo limit hit \\u2014 separate allowance)'):'') + (_trRotations.length?(' \\u00b7 \\u21bb Rotation: '+_trRotations.join(', ')):'') + _suspectWarn + (S.audioLang ? ' \\u00b7 Language: ' + (S.audioLang==='es'?'Spanish':S.audioLang==='en'?'English':S.audioLang) + ' \\u2014 captions will be in that same language' : ''));""",
'both'))

# H10 — failWith(): 429 wait + all-keys-exhausted message + honest limit
R_HTML.append((
"""  function failWith(status, j, raw){
    btn.disabled = false; $('trProgWrap').classList.add('hidden');
    setTrStatus('\\u2717 Groq error \\u2014 HTTP ' + status, 'err');
    var d = groqStatusMeaning(status); var bd = groqBodyDetail(j, raw); if(bd) d += '\\n' + bd;
    showErrBox('trErrorBox','trErrorDetail', d);
  }""",
"""  function failWith(status, j, raw){
    btn.disabled = false; $('trProgWrap').classList.add('hidden');
    setTrStatus('\\u2717 Groq error \\u2014 HTTP ' + status, 'err');
    var d = groqStatusMeaning(status); var bd = groqBodyDetail(j, raw); if(bd) d += '\\n' + bd;
    if(status===429){
      /* GROQ 429 RESILIENCE: Groq's own wait time (from the error, or the
         main-process retryAfterSec) — retrying before it only burns quota.
         All keys tried: the IPC already rotated through every saved key. */
      var waitSec = (j && j.error && j.error.retryAfterSec) || groqWaitParse(bd) || 0;
      var _kt = (j && j.error && j.error.keysTried) || [];
      if(waitSec > 0){
        S._groqWaitUntil = Date.now() + waitSec*1000;
        d += '\\n\\u23f3 Wait ' + groqWaitFmt(waitSec) + ' before pressing Transcribe again \\u2014 retrying early burns the same quota and fails again. The app resumes from the failed chunk, so done chunks are not re-sent.';
      } else {
        d += '\\n\\u23f3 Wait a while before pressing Transcribe again \\u2014 retrying early burns the same quota and fails again. The app resumes from the failed chunk, so done chunks are not re-sent.';
      }
      d += '\\nSaari keys ka quota khatam ho gaya' + (_kt.length?(' (tried Key ' + _kt.join(', Key ') + ')'):'') + ' \\u2014 wait karo ya naye Groq account ki key lagao (alag account = fresh 7,200 audio-sec/hour). Rotation only helps when keys are from DIFFERENT Groq accounts \\u2014 same-account keys share one limit.';
      d += '\\n' + groqFreeTierNote();
      setTrStatus('\\u2717 Groq limit (429) \\u2014 saari keys ka quota khatam, wait ' + (waitSec>0?groqWaitFmt(waitSec):'a while') + ', phir Transcribe dabao', 'err');
    }
    showErrBox('trErrorBox','trErrorDetail', d);
  }""",
'both'))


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


def replace_handler(src, start_marker, new_block, path):
    """Replace one ipcMain.handle block: start marker -> matching '\n});'."""
    i = src.find(start_marker)
    if i < 0:
        print('FAIL handler start not found in %s: %s' % (path, start_marker[:70]))
        sys.exit(1)
    j = src.find('\n});', i)
    if j < 0:
        print('FAIL handler end not found in %s' % path)
        sys.exit(1)
    old = src[i:j + 4]
    for must in ('whisper-large-v3-turbo', 'slice(0, 300)'):
        if must not in old:
            print('FAIL handler block missing %r in %s' % (must, path))
            sys.exit(1)
    return src[:i] + new_block + src[j + 4:]


def replace_step_span(src, path):
    """Replace the decoded.then step-loop span (totalChunks -> step(0);)."""
    start_m = '    var totalChunks = Math.max(1, Math.ceil(dur / CHUNK));'
    i = src.find(start_m)
    if i < 0:
        print('FAIL step span start not found in %s' % path)
        sys.exit(1)
    end_m = '    step(0);'
    j = src.find(end_m, i)
    if j < 0:
        print('FAIL step span end not found in %s' % path)
        sys.exit(1)
    old = src[i:j + len(end_m)]
    for must in ("guardTranscribe(key, blob, 'chunk-'", 'failWith(out.res.status',
                 'collect(out.res, off, allSegs, allWords);', 'step(i + 1);'):
        if must not in old:
            print('FAIL step span missing %r in %s' % (must, path))
            sys.exit(1)
    new = r"""    var totalChunks = Math.max(1, Math.ceil(dur / CHUNK));
    var allSegs = [], allWords = [];
    /* GROQ 429 RESILIENCE — resume from the failed chunk: chunks that
       already succeeded are kept (in S._trResume) and NOT re-sent — each
       re-send used to burn ~180 sec of the same hourly quota again. The
       same File object + name + size + duration must match, so a
       different audio never reuses stale chunks. */
    var _audioKey = trResumeKey(S.audioFile, dur);
    var _resume = (S._trResume && S._trResume.file === S.audioFile && S._trResume.audioKey === _audioKey && S._trResume.totalChunks === totalChunks) ? S._trResume : null;
    var _done = _resume ? (_resume.done || {}) : {};
    if(_resume){ suspects = _resume.suspects || []; _trRotations = _resume.rotations || []; _trLastRotation = (_resume.rotations && _resume.rotations.length) ? _resume.rotations[_resume.rotations.length-1] : ''; }
    function step(i){
      if(i >= totalChunks){ finish(allSegs, allWords); return; }
      var off = i * CHUNK;
      if(_done[i] && _done[i].j){
        /* already transcribed — reuse, no Groq call, no quota spent */
        if(_done[i].modelUsed === 'whisper-large-v3') _trFbChunks++;
        collect({j:_done[i].j}, off, allSegs, allWords);
        setTrStatus('\u23f3 Chunk ' + (i + 1) + '/' + totalChunks + ' \u2014 already done, reusing (no quota used)' + (_trLastRotation ? ' \u00b7 \u21bb ' + _trLastRotation : ''));
        $('trProg').style.width = Math.round((i + 1) / totalChunks * 100) + '%';
        step(i + 1);
        return;
      }
      setTrStatus('\u23f3 Chunk ' + (i + 1) + '/' + totalChunks + ' \u2022 ' + fmt(Math.min(dur, off)) + ' done / total ' + fmt(dur) + ' \u2014 transcribing on Groq\u2026' + (_trLastRotation ? ' \u00b7 \u21bb ' + _trLastRotation : ''));
      $('trProg').style.width = Math.round(i / totalChunks * 100) + '%';
      var blob = encodeWavChunk(buf, off, Math.min(dur, off + CHUNK));
      guardTranscribe(key, blob, 'chunk-' + (i + 1) + '.wav').then(function(out){
        if(!out.res.ok){
          /* save resume state before failing — done chunks survive the 429 */
          S._trResume = {file:S.audioFile, audioKey:_audioKey, totalChunks:totalChunks, done:_done, suspects:suspects, rotations:_trRotations};
          failWith(out.res.status, out.res.j, out.res.raw); return;
        }
        _done[i] = {j:out.res.j, modelUsed:out.res.modelUsed || ''};
        if(out.res.modelUsed === 'whisper-large-v3') _trFbChunks++;
        /* GROQ 429 RESILIENCE — rotation VISIBLE: the main process rotated
           through keys inside this chunk call; show which key took over. */
        if(out.res.triedKeys && out.res.triedKeys.length && out.res.keyUsed){
          var _rot = groqRotationText(out.res.triedKeys, out.res.keyUsed);
          if(_rot && _rot !== _trLastRotation){
            _trLastRotation = _rot;
            _trRotations.push(_rot);
            toast('\u21bb ' + _rot);
          }
        }
        if(out.res.keyUsed) _trLastKey = out.res.keyUsed;
        if(out.note){ out.note.chunk=i+1; out.note.tc=tc(off); out.note.start=off; out.note.end=Math.min(dur, off+CHUNK); (out.note.flagged||[]).forEach(function(f){ f.start=(f.start||0)+off; f.end=(f.end||0)+off; }); suspects.push(out.note); }
        collect(out.res, off, allSegs, allWords);
        $('trProg').style.width = Math.round((i + 1) / totalChunks * 100) + '%';
        step(i + 1);
      }).catch(netFail);
    }
    step(0);"""
    return src[:i] + new + src[j + len(end_m):]


G10_INDEX_HTML = {
    'buildWindows': 'ab6e7123245e0abf58e703364db0710d',
    'placeImageFile': 'b67663f9c55a061b5b36643868050ab7',
    'extendLastWindowToAudio': '1aa6189893f9d40c2e02d045496c7973',
    'buildCapChunks': '6816c5c0cbdfebe878b1c493ce4b2f83',
}
G10_MAIN = {'createCapCutDraft': 'e8774a8850d57973920cd23e5d0ab64b'}


def apply_html(path, is_team):
    with open(path, encoding='utf-8') as f:
        src = f.read()
    orig = src
    if 'GROQ 429 RESILIENCE (FIX 2026-11-27' in src:
        print(path, ': ALREADY PATCHED — aborting')
        sys.exit(1)
    g10_before = {k: hashlib.md5(grab(k, src).encode()).hexdigest() for k in G10_INDEX_HTML}
    for old, new, scope in R_HTML:
        if scope == 'team' and not is_team:
            continue
        if scope == 'admin' and is_team:
            continue
        n = src.count(old)
        if n != 1:
            print('FAIL HTML anchor count=%d in %s:\n%s' % (n, path, old[:120]))
            sys.exit(1)
        src = src.replace(old, new)
    src = replace_step_span(src, path)
    g10_after = {k: hashlib.md5(grab(k, src).encode()).hexdigest() for k in G10_INDEX_HTML}
    for k in G10_INDEX_HTML:
        if g10_before[k] != G10_INDEX_HTML[k] or g10_after[k] != G10_INDEX_HTML[k]:
            print('FAIL G10 %s changed in %s (before %s after %s want %s)' % (k, path, g10_before[k], g10_after[k], G10_INDEX_HTML[k]))
            sys.exit(1)
    with open(path, 'w', encoding='utf-8') as f:
        f.write(src)
    print('PATCHED', path, '| bytes', len(orig), '->', len(src))


def apply_main(path):
    with open(path, encoding='utf-8') as f:
        src = f.read()
    orig = src
    if 'GROQ 429 RESILIENCE (FIX 2026-11-27' in src:
        print(path, ': ALREADY PATCHED — aborting')
        sys.exit(1)
    g10_before = {k: hashlib.md5(grab(k, src).encode()).hexdigest() for k in G10_MAIN}
    anchor = "// ---- Transcribe one audio chunk (file path + key) via Node fetch + FormData, NO CORS ----"
    n = src.count(anchor)
    if n != 1:
        print('FAIL main helpers anchor count=%d in %s' % (n, path))
        sys.exit(1)
    src = src.replace(anchor, MAIN_HELPERS.rstrip('\n') + '\n' + anchor, 1)
    src = replace_handler(src, "ipcMain.handle('groq-transcribe', async (_e, args) => {", NEW_TRANSCRIBE, path)
    src = replace_handler(src, "ipcMain.handle('groq-transcribe-blob', async (_e, args) => {", NEW_TRANSCRIBE_BLOB, path)
    g10_after = {k: hashlib.md5(grab(k, src).encode()).hexdigest() for k in G10_MAIN}
    for k in G10_MAIN:
        if g10_before[k] != G10_MAIN[k] or g10_after[k] != G10_MAIN[k]:
            print('FAIL G10 %s changed in %s (before %s after %s want %s)' % (k, path, g10_before[k], g10_after[k], G10_MAIN[k]))
            sys.exit(1)
    with open(path, 'w', encoding='utf-8') as f:
        f.write(src)
    print('PATCHED', path, '| bytes', len(orig), '->', len(src))


apply_html(TEAM_HTML, True)
apply_html(ADMIN_HTML, False)
apply_main(TEAM_MAIN)
apply_main(ADMIN_MAIN)
print('OK — both builds patched, G10 intact')
