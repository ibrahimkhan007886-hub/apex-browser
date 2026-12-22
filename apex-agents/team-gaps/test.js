#!/usr/bin/env node
/* TEAM GAPS — focused test (2026-11-27, user go-ahead 12:02 PST).
   GAP 1-4: approved-member remove, heartbeat ACTIVE/BAND, auto-flow changelog,
   red blink box. GAP 5 (fully-auto restart) NOT built — not tested here.
   Part A: Worker v3 REAL logic via KV stub (dynamic load, no deploy).
   Part B: team-auth.js REAL module, mock store.
   Part C: static wiring checks on patched live builds (both flavours).
   Part D: G10 — no CapCut/timing line changed vs Round 30 freeze.
   Exit 1 on any FAIL. */
'use strict';
const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

const HOME = '/home/hatch';
const YF = path.join(HOME, 'workspace', 'your_files');
const ADMIN = path.join(YF, 'apex-admin-build');
const TEAM = path.join(YF, 'apex-team-build');
const FREEZE = path.join(HOME, 'workspace', 'apex-freeze-20261126-r30');
const WORKER_V3 = path.join(YF, 'apex-telemetry-worker-v3.js');

let PASS = 0, FAIL = 0;
const fails = [];
function check(id, cond, note) {
  if (cond) { PASS++; console.log('PASS ' + id + (note ? ' — ' + note : '')); }
  else { FAIL++; fails.push(id); console.log('FAIL ' + id + (note ? ' — ' + note : '')); }
}
function countIn(s, pat) { return s.split(pat).length - 1; }

