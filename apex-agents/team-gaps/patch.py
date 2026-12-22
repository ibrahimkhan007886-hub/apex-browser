#!/usr/bin/env python3
"""TEAM GAPS BUILD — GAP 1-4 patch (2026-11-27, user go-ahead 12:02 PST).
GAP 5 (fully-auto restart) NOT built — design decision pending.
Fail-closed: every anchor must occur exactly once per file, else abort
BEFORE writing anything. No build/upload/share/links here.

Targets:
  - NEW ~/workspace/your_files/apex-telemetry-worker-v3.js (from v2; v2 untouched)
  - apex-{admin,team}-build/team-auth.js  (listApproved + revoke)
  - apex-{admin,team}-build/main.js       (team-approved-list + team-revoke IPCs,
                                           heartbeat helpers + start + before-quit)
  - apex-admin-build/preload.js           (teamApprovedList + teamRevoke)
  - apex-admin-build/index.html           (approved list UI + Remove, Usage Status col)
  - apex-team-build/index.html            (red blink box, auto-flow changelog gate)
  - ~/workspace/apex-agents/run-all.js    (TEAM-M7/M8/M9 flip SKIP->check, +M10/M11/M12)
"""
import os, sys, shutil

HOME = os.path.expanduser('~')
YF = os.path.join(HOME, 'workspace', 'your_files')
ADMIN = os.path.join(YF, 'apex-admin-build')
TEAM = os.path.join(YF, 'apex-team-build')
AGENTS = os.path.join(HOME, 'workspace', 'apex-agents')

def read(p):
    with open(p, 'r', encoding='utf-8') as f:
        return f.read()

def write(p, s):
    with open(p, 'w', encoding='utf-8') as f:
        f.write(s)

def patch(path, anchor, replacement, count=1):
    s = read(path)
    n = s.count(anchor)
    if n != count:
        print('ABORT: %s anchor found %d times (need %d): %r' % (path, n, count, anchor[:90]))
        sys.exit(1)
    write(path, s.replace(anchor, replacement, 1))
    print('patched: %s :: %s' % (os.path.basename(path), anchor[:60].replace('\n', ' ')))

def patch_text(s, anchor, replacement, label):
    n = s.count(anchor)
    if n != 1:
        print('ABORT (worker v3): anchor found %d times (need 1): %r' % (n, anchor[:90]))
        sys.exit(1)
    print('worker v3: %s' % label)
    return s.replace(anchor, replacement, 1)

# ---------------------------------------------------------------- Worker v3
v2 = read(os.path.join(YF, 'apex-telemetry-worker-v2.js'))
v3 = v2
v3 = patch_text(v3,
    "// WORKER v2 — based on apex-telemetry-worker.js v1 (POST /track, GET /stats\n// UNCHANGED). Adds Team Login Option 2 (self-register + Admin approval).",
    "// WORKER v3 — based on apex-telemetry-worker-v2.js (v2 endpoints UNCHANGED).\n// v3 ADDS: (1) POST /track types 'heartbeat' + 'close' for live ACTIVE/BAND\n//   status (GAP 2, 2026-11-27); (2) GET /team/approved (admin-only) + POST\n//   /team/revoke (admin-only) to remove an approved member (GAP 1); (3) GET\n//   /stats returns per-PC 'status' ACTIVE (<3 min heartbeat) / OFFLINE.",
    "header")
v3 = patch_text(v3,
    "//   POST /team/approve {username} / POST /team/reject {username} (ADMIN ONLY,\n//       same header). Approve -> status 'approved'; Reject -> record deleted.",
    "//   POST /team/approve {username} / POST /team/reject {username} (ADMIN ONLY,\n//       same header). Approve -> status 'approved'; Reject -> record deleted.\n// v3: GET  /team/approved -> approved members list (ADMIN ONLY, same header).\n// v3: POST /team/revoke {username} (ADMIN ONLY) -> approved member removed,\n//       record deleted (same delete as reject; separate endpoint for audit).",
    "header endpoints")
