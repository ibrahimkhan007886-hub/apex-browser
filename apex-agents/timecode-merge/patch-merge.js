// SHORT-WINDOW MERGE PATCH — 2026-11-27 (user order 08:53 PST, reverses the
// 2026-11-26 "1 sentence = 1 window" rule). Applies the merge to BOTH live
// builds (Team + Admin) with identical replacements, fail-closed: any anchor
// count mismatch aborts that file WITHOUT writing. Run: node patch-merge.js
// Verifies after patching: both files contain the merge block, identical
// patched regions, and no leftover old-rule text.
const fs = require('fs');
const path = require('path');

const BUILDS = [
  '/home/hatch/workspace/your_files/apex-team-build/index.html',
  '/home/hatch/workspace/your_files/apex-admin-build/index.html',
];

const MERGE_BLOCK = `  /* ---- SHORT-WINDOW MERGE (FIX 2026-11-27, user order 08:53 PST — SUPERSEDES
     the 2026-11-26 "1 sentence = 1 window" rule): consecutive WHOLE sentences
     merge into ONE window until the window reaches MIN 5s; never past MAX
     10s; a single sentence over 10s stays WHOLE (extend allowed); a sentence
     is NEVER split, so one sentence never gets two timecodes. Merge uses
     SPOKEN durations (end-start before the HOLD below) — HOLD stretches
     display later, it does not change what merges. If adding the next
     sentence would cross 10s, the short window stays as-is and is flagged
     in winReport.shortWindows (never silently dropped). Duplicate-start
     windows (two sentences at the same timecode, e.g. #0-14 twice) merge
     into one window the same way. ---- */
  var mergedList=[], mergedWins=[], _mgCur=null, _mgFrom=[];
  function _mgFlush(){
    if(!_mgCur) return;
    if(_mgFrom.length>1){ _mgCur.merged=true; mergedList.push({tc:tc(_mgCur.start),dur:Math.round((_mgCur.end-_mgCur.start)*10)/10,count:_mgFrom.length,from:_mgFrom.map(function(f){return f.tc;}).join(' + ')}); }
    mergedWins.push(_mgCur); _mgCur=null; _mgFrom=[];
  }
  wins.forEach(function(w){
    var _d=w.end-w.start;
    if(!_mgCur){ _mgCur={start:w.start,end:w.end,text:w.text}; _mgFrom=[{tc:tc(w.start),dur:Math.round(_d*10)/10}]; return; }
    var _cd=_mgCur.end-_mgCur.start;
    if(_cd<MINW && (_cd+_d)<=MAXW){ _mgCur.end=Math.max(_mgCur.end,w.end); _mgCur.text=(_mgCur.text+' '+w.text).trim(); _mgFrom.push({tc:tc(w.start),dur:Math.round(_d*10)/10}); }
    else { _mgFlush(); _mgCur={start:w.start,end:w.end,text:w.text}; _mgFrom=[{tc:tc(w.start),dur:Math.round(_d*10)/10}]; }
  });
  _mgFlush();
  wins=mergedWins;
`;

function countIn(hay, needle) {
  let n = 0, i = 0;
  for (;;) { const j = hay.indexOf(needle, i); if (j < 0) break; n++; i = j + needle.length; }
  return n;
}

// Each edit: [anchor, replacement, expectedCount]. Anchor must occur EXACTLY
// expectedCount times (1), else abort that file without writing.
const EDITS = [
  // 1. Constants 8/4 -> 10/5 (MAXW = merge ceiling, MINW = merge floor).
  ['  var MAXW=8, MINW=4;', '  var MAXW=10, MINW=5;', 1],
  // 2. splitClauses header comment: 8s -> 10s, 8/4 -> 10/5.
  ['sentence longer than 8s stays WHOLE in one window and is reported',
   'sentence longer than 10s stays WHOLE in one window and is reported', 1],
  ['MAXW=8/MINW=4 now apply to whole sentences.',
   'MAXW=10/MINW=5 now apply to merged windows (5-10s).', 1],
  // 3. "ONE window = ONE sentence" comment -> merged-group comment.
  ['  /* ---- ONE window = ONE sentence. Longer than 8s -> kept WHOLE + reported.\n     Shorter than 4s -> kept + reported short. Never split, never merged. ---- */',
   '  /* ---- ONE window = ONE merged group of whole sentences (FIX 2026-11-27).\n     Longer than 10s -> a single long sentence, kept WHOLE + reported.\n     Shorter than 5s after merging -> kept + reported short. A sentence is\n     NEVER split and NEVER merged mid-sentence. ---- */', 1],
  // 4. Merge pass, inserted between cleanWins and the flag loop.
  ['  wins=cleanWins;\n  var longList=[],shortList=[];',
   '  wins=cleanWins;\n' + MERGE_BLOCK + '  var longList=[],shortList=[];', 1],
  // 5. winReport carries merged windows.
  ['S.winReport={total:wins.length,longSentences:longList,',
   'S.winReport={total:wins.length,mergedWindows:mergedList,longSentences:longList,', 1],
  // 6. Status line: 4-8s -> 5-10s, over 8s -> over 10s, under 4s -> under 5s,
  //    + merged count segment after the long-sentences segment.
  ['every window 4-8 sec, clause complete, NEVER split',
   'every window 5-10 sec, short sentences merged, NEVER split', 1],
  ["long clause(s) kept whole over 8 sec'):'')",
   "long clause(s) kept whole over 10 sec'):'') + (S.winReport&&S.winReport.mergedWindows.length?(' \\u00b7 \\u2713 '+S.winReport.mergedWindows.length+' merged window(s) (short sentences joined to 5-10s)'):'')", 1],
  ['short window(s) under 4 sec', 'short window(s) under 5 sec', 1],
  // 7. renderWindows: merged badge after the short-window badge.
  ["+(w.shortWindow?' <b style=\"color:#9aa0a6\">\\u26a0 short window ('+(w.end-w.start).toFixed(1)+'s)</b>':'')+'</div>'",
   "+(w.shortWindow?' <b style=\"color:#9aa0a6\">\\u26a0 short window ('+(w.end-w.start).toFixed(1)+'s)</b>':'')+(w.merged?' <b style=\"color:#7dd87d\">\\u2713 merged ('+(w.end-w.start).toFixed(1)+'s)</b>':'')+'</div>'", 1],
];