// ---------------------------------------------------------------- Part A: Worker v3
class MemKV {
  constructor() { this.m = new Map(); }
  async get(k, type) {
    const v = this.m.get(k);
    if (v === undefined) return null;
    return type === 'json' ? JSON.parse(v) : v;
  }
  async put(k, v) { this.m.set(k, typeof v === 'string' ? v : JSON.stringify(v)); }
  async delete(k) { this.m.delete(k); }
  async list(opts) {
    const names = [...this.m.keys()].filter((k) => k.startsWith(opts.prefix || ''));
    return { keys: names.map((n) => ({ name: n })), list_complete: true, cursor: undefined };
  }
}
function loadWorker() {
  const code = fs.readFileSync(WORKER_V3, 'utf8');
  if (!code.includes('export default {')) throw new Error('worker v3 has no export default');
  const fn = new Function('module', 'exports', code.replace('export default {', 'module.exports = {'));
  const mod = { exports: {} };
  fn(mod, mod.exports);
  return mod.exports.default || mod.exports;
}
function mkReq(method, pathname, body, adminKey) {
  const headers = new Headers({ 'Content-Type': 'application/json' });
  if (adminKey) headers.set('x-apex-admin-key', adminKey);
  return {
    method,
    url: 'https://worker.test' + pathname,
    headers,
    json: async () => (body === undefined ? {} : body),
  };
}
async function runWorkerTests() {
  const worker = loadWorker();
  const kv = new MemKV();
  const env = { TELEMETRY_KV: kv, APEX_ADMIN_KEY: 'test-admin-key-123' };
  const call = async (method, p, body, key) => {
    const res = await worker.fetch(mkReq(method, p, body, key), env, {});
    let data = null;
    try { data = await res.json(); } catch (e) {}
    return { status: res.status, data };
  };
  const ADMIN_KEY = 'test-admin-key-123';

  let r = await call('GET', '/');
  check('W1 health version 3', r.data && r.data.version === 3, 'version=' + (r.data && r.data.version));

  // signup + approve + approved list + revoke (GAP 1)
  r = await call('POST', '/team/signup', { name: 'Ram Kumar', username: 'ram', passwordHash: 'a'.repeat(128), salt: 'b'.repeat(32) });
  check('W2 signup 201 pending', r.status === 201 && r.data && r.data.status === 'pending', 'http=' + r.status);
  r = await call('GET', '/team/approved');
  check('W3 approved list needs admin key', r.status === 401, 'http=' + r.status);
  r = await call('POST', '/team/approve', { username: 'ram' }, ADMIN_KEY);
  check('W4 approve ok', r.status === 200 && r.data && r.data.ok === true, 'http=' + r.status);
  r = await call('GET', '/team/approved', undefined, ADMIN_KEY);
  check('W5 approved list has ram', r.status === 200 && r.data && Array.isArray(r.data.approved) && r.data.approved.length === 1 && r.data.approved[0].username === 'ram' && !!r.data.approved[0].approvedAt, JSON.stringify(r.data && r.data.approved));
  r = await call('POST', '/team/revoke', { username: 'ram' });
  check('W6 revoke needs admin key', r.status === 401, 'http=' + r.status);
  r = await call('POST', '/team/revoke', { username: 'ram' }, ADMIN_KEY);
  check('W7 revoke ok', r.status === 200 && r.data && r.data.ok === true && r.data.status === 'revoked', 'http=' + r.status);
  r = await call('GET', '/team/approved', undefined, ADMIN_KEY);
  check('W8 approved list empty after revoke', r.status === 200 && r.data && r.data.approved.length === 0);
  r = await call('GET', '/team/user/ram');
  check('W9 user record deleted', r.status === 404, 'http=' + r.status);
  r = await call('POST', '/team/login', { username: 'ram', passwordHash: 'a'.repeat(128) });
  check('W10 login blocked after revoke', r.data && r.data.status === 'not-found', 'status=' + (r.data && r.data.status));
  r = await call('POST', '/team/revoke', { username: 'ghost' }, ADMIN_KEY);
  check('W11 revoke unknown user 404', r.status === 404, 'http=' + r.status);
  r = await call('POST', '/team/reject', { username: 'ghost' }, ADMIN_KEY);
  check('W12 old reject endpoint unchanged', r.status === 404, 'http=' + r.status);

  // heartbeat / close / stats status (GAP 2)
  const now = new Date().toISOString();
  r = await call('POST', '/track', { type: 'launch', pcId: 'pc-aaaa1111', flavour: 'team', appVersion: '1.0.2', timestamp: now });
  check('W13 launch ok', r.status === 200 && r.data && r.data.ok === true, 'http=' + r.status);
  r = await call('GET', '/stats');
  let pc1 = (r.data && r.data.lastSeen || []).find((p) => p.pcId === 'pc-aaaa1111');
  check('W14 launch => ACTIVE', !!pc1 && pc1.status === 'ACTIVE' && !!pc1.lastHeartbeat, 'status=' + (pc1 && pc1.status));
  const launchesBefore = pc1 ? pc1.launches : -1;
  r = await call('POST', '/track', { type: 'heartbeat', pcId: 'pc-aaaa1111', flavour: 'team', appVersion: '1.0.2' });
  check('W15 heartbeat accepted', r.status === 200 && r.data && r.data.ok === true, 'http=' + r.status);
  r = await call('GET', '/stats');
  pc1 = (r.data && r.data.lastSeen || []).find((p) => p.pcId === 'pc-aaaa1111');
  check('W16 heartbeat keeps ACTIVE, no launch counted', !!pc1 && pc1.status === 'ACTIVE' && pc1.launches === launchesBefore, 'launches=' + (pc1 && pc1.launches));
  r = await call('POST', '/track', { type: 'close', pcId: 'pc-aaaa1111', flavour: 'team', appVersion: '1.0.2' });
  check('W17 close accepted', r.status === 200 && r.data && r.data.ok === true, 'http=' + r.status);
  r = await call('GET', '/stats');
  pc1 = (r.data && r.data.lastSeen || []).find((p) => p.pcId === 'pc-aaaa1111');
  check('W18 close => OFFLINE immediately', !!pc1 && pc1.status === 'OFFLINE', 'status=' + (pc1 && pc1.status));
  r = await call('POST', '/track', { type: 'heartbeat', pcId: 'pc-aaaa1111', flavour: 'team', appVersion: '1.0.2' });
  r = await call('GET', '/stats');
  pc1 = (r.data && r.data.lastSeen || []).find((p) => p.pcId === 'pc-aaaa1111');
  check('W19 heartbeat after close => ACTIVE again', !!pc1 && pc1.status === 'ACTIVE', 'status=' + (pc1 && pc1.status));
  const stale = new Date(Date.now() - 10 * 60 * 1000).toISOString();
  r = await call('POST', '/track', { type: 'launch', pcId: 'pc-stale2222', flavour: 'team', appVersion: '1.0.2', timestamp: stale });
  r = await call('GET', '/stats');
  const pc2 = (r.data && r.data.lastSeen || []).find((p) => p.pcId === 'pc-stale2222');
  check('W20 stale lastSeen (10 min, no heartbeat) => OFFLINE', !!pc2 && pc2.status === 'OFFLINE', 'status=' + (pc2 && pc2.status));
  r = await call('POST', '/track', { type: 'generate', pcId: 'pc-aaaa1111', flavour: 'team', appVersion: '1.0.2', styleName: 'Whiteboard' });
  check('W21 v2 generate event still works', r.status === 200 && r.data && r.data.ok === true, 'http=' + r.status);
  r = await call('POST', '/track', { type: 'bogus', pcId: 'pc-aaaa1111', flavour: 'team' });
  check('W22 invalid track type 400', r.status === 400, 'http=' + r.status);
  r = await call('POST', '/track', { type: 'heartbeat', flavour: 'team' });
  check('W23 heartbeat without pcId 400', r.status === 400, 'http=' + r.status);
}

