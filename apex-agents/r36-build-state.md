# Round 36 (v1.0.7) — Build Worker state — updated 2026-11-28 ~07:00 PST
# STOPPED AT THE FREEZE GATE: Worker 6 (voice preview play) has NOT reported yet.
# Do NOT freeze / build / upload / share until Worker 6's patch is applied + tested.
# Next step when Worker 6 reports done: apply voice-preview-play patch AFTER
# voice-boxes (it asserts voice-boxes markers), run its test.js + live checks,
# merge r36-staging/voice-preview-docs.md into Mr Audio files, re-run the G13
# sweep (at minimum run-all.js --both + voice-boxes + thumbnail + render-speed),
# then freeze → build → asar verify → checklist → Drive delivery.

## STEP 1 — APPLY (live source ~/workspace/your_files/apex-admin-build/ + apex-team-build/)
- Render (render-speed/patch-r36-fullfix.py): ALREADY in source — re-ran, no-op
  (marker counts identical before/after: R36 FULL FIX 1x/file, apexYield 7x,
  backgroundThrottling: false 1x main.js). SKIP.
- Circle (export-circle/patch.py): ALREADY in source (hdrExports 3x, EXPORT_CIRCLE_HIDE_MS=5000 1x). SKIP.
- Transition (transition-apply-all/patch-r36.py): ALREADY in source (detanim setSceneTrans fix,
  Dynamic Auto toast, RANDOM warning 6x). SKIP.
- Voice boxes (voice-boxes/patch.py): APPLIED both builds. md5 admin index
  096f46f6... -> 7dc09164..., team 91fb6dd6... -> 686f6aa2...; version 1.0.7; 48 voices.
- Thumbnail downloader (thumbnail-downloader/patch.py): APPLIED both builds. md5 admin index
  7dc09164... -> ba226faa..., team 686f6aa2... -> 6666af97...; main/preload also changed; version 1.0.7.
- Voice preview play (Worker 6): NOT YET — no patch/docs exist as of this write
  (~/workspace/apex-agents/voice-preview-play/ does not exist). Sample line (user 06:58 PST):
  "Welcome to APEX Studio here. Please select the voice and enjoy it." — ONE line, all 48 voices.
- Thumbnail Maker: EXCLUDED (user dropped it). Brand-video: NOT in Round 36.

## STEP 1 — FOCUSED TESTS (all 0 FAIL)
- voice-boxes/test.js: 152 PASS, 0 FAIL
- thumbnail-downloader/test.js: 130 PASS, 0 FAIL — see HARNESS GAP note below
- transition-apply-all/test.js: 140 PASS, 0 FAIL
- export-circle/test.js: 82 PASS, 0 FAIL
- render-speed/test.js: FIRST RUN 163 PASS, 1 FAIL (live-bench flake); RE-RUN 166 PASS, 0 FAIL

## STEP 2 — DOCS MERGE (5 workers done + grep-verified; voice-preview pending Worker 6)
- mr-video/CHECKLIST.md: M17 Round 36 additions appended; M22 VERIFIED 2026-11-28 appended;
  M23 render (Background render FULL FIX) + M24 circle (renumbered from staging M23 — collision fix).
- mr-video/NEVER-AGAIN.md: render + circle (CHECKLIST M24) + transition (4 entries) appended.
- mr-audio/CHECKLIST.md: M13 Voice Boxes + Voice Lock appended.
- mr-audio/NEVER-AGAIN.md: voice lock + picker entries appended.
- mr-upload/CHECKLIST.md: M10 Thumbnail Downloader + G11 ownership note appended
  (Mr Upload Agent owns Thumbnail Downloader AND Social Media Downloader area from R36).
- mr-upload/NEVER-AGAIN.md: 4 thumbnail entries appended.
- NOTE: mr-video NEVER-AGAIN still ends with the old "KNOWN OPEN" entry listing the
  detanim/RANDOM/Dynamic-Auto issues — those are now FIXED (M17 additions); recommend
  marking that entry CLOSED in a follow-up edit (not done by build worker — out of merge scope).

## STEP 3 — G13 SWEEP (0 FAIL, pre-freeze baseline — MUST RE-RUN after Worker 6 patch)
- node run-all.js --both: 364 PASS, 0 FAIL, 16 SKIP — GO
  (AUDIO 104, IMAGE-PROMPT 10, IMAGE-TO-VIDEO 20, STUDIO-PRO 26, TEAM 25+13 SKIP,
  UPDATE 15+3 SKIP, UPLOAD 26, VIDEO 138)
