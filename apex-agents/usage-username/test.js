#!/usr/bin/env node
/* USAGE USERNAME COLUMN — focused test (2026-11-27 12:41 PST, user screenshot request).
   Admin Usage table me har PC ke saamne USERNAME dikhe (kaun login hai).
   Part A: Worker v4 REAL logic via KV stub (dynamic load, no deploy).
   Part B: static wiring checks on patched live builds (both flavours).
   Part C: G10 — no CapCut/timing line changed vs Round 30 freeze.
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
const WORKER_V4 = path.join(YF, 'apex-telemetry-worker-v4.js');
const WORKER_V3 = path.join(YF, 'apex-telemetry-worker-v3.js');

let PASS = 0, FAIL = 0;
const fails = [];
function check(id, cond, note) {
  if (cond) { PASS++; console.log('PASS ' + id + (note ? ' — ' + note : '')); }
  else { FAIL++; fails.push(id); console.log('FAIL ' + id + (note ? ' — ' + note : '')); }
}
function countIn(s, pat) { return s.split(pat).length - 1; }

// ---------------------------------------------------------------- Part A: Worker v4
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
function loadWorker(file) {
  const code = fs.readFileSync(file, 'utf8');
  if (!code.includes('export default {')) throw new Error('worker has no export default: ' + file);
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
  const worker = loadWorker(WORKER_V4);
  const kv = new MemKV();
  const env = { TELEMETRY_KV: kv, APEX_ADMIN_KEY: 'test-admin-key-123' };
  const call = async (method, p, body, key) => {
    const res = await worker.fetch(mkReq(method, p, body, key), env, {});
    let data = null;
    try { data = await res.json(); } catch (e) {}
    return { status: res.status, data };
  };
  const ADMIN_KEY = 'test-admin-key-123';
  const pcOf = async (pcId) => {
    const r = await call('GET', '/stats');
    return (r.data && r.data.lastSeen || []).find((p) => p.pcId === pcId);
  };

  let r = await call('GET', '/');
  check('W1 health version 4', r.data && r.data.version === 4, 'version=' + (r.data && r.data.version));
  check('W2 health track mentions username', r.data && String(r.data.track || '').includes('username'));

  // launch with username -> stats row carries it
  const now = new Date().toISOString();
  r = await call('POST', '/track', { type: 'launch', pcId: 'pc-user1111', flavour: 'team', appVersion: '1.0.2', username: 'ibrahim312', timestamp: now });
  check('W3 launch with username ok', r.status === 200 && r.data && r.data.ok === true, 'http=' + r.status);
  let pc = await pcOf('pc-user1111');
  check('W4 stats row has username ibrahim312', !!pc && pc.username === 'ibrahim312', 'username=' + (pc && pc.username));

  // heartbeat WITHOUT username -> username preserved (not wiped)
  r = await call('POST', '/track', { type: 'heartbeat', pcId: 'pc-user1111', flavour: 'team', appVersion: '1.0.2' });
  check('W5 heartbeat accepted', r.status === 200 && r.data && r.data.ok === true, 'http=' + r.status);
  pc = await pcOf('pc-user1111');
  check('W6 heartbeat without username keeps username', !!pc && pc.username === 'ibrahim312' && pc.status === 'ACTIVE', 'username=' + (pc && pc.username));

  // heartbeat with a DIFFERENT username -> latest login wins
  r = await call('POST', '/track', { type: 'heartbeat', pcId: 'pc-user1111', flavour: 'team', appVersion: '1.0.2', username: 'user2' });
  pc = await pcOf('pc-user1111');
  check('W7 different username on same PC overwrites', !!pc && pc.username === 'user2', 'username=' + (pc && pc.username));

  // close keeps username, marks OFFLINE
  r = await call('POST', '/track', { type: 'close', pcId: 'pc-user1111', flavour: 'team', appVersion: '1.0.2', username: 'user2' });
  pc = await pcOf('pc-user1111');
  check('W8 close keeps username + OFFLINE', !!pc && pc.username === 'user2' && pc.status === 'OFFLINE', 'username=' + (pc && pc.username) + ' status=' + (pc && pc.status));

  // admin flavour -> username 'admin'
  r = await call('POST', '/track', { type: 'launch', pcId: 'pc-admin9999', flavour: 'admin', appVersion: '1.0.2', username: 'admin', timestamp: now });
  pc = await pcOf('pc-admin9999');
  check('W9 admin launch username admin', !!pc && pc.username === 'admin', 'username=' + (pc && pc.username));

  // no username at all -> '' (fallback territory)
  r = await call('POST', '/track', { type: 'launch', pcId: 'pc-nouser3333', flavour: 'team', appVersion: '1.0.2', timestamp: now });
  pc = await pcOf('pc-nouser3333');
  check('W10 launch without username -> empty string', !!pc && pc.username === '', 'username=' + JSON.stringify(pc && pc.username));

  // invalid username ignored (never stored, never 400s telemetry)
  r = await call('POST', '/track', { type: 'launch', pcId: 'pc-bad44444', flavour: 'team', appVersion: '1.0.2', username: 'BAD USER!', timestamp: now });
  check('W11 invalid username still 200 (telemetry never breaks)', r.status === 200 && r.data && r.data.ok === true, 'http=' + r.status);
  pc = await pcOf('pc-bad44444');
  check('W12 invalid username NOT stored', !!pc && pc.username === '', 'username=' + JSON.stringify(pc && pc.username));

  // password / hash fields in the body are NEVER stored
  r = await call('POST', '/track', { type: 'launch', pcId: 'pc-leak5555', flavour: 'team', appVersion: '1.0.2', username: 'user5', password: 'hunter2', passwordHash: 'a'.repeat(128), salt: 'b'.repeat(32), timestamp: now });
  check('W13 hostile body still 200', r.status === 200 && r.data && r.data.ok === true, 'http=' + r.status);
  pc = await pcOf('pc-leak5555');
  const pcJson = JSON.stringify(pc || {});
  check('W14 stats row has NO password/passwordHash/salt', pcJson.indexOf('password') === -1 && pcJson.indexOf('hunter2') === -1 && pcJson.indexOf('a'.repeat(32)) === -1, pcJson.slice(0, 200));
  const rawRec = await kv.get('pc:pc-leak5555', 'json');
  check('W15 KV pc record has NO password/passwordHash/salt', !!rawRec && JSON.stringify(rawRec).indexOf('password') === -1 && JSON.stringify(rawRec).indexOf('hunter2') === -1, JSON.stringify(rawRec));

  // generate with username -> stored/kept
  r = await call('POST', '/track', { type: 'generate', pcId: 'pc-user1111', flavour: 'team', appVersion: '1.0.2', username: 'user2', styleName: 'Whiteboard' });
  pc = await pcOf('pc-user1111');
  check('W16 generate keeps username', !!pc && pc.username === 'user2', 'username=' + (pc && pc.username));

  // old v3-shaped PC record (no username field) -> stats returns ''
  await kv.put('pc:pc-old66666', JSON.stringify({ flavour: 'team', appVersion: '1.0.1', lastSeen: now, launches: 3, lastHeartbeat: now, online: true }));
  pc = await pcOf('pc-old66666');
  check('W17 v3-era PC record -> username empty (fallback)', !!pc && pc.username === '', 'username=' + JSON.stringify(pc && pc.username));

  // v3 endpoints unchanged (signup/approve/approved/revoke + heartbeat ACTIVE + generate)
  r = await call('POST', '/team/signup', { name: 'Ram Kumar', username: 'ram', passwordHash: 'a'.repeat(128), salt: 'b'.repeat(32) });
  check('W18 v3 signup still 201', r.status === 201 && r.data && r.data.status === 'pending', 'http=' + r.status);
  r = await call('POST', '/team/approve', { username: 'ram' }, ADMIN_KEY);
  check('W19 v3 approve still works', r.status === 200 && r.data && r.data.ok === true, 'http=' + r.status);
  r = await call('GET', '/team/approved', undefined, ADMIN_KEY);
  check('W20 v3 approved list still works', r.status === 200 && r.data && r.data.approved.length === 1 && r.data.approved[0].username === 'ram');
  r = await call('POST', '/team/revoke', { username: 'ram' }, ADMIN_KEY);
  check('W21 v3 revoke still works', r.status === 200 && r.data && r.data.ok === true, 'http=' + r.status);
  r = await call('POST', '/team/login', { username: 'ram', passwordHash: 'a'.repeat(128) });
  check('W22 login blocked after revoke', r.data && r.data.status === 'not-found', 'status=' + (r.data && r.data.status));
  r = await call('POST', '/track', { type: 'launch', pcId: 'pc-user1111', flavour: 'team', appVersion: '1.0.2', username: 'user2', timestamp: now });
  pc = await pcOf('pc-user1111');
  check('W23 heartbeat-era launch still ACTIVE with username', !!pc && pc.status === 'ACTIVE' && pc.username === 'user2', 'status=' + (pc && pc.status));
}

// ---------------------------------------------------------------- Part B: wiring
function runWiringTests() {
  const adminHtml = fs.readFileSync(path.join(ADMIN, 'index.html'), 'utf8');
  const teamHtml = fs.readFileSync(path.join(TEAM, 'index.html'), 'utf8');
  const adminMain = fs.readFileSync(path.join(ADMIN, 'main.js'), 'utf8');
  const teamMain = fs.readFileSync(path.join(TEAM, 'main.js'), 'utf8');
  const worker = fs.readFileSync(WORKER_V4, 'utf8');
  const workerV3 = fs.readFileSync(WORKER_V3, 'utf8');

  // sender: main.js both flavours
  check('C1 apexTelemetryUsername helper (both)', adminMain.includes('function apexTelemetryUsername(){') && teamMain.includes('function apexTelemetryUsername(){'));
  check('C2 helper returns admin for Admin flavour', adminMain.includes("if (APEX_FLAVOUR === 'admin') return 'admin';"));
  check('C3 helper reads team session', adminMain.includes('teamAuth.getSession(store)') && teamMain.includes('teamAuth.getSession(store)'));
  check('C4 send payload adds username (both)', adminMain.includes('payload.username = _tu;') && teamMain.includes('payload.username = _tu;'));
  check('C5 close payload adds username (both)', adminMain.includes('_cp.username = _cu;') && teamMain.includes('_cp.username = _cu;'));
  check('C6 username count = 3 per main.js (helper + send + close)', countIn(adminMain, 'apexTelemetryUsername') === 3 && countIn(teamMain, 'apexTelemetryUsername') === 3, 'admin=' + countIn(adminMain, 'apexTelemetryUsername') + ' team=' + countIn(teamMain, 'apexTelemetryUsername'));
  check('C7 telemetry sends NO password/hash as payload', (() => {
    const i0 = adminMain.indexOf('Central usage telemetry');
    const i1 = adminMain.indexOf("ipcMain.handle('apex-telemetry-generate'");
    if (i0 < 0 || i1 < 0 || i1 <= i0) return false;
    const region = adminMain.slice(i0, i1);
    // 'password' appears ONLY in comments saying it is NEVER sent; assert no
    // payload key ever carries it.
    return region.indexOf('password:') === -1 && region.indexOf('.password') === -1 && region.indexOf("'password'") === -1 && region.indexOf('"password"') === -1;
  })());

  // UI: Admin table
  check('C8 Username <th> in Admin table', adminHtml.includes('<th>Username</th>'));
  check('C9 Username column AFTER PC column', adminHtml.indexOf('<th>PC</th>') >= 0 && adminHtml.indexOf('<th>Username</th>') > adminHtml.indexOf('<th>PC</th>') && adminHtml.indexOf('<th>Username</th>') < adminHtml.indexOf('<th>Type</th>'));
  check('C10 row cell @username + — fallback', adminHtml.includes("escHtml('@'+String(p.username))") && adminHtml.includes(":'—')"));
  check('C11 Team has NO Username column (Admin-only UI)', !teamHtml.includes('<th>Username</th>') && !teamHtml.includes('fillCentralUsage'));

  // Worker v4
  check('C12 Worker v4 version 4 + username in track string', worker.includes('version: 4') && worker.includes("+username"));
  check('C13 Worker v4 stores username per-PC', worker.includes("username: username || (existing && existing.username) || ''"));
  check('C14 Worker v4 stats returns username', worker.includes("username: (v && v.username) || ''"));
  check('C15 Worker v4 validates username (validUsername)', worker.includes('validUsername(_un)'));
  check('C16 Worker v3 file untouched (still version 3)', workerV3.includes('version: 3') && !workerV3.includes('version: 4'));
  check('C17 v3 endpoints present in v4 (approved/revoke/heartbeat/close)', worker.includes("'/team/approved'") && worker.includes("'/team/revoke'") && worker.includes("type !== 'heartbeat'") && worker.includes("type !== 'close'"));

  // syntax
  const jsFiles = [
    path.join(ADMIN, 'main.js'), path.join(TEAM, 'main.js'),
    path.join(HOME, 'workspace', 'apex-agents', 'run-all.js'),
  ];
  let syntaxOk = true;
  for (const f of jsFiles) {
    try { execSync('node --check ' + JSON.stringify(f), { stdio: 'pipe' }); }
    catch (e) { syntaxOk = false; console.log('  syntax FAIL: ' + f); }
  }
  check('C18 node --check main.js both + run-all.js', syntaxOk);
  try {
    execSync('cp ' + JSON.stringify(WORKER_V4) + ' /tmp/usage-username-worker-check.mjs && node --check /tmp/usage-username-worker-check.mjs', { stdio: 'pipe' });
    check('C19 worker v4 parses as ESM', true);
  } catch (e) { check('C19 worker v4 parses as ESM', false); }
}

// ---------------------------------------------------------------- Part C: G10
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
  try { runWiringTests(); } catch (e) { FAIL++; fails.push('wiring-tests-threw'); console.log('FAIL wiring tests threw: ' + (e && e.stack || e)); }
  try { runG10Check(); } catch (e) { FAIL++; fails.push('g10-threw'); console.log('FAIL g10 check threw: ' + (e && e.stack || e)); }
  console.log('\n==== USAGE USERNAME: ' + PASS + ' PASS, ' + FAIL + ' FAIL' + (fails.length ? ' — ' + fails.join(', ') : '') + ' ====');
  process.exit(FAIL ? 1 : 0);
})();
