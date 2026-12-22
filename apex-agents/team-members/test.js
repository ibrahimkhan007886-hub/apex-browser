#!/usr/bin/env node
/* TEAM MEMBERS — focused test (2026-11-28, Round 40, Admin member list:
   LAST ACTIVE + VERSION per member + MEMBER LIST CSV EXPORT).
   SCOPE: (1) per-member last-seen + app version in the Admin Approved /
   Pending lists, joined from the EXISTING heartbeat data (Worker GET /stats
   returns one row per PC {username, lastSeen, appVersion}); relative time
   ("2h ago") + exact timestamp on hover; "—" when unknown — fail-soft, never
   a crash. (2) "Export members CSV" button (Admin only) downloads the FULL
   member list as apex-members-<YYYY-MM-DD>.csv with the exact header
   username,name,gmail,status,last_active,version; Gmail ONLY when verified;
   RFC4180 escaping; built from the already-loaded lists (no re-fetch);
   download via the app's established anchor+Blob download() pattern.
   AUDIT RESULT (baked into S7/S8): NO Worker change is needed for the
   version and NO heartbeat change either — main.js apexTelemetrySend ALREADY
   sends appVersion: APEX_VERSION (package.json via app.getVersion(), never
   hardcoded) on launch/heartbeat/generate/close, and the DEPLOYED Worker
   v4.2 /track ALREADY stores it and /stats ALREADY returns it per PC.
   Caveat: deployed v4.2 /team/approved does NOT return email/emailVerified
   (v4.3 file adds them) — until v4.3 deploys, Worker-sourced members carry
   no Gmail, so the CSV Gmail cells are empty for them (fail-soft, correct).
   Usage: node test.js [adminDir] [teamDir] (defaults: live build dirs).
   Run against the R40 freeze for 100% PASS. Exit 1 on any FAIL. */
'use strict';
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const vm = require('vm');

const ADMIN = process.argv[2] || '/home/hatch/workspace/your_files/apex-admin-build';
const TEAM = process.argv[3] || '/home/hatch/workspace/your_files/apex-team-build';
const WORKER_V42 = '/home/hatch/workspace/your_files/apex-telemetry-worker-v4.2.js';

let PASS = 0, FAIL = 0;
const fails = [];
function check(id, cond, note) {
  if (cond) { PASS++; console.log('PASS ' + id + (note ? ' — ' + note : '')); }
  else { FAIL++; fails.push(id); console.log('FAIL ' + id + (note ? ' — ' + note : '')); }
}
function countIn(s, pat) { return s.split(pat).length - 1; }
function md5(s) { return crypto.createHash('md5').update(s).digest('hex'); }
// Brace-matched function extraction — same comment/regex-aware scanner as
// team-poll/test.js and team-instant/test.js (a bare brace counter breaks on
// apostrophes in comments and braces inside template literals / regexes).
function braceEnd(src, i) {
  let d = 0, q = null, esc = false;
  for (; i < src.length; i++) {
    const c = src[i];
    if (q) { if (esc) esc = false; else if (c === '\\') esc = true; else if (c === q) q = null; continue; }
    if (c === "'" || c === '"' || c === '`') { q = c; continue; }
    if (c === '/') {
      const nx = src[i + 1];
      if (nx === '/') { while (i < src.length && src[i] !== '\n') i++; continue; }
      if (nx === '*') { i += 2; while (i < src.length && !(src[i] === '*' && src[i + 1] === '/')) i++; i++; continue; }
      let j = i - 1; while (j >= 0 && /\s/.test(src[j])) j--;
      const pc = j < 0 ? '' : src[j];
      let word = '';
      if (pc && /[a-zA-Z_$]/.test(pc)) { let k = j; while (k >= 0 && /[a-zA-Z0-9_$]/.test(src[k])) k--; word = src.slice(k + 1, j + 1); }
      const regexStart = !pc || '=(:,!&|?;{}[+-*%^~<>'.indexOf(pc) >= 0 ||
        ['return', 'typeof', 'case', 'delete', 'void', 'in', 'of', 'new', 'else', 'do'].indexOf(word) >= 0;
      if (regexStart) {
        i++; let inClass = false;
        for (; i < src.length; i++) {
          const rc = src[i];
          if (rc === '\\') { i++; continue; }
          if (rc === '[') inClass = true; else if (rc === ']') inClass = false;
          else if (rc === '/' && !inClass) break;
        }
        continue;
      }
    }
    if (c === '{') d++;
    else if (c === '}') { d--; if (d === 0) return i + 1; }
  }
  return -1;
}
function extractFn(src, name) {
  const i = src.indexOf('function ' + name);
  if (i < 0) return '';
  const e = braceEnd(src, src.indexOf('{', i));
  return e < 0 ? '' : src.slice(i, e);
}

