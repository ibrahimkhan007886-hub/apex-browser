// SHORT-WINDOW MERGE PATCH 2 — 2026-11-27 (follow-up to patch-merge.js).
// (a) ECHO DEDUP: lone repeated word ("propósito." after "...a propósito.")
//     folds into the previous window, word kept once.
// (b) UNIQUE TIMECODE: two windows starting in the same second get distinct
//     PRINTED timecodes (#0-14, #0-14-2) so the external generator makes
//     distinct filenames (0-14.png vs 0-14-2.png) — no ZIP overwrite.
// (c) placeImageFile parses the -N suffix and places the file on the Nth
//     same-second window (exact, arrival-order independent).
// Applies to BOTH live builds identically, fail-closed (anchor mismatch
// aborts that file WITHOUT writing). Run: node patch-merge2.js
const fs = require('fs');
const path = require('path');

const BUILDS = [
  '/home/hatch/workspace/your_files/apex-team-build/index.html',
  '/home/hatch/workspace/your_files/apex-admin-build/index.html',
];

const ECHO_BLOCK = `  /* ---- ECHO DEDUP (FIX 2026-11-27, prompt-file check 09:03 PST): Groq/Whisper
     sometimes repeats the last word across a segment boundary ("...a
     propósito." then a lone "propósito." window, #8-57 + #9-00). A window
     that is ONE short word identical (normWord) to the previous window's
     last word is an echo, not a sentence: fold it into the previous window
     (extend end, do NOT repeat the word) and report it in
     winReport.dupEchoes. Runs BEFORE the merge so merged text never holds
     the word twice. Never touches any other word — garbled text passes
     through byte-identical (transcribe-quality issue, separate fix). ---- */
  var echoList=[];
  (function(){
    var kept=[];
    wins.forEach(function(w){
      var prev=kept[kept.length-1];
      var ws=String(w.text||'').split(/\\s+/).filter(Boolean);
      if(prev && ws.length===1 && (w.end-w.start)<=2){
        var lastW=String(prev.text||'').split(/\\s+/).filter(Boolean).pop()||'';
        if(normWord(ws[0]) && normWord(ws[0])===normWord(lastW)){
          echoList.push({tc:tc(w.start),dur:Math.round((w.end-w.start)*10)/10,word:w.text,into:tc(prev.start)});
          prev.end=Math.max(prev.end,w.end);
          return;
        }
      }
      kept.push(w);
    });
    wins=kept;
  })();
`;

const UNIQUE_TC_BLOCK = `  /* ---- UNIQUE TIMECODE (FIX 2026-11-27, root cause 09:02 PST): tc() is
     second-precision (M-SS), so two windows starting in the same second
     (e.g. #0-14 twice) print the SAME timecode -> the external image
     generator names both files 0-14.png -> ZIP overwrite -> 301/311.
     Merge removes most collisions; windows that stay separate (merge would
     cross 10s) get a -2/-3 suffix on their PRINTED timecode only (w.tc):
     first keeps #0-14, next #0-14-2. Real starts never change — winList
     and transcript still show tc(w.start); only the prompt line (the
     filename) carries the suffix, and placeImageFile matches the suffix
     back to the Nth same-second window. ---- */
  var tcSeen={}, tcCollisions=[];
  wins.forEach(function(w, wi){
    var _base=tc(w.start), _n=(tcSeen[_base]||0)+1; tcSeen[_base]=_n;
    w.tc = _n===1 ? _base : (_base+'-'+_n);
    if(_n>1) tcCollisions.push({tc:_base, scene:wi+1, uniqueTc:w.tc});
  });
`;

function countIn(hay, needle) {
  let n = 0, i = 0;
  for (;;) { const j = hay.indexOf(needle, i); if (j < 0) break; n++; i = j + needle.length; }
  return n;
}