v3 = patch_text(v3,
    "return json({ ok: true, service: 'apex-telemetry', version: 2, track: 'POST /track', stats: 'GET /stats', team: 'POST /team/signup, GET /team/user/:username, POST /team/login, GET /team/pending, POST /team/approve, POST /team/reject' });",
    "return json({ ok: true, service: 'apex-telemetry', version: 3, track: 'POST /track (launch|generate|heartbeat|close)', stats: 'GET /stats', team: 'POST /team/signup, GET /team/user/:username, POST /team/login, GET /team/pending, POST /team/approve, POST /team/reject, GET /team/approved, POST /team/revoke' });",
    "health version")
v3 = patch_text(v3,
    "      if (type !== 'launch' && type !== 'generate') {\n        return json({ ok: false, error: \"type must be 'launch' or 'generate'.\" }, 400);\n      }",
    "      if (type !== 'launch' && type !== 'generate' && type !== 'heartbeat' && type !== 'close') {\n        return json({ ok: false, error: \"type must be 'launch', 'generate', 'heartbeat' or 'close'.\" }, 400);\n      }",
    "track types")
v3 = patch_text(v3,
    """      const pc = {
        flavour,
        appVersion: appVersion || (existing && existing.appVersion) || '',
        lastSeen: ts,
        launches: (existing && existing.launches) || 0,
      };
      if (type === 'launch') {
        pc.launches += 1;
        await kv.put(pcKey, JSON.stringify(pc));
        await incr(kv, 'launch:total');
        await incr(kv, 'launch:' + today);
      } else {
        await kv.put(pcKey, JSON.stringify(pc));
        await incr(kv, 'style:' + styleName);
        await incr(kv, 'gen:total');
      }""",
    """      const pc = {
        flavour,
        appVersion: appVersion || (existing && existing.appVersion) || '',
        lastSeen: ts,
        launches: (existing && existing.launches) || 0,
        lastHeartbeat: (existing && existing.lastHeartbeat) || '',
        online: (existing && typeof existing.online === 'boolean') ? existing.online : true,
      };
      if (type === 'launch') {
        pc.launches += 1;
        pc.online = true;
        pc.lastHeartbeat = ts;
        await kv.put(pcKey, JSON.stringify(pc));
        await incr(kv, 'launch:total');
        await incr(kv, 'launch:' + today);
      } else if (type === 'heartbeat') {
        // Live ping only: refresh lastSeen/lastHeartbeat, never count a launch.
        pc.online = true;
        pc.lastHeartbeat = ts;
        await kv.put(pcKey, JSON.stringify(pc));
      } else if (type === 'close') {
        // App quitting: mark OFFLINE immediately (heartbeat expiry is the backstop).
        pc.online = false;
        await kv.put(pcKey, JSON.stringify(pc));
      } else {
        pc.online = true;
        pc.lastHeartbeat = ts;
        await kv.put(pcKey, JSON.stringify(pc));
        await incr(kv, 'style:' + styleName);
        await incr(kv, 'gen:total');
      }""",
    "track pc record")
v3 = patch_text(v3,
    """      const pcs = await Promise.all(
        pcKeys.map(async (key) => {
          const v = await kv.get(key, 'json');
          return { pcId: key.slice(3), flavour: (v && v.flavour) || '', appVersion: (v && v.appVersion) || '', launches: (v && v.launches) || 0, lastSeen: (v && v.lastSeen) || '' };
        })
      );""",
    """      const nowMs = Date.now();
      const pcs = await Promise.all(
        pcKeys.map(async (key) => {
          const v = await kv.get(key, 'json');
          const lh = (v && v.lastHeartbeat) || '';
          const ls = (v && v.lastSeen) || '';
          const ref = lh || ls;
          const active = !!(v && v.online !== false && ref && (nowMs - Date.parse(ref) < 180000));
          return { pcId: key.slice(3), flavour: (v && v.flavour) || '', appVersion: (v && v.appVersion) || '', launches: (v && v.launches) || 0, lastSeen: ls, lastHeartbeat: lh, status: active ? 'ACTIVE' : 'OFFLINE' };
        })
      );""",
    "stats status")
