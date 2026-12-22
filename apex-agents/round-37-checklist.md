# ROUND 37 CHECKLIST — v1.0.8 (Timecode Mastery v2.1)

Date: 2026-11-28. User order: screenshot of v1.0.7 FRESH transcribe — #4-10 (10.9s), #4-21 (1.2s), #4-22 (18.1s) not following the rules ("transcribe me problem ko solved kyu nahi kar rahe", "me chahta hu transcribe me accuracy rhe").
Coordinator: Round 37 coordinator (ae6fee0f). Workers: W1 fix, W2 verification sweep, W3 docs, W4 build.

## 1. THE FAILING WINDOWS (user's screenshot, v1.0.7 fresh transcribe)

- #4-10 (10.9s): "Pulling back from people, from hobbies, from the things that once defined a person, can be one of the quietest signals that someone is turning inward, not out of sadness necessarily."
- #4-21 (1.2s): "Often it's energy."
- #4-22 (18.1s, NO punctuation): "Conversation costs something Even love costs something and at some point the account runs low There also a deeper layer and it harder to say out loud Some people begin in their own way to let go of the world before the world lets go of them."

## 2. ROOT CAUSE (verified in source)

- `commaSplitSentence` only accepted a comma as a boundary when the next word was SUB (while/when/because/although/though/if/since/as/until/before/after/however/therefore/thus) or COORD (and/but/or/so/yet) + subject pronoun. #4-10's commas are followed by "from / from / can / not" — none qualify → kept whole.
- `splitNoPunctUnit` only split on real word gaps (≥0.55s + capital after lowercase, ≥0.90s any, ≥0.35s before capitalised starter). #4-22's timings offered no qualifying gap → kept whole.
- Additional finding (W1 tracing): a run-on sentence Groq ends with a period never reached `splitNoPunctUnit` at all — the old `pieces` test `/[.!?…,:;]/` matched the final period, so #4-22 was immune to no-punct splitting.

## 3. FIX (both builds, byte-identical logic)

Files: `~/workspace/your_files/apex-admin-build/index.html`, `~/workspace/your_files/apex-team-build/index.html`.

- **Fix 1 — `commaSplitSentence`**: PREDICATE-START boundary — comma + modal/aux (can/could/will/would/shall/should/may/might/must/is/are/was/were/has/have/had/do/does/did) counts when BOTH halves ≥3s. All existing exclusions kept (list commas, "Chapter 1,", 1,000, abbreviations, SUB, COORD+PRON). Comma + "not" NEVER splits. (Admin line 3562, Team line 3535; R37 comment Admin 3566 / Team 3539.)
- **Fix 2a — `splitNoPunctUnit`**: largest-gap fallback — when no pause boundary qualifies and the unit is >7s, try the largest word gap before a capitalised word, else the largest gap overall, largest-first, first candidate with both halves ≥3s wins; pieces still >7s recurse. Requires a real gap ≥0.02s (contiguous words never split — no blind cuts). No word timings at all → split at a capital-word boundary proportionally. Pause-boundary pieces still >7s now recurse through the same fallback. (Admin line 3382, Team line 3355; R37 comment Admin 3411 / Team 3384; recursion Admin 3487 / Team 3460.)
- **Fix 2b — `buildWindows` pieces test**: strips a trailing terminal `[.!?…]` (+ closing quote/bracket) before testing, so a unit whose ONLY punctuation is its final full stop reaches `splitNoPunctUnit`. Units with real internal punctuation unchanged. (Admin line 3616, Team line 3589; R37 comment Admin 3610 / Team 3583.)
- `buildCapChunks` untouched. Words byte-identical in every run. MIN 3s / close 5s / MAX 7s, echo dedup, HOLD, preflight, merge otherwise unchanged.

## 4. REPRO — before / after (`apex-agents/timecode-merge/r37-repro-test.js`, 13 checks)

Before fix (8 FAIL): #4-10 = 1 window 0–10.9s LONG whole; #4-21 = 1 window 0–1.2s SHORT flagged; #4-22 = 1 window 0–18.1s LONG whole, noPunctSplits=0; sequence = 3 windows (10.9 LONG, 1.2 SHORT, 18.1 LONG).

