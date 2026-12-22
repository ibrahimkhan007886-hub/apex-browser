
(function(){
  if(!window.apexAPI || !window.apexAPI.isElectron) return;
  // 1) Load the key from electron-store, fill the input + status
  window.addEventListener('DOMContentLoaded', function(){
    window.apexAPI.getGroqKey().then(function(k){
      if(k){
        var inp = document.getElementById('groqKeyInput');
        if(inp) inp.value = k;
        try{ if(typeof S!=='undefined') S.groqKey = k; }catch(e){}
        var st = document.getElementById('groqKeyStatus');
        if(st) st.textContent = '✓ Key saved (Electron app) — stays after restart, Transcribe direct (NO CORS)';
      }
    }).catch(function(){});
    // Also load Groq Key 2 from electron-store, fill the input + status
    if(window.apexAPI.getGroqKey2) window.apexAPI.getGroqKey2().then(function(k2){
      if(k2){
        var inp2 = document.getElementById('groqKeyInput2');
        if(inp2) inp2.value = k2;
        try{ if(typeof S!=='undefined') S.groqKey2 = k2; }catch(e){}
        var st2 = document.getElementById('groqKeyStatus2');
        if(st2) st2.textContent = '✓ Key 2 saved (Electron app) — it stays after refresh / PC restart';
      }
    }).catch(function(){});
    // Also load Groq Keys 3-5 from electron-store, fill the input + status
    [3,4,5].forEach(function(n){
      var fn = window.apexAPI['getGroqKey'+n];
      if(fn) fn().then(function(k){
        if(k){
          var inp = document.getElementById('groqKeyInput'+n);
          if(inp) inp.value = k;
          try{ if(typeof S!=='undefined') S['groqKey'+n] = k; }catch(e){}
          var st = document.getElementById('groqKeyStatus'+n);
          if(st) st.textContent = '✓ Key ' + n + ' saved (Electron app) — it stays after refresh / PC restart';
        }
      }).catch(function(){});
    });
    if(window.apexAPI.getPexelsKey) window.apexAPI.getPexelsKey().then(function(k){
      if(k){ var inp=document.getElementById('pexelsKeyInput'); if(inp) inp.value=k; try{ if(typeof S!=='undefined') S.pexelsKey=k; }catch(e){} var st=document.getElementById('pexelsKeyStatus'); if(st) st.textContent='✓ Pexels key saved (Electron app)'; }
    }).catch(function(){});
    if(window.apexAPI.getPixabayKey) window.apexAPI.getPixabayKey().then(function(k){
      if(k){ var inp=document.getElementById('pixabayKeyInput'); if(inp) inp.value=k; try{ if(typeof S!=='undefined') S.pixabayKey=k; }catch(e){} var st=document.getElementById('pixabayKeyStatus'); if(st) st.textContent='✓ Pixabay key saved (Electron app)'; }
    }).catch(function(){});
    if(window.apexAPI.getHeyGenKey) window.apexAPI.getHeyGenKey().then(function(k){
      if(k){ var inp2 = document.getElementById('heygenKeyInput'); if(inp2) inp2.value = k; try{ if(typeof S!=='undefined') S.heygenKey = k; }catch(e){} }
    }).catch(function(){});
  });
  // 2) On Save Key press, also save to electron-store
  document.addEventListener('click', function(ev){
    var b = ev.target && ev.target.closest ? ev.target.closest('#btnSaveKey, #btnGroqSave, #groqSave') : null;
    var inp = document.getElementById('groqKeyInput');
    if(b && inp && inp.value.trim()) window.apexAPI.saveGroqKey(inp.value.trim());
    var b2 = ev.target && ev.target.closest ? ev.target.closest('#btnSaveKey2') : null;
    var inp2 = document.getElementById('groqKeyInput2');
    if(b2 && inp2 && inp2.value.trim() && window.apexAPI.saveGroqKey2) window.apexAPI.saveGroqKey2(inp2.value.trim());
    [3,4,5].forEach(function(n){
      var bn = ev.target && ev.target.closest ? ev.target.closest('#btnSaveKey'+n) : null;
      var inpn = document.getElementById('groqKeyInput'+n);
      var fn = window.apexAPI['saveGroqKey'+n];
      if(bn && inpn && inpn.value.trim() && fn) fn(inpn.value.trim());
    });
  }, true);
  // 3) Route the Groq direct fetch via the main process — the renderer Chromium's CORS does not apply here
  var origFetch = window.fetch.bind(window);
  window.fetch = function(url, opts){
    var u = String(url||'');
    if(u.indexOf('api.groq.com')===-1) return origFetch(url, opts);
    var key = '';
    try{ key = (document.getElementById('groqKeyInput')||{}).value || (typeof S!=='undefined'?S.groqKey:'') || ''; }catch(e){}
    if(u.indexOf('/models')!==-1){
      return window.apexAPI.testGroqKey(key).then(function(r){
        if(r.ok) return new Response(JSON.stringify({data:[{id:'whisper-large-v3-turbo'}]}), {status:200, headers:{'Content-Type':'application/json'}});
        return new Response(JSON.stringify({error:{message:r.error||'Groq error', code:'groq_error'}}), {status:r.status||500, headers:{'Content-Type':'application/json'}});
      });
    }
    if(u.indexOf('/audio/transcriptions')!==-1 && opts && opts.body){
      var fd = opts.body, file = null, lang = '';
      try{ if(fd.get){ file = fd.get('file'); lang = fd.get('language')||''; } }catch(e){}
      if(!file || !file.arrayBuffer) return origFetch(url, opts);
      return file.arrayBuffer().then(function(buf){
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
      });
    }
    return origFetch(url, opts);
  };
})();