const adminHtml = fs.readFileSync(path.join(ADMIN, 'index.html'), 'utf8');
const teamHtml = fs.readFileSync(path.join(TEAM, 'index.html'), 'utf8');
const adminMain = fs.readFileSync(path.join(ADMIN, 'main.js'), 'utf8');
const teamMain = fs.readFileSync(path.join(TEAM, 'main.js'), 'utf8');
const flush = () => new Promise((r) => setImmediate(r));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function flushAll(n) { for (let i = 0; i < (n || 6); i++) { await flush(); await sleep(0); } }

// MEM helper block: from `var _memberPcMap` through the end of exportMembersCsv.
const memStart = adminHtml.indexOf('var _memberPcMap = {};');
const memEnd = braceEnd(adminHtml, adminHtml.indexOf('{', adminHtml.indexOf('function exportMembersCsv')));
const memSrc = (memStart >= 0 && memEnd > memStart) ? adminHtml.slice(memStart, memEnd) : '';

// ---------- STATIC: CSV export button (Admin only) ----------
check('S1', adminHtml.includes('id="teamMembersExportCsv"') &&
  adminHtml.includes('Export members CSV') &&
  adminHtml.includes('id="teamMembersExportStatus"') &&
  adminHtml.includes('R40-MEM7'),
  'Admin Approved section has the "Export members CSV" button + status span (R40-MEM7)');
check('S2', memSrc.length > 500 &&
  memSrc.includes('function teamMemberPc(') &&
  memSrc.includes('function teamMemberRelTime(') &&
  memSrc.includes('function teamMemberActivityLine(') &&
  memSrc.includes('function teamMemberActivityTitle(') &&
  memSrc.includes('function refreshMemberPcMap(') &&
  memSrc.includes('function refreshMemberActivitySpans(') &&
  memSrc.includes('function teamMembersCsvCell(') &&
  memSrc.includes('function teamMembersCsvFilename(') &&
  memSrc.includes('function teamMemberVerifiedEmail(') &&
  memSrc.includes('function teamMembersCsv(') &&
  memSrc.includes('function exportMembersCsv('),
  'all MEM helpers present in Admin index.html (R40-MEM1/4/5/6)');
check('S3', adminHtml.includes("act.className='teamMemberActivity'; act.setAttribute('data-username',m.username);") &&
  adminHtml.includes('R40-MEM2') &&
  adminHtml.includes("act.className='teamMemberActivity'; act.setAttribute('data-username',p.username);") &&
  adminHtml.includes('R40-MEM3') &&
  countIn(adminHtml, "className='teamMemberActivity'") === 2,
  'approved (R40-MEM2) + pending (R40-MEM3) rows each render a teamMemberActivity span with data-username');
check('S4', adminHtml.includes('try{ refreshMemberPcMap(); }catch(e){} /* R40-MEM6') &&
  adminHtml.includes("_lastPending=Array.isArray(r.pending)?r.pending:[]; /* R40-MEM5") &&
  adminHtml.includes("_lastApproved=Array.isArray(a&&a.approved)?a.approved:[]; /* R40-MEM5"),
  'load() refreshes the PC map on every list load, guarded (R40-MEM6), and keeps the loaded lists for the CSV (R40-MEM5)');
check('S5', adminHtml.includes("getElementById('teamMembersExportCsv')") &&
  adminHtml.includes("addEventListener('click',exportMembersCsv)") &&
  adminHtml.includes('/* R40-MEM5: Admin-only CSV export button wiring */') &&
  memSrc.includes('download(teamMembersCsvFilename(new Date()), new Blob([teamMembersCsv(_lastPending,_lastApproved)],{type:\'text/csv\'}))'),
  'CSV button wired to exportMembersCsv; export downloads via the established download() anchor+Blob pattern, from the already-loaded lists');
check('S6', memSrc.includes("lines=['username,name,gmail,status,last_active,version']") &&
  memSrc.includes("lines.push(row(m,'approved'))") &&
  memSrc.includes("lines.push(row(m,'pending'))") &&
  memSrc.includes('if(/["') && memSrc.includes("s.replace(/\"/g,'\"\"')"),
  'CSV has the exact header username,name,gmail,status,last_active,version + approved-then-pending rows + RFC4180 quoting');
check('S7', !memSrc.includes('passwordHash') && !memSrc.includes('password') &&
  !memSrc.includes('salt') && !memSrc.includes('teamAdminKey'),
  'CSV builder never touches password/hash/salt/key — no secret can leak into the export');
check('S8', countIn(teamHtml, 'R40-MEM') === 0 &&
  countIn(teamHtml, 'teamMembersExportCsv') === 0 &&
  countIn(teamHtml, 'teamMemberActivity') === 0 &&
  countIn(teamHtml, 'Export members CSV') === 0,
  'Team build has ZERO MEM markers, no CSV button, no activity spans (Admin-only)');
