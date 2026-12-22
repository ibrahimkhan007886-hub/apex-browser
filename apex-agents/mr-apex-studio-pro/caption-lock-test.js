// APEX QA — Mr Apex Studio Pro Agent: Caption accuracy lock test (M9, 2026-11-28)
// Timecode Mastery v2: comma-split changes WINDOWS (images) only — captions come from
// real Groq word timestamps (S.allWords -> buildCapChunks, 4-word groups), so caption
// chunk start/end must be EXACTLY identical before/after a split (0 diff).
// Real buildCapChunks is extracted from live Admin index.html and run in vm.
// Proof case: anarcho-tyranny #0-00 sentence, 11.0s, 26 words -> 1 window vs 2 windows.
// Usage: node caption-lock-test.js [admin-dir]
//   default: ~/workspace/your_files/apex-admin-build
// Exit 0 = ALL PASS, 1 = koi FAIL (NO-GO).
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ADMIN = process.argv[2] || '/home/hatch/workspace/your_files/apex-admin-build';
let PASS = 0, FAIL = 0;
const FAILS = [];
function ok(id, desc, cond, extra) {
  if (cond) { PASS++; console.log('PASS ' + id + ' — ' + desc); }
  else { FAIL++; FAILS.push(id); console.log('FAIL ' + id + ' — ' + desc + (extra ? ' :: ' + extra : '')); }
}
function countIn(hay, needle) {
  if (!hay || !needle) return 0; let n = 0, i = 0;
  for (;;) { const j = hay.indexOf(needle, i); if (j < 0) break; n++; i = j + needle.length; }
  return n;
}
// Brace-matched function extractor (string/regex aware, same approach as studio-pro-caption/test.js)
function braceEnd(src, i) {
  let d = 0, q = null, esc = false;
  for (; i < src.length; i++) {
    const c = src[i];
    if (q) {
      if (esc) esc = false;
      else if (c === '\\') esc = true;
      else if (c === q) q = null;
      continue;
    }
    if (c === "'" || c === '"' || c === '`') { q = c; continue; }
    if (c === '/') {
      const nx = src[i + 1];
      if (nx === '/') { while (i < src.length && src[i] !== '\n') i++; continue; }
      if (nx === '*') { i += 2; while (i < src.length && !(src[i] === '*' && src[i + 1] === '/')) i++; i++; continue; }
      let j = i - 1;
      while (j >= 0 && /\s/.test(src[j])) j--;
      const pc = j < 0 ? '' : src[j];
      let word = '';
      if (pc && /[a-zA-Z_$]/.test(pc)) { let k = j; while (k >= 0 && /[a-zA-Z0-9_$]/.test(src[k])) k--; word = src.slice(k + 1, j + 1); }
      const regexStart = !pc || '=(:,!&|?;{}[+-*%^~<>'.indexOf(pc) >= 0 ||
        ['return', 'typeof', 'case', 'delete', 'void', 'in', 'of', 'new', 'else', 'do'].indexOf(word) >= 0;
      if (regexStart) {
        i++;
        let inClass = false;
        for (; i < src.length; i++) {
          const rc = src[i];
          if (rc === '\\') { i++; continue; }
          if (rc === '[') inClass = true;
          else if (rc === ']') inClass = false;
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
  const start = src.indexOf('function ' + name + '(');
  if (start < 0) return null;
  const brace = src.indexOf('{', start);
  const end = braceEnd(src, brace);
  return end < 0 ? null : src.slice(start, end);
}

const html = fs.readFileSync(path.join(ADMIN, 'index.html'), 'utf8');

// --- A. Source markers: captions-from-audio path uses real word timestamps ---
ok('M9-A1', 'spGenerateCaptionsFromAudio exists', countIn(html, 'spGenerateCaptionsFromAudio') >= 1);
ok('M9-A2', 'collectOne offsets Groq words by chunk (start+off / end+off)',
  html.includes('start:(wd.start||0)+off') && html.includes('end:(wd.end||0)+off'));
ok('M9-A3', 'spApplyGeneratedCaptions sets S.allWords from SP.capWords',
  html.includes('S.allWords=(SP.capWords||[]).slice()'));
ok('M9-A4', 'buildCapChunks groups words 4-at-a-time from S.allWords',
  html.includes('for(var i = 0; i < words.length; i += 4)') &&
  html.includes('var words = (S.allWords||[]).slice()'));
ok('M9-A5', 'chunk start/end come from first/last word times, not windows',
  html.includes('start: g[0].start, end: g[g.length - 1].end'));

// --- B. Behaviour: real buildCapChunks, proof-case sentence, split -> 0 diff ---
const fnSrc = extractFn(html, 'buildCapChunks');
ok('M9-B0', 'buildCapChunks extracted from live Admin source', !!fnSrc);

const SENT = 'A repeat offender shatters a storefront at noon and walks free before dinner, while an honest builder who misfiles one municipal permit faces ruthless state seizure.';
const WORDS_TXT = SENT.split(/\s+/).filter(Boolean); // 26 words
const DUR = 11.0;
// Word timestamps: even spread over 11.0s (real Groq words would be uneven —
// unevenness does not matter here: the test is that WINDOWS do not move them).
const words = WORDS_TXT.map((w, i) => ({
  word: w,
  start: +(i * DUR / WORDS_TXT.length).toFixed(4),
  end: +((i + 1) * DUR / WORDS_TXT.length).toFixed(4),
}));
// Comma is after word 13 ("dinner,") -> split boundary 5.5s (13/26 * 11); both parts >=3s, <=7s
const SPLIT_AT = +(13 * DUR / WORDS_TXT.length).toFixed(4);

let chunksBefore = null, chunksAfter = null;
if (fnSrc) {
  const S = { _rq: null, windows: [], allWords: [], capChunks: null };
  const ctx = vm.createContext({ S, console });
  vm.runInContext(fnSrc + '\nthis.buildCapChunks = buildCapChunks;', ctx);
  // 1 window [0, 11]
  S.windows = [{ start: 0, end: 11, text: SENT }];
  S.allWords = words.map(w => ({ ...w }));
  S.capChunks = null;
  vm.runInContext('buildCapChunks();', ctx);
  chunksBefore = JSON.parse(JSON.stringify(S.capChunks));
  // Comma-split into 2 windows [0, ~5.107] + [~5.107, 11]
  S.windows = [
    { start: 0, end: SPLIT_AT, text: 'A repeat offender shatters a storefront at noon and walks free before dinner,' },
    { start: SPLIT_AT, end: 11, text: 'while an honest builder who misfiles one municipal permit faces ruthless state seizure.' },
  ];
  S.allWords = words.map(w => ({ ...w })); // same real word timestamps
  S.capChunks = null;
  vm.runInContext('buildCapChunks();', ctx);
  chunksAfter = JSON.parse(JSON.stringify(S.capChunks));
}

ok('M9-B1', '26 words -> 7 chunks of 4 words (before split)',
  chunksBefore && chunksBefore.length === 7, chunksBefore ? 'got ' + chunksBefore.length : 'no chunks');
ok('M9-B2', '26 words -> 7 chunks of 4 words (after split)',
  chunksAfter && chunksAfter.length === 7, chunksAfter ? 'got ' + chunksAfter.length : 'no chunks');
ok('M9-B3', 'chunk start = first word start, end = last word end (before split)',
  !!chunksBefore && chunksBefore.every((c, i) => {
    const g = words.slice(i * 4, i * 4 + 4);
    return Math.abs(c.start - g[0].start) < 1e-9 && Math.abs(c.end - g[g.length - 1].end) < 1e-9 &&
      c.text === g.map(x => x.word).join(' ');
  }));
ok('M9-B4', 'CAPTION LOCK: chunks EXACTLY identical before/after comma-split (0 diff)',
  !!chunksBefore && !!chunksAfter &&
  JSON.stringify(chunksBefore) === JSON.stringify(chunksAfter),
  chunksBefore && chunksAfter ? 'before=' + JSON.stringify(chunksBefore.map(c => [c.start, c.end])) +
    ' after=' + JSON.stringify(chunksAfter.map(c => [c.start, c.end])) : 'missing chunks');
ok('M9-B5', 'split boundary 5.5s + 5.5s (proof case: 11.0s -> ~5s + ~6s, both 3-7s)',
  Math.abs(SPLIT_AT - 5.5) < 0.01 && SPLIT_AT >= 3 && (11 - SPLIT_AT) >= 3 &&
  SPLIT_AT <= 7 && (11 - SPLIT_AT) <= 7,
  'split at ' + SPLIT_AT + 's');

console.log('\nM9 caption-lock: ' + PASS + ' PASS, ' + FAIL + ' FAIL' + (FAILS.length ? ' — ' + FAILS.join(', ') : ''));
process.exit(FAIL ? 1 : 0);
