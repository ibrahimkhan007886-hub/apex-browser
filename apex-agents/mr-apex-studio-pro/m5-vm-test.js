// APEX QA — Mr Apex Studio Pro Agent: M5 vm test (CHECKLIST M5, 2026-11-29 Round 43)
// Images apne EXACT timecode par: Big Cycle ke 61 files (0-00…4-08) -> 61 windows,
// har window start = us file ka timecode; total = audio duration (257.6s);
// 2:42-2:43 par clip 40/61 (file 2-38.png, 158s); duplicate timecode reported, not placed.
// Method: verbatim `spTcOf` extracted from live Admin index.html + the wins-loop
// copied verbatim from spBuildStudio (Admin lines ~7103-7112), with a drift guard
// (check M5-V10) that fails if the live loop text changes — update the copy, never
// silently drift. Same file list as ~/workspace/apex-agents/data/big-cycle-61.js.
// Usage: node m5-vm-test.js [admin-dir] [team-dir]  (defaults: live build dirs)
// Exit 0 = ALL PASS, 1 = koi FAIL (NO-GO).
const fs = require('fs');
const path = require('path');

const ADMIN = process.argv[2] || '/home/hatch/workspace/your_files/apex-admin-build';
const TEAM = process.argv[3] || '/home/hatch/workspace/your_files/apex-team-build';
let PASS = 0, FAIL = 0;
const FAILS = [];
function ok(id, desc, cond, extra) {
  if (cond) { PASS++; console.log('PASS ' + id + ' — ' + desc); }
  else { FAIL++; FAILS.push(id); console.log('FAIL ' + id + ' — ' + desc + (extra ? ' :: ' + extra : '')); }
}
function norm(s) { return String(s || '').replace(/\s+/g, ' ').trim(); }

const adminHtml = fs.readFileSync(path.join(ADMIN, 'index.html'), 'utf8');
const teamHtml = fs.readFileSync(path.join(TEAM, 'index.html'), 'utf8');

// --- verbatim spTcOf from live Admin source ---
// NOTE: naive [^}]* cannot be used here — the body itself contains `{2}` in /(\d+)-(\d{2})/.
const m = adminHtml.match(/function spTcOf\(name\)\{[\s\S]*?:-1\}/);
ok('M5-V0', 'spTcOf present verbatim in live Admin source', !!m);
const spTcOf = m ? eval('(' + m[0].replace(/^function spTcOf/, 'function') + ')') : null;

// --- verbatim wins-loop from spBuildStudio (Admin ~7103-7112) ---
// Lines copied exactly (only `files`/`dur`/`wins`/`placed`/`usedTc`/`run` locals):
//   files.forEach(function(x){ x.tc=spTcOf(x.name); });
//   files.sort(function(a,b){ var ta=a.tc,tb=b.tc; if(ta>=0&&tb>=0) return ta-tb; if(ta>=0) return -1; if(tb>=0) return 1; return 0; });
//   var usedTc={}, run=0, wins=[], placed=[];
//   files.forEach(function(x){
//     var start;
//     if(x.tc>=0){ if(usedTc[x.tc]){ x.dupTc=true; return; } usedTc[x.tc]=1; start=x.tc; }
//     else { start=run; }
//     wins.push({start:start,end:0,text:''}); placed.push(x); run=Math.max(run,start)+5;
//   });
//   for(var w=0;w<wins.length;w++){ wins[w].end=(w+1<wins.length)?wins[w+1].start:((dur>wins[w].start)?dur:wins[w].start+5); }
const LOOP_SRC = [
  "files.forEach(function(x){ x.tc=spTcOf(x.name); });",
  "files.sort(function(a,b){ var ta=a.tc,tb=b.tc; if(ta>=0&&tb>=0) return ta-tb; if(ta>=0) return -1; if(tb>=0) return 1; return 0; });",
  "var usedTc={}, run=0, wins=[], placed=[];",
  "files.forEach(function(x){",
  "var start;",
  "if(x.tc>=0){ if(usedTc[x.tc]){ x.dupTc=true; return; } usedTc[x.tc]=1; start=x.tc; }",
  "else { start=run; }",
  "wins.push({start:start,end:0,text:''}); placed.push(x); run=Math.max(run,start)+5;",
  "});",
  "for(var w=0;w<wins.length;w++){ wins[w].end=(w+1<wins.length)?wins[w+1].start:((dur>wins[w].start)?dur:wins[w].start+5); }"
].join('\n');
function buildWins(files, dur) {
  // eslint-disable-next-line no-eval
  const fn = new Function('files', 'dur', 'spTcOf', LOOP_SRC + '\nreturn {wins:wins,placed:placed,files:files};');
  return fn(files, dur, spTcOf);
}
function tc(s) { const mm = Math.floor(s / 60), ss = s % 60; return mm + '-' + String(ss).padStart(2, '0'); }