After fix (13/13 PASS, both builds, independently re-run by W3):
- #4-10 → 2 windows: 0–4.9s (4.9s) "…defined a person," + 4.9–10.9s (6.0s) "can be one of the quietest signals… inward, not out of sadness necessarily." splitSentences=1, NOT split at ", not".
- #4-21 isolated → 1 window 0–1.2s SHORT + flagged (no neighbour exists — only legal outcome).
- #4-22 isolated → 4 windows: 0–5.7s, 5.7–10.3s, 10.3–15.0s, 15.0–18.1s (spoken 5.54 / 4.40 / 4.55 / 3.08s — all 3–7s; displayed durations are HOLD-stretched). long=0 short=0 noPunctSplits=3.
- Sequence → 6 windows, all 3–7s: 4.9, 6.0, 6.9 merged ("Often it's energy. Conversation costs something… runs low"), 4.6, 4.7, 3.1. merged=1 long=0 short=0. #4-21 merge math: previous window 6.0s ≥ CLOSEW 5s (closes, no backward merge); next piece 5.54s: 1.2 + 5.54 = 6.74s ≤ 7s → merge fires.

## 5. v2 PROOF CASES (unchanged)

- Anarcho-tyranny #0-00 11.0s → 2 windows 0–5.5 / 5.5–11 (split at "dinner,"/"while"), 5.5/5.5, splitSentences=1 — PASS.
- Machiavelli #0-00 9.1s → 0–2.0 / 2.0–9.1; window 2 whole, all 3 commas intact, 7.1s flagged long, no merge — PASS.
- #0-09 6.7s, #0-27 6.7s, #0-33 5.0s merged unchanged — PASS.

## 6. VERIFICATION SWEEP (W2, G13 — read-only)

