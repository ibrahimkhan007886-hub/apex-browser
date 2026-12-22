#!/usr/bin/env node
/* TEAM INSTANT — focused test (2026-11-28, Round 40, Admin Team Approvals
   audit + instant signup display).
   SCOPE: (1) audit fixes in Admin buildTeamApprovals/load() + main.js
   team-approvals handlers; (2) NEW pending-meta poll — Worker v4.3
   GET /team/pending-meta returns {ok, seq, pendingCount, lastSignupAt,
   lastChangeAt}; Admin polls it every 10s ONLY while the Team Approvals
   panel (Settings overlay #groqSettings) is open; a seq change fetches the
   full lists ONCE via the existing load(). A single-record GET is NOT a KV
   list op, so the 10s poll stays inside the Cloudflare free quota (the
   1,000/day limit is on LIST ops only). The 120s list poll, the Refresh 3s
   countdown and all G10-locked code are untouched.
   FAIL-SOFT: v4.3 not deployed / non-200 / error -> silently keep the 120s
   poll, NO error toast, retry on the next 10s tick.
   Usage: node test.js [adminDir] [teamDir] (defaults: live build dirs).
   Run against the R40 freeze for 100% PASS. Exit 1 on any FAIL. */
'use strict';
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const vm = require('vm');

const ADMIN = process.argv[2] || '/home/hatch/workspace/your_files/apex-admin-build';
const TEAM = process.argv[3] || '/home/hatch/workspace/your_files/apex-team-build';

let PASS = 0, FAIL = 0;
const fails = [];
function check(id, cond, note) {
  if (cond) { PASS++; console.log('PASS ' + id + (note ? ' — ' + note : '')); }
  else { FAIL++; fails.push(id); console.log('FAIL ' + id + (note ? ' — ' + note : '')); }
}
function countIn(s, pat) { return s.split(pat).length - 1; }
function md5(s) { return crypto.createHash('md5').update(s).digest('hex'); }
// Brace-matched function extraction — same comment/regex-aware scanner as
// team-poll/test.js (a bare brace counter breaks on apostrophes in comments
// and braces inside template literals / regexes).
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
const adminPreload = fs.readFileSync(path.join(ADMIN, 'preload.js'), 'utf8');
const teamPreload = fs.readFileSync(path.join(TEAM, 'preload.js'), 'utf8');
const flush = () => new Promise((r) => setImmediate(r));
function deferred() { let res, rej; const p = new Promise((a, b) => { res = a; rej = b; }); return { p: p, resolve: res, reject: rej }; }

// ---------- STATIC: audit fixes (Admin index.html) ----------
check('A1', countIn(adminHtml, 'id="teamApprovalsLastChecked"') === 1 &&
  adminHtml.includes('R40-INST1'),
  'last-checked hint span present in the Approvals Refresh row (R40-INST1)');
check('A2', countIn(adminHtml, 'R40-INST2') >= 3 &&
  adminHtml.includes('var _loadToken = 0;') && adminHtml.includes('var _tok = ++_loadToken;') &&
  countIn(adminHtml, 'if(_tok!==_loadToken) return;') === 2,
  'load() token guard: token declared, stamped per load, stale pending + approved responses ignored (R40-INST2)');
check('A3', !adminHtml.includes("'Worker v2 connected —") &&
  adminHtml.includes("'Worker connected — showing this PC + Worker pending requests."),
  'stale "Worker v2 connected" note fixed to "Worker connected" (R40-INST3; the fix comment naming the old text does not count as live copy)');
check('A4', adminHtml.includes("if(r.workerError && statusEl && !statusEl.textContent) statusEl.textContent=r.workerError;"),
  'load() no longer clobbers an Approve/Reject/Remove/Import success message with workerError (R40-INST4)');
check('A5', !adminHtml.includes('Worker v3') &&
  adminHtml.includes('Auto-refresh every 2 minutes.') &&
  !adminHtml.includes('Auto-refresh every 20 seconds') &&
  !adminHtml.includes('every ~20 seconds'),
  'no stale Worker-v3 / 20-seconds copy left in the Admin Approvals panel');
