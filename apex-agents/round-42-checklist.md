# APEX AI MEDIA — Round 42 Checklist (v1.0.13)

## STATUS: 🟢 BUILD + RELEASE DONE, update.json BLOCKED ON EXPIRED APPROVAL

- **User go-ahead 2026-11-29 05:25 PST:** "abhi to kr do" — full go-ahead for build AND GitHub release + update.json. Drive links NOT to be shared (only on his fresh yes).
- **Scope (only this):** P12 + P13 fixes (already in source, live-probe verified). NOT in scope: render-99% issue (diagnosis only, no fix built).
- **Coordinator:** subagent `9200f2b8-0d73-4297-8be4-b5c43babede3` (spawned 2026-11-29 ~05:25 PST).
- **Result:** 3 consecutive clean passes → freeze → version bump 1.0.13 → Admin + Team built sequentially (both EXIT 0) → post-build verified → Drive PRIVATE upload (NOT shared) → GitHub release v1.0.13 LIVE with both assets → **update.json 1.0.13 push BLOCKED: `github push-files` approval expired (`approval_expired`, approval_id `connector-attempt-55d3d31684d824cb4113b9d506bed09098aabd24091c74494d4b25bf9a3ee058`). Live raw update.json is STILL 1.0.12 (9 changes). Needs a fresh approval / retry on the parent's say-so. Do NOT retry unapproved.**
- **Honesty:** all verification below is VM-only; the user's PC test is the real proof.

## 1. SCOPE — P12 + P13 (in source since before Round 42, live-probe verified)

### P12 (user-tested v1.0.12, reported 2026-11-29 04:20–04:23 PST)
- Complaint: after selecting a style in Step 3, Character Match + Style Match panels should appear but don't; A2P section has no match panels at all; S.style and A2P.style desync; A2P missing Next button.
- Fix (in source): Step 3 panels moved OUT of `#stylePicker` (always visible); A2P got new `a2pCharMatch`/`a2pStyleMatch` panels + `a2pFillMatch()` (card + dropdown both update); two-way style sync; A2P "Next: Bulk Images →" (`data-flow-next="secBulk"`); Bulk "Next: Make Video →" opens the editor directly (`goTool('secVideo')` + `openEditor` click, id `bulkNextMakeVideo`).
- Probe: `~/workspace/r41-diag/probe-p12-verify.js`.

### P13 (user-tested v1.0.12, reported 2026-11-29 04:38 PST, screenshot)
- Complaint: Home boxes show gaps — `.merged-tabs` 3-col grid held only 2 cards (3rd column fully empty, 584px) + Translate card's button had 54px dead space below + home-bottom stretch left 56–64px gaps. Order: 1 box = 3 tools or 1 box = 2 tools, centred, no empty space; one step should open the next by itself.
- Fix (in source): 6 tools in 2 boxes × 3 cards (Audio/Translate/Bulk; Make Video/Studio Pro/Image to Video), every mini-card has a `<p>` desc (flex:1 bottom-aligns buttons), home-bottom `align-items:start` (cards content-sized). Auto-advance via `autoNextStep()`: Step 1 audio ready → A2P (audio carried over via `a2pSetAudio`) → prompts ready → Bulk → Bulk all placed → editor (once per completion via `S._bulkAutoOpened`, only while Bulk is on screen via `_secVisible('secBulk')`, 1.8s delay + toast each hop). Manual Next buttons stay.
- Probe: `~/workspace/r41-diag/probe-p13-verify.js`. Screenshot `~/workspace/r41-diag/home-fixed-admin.png`.

### NOT in scope
- Render-99% issue: diagnosis only (99% display correct; finalize has no progress/timeout). No fix built. Fix waits on the user's answers (how long at 99%, Fast or normal render, video length, ffmpeg CPU).

## 2. BUILD IDENTITY (verified source — unchanged through all 3 passes)

- Admin `index.html` MD5 `5db5813863b135c1eff813a3977e0a39`
- Team `index.html` MD5 `45b877826e10b4e0e47d5f804457c67f`
- Admin `main.js` MD5 `3a8eb7c717ef147247ad899b0047c325`
- Team `main.js` MD5 `7f136f1840ec985220687cb7000bd9e9`
- main.js UNCHANGED from R41. No source file touched during Round 42 checks (read-only checkers).

