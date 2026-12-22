# ROUND 39 CHECKLIST — v1.0.10 (A2P "Audio to Image Prompts" combined flow · Worker-500 follow-up: Admin approvals poll 20s → 120s · Refresh button 3s countdown)

Date: 2026-11-28. Coordinator: Round 39 coordinator (parent). Workers: fix worker (A2P implementation + verification, GO), build worker (this checklist §5 + two scope-addition rebuilds). Baseline: Round 38-fix freeze `~/workspace/apex-freeze-20261126-r38-fix/` (v1.0.9 source + M29/M30). Live sources: `~/workspace/your_files/apex-admin-build/` + `~/workspace/your_files/apex-team-build/`.

**HOLD 13:12 PST — user: "isko abhi link mat dena". Reason: many difficulties editing an OUTSIDE video in the Studio Pro brand-video flow; exact difficulties requested from the user (upload / timeline cut / layers / audio / preview); fix each one before the round is called done. No v1.0.10 links until he says so. This build pass is VERIFIED but the round stays OPEN — a second patch + rebuild pass will follow once the user lists the outside-video difficulties. Do NOT call this build final.**

## 1. SCOPE

### A2P — "Audio to Image Prompts" combined flow (user order 2026-11-28 12:33 PST)
- User: "maine bola tha na jb audio upload kru to usi time image select krna option aana chhaiye taki ek click me audio se sida image prompt mil jaye" — audio upload karte hi usi screen par image-pattern select (ALL 19 presets) → Generate → auto transcribe → timecode (v2.3, 5–8s) → prompts with timecode, ONE CLICK, no separate transcribe. Was proposed 09:47 PST, mockup shown 09:52 PST, his haa pending (widget never tapped) — NOT in v1.0.9. Ships as v1.0.10 (v1.0.9 already shared).
- Fail-closed: transcribe fail → clear error, never wrong prompts.
- Recorded as Mr Audio CHECKLIST M18 + Mr Image Prompt CHECKLIST M11.