check('S9', memSrc.includes('api.getTelemetryStats()') &&
  memSrc.includes("if(!api.getTelemetryStats) return;") &&
  memSrc.includes('refreshMemberActivitySpans();') &&
  memSrc.includes("if(!un||un==='admin') return;"),
  'PC map comes from the EXISTING api.getTelemetryStats() (/stats); missing API fails soft; Admin PC itself excluded from member matching');
check('S10', adminHtml.includes("function download(name, blob){var a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;"),
  'download() anchor+Blob helper still present (the export reuses it, no new download mechanism)');

// ---------- STATIC: heartbeat ALREADY sends the version (audit — no code change needed) ----------
{
  const sendA = extractFn(adminMain, 'apexTelemetrySend');
  const sendT = extractFn(teamMain, 'apexTelemetrySend');
  check('H1', !!sendA && sendA.includes('appVersion: APEX_VERSION') &&
    !!sendT && sendT.includes('appVersion: APEX_VERSION'),
    'apexTelemetrySend payload ALREADY includes appVersion: APEX_VERSION in BOTH mains (launch/heartbeat/generate)');
  const closeA = extractFn(adminMain, 'apexTelemetryClose');
  const closeT = extractFn(teamMain, 'apexTelemetryClose');
  check('H2', !!closeA && closeA.includes('appVersion: APEX_VERSION') &&
    !!closeT && closeT.includes('appVersion: APEX_VERSION'),
    'apexTelemetryClose ALSO already sends appVersion in BOTH mains');
  check('H3', adminMain.includes('const APEX_VERSION = app.getVersion();') &&
    teamMain.includes('const APEX_VERSION = app.getVersion();') &&
    !/appVersion:\s*['"]1\.0/.test(adminMain) && !/appVersion:\s*['"]1\.0/.test(teamMain),
    'version comes from package.json via app.getVersion() — NO hardcoded version string anywhere in the send path');
  check('H4', adminMain.includes("function apexTelemetryHeartbeat(){ apexTelemetrySend({ type: 'heartbeat' }); }") &&
    teamMain.includes("function apexTelemetryHeartbeat(){ apexTelemetrySend({ type: 'heartbeat' }); }") &&
    adminMain.includes('}, 60000);') && teamMain.includes('}, 60000);'),
    'heartbeat still fires every 60s via apexTelemetrySend (version rides along — nothing to add)');
}
// ---------- STATIC: deployed Worker v4.2 ALREADY stores + returns the version ----------
{
  let w42 = '';
  try { w42 = fs.readFileSync(WORKER_V42, 'utf8'); } catch (e) { w42 = ''; }
  check('W1', !!w42 && w42.includes("const appVersion = typeof (body && body.appVersion) === 'string'") &&
    w42.includes('appVersion: appVersion || (existing && existing.appVersion)'),
    'Worker v4.2 /track ALREADY stores appVersion per PC (deployed 2026-11-28 13:03)');
  check('W2', !!w42 && w42.includes("appVersion: (v && v.appVersion) || ''") &&
    w42.includes("username: (v && v.username) || ''") &&
    w42.includes('lastSeen: ls'),
    'Worker v4.2 /stats ALREADY returns appVersion + username + lastSeen per PC — no Worker change needed for the version');
  check('W3', !!w42 && w42.includes("return { name: v.name, username: v.username, approvedAt: v.updatedAt || v.createdAt, createdAt: v.createdAt };") &&
    !w42.includes('emailVerified: v.emailVerified'),
    'KNOWN LIMIT (not a bug here): deployed v4.2 /team/approved returns NO email/emailVerified — CSV Gmail cells stay empty for Worker members until v4.3 deploys (v4.3 file adds them)');
}

// ---------- STATIC: G10 locked regions + untouched behaviour ----------
{
  const bw = extractFn(adminHtml, 'buildWindows');
  check('G1', !!bw && md5(bw).startsWith('ab860c49'), 'buildWindows still authorized hash ab860c49… (R51 2026-11-30: V8, live==R51 freeze; v2.3 91011c28… was stale)', bw ? md5(bw) : 'NOT FOUND');
  const ex = extractFn(adminHtml, 'extendLastWindowToAudio');
  check('G2', !!ex && md5(ex).startsWith('1aa61898'), 'extendLastWindowToAudio still authorized hash 1aa61898…', ex ? md5(ex) : 'NOT FOUND');
  const pf = extractFn(adminHtml, 'placeImageFile');
  check('G3', !!pf && md5(pf).startsWith('b67663f9'), 'placeImageFile still authorized hash b67663f9…', pf ? md5(pf) : 'NOT FOUND');
  const ccA = extractFn(adminMain, 'createCapCutDraft');
  const ccT = extractFn(teamMain, 'createCapCutDraft');
  check('G4', !!ccA && md5(ccA) === 'e8774a8850d57973920cd23e5d0ab64b' && md5(ccA) === md5(ccT),
    'createCapCutDraft still authorized hash e8774a88… in BOTH mains', ccA ? md5(ccA) : 'NOT FOUND');
  const cvA = extractFn(adminMain, 'capcutVerifySceneTiming');
  const cvT = extractFn(teamMain, 'capcutVerifySceneTiming');
  check('G5', !!cvA && md5(cvA) === md5(cvT), 'capcutVerifySceneTiming byte-identical Admin vs Team (untouched)');
}
{
  const spLine = adminHtml.split('\n').find((l) => l.includes('function startPoll()')) || '';
  check('U1', spLine.includes('},120000)'), '120s list auto-poll UNCHANGED', spLine.trim().slice(0, 120));
  check('U2', adminHtml.includes('function refreshApprovalsCountdown(){') &&
    adminHtml.includes("addEventListener('click',refreshApprovalsCountdown)"),
    'Refresh 3s countdown UNCHANGED');
  check('U3', extractFn(adminHtml, 'load()').includes('api.teamApprovalsList()') &&
    extractFn(adminHtml, 'load()').includes('api.teamApprovedList()'),
    'load() still fetches BOTH lists (pending + approved)');
  check('U4', countIn(adminHtml, 'R40-INST7') >= 5 && countIn(adminHtml, 'R40-INST2') >= 3 &&
    adminHtml.includes('function checkPendingMeta(){'),
    'R40-INST meta-poll work undisturbed (INST7/INST2 markers + checkPendingMeta intact)');
  check('U5', adminHtml.includes('renderTeamNotify') && adminHtml.includes('R40-NOTIFY12'),
    'Notify Members hook (R40-NOTIFY12) undisturbed');
}

// ---------- BEHAVIOUR: MEM helpers in vm ----------
function makeEl(registry) {
  const el = {
    children: [], textContent: '', className: '', disabled: false, style: {},
    _h: {}, _attrs: {},
    appendChild(c) { this.children.push(c); },
    addEventListener(ev, fn) { this._h[ev] = fn; },
    classList: { contains() { return false; }, add() {}, remove() {} },
    setAttribute(k, v) { this._attrs[k] = String(v); },
    getAttribute(k) { return (k in this._attrs) ? this._attrs[k] : null; },
    removeAttribute(k) { delete this._attrs[k]; },
  };
  let _html = '';
  Object.defineProperty(el, 'innerHTML', {
    get() { return _html; },
    set(v) { _html = v; el.children.length = 0; },
  });
  if (registry) registry.push(el);
  return el;
}
class FakeBlob {
  constructor(parts) { this._text = (parts || []).join(''); this.type = ''; }
}
function memSandbox(statsImpl) {
  const registry = [];
  const downloads = [];
  const els = {};
  const sb = {
    registry: registry, downloads: downloads,
    document: {
      _byId: els,
      getElementById(id) { return els[id] || null; },
      createElement() { return makeEl(registry); },
      querySelectorAll(sel) {
        const cls = String(sel || '').replace(/^\./, '');
        return registry.filter((e) => String(e.className || '').split(/\s+/).indexOf(cls) >= 0);
      },
    },
    api: {
      getTelemetryStats: statsImpl || (() => Promise.resolve({ configured: true, lastSeen: [] })),
      teamApprovalsList() { throw new Error('must not be called by the CSV export'); },
      teamApprovedList() { throw new Error('must not be called by the CSV export'); },
    },
    Blob: FakeBlob,
    download(name, blob) { downloads.push({ name: name, csv: blob._text }); },
    console: console,
  };
  sb.document._byId.teamMembersExportStatus = makeEl(registry);
  vm.createContext(sb);
  vm.runInContext(memSrc, sb);
  return { sb: sb, registry: registry, downloads: downloads, els: els };
}
function isoAgo(ms) { return new Date(Date.now() - ms).toISOString(); }

async function behaviourHelpers() {
  const h = memSandbox();
  const run = (code) => vm.runInContext(code, h.sb);
  // B1: relative time formatting.
  check('B1', run("teamMemberRelTime(new Date(Date.now()-30000).toISOString())") === 'just now' &&
    run("teamMemberRelTime(new Date(Date.now()-5*60000).toISOString())") === '5m ago' &&
    run("teamMemberRelTime(new Date(Date.now()-2*3600000).toISOString())") === '2h ago' &&
    run("teamMemberRelTime(new Date(Date.now()-3*86400000).toISOString())") === '3d ago',
    'rel time: 30s->just now, 5m->5m ago, 2h->2h ago, 3d->3d ago');
  check('B2', run("teamMemberRelTime('')") === '' && run('teamMemberRelTime(null)') === '' &&
    run("teamMemberRelTime('not-a-date')") === '' &&
    run("teamMemberRelTime(new Date(Date.now()+60000).toISOString())") === 'just now',
    'rel time: empty/invalid -> \'\', future timestamp clamps to just now (never negative)');
  // B3: lookup is case-insensitive + trimmed; unknown -> null.
  run("_memberPcMap={'alice':{lastSeen:'2026-11-28T10:00:00.000Z',appVersion:'1.0.11'}};");
  check('B3', run("teamMemberPc('ALICE')") !== null && run("teamMemberPc('  alice  ')") !== null &&
    run("teamMemberPc('bob')") === null,
    'pc lookup: case-insensitive + trimmed; unknown username -> null');
  // B4: activity line + title.
  check('B4', run("teamMemberActivityLine('alice')") === 'Last active ' + run("teamMemberRelTime('2026-11-28T10:00:00.000Z')") + ' · Version v1.0.11' &&
    run("teamMemberActivityTitle('alice')") === 'Last seen 2026-11-28T10:00:00.000Z' &&
    run("teamMemberActivityLine('bob')") === 'Last active — · Version —' &&
    run("teamMemberActivityTitle('bob')") === '',
    'activity line shows rel time + v-version + exact ISO title; unknown member shows — / empty title');
  run("_memberPcMap={'carol':{lastSeen:'',appVersion:'1.0.9'}};");
  check('B5', run("teamMemberActivityLine('carol')") === 'Last active — · Version v1.0.9',
    'version present but no lastSeen -> rel part is —, version still shows');
  // B6: refreshMemberPcMap — newest PC wins, admin + anonymous PCs skipped.
  {
    const h2 = memSandbox(() => Promise.resolve({ configured: true, lastSeen: [
      { pcId: 'pc-old', username: 'alice', appVersion: '1.0.10', lastSeen: isoAgo(5 * 3600000) },
      { pcId: 'pc-new', username: 'Alice', appVersion: '1.0.11', lastSeen: isoAgo(2 * 3600000) },
      { pcId: 'pc-adm', username: 'admin', appVersion: '1.0.11', lastSeen: isoAgo(60000) },
      { pcId: 'pc-non', username: '', appVersion: '1.0.11', lastSeen: isoAgo(60000) },
      { pcId: 'pc-bob', username: 'bob', appVersion: '', lastSeen: isoAgo(26 * 3600000) },
    ] }));
    vm.runInContext('refreshMemberPcMap();', h2.sb);
    await flushAll(8);
    const map = vm.runInContext('_memberPcMap', h2.sb);
    check('B6', map.alice && map.alice.appVersion === '1.0.11' &&
      Date.parse(map.alice.lastSeen) > Date.parse(isoAgo(3 * 3600000)) &&
      !map.admin && !map[''] && map.bob && map.bob.appVersion === '' &&
      Object.keys(map).length === 2,
      'PC map: newest PC per username wins (v1.0.11, 2h), admin + anonymous PCs skipped, version-less PC kept with empty version');
  }
  // B7: refreshMemberPcMap fail-soft.
  {
    const h3 = memSandbox(() => Promise.reject(new Error('Worker down')));
    vm.runInContext("_memberPcMap={'alice':{lastSeen:'2026-11-28T10:00:00.000Z',appVersion:'1.0.11'}}; refreshMemberPcMap();", h3.sb);
    await flushAll(8);
    check('B7', vm.runInContext("_memberPcMap.alice && _memberPcMap.alice.appVersion", h3.sb) === '1.0.11',
      'stats reject: no throw, previous map kept (columns keep showing the last known data)');
    const h4 = memSandbox();
    delete h4.sb.api.getTelemetryStats;
    let threw = false;
    try { vm.runInContext('refreshMemberPcMap();', h4.sb); } catch (e) { threw = true; }
    check('B8', !threw, 'api.getTelemetryStats missing: refreshMemberPcMap is a silent no-op');
  }
  // B9: in-place span refresh after stats arrive.
  {
    const h5 = memSandbox(() => Promise.resolve({ configured: true, lastSeen: [
      { pcId: 'pc1', username: 'alice', appVersion: '1.0.11', lastSeen: isoAgo(2 * 3600000) },
    ] }));
    const span = vm.runInContext("(function(){var s=document.createElement('span'); s.className='teamMemberActivity'; s.setAttribute('data-username','alice'); s.textContent='Last active — · Version —'; return s;})()", h5.sb);
    vm.runInContext('refreshMemberPcMap();', h5.sb);
    await flushAll(8);
    check('B9', span.textContent === 'Last active 2h ago · Version v1.0.11' &&
      String(span.getAttribute('title') || '').indexOf('Last seen ') === 0,
      'stats arriving after render update the span in place (no second load())', span.textContent);
  }
  // B10–B13: CSV builder.
  run("_memberPcMap={'alice':{lastSeen:'2026-11-28T12:00:00.000Z',appVersion:'1.0.11'},'bob':{lastSeen:'2026-11-27T09:30:00.000Z',appVersion:'1.0.10'}};");
  const csv = run(`teamMembersCsv(
    [{username:'dave',name:'Dave Pending'}],
    [{username:'alice',name:'Alice A',email:'alice@example.com',emailVerified:true},
     {username:'bob',name:'Doe, Bob',email:'bob@example.com',emailVerified:false},
     {username:'carol',name:'Carol "C"',email:'carol@example.com',emailVerified:true}])`);
  const rows = String(csv).split('\n');
  check('B10', rows[0] === 'username,name,gmail,status,last_active,version' && rows.length === 5,
    'CSV header exact + one row per member (3 approved + 1 pending)', rows[0]);
  check('B11', rows[1] === 'alice,Alice A,alice@example.com,approved,2026-11-28T12:00:00.000Z,1.0.11' &&
    rows[2] === 'bob,"Doe, Bob",,approved,2026-11-27T09:30:00.000Z,1.0.10' &&
    rows[3] === 'carol,"Carol ""C""",carol@example.com,approved,,',
    'Gmail only when verified (unverified bob -> empty); RFC4180 quoting on comma-name + quote-name; unknown member -> empty last_active/version');
  check('B12', rows[4] === 'dave,Dave Pending,,pending,,',
    'pending row: status pending, no Gmail (none on the record), empty last_active/version when no heartbeat');
  check('B13', run("teamMembersCsvFilename(new Date(2026,10,28,12,0,0))") === 'apex-members-2026-11-28.csv' &&
    /^apex-members-\d{4}-\d{2}-\d{2}\.csv$/.test(run('teamMembersCsvFilename(new Date())')),
    'filename apex-members-<YYYY-MM-DD>.csv (fixed date 2026-11-28 + today pattern)');
  // B14–B16: exportMembersCsv behaviour.
  {
    const h6 = memSandbox();
    vm.runInContext("_lastApproved=[{username:'alice',name:'Alice A',email:'alice@example.com',emailVerified:true}]; _lastPending=[{username:'dave',name:'Dave Pending'}]; _memberPcMap={'alice':{lastSeen:'2026-11-28T12:00:00.000Z',appVersion:'1.0.11'}};", h6.sb);
    vm.runInContext('exportMembersCsv();', h6.sb);
    check('B14', h6.downloads.length === 1 &&
      /^apex-members-\d{4}-\d{2}-\d{2}\.csv$/.test(h6.downloads[0].name) &&
      h6.downloads[0].csv === 'username,name,gmail,status,last_active,version\nalice,Alice A,alice@example.com,approved,2026-11-28T12:00:00.000Z,1.0.11\ndave,Dave Pending,,pending,,',
      'export downloads exactly once with the dated filename + the full CSV from the already-loaded lists (no re-fetch — list APIs would throw if called)');
    check('B15', h6.els.teamMembersExportStatus.textContent === 'Exported 2 members to CSV.',
      'export status line reports the member count', h6.els.teamMembersExportStatus.textContent);
    const h7 = memSandbox();
    vm.runInContext('exportMembersCsv();', h7.sb);
    check('B16', h7.downloads.length === 0 &&
      h7.els.teamMembersExportStatus.textContent === 'No members to export yet.',
      'empty member lists: no download, plain "No members to export yet." status');
  }
}

// ---------- BEHAVIOUR: real load() in vm — rows render with activity spans ----------
async function behaviourLoad() {
  const registry = [];
  const listEl = makeEl(registry), noteEl = makeEl(registry), statusEl = makeEl(registry), alistEl = makeEl(registry);
  let statsImpl = () => Promise.resolve({ configured: true, lastSeen: [
    { pcId: 'pc1', username: 'alice', appVersion: '1.0.11', lastSeen: isoAgo(2 * 3600000) },
    { pcId: 'pc2', username: 'bob', appVersion: '1.0.10', lastSeen: isoAgo(26 * 3600000) },
  ] });
  const sb = {
    registry: registry,
    list: listEl, note: noteEl, statusEl: statusEl,
    document: {
      getElementById(id) {
        if (id === 'teamApprovalsList') return listEl;
        if (id === 'teamApprovalsNote') return noteEl;
        if (id === 'teamApprovalsStatus') return statusEl;
        if (id === 'teamApprovedList') return alistEl;
        if (id === 'teamMembersExportStatus') return makeEl(registry);
        return null;
      },
      createElement() { return makeEl(registry); },
      querySelectorAll(sel) {
        const cls = String(sel || '').replace(/^\./, '');
        return registry.filter((e) => String(e.className || '').split(/\s+/).indexOf(cls) >= 0);
      },
    },
    confirm() { return true; },
    api: {
      teamApprovalsList: () => Promise.resolve({ ok: true, worker: true, workerError: '', pending: [
        { username: 'bob', name: 'Bob B', requestedAt: '2026-11-28T09:00:00.000Z' },
        { username: 'dave', name: 'Dave Pending', requestedAt: '2026-11-28T10:00:00.000Z' },
      ] }),
      teamApprovedList: () => Promise.resolve({ ok: true, worker: true, approved: [
        { username: 'alice', name: 'Alice A', email: 'alice@example.com', emailVerified: true, approvedAt: '2026-11-27T10:00:00.000Z' },
        { username: 'carol', name: 'Carol C', approvedAt: '2026-11-27T11:00:00.000Z' },
      ] }),
      teamApprove: () => Promise.resolve({ ok: true }),
      teamReject: () => Promise.resolve({ ok: true }),
      teamRevoke: () => Promise.resolve({ ok: true }),
      getTelemetryStats: () => statsImpl(),
    },
    Blob: FakeBlob,
    download() {},
    console: console,
    window: {}, // R51 2026-11-30: load()'s catch touches window._r41ApprovalsManualRefresh (added R41) — without this the vm throws ReferenceError
  };
  vm.createContext(sb);
  const loadSrc = extractFn(adminHtml, 'load()');
  check('L0', !!loadSrc && loadSrc.indexOf('function load()') === 0, 'load() extracts cleanly for vm');
  vm.runInContext(memSrc + '\nvar _loadToken = 0;\nfunction renderTeamNotify(){}\n' + loadSrc, sb);
  vm.runInContext('load();', sb);
  await flushAll(10);
  const actSpans = registry.filter((e) => e.className === 'teamMemberActivity');
  const byUser = {};
  actSpans.forEach((s) => { byUser[s.getAttribute('data-username')] = s; });
  check('L1', !!byUser.alice && byUser.alice.textContent === 'Last active 2h ago · Version v1.0.11' &&
    String(byUser.alice.getAttribute('title') || '').indexOf('Last seen ') === 0,
    'approved row (alice): activity span shows "Last active 2h ago · Version v1.0.11" + exact ISO title', byUser.alice ? byUser.alice.textContent : 'MISSING');
  check('L2', !!byUser.bob && byUser.bob.textContent === 'Last active 1d ago · Version v1.0.10',
    'pending row (bob): activity span shows heartbeat data too (1d ago · v1.0.10)', byUser.bob ? byUser.bob.textContent : 'MISSING');
  check('L3', !!byUser.carol && byUser.carol.textContent === 'Last active — · Version —' &&
    !!byUser.dave && byUser.dave.textContent === 'Last active — · Version —',
    'members with no heartbeat (carol approved, dave pending) show — / —, never a crash');
  check('L4', Object.keys(byUser).length === 4,
    'exactly one activity span per member (2 approved + 2 pending)', 'spans: ' + Object.keys(byUser).join(','));
  check('L5', vm.runInContext('_lastApproved.length', sb) === 2 && vm.runInContext('_lastPending.length', sb) === 2,
    'load() kept the loaded lists for the CSV export (_lastApproved/_lastPending = 2 each)');
  // L7: load() WITHOUT the MEM helpers (standalone extraction, as other
  // agents' harnesses do) must still render the lists — the guarded calls
  // skip the activity spans instead of wiping the render.
  {
    const registry3 = [];
    const list3 = makeEl(registry3), note3 = makeEl(registry3), status3 = makeEl(registry3), alist3 = makeEl(registry3);
    const sb3 = {
      list: list3, note: note3, statusEl: status3,
      document: {
        getElementById(id) {
          if (id === 'teamApprovalsList') return list3;
          if (id === 'teamApprovalsNote') return note3;
          if (id === 'teamApprovalsStatus') return status3;
          if (id === 'teamApprovedList') return alist3;
          return null;
        },
        createElement() { return makeEl(registry3); },
        querySelectorAll() { return []; },
      },
      confirm() { return true; },
      api: {
        teamApprovalsList: () => Promise.resolve({ ok: true, worker: true, workerError: '', pending: [{ username: 'bob', name: 'Bob B', requestedAt: '2026-11-28T09:00:00.000Z' }] }),
        teamApprovedList: () => Promise.resolve({ ok: true, worker: true, approved: [{ username: 'alice', name: 'Alice A', approvedAt: '2026-11-27T10:00:00.000Z' }] }),
        teamApprove: () => Promise.resolve({ ok: true }),
        teamReject: () => Promise.resolve({ ok: true }),
        teamRevoke: () => Promise.resolve({ ok: true }),
      },
      Blob: FakeBlob, download() {}, console: console,
      window: {}, // R51 2026-11-30: load()'s catch touches window._r41ApprovalsManualRefresh (added R41)
    };
    vm.createContext(sb3);
    let threw3 = false;
    try {
      // NOTE: no memSrc prelude here — refreshMemberPcMap / teamMemberActivityLine are undefined.
      vm.runInContext('var _loadToken = 0;\nfunction renderTeamNotify(){}\n' + loadSrc, sb3);
      vm.runInContext('load();', sb3);
      await flushAll(10);
    } catch (e) { threw3 = true; }
    const names3 = list3.children.map((r) => r.children[0].textContent);
    const anames3 = alist3.children.map((r) => r.children[0].textContent);
    // Orphan spans created inside the guarded try{} before it throws are in
    // the registry but never attached to a row — count only ATTACHED spans.
    var attachedActs = 0;
    list3.children.concat(alist3.children).forEach(function (r) { r.children.forEach(function (c) { if (c.className === 'teamMemberActivity') attachedActs++; }); });
    check('L7', !threw3 && names3.length === 1 && names3[0] === 'Bob B' &&
      anames3.length === 1 && anames3[0] === 'Alice A' && attachedActs === 0,
      'load() without the MEM helpers still renders both lists (guarded calls skip the spans, never wipe the render) — threw=' + threw3 + ' pending=' + JSON.stringify(names3) + ' approved=' + JSON.stringify(anames3) + ' attachedActs=' + attachedActs);
  }
  // Stats down: rows still render, all spans show —.
  {
    const registry2 = [];
    const list2 = makeEl(registry2), note2 = makeEl(registry2), status2 = makeEl(registry2), alist2 = makeEl(registry2);
    const sb2 = {
      list: list2, note: note2, statusEl: status2,
      document: {
        getElementById(id) {
          if (id === 'teamApprovalsList') return list2;
          if (id === 'teamApprovalsNote') return note2;
          if (id === 'teamApprovalsStatus') return status2;
          if (id === 'teamApprovedList') return alist2;
          return null;
        },
        createElement() { return makeEl(registry2); },
        querySelectorAll(sel) {
          const cls = String(sel || '').replace(/^\./, '');
          return registry2.filter((e) => String(e.className || '').split(/\s+/).indexOf(cls) >= 0);
        },
      },
      confirm() { return true; },
      api: {
        teamApprovalsList: () => Promise.resolve({ ok: true, worker: true, workerError: '', pending: [{ username: 'bob', name: 'Bob B', requestedAt: '2026-11-28T09:00:00.000Z' }] }),
        teamApprovedList: () => Promise.resolve({ ok: true, worker: true, approved: [{ username: 'alice', name: 'Alice A', approvedAt: '2026-11-27T10:00:00.000Z' }] }),
        teamApprove: () => Promise.resolve({ ok: true }),
        teamReject: () => Promise.resolve({ ok: true }),
        teamRevoke: () => Promise.resolve({ ok: true }),
        getTelemetryStats: () => Promise.reject(new Error('Worker down')),
      },
      Blob: FakeBlob, download() {}, console: console,
      window: {}, // R51 2026-11-30: load()'s catch touches window._r41ApprovalsManualRefresh (added R41)
    };
    vm.createContext(sb2);
    let threw = false;
    try {
      vm.runInContext(memSrc + '\nvar _loadToken = 0;\nfunction renderTeamNotify(){}\n' + loadSrc, sb2);
      vm.runInContext('load();', sb2);
      await flushAll(10);
    } catch (e) { threw = true; }
    const spans2 = registry2.filter((e) => e.className === 'teamMemberActivity');
    check('L6', !threw && spans2.length === 2 &&
      spans2.every((s) => s.textContent === 'Last active — · Version —'),
      'stats rejected: load() still renders both lists, all activity spans fail-soft to —', 'spans: ' + spans2.length);
  }
}

(async function main() {
  try { await behaviourHelpers(); } catch (e) { check('B-SETUP', false, 'helpers vm harness threw: ' + (e && e.stack || e && e.message)); }
  try { await behaviourLoad(); } catch (e) { check('L-SETUP', false, 'load vm harness threw: ' + (e && e.stack || e && e.message)); }
  console.log('\n===== team-members/test.js: ' + PASS + ' PASS, ' + FAIL + ' FAIL =====');
  if (FAIL) { console.log('FAILED: ' + fails.join(', ')); process.exit(1); }
})();
