// APEX AI MEDIA — Electron main process (WAPCut Studio style)
// Groq calls yahan Node se hote hain, browser se NAHI — isliye NO CORS.
// Browser (file:// / Chrome) me api.groq.com block hota hai, Electron main
// process me fetch() par CORS policy lagti hi nahi, isliye key kaam karegi.
const { app, BrowserWindow, ipcMain, dialog, shell, powerSaveBlocker, session, protocol } = require('electron');
/* R54 STEP 4 — render off the UI thread: the hidden render window loads local
   files through this scheme (blob: URLs are per-renderer and dead in another
   window; file:// cannot be fetch()ed). Registered as a standard scheme so
   fetch() / <img> / <video> / <audio> all work with it. Must run before app ready. */
protocol.registerSchemesAsPrivileged([{scheme:'apex-file', privileges:{standard:true, supportFetchFor:true, secure:true, corsEnabled:true}}]);
const path = require('path');
const fs = require('fs');
const { spawn } = require('child_process');
const Store = require('electron-store');

const store = new Store({ name: 'apex-ai-media' }); // key PC ke userData me save hoti hai

// ---- APEX flavour (build-time): 'admin' | 'team'. Regular app has no flavour. ----
const APEX_FLAVOUR = 'admin';
const APEX_VERSION = app.getVersion();
const crypto = require('crypto');
// ---- Usage count (anonymous, LOCAL ONLY): random PC id + timestamp + flavour -> userData/usage-log.jsonl.
// No name, no files, no keys. Admin reads its own local log; Team logs the same way on its own PC. ----
function apexUsageLogPath(){ return path.join(app.getPath('userData'), 'usage-log.jsonl'); }
function apexUsageStats(){
  var pcId = store.get('apexPcId', '');
  if (!pcId) { pcId = crypto.randomUUID(); store.set('apexPcId', pcId); }
  var launches = Number(store.get('apexLaunches', 0) || 0) + 1;
  store.set('apexLaunches', launches);
  var entry = { pcId: pcId, flavour: APEX_FLAVOUR, version: APEX_VERSION, ts: new Date().toISOString() };
  try { fs.appendFileSync(apexUsageLogPath(), JSON.stringify(entry) + '\n'); } catch (e) {}
  var uniq = 1;
  try {
    var lines = fs.readFileSync(apexUsageLogPath(), 'utf8').split('\n').filter(Boolean);
    var seen = {};
    lines.forEach(function(l){ try { var o = JSON.parse(l); if (o && o.pcId) seen[o.pcId] = 1; } catch (e) {} });
    uniq = Object.keys(seen).length || 1;
  } catch (e) {}
  return { launches: launches, uniquePcsLocalLog: uniq, pcId: pcId, flavour: APEX_FLAVOUR, version: APEX_VERSION, logPath: apexUsageLogPath() };
}
var APEX_USAGE = null;
function apexUsage(){ if (!APEX_USAGE) APEX_USAGE = apexUsageStats(); return APEX_USAGE; }
// ---- Auto-update config: userData/update.json (user-editable, NO rebuild needed) else bundled update.json.
// updateUrl empty = no check. When set, it must point at a version file, e.g. a GitHub release
// JSON: {"version":"1.0.1","downloadUrl":"https://.../APEX-AI-MEDIA-....exe"} ----
function apexUpdateConfig(){
  var bundled = path.join(__dirname, 'update.json');
  var userCfg = path.join(app.getPath('userData'), 'update.json');
  try { if (fs.existsSync(userCfg)) return JSON.parse(fs.readFileSync(userCfg, 'utf8')); } catch (e) {}
  try { if (fs.existsSync(bundled)) return JSON.parse(fs.readFileSync(bundled, 'utf8')); } catch (e) {}
  return { version: APEX_VERSION, updateUrl: '' };
}
function apexVerNewer(a, b){
  var pa = String(a || '').split('.').map(Number), pb = String(b || '').split('.').map(Number);
  for (var i = 0; i < Math.max(pa.length, pb.length); i++) { var x = pa[i] || 0, y = pb[i] || 0; if (x !== y) return x > y; }
  return false;
}
ipcMain.handle('apex-app-info', () => ({ flavour: APEX_FLAVOUR, version: APEX_VERSION, pinSet: APEX_FLAVOUR === 'admin' ? !!store.get('adminPin', '') : false }));
ipcMain.handle('apex-usage-stats', () => apexUsage());

// ---- TEAM LOGIN — Option 2 (self-register + Admin approval) ----
// Flow: Team app first launch -> gate (Name/Username/Password) -> Sign Up
// creates a PENDING user. Admin approves in Settings > Team Approvals, then
// the member can log in. Approved members stay logged in per-PC (teamSession).
// Passwords: hashed in main only (Node crypto.scrypt + per-user 16-byte salt,
// team-auth.js). Plain passwords are NEVER stored, logged, or sent to telemetry.
// Worker is LIVE (v4.2+, telemetryUrl in telemetry.json, pre-set). Signups POST /* R40-INST5: was "Worker v2" — stale */
// to the Worker (hash+salt only, never plain passwords); a failed POST stays
// queued locally and retries every 60s + on next launch + next signup.
// Admin lists/merges Worker pending requests too - but ONLY when the Worker
// Admin Key is saved (Admin Settings > Team Approvals), matching the Worker's
// APEX_ADMIN_KEY env secret. Without the key, Admin sees only requests made
// on THIS PC (or via manual Import from file).
// Worker admin key (for GET /team/pending, POST /team/approve|reject) is read
// from telemetry.json as "teamAdminKey" — it must match the Worker's
// APEX_ADMIN_KEY env secret. No key configured = Worker admin calls skipped.
const teamAuth = require('./team-auth');
const edgeTts = require('./edge-tts'); // FREE Edge TTS voices (no key) — see edge-tts.js
function apexTeamExportPath(){ return path.join(app.getPath('userData'), 'team-pending-export.json'); }
function apexTeamWriteExport(){ try { fs.writeFileSync(apexTeamExportPath(), JSON.stringify(teamAuth.getQueue(store), null, 2)); } catch (e) {} }
function apexTeamWorkerBase(){ return apexTelemetryUrl(); }
function apexTeamAdminKey(){ try { var c = apexTelemetryConfig(); return String((c && c.teamAdminKey) || '').trim(); } catch (e) { return ''; } }
function apexTeamWorker(pathname, opts){
  var base = apexTeamWorkerBase();
  if (!base) return Promise.resolve(null);
  var o = opts || {};
  var headers = { 'Content-Type': 'application/json' };
  if (o.admin) { var k = apexTeamAdminKey(); if (!k) return Promise.resolve(null); headers['x-apex-admin-key'] = k; }
  var ctrl = new AbortController(); var to = setTimeout(function(){ try { ctrl.abort(); } catch (e) {} }, 6000);
  return fetch(base + pathname, { method: o.method || 'GET', headers: headers, body: o.body ? JSON.stringify(o.body) : undefined, signal: ctrl.signal })
    .then(function(res){ try { clearTimeout(to); } catch (e) {} return res.json().catch(function(){ return null; }).then(function(d){ return { http: res.status, data: d }; }); })
    .catch(function(){ try { clearTimeout(to); } catch (e) {} return null; });
}
// Worker sync of locally queued pending signups. Returns a Promise with the
// result (never throws, never silent): {synced, failed} - 201 (created) or
// 409 (already on Worker) both clear the local queue entry. A failed POST
// leaves the entry queued so it retries (60s timer + next launch + next signup).
function apexTeamSyncPending(){
  try {
    if (!apexTeamWorkerBase()) return Promise.resolve({ skipped: true, reason: 'no-worker-url', synced: 0, failed: 0 });
    var q = teamAuth.getQueue(store);
    if (!q.length) return Promise.resolve({ synced: 0, failed: 0 });
    var jobs = q.slice().map(function(rec){
      return apexTeamWorker('/team/signup', { method: 'POST', body: { name: rec.name, username: rec.username, email: rec.email || '', passwordHash: rec.passwordHash, salt: rec.salt } })
        .then(function(res){
          if (res && (res.http === 201 || res.http === 409)) {
            store.set('teamPendingQueue', teamAuth.getQueue(store).filter(function(x){ return x && x.username !== rec.username; }));
            apexTeamWriteExport();
            return { username: rec.username, ok: true };
          }
          return { username: rec.username, ok: false, http: res ? res.http : 0 };
        })
        .catch(function(){ return { username: rec.username, ok: false, http: 0 }; });
    });
    return Promise.all(jobs).then(function(results){
      var synced = results.filter(function(x){ return x.ok; }).length;
      return { synced: synced, failed: results.length - synced };
    });
  } catch (e) { return Promise.resolve({ synced: 0, failed: 0, error: String((e && e.message) || e) }); }
}
// Periodic retry: a signup made while offline / Worker-down must still reach
// Admin without waiting for the next signup or app restart.
var apexTeamSyncTimer = null;
function apexTeamSyncStartRetry(){
  if (apexTeamSyncTimer) return;
  apexTeamSyncTimer = setInterval(function(){ try { apexTeamSyncPending(); } catch (e) {} }, 60000);
}
ipcMain.handle('team-auth-status', () => {
  if (APEX_FLAVOUR === 'admin') return { loggedIn: true, flavour: 'admin', username: 'admin', name: 'Admin' };
  var s = teamAuth.getSession(store);
  return s ? { loggedIn: true, flavour: 'team', username: s.username, name: s.name, loggedInAt: s.loggedInAt } : { loggedIn: false, flavour: 'team' };
});
// Signup now AWAITS the Worker sync (max ~6s timeout) and reports it:
// workerSynced=true -> Admin will see the request; false + Worker configured
// -> the request is saved on THIS PC only and retries every 60s. Never silent.
ipcMain.handle('team-signup', async (_e, args) => {
  var r = teamAuth.signup(store, args || {});
  if (!r.ok) return r;
  apexTeamWriteExport();
  r.workerConfigured = !!apexTeamWorkerBase();
  r.workerSynced = false;
  if (r.workerConfigured) {
    try { await apexTeamSyncPending(); } catch (e) {}
    var stillQueued = teamAuth.getQueue(store).some(function(x){ return x && x.username === r.user.username; });
    r.workerSynced = !stillQueued;
    if (!r.workerSynced) r.workerError = 'Worker tak request nahi pahuncha — internet / Worker check karo. Request is PC par save hai, app khula rahe to dobara try hoga.';
  }
  return r;
});
ipcMain.handle('team-login', async (_e, args) => {
  var r = teamAuth.login(store, args || {});
  if (r.ok) return r;
  // Local user exists (pending / wrong password): the local verdict stands.
  // Unknown locally + Worker configured: try the Worker (salt fetch, then
  // server-side hash check) so a member approved on another PC can log in here.
  var username = teamAuth.normalizeUsername(args && args.username);
  if (!username) return r;
  // FIX 2026-11-26: a LOCAL pending record must NOT decide the login.
  // Admin approves on the WORKER only — this PC's local record stays
  // 'pending' forever, so returning here trapped approved members on the
  // "Apka approval ke liye gaya hai" screen. Only a local APPROVED record
  // (wrong password) keeps the local verdict; pending/unknown goes to Worker.
  var _local = teamAuth.getUsers(store)[username];
  if (_local && _local.status === 'approved') return r;
  if (!apexTeamWorkerBase()) return r;
  try {
    var got = await apexTeamWorker('/team/user/' + encodeURIComponent(username), { method: 'GET' });
    if (!got) return { ok: false, status: 'pending', error: 'Worker se connect nahi ho raha — internet check karo, phir Log in dabao.' };
    if (!got.data || got.data.ok !== true) {
      // Worker has no such user: this signup never reached Admin (old Team
      // exe, or signed up while offline and never synced). Re-signup needed.
      if (_local && _local.status === 'pending') return { ok: false, status: 'not-synced', error: 'Ye username Admin tak nahi pahuncha — naye Team exe se dobara Sign Up karo, phir Admin approve karenge.' };
      return r;
    }
    if (got.data.status === 'pending') return { ok: false, status: 'pending', error: 'Apka approval ke liye gaya hai — Admin approve karenge, phir aap login kar sakenge.' };
    if (got.data.status !== 'approved' || !got.data.salt) return r;
    var h = teamAuth.hashPassword(String((args && args.password) || ''), got.data.salt);
    var lg = await apexTeamWorker('/team/login', { method: 'POST', body: { username: username, passwordHash: h.passwordHash } });
    if (lg && lg.data && lg.data.ok === true && lg.data.status === 'approved') {
      teamAuth.saveApprovedFromWorker(store, { username: username, name: got.data.name, passwordHash: h.passwordHash, salt: got.data.salt, createdAt: got.data.createdAt });
      return teamAuth.login(store, args || {});
    }
    if (lg && lg.data && lg.data.status === 'pending') return { ok: false, status: 'pending', error: 'Apka approval ke liye gaya hai — Admin approve karenge, phir aap login kar sakenge.' };
    return r;
  } catch (e) { return r; }
});
// R40-LOGIN10 — OTP / forgot-password / auto-login Worker calls (Team login, Round 40).
// Contract (Worker v4.3, CORRECTED 2026-11-28): POST /team/send-otp
// {username,email}, POST /team/verify-otp {username,email,code},
// POST /team/forgot-password {username,email}, POST /team/reset-password
// {username,email,code,passwordHash,salt} — passwordHash is a 128-hex scrypt
// hash (64 bytes) + salt a 32-hex value (16 random bytes). The Worker has no
// scrypt and REJECTS plain passwords (400) everywhere, so the hash is made
// HERE in main (Node crypto, teamAuth.hashPassword — the exact scheme signup
// and login already use) and the SAME pair is stored locally on success.
// The renderer only ever sends the new password over IPC to main, exactly
// like signup/login do today; no plain password ever leaves this process.
// FAIL-SOFT (mandatory): Worker v4.3 not deployed yet (404 / non-200 /
// unreachable / no Worker URL) -> {ok:false, notAvailable:true}; the renderer
// shows "not available yet — ask the admin" and old signup/login keep working.
// OTP codes and passwords are NEVER logged here.
function apexTeamOtpCall(pathname, body){
  if (!apexTeamWorkerBase()) return Promise.resolve({ ok: false, notAvailable: true, error: 'not_available' });
  return apexTeamWorker(pathname, { method: 'POST', body: body }).then(function(res){
    if (!res) return { ok: false, notAvailable: true, error: 'not_available' };
    if (res.http === 404) return { ok: false, notAvailable: true, http: 404, error: 'not_available' };
    if (res.http && res.http !== 200) return { ok: false, notAvailable: true, http: res.http, error: 'not_available' };
    var d = res.data || {};
    if (d.ok === true) return { ok: true, data: d };
    return { ok: false, error: (d && d.error) || 'unknown' };
  }).catch(function(){ return { ok: false, notAvailable: true, error: 'not_available' }; });
}
function apexTeamOtpArgs(args){
  var username = teamAuth.normalizeUsername(args && args.username);
  var email = String((args && args.email) || '').trim().toLowerCase().slice(0, 100);
  return { username: username, email: email };
}
ipcMain.handle('team-send-otp', async (_e, args) => {
  var a = apexTeamOtpArgs(args);
  if (!a.username) return { ok: false, error: 'user_not_found' };
  if (!teamAuth.validateTeamEmail(a.email)) return { ok: false, error: 'email_mismatch' };
  var _otpBody = { username: a.username, email: a.email };
  if (args && typeof args.purpose === 'string' && args.purpose) _otpBody.purpose = String(args.purpose).slice(0, 20); /* R40-PROF11 — profile Gmail verify sends purpose:'profile' */
  return apexTeamOtpCall('/team/send-otp', _otpBody);
});
ipcMain.handle('team-verify-otp', async (_e, args) => {
  var a = apexTeamOtpArgs(args);
  var code = String((args && args.code) || '').trim();
  if (!/^\d{6}$/.test(code)) return { ok: false, error: 'otp_wrong' };
  var r = await apexTeamOtpCall('/team/verify-otp', { username: a.username, email: a.email, code: code });
  if (r && r.ok) { try { teamAuth.setEmailVerified(store, a.username); } catch (e) {} try { teamAuth.setVerifiedEmail(store, a.username, a.email); } catch (e) {} /* R40-PROF9 */ }
  return r;
});
ipcMain.handle('team-forgot-password', async (_e, args) => {
  var a = apexTeamOtpArgs(args);
  if (!a.username) return { ok: false, error: 'user_not_found' };
  if (!teamAuth.validateTeamEmail(a.email)) return { ok: false, error: 'email_mismatch' };
  return apexTeamOtpCall('/team/forgot-password', { username: a.username, email: a.email });
});
ipcMain.handle('team-reset-password', async (_e, args) => {
  var a = apexTeamOtpArgs(args);
  var code = String((args && args.code) || '').trim();
  var np = String((args && args.newPassword) || '');
  if (!/^\d{6}$/.test(code)) return { ok: false, error: 'otp_wrong' };
  if (np.length < 6) return { ok: false, error: 'password_too_short' };
  var h = teamAuth.hashPassword(np);
  var r = await apexTeamOtpCall('/team/reset-password', { username: a.username, email: a.email, code: code, passwordHash: h.passwordHash, salt: h.salt });
  if (r && r.ok) { try { teamAuth.setPasswordHash(store, a.username, h.passwordHash, h.salt); } catch (e) {} }
  return r;
});
// R40-LOGIN11 — auto-login after approval: ONLY for a user whose record already
// exists on THIS PC (created here at signup) AND whose Worker status is
// approved (or already approved locally). Fresh install / different user ->
// {ok:false}, renderer falls back to the normal login screen. Never a dead screen.
ipcMain.handle('team-auto-login', async (_e, args) => {
  var username = teamAuth.normalizeUsername(args && args.username);
  if (!username) return { ok: false, error: 'user_not_found' };
  var local = teamAuth.getUsers(store)[username];
  if (!local) return { ok: false, error: 'no_local_record' };
  if (local.status === 'approved') {
    var s0 = teamAuth.setApprovedAndSession(store, username);
    return s0 ? { ok: true, user: s0 } : { ok: false, error: 'unknown' };
  }
  if (!apexTeamWorkerBase()) return { ok: false, error: 'not_available' };
  try {
    var got = await apexTeamWorker('/team/user/' + encodeURIComponent(username), { method: 'GET' });
    if (!got) return { ok: false, error: 'unknown' };
    if (!got.data || got.data.ok !== true) return { ok: false, error: 'unknown' };
    if (got.data.status !== 'approved') return { ok: false, status: got.data.status || 'pending' };
    var s1 = teamAuth.setApprovedAndSession(store, username);
    return s1 ? { ok: true, user: s1 } : { ok: false, error: 'unknown' };
  } catch (e) { return { ok: false, error: 'unknown' }; }
});
// R40-PROF10 — Team Profile IPC (Round 40, v1.0.11, Team Settings last item).
// All four handlers serve ONLY the logged-in member on THIS PC (teamSession
// username — never a username taken from the renderer, so one member cannot
// edit another member's profile). The Admin flavour has no team session and
// gets {ok:false, error:'not_available'}. Passwords/hashes/OTPs are never
// logged here. The avatar handler stores the photo locally only (see
// teamAuth.setProfileAvatar) — it is never sent to the Worker.
// R40-PROF11 — Worker sync (fail-soft, via apexTeamOtpCall): POST
// /team/update-profile {username, name, passwordHash} and POST /team/set-email
// {username, email, passwordHash} (passwordHash is the LOCAL scrypt hash from
// the member's own record — the same scheme signup/login use; no plain
// password ever leaves main). Worker v4.3 not deployed yet (404 / non-200 /
// unreachable / no Worker URL) -> {ok:true, synced:false, notAvailable:true}:
// the local edit is KEPT and the renderer shows "will sync when the Worker
// is updated" — never lost, never a crash.
ipcMain.handle('team-profile-get', () => {
  if (APEX_FLAVOUR === 'admin') return { ok: false, error: 'not_available' };
  var s = teamAuth.getSession(store);
  if (!s) return { ok: false, error: 'not_logged_in' };
  return teamAuth.getProfile(store, s.username);
});
ipcMain.handle('team-profile-save-name', async (_e, args) => {
  if (APEX_FLAVOUR === 'admin') return { ok: false, error: 'not_available' };
  var s = teamAuth.getSession(store);
  if (!s) return { ok: false, error: 'not_logged_in' };
  var r = teamAuth.updateProfileName(store, s.username, (args && args.name) || '');
  if (!r.ok) return r;
  var rec = teamAuth.getUsers(store)[s.username];
  if (!rec || !rec.passwordHash) return { ok: true, name: r.name, synced: false, notAvailable: true };
  var w = await apexTeamOtpCall('/team/update-profile', { username: s.username, name: r.name, passwordHash: rec.passwordHash });
  if (w && w.ok) return { ok: true, name: r.name, synced: true };
  return { ok: true, name: r.name, synced: false, notAvailable: true };
});
ipcMain.handle('team-profile-save-avatar', (_e, args) => {
  if (APEX_FLAVOUR === 'admin') return { ok: false, error: 'not_available' };
  var s = teamAuth.getSession(store);
  if (!s) return { ok: false, error: 'not_logged_in' };
  return teamAuth.setProfileAvatar(store, s.username, (args && args.dataUrl) || '');
});
ipcMain.handle('team-profile-set-email', async (_e, args) => {
  if (APEX_FLAVOUR === 'admin') return { ok: false, error: 'not_available' };
  var s = teamAuth.getSession(store);
  if (!s) return { ok: false, error: 'not_logged_in' };
  var email = String((args && args.email) || '').trim().toLowerCase().slice(0, 100);
  if (!teamAuth.validateTeamEmail(email)) return { ok: false, error: 'email_mismatch' };
  var rec = teamAuth.getUsers(store)[s.username];
  // Only an address the Worker JUST verified by OTP may be saved here: the
  // verify step stored it via setVerifiedEmail, so an unverified (or
  // different) address is refused instead of being marked verified.
  if (!rec || !rec.emailVerified || rec.email !== email) return { ok: false, error: 'email_not_verified' };
  if (!rec.passwordHash) return { ok: true, email: email, synced: false, notAvailable: true };
  var w = await apexTeamOtpCall('/team/set-email', { username: s.username, email: email, passwordHash: rec.passwordHash });
  if (w && w.ok) return { ok: true, email: email, synced: true };
  return { ok: true, email: email, synced: false, notAvailable: true };
});
// R40-PROF13 — Change password (Profile, Round 40 follow-up, Note 7, user order
// 2026-11-28 14:59 PST). Separate from the forgot-password OTP flow: the
// logged-in member enters current + new + confirm. The renderer sends both
// passwords over IPC to main ONLY (exactly like signup/login/reset-password);
// main verifies the current password against the LOCAL scrypt hash, hashes
// the new password with a FRESH random salt (teamAuth.hashPassword — the
// exact scheme signup/login use), then POSTs /team/change-password
// {username, currentPasswordHash, newPasswordHash, newSalt} to the Worker.
// Worker missing (404 / non-200 / unreachable / no Worker URL) ->
// {ok:false, notAvailable:true} and NOTHING changes locally. On success the
// SAME new hash+salt pair is stored locally (setPasswordHash) so the member
// stays logged in with the new password. No plain password ever leaves main,
// and none is ever logged.
ipcMain.handle('team-profile-change-password', async (_e, args) => {
  if (APEX_FLAVOUR === 'admin') return { ok: false, error: 'not_available' };
  var s = teamAuth.getSession(store);
  if (!s) return { ok: false, error: 'not_logged_in' };
  var cur = String((args && args.currentPassword) || '');
  var np = String((args && args.newPassword) || '');
  if (!cur) return { ok: false, error: 'current_password_required' };
  if (np.length < 6) return { ok: false, error: 'password_too_short' };
  if (np === cur) return { ok: false, error: 'password_same_as_current' };
  var rec = teamAuth.getUsers(store)[s.username];
  if (!rec) return { ok: false, error: 'user_not_found' };
  if (!teamAuth.verifyPassword(cur, rec.salt, rec.passwordHash)) return { ok: false, error: 'current_password_wrong' };
  var h = teamAuth.hashPassword(np);
  var w = await apexTeamOtpCall('/team/change-password', { username: s.username, currentPasswordHash: rec.passwordHash, newPasswordHash: h.passwordHash, newSalt: h.salt });
  if (!w || !w.ok) {
    if (w && (w.notAvailable === true || w.http === 404)) return { ok: false, notAvailable: true, error: 'not_available' };
    return { ok: false, error: (w && w.error) || 'unknown' };
  }
  teamAuth.setPasswordHash(store, s.username, h.passwordHash, h.salt);
  return { ok: true };
});
ipcMain.handle('team-logout', () => teamAuth.logout(store));
// Approval status check (no password): the pending screen polls this every
// 20s so an approved member is sent to Log in without waiting, and so a
// signup that never reached the Worker gets a clear re-signup message.
ipcMain.handle('team-approval-status', async (_e, args) => {
  var username = teamAuth.normalizeUsername(args && args.username);
  if (!username) return { ok: false, error: 'Username nahi mila' };
  var local = teamAuth.getUsers(store)[username];
  if (local && local.status === 'approved') return { ok: true, status: 'approved', local: true };
  if (!apexTeamWorkerBase()) return { ok: true, status: 'pending', workerConfigured: false };
  try {
    var got = await apexTeamWorker('/team/user/' + encodeURIComponent(username), { method: 'GET' });
    if (!got) return { ok: true, status: 'unknown' };
    if (!got.data || got.data.ok !== true) return { ok: true, status: 'not-on-worker' };
    return { ok: true, status: got.data.status || 'pending' };
  } catch (e) { return { ok: true, status: 'unknown' }; }
});

if (APEX_FLAVOUR === 'admin') {
  ipcMain.handle('team-approvals-list', async () => {
    var pending = teamAuth.listPending(store);
    var worker = false, workerError = '';
    var base = apexTeamWorkerBase(), key = apexTeamAdminKey();
    if (base && key) {
      try {
        var res = await apexTeamWorker('/team/pending', { method: 'GET', admin: true });
        if (res && res.data && Array.isArray(res.data.pending)) {
          worker = true;
          var seen = {};
          pending.forEach(function(p){ seen[p.username] = 1; });
          res.data.pending.forEach(function(p){
            if (p && p.username && !seen[p.username]) { pending.push({ name: p.name, username: p.username, requestedAt: p.requestedAt || p.createdAt, source: 'worker' }); seen[p.username] = 1; }
          });
          pending.sort(function(a, b){ return String(a.requestedAt || '').localeCompare(String(b.requestedAt || '')); });
        } else if (res) { workerError = 'Worker reply: HTTP ' + res.http; }
          else { workerError = 'Worker unreachable — check internet / Worker URL.'; }
      } catch (e) { workerError = String((e && e.message) || e).slice(0, 120); }
    }
    return { ok: true, pending: pending, worker: worker, workerError: workerError, workerConfigured: !!(base && key), workerUrlSet: !!base, workerKeySet: !!key };
  });
  /* R40-INST8: pending-meta (Worker v4.3) — single-record GET /team/pending-meta, NOT a
     KV list op, so Admin can poll it every 10s without touching the 1,000/day list
     quota. Returns {ok, seq, pendingCount, lastSignupAt, lastChangeAt} on 200; any
     failure returns {ok:false} and the renderer fails soft (120s list poll continues). */
  ipcMain.handle('team-pending-meta', async () => {
    var base = apexTeamWorkerBase(), key = apexTeamAdminKey();
    if (!base || !key) return { ok: false, error: 'not-configured' };
    try {
      var res = await apexTeamWorker('/team/pending-meta', { method: 'GET', admin: true });
      if (!res) return { ok: false, error: 'unreachable' };
      if (res.http !== 200 || !res.data || res.data.ok !== true) return { ok: false, error: 'Worker reply: HTTP ' + res.http };
      return { ok: true, seq: (typeof res.data.seq === 'number' ? res.data.seq : 0), pendingCount: (typeof res.data.pendingCount === 'number' ? res.data.pendingCount : null), lastSignupAt: res.data.lastSignupAt || null, lastChangeAt: res.data.lastChangeAt || null };
    } catch (e) { return { ok: false, error: String((e && e.message) || e).slice(0, 120) }; }
  });
  /* R40-NOTIFY8: notify-info — version + download link for Notify Members.
     Version is APEX_VERSION (app.getVersion() = package.json, single source —
     never hardcoded anywhere else). Download link is downloadUrlAdmin from
     apexUpdateConfig() (userData/update.json override else the BUNDLED
     update.json — the same file the updater reads). The renderer prefills an
     EDITABLE field with it, so Admin can correct a stale bundled link. */
  ipcMain.handle('team-notify-info', async () => {
    var cfg = {};
    try { cfg = apexUpdateConfig() || {}; } catch (e) { cfg = {}; }
    return { ok: true, version: APEX_VERSION, downloadUrlAdmin: String(cfg.downloadUrlAdmin || cfg.downloadAdminUrl || ''), downloadUrl: String(cfg.downloadUrl || cfg.url || cfg.download || '') };
  });
  /* R40-NOTIFY7: notify-update — Admin only. POST /team/notify-update
     {usernames, version, downloadUrl} with the SAME admin-key mechanism as
     approve/reject (apexTeamWorker admin:true -> x-apex-admin-key header from
     telemetry.json teamAdminKey). Worker v4.3 returns {ok, sent:[{username,
     email, sentAt}], skipped:[{username, reason}]}. FAIL-SOFT (mandatory):
     v4.3 not deployed (404) / no key / unreachable -> {ok:false} with a plain
     error code; the renderer shows the Worker's message, never a fake success.
     No password, hash, OTP or API key ever crosses this call. */
  ipcMain.handle('team-notify-update', async (_e, args) => {
    var base = apexTeamWorkerBase(), key = apexTeamAdminKey();
    if (!base || !key) return { ok: false, error: 'not-configured' };
    var raw = (args && Array.isArray(args.usernames)) ? args.usernames : [];
    var seen = {}, usernames = [];
    raw.forEach(function (u) { var n = teamAuth.normalizeUsername(u); if (n && !seen[n]) { seen[n] = 1; usernames.push(n); } });
    if (!usernames.length) return { ok: false, error: 'no_recipients' };
    var version = String((args && args.version) || APEX_VERSION || '').trim();
    var downloadUrl = String((args && args.downloadUrl) || '').trim();
    try {
      var res = await apexTeamWorker('/team/notify-update', { method: 'POST', admin: true, body: { usernames: usernames, version: version, downloadUrl: downloadUrl } });
      if (!res) return { ok: false, error: 'unreachable' };
      if (res.http === 404) return { ok: false, notAvailable: true, error: 'not_available', http: 404 };
      if (res.http !== 200 || !res.data) return { ok: false, error: 'Worker reply: HTTP ' + res.http };
      var d = res.data;
      if (d.ok !== true) return { ok: false, error: (d && d.error) || 'unknown' };
      return { ok: true, sent: Array.isArray(d.sent) ? d.sent : [], skipped: Array.isArray(d.skipped) ? d.skipped : [] };
    } catch (e) { return { ok: false, error: String((e && e.message) || e).slice(0, 120) }; }
  });
  ipcMain.handle('team-approve', async (_e, username) => {
    var r = teamAuth.approve(store, username);
    var wOk = false;
    var base = apexTeamWorkerBase(), key = apexTeamAdminKey();
    if (base && key) {
      try { var res = await apexTeamWorker('/team/approve', { method: 'POST', admin: true, body: { username: teamAuth.normalizeUsername(username) } }); if (res && res.data && res.data.ok) wOk = true; } catch (e) {}
    }
    if (r.ok) { apexTeamWriteExport(); return r; }
    if (wOk) return { ok: true, workerOnly: true, user: { username: teamAuth.normalizeUsername(username), status: 'approved' } };
    return { ok: false, error: 'User nahi mila' };
  });
  ipcMain.handle('team-reject', async (_e, username) => {
    var r = teamAuth.reject(store, username);
    var wOk = false;
    var base = apexTeamWorkerBase(), key = apexTeamAdminKey();
    if (base && key) {
      try { var res = await apexTeamWorker('/team/reject', { method: 'POST', admin: true, body: { username: teamAuth.normalizeUsername(username) } }); if (res && res.data && res.data.ok) wOk = true; } catch (e) {}
    }
    if (r.ok) { apexTeamWriteExport(); return r; }
    if (wOk) return { ok: true, workerOnly: true, username: teamAuth.normalizeUsername(username) };
    return { ok: false, error: 'User nahi mila' };
  });
  ipcMain.handle('team-approved-list', async () => {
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
            if (m && m.username && !seen[m.username]) { approved.push({ name: m.name, username: m.username, approvedAt: m.approvedAt || m.createdAt, createdAt: m.createdAt, email: m.email || '', emailVerified: !!m.emailVerified, source: 'worker' }); seen[m.username] = 1; } /* R40-NOTIFY11: Worker email/emailVerified passed through when the Worker returns them — without them a Worker-only member cannot appear in Notify Members */
          });
          approved.sort(function (a, b) { return String(b.approvedAt || '').localeCompare(String(a.approvedAt || '')); });
        } else if (res) { workerError = 'Worker reply: HTTP ' + res.http + ' — showing this PC only.'; } /* R40-INST5: was "Worker v3 not deployed yet?" — stale since Worker v4 deployed */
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
  // Manual import (Admin): pick a Team PC's team-pending-export.json.
  ipcMain.handle('team-approvals-import-file', async () => {
    var picked = await dialog.showOpenDialog({ properties: ['openFile'], filters: [{ name: 'Team pending export (JSON)', extensions: ['json'] }] });
    if (picked.canceled || !picked.filePaths || !picked.filePaths.length) return { ok: false, cancelled: true };
    try {
      var data = JSON.parse(fs.readFileSync(picked.filePaths[0], 'utf8'));
      var arr = Array.isArray(data) ? data : (Array.isArray(data.pending) ? data.pending : null);
      if (!arr) return { ok: false, error: 'File me pending list nahi mili' };
      var r = teamAuth.importPending(store, arr);
      apexTeamWriteExport();
      return Object.assign({ ok: true }, r);
    } catch (e) { return { ok: false, error: 'Import failed: ' + String((e && e.message) || e).slice(0, 150) }; }
  });
  // Worker Admin Key (Admin Settings > Team Approvals): same value as the
  // Worker's APEX_ADMIN_KEY env secret. Stored in userData/telemetry.json
  // (never returned to the renderer - only keySet true/false). Without it,
  // Admin can never see Worker pending requests.
  ipcMain.handle('team-admin-key-get', () => ({ ok: true, keySet: !!apexTeamAdminKey(), urlSet: !!apexTeamWorkerBase(), url: apexTeamWorkerBase() }));
  ipcMain.handle('team-admin-key-save', (_e, key) => {
    var k = String(key || '').trim();
    var cfgPath = path.join(app.getPath('userData'), 'telemetry.json');
    var cfg = {};
    try { cfg = apexTelemetryConfig() || {}; } catch (e) { cfg = {}; }
    if (!k) { delete cfg.teamAdminKey; } else { cfg.teamAdminKey = k; }
    try { fs.writeFileSync(cfgPath, JSON.stringify(cfg, null, 2)); return { ok: true, keySet: !!k }; }
    catch (e) { return { ok: false, error: String((e && e.message) || e).slice(0, 200) }; }
  });
}
ipcMain.handle('apex-check-update', async () => {
  var cfg = apexUpdateConfig();
  var url = String(cfg.updateUrl || '').trim();
  if (!url) return { configured: false, updateAvailable: false, currentVersion: APEX_VERSION, note: 'No update URL configured — set updateUrl in update.json (userData folder) to a version file, e.g. a GitHub release.' };
  try {
    const res = await fetch(url, { headers: { 'Accept': 'application/json' } });
    if (!res.ok) return { configured: true, updateAvailable: false, currentVersion: APEX_VERSION, error: 'Version file HTTP ' + res.status };
    const j = await res.json();
    var v = String(j.version || j.tag || '').replace(/^v/, '');
    var dl = String(j.downloadUrl || j.url || j.download || '');
    var ch = Array.isArray(j.changes) ? j.changes.filter(function(x){return typeof x==='string'&&x;}).slice(0,20) : [];
    var dlA = String(j.downloadUrlAdmin || j.downloadAdminUrl || '');
    return { configured: true, updateAvailable: apexVerNewer(v, APEX_VERSION), latestVersion: v, currentVersion: APEX_VERSION, downloadUrl: dl, downloadUrlAdmin: dlA, changes: ch };
  } catch (e) { return { configured: true, updateAvailable: false, currentVersion: APEX_VERSION, error: String((e && e.message) || e).slice(0, 200) }; }
});
// ---- Auto-update instant download 1.0.2 (user): downloads the new exe to Downloads, then opens it.
// Portable exe: opening it runs the new version at once. Follows GitHub redirects (max 5).
ipcMain.handle('apex-download-update', async (_e, url, ver) => {
  var u = String(url || '').trim();
  if (!u) return { ok: false, error: 'No download URL' };
  try {
    const https = require('https'), http = require('http');
    var name = 'APEX-AI-MEDIA-' + (APEX_FLAVOUR === 'admin' ? 'Admin' : 'Team') + '-v' + String(ver || 'latest') + '.exe';
    try { var bn = decodeURIComponent(u.split('/').pop() || ''); if (/\.exe$/i.test(bn)) name = bn; } catch (e2) {}
    var dest = path.join(app.getPath('downloads'), name);
    var cur = u;
    for (var hops = 0; hops < 5; hops++) {
      var buf = await new Promise(function (resolve, reject) {
        var lib = cur.indexOf('https:') === 0 ? https : http;
        lib.get(cur, { headers: { 'User-Agent': 'APEX-AI-MEDIA-updater' } }, function (res) {
          if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) { resolve({ redirect: res.headers.location }); res.resume(); return; }
          if (res.statusCode !== 200) { reject(new Error('Download HTTP ' + res.statusCode)); res.resume(); return; }
          var chunks = [];
          res.on('data', function (c) { chunks.push(c); });
          res.on('end', function () { resolve({ data: Buffer.concat(chunks) }); });
          res.on('error', reject);
        }).on('error', reject);
      });
      if (buf.redirect) { cur = new URL(buf.redirect, cur).toString(); continue; }
      fs.writeFileSync(dest, buf.data);
      var openErr = await shell.openPath(dest);
      if (openErr) return { ok: false, error: 'Could not open the new version: ' + String(openErr).slice(0, 200) };
      // UPDATE 2026-11-26 (user: click Update -> download -> update, everything works):
      // portable exe — the new version is now running, so close the old one after a
      // short delay so only the new version stays open. No in-place replace is
      // possible while the old exe is running (Windows locks it).
      setTimeout(function(){ try { app.quit(); } catch (e) {} }, 1200);
      return { ok: true, path: dest, relaunched: true };
    }
    return { ok: false, error: 'Too many redirects' };
  } catch (e) { return { ok: false, error: String((e && e.message) || e).slice(0, 200) }; }
});
// ---- TEAM AUTO-UPDATE 2026-11-26 (user: Admin update kare to Team ka bhi auto update ho jaye) ----
// Team app: launch par check + har 4 ghante me dobara; naya version mile to background me
// auto-download (progress events). GAP 5 NEXT-LAUNCH (2026-11-28): download poora hote hi
// koi Restart prompt nahi — pending record ('apexAutoUpdatePending' {version, path}) agle
// launch par khud apply hota hai (apexApplyPendingUpdate, window khulne se pehle).
// Download hamesha isi flavour ka exe leta hai — Team kabhi Admin URL nahi kholta (URL renderer
// se aata hai, aur Team renderer sirf downloadUrl bhejta hai). Admin ka flow same rahe — Admin
// renderer downloadUrlAdmin bhejta hai, is handler ko URL se koi matlab nahi.
// Setting: electron-store 'apexAutoUpdate' (default ON). Download record: 'apexAutoUpdateDownload'
// {version, path} — dobara download nahi hota jab tak file maujood hai. Pending record:
// 'apexAutoUpdatePending' {version, path} — next launch par apply hota hai.
ipcMain.handle('apex-auto-update-get', () => {
  var v = store.get('apexAutoUpdate', null);
  return { on: v === null ? true : !!v };
});
ipcMain.handle('apex-auto-update-set', (_e, on) => {
  try { store.set('apexAutoUpdate', !!on); return { ok: true, on: !!on }; }
  catch (e) { return { ok: false, error: String((e && e.message) || e).slice(0, 200) }; }
});
ipcMain.handle('apex-download-update-bg', async (event, url, ver) => {
  var u = String(url || '').trim();
  if (!u) return { ok: false, error: 'No download URL' };
  var version = String(ver || 'latest');
  try {
    var name = 'APEX-AI-MEDIA-' + (APEX_FLAVOUR === 'admin' ? 'Admin' : 'Team') + '-v' + version + '.exe';
    try { var bn = decodeURIComponent(u.split('/').pop() || ''); if (/\.exe$/i.test(bn)) name = bn; } catch (e2) {}
    var dest = path.join(app.getPath('downloads'), name);
    // Already downloaded for this version? File maujood ho to dobara download nahi — seedha path do.
    try {
      var prev = store.get('apexAutoUpdateDownload', null);
      if (prev && prev.version === version && prev.path === dest && fs.existsSync(dest) && fs.statSync(dest).size > 0) {
        /* GAP 5 NEXT-LAUNCH (2026-11-28): pehle se downloaded file bhi next launch par apply ho. */
        try { store.set('apexAutoUpdatePending', { version: version, path: dest }); } catch (e3b) {}
        return { ok: true, path: dest, already: true, size: fs.statSync(dest).size };
      }
    } catch (e3) {}
    const https = require('https'), http = require('http');
    var cur = u, total = 0, received = 0;
    var sendProgress = function (done) {
      try {
        var w = (event && event.sender) || (mainWindow && mainWindow.webContents);
        if (w) w.send('apex-update-progress', { received: received, total: total, percent: total > 0 ? Math.round(received / total * 100) : 0, version: version, done: !!done });
      } catch (e4) {}
    };
    for (var hops = 0; hops < 5; hops++) {
      var got = await new Promise(function (resolve, reject) {
        var lib = cur.indexOf('https:') === 0 ? https : http;
        lib.get(cur, { headers: { 'User-Agent': 'APEX-AI-MEDIA-updater' } }, function (res) {
          if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) { resolve({ redirect: res.headers.location }); res.resume(); return; }
          if (res.statusCode !== 200) { reject(new Error('Download HTTP ' + res.statusCode)); res.resume(); return; }
          total = Number(res.headers['content-length'] || 0) || 0;
          var ws = fs.createWriteStream(dest);
          res.on('data', function (c) { received += c.length; sendProgress(false); });
          res.on('end', function () { ws.end(); resolve({ done: true }); });
          res.on('error', function (err) { try { ws.destroy(); } catch (e5) {} reject(err); });
          ws.on('error', reject);
          res.pipe(ws);
        }).on('error', reject);
      });
      if (got.redirect) { cur = new URL(got.redirect, cur).toString(); received = 0; total = 0; continue; }
      sendProgress(true);
      try { store.set('apexAutoUpdateDownload', { version: version, path: dest }); } catch (e6) {}
      /* GAP 5 NEXT-LAUNCH (2026-11-28, user decision "Agli baar khulte hi"): background
         download ke baad koi Restart prompt nahi — ye pending record agle launch par
         khud apply hota hai (apexApplyPendingUpdate, createWindow se pehle). */
      try { store.set('apexAutoUpdatePending', { version: version, path: dest }); } catch (e6b) {}
      return { ok: true, path: dest, already: false, size: received };
    }
    return { ok: false, error: 'Too many redirects' };
  } catch (e) { return { ok: false, error: String((e && e.message) || e).slice(0, 200) }; }
});
// Restart & Update: downloaded exe kholo (naya version start), purana 1.2s baad band.
ipcMain.handle('apex-open-update', async (_e, filePath) => {
  var p = String(filePath || '').trim();
  if (!p) return { ok: false, error: 'No downloaded file' };
  try {
    if (!fs.existsSync(p)) return { ok: false, error: 'Downloaded file not found — download again from Settings.' };
    var openErr = await shell.openPath(p);
    if (openErr) return { ok: false, error: 'Could not open the new version: ' + String(openErr).slice(0, 200) };
    setTimeout(function(){ try { app.quit(); } catch (e) {} }, 1200);
    return { ok: true, path: p, relaunched: true };
  } catch (e) { return { ok: false, error: String((e && e.message) || e).slice(0, 200) }; }
});
// ---- Admin PIN (simple local gate; stored in electron-store on this PC, NOT encrypted) ----
ipcMain.handle('apex-admin-pin-set', (_e, pin) => { store.set('adminPin', String(pin || '')); return { ok: true, pinSet: !!String(pin || '') }; });
ipcMain.handle('apex-admin-pin-check', (_e, pin) => ({ ok: String(pin || '') !== '' && String(pin || '') === String(store.get('adminPin', '')) }));
ipcMain.handle('apex-admin-pin-clear', () => { store.delete('adminPin'); return { ok: true }; });
// ---- Admin custom styles (this PC only; renderer also mirrors them in localStorage so they load synchronously) ----
ipcMain.handle('apex-custom-styles-get', () => store.get('apexCustomStyles', []));
ipcMain.handle('apex-custom-styles-save', (_e, arr) => { store.set('apexCustomStyles', Array.isArray(arr) ? arr : []); return { ok: true }; });


// ---- Central usage telemetry (anonymous COUNTS ONLY) ----
// telemetry.json: bundled (update.json jaisa) else userData/telemetry.json override.
// {"telemetryUrl":"https://apex-telemetry.<you>.workers.dev"} — empty/missing = OFF, app bilkul normal chalega.
// Bheja jata hai: launch {pcId, flavour, appVersion, timestamp}; generate {pcId, styleName, timestamp}.
// USAGE USERNAME (2026-11-27, user decision): har /track event me logged-in
// username bhi jata hai (Team: session username; Admin: 'admin'; login nahi to
// field nahi bheja jata) taaki Admin Usage me har PC ke saamne kaun login hai dikhe.
// KABHI NAHI bheja jata: file naam/path, script, prompt, API key, password/hash.
// (Username sirf Usage table ke liye jata hai — user decision 2026-11-27.)
// Fire-and-forget, 5s timeout, offline ho to chupchaap skip.
// pcId: electron-store me saved random UUID (apexPcId) — koi naam nahi, sirf ginti ke liye. ----
function apexTelemetryConfig(){
  var bundled = path.join(__dirname, 'telemetry.json');
  var userCfg = path.join(app.getPath('userData'), 'telemetry.json');
  try { if (fs.existsSync(userCfg)) return JSON.parse(fs.readFileSync(userCfg, 'utf8')); } catch (e) {}
  try { if (fs.existsSync(bundled)) return JSON.parse(fs.readFileSync(bundled, 'utf8')); } catch (e) {}
  return { telemetryUrl: '' };
}
function apexTelemetryUrl(){
  var cfg = apexTelemetryConfig();
  var u = String((cfg && cfg.telemetryUrl) || '').trim().replace(/\/+$/, '');
  if (!u) return '';
  if (/^https:\/\//.test(u)) return u;
  if (/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?(\/|$)/.test(u)) return u; // local test only
  return '';
}
/* USAGE USERNAME (2026-11-27): logged-in username for /track events.
   Team: teamAuth session username; Admin: 'admin'; not logged in: '' (field
   omitted). NEVER password/hash — username only. */
function apexTelemetryUsername(){
  try {
    if (APEX_FLAVOUR === 'admin') return 'admin';
    var s = teamAuth.getSession(store);
    return (s && s.username) ? String(s.username) : '';
  } catch (e) { return ''; }
}
function apexTelemetrySend(body){
  try {
    var url = apexTelemetryUrl();
    if (!url) return;
    var u = apexUsage(); // pcId yahi banta hai (cached — launch count dobara nahi badhta)
    var payload = Object.assign({ pcId: u.pcId, flavour: APEX_FLAVOUR, appVersion: APEX_VERSION, timestamp: new Date().toISOString() }, body || {});
    var _tu = apexTelemetryUsername(); if (_tu) payload.username = _tu; // USAGE USERNAME (2026-11-27): username only, never password/hash
    var ctrl = new AbortController(); var to = setTimeout(function(){ try { ctrl.abort(); } catch (e) {} }, 5000);
    fetch(url + '/track', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload), signal: ctrl.signal })
      .then(function(){ try { clearTimeout(to); } catch (e) {} })
      .catch(function(){ try { clearTimeout(to); } catch (e) {} });
  } catch (e) {}
}
function apexTelemetryLaunch(){ apexTelemetrySend({ type: 'launch' }); }
/* HEARTBEAT (GAP 2, 2026-11-27; R46 2026-11-29 KV PUT fix): app chalte hue har 30 min Worker ko batata hai
   "main abhi chal raha hoon" — Admin Usage me per-PC LIVE status ACTIVE
   (<35 min heartbeat) / OFFLINE dikhta hai. Launch count nahi badhta. Open par
   'launch' aur band par 'close' bhi ek-ek PUT bhejte hain; 30-min heartbeat
   sirf crash safety net hai (48 PUTs/day/PC vs 1,000/day KV limit). */
function apexTelemetryHeartbeat(){ apexTelemetrySend({ type: 'heartbeat' }); }
function apexTelemetryClose(){
  try {
    var url = apexTelemetryUrl();
    if (!url) return;
    var u = apexUsage();
    var _cp = { pcId: u.pcId, flavour: APEX_FLAVOUR, appVersion: APEX_VERSION, timestamp: new Date().toISOString(), type: 'close' };
    var _cu = apexTelemetryUsername(); if (_cu) _cp.username = _cu; // USAGE USERNAME (2026-11-27)
    fetch(url + '/track', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(_cp), keepalive: true }).catch(function(){});
  } catch (e) {}
}
var _apexHeartbeatTimer = null;
function apexTelemetryStartHeartbeat(){
  if (_apexHeartbeatTimer) return;
  try { _apexHeartbeatTimer = setInterval(function(){ try { apexTelemetryHeartbeat(); } catch (e) {} }, 1800000); } catch (e) {} /* R46: 30 min (was 60s) */
}

ipcMain.handle('apex-telemetry-generate', (_e, styleName) => { apexTelemetrySend({ type: 'generate', styleName: String(styleName || '').slice(0, 100) }); return { ok: true }; });
ipcMain.handle('apex-telemetry-stats', async () => {
  var url = apexTelemetryUrl();
  if (!url) return { configured: false, error: 'Telemetry not configured — set telemetryUrl in telemetry.json (see apex-telemetry-setup.txt).' };
  try {
    const res = await fetch(url + '/stats', { headers: { 'Accept': 'application/json' } });
    if (!res.ok) return { configured: true, error: 'Stats HTTP ' + res.status };
    return Object.assign({ configured: true }, await res.json());
  } catch (e) { return { configured: true, error: String((e && e.message) || e).slice(0, 200) }; }
});
ipcMain.handle('apex-telemetry-config', () => ({ configured: !!apexTelemetryUrl(), url: apexTelemetryUrl(), userDataPath: app.getPath('userData') }));
ipcMain.handle('apex-telemetry-save-url', (_e, url) => {
  var u = String(url || '').trim().replace(/\/+$/, '');
  var cfgPath = path.join(app.getPath('userData'), 'telemetry.json');
  // Preserve a saved teamAdminKey - overwriting telemetry.json must never wipe it.
  var keepKey = '';
  try { var _prev = apexTelemetryConfig() || {}; keepKey = String((_prev && _prev.teamAdminKey) || '').trim(); } catch (e) {}
  var out = { telemetryUrl: u };
  if (keepKey) out.teamAdminKey = keepKey;
  if (!u) { try { fs.writeFileSync(cfgPath, JSON.stringify(out, null, 2)); } catch (e) {} return { ok: true, configured: false }; }
  if (!/^https:\/\//.test(u) && !/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?(\/|$)/.test(u)) return { ok: false, error: 'URL must start with https:// (Worker URL)' };
  try { fs.writeFileSync(cfgPath, JSON.stringify(out, null, 2)); return { ok: true, configured: true }; }
  catch (e) { return { ok: false, error: String((e && e.message) || e).slice(0, 200) }; }
});

const GROQ_URL = 'https://api.groq.com/openai/v1/audio/transcriptions';
const GROQ_MODELS_URL = 'https://api.groq.com/openai/v1/models';
const GROQ_TTS_URL = 'https://api.groq.com/openai/v1/audio/speech';
const GROQ_CHAT_URL = 'https://api.groq.com/openai/v1/chat/completions';
const GROQ_TRANSLATE_MODEL = 'openai/gpt-oss-120b'; // llama-3.3-70b-versatile Groq par 2026-08-16 band ho gaya
const GROQ_TTS_MODEL = 'canopylabs/orpheus-v1-english'; // playai-tts Groq par 2025-12-31 band ho gaya; Orpheus sirf English (+Arabic alag model)
const GROQ_TTS_MAX_CHARS = 200; // Orpheus input limit: max 200 characters per request (Groq docs)
const GROQ_TTS_VOICES = ['autumn', 'diana', 'hannah', 'austin', 'daniel', 'troy']; // Orpheus English voices (Groq docs)
// ---- Gemini BACKUP key (user, 2026-11-24): Groq 429 / limit / fail hone par tool khud
// Gemini backup key se kaam karega — Translate/script-writing pehle, TTS bhi.
// Groq hamesha PRIMARY rehta hai; Gemini sirf tab jab Groq fail ho ya Groq key na ho.
// Models: resolved dynamically per key (gemini-resolver.js) — never hardcoded; TTS picks a tts model, vision/text never pick one.
// Gemini TTS multilingual hai (English + Spanish/Hindi/Russian/Portuguese bhi bolta hai),
// isliye non-English script + Groq voice + Gemini key saved ho to TTS Gemini se hota hai
// (Groq Orpheus sirf English bolta hai). Gemini PCM 24kHz mono deta hai — WAV me wrap karte hain.
const GEMINI_API_BASE = 'https://generativelanguage.googleapis.com/v1beta';
const geminiResolver = require('./gemini-resolver'); // R51: shared Gemini model resolver (brief section 6) — NO hardcoded model names; every Gemini call goes through geminiResolver.geminiGenerate (text/vision/tts).
const GEMINI_KEY_URL = 'https://aistudio.google.com/app/apikey'; // "Get Key" button yahi kholta hai
// Orpheus voice label -> Gemini prebuilt voice (label hi map hota hai, koi clone nahi)
const GEMINI_TTS_VOICES = { autumn: 'Aoede', diana: 'Kore', hannah: 'Leda', austin: 'Charon', daniel: 'Fenrir', troy: 'Puck' };
function geminiKeysFrom(args){
  var ks = [];
  var names = ['geminiKey', 'geminiKey2', 'geminiKey3', 'geminiKey4'];
  var argKeys = [args && args.geminiKey, args && args.geminiKey2, args && args.geminiKey3, args && args.geminiKey4];
  for (var i = 0; i < names.length; i++) {
    var k = String(argKeys[i] || store.get(names[i], '')).trim();
    if (k && ks.indexOf(k) < 0) ks.push(k);
  }
  return ks;
}
function geminiKeyFrom(args){ var ks = geminiKeysFrom(args); return ks.length ? ks[0] : ''; }
// ---- Groq Keys 1-5: service divide — chunks keys me batte hain,
// 429 aane par usi chunk ko agli key se retry karo (Key 1 -> 2 -> 3 -> 4 -> 5).
// Koi key value kabhi log ya error message me nahi dikhani — sirf "Key 1".."Key 5" likho. ----
function groqKeysFrom(args){
  var ks = [];
  var names = ['groqKey', 'groqKey2', 'groqKey3', 'groqKey4', 'groqKey5'];
  var argKeys = [args && args.key, args && args.key2, args && args.key3, args && args.key4, args && args.key5];
  for (var i = 0; i < names.length; i++) {
    var k = String(argKeys[i] || store.get(names[i], '')).trim();
    if (k && ks.indexOf(k) < 0) ks.push(k);
  }
  return ks;
}
function groqKeyAt(args, i){
  var ks = groqKeysFrom(args);
  if (!ks.length) return '';
  return ks[(((i || 0) % ks.length) + ks.length) % ks.length];
}
var GROQ_429_BACKOFF = [5000, 10000, 20000, 40000];
// Gemini text (translate / script writing): systemInstruction + user text -> plain text
// Gemini text (translate / script writing) via the shared resolver (R51): no hardcoded model.
async function geminiChatText(gkey, sysPrompt, userText, temp){
  const out = await geminiResolver.geminiGenerate(gkey, { systemInstruction: { parts: [{ text: String(sysPrompt || '') }] }, contents: [{ parts: [{ text: String(userText || '') }] }], generationConfig: { temperature: (typeof temp === 'number' ? temp : 0.3), maxOutputTokens: 8192 } }, { kind: 'text' });
  const t = out.text;
  if (!t) throw new Error('Gemini returned an empty reply');
  return t;
}
// Gemini TTS: 24kHz mono 16-bit PCM (base64) -> WAV buffer me wrap karke base64 WAV
// Gemini TTS via the shared resolver (R51): the resolver picks a tts-capable model dynamically.
async function geminiTtsWav(gkey, text, voice){
  const voiceName = GEMINI_TTS_VOICES[voice] || 'Puck';
  const out = await geminiResolver.geminiGenerate(gkey, { contents: [{ parts: [{ text: String(text || '') }] }], generationConfig: { responseModalities: ['AUDIO'], speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: voiceName } } } } }, { kind: 'tts' });
  const json = out.json;
  const parts = json && json.candidates && json.candidates[0] && json.candidates[0].content && json.candidates[0].content.parts;
  const b64 = parts ? (parts.map(function(pt){ return (pt.inlineData && pt.inlineData.data) || ''; }).join('')) : '';
  if (!b64) throw new Error('Gemini TTS returned empty audio');
  const pcm = Buffer.from(b64, 'base64');
  const wav = writeWav({ audioFormat: 1, channels: 1, sampleRate: 24000, bitsPerSample: 16 }, pcm);
  return { audioBase64: wav.toString('base64'), contentType: 'audio/wav' };
}
// Voice labels (sirf label, koi clone nahi): APEX VALENTINO=troy,
// APEX PSYCHOLOGY 2D=autumn (label only), APEX BRAIN=troy (label only),
// APEX KNIGHT=austin (label only). Kisi dusre creator ki voice ka clone nahi hai.
// Groq Orpheus sirf English me bolta hai — Spanish/Hindi/Russian/Portuguese ke liye
// Groq TTS nahi chalta; unke liye HeyGen voice (Settings me HeyGen key) ya browser free voice.
const HEYGEN_TTS_URL = 'https://api.heygen.com/v3/models/audio/tts';
const HEYGEN_VOICE_IDS = { 'heygen:ibrahim-knight': '2329f1e2d1ee4438ac59e9853ff2a610', 'heygen:my-vioce-spanish': 'd51968d376d646c6bb1657f0ed9aba7c' };
const HEYGEN_MSG = 'Send the script to me (in the Muse chat) and I will make the audio with HeyGen';
const os = require('os');

let mainWindow = null;

/* GAP 5 NEXT-LAUNCH AUTO-APPLY (2026-11-28, user decision "Agli baar khulte hi"):
   Background download ke baad koi "Restart & Update" prompt nahi aata — download
   sirf electron-store me pending record karta hai ('apexAutoUpdatePending'
   {version, path}). Agle launch par, window khulne se PEHLE, ye function pending
   update ko apply karta hai: naya exe launch + purana app band. Member ko kuch
   dabana nahi padta, koi countdown nahi.
   Guards (fail-safe, koi loop nahi):
   - pending.version current version se NEWER hona chahiye (apexVerNewer) — naya
     version khud ko dobara launch nahi karega (isliye loop impossible hai).
   - file maujood + size > 0 + .exe honi chahiye; warna pending clear + normal launch.
   - shell.openPath fail ho to pending + dedupe dono clear (agle check par fresh
     download) + normal launch — app kabhi atakti nahi.
   Returns true = update apply hua (caller window NA banaye), false = normal launch. */
async function apexApplyPendingUpdate(){
  var pend = null;
  try { pend = store.get('apexAutoUpdatePending', null); } catch (e) { pend = null; }
  if (!pend || !pend.path || !pend.version) return false;
  var p = String(pend.path), v = String(pend.version);
  var stale = !apexVerNewer(v, APEX_VERSION) || !/\.exe$/i.test(p);
  if (!stale) {
    try { stale = !fs.existsSync(p) || fs.statSync(p).size <= 0; } catch (e2) { stale = true; }
  }
  if (stale) { try { store.delete('apexAutoUpdatePending'); } catch (e3) {} return false; }
  var openErr = null;
  try { openErr = await shell.openPath(p); } catch (e4) { openErr = String((e4 && e4.message) || e4); }
  if (openErr) {
    /* Naya exe khula nahi — pending + dedupe clear taaki agla check fresh download kare; app normal chalegi. */
    try { store.delete('apexAutoUpdatePending'); } catch (e5) {}
    try { store.delete('apexAutoUpdateDownload'); } catch (e6) {}
    return false;
  }
  try { store.delete('apexAutoUpdatePending'); } catch (e7) {}
  try { app.quit(); } catch (e8) {}
  return true;
}

// ---- RENDER-SPEED FIX 2026-11-28 (R36 FULL FIX — background render throttle) ----
// powerSaveBlocker keeps the OS from suspending the app while a render runs.
// Lifetime is PER RENDER (not app lifetime — holding 'prevent-app-suspension'
// forever would keep the PC awake while idle): the renderer asks at render start
// (apexRenderPsb(true)) and releases at render end/fail; start is idempotent so
// a Fast Render falling back to realtime render never double-starts, and
// before-quit releases it as a safety net.
var _apexPsbId=null;
function apexRenderPsbStart(){ try{ if(_apexPsbId===null){ _apexPsbId=powerSaveBlocker.start('prevent-app-suspension'); } return {ok:true, id:_apexPsbId}; }catch(e){ return {ok:false, error:String((e&&e.message)||e)}; } }
function apexRenderPsbStop(){ try{ if(_apexPsbId!==null){ powerSaveBlocker.stop(_apexPsbId); _apexPsbId=null; } return {ok:true}; }catch(e){ _apexPsbId=null; return {ok:false, error:String((e&&e.message)||e)}; } }
ipcMain.handle('apex-render-psb-start', function(){ return apexRenderPsbStart(); });
ipcMain.handle('apex-render-psb-stop', function(){ return apexRenderPsbStop(); });

// ---- R41-P10-W3 CSP (Electron security warning fix) ----
// session.defaultSession.webRequest.onHeadersReceived sets a
// Content-Security-Policy on every response. No eval allowance at all:
// the app uses no dynamic code execution (verified 0 occurrences in
// main.js + index.html), and an eval allowance is exactly the token the
// Electron warning complains about. 'unsafe-inline' IS needed (whole
// renderer is inline script/style).
// Narrow external hosts only, per verified index.html call sites:
// script cdnjs (JSZip), style fonts.googleapis.com, font files
// fonts.gstatic.com; img/media blob:+data:+https:, connect https:+blob:
// (fetch() of blob: audio/image URLs). file:// loading unaffected:
// header is only ADDED, 'self' covers the app's own file:// origin.
var APEX_CSP_POLICY = "default-src 'self'; script-src 'self' 'unsafe-inline' https://cdnjs.cloudflare.com; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; img-src 'self' data: https: blob: apex-file:; media-src 'self' data: blob: https: apex-file:; connect-src 'self' https: blob: apex-file:; font-src 'self' data: https://fonts.gstatic.com";
var _apexCspApplied = false;
function apexApplyCsp() {
  if (_apexCspApplied) return;
  _apexCspApplied = true;
  session.defaultSession.webRequest.onHeadersReceived(function (details, callback) {
    var h = details.responseHeaders || {};
    h['Content-Security-Policy'] = [APEX_CSP_POLICY];
    callback({ responseHeaders: h });
  });
}

function createWindow() {
  try { apexUsage(); } catch (e) {}
  try { apexApplyCsp(); } catch (e) {} /* R41-P10-W3: CSP header before window creation */
  try { apexTelemetryLaunch(); } catch (e) {}
  try { apexTelemetryStartHeartbeat(); } catch (e) {}
  try { apexTeamSyncPending(); apexTeamSyncStartRetry(); } catch (e) {}
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 800,
    icon: path.join(__dirname, 'icon-admin.png'),
    title: 'APEX AI MEDIA — Admin — by Ibrahim Khan',
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
      backgroundThrottling: false /* R36: renderer timers + rAF keep firing while the window is backgrounded/minimised */
    }
  });
  mainWindow.loadFile(path.join(__dirname, 'index.html'));
  /* R50 WHITE-SCREEN WATCHDOG: if the renderer dies (crash / OOM / killed) the maximised window goes white with no message. Tell the user and offer to reload — projects are saved, the export can be retried. */
  mainWindow.webContents.on('render-process-gone', function(_e, details){
    try{
      if(!mainWindow) return;
      var _reason=(details&&details.reason)||'crashed';
      dialog.showMessageBox(mainWindow,{type:'warning',title:'APEX AI MEDIA — the app window stopped',
        message:'The app window stopped ('+_reason+'). This can happen when a Fast Render uses all of the PC\u2019s memory.',
        detail:'Your projects are saved. Click Reload to restart the app window, then retry the export. If it happens again, try a lower export resolution (720p) or close other apps first.',
        buttons:['Reload','Close app'], defaultId:0}).then(function(r){
          if(r.response===0){ try{ if(mainWindow) mainWindow.reload(); }catch(e){} }
          else { try{ app.quit(); }catch(e){} }
        });
    }catch(e){}
  });
  mainWindow.on('closed', () => { mainWindow = null; });
}

app.whenReady().then(async function(){
  /* R54 STEP 4: apex-file://file?path=<encoded absolute path> serves local files
     to the hidden render window. The path rides in the query (not the host), so
     Windows drive letters survive URL parsing. */
  try{
    protocol.registerFileProtocol('apex-file', function(request, callback){
      try{
        var _u=new URL(String(request.url||''));
        var _p=_u.searchParams.get('path')||'';
        if(!_p) return callback({error:-6});
        /* CORS headers: fetch() (audio mix + playback URL) is CORS-checked, unlike
           <img> loads — without these the fetch fails and the mix comes out silent. */
        callback({path:_p, headers:{'Access-Control-Allow-Origin':'*'}});
      }catch(e){ try{ callback({error:-6}); }catch(_e){} }
    });
  }catch(e){}
  /* R54 STEP 5 G12: sweep orphaned render temps from earlier runs — a crash or a
     failed job used to leave apex-render-* files in os.tmpdir() forever. */
  try{
    var _td=os.tmpdir(), _tn=0;
    fs.readdirSync(_td).forEach(function(_f){ if(_f.indexOf('apex-render-')===0){ try{ fs.unlinkSync(path.join(_td,_f)); _tn++; }catch(e){} } });
    if(_tn) try{ console.log('[apex-render] startup sweep removed '+_tn+' orphaned temp file(s)'); }catch(e){}
  }catch(e){}
  /* GAP 5 NEXT-LAUNCH (2026-11-28): pending update ho to window khole bina naya
     version launch karo + purana band karo. */
  try { if (await apexApplyPendingUpdate()) return; } catch (e) {}
  createWindow();
});
app.on('before-quit', () => { try { apexTelemetryClose(); } catch (e) {} try { apexRenderPsbStop(); } catch (e) {} });
app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });
app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) createWindow(); });

// ---- Groq key: electron-store (PC userData), localStorage se alag, refresh/restart par bhi rahegi ----
// ---- Open external link — sirf ye 2 URLs allow hain, koi aur nahi khulta ----
ipcMain.handle('open-external', async (_e, url) => {
  const allowed = ['https://console.groq.com/keys', 'https://www.capcut.com/', 'https://aistudio.google.com/app/apikey', 'https://www.pexels.com/api/', 'https://pixabay.com/api/docs/', 'https://resend.com/api-keys'];
  const u = String(url || '');
  if (!allowed.includes(u)) return { ok: false, error: 'This URL is not allowed' };
  await shell.openExternal(u);
  return { ok: true };
});

ipcMain.handle('groq-get-key', () => store.get('groqKey', ''));
ipcMain.handle('groq-get-key2', () => store.get('groqKey2', ''));
ipcMain.handle('groq-get-key3', () => store.get('groqKey3', ''));
ipcMain.handle('groq-get-key4', () => store.get('groqKey4', ''));
ipcMain.handle('groq-get-key5', () => store.get('groqKey5', ''));

// ---- WhatsApp Support: INBUILT only — number is hardcoded here, never shown or editable in the UI ----
// Tool me sirf icon-only button hai — auto-reply tool ke andar se nahi hota. WhatsApp par
// Muse agent tabhi reply karega jab WhatsApp Muse se connected ho (Muse app me
// WhatsApp connect karna user ko khud karna hoga).
const WA_DEFAULT_NUMBER = '918619086224';
function waSupportNumber() { return WA_DEFAULT_NUMBER; }
ipcMain.handle('support-open-whatsapp', async () => {
  const n = waSupportNumber();
  const url = 'https://wa.me/' + n;
  await shell.openExternal(url);
  return { ok: true, url: url, number: n };
});
// ---- APEX AI COMMUNITY group link: Admin sets it in Settings, saved per-PC in electron-store ----
const COMMUNITY_DEFAULT_LINK = 'https://chat.whatsapp.com/CHvzGbf1YAyH4vEh8cauAz';
ipcMain.handle('community-get-link', () => store.get('communityLink', '') || COMMUNITY_DEFAULT_LINK);
ipcMain.handle('community-save-link', (_e, link) => { const v = String(link || '').trim(); if (v) store.set('communityLink', v); else store.delete('communityLink'); return { ok: true }; });
ipcMain.handle('community-open', async (_e, link) => {
  const u = String(link || '').trim();
  let host = '';
  try { host = new URL(u).hostname.toLowerCase(); } catch (e) { return { ok: false, error: 'Invalid community link' }; }
  const allowedHosts = ['chat.whatsapp.com', 'wa.me', 't.me', 'telegram.me', 'telegram.org'];
  if (!u.startsWith('https://') || !allowedHosts.includes(host)) return { ok: false, error: 'Community link must be a WhatsApp or Telegram group invite link (https://)' };
  await shell.openExternal(u);
  return { ok: true };
});
ipcMain.handle('groq-save-key', (_e, key) => {
  const k = String(key || '').trim();
  if (!k) return { ok: false, error: 'Key is empty' };
  store.set('groqKey', k);
  return { ok: true };
});
ipcMain.handle('groq-clear-key', () => { store.delete('groqKey'); return { ok: true }; });
ipcMain.handle('groq-save-key2', (_e, key) => {
  const k = String(key || '').trim();
  if (!k) return { ok: false, error: 'Key is empty' };
  store.set('groqKey2', k);
  return { ok: true };
});
ipcMain.handle('groq-clear-key2', () => { store.delete('groqKey2'); return { ok: true }; });
[3, 4, 5].forEach(function(n){
  ipcMain.handle('groq-save-key' + n, (_e, key) => {
    const k = String(key || '').trim();
    if (!k) return { ok: false, error: 'Key is empty' };
    store.set('groqKey' + n, k);
    return { ok: true };
  });
  ipcMain.handle('groq-clear-key' + n, () => { store.delete('groqKey' + n); return { ok: true }; });
  ipcMain.handle('groq-test-key' + n, async (_e, key) => {
    const k = String(key || store.get('groqKey' + n, '')).trim();
    if (!k) return { ok: false, status: 0, error: 'Key is empty — paste Key ' + n + ' in Settings and press Save Key ' + n };
    try {
      const res = await fetch(GROQ_MODELS_URL, { headers: { Authorization: 'Bearer ' + k } });
      if (res.ok) return { ok: true, status: res.status };
      const txt = await res.text().catch(() => '');
      return { ok: false, status: res.status, error: res.status === 401 ? '401 = Key ' + n + ' is wrong' : res.status === 429 ? '429 = Groq limit — wait a while and try again' : 'Groq error ' + res.status + ': ' + txt.slice(0, 200) };
    } catch (err) {
      return { ok: false, status: 0, error: 'Network error: ' + (err && err.message ? err.message : err) };
    }
  });
});

// ---- Gemini backup key: electron-store (Groq key jaisa hi — ek baar save, dobara nahi mangega) ----
ipcMain.handle('gemini-get-key', () => store.get('geminiKey', ''));
ipcMain.handle('gemini-save-key', (_e, key) => {
  const k = String(key || '').trim();
  if (!k) return { ok: false, error: 'Key is empty' };
  store.set('geminiKey', k);
  return { ok: true };
});
ipcMain.handle('gemini-clear-key', () => { store.delete('geminiKey'); return { ok: true }; });
[2, 3, 4].forEach(function(n){
  ipcMain.handle('gemini-get-key' + n, () => store.get('geminiKey' + n, ''));
  ipcMain.handle('gemini-save-key' + n, (_e, key) => {
    const k = String(key || '').trim();
    if (!k) return { ok: false, error: 'Key is empty' };
    store.set('geminiKey' + n, k);
    return { ok: true };
  });
  ipcMain.handle('gemini-clear-key' + n, () => { store.delete('geminiKey' + n); return { ok: true }; });
  ipcMain.handle('gemini-test-key' + n, async (_e, key) => {
  const k = String(key || store.get('geminiKey' + n, '')).trim();
  if (!k) return { ok: false, status: 0, error: 'Key is empty — paste Gemini Key ' + n + ' in Settings and press Save Key ' + n };
  try {
    const list = await geminiResolver.geminiListModels(k);
    if (list && list.length) return { ok: true, status: 200 };
    return { ok: false, status: 0, error: 'Gemini returned no models for this key — check the key in AI Studio' };
  } catch (err) {
    const m = String((err && err.message) || err || '');
    if (/API key not valid|API_KEY_INVALID/i.test(m)) return { ok: false, status: 400, error: '400 = Key is wrong — make a new key in AI Studio (it starts with AIza…)' };
    if (/429 = Gemini limit/.test(m)) return { ok: false, status: 429, error: '429 = Gemini limit — wait a while and try again' };
    return { ok: false, status: (err && err.status) || 0, error: m };
  }
});
});
// Test Gemini Key: GET /models via the shared resolver (R51) — no audio, no hardcoded model.
ipcMain.handle('gemini-test-key', async (_e, key) => {
  const k = String(key || store.get('geminiKey', '')).trim();
  if (!k) return { ok: false, status: 0, error: 'Key is empty — paste the Gemini key in Settings and press Save Key' };
  try {
    const list = await geminiResolver.geminiListModels(k);
    if (list && list.length) return { ok: true, status: 200 };
    return { ok: false, status: 0, error: 'Gemini returned no models for this key — check the key in AI Studio' };
  } catch (err) {
    const m = String((err && err.message) || err || '');
    if (/API key not valid|API_KEY_INVALID/i.test(m)) return { ok: false, status: 400, error: '400 = Key is wrong — make a new key in AI Studio (it starts with AIza…)' };
    if (/429 = Gemini limit/.test(m)) return { ok: false, status: 429, error: '429 = Gemini limit — wait a while and try again' };
    return { ok: false, status: (err && err.status) || 0, error: m };
  }
});


// ---- R51 CUSTOM STYLES (user-facing, Home box "Add A Custom Styles") ----
// Storage lives in the app DATA directory (Electron userData), never in
// code files an update replaces:
//   userData/custom_styles/tiles/<id>-tile.<ext>
//   userData/custom_styles/refs/<id>-char.<ext> and <id>-style.<ext>
//   electron-store: apexCustomStyles (custom list), apexStyleOverrides
//   (built-in recipe/tile overrides), apexHiddenStyles (hidden built-ins).
// Resolution order (one shared path, renderer csResolveAll): (1) custom,
// (2) built-in override, (3) built-in original. The original built-in
// STYLES literals are never mutated.
// Delete is NEVER offered for a built-in, and the delete handler below
// REFUSES any delete attempt for a non-custom id.
// The video file itself is NEVER downloaded: the YouTube flow fetches only
// the watch page HTML + storyboard sheet images (or i.ytimg.com thumbnails
// as fallback), cuts frames with the bundled ffmpeg, and sends the frames
// to Gemini with the user's own saved key via the shared resolver.
function csStylesDir(){ return path.join(app.getPath('userData'), 'custom_styles'); }
function csTilesDir(){ return path.join(csStylesDir(), 'tiles'); }
function csRefsDir(){ return path.join(csStylesDir(), 'refs'); }
function csEnsureDirs(){ try{ fs.mkdirSync(csTilesDir(), {recursive:true}); fs.mkdirSync(csRefsDir(), {recursive:true}); }catch(e){} }
function csIsCustomId(id){ return /^custom_[A-Za-z0-9_-]+$/.test(String(id || '')); }
function csGetCustom(){ const a = store.get('apexCustomStyles', []); return Array.isArray(a) ? a : []; }
function csGetOverrides(){ const o = store.get('apexStyleOverrides', {}); return (o && typeof o === 'object') ? o : {}; }
function csGetHidden(){ const h = store.get('apexHiddenStyles', []); return Array.isArray(h) ? h : []; }
function csCleanCustom(c){
  if(!c || typeof c !== 'object') return null;
  const id = String(c.id || '').trim();
  if(!csIsCustomId(id)) return null;
  const name = String(c.name || '').trim().slice(0, 80);
  const char = String(c.char || '').trim().slice(0, 4000);
  const style = String(c.style || c.img || '').trim().slice(0, 4000);
  if(name.length < 2 || char.length < 5 || style.length < 5) return null;
  return { id: id, name: name, char: char, style: style,
    desc: String(c.desc || 'Custom style').slice(0, 200),
    tileFile: String(c.tileFile || ''), tileDataUrl: String(c.tileDataUrl || ''),
    charRefFile: String(c.charRefFile || ''), charRefDataUrl: String(c.charRefDataUrl || ''),
    styleRefFile: String(c.styleRefFile || ''), styleRefDataUrl: String(c.styleRefDataUrl || '') };
}
function csDeleteStyleFiles(id){
  try{
    [csTilesDir(), csRefsDir()].forEach(function(dir){
      let files = []; try{ files = fs.readdirSync(dir); }catch(e){ files = []; }
      files.forEach(function(f){ if(f.indexOf(String(id) + '-') === 0){ try{ fs.unlinkSync(path.join(dir, f)); }catch(e){} } });
    });
  }catch(e){}
}
function csDataUrlToBuffer(dataUrl){
  const m = String(dataUrl || '').match(/^data:(image\/(jpeg|jpg|png|webp));base64,(.+)$/);
  if(!m) return null;
  return { ext: m[2] === 'jpg' ? 'jpg' : m[2], buf: Buffer.from(m[3], 'base64') };
}

ipcMain.handle('custom-styles-get-all', () => {
  return { ok: true, custom: csGetCustom().map(csCleanCustom).filter(Boolean), overrides: csGetOverrides(), hidden: csGetHidden() };
});
ipcMain.handle('custom-styles-save-all', (_e, data) => {
  try{
    const d = data || {};
    if(Array.isArray(d.custom)) store.set('apexCustomStyles', d.custom.map(csCleanCustom).filter(Boolean));
    if(d.overrides && typeof d.overrides === 'object') store.set('apexStyleOverrides', d.overrides);
    if(Array.isArray(d.hidden)) store.set('apexHiddenStyles', d.hidden.filter(function(x){ return typeof x === 'string'; }));
    return { ok: true };
  }catch(err){ return { ok: false, error: String((err && err.message) || err) }; }
});
ipcMain.handle('custom-styles-delete', (_e, args) => {
  const id = String((args && args.id) || '');
  if(!csIsCustomId(id)) return { ok: false, error: 'Built-in styles cannot be deleted. You can hide a built-in style instead.' };
  const rest = csGetCustom().filter(function(c){ return String(c.id || '') !== id; });
  store.set('apexCustomStyles', rest);
  csDeleteStyleFiles(id);
  return { ok: true };
});
ipcMain.handle('custom-styles-save-image', (_e, args) => {
  try{
    const id = String((args && args.id) || ''); const slot = String((args && args.slot) || '');
    if(!id || (slot !== 'tile' && slot !== 'char' && slot !== 'style')) return { ok: false, error: 'Bad image save request' };
    const parsed = csDataUrlToBuffer(args && args.dataUrl);
    if(!parsed || !parsed.buf.length) return { ok: false, error: 'That image could not be read — try a JPG or PNG file.' };
    csEnsureDirs();
    const dir = slot === 'tile' ? csTilesDir() : csRefsDir();
    const file = id + '-' + slot + '.' + parsed.ext;
    fs.writeFileSync(path.join(dir, file), parsed.buf);
    return { ok: true, file: file };
  }catch(err){ return { ok: false, error: String((err && err.message) || err) }; }
});
ipcMain.handle('custom-styles-read-image', (_e, args) => {
  try{
    const file = path.basename(String((args && args.file) || ''));
    if(!file) return { ok: false, error: 'No file' };
    const cands = [path.join(csTilesDir(), file), path.join(csRefsDir(), file)];
    for(const p of cands){
      if(fs.existsSync(p)){
        const ext = path.extname(p).toLowerCase();
        const mime = ext === '.png' ? 'image/png' : ext === '.webp' ? 'image/webp' : 'image/jpeg';
        return { ok: true, dataUrl: 'data:' + mime + ';base64,' + fs.readFileSync(p).toString('base64') };
      }
    }
    return { ok: false, error: 'Image file not found' };
  }catch(err){ return { ok: false, error: String((err && err.message) || err) }; }
});
ipcMain.handle('gemini-tts-preview', async (_e, args) => {
  try{
    const gkey = String((args && args.key) || store.get('geminiKey', '') || '').trim();
    if(!gkey) return { ok: false, error: 'Save your Gemini API key in Settings first' };
    const out = await geminiTtsWav(gkey, String((args && args.text) || ''), String((args && args.voice) || 'troy'));
    return { ok: true, status: 200, audioBase64: out.audioBase64, contentType: out.contentType, provider: 'gemini' };
  }catch(err){ return { ok: false, status: 0, error: String((err && err.message) || err) }; }
});
async function csFetchTimeout(url, opts, timeoutMs){
  const ctrl = new AbortController();
  const t = setTimeout(function(){ try{ ctrl.abort(); }catch(e){} }, timeoutMs || 30000);
  try{ return await fetch(url, Object.assign({}, opts || {}, { signal: ctrl.signal })); }
  finally{ clearTimeout(t); }
}
async function csDownloadToFile(url, filePath){
  const res = await csFetchTimeout(url, { headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36' } }, 30000);
  if(!res.ok) throw new Error('Download failed: HTTP ' + res.status);
  const ab = await res.arrayBuffer();
  fs.writeFileSync(filePath, Buffer.from(ab));
  return Buffer.from(ab).length;
}
ipcMain.handle('custom-styles-analyse-youtube', async (_e, args) => {
  const url = String((args && args.url) || '');
  const videoId = geminiResolver.extractVideoId(url);
  if(!videoId) return { ok: false, error: 'That does not look like a YouTube video link — paste the full watch link (youtube.com/watch?v=... or youtu.be/...).' };
  const gkey = String(store.get('geminiKey', '') || '').trim();
  if(!gkey) return { ok: false, error: 'Save your Gemini API key in Settings first — the style analysis uses your own saved key.' };
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'apex-cs-'));
  try{
    let durationSec = null, spec = null;
    try{
      const pageRes = await csFetchTimeout('https://www.youtube.com/watch?v=' + videoId, { headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36', 'Accept-Language': 'en-US,en;q=0.9' } }, 30000);
      if(pageRes.ok){
        const html = await pageRes.text();
        const parsed = geminiResolver.parseWatchPage(html);
        spec = parsed.spec; durationSec = parsed.durationSec;
      }
    }catch(err){ /* storyboard fetch blocked -> thumbnail fallback below */ }
    let frames = []; let source = '';
    // Primary: storyboard sheets (images only — the video file is never downloaded).
    if(spec && durationSec){
      try{
        const sb = geminiResolver.parseStoryboardSpec(spec);
        const picks = geminiResolver.pickStoryboardFrames(sb, durationSec, 8);
        const sheetCache = {};
        for(let i = 0; i < picks.length; i++){
          const pk = picks[i];
          let sheetPath = sheetCache[pk.url];
          if(!sheetPath){
            sheetPath = path.join(tmpDir, 'sheet-' + i + '.jpg');
            await csDownloadToFile(pk.url, sheetPath);
            sheetCache[pk.url] = sheetPath;
          }
          const outPath = path.join(tmpDir, 'frame-' + i + '.jpg');
          const r = await runFfmpeg(['-y', '-i', sheetPath, '-vf', 'crop=' + pk.w + ':' + pk.h + ':' + pk.x + ':' + pk.y + ',scale=320:180', '-frames:v', '1', outPath], { timeoutMs: 60000, stallMs: 20000 });
          if(r.ok && fs.existsSync(outPath)) frames.push({ index: i, time: pk.time, dataUrl: 'data:image/jpeg;base64,' + fs.readFileSync(outPath).toString('base64') });
        }
        if(frames.length >= 4) source = 'storyboard';
      }catch(err){ frames = []; }
    }
    // Fallback (storyboard fetch blocked / HTTP 429): i.ytimg.com thumbnails.
    if(frames.length < 4){
      frames = [];
      const seen = {};
      const urls = geminiResolver.thumbnailFallbackUrls(videoId);
      for(let i = 0; i < urls.length && frames.length < 8; i++){
        try{
          const fp = path.join(tmpDir, 'thumb-' + i + '.jpg');
          const n = await csDownloadToFile(urls[i], fp);
          if(n < 500) continue;
          const b64 = fs.readFileSync(fp).toString('base64');
          if(seen[b64]) continue; seen[b64] = 1;
          let dataUrl = 'data:image/jpeg;base64,' + b64;
          try{
            const outPath = path.join(tmpDir, 'thumbn-' + i + '.jpg');
            const r2 = await runFfmpeg(['-y', '-i', fp, '-vf', 'scale=320:180:force_original_aspect_ratio=decrease,pad=320:180:(ow-iw)/2:(oh-ih)/2', '-frames:v', '1', outPath], { timeoutMs: 60000, stallMs: 20000 });
            if(r2.ok && fs.existsSync(outPath)) dataUrl = 'data:image/jpeg;base64,' + fs.readFileSync(outPath).toString('base64');
          }catch(e2){}
          frames.push({ index: frames.length, time: null, dataUrl: dataUrl });
        }catch(e){ /* next thumbnail */ }
      }
      if(frames.length) source = 'thumbnails';
    }
    if(!frames.length) return { ok: false, error: 'Could not get any frames from this video (YouTube blocked the request). Try another video, or use Write Myself.' };
    // Gemini vision analysis via the shared resolver (never a hardcoded model).
    const parts = frames.map(function(f){ return { inlineData: { mimeType: 'image/jpeg', data: f.dataUrl.split(',')[1] } }; });
    parts.push({ text: 'These are frames from one YouTube video, in time order (frame 0 is the start, frame ' + (frames.length - 1) + ' is the end). Describe the recurring visual style as a reusable recipe. Reply with ONLY a JSON object, no other text: {"name":"short style name","char":"character recipe: who the recurring character is — appearance, proportions, clothing, line style","img":"image/scene recipe: art style, background, colours, composition, mood","charFrame":<index 0-' + (frames.length - 1) + ' of the frame that best shows the main CHARACTER>,"styleFrame":<index 0-' + (frames.length - 1) + ' of the frame that best shows the overall STYLE/scene>}. Do not include any score, percentage or similarity number.' });
    let analysis;
    try{
      const out = await geminiResolver.geminiGenerate(gkey, { contents: [{ parts: parts }], generationConfig: { temperature: 0.2, maxOutputTokens: 2048 } }, { kind: 'vision' });
      const s = geminiResolver.sanitiseStyleAnalysis(out.text);
      if(!s.ok) return { ok: false, error: s.error };
      analysis = s.value; analysis._model = out.model;
    }catch(err){ return { ok: false, error: String((err && err.message) || err) }; }
    analysis.charFrame = Math.min(analysis.charFrame, frames.length - 1);
    analysis.styleFrame = Math.min(analysis.styleFrame, frames.length - 1);
    return { ok: true, frames: frames, analysis: analysis, source: source, durationSec: durationSec };
  } finally {
    try{ fs.rmSync(tmpDir, { recursive: true, force: true }); }catch(e){}
  }
});

// ---- R40-STK4 — Stock keys: Pexels + Pixabay (one key each, electron-store, same as Gemini Key 1) ----
ipcMain.handle('pexels-get-key', () => store.get('pexelsKey', ''));
ipcMain.handle('pexels-save-key', (_e, key) => {
  const k = String(key || '').trim();
  if (!k) return { ok: false, error: 'Key is empty' };
  store.set('pexelsKey', k);
  return { ok: true };
});
ipcMain.handle('pexels-clear-key', () => { store.delete('pexelsKey'); return { ok: true }; });
ipcMain.handle('pexels-test-key', async (_e, key) => {
  const k = String(key || store.get('pexelsKey', '')).trim();
  if (!k) return { ok: false, status: 0, error: 'Key is empty — paste the Pexels key in Settings and press Save' };
  try {
    const res = await fetch('https://api.pexels.com/v1/search?query=test&per_page=1', { headers: { Authorization: k } });
    if (res.ok) return { ok: true, status: res.status };
    const txt = await res.text().catch(() => '');
    return { ok: false, status: res.status, error: res.status === 401 ? '401 = Key is wrong — make a new key at pexels.com/api (it is sent as the Authorization header)' : res.status === 429 ? '429 = Pexels limit — wait a while and try again' : 'Pexels error ' + res.status + ': ' + txt.slice(0, 200) };
  } catch (err) {
    return { ok: false, status: 0, error: 'Network error: ' + (err && err.message ? err.message : err) };
  }
});
ipcMain.handle('pixabay-get-key', () => store.get('pixabayKey', ''));
ipcMain.handle('pixabay-save-key', (_e, key) => {
  const k = String(key || '').trim();
  if (!k) return { ok: false, error: 'Key is empty' };
  store.set('pixabayKey', k);
  return { ok: true };
});
ipcMain.handle('pixabay-clear-key', () => { store.delete('pixabayKey'); return { ok: true }; });
ipcMain.handle('pixabay-test-key', async (_e, key) => {
  const k = String(key || store.get('pixabayKey', '')).trim();
  if (!k) return { ok: false, status: 0, error: 'Key is empty — paste the Pixabay key in Settings and press Save' };
  try {
    const res = await fetch('https://pixabay.com/api/?key=' + encodeURIComponent(k) + '&q=test&per_page=3&safesearch=true');
    if (res.ok) return { ok: true, status: res.status };
    const txt = await res.text().catch(() => '');
    return { ok: false, status: res.status, error: res.status === 400 ? '400 = Key is wrong — your Pixabay key is shown on pixabay.com/api/docs when logged in' : res.status === 429 ? '429 = Pixabay limit — wait a while and try again' : 'Pixabay error ' + res.status + ': ' + txt.slice(0, 200) };
  } catch (err) {
    return { ok: false, status: 0, error: 'Network error: ' + (err && err.message ? err.message : err) };
  }
});
// ---- R40-RSD2 — Resend API key (ADMIN ONLY — never in Team). Electron store, same as Gemini Key 1.
// Test validates WITHOUT sending any email: GET https://api.resend.com/domains
// (200 = key valid, 401 = key invalid; 403 = send-only key that cannot list domains).
// The Worker reads the key from its own Cloudflare secret RESEND_API_KEY — this row only stores the admin's copy.
ipcMain.handle('resend-get-key', () => store.get('resendKey', ''));
ipcMain.handle('resend-save-key', (_e, key) => {
  const k = String(key || '').trim();
  if (!k) return { ok: false, error: 'Key is empty' };
  store.set('resendKey', k);
  return { ok: true };
});
ipcMain.handle('resend-clear-key', () => { store.delete('resendKey'); return { ok: true }; });
ipcMain.handle('resend-test-key', async (_e, key) => {
  const k = String(key || store.get('resendKey', '')).trim();
  if (!k) return { ok: false, status: 0, error: 'Key is empty — paste the Resend key in Settings and press Save' };
  try {
    const ctrl = new AbortController();
    const to = setTimeout(() => { try { ctrl.abort(); } catch (e) {} }, 15000);
    let res;
    try {
      res = await fetch('https://api.resend.com/domains', { method: 'GET', signal: ctrl.signal, headers: { Authorization: 'Bearer ' + k } });
    } finally { clearTimeout(to); }
    if (res.ok) return { ok: true, status: res.status };
    const txt = await res.text().catch(() => '');
    if (res.status === 401) return { ok: false, status: 401, error: '401 = Key is wrong — make a new key at resend.com/api-keys' };
    if (res.status === 403) return { ok: false, status: 403, error: '403 = This key cannot list domains (send-only key) — the key may still be valid for sending; use a full-access key to test here' };
    return { ok: false, status: res.status, error: 'Resend error ' + res.status + ': ' + txt.slice(0, 200) };
  } catch (err) {
    return { ok: false, status: 0, error: 'Network error: ' + (err && err.message ? err.message : err) };
  }
});
// ---- R40-STK5 — Stock search + download (main process ONLY — renderer never calls Pexels/Pixabay).
// Verified shapes (official docs): Pexels photos GET https://api.pexels.com/v1/search,
// videos GET https://api.pexels.com/v1/videos/search, header `Authorization: <KEY>`
// (bare, NOT Bearer); Pixabay images GET https://pixabay.com/api/?key=...&q=...,
// videos GET https://pixabay.com/api/videos/?key=...&q=... (key as query param).
// NEVER fake results: no key -> provider listed in `missing`, no results for it;
// a provider error -> its message in `errors`, other provider results still returned.
async function stockFetchJson(url, headers){
  var ctrl=new AbortController(); var to=setTimeout(function(){try{ctrl.abort();}catch(e){}},15000);
  try{
    var res=await fetch(url,{signal:ctrl.signal,headers:headers||{}});
    var txt=await res.text(); var j=null; try{ j=JSON.parse(txt); }catch(e){}
    return {status:res.status, ok:res.ok, json:j, raw:txt};
  }catch(e){ return {status:0, ok:false, error:(e&&e.message?e.message:e)}; }
  finally{ clearTimeout(to); }
}
function stockPexelsPhoto(h){
  var src=h&&h.src||{};
  var full=src.large2x||src.large||src.medium||src.original||'';
  var thumb=src.medium||src.small||full;
  return {provider:'pexels', type:'photo', id:'pexels-photo-'+(h&&h.id), name:'pexels-'+(h&&h.id)+'.jpg', thumb:thumb, full:full, alt:(h&&h.alt)||'', by:(h&&h.photographer)||''};
}
function stockPexelsVideo(v){
  var files=((v&&v.video_files)||[]).filter(function(f){ return f&&f.file_type==='video/mp4'&&f.link; });
  files.sort(function(a,b){ return (a.width||0)-(b.width||0); });
  var pick=null;
  for(var i=0;i<files.length;i++){ if((files[i].width||0)>=1280){ pick=files[i]; break; } }
  if(!pick) pick=files.length?files[files.length-1]:null;
  if(!pick) return null;
  return {provider:'pexels', type:'video', id:'pexels-video-'+(v&&v.id), name:'pexels-'+(v&&v.id)+'.mp4', thumb:(v&&v.image)||'', full:pick.link, alt:'', by:(v&&v.user&&v.user.name)||'', dur:(v&&v.duration)||0};
}
function stockPixabayPhoto(h){
  var full=(h&&h.largeImageURL)||(h&&h.webformatURL)||'';
  return {provider:'pixabay', type:'photo', id:'pixabay-photo-'+(h&&h.id), name:'pixabay-'+(h&&h.id)+'.jpg', thumb:(h&&h.webformatURL)||full, full:full, alt:(h&&h.tags)||'', by:(h&&h.user)||''};
}
function stockPixabayVideo(h){
  var vs=(h&&h.videos)||{};
  var pick=vs.medium||vs.large||vs.small||vs.tiny||null;
  if(!pick||!pick.url) return null;
  return {provider:'pixabay', type:'video', id:'pixabay-video-'+(h&&h.id), name:'pixabay-'+(h&&h.id)+'.mp4', thumb:'', full:pick.url, alt:(h&&h.tags)||'', by:(h&&h.user)||'', dur:(h&&h.duration)||0};
}
ipcMain.handle('stock-search', async (_e, args) => {
  var q=String((args&&args.query)||'').trim();
  if(!q) return { ok:false, error:'Type a keyword first' };
  var provider=String((args&&args.provider)||'both');
  var type=String((args&&args.type)||'photo');
  var pxKey=String((args&&args.pexelsKey)||store.get('pexelsKey','')||'').trim();
  var pbKey=String((args&&args.pixabayKey)||store.get('pixabayKey','')||'').trim();
  var results=[], missing=[], errors=[];
  var wantPx=(provider==='both'||provider==='pexels');
  var wantPb=(provider==='both'||provider==='pixabay');
  if(wantPx&&!pxKey) missing.push('pexels');
  if(wantPb&&!pbKey) missing.push('pixabay');
  if(wantPx&&pxKey){
    try{
      if(type==='photo'||type==='both'){
        var rp=await stockFetchJson('https://api.pexels.com/v1/search?query='+encodeURIComponent(q)+'&per_page=12&page=1', {Authorization:pxKey});
        if(rp.ok&&(rp.json&&rp.json.photos)) rp.json.photos.forEach(function(h){ if(h&&h.src) results.push(stockPexelsPhoto(h)); });
        else errors.push(rp.status===401?'Pexels key is wrong (401) — make a new key at pexels.com/api':rp.status===429?'Pexels limit (429) — wait a while and try again':('Pexels error '+(rp.status||'network')+': '+String((rp.json&&rp.json.error)||rp.error||rp.raw||'').slice(0,200)));
      }
      if(type==='video'||type==='both'){
        var rv=await stockFetchJson('https://api.pexels.com/v1/videos/search?query='+encodeURIComponent(q)+'&per_page=12&page=1', {Authorization:pxKey});
        if(rv.ok&&(rv.json&&rv.json.videos)) rv.json.videos.forEach(function(v){ var it=stockPexelsVideo(v); if(it) results.push(it); });
        else if(type==='video') errors.push(rv.status===401?'Pexels key is wrong (401) — make a new key at pexels.com/api':rv.status===429?'Pexels limit (429) — wait a while and try again':('Pexels error '+(rv.status||'network')+': '+String((rv.json&&rv.json.error)||rv.error||rv.raw||'').slice(0,200)));
      }
    }catch(err){ errors.push('Pexels error: '+(err&&err.message?err.message:err)); }
  }
  if(wantPb&&pbKey){
    try{
      if(type==='photo'||type==='both'){
        var rb=await stockFetchJson('https://pixabay.com/api/?key='+encodeURIComponent(pbKey)+'&q='+encodeURIComponent(q)+'&image_type=photo&per_page=12&safesearch=true', {});
        if(rb.ok&&(rb.json&&rb.json.hits)) rb.json.hits.forEach(function(h){ if(h&&(h.webformatURL||h.largeImageURL)) results.push(stockPixabayPhoto(h)); });
        else errors.push(rb.status===400?'Pixabay key is wrong (400) — your key is shown on pixabay.com/api/docs when logged in':rb.status===429?'Pixabay limit (429) — wait a while and try again':('Pixabay error '+(rb.status||'network')+': '+String(rb.raw||rb.error||'').slice(0,200)));
      }
      if(type==='video'||type==='both'){
        var rvv=await stockFetchJson('https://pixabay.com/api/videos/?key='+encodeURIComponent(pbKey)+'&q='+encodeURIComponent(q)+'&per_page=12&safesearch=true', {});
        if(rvv.ok&&(rvv.json&&rvv.json.hits)) rvv.json.hits.forEach(function(h){ var it=stockPixabayVideo(h); if(it) results.push(it); });
        else if(type==='video') errors.push(rvv.status===400?'Pixabay key is wrong (400) — your key is shown on pixabay.com/api/docs when logged in':rvv.status===429?'Pixabay limit (429) — wait a while and try again':('Pixabay error '+(rvv.status||'network')+': '+String(rvv.raw||rvv.error||'').slice(0,200)));
      }
    }catch(err){ errors.push('Pixabay error: '+(err&&err.message?err.message:err)); }
  }
  if(!results.length&&errors.length) return { ok:false, error:errors.join(' · '), missing:missing, errors:errors };
  if(!results.length&&missing.length) return { ok:false, error:'No stock key saved — paste a free Pexels/Pixabay key in Settings', missing:missing, errors:errors };
  return { ok:true, results:results, missing:missing, errors:errors };
});
function stockSafeFileName(s){
  return String(s||'stock').replace(/[^a-zA-Z0-9-_.]/g,'').replace(/\.+/g,'.').replace(/^\.+|\.+$/g,'')||'stock';
}
ipcMain.handle('stock-download', async (_e, args) => {
  var url=String((args&&args.url)||'').trim();
  var host='';
  try{ host=new URL(url).hostname.toLowerCase(); }catch(e){ return { ok:false, error:'Bad stock URL' }; }
  var okHost=(host==='images.pexels.com'||host==='videos.pexels.com'||host==='api.pexels.com'||host==='pixabay.com'||host==='cdn.pixabay.com'||host.endsWith('.pixabay.com'));
  if(!/^https:/.test(url)||!okHost) return { ok:false, error:'That URL is not a Pexels / Pixabay file' };
  var outDir=path.join(app.getPath('downloads')||os.homedir(),'APEX-Downloads');
  try{ fs.mkdirSync(outDir,{recursive:true}); }catch(e){}
  var ctrl=new AbortController(); var to=setTimeout(function(){try{ctrl.abort();}catch(e){}},60000);
  try{
    var res=await fetch(url,{signal:ctrl.signal,headers:{'User-Agent':'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36'},redirect:'follow'});
    if(!res.ok) return { ok:false, error:'Download failed — HTTP '+res.status };
    var ct=String(res.headers.get('content-type')||'').toLowerCase();
    var len=Number(res.headers.get('content-length')||0);
    if(len>83886080) return { ok:false, error:'That stock file is over 80 MB — pick a smaller one' };
    var buf=Buffer.from(await res.arrayBuffer());
    if(buf.length>83886080) return { ok:false, error:'That stock file is over 80 MB — pick a smaller one' };
    if(buf.length<512) return { ok:false, error:'Download failed — the file came back empty' };
    var ext='bin';
    if(ct.indexOf('image/jpeg')===0) ext='jpg'; else if(ct.indexOf('image/png')===0) ext='png'; else if(ct.indexOf('image/webp')===0) ext='webp'; else if(ct.indexOf('video/mp4')===0) ext='mp4'; else if(ct.indexOf('video/webm')===0) ext='webm';
    else { var m=url.match(/\.([a-z0-9]{3,4})(?:[?#]|$)/i); if(m) ext=m[1].toLowerCase(); }
    var base=stockSafeFileName(String((args&&args.name)||'stock').replace(/\.[a-z0-9]{3,4}$/i,''));
    var name=base+'.'+ext, fp=path.join(outDir,name), n2=2;
    while(fs.existsSync(fp)){ name=base+'-'+(n2++)+'.'+ext; fp=path.join(outDir,name); }
    fs.writeFileSync(fp,buf);
    return { ok:true, filePath:fp, name:name, mime:ct.split(';')[0]||'application/octet-stream', b64:buf.toString('base64') };
  }catch(e){ return { ok:false, error:'Download failed — '+(e&&e.message?e.message:e) }; }
  finally{ clearTimeout(to); }
});
// ---- HeyGen key: electron-store (Muse ke secure storage se nahi aati — user ki khud ki key) ----
ipcMain.handle('heygen-get-key', () => store.get('heygenKey', ''));
ipcMain.handle('heygen-save-key', (_e, key) => {
  const k = String(key || '').trim();
  if (!k) return { ok: false, error: 'Key is empty' };
  store.set('heygenKey', k);
  return { ok: true };
});
ipcMain.handle('heygen-clear-key', () => { store.delete('heygenKey'); return { ok: true }; });
ipcMain.handle('heygen-test-key', async (_e, key) => {
  const k = String(key || store.get('heygenKey', '')).trim();
  if (!k) return { ok: false, status: 0, error: 'No HeyGen key' };
  try {
    const res = await fetch('https://api.heygen.com/v3/users/me', { headers: { 'X-Api-Key': k } });
    if (res.ok) return { ok: true, status: res.status };
    const t = await res.text().catch(() => '');
    return { ok: false, status: res.status, error: res.status === 401 ? '401 = HeyGen key is wrong' : 'HeyGen error ' + res.status + ': ' + t.slice(0, 200) };
  } catch (err) { return { ok: false, status: 0, error: 'Network error: ' + (err && err.message ? err.message : err) }; }
});

// ---- HeyGen TTS (real API, free model only, NO fake audio) ----
// POST /v3/models/audio/tts, model heygen-voice-1-turbo-free, X-Api-Key header.
// Response me audio_url aata hai, use download karke WAV/MP3 bytes return karte hain.
// Key na ho to yahi message return hota hai — fake generation kabhi nahi.
ipcMain.handle('heygen-tts-chunk', async (_e, args) => {
  const key = String((args && args.key) || store.get('heygenKey', '')).trim();
  if (!key) return { ok: false, status: 0, error: HEYGEN_MSG };
  const text = String((args && args.text) || '').trim();
  const voiceKey = String((args && args.voice) || '');
  const voiceId = HEYGEN_VOICE_IDS[voiceKey];
  if (!voiceId) return { ok: false, status: 0, error: 'HeyGen voice is wrong: ' + voiceKey };
  if (!text) return { ok: false, status: 0, error: 'Script chunk is empty' };
  if (text.length > 900) return { ok: false, status: 0, error: 'Chunk is over 900 chars' };
  const language = String((args && args.language) || 'es') === 'en' ? 'en' : 'es';
  let lastErr = '';
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const res = await fetch(HEYGEN_TTS_URL, {
        method: 'POST',
        headers: { 'X-Api-Key': key, 'Content-Type': 'application/json' },
        body: JSON.stringify({ model: 'heygen-voice-1-turbo-free', voice_id: voiceId, language: language, text: text })
      });
      if (res.status === 429) { lastErr = '429 = HeyGen limit — wait a while and try again'; if (attempt < 2) { await sleepMs(30000 * (attempt + 1)); continue; } return { ok: false, status: 429, error: lastErr }; }
      const json = await res.json().catch(() => null);
      if (!res.ok) return { ok: false, status: res.status, error: 'HeyGen TTS error ' + res.status + ': ' + JSON.stringify(json || {}).slice(0, 300) };
      const audioUrl = json && json.data && json.data.audio_url;
      if (!audioUrl) return { ok: false, status: 0, error: 'No audio_url received from HeyGen' };
      const audioRes = await fetch(audioUrl);
      if (!audioRes.ok) return { ok: false, status: 0, error: 'HeyGen audio download fail: ' + audioRes.status };
      const ab = await audioRes.arrayBuffer();
      if (!ab || !ab.byteLength) return { ok: false, status: 0, error: 'HeyGen se khali audio aayi' };
      return { ok: true, status: 200, audioBase64: Buffer.from(ab).toString('base64'), contentType: audioRes.headers.get('content-type') || 'audio/wav' };
    } catch (err) {
      lastErr = 'Network error: ' + (err && err.message ? err.message : err);
      if (attempt < 2) { await sleepMs(5000); continue; }
      return { ok: false, status: 0, error: lastErr };
    }
  }
  return { ok: false, status: 0, error: lastErr || 'HeyGen TTS fail' };
});

// ---- Audio Jodo / Merge: ffmpeg concat (MP3) — ffmpeg na ho to renderer WAV concat use karta hai ----
ipcMain.handle('merge-audio', async (_e, args) => {
  try {
    const paths = (args && args.paths) || [];
    if (!paths.length || paths.length < 2) return { ok: false, error: 'Merging needs 2 or more audio files' };
    for (const p of paths) { if (!fs.existsSync(p)) return { ok: false, error: 'File not found: ' + p }; }
    if (!ffmpegAvailable()) return { ok: false, error: 'ffmpeg not found on this PC — WAV concat will be used (already made in the renderer)' };
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'apex-merge-'));
    const listPath = path.join(tmpDir, 'list.txt');
    fs.writeFileSync(listPath, paths.map(function(p){ return "file '" + String(p).replace(/'/g, "'\\''") + "'"; }).join(String.fromCharCode(10)), 'utf8');
    const win = BrowserWindow.getFocusedWindow() || mainWindow;
    const baseName = String((args && args.fileName) || 'apex-merged-audio').replace(/[^a-zA-Z0-9-_]/g, '-');
    const save = await dialog.showSaveDialog(win, { defaultPath: baseName + '.mp3', filters: [{ name: 'MP3 audio', extensions: ['mp3'] }] });
    if (save.canceled || !save.filePath) return { ok: false, canceled: true };
    const r = await runFfmpeg(['-y', '-f', 'concat', '-safe', '0', '-i', listPath, '-c:a', 'libmp3lame', '-b:a', '128k', save.filePath]);
    if (!r.ok) return { ok: false, error: 'ffmpeg merge fail: ' + r.error };
    return { ok: true, filePath: save.filePath, format: 'mp3' };
  } catch (err) { return { ok: false, error: 'Merge error: ' + (err && err.message ? err.message : err) }; }
});

// ---- Voice Isolation (ffmpeg): centre-channel pan + highpass/lowpass — best-effort, 100% remove nahi ----
ipcMain.handle('voice-isolate', async (_e, args) => {
  try {
    const p = args && args.path;
    if (!p || !fs.existsSync(p)) return { ok: false, error: 'Audio file not found' };
    if (!ffmpegAvailable()) return { ok: false, error: 'ffmpeg not found on this PC — only Web Audio isolation (renderer) will be used' };
    const win = BrowserWindow.getFocusedWindow() || mainWindow;
    const baseName = String((args && args.fileName) || 'apex-voice-isolated').replace(/[^a-zA-Z0-9-_]/g, '-');
    const save = await dialog.showSaveDialog(win, { defaultPath: baseName + '.mp3', filters: [{ name: 'MP3 audio', extensions: ['mp3'] }] });
    if (save.canceled || !save.filePath) return { ok: false, canceled: true };
    // Gentle centre emphasis (mid + 0.5*side, stereo rehta hai) + highpass 100Hz + lowpass 8000Hz.
    // FIX 2026-11-24: purana pan=mono|c0=0.5*c0+0.5*c1 out-of-phase stereo ko ~zero kar deta tha
    // (voice gayab) — ab stereo pan voice ko kabhi collapse nahi karta; loudnorm level wapas lata hai.
    const r = await runFfmpeg(['-y', '-i', p, '-af', 'pan=stereo|c0=0.75*c0+0.25*c1|c1=0.25*c0+0.75*c1,highpass=f=100,lowpass=f=8000,loudnorm=I=-16:TP=-1.5:LRA=11', '-b:a', '128k', save.filePath]);
    if (!r.ok) return { ok: false, error: 'ffmpeg voice isolation fail: ' + r.error };
    return { ok: true, filePath: save.filePath, format: 'mp3', note: 'background music will be reduced, 100% removal is not possible' };
  } catch (err) { return { ok: false, error: 'Voice isolation error: ' + (err && err.message ? err.message : err) }; }
});


// ---- Script Translate: Groq chat (openai/gpt-oss-120b), SAME saved Groq key, NO Google Translate API key ----
// 5 languages (English, Spanish, Hindi, Russian, Portuguese), dono taraf. Mode (a) "Meri apni script" = direct accurate translate, matlab
// bilkul same, sirf promo/Dr naam/brand hatao (toggle ON ho to). Mode (b) "Dusre channel ki viral
// script" = SAME-TO-SAME translate NAHI — us topic/pattern par ORIGINAL script naye words/examples
// me, promo/Dr/brand bilkul nahi. Lambi script ~2500-char sentence chunks me translate hoti hai.
function splitTranslateChunks(txt){
  var prot = String(txt).replace(/(\d)\.(\d)/g, '$1<DEC>$2');
  var chunks = [], cur = '';
  prot.split(/(?<=[.!?])\s+/).forEach(function(sent){
    var s2 = sent.replace(/<DEC>/g, '.');
    if((cur + ' ' + s2).length > 2500){ if(cur) chunks.push(cur); cur = s2; } else cur = cur ? cur + ' ' + s2 : s2;
  });
  if(cur) chunks.push(cur);
  return chunks;
}
ipcMain.handle('groq-translate', async (_e, args) => {
  const key = String((args && args.key) || store.get('groqKey', '')).trim();
  const text = String((args && args.text) || '').trim();
  const LANGS = ['en', 'es', 'hi', 'ru', 'pt'];
  const LANG_NAMES = { en: 'English', es: 'Spanish', hi: 'Hindi', ru: 'Russian', pt: 'Portuguese' };
  const source = LANGS.indexOf(String((args && args.source) || 'en')) >= 0 ? String(args.source) : 'en';
  const target = LANGS.indexOf(String((args && args.target) || 'es')) >= 0 ? String(args.target) : 'es';
  const mode = String((args && args.mode) || 'own') === 'other' ? 'other' : 'own';
  const removePromo = args && args.removePromo !== false;
  const gkey0 = geminiKeyFrom(args); // Gemini backup: Groq key na ho to bhi translate Gemini se chalega
  if (!key && !groqKeysFrom(args).length && !gkey0) return { ok: false, status: 0, error: 'No Groq key — save the Groq key or the Gemini backup key in Settings' };
  if (!text) return { ok: false, status: 0, error: 'Script is empty' };
  if (source === target) return { ok: false, status: 0, error: 'Source and target language are the same — choose another' };
  const srcName = LANG_NAMES[source] || 'English';
  const tgtName = LANG_NAMES[target] || 'English';
  const removed = [];
  if (removePromo) {
    const lines = text.split(/\n/);
    lines.forEach(function(ln){
      if (/ebook/i.test(ln) && /(buy|order|download|discount|promo|get|link)/i.test(ln)) removed.push('Promo line hatayi: ' + ln.trim().slice(0, 120));
      else if (/ebook/i.test(ln)) removed.push('Ebook promo hataya: ' + ln.trim().slice(0, 120));
    });
    if (removed.length === 0) removed.push('Promo / Dr name / brand: no promo line found — there was no promo in the script (everything else kept accurate)');
    else removed.push('Note: Dr name / channel brand lines were also not kept in the translation (if there were any)');
  }
  const sysOwn = 'You are an accurate translator. Translate the following ' + srcName + ' text to ' + tgtName + ' with FULL accuracy: keep meaning, sentence order, numbers, examples and flow exactly the same. Do NOT add new ideas. ' + (removePromo ? 'Remove ONLY promotional lines (ebook promo, buy/order/download links, discount offers) and any doctor name / channel brand / authentication lines. ' : '') + 'Return ONLY the translated text, no explanation, no headings.';
  const sysOther = 'You are a script writer. The user gave a viral script from ANOTHER channel. Do NOT translate it same-to-same. Write an ORIGINAL script in ' + tgtName + ' on the SAME topic and SAME pattern/structure (hook, points, examples, closing), with NEW wording and NEW examples. Keep the meaning/topic accurate, keep length similar. Do NOT copy sentences verbatim. Do NOT include any ebook promo, doctor name, or channel brand/authentication line. Return ONLY the script text, no explanation, no headings.';
  const sys = mode === 'other' ? sysOther : sysOwn;
  const chunks = splitTranslateChunks(text);
  const sendTrProg = (d) => { try { const w = (_e && _e.sender); if (w) w.send('translate-progress', d); } catch (e) {} };
  sendTrProg({ done: 0, total: chunks.length, pct: 0 });
  const out = [];
  let usedGemini = false;
  // Groq Keys 1-5: translate chunks keys me divide hote hain (chunk i Key (i%N)+1
  // se shuru), 429 aane par agli key se retry, backoff 5/10/20/40s, max 10 attempts.
  const keys = groqKeysFrom(args);
  for (let i = 0; i < chunks.length; i++) {
    let lastErr = '';
    let done = false;
    for (let attempt = 0; keys.length && attempt < 10 && !done; attempt++) {
      const key = keys[(i + attempt) % keys.length];
      const keyNo = ((i + attempt) % keys.length) + 1;
      try {
        const res = await fetch(GROQ_CHAT_URL, { method: 'POST', headers: { Authorization: 'Bearer ' + key, 'Content-Type': 'application/json' }, body: JSON.stringify({ model: GROQ_TRANSLATE_MODEL, temperature: mode === 'other' ? 0.7 : 0.2, reasoning_effort: 'low', max_completion_tokens: 8192, messages: [{ role: 'system', content: sys }, { role: 'user', content: chunks[i] }] }) });
        if (res.status === 429) { lastErr = '429 = Groq limit on Key ' + keyNo + ' — trying the other key'; if (attempt < 9) { await sleepMs(GROQ_429_BACKOFF[Math.min(attempt, 3)]); continue; } break; } // 429 exhausted on all Groq keys -> Gemini backup neeche
        const json = await res.json().catch(() => null);
        if (!res.ok) { lastErr = res.status === 404 ? 'Groq translate error 404: model not found — use the new version of the app' : 'Groq translate error ' + res.status + ': ' + JSON.stringify(json || {}).slice(0, 300); break; } // -> Gemini backup neeche
        const t = json && json.choices && json.choices[0] && json.choices[0].message && json.choices[0].message.content;
        if (!t) { lastErr = 'Empty translation received from Groq'; break; } // -> Gemini backup neeche
        out.push(String(t).trim()); done = true; sendTrProg({ done: i + 1, total: chunks.length, pct: Math.round((i + 1) / chunks.length * 100) });
      } catch (err) { lastErr = 'Network error: ' + (err && err.message ? err.message : err); if (attempt < 9) { await sleepMs(2000); continue; } break; } // -> Gemini backup neeche
    }
    if (!done) {
      // Groq fail (429/limit/network) -> Gemini backup keys 1-4 se yahi chunk, ek-ek karke (automatic, dobara key nahi mangi jati)
      const gks = geminiKeysFrom(args);
      if (!gks.length) return { ok: false, status: 0, error: lastErr || ('Translate fail chunk ' + (i + 1)) };
      let gLastErr = '';
      for (let gi = 0; gi < gks.length && !done; gi++) {
        try {
          const gt = await geminiChatText(gks[gi], sys, chunks[i], mode === 'other' ? 0.7 : 0.2);
          out.push(gt); done = true; usedGemini = true; sendTrProg({ done: i + 1, total: chunks.length, pct: Math.round((i + 1) / chunks.length * 100) });
        } catch (gerr) { gLastErr = (gerr && gerr.message ? gerr.message : gerr); }
      }
      if (!done) return { ok: false, status: 0, error: 'Groq fail (' + (lastErr || 'error') + ') + Gemini backup bhi fail: ' + gLastErr };
    }
  }
  return { ok: true, status: 200, translated: out.join('\n\n'), chunks: chunks.length, mode: mode, source: source, target: target, removed: removed, provider: usedGemini ? 'gemini' : 'groq' };
});

// ---- Test Key: Node fetch, NO CORS ----
ipcMain.handle('groq-test-key', async (_e, key) => {
  const k = String(key || store.get('groqKey', '')).trim();
  if (!k) return { ok: false, status: 0, error: 'Key is empty — paste the key in Settings and press Save Key' };
  try {
    const res = await fetch(GROQ_MODELS_URL, { headers: { Authorization: 'Bearer ' + k } });
    if (res.ok) return { ok: true, status: res.status };
    const txt = await res.text().catch(() => '');
    return { ok: false, status: res.status, error: res.status === 401 ? '401 = Key is wrong' : res.status === 429 ? '429 = Groq limit — wait a while and try again' : 'Groq error ' + res.status + ': ' + txt.slice(0, 200) };
  } catch (err) {
    return { ok: false, status: 0, error: 'Network error: ' + (err && err.message ? err.message : err) };
  }
});

// ---- Test Key 2: Groq Key 2 ko bhi wahi GET /models se check karo (Key 1 jaisa hi) ----
ipcMain.handle('groq-test-key2', async (_e, key) => {
  const k = String(key || store.get('groqKey2', '')).trim();
  if (!k) return { ok: false, status: 0, error: 'Key is empty — paste Key 2 in Settings and press Save Key 2' };
  try {
    const res = await fetch(GROQ_MODELS_URL, { headers: { Authorization: 'Bearer ' + k } });
    if (res.ok) return { ok: true, status: res.status };
    const txt = await res.text().catch(() => '');
    return { ok: false, status: res.status, error: res.status === 401 ? '401 = Key 2 is wrong' : res.status === 429 ? '429 = Groq limit — wait a while and try again' : 'Groq error ' + res.status + ': ' + txt.slice(0, 200) };
  } catch (err) {
    return { ok: false, status: 0, error: 'Network error: ' + (err && err.message ? err.message : err) };
  }
});

// ---- Script se Audio: Groq Orpheus TTS (same saved Groq key, NO new key, NO HeyGen) ----
// LOCK (user, 2026-11-24): TTS SIRF Groq se — HeyGen par ZERO dependency.
// Future me HeyGen voice/account na bhi rahe, tab bhi audio banegi: is flow me
// HeyGen ki key, voice ID, ya API ka koi call nahi hai — sirf Groq key + Orpheus.
// Endpoint: POST https://api.groq.com/openai/v1/audio/speech, model
// canopylabs/orpheus-v1-english, response_format wav (Orpheus sirf wav deta hai).
// Voices: autumn, diana, hannah, austin, daniel, troy.
// ORPHEUS LIMIT (Groq docs): input MAX 200 chars per request, aur model SIRF
// English me bolta hai (Spanish ke liye Groq TTS nahi hai — renderer Spanish ko
// Groq par bhejta hi nahi, HeyGen voice ya browser free voice use hota hai).
// Script renderer me sentence boundaries par <=200 chars ke chunks me tootta hai
// (decimals protected); har chunk ek TTS call hai. 10,000 words = ~60 min audio,
// chunk-by-chunk banega — instant nahi hoga, Groq free 429 bhi aa sakta hai.
// NOTE: Groq account par Orpheus terms ek baar accept karni pad sakti hai
// (console.groq.com/playground?model=canopylabs/orpheus-v1-english) — warna
// API terms error dega, uska saaf message neeche groqTtsErrText me hai.
function sleepMs(ms){ return new Promise(function(r){ setTimeout(r, ms); }); }
// Groq TTS error ko sahi Hinglish message me badlo — har error par "429 ho to ruk kar
// dobara try karo" likhna GALAT hai (jaise 400 model_decommissioned par hua tha).
function groqTtsErrText(status, body){
  var t = String(body || '');
  if (/model_decommissioned|no longer supported|decommissioned/i.test(t)) return 'Groq TTS error ' + status + ': this TTS model is shut down — use the new version of the app (Orpheus).';
  if (/terms/i.test(t) && /orpheus/i.test(t)) return 'Groq TTS error ' + status + ': The Orpheus model terms are not accepted on the Groq account yet — go to console.groq.com/playground, accept the Orpheus (canopylabs/orpheus-v1-english) terms once, then try again.';
  if (status === 429) return '429 = Groq limit — wait a while and try again.';
  if (status === 401) return '401 = Groq key is wrong — check the key in Settings.';
  if (status === 404) return '404 = TTS model/endpoint not found — use the new version of the app.';
  if (/200 characters|input.*too long|exceeds.*200/i.test(t)) return 'Groq TTS error ' + status + ': chunk is over 200 characters (Orpheus limit) — the app should split the chunk and try again.';
  return 'Groq TTS error ' + status + ': ' + t.slice(0, 300);
}
ipcMain.handle('groq-tts-chunk', async (_e, args) => {
  // Groq Keys 1-5: chunks keys me divide hote hain — chunkIndex se starting key
  // chunni jati hai (renderer parallel batches me chunk i Key (i%2)+1 se shuru hota hai).
  const keys = groqKeysFrom(args);
  const startKeyIdx = (args && typeof args.chunkIndex === 'number') ? args.chunkIndex : 0;
  const text = String((args && args.text) || '').trim();
  const voice = String((args && args.voice) || 'troy');
  if (!keys.length && !geminiKeyFrom(args)) return { ok: false, status: 0, error: 'No Groq key — save the Groq key or the Gemini backup key in Settings' };
  if (!text) return { ok: false, status: 0, error: 'Script chunk is empty' };
  if (GROQ_TTS_VOICES.indexOf(voice) < 0) return { ok: false, status: 0, error: 'Voice is wrong: ' + voice };
  if (text.length > GROQ_TTS_MAX_CHARS) return { ok: false, status: 0, error: 'Chunk is over 200 characters (' + text.length + ') — Orpheus limit, the app should split the chunk' };
  let lastErr = '';
  for (let attempt = 0; keys.length && attempt < 10; attempt++) {
    const key = keys[(startKeyIdx + attempt) % keys.length];
    const keyNo = ((startKeyIdx + attempt) % keys.length) + 1;
    try {
      const res = await fetch(GROQ_TTS_URL, {
        method: 'POST',
        headers: { Authorization: 'Bearer ' + key, 'Content-Type': 'application/json' },
        body: JSON.stringify({ model: GROQ_TTS_MODEL, input: text, voice: voice, response_format: 'wav' })
      });
      if (res.status === 429) {
        lastErr = '429 = Groq limit on Key ' + keyNo + ' — trying the other key';
        if (attempt < 9) { await sleepMs(GROQ_429_BACKOFF[Math.min(attempt, 3)]); continue; }
        break; // 429 exhausted on all Groq keys -> Gemini backup neeche
      }
      if (!res.ok) {
        const t = await res.text().catch(() => '');
        lastErr = groqTtsErrText(res.status, t);
        break; // -> Gemini backup neeche
      }
      const ab = await res.arrayBuffer();
      if (!ab || !ab.byteLength) { lastErr = 'Empty audio received from Groq'; break; } // -> Gemini backup neeche
      return { ok: true, status: 200, audioBase64: Buffer.from(ab).toString('base64'), contentType: res.headers.get('content-type') || 'audio/wav', provider: 'groq' };
    } catch (err) {
      lastErr = 'Network error: ' + (err && err.message ? err.message : err);
      if (attempt < 9) { await sleepMs(2000); continue; }
      break; // -> Gemini backup neeche
    }
  }
  // Groq fail (429/limit/network on all Groq keys) ya Groq key hi nahi -> Gemini backup TTS keys 1-4, ek-ek karke (automatic)
  const gks = geminiKeysFrom(args);
  if (!gks.length) return { ok: false, status: 0, error: lastErr || 'TTS fail' };
  let gLastErr = '';
  for (let gi = 0; gi < gks.length; gi++) {
    try {
      const g = await geminiTtsWav(gks[gi], text, voice);
      return { ok: true, status: 200, audioBase64: g.audioBase64, contentType: g.contentType, provider: 'gemini' };
    } catch (gerr) { gLastErr = (gerr && gerr.message ? gerr.message : gerr); }
  }
  return { ok: false, status: 0, error: 'Groq fail (' + (lastErr || 'error') + ') + Gemini backup bhi fail: ' + gLastErr };
});

// ---- EDGE TTS (FREE — no key, no credits): one chunk, MP3 back ----
// Microsoft Edge "Read Aloud" voices via ./edge-tts.js (@andresaya/edge-tts).
// No key is needed; offline -> clear 'Internet needed' error (see edge-tts.js).
// Groq stays the primary TTS — this handler only runs for edge:* voices.
ipcMain.handle('apex-edge-tts-chunk', async (_e, args) => {
  try {
    return await edgeTts.edgeTtsChunk(args || {});
  } catch (err) {
    return { ok: false, error: 'Edge TTS error: ' + (err && err.message ? err.message : err) };
  }
});

// ---- TTS chunks ko jod kar ek MP3 banao: speed 0.95 + loudnorm I=-16 (ffmpeg ho to) ----
// ffmpeg Windows par aksar installed nahi hota — tab sirf WAV concat hota hai
// (MP3 nahi banta), ye baat return me saaf batayi jati hai, chhupayi nahi jati.
function parseWav(buf){
  if (!buf || buf.length < 44 || buf.toString('ascii', 0, 4) !== 'RIFF' || buf.toString('ascii', 8, 12) !== 'WAVE') return null;
  let off = 12, fmt = null, dataOff = -1, dataLen = 0;
  while (off + 8 <= buf.length) {
    const id = buf.toString('ascii', off, off + 4);
    const size = buf.readUInt32LE(off + 4);
    if (id === 'fmt ') fmt = { audioFormat: buf.readUInt16LE(off + 8), channels: buf.readUInt16LE(off + 10), sampleRate: buf.readUInt32LE(off + 12), bitsPerSample: buf.readUInt16LE(off + 22) };
    if (id === 'data') { dataOff = off + 8; dataLen = size; break; }
    off += 8 + size + (size % 2);
  }
  if (!fmt || dataOff < 0) return null;
  return { fmt: fmt, pcm: buf.slice(dataOff, dataOff + dataLen) };
}
function writeWav(fmt, pcm){
  const header = Buffer.alloc(44);
  header.write('RIFF', 0); header.writeUInt32LE(36 + pcm.length, 4); header.write('WAVE', 8);
  header.write('fmt ', 12); header.writeUInt32LE(16, 16); header.writeUInt16LE(fmt.audioFormat || 1, 20);
  header.writeUInt16LE(fmt.channels, 22); header.writeUInt32LE(fmt.sampleRate, 24);
  const blockAlign = fmt.channels * (fmt.bitsPerSample / 8);
  header.writeUInt32LE(fmt.sampleRate * blockAlign, 28); header.writeUInt16LE(blockAlign, 32);
  header.writeUInt16LE(fmt.bitsPerSample, 34); header.write('data', 36); header.writeUInt32LE(pcm.length, 40);
  return Buffer.concat([header, pcm]);
}
// ---- ffmpeg: bundled fallback (user, 2026-11-24) ----
// Team PC par ffmpeg PATH me ho ya na ho — APEX khud ka ffmpeg use karta hai:
// 1) app userData/bin/ffmpeg.exe (one-click Install se aata hai, no PATH needed)
// 2) system PATH wala ffmpeg (agar pehle se installed ho)
// Isliye har ffmpeg/ffprobe call yahi helpers use karti hai — downloader,
// Fast Render, TTS MP3, audio merge, voice isolation — sab jagah.
function ffmpegBinDir() { return path.join(app.getPath('userData'), 'bin'); }
function ffmpegLocalPath() { return path.join(ffmpegBinDir(), process.platform === 'win32' ? 'ffmpeg.exe' : 'ffmpeg'); }
function ffprobeLocalPath() { return path.join(ffmpegBinDir(), process.platform === 'win32' ? 'ffprobe.exe' : 'ffprobe'); }
function ffmpegBin() { try { if (fs.existsSync(ffmpegLocalPath())) return ffmpegLocalPath(); } catch (e) {} return 'ffmpeg'; }
function ffprobeBin() { try { if (fs.existsSync(ffprobeLocalPath())) return ffprobeLocalPath(); } catch (e) {} return 'ffprobe'; }
function ffmpegBinInfo() {
  // {ok, bundled, path, version} — bundled=true matlab userData/bin wala chal raha hai
  try {
    const { execFileSync } = require('child_process');
    const local = ffmpegLocalPath();
    if (fs.existsSync(local)) {
      try { const v = execFileSync(local, ['-version'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], timeout: 5000 }); const m = String(v || '').match(/ffmpeg version (\S+)/); return { ok: true, bundled: true, path: local, version: m ? m[1] : '' }; } catch (e) {}
    }
    const v2 = execFileSync('ffmpeg', ['-version'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], timeout: 5000 });
    const m2 = String(v2 || '').match(/ffmpeg version (\S+)/);
    return { ok: true, bundled: false, path: 'ffmpeg', version: m2 ? m2[1] : '' };
  } catch (e) { return { ok: false, bundled: false, path: '', version: '' }; }
}
function ffmpegAvailable(){
  return ffmpegBinInfo().ok;
}
function runFfmpeg(args, opts){
  opts = opts || {};
  return new Promise(function(resolve){
    const p = spawn(ffmpegBin(), args, { stdio: ['ignore', 'pipe', 'pipe'] });
    let err = '', done=false;
    /* R50: runFfmpeg had NO timeout — a hung ffmpeg (e.g. the libx264 re-encode fallback) sat at 99% forever. Kill it after 30 min and report instead. Stall timer: no stderr output for 120 s also kills it (a wedged ffmpeg that stays alive but silent no longer hangs the export at 99%). */
    const overallMs = opts.timeoutMs || 1800000;
    const stallMs = opts.stallMs || 120000;
    const timer = setTimeout(function(){ if(done) return; done=true; try{ p.kill(); }catch(e){} resolve({ ok:false, error:'ffmpeg timed out after '+Math.round(overallMs/60000)+' min: '+err.slice(-500) }); }, overallMs);
    let stallTimer = null;
    function armStall(){ if(stallTimer) clearTimeout(stallTimer); stallTimer = setTimeout(function(){ if(done) return; done=true; clearTimeout(timer); try{ p.kill(); }catch(e){} resolve({ ok:false, error:'ffmpeg stalled (no output for '+Math.round(stallMs/1000)+'s): '+err.slice(-500) }); }, stallMs); }
    armStall();
    p.stderr.on('data', function(d){ err += d.toString(); armStall(); });
    p.on('error', function(e){ if(done) return; done=true; clearTimeout(timer); if(stallTimer) clearTimeout(stallTimer); resolve({ ok: false, error: String(e && e.message ? e.message : e) }); });
    p.on('close', function(code){ if(done) return; done=true; clearTimeout(timer); if(stallTimer) clearTimeout(stallTimer); resolve({ ok: code === 0, error: code === 0 ? '' : err.slice(-500) }); });
  });
}
// Generic command runner (winget / PowerShell) — timeout + output capture.
function runCmd(cmd, args, timeoutMs){
  return new Promise(function(resolve){
    let proc;
    try { proc = spawn(cmd, args, { windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] }); } catch (e) { return resolve({ ok: false, code: -1, out: String(e && e.message ? e.message : e) }); }
    let out = '';
    proc.stdout.on('data', function(d){ out += d.toString(); });
    proc.stderr.on('data', function(d){ out += d.toString(); });
    const timer = setTimeout(function(){ try { proc.kill(); } catch (e) {} resolve({ ok: false, code: -1, out: out + '\nTIMEOUT after ' + Math.round((timeoutMs || 600000) / 1000) + 's' }); }, timeoutMs || 600000);
    proc.on('error', function(e){ clearTimeout(timer); resolve({ ok: false, code: -1, out: out + '\n' + String(e && e.message ? e.message : e) }); });
    proc.on('close', function(code){ clearTimeout(timer); resolve({ ok: code === 0, code: code, out: out }); });
  });
}
function findFileRecursive(dir, name){
  let found = null;
  try {
    const entries = fs.readdirSync(dir, { withFileTypes: true });
    for (const en of entries) {
      if (found) break;
      const fp = path.join(dir, en.name);
      if (en.isDirectory()) found = findFileRecursive(fp, name);
      else if (en.name.toLowerCase() === name.toLowerCase()) found = fp;
    }
  } catch (e) {}
  return found;
}
// ---- One-click ffmpeg install (YELLOW button, Downloader section) ----
// Step 1: winget install (official Gyan.FFmpeg) — admin prompt aa sakta hai, Allow karein.
// Step 2: winget fail ho to official ZIP download (gyan.dev, ffmpeg.org-linked;
// fallback BtbN GitHub builds) -> userData/bin me ffmpeg.exe + ffprobe.exe extract.
// Dono me se koi bhi chale to video + MP3 download turant unblock (no restart:
// ffmpegBin() har call par bundled path check karta hai).
ipcMain.handle('ffmpeg-install', async (event) => {
  const sendProgress = function(msg){ try { const w = (event && event.sender) || (mainWindow && mainWindow.webContents); if (w) w.send('ffmpeg-install-progress', { msg: msg }); } catch (e) {} };
  try {
    const already = ffmpegBinInfo();
    if (already.ok) return { ok: true, already: true, method: already.bundled ? 'bundled' : 'system', path: already.path, version: already.version };
    // --- Step 1: winget (Windows only) ---
    if (process.platform === 'win32') {
      sendProgress('⏳ winget se ffmpeg install ho raha hai… (admin prompt aaye to Allow karein, 2-5 min lag sakte hain)');
      const w = await runCmd('winget', ['install', '--id', 'Gyan.FFmpeg', '-e', '--accept-source-agreements', '--accept-package-agreements', '--silent'], 600000);
      if (w.ok || /already installed|Successfully installed/i.test(w.out || '')) {
        const chk = ffmpegBinInfo();
        if (chk.ok) return { ok: true, method: 'winget', path: chk.path, version: chk.version };
      }
      sendProgress('⚠ winget se install nahi hua — ab official ZIP download kar raha hoon (no admin needed)…');
    }
    // --- Step 2: official ZIP download -> userData/bin ---
    const urls = [
      'https://www.gyan.dev/ffmpeg/builds/ffmpeg-release-essentials.zip',
      'https://github.com/BtbN/FFmpeg-Builds/releases/download/latest/ffmpeg-master-latest-win64-gpl.zip'
    ];
    const binDir = ffmpegBinDir();
    fs.mkdirSync(binDir, { recursive: true });
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'apex-ffmpeg-'));
    const zipPath = path.join(tmpDir, 'ffmpeg.zip');
    let downloaded = false, lastErr = '';
    for (const u of urls) {
      try {
        sendProgress('⏳ ffmpeg download ho raha hai… (~80 MB, internet chahiye)');
        const res = await fetch(u, { redirect: 'follow' });
        if (!res.ok) { lastErr = 'HTTP ' + res.status + ' from ' + u; continue; }
        const buf = Buffer.from(await res.arrayBuffer());
        if (buf.length < 1000000) { lastErr = 'Download too small (' + buf.length + ' bytes) from ' + u; continue; }
        fs.writeFileSync(zipPath, buf);
        downloaded = true;
        break;
      } catch (e) { lastErr = String(e && e.message ? e.message : e); }
    }
    if (!downloaded) return { ok: false, error: 'ffmpeg download fail: ' + lastErr + ' — internet check karo aur dobara try karo, ya winget install ffmpeg manually chalao.' };
    sendProgress('⏳ ffmpeg extract ho raha hai…');
    const extractDir = path.join(tmpDir, 'extracted');
    fs.mkdirSync(extractDir, { recursive: true });
    let extracted = false;
    if (process.platform === 'win32') {
      const ps = await runCmd('powershell.exe', ['-NoProfile', '-Command', "Expand-Archive -LiteralPath '" + zipPath.replace(/'/g, "''") + "' -DestinationPath '" + extractDir.replace(/'/g, "''") + "' -Force"], 300000);
      extracted = ps.ok;
      if (!extracted) lastErr = (ps.out || '').slice(-300);
    } else {
      const uz = await runCmd('unzip', ['-o', '-q', zipPath, '-d', extractDir], 300000);
      extracted = uz.ok;
      if (!extracted) lastErr = (uz.out || '').slice(-300);
    }
    if (!extracted) return { ok: false, error: 'ffmpeg ZIP extract fail: ' + lastErr };
    const ffSrc = findFileRecursive(extractDir, process.platform === 'win32' ? 'ffmpeg.exe' : 'ffmpeg');
    const fpSrc = findFileRecursive(extractDir, process.platform === 'win32' ? 'ffprobe.exe' : 'ffprobe');
    if (!ffSrc) return { ok: false, error: 'ffmpeg.exe ZIP me nahi mila — dobara try karo.' };
    fs.copyFileSync(ffSrc, ffmpegLocalPath());
    if (fpSrc) fs.copyFileSync(fpSrc, ffprobeLocalPath());
    if (process.platform !== 'win32') { try { fs.chmodSync(ffmpegLocalPath(), 0o755); if (fpSrc) fs.chmodSync(ffprobeLocalPath(), 0o755); } catch (e) {} }
    try { fs.rmSync(tmpDir, { recursive: true, force: true }); } catch (e) {}
    const chk2 = ffmpegBinInfo();
    if (!chk2.ok) return { ok: false, error: 'ffmpeg copy hua par run nahi hua — dobara try karo ya winget install ffmpeg chalao.' };
    return { ok: true, method: 'bundled-zip', path: chk2.path, version: chk2.version };
  } catch (err) { return { ok: false, error: 'ffmpeg install fail: ' + (err && err.message ? err.message : err) }; }
});
ipcMain.handle('ffmpeg-check', () => { const i = ffmpegBinInfo(); return { ok: i.ok, bundled: i.bundled, path: i.path, version: i.version }; });
// ---- FAST RENDER (user, 2026-11-24): realtime MediaRecorder se tez render ----
// Realtime render me 30-min video = 30 min. Fast render VideoEncoder (WebCodecs,
// explicit timestamps) se frames encode karta hai — wall-clock se tez, duration sahi.
// Video H.264 (Annex B) + audio WAV temp files me aate hain (chunked write, RAM me
// poori file nahi), phir ffmpeg video copy + audio AAC mux karke MP4 banata hai.
// ffmpeg PC par nahi ho to fast render nahi chalega — renderer realtime par laut jata hai.
/* R54 STEP 4 — hidden render window (own renderer process). The export runs
   there, so a render OOM/hang can never white-screen the app window. The main
   window sends the job (snap) here; the render window runs the SAME
   startRender/startFastRender code and reports progress/done back through main.
   A dead render window fails the job loudly — it never wedges the queue
   (pumpExportQueue's safety net only covers throws before onDone). One render
   window per job (fresh renderer each export = strongest isolation); it is
   destroyed on done/fail. */
let _r54RenderWin=null, _r54RenderJobId=null, _r54RenderReady=false, _r54RenderHeartbeatAt=0, _r54RenderReadyWaiters=[], _r54RenderWatchdog=null;
/* R54 STEP 5 G3: the heartbeat is liveness-only (it fires even when the render is stuck
   in an await), so the watchdog also tracks last PROGRESS — pct/stage changes only —
   plus an overall job deadline. G10: _r54RenderPreflight arms all of it before the
   pre-flight blob->temp resolve starts (the main window heartbeats the job id in). */
let _r54RenderLastProgressAt=0, _r54RenderLastProgressPct=-1, _r54RenderLastStage='', _r54RenderDeadlineAt=0, _r54RenderPreflight=false;
function _r54RenderDestroy(){
  /* Null the refs BEFORE destroy(): destroy() fires 'closed' synchronously, and
     the closed handler must see _r54RenderWin===null (else it fails the job
     with 'Render window closed' even though the render just finished). */
  var _win=_r54RenderWin;
  _r54RenderWin=null; _r54RenderJobId=null; _r54RenderReady=false; _r54RenderHeartbeatAt=0;
  _r54RenderLastProgressAt=0; _r54RenderLastProgressPct=-1; _r54RenderLastStage=''; _r54RenderDeadlineAt=0; _r54RenderPreflight=false;
  var _w=_r54RenderReadyWaiters; _r54RenderReadyWaiters=[];
  _w.forEach(function(r){ try{ r(false); }catch(e){} });
  try{ if(_win && !_win.isDestroyed()) _win.destroy(); }catch(e){}
}
function _r54RenderFail(reason){
  var _id=_r54RenderJobId;
  _r54RenderDestroy();
  if(_id && mainWindow && !mainWindow.isDestroyed()){ try{ mainWindow.webContents.send('apex-render-failed', {jobId:_id, reason:String(reason||'Render window stopped')}); }catch(e){} }
}
function _r54RenderCreate(){
  if(_r54RenderWin && !_r54RenderWin.isDestroyed()) return _r54RenderWin;
  var _win=new BrowserWindow({
    width:1280, height:800, show:false,
    icon:path.join(__dirname, 'icon-admin.png'),
    title:'APEX AI MEDIA — Admin Render — by Ibrahim Khan',
    autoHideMenuBar:true,
    webPreferences:{ preload:path.join(__dirname,'preload.js'), contextIsolation:true, nodeIntegration:false, sandbox:false, backgroundThrottling:false }
  });
  _win.loadFile(path.join(__dirname,'index.html'), {query:{apexRender:'1'}});
  _win.webContents.on('render-process-gone', function(_e, details){
    var _reason=(details&&details.reason)||'crashed';
    _r54RenderFail('Render window stopped ('+_reason+')');
  });
  _win.on('closed', function(){ if(_r54RenderWin===_win){ var _hadJob=!!_r54RenderJobId; _r54RenderWin=null; _r54RenderReady=false; if(_hadJob) _r54RenderFail('Render window closed'); else _r54RenderJobId=null; } });
  _r54RenderWin=_win; _r54RenderReady=false; _r54RenderHeartbeatAt=Date.now();
  return _win;
}
function _r54RenderWaitReady(ms){
  if(_r54RenderReady) return Promise.resolve(true);
  return new Promise(function(res){
    var _done=false;
    var _to=setTimeout(function(){ if(_done) return; _done=true; res(false); }, ms||20000);
    _r54RenderReadyWaiters.push(function(ok){ if(_done) return; _done=true; clearTimeout(_to); res(!!ok); });
  });
}
function _r54RenderWatchdogStart(){
  if(_r54RenderWatchdog) return;
  _r54RenderWatchdog=setInterval(function(){
    try{
      if(_r54RenderJobId){
        var _now=Date.now();
        /* R54 STEP 5 G3: overall job deadline — a render that never finishes fails
           instead of wedging the queue (set from the snap's expected duration). */
        if(_r54RenderDeadlineAt && _now>_r54RenderDeadlineAt){ _r54RenderFail('Render exceeded its overall deadline'); return; }
        /* R54 STEP 5 G3: pct unchanged for ~120 s = a stuck render (the render window
           only forwards progress when pct/stage/status CHANGES, so silence here is
           real). Finalize stages legitimately sit at 99% while ffmpeg muxes, so they
           get the ffmpeg cap (2 h) instead — runFfmpeg's own 120 s no-stderr kill
           bounds a truly hung mux inside that window. */
        var _stageFin=(_r54RenderLastStage==='finalizing'||_r54RenderLastStage==='mixing audio'||_r54RenderLastStage==='saving file');
        var _stallMs=_stageFin?7200000:120000;
        if(_r54RenderLastProgressAt && _now-_r54RenderLastProgressAt>_stallMs){ _r54RenderFail('Render made no progress for '+Math.round(_stallMs/60000)+' min'); return; }
        if(_r54RenderWin && !_r54RenderWin.isDestroyed()){
          if(_now-_r54RenderHeartbeatAt>30000) _r54RenderFail('Render window stopped responding');
        } else if(_r54RenderPreflight){
          /* R54 STEP 5 G10: during pre-flight there is no render window yet — the
             main window's per-file heartbeats ARE the liveness signal. */
          if(_now-_r54RenderHeartbeatAt>30000) _r54RenderFail('Render file prep stopped responding');
        }
      }
    }catch(e){}
  }, 5000);
}
ipcMain.handle('apex-render-start', async (_e, args) => {
  try{
    _r54RenderWatchdogStart();
    var _win=_r54RenderCreate();
    var _ok=await _r54RenderWaitReady(20000);
    if(!_ok || !_win || _win.isDestroyed()) return {ok:false, error:'Render window did not start'};
    _r54RenderJobId=String((args&&args.jobId)||'');
    _r54RenderHeartbeatAt=Date.now();
    /* R54 STEP 5 G3: progress baseline + overall deadline for this job. */
    _r54RenderPreflight=false;
    _r54RenderLastProgressAt=Date.now(); _r54RenderLastProgressPct=0; _r54RenderLastStage='';
    try{ var _ts=0; var _ws2=(args&&args.snap&&args.snap.windows)||[]; for(var _i2=0;_i2<_ws2.length;_i2++){ _ts+=Math.max(0.1,((_ws2[_i2].end||0)-(_ws2[_i2].start||0))); } _r54RenderDeadlineAt=Date.now()+Math.max(30*60*1000, 3*_ts*1000); }catch(e){ _r54RenderDeadlineAt=Date.now()+30*60*1000; }
    _win.webContents.send('apex-render-job', args);
    return {ok:true};
  }catch(err){ return {ok:false, error:String(err&&err.message?err.message:err)}; }
});
ipcMain.on('apex-render-ready', function(){
  _r54RenderReady=true; _r54RenderHeartbeatAt=Date.now();
  var _w=_r54RenderReadyWaiters; _r54RenderReadyWaiters=[];
  _w.forEach(function(r){ try{ r(true); }catch(e){} });
});
ipcMain.on('apex-render-heartbeat', function(_e, d){
  _r54RenderHeartbeatAt=Date.now();
  /* R54 STEP 5 G10: the main window heartbeats the job id in BEFORE the pre-flight
     resolve starts, so the watchdog can fail a hung resolve; preflightDone (sent
     when the job falls back to in-process) clears the arming so the watchdog never
     fires on a render it is not watching. A heartbeat is liveness only — it never
     resets the PROGRESS clock once the render itself is running (G3). */
  try{
    if(d && d.jobId){
      if(d.preflightDone){ if(_r54RenderPreflight && String(_r54RenderJobId)===String(d.jobId)){ _r54RenderJobId=null; _r54RenderPreflight=false; _r54RenderDeadlineAt=0; _r54RenderLastProgressAt=0; } return; }
      if(!_r54RenderJobId){ _r54RenderJobId=String(d.jobId); _r54RenderPreflight=true; _r54RenderWatchdogStart(); }
      if(_r54RenderPreflight){ _r54RenderLastProgressAt=Date.now(); if(d.stage) _r54RenderLastStage=String(d.stage); if(typeof d.totalSecs==='number' && d.totalSecs>0) _r54RenderDeadlineAt=Date.now()+Math.max(30*60*1000, 3*d.totalSecs*1000); }
    }
  }catch(e){}
});
ipcMain.on('apex-render-progress', function(_e, d){
  _r54RenderHeartbeatAt=Date.now();
  /* R54 STEP 5 G3: only a CHANGED pct or stage counts as progress — the render
     window forwards progress only on change, so a frozen pct means a stuck job. */
  try{
    if(d && typeof d.pct==='number' && d.pct!==_r54RenderLastProgressPct){ _r54RenderLastProgressPct=d.pct; _r54RenderLastProgressAt=Date.now(); }
    if(d && d.stage && d.stage!==_r54RenderLastStage){ _r54RenderLastStage=String(d.stage); _r54RenderLastProgressAt=Date.now(); }
  }catch(e){}
  if(mainWindow && !mainWindow.isDestroyed()){ try{ mainWindow.webContents.send('apex-render-progress', d); }catch(e){} }
});
ipcMain.on('apex-render-done', function(_e, d){
  _r54RenderDestroy();
  if(mainWindow && !mainWindow.isDestroyed()){ try{ mainWindow.webContents.send('apex-render-done', d); }catch(e){} }
});
const _renderTmp = {}; // id -> temp file path
ipcMain.handle('render-check-ffmpeg', () => { const i = ffmpegBinInfo(); return { ok: i.ok, bundled: i.bundled, path: i.path, version: i.version }; });
ipcMain.handle('render-write-open', (_e, args) => {
  try {
    const ext = String((args && args.ext) || 'bin').replace(/[^a-z0-9]/gi, '') || 'bin';
    const id = 'rw' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
    const fp = path.join(os.tmpdir(), 'apex-render-' + id + '.' + ext);
    fs.writeFileSync(fp, Buffer.alloc(0));
    _renderTmp[id] = fp;
    return { ok: true, id: id, path: fp };
  } catch (err) { return { ok: false, error: String(err && err.message ? err.message : err) }; }
});
ipcMain.handle('render-write-chunk', (_e, args) => {
  try {
    const fp = _renderTmp[args && args.id];
    if (!fp) return { ok: false, error: 'render file handle not found' };
    fs.appendFileSync(fp, Buffer.from(String((args && args.dataBase64) || ''), 'base64'));
    return { ok: true };
  } catch (err) { return { ok: false, error: String(err && err.message ? err.message : err) }; }
});
ipcMain.handle('render-write-finish', (_e, args) => {
  try {
    const fp = _renderTmp[args && args.id];
    const outPath = String((args && args.outPath) || '').trim();
    if (!fp || !fs.existsSync(fp)) return { ok: false, error: 'render temp file not found' };
    if (!outPath) return { ok: false, error: 'output path not given' };
    fs.mkdirSync(path.dirname(outPath), { recursive: true });
    fs.copyFileSync(fp, outPath);
    try { fs.unlinkSync(fp); } catch (e) {}
    delete _renderTmp[args.id];
    var _sz=0; try{ _sz=fs.statSync(outPath).size; }catch(e){} return { ok: true, filePath: outPath, size:_sz }; /* R54 STEP 5 G8: the renderer verifies the finished size against the recorded bytes */
  } catch (err) { return { ok: false, error: String(err && err.message ? err.message : err) }; }
});

// Raw H.264 from WebCodecs VideoEncoder carries NO timing info in its SPS
// (timing_info_present_flag=0), so ffmpeg's raw demuxer guesses the frame
// rate and gives duration 0 to frames after ~50 — the MP4 comes out short
// (a 6s video became 1.9s, 180 frames at ~93fps). Fix: rewrite every video
// packet's timestamp explicitly with the setts bitstream filter (stream
// copy, no re-encode, no quality loss). The raw demuxer time base is probed
// with ffprobe and defaults to 1/1200000 (ffmpeg's raw-H.264 default).
function probeH264TimeBase(videoPath){
  try {
    const { execFileSync } = require('child_process');
    const out = execFileSync(ffprobeBin(), ['-v', 'error', '-f', 'h264', '-show_entries', 'stream=time_base', '-of', 'csv=p=0', videoPath], { encoding: 'utf8', timeout: 10000, stdio: ['ignore', 'pipe', 'ignore'] });
    const m = String(out || '').trim().match(/1\/(\d+)/);
    if (m) return parseInt(m[1], 10);
  } catch (e) {}
  return 1200000;
}
/* RENDER-SPEED 2026-11-27: ffmpeg hardware encoders (NVENC/QuickSync/AMF) for the render-mux re-encode fallback — stream copy is the normal path, this only runs when copy fails. `ffmpeg -encoders` only proves the encoder is compiled in, NOT that a GPU exists, so each candidate is test-initialised once (1 frame to null) and cached; null when nothing usable exists. */
var _ffHwEncU=undefined; /* undefined = not probed yet, null = none usable */
function ffmpegHwEncoderUsable(){
  if(_ffHwEncU!==undefined) return _ffHwEncU;
  _ffHwEncU=null;
  try{
    const { execFileSync, spawnSync } = require('child_process');
    const list=execFileSync(ffmpegBin(), ['-hide_banner','-encoders'], {encoding:'utf8', timeout:10000, stdio:['ignore','pipe','ignore']});
    const cands=[];
    if(/\bh264_nvenc\b/.test(list)) cands.push('nvenc');
    if(/\bh264_qsv\b/.test(list)) cands.push('qsv');
    if(/\bh264_amf\b/.test(list)) cands.push('amf');
    for(const c of cands){
      try{
        const encName=c==='nvenc'?'h264_nvenc':c==='qsv'?'h264_qsv':'h264_amf';
        const t=spawnSync(ffmpegBin(), ['-hide_banner','-v','error','-f','lavfi','-i','nullsrc=s=128x72:d=0.1','-frames:v','1','-c:v',encName,'-f','null','-'], {timeout:15000, stdio:'ignore'});
        if(t && t.status===0){ _ffHwEncU=c; break; }
      }catch(e){}
    }
  }catch(e){}
  return _ffHwEncU;
}
ipcMain.handle('render-mux', async (_e, args) => {
  try {
    const videoPath = String((args && args.videoPath) || '').trim();
    const audioPath = String((args && args.audioPath) || '').trim();
    const outPath = String((args && args.outPath) || '').trim();
    const fps = parseInt((args && args.fps) || 30, 10) || 30;
    if (!videoPath || !fs.existsSync(videoPath)) return { ok: false, error: 'render video file not found' };
    if (!outPath) return { ok: false, error: 'output path not given' };
    if (!ffmpegAvailable()) return { ok: false, error: 'ffmpeg not found on this PC — press the YELLOW "⬇ Install ffmpeg (One Click)" button in the Social Media Downloader, then try Fast Render again (no restart needed)' };
    fs.mkdirSync(path.dirname(outPath), { recursive: true });
    if (audioPath && !fs.existsSync(audioPath)) return { ok: false, error: 'render audio file not found: ' + audioPath }; /* R54 STEP 5 G6: a supplied-but-missing audio path used to mux video-only silently */
    const hasAudio = audioPath && fs.existsSync(audioPath);
    /* FIX 2026-11-26 (F2): export Audio Format select now really used — MP3/AAC/WAV choose the ffmpeg audio codec in the mux (was hardcoded AAC while the dialog said MP3). */
    const ac = String((args && args.audioCodec) || 'mp3').toLowerCase();
    const aCodec = ac === 'aac' ? 'aac' : ac === 'wav' ? 'pcm_s16le' : 'libmp3lame';
    const aArgs = ['-map', '1:a:0', '-c:a', aCodec]; if (aCodec !== 'pcm_s16le') aArgs.push('-b:a', '128k');
    const tb = probeH264TimeBase(videoPath);
    const step = Math.max(1, Math.round(tb / fps));
    const setts = 'setts=ts=N*' + step + ':duration=' + step;
    const fargs = ['-y', '-f', 'h264', '-framerate', String(fps), '-i', videoPath];
    if (hasAudio) fargs.push('-i', audioPath);
    fargs.push('-map', '0:v:0');
    if (hasAudio) fargs.push(...aArgs);
    fargs.push('-c:v', 'copy', '-bsf:v', setts, '-movflags', '+faststart');
    if (hasAudio) fargs.push('-shortest');
    fargs.push(outPath);
    let r = await runFfmpeg(fargs, { timeoutMs: 7200000 });
    if (!r.ok) {
      // Fallback: re-encode (slower, but always correct timing)
      const rargs = ['-y', '-f', 'h264', '-framerate', String(fps), '-i', videoPath];
      if (hasAudio) rargs.push('-i', audioPath);
      rargs.push('-map', '0:v:0');
      if (hasAudio) rargs.push(...aArgs);
      /* RENDER-SPEED 2026-11-27: re-encode fallback uses a usable GPU encoder when one exists (NVENC/QuickSync/AMF), else libx264 as before. */
      const _hwE=ffmpegHwEncoderUsable();
      if(_hwE==='nvenc') rargs.push('-c:v','h264_nvenc','-preset','p4','-cq','20','-r',String(fps),'-movflags','+faststart');
      else if(_hwE==='qsv') rargs.push('-c:v','h264_qsv','-preset','veryfast','-global_quality','20','-r',String(fps),'-movflags','+faststart');
      else if(_hwE==='amf') rargs.push('-c:v','h264_amf','-quality','speed','-rc','cqp','-qp_i','20','-qp_p','20','-r',String(fps),'-movflags','+faststart');
      else rargs.push('-c:v', 'libx264', '-preset', 'veryfast', '-crf', '18', '-r', String(fps), '-movflags', '+faststart');
      if (hasAudio) rargs.push('-shortest');
      rargs.push(outPath);
      r = await runFfmpeg(rargs, { timeoutMs: 7200000 });
      if(!r.ok && _hwE){ /* GPU attempt failed — retry software so the export still succeeds */
        const rargs2 = ['-y', '-f', 'h264', '-framerate', String(fps), '-i', videoPath];
        if (hasAudio) rargs2.push('-i', audioPath);
        rargs2.push('-map', '0:v:0');
        if (hasAudio) rargs2.push(...aArgs);
        rargs2.push('-c:v', 'libx264', '-preset', 'veryfast', '-crf', '18', '-r', String(fps), '-movflags', '+faststart');
        if (hasAudio) rargs2.push('-shortest');
        rargs2.push(outPath);
        r = await runFfmpeg(rargs2, { timeoutMs: 7200000 });
      }
    }
    if (!r.ok) return { ok: false, error: 'ffmpeg mux fail: ' + r.error };
    if (!fs.existsSync(outPath) || fs.statSync(outPath).size === 0) return { ok: false, error: 'ffmpeg mux produced no output file' }; /* R54 STEP 5 G6/G8: ffmpeg exit 0 alone never proved the file exists */
    return { ok: true, filePath: outPath };
  } catch (err) { return { ok: false, error: String(err && err.message ? err.message : err) }; }
});
// ---- R55 P1-8b: Normal Render container remux for the picked audio format ----
// A Normal Render output is a finished container (MP4/WebM) with muxed audio —
// the existing 'render-mux' handler cannot take it (it expects a raw H.264
// elementary stream + a separate audio file). This handler re-encodes ONLY the
// audio inside the same container: ffmpeg -i normal.mp4 -c:v copy -c:a
// libmp3lame -b:a 128k out.mp4 (MP3) or pcm_s16le (WAV). AAC is already what a
// Normal MP4 contains, so the renderer never calls this for AAC.
// WebM is REFUSED (code 'webm-audio-format'): the WebM muxer allows only
// Opus/Vorbis audio, so MP3/PCM cannot be stored in a WebM file (ffmpeg fails
// the mux outright); the renderer keeps the un-remuxed file with a toast.
// The caller opens the output temp (renderWriteOpen) and passes outPath, so the
// file stays in the render-temp registry for cleanup; the input file is never
// deleted here. A partial output is unlinked on failure.
ipcMain.handle('render-container-remux', async (_e, args) => {
  try {
    const inPath = String((args && args.inPath) || '').trim();
    const outPath = String((args && args.outPath) || '').trim();
    const ac = String((args && args.audioCodec) || 'mp3').toLowerCase();
    if (!inPath || !fs.existsSync(inPath)) return { ok: false, error: 'render file not found' };
    if (!outPath) return { ok: false, error: 'output path not given' };
    if (inPath === outPath) return { ok: false, error: 'input and output paths must differ' };
    if (!ffmpegAvailable()) return { ok: false, error: 'ffmpeg not found on this PC — press the YELLOW "⬇ Install ffmpeg (One Click)" button in the Social Media Downloader, then export again (no restart needed)' };
    if (path.extname(inPath).toLowerCase() !== '.mp4') return { ok: false, code: 'webm-audio-format', error: 'WebM cannot store ' + ac.toUpperCase() + ' audio (WebM allows only Opus/Vorbis) — file kept as WebM with container audio' };
    if (ac !== 'mp3' && ac !== 'wav' && ac !== 'aac') return { ok: false, error: 'unsupported audio format: ' + ac };
    const aCodec = ac === 'aac' ? 'aac' : ac === 'wav' ? 'pcm_s16le' : 'libmp3lame';
    const fargs = ['-y', '-i', inPath, '-map', '0:v:0', '-map', '0:a:0', '-c:v', 'copy', '-c:a', aCodec];
    if (aCodec !== 'pcm_s16le') fargs.push('-b:a', '128k');
    fargs.push('-movflags', '+faststart', outPath);
    const r = await runFfmpeg(fargs, { timeoutMs: 7200000 });
    if (!r.ok) { try { if (fs.existsSync(outPath)) fs.unlinkSync(outPath); } catch (e) {} return { ok: false, error: 'ffmpeg audio remux fail: ' + r.error }; }
    if (!fs.existsSync(outPath) || fs.statSync(outPath).size === 0) { try { if (fs.existsSync(outPath)) fs.unlinkSync(outPath); } catch (e) {} return { ok: false, error: 'ffmpeg audio remux produced no output file' }; }
    return { ok: true, filePath: outPath, size: fs.statSync(outPath).size };
  } catch (err) { return { ok: false, error: String(err && err.message ? err.message : err) }; }
});
ipcMain.handle('render-get-downloads', () => ({ ok: true, path: app.getPath('downloads') }));
ipcMain.handle('render-show-in-folder', (_e, filePath) => {
  try { const p = String(filePath || '').trim(); if (!p) return { ok: false }; shell.showItemInFolder(p); return { ok: true }; }
  catch (err) { return { ok: false, error: String(err && err.message ? err.message : err) }; }
});
ipcMain.handle('render-cleanup', (_e, args) => {
  try {
    const ids = (args && args.ids) || [];
    ids.forEach(function(id){ const fp = _renderTmp[id]; if (fp) { try { fs.unlinkSync(fp); } catch (e) { try { console.warn('[apex-render] cleanup failed for '+fp+': '+String(e&&e.message?e.message:e)); } catch(_e){} } delete _renderTmp[id]; } }); /* R54 STEP 5 G12: a locked file used to vanish silently */
    return { ok: true };
  } catch (err) { return { ok: false, error: String(err && err.message ? err.message : err) }; }
});

ipcMain.handle('groq-tts-save', async (_e, args) => {
  try {
    const chunks = (args && args.chunks) || [];
    if (!chunks.length) return { ok: false, error: 'No audio chunk found' };
    const bufs = chunks.map(function(c){ return Buffer.from(c, 'base64'); }).filter(function(b){ return b.length; });
    if (!bufs.length) return { ok: false, error: 'Audio chunks are empty' };
    const parsed = bufs.map(parseWav);
    const allWav = parsed.every(function(p){ return !!p; });
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'apex-tts-'));
    let inputPath, durationSec = 0;
    if (allWav) {
      const fmt = parsed[0].fmt;
      const pcm = Buffer.concat(parsed.map(function(p){ return p.pcm; }));
      durationSec = pcm.length / (fmt.sampleRate * fmt.channels * (fmt.bitsPerSample / 8));
      inputPath = path.join(tmpDir, 'combined.wav');
      fs.writeFileSync(inputPath, writeWav(fmt, pcm));
    } else {
      // WAV nahi (mp3 aaya ho to): raw concat, duration ka andaza nahi
      inputPath = path.join(tmpDir, 'combined.mp3');
      fs.writeFileSync(inputPath, Buffer.concat(bufs));
    }
    const win = BrowserWindow.getFocusedWindow() || mainWindow;
    const baseName = String((args && args.fileName) || 'apex-script-audio').replace(/[^a-zA-Z0-9-_]/g, '-');
    if (ffmpegAvailable()) {
      const save = await dialog.showSaveDialog(win, { defaultPath: baseName + '.mp3', filters: [{ name: 'MP3 audio', extensions: ['mp3'] }] });
      if (save.canceled || !save.filePath) return { ok: false, canceled: true };
      const r = await runFfmpeg(['-y', '-i', inputPath, '-filter:a', 'atempo=0.95,loudnorm=I=-16:TP=-1.5:LRA=11', '-b:a', '128k', save.filePath]);
      if (!r.ok) return { ok: false, error: 'ffmpeg fail: ' + r.error };
      return { ok: true, filePath: save.filePath, format: 'mp3', speed: 0.95, loudnorm: true, durationSec: Math.round(durationSec / 0.95) || 0 };
    }
    // ffmpeg nahi hai: combined file hi save karo — MP3 input ho to .mp3, WAV ho to .wav.
    // MP3 ka daava mat karo: speed 0.95 / loudnorm bina ffmpeg ke nahi lagte.
    const isMp3Input = String(inputPath).toLowerCase().endsWith('.mp3');
    const save = await dialog.showSaveDialog(win, { defaultPath: baseName + (isMp3Input ? '.mp3' : '.wav'), filters: [{ name: isMp3Input ? 'MP3 audio' : 'WAV audio', extensions: [isMp3Input ? 'mp3' : 'wav'] }] });
    if (save.canceled || !save.filePath) return { ok: false, canceled: true };
    fs.copyFileSync(inputPath, save.filePath);
    if (isMp3Input) return { ok: true, filePath: save.filePath, format: 'mp3', speed: 1, loudnorm: false, durationSec: Math.round(durationSec) || 0, note: 'ffmpeg was not found on this PC — MP3 saved without speed 0.95 / loudnorm. For speed + loudnorm, install ffmpeg and Generate again.' };
    return { ok: true, filePath: save.filePath, format: 'wav', speed: 1, loudnorm: false, durationSec: Math.round(durationSec) || 0, note: 'ffmpeg was not found on this PC — so no MP3 was made, a WAV was saved (speed 0.95 / loudnorm not applied). For MP3, install ffmpeg and Generate again.' };
  } catch (err) {
    return { ok: false, error: 'TTS save error: ' + (err && err.message ? err.message : err) };
  }
});

// ---- GROQ 429 RESILIENCE (FIX 2026-11-27, user order 23:22 PST: "future me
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
// ---- Transcribe one audio chunk (file path + key) via Node fetch + FormData, NO CORS ----
// Renderer 1 ghante ki audio ko pehle hi 3-min WAV chunks me todta hai (chunking
// HTML me hai); har chunk yahan aata hai. Bada chunk (>25 MB) aaye to yahan
// bhi reject kar do, taaki 413 na aaye.
ipcMain.handle('groq-transcribe', async (_e, args) => {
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
});


// ---- Transcribe from renderer blob (ArrayBuffer) — renderer fetch override ke liye ----
// Renderer Chromium hai, uska direct fetch bhi CORS-block hota hai, isliye shim
// Groq POST ko yahan bhejta hai: buffer -> temp WAV -> Node fetch (NO CORS).
ipcMain.handle('groq-transcribe-blob', async (_e, args) => {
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
});

ipcMain.handle('dialog-save-video', async (_e, defaultName) => {
  const r = await dialog.showSaveDialog(mainWindow, { defaultPath: defaultName || 'apex-video.mp4' });
  return r.canceled ? null : r.filePath;
});
// ---- Export dialog: folder chuno + rendered video us folder me save karo ----
ipcMain.handle('dialog-pick-folder', async () => {
  const r = await dialog.showOpenDialog(mainWindow, { properties: ['openDirectory', 'createDirectory'] });
  if (r.canceled || !r.filePaths.length) return { ok: false };
  return { ok: true, path: r.filePaths[0] };
});
ipcMain.handle('save-video-file', async (_e, args) => {
  try {
    const fp = String((args && args.filePath) || '');
    if (!fp) return { ok: false, error: 'filePath not found' };
    fs.mkdirSync(path.dirname(fp), { recursive: true });
    fs.writeFileSync(fp, Buffer.from(String(args.dataBase64 || ''), 'base64'));
    return { ok: true, filePath: fp };
  } catch (e) { return { ok: false, error: String(e && e.message ? e.message : e) }; }
});

// ---- Social Media Downloader (FREE: yt-dlp) ----
// yt-dlp free + open source hai. Windows par yt-dlp.exe, Linux/Mac par yt-dlp binary.
// Pehli baar "yt-dlp Setup" dabane par GitHub releases se free download hota hai aur
// app ke userData folder me save hota hai — koi paid service nahi.
const { execFile } = require('child_process');
function ytdlpFileName() { return process.platform === 'win32' ? 'yt-dlp.exe' : 'yt-dlp'; }
function ytdlpAssetUrl() {
  return process.platform === 'win32'
    ? 'https://github.com/yt-dlp/yt-dlp/releases/latest/download/yt-dlp.exe'
    : 'https://github.com/yt-dlp/yt-dlp/releases/latest/download/yt-dlp';
}
function ytdlpLocalPath() { return path.join(app.getPath('userData'), ytdlpFileName()); }
function ytdlpVersion(bin) {
  return new Promise((resolve) => {
    try { execFile(bin, ['--version'], { timeout: 15000 }, (err, out) => resolve(!err && String(out || '').trim() ? String(out).trim() : null)); }
    catch (e) { resolve(null); }
  });
}
async function findYtdlp() {
  const local = ytdlpLocalPath();
  if (fs.existsSync(local)) { const v = await ytdlpVersion(local); if (v) return { ok: true, path: local, version: v, ffmpeg: ffmpegAvailable() }; }
  const v2 = await ytdlpVersion(process.platform === 'win32' ? 'yt-dlp.exe' : 'yt-dlp');
  if (v2) return { ok: true, path: process.platform === 'win32' ? 'yt-dlp.exe' : 'yt-dlp', version: v2, system: true, ffmpeg: ffmpegAvailable() };
  return { ok: false, ffmpeg: ffmpegAvailable() };
}
// ---- Verify a downloaded file is REALLY video (not audio-only) ----
// ffprobe se streams check karo: video stream + width/height + duration + audio.
// ffprobe na ho to sirf extension se guess karo (probeUnknown=true).
function probeMedia(filePath) {
  return new Promise((resolve) => {
    try {
      execFile(ffprobeBin(), ['-v', 'error', '-show_entries', 'stream=codec_type,width,height', '-show_entries', 'format=duration', '-of', 'json', filePath], { timeout: 20000 }, (err, out) => {
        if (err) return resolve({ unknown: true, video: false, audio: false, width: 0, height: 0, durationSec: 0 });
        let j = null; try { j = JSON.parse(String(out || '{}')); } catch (e) { j = null; }
        if (!j) return resolve({ unknown: true, video: false, audio: false, width: 0, height: 0, durationSec: 0 });
        const streams = j.streams || [];
        const v = streams.find((s) => s.codec_type === 'video');
        const a = streams.find((s) => s.codec_type === 'audio');
        resolve({ unknown: false, video: !!v, audio: !!a, width: v ? (v.width || 0) : 0, height: v ? (v.height || 0) : 0, durationSec: Math.round(parseFloat((j.format && j.format.duration) || '0') || 0) });
      });
    } catch (e) { resolve({ unknown: true, video: false, audio: false, width: 0, height: 0, durationSec: 0 }); }
  });
}
ipcMain.handle('dl-check', async () => findYtdlp());
ipcMain.handle('dl-fetch-ytdlp', async () => {
  try {
    const url = ytdlpAssetUrl();
    const res = await fetch(url, { redirect: 'follow' });
    if (!res.ok) return { ok: false, error: 'yt-dlp download failed — HTTP ' + res.status + ' (check the internet)' };
    const buf = Buffer.from(await res.arrayBuffer());
    const dest = ytdlpLocalPath();
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.writeFileSync(dest, buf);
    if (process.platform !== 'win32') { try { fs.chmodSync(dest, 0o755); } catch (e) {} }
    const v = await ytdlpVersion(dest);
    if (!v) return { ok: false, error: 'yt-dlp downloaded but did not run — try again' };
    return { ok: true, path: dest, version: v };
  } catch (e) { return { ok: false, error: 'yt-dlp download fail: ' + (e && e.message ? e.message : e) }; }
});
ipcMain.handle('dl-start', async (event, args) => {
  const url = String((args && args.url) || '').trim();
  const quality = (args && args.quality) || '1080';
  if (!/^https?:\/\//.test(url)) return { ok: false, error: 'Paste a correct video link (https://...)' };
  const found = await findYtdlp();
  if (!found.ok) return { ok: false, error: 'First press yt-dlp Setup to install the free downloader (once)' };
  const outDir = path.join(app.getPath('downloads') || os.homedir(), 'APEX-Downloads');
  fs.mkdirSync(outDir, { recursive: true });
  const before = Date.now();
  const ff = ffmpegAvailable();
  // VIDEO modes need ffmpeg to merge separate video+audio streams (YouTube 1080p/4K
  // has NO single combined file). Without ffmpeg yt-dlp would silently fall back
  // to audio-only — so BLOCK the download upfront with a clear message instead.
  if (quality !== 'mp3' && !ff) return { ok: false, error: 'ffmpeg not found on this PC — video cannot be merged, only audio would download. Press the YELLOW button "⬇ Install ffmpeg (One Click)" next to the ffmpeg warning — it auto-installs ffmpeg, then download again (no restart needed).' };
  if (quality === 'mp3' && !ff) return { ok: false, error: 'ffmpeg not found on this PC — MP3 conversion needs ffmpeg. Press the YELLOW button "⬇ Install ffmpeg (One Click)" next to the ffmpeg warning — it auto-installs ffmpeg, then download again (no restart needed).' };
  // VIDEO = guaranteed video: best video stream + best audio stream, merged to MP4.
  // 'ba' alone is NEVER used for video modes. --merge-output-format + --remux-video
  // force a real .mp4 container, never an audio-only file.
  let fmt;
  if (quality === 'mp3') fmt = 'ba/b';
  else if (quality === '4k') fmt = 'bv[height<=2160][ext=mp4]+ba[ext=m4a]/bv[height<=2160]+ba/b[height<=2160]/b';
  else fmt = 'bv[height<=1080][ext=mp4]+ba[ext=m4a]/bv[height<=1080]+ba/b[height<=1080]/b'; // final /b: direct single-file links (generic extractor) have no height metadata — without it yt-dlp errors "format not available". probeMedia still rejects audio-only.
  const argv = ['--no-playlist', '-f', fmt, '-o', path.join(outDir, '%(title)s.%(ext)s')];
  // Bundled ffmpeg (userData/bin) ho to yt-dlp ko uska folder bata do — PATH ki zaroorat nahi.
  try { if (fs.existsSync(ffmpegLocalPath())) argv.push('--ffmpeg-location', ffmpegBinDir()); } catch (e) {}
  if (quality !== 'mp3') argv.push('--merge-output-format', 'mp4', '--remux-video', 'mp4');
  if (quality === 'mp3') argv.push('-x', '--audio-format', 'mp3');
  argv.push(url);
  const win = mainWindow;
  const done = await new Promise((resolve) => {
    let proc;
    try { proc = spawn(found.path, argv, { windowsHide: true }); } catch (e) { return resolve({ ok: false, error: String(e && e.message ? e.message : e) }); }
    let out = '';
    const send = (pct) => { try { if (win && !win.isDestroyed()) win.webContents.send('dl-progress', { pct }); } catch (e) {} };
    proc.stdout.on('data', (d) => { const t = String(d); out += t; const m = t.match(/\[download\]\s+(\d+(?:\.\d+)?)%/); if (m) send(parseFloat(m[1])); });
    proc.stderr.on('data', (d) => { out += String(d); });
    proc.on('error', (e) => resolve({ ok: false, error: 'yt-dlp run fail: ' + (e && e.message ? e.message : e) }));
    proc.on('close', async (code) => {
      if (code !== 0) {
        let msg = 'Download fail (yt-dlp exit ' + code + ')';
        if (/Unsupported URL/i.test(out)) msg = 'This link is not supported — paste a YouTube / Facebook / TikTok / Instagram video link';
        else if (/Sign in to confirm|not a bot/i.test(out)) msg = 'YouTube blocked this download (bot check) — YouTube thinks this request is from a bot. Try again after a while on your own PC, or try a different video.';
        else if (/Private video|login required/i.test(out)) msg = 'This video is private/needs login — use a public video link';
        else if (/HTTP Error 403|ERROR:.*403/.test(out)) msg = 'The site blocked it (403) — try again after a while';
        else if (/429|Too Many Requests/i.test(out)) msg = 'YouTube limited the requests (429) — try again after a while';
        else if (/video is unavailable|Video unavailable/i.test(out)) msg = 'This video is not available — check the link (it may be private / deleted)';
        return resolve({ ok: false, error: msg });
      }
      // newest file in outDir after start — video modes: video extensions ONLY
      // (never pick a stray .mp3/.m4a and call it a video); mp3 mode: audio only.
      const wantRe = quality === 'mp3' ? /\.(mp3|m4a)$/i : /\.(mp4|webm|mkv|mov)$/i;
      let best = null;
      try {
        fs.readdirSync(outDir).forEach((f) => {
          const fp = path.join(outDir, f);
          try { const st = fs.statSync(fp); if (st.mtimeMs >= before - 2000 && wantRe.test(f)) { if (!best || st.mtimeMs > best.mtimeMs) best = { filePath: fp, mtimeMs: st.mtimeMs }; } } catch (e) {}
        });
      } catch (e) {}
      if (!best) return resolve({ ok: false, error: 'Downloaded but the file was not found — check the Downloads/APEX-Downloads folder' });
      // VERIFY the file is really video before reporting success.
      const probe = await probeMedia(best.filePath);
      const ext = (best.filePath.split('.').pop() || '').toLowerCase();
      if (quality === 'mp3') return resolve({ ok: true, filePath: best.filePath, isVideo: false, ext: ext, width: 0, height: 0, durationSec: probe.durationSec || 0, hasAudio: true });
      if (!probe.unknown && !probe.video) return resolve({ ok: false, error: 'Download FAILED — the saved file is AUDIO-ONLY, no video stream was found (' + best.filePath.split(/[\\/]/).pop() + '). Try 1080p again, or check the link.', filePath: best.filePath, isVideo: false, ext: ext });
      if (probe.unknown && !/^(mp4|webm|mkv|mov)$/.test(ext)) return resolve({ ok: false, error: 'Download FAILED — the saved file is not a video file (' + ext + ').', filePath: best.filePath, isVideo: false, ext: ext });
      resolve({ ok: true, filePath: best.filePath, isVideo: true, ext: ext, width: probe.width || 0, height: probe.height || 0, durationSec: probe.durationSec || 0, hasAudio: probe.audio });
    });
  });
  return done;
});
// ---- SRT + Script Downloaders (yt-dlp subtitles, NO fake files) ----
// runYtdlp: spawn yt-dlp, collect all output, resolve {code, out}.
function runYtdlp(bin, argv) {
  return new Promise((resolve) => {
    let proc, out = '';
    try { proc = spawn(bin, argv, { windowsHide: true }); } catch (e) { return resolve({ code: -1, out: String(e && e.message ? e.message : e) }); }
    proc.stdout.on('data', (d) => { out += String(d); });
    proc.stderr.on('data', (d) => { out += String(d); });
    proc.on('error', (e) => resolve({ code: -1, out: 'yt-dlp run fail: ' + (e && e.message ? e.message : e) }));
    proc.on('close', (code) => resolve({ code: code, out: out }));
  });
}
function newFilesAfter(outDir, before, re) {
  const list = [];
  try {
    fs.readdirSync(outDir).forEach((f) => {
      const fp = path.join(outDir, f);
      try { const st = fs.statSync(fp); if (st.mtimeMs >= before - 2000 && re.test(f)) list.push({ filePath: fp, name: f, mtimeMs: st.mtimeMs, size: st.size }); } catch (e) {}
    });
  } catch (e) {}
  return list.sort((a, b) => a.mtimeMs - b.mtimeMs);
}
// SRT/VTT parsing — cue text saaf karo (tags, [music], HTML entities hatakar).
function cleanCueText(t) {
  return String(t || '').replace(/<[^>]*>/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/\s+/g, ' ').trim();
}
function parseSrtText(text) {
  const cues = [];
  const blocks = String(text || '').replace(/\r\n/g, '\n').replace(/\r/g, '\n').split(/\n\s*\n/);
  for (const b of blocks) {
    const lines = b.split('\n').map((x) => x.trim()).filter((x) => x !== '');
    if (!lines.length) continue;
    let i = 0;
    if (/^\d+$/.test(lines[0])) i = 1; // cue number
    if (i >= lines.length || !/-->/.test(lines[i])) continue;
    const txt = cleanCueText(lines.slice(i + 1).join(' '));
    if (txt) cues.push({ text: txt });
  }
  return cues;
}
function vttToSrt(text) {
  const raw = String(text || '').replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  const lines = raw.split('\n');
  const cues = [];
  let cur = null;
  const flush = () => { if (cur && cur.text.trim()) cues.push(cur); cur = null; };
  for (const line of lines) {
    const t = line.trim();
    if (t === '' || t === 'WEBVTT' || /^NOTE/.test(t) || /^STYLE/.test(t) || /^REGION/.test(t)) { if (t === '') flush(); continue; }
    // WebVTT timestamps are MM:SS.mmm (short) or HH:MM:SS.mmm — both accepted, normalised to SRT HH:MM:SS,mmm.
    const m = t.match(/^((?:\d{2}:)?\d{2}:\d{2}\.\d{3})\s*-->\s*((?:\d{2}:)?\d{2}:\d{2}\.\d{3})/);
    if (m) { flush(); const norm = (x) => { const p = x.split(':'); return (p.length === 3 ? p[0] + ':' + p[1] + ':' + p[2] : '00:' + p[0] + ':' + p[1]).replace('.', ','); }; cur = { start: norm(m[1]), end: norm(m[2]), text: '' }; continue; }
    if (/^\d+$/.test(t)) continue; // VTT cue id
    if (cur) cur.text += (cur.text ? ' ' : '') + t;
  }
  flush();
  return cues.map((c, i) => (i + 1) + '\n' + c.start + ' --> ' + c.end + '\n' + cleanCueText(c.text)).join('\n\n') + (cues.length ? '\n' : '');
}
// Cues -> sentence-wise lines: sentence tabhi tootti hai jab . ! ? aaye (poora sentence ek line).
function cuesToSentences(cues) {
  const joined = cues.map((c) => c.text).join(' ').replace(/\s+/g, ' ').trim();
  if (!joined) return [];
  const parts = joined.match(/[^.!?]+[.!?]+["'”)]*\s*|[^.!?]+$/g) || [];
  const out = parts.map((s) => s.trim()).filter((s) => s.length > 1);
  return out.length ? out : [joined];
}
// yt-dlp ki asli wajah nikalo: aakhri "ERROR: ..." line dikhao, vague "exit 1" nahi.
// Returns { error, code } — code 'NO_CAPTIONS' jab video me subtitles hi nahi hain.
function classifyYtdlpError(out, code) {
  const txt = String(out || '');
  const errs = txt.match(/^ERROR:.*$/gim) || [];
  const lastErr = errs.length ? errs[errs.length - 1].replace(/^ERROR:\s*/i, '').trim() : '';
  const low = txt.toLowerCase();
  if (/sign in to confirm|not a bot/i.test(txt)) return { error: 'YouTube blocked this download (bot check) — YouTube thinks this request is from a bot. Try again after a while on your own PC, or try a different video.' };
  if (/private video|login required/i.test(txt)) return { error: 'This video is private/needs login — use a public video link' };
  if (/unsupported url/i.test(txt)) return { error: 'This link is not supported — paste a YouTube / Facebook / TikTok / Instagram video link' };
  if (/video is unavailable|video unavailable/i.test(txt)) return { error: 'This video is not available — check the link (it may be private / deleted)' };
  if (/http error 403|\b403\b/.test(txt)) return { error: 'The site blocked it (403) — try again after a while' };
  if (/429|too many requests/i.test(txt)) return { error: 'YouTube limited the requests (429) — try again after a while' };
  // yt-dlp khud kehta hai subtitles nahi hain -> ye fail NAHI, NO_CAPTIONS hai (Groq fallback dikhega).
  if (/no subtitles|has no subtitles|there are no subtitles|no subtitle/i.test(txt)) return { code: 'NO_CAPTIONS', error: NO_CAPTIONS };
  if (lastErr) return { error: 'Subtitles download fail — ' + lastErr + ' (yt-dlp exit ' + code + ')' };
  return { error: 'Subtitles download fail (yt-dlp exit ' + code + ')' };
}
// --list-subs se pehle check karo: video me en/es subtitles hain ya nahi.
// Returns { checked, hasEnEs, hasAny, error } — checked=false jab list-subs
// samajh na aaye (tab download try karte hain, galat NO_CAPTIONS nahi dete).
async function listSubsCheck(bin, url) {
  const r = await runYtdlp(bin, ['--no-playlist', '--list-subs', '--skip-download', url]);
  if (r.code !== 0) return { checked: false, hasEnEs: false, hasAny: false, error: classifyYtdlpError(r.out, r.code) };
  const out = String(r.out || '');
  if (/has no subtitles/i.test(out)) return { checked: true, hasEnEs: false, hasAny: false };
  // "Available subtitles for ..." / "Available automatic captions for ..." sections
  // me language codes hote hain (en, es, en-US ...). en/es dhoondo.
  const sections = out.split(/Available (?:automatic )?(?:subtitles|captions) for/i).slice(1);
  let hasEnEs = false, hasAny = false;
  for (const sec of sections) {
    const lines = sec.split(/\r?\n/);
    for (const ln of lines) {
      const m = ln.match(/^\s*([a-z]{2,3}(?:-[A-Z]{2})?)\b/);
      if (m) { hasAny = true; if (/^(en|es)/i.test(m[1])) hasEnEs = true; }
    }
  }
  if (!sections.length) return { checked: false, hasEnEs: false, hasAny: false };
  return { checked: true, hasEnEs: hasEnEs, hasAny: hasAny };
}
const NO_CAPTIONS = 'Is video me captions nahi hain — na manual subtitles hain na auto-captions. Groq Transcribe se audio se script banao (neeche button).';
async function downloadSubs(found, url, langSel, outDir, before) {
  const langs = langSel === 'en' ? 'en' : langSel === 'es' ? 'es' : 'en,es';
  // STEP 1 — --list-subs: video me en/es captions hain ya nahi, pehle pata karo.
  // Nahi hain to download try karke "exit 1 fail" nahi dikhate — seedha NO_CAPTIONS
  // (Groq Transcribe button dikhega). List-subs samajh na aaye to download try karo.
  const chk = await listSubsCheck(found.path, url);
  if (chk.checked && !chk.hasEnEs) return { ok: false, code: 'NO_CAPTIONS', error: NO_CAPTIONS };
  if (chk.error && chk.error.code === 'NO_CAPTIONS') return { ok: false, code: 'NO_CAPTIONS', error: NO_CAPTIONS };
  // STEP 2 — subtitles download: manual + auto, en/es, srt format.
  const argv = ['--no-playlist', '--write-subs', '--write-auto-subs', '--sub-langs', langs, '--sub-format', 'srt', '--skip-download', '-o', path.join(outDir, '%(title)s.%(ext)s')];
  if (ffmpegAvailable()) argv.push('--convert-subs', 'srt'); // vtt/ttml -> srt (ffmpeg chahiye)
  argv.push(url);
  const r = await runYtdlp(found.path, argv);
  if (r.code !== 0) {
    const c = classifyYtdlpError(r.out, r.code);
    if (c.code === 'NO_CAPTIONS') return { ok: false, code: 'NO_CAPTIONS', error: NO_CAPTIONS };
    return { ok: false, error: c.error };
  }
  // New .srt files; .vtt ko JS se .srt me convert karo (ffmpeg na ho tab bhi).
  const files = [];
  for (const f of newFilesAfter(outDir, before, /\.(srt|vtt)$/i)) {
    try {
      const raw = fs.readFileSync(f.filePath, 'utf8');
      let srtPath = f.filePath, srtText = raw;
      if (/\.vtt$/i.test(f.filePath)) {
        srtText = vttToSrt(raw);
        srtPath = f.filePath.replace(/\.vtt$/i, '.srt');
        fs.writeFileSync(srtPath, srtText, 'utf8');
        try { fs.unlinkSync(f.filePath); } catch (e) {}
      }
      const cues = parseSrtText(srtText);
      const lang = (/\.([a-z]{2,3})(?:\.[^.]+)?\.(?:srt)$/i.exec(f.name) || [])[1] || '';
      if (cues.length && cues.some((c) => c.text.length > 0)) files.push({ filePath: srtPath, name: srtPath.split(/[\\/]/).pop(), lang: lang, lines: cues.length, cues: cues });
    } catch (e) {}
  }
  if (!files.length) return { ok: false, code: 'NO_CAPTIONS', error: NO_CAPTIONS };
  return { ok: true, files: files };
}
ipcMain.handle('dl-subs', async (_e, args) => {
  const url = String((args && args.url) || '').trim();
  const langSel = String((args && args.lang) || 'both');
  if (!/^https?:\/\//.test(url)) return { ok: false, error: 'Paste a correct video link (https://...)' };
  const found = await findYtdlp();
  if (!found.ok) return { ok: false, error: 'First press yt-dlp Setup to install the free downloader (once)' };
  const outDir = path.join(app.getPath('downloads') || os.homedir(), 'APEX-Downloads');
  fs.mkdirSync(outDir, { recursive: true });
  const before = Date.now();
  const r = await downloadSubs(found, url, langSel, outDir, before);
  if (!r.ok) return r;
  return { ok: true, files: r.files.map((f) => ({ filePath: f.filePath, name: f.name, lang: f.lang, lines: f.lines })) };
});
ipcMain.handle('dl-script', async (_e, args) => {
  const url = String((args && args.url) || '').trim();
  const langSel = String((args && args.lang) || 'both');
  if (!/^https?:\/\//.test(url)) return { ok: false, error: 'Paste a correct video link (https://...)' };
  const found = await findYtdlp();
  if (!found.ok) return { ok: false, error: 'First press yt-dlp Setup to install the free downloader (once)' };
  const outDir = path.join(app.getPath('downloads') || os.homedir(), 'APEX-Downloads');
  fs.mkdirSync(outDir, { recursive: true });
  const before = Date.now();
  const r = await downloadSubs(found, url, langSel, outDir, before);
  if (!r.ok) return r;
  // Prefer English captions, else Spanish, else first file.
  const pick = r.files.find((f) => /^en/i.test(f.lang || '')) || r.files.find((f) => /^es/i.test(f.lang || '')) || r.files[0];
  const sentences = cuesToSentences(pick.cues);
  if (!sentences.length) return { ok: false, code: 'NO_CAPTIONS', error: NO_CAPTIONS };
  const base = pick.name.replace(/\.[a-z]{2,3}\.srt$/i, '').replace(/\.srt$/i, '').replace(/[^a-zA-Z0-9-_ ]/g, '').trim().replace(/\s+/g, '-') || 'script';
  const txtPath = path.join(outDir, base + '.txt');
  fs.writeFileSync(txtPath, sentences.join('\n'), 'utf8');
  const words = sentences.join(' ').split(/\s+/).filter(Boolean).length;
  return { ok: true, filePath: txtPath, name: base + '.txt', sentences: sentences.length, words: words, lang: pick.lang || '', source: 'captions' };
});
// Groq fallback: captions na hon to audio download karke Groq Whisper se transcript banao.
// Sirf <=25 MB audio (Groq per-file limit); usse bada ho to Step 1+2 (chunked) use karne ko kaho.
ipcMain.handle('dl-groq-script', async (_e, args) => {
  const url = String((args && args.url) || '').trim();
  const language = String((args && args.language) || '');
  if (!/^https?:\/\//.test(url)) return { ok: false, error: 'Paste a correct video link (https://...)' };
  const keys = groqKeysFrom(args);
  if (!keys.length) return { ok: false, error: 'Groq key nahi hai — Settings me Groq key save karo, phir dobara try karo.' };
  const found = await findYtdlp();
  if (!found.ok) return { ok: false, error: 'First press yt-dlp Setup to install the free downloader (once)' };
  const outDir = path.join(app.getPath('downloads') || os.homedir(), 'APEX-Downloads');
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'apex-dl-audio-'));
  fs.mkdirSync(outDir, { recursive: true });
  const before = Date.now();
  const dl = await runYtdlp(found.path, ['--no-playlist', '-f', 'ba', '-o', path.join(tmpDir, '%(title)s.%(ext)s'), url]);
  if (dl.code !== 0) {
    const c = classifyYtdlpError(dl.out, dl.code);
    // classify ka "Subtitles download fail" text yahan audio ke liye theek nahi —
    // aakhri ERROR line ko audio context me dikhao.
    const errs = String(dl.out || '').match(/^ERROR:.*$/gim) || [];
    const lastErr = errs.length ? errs[errs.length - 1].replace(/^ERROR:\s*/i, '').trim() : '';
    if (/bot check/i.test(c.error)) return { ok: false, error: c.error };
    if (lastErr) return { ok: false, error: 'Audio download fail — ' + lastErr + ' (yt-dlp exit ' + dl.code + ')' };
    return { ok: false, error: c.error.replace('Subtitles download fail', 'Audio download fail') };
  }
  const audios = newFilesAfter(tmpDir, before, /\.(m4a|webm|mp3|opus|ogg)$/i);
  if (!audios.length) return { ok: false, error: 'Audio download hua par file nahi mili.' };
  const audio = audios[0];
  if (audio.size > 25 * 1024 * 1024) return { ok: false, error: 'Audio 25 MB se bada hai (' + Math.round(audio.size / 1048576) + ' MB) — Groq ek baar me nahi lega. Step 1 me audio upload karke Step 2 Transcribe use karo (wo 3-min chunks me karta hai).' };
  // Groq Key 2: 429 aane par dusri key se retry (form har attempt par dobara banta hai).
  let json = null;
  try {
    let done = false;
    for (let ki = 0; ki < keys.length && !done; ki++) {
      const key = keys[ki];
      const form = new FormData();
      form.append('file', new Blob([fs.readFileSync(audio.filePath)], { type: 'audio/mp4' }), audio.name);
      form.append('model', 'whisper-large-v3-turbo');
      form.append('response_format', 'verbose_json');
      form.append('timestamp_granularities[]', 'word');
      if (language) form.append('language', language);
      const res = await fetch(GROQ_URL, { method: 'POST', headers: { Authorization: 'Bearer ' + key }, body: form });
      json = await res.json().catch(() => null);
      if (!res.ok) {
        if (res.status === 429 && ki + 1 < keys.length) { await sleepMs(5000); continue; }
        if (res.status === 429) return { ok: false, error: 'Groq limit (429) on all Groq keys — thodi der baad try karo' };
        if (res.status === 401) return { ok: false, error: 'Groq key galat hai (401) — Settings me key check karo' };
        return { ok: false, error: 'Groq error ' + res.status + ': ' + JSON.stringify(json || {}).slice(0, 200) };
      }
      done = true;
    }
    if (!done) return { ok: false, error: 'Groq limit (429) on all Groq keys — thodi der baad try karo' };
    const wordsArr = (json && json.words) || [];
    let sentences = [];
    if (wordsArr.length) {
      let cur = '';
      for (const w of wordsArr) {
        cur += (cur ? ' ' : '') + (w.word || '');
        if (/[.!?]$/.test((w.word || '').trim())) { sentences.push(cur.trim()); cur = ''; }
      }
      if (cur.trim()) sentences.push(cur.trim());
    } else if (json && json.text) {
      sentences = String(json.text).split(/(?<=[.!?])\s+/).map((s) => s.trim()).filter(Boolean);
    }
    if (!sentences.length) return { ok: false, error: 'Groq se transcript khali aaya.' };
    const base = audio.name.replace(/\.[^.]+$/, '').replace(/[^a-zA-Z0-9-_ ]/g, '').trim().replace(/\s+/g, '-') || 'script';
    const txtPath = path.join(outDir, base + '.txt');
    fs.writeFileSync(txtPath, sentences.join('\n'), 'utf8');
    return { ok: true, filePath: txtPath, name: base + '.txt', sentences: sentences.length, words: wordsArr.length || sentences.join(' ').split(/\s+/).length, lang: (json && json.language) || '', source: 'groq' };
  } catch (err) {
    return { ok: false, error: 'Groq transcribe error: ' + (err && err.message ? err.message : err) };
  }
});
// ---- Thumbnail Downloader (R36 2026-11-28, Round 36 v1.0.7) ----
// Owner: Mr Upload Agent (media intake — downloads). Main process only, so no
// CORS: YouTube -> i.ytimg.com maxresdefault.jpg (GET-checked, fallback
// hqdefault.jpg); Facebook / Instagram / TikTok -> fetch the page HTML and read
// og:image (twitter:image second). Login-wall redirect (final URL /login/) ->
// no thumbnail, never a platform logo. Saves to Downloads / APEX-Downloads —
// the same folder the Social Media Downloader uses. NEVER a fake/placeholder
// image: if no thumbnail is exposed, returns { ok:false, error:'No thumbnail
// found for this link.' } and writes NO file.
function thumbDlExtractYouTubeId(url){
  var u=String(url||'').trim();
  if(!/(?:youtube\.com|youtu\.be)/i.test(u)) return null;
  var m=u.match(/(?:youtube\.com\/(?:watch\?[^#]*?v=|shorts\/|embed\/|live\/|v\/)|youtu\.be\/)([A-Za-z0-9_-]{11})(?:[?&#\/]|$)/);
  if(m) return m[1];
  var m2=u.match(/[?&]v=([A-Za-z0-9_-]{11})(?:[&#]|$)/);
  return m2?m2[1]:null;
}
function thumbDlYouTubeUrls(id){
  return { maxres:'https://i.ytimg.com/vi/'+id+'/maxresdefault.jpg', hq:'https://i.ytimg.com/vi/'+id+'/hqdefault.jpg' };
}
function thumbDlChooseYouTubeUrl(id,maxresAvailable){
  var urls=thumbDlYouTubeUrls(id);
  return maxresAvailable?{url:urls.maxres,quality:'maxres (1280x720)'}:{url:urls.hq,quality:'hq (480x360)'};
}
function thumbDlExtractOgImage(html){
  var h=String(html||'');
  var re1=/<meta[^>]*\bproperty=["']og:image["'][^>]*\bcontent=["']([^"']+)["']/i;
  var re2=/<meta[^>]*\bcontent=["']([^"']+)["'][^>]*\bproperty=["']og:image["']/i;
  var m=h.match(re1)||h.match(re2);
  if(m&&m[1]) return { url:m[1].replace(/&amp;/g,'&').trim(), source:'og:image' };
  var t1=/<meta[^>]*\b(?:name|property)=["']twitter:image["'][^>]*\bcontent=["']([^"']+)["']/i;
  var t2=/<meta[^>]*\bcontent=["']([^"']+)["'][^>]*\b(?:name|property)=["']twitter:image["']/i;
  var t=h.match(t1)||h.match(t2);
  if(t&&t[1]) return { url:t[1].replace(/&amp;/g,'&').trim(), source:'twitter:image' };
  return null;
}
function thumbDlSafeName(s){
  return String(s||'').replace(/[^a-zA-Z0-9-_.]/g,'').replace(/\.+/g,'.').replace(/^\.+|\.+$/g,'')||'thumbnail';
}
async function thumbDlFetchImage(imgUrl){
  var ctrl=new AbortController(); var to=setTimeout(function(){try{ctrl.abort();}catch(e){}},20000);
  try{
    var res=await fetch(imgUrl,{signal:ctrl.signal,headers:{'User-Agent':'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36'},redirect:'follow'});
    if(!res.ok) return null;
    var ct=String(res.headers.get('content-type')||'').toLowerCase();
    if(ct.indexOf('image/')!==0) return null;
    var buf=Buffer.from(await res.arrayBuffer());
    if(buf.length<1024) return null; // too small to be a real thumbnail — never save a stub
    var ext='jpg'; if(ct.indexOf('image/png')===0) ext='png'; else if(ct.indexOf('image/webp')===0) ext='webp'; else if(ct.indexOf('image/gif')===0) ext='gif';
    return {buf:buf,ext:ext};
  }catch(e){ return null; }
  finally{ clearTimeout(to); }
}
ipcMain.handle('thumb-dl-fetch', async (_e, args) => {
  var url=String((args&&args.url)||'').trim();
  if(!/^https?:\/\//.test(url)) return { ok:false, error:'Paste a correct video link (https://...)' };
  if(!/youtube\.com|youtu\.be|facebook\.com|fb\.watch|tiktok\.com|instagram\.com/i.test(url)) return { ok:false, error:'This link does not look like YouTube / Facebook / TikTok / Instagram' };
  var outDir=path.join(app.getPath('downloads')||os.homedir(),'APEX-Downloads');
  try{ fs.mkdirSync(outDir,{recursive:true}); }catch(e){}
  try{
    if(/youtube\.com|youtu\.be/i.test(url)){
      var ytId=thumbDlExtractYouTubeId(url);
      if(!ytId) return { ok:false, error:'No thumbnail found for this link.' };
      var urls=thumbDlYouTubeUrls(ytId);
      var maxresImg=await thumbDlFetchImage(urls.maxres);
      var picked=null;
      if(maxresImg) picked={img:maxresImg,chosen:thumbDlChooseYouTubeUrl(ytId,true)};
      else{ var hqImg=await thumbDlFetchImage(urls.hq); if(hqImg) picked={img:hqImg,chosen:thumbDlChooseYouTubeUrl(ytId,false)}; }
      if(!picked) return { ok:false, error:'No thumbnail found for this link.' };
      var name=ytId+'-thumbnail.'+picked.img.ext;
      var fp=path.join(outDir,name); fs.writeFileSync(fp,picked.img.buf);
      return { ok:true, filePath:fp, name:name, thumbUrl:picked.chosen.url, quality:picked.chosen.quality, source:'youtube' };
    }
    // Facebook / Instagram / TikTok: fetch the page, read og:image (twitter:image second).
    var ctrl=new AbortController(); var to=setTimeout(function(){try{ctrl.abort();}catch(e){}},20000);
    var html='';
    try{
      var res=await fetch(url,{signal:ctrl.signal,headers:{'User-Agent':'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36'},redirect:'follow'});
      var finalUrl=''; try{ finalUrl=String(res.url||''); }catch(e){}
      // Login wall (e.g. Facebook 302 -> /login/): the platform exposed no
      // thumbnail — never take the login page's image (a platform logo).
      if(/\/login\/?(\?|#|$)/i.test(finalUrl)) return { ok:false, error:'No thumbnail found for this link.' };
      if(!res.ok) return { ok:false, error:'Could not open this link — the page did not load. No thumbnail was saved.' };
      html=await res.text();
    }catch(e){ return { ok:false, error:'Could not open this link — the page did not load. No thumbnail was saved.' }; }
    finally{ clearTimeout(to); }
    var og=thumbDlExtractOgImage(html);
    if(!og) return { ok:false, error:'No thumbnail found for this link.' };
    var imgUrl=og.url; try{ imgUrl=new URL(og.url,url).toString(); }catch(e){}
    var img=await thumbDlFetchImage(imgUrl);
    if(!img) return { ok:false, error:'No thumbnail found for this link.' };
    var base='thumbnail'; try{ var pn=new URL(imgUrl).pathname.split('/').pop()||''; base=thumbDlSafeName(pn.replace(/\.[a-z0-9]+$/i,''))||'thumbnail'; }catch(e){}
    var host=''; try{ host=new URL(url).hostname.replace(/^www\./,'').split('.')[0]||''; }catch(e){}
    var fname=(host?host+'-':'')+base+'-thumbnail.'+img.ext;
    var fpath=path.join(outDir,fname); fs.writeFileSync(fpath,img.buf);
    return { ok:true, filePath:fpath, name:fname, thumbUrl:imgUrl, quality:'best quality exposed by the page ('+og.source+')', source:og.source };
  }catch(e){ return { ok:false, error:'Thumbnail download fail — '+(e&&e.message?e.message:e) }; }
});
// ---- Video Editor path: saved once in the app store, every "Open in Video Editor" click opens it directly ----
// CapCut ka koi official project-import API nahi hai — ek click CapCut app ko
// project folder ke saath launch karta hai (images + audio + captions.srt +
// timeline.txt folder me ready milte hain, CapCut me import karne hote hain).
const CAPCUT_KEY = 'capcutPath';
function capcutCandidates() {
  const cands = [];
  const push = (p) => { if (p) cands.push(p); };
  if (process.env.LOCALAPPDATA) {
    push(path.join(process.env.LOCALAPPDATA, 'CapCut', 'CapCut.exe'));
    push(path.join(process.env.LOCALAPPDATA, 'Programs', 'CapCut', 'CapCut.exe'));
  }
  if (process.env.PROGRAMFILES) push(path.join(process.env.PROGRAMFILES, 'CapCut', 'CapCut.exe'));
  if (process.env['PROGRAMFILES(X86)']) push(path.join(process.env['PROGRAMFILES(X86)'], 'CapCut', 'CapCut.exe'));
  push('C:\\Program Files\\CapCut\\CapCut.exe');
  push('C:\\Program Files (x86)\\CapCut\\CapCut.exe');
  push('C:\\CapCut\\CapCut.exe');
  // Start Menu shortcut (best-effort): .lnk binary me CapCut.exe ka drive path dhoondo
  try {
    const lnkPaths = [];
    if (process.env.APPDATA) lnkPaths.push(path.join(process.env.APPDATA, 'Microsoft', 'Windows', 'Start Menu', 'Programs', 'CapCut.lnk'));
    if (process.env.APPDATA) lnkPaths.push(path.join(process.env.APPDATA, 'Microsoft', 'Windows', 'Start Menu', 'Programs', 'CapCut', 'CapCut.lnk'));
    if (process.env.PROGRAMDATA) lnkPaths.push(path.join(process.env.PROGRAMDATA, 'Microsoft', 'Windows', 'Start Menu', 'Programs', 'CapCut.lnk'));
    for (const lp of lnkPaths) {
      if (!fs.existsSync(lp)) continue;
      const raw = fs.readFileSync(lp).toString('latin1');
      const m = raw.match(/[A-Za-z]:\\[^\x00-\x1F"]*?CapCut\.exe/i);
      if (m) push(m[0]);
    }
  } catch (e) { /* shortcut na mile to skip — common paths kaafi hain */ }
  return [...new Set(cands)];
}
// Registry / PATH se bhi dhoondo (CapCut kisi aur drive/folder me ho to bhi mile)
function findCapCutViaSystem() {
  return new Promise((resolve) => {
    if (process.platform !== 'win32') return resolve(null);
    let done = false;
    const finish = (v) => { if (!done) { done = true; resolve(v); } };
    try {
      execFile('cmd.exe', ['/c', 'where', 'CapCut.exe'], { timeout: 8000 }, (err, out) => {
        if (!err && out) { const first = String(out).split(/\r?\n/).map((x) => x.trim()).find((x) => /CapCut\.exe$/i.test(x) && fs.existsSync(x)); if (first) return finish(first); }
        try {
          execFile('reg', ['query', 'HKLM\SOFTWARE\Microsoft\Windows\CurrentVersion\Uninstall', '/s', '/f', 'CapCut', '/d'], { timeout: 10000 }, (err2, out2) => {
            if (!err2 && out2) { const m = String(out2).match(/DisplayIcon\s+REG_SZ\s+([^\r\n]*?CapCut\.exe)/i); if (m && fs.existsSync(m[1].trim())) return finish(m[1].trim()); }
            finish(null);
          });
        } catch (e) { finish(null); }
      });
    } catch (e) { finish(null); }
    setTimeout(() => finish(null), 12000);
  });
}
async function findCapCutExe() {
  const saved = String(store.get(CAPCUT_KEY, '') || '').trim();
  if (saved) { try { if (fs.existsSync(saved)) return { exe: saved, source: 'saved' }; } catch (e) {} store.delete(CAPCUT_KEY); }
  const found = capcutCandidates().find((c) => { try { return fs.existsSync(c); } catch (e) { return false; } });
  if (found) { store.set(CAPCUT_KEY, found); return { exe: found, source: 'detected' }; }
  const sys = await findCapCutViaSystem();
  if (sys) { store.set(CAPCUT_KEY, sys); return { exe: sys, source: 'system' }; }
  return { exe: null, source: null };
}
function getCapCutPath() {
  const saved = String(store.get(CAPCUT_KEY, '') || '').trim();
  if (saved) {
    try { if (fs.existsSync(saved)) return { exe: saved, source: 'saved' }; } catch (e) {}
    store.delete(CAPCUT_KEY); // purana path invalid (CapCut move/uninstall) — dobara detect karo
  }
  const found = capcutCandidates().find((c) => { try { return fs.existsSync(c); } catch (e) { return false; } });
  if (found) { store.set(CAPCUT_KEY, found); return { exe: found, source: 'detected' }; }
  return { exe: null, source: null };
}
// ---- Video Editor direct-open: honest limits ----
// CapCut has NO public API / deep link to open a specific draft — WAPCut Studio
// (autocut-studio) does it the same way this app now does, and it is the ONLY way
// that actually works (proven by capcut-cli / VectCutAPI docs, Oct 2026):
//   1) QUIT CapCut completely FIRST if it is running — CapCut only reads new
//      drafts at startup and rewrites root_meta_info.json on exit, so writing
//      while it runs gets clobbered / ignored. This was the old bug: the app
//      only focused the running window, so the new draft never appeared.
//   2) Write the draft folder into .../Projects/com.lveditor.draft/<uuid>/ with
//      draft_content.json AND draft_info.json (same content, both names —
//      Windows loads draft_content.json, modern CapCut also reads draft_info.json).
//      Media goes under draft/assets/image/ and draft/assets/audio/ (native layout).
//   3) REGISTER the draft in root_meta_info.json next to the draft folders
//      (all_draft_store[] + draft_ids) — CapCut ONLY lists registered drafts.
//      The old code never did this, which is why its draft never appeared.
//      Timestamps in that file are MICROSECONDS. Registry is backed up first.
//   4) Relaunch CapCut fresh — the registered draft sorts FIRST (tm_draft_modified
//      = now) at the top of Home > Projects, one click to open the timeline.
//   Schema note: modern CapCut (~181.x) expects new_version ~"181.0.0" plus 8 extra
//   top-level keys (draft_type, function_assistant_info, is_drop_frame_timecode,
//   lyrics_effects, mixed_track_mode_on, path, smart_ads_info,
//   uneven_animation_template_info). Those are CLONED from the newest native draft
//   on the same PC when one exists (exact build match); otherwise safe defaults.
//   Draft format is still reverse-engineered / undocumented — real-CapCut-on-Windows
//   verification is still needed; the folder + captions.srt + timeline.txt stay
//   as the manual fallback.
function capcutProcessName(exe){
  try { return path.basename(String(exe || 'CapCut.exe')); } catch (e) { return 'CapCut.exe'; }
}
function isCapCutRunning(exe){
  if (process.platform !== 'win32') return Promise.resolve(false);
  const name = capcutProcessName(exe);
  return new Promise((resolve) => {
    execFile('tasklist', ['/FI', 'IMAGENAME eq ' + name, '/FO', 'CSV', '/NH'], { timeout: 8000 }, (err, out) => {
      if (err) return resolve(false);
      const txt = String(out || '');
      resolve(txt.toLowerCase().indexOf(name.toLowerCase()) !== -1 && txt.indexOf('No tasks') === -1);
    });
  });
}
function focusCapCutWindow(exe){
  if (process.platform !== 'win32') return Promise.resolve({ ok: false, error: 'not-windows' });
  const name = capcutProcessName(exe).replace(/\.exe$/i, '');
  const ps = "$p = Get-Process -Name '" + name + "' -ErrorAction SilentlyContinue | Where-Object { $_.MainWindowHandle -ne 0 } | Select-Object -First 1; " +
    "if ($p) { $sig = '[DllImport(\'user32.dll\')] public static extern bool SetForegroundWindow(IntPtr hWnd); [DllImport(\'user32.dll\')] public static extern bool ShowWindow(IntPtr hWnd, int nCmdShow);'; " +
    "Add-Type -MemberDefinition $sig -Name Win32Focus -Namespace Win32FocusNs; " +
    "[Win32FocusNs.Win32Focus]::ShowWindow($p.MainWindowHandle, 9) | Out-Null; " +
    "if ([Win32FocusNs.Win32Focus]::SetForegroundWindow($p.MainWindowHandle)) { 'focused' } else { 'focus-failed' } } else { 'not-found' }";
  return new Promise((resolve) => {
    execFile('powershell.exe', ['-NoProfile', '-Command', ps], { timeout: 12000 }, (err, out) => {
      const txt = String(out || '').trim();
      if (!err && txt.indexOf('focused') === 0) return resolve({ ok: true });
      resolve({ ok: false, error: txt || (err && err.message ? err.message : 'focus failed') });
    });
  });
}

function launchCapCut(exe) {
  // Fresh launch only (used when the editor is NOT already running).
  // No folder/project argument is passed — CapCut ignores such arguments and
  // has no deep link for a draft. The draft is already in the drafts folder,
  // so a fresh launch opens the home screen with the new project at the top.
  return new Promise((resolve) => {
    let child;
    try { child = spawn(exe, [], { detached: true, stdio: 'ignore' }); } catch (e) { return resolve({ ok: false, error: String(e && e.message ? e.message : e) }); }
    let settled = false;
    child.on('error', (e) => { if (!settled) { settled = true; resolve({ ok: false, error: String(e && e.message ? e.message : e) }); } });
    setTimeout(() => { if (!settled) { settled = true; try { child.unref(); } catch (e) {} resolve({ ok: true }); } }, 1500);
  });
}
// ---- CapCut: quit first, then write + register (WAPCut method) ----
function closeCapCut(exe){
  // Graceful quit first (taskkill without /F), then force after 5s if needed.
  // Returns { wasRunning, closed } — waits until the process is gone (max ~15s).
  if (process.platform !== 'win32') return Promise.resolve({ wasRunning: false, closed: true });
  const name = capcutProcessName(exe);
  const { execFile } = require('child_process');
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  return isCapCutRunning(exe).then(async (running) => {
    if (!running) return { wasRunning: false, closed: true };
    const kill = (force) => new Promise((res) => {
      execFile('taskkill', force ? ['/IM', name, '/F'] : ['/IM', name], { timeout: 8000 }, () => res());
    });
    await kill(false);
    for (let i = 0; i < 10; i++) { await sleep(1000); if (!(await isCapCutRunning(exe))) return { wasRunning: true, closed: true }; }
    await kill(true);
    for (let i = 0; i < 5; i++) { await sleep(1000); if (!(await isCapCutRunning(exe))) return { wasRunning: true, closed: true }; }
    return { wasRunning: true, closed: false };
  });
}
function findNativeCapCutDraft(root){
  // Newest draft folder CapCut itself wrote (not an APEX one) — clone its modern
  // top-level keys so the generated draft matches this exact CapCut build.
  try {
    if (!root || !fs.existsSync(root)) return null;
    const dirs = fs.readdirSync(root).filter((d) => { try { return fs.statSync(path.join(root, d)).isDirectory(); } catch (e) { return false; } });
    let best = null, bestMtime = 0;
    for (const d of dirs) {
      const f = path.join(root, d, 'draft_content.json');
      if (!fs.existsSync(f)) continue;
      try {
        const mtime = fs.statSync(f).mtimeMs;
        if (mtime <= bestMtime) continue;
        const j = JSON.parse(fs.readFileSync(f, 'utf8'));
        // Skip drafts this app made (they carry our own marker in `source`).
        if (j && j.source === 'apex-ai-media') continue;
        best = j; bestMtime = mtime;
      } catch (e) { /* unreadable draft — skip */ }
    }
    return best;
  } catch (e) { return null; }
}
function cloneModernCapCutKeys(native, draftFolder){
  // The 8 modern keys + version fields, cloned from a native draft when available.
  const keys = ['draft_type', 'function_assistant_info', 'is_drop_frame_timecode', 'lyrics_effects', 'mixed_track_mode_on', 'path', 'smart_ads_info', 'uneven_animation_template_info'];
  const out = {};
  if (native) {
    for (const k of keys) { if (native[k] !== undefined) out[k] = native[k]; }
    if (native.new_version) out.new_version = native.new_version;
    if (native.version) out.version = native.version;
    // platform is an OBJECT in native drafts: {app_source:'cc', app_version, os}.
    // Its app_version is the exact build that wrote the draft — reuse it.
    if (native.platform && native.platform.app_version) out.app_version = native.platform.app_version;
  }
  if (out.new_version === undefined) out.new_version = '181.0.0';
  if (out.version === undefined) out.version = '4.0.0';
  if (out.app_version === undefined) out.app_version = out.new_version;
  if (out.draft_type === undefined) out.draft_type = 0;
  if (out.function_assistant_info === undefined) out.function_assistant_info = {};
  if (out.is_drop_frame_timecode === undefined) out.is_drop_frame_timecode = false;
  if (out.lyrics_effects === undefined) out.lyrics_effects = [];
  if (out.mixed_track_mode_on === undefined) out.mixed_track_mode_on = false;
  if (out.smart_ads_info === undefined) out.smart_ads_info = {};
  if (out.uneven_animation_template_info === undefined) out.uneven_animation_template_info = {};
  out.path = draftFolder;
  return out;
}


function registerCapCutDraft(root, draftId, draftName, draftFolder, totalUs, coverPath){
  // CapCut lists ONLY drafts registered in root_meta_info.json (all_draft_store).
  // MUST run while CapCut is fully quit — it rewrites this file on exit.
  // Entry shape mirrors capcut-cli buildDraftEntry(); when the index already
  // has entries, clone the first one's extra fields (this CapCut build's own
  // shape) and overwrite only the identity fields. CapCut's own draft_ids
  // counter is NEVER rewritten (old code set it to the list length).
  // Timestamps here are MICROSECONDS (not ms). Registry is backed up first.
  try {
    const regPath = path.join(root, 'root_meta_info.json');
    let reg = null;
    if (fs.existsSync(regPath)) {
      try { reg = JSON.parse(fs.readFileSync(regPath, 'utf8')); } catch (e) { reg = null; }
      try { fs.copyFileSync(regPath, regPath + '.bak-' + new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19)); } catch (e) {}
    }
    if (!reg || typeof reg !== 'object') reg = {};
    let storeKey = 'all_draft_store';
    Object.keys(reg).forEach(function(k){
      if (Array.isArray(reg[k]) && reg[k].some(function(e){ return e && typeof e === 'object' && ('draft_fold_path' in e || 'draft_id' in e); })) storeKey = k;
    });
    if (!Array.isArray(reg[storeKey])) reg[storeKey] = [];
    const store = reg[storeKey];
    const contentPath = path.join(draftFolder, 'draft_content.json');
    const entry = capcutDraftEntry(draftId, draftName, draftFolder, root, totalUs, contentPath);
    const template = (store[0] && typeof store[0] === 'object') ? store[0] : null;
    const finalEntry = template ? Object.assign({}, template, entry) : entry;
    reg[storeKey] = store.filter((e) => e && e.draft_id !== draftId && e.draft_fold_path !== draftFolder);
    reg[storeKey].unshift(finalEntry);
    const tmp = regPath + '.tmp-apex';
    fs.writeFileSync(tmp, JSON.stringify(reg, null, 2), 'utf8');
    fs.renameSync(tmp, regPath);
    return { ok: true, registered: true };
  } catch (err) { return { ok: false, registered: false, error: String(err && err.message ? err.message : err) }; }
}


ipcMain.handle('capcut-get-status', () => {
  const r = getCapCutPath();
  return { connected: !!r.exe, path: r.exe || '', source: r.source || '' };
});
ipcMain.handle('capcut-pick-path', async () => {
  const r = await dialog.showOpenDialog(mainWindow, {
    title: 'Choose the Video Editor (.exe) (once — then it saves permanently)',
    properties: ['openFile'],
    filters: [{ name: 'Video Editor', extensions: ['exe'] }]
  });
  if (r.canceled || !r.filePaths || !r.filePaths.length) return { ok: false, canceled: true };
  const p = r.filePaths[0];
  if (!fs.existsSync(p)) return { ok: false, error: 'File not found: ' + p };
  store.set(CAPCUT_KEY, p);
  return { ok: true, path: p };
});
ipcMain.handle('capcut-clear-path', () => { store.delete(CAPCUT_KEY); return { ok: true }; });

// ---- CapCut READY-TO-RENDER draft (schema fixed 2026-11-25) ----
// CapCut Desktop ka draft format UNDOCUMENTED hai — koi official API/spec nahi.
// Ye structure capcut-cli docs/draft-schema + factory.ts (May 2026, CapCut 6.x-9.x)
// par based hai. Fixed bugs: (1) draft_meta_info.json kabhi likha hi nahi jata
// tha — CapCut 9.1+ media ko imported draft_materials se pehchanta hai, timeline
// paths se nahi, isliye har clip 'file inaccessible' + relink dikhta tha;
// (2) texts[].content plain text tha, native JSON-in-JSON chahiye (UTF-16 ranges);
// (3) platform string 'pc' tha, native OBJECT {app_source:'cc',app_version,os};
// (4) materials me sirf videos/audios/texts the, native saari categories rakhta hai;
// (5) segments me companion refs / raw_segment_id / render_index nahi the;
// (6) registry entry me draft_is_ai_shorts / draft_new_version nahi the, draft_cover
// absolute path tha (native: 'draft_cover.jpg' + file), aur draft_ids counter
// overwrite ho jata tha; (7) APEX ke per-scene effects/transitions draft me
// jaate hi nahi the — ab verified enum ids se map hote hain.
// Draft ko verified NAHI kaha jata — real CapCut on Windows me kholkar check karna hai.

// ---- CapCut draft helpers (schema: capcut-cli docs/draft-schema + factory.ts) ----
// Verified CapCut (cc namespace) transition ids — capcut-cli src/enums.json.
var CAPCUT_TRANSITIONS = {
  wipe:       { name: 'Wipe Right', effect_id: '0CF8046E-31BD-4b4e-94D0-13050511EE07', resource_id: '6724849898857959950', is_overlap: false },
  glitch:     { name: 'Glitch',     effect_id: 'E082978D-EAC4-49e3-A1FC-7BAB68290FA6', resource_id: '6724866446842663431', is_overlap: false },
  blur:       { name: 'Blur',       effect_id: 'C5F81057-B249-4f1c-9F80-050CE6C2B25C', resource_id: '6916426617455645186', is_overlap: false },
  zoomblur:   { name: 'Twinkle Zoom', effect_id: '15C1A448-AB09-4867-8A9A-DDDD11A5AB27', resource_id: '7452646287326843393', is_overlap: true },
  heat:       { name: 'Burn',       effect_id: '5F342C77-D6E5-4f9c-8B28-3236EA47CE38', resource_id: '7091576396731912705', is_overlap: false }
};
// Verified CapCut scene-effect ids — capcut-cli src/enums.json (scene_effects).
// APEX colour-grade effects (cinematic/warm/cool/bw/vivid/dark/soft) have no
// CapCut scene-effect equivalent, so they are NOT mapped (never invent ids).
var CAPCUT_EFFECTS = {
  glow:       { name: 'Edge Glow',   effect_id: '15206415', resource_id: '6769065553207235086' },
  blur:       { name: 'Blur',        effect_id: '15206412', resource_id: '6739752823140913675' },
  retro:      { name: 'Retro Film',  effect_id: '15206723', resource_id: '7034407144908657154' },
  vignette:   { name: 'Vignette',    effect_id: '15206403', resource_id: '6723086142658318860' },
  lightleak:  { name: 'Light leak',  effect_id: '15206876', resource_id: '6810944598874001934' },
  sparkle:    { name: 'Gold Sparkles', effect_id: '15207176', resource_id: '7042582968312795650' },
  filmgrain:  { name: 'Grain',       effect_id: '15207311', resource_id: '6732693826135134734' },
  shake:      { name: 'Shake',       effect_id: '739328',   resource_id: '6761645818723176968' },
  zoomblur:   { name: 'Motion Blur', effect_id: '15206399', resource_id: '7011333202614686210' },
  blacknoise: { name: 'Black Noise', effect_id: '15206732', resource_id: '6888643828492800514' },
  noise:      { name: 'Noise',       effect_id: '15206769', resource_id: '6706773498510971404' },
  noise1:     { name: 'Noise',       effect_id: '15206769', resource_id: '6706773498510971404' },
  noise2:     { name: 'Noise',       effect_id: '15206769', resource_id: '6706773498510971404' },
  snowfall:   { name: 'Snowfall',    effect_id: '15207826', resource_id: '6895552379748356609' },
  stars:      { name: 'Starry',      effect_id: '15207130', resource_id: '6734587005872640519' },
  neon:       { name: 'Neon',        effect_id: '15207245', resource_id: '6795826477590909454' },
  noir:       { name: 'B&W VHS',     effect_id: '15206997', resource_id: '7023733702773445122' }
};
// ---- CapCut intro animations for APEX entrance effects (FIX 2026-11-26) ----
// APEX transitions play at scene START (new image fades/zooms/slides in) — the
// CapCut-faithful equivalent is an intro animation on the clip itself
// (materials.material_animations[] entry type 'sticker_animation', referenced from
// the segment's extra_material_refs; shape per capcut-cli src/decorators.ts
// ensureAnimContainer/placeAnimation). Verified ids ONLY:
//  - fade-in / flash-in / zoom-out: capcut-cli skills/capcut-edit/assets/animations.json
//    (knossos-verified inline catalogue; fade-in 6798320778182922760, flash-in
//    7211044701367964162, zoom-out 6798332584276267527).
//  - zoom-in / slide-left / slide-right / spin-left / flip: capcut-cli src/enums.json
//    (capcut namespace, image_intros; category 'in_fav', third_resource_id '0' —
//    the enum-fallback path capcut-cli itself writes for these slugs).
//  - 'push' (APEX: image slides in from +30% X) has no CapCut 'push' intro — nearest
//    is Slide Left; 'spin' (APEX: gentle 6-degree ease-out) nearest is Spin Left;
//    'lightning'/'ray'/'glare' (white/golden flash overlay) nearest is Flash In.
//    Nearest matches are marked (nearest) in the effects report, never silent.
//  - 'violet' (violet strips overlay) has NO verified CapCut equivalent — it is
//    dropped and reported, never faked with a wrong id.
var CAPCUT_INTRO_ANIMS = {
  slowfade:   { name: 'Fade In',    effect_id: '6798320778182922760', resource_id: '6798320778182922760', category_id: '2037708296', third_resource_id: '6798320778182922760' },
  dissolve:   { name: 'Fade In',    effect_id: '6798320778182922760', resource_id: '6798320778182922760', category_id: '2037708296', third_resource_id: '6798320778182922760' },
  zoomin:     { name: 'Zoom In',    effect_id: '6798332733694153230', resource_id: '6798332733694153230', category_id: 'in_fav', third_resource_id: '0' },
  zoomout:    { name: 'Zoom Out',   effect_id: '6798332584276267527', resource_id: '6798332584276267527', category_id: '', third_resource_id: '' },
  slideleft:  { name: 'Slide Left', effect_id: '6798332972098392584', resource_id: '6798332972098392584', category_id: 'in_fav', third_resource_id: '0' },
  slideright: { name: 'Slide Right', effect_id: '6798333350487527950', resource_id: '6798333350487527950', category_id: 'in_fav', third_resource_id: '0' },
  push:       { name: 'Slide Left', effect_id: '6798332972098392584', resource_id: '6798332972098392584', category_id: 'in_fav', third_resource_id: '0', nearest: true },
  spin:       { name: 'Spin Left',  effect_id: '6816560956647150093', resource_id: '6816560956647150093', category_id: 'in_fav', third_resource_id: '0', nearest: true },
  flash:      { name: 'Flash In',   effect_id: '7211044701367964162', resource_id: '7211044701367964162', category_id: '2037708312', third_resource_id: '7211044701367964162' },
  lightning:  { name: 'Flash In',   effect_id: '7211044701367964162', resource_id: '7211044701367964162', category_id: '2037708312', third_resource_id: '7211044701367964162', nearest: true },
  ray:        { name: 'Flash In',   effect_id: '7211044701367964162', resource_id: '7211044701367964162', category_id: '2037708312', third_resource_id: '7211044701367964162', nearest: true },
  glare:      { name: 'Flash In',   effect_id: '7211044701367964162', resource_id: '7211044701367964162', category_id: '2037708312', third_resource_id: '7211044701367964162', nearest: true },
  flip:       { name: 'Flip',       effect_id: '6797338697625768455', resource_id: '6797338697625768455', category_id: 'in_fav', third_resource_id: '0', nearest: true }
};
// Round to 6 decimals (capcut-cli keyframe values are rounded the same way).
function capcutRound6(v){ return Math.round(Number(v) * 1e6) / 1e6; }
function capcutImageDims(file){
  try{
    var b = fs.readFileSync(file);
    if (b.length > 24 && b[0] === 0x89 && b[1] === 0x50) return { w: b.readUInt32BE(16), h: b.readUInt32BE(20) }; // PNG IHDR
    if (b.length > 30 && b.toString('ascii', 8, 12) === 'WEBP'){
      if (b.toString('ascii', 12, 16) === 'VP8X') return { w: (b[24] | (b[25] << 8) | (b[26] << 16)) + 1, h: (b[27] | (b[28] << 8) | (b[29] << 16)) + 1 };
      if (b.toString('ascii', 12, 16) === 'VP8 ') return { w: (b[26] | (b[27] << 8)) & 0x3FFF, h: (b[28] | (b[29] << 8)) & 0x3FFF };
      if (b.toString('ascii', 12, 16) === 'VP8L'){ var v = b[21] | (b[22] << 8) | (b[23] << 16) | (b[24] << 24); return { w: (v & 0x3FFF) + 1, h: ((v >> 14) & 0x3FFF) + 1 }; }
    }
    if (b[0] === 0xFF && b[1] === 0xD8){ // JPEG: find SOF marker
      var o = 2;
      while (o + 9 < b.length){
        if (b[o] !== 0xFF){ o++; continue; }
        var m = b[o + 1];
        if (m >= 0xC0 && m <= 0xCF && m !== 0xC4 && m !== 0xC8 && m !== 0xCC) return { h: b.readUInt16BE(o + 5), w: b.readUInt16BE(o + 7) };
        o += 2 + b.readUInt16BE(o + 2);
      }
    }
  }catch(e){}
  return null;
}
function capcutHexRgb(hex){
  var m = String(hex || '#FFFFFF').replace('#', '');
  if (m.length === 3) m = m.split('').map(function(c){ return c + c; }).join('');
  var n = parseInt(m.slice(0, 6), 16);
  if (isNaN(n)) return [1, 1, 1];
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}
// Text material content is JSON-in-JSON; range is UTF-16 code units (= JS string length).
// CAPTION FIDELITY (user 2026-11-25: APEX caption = CapCut caption, same-to-same).
// Native CapCut text material (real app-authored draft, CapCut 6.4.0) carries:
//  top level: font_path/font_name/fonts[], background_color/background_alpha/
//  background_style/background_width/background_height/background_round_radius,
//  border_color/border_width/border_alpha, has_shadow/shadow_*, check_flag 15.
//  content JSON styles carry: fill (solid rgb), font {id,path}, range, size, bold.
//  What CapCut CANNOT do natively: (a) animated per-word highlight inside ONE
//  static segment — reproduced exactly by one segment PER WORD, each showing the
//  full phrase with that word in the highlight colour for that word's time;
//  (b) a full-width 'bar' background — closest is a solid box background;
//  (c) glow = drop shadow in the caption colour (has_shadow + shadow_*).
// opts.ranges: [{start,end,color}] per-range fills (word highlight);
// opts.fontPath: resolved .ttf path written into each style (native font {id,path});
// opts.stroke: black outline around letters (native top-level border_* is the
// primary carrier — this content-level stroke is the same shape CapCut writes).
function capcutTextContent(text, fontSize, rgb, opts){
  opts = opts || {};
  var t = String(text || '');
  var ranges = (opts.ranges && opts.ranges.length) ? opts.ranges : [{ start: 0, end: t.length, color: rgb }];
  var styles = ranges.map(function(r){
    var st = { range: [Math.max(0, r.start | 0), Math.min(t.length, r.end | 0)], size: fontSize, useLetterColor: true, bold: true, italic: false, underline: false, fill: { content: { solid: { color: (r.color || rgb) } } } };
    if (opts.fontPath) st.font = { id: '', path: opts.fontPath };
    if (opts.stroke) st.stroke = { content: { solid: { color: [0, 0, 0] } }, width: 0.08 };
    return st;
  });
  return JSON.stringify({ styles: styles, text: t });
}
// Resolve an APEX font name to a real .ttf file on this PC — CapCut text
// materials reference fonts by FILE PATH (native draft: font_path + fonts[]).
// Georgia/Arial/Impact are Windows system fonts and resolve from Fonts.
// Poppins/Montserrat/Roboto are webfonts in APEX (Google Fonts CDN, not files
// on disk) — on a normal PC they do NOT resolve and CapCut falls back to its
// default font; that fallback is recorded in caption-style.json, never hidden.
function capcutResolveFont(fontName){
  var windir = (typeof process !== 'undefined' && process.env && (process.env.SystemRoot || process.env.windir)) || '';
  if (!windir) return null;
  var cands = { 'Georgia': ['georgia.ttf', 'georgiab.ttf'], 'Arial': ['arial.ttf', 'arialbd.ttf'], 'Impact': ['impact.ttf'], 'Roboto': ['Roboto-Regular.ttf', 'Roboto-Bold.ttf'], 'Montserrat': ['Montserrat-Regular.ttf', 'Montserrat-Bold.ttf'], 'Poppins': ['Poppins-Regular.ttf', 'Poppins-Bold.ttf'], 'Arial Black': ['ariblk.ttf'], 'Verdana': ['verdana.ttf', 'verdanab.ttf'], 'Times New Roman': ['times.ttf', 'timesbd.ttf'], 'Courier New': ['cour.ttf', 'courbd.ttf'], 'Trebuchet MS': ['trebuc.ttf', 'trebucbd.ttf'], 'Tahoma': ['tahoma.ttf', 'tahomabd.ttf'], 'Palatino Linotype': ['pala.ttf', 'palab.ttf'] }[String(fontName || 'Poppins')] || ['arial.ttf'];/* M28 2026-11-28: 7 Windows system fonts resolve to real .ttf files in C:\\Windows\\Fonts */
  var fontsDir = path.join(windir, 'Fonts');
  for (var i = 0; i < cands.length; i++){
    var p = path.join(fontsDir, cands[i]);
    try{ if (fs.existsSync(p)) return { name: String(fontName || 'Poppins'), path: p }; }catch(e){}
  }
  return null;
}
// APEX preset background -> native CapCut text-material background fields.
// background_width/height are padding fractions (native app-authored draft: 0.14).
// background_style 1 = solid box (native draft with no background uses 0).
function capcutCapBg(bg){
  switch (String(bg || 'none')){
    case 'box': return { background_color: '#000000', background_alpha: 0.72, background_style: 1, background_width: 0.14, background_height: 0.14, background_round_radius: 0.08, background_horizontal_offset: 0, background_vertical_offset: 0 };
    case 'bar': return { background_color: '#000000', background_alpha: 0.88, background_style: 1, background_width: 0.14, background_height: 0.14, background_round_radius: 0, background_horizontal_offset: 0, background_vertical_offset: 0 };
    case 'pill': return { background_color: '#0A0A1E', background_alpha: 0.85, background_style: 1, background_width: 0.14, background_height: 0.14, background_round_radius: 0.5, background_horizontal_offset: 0, background_vertical_offset: 0 };
    case 'bubble': return { background_color: '#FFFFFF', background_alpha: 1, background_style: 1, background_width: 0.14, background_height: 0.14, background_round_radius: 0.3, background_horizontal_offset: 0, background_vertical_offset: 0 };
    case 'red': return { background_color: '#D90429', background_alpha: 1, background_style: 1, background_width: 0.14, background_height: 0.14, background_round_radius: 0.08, background_horizontal_offset: 0, background_vertical_offset: 0 };/* M26 2026-11-28: Red Punch — solid red box in CapCut */
    case 'purple': return { background_color: '#6C2BD9', background_alpha: 1, background_style: 1, background_width: 0.14, background_height: 0.14, background_round_radius: 0.08, background_horizontal_offset: 0, background_vertical_offset: 0 };/* R40-GRID2: Purple Tag Box — solid purple box in CapCut */
    default: return null;
  }
}
// Mirror of capcut-cli createCompanionMaterials(): one fresh set per segment.
function capcutCompanions(kind){
  var speed = { id: capcutUuid(), type: 'speed', speed: 1, mode: 0, curve_speed: null };
  var placeholder = { id: capcutUuid(), type: 'placeholder_info', error_path: '', error_text: '', meta_type: 'none', res_path: '', res_text: '' };
  var scm = { id: capcutUuid(), type: 'none', audio_channel_mapping: 0, is_config_open: false };
  var vocal = { id: capcutUuid(), type: 'vocal_separation', choice: 0, enter_from: '', final_algorithm: '', production_path: '', removed_sounds: [], time_range: null };
  var out = { ids: [speed.id, placeholder.id, scm.id, vocal.id], mats: [{ type: 'speeds', data: speed }, { type: 'placeholder_infos', data: placeholder }, { type: 'sound_channel_mappings', data: scm }, { type: 'vocal_separations', data: vocal }] };
  if (kind === 'video'){
    var canvas = { id: capcutUuid(), type: 'canvas_color', album_image: '', blur: 0, color: '', image: '', image_id: '', image_name: '', source_platform: 0, team_id: '' };
    var matColor = { id: capcutUuid(), type: 'material_color', gradient_angle: 90, gradient_colors: [], gradient_percents: [], height: 0, is_color_clip: false, is_gradient: false, solid_color: '', width: 0 };
    out.ids.push(canvas.id, matColor.id);
    out.mats.push({ type: 'canvases', data: canvas }, { type: 'material_colors', data: matColor });
  }
  return out;
}
// Mirror of capcut-cli buildDraftEntry(): the registry + sidecar entry shape.
function capcutDraftEntry(draftId, draftName, draftFolder, root, totalUs, filePath){
  var nowUs = Date.now() * 1000;
  return { draft_cover: 'draft_cover.jpg', draft_fold_path: draftFolder, draft_id: draftId, draft_is_ai_shorts: false, draft_is_invisible: false, draft_json_file: filePath, draft_name: draftName, draft_new_version: '', draft_root_path: root, draft_timeline_materials_size: 0, tm_draft_create: nowUs, tm_draft_modified: nowUs, tm_draft_removed: 0, tm_duration: Math.round(totalUs) };
}
// Mirror of capcut-cli buildMetaMaterialEntry(): one draft_materials entry per medium.

// FIX 2026-11-26 (user, real Windows test 2026-11-26 01:20 PST: CapCut opened
// "Untitled Project (2)", Link media 7/123 linked, scene-12..17.jpg + audio
// "Media lost"): ROOT CAUSE — the draft lived in a UUID-named folder with
// RELATIVE media paths (assets/image/...). CapCut does NOT open that folder
// as-is: on first open it re-homes the draft into a folder named after the
// draft and copies only the JSONs — assets/ stays behind, so every relative
// path resolves against a folder with no media. (The old 0/123 with absolute
// paths was a different, already-fixed bug: no sidecar/registry then — it
// proved nothing about absolute vs relative. Native CapCut drafts store
// ABSOLUTE paths.) Guards now:
//  (a) the draft FOLDER is named after the draft (deduped) — CapCut finds
//      it already correctly named and has nothing to re-home;
//  (b) media paths are ABSOLUTE, pointing at the copied files inside the
//      draft folder — they keep resolving even if CapCut copies the JSONs
//      elsewhere; (c) capcutVerifyDraftLinks() re-reads the written JSONs
//      and proves every referenced file exists before CapCut is launched;
//  (d) fail-closed: if ANY requested image/audio cannot be copied into
//      the draft, no draft is written and CapCut is NOT launched.
function capcutUniqueDraftName(root, baseName){
  try{
    var base = String(baseName || 'APEX Project').slice(0, 76);
    var names = {};
    var regPath = path.join(root, 'root_meta_info.json');
    if (fs.existsSync(regPath)){
      try{
        var reg = JSON.parse(fs.readFileSync(regPath, 'utf8'));
        Object.keys(reg || {}).forEach(function(k){
          if (Array.isArray(reg[k])) reg[k].forEach(function(e){ if (e && e.draft_name) names[String(e.draft_name)] = true; });
        });
      }catch(e){}
    }
    try{ fs.readdirSync(root).forEach(function(d){ names[d] = true; }); }catch(e){}
    if (!names[base]) return base;
    var i = 2;
    while (names[base + ' (' + i + ')']) i++;
    return base + ' (' + i + ')';
  }catch(e){ return String(baseName || 'APEX Project').slice(0, 80); }
}
function capcutVerifyDraftLinks(draftFolder){
  // Re-read draft_content.json + draft_meta_info.json and prove every
  // referenced media file exists on disk (absolute paths used as-is;
  // relative paths, if any, resolved against the draft folder). Also proves every video/audio material links to a
  // sidecar entry via local_material_id (capcut-cli docs: blank id = clip
  // shows as missing and Link-media cannot repair it).
  var missing = [], checked = 0, sidecarIds = {};
  function resolve(p){
    if (!p) return null;
    if (path.isAbsolute(p)) return p;
    return path.join(draftFolder, p);
  }
  function check(p, what){
    if (!p) return;
    checked++;
    var full = resolve(p);
    try{ if (!full || !fs.existsSync(full) || fs.statSync(full).size === 0) missing.push(what + ': ' + p); }catch(e){ missing.push(what + ': ' + p); }
  }
  try{
    var content = JSON.parse(fs.readFileSync(path.join(draftFolder, 'draft_content.json'), 'utf8'));
    (content.materials && content.materials.videos || []).forEach(function(m){
      check(m.path, 'video path'); check(m.file_path, 'video file_path');
      if (!m.local_material_id) missing.push('video local_material_id blank: ' + (m.material_name || m.name || m.id));
    });
    (content.materials && content.materials.audios || []).forEach(function(m){
      check(m.path, 'audio path');
      if (!m.local_material_id) missing.push('audio local_material_id blank: ' + (m.name || m.id));
    });
    if (content.cover) check(content.cover, 'cover');
    var sidecar = JSON.parse(fs.readFileSync(path.join(draftFolder, 'draft_meta_info.json'), 'utf8'));
    (sidecar.draft_materials || []).forEach(function(g){
      (g.value || []).forEach(function(e){
        if (e && e.id) sidecarIds[e.id] = true;
        if (e && e.file_Path) check(e.file_Path, 'sidecar file_Path');
      });
    });
    (content.materials && content.materials.videos || []).forEach(function(m){
      if (m.local_material_id && !sidecarIds[m.local_material_id]) missing.push('video local_material_id not in sidecar: ' + (m.material_name || m.id));
    });
    (content.materials && content.materials.audios || []).forEach(function(m){
      if (m.local_material_id && !sidecarIds[m.local_material_id]) missing.push('audio local_material_id not in sidecar: ' + (m.name || m.id));
    });
  }catch(e){ return { ok: false, checked: checked, missing: missing.concat(['verify read error: ' + (e && e.message ? e.message : e)]) }; }
  return { ok: missing.length === 0, checked: checked, missing: missing };
}

function capcutMetaEntry(medium){
  var dur = medium.durationUs > 0 ? Math.round(medium.durationUs) : 5000000;
  return { ai_group_type: '', create_time: -1, duration: dur, enter_from: 0, extra_info: medium.name, file_Path: medium.path, height: medium.kind === 'music' ? 0 : Math.round(medium.height || 0), id: capcutUuid(), import_time: -1, import_time_ms: -1, item_source: 1, material_color_tag: '', md5: '', metetype: medium.kind, roughcut_time_range: { duration: -1, start: -1 }, sub_time_range: { duration: -1, start: -1 }, type: 0, width: medium.kind === 'music' ? 0 : Math.round(medium.width || 0) };
}
function capcutUuid(){ return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function(c){ var r=Math.random()*16|0; return (c==='x'?r:(r&0x3|0x8)).toString(16); }); }
function capcutDraftsRoots(exe){
  const roots=[];
  const push=(x)=>{ if(x) roots.push(x); };
  if (process.env.LOCALAPPDATA){
    push(path.join(process.env.LOCALAPPDATA,'CapCut','User Data','Projects','com.lveditor.draft'));
    push(path.join(process.env.LOCALAPPDATA,'CapCut','User Data','Projects'));
  }
  if (process.env.APPDATA) push(path.join(process.env.APPDATA,'CapCut','User Data','Projects','com.lveditor.draft'));
  if (exe){
    const dir=path.dirname(exe);
    push(path.join(dir,'..','User Data','Projects','com.lveditor.draft'));
    push(path.join(dir,'User Data','Projects','com.lveditor.draft'));
  }
  return [...new Set(roots)];
}
function aspectDimsForDraft(res, aspect){
  const map={'16:9':[16,9],'9:16':[9,16],'3:4':[3,4],'1:1':[1,1],'4:3':[4,3]};
  const a=map[aspect]||map['16:9']; const r=parseInt(res,10)||720;
  if(a[0]>=a[1]) return { w: Math.round(r*a[0]/a[1]), h: r };
  return { w: r, h: Math.round(r*a[1]/a[0]) };
}

// PRE-EXPORT VERIFICATION (user 2026-11-26 03:42: check EVERY scene sentence-wise BEFORE writing the CapCut draft — image must sit at its sentence's exact time and last exactly as long as that sentence, e.g. sentence 0–7s -> image 0–7s, 7–12s -> image 7–12s; voice and image must match. No such check existed before: the draft trusted the windows + the positional image pairing and wrote whatever it was given, so a wrong/missing image only showed up later in real CapCut.)
// Marker: CAPCUT-PREFLIGHT-VERIFY
function capcutFmtTime(s){ s=Number(s||0); if(s<0)s=0; var m=Math.floor(s/60), ss=Math.floor(s%60); return m+':'+(ss<10?'0':'')+ss; }
function capcutVerifySceneTiming(scenesIn, images, captions, base, audioDurSec){
  var failures=[], autoCorrected=[];
  var TOL=0.1;
  var scenes=(scenesIn||[]).slice().sort(function(a,b){return (Number(a.start||0)-Number(b.start||0));});
  if(!scenes.length) return { ok:false, failures:['No scenes — transcript windows empty (re-transcribe first)'], autoCorrected:autoCorrected, checked:0, scenes:scenes };
  var imgByName={};
  (images||[]).forEach(function(im){ var n=capcutSafeName(String((im&&im.name)||'')); if(!n) return; if(imgByName[n]) failures.push('Duplicate image for '+n+' — two images claim the same scene, rename/remove one'); imgByName[n]=im; });
  /* FIX 2026-11-26 (Scene 22 2:17-2:17 zero-duration window blocks export -
     user's round-19 screenshot, reproduced headless): a window with
     end-start < 0.1s (or NaN) is DEGENERATE - it has no time on the timeline.
     By the time the preflight runs, the renderer HOLD + the draft
     normalisation have already stretched it (a [137,137] window becomes
     [137,142]), so the preflight sees it as a scene that starts INSIDE the
     previous scene's span and reports a phantom overlap (0.7s) against the
     next scene. Two repairs, both SAFE auto-corrections (never a block):
     (a) drop any scene whose duration is < 0.1s - its image (if any) had 0s
         on the timeline so it is not used, and is noted, not silently lost;
     (b) repair duplicate starts: when a scene starts at nearly the same
         instant as the previous scene (starts < 0.5s apart) while the
         previous scene still runs, the later scene really starts when the
         previous one ends - move its start there. A scene that becomes
         empty by the move is dropped on the next pass. Real overlaps >0.5s
         between two NON-empty scenes with genuinely different starts still
         BLOCK below, exactly as before. */
  function _sceneNo(sc){ var m=String(sc.name||'').match(/(\d+)/); return m?parseInt(m[1],10):null; }
  function _sceneLabel(sc,pos){ var n=_sceneNo(sc); return n!==null?('Scene '+n):('Scene '+(pos+1)); }
  var _ppGuard=0, _ppChanged=true;
  while(_ppChanged && _ppGuard++<10){
    _ppChanged=false;
    for(var _di=0; _di<scenes.length; _di++){
      var _ds=scenes[_di], _dst=Number(_ds.start||0), _den=Number(_ds.end||0);
      if(!((_den-_dst)>=0.1)){
        var _df=capcutSafeName(String(_ds.name||''));
        var _hadImg=(_df&&imgByName[_df])?(' - its image '+_df+' had 0s on the timeline, so it was not used'):('');
        if(_df&&imgByName[_df]) delete imgByName[_df];
        var _nxt=scenes[_di+1];
        autoCorrected.push(_sceneLabel(_ds,_di)+' ('+capcutFmtTime(_dst)+'-'+capcutFmtTime(_den)+') was empty - merged into '+(_nxt?_sceneLabel(_nxt,_di+1):'the previous scene')+' (no re-transcribe needed)'+_hadImg);
        scenes.splice(_di,1); _ppChanged=true; _di--;
      }
    }
    for(var _si=1; _si<scenes.length; _si++){
      var _pv=scenes[_si-1], _cu=scenes[_si];
      var _ps=Number(_pv.start||0), _pe=Number(_pv.end||0), _cs=Number(_cu.start||0), _ce=Number(_cu.end||0);
      if(_cs<_pe && (_cs-_ps)<0.5){
        autoCorrected.push(_sceneLabel(_cu,_si)+' starts at nearly the same time as '+_sceneLabel(_pv,_si-1)+' - start moved '+capcutFmtTime(_cs)+' -> '+capcutFmtTime(_pe)+' (duplicate timestamp, no re-transcribe needed)');
        _cu.start=_pe; _ppChanged=true;
      }
    }
  }
  if(!scenes.length) return { ok:false, failures:['No scenes left after removing empty windows (re-transcribe first)'], autoCorrected:autoCorrected, checked:0, scenes:scenes };
  scenes.forEach(function(sc,i){
    var n=i+1, st=Number(sc.start||0), en=Number(sc.end||0);
    var label='Scene '+n+' ('+capcutFmtTime(st)+'–'+capcutFmtTime(en)+')';
    if(!(en>st)){ failures.push(label+': image duration '+(en-st).toFixed(1)+'s — window end is not after start (bad timecode window, re-transcribe)'); return; }
    var fname=capcutSafeName(String(sc.name||''));
    if(!fname || !imgByName[fname]){ failures.push(label+': image missing — '+(fname||'(no name)')+' is not in the project images (generate/upload it, then export again)'); }
    else { var src=path.join(base,'images',fname); var exists=false; try{ exists=fs.existsSync(src); }catch(e){} if(!exists) failures.push(label+': image file not found in the project folder — '+fname); }
    if(i===0 && st>TOL){ if(st<=1){ autoCorrected.push('Scene 1 start '+st.toFixed(1)+'s → 0:00 (leading silence covered by first image)'); sc.start=0; } else failures.push('Scene 1 ('+capcutFmtTime(st)+'–'+capcutFmtTime(en)+'): starts '+st.toFixed(1)+'s into the audio — the first '+st.toFixed(1)+'s would be black (re-transcribe, first sentence must start near 0:00)'); }
    var nx=scenes[i+1];
    if(nx){ var gap=Number(nx.start||0)-en;
      if(gap>TOL){ autoCorrected.push(label+' end '+capcutFmtTime(en)+' → '+capcutFmtTime(Number(nx.start||0))+' (hold to next scene, no black gap)'); sc.end=Number(nx.start||0); }
      else if(gap<0){ var ov=Math.round((-gap)*10)/10; // FIX 2026-11-26 r18: round to 0.1s — raw float gap for a true 0.1s overlap is -0.0999… which is NOT < -TOL, so it slipped past unrecorded; rounding makes 0.1s trim+record, pure float noise rounds to 0.0 and passes silently
        if(ov>0 && ov<=0.5){ autoCorrected.push(label+' overlaps Scene '+(n+1)+' by '+ov.toFixed(1)+'s — auto-corrected: end '+capcutFmtTime(en)+' → '+capcutFmtTime(Number(nx.start||0))+' (trim to next scene start)'); sc.end=Number(nx.start||0); }
        else if(ov>0.5){ failures.push(label+' overlaps Scene '+(n+1)+' by '+ov.toFixed(1)+'s — windows overlap, the image would cut the next sentence short (re-transcribe)'); } }
    }
  });
  var last=scenes[scenes.length-1];
  if(audioDurSec>0){
    var lastEnd=Number(last.end||0);
    if(lastEnd < audioDurSec-TOL){ autoCorrected.push('Last scene end '+capcutFmtTime(lastEnd)+' → '+capcutFmtTime(audioDurSec)+' (hold to audio end)'); last.end=audioDurSec; }
    else if(lastEnd > audioDurSec+0.5){ failures.push('Scene '+scenes.length+' ('+capcutFmtTime(Number(last.start||0))+'–'+capcutFmtTime(lastEnd)+'): ends '+(lastEnd-audioDurSec).toFixed(1)+'s AFTER the audio ends ('+capcutFmtTime(audioDurSec)+') — transcript windows run past the audio (re-transcribe)'); }
  }
  Object.keys(imgByName).forEach(function(n){ var found=false; for(var i=0;i<scenes.length;i++){ if(capcutSafeName(String(scenes[i].name||''))===n){ found=true; break; } } if(!found && /^scene-\d+\./i.test(n)) failures.push('Image '+n+' has no matching scene window — wrong scene number in the name (rename it to the scene it belongs to)'); });
  var firstStart=Number(scenes[0].start||0), lastEnd2=Number(scenes[scenes.length-1].end||0);
  (captions||[]).forEach(function(c,ci){
    var cs=Number(c.start||0), ce=Number(c.end||0);
    if(cs < firstStart-TOL || ce > lastEnd2+0.5){ failures.push('Caption '+(ci+1)+' ('+capcutFmtTime(cs)+'–'+capcutFmtTime(ce)+'): "'+String(c.text||'').slice(0,30)+'" falls outside the scene windows ('+capcutFmtTime(firstStart)+'–'+capcutFmtTime(lastEnd2)+') — caption timing does not match any scene (re-transcribe)'); }
  });
  if(failures.length) return { ok:false, failures:failures, autoCorrected:autoCorrected, checked:scenes.length, scenes:scenes };
  return { ok:true, failures:[], autoCorrected:autoCorrected, checked:scenes.length, scenes:scenes, summary: scenes.length+'/'+scenes.length+' scenes verified — 100% match' };
}
// PRE-EXPORT VERIFICATION — captions (user 2026-11-26 03:43: caption SIZE + PATTERN must land in CapCut exactly as set in APEX — preset, font, size, color, highlight, background, position). Verifies the WRITTEN draft materials + caption-style.json against the active preset. The size lock (force_apply_line_max_width:true) + per-preset highlight (hl) are NOT changed here, only verified.
function capcutVerifyCaptionStyle(o){
  var failures=[];
  var args=o.args||{}, rep=o.capStyleReport||{}, textMats=o.textMats||[], textSegs=o.textSegs||[], captions=o.captions||[];
  var capPreset=(args&&args.capPreset)||{};
  var capColor=String((args&&args.capColor)||'#FFFFFF');
  var capHlColor=String((args&&args.capHlColor)||capPreset.hl||((capColor.toUpperCase()==='#FFD21F')?'#FFFFFF':'#FFD21F'));
  var capFontName=String((args&&args.capFont)||(capPreset.font||'Poppins'));
  var capSizeApex=Number((args&&args.capSize)||46);
  var capBg=String(capPreset.bg||'none');
  var expFs=Math.max(8,Math.min(30,Math.round(((capSizeApex)/46)*15)));
  var expLmw=((args&&(args.aspect==='9:16'||args.aspect==='3:4'))?0.92:0.88);
  var expHlRgb=capcutHexRgb(capHlColor), expBaseRgb=capcutHexRgb(capColor);
  var allowedColors=[expBaseRgb, expHlRgb];
  captions.forEach(function(c){ if(c&&c.color) allowedColors.push(capcutHexRgb(c.color)); });
  function rgbEq(a,b){ return a&&b&&Math.abs(a[0]-b[0])<0.02&&Math.abs(a[1]-b[1])<0.02&&Math.abs(a[2]-b[2])<0.02; }
  function rgbIn(c){ for(var i=0;i<allowedColors.length;i++){ if(rgbEq(c,allowedColors[i])) return true; } return false; }
  // (1) caption-style.json read-back vs the report that was written
  try{
    var sj=JSON.parse(fs.readFileSync(o.styleJsonPath,'utf8'));
    [['font',capFontName],['color',capColor],['highlightColor',capHlColor],['sizeApex',capSizeApex],['background',capBg],['chunks',rep.chunks]].forEach(function(kv){
      var k=kv[0], exp=kv[1], got=sj[k];
      if(String(k==='color'||k==='highlightColor'?String(got||'').toUpperCase():got)!==String(k==='color'||k==='highlightColor'?String(exp||'').toUpperCase():exp)) failures.push('caption-style.json: '+k+' is "'+got+'", APEX set "'+exp+'" — the draft would carry the wrong caption '+k);
    });
  }catch(e){ failures.push('caption-style.json could not be read back after writing ('+(e&&e.message?e.message:e)+')'); }
  // (2) report vs APEX active preset
  if(String(rep.font||'')!==capFontName) failures.push('Caption font "'+rep.font+'" in draft, APEX set "'+capFontName+'"');
  if(String(rep.color||'').toUpperCase()!==capColor.toUpperCase()) failures.push('Caption color "'+rep.color+'" in draft, APEX set "'+capColor+'"');
  if(String(rep.highlightColor||'').toUpperCase()!==capHlColor.toUpperCase()) failures.push('Caption highlight "'+rep.highlightColor+'" in draft, APEX set "'+capHlColor+'"');
  if(Number(rep.sizeApex)!==capSizeApex) failures.push('Caption size '+rep.sizeApex+' in draft, APEX set '+capSizeApex);
  if(String(rep.background||'none')!==capBg) failures.push('Caption background "'+rep.background+'" in draft, APEX set "'+capBg+'"');
  // (3) every written text material: size lock + wrap + background + font + word colours
  var expBg=capcutCapBg(capBg);
  textMats.forEach(function(m,mi){
    var label='Caption material '+(mi+1);
    if(Number(m.font_size)!==expFs) failures.push(label+': font size '+m.font_size+' in draft, APEX set '+expFs+' (caption size '+capSizeApex+') — size changed on the way to CapCut');
    if(m.force_apply_line_max_width!==true) failures.push(label+': wrap lock missing (force_apply_line_max_width is not true) — CapCut would shrink long captions instead of wrapping at the same size');
    if(Math.abs(Number(m.line_max_width||0)-expLmw)>0.001) failures.push(label+': line_max_width '+m.line_max_width+', APEX uses '+expLmw+' — long captions would wrap at a different width');
    if(expBg){ if(Number(m.background_style)!==1) failures.push(label+': background "'+capBg+'" missing in draft (background_style is not 1) — caption would have no background in CapCut'); }
    else if(Number(m.background_style||0)!==0) failures.push(label+': unexpected background in draft, preset "'+capBg+'" has none');
    if(rep.fontResolvedPath && m.font_path!==rep.fontResolvedPath) failures.push(label+': font path "'+(m.font_path||'(none)')+'", APEX resolved "'+rep.fontResolvedPath+'"');
    var content=null; try{ content=JSON.parse(String(m.content||'')); }catch(e){}
    if(!content||!content.styles||!content.styles.length){ failures.push(label+': caption text content unreadable in draft'); return; }
    var hasHl=false, badSize=false, badColor=false;
    content.styles.forEach(function(st){
      if(Number(st.size)!==expFs) badSize=true;
      var c=st.fill&&st.fill.content&&st.fill.content.solid&&st.fill.content.solid.color;
      if(c){ if(rgbEq(c,expHlRgb)) hasHl=true; if(!rgbIn(c)) badColor=true; }
    });
    if(badSize) failures.push(label+': a word inside the caption has the wrong size in the draft (expected '+expFs+')');
    if(badColor) failures.push(label+': a word inside the caption has a colour APEX did not set (expected '+capColor+' / highlight '+capHlColor+')');
    if(content.styles.length>1 && !hasHl) failures.push(label+': highlight colour '+capHlColor+' missing — the spoken word would not highlight in CapCut');
  });
  // (4) every caption segment: position + timing exactly as APEX set for its chunk
  var segIdx=0;
  captions.forEach(function(c,ci){
    var words=(c.words||[]).filter(function(w){return w&&w.word&&Number(w.end)>Number(w.start);});
    var parts=words.length?words.length:1;
    var _cx=(c.x!=null?Number(c.x):50), _cy=(c.y!=null?Number(c.y):(Number(args.capPos)||82));
    var _cyTop=100-_cy+4;
    var ex=(_cx-50)/50, ey=(_cyTop-50)/50;
    for(var k=0;k<parts;k++){
      var seg=textSegs[segIdx++]; if(!seg){ failures.push('Caption '+(ci+1)+' ('+capcutFmtTime(c.start)+'–'+capcutFmtTime(c.end)+'): segment missing in draft'); break; }
      var cl=seg.clip||{}, tr=cl.transform||{};
      if(Math.abs(Number(tr.x||0)-ex)>0.01||Math.abs(Number(tr.y||0)-ey)>0.01) failures.push('Caption '+(ci+1)+' ('+capcutFmtTime(c.start)+'–'+capcutFmtTime(c.end)+'): position in draft ('+Number(tr.x||0).toFixed(2)+','+Number(tr.y||0).toFixed(2)+') is not the APEX position ('+ex.toFixed(2)+','+ey.toFixed(2)+')');
      var expStart=words.length?Number(words[k].start):Number(c.start||0), expEnd=words.length?Number(words[k].end):Number(c.end||0);
      var segStart=Number((seg.target_timerange&&seg.target_timerange.start)||0)/1000000, segDur=Number((seg.target_timerange&&seg.target_timerange.duration)||0)/1000000;
      if(Math.abs(segStart-expStart)>0.1||Math.abs(segDur-(expEnd-expStart))>0.1) failures.push('Caption '+(ci+1)+' ('+capcutFmtTime(c.start)+'–'+capcutFmtTime(c.end)+'): draft timing '+capcutFmtTime(segStart)+'–'+capcutFmtTime(segStart+segDur)+' does not match the APEX timing '+capcutFmtTime(expStart)+'–'+capcutFmtTime(expEnd));
    }
  });
  return { ok: failures.length===0, failures: failures, checkedChunks: captions.length, checkedMaterials: textMats.length };
}

function createCapCutDraft(base, args, exe){
  // returns {ok, draftFolder, draftName} or {ok:false, error}
  // Schema mirrors capcut-cli factory.ts (tested vs CapCut 6.x-9.x): platform is
  // an OBJECT, materials carry ALL native categories, every segment carries
  // companion refs + raw_segment_id + render_index, text content is JSON-in-JSON,
  // and draft_meta_info.json registers every medium (without it CapCut 9.1+
  // shows every clip as "file inaccessible" even when the files exist).
  try{
    const roots = capcutDraftsRoots(exe);
    let root = roots.find((r)=>{ try{ return fs.existsSync(r); }catch(e){ return false; } });
    if(!root){
      if(!exe) return { ok:false, error:'Video editor install not found — drafts folder unknown' };
      root = roots[0]; // CapCut mila par kabhi project nahi bana — folder banao, CapCut kholne par dikhna chahiye
      fs.mkdirSync(root, { recursive:true });
    }
    const draftId = capcutUuid();
    // FIX 2026-11-26: folder named after the draft (see header) — never the UUID.
    const folderBase = String((args && args.projectName) || 'APEX Project').replace(/[<>:"/\\|?*\x00-\x1F]/g, '').trim().slice(0, 76) || 'APEX Project';
    const draftName = capcutUniqueDraftName(root, folderBase);
    const draftFolder = path.join(root, draftName);
    // Native layout (capcut-cli register --materials): media under assets/.
    const imgDir = path.join(draftFolder, 'assets', 'image');
    const audDir = path.join(draftFolder, 'assets', 'audio');
    fs.mkdirSync(imgDir, { recursive:true });
    fs.mkdirSync(audDir, { recursive:true });
    const dims = aspectDimsForDraft(args && args.res, args && args.aspect);
    // AUTOMATIC timeline: scenes use their REAL timeline.txt times (start/end from
    // the transcript windows), never a uniform 8s. Pauses between sentences are HELD by the previous image — never a black screen.
    const audioDurSec = Math.max(0, Number((args && args.audioDur) || 0));
    let scenes = ((args && args.scenes) || []).slice().sort(function(a,b){return (Number(a.start||0)-Number(b.start||0));}).map(function(sc, i, arr){
      var st = Math.max(0, Number(sc.start||0));
      var en = Number(sc.end||0);
      if(!(en>st)){ var nx = arr[i+1]; en = nx ? Math.max(st+0.5, Number(nx.start||st+8)) : st+8; }
      // FIX 2026-11-26 (images not sentence-wise in CapCut — black gaps): scenes ended at the last spoken word, so every pause between sentences showed a BLACK screen. Each scene now HOLDS until the next scene starts; the last scene holds to the audio end. Captions keep real word times — only images hold.
      var nx2 = arr[i+1];
      if(nx2 && Number(nx2.start||0) > en) en = Number(nx2.start||0);
      if(!nx2 && audioDurSec > en) en = audioDurSec;
      return { name: sc.name, start: st, end: en, text: sc.text||'', effect: sc.effect||'none', atmo: sc.atmo||'none', trans: sc.trans||'cut', grade: sc.grade||null, motion: sc.motion||null, isMotionVideo: !!sc.isMotionVideo, natW: sc.natW||0, natH: sc.natH||0 };
    });
    let images = (args && args.images) || [];
    const captions = (args && args.captions) || [];
    // PRE-EXPORT VERIFICATION (user 2026-11-26 03:42): EVERY scene checked sentence-wise BEFORE anything is written — image at its sentence's exact time, lasting exactly as long as the sentence, no gaps, no overlaps, draft duration = audio duration, captions inside the scene windows. Safe auto-corrections only (hold/extend to next scene start, first/last scene to 0 / audio end, tiny overlaps ≤0.5s trimmed to next scene start); anything else STOPS the export with the failing scene + time listed.
    const _pre = capcutVerifySceneTiming(scenes, images, captions, base, audioDurSec);
    if(!_pre.ok){ try{ fs.rmSync(draftFolder, { recursive: true, force: true }); }catch(e){} return { ok:false, error: 'CapCut draft nahi bana — verification fail (' + _pre.failures.length + ' problem): ' + _pre.failures.slice(0, 5).join(' | ') + (_pre.failures.length > 5 ? ' …' : '') + ' — fix the listed scene(s) first (re-transcribe / re-generate the listed image), phir Open in Video Editor dabao.' }; }
    if(_pre.scenes) scenes = _pre.scenes;
    /* FIX 2026-11-26 (empty-window auto-correction): the preflight may drop
       an empty scene - its image must not reach the draft builder, or it
       lands in missingSources and fail-closes the whole export. Drop it
       here (already noted in _pre.autoCorrected); every other image still
       pairs to its scene by scene-NN name only. */
    var _keptNames={}; scenes.forEach(function(sc){ var _n=capcutSafeName(String(sc.name||'')); if(_n)_keptNames[_n]=true; });
    images=images.filter(function(im){ return _keptNames[capcutSafeName(String(im.name||''))]; });
    const _verification = { scenes: _pre.checked, sceneFailures: 0, autoCorrected: _pre.autoCorrected.slice(), captionFailures: 0, captions: 0, captionSegments: 0, summary: _pre.summary || '' };
    const totalSec = scenes.length ? Math.max.apply(null, scenes.map((x)=> Number(x.end||0))) : 0;
    const totalUs = Math.max(1000000, Math.round(Math.max(totalSec, audioDurSec)*1000000));
    const nowSec = Math.floor(Date.now() / 1000);
    // ALL material categories a native draft carries (empty when unused).
    const mats = { videos: [], audios: [], texts: [], stickers: [], video_effects: [], material_animations: [], transitions: [], masks: [], common_masks: [], canvases: [], speeds: [], placeholder_infos: [], vocal_separations: [], sound_channel_mappings: [], smart_crops: [], manual_deformations: [], material_colors: [] };
    const metaMedia = []; // draft_meta_info.json registrations (one per medium)
    function regCompanions(kind){ var c = capcutCompanions(kind); c.mats.forEach(function(m){ mats[m.type].push(m.data); }); return c.ids; }
    function stdClip(tx, ty){ return { alpha: 1, rotation: 0, scale: { x: 1, y: 1 }, transform: { x: tx || 0, y: ty || 0 }, flip: { horizontal: false, vertical: false } }; }
    function baseSeg(trackId, materialId, startUs, durUs, compIds, renderIndex, volume, clip){
      return { id: capcutUuid(), material_id: materialId, raw_segment_id: trackId, target_timerange: { start: startUs, duration: durUs }, source_timerange: { start: 0, duration: durUs }, speed: 1, volume: volume, visible: true, reverse: false, clip: clip, render_index: renderIndex, track_render_index: 0, track_attribute: 0, extra_material_refs: compIds || [], common_keyframes: [], keyframe_refs: [] };
    }
    const videoTrackId = capcutUuid(), audioTrackId = capcutUuid(), textTrackId = capcutUuid(), effectTrackId = capcutUuid(), overlayTrackId = capcutUuid();
    // --- videos (photos): scene images copied into the draft (self-contained) ---
    const videoSegs = [];
    let motionCount = 0; // APEX IMAGE TO VIDEO (2026-11-26): scene motion videos placed as video materials
    const missingSources = []; // scene images requested but not found in the staging folder
    images.forEach(function(im, i){
      const fname = capcutSafeName(String(im.name || ('scene-' + String(i + 1).padStart(2, '0') + '.jpg')));
      // FIX 2026-11-26: pair image to scene BY NAME (scene-NN.jpg), not by position — a missing/reordered image used to shift every later scene onto the wrong window.
      var _scByName = null; for(var _si=0;_si<scenes.length;_si++){ if(scenes[_si] && scenes[_si].name === fname){ _scByName = scenes[_si]; break; } }
      // PRE-EXPORT VERIFICATION (user 2026-11-26 03:42): pair by scene-NN NAME only — the old positional fallback scenes[i] silently put an image on the WRONG sentence's window whenever a name did not match. A name that matches no scene is a missing image, never a neighbour's window.
      if(!_scByName){ missingSources.push(fname + ' — no matching scene window (file name must be scene-NN.jpg for a still image or scene-NN.mp4 for a motion video, matching a sentence window)'); return; }
      const sc = _scByName;
      // APEX IMAGE TO VIDEO (2026-11-26): a scene motion video (scene-NN.mp4) is a VIDEO material in assets/video/, not a photo in assets/image/ — same scene window, same hold rule, muted like every scene clip.
      const _isMv = /\.(mp4|webm|mov|m4v)$/i.test(fname);
      const src = path.join(base, 'images', fname);
      const dst = _isMv ? path.join(draftFolder, 'assets', 'video', fname) : path.join(imgDir, fname);
      if (_isMv) { try { fs.mkdirSync(path.join(draftFolder, 'assets', 'video'), { recursive: true }); } catch (e) {} motionCount++; }
      // FIX 2026-11-26: media paths are ABSOLUTE (native CapCut drafts store
      // absolute paths). Relative paths broke in real CapCut — it re-homes the
      // draft into a name-based folder and copies only the JSONs, so
      // "assets/image/..." resolves against a folder with no media (user:
      // 7/123 linked, scene-12..17.jpg + audio "Media lost"). Absolute paths
      // keep pointing at the copied files even if CapCut copies the JSONs
      // elsewhere — and the folder is now named after the draft, so CapCut
      // has no reason to re-home it at all.
      const abs = dst;
      let copied = false, copyErr = '';
      try{ if (fs.existsSync(src)){ fs.copyFileSync(src, dst); copied = true; } else { copyErr = 'source file not found in project folder: ' + src; } }catch(e){ copyErr = 'copy failed: ' + (e && e.message ? e.message : e); }
      if (!copied) { missingSources.push(fname + ' — ' + (copyErr || 'copy failed')); return; } // missing file: no material, no segment — fail-closed below, CapCut never sees a broken draft
      const id = capcutUuid();
      const durUs = Math.max(100000, Math.round(((Number(sc.end || 0) - Number(sc.start || 0)) || 5) * 1000000));
      const startUs = Math.round((Number(sc.start || 0)) * 1000000);
      const dim = _isMv ? { w: (Number(sc.natW || 0) || dims.w), h: (Number(sc.natH || 0) || dims.h) } : (capcutImageDims(dst) || { w: dims.w, h: dims.h });
      const compIds = regCompanions('video');
      // FIX 2026-11-28 (M29 CapCut-draft base audio): a brand video's own sound
      // was lost in the CapCut draft — every scene clip was written muted
      // (has_audio:false, volume 0) while the MP4 export kept the audio. When
      // the caller flags this a brand-video project, a motion-video scene IS
      // the outside video, so its embedded audio plays in CapCut: has_audio
      // true + volume (0 when the V1 track is muted). Still images and
      // non-brand motion videos are untouched (has_audio false, volume 0).
      var _baseAud = _isMv && !!(args && args.brandVideo);
      var _bvRaw = (args && args.baseVolume != null) ? Number(args.baseVolume) : 1;
      var _baseVol = _baseAud ? (isFinite(_bvRaw) ? Math.max(0, Math.min(1, _bvRaw)) : 1) : 0;
      const mat = { id: id, path: abs, file_path: abs, material_name: fname, type: _isMv ? 'video' : 'photo', duration: durUs, width: dim.w, height: dim.h, category_id: '', category_name: 'local', check_flag: 7,
        crop: { lower_left_x: 0, lower_left_y: 1, lower_right_x: 1, lower_right_y: 1, upper_left_x: 0, upper_left_y: 0, upper_right_x: 1, upper_right_y: 0 },
        has_audio: _baseAud, extra_type_option: 0, formula_id: '', freeze: null, intensifies_audio_path: '', intensifies_path: '', is_ai_generate_content: false, is_copyright: false, is_text_edit_overdub: false, is_unified_beauty_mode: false, local_id: '', local_material_id: '', material_url: '', media_path: '', object_locked: null, origin_material_id: '', request_id: '', reverse_path: '', source_platform: 0,
        stable: { matrix_path: '', stable_level: 0, time_range: { duration: 0, start: 0 } }, team_id: '',
        video_algorithm: { algorithms: [], deflicker: null, motion_blur_config: null, noise_reduction: null, path: '', quality_enhance: null, time_range: null } };
      mats.videos.push(mat);
      const seg = baseSeg(videoTrackId, id, startUs, durUs, compIds, 14000, _baseVol, stdClip(0, 0));
      seg.enable_adjust = true; seg.enable_color_curves = true; seg.enable_color_match_adjust = false; seg.enable_color_wheels = true; seg.enable_lut = true; seg.enable_smart_color_adjust = false; seg.is_loop = false; seg.cartoon = false; seg.intensifies_audio = false; seg.last_nonzero_volume = 1; seg.uniform_scale = { on: true, value: 1 }; seg.group_id = '';
      videoSegs.push(seg);
      const entry = capcutMetaEntry({ path: abs, name: fname, kind: _isMv ? 'video' : 'photo', durationUs: _isMv ? durUs : 5000000, width: dim.w, height: dim.h });
      metaMedia.push(entry); mat.local_material_id = entry.id;
    });
    // --- reaction overlay videos (Shorts/Reaction mode): own video track, PiP ---
    // Position/size/timing come from the APEX preview (per-scene drag position at
    // the clip start); the clip is muted, like the preview + export. Shape
    // (Circle/Frame) cannot be encoded in the undocumented draft schema, so the
    // exact shape is written into timeline.txt for one tap in CapCut.
    const reactionTrackId = capcutUuid();
    const reactionSegs = [];
    ((args && args.reactions) || []).forEach(function(rx){
      if (!rx || (!rx.buffer && !rx.name)) return;
      const rxName = capcutSafeName(rx.name || 'reaction.mp4');
      const rxDir = path.join(draftFolder, 'assets', 'video');
      let rxDst = path.join(rxDir, rxName);
      const rxRel = rxDst; // FIX 2026-11-26: absolute path to the copied file (see image fix above)
      try{
        fs.mkdirSync(rxDir, { recursive: true });
        if (rx.buffer) { fs.writeFileSync(rxDst, Buffer.from(rx.buffer)); }
        else { const alt = path.join(base, 'reactions', rxName); if (fs.existsSync(alt)) fs.copyFileSync(alt, rxDst); else return; }
      }catch(e){ return; }
      const rxStart = Math.max(0, Number(rx.start || 0));
      const rxEnd = Number(rx.end || 0);
      if (!(rxEnd > rxStart)) return;
      const rxDurUs = Math.round((rxEnd - rxStart) * 1000000);
      const rxStartUs = Math.round(rxStart * 1000000);
      const rxW = Number(rx.natW || 0) || dims.w, rxH = Number(rx.natH || 0) || dims.h;
      const id = capcutUuid();
      const compIds = regCompanions('video');
      const mat = { id: id, path: rxRel, file_path: rxRel, material_name: rxName, type: 'video', duration: rxDurUs, width: rxW, height: rxH, category_id: '', category_name: 'local', check_flag: 7,
        crop: { lower_left_x: 0, lower_left_y: 1, lower_right_x: 1, lower_right_y: 1, upper_left_x: 0, upper_left_y: 0, upper_right_x: 1, upper_right_y: 0 },
        has_audio: false, extra_type_option: 0, formula_id: '', freeze: null, intensifies_audio_path: '', intensifies_path: '', is_ai_generate_content: false, is_copyright: false, is_text_edit_overdub: false, is_unified_beauty_mode: false, local_id: '', local_material_id: '', material_url: '', media_path: '', object_locked: null, origin_material_id: '', request_id: '', reverse_path: '', source_platform: 0,
        stable: { matrix_path: '', stable_level: 0, time_range: { duration: 0, start: 0 } }, team_id: '',
        video_algorithm: { algorithms: [], deflicker: null, motion_blur_config: null, noise_reduction: null, path: '', quality_enhance: null, time_range: null } };
      mats.videos.push(mat);
      var rxOw = dims.w * ((Number(rx.size || 50)) / 100), rxOh = rxOw * (rxH / rxW);
      if (rxOh > dims.h) { rxOh = dims.h; rxOw = rxOh * (rxW / rxH); }
      if (String(rx.shape || 'box') === 'circle') { var rxS = Math.min(rxOw, rxOh); rxOw = rxS; rxOh = rxS; }
      var rxCx = (rx.x != null ? Number(rx.x) : 50), rxCyTop = 100 - (rx.y != null ? Number(rx.y) : 50);
      var rxClip = { alpha: 1, rotation: 0, scale: { x: rxOw / dims.w, y: rxOh / dims.h }, transform: { x: (rxCx - 50) / 50, y: (rxCyTop - 50) / 50 }, flip: { horizontal: false, vertical: false } };
      const seg = baseSeg(reactionTrackId, id, rxStartUs, rxDurUs, compIds, 14500, 0, rxClip);
      seg.enable_adjust = true; seg.enable_color_curves = true; seg.enable_color_match_adjust = false; seg.enable_color_wheels = true; seg.enable_lut = true; seg.enable_smart_color_adjust = false; seg.is_loop = false; seg.cartoon = false; seg.intensifies_audio = false; seg.last_nonzero_volume = 1; seg.uniform_scale = { on: true, value: 1 }; seg.group_id = '';
      reactionSegs.push(seg);
      const entry = capcutMetaEntry({ path: rxRel, name: rxName, kind: 'video', durationUs: rxDurUs, width: rxW, height: rxH });
      metaMedia.push(entry); mat.local_material_id = entry.id;
    });
    // --- audios: voiceover + background music, full timeline each ---
    const audioSegs = [];
    const audioErrors = []; // FIX 2026-11-26: audio write failures fail the export (see fail-closed below)
    function addAudioTrack(buffer, name, volume){
      if (!buffer) return;
      const aName = String(name || 'audio.mp3').replace(/[^a-zA-Z0-9-_.]/g, '_');
      const aDst = path.join(audDir, aName);
      const aRel = aDst; // FIX 2026-11-26: absolute path to the copied file (see image fix above)
      try{ fs.writeFileSync(aDst, Buffer.from(buffer)); }catch(e){ audioErrors.push(aName + ' — audio write failed: ' + (e && e.message ? e.message : e)); return; }
      const aid = capcutUuid();
      const compIds = regCompanions('audio');
      const mat = { id: aid, path: aRel, file_path: aRel, name: aName, duration: totalUs, type: 'extract_music', category_id: '', category_name: 'local', check_flag: 1, music_id: '', request_id: '', source_platform: 0, team_id: '', text_id: '', tone_category_id: '', tone_category_name: '', tone_effect_id: '', tone_effect_name: '', tone_platform: '', tone_second_category_id: '', tone_second_category_name: '', tone_speaker: '', tone_type: '', wave_points: [], local_material_id: '' };
      mats.audios.push(mat);
      audioSegs.push(baseSeg(audioTrackId, aid, 0, totalUs, compIds, 11000, volume, null)); // FIX 2026-11-26 (CapCut timeline layers missing): audio segments MUST have clip:null — capcut-cli docs: setting clip:{...} on audio crashes CapCut. Video/text keep their clip object.
      const entry = capcutMetaEntry({ path: aRel, name: aName, kind: 'music', durationUs: totalUs, width: 0, height: 0 });
      metaMedia.push(entry); mat.local_material_id = entry.id;
    }
    if (args && args.audio && args.audio.buffer) addAudioTrack(args.audio.buffer, args.audio.name || 'audio.mp3', 1);
    if (args && args.music && args.music.buffer) addAudioTrack(args.music.buffer, args.music.name || 'music.mp3', 0.25);
    // --- texts (captions): JSON-in-JSON content, APEX caption style carried over ---
    // CAPTION FIDELITY (user 2026-11-25: APEX caption = CapCut caption, same-to-same).
    // Every APEX caption setting is written into the draft: text (uppercased when
    // the preset says so), font (resolved .ttf path, or recorded fallback),
    // size, text colour, background box/pill/bubble, outline (border), glow
    // (shadow), alignment, position. Word-by-word highlight — APEX shows the
    // full phrase with the spoken word in the highlight colour — is reproduced
    // exactly with ONE text segment PER WORD: same full phrase, that word's
    // time range, that word in the highlight colour. Position / size /
    // alignment math is UNCHANGED from the working version.
    const capColor = String((args && args.capColor) || '#FFFFFF');
    const capRgb = capcutHexRgb(capColor);
    const capPreset = (args && args.capPreset) || {};
    const capBg = String(capPreset.bg || 'none');
    const capUpper = !!capPreset.upper;
    const capStroke = !!capPreset.stroke;
    const capHlColor = String((args && args.capHlColor) || capPreset.hl || ((capColor.toUpperCase() === '#FFD21F') ? '#FFFFFF' : '#FFD21F'));
    const capHlRgb = capcutHexRgb(capHlColor);
    const capFontName = String((args && args.capFont) || (capPreset.font || 'Poppins'));
    const capFontResolved = capcutResolveFont(capFontName);
    const capBgFields = capcutCapBg(capBg);
    const textSegs = [];
    var capChunkCount = 0;
    var capStyleReport = { preset: String(capPreset.id || ''), presetName: String(capPreset.name || ''), font: capFontName, fontResolvedPath: capFontResolved ? capFontResolved.path : null, fontFallbackToCapCutDefault: !capFontResolved, color: capColor, highlightColor: capHlColor, sizeApex: Number((args && args.capSize) || 46), background: capBg, stroke: capStroke, upper: capUpper, glow: (capBg === 'glow'), chunks: 0, segments: 0, wordSegments: 0, phraseSegments: 0, notes: [] };
    if (!capFontResolved) capStyleReport.notes.push('Font ' + capFontName + ' is a webfont in APEX, not installed on this PC - CapCut uses its default font for captions. Install ' + capFontName + ' (.ttf) in the Windows Fonts folder to get the exact font in CapCut.');
    if (capBg === 'bar') capStyleReport.notes.push('Preset background is a full-width BAR in APEX - CapCut has no full-width text background, closest is a solid box background (same colour/alpha).');
    if (capBgFields) capStyleReport.notes.push('Background uses CapCut native background_* fields (background_style 1 = solid box) - confirm on first real CapCut open; if the box does not show, it is a background_style enum difference, text itself is unaffected.');
    // CAPTION SIZE LOCK (user 2026-11-26, real Windows test: CapCut captions came out
    // bigger/smaller than the APEX-set size). Root cause: the draft wrote
    // force_apply_line_max_width:false, so a caption line wider than line_max_width
    // was NOT wrapped at fixed size — CapCut auto-fit it (shrank the font to fit one
    // line). 4-word chunks vary a lot in width, so long chunks shrank and short ones
    // stayed full size. Fix: force_apply_line_max_width:true wraps long captions at
    // line_max_width at the SAME font size, never shrinking. line_max_width matches
    // APEX Fast Render's own wrap (0.88 landscape / 0.92 portrait). text_size /
    // initial_scale / inner_padding are native CapCut 6.4.0 text fields (a real native
    // draft carries text_size = 2x font_size) so CapCut re-derives nothing on open.
    var _lmw = ((args && (args.aspect === '9:16' || args.aspect === '3:4')) ? 0.92 : 0.88);
    captions.forEach(function(c){
      var rawText = String(c.text || '');
      if (!rawText.trim()) return;
      capChunkCount++;
      var text = capUpper ? rawText.toUpperCase() : rawText;
      var _cx = (c.x != null ? Number(c.x) : 50), _cy = (c.y != null ? Number(c.y) : (Number((args && args.capPos)) || 82));
      var _cyTop = 100 - _cy + 4; // centre of the caption, % from the top
      var _fs = Math.max(8, Math.min(30, Math.round((((Number(c.size) || Number((args && args.capSize)) || 46) / 46) * 15))));
      var _col = c.color ? capcutHexRgb(c.color) : capRgb;
      var _align = (c.align === 'left' || _cx < 40) ? 0 : (c.align === 'right' || _cx > 60) ? 2 : 1;
      var _words = (c.words || []).filter(function(w){ return w && w.word && Number(w.end) > Number(w.start); });
      var _parts = [];
      if (_words.length){
        var _cursor = 0;
        _words.forEach(function(w){
          var _wText = capUpper ? String(w.word).toUpperCase() : String(w.word);
          var _wi = text.indexOf(_wText, _cursor);
          if (_wi < 0) _wi = _cursor;
          var _we = Math.min(text.length, _wi + _wText.length);
          _parts.push({ start: Number(w.start), end: Number(w.end), active: [_wi, _we] });
          _cursor = _we;
        });
      } else {
        _parts.push({ start: Number(c.start || 0), end: Number(c.end || 0), active: null });
      }
      _parts.forEach(function(_pt){
        var _durUs = Math.max(100000, Math.round(((_pt.end - _pt.start) || 1) * 1000000));
        var _startUs = Math.round(_pt.start * 1000000);
        var _ranges = [{ start: 0, end: text.length, color: _col }];
        if (_pt.active){
          _ranges = [];
          var _a0 = _pt.active[0], _a1 = _pt.active[1];
          if (_a0 > 0) _ranges.push({ start: 0, end: _a0, color: _col });
          _ranges.push({ start: _a0, end: _a1, color: capHlRgb });
          if (_a1 < text.length) _ranges.push({ start: _a1, end: text.length, color: _col });
        }
        var tid = capcutUuid();
        var mat = { id: tid, type: 'text', content: capcutTextContent(text, _fs, _col, { ranges: _ranges, fontPath: capFontResolved ? capFontResolved.path : null, stroke: capStroke }), alignment: _align, font_size: _fs, text_color: (c.color || capColor), typesetting: 0, letter_spacing: 0, line_spacing: 0.02, line_feed: 1, line_max_width: _lmw, force_apply_line_max_width: true, check_flag: (capBgFields || capStroke || capFontResolved) ? 15 : 7, fixed_width: -1, fixed_height: -1, text_size: _fs * 2, initial_scale: 1, inner_padding: -1 };
        if (capFontResolved){ mat.font_path = capFontResolved.path; mat.font_name = capFontName; mat.fonts = [{ id: capcutUuid(), path: capFontResolved.path, title: capFontName, resource_id: '', category_id: '', category_name: '', effect_id: '', file_uri: '', request_id: '', source_platform: 0, team_id: '', third_resource_id: '' }]; }
        if (capBgFields) Object.assign(mat, capBgFields);
        if (capStroke){ mat.border_color = '#000000'; mat.border_width = 0.08; mat.border_alpha = 1; }
        if (capBg === 'glow'){ mat.has_shadow = true; mat.shadow_color = capColor; mat.shadow_alpha = 0.9; mat.shadow_angle = -45; mat.shadow_distance = 2; mat.shadow_smoothing = 0.45; mat.shadow_point = { x: 0.6363961030678928, y: -0.6363961030678928 }; }
        mats.texts.push(mat);
        const compIds = regCompanions('text');
        textSegs.push(baseSeg(textTrackId, tid, _startUs, _durUs, compIds, 15000, 1, stdClip((_cx - 50) / 50, (_cyTop - 50) / 50)));
        capStyleReport.segments++;
        if (_pt.active) capStyleReport.wordSegments++; else capStyleReport.phraseSegments++;
      });
    });
    capStyleReport.chunks = capChunkCount;
    try{ args._capStyleReport = capStyleReport; fs.mkdirSync(path.join(base, 'captions'), { recursive: true }); fs.writeFileSync(path.join(base, 'captions', 'caption-style.json'), JSON.stringify(capStyleReport, null, 2), 'utf8'); }catch(e){}
    // PRE-EXPORT VERIFICATION — captions (user 2026-11-26 03:43): caption SIZE + PATTERN must land in CapCut exactly as set in APEX. Verifies the written text materials + caption-style.json against the active preset — font, size, colour, highlight, background, position, wrap-instead-of-shrink. The size lock + per-preset highlight are NOT changed here, only verified.
    const _capPre = capcutVerifyCaptionStyle({ args: args, capStyleReport: capStyleReport, textMats: mats.texts, textSegs: textSegs, captions: captions, styleJsonPath: path.join(base, 'captions', 'caption-style.json') });
    if(!_capPre.ok){ try{ fs.rmSync(draftFolder, { recursive: true, force: true }); }catch(e){} return { ok:false, error: 'CapCut draft nahi bana — caption verification fail (' + _capPre.failures.length + ' problem): ' + _capPre.failures.slice(0, 5).join(' | ') + (_capPre.failures.length > 5 ? ' …' : '') + ' — APEX me caption preset/size dobara set karo, phir Open in Video Editor dabao.' }; }
    _verification.captions = _capPre.checkedChunks; _verification.captionSegments = _capPre.checkedMaterials;
    _verification.captionStyle = { preset: capStyleReport.preset, font: capStyleReport.font, size: capStyleReport.sizeApex, color: capStyleReport.color, highlight: capStyleReport.highlightColor, background: capStyleReport.background };
    _verification.summary = _verification.scenes + '/' + _verification.scenes + ' scenes verified — 100% match' + (_verification.autoCorrected.length ? ' — auto-corrected: ' + _verification.autoCorrected.slice(0, 3).join('; ') : '');
    // --- transitions: attached to the FIRST segment of each pair (CapCut rule) ---
    const transDurUs = Math.max(100000, Math.min(1500000, Math.round(((Number((args && args.transDur)) || 0.4) * 1000000))));
    scenes.forEach(function(sc, i){
      if (i === 0 || !videoSegs[i - 1]) return;
      const t = CAPCUT_TRANSITIONS[String(sc.trans || '').toLowerCase()] || null;
      if (!t) return;
      const tid = capcutUuid();
      mats.transitions.push({ id: tid, type: 'transition', name: t.name, effect_id: t.effect_id, resource_id: t.resource_id, duration: transDurUs, is_overlap: !!t.is_overlap, category_id: '', category_name: '', platform: 'cc' });
      videoSegs[i - 1].extra_material_refs.push(tid);
    });
    // --- effects: one effect-track segment per scene, global scope, scene timerange ---
    const effectSegs = [];
    const fxIntensity = (args && args.fxIntensity != null) ? Math.max(0, Math.min(1, Number(args.fxIntensity) / 100)) : 0.75;
    scenes.forEach(function(sc, i){
      const seg = videoSegs[i]; if (!seg) return;
      [sc.effect, sc.atmo].forEach(function(fxName){
        const fx = CAPCUT_EFFECTS[String(fxName || '').toLowerCase()];
        if (!fx) return;
        const mid = capcutUuid();
        mats.video_effects.push({ adjust_params: [{ name: 'intensity', default_value: 0.7, value: 0.7 }], apply_target_type: 2, apply_time_range: null, category_id: '', category_name: '', common_keyframes: [], disable_effect_faces: [], effect_id: fx.effect_id, formula_id: '', id: mid, name: fx.name, platform: 'all', render_index: 11000, resource_id: fx.resource_id, source_platform: 0, time_range: null, track_render_index: 0, type: 'video_effect', value: fxIntensity, version: '' });
        effectSegs.push({ id: capcutUuid(), material_id: mid, raw_segment_id: effectTrackId, target_timerange: { start: seg.target_timerange.start, duration: seg.target_timerange.duration }, source_timerange: { start: 0, duration: seg.target_timerange.duration }, speed: 1, volume: 1, visible: true, reverse: false, clip: null, render_index: 11000, track_render_index: 0, track_attribute: 0, extra_material_refs: [], common_keyframes: [], keyframe_refs: [] });
      });
    });
    // --- intro animations (FIX 2026-11-26: APEX entrance effects -> CapCut) ---
    // One sticker_animation container per clip, intro slot only (type 'in',
    // start 0, duration = the user's transDur). A clip gets an intro OR a
    // cross-clip transition, never both for the same effect.
    const introAnims = [];
    scenes.forEach(function(sc, i){
      const seg = videoSegs[i]; if (!seg) return;
      const a = CAPCUT_INTRO_ANIMS[String(sc.trans || '').toLowerCase()];
      if (!a) return;
      const segDurUs = seg.target_timerange.duration;
      const aDurUs = Math.max(100000, Math.min(transDurUs, segDurUs - 33333));
      if (!(aDurUs > 0)) return;
      const cid = capcutUuid();
      mats.material_animations.push({ animations: [{ anim_adjust_params: null, category_id: a.category_id, category_name: a.category_id, duration: aDurUs, id: a.effect_id, material_type: 'video', name: a.name, panel: 'video', path: '', platform: 'all', request_id: '', resource_id: a.resource_id, source_platform: 1, start: 0, third_resource_id: a.third_resource_id, type: 'in' }], id: cid, multi_language_current: 'none', type: 'sticker_animation' });
      seg.extra_material_refs.push(cid);
      introAnims.push({ scene: i + 1, apexTrans: String(sc.trans || ''), capcutAnim: a.name, nearest: !!a.nearest, durUs: aDurUs });
    });
    // --- motion + colour-grade keyframes (FIX 2026-11-26: APEX effects -> CapCut) ---
    // CapCut expresses per-clip motion/grade as segment.common_keyframes (verified:
    // capcut-cli src/decorators.ts PROPERTY_MAP + docs/draft-schema/03-keyframes-
    // and-animations.md). Motion keyframes DO render; alpha keyframes do NOT, so
    // fades are never written as keyframes (they are intro animations above).
    // Grade offsets are pre-computed by the renderer from combinedFilter (colour
    // grade + atmosphere filter + adjust + retouch): saturation/contrast/brightness
    // in -1..1. sepia / hue-rotate have NO CapCut keyframe property — reported in
    // timeline.txt + effectsReport, never faked.
    const kbMode = String((args && args.kenburns) || 'off').toLowerCase();
    const gradeKfCount = { lists: 0 };
    const gradeUnmapped = [];
    const transUnmapped = [];
    scenes.forEach(function(sc, i){
      const seg = videoSegs[i]; if (!seg) return;
      const durUs = seg.target_timerange.duration;
      var lists = [];
      function kfList(propType, v0, v1, curve){
        lists.push({ id: capcutUuid(), keyframe_list: [
          { curveType: curve || 'Line', graphID: '', left_control: { x: 0, y: 0 }, right_control: { x: 0, y: 0 }, id: capcutUuid(), time_offset: 0, values: [v0] },
          { curveType: curve || 'Line', graphID: '', left_control: { x: 0, y: 0 }, right_control: { x: 0, y: 0 }, id: capcutUuid(), time_offset: Math.max(1, durUs - 1), values: [v1] }
        ], material_id: '', property_type: propType });
      }
      var mo = sc.motion || {};
      var z = ((mo.zoom != null ? Number(mo.zoom) : 100) || 100) / 100;
      var s0 = z, s1 = z;
      if (kbMode === 'in'){ s1 = z * 1.08; } else if (kbMode === 'out'){ s0 = z * 1.08; }
      if (Math.abs(s0 - 1) > 0.001 || Math.abs(s1 - 1) > 0.001) kfList('UNIFORM_SCALE', capcutRound6(s0), capcutRound6(s1), kbMode === 'off' ? 'Line' : 'Smooth');
      var px = ((mo.x != null ? Number(mo.x) : 0) || 0) / 50, py = ((mo.y != null ? Number(mo.y) : 0) || 0) / 50;
      if (Math.abs(px) > 0.001) kfList('KFTypePositionX', capcutRound6(px), capcutRound6(px));
      if (Math.abs(py) > 0.001) kfList('KFTypePositionY', capcutRound6(py), capcutRound6(py));
      var rt = ((mo.rot != null ? Number(mo.rot) : 0) || 0);
      if (Math.abs(rt) > 0.01) kfList('KFTypeRotation', capcutRound6(rt), capcutRound6(rt));
      var g = sc.grade || {};
      function gk(prop, v){ if (v != null && isFinite(v) && Math.abs(v) > 0.005) kfList(prop, capcutRound6(Math.max(-1, Math.min(1, v))), capcutRound6(Math.max(-1, Math.min(1, v)))); }
      gk('KFTypeSaturation', g.sat); gk('KFTypeContrast', g.con); gk('KFTypeBrightness', g.bri);
      if (g.sepia && Math.abs(g.sepia) > 0.01) gradeUnmapped.push('Scene ' + (i + 1) + ': sepia ' + Math.round(g.sepia * 100) + '% has no CapCut equivalent — closest is Filter > Retro in CapCut');
      if (g.hue && Math.abs(g.hue) > 0.5) gradeUnmapped.push('Scene ' + (i + 1) + ': hue-rotate ' + Math.round(g.hue) + ' deg has no CapCut equivalent');
      if (args && args.chroma) gradeUnmapped.push('Chroma key (green screen) has no CapCut draft equivalent — apply Chroma Key by hand in CapCut (Effects > Chroma Key)');
      var tr = String(sc.trans || '').toLowerCase();
      if (tr === 'fadeout') transUnmapped.push('Scene ' + (i + 1) + ": transition 'Fade Out' is an exit fade (the scene fades out at its end) — CapCut has no verified outro-animation id in this draft, so apply a Fade Out outro by hand in CapCut (clip Animation > Outro)");
      else if (tr && tr !== 'cut' && tr !== 'dynamic' && !CAPCUT_INTRO_ANIMS[tr] && !CAPCUT_TRANSITIONS[tr]) transUnmapped.push('Scene ' + (i + 1) + ": transition '" + tr + "' has no CapCut equivalent — the scene cuts in with no entrance effect");
      var at = String(sc.atmo || '').toLowerCase();
      if (at && at !== 'none' && !CAPCUT_EFFECTS[at]) gradeUnmapped.push('Scene ' + (i + 1) + ": atmosphere '" + at + "' has no CapCut equivalent — apply the closest effect by hand in CapCut (Effects tab)");
      if (lists.length){ seg.common_keyframes = lists; gradeKfCount.lists += lists.length; }
    });
    // --- text overlay (FIX 2026-11-26): APEX preview shows the user's text overlay
    // on every scene (top-centre, 8% from top) — write it as one full-timeline text
    // segment so CapCut shows the same text. (The emoji sticker has no CapCut
    // resource id — reported below, never faked.)
    const overlaySegs = [];
    const tov = (args && args.textOverlay) || null;
    if (tov && tov.on && String(tov.text || '').trim()){
      var _ovText = String(tov.text || '').trim();
      var _ovFs = Math.max(8, Math.min(30, Math.round((((Number(tov.size) || 48) / 46) * 15))));
      var _ovRgb = capcutHexRgb(String(tov.color || '#FFFFFF'));
      var _ovTid = capcutUuid();
      mats.texts.push({ id: _ovTid, type: 'text', content: capcutTextContent(_ovText, _ovFs, _ovRgb, { ranges: [{ start: 0, end: _ovText.length, color: _ovRgb }], fontPath: capFontResolved ? capFontResolved.path : null, stroke: false }), alignment: 1, font_size: _ovFs, text_color: String(tov.color || '#FFFFFF'), typesetting: 0, letter_spacing: 0, line_spacing: 0.02, line_feed: 1, line_max_width: 0.88, force_apply_line_max_width: true, check_flag: capFontResolved ? 15 : 7, fixed_width: -1, fixed_height: -1, text_size: _ovFs * 2, initial_scale: 1, inner_padding: -1 });
      if (capFontResolved){ var _ovMat = mats.texts[mats.texts.length - 1]; _ovMat.font_path = capFontResolved.path; _ovMat.font_name = capFontName; _ovMat.fonts = [{ id: capcutUuid(), path: capFontResolved.path, title: capFontName, resource_id: '', category_id: '', category_name: '', effect_id: '', file_uri: '', request_id: '', source_platform: 0, team_id: '', third_resource_id: '' }]; }
      overlaySegs.push(baseSeg(overlayTrackId, _ovTid, 0, totalUs, regCompanions('text'), 14500, 1, stdClip(0, -0.84)));
    }
    const tracks = [];
    if (videoSegs.length) tracks.push({ id: videoTrackId, type: 'video', name: 'video', attribute: 0, flag: 0, is_default_name: true, segments: videoSegs });
    if (reactionSegs.length) tracks.push({ id: reactionTrackId, type: 'video', name: 'reaction', attribute: 0, flag: 0, is_default_name: true, segments: reactionSegs });
    if (audioSegs.length) tracks.push({ id: audioTrackId, type: 'audio', name: 'audio', attribute: 0, flag: 0, is_default_name: true, segments: audioSegs });
    if (textSegs.length) tracks.push({ id: textTrackId, type: 'text', name: 'text', attribute: 0, flag: 0, is_default_name: true, segments: textSegs });
    if (overlaySegs.length) tracks.push({ id: overlayTrackId, type: 'text', name: 'text-overlay', attribute: 0, flag: 0, is_default_name: false, segments: overlaySegs });
    if (effectSegs.length) tracks.push({ id: effectTrackId, type: 'effect', name: 'effect', attribute: 0, flag: 0, is_default_name: true, segments: effectSegs });
    // FIX 2026-11-26 (fail-closed): a draft with silently dropped scenes is
    // useless — the user cannot hand-place 100+ images in CapCut. If ANY
    // requested image/audio/reaction could not be copied into the draft, do
    // NOT write the draft and do NOT launch CapCut; report exactly which
    // files are missing so they can be re-generated / re-exported first.
    if (missingSources.length || audioErrors.length){
      var _allMissing = missingSources.concat(audioErrors);
      try{ fs.rmSync(draftFolder, { recursive: true, force: true }); }catch(e){} // no orphan folder left behind (it has copied media but no JSONs)
      return { ok: false, error: 'CapCut draft nahi bana — ' + _allMissing.length + ' file(s) project folder me nahi mile / copy nahi hue: ' + _allMissing.slice(0, 5).join(' | ') + (_allMissing.length > 5 ? ' …' : '') + ' — images/audio dobara generate ya export karo, phir Open in Video Editor dabao. Project folder: ' + base };
    }
    // Modern CapCut keys: clone from the newest native draft on this PC when one
    // exists (exact-build match), otherwise safe defaults (new_version 181.0.0).
    const native = findNativeCapCutDraft(root);
    const modern = cloneModernCapCutKeys(native, draftFolder);
    const coverPath = path.join(draftFolder, 'draft_cover.jpg');
    var _coverOk = false;
    try{ var _covM = mats.videos.find(function(m){ return /\.(png|jpe?g|webp)$/i.test(String(m.path || '')); }); if (_covM) { fs.copyFileSync(_covM.path, coverPath); _coverOk = true; } }catch(e){} // APEX IMAGE TO VIDEO: cover is a still photo — a motion .mp4 must never be copied as draft_cover.jpg // FIX 2026-11-26: mats.videos[0].path is absolute now
    // FIX 2026-11-28 (M29 — motion-only cover): a brand-video project has NO still
    // photo, so no cover was ever written — yet the draft claimed cover
    // 'draft_cover.jpg' and the final link check failed the WHOLE draft (no CapCut
    // draft at all for a video-only project). Best effort: grab one frame (0.5s)
    // from the first motion video as the cover; if ffmpeg is missing the cover
    // stays empty and CapCut shows its own thumbnail.
    if (!_coverOk) { try{ var _covV = mats.videos.find(function(m){ return String(m.type || '') === 'video' && m.path; }); if (_covV) { require('child_process').execFileSync(ffmpegBin(), ['-y', '-v', 'error', '-ss', '0.5', '-i', _covV.path, '-frames:v', '1', '-q:v', '3', coverPath], { timeout: 10000, stdio: ['ignore', 'pipe', 'pipe'] }); if (fs.existsSync(coverPath) && fs.statSync(coverPath).size > 0) _coverOk = true; else { try{ fs.rmSync(coverPath, { force: true }); }catch(e){} } } }catch(e){} }
    const content = { id: draftId, name: draftName, canvas_config: { width: dims.w, height: dims.h, ratio: (args && args.aspect) || '16:9' }, ratio: (args && args.aspect) || '16:9',
      platform: { app_source: 'cc', app_version: modern.app_version || '181.0.0', os: 'win' },
      config: {}, cover: _coverOk ? 'draft_cover.jpg' : '', static_cover_image_path: '', // FIX 2026-11-25: relative like the registry entry — absolute cover broke on folder rename too (see T5a)
      // FIX 2026-11-26 (CapCut timeline layers missing — user screenshot: draft khula, media Added, preview dikha, par timeline KHAALI + total 00:00:00:00): the `//` comment above used to swallow this whole line, so draft_content.json had NO duration/fps/create_time/volume/source — CapCut could not build a timeline. These fields MUST stay on their own line, never after a `//` comment.
      create_time: nowSec, update_time: nowSec, color_space: '', mute: false, volume: 1, duration: totalUs, fps: 30, keyframe_list: [], group_container: [], free_render_index: [], free_render_index_mode_on: false, last_modified_platform: 0, source: 'apex-ai-media',
      materials: mats, tracks: tracks, extra_info: {}, version: modern.version || '4.0.0', new_version: modern.new_version || '181.0.0',
      draft_type: modern.draft_type || 0, function_assistant_info: modern.function_assistant_info || {}, is_drop_frame_timecode: !!modern.is_drop_frame_timecode, lyrics_effects: modern.lyrics_effects || [], mixed_track_mode_on: !!modern.mixed_track_mode_on, smart_ads_info: modern.smart_ads_info || {}, uneven_animation_template_info: modern.uneven_animation_template_info || {}, path: draftFolder };
    // FIX 2026-11-26 (CapCut timeline layers missing): fail-closed self-check — a `//` comment once swallowed duration/fps from this object literal and CapCut opened an empty timeline (total 00:00:00:00). Never write a draft whose top-level duration/fps are missing again.
    if (!(content.duration === totalUs && content.fps)) { try{ fs.rmSync(draftFolder, { recursive: true, force: true }); }catch(e){} return { ok:false, error: 'CapCut draft nahi bana — internal error: draft duration/fps missing (project folder ready hai: ' + base + ')' }; }
    const contentJson = JSON.stringify(content, null, 2);
    // BOTH filenames, same content: Windows loads draft_content.json, modern
    // CapCut also reads draft_info.json — either loader path finds the project.
    fs.writeFileSync(path.join(draftFolder, 'draft_content.json'), contentJson, 'utf8');
    fs.writeFileSync(path.join(draftFolder, 'draft_info.json'), contentJson, 'utf8');
    // draft_meta_info.json sidecar — THE fix for "file inaccessible": CapCut 9.1+
    // decides what media is imported from draft_materials, not from timeline paths.
    // No Timelines/ mirror is written on purpose (capcut-cli: a copied Timelines/<id>
    // keeps the donor timeline id and can make CapCut open an empty timeline).
    const entry = capcutDraftEntry(draftId, draftName, draftFolder, root, totalUs, path.join(draftFolder, 'draft_content.json'));
    const sidecar = Object.assign({}, entry, { draft_materials: [{ type: 0, value: metaMedia }] });
    fs.writeFileSync(path.join(draftFolder, 'draft_meta_info.json'), JSON.stringify(sidecar, null, 0), 'utf8');
    // FIX 2026-11-25 (user: CapCut Link-media 0/123): prove every referenced
    // file exists BEFORE CapCut is launched — never hand CapCut a broken draft.
    const verify = capcutVerifyDraftLinks(draftFolder);
    if (!verify.ok) return { ok: false, error: 'CapCut draft media link check fail — ' + verify.missing.length + ' missing: ' + verify.missing.slice(0, 5).join(' | ') + (verify.missing.length > 5 ? ' \u2026' : '') + ' — CapCut khola nahi gaya; project folder se haath se import karo: ' + base };
    // Effects report (FIX 2026-11-26): what transferred, what is nearest-match, what
    // CapCut genuinely cannot do — written into timeline.txt next to the draft so
    // the user can apply the unmapped items in 1 tap in CapCut instead of guessing.
    var effectsReport = { intros: introAnims, transitions: mats.transitions.length, effects: mats.video_effects.length, keyframeLists: gradeKfCount.lists, kenburns: kbMode, textOverlay: !!(tov && tov.on && String(tov.text || '').trim()), unmapped: gradeUnmapped.concat(transUnmapped) };
    if (args && args.sticker) effectsReport.unmapped.push('Sticker emoji has no CapCut resource id — add it by hand in CapCut (Stickers tab)');
    try{
      var _fxLines = ['\nEFFECTS IN THIS DRAFT (APEX -> CapCut, same-to-same where CapCut has the effect):',
        '- Intro animations (scene entrance): ' + introAnims.length + ' — ' + (introAnims.slice(0, 12).map(function(a){ return 'Scene ' + a.scene + ' ' + a.apexTrans + ' -> ' + a.capcutAnim + (a.nearest ? ' (nearest)' : ''); }).join('; ') || 'none') + (introAnims.length > 12 ? ' ...' : ''),
        '- Cross-clip transitions: ' + mats.transitions.length,
        '- Scene effects (effect track): ' + mats.video_effects.length,
        '- Motion / Ken Burns / colour-grade keyframe lists on clips: ' + gradeKfCount.lists + (kbMode !== 'off' ? ' (Ken Burns ' + kbMode + ')' : ''),
        '- Text overlay: ' + (effectsReport.textOverlay ? 'yes, full timeline' : 'none')];
      if (effectsReport.unmapped.length) _fxLines.push('NOT TRANSFERRED (CapCut has no equivalent — apply by hand in CapCut):\n' + effectsReport.unmapped.slice(0, 20).map(function(u){ return '  - ' + u; }).join('\n'));
      else _fxLines.push('NOT TRANSFERRED: none — every APEX effect on these scenes has a CapCut equivalent in this draft.');
      fs.appendFileSync(path.join(base, 'timeline.txt'), _fxLines.join('\n') + '\n', 'utf8');
    }catch(e){}
    return { ok: true, draftFolder: draftFolder, draftName: draftName, draftId: draftId, totalUs: totalUs, cover: coverPath, nativeCloned: !!native, missingSources: missingSources, verifiedLinks: verify.checked, verification: _verification, effectsReport: effectsReport, counts: { images: mats.videos.length, motionVideos: motionCount, audios: mats.audios.length, captions: capChunkCount, captionSegments: mats.texts.length, effects: mats.video_effects.length, transitions: mats.transitions.length, animations: introAnims.length, keyframeLists: gradeKfCount.lists, reactions: reactionSegs.length }, captionStyle: capStyleReport };
  }catch(err){ return { ok: false, error: 'Error while making the draft: ' + (err && err.message ? err.message : err) }; }
}


// ---- Open in CapCut: pehli koshish = CapCut app seedha kholo, Drafts me project load ----
// FIX 2026-11-25 (user: "Video editor package was not made: unknown"):
// Root cause, headless-verified on the exact Team exe the user downloaded
// (asar index.html 2a1f35e7): us build ke openInCapCut me `var p=ensureProject()`
// nahi tha — sceneFxOf(p,i) ne har image job par `ReferenceError: p is not defined`
// phenka, job-level catch ne use chup-chap null kar diya, files=[] ho gaya,
// pehla .then bina value ke return hua, aur doosra .then r=undefined ke saath
// "unknown" toast dikhaya. Asli reason do jagah daba tha. Is fix me:
//  (1) renderer job errors ko record karta hai aur files=[] par throw karta hai
//      (fall-through to r=undefined band), aur "unknown" ki jagah ASLI reason
//      dikhata hai; (2) bade projects (200+ images + audio = 50MB+ ek IPC call
//      me) ke liye chunked path hai — single invoke fail ho to files ek-ek karke
//      bheji jati hain, phir capcut-finish draft banata hai; (3) draft fail hone
//      par handler ok:false + draft ka asli error return karta hai (pehle ok:true
//      me chhupa diya jata tha); (4) catch ka error kabhi khaali nahi hota.
function capcutBaseFolder(projectName){
  const safe = String(projectName || 'Untitled Project').replace(/[^a-zA-Z0-9-_ ]/g, '').trim().replace(/\s+/g, '-') || 'Project';
  const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
  const base = path.join(app.getPath('downloads'), 'APEX-Editor-' + safe + '-' + stamp);
  fs.mkdirSync(path.join(base, 'images'), { recursive: true });
  fs.mkdirSync(path.join(base, 'captions'), { recursive: true });
  return base;
}
function capcutSafeName(name){
  return String(name || 'file').replace(/[^a-zA-Z0-9-_.]/g, '_');
}
function capcutWriteTextFiles(base, args){
  var _rxList = (args && (args.reactions || args.reactionMeta)) || [];
  function _rxFmt(s){ s=Number(s||0); var m=Math.floor(s/60), ss=Math.floor(s%60); return m+':'+(ss<10?'0':'')+ss; }
  var _rxNote = _rxList.length ? ('\nREACTION OVERLAY (draggable PiP in APEX preview + export — also placed as a video track in the CapCut draft):\n' + _rxList.map(function(r){ return '- ' + String(r.name||'reaction video') + ' | ' + _rxFmt(r.start) + '–' + _rxFmt(r.end) + ' | shape=' + String(r.shape||'box') + ' | position X ' + (r.x!=null?r.x:'?') + '% Y ' + (r.y!=null?r.y:'?') + '% size ' + (r.size||50) + '%' + (String(r.shape||'box')==='circle' ? ' — in CapCut: select the reaction clip > Mask > Circle to match the APEX preview' : String(r.shape||'box')==='frame' ? ' — in CapCut: add a gold border to the reaction clip to match the APEX preview' : '') + ((r.cropL||r.cropR||r.cropT||r.cropB) ? ' | Crop: left ' + Math.round((r.cropL||0)*100) + '% right ' + Math.round((r.cropR||0)*100) + '% top ' + Math.round((r.cropT||0)*100) + '% bottom ' + Math.round((r.cropB||0)*100) + '% — in CapCut: select the reaction clip > Crop to match' : ''); }).join('\n') + '\n') : '';
  if (args && args.srt) fs.writeFileSync(path.join(base, 'captions', 'captions.srt'), String(args.srt), 'utf8');
  if (args && args.captions) { try { fs.writeFileSync(path.join(base, 'captions', 'caption-positions.json'), JSON.stringify({ captionPos: args.captionPos || null, captions: args.captions }, null, 2), 'utf8'); } catch (e) {} }
  const tl = 'APEX AI MEDIA — Video Editor project\nProject: ' + String((args && args.projectName) || '') + '\nStyle: ' + String((args && args.style) || '') + '\n\nTIMELINE (scene order, scenes are already placed at these times in the CapCut draft):\n' + String((args && args.timeline) || '') + '\n\nThe CapCut draft is written + registered BEFORE CapCut opens, so it appears at the top of CapCut Home > Projects — click it, scenes are placed at the times above, audio at 0:00, captions ready.\nFallback (only if the draft does not appear): New Project > import all images from the images folder + audio > import captions/captions.srt into captions > place scenes at the times in timeline.txt.\nNOTE: CapCut draft format is reverse-engineered (no official API) — if a future CapCut build changes the format, the folder + captions.srt + timeline.txt are the reliable fallback.\n' + _rxNote;
  fs.writeFileSync(path.join(base, 'timeline.txt'), tl, 'utf8');
}
function capcutErrText(err){
  const m = err && err.message ? err.message : err;
  const s = String(m == null ? '' : m).trim();
  return s || 'unknown error';
}
// Shared finish: CapCut dhoondo -> band karo -> draft banao -> register karo -> launch karo.
// args: createCapCutDraft jaisa hi (images = [{name}], audio/music = {name, buffer} ya null).
async function capcutFinishFlow(base, args){
  const found = await findCapCutExe();
  if (found.exe) {
    const closed = await closeCapCut(found.exe);
    if (closed.wasRunning && !closed.closed) {
      return { ok: true, opened: false, needsInstall: false, launchFailed: false, folder: base, exe: found.exe, draftReady: false, error: 'CapCut band nahi ho raha — use poora band karke (taskbar se bhi) Open in Video Editor dobara dabao. Project folder ready hai: ' + base };
    }
    const draft = createCapCutDraft(base, args, found.exe);
    if (!draft.ok) {
      return { ok: false, opened: false, needsInstall: false, launchFailed: false, folder: base, exe: found.exe, draftReady: false, draftError: draft.error || 'draft fail', error: 'Draft nahi bana: ' + (draft.error || 'draft fail') + ' — project folder ready hai, CapCut me haath se import karo: ' + base };
    }
    let registered = { ok: false, registered: false };
    const roots = capcutDraftsRoots(found.exe);
    const root = roots.find((r) => { try { return fs.existsSync(r); } catch (e) { return false; } }) || path.dirname(draft.draftFolder);
    registered = registerCapCutDraft(root, draft.draftId, draft.draftName, draft.draftFolder, draft.totalUs || 0, draft.cover || '');
    const launched = await launchCapCut(found.exe);
    if (launched.ok) {
      return { ok: true, opened: true, closedCapCut: !!closed.wasRunning, folder: base, folderOpened: false, exe: found.exe, connected: true, draftReady: true, registered: !!registered.registered, draftFolder: draft.draftFolder || '', draftName: draft.draftName || '', draftError: '', registerError: registered.error || '', nativeCloned: !!draft.nativeCloned, counts: (draft && draft.counts) || null, verifiedLinks: (draft && draft.verifiedLinks) || 0, verification: (draft && draft.verification) || null, missingSources: (draft && draft.missingSources) || [] };
    }
    return { ok: true, opened: false, needsInstall: false, launchFailed: true, folder: base, exe: found.exe, draftReady: true, registered: !!registered.registered, draftFolder: draft.draftFolder || '', draftName: draft.draftName || '', draftError: '', registerError: registered.error || '', counts: (draft && draft.counts) || null, verifiedLinks: (draft && draft.verifiedLinks) || 0, verification: (draft && draft.verification) || null, missingSources: (draft && draft.missingSources) || [], error: 'Video editor was found but did not open (' + (launched.error || 'launch fail') + ') — draft likha + registered hai, CapCut khud kholo, project Home > Projects ke top par hoga.' };
  }
  return { ok: true, opened: false, needsInstall: true, folder: base, draftReady: false, error: 'The video editor was not found installed on this PC — install the video editor first (official site, free), then press Open in Video Editor again. Until then, the project folder is given.' };
}
ipcMain.handle('open-in-capcut', async (_e, args) => {
  try {
    const base = capcutBaseFolder(args && args.projectName);
    const images = (args && args.images) || [];
    for (const im of images) {
      if (!im || !im.buffer) continue;
      fs.writeFileSync(path.join(base, 'images', capcutSafeName(im.name || 'scene.jpg')), Buffer.from(im.buffer));
    }
    if (args && args.audio && args.audio.buffer) {
      fs.writeFileSync(path.join(base, capcutSafeName(args.audio.name || 'audio.mp3')), Buffer.from(args.audio.buffer));
    }
    if (args && args.music && args.music.buffer) {
      fs.writeFileSync(path.join(base, capcutSafeName(args.music.name || 'music.mp3')), Buffer.from(args.music.buffer));
    }
    if (args && args.reactions) {
      for (const rx of args.reactions) {
        if (!rx || !rx.buffer) continue;
        fs.mkdirSync(path.join(base, 'reactions'), { recursive: true });
        fs.writeFileSync(path.join(base, 'reactions', capcutSafeName(rx.name || 'reaction.mp4')), Buffer.from(rx.buffer));
      }
    }
    capcutWriteTextFiles(base, args);
    return await capcutFinishFlow(base, args);
  } catch (err) {
    return { ok: false, opened: false, folder: '', error: 'Video Editor error: ' + capcutErrText(err) };
  }
});
// Chunked path (bade projects ke liye — ek invoke me 200+ images + audio bahut
// bada ho jata hai; files ek-ek karke bhejo, phir finish karo).
ipcMain.handle('capcut-begin', async (_e, args) => {
  try {
    const base = capcutBaseFolder(args && args.projectName);
    return { ok: true, folder: base };
  } catch (err) {
    return { ok: false, folder: '', error: 'Video Editor folder nahi bana: ' + capcutErrText(err) };
  }
});
ipcMain.handle('capcut-write-file', async (_e, args) => {
  try {
    const folder = String((args && args.folder) || '');
    const rel = String((args && args.rel) || '');
    if (!folder || !rel || rel.indexOf('..') !== -1 || rel.charAt(0) === '/' || rel.charAt(0) === '\\') return { ok: false, error: 'Bad file path: ' + rel };
    const base = path.join(app.getPath('downloads'));
    if (folder.indexOf(base) !== 0) return { ok: false, error: 'Folder is not under Downloads: ' + folder };
    const parts = rel.split('/');
    if (parts.length > 2) return { ok: false, error: 'Bad file path: ' + rel };
    const dir = parts.length === 2 ? parts[0] : '';
    if (dir && dir !== 'images' && dir !== 'captions' && dir !== 'reactions') return { ok: false, error: 'Bad file folder: ' + dir };
    const name = capcutSafeName(parts[parts.length - 1]);
    if (!name) return { ok: false, error: 'Bad file name' };
    if (!args || !args.buffer) return { ok: false, error: 'No file data for: ' + rel };
    fs.mkdirSync(path.join(folder, dir), { recursive: true });
    fs.writeFileSync(path.join(folder, dir, name), Buffer.from(args.buffer));
    return { ok: true };
  } catch (err) {
    return { ok: false, error: 'File nahi likhi ja saki: ' + capcutErrText(err) };
  }
});
ipcMain.handle('capcut-finish', async (_e, meta) => {
  try {
    const folder = String((meta && meta.folder) || '');
    const base = path.join(app.getPath('downloads'));
    if (!folder || folder.indexOf(base) !== 0 || folder.indexOf('APEX-Editor-') === -1) return { ok: false, opened: false, folder: '', error: 'Bad project folder: ' + (folder || '(empty)') };
    capcutWriteTextFiles(folder, meta);
    let audio = null, music = null;
    if (meta.audioName) {
      const ap = path.join(folder, capcutSafeName(meta.audioName));
      if (fs.existsSync(ap)) audio = { name: capcutSafeName(meta.audioName), buffer: fs.readFileSync(ap) };
    }
    if (meta.musicName) {
      const mp = path.join(folder, capcutSafeName(meta.musicName));
      if (fs.existsSync(mp)) music = { name: capcutSafeName(meta.musicName), buffer: fs.readFileSync(mp) };
    }
    let reactions = null;
    if (meta.reactionNames && meta.reactionNames.length) {
      reactions = meta.reactionNames.map(function(n, i){
        const rn = capcutSafeName(n);
        const rp = path.join(folder, 'reactions', rn);
        if (!fs.existsSync(rp)) return null;
        const m = (meta.reactionMeta || [])[i] || {};
        return Object.assign({}, m, { name: rn, buffer: fs.readFileSync(rp) });
      }).filter(Boolean);
    }
    const draftArgs = Object.assign({}, meta, {
      images: ((meta.imageNames) || []).map(function(n){ return { name: capcutSafeName(n) }; }),
      audio: audio, music: music,
      reactions: reactions
    });
    return await capcutFinishFlow(folder, draftArgs);
  } catch (err) {
    return { ok: false, opened: false, folder: '', error: 'Video Editor error: ' + capcutErrText(err) };
  }
});