// [anchor, replacement, expectedCount] — anchor must occur EXACTLY
// expectedCount times, else abort that file without writing.
const EDITS = [
  // 1. Echo dedup pass, between cleanWins and the merge block.
  ['  wins=cleanWins;\n  /* ---- SHORT-WINDOW MERGE',
   '  wins=cleanWins;\n' + ECHO_BLOCK + '  /* ---- SHORT-WINDOW MERGE', 1],
  // 2. Unique-tc assignment, between merge and the flag loop.
  ['  wins=mergedWins;\n  var longList=[],shortList=[];',
   '  wins=mergedWins;\n' + UNIQUE_TC_BLOCK + '  var longList=[],shortList=[];', 1],
  // 3. winReport carries echo + collision lists.
  ['S.winReport={total:wins.length,mergedWindows:mergedList,longSentences:longList,',
   'S.winReport={total:wins.length,mergedWindows:mergedList,dupEchoes:echoList,tcCollisions:tcCollisions,longSentences:longList,', 1],
  // 4. buildPrompts uses the unique printed tc (filename source).
  ['    return {tc:tc(w.start),text:w.text,full:st.scene',
   '    return {tc:(w.tc||tc(w.start)),text:w.text,full:st.scene', 1],
  // 5. Studio Pro prompt map uses the unique printed tc too.
  ['    S.prompts=wins.map(function(w){return {tc:tc(w.start),text:(w.text||\'\'),full:(w.text||\'\')};});',
   '    S.prompts=wins.map(function(w){return {tc:(w.tc||tc(w.start)),text:(w.text||\'\'),full:(w.text||\'\')};});', 1],
  // 6. placeImageFile: parse the -N suffix from the filename.
  ['    var m = String(name).match(/(\\d+)-(\\d{2})/);\n    var sec = -1;\n    if(m) sec = (+m[1]) * 60 + (+m[2]);',
   '    var m = String(name).match(/(\\d+)-(\\d{2})/);\n    var sec = -1;\n    if(m) sec = (+m[1]) * 60 + (+m[2]);\n' +
   '    /* FIX 2026-11-27 (duplicate timecodes #0-14 x2 -> ZIP overwrite 301/311):\n' +
   '       the prompt file now prints a -2/-3 suffix on the 2nd/3rd window sharing\n' +
   '       a second (#0-14-2), so the generator makes 0-14-2.png. Parse the suffix:\n' +
   '       it selects the Nth window (start order) among the same-second\n' +
   '       candidates — exact, arrival-order independent. No suffix = old\n' +
   '       behaviour (first empty candidate). */\n' +
   '    var _dupM = String(name).match(/(\\d+)-(\\d{2})-(\\d+)\\./);\n' +
   '    var _dupIdx = _dupM ? parseInt(_dupM[3], 10) : 0;', 1],
  // 7. placeImageFile: suffix-aware selection before the first-empty loop.
  ['    for(var ci = 0; ci < cands.length; ci++){ if(_slotEmpty(cands[ci].k)){ idx = cands[ci].k; _how = _howName[cands[ci].rank] || \'match\'; break; } }',
   '    if(_dupIdx>0){ var _sameTc=cands.filter(function(c){return c.rank===0;}); var _nth=_sameTc[_dupIdx-1];\n' +
   '      if(_nth){ if(_slotEmpty(_nth.k)){ idx=_nth.k; _how=\'timecode-\'+_dupIdx; } else { return {placed:false, name:name, reason:\'duplicate \' + _targetDesc + \'-\' + _dupIdx + \' - Scene \' + (_nth.k + 1) + \' already has an image, this file was not used (rename it to a missing timecode and upload again)\'}; } } }\n' +
   '    if(idx<0){ for(var ci = 0; ci < cands.length; ci++){ if(_slotEmpty(cands[ci].k)){ idx = cands[ci].k; _how = _howName[cands[ci].rank] || \'match\'; break; } } }', 1],
  // 8. Status line: collision + echo counts after the merged segment.
  [' + (S.winReport&&S.winReport.mergedWindows.length?(\' \\u00b7 \\u2713 \'+S.winReport.mergedWindows.length+\' merged window(s) (short sentences joined to 5-10s)\'):\'\')',
   ' + (S.winReport&&S.winReport.mergedWindows.length?(\' \\u00b7 \\u2713 \'+S.winReport.mergedWindows.length+\' merged window(s) (short sentences joined to 5-10s)\'):\'\') + (S.winReport&&S.winReport.tcCollisions.length?(\' · ⚠ \'+S.winReport.tcCollisions.length+\' same-second timecode(s) disambiguated (-2 suffix)\'):\'\') + (S.winReport&&S.winReport.dupEchoes.length?(\' · ✓ \'+S.winReport.dupEchoes.length+\' echo word(s) folded\'):\'\')', 1],
];