## 3. VERIFICATION — 3 CONSECUTIVE CLEAN PASSES

### PASS -n1 — ✅ CLEAN (count 1 of 3)
- Static (coordinator): harness **426 PASS / 0 FAIL / 24 SKIP — GO**; G10 **GO**; asar-r41 **203/0**; admin-settings suite **24/0**.
- Live probes P12+P13: **PASS both builds, 0 page errors, all 4 runs** (probe runner subagent).
- 8 checkers ALL GO, 0 product fails: Studio Pro 20/20, 575/575; Video 31/31 + 8/8 R41; Image Prompt 11/11 (style18 40/40, style19 48/48, combined-flow 142/142, timecode-merge 123/123); Audio 22/22 (music-sfx 194/194, Groq-429 122/122, transcribe-guard 52/52, caption 14/14 0-diff); Upload 13/13, stock-search 155/0; Update 13/0; Image-to-Video 11/0 (M8 -2 report-only); Team 795/0 across 13 suites (team-poll 20/0) — T1–T14 pass.
- **Stale-test items found during -n1 (NOT product fails) — alignment fixes APPLIED (test/checklist files ONLY, no source change):**
  - team-parity/test.js V1/V2 expected 1.0.11 → **1.0.12** (re-run 166/0).
  - voice-boxes/test.js:333 + voice-preview-play/test.js:425 "version stays 1.0.11" → **1.0.12** (re-run 152/0, 158/0).
  - thumbnail-downloader/test.js:169 + patch.py:394 assert 1.0.11 → **1.0.12** (re-run 132/0).
  - project-switch/test.js vm sandbox: added `autoNextStep: () => {}` stub (P13 helper; re-run Admin 28/0, Team 29/0 unpatched).
  - mr-image-to-video/CHECKLIST.md M6: "auto-open kabhi nahi" → P13 auto-advance wording (once per completion, only while Bulk visible, `S._bulkAutoOpened` guard; button stays click-only).
  - mr-update/CHECKLIST.md M1 line ref ~5947 → ~9098; M6 prose v1.0.11 → v1.0.12.
  - Standing non-fails carried: render-speed suite R36 patch anchors stale + bench flakes (VM environment, R41 precedent); Team team-instant/team-members vm crashes on missing `window` stub, team-profile on missing `Image` stub (pre-existing, reproduce on R41 freeze); Team T12 "Restart & Update" popup stale vs recorded T16/GAP 5 decision (no restart prompt by design); M8 -2 motion gap report-only; M9 preset fixed-character flags (user decision pending).

### PASS -n2 — ✅ CLEAN (count 2 of 3)
- Static re-run by coordinator: harness 426/0/24 GO, G10 GO, asar-r41 203/0, admin-settings 24/0.
- **8 of 9 workers DONE, all GO/CLEAN:** Image Prompt GO (11/11, suites identical); Update GO (13/0, mock-server 12/12); live probes P12+P13 CLEAN (all 4 runs, 0 page errors, values identical to -n1); Team GO (488/0 across 7 suites, team-parity 166/0 unpatched); Image to Video GO (11/11, M6 verified as now written, BG-remove 108/0); Upload GO (15/15, all suites unpatched green); Studio Pro GO (575/0, 20/20, project-switch unpatched 28/0+29/0); Audio GO (21/21, voice suites unpatched 152/0 + 158/0, live Electron probe 0 page errors).
- **Video checker GO (31/31 + 8/8 R41, harness 426/0/24, transition-apply-all 177/177, caption-preset 275/275, editor-grids 211/211, capcut-base-audio 43/43, CapCut draft 22/22 per build, live P2 probe 0 page errors).** Render-speed 103–104/107–108 dissected as harness/environment (stale R36 anchors ×2, bench4 flake, probeFps threshold VM variance) — not product fails.
- **Caveat:** probe scripts hardcode output to `~/workspace/r41-diag/`, so the r41 JSON/PNG files now hold -n2 results; -n1 results preserved as `*-r42-n1.*` copies in `~/workspace/r42-diag/`. Probe scripts not modified.

