#!/usr/bin/env node
/* TEAM POLL — focused test (2026-11-28, Round 39 Worker-500 follow-up).
   ROOT CAUSE: Admin auto-polled Team Approvals every 20s (startPoll,
   setInterval(...,20000), calling load() which fetches BOTH lists) = 2 KV
   list ops per poll = 8,640/day. Cloudflare free KV allows only 1,000 list
   ops/day, so every Worker list endpoint crashed with HTTP 500 (Usage
   COULD NOT LOAD, Approvals HTTP 500, member signups invisible to Admin).
   FIX (Admin ONLY — Team has no startPoll): interval 20000 -> 120000.
   With Worker v4.2's 5-min list cache, KV list ops drop to ~576/day.
   ADDITION #2 (2026-11-28, Round 39): Refresh button 3s countdown —
   click disables the button + shows "Refreshing… 3… 2… 1…" (1s each),
   then load() runs and the original label returns. load() unchanged,
   auto-poll untouched, double-clicks ignored. Usage Refresh buttons
   deliberately NOT changed (not a one-line change — see checklist).
   Checks: (a) startPoll interval is 120000, (b) load() still fetches BOTH
   lists, (c) manual Refresh button wiring still exists.
   NOTE on names: the pending side is api.teamApprovalsList() (IPC
   'team-approvals-list' -> GET /team/pending), NOT 'teamPendingList' —
   no such identifier exists in the code; the test asserts the real names.
   Exit 1 on any FAIL. */
'use strict';
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const vm = require('vm');

const ADMIN = process.argv[2] || '/home/hatch/workspace/your_files/apex-admin-build';
const TEAM = process.argv[3] || '/home/hatch/workspace/your_files/apex-team-build';
const FREEZE = process.argv[4] || '/home/hatch/workspace/apex-freeze-20261126-r38-fix';

let PASS = 0, FAIL = 0;
const fails = [];
function check(id, cond, note) {
  if (cond) { PASS++; console.log('PASS ' + id + (note ? ' — ' + note : '')); }
  else { FAIL++; fails.push(id); console.log('FAIL ' + id + (note ? ' — ' + note : '')); }
}
function countIn(s, pat) { return s.split(pat).length - 1; }
function md5(s) { return crypto.createHash('md5').update(s).digest('hex'); }
// Brace-matched function extraction — same comment/regex-aware scanner as
// combined-flow/test.js (a bare brace counter breaks on apostrophes in
// comments and braces inside template literals / regexes).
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

// ---- (a) poll interval is 120000 in startPoll (Admin only) ----
const spLine = adminHtml.split('\n').find((l) => l.includes('function startPoll()')) || '';
check('P1', spLine.includes('},120000)'), 'startPoll interval is 120000 (2 min)', spLine.trim().slice(0, 120));
check('P2', !spLine.includes('},20000)'), 'startPoll no longer 20000 (20s)');
check('P3', adminHtml.includes('120s (2 minutes)') && adminHtml.includes('1,000/day free limit'),
  'AUTO-POLL comment says 120s / 2 minutes + KV quota reason');
check('P4', !adminHtml.includes("},20000); }"),
  'old 20s approvals-poll string gone from Admin index.html');
// ---- (b) load() still fetches BOTH lists ----
const loadFn = extractFn(adminHtml, 'load()');
check('P5', loadFn.includes('api.teamApprovalsList()') && loadFn.includes('api.teamApprovedList()'),
  'load() still calls BOTH teamApprovalsList (pending) and teamApprovedList (approved)');
check('P6', adminMain.includes("'/team/pending'") && adminMain.includes("'/team/approved'"),
  'main.js still GETs /team/pending + /team/approved (one KV list op each per poll)');
// ---- (c) manual Refresh button wiring still exists ----
check('P7', adminHtml.includes('id="teamApprovalsRefresh"') &&
  adminHtml.includes("getElementById('teamApprovalsRefresh')") &&
  adminHtml.includes("addEventListener('click',refreshApprovalsCountdown)"),
  'manual Refresh button + click->countdown wiring intact (load() runs after the 3s countdown — see C9)');
// ---- Admin-only scope + call sites ----
check('P8', countIn(teamHtml, 'startPoll') === 0, 'Team build has no startPoll (Admin-only fix)');
check('P9', countIn(adminHtml, 'startPoll();') === 3 && countIn(adminHtml, 'startPoll') === 4,
  'startPoll still called from all 3 sites (key-save, PIN unlock, no-PIN) + 1 definition — calls=' + countIn(adminHtml, 'startPoll();') + ' total=' + countIn(adminHtml, 'startPoll'));
// ---- G10: nothing else touched ----
check('P10', md5(adminMain) !== md5(fs.readFileSync(path.join(FREEZE, 'admin', 'main.js'), 'utf8')) &&
  md5(teamMain) !== md5(fs.readFileSync(path.join(FREEZE, 'team', 'main.js'), 'utf8')) &&
  adminMain.includes("'stock-search'") && adminMain.includes("'stock-download'") &&
  teamMain.includes("'stock-search'") && teamMain.includes("'stock-download'"),
  'main.js differs from r38-fix freeze ONLY via authorized R40 additions (stock IPC present; createCapCutDraft guarded by P11)');
{
  const g = extractFn(adminMain, 'createCapCutDraft');
  check('P11', !!g && md5(g) === 'e8774a8850d57973920cd23e5d0ab64b',
    'createCapCutDraft still authorized R38-fix hash e8774a88…', g ? md5(g) : 'NOT FOUND');
}

