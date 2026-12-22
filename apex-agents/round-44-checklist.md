# APEX AI MEDIA — Round 44 Checklist (v1.0.15)

## STATUS: 🟡 IN PROGRESS — corrected implementation done (Ink 3–7s + backward merge); P17 diagnosis next

- **User go-ahead 2026-11-29 12:26 PST:** "3sec se 5 sec maximum rakhiye isme" — Ink Stickman preset ke liye timecode rule. Full go-ahead for build AND GitHub release + update.json, FAST (same release-direct order as R42/R43). Drive links NOT to be shared (only on his fresh yes; parent handles that step).
- **⚠️ CORRECTION 2026-11-29 12:42 PST (FINAL, supersedes 12:26):** old '3–5s' spec CANCELLED. Correct Ink rule = **MIN 3s / MAX 7s** (MAX 5 NAHI — 7 hai); never change mid-sentence; merge 2 short sentences into 1 image when together under 5s; close at first full stop after 5s; SPLITW=3. = Timecode Mastery v2 (MIN 3 / close 5 / MAX 7) + merge rule, inkstickman ONLY. All other styles → v2.3 (5–8s) unchanged.
- **⚠️ SCOPE EXPANSION — P17 (user report 2026-11-29 12:41 PST, v1.0.14, A2P flow):** (a) A2P me style select + Generate → transcribe aate hi page gayab ho jata hai; wapas open karne par results dikhte hain. (b) User wants STEP BY STEP, click-only: prompts → Bulk sirf click par; images load → Make Video sirf click par. DIAGNOSE FIRST (live probe, real audio + real Generate, both builds) — P13 auto-advance hook ya kuch aur? Source se cause ka naam lo (verify_cause_before_asserting skill). FIX: auto-advance hooks HATAO (setAudio→A2P, a2pGenerate→Bulk, bulkProgress→editor). P12 Next buttons REHNE chahiye. VERIFY live probe both builds, 0 page errors.
- **⚠️ INK ADDITION — BACKWARD MERGE (user 2026-11-29 12:47 PST, "isko fix kr do"):** SHORT window (< MIN 3s) agar aage merge karne se MAX (7s) cross ho jaye, to use PEECHLE window me merge karo (backward merge) — aage wala window chhodo. Example (user ka Love opening, old-spec windows): #0-04 "You swipe left. You swipe right." = 2.1s SHORT; aage merge (S4 5.2s) = 7.3s > MAX, isliye peechle window #0-00 (S1 4.1s) me merge → 6.2s, valid. Isse SHORT windows zero ho jayenge. Edge case: SHORT window pehli window (#0-00) hi ho to peechla window nahi hai — SHORT + flagged rehne do (existing flagged-window decision). Sirf inkstickman ke liye.
- **Coordinator:** subagent (Round 44, spawned 2026-11-29 ~12:27 PST).
- **Honesty:** all verification below is VM-only; the user's PC test is the real proof. No Groq key on VM — live probes use synthetic segs+words through the real `buildWindows()` / real style-click handlers (same production code the transcribe path calls); P17 diag probe stubs ONLY the Groq network call (`guardTranscribe`) and uses a real in-page WAV + real Generate click — everything downstream is real code. A real Groq transcribe is NOT possible on the VM.

## 1. SCOPE — INK 3–7s + BACKWARD MERGE + P17 (FINAL)