check('A6', countIn(adminHtml, 'R40-INST6') === 3 &&
  adminHtml.includes('ap.disabled=true; rj.disabled=true;') &&
  adminHtml.includes('if(ap.disabled) return;') && adminHtml.includes('if(rj.disabled) return;') &&
  adminHtml.includes('if(rm.disabled) return;'),
  'Approve / Reject / Remove buttons disable while the request is in flight, no double-submit (R40-INST6)');
check('A7', adminHtml.includes("('Approved @'+p.username+' — they can log in now.')") &&
  adminHtml.includes("('Rejected @'+p.username+' — request removed.')") &&
  adminHtml.includes("('Removed @'+m.username+' — they can no longer log in.')"),
  'success messages unchanged (Approve / Reject / Remove wording identical)');
check('A8', adminHtml.includes('id="teamApprovalsImport"') &&
  adminHtml.includes("api.teamApprovalsImportFile()") &&
  adminHtml.includes('Imported ') && adminHtml.includes(' request(s), skipped '),
  'Import-from-file path intact (import -> status -> load())');

// ---------- STATIC: meta poll wiring (Admin index.html) ----------
check('M1', adminHtml.includes('function teamApprovalsPanelOpen(){') &&
  adminHtml.includes("getElementById('groqSettings')") &&
  adminHtml.includes("classList.contains('hidden')") &&
  adminHtml.includes("getElementById('teamApprovalsSection')"),
  'panel-open check = Settings overlay #groqSettings not hidden + Approvals section present (R40-INST7)');
check('M2', adminHtml.includes('function checkPendingMeta(){') &&
  adminHtml.includes('api.teamPendingMeta()') &&
  adminHtml.includes('function startMetaPoll(){') &&
  adminHtml.includes('},10000);') &&
  countIn(adminHtml, 'startMetaPoll();') === 1,
  'meta poll defined: checkPendingMeta via api.teamPendingMeta, startMetaPoll every 10000ms (R40-INST7)');
check('M3', adminHtml.includes('if(!teamApprovalsPanelOpen()) return; /* panel closed: no network at all */') &&
  adminHtml.includes('if(!api.teamPendingMeta) return;'),
  'meta tick fetches NOTHING while the panel is closed, and no-ops when the IPC is missing (fail-soft)');
check('M4', adminHtml.includes("if(!m||!m.ok||typeof m.seq!=='number'){ return; }") &&
  adminHtml.includes('NO toast, NO error text') &&
  countIn(adminHtml, 'fail-soft') >= 2,
  'meta fail-soft: bad / non-200 / missing endpoint -> silent return, no toast, no error text (R40-INST7)');
check('M5', adminHtml.includes("if(_metaSeq===null){ _metaSeq=m.seq; return; }") &&
  adminHtml.includes("if(m.seq!==_metaSeq){ _metaSeq=m.seq;"),
  'first meta sighting only sets the baseline (no load); a seq change fetches the lists ONCE (R40-INST7)');
check('M6', adminHtml.includes("setLastChecked('Last checked '+_now+(typeof m.pendingCount==='number'?' · '+m.pendingCount+' pending':''))"),
  'last-checked hint updated on every successful meta check with time + pending count (R40-INST1)');
check('M7', adminHtml.includes('var _metaUnlocked = !(info && info.pinSet);') &&
  adminHtml.includes("_metaUnlocked=true; /* R40-INST10") &&
  adminHtml.includes('if(_metaUnlocked){ try{ load(); }catch(e){} }'),
  'meta-triggered load() gated on the PIN unlock — never renders requests behind the PIN gate (R40-INST10)');

// ---------- STATIC: untouched behaviour ----------
const spLine = adminHtml.split('\n').find((l) => l.includes('function startPoll()')) || '';
check('U1', spLine.includes('},120000)'), '120s list auto-poll UNCHANGED (startPoll still 120000)', spLine.trim().slice(0, 120));
check('U2', countIn(adminHtml, 'startPoll();') === 3,
  'startPoll still called from all 3 sites (key-save, PIN unlock, no-PIN)');
check('U3', adminHtml.includes('function refreshApprovalsCountdown(){') &&
  adminHtml.includes("rf.textContent = 'Refreshing… 3…'") &&
  adminHtml.includes("addEventListener('click',refreshApprovalsCountdown)"),
  'Refresh 3s countdown UNCHANGED');
