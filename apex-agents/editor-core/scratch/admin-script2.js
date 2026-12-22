
/* APEX Admin flavour — ADDED ONLY, no built-in feature/style/prompt changed. */
(function(){
try{
var api=window.apexAPI; if(!api) return;
var brand=document.querySelector('.brand');
if(brand){var b=document.createElement('span');b.textContent='ADMIN';b.style.cssText='display:inline-block;margin-left:8px;background:#f5c542;color:#111;font-size:10px;font-weight:900;padding:2px 7px;border-radius:6px;letter-spacing:.1em;vertical-align:middle';brand.appendChild(b);}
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
  btn.addEventListener('click',function(){ apexDoDownload(r.downloadUrlAdmin||r.downloadUrl, r.latestVersion, null); p.remove(); });
  var x=document.createElement('button'); x.textContent='Dismiss'; x.style.cssText='background:transparent;border:1px solid #111;border-radius:8px;padding:5px 10px;font-weight:800;cursor:pointer';
  x.addEventListener('click',function(){p.remove();});
  row.appendChild(btn); row.appendChild(x); p.appendChild(row); document.body.appendChild(p);
  setTimeout(function(){ if(p.parentNode) p.remove(); },4000);
}function apexFillUpdateBox(r){
  var box=document.getElementById('apexUpdateBox'); if(!box) return;
  var dl=document.getElementById('btnDownloadUpdate');
  var st=document.getElementById('updateStatus');
  if(!r){ box.textContent='Current version: unknown — update check not available in this build.'; return; }
  if(r.error){ box.textContent='Current version: v'+r.currentVersion+' — update check failed: '+r.error; if(dl) dl.classList.add('hidden'); return; }
  if(!r.configured){ box.textContent='Current version: v'+r.currentVersion+' — no update URL configured.'; if(dl) dl.classList.add('hidden'); return; }
  if(r.updateAvailable){
    box.innerHTML='Current version: v'+r.currentVersion+' · Latest version: v'+r.latestVersion+' — update available.<br><b>What\'s new in v'+r.latestVersion+':</b>'+apexChangesHtml(r);
    _updDlUrl=r.downloadUrlAdmin||r.downloadUrl||null;
    if(dl){ if(_updDlUrl) dl.classList.remove('hidden'); else dl.classList.add('hidden'); }
  } else {
    box.textContent='Current version: v'+r.currentVersion+' · Latest version: v'+(r.latestVersion||r.currentVersion)+' — you are up to date.';
    if(dl) dl.classList.add('hidden');
  }
  if(st) st.textContent='';
}
function apexCheckUpdateManual(){
  if(!api.checkUpdate) return;
  var st=document.getElementById('updateStatus'); if(st) st.textContent='Checking…';
  api.checkUpdate().then(function(r){ apexFillUpdateBox(r); if(st) st.textContent=r&&r.updateAvailable?'Update available.':'Up to date.'; }).catch(function(){ if(st) st.textContent='Check failed — try again.'; });
}
(function(){
  var cb=document.getElementById('btnCheckUpdate'); if(cb) cb.addEventListener('click',apexCheckUpdateManual);
  var db=document.getElementById('btnDownloadUpdate'); if(db) db.addEventListener('click',function(){ if(_updDlUrl){ var st=document.getElementById('updateStatus'); apexDoDownload(_updDlUrl, null, st); } });
  if(api.checkUpdate) api.checkUpdate().then(function(r){ apexFillUpdateBox(r); apexUpdatePopup(r); }).catch(function(){ apexFillUpdateBox(null); });
})();
function fillUsage(){
  if(!api.getUsageStats) return;
  api.getUsageStats().then(function(u){
    var el=document.getElementById('apexUsageBox');
    if(el&&u) el.innerHTML='<div class="stat"><b>'+(u.launches==null?'—':u.launches)+'</b><span>Launches</span></div><div class="stat"><b>'+(u.uniquePcsLocalLog==null?'—':u.uniquePcsLocalLog)+'</b><span>PCs (local)</span></div><div class="stat"><b>'+escHtml(u.flavour||'—')+'</b><span>Flavour</span></div>';
  }).catch(function(){});
}
fillUsage();

function escHtml(s){ return String(s==null?'':s).replace(/[&<>"]/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c];}); }
function fillCentralUsage(){
  var box=document.getElementById('apexCentralUsageBox'); if(!box) return;
  if(!api.getTelemetryStats){ box.innerHTML='<div class="stat"><b>—</b><span>No telemetry API</span></div>'; return; }
  box.textContent='Loading…';
  if(api.getTelemetryConfig) api.getTelemetryConfig().then(function(c){
    var p=document.getElementById('apexCentralUsagePath');
    if(p&&c&&c.userDataPath) p.textContent='Telemetry file: '+c.userDataPath+'\\telemetry.json — URL is pre-set. Clear the box and Save to turn telemetry OFF.';
    var _ti=document.getElementById('telemetryUrlInput'); if(_ti&&c&&c.url&&!_ti.value) _ti.value=c.url;
  }).catch(function(){});
  api.getTelemetryStats().then(function(s){
    if(!s){ box.innerHTML='<div class="stat"><b>—</b><span>No reply</span></div>'; return; }
    if(!s.configured){ box.innerHTML='<div class="stat"><b>—</b><span>Not set up yet</span></div>'; return; }
    if(s.error){ box.innerHTML='<div class="stat"><b>!</b><span>Could not load</span></div>'; return; }
    var top1=(s.topStyles&&s.topStyles.length)?s.topStyles[0]:null;
    var h='<div class="stat"><b>'+(s.uniquePCs==null?'—':s.uniquePCs)+'</b><span>Unique PCs</span></div><div class="stat"><b>'+(s.launchesToday==null?'—':s.launchesToday)+'</b><span>Launches today</span></div><div class="stat"><b>'+(s.launchesTotal==null?'—':s.launchesTotal)+'</b><span>Launches total</span></div><div class="stat"><b>'+(s.generationsTotal==null?'—':s.generationsTotal)+'</b><span>Generations</span></div><div class="stat"><b>'+(top1?escHtml(top1.style):'—')+'</b><span>Top style'+(top1?' ('+top1.count+')':'')+'</span></div>';
    if(s.topStyles&&s.topStyles.length){ h+='<div class="stat-chips">'+s.topStyles.map(function(t){return '<span class="stat-chip">'+escHtml(t.style)+' · '+t.count+'</span>';}).join('')+'</div>'; }
    if(s.lastSeen&&s.lastSeen.length){
      h+='<table class="set-table"><tr><th>PC</th><th>Username</th><th>Type</th><th>Launches</th><th>Last seen</th><th>Status</th></tr>';
      h+=s.lastSeen.map(function(p){var st=p.status||((p.lastSeen&&(Date.now()-Date.parse(p.lastSeen)<180000))?'ACTIVE':'OFFLINE');return '<tr><td>'+escHtml(String(p.pcId||'').slice(0,13))+'…</td><td>'+(p.username?escHtml('@'+String(p.username)):'—')+'</td><td>'+escHtml(p.flavour||'')+'</td><td>'+(p.launches==null?'—':p.launches)+'</td><td>'+escHtml(p.lastSeen||'')+'</td><td>'+(st==='ACTIVE'?'<span style="color:#3ddc84;font-weight:800">● ACTIVE</span>':'<span style="color:#8a94a8">○ OFFLINE</span>')+'</td></tr>';}).join('')+'</table>';
    }
    box.innerHTML=h;
  }).catch(function(e){ box.innerHTML='<div class="stat"><b>!</b><span>Could not load</span></div>'; });
}
fillCentralUsage();
var _hu=document.getElementById('hdrUsage');
if(_hu) _hu.addEventListener('click',function(){ if(typeof openGroqSettings==='function') openGroqSettings(); fillCentralUsage(); });
var _rb=document.getElementById('btnCentralUsageRefresh');
if(_rb) _rb.addEventListener('click',fillCentralUsage);
/* ADMIN-SETTINGS-REDESIGN: ? buttons toggle their help text; ? Help toggles all */
document.addEventListener('click',function(e){
  var hb=e.target&&e.target.closest?e.target.closest('.help-btn'):null;
  if(hb&&hb.getAttribute('data-help')){ var t=document.getElementById(hb.getAttribute('data-help')); if(t) t.classList.toggle('open'); return; }
  if(e.target&&e.target.id==='btnSettingsHelp'){ document.querySelectorAll('#groqSettings .set-help').forEach(function(x){x.classList.toggle('open');}); }
});
var _sb=document.getElementById('btnSaveTelemetryUrl');
if(_sb) _sb.addEventListener('click',function(){
  var inp=document.getElementById('telemetryUrlInput'); var st=document.getElementById('telemetryUrlStatus');
  var v=inp?inp.value.trim():'';
  if(!api.saveTelemetryUrl){ if(st) st.textContent='This build has no save API — rebuild needed.'; return; }
  api.saveTelemetryUrl(v).then(function(r){
    if(st) st.textContent=(r&&r.ok)?(r.configured?'Saved — central usage is ON. Press Refresh Usage.':'Saved (empty) — telemetry OFF.'):'Save failed — '+(r&&r.error||'unknown');
    if(r&&r.ok) fillCentralUsage();
  }).catch(function(e){ if(st) st.textContent='Save failed — '+((e&&e.message)||e); });
});
function getCustom(){ try{var a=JSON.parse(localStorage.getItem('apexCustomStyles')||'[]'); return Array.isArray(a)?a:[];}catch(e){return [];} }
function saveCustom(a){ try{localStorage.setItem('apexCustomStyles',JSON.stringify(a));}catch(e){} if(api.saveCustomStyles) api.saveCustomStyles(a).catch(function(){}); }
function buildAdminSection(){
  var sec=document.getElementById('apexAdminSection'); if(!sec) return;
  sec.innerHTML='';
  var h=document.createElement('h3'); h.style.marginTop='14px'; h.textContent='🔐 Admin'; sec.appendChild(h);
  var note=document.createElement('p'); note.className='set-help'; note.id='helpAdmin'; note.textContent='PIN empty = no gate (local gate, not encryption). The 17 built-in styles never change.'; sec.appendChild(note);
  var hb=document.createElement('button'); hb.className='help-btn'; hb.textContent='?'; hb.title='Help'; hb.addEventListener('click',function(){ note.classList.toggle('open'); }); h.appendChild(hb);
  // PIN
  var prow=document.createElement('div'); prow.className='keyrow';
  prow.innerHTML='<span class="kname">Admin PIN</span><input type="password" id="admPinInput" placeholder="Set / change Admin PIN (empty = no gate)" autocomplete="off"><button class="btn gold small" id="admPinSave">💾 Save PIN</button><button class="btn small" id="admPinClear">🗑 Clear PIN</button><span class="status" id="admPinStatus"></span>';
  sec.appendChild(prow);
  prow.querySelector('#admPinSave').addEventListener('click',function(){
    var v=prow.querySelector('#admPinInput').value;
    api.setAdminPin(v).then(function(r){ prow.querySelector('#admPinStatus').textContent = (r&&r.pinSet)?'PIN set — gate active on next launch':'PIN cleared — no gate'; }).catch(function(){});
  });
  prow.querySelector('#admPinClear').addEventListener('click',function(){
    api.clearAdminPin().then(function(){ prow.querySelector('#admPinInput').value=''; prow.querySelector('#admPinStatus').textContent='PIN cleared — no gate'; }).catch(function(){});
  });
  // Custom Styles editor REMOVED 2026-11-25 (user: ask Muse directly for style changes).
  // Saved custom styles data (localStorage apexCustomStyles) is left untouched and
  // still loads into Step 3 — only the add/edit UI is gone.
  var btnRow=document.createElement('div'); btnRow.style.cssText='display:flex;gap:8px;flex-wrap:wrap';
  btnRow.innerHTML='<button class="btn small" id="admUsageRefresh">↻ Refresh Usage</button>';
  sec.appendChild(btnRow);
  btnRow.querySelector('#admUsageRefresh').addEventListener('click',fillUsage);
}
/* TEAM APPROVALS (Admin only, Settings > next to Usage): list pending signups,
   Approve / Reject. Gated by the existing Admin PIN check when a PIN is set —
   no new admin password. */
function buildTeamApprovals(info){
  var list=document.getElementById('teamApprovalsList'); if(!list) return;
  if(!api.teamApprovalsList){ list.textContent='Approvals API missing — rebuild needed.'; return; }
  var pinRow=document.getElementById('teamApprovalsPinRow');
  var note=document.getElementById('teamApprovalsNote');
  var statusEl=document.getElementById('teamApprovalsStatus');
  function load(){
    api.teamApprovalsList().then(function(r){
      if(!r||!r.ok){ list.textContent='Could not load approvals.'; return; }
      if(note) note.textContent = r.worker ? 'Worker v2 connected — showing this PC + Worker pending requests. Auto-refresh every 2 minutes.' : (!r.workerUrlSet ? 'Worker URL not set — set Telemetry URL in Usage above. Showing requests made on THIS PC only.' : (!r.workerKeySet ? '⚠ Worker Admin Key not set — enter it above so requests from other Team PCs appear here automatically. Showing this PC only.' : ('Worker configured but unreachable — showing this PC only.' + (r.workerError ? ' ' + r.workerError : ''))));
      if(r.workerError && statusEl) statusEl.textContent=r.workerError;
      if(!r.pending||!r.pending.length){ list.innerHTML='<div class="stat"><b>—</b><span>No pending requests</span></div>'; return; }
      list.innerHTML='';
      r.pending.forEach(function(p){
        var row=document.createElement('div'); row.className='stat'; row.style.textAlign='left'; row.style.padding='10px';
        var nm=document.createElement('b'); nm.textContent=p.name||p.username; row.appendChild(nm);
        var un=document.createElement('span'); un.textContent='@'+p.username+(p.source==='worker'?' · Worker':''); row.appendChild(un);
        var dt=document.createElement('span'); dt.textContent=p.requestedAt?new Date(p.requestedAt).toLocaleString():''; row.appendChild(dt);
        var btns=document.createElement('div'); btns.style.cssText='display:flex;gap:6px;margin-top:8px';
        var ap=document.createElement('button'); ap.className='btn gold small'; ap.textContent='✓ Approve';
        ap.addEventListener('click',function(){ api.teamApprove(p.username).then(function(res){ if(statusEl) statusEl.textContent=(res&&res.ok)?('Approved @'+p.username+' — they can log in now.'):'Approve failed — '+((res&&res.error)||'unknown'); load(); }).catch(function(){ if(statusEl) statusEl.textContent='Approve failed.'; }); });
        var rj=document.createElement('button'); rj.className='btn small'; rj.textContent='✕ Reject';
        rj.addEventListener('click',function(){ api.teamReject(p.username).then(function(res){ if(statusEl) statusEl.textContent=(res&&res.ok)?('Rejected @'+p.username+' — request removed.'):'Reject failed — '+((res&&res.error)||'unknown'); load(); }).catch(function(){ if(statusEl) statusEl.textContent='Reject failed.'; }); });
        btns.appendChild(ap); btns.appendChild(rj); row.appendChild(btns);
        list.appendChild(row);
      });
    }).catch(function(){ list.textContent='Could not load approvals.'; });
    var alist=document.getElementById('teamApprovedList');
    if(alist){
      if(!api.teamApprovedList){ alist.textContent='Approved list API missing — rebuild needed.'; }
      else api.teamApprovedList().then(function(a){
        if(!a||!a.ok){ alist.innerHTML='<div class="stat"><b>—</b><span>Could not load approved members</span></div>'; return; }
        if(!a.approved||!a.approved.length){ alist.innerHTML='<div class="stat"><b>—</b><span>No approved members yet</span></div>'; }
        else {
          alist.innerHTML='';
          a.approved.forEach(function(m){
            var row=document.createElement('div'); row.className='stat'; row.style.textAlign='left'; row.style.padding='10px';
            var nm=document.createElement('b'); nm.textContent=m.name||m.username; row.appendChild(nm);
            var un=document.createElement('span'); un.textContent='@'+m.username+(m.source==='worker'?' · Worker':''); row.appendChild(un);
            var dt=document.createElement('span'); dt.textContent=m.approvedAt?('Approved '+new Date(m.approvedAt).toLocaleString()):''; row.appendChild(dt);
            var btns=document.createElement('div'); btns.style.cssText='display:flex;gap:6px;margin-top:8px';
            var rm=document.createElement('button'); rm.className='btn small'; rm.textContent='✕ Remove';
            rm.addEventListener('click',function(){
              if(!confirm('Remove @'+m.username+'? They will no longer be able to log in.')) return;
              api.teamRevoke(m.username).then(function(res){ if(statusEl) statusEl.textContent=(res&&res.ok)?('Removed @'+m.username+' — they can no longer log in.'):'Remove failed — '+((res&&res.error)||'unknown'); load(); }).catch(function(){ if(statusEl) statusEl.textContent='Remove failed.'; });
            });
            btns.appendChild(rm); row.appendChild(btns);
            alist.appendChild(row);
          });
        }
        if(a.workerError){ var wn=document.createElement('div'); wn.style.cssText='font-size:12px;color:#8a94a8;margin-top:6px'; wn.textContent=a.workerError; alist.appendChild(wn); }
      }).catch(function(){ alist.innerHTML='<div class="stat"><b>—</b><span>Could not load approved members</span></div>'; });
    }
  }
  /* AUTO-POLL (2026-11-26; slowed 20s -> 120s on 2026-11-28): new signup requests must reach Admin
     promptly - refresh the lists every 120s (2 minutes), no manual Refresh needed. 20s polling
     burned 8,640 Cloudflare KV list ops/day vs the 1,000/day free limit (Worker lists HTTP 500).
     Started only after the list is unlocked (no PIN, or PIN entered) / key saved. */
  function startPoll(){ if(window._apexApprovalsPoll) return; window._apexApprovalsPoll=setInterval(function(){ try{ load(); }catch(e){} },120000); }
  /* REFRESH COUNTDOWN (2026-11-28, Round 39): the Worker list fetch can take a moment,
     so a click shows a visible 3s countdown instead of an apparently dead refresh.
     Button disables during the countdown (no double-clicks); after 3s load() runs
     and the original label returns. load() itself is unchanged. */
  var _rfCount = 0; // >0 while a refresh countdown is running — re-entrant clicks ignored
  function refreshApprovalsCountdown(){
    var rf = document.getElementById('teamApprovalsRefresh');
    if (!rf || _rfCount > 0) return;
    var _orig = rf.textContent;
    _rfCount = 3;
    rf.disabled = true;
    rf.textContent = 'Refreshing… 3…';
    var _iv = setInterval(function(){
      _rfCount--;
      if (_rfCount > 0) { rf.textContent = 'Refreshing… ' + _rfCount + '…'; return; }
      clearInterval(_iv);
      _rfCount = 0;
      try{ load(); }catch(e){}
      rf.disabled = false;
      rf.textContent = _orig;
    }, 1000);
  }
  var rf=document.getElementById('teamApprovalsRefresh'); if(rf) rf.addEventListener('click',refreshApprovalsCountdown);
  /* Worker Admin Key row: save the Worker's APEX_ADMIN_KEY so Worker pending
     requests appear here. The key value is never shown back. */
  var kb=document.getElementById('teamAdminKeySave'); var ki=document.getElementById('teamAdminKeyInput'); var ks=document.getElementById('teamAdminKeyStatus');
  if(api.teamAdminKeyGet){ api.teamAdminKeyGet().then(function(k){ if(k&&k.keySet&&ks) ks.textContent='Key saved ✓ — Worker requests will appear automatically.'; }).catch(function(){}); }
  if(kb) kb.addEventListener('click',function(){
    if(!api.teamAdminKeySave){ if(ks) ks.textContent='Update needed — please reinstall the latest Admin exe.'; return; }
    api.teamAdminKeySave(ki?ki.value:'').then(function(res){
      if(res&&res.ok){ if(ks) ks.textContent=(res.keySet?'Key saved ✓ — Worker requests will appear automatically.':'Key cleared.'); if(ki) ki.value=''; load(); startPoll(); }
      else if(ks) ks.textContent='Save failed — '+((res&&res.error)||'unknown');
    }).catch(function(){ if(ks) ks.textContent='Save failed.'; });
  });
  var im=document.getElementById('teamApprovalsImport'); if(im) im.addEventListener('click',function(){
    api.teamApprovalsImportFile().then(function(r){
      if(r&&r.cancelled) return;
      if(statusEl) statusEl.textContent=(r&&r.ok)?('Imported '+r.imported+' request(s), skipped '+r.skipped+'.'):'Import failed — '+((r&&r.error)||'unknown');
      load();
    }).catch(function(){ if(statusEl) statusEl.textContent='Import failed.'; });
  });
  if(info&&info.pinSet){
    if(pinRow) pinRow.classList.remove('hidden');
    list.innerHTML='<div class="stat"><b>🔒</b><span>Enter Admin PIN above to view approvals</span></div>';
    var pb=document.getElementById('teamApprovalsPinBtn');
    if(pb) pb.addEventListener('click',function(){
      var inp=document.getElementById('teamApprovalsPinInput');
      var st=document.getElementById('teamApprovalsPinStatus');
      api.checkAdminPin(inp?inp.value:'').then(function(r){
        if(r&&r.ok){ if(st) st.textContent='Unlocked.'; if(pinRow) pinRow.classList.add('hidden'); load(); startPoll(); }
        else { if(st) st.textContent='Wrong PIN — try again.'; if(inp){ inp.value=''; inp.focus(); } }
      }).catch(function(){ if(st) st.textContent='PIN check failed.'; });
    });
  } else { load(); startPoll(); }
}
// PIN gate on first open (only if a PIN is set)
if(api.getAppInfo){
  api.getAppInfo().then(function(info){
    if(info&&info.pinSet){
      var ov=document.createElement('div'); ov.id='apexPinGate';
      ov.style.cssText='position:fixed;inset:0;z-index:1000;background:#05070f;display:flex;align-items:center;justify-content:center;padding:16px';
      ov.innerHTML='<div style="background:#0d1526;border:1px solid #6b5518;border-radius:14px;padding:24px;width:100%;max-width:380px;text-align:center"><h2 style="color:#f5c542;margin-bottom:6px">APEX AI MEDIA — Admin</h2><p style="color:#c8d2e8;font-size:14px;margin-bottom:14px">Enter Admin PIN to open.</p><input type="password" id="apexPinInput" placeholder="Admin PIN" style="width:100%;padding:11px;border-radius:8px;background:#0a1120;color:#fff;border:1px solid #333a4d;margin-bottom:10px" autocomplete="off"><button id="apexPinBtn" style="width:100%;background:#f5c542;color:#111;border:none;border-radius:8px;padding:11px;font-weight:900;cursor:pointer">Unlock</button><p id="apexPinErr" style="color:#ff7b7b;font-size:13px;margin-top:10px;min-height:16px"></p></div>';
      document.body.appendChild(ov);
      var inp=ov.querySelector('#apexPinInput'); var err=ov.querySelector('#apexPinErr');
      ov.querySelector('#apexPinBtn').addEventListener('click',function(){
        api.checkAdminPin(inp.value).then(function(r){ if(r&&r.ok){ov.remove();} else {err.textContent='Wrong PIN — try again.'; inp.value=''; inp.focus();} }).catch(function(){ err.textContent='PIN check failed.'; });
      });
      inp.addEventListener('keydown',function(e){ if(e.key==='Enter'){ ov.querySelector('#apexPinBtn').click(); } });
      setTimeout(function(){ inp.focus(); },100);
    }
    buildAdminSection();
    buildTeamApprovals(info);
  }).catch(function(){ buildAdminSection(); buildTeamApprovals(null); });
} else { buildAdminSection(); buildTeamApprovals(null); }
}catch(e){ console.error('APEX admin flavour error', e); }
})();

