#!/usr/bin/env node
/* VERSION BUMP + STALE COPY FIX — focused test (2026-11-28, Round 40, v1.0.11).
   SCOPE: (1) top-level "version" in BOTH package.json files 1.0.10 -> 1.0.11
   (package-lock.json untouched, no dependency version touched); (2) Admin
   index.html ONLY — two stale user-visible strings left over from Round 39,
   when the approvals auto-poll was slowed 20s -> 120s:
     (a) helpTeamApprovals (~line 488): "every ~20 seconds" -> "every 2 minutes"
     (b) load() note (~line 7924): "Auto-refresh every 20 seconds."
         -> "Auto-refresh every 2 minutes."
   Poll interval code itself is NOT touched (startPoll already 120000).
   KNOWN NON-CHANGE (reported, not fixed): startPendingPoll() in BOTH builds
   still polls checkApproval every 20000 — that is a SINGLE-record approval
   check for the signed-up member, NOT a Worker list endpoint, so it costs no
   KV list ops and carries no user-visible "20 seconds" string. Do not "fix".
   The AUTO-POLL comment (~line 7969-7970) still says "slowed 20s -> 120s"
   and "20s polling burned 8,640 KV list ops/day" — history, not user copy.
   Exit 1 on any FAIL. */
'use strict';
const fs = require('fs');
const path = require('path');

const ADMIN = process.argv[2] || '/home/hatch/workspace/your_files/apex-admin-build';
const TEAM = process.argv[3] || '/home/hatch/workspace/your_files/apex-team-build';

let PASS = 0, FAIL = 0;
const fails = [];
function check(id, cond, note) {
  if (cond) { PASS++; console.log('PASS ' + id + (note ? ' — ' + note : '')); }
  else { FAIL++; fails.push(id); console.log('FAIL ' + id + (note ? ' — ' + note : '')); }
}
function countIn(s, pat) { return s.split(pat).length - 1; }
function read(p) { try { return fs.readFileSync(p, 'utf8'); } catch (e) { return null; } }

const adminPkgRaw = read(path.join(ADMIN, 'package.json'));
const teamPkgRaw = read(path.join(TEAM, 'package.json'));
const adminHtml = read(path.join(ADMIN, 'index.html'));
const teamHtml = read(path.join(TEAM, 'index.html'));
const adminLockRaw = read(path.join(ADMIN, 'package-lock.json'));
const teamLockRaw = read(path.join(TEAM, 'package-lock.json'));

let adminPkg = null, teamPkg = null, adminLock = null, teamLock = null;
try { adminPkg = JSON.parse(adminPkgRaw); } catch (e) { /* checked below */ }
try { teamPkg = JSON.parse(teamPkgRaw); } catch (e) { /* checked below */ }
try { adminLock = JSON.parse(adminLockRaw); } catch (e) { /* checked below */ }
try { teamLock = JSON.parse(teamLockRaw); } catch (e) { /* checked below */ }

// ---- (1) version bump: both package.json files parse + version is exactly 1.0.11 ----
check('R40-VER1', !!adminPkg && adminPkg.version === '1.0.22',
  'Admin package.json parses, version is exactly "1.0.22" (R52 2026-12-01: live bumped past R51 1.0.21 — v1.0.22 release 464042921, update.json live 1.0.22)');
check('R40-VER2', !!teamPkg && teamPkg.version === '1.0.22',
  'Team package.json parses, version is exactly "1.0.22" (R52 2026-12-01: live bumped past R51 1.0.21 — v1.0.22 release 464042921, update.json live 1.0.22)');

// ---- (2a) helpTeamApprovals copy: "every 2 minutes" ----
const helpLine = adminHtml ? (adminHtml.split('\n').find((l) => l.includes('id="helpTeamApprovals"')) || '') : '';
check('R40-VER3', helpLine.includes('every 2 minutes'),
  'Admin helpTeamApprovals says "every 2 minutes"', helpLine.trim().slice(0, 120));

// ---- (2b) load() note copy: "Auto-refresh every 2 minutes." ----
check('R40-VER4', !!adminHtml && adminHtml.includes('Auto-refresh every 2 minutes.'),
  'Admin load() note says "Auto-refresh every 2 minutes."');

// ---- stale strings fully gone (both builds) ----
check('R40-VER5', !!adminHtml && countIn(adminHtml, 'every ~20 seconds') === 0,
  'Admin index.html: zero remaining "every ~20 seconds"');
check('R40-VER6', !!adminHtml && countIn(adminHtml, 'Auto-refresh every 20 seconds') === 0,
  'Admin index.html: zero remaining "Auto-refresh every 20 seconds"');
check('R40-VER7', !!adminHtml && !!teamHtml &&
  countIn(adminHtml, '20 seconds') === 0 && countIn(teamHtml, '20 seconds') === 0,
  'Zero "20 seconds" left in EITHER build index.html (user-visible copy)');

// ---- poll interval code untouched: startPoll still 120000, exactly once on its line ----
const spLine = adminHtml ? (adminHtml.split('\n').find((l) => l.includes('function startPoll()')) || '') : '';
check('R40-VER8', spLine.includes('},120000)') && countIn(spLine, '120000') === 1 && !/\b20000\b/.test(spLine),
  'startPoll interval still 120000, exactly once on its line, no 20000', spLine.trim().slice(0, 120));
check('R40-VER9', !!teamHtml && countIn(teamHtml, 'startPoll') === 0,
  'Team build still has no startPoll (Admin-only)');

// ---- package-lock.json untouched (still parses, top-level version still 1.0.2) ----
check('R40-VER10', !!adminLock && !!teamLock && adminLock.version === '1.0.2' && teamLock.version === '1.0.2',
  'package-lock.json untouched in both builds (still parses, top-level version "1.0.2", NOT bumped)');

// ---- known non-change: member-side pendingPoll stays 20000 (single-record check) ----
check('R40-VER11', !!adminHtml && !!teamHtml &&
  countIn(adminHtml, 'setInterval(checkApproval, 20000)') === 1 &&
  countIn(teamHtml, 'setInterval(checkApproval, 20000)') === 1,
  'startPendingPoll still 20000 in BOTH builds (single-record checkApproval — intentional, NOT a list poll)');

console.log('\n===== version-bump/test.js: ' + PASS + ' PASS, ' + FAIL + ' FAIL =====');
if (FAIL) { console.log('FAILED: ' + fails.join(', ')); process.exit(1); }