- timecode-merge 123/123, draft (draft-test.js) 10/10, caption-preset 143/143,
  groq-429 122/122, project-switch 29/29 (team-scoped; S5 checks Team vs Admin byte-identical),
  gap5 78/78, team-latest 61/61, transcribe-guard 52/52, panels 88/88,
  studio-pro-caption 36/36, edge-tts 92/92, team-gaps 61/61, usage-username 43/43.
- Transition picker entry points (both builds, identical): data-tfx 2x, data-trans 4x,
  data-detanim fixed handler 1x, spTransRandom 2x, fade buttons 2x each, RANDOM warning 6x.
- Home 4-layer layout (Admin verified): Row 1 Audio<Translate<Transcribe; Row 2
  Image Prompts<Bulk<Make Video; Row 3 Studio Pro<Image to Video; Layer 4
  Downloader<Support<Thumbnail Downloader; icons YouTube<Facebook<Instagram.
- ID diff live vs r35 freeze (BOTH builds, identical): ADDED 17 (hdrExports, secThumbnail,
  7x thumbDl*, voiceBoxes, voiceBoxesSel, voiceBoxEdge/Groq/Heygen, voiceBtnsEdge/Groq/Heygen);
  REMOVED 0. Admin-only vs team-only IDs are pre-existing per-build features (PIN/usage/
  approvals vs latest-version/auto-update/logout). Pre-existing dup id spClose x2 (noted in
  thumbnail-docs, innerHTML-recreated button — only one in DOM).
- Voice-lock spot check: #voiceBoxes 1x/build, 3 boxes (Edge 38 / Groq 8 / HeyGen 2 = 48),
  voice-btn buttons asserted by 152/152 test; Groq+Gemini-backup now ERRORS instead of substituting.
- Thumbnail LIVE results (test.js section g, this VM): YouTube dQw4w9WgXcQ maxres
  65,324 bytes JPEG 1280x720; jNQXAC9IVRw ("Me at the zoo") maxres 404 -> hq 15,921 bytes
  480x360; bogus AAAAAAAAAAA -> clean no-thumbnail; Instagram post/reel/profile + TikTok
  HTTP 200, zero og:image -> clean message; Facebook 302 -> /login/ -> clean message.
  FB/IG real thumbnails NOT downloadable unauthenticated (login walls) — by design, clean message.

## HARNESS GAP (fixed by workaround, needs a durable test fix — NOT a product failure)
- thumbnail-downloader/test.js crashes post-apply: patchedCopy() copies live (already patched)
  source to /tmp and re-runs fail-closed patch.py -> "UNEXPECTED PRESENT (already patched?)".
  The other four suites handle already-patched live source; this one does not.
- Workaround used: ~/workspace/apex-agents/r36-staging/unthumb-r36.py reverses ONLY the
  thumbnail patch on /tmp copies of live source; re-running patch.py on the reversed base
  reproduces the live md5s byte-for-byte for all 6 files (proof the base is exact).
  test.js was then run unmodified against that base: 130 PASS, 0 FAIL (incl. live checks).
- Durable fix still needed: teach test.js the already-patched path (like voice/circle tests).

## STEP 4/5/6 — NOT STARTED (gated on Worker 6)
- Freeze to ~/workspace/apex-freeze-20261126-r36/ — NOT done.
- Build Admin -> Team sequential — NOT done. No exes, no sizes/MD5s yet.
- G10 diff vs r35 freeze — NOT done (expect index.html render/circle/transition/voice/
  thumbnail/Home, main.js render PSB + thumbnail IPC, preload.js render PSB + thumbnail bridge).
- round-36-checklist.md — NOT written (write after freeze/build, incl. voice-preview results).
- Drive upload/share — NOT done (authorized, only after Steps 1-5 all pass with 0 FAIL).
- update.json push / GitHub release — NOT done (user publishes release himself; parent handles after).

## HONEST GAPS (carry into final report)
- No Windows live test; background-render proof needs the user's PC with Chrome open.
- FB/IG thumbnails show the clean no-thumbnail message by design (login walls).
- Existing projects must re-transcribe for v2 (merge rule).
- Render-speed first run flaked 163/1 (live bench); re-run 166/0 — flake, not a product failure.

