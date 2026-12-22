# GROQ 429 RESILIENCE FIX — 2026-11-27

User order 2026-11-27 23:22 PST: "is bug ko fix karo, future me koi 40 transcribe bhi nikale to ye error nahi aana chahiye."

## The bug (diagnosed, not a code bug)

Groq `whisper-large-v3-turbo` free tier = **7,200 audio-seconds/hour PER Groq
account (org), not per key**. The user's Team member hit 429 with
`Used 7077 + Requested 159` on project MONEY 1 (164 windows already made).
Three keys from the SAME Groq account share one 7,200 quota — rotation
cannot help there. Keys 2–3 only rotate when **Save Key** was pressed.
Error JSON was cut at `slice(0,300)`, hiding Groq's "try again in XmXXs".
Every retry re-sent ALL chunks from chunk 1, burning the same quota again.

## Honest math (stated in the app, never hidden)

- Free tier: 7,200 audio-sec/hour/org. 40 × 30-min transcribes = ~72,000 sec
  = **10× the hourly quota**. No code can promise 40/hour on the free tier.
- This fix stretches it to ~**14,400 sec/hour (2×)**: turbo 7,200 + fallback
  `whisper-large-v3` (non-turbo, separate 7,200 allowance).
- 40/hour needs **separate Groq accounts (separate orgs)** — one key per
  account, rotation then multiplies the quota — **or the Dev Tier**
  (Turbo ~400,000 ASPH, $0.04/audio-hour, paid).
- The app says this in the 429 error box (`groqFreeTierNote()`), in the
  429 status line, and in the Settings rotation note. It never claims 40/hour.

## What the fix does (both builds, G2 — Team + Admin identical)

### 1. Rotation — now CENTRAL, and VISIBLE (user follow-up 23:25 PST)
- `groqTryModel()` in `main.js`: one model, all saved keys in order.
  429 → 5 s sleep → next key. Non-429 errors (401 wrong key, 413 too big)
  return at once — a wrong key stays wrong on every key.
- Keys are **labeled** (`groqKeysLabeled` — slot numbers only, never values):
  the IPC returns `keyUsed` + `triedKeys`; the renderer shows
  **"Key 1 quota khatam → Key 2 use kar raha hoon"** as a toast + in the
  status line + in the Done line ("↻ Rotation: Key 1 → Key 2").
- The shim passes rotation metadata through as `x-apex-model` /
  `x-apex-fallback` / `x-apex-key` / `x-apex-tried` / `x-apex-retry-after`
  headers, so `groqTranscribeBlob` returns them to the renderer.
- Verified end-to-end: the transcribe path is shim → `groq-transcribe-blob`
  IPC → rotation on every chunk. The only non-rotating path is a direct
  browser fetch (no Electron) — one key only, out of the app's control.
- **CAVEAT (in the UI, not hidden):** rotation only helps when the keys are
  from DIFFERENT Groq accounts. Same account's 3 keys = one 7,200 quota.
  Parent asked the user (different accounts or same one) — answer pending;
  both cases are covered in the report.

### 2. 429-aware wait
- `groqRetryAfterSec()` (main) + `groqWaitParse()` (renderer): parse Groq's
  own "try again in XmXXs" (`5m12s` → 312 s, `42s` → 42, `3m` → 180) and a
  `retry-after` header; take the max.
- On 429, `failWith()` sets `S._groqWaitUntil` and shows
  "⏳ Wait 5 min 12 sec before pressing Transcribe again — retrying early
  burns the same quota and fails again."
- The Transcribe button **blocks** retry before the wait expires (manual
  retry shows the same message). The wait survives project switches
  (`resetWorkingState` does NOT wipe `_groqWaitUntil` / `_trResume`).

### 3. Model fallback on 429
- Turbo 429 on all keys → same chunk retried with `whisper-large-v3`
  (non-turbo, separate 7,200 ASPH). **429 only** — other errors never fall
  back. The Done line counts fallback chunks:
  "↻ N chunk(s) used whisper-large-v3 (turbo limit hit — separate allowance)".

### 4. Resume-from-failed-chunk
- Successful chunks are kept in `S._trResume` (keyed by same File object +
  name + size + rounded duration; a different audio never reuses them).
  On retry the step loop reuses done chunks with **no Groq call, no quota
  spent** ("Chunk 3/12 — already done, reusing (no quota used)") and starts
  at the failed chunk. Cleared on `finish()`. The 164 already-made windows
  from the MONEY 1 incident are safe — do NOT re-transcribe, go to Step 3.

### 5. Error truncation fix
- `groqFullError()` keeps the full Groq JSON (cap 4000 as a safety net
  only). The old `slice(0,300)` is gone from **both transcribe handlers**
  and the rotation helpers. (Still present in 3 unrelated paths — HeyGen
  TTS error, Groq translate error, Groq TTS error — different features,
  no wait-time in their errors; out of scope, G11.)

### 6. Keys 2–5 saved indicator
- `groqKeyUnsavedCheck(n)`: typed-but-not-saved → "⚠ Not saved yet —
  press Save Key N or rotation will not use this key". Saved → "✓ Key N
  saved — it stays after refresh, rotation: Key 1 → 2 → 3 → 4 → 5".
  Hooked on input + blur for Key 2 and Keys 3–5, and when Settings opens.
  (Electron rotation reads SAVED keys only — electron-store.)

## Files

- `patch.py` — fail-closed patcher (every anchor exactly-once, G10 md5
  verify before/after, aborts without writing on any mismatch).
  Applied 2026-11-27 to `apex-team-build/` + `apex-admin-build/`
  (`index.html` + `main.js` each).
- `test.js` — focused test. Run: `node test.js`
  **122 PASS, 0 FAIL** (2026-11-27).
  Covers: wait parse/format units, rotation text, resume key identity,
  free-tier note honesty, wait-left timing, unsaved-key warning (stubbed
  DOM), main-process rotation matrix in vm (stubbed fetch/store — 8 cases:
  Key1 429→Key2 ok; turbo 429→fallback ok; all-429 max wait; 401 no
  rotation; network-error→next key; dedupe; retry-after header; full
  error >300 chars), renderer behaviour (static, both builds), G10 md5s,
  `node --check` on both main.js + all inline scripts.
- `README.md` — this file.

## Harness markers

`GR429-M1..M10` in `~/workspace/apex-agents/run-all.js` (Mr Audio Agent).
Harness v2 `--both` run after this fix: see report (282 + 10 markers).

## Known gaps (NOT fixed — report only)

1. **Free-tier hard limit** — 40× 30-min/hour is impossible on free tier
   even with this fix (2× ≈ 14,400 s/hour). Needs separate Groq accounts
   or Dev Tier. Stated in the app; never promised.
2. **Same-org keys** — if the user's 3 keys are from one Groq account,
   rotation does nothing (one shared 7,200). Answer pending from user.
3. **Guard text-only retry in Electron** — pre-existing: the Electron shim
   drops the FormData `textOnly` flag, so the guard's text-only retry still
   sends word timestamps in the app (browser path honours it). Out of scope
   here; Mr Audio Agent's area if the user orders it.
4. **Live PC test pending** — rotation/fallback/resume/wait verified in vm
   + static checks only. Real proof is a 429 on the user's PC: Key 1 → Key 2
   toast visible, wait message, resume reusing done chunks.

## Rides into Round 32 (NOT Round 31). No build/upload/share/links from here.