- Repro: ALL PASS Admin + Team.
- timecode-merge: test.js 123/123, caption-test.js 14/14 (caption chunks 0-diff), draft-test.js 10/10 — both builds.
- Full harness `run-all.js --both`: **364 PASS, 0 FAIL, 16 SKIP** — identical to Round 36 baseline. Per-agent: AUDIO 104, IMAGE-PROMPT 10, IMAGE-TO-VIDEO 20, STUDIO-PRO 26, TEAM 25 (13 SKIP), UPDATE 15 (3 SKIP), UPLOAD 26, VIDEO 138.
- Focused suites (19): panels 88/88, studio-pro-caption 36/36, edge-tts 92/92, team-gaps 61/61, usage-username 43/43, thumbnail 132/132 fully green. All other suites green EXCEPT the expected `buildWindows` G10 md5 check (see §7): caption-preset 141+2, groq-429 121+1, project-switch Team 28+1 / Admin 27+1, gap5 76+2, team-latest 59+2, transcribe-guard 50+2, transition 138+2, circle 80+2, voice-boxes 150+2, voice-preview-play 156+2, render-speed 158+5 (4× G10 + 1× dbus live-bench flake, see §8). PASS+FAIL totals match r36 exactly for every suite except render-speed (163 vs 166 checks — live-bench shortfall, dbus unavailable on VM).
- G10 diff vs r36 freeze (`g10-verify.py`, script's own NO-GO line disregarded — stale KNOWN_R34 baseline): buildWindows DIFFER (authorized fix, new md5 `beda296e3b403087e30ac82b162aaa0d` identical in both builds, vs freeze `ab6e7123…`); HOLD-loop MATCH, extendLastWindowToAudio MATCH, placeImageFile MATCH, createCapCutDraft MATCH, preflight MATCH — all five byte-identical in both builds.
- Freeze diff (`diff -rq` r36 freeze vs live): Admin only `index.html` differs in source; Team only `index.html` differs. `dist/` artifacts differ as expected (built exes/asar embed the changed index.html).
- **Verdict: GO for build.**

## 7. KNOWN BASELINE NOTE (for future rounds)

The focused suites' `buildWindows` G10 checks compare against the OLD authorized hash `ab6e7123…` (Round 35/36 v2). The Round 37 authorized hash is `beda296e3b403087e30ac82b162aaa0d` (identical Admin + Team). Until the suite baselines are refreshed, those checks will keep "failing" on the new hash — that is the authorized change, not a regression. Record the new hash here as the current authorized baseline.

## 8. HONEST GAPS / LIMITS

- No Windows live test (VM only). Real proof = user's PC with a fresh transcribe.
- Render-speed live-bench 1× dbus flake (`Failed to connect to the bus: /run/dbus/system_bus_socket`) — environmental, VM has no dbus; re-run was identical 158/5 (stable, not flaky).
- #4-21 alone (1.2s, no neighbours) stays short+flagged — no legal merge exists in isolation; correct per rule.
- Pre-existing flagged cases unchanged: Machiavelli 2.0s short / 7.1s long; TMV2-T10 8.5s long with left side <3s. Flagged, not silently dropped.
- The no-punct fallback needs word timings (or a capital-word boundary); a >7s run-on with NO capitals and NO gaps would still stay whole + flagged.

## 9. DOCS (W3)

- `mr-audio/AGENT.md`: Timecode Mastery v2.1 (rule 4 v2.1 paragraph + rule 5 version header).
- `mr-audio/CHECKLIST.md`: new item **M15** (line 334) — predicate-start + largest-gap fallback + terminal-period strip; code items DONE; repro 13/13 + caption 14/14 re-run by W3.
- `mr-audio/NEVER-AGAIN.md`: 2026-11-28 v2.1 entry (line 321). (W3's first edit briefly swallowed the HeyGen-preview entry header; caught on re-read, restored verbatim — both entries verified present.)
- `apex-agents/README.md`: Mr Audio row → v2.1.

## 10. BUILD — v1.0.8 (W4, DONE 2026-11-28)

- Version bump: 1.0.8 in both package.json (grep-verified). No source edited by W4.
- Freeze: `~/workspace/apex-freeze-20261126-r37/` (cp -r). Counts Admin 8,776 / Team 8,775 (r36: 8,775 / 8,774 — +1 each is the built 1.0.7 exe already in dist/). `diff -rq` live vs freeze: 0 differences.
- Builds: Admin then Team, SEQUENTIAL, `npm run build` (electron-builder --win, electron 33.4.11), ELECTRON_BUILDER_COMPRESSION_LEVEL=1, both exit 0. Unsigned (as r36).
- Asar verify (`/tmp/verify-asar-r37.js`): **197 PASS, 2 FAIL** — both FAILs are the V2 check "bundled update.json version 1.0.8": bundled update.json still says **1.0.7** (known r36 gap carried forward; W4's task forbade touching update.json — refresh at GitHub release/push time). All other markers pass, incl. all 11 cross-build identity checks (X1–X11). Asar == live source (index.html, main.js, preload.js, edge-tts.js, update.json md5s identical, both builds; asar package.json differs only by electron-builder normalisation, version 1.0.8 inside).
- buildWindows md5: `beda296e3b403087e30ac82b162aaa0d` in BOTH builds (matches W2).
- G10 vs r36 freeze (excl. dist/node_modules): only `index.html` (single hunk, inside buildWindows) + `package.json` (version bump) differ, both builds.
- Goal files (md5-verified after copy):
  - Admin `APEX-AI-MEDIA-Admin-v1.0.8.exe` — **115,542,791 bytes, MD5 `9ee19a84847e35238c8e976f7579f88d`**
  - Team `APEX-AI-MEDIA-Team-v1.0.8.exe` — **115,534,947 bytes, MD5 `62b36eb41f69a2bb0fb9cc3b90a42ef8`**
- Drive upload (PRIVATE, verified via `files get` size + md5Checksum match):
  - Admin file ID `1vjNnOmJlwagH7TdKo5DJa4UL_RTQ63eQ`
  - Team file ID `1ebDxRH9VXmvjKjp8twxMV2X9gY6IEW6b`
- NOT done (per task): no `permissions create` (both private), no update.json touch, no GitHub release, no docs/checklist edits by W4. One trivial hiccup: first `cp` failed on a quoted `~` path (nothing copied); retried with absolute paths, verified — no impact.

## 11. DELIVERY STATUS

- Drive upload: PRIVATE (no share) — per task. NO update.json push. NO GitHub release (user publishes releases himself). Links go out ONLY on the user's yes.
