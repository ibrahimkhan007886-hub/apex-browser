
/* APEX Team flavour — USE ONLY. No style/settings editing: Groq keys 2-5 and
all Admin controls are hidden. Groq Keys (3) + Gemini Backup Key (1) remain in Settings (user 2026-11-25: Gemini keys are needed in both; Round 40 dedupe: only Key 1). No usage/telemetry UI in Team. */
(function(){
try{
var api=window.apexAPI; if(!api) return;
var brand=document.querySelector('.brand');
if(brand){var b=document.createElement('span');b.textContent='TEAM — USE ONLY';b.style.cssText='display:inline-block;margin-left:8px;background:#2fd4ff;color:#04121a;font-size:10px;font-weight:900;padding:2px 7px;border-radius:6px;letter-spacing:.1em;vertical-align:middle';brand.appendChild(b);}
/* UPDATE NOTIFY 2026-11-25 (user): NO persistent top banner. Update lives ONLY in Settings;
on launch ONE small popup shows for exactly 4 seconds, then auto-hides, never covering the header. */
var _updDlUrl=null;
function apexEsc(s){ return String(s==null?'':s).replace(/[&<>"]/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c];}); }
function apexChangesHtml(r){
  var ch=(r&&Array.isArray(r.changes))?r.changes:[];
  if(!ch.length) return '';
  return '<ul style="margin:6px 0 0;padding-left:18px;font-weight:600;font-size:12.5px;text-align:left">'+ch.map(function(c){return '<li>'+apexEsc(c)+'</li>';}).join('')+'</ul>';
}
function apexDoDownload(url, ver, statusEl){
  if(api.downloadUpdate){
    if(statusEl) statusEl.textContent='Downloading new version…';
    api.downloadUpdate(url, ver).then(function(res){
      if(res&&res.ok){ if(statusEl) statusEl.textContent='Downloaded — new version is opening now.'; toast('✓ New version downloaded — opening now.'); }
      else { if(statusEl) statusEl.textContent='Download failed: '+((res&&res.error)||'unknown')+' — opening download page instead.'; api.openExternal(url); }
    }).catch(function(){ if(statusEl) statusEl.textContent='Download failed — opening download page instead.'; api.openExternal(url); });
  } else if(api.openExternal){ api.openExternal(url); }
}
function apexUpdatePopup(r){
  if(!r||!r.updateAvailable||!r.downloadUrl) return;
  var old=document.getElementById('apexUpdPopup'); if(old) old.remove();
  var p=document.createElement('div'); p.id='apexUpdPopup';
  p.style.cssText='position:fixed;right:16px;bottom:16px;z-index:400;background:#f5c542;color:#111;padding:12px 14px;font-weight:700;border-radius:12px;box-shadow:0 8px 30px rgba(0,0,0,.5);font-size:13px;max-width:440px';
  var t=document.createElement('div'); t.textContent='Update this tool for new latest version — v'+r.latestVersion+' (you have v'+r.currentVersion+')';
  p.appendChild(t);
  if(r.changes&&r.changes.length){ var w=document.createElement('div'); w.innerHTML=apexChangesHtml(r); p.appendChild(w); }
  var row=document.createElement('div'); row.style.cssText='display:flex;gap:10px;align-items:center;margin-top:10px';
  var btn=document.createElement('button'); btn.textContent='Download'; btn.style.cssText='background:#111;color:#f5c542;border:none;border-radius:8px;padding:6px 14px;font-weight:900;cursor:pointer;white-space:nowrap';
  btn.addEventListener('click',function(){ apexDoDownload(r.downloadUrl, r.latestVersion, null); p.remove(); });
  var x=document.createElement('button'); x.textContent='Dismiss'; x.style.cssText='background:transparent;border:1px solid #111;border-radius:8px;padding:5px 10px;font-weight:800;cursor:pointer';
  x.addEventListener('click',function(){p.remove();});
  row.appendChild(btn); row.appendChild(x); p.appendChild(row); document.body.appendChild(p);
  setTimeout(function(){ if(p.parentNode) p.remove(); },4000);
}function apexFillUpdateBox(r){
  var box=document.getElementById('apexUpdateBox'); if(!box) return;
  var dl=document.getElementById('btnDownloadUpdate');
  var st=document.getElementById('updateStatus');
  var lb=document.getElementById('apexUpdateLatestBox'); var lv=document.getElementById('apexUpdateLatestVer');
  /* RED BLINK BOX (GAP 4, 2026-11-27): sirf tab dikhe jab update available ho; up-to-date hote hi hidden + blink ruk jaye. */
  if(lb){ if(r&&r.updateAvailable){ lb.classList.remove('hidden'); if(lv) lv.textContent='Latest Version v'+r.latestVersion; } else lb.classList.add('hidden'); }
  if(!r){ box.textContent='Current version: unknown — update check not available in this build.'; return; }
  if(r.error){ box.textContent='Current version: v'+r.currentVersion+' — update check failed: '+r.error; if(dl) dl.classList.add('hidden'); return; }
  if(!r.configured){ box.textContent='Current version: v'+r.currentVersion+' — no update URL configured.'; if(dl) dl.classList.add('hidden'); return; }
  if(r.updateAvailable){
    box.innerHTML='Current version: v'+r.currentVersion+' · Latest version: v'+r.latestVersion+' — update available.<br><b>What\'s new in v'+r.latestVersion+':</b>'+apexChangesHtml(r);
    _updDlUrl=r.downloadUrl||null;
    if(dl){ if(_updDlUrl) dl.classList.remove('hidden'); else dl.classList.add('hidden'); }
  } else {
    box.textContent='Current version: v'+r.currentVersion+' · Latest version: v'+(r.latestVersion||r.currentVersion)+' — you are up to date.';
    if(dl) dl.classList.add('hidden');
  }
  if(st) st.textContent='';
}
/* TEAM LATEST-VERSION SECTION (2026-11-28, user: new version dikhe Team Settings ke
   LAST me, niche — TEAM-LATEST-VERSION): version INFO only — current vs latest.
   Check naya nahi banata: existing apexFillUpdateBox ka result use karta hai (wrapper
   neeche). GAP 4 blink box (apexUpdateLatestBox) alag hai — wo update-available
   INDICATOR hai, ye section version INFO hai (dedupe G3: ek cheez do jagah duplicate
   nahi, kaam alag). Download button existing apex-download-update-bg flow call karta
   hai (GAP 5: download → agle launch par auto-apply, koi Restart prompt nahi).
   GAP 3 changelog popup ko haath nahi lagata — wo auto-flow ka hai, ye manual
   Settings click hai (seedha download). */
var _latestVerAvailable=null, _latestVerDownloaded=null;
function apexFillLatestVersionSection(r){
  var box=document.getElementById('apexLatestVersionBox'); if(!box) return;
  var dl=document.getElementById('btnDownloadLatestVersion');
  var st=document.getElementById('latestVersionStatus');
  if(!r){ box.textContent='Latest version: unknown — update check not available in this build.'; if(dl) dl.classList.add('hidden'); if(st) st.textContent=''; return; }
  var cur=r.currentVersion||'unknown';
  if(r.error){ box.textContent='Current version: v'+cur+' · Latest version: unknown — update check failed: '+r.error; if(dl) dl.classList.add('hidden'); if(st) st.textContent=''; return; }
  if(!r.configured){ box.textContent='Current version: v'+cur+' · Latest version: unknown — no update URL configured.'; if(dl) dl.classList.add('hidden'); if(st) st.textContent=''; return; }
  if(r.updateAvailable){
    _latestVerAvailable=r.latestVersion;
    box.innerHTML='Current version: v'+apexEsc(cur)+' · Latest version: v'+apexEsc(r.latestVersion)+' — <b>New Version Available: v'+apexEsc(r.latestVersion)+'</b>';
    if(_latestVerDownloaded===r.latestVersion){
      if(dl) dl.classList.add('hidden');
      if(st) st.textContent='Downloaded — new version will be applied automatically the next time you open the app.';
    } else {
      if(dl){ if(_updDlUrl) dl.classList.remove('hidden'); else dl.classList.add('hidden'); }
      if(st) st.textContent='';
    }
  } else {
    box.textContent='Current version: v'+cur+' · Latest version: v'+(r.latestVersion||cur)+' — you are on the latest version.';
    if(dl) dl.classList.add('hidden');
    if(st) st.textContent='';
  }
}
function apexDownloadLatestVersion(){
  var st=document.getElementById('latestVersionStatus');
  var dl=document.getElementById('btnDownloadLatestVersion');
  if(!_updDlUrl){ if(st) st.textContent='No download URL — check for updates first.'; return; }
  var ver=_latestVerAvailable||(_autoUpdLast&&_autoUpdLast.latestVersion)||null;
  if(dl) dl.disabled=true;
  if(st) st.textContent='Downloading new version…';
  var done=function(ok,msg){
    if(dl) dl.disabled=false;
    if(st) st.textContent=msg;
    if(ok){ _latestVerDownloaded=ver; if(dl) dl.classList.add('hidden'); }
  };
  if(api.downloadUpdateBg){
    api.downloadUpdateBg(_updDlUrl, ver).then(function(res){
      if(res&&res.ok) done(true,'Downloaded — new version will be applied automatically the next time you open the app.');
      else done(false,'Download failed: '+((res&&res.error)||'unknown')+' — try again.');
    }).catch(function(){ done(false,'Download failed — try again.'); });
  } else {
    apexDoDownload(_updDlUrl, ver, st);
    if(dl) dl.disabled=false;
  }
}
var _apexFillUpdateBoxOrig=apexFillUpdateBox;
apexFillUpdateBox=function(r){ _apexFillUpdateBoxOrig(r); apexFillLatestVersionSection(r); };
(function(){ var b=document.getElementById('btnDownloadLatestVersion'); if(b) b.addEventListener('click',apexDownloadLatestVersion); if(!api.checkUpdate) apexFillLatestVersionSection(null); })();
function apexCheckUpdateManual(){
  if(!api.checkUpdate) return;
  var st=document.getElementById('updateStatus'); if(st) st.textContent='Checking…';
  api.checkUpdate().then(function(r){ apexFillUpdateBox(r); if(st) st.textContent=r&&r.updateAvailable?'Update available.':'Up to date.'; }).catch(function(){ if(st) st.textContent='Check failed — try again.'; });
}
/* TEAM AUTO-UPDATE 2026-11-26 (user: Admin update kare to Team ka bhi auto update ho jaye):
   Launch par check + har 4 ghante me dobara. Auto-update ON (default) ho to naya version
   background me download hota hai (progress dikhta hai). GAP 5 NEXT-LAUNCH (2026-11-28):
   download poora hote hi koi "Restart & Update" prompt NAHI aata — update agle launch
   par khud apply hota hai (main.js apexApplyPendingUpdate). Member ko kuch dabane ki
   zaroorat nahi. OFF ho to purana
   tareeka: 4-second popup + Settings se manual Download. Team hamesha sirf downloadUrl
   (Team exe) use karta hai — downloadUrlAdmin kabhi nahi. */
var _autoUpdOn=true, _autoUpdBusy=false, _autoUpdLast=null, _autoUpdDlPath=null;
function apexUpdProgressPopup(pct, ver){
  var p=document.getElementById('apexUpdDlPopup');
  if(!p){ p=document.createElement('div'); p.id='apexUpdDlPopup';
    p.style.cssText='position:fixed;right:16px;bottom:16px;z-index:400;background:#1b2b4a;color:#eaf2ff;padding:12px 14px;font-weight:700;border-radius:12px;box-shadow:0 8px 30px rgba(0,0,0,.5);font-size:13px;max-width:440px';
    document.body.appendChild(p); }
  p.innerHTML='';
  var t=document.createElement('div'); t.textContent='Downloading update v'+ver+'… '+pct+'%'; p.appendChild(t);
  var bar=document.createElement('div'); bar.style.cssText='height:8px;background:#0a1526;border-radius:4px;margin-top:8px;overflow:hidden';
  var fill=document.createElement('div'); fill.style.cssText='height:100%;width:'+pct+'%;background:#f5c542;border-radius:4px'; bar.appendChild(fill); p.appendChild(bar);
}
function apexUpdNextLaunchPopup(ver, filePath){
  /* GAP 5 NEXT-LAUNCH (2026-11-28): download poora hone par koi Restart button nahi —
     sirf ye bataya jata hai ki update agle launch par khud lag jayega. filePath sirf
     reference ke liye hai (Downloads me kahan pada hai); ye popup exe kholta nahi. */
  var old=document.getElementById('apexUpdDlPopup'); if(old) old.remove();
  var old2=document.getElementById('apexUpdPopup'); if(old2) old2.remove();
  var old3=document.getElementById('apexUpdChangesPopup'); if(old3) old3.remove();
  var p=document.createElement('div'); p.id='apexUpdPopup';
  p.style.cssText='position:fixed;right:16px;bottom:16px;z-index:400;background:#f5c542;color:#111;padding:12px 14px;font-weight:700;border-radius:12px;box-shadow:0 8px 30px rgba(0,0,0,.5);font-size:13px;max-width:440px';
  var t=document.createElement('div'); t.textContent='Update v'+ver+' downloaded — it will be applied automatically the next time you open the app.'; p.appendChild(t);
  var row=document.createElement('div'); row.style.cssText='display:flex;gap:10px;align-items:center;margin-top:10px';
  var x=document.createElement('button'); x.textContent='OK'; x.style.cssText='background:#111;color:#f5c542;border:none;border-radius:8px;padding:6px 14px;font-weight:900;cursor:pointer;white-space:nowrap';
  x.addEventListener('click',function(){ p.remove(); });
  row.appendChild(x); p.appendChild(row); document.body.appendChild(p);
}
function apexAutoUpdShowChanges(r){
  /* GAP 3 (2026-11-27): auto-update ON ho to bhi background download se PEHLE
     changelog dikhao (mobile jaisa) — member "Download Update" dabaye tabhi
     download shuru hota hai. Popup apne aap band nahi hota. */
  if(!r||!r.updateAvailable||!r.downloadUrl) return;
  var old=document.getElementById('apexUpdChangesPopup'); if(old) old.remove();
  var p=document.createElement('div'); p.id='apexUpdChangesPopup';
  p.style.cssText='position:fixed;right:16px;bottom:16px;z-index:400;background:#f5c542;color:#111;padding:12px 14px;font-weight:700;border-radius:12px;box-shadow:0 8px 30px rgba(0,0,0,.5);font-size:13px;max-width:440px';
  var t=document.createElement('div'); t.textContent='Update available — v'+r.latestVersion+' (you have v'+r.currentVersion+'). What\'s new:';
  p.appendChild(t);
  if(r.changes&&r.changes.length){ var w=document.createElement('div'); w.innerHTML=apexChangesHtml(r); p.appendChild(w); }
  var row=document.createElement('div'); row.style.cssText='display:flex;gap:10px;align-items:center;margin-top:10px';
  var btn=document.createElement('button'); btn.textContent='⬇ Download Update'; btn.style.cssText='background:#111;color:#f5c542;border:none;border-radius:8px;padding:6px 14px;font-weight:900;cursor:pointer;white-space:nowrap';
  btn.addEventListener('click',function(){ p.remove(); apexAutoUpdDownloadNow(r); });
  var x=document.createElement('button'); x.textContent='Later'; x.style.cssText='background:transparent;border:1px solid #111;border-radius:8px;padding:5px 10px;font-weight:800;cursor:pointer';
  x.addEventListener('click',function(){ p.remove(); });
  row.appendChild(btn); row.appendChild(x); p.appendChild(row); document.body.appendChild(p);
}
function apexAutoUpdDownloadNow(r){
  if(_autoUpdBusy||!r||!r.updateAvailable||!r.downloadUrl) return;
  if(!api.downloadUpdateBg){ apexUpdatePopup(r); return; }
  _autoUpdBusy=true;
  var st=document.getElementById('updateStatus'); if(st) st.textContent='Downloading update v'+r.latestVersion+' in the background…';
  api.downloadUpdateBg(r.downloadUrl, r.latestVersion).then(function(res){
    _autoUpdBusy=false;
    var p=document.getElementById('apexUpdDlPopup'); if(p) p.remove();
    if(res&&res.ok){ _autoUpdDlPath=res.path; if(st) st.textContent='Update v'+r.latestVersion+' downloaded — it will be applied automatically the next time you open the app.'; apexUpdNextLaunchPopup(r.latestVersion, res.path); }
    else { if(st) st.textContent='Auto-download failed: '+((res&&res.error)||'unknown')+' — use Download in Settings.'; apexUpdatePopup(r); }
  }).catch(function(){ _autoUpdBusy=false; var p2=document.getElementById('apexUpdDlPopup'); if(p2) p2.remove(); apexUpdatePopup(r); });
}
function apexAutoUpdStartDownload(r){
  /* GAP 3: download se PEHLE changelog popup — download sirf member ke "Download Update" par shuru hota hai. */
  if(_autoUpdBusy||!r||!r.updateAvailable||!r.downloadUrl) return;
  apexAutoUpdShowChanges(r);
}
function apexAutoUpdCheck(){
  if(!api.checkUpdate) return;
  api.checkUpdate().then(function(r){
    apexFillUpdateBox(r);
    _autoUpdLast=r;
    if(r&&r.updateAvailable&&r.downloadUrl){
      if(_autoUpdOn){ apexAutoUpdStartDownload(r); }
      else { apexUpdatePopup(r); }
    }
  }).catch(function(){ apexFillUpdateBox(null); });
}
(function(){
  if(api.getAutoUpdate){ api.getAutoUpdate().then(function(s){ _autoUpdOn=!(s&&s.on===false); var c=document.getElementById('chkAutoUpdate'); if(c) c.checked=_autoUpdOn; }).catch(function(){}); }
  if(api.onUpdateProgress){ api.onUpdateProgress(function(d){ if(d&&!d.done){ apexUpdProgressPopup(d.percent||0, d.version||''); } }); }
  var tg=document.getElementById('chkAutoUpdate');
  if(tg) tg.addEventListener('change',function(){
    _autoUpdOn=!!tg.checked;
    if(api.setAutoUpdate){ api.setAutoUpdate(_autoUpdOn); }
    var st=document.getElementById('updateStatus'); if(st) st.textContent=_autoUpdOn?'Auto-update ON — new versions will download automatically.':'Auto-update OFF — check manually from Settings.';
    if(_autoUpdOn&&_autoUpdLast&&_autoUpdLast.updateAvailable){ apexAutoUpdStartDownload(_autoUpdLast); }
  });
  var cb=document.getElementById('btnCheckUpdate'); if(cb) cb.addEventListener('click',apexCheckUpdateManual);
  var db=document.getElementById('btnDownloadUpdate'); if(db) db.addEventListener('click',function(){ if(_updDlUrl){ var st=document.getElementById('updateStatus'); apexDoDownload(_updDlUrl, null, st); } });
  apexAutoUpdCheck();
  setInterval(apexAutoUpdCheck, 4*60*60*1000);
})();
// TEAM: no usage/telemetry UI anywhere — Team sends anonymous counts silently in the background only (launch + style name). Usage dashboard + telemetry URL field exist ONLY in Admin.
// Hide Admin section + Groq Keys 4-5 only (3+3 rule: Groq Keys 1-3 + Gemini Keys 1-3 stay visible). No usage/telemetry UI in Team.
function hideTeam(){
  var sec=document.getElementById('apexAdminSection'); if(sec) sec.style.display='none';
  var rows=document.querySelectorAll('#groqSettings .keyrow');
  rows.forEach(function(row){
    var inp=row.querySelector('input');
    if(!inp) return;
    var id=inp.id||'';
    if(id==='groqKeyInput4'||id==='groqKeyInput5') row.style.display='none';
  });
  var _cb=document.getElementById('communityLinkBlock'); if(_cb) _cb.style.display='none';
  // Gemini heading + error box stay visible (user 2026-11-25: Gemini keys are needed in both).
}
hideTeam();
}catch(e){ console.error('APEX team flavour error', e); }
})();