v3 = patch_text(v3,
    """      pending.sort((a, b) => String((a && a.createdAt) || '').localeCompare(String((b && b.createdAt) || '')));
      return json({ ok: true, pending: pending.filter(Boolean) });
    }""",
    """      pending.sort((a, b) => String((a && a.createdAt) || '').localeCompare(String((b && b.createdAt) || '')));
      return json({ ok: true, pending: pending.filter(Boolean) });
    }

    // ---- GET /team/approved -> approved members list (ADMIN ONLY, v3) ----
    if (request.method === 'GET' && url.pathname === '/team/approved') {
      if (!isAdmin(request, env)) return json({ ok: false, error: 'Admin only — set APEX_ADMIN_KEY in the Worker and send header x-apex-admin-key.' }, 401);
      const keys = await listAllKeys(kv, 'team:user:');
      const approved = await Promise.all(keys.map(async (key) => {
        const v = await kv.get(key, 'json');
        if (!v || v.status !== 'approved') return null;
        return { name: v.name, username: v.username, approvedAt: v.updatedAt || v.createdAt, createdAt: v.createdAt };
      }));
      approved.sort((a, b) => String((b && b.approvedAt) || '').localeCompare(String((a && a.approvedAt) || '')));
      return json({ ok: true, approved: approved.filter(Boolean) });
    }""",
    "team approved endpoint")
v3 = patch_text(v3,
    """      await kv.delete(teamUserKey(username));
      await kv.delete(teamPendingKey(username));
      return json({ ok: true, status: 'rejected', username });
    }""",
    """      await kv.delete(teamUserKey(username));
      await kv.delete(teamPendingKey(username));
      return json({ ok: true, status: 'rejected', username });
    }

    // ---- POST /team/revoke {username} (ADMIN ONLY, v3) ----
    // Removes an APPROVED member: record deleted, login blocked. Same delete
    // as /team/reject, separate endpoint so the Admin UI + audit trail can
    // tell "approved member removed" apart from "pending request rejected".
    if (request.method === 'POST' && url.pathname === '/team/revoke') {
      if (!isAdmin(request, env)) return json({ ok: false, error: 'Admin only — set APEX_ADMIN_KEY in the Worker and send header x-apex-admin-key.' }, 401);
      let body;
      try {
        body = await request.json();
      } catch (e) {
        return json({ ok: false, error: 'Invalid JSON.' }, 400);
      }
      const username = typeof (body && body.username) === 'string' ? body.username.trim().toLowerCase() : '';
      if (!validUsername(username)) return json({ ok: false, error: 'Invalid username.' }, 400);
      const rec = await kv.get(teamUserKey(username), 'json');
      if (!rec) return json({ ok: false, error: 'User nahi mila' }, 404);
      await kv.delete(teamUserKey(username));
      await kv.delete(teamPendingKey(username));
      return json({ ok: true, status: 'revoked', username });
    }""",
    "team revoke endpoint")
write(os.path.join(YF, 'apex-telemetry-worker-v3.js'), v3)
print('wrote: apex-telemetry-worker-v3.js (%d bytes)' % len(v3))