let failed = false;
for (const file of BUILDS) {
  let src = fs.readFileSync(file, 'utf8');
  const orig = src;
  for (const [anchor, repl, want] of EDITS) {
    const got = countIn(src, anchor);
    if (got !== want) {
      console.error('ABORT ' + path.basename(path.dirname(file)) + ': anchor count ' + got + ' (want ' + want + ') for: ' + JSON.stringify(anchor.slice(0, 90)));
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

if (!failed) {
  const a = fs.readFileSync(BUILDS[0], 'utf8');
  const b = fs.readFileSync(BUILDS[1], 'utf8');
  const checks = [
    ['echo block present (Team)', countIn(a, 'ECHO DEDUP (FIX 2026-11-27') === 1],
    ['echo block present (Admin)', countIn(b, 'ECHO DEDUP (FIX 2026-11-27') === 1],
    ['unique-tc block present (Team)', countIn(a, 'UNIQUE TIMECODE (FIX 2026-11-27') === 1],
    ['unique-tc block present (Admin)', countIn(b, 'UNIQUE TIMECODE (FIX 2026-11-27') === 1],
    ['w.tc assignment (Team)', countIn(a, 'w.tc = _n===1') === 1],
    ['w.tc assignment (Admin)', countIn(b, 'w.tc = _n===1') === 1],
    ['prompt uses w.tc x2 (Team)', countIn(a, '(w.tc||tc(w.start))') === 2],
    ['prompt uses w.tc x2 (Admin)', countIn(b, '(w.tc||tc(w.start))') === 2],
    ['suffix parse _dupIdx (Team)', countIn(a, 'var _dupIdx') === 1],
    ['suffix parse _dupIdx (Admin)', countIn(b, 'var _dupIdx') === 1],
    ['suffix selection (Team)', countIn(a, "timecode-'+_dupIdx") === 1],
    ['suffix selection (Admin)', countIn(b, "timecode-'+_dupIdx") === 1],
    ['winReport dupEchoes+tcCollisions (Team)', countIn(a, 'dupEchoes:echoList,tcCollisions:tcCollisions') === 1],
    ['winReport dupEchoes+tcCollisions (Admin)', countIn(b, 'dupEchoes:echoList,tcCollisions:tcCollisions') === 1],
    ['status collision text (Team)', countIn(a, 'same-second timecode(s) disambiguated') === 1],
    ['status collision text (Admin)', countIn(b, 'same-second timecode(s) disambiguated') === 1],
  ];
  let ok = true;
  for (const [name, pass] of checks) { console.log((pass ? 'PASS ' : 'FAIL ') + name); if (!pass) ok = false; }
  function span(s, from, to) {
    const i = s.indexOf(from);
    const j = s.indexOf(to, i + 1);
    return s.slice(i, j < 0 ? s.length : j);
  }
  const sameBW = span(a, 'function buildWindows', 'function transcriptText') === span(b, 'function buildWindows', 'function transcriptText');
  console.log((sameBW ? 'PASS ' : 'FAIL ') + 'buildWindows..transcriptText span byte-identical across builds');
  if (!sameBW) ok = false;
  // NOTE: placeImageFile/buildPrompts spans are compared by FUNCTION BODY
  // (not by wide slices — Team/Admin legitimately differ in the editor
  // section between them, and buildPrompts carries one pre-existing
  // telemetry-comment difference). See test.js T22+ for the live check.
  function extractFn(src, name) {
    const starts = []; const re = /^function ([A-Za-z_$][\w$]*)\s*\(/gm; let m;
    while ((m = re.exec(src))) starts.push({ name: m[1], idx: m.index });
    const i = starts.findIndex((s) => s.name === name);
    const end = i + 1 < starts.length ? starts[i + 1].idx : src.length;
    return src.slice(starts[i].idx, end);
  }
  const pa = extractFn(a, 'placeImageFile'), pb = extractFn(b, 'placeImageFile');
  const samePIF = pa === pb;
  console.log((samePIF ? 'PASS ' : 'FAIL ') + 'placeImageFile body byte-identical across builds');
  if (!samePIF) ok = false;
  const ba = extractFn(a, 'buildPrompts'), bb = extractFn(b, 'buildPrompts');
  const la = ba.split('\n'), lb = bb.split('\n');
  const diffs = [];
  for (let i = 0; i < Math.max(la.length, lb.length); i++) { if (la[i] !== lb[i]) diffs.push(i); }
  const onlyTelemetry = diffs.length > 0 && diffs.every((i) => /telemetry/i.test((la[i] || '') + (lb[i] || '')));
  console.log((onlyTelemetry ? 'PASS ' : 'FAIL ') + 'buildPrompts identical except pre-existing telemetry comment');
  if (!onlyTelemetry) ok = false;
  if (!ok) { console.error('VERIFY FAILED'); process.exit(1); }
  console.log('PATCH2 + VERIFY OK');
}
if (failed) process.exit(1);