// ---------------------------------------------------------------- Part B: team-auth
function runTeamAuthTests() {
  const teamAuth = require(path.join(ADMIN, 'team-auth.js'));
  const data = {};
  const store = { get: (k, f) => (k in data ? data[k] : f), set: (k, v) => { data[k] = v; } };
  let r = teamAuth.signup(store, { name: 'Ram Kumar', username: 'ram', password: 'secret123' });
  check('A1 signup pending', r.ok === true && r.status === 'pending');
  check('A2 listApproved empty before approve', teamAuth.listApproved(store).length === 0);
  r = teamAuth.approve(store, 'ram');
  check('A3 approve ok', r.ok === true);
  const list = teamAuth.listApproved(store);
  check('A4 listApproved has ram with approvedAt', list.length === 1 && list[0].username === 'ram' && !!list[0].approvedAt && !!list[0].name, JSON.stringify(list));
  check('A5 listApproved never leaks hash', JSON.stringify(list).indexOf('passwordHash') === -1);
  r = teamAuth.revoke(store, 'ram');
  check('A6 revoke ok', r.ok === true && r.status === 'revoked');
  check('A7 listApproved empty after revoke', teamAuth.listApproved(store).length === 0);
  r = teamAuth.login(store, { username: 'ram', password: 'secret123' });
  check('A8 login blocked after revoke', r.ok === false, 'err=' + r.error);
  r = teamAuth.revoke(store, 'ghost');
  check('A9 revoke unknown fails closed', r.ok === false);
  check('A10 revoke exported', typeof teamAuth.revoke === 'function' && typeof teamAuth.listApproved === 'function');
}