# ---------------------------------------------------------------- team-auth.js
LIST_APPROVED = r'''// Admin: approved list (name/username/approvedAt only — never hashes).
function listApproved(store) {
  var users = getUsers(store);
  return Object.keys(users).map(function (k) { return users[k]; })
    .filter(function (r) { return r && r.status === 'approved'; })
    .sort(function (a, b) { return String(b.updatedAt || b.createdAt || '').localeCompare(String(a.updatedAt || a.createdAt || '')); })
    .map(function (r) { return { name: r.name, username: r.username, approvedAt: r.updatedAt || r.createdAt, createdAt: r.createdAt }; });
}

'''
REVOKE_FN = r'''// Admin: remove an APPROVED member — record deleted (same as reject), so
// they can no longer log in. They may sign up again from scratch.
function revoke(store, username) {
  var u = normalizeUsername(username);
  var users = getUsers(store);
  if (!users[u]) return { ok: false, error: 'User nahi mila' };
  delete users[u];
  setUsers(store, users);
  queueRemove(store, u);
  cacheRemove(store, u);
  return { ok: true, status: 'revoked', username: u };
}

'''
for d in (ADMIN, TEAM):
    p = os.path.join(d, 'team-auth.js')
    patch(p, "function approve(store, username) {", LIST_APPROVED + "function approve(store, username) {")
    patch(p, "// Manual import (Admin): merge pending records exported from a Team PC", REVOKE_FN + "// Manual import (Admin): merge pending records exported from a Team PC")
    patch(p, "  listPending: listPending,\n", "  listPending: listPending,\n  listApproved: listApproved,\n")
    patch(p, "  reject: reject,\n", "  reject: reject,\n  revoke: revoke,\n")

# ---------------------------------------------------------------- main.js (both)
APPROVED_IPC = r'''  ipcMain.handle('team-approved-list', async () => {
    var approved = teamAuth.listApproved(store);
    var worker = false, workerError = '';
    var base = apexTeamWorkerBase(), key = apexTeamAdminKey();
    if (base && key) {
      try {
        var res = await apexTeamWorker('/team/approved', { method: 'GET', admin: true });
        if (res && res.data && Array.isArray(res.data.approved)) {
          worker = true;
          var seen = {};
          approved.forEach(function (m) { seen[m.username] = 1; });
          res.data.approved.forEach(function (m) {
            if (m && m.username && !seen[m.username]) { approved.push({ name: m.name, username: m.username, approvedAt: m.approvedAt || m.createdAt, createdAt: m.createdAt, source: 'worker' }); seen[m.username] = 1; }
          });
          approved.sort(function (a, b) { return String(b.approvedAt || '').localeCompare(String(a.approvedAt || '')); });
        } else if (res) { workerError = 'Worker reply: HTTP ' + res.http + ' — Worker v3 not deployed yet? Showing this PC only.'; }
        else { workerError = 'Worker unreachable — check internet / Worker URL.'; }
      } catch (e) { workerError = String((e && e.message) || e).slice(0, 120); }
    }
    return { ok: true, approved: approved, worker: worker, workerError: workerError, workerConfigured: !!(base && key), workerUrlSet: !!base, workerKeySet: !!key };
  });
  ipcMain.handle('team-revoke', async (_e, username) => {
    var r = teamAuth.revoke(store, username);
    var wOk = false;
    var base = apexTeamWorkerBase(), key = apexTeamAdminKey();
    if (base && key) {
      try { var res = await apexTeamWorker('/team/revoke', { method: 'POST', admin: true, body: { username: teamAuth.normalizeUsername(username) } }); if (res && res.data && res.data.ok) wOk = true; } catch (e) {}
    }
    if (r.ok) { apexTeamWriteExport(); return r; }
    if (wOk) return { ok: true, workerOnly: true, status: 'revoked', username: teamAuth.normalizeUsername(username) };
    return { ok: false, error: 'User nahi mila' };
  });
'''
HEARTBEAT_HELPERS = r'''
/* HEARTBEAT (GAP 2, 2026-11-27): app chalte hue har 60s Worker ko batata hai
   "main abhi chal raha hoon" — Admin Usage me per-PC LIVE status ACTIVE
   (<3 min heartbeat) / OFFLINE dikhta hai. Launch count nahi badhta. */
function apexTelemetryHeartbeat(){ apexTelemetrySend({ type: 'heartbeat' }); }
function apexTelemetryClose(){
  try {
    var url = apexTelemetryUrl();
    if (!url) return;
    var u = apexUsage();
    fetch(url + '/track', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ pcId: u.pcId, flavour: APEX_FLAVOUR, appVersion: APEX_VERSION, timestamp: new Date().toISOString(), type: 'close' }), keepalive: true }).catch(function(){});
  } catch (e) {}
}
var _apexHeartbeatTimer = null;
function apexTelemetryStartHeartbeat(){
  if (_apexHeartbeatTimer) return;
  try { _apexHeartbeatTimer = setInterval(function(){ try { apexTelemetryHeartbeat(); } catch (e) {} }, 60000); } catch (e) {}
}
'''
for d in (ADMIN, TEAM):
    p = os.path.join(d, 'main.js')
    patch(p, "  // Manual import (Admin): pick a Team PC's team-pending-export.json.", APPROVED_IPC + "  // Manual import (Admin): pick a Team PC's team-pending-export.json.")
    patch(p, "function apexTelemetryLaunch(){ apexTelemetrySend({ type: 'launch' }); }", "function apexTelemetryLaunch(){ apexTelemetrySend({ type: 'launch' }); }" + HEARTBEAT_HELPERS)
    patch(p, "  try { apexTelemetryLaunch(); } catch (e) {}", "  try { apexTelemetryLaunch(); } catch (e) {}\n  try { apexTelemetryStartHeartbeat(); } catch (e) {}")
    patch(p, "app.whenReady().then(createWindow);", "app.whenReady().then(createWindow);\napp.on('before-quit', () => { try { apexTelemetryClose(); } catch (e) {} });")