- **Rule:** style == `inkstickman` → window builder `MAXW=7, MINW=3, CLOSEW=5, SPLITW=3`. All other styles → Timecode Mastery v2.3 UNCHANGED (MIN 5s / close 5s / MAX 8s).
- **Merge:** while current window < CLOSEW (5s) AND sum ≤ MAXW (7s Ink / 8s v2.3), merge next whole sentence. Never split mid-sentence (comma-split only for a single sentence > MAXW with valid clause comma, halves ≥ 3s).
- **Backward merge (Ink only):** after the forward merge pass, a SHORT window (< 3s) that could not merge forward merges into the PREVIOUS window if prev + short ≤ MAXW (7s). Runs before timecode/flags, so `w.tc` and `winReport.shortWindows` see merged windows; recorded in `mergedList` with `backward:true`. First-window SHORT stays SHORT + flagged.
- **Where:** `buildWindows(segs, words)` reads the rule from the currently selected style at call time (`tcInkActive()` checks `S.style`/`A2P.style`); `splitNoPunctUnit` fallback/recursion thresholds now use the MAXW var (was hardcoded 8s) via a `maxW` param (default 8 — old callers unaffected).
- **Re-window on style select:** Step 3 card click + A2P card click + A2P style dropdown — when the rule for the newly selected style differs from the rule the current windows were built with (`S._tcRule`), and NO scene image is placed yet, rebuild windows from the STORED raw segments + word timestamps (`S._trSegs` / `S.allWords`, `A2P._trSegs` / `A2P._trWords` fallback, same-audio guard) — **Groq call 0**. Prompts rebuild from the new windows; Bulk tiles reset (none placed — guard). Captions read `S.allWords` only → caption times 0-diff (verified in probe).
- **Guard:** any `S.images[].status==='done'` → windows left alone, silently (placed work never rebuilt).
- **Status line:** Ink rule active → `INK 3–7s` (Step 2 Done line, A2P Done line, style-change rebuild status); v2.3 text kept verbatim for all other styles.
- **Applies wherever windows are built from word timestamps:** Step 2 `finish()` + A2P `a2pGenerate()` (both store raw segs + set `S._tcRule`). Studio Pro `collectOne` does NOT build windows (collects segs+words only) — not applicable. SRT/VTT caption import (`loadCaptionSegs`) builds windows with NO word timestamps — out of scope (uses current-style constants at import time, consistent).
- **P17 — auto-advance removal:** hooks removed — (1) `setAudio` end: `autoNextStep('secAudioToPrompts',…)` (file-carry via `a2pSetAudio(f)` STAYS); (2) `a2pGenerate` success: `autoNextStep('secBulk',…)`; (3) `bulkProgress` all-placed: `goTool('secVideo')` + `openEditor` click. `autoNextStep` helper + `_secVisible` kept (dead, commented R44 P17 — project-switch test stubs `autoNextStep`). P12 Next buttons STAY: 'Next: Bulk Images →' (A2P result + Step 3), 'Next: Make Video →' (`#bulkNextMakeVideo`, Bulk) — the click path forward.
- **G10 EXCEPTION (user-ordered Timecode Mastery change, same class as v2.3):** `buildWindows` constants/params + nested `splitNoPunctUnit` thresholds + backward-merge fallback may change. `createCapCutDraft` / HOLD loop / `extendLastWindowToAudio` / `placeImageFile` / preflight are UNTOUCHED (G10 verifies byte-identity vs r43 freeze).

### NOT in scope
- Render-99% fix: waits on user's answers (duration at 99%, Fast vs normal, video length, ffmpeg CPU). Do NOT build blind.
- Any new feature. Any other preset edit. Any CapCut/timing code change.

## 2. BUILD IDENTITY (source under verification)