check('U4', extractFn(adminHtml, 'load()').includes('api.teamApprovalsList()') &&
  extractFn(adminHtml, 'load()').includes('api.teamApprovedList()'),
  'load() still fetches BOTH lists (pending + approved)');
check('U5', countIn(teamHtml, 'startPoll') === 0 && countIn(teamHtml, 'teamApprovalsSection') === 0 &&
  countIn(teamHtml, 'R40-INST') === 0 && countIn(teamHtml, 'teamPendingMeta') === 0,
  'Team build has no Approvals panel, no startPoll, no INST markers (Admin-only)');
check('U6', countIn(adminHtml, 'R40-INST1') >= 2 && countIn(adminHtml, 'R40-INST7') >= 5 &&
  countIn(adminHtml, 'R40-INST10') === 2,
  'INST markers present in Admin index.html (INST1/INST7/INST10 counts sane)');

// ---------- STATIC: main.js team-pending-meta IPC (both builds, byte-identical) ----------
const metaHandlerAdmin = extractFn(adminMain, 'team-pending-meta');
check('H1', adminMain.includes("ipcMain.handle('team-pending-meta'") &&
  adminMain.includes("apexTeamWorker('/team/pending-meta', { method: 'GET', admin: true })"),
  'Admin main.js: team-pending-meta IPC -> Worker GET /team/pending-meta with admin key (R40-INST8)');
check('H2', adminMain.includes("if (!base || !key) return { ok: false, error: 'not-configured' };") &&
  adminMain.includes("if (res.http !== 200 || !res.data || res.data.ok !== true) return { ok: false, error: 'Worker reply: HTTP ' + res.http };") &&
  adminMain.includes('seq: (typeof res.data.seq') && adminMain.includes('pendingCount:') &&
  adminMain.includes('lastSignupAt:') && adminMain.includes('lastChangeAt:'),
  'IPC returns {ok, seq, pendingCount, lastSignupAt, lastChangeAt} on 200, {ok:false} otherwise (R40-INST8)');
{
  const hTeam = extractFn(teamMain, 'team-pending-meta');
  // extractFn looks for 'function team-pending-meta' — IPC handlers are arrow
  // fns, so extract by handler bounds instead for the parity check.
  const slice = (s) => {
    const a = s.indexOf("ipcMain.handle('team-pending-meta'");
    if (a < 0) return '';
    const b = s.indexOf('ipcMain.handle', a + 10);
    return b < 0 ? s.slice(a) : s.slice(a, b);
  };
  check('H3', slice(teamMain).length > 0 && md5(slice(adminMain)) === md5(slice(teamMain)),
    'team-pending-meta handler BYTE-IDENTICAL Admin vs Team main.js (G2)');
  const guardAt = teamMain.indexOf("if (APEX_FLAVOUR === 'admin') {");
  const metaAt = teamMain.indexOf("ipcMain.handle('team-pending-meta'");
  const afterAt = teamMain.indexOf("ipcMain.handle('apex-check-update'");
  check('H4', guardAt >= 0 && metaAt > guardAt && afterAt > metaAt,
    'handler lives inside the admin-flavour guarded block (same as the other team-approvals handlers)');
}
check('H5', !adminMain.includes('— Worker v3 not deployed yet? Showing this PC only.') && !teamMain.includes('— Worker v3 not deployed yet? Showing this PC only.') &&
  adminMain.includes(" — showing this PC only.';") && !adminMain.includes('// Worker v2 is LIVE') &&
  !teamMain.includes('// Worker v2 is LIVE'),
  'stale "Worker v3 not deployed yet?" / "Worker v2 is LIVE" live copy fixed in BOTH mains (R40-INST5; fix comments naming the old text do not count)');
check('H6', adminMain.includes("'/team/pending'") && adminMain.includes("'/team/approved'") &&
  adminMain.includes("'/team/approve'") && adminMain.includes("'/team/reject'") &&
  adminMain.includes("'/team/revoke'"),
  'existing team Worker endpoints untouched in main.js');

// ---------- STATIC: preload ----------
check('P1', adminPreload.includes("teamPendingMeta: () => ipcRenderer.invoke('team-pending-meta')"),
  'Admin preload exposes teamPendingMeta (R40-INST9)');