// ---------------------------------------------------------------- Part C: wiring
function runWiringTests() {
  const adminHtml = fs.readFileSync(path.join(ADMIN, 'index.html'), 'utf8');
  const teamHtml = fs.readFileSync(path.join(TEAM, 'index.html'), 'utf8');
  const adminMain = fs.readFileSync(path.join(ADMIN, 'main.js'), 'utf8');
  const teamMain = fs.readFileSync(path.join(TEAM, 'main.js'), 'utf8');
  const adminPre = fs.readFileSync(path.join(ADMIN, 'preload.js'), 'utf8');
  const worker = fs.readFileSync(WORKER_V3, 'utf8');

  // GAP 1 — Admin approvals
  check('C1 approved list element (Admin)', adminHtml.includes('id="teamApprovedList"'));
  check('C2 Remove button + confirm (Admin)', adminHtml.includes('✕ Remove') && adminHtml.includes("confirm('Remove @'"));
  check('C3 teamRevoke called (Admin)', adminHtml.includes('api.teamRevoke('));
  check('C4 teamApprovedList IPC (main, both)', adminMain.includes("ipcMain.handle('team-approved-list'") && teamMain.includes("ipcMain.handle('team-approved-list'"));
  check('C5 team-revoke IPC (main, both)', adminMain.includes("ipcMain.handle('team-revoke'") && teamMain.includes("ipcMain.handle('team-revoke'"));
  check('C6 preload exposes approved/revoke (Admin)', adminPre.includes('teamApprovedList') && adminPre.includes('teamRevoke'));
  check('C7 Worker v3 approved+revoke endpoints', worker.includes("url.pathname === '/team/approved'") && worker.includes("url.pathname === '/team/revoke'") && worker.includes('version: 3'));
  check('C8 revoke falls back to local list (Worker v2 compat)', adminMain.includes('Worker v3 not deployed yet'));

  // GAP 2 — heartbeat + status column
  check('C9 heartbeat helpers (main, both)', adminMain.includes('apexTelemetryHeartbeat') && teamMain.includes('apexTelemetryHeartbeat') && adminMain.includes("type: 'heartbeat'") && teamMain.includes("type: 'heartbeat'"));
  check('C10 60s interval (main, both)', adminMain.includes('60000') && teamMain.includes('60000'));
  check('C11 heartbeat started in createWindow (both)', adminMain.includes('apexTelemetryStartHeartbeat();') && teamMain.includes('apexTelemetryStartHeartbeat();'));
  check('C12 close event on quit (both)', adminMain.includes("app.on('before-quit'") && teamMain.includes("app.on('before-quit'") && adminMain.includes("type: 'close'"));
  check('C13 Usage Status column (Admin)', adminHtml.includes('<th>Status</th>') && adminHtml.includes('● ACTIVE') && adminHtml.includes('○ OFFLINE'));
  check('C14 status fallback from lastSeen (old Worker)', adminHtml.includes("p.status||((p.lastSeen&&(Date.now()-Date.parse(p.lastSeen)<180000))?'ACTIVE':'OFFLINE')"));
  check('C15 Worker stats returns status', worker.includes("status: active ? 'ACTIVE' : 'OFFLINE'"));

  // GAP 3 — auto-flow changelog gate (Team only)
  check('C16 ShowChanges popup exists (Team)', teamHtml.includes('function apexAutoUpdShowChanges(r){') && teamHtml.includes('apexUpdChangesPopup'));
  check('C17 ShowChanges lists changes + Download/Later', teamHtml.includes('apexChangesHtml(r)') && teamHtml.includes('⬇ Download Update') && teamHtml.includes("textContent='Later'"));
  check('C18 StartDownload gates on ShowChanges', (() => {
    const i = teamHtml.indexOf('function apexAutoUpdStartDownload(r){');
    if (i < 0) return false;
    const body = teamHtml.slice(i, i + 400);
    return body.includes('apexAutoUpdShowChanges(r)') && !body.includes('downloadUpdateBg');
  })());
  check('C19 download only from DownloadNow', teamHtml.includes('function apexAutoUpdDownloadNow(r){') && teamHtml.includes('apexAutoUpdDownloadNow(r);'));
  check('C20 changelog popup never auto-hides', !/apexUpdChangesPopup[^}]{0,400}setTimeout/.test(teamHtml));

  // GAP 4 — red blink box (Team only)
  check('C21 blink keyframes + box CSS (Team)', teamHtml.includes('@keyframes apexBlink') && teamHtml.includes('#apexUpdateLatestBox{'));
  check('C22 box element in Settings (Team)', teamHtml.includes('id="apexUpdateLatestBox"') && teamHtml.includes('⚠ Update Available'));
  check('C23 FillUpdateBox wires box show/hide (Team)', teamHtml.includes("lb.classList.remove('hidden')") && teamHtml.includes("lb.classList.add('hidden')") && teamHtml.includes("lv.textContent='Latest Version v'"));
  check('C24 box hidden by default (Team)', teamHtml.includes('id="apexUpdateLatestBox" class="hidden"'));
  check('C25 Admin has NO blink box (Team-only)', !adminHtml.includes('apexUpdateLatestBox'));

  // syntax
  const jsFiles = [
    path.join(ADMIN, 'main.js'), path.join(TEAM, 'main.js'),
    path.join(ADMIN, 'preload.js'), path.join(TEAM, 'preload.js'),
    path.join(ADMIN, 'team-auth.js'), path.join(TEAM, 'team-auth.js'),
    path.join(HOME, 'workspace', 'apex-agents', 'run-all.js'),
  ];
  let syntaxOk = true;
  for (const f of jsFiles) {
    try { execSync('node --check ' + JSON.stringify(f), { stdio: 'pipe' }); }
    catch (e) { syntaxOk = false; console.log('  syntax FAIL: ' + f); }
  }
  check('C26 node --check all JS files', syntaxOk);
  try {
    execSync('cp ' + JSON.stringify(WORKER_V3) + ' /tmp/team-gaps-worker-check.mjs && node --check /tmp/team-gaps-worker-check.mjs', { stdio: 'pipe' });
    check('C27 worker v3 parses as ESM', true);
  } catch (e) { check('C27 worker v3 parses as ESM', false); }
}