- Admin `index.html` MD5: `a8e1bcc71b32d79373920daa39832c35` (corrected spec + backward merge + P17 fix)
- Team `index.html` MD5: `b7867e76e2ca1b073fce12655f67235d`
- Admin `main.js` MD5: `3a8eb7c717ef147247ad899b0047c325` (unchanged from R41/R42/R43)
- Team `main.js` MD5: `7f136f1840ec985220687cb7000bd9e9` (unchanged from R41/R42/R43)
- `buildWindows` md5 (G10 authorized): **V5 `b7c288d01b0a1fce81e0bf6c3c5e816e`** (brace-match extractor — G10's `bm()`; a regex extractor that includes the trailing newline reads `9b62e3b9…` — same code, off-by-one-newline artifact, NOT a product difference. V4 `a8f817e7…` was pre-backward-merge regex value; V3 `0ddade2b…` was old 3–5s spec — both superseded)
- Source version: 1.0.14 (bump to 1.0.15 at build time only).

## 3. IMPLEMENTATION (coordinator — Admin first, then mirror to Team)

- [x] E1: helpers `tcInkActive()` / `tcRuleLabel()` / `rewindowForStyle()` inserted before `buildWindows` (both builds).
- [x] E2: `buildWindows` constants → Ink ternary (both builds) — CORRECTED to `MAXW=_inkTc?7:8, MINW=_inkTc?3:5, CLOSEW=5, SPLITW=3` (fix-r44-correct.py).
- [x] E3: `splitNoPunctUnit(u, maxW)` — fallback/recursion thresholds use `maxW` (both builds); call sites pass `MAXW`.
- [x] E4: Step 2 `finish()` stores `S._trSegs` + sets `S._tcRule` (both builds).
- [x] E5: Step 2 Done status line rule-dynamic, v2.3 literals kept as substrings (both builds).
- [x] E6: `a2pGenerate()` stores `A2P._trSegs` / `A2P._trWords` / `S._trSegs` + sets `S._tcRule`; A2P Done status rule-dynamic (both builds).
- [x] E7: Step 3 card click calls `rewindowForStyle()` before `buildPrompts(true)` (both builds).
- [x] E8: A2P card click re-windows + rebuilds prompts when the rule changed (both builds).
- [x] E9: A2P style dropdown calls `rewindowForStyle()` before `a2pRebuildPromptsOnly()`; rebuild status appends `tcRuleLabel()` (both builds).
- [x] C1: CORRECTION applied — label `INK 3–7s` everywhere, `over 7 sec` / `(joined to 3-7s)` in status lines, markers `R44 INK 3–7s` (4 per build), zero old-spec strings left in source (grep verified).
- [x] BM1: BACKWARD MERGE — fallback inserted after forward merge (`wins=mergedWins`), before timecode/flags (both builds, fix-r44-backmerge.py); Ink-only (`if(_inkTc)`); prev+short ≤ MAXW guard; first-window SHORT stays flagged; `mergedList` entry with `backward:true`; merge comment + helpers comment updated. check-inline.py all OK both builds.
- [x] P17-D: DIAGNOSIS probe (`probe-p17-diag.js`, real WAV + real Generate, stubbed `guardTranscribe`, both builds) — **CAUSE CONFIRMED: P13 hook 2** — `a2pGenerate` success → `autoNextStep('secBulk')` → `goTool('secBulk')` 1800ms after `a2pRender()`; timeline both builds: results visible 0.4–1.6s, at ~2.0s A2P hidden + Bulk visible; page NEVER blank (not a crash — 0 page/console errors); results survive navigating back. Hooks 1 (Step 1 upload timing) and 3 (image placement timing) ruled out by timing. Diag PASS 8/8 both builds.
- [x] P17-F: auto-advance hooks removed (3 sites, both builds, fix-p17.py); P12 Next buttons verified present (3× 'Next: Bulk Images', 3× 'Next: Make Video' per build); `autoNextStep`/`_secVisible` kept dead + commented; `_bulkAutoOpened` 0 refs left; `a2pSetAudio` carry intact.
- [x] T1: test scaffolding updated to FINAL spec — run-all.js patterns + INK-M8 + P17-M1..M6 (new total **454**), g10-verify.py V5 hash `b7c288d0…`, verify-asar-r44.js M1 pattern + 3 new R44 checks (new total **233**), probe-p44-ink.js rewritten (3–7s data + backward-merge Love case + first-window edge), probe-p17.js (verify), probe-admin-settings unchanged.
- [x] T2: `check-inline.py` — all inline scripts OK, both builds (9 OK after P17 fix).

### ⚠️ VOID — OLD-SPEC PASS n1 (3–5s, 2026-11-29 12:26–12:42 PST)
- Old-spec static + live probes DONE then (harness 440/0/24, G10 GO vs V3 `0ddade2b…`, asar 227/0, admin-settings 23/0, P44 probe 24/24 both builds) — **INVALID, do not count**. Pass count restarted at ZERO.
- 8 checkers on old spec: 4 completed GO (Team, Image-to-Video, Upload, Studio Pro), 2 completed late GO (Video, Update), 2 cancelled by coordinator at correction (Image Prompt, Audio — no result). All reports in `~/workspace/r44-diag/checker-*-r44-n1.md` are STALE for the new scope; their test-only hash pins (→ V3 `0ddade2b…`) must be re-pinned to V5 in the NEW pass n1.

## 4. VERIFICATION — 3 CONSECUTIVE CLEAN PASSES (NEW SCOPE, count restarted at ZERO)

Each pass = harness **GO** + G10 **GO** + asar-r44 verify + admin-settings + live probes P-Ink + P17 PASS both builds, 0 page errors + 8 checkers ALL GO. Any fail → fix, restart pass count at ZERO.

### Live probe P-Ink (`~/workspace/r44-diag/probe-p44-ink.js`, both builds, 0 page errors)
Synthetic data (pitch 0.35s, gap 0.10s): S1–S4 11 words (3.80s each), S5–S7 6 words (2.05s each), MED 20 words comma after word 10 (6.95s), LONG 24 words comma after word 11 (8.35s, halves 3.80/4.50), SHORT 4 words (1.35s). Word counts asserted in-probe: [11,11,11,11,6,6,6,20,24,4].
- (a) v2.3 baseline: 6 windows [7.80, 7.80, 6.45, 7.05, 3.85, 6.45 display]; only LONGa flagged short (1); LONGb forward-merges SHORT (4.50+1.35=5.85≤8). NO backward merge (v2.3 unchanged).
- (b) Ink (direct + real Step 3 card click): 8 windows [3.90, 3.90, 3.90, 6.05, 4.30, 7.05, 3.85, 6.45 display]; MED 6.95 whole (≤7); LONG split 3.80/4.50; SHORT forward-merged into LONGb (5.85≤7) → **zero short flags**; prompts == windows; captions 0-diff; allWords byte-identical; Groq 0; status 'INK 3–7s'. (Main data needs no backward merge — backward proven by (f).)
- (c) Ink → back to oil via real card click → 6 windows byte-identical to baseline v2.3.
- (d) Images-placed guard: `S.images=[{status:'done'}]` → style switch leaves windows UNCHANGED.
- (e) A2P path: select-change + card click re-window + prompt rebuild, same assertions.
- (f) Love case (backward-merge demo): S1 5.0s + swipe pair 0.9+0.9s + S3 5.5s → forward would leave [5.0][1.8 SHORT][5.5][7.0]; WITH fix [6.8][5.5][7.0] (displays [7.10, 5.60, 7.60]), zero shorts, `mergedList` has `backward:true`, first window holds swipe text, next window (5.5s) untouched. First-window SHORT edge: [1.5s][6.0s][4.0s] → first stays SHORT + flagged.
### Live probe P17-diag (`~/workspace/r44-diag/probe-p17-diag.js`, both builds, hooks PRESENT)
- Real WAV (12s, in-page synth) + `a2pSetAudio` + stubbed `guardTranscribe` (canned 3-sentence transcript) + real `#btnA2PGenerate` click. Sample section visibility every ~400ms for 6s: which section visible, results rendered?, prompts count, console/page errors. Then navigate back to A2P — results still rendered? Cause named from this evidence (hypothesis: hook 2, `autoNextStep('secBulk')` 1800ms after `a2pRender()`).
### Live probe P17 (`~/workspace/r44-diag/probe-p17.js`, both builds, 0 page errors, AFTER fix)
- Generate → A2P page STAYS (Bulk NOT auto-opened at +4s), results visible, prompts = 2.
- Click 'Next: Bulk Images →' → Bulk opens.
- 2 REAL images placed via `placeImageFile` (canvas PNGs, timecoded 0:00/0:07) → editor NOT auto-opened for 3s (asserted on `#editorView` hidden — `secVideo` display is 'block' whenever the Bulk page is open, same PAGE_GROUP, and does NOT mean the editor opened; the editor opens only via `openEditor()` = `#mainView` hidden + `#editorView` shown).
- Click 'Next: Make Video →' (`#bulkNextMakeVideo`) → editor opens (`#editorView` shown, `#mainView` hidden).

### PASS -n1 (NEW) — ✅ COMPLETE (2026-11-29 ~21:07 PST)
- Central (coordinator): harness **454/0/24 GO**; G10 **GO**; asar-r44 **233/0**; admin-settings **23/0** both builds.
- Live probes: P44-ink **39/39 PASS both builds, 0 page errors**; P17-diag **8/8 PASS both builds** (cause confirmed: hook 2); P17 verify **13/13 PASS both builds, 0 page errors**.
- 8 checkers ALL GO (reports `~/workspace/r44-diag/checker-*-r44-n1.md`): Update (gap5 78/0, team-latest 61/0, mock 14/14), Team (663/0), Image-to-Video (11/0 + sweep 124/0 + BG-remove 108/0 + motion 15/15 + Ink probe 22/22), Studio Pro (634/0), Upload (vm 42/42 incl. real P17 bulkProgress check, stock 155/155, thumb 132/132), Video (all suites + vm spot 50/50), Audio (all suites + live probes re-run fresh 39/39 + 13/13), Image Prompt (all suites + rewritten r44-ink-test 48/48).
- Test-only fixes across the pass: stale V3 `buildWindows` pins → V5 `b7c288d0…` in many test files; probe-side fixes (P44 data/expectations, P17 `#editorView` signal); Image Prompt found + fixed a vacuous-check bug in `timecode-merge/r44-ink-test.js` (check() signature mismatch — now 48/48 live checks).
- Known cosmetic (NOT a fail, deferred — do NOT touch source mid-round): stale `19 STYLES` comment persists (Admin:4910, Team:4271, comment only); stale P13 auto-advance line in `mr-image-to-video/CHECKLIST.md` (test doc only, superseded by P17).
### PASS -n2 — ✅ COMPLETE (2026-11-29 ~21:12 PST)
- Central: harness **454/0/24 GO**; G10 **GO**; asar-r44 **233/0**; P44-ink **39/39 both builds**; P17 **13/13 both builds**; admin-settings **23/0 both builds** (0 page errors).
- 8 checkers ALL GO, all clean first runs, zero fixes (reports `~/workspace/r44-diag/checker-*-r44-n2.md`): Update (153 checks), Team (685/0), Video (all suites + vm 50/50), Image Prompt (all suites + r44-ink-test 48/48), Upload (15/15 items), Studio Pro (634/0), Image-to-Video (all suites, 0 `^FAIL` lines), Audio (all suites + live probes re-run fresh 39/39 + 13/13; repo-wide grep: no stale V3 pin remains).
- No source changed since n1; no test file edited in n2.
### PASS -n3 — ✅ COMPLETE (2026-11-29 ~21:16 PST) — **3 CONSECUTIVE CLEAN PASSES DONE**
- Central: harness **454/0/24 GO**; G10 **GO**; asar-r44 **233/0**; P44-ink **39/39 both builds**; P17 **13/13 both builds**; admin-settings **23/0 both builds** (0 page errors).
- 8 checkers ALL GO (reports `~/workspace/r44-diag/checker-*-r44-n3.md`): Update (153 checks), Team (685/0), Video (all suites + vm 50/50), Image Prompt (all suites + r44-ink-test 48/48), Upload (15/15 items), Studio Pro (634/0), Image-to-Video (all suites, 0 `^FAIL` lines), Audio (all suites + live probes re-run fresh 39/39 + 13/13; r38-v22 counting note: 24 strict `^PASS` lines + summary line = same 25 checks as n1/n2, ALL PASS).
- No source changed since n1; no test fixes in n3.

## 5. FREEZE — ✅ COMPLETE
- Staging snapshot `~/workspace/apex-freeze-20261126-r44/` (`cp -r` live, taken BEFORE the version bump).
- File counts: Admin **8,795** / Team **8,793** (match live; r43 freeze was 8,796/8,794 incl. the built dist exes).
- MD5s: Admin index `a8e1bcc71b32d79373920daa39832c35`, Team index `b7867e76e2ca1b073fce12655f67235d`; main.js unchanged from R43.

## 6. VERSION BUMP 1.0.14 → 1.0.15 — ✅ COMPLETE
- `package.json` 1.0.14 → **1.0.15** both builds (live + freeze).
- Bundled `update.json` refreshed to **1.0.15** in both builds.
- Source of truth `~/workspace/your_files/apex-update.json` also updated to 1.0.15.

## 7. BUILD v1.0.15 — ✅ COMPLETE
- Prep (R41 lesson): /tmp cleared + `TMPDIR=~/workspace/.tmp-build`, `ELECTRON_BUILDER_COMPRESSION_LEVEL=1`, Admin → Team SEQUENTIALLY. Build script `~/workspace/r44-build/build-1.0.15.sh`, log `~/workspace/r44-build/build-r44.log`.
- Admin exe: **134,747,639 B**, MD5 `1c95b0711b96011ce4041fd7ad799668`. Team exe: **134,631,481 B**, MD5 `0f3c6b9c9f6be8380cc0321f32eec44a`. Both EXIT 0.
- Post-build verify ALL GO: asar contents MD5 == live (index.html/main.js/update.json match; package.json differs only by electron-builder stripping build/devDeps/scripts — version 1.0.15 present); bundled update.json + package.json = 1.0.15 both asars; Ink markers present (tcInkActive 8, rewindow 5, backward 2, INK 3–7s 6) + ink-stickman-1.jpg; exe-embedded asar == win-unpacked asar (Admin `51aa058d…`, Team `71e9c887…`, via 7za `e` — note: `7za x` silently writes nothing on this solid SFX, use `e`); asar-r44 verifier on extracted asars **237/0** (233 + V1/V2×2 in post-build mode); harness re-run post-bump **454/0/24 GO**; G10 vs r44 freeze **GO**.
- Test-only pin updates (NOT product): g10-verify.py KNOWN_R38_FREEZE buildWindows → V5 `b7c288d0…` (authorized R44 change; live==freeze was already PASS for all 6 regions); verify-asar-r44.js V1/V2 expected version 1.0.14 → 1.0.15 (post-build mode only; live-mode runs skip V1/V2).

## 8. DRIVE (PRIVATE, sharing NOT set — links only on user's fresh yes) — ✅ COMPLETE
- Admin file ID: **`1rdkFJL0PbDvffwwEvq0YumJL8xTlzSpZ`**. Team file ID: **`1wo4te82SOfCV5XicrteC77LcVL4nim3N`**. Permissions verified after upload: owner entry only (rivvuk@gmail.com) — PRIVATE, no sharing set. NO links shared.

## 9. GITHUB RELEASE v1.0.15 — ✅ COMPLETE
- Release id: **`462677402`**. Tag v1.0.15, not draft. Both assets uploaded 201, sizes match built exes (Admin 134,747,639 / Team 134,631,481), both asset URLs **302**.

## 10. update.json 1.0.15 — ✅ COMPLETE
- Push via `github push-files` (staging `/tmp/apex-update-push/update.json`, MD5 `b122190b…` == source of truth; paths file `update.json\0`). EXIT 0, approval approved first try (no retry needed). Commit SHA: **`f0910d00d5647d75a22a9760402be7e056349089`**. Live raw verified AFTER push = **1.0.15** (both download URLs v1.0.15). Sync record appended (8 entries now).

## 11. STATUS — ✅ ROUND 44 COMPLETE — v1.0.15 LIVE (release + update.json)

## 12. EVIDENCE FILES
- `~/workspace/r44-diag/` (harness logs, checker reports, live-probe JSONs, probe scripts, fix scripts).
- `~/workspace/r44-build/` (build logs, asar/exe dirs).
- `~/workspace/apex-freeze-20261126-r44/` (staging snapshot).