## UPDATE 2026-11-28 ~07:35 PST (Phase B follow-up worker)
- Worker 6 patch APPLIED both builds: admin index ba226faa... -> 15753af4..., team 6666af97... -> 007d086a..., version 1.0.7, index.html only.
- voice-preview-play/test.js: FIRST run 156 PASS, 2 FAIL — both the "5-sec Preview handler unchanged except stopVoicePlay()" check, a HARNESS artifact (test ran against already-patched live source, so preSrc === src). Direct proof: live-minus-line == r35 preview slice byte-identical, both builds. DURABLE FIX: test.js now reverses the patch in memory (strings from patch.py) to rebuild true preSrc; re-patch of reversed base reproduces live md5 byte-for-byte. Re-run: 158 PASS, 0 FAIL.
- thumbnail-downloader/test.js DURABLE FIX: patchedCopy now detects already-patched live source, reverses via r36-staging/unthumb-r36.py to rebuild the exact pre-patch base, re-patches, md5-checks reproduction (new check, +2/build). Re-run: 132 PASS, 0 FAIL (130 original + 2 new). unthumb script is now called by the test itself — manual workaround no longer needed.
- DOCS MERGED: mr-audio CHECKLIST M14 + NEVER-AGAIN 2 entries appended (exact staging text); mr-video NEVER-AGAIN KNOWN OPEN entry marked CLOSED (detanim/RANDOM/Dynamic-Auto fixed R36, transition test 140/140).
- NEXT: G13 sweep re-run (full) -> freeze -> build -> G10 diff -> asar -> checklist -> Drive delivery.

## UPDATE 2026-11-28 ~15:20 PST (Phase B follow-up worker — DONE except share approval)
- G13 SWEEP (post Worker 6 patch): run-all.js --both 364 PASS, 0 FAIL, 16 SKIP — GO. Focused all 0 FAIL: timecode-merge 123/123, draft 10/10, caption-preset 143/143, groq-429 122/122, project-switch 29/29 Team + 28/28 Admin, gap5 78/78, team-latest 61/61, transcribe-guard 52/52, panels 88/88, studio-pro-caption 36/36, edge-tts 92/92, team-gaps 61/61, usage-username 43/43, transition 140/140, circle 82/82, render-speed 166/166 (first run, no flake), voice-boxes 152/152, thumbnail 132/132, voice-preview-play 158/158. Home 4-layer + transition entry points + voice-lock S1-S5 spot checks pass.
- FREEZE ~/workspace/apex-freeze-20261126-r36/: Admin 8775 / Team 8774 files; diff -rq live vs freeze = 0 differences.
- BUILD sequential, COMPRESSION_LEVEL=1, both exit 0: Admin 115,541,254 B md5 46d9fb411bdc77866d8e07837b452932; Team 115,533,382 B md5 07fff81a2adc87ca50f75e36671f186f. Goal files root copies md5-verified.
- G10 vs r35 freeze: only index.html/main.js/preload.js differ (authorized areas only; 0 CapCut/timing names in diffs); all 6 locked regions live == freeze. Full diff: + dist build artifacts only.
- ASAR VERIFY verify-asar-r36.js: 199 PASS, 0 FAIL (extracted asar md5s == live).
- CHECKLIST ~/workspace/apex-agents/round-36-checklist.md written (incl. REGRESSION SWEEP, live thumbnail + voice-preview results, voice-lock note, render limits, honest gaps).
- DRIVE UPLOAD DONE + VERIFIED (size + md5Checksum match): Admin 1Ia-v9LYttxhlMpVhcV2Il3qr9DNt9pwg, Team 15qtBCGTbZcvcA75aV0GtioPlhrck6U5r.
- SHARE PENDING: permissions create raised approval card connector-attempt-48db609d717588c46332c196f55fa5ebb44e35150431ec4cd616de46d5393c81 (2026-11-28 15:17 UTC) — needs user's tap. If expired: retry ONCE. If DECLINED: do NOT retry without fresh user yes.
- update.json NOT pushed; NO GitHub release (user publishes it himself).

## UPDATE 2026-11-28 ~15:51 PST — SHARE OUTCOME (final)
- TEAM SHARE DONE + VERIFIED: permissions create exit 0, anyoneWithLink/reader returned; permissions list confirms anyoneWithLink reader + owner.
- ADMIN SHARE NOT DONE: permissions create exit 3, approval_expired (same approval_id ...5393c81, "egress approval timed out, action was not performed"). permissions list: owner ONLY. NO RETRY without user asking (runtime rule) — parent must get a fresh yes from the user, then retry the Admin share only.
- Checklist updated with the split outcome. Everything else in this round is DONE.