### Worker-500 follow-up fix — Admin approvals poll 20s → 120s (addition #1, coordinator-directed 2026-11-28 ~13:00 PST)
- Cause (confirmed live): Admin auto-polled Team Approvals every 20s — `startPoll` in Admin `index.html:7972`, `setInterval(...,20000)`, calling `load()` (defined :7921), which fetches BOTH lists every poll = 2 KV list ops per poll = 8,640/day. Cloudflare free KV allows only 1,000 list ops/day — quota exhausted 2026-11-28, so ALL Worker list endpoints crashed with HTTP 500 (Usage "COULD NOT LOAD", Approvals "Worker reply: HTTP 500", member signup requests invisible to Admin).
- Server fix (already deployed, NOT this round's code): Worker v4.2 (list cache, 5-min TTL, stale-cache fallback) — with the cache, KV list ops drop to ~2 lists × 288/day = ~576/day, under the limit. Worker v4.1 deployed 13:00 PST first (safeGetJson + listAllKeys hardening), then v4.2 13:03 PST. Lists stay empty until the daily quota resets midnight UTC (4:00 PM PST 2026-11-28), then populate.
- App fix (this round, Admin ONLY): `startPoll` interval 20000 → 120000 + comment updated to 120s / 2 minutes + KV quota reason. `load()` still fetches both lists; manual Refresh stays as-is (then got its own countdown — see below); startPoll still starts only after unlock/key-save.
- Recorded in `~/workspace/apex-agents/team-poll/test.js` (new) + run-all.js TEAM-POLL markers.

### Refresh button 3s countdown (addition #2, user order 2026-11-28 13:10 PST, from his live screenshot of Team Approvals)
- Exact behavior: click `#teamApprovalsRefresh` → button DISABLES + shows visible countdown "Refreshing… 3… 2… 1…" (one count per second) → after 3s, `load()` runs (fetch pending + approved lists) → button re-enables + original label ("↻ Refresh") restored. Double-clicks ignored (disabled + re-entrancy guard).
- `load()` unchanged; auto-poll (addition #1) untouched.
- Usage buttons NOT changed: `#btnCentralUsageRefresh` (wired ~7867 → `fillCentralUsage`) and dynamically-created `#admUsageRefresh` (created 7908, wired 7910 → `fillUsage`) would need a shared countdown helper + two wiring edits across two functions — NOT a one-line change, so Usage stays exactly as-is per the brief. Recorded here, not fixed.
- IMPORTANT CONTEXT (do NOT "fix"): the empty lists the user sees right now are NOT a Refresh bug — the KV list quota is exhausted until the UTC-midnight reset (4 PM PST); after that the lists populate. Never fake list data, never invent members, never change `load()` to show placeholder data.

## 2. IMPLEMENTATION SUMMARY (both builds unless stated; index.html only, never main.js — except nothing in main.js changed at all in Round 39)

### A2P (fix worker; see Mr Audio M18 / Mr Image Prompt M11 for the full spec)
- New section `secAudioToPrompts` (own page in `PAGE_GROUPS`/`PAGE_TITLES`; Home card `a2pHomeCard` as its own full-width dash-card row — the 3-card merged-tabs grid does NOT take a 4th card cleanly). Markers: `a2pHomeCard` ×1, `secAudioToPrompts` ×4, `var A2P=` ×1, `a2pGenerate` ×2 per build.
- Separate state `A2P` only — `S.windows` / `S.prompts` / `S.allWords` NEVER written, so an in-progress Step 2→3 project is untouched.
- Reuse, never duplicate: Groq key via `getGroqKeys()[0]`; transcribe via `guardTranscribe` + `groqTranscribeBlob` with the SAME 180s chunking / `encodeWavChunk` / collect-dedupe as the Step 2 handler; windows via existing `buildWindows` (v2.3); prompts via the SAME formula as `buildPrompts`; Copy via `copyText`; errors via `groqStatusMeaning` / `groqBodyDetail` / `networkErrorDetail` / `groqFreeTierNote`; Groq wait via `groqWaitLeft()`. Only S contact: `buildWindows` writes its own `S.winReport` + reads `S.audioDur` for the last-window HOLD — clamped to THIS audio's duration (Fix-4, §4). Pattern cards render from the SAME `STYLES` object as Step 3 (all 19 built-ins; Admin custom styles included, Team has none). Download/Copy DISABLED when prompts.length !== windows.length. English-only UI, no WhatsApp number.
- FAIL-CLOSED: no key → "First paste your Groq API Key in Settings and press Save Key" + Groq settings open, zero prompts; 429 → wait time + "all keys quota is over" note + free-tier note, zero prompts; empty transcript / count mismatch → clear error, zero prompts kept.
- A2P JS block + HTML section byte-identical Admin vs Team (G2, verified by combined-flow C1/C2 + asar X12).

### Poll fix (build worker, Admin index.html only — Team has no `startPoll`, verified 0 occurrences)
- Admin `index.html:7973` (was :7972 before the comment grew by 1 line): `setInterval(...,20000)` → `setInterval(...,120000)` inside `startPoll` — one number, nothing else in the function.
- Comment directly above (now :7969–7972) rewritten: 120s / 2 minutes + "20s polling burned 8,640 Cloudflare KV list ops/day vs the 1,000/day free limit (Worker lists HTTP 500)".
- Unchanged: `load()` (still both lists), manual Refresh wiring (then countdown — below), `startPoll` call sites (3: key-save :7982, PIN unlock :8001, no-PIN :8005).
- NOT touched (deliberate, recorded): line 8091 `pendingPoll = setInterval(checkApproval, 20000)` — member-side "check my approval status" poll, single-record GET /team/user/<username>, NOT a list endpoint; runs only while a member waits in 'pending' mode; does not burn KV list quota.

### Refresh countdown (build worker, Admin index.html only)
- New `refreshApprovalsCountdown()` + guard `var _rfCount = 0` (Admin `index.html` ~:7974–7996): click → save original label → `_rfCount=3`, disable, show `Refreshing… 3…` → 1s interval ticks 2… then 1… → at 3s `clearInterval`, `_rfCount=0`, `try{ load(); }catch(e){}`, re-enable, restore original label. Re-entrant clicks return early (`_rfCount > 0` + disabled button).
- Wiring line changed: `rf.addEventListener('click',load)` → `rf.addEventListener('click',refreshApprovalsCountdown)` (one line).
- `load()` untouched; auto-poll untouched; Usage untouched (see §1).

## 3. VERIFICATION NUMBERS (fix worker GO + build-worker re-runs)

- Full harness `node run-all.js --both`: **401 PASS, 0 FAIL, 23 SKIP** (fix worker's GO: 394/0/16; +5 PASS/+5 SKIP from TEAM-POLL TP-M1..M5, +2 PASS/+2 SKIP from TP-M6/M7). Per-agent: COMBINED-FLOW 30/0/0, TEAM-POLL 7/0/7, AUDIO 104, IMAGE-PROMPT 10, IMAGE-TO-VIDEO 20, STUDIO-PRO 26, TEAM 25/13 SKIP, UPDATE 15/3 SKIP, UPLOAD 26, VIDEO 138. Log: `/tmp/r39-harness.log`.
- Combined-flow test `apex-agents/combined-flow/test.js`: **139 PASS, 0 FAIL** (fix worker GO; re-run by build worker after BOTH scope additions — still 139/0).
- Team-poll test `apex-agents/team-poll/test.js` (NEW): **20 PASS, 0 FAIL** (11 poll checks + 9 countdown checks incl. vm fake-timer behaviour: disabled + `Refreshing… 3…` on click, double-click ignored, `2…` at 1s, `1…` at 2s, `load()` once + re-enable + label restored at 3s, Usage untouched).
- `g10-verify.py` vs r38-fix freeze: **GO** (all G10 regions as expected; `buildWindows` `91011c28…`, HOLD `33bdced6…`, `extendLastWindowToAudio` `1aa61898…`, `placeImageFile` `b67663f9…`, `createCapCutDraft` `e8774a88…`, preflight `50b0eac6…` — all == freeze in both builds).
- Asar verify `/tmp/verify-asar-r39.js` (extracted asars `/tmp/asar-r39/{admin,team}`): **280 PASS, 0 FAIL** — incl. all A2P markers (R39-A2P1..A2P6), poll markers (R39-POLL1/2), countdown markers (R39-CD1/2), all v2.3 + G10 hashes, 38 Edge voices, crimson image md5 `a461116d…`, asar==live md5s (index.html, main.js, preload.js, edge-tts.js, update.json). NOTE on the "2 known fails": the r38-fix script asserted the NEW version in bundled update.json and counted 2 FAILs; this script asserts the KNOWN-BY-DESIGN state instead (bundled update.json still **1.0.7** in both builds, refresh at release time) — the underlying fact is identical, the check polarity differs, so the count is 0 FAIL. V1 (asar package.json) = **1.0.10** in both builds.

## 4. TEST REFRESHES + FIX-4 (fix worker, Round 39)

### Three test-file refreshes (for the A2P addition)
1. `style19-crimson/test.js` — "19 Styles" count 2→3 (Step 3 card + A2P Home card + section heading), "18 Styles" gone.
2. `team-gaps/test.js` — G10 D1 check now filters REMOVED (`<`) diff lines only: the authorized A2P call site (`A2P.windows=buildWindows(...)`) is a pure ADDITION outside locked function bodies, so it must not trip the check; a real edit/delete of a locked line still trips via its `<` line.
3. `usage-username/test.js` — same D1 refresh as (2).
- Plus: `g10-verify.py` baseline corrected by the R39 test worker to the r38-fix freeze (was failing its sanity check on the correct freeze); `run-all.js` gained the COMBINED-FLOW section (15 markers A2P-M1..M15, +30 harness checks) and the TEAM-POLL section (7 markers TP-M1..M7, +7 PASS/+7 SKIP).

### Fix-4 — A2P HOLD save/restore (combined-flow test A41 + H-series)
- Problem: `buildWindows` reads `S.audioDur` for the last-window HOLD; a stale Step 1 `S.audioDur` would stretch/shorten the last A2P window.
- Fix (in `a2pGenerate`, call site only): `var _savedAudioDur=S.audioDur; S.audioDur=A2P.dur;` → `A2P.windows=buildWindows(out.segs,out.words);` → `S.audioDur=_savedAudioDur;` — save → set → call → restore, in that order, both builds.
- Proof: combined-flow H3/H4/H5 — stale `S.audioDur=120` with `A2P.dur=30`: last window ends at 30.0 (not stretched), `S.audioDur` restored to 120; fresh `S.audioDur=0`: last window ends at 30.0, restored to 0.
- Combined-flow test grew 132 → 139 checks (+7: Fix-4 A41 + HOLD H-series).

### Naming correction (found by the build worker, recorded here)
- The brief named the pending-side call `api.teamPendingList()` — NO such identifier exists in the code. The real chain is `load()` → `api.teamApprovalsList()` → IPC `'team-approvals-list'` → main.js GET `/team/pending`; approved side is `api.teamApprovedList()` → IPC `'team-approved-list'` → GET `/team/approved`. The team-poll test asserts the REAL names (P5/P6). The root-cause math is unaffected (2 KV list ops per poll).

## 5. BUILD (v1.0.10) — build worker, 2026-11-28 — ✅ COMPLETE, uploaded PRIVATE, NOT shared (HOLD §0)

Three build passes were needed (scope grew twice mid-round). Passes 1–2 are SUPERSEDED, never shared, never linked; only pass 3 is current.

### Freeze
- Final freeze `~/workspace/apex-freeze-20261126-r39/` (fresh `cp -r` from the r38-fix freeze — `cp -r` for node_modules, per the rsync lesson — then the two LIVE index.html files copied in; freeze package.json bumped to 1.0.10 to match live).
- Counts: Admin **8,778** / Team **8,777** files (same as r38-fix — only file contents changed).
- `diff -rq` freeze vs r38-fix freeze: ONLY 4 files differ — `admin/index.html`, `team/index.html`, `admin/package.json`, `team/package.json` (package.json: version line 1.0.9→1.0.10 only).
- `diff -rq -x dist` freeze vs live: **0 differences**, both builds. (Full diff incl. dist/ shows only build artefacts: live dist/ holds the built 1.0.10 exe + newer win-unpacked/app.asar from this build; freeze dist/ is the pre-build snapshot — same pattern as r38-fix.)
- index.html vs r38-fix freeze: Admin **+233/−7** (A2P +205/−2, poll fix +5/−4, countdown +23/−1); Team **+205/−2** (A2P only). main.js byte-identical to the r38-fix freeze in both builds.

### Version bump
- `package.json` `"version": "1.0.10"` in all 4 places (live Admin, live Team, freeze admin, freeze team); files parse; `assets/crimson-renaissance/**` still in the build files list. `package-lock.json` NOT touched (its 1.0.9 lines are dependency versions, not the app version). Bundled `update.json` stays **1.0.7** by design — do NOT touch (refresh at release time).

### Builds (Admin then Team, SEQUENTIAL, `npm run build`, electron-builder 25.1.8 / electron 33.4.11, ELECTRON_BUILDER_COMPRESSION_LEVEL=1)
- Pass 1 (A2P only — built BEFORE the poll fix arrived): Admin exit 0, Team exit 0. Admin 115,625,649 B MD5 `41895d2cd0077ac8db97a04a36a519e5`, Team 115,617,013 B MD5 `8a4df0cd745c01aee605bcd9b0f0662c`. Logs `/tmp/r39-build-admin.log` + `/tmp/r39-build-team.log` (overwritten by pass 3 — pass-1 numbers recorded here only).
- Pass 2 (A2P + poll fix — built BEFORE the countdown arrived): Admin exit 0, Team exit 0. Admin 115,625,731 B MD5 `319be4768b125824acdab9ed0e562c07`, Team 115,617,010 B MD5 `21eefc1b47098b301665147abf368378`. Drive Admin `1IBzi40TrWxoDTdIass6Myj9lEkOz9dV3`, Team `1n-PwYMsXjPUC-G1Rz2f-3H2y4B24vfvA` — SUPERSEDED.
- **Pass 3 — FINAL (A2P + poll fix + countdown): Admin exit 0, Team exit 0** (logs `/tmp/r39-build-admin.log`, `/tmp/r39-build-team.log`). Unsigned (no signing info, signing skipped — as r36/r37/r38).
  - Admin `APEX AI MEDIA Admin 1.0.10.exe` — **115,626,043 bytes, MD5 `0edd170ed38821dbaa83211d2ccf278a`**
  - Team `APEX AI MEDIA Team 1.0.10.exe` — **115,617,011 bytes, MD5 `2b49cabf9c80720c42eceb71b11feb39`**
  - NOTE: Team sources did NOT change between passes 1–3, yet the Team MD5 differs each rebuild (8a4df0cd… → 21eefc1b… → 2b49cabf…, sizes ±3 B) — electron-builder output is not byte-deterministic across runs (embedded timestamps). Asar contents were verified == live sources on every pass, so the exes are functionally identical; only the wrapper hash moves.

### Asar verify (pass 3, `/tmp/verify-asar-r39.js`, extracted asars `/tmp/asar-r39/{admin,team}`)
- **280 PASS, 0 FAIL** (see §3). Poll fix present in the Admin asar (`startPoll` … `},120000)`); Team asar: 0 `startPoll`. Countdown present in the Admin asar (`refreshApprovalsCountdown`, `Refreshing… 3…`); Team asar: 0 matches.

### Goal-file copies
- `~/workspace/goals/audio-to-image-prompts-tool/files/APEX-AI-MEDIA-{Admin,Team}-v1.0.10.exe` — MD5s re-verified identical to the built dist exes (Admin `0edd170e…`, Team `2b49cabf…`).

### Drive upload (PRIVATE) — pass 3, DONE 2026-11-28 ~13:15 PST. No share, no links given, no update.json push, no GitHub release.
- Admin: Drive ID **`1uUpxI2_7YFYPdIUW5gB7ZK5tgf6JuD_r`** — `APEX-AI-MEDIA-Admin-v1.0.10.exe`
- Team: Drive ID **`1cmUOWK_z1Tf6DSfNLVprjfWOTmls-pqp`** — `APEX-AI-MEDIA-Team-v1.0.10.exe`
- Privacy verified after upload (`drive files get` + `drive permissions list` on both): permissions list contains ONLY the owner entry (role owner, type user) — no shared permissions, no "anyone" entry. **PRIVATE confirmed.**
- Superseded pass-1 Drive files (Admin `1AwlH3Rt20PFP91YiD6uFUESXhtDIf2io`, Team `1gCT6rpuB_nue9lv9MJqyooO_hwl0Jw0T`) and pass-2 files (above) remain on Drive, never shared — do NOT deliver them; only pass-3 IDs count, and only after the user lifts the HOLD.

### Honest gaps / limits (carried forward)
- **No Windows live test** (VM only); **no live Groq call** — A2P proof is vm-level (real functions, fake timers/network); manual PC test pending (M18/M11 checkboxes): upload audio → pick a style → Generate → prompts with timecodes; Download .txt; no-key Settings error; Refresh countdown seen live; approvals list populating after the KV quota reset.
- Bundled update.json still says 1.0.7 (known, by design — refresh at release time).
- **Stale "20 seconds" copy left in Admin on purpose (outside the authorized edit scope — coordinator decision needed):** (1) help text `helpTeamApprovals` (~:489): "appear here automatically every ~20 seconds" — poll is now 120s; (2) `load()` note text (~:7924): "Auto-refresh every 20 seconds." Both now wrong; neither was touched (addition #1 authorized ONE line + comment only). One-word fix each, awaiting a yes.
- Cut brand scenes: CapCut draft `source_timerange.start` still 0 (pre-existing, out of scope). Fade Out has no CapCut outro mapping (honest timeline.txt note instead).
- The fix worker's run recorded one unexplained exit-1 exec (event 23742) not covered in its report — NOT reproduced in this build run; every command in this run either exited 0 or was diagnosed on the spot (two team-poll test-expectation failures were test bugs, fixed in the test, not app code; the Drive `get`/`permissions list` `--json` flag form is rejected by those subcommands — corrected to `--params`).
- Drive `files create` accepts `--json`; `files get` / `permissions list` do NOT (they take `--params '<json>'`) — recorded so the next builder doesn't re-hit it.
