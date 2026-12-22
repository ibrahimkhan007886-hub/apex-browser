# Transcribe Guard (FIX 2026-11-27)

User permission 10:11 PST ("ha permistion to hai"). NO build / NO links — patch + test only.

## Problem

Breath-hold 311 project: 11 sentences garbled in the transcript. Every garbled
word is cut exactly at its FIRST accented character: "todavía"→"todav",
"oxígeno"→"ox", "prácticamente"→"pr", "respiración"→"respiraci".

Diagnosis (09:43, verified by reading the whole transcribe path): APEX code
never truncates anything. The corruption is already inside Groq Whisper's
response — `segments[].text` AND `words[]` truncate identically, so the old
`wordMismatches` check stayed 0 and nothing warned. APEX cannot repair
missing letters (they are not in the response).

## Fix — defensive guard (DETECT + RETRY + WARN, never silent)

- `checkTranscriptChunk(j)` — per-chunk cross-check: segments text vs words
  vs top-level `json.text` (count mismatch > max(2, 5%)) + accent-truncation
  scan (350-word Spanish dictionary; token = exact prefix of a dict word with
  an accented char right after the cut). Stoplist blocks common words that
  collide ("as"→"así", "si"→"siéntate", "su"→"suéltala", "se"→"señal").
- `guardTranscribe(key, blob, fname)` — wraps the Groq call: suspect chunk is
  retried once with the same settings, then once text-only verbose_json
  (word timestamps dropped). Any retry failure falls back to the ORIGINAL
  data — a chunk is never lost. A text-only retry without segments is rejected
  (original kept).
- `finish()` — final scan (backstop) over the finished windows; everything
  lands in `S.winReport.transcriptSuspect` with timecodes, and the transcribe
  status line warns ("transcript suspect item(s) — check words at ...").
  Chunks fixed by retry are reported as "suspect chunk(s) fixed by retry".
- Garbled text is NEVER auto-corrected — buildWindows passes it through
  byte-identical (T24 lock). The user fixes words from the script.

## Scope

Step 2 transcribe (`collect()` path) only. Studio Pro caption path
(`collectOne`), merge, CapCut/timing code (G10) untouched. G1 English-only UI.

## Files

- `patch.py` — fail-closed patch script (every anchor exactly once per file,
  G10 md5 verified before writing). Dict source: `/tmp/trg-dict.txt`
  (196 words from the breath-hold script + general Spanish, minus
  false-positive stems like "mayoría", "comprenderás", "extraño").
- `test.js` — focused test, 52/52 PASS. Runs the REAL guard functions
  extracted from the patched index.html in a vm: scan true/false positives,
  full correct breath-hold script = 0 flags, chunk checks, guardTranscribe
  retry matrix with stubbed fetch, buildWindows passthrough, both-builds
  static checks + G10 md5 + inline-script syntax.
- Harness markers: TRG-M1..M8 in `~/workspace/apex-agents/run-all.js`.
- Mr Audio docs: CHECKLIST.md M9, NEVER-AGAIN.md entry 2026-11-27.

## Known limits (honest gaps)

- A word whose ONLY accent is its first letter ("él", "órgano", "época")
  cannot be caught by the prefix rule.
- Whisper recognition errors ("bazo"→"vaso", 6 places) are NOT truncation —
  code cannot fix them; remedy is script-restore.
- Whether word timestamps trigger the truncation needs a live Groq A/B test
  (Groq key + live run — not possible on this VM). No Windows live test yet.