// ---------------------------------------------------------------- Part D: G10
function runG10Check() {
  const pats = ['buildWindows', 'createCapCutDraft', 'placeImageFile', 'extendLastWindowToAudio', 'capcutVerify'];
  const files = [
    [ADMIN, 'index.html', 'admin/index.html'], [ADMIN, 'main.js', 'admin/main.js'],
    [TEAM, 'index.html', 'team/index.html'], [TEAM, 'main.js', 'team/main.js'],
  ];
  let clean = true;
  for (const [dir, file, freezeRel] of files) {
    let diff = '';
    try { diff = execSync('diff ' + JSON.stringify(path.join(FREEZE, freezeRel)) + ' ' + JSON.stringify(path.join(dir, file)), { encoding: 'utf8' }); } catch (e) { diff = e.stdout || ''; }
    // REMOVED lines only: in plain diff a modified locked line always appears
    // as a '<' (old) line, while a pure ADDITION appears as '>' only. The
    // authorized Round 39 A2P call site (A2P.windows=buildWindows(...)) is an
    // addition outside the locked function bodies, so it must not trip D1.
    // A real edit/delete of a locked line still trips via its '<' line.
    const changed = diff.split('\n').filter((l) => l.startsWith('<')).join('\n');
    for (const p of pats) {
      if (changed.includes(p)) { clean = false; console.log('  G10 HIT: ' + file + ' :: ' + p); }
    }
  }
  check('D1 G10 CapCut/timing untouched vs Round 30 freeze', clean);
}

(async () => {
  try { await runWorkerTests(); } catch (e) { FAIL++; fails.push('worker-tests-threw'); console.log('FAIL worker tests threw: ' + (e && e.stack || e)); }
  try { runTeamAuthTests(); } catch (e) { FAIL++; fails.push('team-auth-tests-threw'); console.log('FAIL team-auth tests threw: ' + (e && e.stack || e)); }
  try { runWiringTests(); } catch (e) { FAIL++; fails.push('wiring-tests-threw'); console.log('FAIL wiring tests threw: ' + (e && e.stack || e)); }
  try { runG10Check(); } catch (e) { FAIL++; fails.push('g10-threw'); console.log('FAIL G10 check threw: ' + (e && e.stack || e)); }
  console.log('\n==== TEAM GAPS: ' + PASS + ' PASS, ' + FAIL + ' FAIL' + (fails.length ? ' — ' + fails.join(', ') : '') + ' ====');
  process.exit(FAIL ? 1 : 0);
})();