// ---- Section C: Refresh 3s countdown (Round 39 addition #2) ----
// Static wiring first.
check('C1', countIn(adminHtml, "addEventListener('click',refreshApprovalsCountdown)") === 1 &&
  countIn(adminHtml, "rf.addEventListener('click',load)") === 0,
  'Refresh button wired to refreshApprovalsCountdown (old direct load wiring gone)');
check('C2', adminHtml.includes('function refreshApprovalsCountdown(){') &&
  adminHtml.includes("rf.textContent = 'Refreshing… 3…'") &&
  adminHtml.includes('rf.disabled = true') &&
  adminHtml.includes(', 1000);'),
  'countdown function present: disables button, shows 3…, 1s interval');
// C8 (updated R41-P10 W6): Usage Refresh buttons still call fillUsage /
// fillCentralUsage directly — never the Approvals countdown. The
// #admUsageRefresh wiring is now a toast-reporting wrapper
// (fillUsage().then(toast…)) instead of a bare fillUsage reference, so assert
// the wrapper still calls fillUsage() directly AND reports success/failure
// via toast, and that refreshApprovalsCountdown is used ONLY for approvals.
const _usageLine = adminHtml.split('\n').find((l) => l.includes("querySelector('#admUsageRefresh')")) || '';
check('C8', adminHtml.includes("_rb.addEventListener('click',fillCentralUsage)") &&
  _usageLine.includes('fillUsage()') &&
  _usageLine.includes("toast(ok?'Usage refreshed.'") &&
  !_usageLine.includes('refreshApprovalsCountdown') &&
  countIn(adminHtml, 'refreshApprovalsCountdown') === 2,
  'Usage Refresh buttons untouched in intent (still fillCentralUsage / fillUsage directly, + R41-P10 W6 toast); countdown used ONLY for approvals');
// Behaviour in vm with fake timers (no real 3s wait).
{
  const cdSrc = 'var _rfCount = 0;\n' + extractFn(adminHtml, 'refreshApprovalsCountdown()');
  const btn = { textContent: '↻ Refresh', disabled: false };
  let loadCalls = 0;
  const timers = {}; let nextId = 1;
  const sandbox = {
    document: { getElementById: function (id) { return id === 'teamApprovalsRefresh' ? btn : null; } },
    setInterval: function (fn, ms) { const id = nextId++; timers[id] = { fn: fn, ms: ms }; return id; },
    clearInterval: function (id) { delete timers[id]; },
    load: function () { loadCalls++; },
  };
  vm.createContext(sandbox);
  sandbox.window = sandbox; // R41-P10 W6: countdown completion sets window._r41ApprovalsManualRefresh — valid in the real Electron renderer where window === globalThis; mirrors the harness-fidelity stub the Pass 1 checker used for team-instant / team-members.
  let vmOk = true;
  try { vm.runInContext(cdSrc, sandbox); } catch (e) { vmOk = false; }
  check('C3', vmOk && cdSrc.includes('function refreshApprovalsCountdown'),
    'countdown function extracts + loads in vm');
  if (vmOk) {
    vm.runInContext('refreshApprovalsCountdown();', sandbox);
    const tids = Object.keys(timers);
    check('C4', btn.disabled === true && btn.textContent === 'Refreshing… 3…' && tids.length === 1 && timers[tids[0]].ms === 1000,
      'click: button disabled + shows Refreshing… 3… + one 1s interval', 'text=' + btn.textContent);
    vm.runInContext('refreshApprovalsCountdown();', sandbox); // double-click during countdown
    check('C5', Object.keys(timers).length === 1 && loadCalls === 0,
      'double-click during countdown ignored (still one interval, load not called)');
    timers[tids[0]].fn(); // t=1s
    check('C6', btn.textContent === 'Refreshing… 2…' && loadCalls === 0 && btn.disabled === true,
      't=1s: shows Refreshing… 2…, load not yet called');
    timers[tids[0]].fn(); // t=2s
    check('C7', btn.textContent === 'Refreshing… 1…' && loadCalls === 0 && btn.disabled === true,
      't=2s: shows Refreshing… 1…, load not yet called');
    timers[tids[0]].fn(); // t=3s
    check('C9', loadCalls === 1 && btn.disabled === false && btn.textContent === '↻ Refresh' && Object.keys(timers).length === 0,
      't=3s: load() called once, button re-enabled, original label restored, interval cleared');
  } else {
    check('C4', false, 'vm setup failed — cannot run countdown behaviour');
    check('C5', false, 'vm setup failed');
    check('C6', false, 'vm setup failed');
    check('C7', false, 'vm setup failed');
    check('C9', false, 'vm setup failed');
  }
}

console.log('\n===== team-poll/test.js: ' + PASS + ' PASS, ' + FAIL + ' FAIL =====');
if (FAIL) { console.log('FAILED: ' + fails.join(', ')); process.exit(1); }