const FILES = [
  '0-00.png', '0-03.png', '0-04.png', '0-06.png', '0-13.png', '0-17.png', '0-20.png',
  '0-24.png', '0-30.png', '0-31.png', '0-33.png', '0-36.png', '0-46.png', '0-50.png',
  '0-53.png', '0-55.png', '1-03.png', '1-05.png', '1-07.png', '1-12.png', '1-13.png',
  '1-17.png', '1-20.png', '1-24.png', '1-34.png', '1-36.png', '1-41.png', '1-44.png',
  '1-46.png', '1-48.png', '1-51.png', '1-54.png', '2-08.png', '2-15.png', '2-17.png',
  '2-20.png', '2-24.png', '2-32.png', '2-34.png', '2-38.png', '2-49.png', '2-53.png',
  '2-56.png', '3-02.png', '3-08.png', '3-15.png', '3-20.png', '3-22.png', '3-25.png',
  '3-27.png', '3-29.png', '3-31.png', '3-36.png', '3-39.png', '3-43.png', '3-46.png',
  '3-50.png', '3-54.png', '3-59.png', '4-05.png', '4-08.png'
];
const AUDIO_DUR = 257.6;

// M5-V1..V7: clean 61-file run
const r = buildWins(FILES.map(function (n) { return { name: n }; }), AUDIO_DUR);
ok('M5-V1', '61 files -> 61 windows', r.wins.length === 61, 'got ' + r.wins.length);
const allExact = r.wins.every(function (w, i) { return w.start === spTcOf(FILES[i]); });
ok('M5-V2', 'har window start = us file ka timecode (61/61)', allExact);
const contiguous = r.wins.every(function (w, i) { return i === r.wins.length - 1 || w.end === r.wins[i + 1].start; });
ok('M5-V3', 'windows contiguous (end[i] == start[i+1])', contiguous);
ok('M5-V4', 'last window end = audio duration 257.6 (not start+5)', r.wins[60].end === 257.6, 'got ' + r.wins[60].end);
ok('M5-V5', 'last window start = 248 (file 4-08)', r.wins[60].start === 248, 'got ' + r.wins[60].start);
function winAt(t) { for (var i = 0; i < r.wins.length; i++) { if (t >= r.wins[i].start && t < r.wins[i].end) return i; } return -1; }
ok('M5-V6', 't=162s (2:42) -> clip 40/61, window start 158 (file 2-38.png)', winAt(162) === 39 && r.wins[39].start === 158, 'idx=' + winAt(162));
ok('M5-V7', 't=163s (2:43) -> same clip 40/61 (start 158)', winAt(163) === 39, 'idx=' + winAt(163));

// M5-V8: duplicate 2-38 copy -> reported, NOT placed
const dupFiles = FILES.concat(['2-38-copy.png']).map(function (n) { return { name: n }; });
// NOTE: '2-38-copy.png' still matches (\d+)-(\d{2}) -> tc 158, so it IS a duplicate.
const rd = buildWins(dupFiles, AUDIO_DUR);
const dupEntry = rd.files.filter(function (x) { return x.dupTc; });
const dupReason = dupEntry.length ? ('duplicate timecode ' + tc(dupEntry[0].tc) + ' — another file already uses this timecode') : '';
ok('M5-V8', 'duplicate 2-38 reported ("duplicate timecode 2-38 …") and NOT placed (61 windows)',
  rd.wins.length === 61 && dupEntry.length === 1 && dupReason.indexOf('duplicate timecode 2-38') === 0,
  'wins=' + rd.wins.length + ' dups=' + dupEntry.length + ' reason=' + dupReason);

// M5-V9: spTcOf parse cases
ok('M5-V9', "spTcOf parses m-ss (2-38->158, 0-03->3) and -1 for no timecode",
  spTcOf('2-38.png') === 158 && spTcOf('0-03.png') === 3 && spTcOf('4-08.png') === 248 && spTcOf('foo.png') === -1);

// M5-V10: drift guard — embedded loop copy must match live source (Admin + Team identical)
const liveLoopAdmin = LOOP_SRC.split('\n').every(function (line) { return norm(adminHtml).indexOf(norm(line)) >= 0; });
const liveLoopTeam = LOOP_SRC.split('\n').every(function (line) { return norm(teamHtml).indexOf(norm(line)) >= 0; });
ok('M5-V10', 'verbatim loop copy matches live source in BOTH builds (Admin + Team)', liveLoopAdmin && liveLoopTeam,
  'admin=' + liveLoopAdmin + ' team=' + liveLoopTeam);

console.log('\nM5 vm: ' + PASS + ' PASS, ' + FAIL + ' FAIL' + (FAIL ? ' — failed: ' + FAILS.join(', ') : ''));
process.exit(FAIL ? 1 : 0);