# ---------------------------------------------------------------- Admin preload.js
patch(os.path.join(ADMIN, 'preload.js'),
    "  teamReject: (username) => ipcRenderer.invoke('team-reject', username),\n",
    "  teamReject: (username) => ipcRenderer.invoke('team-reject', username),\n  teamApprovedList: () => ipcRenderer.invoke('team-approved-list'),\n  teamRevoke: (username) => ipcRenderer.invoke('team-revoke', username),\n")

# ---------------------------------------------------------------- Admin index.html
ADMIN_HTML = os.path.join(ADMIN, 'index.html')
patch(ADMIN_HTML,
    "    <div class=\"keyrow\"><button class=\"btn gold small\" id=\"teamApprovalsRefresh\">↻ Refresh</button><button class=\"btn small\" id=\"teamApprovalsImport\">⬇ Import from file</button><span class=\"status\" id=\"teamApprovalsStatus\"></span></div>\n",
    "    <div class=\"keyrow\"><button class=\"btn gold small\" id=\"teamApprovalsRefresh\">↻ Refresh</button><button class=\"btn small\" id=\"teamApprovalsImport\">⬇ Import from file</button><span class=\"status\" id=\"teamApprovalsStatus\"></span></div>\n    <h4 style=\"margin:12px 0 6px;color:#f5c542\">Approved members</h4>\n    <div id=\"teamApprovedList\" class=\"stat-grid\">Loading…</div>\n")

APPROVED_RENDER = r'''    var alist=document.getElementById('teamApprovedList');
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
'''
patch(ADMIN_HTML,
    "    }).catch(function(){ list.textContent='Could not load approvals.'; });\n",
    "    }).catch(function(){ list.textContent='Could not load approvals.'; });\n" + APPROVED_RENDER)
patch(ADMIN_HTML,
    "      h+='<table class=\"set-table\"><tr><th>PC</th><th>Type</th><th>Launches</th><th>Last seen</th></tr>';",
    "      h+='<table class=\"set-table\"><tr><th>PC</th><th>Type</th><th>Launches</th><th>Last seen</th><th>Status</th></tr>';")
patch(ADMIN_HTML,
    "      h+=s.lastSeen.map(function(p){return '<tr><td>'+escHtml(String(p.pcId||'').slice(0,13))+'…</td><td>'+escHtml(p.flavour||'')+'</td><td>'+(p.launches==null?'—':p.launches)+'</td><td>'+escHtml(p.lastSeen||'')+'</td></tr>';}).join('')+'</table>';",
    "      h+=s.lastSeen.map(function(p){var st=p.status||((p.lastSeen&&(Date.now()-Date.parse(p.lastSeen)<180000))?'ACTIVE':'OFFLINE');return '<tr><td>'+escHtml(String(p.pcId||'').slice(0,13))+'…</td><td>'+escHtml(p.flavour||'')+'</td><td>'+(p.launches==null?'—':p.launches)+'</td><td>'+escHtml(p.lastSeen||'')+'</td><td>'+(st==='ACTIVE'?'<span style=\"color:#3ddc84;font-weight:800\">● ACTIVE</span>':'<span style=\"color:#8a94a8\">○ OFFLINE</span>')+'</td></tr>';}).join('')+'</table>';")