### PASS -n3 — ✅ CLEAN (count 3 of 3)
- Static: harness **426/0/24 GO**; G10 **GO**; asar-r41 **203/0**; admin-settings **24/0**; MD5s unchanged.
- Live probes P12+P13: **CLEAN — all 4 runs, 0 page errors** (first attempt, no retries). P12 values identical to -n1/-n2 (Crimson charMatch h 146/textLen 623, styleMatch h 206/textLen 868; sync both ways; both Next buttons work). P13 values identical (2 boxes × 3 cards, cols 583.656/583.672/583.672, gapBelowBtn 17 all 6 cards; all 3 hooks pass). n3 JSONs byte-identical to -n2; screenshots byte-identical to -n2.
- Checkers ALL GO, 0 product fails:
  - Studio Pro GO — **575/0**, 20/20 verifiable items; suites: studio-pro-caption 36/0, caption-lock 11+11/0, brand-video 104/0, editor-overlay 111/0, editor-core 112/0, editor-layout 123/0, project-switch Admin 28/0 Team 29/0, M5 vm 10/0 (61/61 Big Cycle timecodes, last end 257.6s). G10 GO.
  - Video GO — **31/31** + 8/8 R41; markers **260/260** fresh; harness 426/0/24 (VIDEO 138/0, CapCut draft 22/22 per build); transition-apply-all 177/177, caption-preset 275/275, editor-grids 211/211, cancel-recent 106/106, capcut-base-audio 43/43, timecode-merge 123/123, caption-test 14/14, project-switch Team 29/29 + Admin 28/28 unpatched; **fresh live P2 Electron probe BOTH builds (not reused from n1): 0 page errors, lanes 4, V1 39, T1 47, A1 1 + waveform, tpDur 4:17**, reopen/cache/openProject all 39/39. G10 6/6 regions. Render-speed 101/105 dissected as environment (2× stale R36 anchors; 2× VM GPU process dies during bench init — no BENCH JSON; gate unit tests pass; slow-path bail proven live in n2).
  - Image Prompt GO — 11/11; style18 40/40, style19 48/48, sentence-match 6/6 = 100%, combined-flow 142/142, timecode-merge 123/123 both builds; P12 deltas verified at exact lines (Step 3 panels outside #stylePicker A:1474/1479 T:875/880; a2pFillMatch A:5007/T:4366).
  - Audio GO — **21/21**; music-sfx 194/0, Groq-429 122/0, transcribe-guard 52/52, timecode-merge 123/123, caption 14/14 0-diff, combined-flow 142/0, edge-tts 92/0, voice-boxes 152/0, voice-preview-play 158/0 (both unpatched); live Electron probe both builds 0 page errors (48 play buttons, P13 carry-over + auto-advance, P12 panels byte-exact on style change). G10 GO.
  - Upload GO — **15/15**; stock-search 155/155, thumbnail-downloader 132/132 (live maxres 1280×720 + hq 480×360, clean no-thumb on IG/FB/TikTok), project-switch Team 29/29 Admin 28/28, upload-vm 40/40 (P13 bulkProgress guard checks, 1800 ms timer once per build); P12 `#bulkNextMakeVideo` handler verified (A:5614, T:4973); P13 `bulkProgress` block verified (A:5227-5232, T:4586-4591).
  - Update GO — **13/0**, 1 NOT TESTED (M8 real-PC test, as in prior rounds); mock-server 12/12, gap5 78/78, team-latest-version 61/61; harness UPDATE 15/0/3.
  - Image to Video GO — **11/11**; BG-remove 108/0, inline-script syntax 9/9, motion-matching functional 15/15. M8 -2 report-only (user-deferred).
  - Team GO — team-parity 166/0, team-gaps 61/0, gap5 78/0, team-latest-version 61/0, team-login 69/0, team-notify 56/0, team-showhide 52/0, team-poll 20/0, usage-username 43/0; harness 426/0/24. Flakes (not fails): team-instant/team-members vm crash on missing `window` stub, team-profile on missing `Image` stub — reproduce identically on R41 freeze.
- **Count = 3 of 3 consecutive clean passes. ✅ BUILD PHASE STARTS.**

## 4. FREEZE

- Staging snapshot `~/workspace/apex-freeze-20261126-r42/` (`cp -r`, taken BEFORE the version bump so the freeze = the verified source).
- File counts: **Admin 8,793 / Team 8,791** (R41 freeze was 8,792/8,790; +1 each = the R41-built 1.0.12 exe in dist/, expected).
- Freeze MD5s == live: Admin index.html `5db58138…`, Team `45b87782…`, main.js Admin `3a8eb7c7…`, Team `7f136f18…`.

## 5. VERSION BUMP 1.0.12 → 1.0.13

- `package.json` 1.0.12 → **1.0.13** both builds.
- Bundled `update.json` refreshed to **1.0.13** (3 changes: P12 style-match panels + Next buttons; P13 Home fix + auto-advance; correct v1.0.13 asset URLs) in both builds.
- Source of truth `~/workspace/your_files/apex-update.json` also updated to 1.0.13 (3 changes) — identical to the bundled copies.
- index.html / main.js contain ZERO occurrences of "1.0.12" — bump did not change the verified MD5s (re-checked after bump: `5db58138…` / `45b87782…`).

## 6. BUILD v1.0.13 — ✅ COMPLETE, 2026-11-29 ~06:08 PST

- **Prep (R41 lesson applied):** /tmp cleared (132 MB used → 32 MB used, 481 MB free) + `TMPDIR=~/workspace/.tmp-build` on workspace disk. `ELECTRON_BUILDER_COMPRESSION_LEVEL=1`. Workdir `~/workspace/r42-build/` (asar/{admin,team}, exe/{admin,team}, admin-build.log, team-build.log).
- **Admin build: EXIT 0** — `APEX AI MEDIA Admin 1.0.13.exe`, **134,372,999 B, MD5 `2403b34c5ccf82ad88f7eaa756bddfd2`**. Unsigned (no signing info — as r36–r41).
- **Team build: EXIT 0** (sequential, after Admin) — `APEX AI MEDIA Team 1.0.13.exe`, **134,257,178 B, MD5 `ca4faa840f361e4174d8aa6d6b697c0b`**. Unsigned.
- **No build incident this round:** makensis did NOT fail (R41's 3× failure was the /tmp-full cause, fixed by the prep above).
- **Copies:** freeze root `APEX-AI-MEDIA-Admin.exe` / `APEX-AI-MEDIA-Team.exe` + goal `APEX-AI-MEDIA-{Admin,Team}-v1.0.13.exe` — MD5s identical in all 3 locations per build. win-unpacked dirs copied to `~/workspace/r42-build/exe/{admin,team}/win-unpacked/`.
- **Post-build verification — ALL GREEN:**
  - Extracted app.asar contents: index.html MD5s == live (`5db58138…` / `45b87782…`), main.js identical; bundled update.json 1.0.13 (3 changes) + package.json 1.0.13 inside BOTH asars.
  - P12/P13 markers present in both asars: a2pCharMatch 3, a2pStyleMatch 3, a2pFillMatch 5, bulkNextMakeVideo 2, autoNextStep 3, `data-flow-next="secBulk"` 2, `S._bulkAutoOpened` 3, a2pSetAudio 4.
  - Exe-embedded app.asar == win-unpacked app.asar (extracted from the portable exes with 7zip-bin's 7za — no system 7z on the VM; py7zr rejected the file as not-7z because it is NSIS-based): Admin `a81989c999103ffc1a56c85c94d1635b`, Team `f9721e5d8384a54b2a9d598d89178bb4`.
  - asar-r42 verifier (copy of verify-asar-r41.js with V1/V2 expectations updated 1.0.12 → 1.0.13; r41 file untouched) on extracted asars: **207/0** (203 pre-build + 4 post-build V1/V2).
  - Harness re-run on built source: **426/0/24 GO**; G10 **GO** (against the r42 freeze); admin-settings **24/0**.

## 7. DRIVE (PRIVATE, sharing NOT set — links only on user's fresh yes)

- Admin **`16lW-K-Ystqinhs7jpX55mX3edqWbwQ8q`** (`APEX-AI-MEDIA-Admin-v1.0.13.exe`).
- Team **`1vWXf9hRxAfKmxOfzSToZuIBD87rr2sch`** (`APEX-AI-MEDIA-Team-v1.0.13.exe`).
- Permissions verified after upload: owner entry only on both — PRIVATE.
- Drive links shared: NO (link rule — only on user's yes).

## 8. GITHUB RELEASE v1.0.13 — ✅ LIVE

- Release **id 462399667**, https://github.com/ibrahimkhan007886-hub/APEX-AI-MEDIA/releases/tag/v1.0.13 (created 201, PAT "APEX release" — no 403).
- Both assets uploaded 201, sizes match built exes exactly (Admin 134,372,999; Team 134,257,178):
  - https://github.com/ibrahimkhan007886-hub/APEX-AI-MEDIA/releases/download/v1.0.13/APEX-AI-MEDIA-Admin-v1.0.13.exe
  - https://github.com/ibrahimkhan007886-hub/APEX-AI-MEDIA/releases/download/v1.0.13/APEX-AI-MEDIA-Team-v1.0.13.exe
- Verified: `gh-pat.py releases` lists v1.0.13 first with both assets; both asset URLs return **302**.

## 9. update.json 1.0.13 — ❌ BLOCKED (approval expired — needs fresh approval)

- Local source of truth `~/workspace/your_files/apex-update.json` = 1.0.13 (3 changes), correct v1.0.13 asset URLs. Bundled copies inside both exes = 1.0.13.
- **Attempt 1:** `github push-files` (staging `/tmp/apex-update-push/update.json`) — the tool call was dispatched but the service restarted mid-run; checked live raw file afterwards: still 1.0.12 → no effect.
- **Attempt 2 (retry):** staging + paths file had been wiped by the service restart's /tmp reset — recreated both, re-ran push-files → **`approval_expired`** (`approval_id: connector-attempt-55d3d31684d824cb4113b9d506bed09098aabd24091c74494d4b25bf9a3ee058`, `userConfirmationStatus: timed_out`, "egress approval timed out for this invocation. The action was not performed."). Verified live raw file after: still **1.0.12 (9 changes)**.
- **What this means:** the Team app's in-app updater still sees 1.0.12 as latest — Team PCs will NOT auto-update to v1.0.13 until this push lands. The GitHub release + assets are live, so the download URLs in the 1.0.13 update.json are already valid; only the repo-root update.json file still needs pushing.
- **Next step:** retry `github push-files` with the same staging (`/tmp/apex-update-push/update.json`, paths file `/tmp/apex-update-push-paths`) once a fresh approval is granted. Do NOT retry unapproved. Sync record (`~/workspace/your_files.muse-github-snapshot-sync.json`) NOT appended — it is only appended after the provider confirms success with a full commit SHA.
- **Service-restart note:** the restart also wiped /tmp (staging, paths file, py7zr lib) — anything needed later must be recreated from workspace files, which are intact.

## 10. EVIDENCE FILES

- `~/workspace/r42-diag/` — checker-*-r42-n1/n2/n3.md (8 checkers × 3 passes), probe-p12-p13-r42-n1/n2/n3.md, live-probe-p12/p13-verify-{admin,team}-r42-n1/n2/n3.json, live-probe-p2-r42-n3-{admin,team}.json, home-fixed-{admin,team}-r42-n1/n2/n3.png.
- `~/workspace/apex-agents/verify-asar-r42.js` — asar verifier with V1/V2 expectations 1.0.13 (r41 file untouched).
- `~/workspace/r42-build/` — admin-build.log, team-build.log, asar/{admin,team} (extracted), exe/{admin,team}/win-unpacked.
- `~/workspace/apex-freeze-20261126-r42/` — staging snapshot (admin/, team/, APEX-AI-MEDIA-{Admin,Team}.exe).
- `~/workspace/goals/audio-to-image-prompts-tool/files/APEX-AI-MEDIA-{Admin,Team}-v1.0.13.exe` — built exes.
- `~/workspace/your_files/apex-update.json` — update.json 1.0.13 source of truth (push pending).

## 11. STANDING ITEMS CARRIED (not fails, not in scope)

- Render-99% fix: pending user's answers (how long at 99%, Fast or normal render, video length, ffmpeg CPU). Do NOT build unprompted.
- M8 -2 motion gap: user-deferred, report-only.
- M9 preset fixed-character flags (6 presets): user decision pending since 2026-11-28; do NOT edit presets.
- Team T12 "Restart & Update" popup: stale checklist text vs recorded T16/GAP 5 decision (no restart prompt by design) — checklist rewrite needed, not a product fix.
- Render-speed live-bench flakes on this GPU-less VM: environment, not product (dissected each pass).
- Team team-instant/team-members/team-profile vm crashes: pre-existing harness stub gaps, reproduce on R41 freeze.
- Manual PC tests still open (user's Windows machine): P12/P13 on real PC, voice playback, real Groq 429, M8 real-PC test.

## 12. P14 — EDITOR AUDIO MISSING (user-tested v1.0.13, reported 2026-11-29 ~09:47 PST)

- Complaint: "jb pehle step audio uplode krte hai transcribe dalte hai fir image prompt banate hai fir image uplode krte hai or make video pr jate hai to video eddtior me audio gayab kasie ho rha hai" — editor me audio gayab.
- **Root cause (live probe `~/workspace/r42-diag/probe-p14-audio.js`, Admin + Team, pageErrors []):** `a2pSetAudio()` sets ONLY `A2P.audioFile` — `S.audioFile`/`S.audioURL` kabhi set nahi hota; `a2pGenerate` windows/prompts/allWords S me copy karta hai, audio nahi. Editor ki A1 voiceover lane sirf tab render hoti hai jab `S.audioURL` set ho (line 6093, else "No voiceover audio"). Flow A (Step 1 upload pehle): S.audioFile/S.audioURL SET, editor a1WaveCanvas=true, a1Clips=1, mainAudioSrc=SET — kaam karta hai. Flow B (A2P card se upload — Home card P7 se FIRST hai): S.audioFile=null, S.audioURL=NULL, editor a1WaveCanvas=false, a1Clips=0, mainAudioSrc=EMPTY — audio gayab, user ki shikayat exact match.
- **Fix (source, both builds):** `a2pSetAudio` me mirror — S.audioFile/S.audioURL/mainAudio src/S.audioDur (+ Step 1 chip) — WITHOUT setAudio (setAudio alag file aane par prompts ke baad resetWorkingState() kar deta, isiliye purana comment "never setAudio" tha). Same File object (Step 1 se aaya) → skip, duplicate blob URL nahi. `revokeUrlSafe` se purana URL guarded revoke.
- **Verified (probe re-run, both builds):** Flow B ab S.audioURL SET, a1WaveCanvas=true, a1Clips=1, mainAudioSrc=SET har stage par; Flow A unchanged; pageErrors []; syntax check-inline OK; harness **426/0/24 GO** (no regression). Source MD5s: Admin `05d5f318777058f7cd9a2e86316cf054`, Team `11914e0a1bd6881958d335e14a69e217`.
- **Status: fix SOURCE me hai, v1.0.14 build decision PENDING** (user se poochna — P12/P13 pattern). Probe JSONs: `live-probe-p14-audio-{admin,team}.json` (pre-fix run overwritten by post-fix run — pre-fix values is section me darj hain).

## 13. P15 — EDITOR AUDIO STILL MISSING ON USER'S PC (screenshot, v1.0.13, reported 2026-11-29 ~10:04 PST)

- User: Big Cycle project (39 scenes, 4:17, "Playing preview…" but no sound) — "jb pehle step se yaha tk pahcuha hu hames audio aata hai na to is baar ye bug kyu" + "ek problem solved krte hai dusri problem kr dete hai, ek ek parts ko cheak nhi karte hai kya" + "ye problem cheak kro kis wajh se aayi or aapne kyu nhi cheak kiya reason batey".
- **P15 probe (`~/workspace/r42-diag/probe-p15-real-audio.js`, REAL 12s MP3 tone + REAL PNGs, Admin, pageErrors []): fresh Flow A FULLY WORKS in current source** — afterUpload S.audioDur 12.04, mainAudio readyState 4, duration 12.04, error null, vol 1, muted false; afterGenerate audio intact; editor a1WaveCanvas=true, a1Clips=1, a1Mute=false, voiceVol=1; REAL #tpPlay click → "Playing preview…", ED.playing=true, mainAudio currentTime 0.95→2.46 in 1.5s (audioAdvanced=true — actually playing); reopen-in-session (closeEditor→openProject) keeps audio (S.audioURL SET, a1Clips 1).
- **Code facts:** lane order T1 top / V1 middle / A1 bottom (R40-LAY3); A1 lane ONLY built `if(S.audioURL)` (line 6141) — no audio = no A1 lane + no note, matches his screenshot (T1+V1 only, no A1). S.audioURL writers (full inventory): setAudio, a2pSetAudio-mirror (P14), resetWorkingState→null, spSetAudio, spReplaceVoice. placeImageFile + drawWaveform touch NO audio (drawWaveform only fetch+decode). State in-memory only (line 1954) — cross-restart reopen impossible; in-session openProject preserves S.audioFile. Step 2 transcribe + Step 3 prompts read S.audioFile/windows only.
- **Conclusion:** proven broken path in v1.0.13 = Flow B (A2P-card-first, P14) — fix in source. Fresh Flow A verified working with real file + real Play. Remaining candidates on his PC: Flow B (most likely — A2P card is FIRST on Home) OR A1 muted / PC output. Workaround for v1.0.13 (code-verified): Step 1 me SAME audio dobara upload karo (identical name+size → setAudio guard no reset) → editor kholo → A1 aa jayega. One question asked to pin the flow: audio kahan se upload kiya tha — Step 1 ya A2P card? **ANSWERED 2026-11-29 10:14 PST: user tapped "Audio to Image Prompts card se" — Flow B CONFIRMED, P14 root cause is THE cause.** v1.0.14 build decision still pending his tap.
- **WHY THE CHECKS MISSED IT (honest, told to user):** P12 probe checked panels + Next buttons, not audio. P13 probe checked auto-advance + editor OPENS, not A1/audio. P14 probe used a FAKE file + stubbed transcribe and checked STATE only, never pressed Play. Harness (426) is static code checks, never the real user journey. The A2P-first entry (Home's FIRST card) was never tested until he reported it. Lesson recorded: journey test = real file + real Play + every entry point (P15 probe is now that test).

## 14. P16 — OVERLAY DEFAULT CIRCLE (user-tested v1.0.13, screenshot, reported 2026-11-29 ~10:18 PST)

- Complaint: "jb overlay addd krte hai to ye direct cirucle me cut huaa kyu aata hai isko pura aana chhaiye fir hm khud mannuly jasie chahe vaise us overylay ko cut ya comlete ya frame jasei chae vasie kr skte hai asa banaye" — reaction video overlay add karte hi circle me cut hua aata hai; pura/full aana chahiye, phir manual Circle/Box/Frame.
- **Root cause (live probe `~/workspace/r42-diag/probe-p16-overlay.js`, Admin, pageErrors []):** reaction video ka default shape 3 jagah 'circle' force tha — (1) `addExtraMediaFiles` creation line 7504 `shape:isReaction?'circle':'box'`; (2) + Add one-click place line 8355 `if(kind==='video'){role='reaction';shape='circle';}`; (3) Overlay choice click line 8360 same force. Probe before fix: creation shape='circle', Overlay choice ke baad bhi 'circle', preview border-radius 50%; +Add par 'box' se janma item bhi 'circle' ban gaya. Manual picker Circle → 'circle'/50% aur Box → 'box'/6px — manual choice pehle se kaam karta tha, sirf default galat tha. Preview circle = `border-radius:50%` (7441); export circle = canvas arc clip (8970); CapCut draft shape field se follow karta hai (8802/8834) — ek default badlo to teeno jagah sahi.
- **Fix (source, both builds, 3 spots each):** default 'box' (full) — creation `shape:'box'`; +Add aur Overlay choice se `shape='circle'` force hataya (role='reaction' rehta hai). Shape picker (Circle/Box/Frame/1:1 Square, line 8359, toast "Reaction shape: X — preview, export and CapCut note follow it") untouched.
- **Verified (probe re-run, Admin + Team identical):** creation/choice/Add sab 'box', preview border-radius 6px (full); manual Circle abhi bhi 'circle' + 50% deta hai, manual Box wapas 'box' + 6px. pageErrors []; syntax check-inline OK (9 OK); harness **426/0/24 GO**. Source MD5s after P14+P16: check via md5sum when building.
- **Status: fix SOURCE me hai, v1.0.14 build ON HOLD** (user's "Ruko, aur kamiyan bhejta hun" 10:16 PST — build only on his later go-ahead). Probe JSONs: `live-probe-p16-overlay-{admin,team}.json` (post-fix values; pre-fix values is section me darj hain).

## 15. PRESET #20 — INK STICKMAN CARTOON (user-approved, added to source 2026-11-29 ~10:44 PST)

- User order: @inkexplainer96 ka image pattern copy karna hai (style image) → 3 samples → "yes kr dijiye" + "sabhi pr chla jayega ye ya nhi iske sabhi topic pr" (will it work on ALL topics?).
- **Pattern (4 thumbnails analyzed, style only, never reused):** flat 2D cartoon, thick black outlines, white round-headed stickman (messy brown hair, fur/leopard clothing, thin black stick limbs), bright saturated colors, one big scene, hero large + small figures in background, cutaway scenes (cave/mammoth), thumbnail text HUGE yellow/white ALL-CAPS black outline (video images me text nahi).
- **Answer to his topic question (locked in the lock file):** haan, sabhi topics par chalega — style topic se bandha nahi hai; clothing/props follow the sentence (fur/leopard ancient scenes, modern clothes modern topics).
- **Lock file:** `~/workspace/your_files/ink-stickman-cartoon-style-match.txt` (Style Match + Negative verbatim, template `#M-SS [scene] [sentence] [Style Match] + [Negative Prompt]`, Rules incl. sentence-wise 1=1, NO fixed character, NO text ever triple lock, palette mandatory, distinct from STYLE #12 white-stickman-on-BLACK — this one FULL COLOR scenes with environments, 6-point checklist). Master Prompt file written separately by parent (`~/workspace/your_files/Master_Prompt_Ink_Stickman_Cartoon.txt`, same text verbatim — no drift).
- **Source changes (both builds):** STYLES entry `inkstickman` after `crimsonrenaissance` (key/img/name/desc/char/style/scene/neg/file per brief, `\u2014` em-dashes); asset `assets/ink-stickman/ink-stickman-1.jpg` (sample-1 webp → JPG q2, 1920×1280, MD5 `dd7622de15d248182f0df24f6141dd74`, identical both builds) + `"assets/ink-stickman/**"` in both package.json build.files (R38 packaging-bug lesson); all "19 styles" → "20 styles" (5 refs/build: a2pHomeCard text+chip, Step 3 heading, Step 3 h2, style-select comment; + "20 locked styles" Admin comment). Zero "19 styles/19 Styles/19 locked" remain. Source MD5s: Admin `c74163a3108bc7e9474dba0411e02c86`, Team `126fa9e2a6198bea374a3a6a6b1a6002`.
- **Verified:** check-inline.py all scripts OK (Admin 5 blocks, Team 4 blocks); live probe `~/workspace/r42-diag/probe-p20-inkstickman.js` **PASS both builds** — STYLES count 20, entry fields correct, grid card + A2P option present, ref image direct-loads 1920×1280, buildPrompts(true) on 6 mixed-topic sentences (2 ancient + 2 finance + 2 health) → 6/6 prompts, EVERY sentence verbatim, "Flat 2D cartoon illustration" + "No text ever" in all 6, all labels present, 0 page errors. Probe JSONs: `live-probe-p20-inkstickman-{admin,team}.json`. Probe-note: card `<img loading="lazy">` inside hidden #stylePicker reads complete=false until opened — same for crimson/oil, NOT a defect (proven by direct Image() load + imgcheck probe `probe-p20-imgcheck.js`). One probe bug found + fixed during verification: `new Promise(...)()` typo (TypeError in renderer, silent hang) — corrected to `new Promise(...)`, re-run PASS 7.7s/6.1s.
- **Harness: 426 PASS / 0 FAIL / 24 SKIP — GO** (`node ~/workspace/apex-agents/run-all.js --both`, no regression).
- **Status: SOURCE me added, v1.0.14 build ke liye READY — build/release is scope se bahar (Round 43 coordinator builds on user's FINAL order "THODA JALDI BANA DENA"). NO build, NO release, NO Drive link attempted by this task.**