check('P2', countIn(teamPreload, 'teamPendingMeta') === 0 && countIn(teamPreload, 'teamApprovalsList') === 0,
  'Team preload gains NO Admin approvals APIs (no leak)');

// ---------- STATIC: G10 locked regions ----------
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

// ---------- BEHAVIOUR: meta poll in vm (fake timers, sync thenables) ----------
function makeEl() {
  const el = {
    children: [], textContent: '', className: '', disabled: false, style: {},
    _h: {}, appendChild(c) { this.children.push(c); },
    addEventListener(ev, fn) { this._h[ev] = fn; },
    classList: { contains() { return false; }, add() {}, remove() {} },
    setAttribute() {},
  };
  let _html = '';
  Object.defineProperty(el, 'innerHTML', {
    get() { return _html; },
    set(v) { _html = v; if (v === '') el.children.length = 0; },
  });
  return el;
}
function syncThenable(value) {
  return { then(fn) { fn(value); return { catch() {} }; }, catch() {} };
}
function metaHarness(info, panelOpen) {
  const overlay = { classList: { contains() { return !panelOpen; } } };
  const section = makeEl();
  const lastEl = makeEl();
  const timers = {}; let nextId = 1;
  let loadCalls = 0;
  const st = {
    metaCalls: 0,
    metaResult: { ok: true, seq: 1, pendingCount: 0, lastSignupAt: null, lastChangeAt: '2026-11-28T14:00:00.000Z' },
    metaImpl: null, // () => thenable | throws
    rejectNext: false,
  };
  const sb = {
    info: info,
    document: {
      getElementById(id) {
        if (id === 'groqSettings') return overlay;
        if (id === 'teamApprovalsSection') return section;
        if (id === 'teamApprovalsLastChecked') return lastEl;
        return null;
      },
    },
    window: {},
    load() { loadCalls++; },
    setInterval(fn, ms) { const id = nextId++; timers[id] = { fn: fn, ms: ms }; return id; },
    clearInterval(id) { delete timers[id]; },
    api: {
      teamPendingMeta() {
        st.metaCalls++;
        if (st.metaImpl) return st.metaImpl();
        if (st.rejectNext) return { then() { return { catch(fn) { fn(new Error('boom')); } }; }, catch(fn) { fn(new Error('boom')); } };
        return syncThenable(st.metaResult);
      },
    },
  };
  vm.createContext(sb);
  const metaStart = adminHtml.indexOf('var _metaSeq = null;');
  const metaEnd = adminHtml.indexOf('startMetaPoll();', metaStart) + 'startMetaPoll();'.length;
  vm.runInContext(adminHtml.slice(metaStart, metaEnd), sb);
  return {
    sb: sb, st: st, timers: timers, lastEl: lastEl,
    loadCalls() { return loadCalls; },
    tick() { Object.keys(timers).forEach((id) => timers[id].fn()); },
    setOpen(v) { panelOpen = v; overlay.classList.contains = function () { return !panelOpen; }; },
  };
}
async function behaviourMeta() {
  // Closed panel: no network at all.
  {
    const h = metaHarness(null, false);
    check('B1', Object.keys(h.timers).length === 1 && h.timers[Object.keys(h.timers)[0]].ms === 10000,
      'meta poll: exactly one 10s interval');
    h.tick();
    check('B2', h.st.metaCalls === 0 && h.loadCalls() === 0,
      'panel closed: 10s tick makes NO meta fetch and NO load');
    h.setOpen(true);
    h.tick();
    check('B3', h.st.metaCalls === 1 && h.loadCalls() === 0,
      'panel open, first tick: meta fetched once, load NOT called (baseline only)');
    check('B4', h.lastEl.textContent.indexOf('Last checked') === 0 && h.lastEl.textContent.indexOf('0 pending') >= 0,
      'last-checked hint shows time + pending count after first meta check', h.lastEl.textContent);
    h.tick();
    check('B5', h.st.metaCalls === 2 && h.loadCalls() === 0,
      'seq unchanged: second tick fetches meta again but load still NOT called');
    h.st.metaResult = { ok: true, seq: 2, pendingCount: 1, lastSignupAt: '2026-11-28T14:01:00.000Z', lastChangeAt: '2026-11-28T14:01:00.000Z' };
    h.tick();
    check('B6', h.loadCalls() === 1, 'seq changed 1->2: load() called exactly ONCE');
    h.tick();
    check('B7', h.loadCalls() === 1, 'seq unchanged after change: no second load');
    h.st.metaResult = { ok: true, seq: 3, pendingCount: 2, lastSignupAt: '2026-11-28T14:02:00.000Z', lastChangeAt: '2026-11-28T14:02:00.000Z' };
    h.tick();
    check('B8', h.loadCalls() === 2, 'seq changed 2->3: load() called exactly once more (total 2)');
    // Fail-soft: non-ok result (404/500 shape).
    const hintBefore = h.lastEl.textContent;
    h.st.metaResult = { ok: false, error: 'Worker reply: HTTP 404' };
    let threw = false;
    try { h.tick(); } catch (e) { threw = true; }
    check('B9', !threw && h.loadCalls() === 2 && h.lastEl.textContent === hintBefore,
      'fail-soft on ok:false: no throw, no load, hint untouched (no error spam)');
    h.st.metaResult = { ok: true, seq: 3, pendingCount: 2, lastSignupAt: null, lastChangeAt: '2026-11-28T14:02:00.000Z' };
    h.tick();
    check('B10', h.st.metaCalls >= 5 && h.loadCalls() === 2,
      'next tick retries the meta endpoint and still works (no load, seq unchanged)');
    // Fail-soft: rejected promise.
    h.st.rejectNext = true;
    threw = false;
    try { h.tick(); } catch (e) { threw = true; }
    check('B11', !threw && h.loadCalls() === 2, 'fail-soft on rejected meta call: no throw, no load');
    h.st.rejectNext = false;
    h.tick();
    check('B12', h.loadCalls() === 2, 'tick after a rejection retries cleanly (seq unchanged, no load)');
    // Panel closed again: ticks stop fetching.
    h.setOpen(false);
    const mc = h.st.metaCalls;
    h.tick();
    check('B13', h.st.metaCalls === mc && h.loadCalls() === 2,
      'panel closed again: ticks make no further meta fetches');
  }
  // Missing IPC (old main/preload): fail-soft, no throw.
  {
    const h = metaHarness(null, true);
    delete h.sb.api.teamPendingMeta;
    let threw = false;
    try { h.tick(); } catch (e) { threw = true; }
    check('B14', !threw && h.loadCalls() === 0, 'api.teamPendingMeta missing: tick is a silent no-op, 120s poll unaffected');
  }
  // PIN-locked: meta updates the hint but must NOT render lists behind the gate.
  {
    const h = metaHarness({ pinSet: true }, true);
    h.tick();
    check('B15', h.loadCalls() === 0 && h.lastEl.textContent.indexOf('Last checked') === 0,
      'PIN-locked, first tick: baseline set, hint live, no load');
    h.st.metaResult = { ok: true, seq: 9, pendingCount: 1, lastSignupAt: '2026-11-28T14:03:00.000Z', lastChangeAt: '2026-11-28T14:03:00.000Z' };
    h.tick();
    check('B16', h.loadCalls() === 0,
      'PIN-locked, seq changed: load() NOT called — requests never render behind the PIN gate');
  }
}