# ---------------------------------------------------------------- Team index.html
TEAM_HTML = os.path.join(TEAM, 'index.html')
patch(TEAM_HTML,
    "@keyframes slideIn{from{transform:translateX(-14px);opacity:0}to{transform:none;opacity:1}}",
    "@keyframes slideIn{from{transform:translateX(-14px);opacity:0}to{transform:none;opacity:1}}\n@keyframes apexBlink{0%,100%{opacity:1}50%{opacity:.2}}\n#apexUpdateLatestBox{border:2px solid #ff3b30;border-radius:10px;padding:10px 12px;background:#2a0d0d;color:#ffd7d7;font-weight:800;font-size:13px;text-align:center;animation:apexBlink 1.1s infinite}")
patch(TEAM_HTML,
    "    <div class=\"keyrow\"><label style=\"font-size:13px;color:#c8d2e8\"><input type=\"checkbox\" id=\"chkAutoUpdate\" checked style=\"vertical-align:middle\"> Auto-update — new version downloads automatically in the background, then asks once to Restart &amp; Update</label></div>\n",
    "    <div class=\"keyrow\"><label style=\"font-size:13px;color:#c8d2e8\"><input type=\"checkbox\" id=\"chkAutoUpdate\" checked style=\"vertical-align:middle\"> Auto-update — new version downloads automatically in the background, then asks once to Restart &amp; Update</label></div>\n    <div id=\"apexUpdateLatestBox\" class=\"hidden\">⚠ Update Available — <span id=\"apexUpdateLatestVer\">Latest Version</span></div>\n")
patch(TEAM_HTML,
    "  var st=document.getElementById('updateStatus');\n  if(!r){ box.textContent='Current version: unknown — update check not available in this build.'; return; }",
    "  var st=document.getElementById('updateStatus');\n  var lb=document.getElementById('apexUpdateLatestBox'); var lv=document.getElementById('apexUpdateLatestVer');\n  /* RED BLINK BOX (GAP 4, 2026-11-27): sirf tab dikhe jab update available ho; up-to-date hote hi hidden + blink ruk jaye. */\n  if(lb){ if(r&&r.updateAvailable){ lb.classList.remove('hidden'); if(lv) lv.textContent='Latest Version v'+r.latestVersion; } else lb.classList.add('hidden'); }\n  if(!r){ box.textContent='Current version: unknown — update check not available in this build.'; return; }")

SHOW_CHANGES = r'''function apexAutoUpdShowChanges(r){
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
'''
patch(TEAM_HTML, "function apexAutoUpdStartDownload(r){", SHOW_CHANGES + "function apexAutoUpdStartDownload(r){")
patch(TEAM_HTML, "function apexAutoUpdStartDownload(r){\n  if(_autoUpdBusy||!r||!r.updateAvailable||!r.downloadUrl) return;\n  if(!api.downloadUpdateBg){ apexUpdatePopup(r); return; }",
    "function apexAutoUpdDownloadNow(r){\n  if(_autoUpdBusy||!r||!r.updateAvailable||!r.downloadUrl) return;\n  if(!api.downloadUpdateBg){ apexUpdatePopup(r); return; }")
patch(TEAM_HTML,
    "  }).catch(function(){ _autoUpdBusy=false; var p2=document.getElementById('apexUpdDlPopup'); if(p2) p2.remove(); apexUpdatePopup(r); });\n}",
    "  }).catch(function(){ _autoUpdBusy=false; var p2=document.getElementById('apexUpdDlPopup'); if(p2) p2.remove(); apexUpdatePopup(r); });\n}\nfunction apexAutoUpdStartDownload(r){\n  /* GAP 3: download se PEHLE changelog popup — download sirf member ke \"Download Update\" par shuru hota hai. */\n  if(_autoUpdBusy||!r||!r.updateAvailable||!r.downloadUrl) return;\n  apexAutoUpdShowChanges(r);\n}")
