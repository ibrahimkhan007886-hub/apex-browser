# ROUND 45 CHECKLIST — v1.0.16 (TIMECODE ONLY)

**Scope narrowed by user 2026-11-29 14:16 PST** ("bs abhi update me timecode ka kr do" + "isko thoda jaldi kr do").
Coordinator: cd4aa8ea. Speed matters, but NEVER skip the 3 clean passes or verification.

## SCOPE — KEPT (only this)
Split rule for 3 styles: `inkstickman`, `history` (Simple History), `psychstickman` (Psychology 2D White Stickman, preset #12).
- Break at the FIRST dot/comma after 3s from window start; if none by 5s, break at the first dot/comma after 5s.
- If NO dot/comma at all, break at 7s on the words he / she / and ONLY (NO "her" — user removed it 14:05).
- Both halves must be ≥3s AND each must have a subject word + verb word, else the window stays whole + flagged (fail-closed).
- LONG flag for windows kept whole over 7s.
- Merge MAX guard (merging must never push a window over MAX 7s).
- Verify the #11-40 backward-merge case (5s + 2s = 7s must merge backward).
- Global Timecode Mastery v2.3 (MIN 5s / MAX 8s) stays for ALL other styles. Re-window from stored word timestamps on style select (no re-transcribe).
- G10 CapCut lock stands: do NOT touch createCapCutDraft / timing / preflight (this change is user-ordered, same class as the R44 Ink override).

## SCOPE — REMOVED (do NOT build)
1. KV heartbeat fix — DEFERRED to a later round. No heartbeat interval, threshold, or Worker change.
2. Ink saturation −20% — DEFERRED. No Style Match wording, lock file, Master Prompt, or STYLES entry change. Original bright style stays exactly as is.
3. Character stability — CANCELLED by user 14:15 ("character aap apna wala hi rehne do jo fix hai"). Keep the character exactly as locked (NO CHARACTER IS FIXED). No fixed-character text added.
4. Preview asset `assets/ink-stickman/ink-stickman-1.jpg` — KEEP AS IS. Do NOT regenerate.

## DESIGN (locked by coordinator 2026-11-29 14:18 PST)
- New helper `tcRule3()` = style in {inkstickman, history, psychstickman}. `tcInkActive()` kept (compat).
- `tcRuleLabel()` per style: INK 3–7s / HISTORY 3–7s / PSYCH 3–7s; else v2.3 text. `rewindowForStyle()` want = tcRule3()?'r37':'v23'.
- Constants in buildWindows: `var _rule3=tcRule3(); var MAXW=_rule3?7:8, MINW=_rule3?3:5, CLOSEW=_rule3?3:5, SPLITW=3;`
  - CLOSEW=3 IS the dot-break: a window closes at the first sentence-end after 3s. "If none by 5s" is subsumed (first dot/comma after 3s = first after 5s when none exists 3–5s).
  - Backward merge (existing R44 code) restores the short-sentence merges CLOSEW=3 would otherwise lose, so short windows behave as before.
- New `rule3Split(s)` inside buildWindows, called from closeSent() for rule-3 sentences >3s, BEFORE the existing >MAXW commaSplitSentence:
  - Step 1 (comma): first comma with time > start+3s, tried in order, first one whose halves are BOTH ≥3s AND complete (subject+verb, no hanging end) wins.
  - Step 2 (he/she/and fallback): ONLY when the sentence has NO comma at all AND duration > MAXW (7s); pick the he/she/and word closest to start+7s with time in (start+3, end−3); completeness required, else no split (fail-closed).
  - Completeness uses the SAME closed word lists as R37 midSplit.complete (SUBJ2C/VERB2C/HANG2C, duplicated in buildWindows scope as R45 lists — splitNoPunctUnit's lists are not in scope there).
- Merge MAX guard: already present in the merge pass (`(_cd+_d)<=MAXW`) and the backward merge (`(_pd+_bd)<=MAXW`); probe-asserted, not duplicated.
- LONG flag: existing longList (d > MAXW) + status-line ternary generalized from tcInkActive() to tcRule3() (threshold text "over 7 sec" already correct for rule-3).
- Backward merge `if(_inkTc)` → `if(_rule3)` (all 3 styles).
- Status lines (Step 2 Done + A2P Done) generalized to tcRule3()/tcRuleLabel().
- Files touched: Admin index.html + Team index.html ONLY (source). No main.js, no Worker, no lock/Master-Prompt/STYLES, no asset changes.
- Test scaffolding updated: run-all.js (R45 checks, MRG-M1/TMV patterns), g10-verify.py (V6 buildWindows hash), verify-asar-r45.js (new, from r44), probe-p45-split.js (new).

## PROCESS
- Evidence: ~/workspace/r45-diag/. Build dir: ~/workspace/r45-build/. Freeze: ~/workspace/apex-freeze-20261126-r45/ (cp -r from LIVE sources; verify file counts).
- 3 CONSECUTIVE clean passes. Each pass = harness GO + G10 GO + asar verify + live probes (probe-p45-split on all 3 styles + P44-ink regression + v2.3 baseline + admin-settings) + 8 checkers GO, 0 page errors. Any fail → fix it yourself, restart the pass count.
- Clear /tmp + set TMPDIR on workspace disk before building (R41 lesson). Build Admin → Team SEQUENTIALLY. Verify asar contents + bundled update.json/package.json = 1.0.16 in both exes.
- GitHub release v1.0.16 via PAT helper; update.json push via github push-files (staging /tmp/apex-update-push/update.json from ~/workspace/your_files/apex-update.json); Drive upload PRIVATE ONLY, NO sharing (links only on the user's fresh yes — that step stays with the parent).

## STATUS
- [x] Checklist written (narrowed scope) — 2026-11-29 14:18 PST
- [x] Fix script applied to both builds (fix-r45-split.py) + status-refresh fix (rewindowForStyle same-rule switch)
- [x] probe-p45-split.js written + dev-run expectations pinned by hand-verification (dev probe: v2.3 identical to R44, rule-3 9 windows [3.90,3.90,3.90,3.90,4.30,5.65,3.55,3.85,6.45], Love 4 windows [7.10,5.60,4.10,3.50])
- [x] run-all.js (R45-M1..M10 added; MRG-M1/TMV-M1/TMV-M7/TMV2-M1/INK-M6 updated) + g10-verify.py (V6 hash a53d88b10aeb19710efa17de7bbae4a9) + verify-asar-r45.js updated
- [x] Freeze created ~/workspace/apex-freeze-20261126-r45/ (Admin 8795 / Team 8793 files; index.html MD5s Admin a2918f22e4e00ac828e7d53400c8c503, Team 16d98dec14ff5662aabef202becafab2; main.js unchanged from R44)
- [x] PASS n1 (harness + G10 + asar + probes + 8 checkers, 0 page errors) — COMPLETE 2026-11-29: harness 474/0/24 GO, G10 GO (V6), asar-r45 249/0, probe-p45-split 108/108 both builds, admin-settings 23/0, 8 checkers GO. Notes: (a) r44-ink-test.js K8 (2 fails) encodes superseded R44 CLOSEW=5 — stale test, R45 Case A replaces it, not a product fail. (b) G10 file concurrent-edit conflict: Audio checker restored KNOWN buildWindows to R38 v2.3 hash (to pass vs the historical r38 freeze); coordinator restored it to V6 (correct for the R45 freeze) and re-ran G10 GO. g10-verify.py is coordinator-owned — checkers must NOT edit it.
- [x] PASS n2 (same, consecutive) — COMPLETE 2026-11-29: harness 474/0/24 GO, G10 GO, asar-r45 249/0, probe-p45-split 108/108 both builds, admin-settings 23/0, 8 checkers GO (all zero first-run failures in n2).
- [x] PASS n3 (same, consecutive) — COMPLETE 2026-11-29: harness 474/0/24 GO, G10 GO, asar-r45 249/0, probe-p45-split 108/108 both builds, admin-settings 23/0, 8 checkers GO. THREE CONSECUTIVE CLEAN PASSES DONE.
- [x] Freeze + version bump 1.0.16 + Admin build + Team build (sequential) — COMPLETE 2026-11-29 22:48 PST: build script exit 0; freeze Admin 8795 / Team 8793 files; index.html/main.js MD5s unchanged by bump; Admin 134,748,917 B MD5 b9e7b9e825a6566dc0e00cae4d6901b8; Team 134,633,325 B MD5 e7dbab11f48096ea5e16d8790d802fcf. Post-build asar verify 253/0 (was 249 pre-build; +4 = V1/V2 1.0.16 checks ×2); extracted asar MD5s == live; package.json + bundled update.json = 1.0.16 both builds; ink preview asset present both asars.
- [x] GitHub release v1.0.16 + update.json push (live verified) — COMPLETE 2026-11-29 ~23:00 PST: release id 462728721, https://github.com/ibrahimkhan007886-hub/APEX-AI-MEDIA/releases/tag/v1.0.16, both assets attached (Admin 134,748,917 B, Team 134,633,325 B), asset URLs 302/302. update.json pushed via /opt/hatch/bin/github push-files, commit 9621c94c5828d934421dbb106cc1b3a72a906941; live raw update.json = 1.0.16 (HTTP 200). RECOVERY: runtime restart hit mid-release during Team asset upload (RemoteDisconnected + verify curls 000); on recovery verified live BEFORE any retry — Team asset had landed server-side, so NO re-upload was done; verify re-run clean.
- [x] Drive upload PRIVATE (no share) — COMPLETE: Admin id 1gOhV5ORsgpGAwD1-B28mFsOWZ3O4SsQQ, Team id 1C5P08f1d7Do2q8cCRspi1IJ-oQHM-8Qi. NO sharing — links only on user's fresh yes (parent's step).
- [x] Final report to parent (MD5s + sizes + release id + commit SHA + Drive IDs + pass counts)

## NOTES
- P44-ink probe is SUPERSEDED by probe-p45-split.js (expectations changed by design: CLOSEW=3 — main-data rule-3 now 9 windows not 8; Love now 4 windows not 3). Do NOT run probe-p44-ink.js as a regression.
- Case C note: the he/she/and split half is 7.35s (> MAXW 7) so the LONG flag correctly fires on it (warning only; split succeeded). "and" at 7.35s is outside midSplit's [4,7] band, which isolates the R45 fallback path.
- Status-refresh fix (in scope, timecode area): rewindowForStyle() now refreshes the style name in the status line when the rule already matches (3 styles share one rule; without it, ink→history left "INK STICKMAN CARTOON (INK 3–7s)" on screen).
- main.js UNCHANGED (MD5s match R44). Preview asset UNCHANGED (dd7622de15d248182f0df24f6141dd74 both builds). No Worker, lock file, Master Prompt, or STYLES changes (scope removed).

## RESULTS (filled as they land)
- PASS n1: harness 474/0/24 GO, G10 GO (V6), asar-r45 249/0, probe-p45-split 108/108 both builds, admin-settings 23/0, 8 checkers GO
- PASS n2: harness 474/0/24 GO, G10 GO, asar-r45 249/0, probe-p45-split 108/108 both builds, admin-settings 23/0, 8 checkers GO
- PASS n3: harness 474/0/24 GO, G10 GO, asar-r45 249/0, probe-p45-split 108/108 both builds, admin-settings 23/0, 8 checkers GO — THREE CONSECUTIVE CLEAN PASSES DONE
- Post-build asar verify: 253/0 (V1/V2 1.0.16 checks now passing)
- Admin exe: 134,748,917 B, MD5 b9e7b9e825a6566dc0e00cae4d6901b8
- Team exe: 134,633,325 B, MD5 e7dbab11f48096ea5e16d8790d802fcf
- GitHub release: id 462728721, URL https://github.com/ibrahimkhan007886-hub/APEX-AI-MEDIA/releases/tag/v1.0.16
- update.json commit: 9621c94c5828d934421dbb106cc1b3a72a906941 (live = 1.0.16, HTTP 200)
- Drive (private): Admin 1gOhV5ORsgpGAwD1-B28mFsOWZ3O4SsQQ, Team 1C5P08f1d7Do2q8cCRspi1IJ-oQHM-8Qi