// ---------- BEHAVIOUR: real load() in vm (token race, clobber guard, double-submit) ----------
async function behaviourLoad() {
  const listEl = makeEl(), noteEl = makeEl(), statusEl = makeEl(), alistEl = makeEl();
  let pendingImpl, approvedImpl;
  let approveCalls = 0, rejectCalls = 0;
  let approveD = null, rejectD = null;
  const apiStub = {
    teamApprovalsList() { return pendingImpl(); },
    teamApprovedList() { return approvedImpl(); },
    teamApprove() { approveCalls++; return approveD.p; },
    teamReject() { rejectCalls++; return rejectD.p; },
    teamRevoke() { return Promise.resolve({ ok: true }); },
  };
  const sb = {
    window: {}, // R51 2026-11-30: load()'s catch touches window._r41ApprovalsManualRefresh (added R41) — without this the vm throws ReferenceError
    list: listEl, note: noteEl, statusEl: statusEl,
    document: {
      getElementById(id) {
        if (id === 'teamApprovedList') return alistEl;
        return null;
      },
      createElement() { return makeEl(); },
    },
    confirm() { return true; },
    api: apiStub,
  };
  vm.createContext(sb);
  const loadSrc = extractFn(adminHtml, 'load()');
  check('L0', !!loadSrc && loadSrc.indexOf('function load()') === 0, 'load() extracts cleanly for vm');
  vm.runInContext('var _loadToken = 0;\n' + loadSrc, sb);
  approvedImpl = () => Promise.resolve({ ok: true, approved: [] });
  // Race: slow first load vs fast second load — stale must not win.
  {
    const d1 = deferred(), d2 = deferred();
    let n = 0;
    pendingImpl = () => (++n === 1 ? d1.p : d2.p);
    vm.runInContext('load(); load();', sb);
    d2.resolve({ ok: true, worker: true, workerError: '', pending: [{ username: 'u2', name: 'User Two', requestedAt: '2026-11-28T10:00:00.000Z' }] });
    await flush(); await flush();
    d1.resolve({ ok: true, worker: true, workerError: '', pending: [{ username: 'u1', name: 'User One', requestedAt: '2026-11-28T09:00:00.000Z' }] });
    await flush(); await flush();
    const names = listEl.children.map((r) => r.children[0].textContent);
    check('L1', names.length === 1 && names[0] === 'User Two',
      'token race: slow stale load ignored, fast newer load renders (no re-shown member)', JSON.stringify(names));
    check('L2', noteEl.textContent.indexOf('Worker connected') === 0,
      'note reads "Worker connected" (no stale v2)', noteEl.textContent.slice(0, 40));
  }
  // Clobber guard: workerError must not overwrite a success message.
  {
    statusEl.textContent = 'Approved @u2 — they can log in now.';
    pendingImpl = () => Promise.resolve({ ok: true, worker: true, workerError: 'Worker reply: HTTP 500', pending: [] });
    vm.runInContext('load();', sb);
    await flush(); await flush();
    check('L3', statusEl.textContent === 'Approved @u2 — they can log in now.',
      'workerError on a later load does NOT clobber the Approve success message');
  }
  // Approve double-click: one call, buttons disabled, success message kept.
  {
    pendingImpl = () => Promise.resolve({ ok: true, worker: true, workerError: '', pending: [{ username: 'u3', name: 'User Three', requestedAt: '2026-11-28T11:00:00.000Z' }] });
    vm.runInContext('load();', sb);
    await flush(); await flush();
    const row = listEl.children[0];
    const btns = row.children[3];
    const ap = btns.children[0], rj = btns.children[1];
    approveCalls = 0; approveD = deferred();
    ap._h.click();
    check('L4', ap.disabled === true && rj.disabled === true && approveCalls === 1,
      'Approve click: both buttons disabled, exactly one teamApprove call');
    ap._h.click();
    check('L5', approveCalls === 1, 'Approve double-click during flight ignored (still one call)');
    approveD.resolve({ ok: true });
    await flush(); await flush();
    check('L6', statusEl.textContent === 'Approved @u3 — they can log in now.',
      'Approve success message shown and kept (load() after it does not clobber)');
  }
  // Reject double-click.
  {
    const row = listEl.children[0];
    const btns = row.children[3];
    const ap = btns.children[0], rj = btns.children[1];
    rejectCalls = 0; rejectD = deferred();
    rj._h.click();
    check('L7', ap.disabled === true && rj.disabled === true && rejectCalls === 1,
      'Reject click: both buttons disabled, exactly one teamReject call');
    rj._h.click();
    check('L8', rejectCalls === 1, 'Reject double-click during flight ignored (still one call)');
    rejectD.resolve({ ok: true });
    await flush(); await flush();
    check('L9', statusEl.textContent === 'Rejected @u3 — request removed.',
      'Reject success message shown');
  }
}

(async function main() {
  try { await behaviourMeta(); } catch (e) { check('B-SETUP', false, 'meta vm harness threw: ' + (e && e.message)); }
  try { await behaviourLoad(); } catch (e) { check('L-SETUP', false, 'load vm harness threw: ' + (e && e.stack || e && e.message)); }
  console.log('\n===== team-instant/test.js: ' + PASS + ' PASS, ' + FAIL + ' FAIL =====');
  if (FAIL) { console.log('FAILED: ' + fails.join(', ')); process.exit(1); }
})();