let failed = false;
for (const file of BUILDS) {
  let src = fs.readFileSync(file, 'utf8');
  const orig = src;
  for (const [anchor, repl, want] of EDITS) {
    const got = countIn(src, anchor);
    if (got !== want) {
      console.error('ABORT ' + path.basename(path.dirname(file)) + ': anchor count ' + got + ' (want ' + want + ') for: ' + JSON.stringify(anchor.slice(0, 80)));
      failed = true;
      break;
    }
    src = src.replace(anchor, repl);
  }
  if (failed) break;
  if (src === orig) { console.error('ABORT ' + file + ': no change'); failed = true; break; }
  fs.writeFileSync(file, src);
  console.log('PATCHED ' + file);
}

// Post-patch verification: identical patched regions + no old-rule leftovers.
if (!failed) {
  const a = fs.readFileSync(BUILDS[0], 'utf8');
  const b = fs.readFileSync(BUILDS[1], 'utf8');
  const checks = [
    ['merge block present (Team)', countIn(a, 'SHORT-WINDOW MERGE (FIX 2026-11-27') === 1],
    ['merge block present (Admin)', countIn(b, 'SHORT-WINDOW MERGE (FIX 2026-11-27') === 1],
    ['constants 10/5 (Team)', countIn(a, 'var MAXW=10, MINW=5;') === 1],
    ['constants 10/5 (Admin)', countIn(b, 'var MAXW=10, MINW=5;') === 1],
    ['mergedWindows in winReport (Team)', countIn(a, 'mergedWindows:mergedList') === 1],
    ['mergedWindows in winReport (Admin)', countIn(b, 'mergedWindows:mergedList') === 1],
    ['status 5-10 sec (Team)', countIn(a, 'every window 5-10 sec') === 1],
    ['status 5-10 sec (Admin)', countIn(b, 'every window 5-10 sec') === 1],
    ['old rule gone: "Never split, never merged" (Team)', countIn(a, 'Never split, never merged') === 0],
    ['old rule gone: "Never split, never merged" (Admin)', countIn(b, 'Never split, never merged') === 0],
    ['old text gone: "4-8 sec" (Team)', countIn(a, '4-8 sec') === 0],
    ['old text gone: "4-8 sec" (Admin)', countIn(b, '4-8 sec') === 0],
    ['old text gone: "under 4 sec" (Team)', countIn(a, 'under 4 sec') === 0],
    ['old text gone: "under 4 sec" (Admin)', countIn(b, 'under 4 sec') === 0],
  ];
  let ok = true;
  for (const [name, pass] of checks) { console.log((pass ? 'PASS ' : 'FAIL ') + name); if (!pass) ok = false; }
  // Patched regions byte-identical: extract buildWindows..renderWindows span.
  function span(s) {
    const i = s.indexOf('function buildWindows');
    const j = s.indexOf('function transcriptText');
    return s.slice(i, j);
  }
  const same = span(a) === span(b);
  console.log((same ? 'PASS ' : 'FAIL ') + 'buildWindows..renderWindows span byte-identical across builds');
  if (!same) ok = false;
  if (!ok) { console.error('VERIFY FAILED'); process.exit(1); }
  console.log('PATCH + VERIFY OK');
}
if (failed) process.exit(1);