patch(TEAM_HTML,
    "  var old=document.getElementById('apexUpdDlPopup'); if(old) old.remove();\n  var old2=document.getElementById('apexUpdPopup'); if(old2) old2.remove();",
    "  var old=document.getElementById('apexUpdDlPopup'); if(old) old.remove();\n  var old2=document.getElementById('apexUpdPopup'); if(old2) old2.remove();\n  var old3=document.getElementById('apexUpdChangesPopup'); if(old3) old3.remove();")

# ---------------------------------------------------------------- run-all.js markers
RA = os.path.join(AGENTS, 'run-all.js')
patch(RA,
    "  // TEAM-M1..M6 = code-level checks that exist now. TEAM-M7..M9 = GAPS (audit\n  // 2026-11-27, not implemented yet) — status SKIP, never fake PASS, never\n  // gate-breaking FAIL. They flip to PASS/FAIL when the feature is built.",
    "  // TEAM-M1..M6 = code-level checks that exist now. TEAM-M7..M9 were GAPS\n  // (audit 2026-11-27) — BUILT 2026-11-27 (user go-ahead 12:02 PST), now real\n  // checks. TEAM-M10..M12 added with the same build.")
patch(RA,
    "  { agent: 'TEAM', id: 'TEAM-M7', desc: 'GAP 4 — RED blink box (apexUpdateLatestBox) NOT IMPLEMENTED', file: 'index.html', pattern: 'apexUpdateLatestBox', mode: 'min', n: 1, pending: 'GAP 4 — blink box not built yet (user approval pending)' },",
    "  { agent: 'TEAM', id: 'TEAM-M7', desc: 'RED blink box (apexUpdateLatestBox)', file: 'index.html', pattern: 'apexUpdateLatestBox', mode: 'min', n: 1, skipOnAdmin: true },")
patch(RA,
    "  { agent: 'TEAM', id: 'TEAM-M8', desc: 'GAP 2 — heartbeat, live ACTIVE/BAND NOT IMPLEMENTED', file: 'main.js', pattern: 'heartbeat', mode: 'min', n: 1, pending: 'GAP 2 — heartbeat not built yet (user approval pending)' },",
    "  { agent: 'TEAM', id: 'TEAM-M8', desc: 'Heartbeat, live ACTIVE/BAND (apexTelemetryHeartbeat)', file: 'main.js', pattern: 'heartbeat', mode: 'min', n: 1 },")
patch(RA,
    "  { agent: 'TEAM', id: 'TEAM-M9', desc: 'GAP 3 — auto-flow changelog BEFORE download NOT IMPLEMENTED', file: 'index.html', pattern: 'apexAutoUpdShowChanges', mode: 'min', n: 1, pending: 'GAP 3 — auto-flow changelog not built yet (user approval pending)' },",
    "  { agent: 'TEAM', id: 'TEAM-M9', desc: 'Auto-flow changelog BEFORE download (apexAutoUpdShowChanges)', file: 'index.html', pattern: 'apexAutoUpdShowChanges', mode: 'min', n: 1, skipOnAdmin: true },\n  { agent: 'TEAM', id: 'TEAM-M10', desc: 'Approved members list + Remove (teamApprovedList)', file: 'index.html', pattern: 'teamApprovedList', mode: 'min', n: 1, skipOnTeam: true },\n  { agent: 'TEAM', id: 'TEAM-M11', desc: 'Revoke approved member IPC (team-revoke)', file: 'main.js', pattern: 'team-revoke', mode: 'min', n: 1 },\n  { agent: 'TEAM', id: 'TEAM-M12', desc: 'Usage per-PC live Status column (● ACTIVE)', file: 'index.html', pattern: '● ACTIVE', mode: 'min', n: 1, skipOnTeam: true },")

print('ALL PATCHES APPLIED')
