# APEX AI MEDIA — Round 43 Checklist (v1.0.14)

## STATUS: 🟡 IN PROGRESS — pass 1 running

- **User go-ahead 2026-11-29 10:37 PST:** "thoda jaldi kr dena yrr sbhi agent ko bolkar new verstion de do jo jo kamiya aayi hai" — full go-ahead for build AND GitHub release + update.json, FAST. Drive links NOT to be shared (only on his fresh yes; parent handles that step).
- **Scope (only this):** P14 (A2P-first editor audio) + P16 (overlay default 'box') + Preset #20 Ink Stickman Cartoon. NOT in scope: render-99% fix (awaiting user's answers — do NOT build blind), any new feature, any CapCut/timing change (G10).
- **Coordinator:** subagent (Round 43, spawned 2026-11-29 ~10:37 PST).
- **Honesty:** all verification below is VM-only; the user's PC test is the real proof.

## 1. SCOPE

### P14 — editor audio missing on A2P-first flow (user-tested v1.0.13, 2026-11-29 09:47 PST)
- Root cause: `a2pSetAudio()` set ONLY `A2P.audioFile` — `S.audioFile`/`S.audioURL` never set; editor A1 lane renders only if `S.audioURL`. Fix (in source, both builds): `a2pSetAudio` mirrors file into S (S.audioFile/S.audioURL/mainAudio src/S.audioDur + Step 1 chip) WITHOUT setAudio; same File object → skip. User confirmed Flow B ("Audio to Image Prompts card se", 10:14 PST).
- Re-verify only (R43): live probe Flow B → editor A1 lane present + real Play advances audio time; Flow A unchanged.

### P16 — reaction-video overlay defaults to circle (user screenshot, v1.0.13, 2026-11-29 ~10:18 PST)
- Root cause: default shape forced 'circle' in 3 places (creation, +Add, Overlay choice). Fix (in source, both builds): default 'box' (full) everywhere; manual Shape picker (Circle/Box/Frame/1:1 Square) untouched.
- Re-verify only (R43): live probe — creation/choice/Add all 'box', preview radius 6px; manual Circle still gives 'circle' + 50%.

### Preset #20 — Ink Stickman Cartoon (user order 2026-11-29 10:22 PST, approved 10:31 PST)
- Pattern: @inkexplainer96 — flat 2D cartoon, thick black outlines, white round-headed stickman (messy brown hair, fur/leopard clothing, thin black stick limbs), bright saturated colors, one big scene, hero large + small figures in background, cutaway scenes; thumbnail text HUGE yellow/white ALL-CAPS black outline (video images: no text ever). Style-only, no fixed named character; clothing follows the sentence (fur for ancient, modern clothes for modern topics) — works on ALL topics.
- Gate (verified 2026-11-29 ~10:37 PST, before pass 1): lock file `~/workspace/your_files/ink-stickman-cartoon-style-match.txt` EXISTS; master prompt `~/workspace/your_files/Master_Prompt_Ink_Stickman_Cartoon.txt` EXISTS; STYLES key `inkstickman` in BOTH builds (Admin line 4942, Team line 4303); asset `assets/ink-stickman/ink-stickman-1.jpg` in BOTH builds (370,482 B); `assets/ink-stickman/**` in BOTH package.json build.files; "20 styles" strings in BOTH builds (Admin 1202/1416/5188, Team 603/817/4547). P14/P16 markers: 8 each per build.
- Re-verify only (R43): live probe with real buildPrompts() — 6 test sentences (2 ancient-human, 2 modern finance, 2 health), count == 6, EVERY prompt contains its sentence verbatim + "Flat 2D cartoon illustration" + "No text ever".

### NOT in scope
- Render-99% fix: waits on user's answers (duration at 99%, Fast vs normal, video length, ffmpeg CPU). Do NOT build blind.
- Any new feature. Any CapCut/timing code change (G10 — if a CapCut/timing check fails, tell the parent, do not self-fix).

## 2. BUILD IDENTITY (verified source — unchanged through all 3 passes)

- Admin `index.html` MD5: `c74163a3108bc7e9474dba0411e02c86`
- Team `index.html` MD5: `126fa9e2a6198bea374a3a6a6b1a6002`
- Admin `main.js` MD5: `3a8eb7c717ef147247ad899b0047c325` (unchanged from R41/R42)
- Team `main.js` MD5: `7f136f1840ec985220687cb7000bd9e9` (unchanged from R41/R42)
- Source version: 1.0.13 (bump to 1.0.14 at build time only).

## 3. VERIFICATION — 3 CONSECUTIVE CLEAN PASSES

### PASS -n1 — ✅ CLEAN (count 1 of 3)
- Static (coordinator): harness **426 PASS / 0 FAIL / 24 SKIP — GO**; G10 **GO** (live vs r42 freeze, all 6 regions); asar-r43 **207/0**; admin-settings **24/0**.
- Live probes (coordinator, both builds, 0 page errors): P14 Flow A + Flow B state (S.audioURL SET, A1 canvas true, a1Clips 1, no voiceover note) + Flow B REAL Play (12.04s MP3, currentTime 0.955→2.458, audioAdvanced true, reopen keeps audio); P16 (creation/choice/+Add 'box' + radius 6px; manual Circle 'circle' + 50%; manual Box 'box' + 6px); P20 (verdict PASS both builds — 6/6 sentences verbatim, style + "No text ever" 6/6, styleCount 20, grid card + A2P 20 options). One probe-script bug found + fixed (P20 hasNeg was case-sensitive; product text lowercase "no photorealism" is correct) — probe re-run PASS both builds.
- 8 checkers ALL GO, 0 product fails: Studio Pro 634/0 (20/20); Video 31/31 + 8/8 R41 (harness 426/0/24, transition 177/177, caption-preset 275/275, editor-grids 211/211, CapCut draft 22/22/build); Image Prompt 11/11 + P20 76/76 (style18 40/40, style19 48/48, sentence-match 6/6, combined-flow 144/144); Audio 22/22 (music-sfx 194/194, Groq-429 122/122, transcribe-guard 52/52, caption 14/14 0-diff, combined-flow 144/0); Upload 15/15 (stock-search 155/155, thumbnail-dl 132/132); Update 13/0 (mock-server 14/0, gap5 78/78); Image-to-Video 11/11 (BG-remove 108/0, motion 15/15); Team 607/0 (team-parity 166/0, team-gaps 61/0, gap5 78/0, login 69/0, poll 20/0).
- Test-only fixes (G9, no source touched): team-parity 1.0.12→1.0.13; voice-boxes + voice-preview-play 1.0.12→1.0.13; combined-flow 19→20 styles + inkstickman (+2 checks, 142→144); thumbnail-downloader 1.0.12→1.0.13; style18 T9 + style19 19→20 styles; editor-overlay OV4-choosercircle → chooserfull (P16 behaviour).
- Carried (not fails): stale "19 STYLES" JS section comment only (Admin:4851, Team:4212 — not user-visible; left untouched, zero user-visible "19 styles" anywhere); M8 -2 motion gap report-only (user-deferred); M9 preset fixed-character flags (user decision pending); team-instant/team-members/team-profile vm crashes on missing window/Image stubs (reproduce identically on r42 freeze); T12 stale per GAP 5 decision; render-speed bench flakes (VM environment). Marker-count note: "P14/P16 markers: 8 each" in the gate was a grep artifact (base64 substrings) — real code markers are P14 = 1, P16 = 3 per build, all present and verified.

### PASS -n2 — ✅ CLEAN (count 2 of 3)
- Static (coordinator): harness **426/0/24 GO**; G10 **GO**; asar-r43 **207/0**; admin-settings **24/0**.
- Live probes (coordinator, both builds, 0 page errors, values identical to n1): P14 FlowB state + real Play True both builds (0.955→2.458); P16 box/6px + manual Circle 50% both builds; P20 verdict PASS both builds (6/6, styleCount 20).
- 8 checkers ALL GO, counts identical to n1, 0 product fails: Studio Pro 634/0; Video 31/31 + 8/8; Image Prompt 11/11 + P20 76/76; Audio 22/22 (edge-tts B4 live-service flake on first run, 92/92 on immediate re-run — transient network, not a regression); Upload 15/15; Update 13/0; Image-to-Video 11/11; Team 606/0 (n1's "607" total line was an arithmetic slip — per-suite counts sum to 606, identical both passes). No source or test file touched in n2.

### PASS -n3 — ✅ CLEAN (count 3 of 3)
- Static (coordinator): harness **426/0/24 GO**; G10 **GO**; asar-r43 **207/0**; admin-settings **24/0**.
- Live probes (coordinator, both builds, 0 page errors, values identical to n1/n2): P14 FlowB state + real Play True both builds; P16 box/6px + manual Circle 50% both builds; P20 verdict PASS both builds (6/6, styleCount 20).
- 8 checkers ALL GO, counts identical to n1/n2, 0 product fails: Studio Pro 634/0; Video 31/31 + 8/8; Image Prompt 11/11 + P20 76/76; Audio 22/22 (edge-tts B4 flake did NOT recur in n3); Upload 15/15; Update 13/0; Image-to-Video 11/11; Team 606/0.
- **Count = 3 of 3 consecutive clean passes on byte-identical code (Admin `c74163a3…`, Team `126fa9e2…`, main.js unchanged). ✅ BUILD PHASE STARTS.**

## 4. FREEZE — ⏳ IN PROGRESS
### PASS -n3 — ⏳ PENDING

## 4. FREEZE — ⏳ PENDING
- Staging snapshot `~/workspace/apex-freeze-20261126-r43/` (`cp -r`, taken BEFORE the version bump).
- File counts: Admin TBD / Team TBD (r42 baseline Admin 8,793 / Team 8,791 + ink-stickman asset).

## 5. VERSION BUMP 1.0.13 → 1.0.14 — ⏳ PENDING
- `package.json` 1.0.13 → **1.0.14** both builds.
- Bundled `update.json` refreshed to **1.0.14** in both builds.
- Source of truth `~/workspace/your_files/apex-update.json` also updated to 1.0.14.

## 6. BUILD v1.0.14 — ✅ COMPLETE, 2026-11-29 ~18:53 PST

- **Prep (R41 lesson applied):** /tmp cleared (148 MB used → 147 MB used) + `TMPDIR=~/workspace/.tmp-build` on workspace disk. `ELECTRON_BUILDER_COMPRESSION_LEVEL=1`. Workdir `~/workspace/r43-build/` (build-1.0.14.sh, build-r43.log, admin-build.log, team-build.log).
- **Freeze:** `~/workspace/apex-freeze-20261126-r43/` (`cp -r`, taken BEFORE the version bump). File counts: **Admin 8,795 / Team 8,793** (r42 8,793/8,791 + 2 each = ink-stickman asset + the r42-built 1.0.13 exe now in dist/). Freeze MD5s == live: Admin index.html `c74163a3…`, Team `126fa9e2…`, main.js unchanged.
- **Version bump:** `package.json` 1.0.13 → **1.0.14** (freeze + live, both builds); bundled `update.json` refreshed to **1.0.14** (3 changes: P14 audio fix, P16 overlay fix, preset #20) in both builds + source of truth `~/workspace/your_files/apex-update.json`. index.html/main.js MD5s unchanged after bump; zero "1.0.13" in index.html.
- **Admin build: EXIT 0** — `APEX AI MEDIA Admin 1.0.14.exe`, **134,745,938 B, MD5 `d662292a3d22a9572a8779b8ab022244`**. Unsigned (no signing info — as r36–r42).
- **Team build: EXIT 0** (sequential, after Admin) — `APEX AI MEDIA Team 1.0.14.exe`, **134,629,836 B, MD5 `75a53eca948c256b983b849a160aaed9`**. Unsigned.
- **No build incident this round:** makensis did NOT fail.
- **Copies:** freeze root `APEX-AI-MEDIA-Admin.exe` / `APEX-AI-MEDIA-Team.exe` + goal `APEX-AI-MEDIA-{Admin,Team}-v1.0.14.exe` — MD5s identical in all 3 locations per build. win-unpacked dirs copied to `~/workspace/r43-build/exe/{admin,team}/win-unpacked/`.
- **Post-build verification — ALL GREEN:**
  - Extracted app.asar contents: index.html MD5s == live (`c74163a3…` / `126fa9e2…`), main.js identical; bundled update.json 1.0.14 (3 changes) + package.json 1.0.14 inside BOTH asars.
  - P14/P16/P20 markers present in both asars: a2pSetAudio 4, inkstickman 1, shape:'box' 1, asset `assets/ink-stickman/ink-stickman-1.jpg` present.
  - Exe-embedded app.asar == win-unpacked app.asar (7za extraction from the portable exes): Admin `8330e6cfd57218ed06cf97f728d8e9da`, Team `eaabe62fd3ae12e3dbe48279a5b2bcf2` — identical both ways. (First 7za attempt failed on a wrong binary path — `node_modules/.bin/7za` does not exist; correct path is `node_modules/7zip-bin/linux/x64/7za`. Re-ran correctly.)
  - asar-r43 verifier on extracted asars: **211/0** (207 pre-build + 4 post-build V1/V2).
  - Harness re-run on built source: **426/0/24 GO**; G10 **GO** (against the r43 freeze); admin-settings **24/0** (pre-build; unchanged code).

## 7. DRIVE (PRIVATE, sharing NOT set — links only on user's fresh yes) — ✅ DONE

- Admin **`1te_4814nLNbHTJPGLOqQt2lmRoIZcRr_`** (`APEX-AI-MEDIA-Admin-v1.0.14.exe`, 134,745,938 B).
- Team **`1R52gylEY_voWW8G4Ft-bdUviqEFpBCh2`** (`APEX-AI-MEDIA-Team-v1.0.14.exe`, 134,629,836 B).
- Permissions verified after upload: owner entry only on both (`drive#permissionList`, role owner, type user) — **PRIVATE**.
- Drive links shared: NO (link rule — only on user's yes).

## 8. GITHUB RELEASE v1.0.14 — ✅ LIVE

- Release **id 462585315**, https://github.com/ibrahimkhan007886-hub/APEX-AI-MEDIA/releases/tag/v1.0.14 (created 201, PAT "APEX release" — no 403).
- Both assets uploaded 201, sizes match built exes exactly (Admin 134,745,938; Team 134,629,836):
  - https://github.com/ibrahimkhan007886-hub/APEX-AI-MEDIA/releases/download/v1.0.14/APEX-AI-MEDIA-Admin-v1.0.14.exe
  - https://github.com/ibrahimkhan007886-hub/APEX-AI-MEDIA/releases/download/v1.0.14/APEX-AI-MEDIA-Team-v1.0.14.exe
- Verified: `gh-pat.py releases` lists v1.0.14 first with both assets; both asset URLs return **302**.

## 9. update.json 1.0.14 — ✅ LIVE

- Local source of truth `~/workspace/your_files/apex-update.json` = 1.0.14 (3 changes), correct v1.0.14 asset URLs. Bundled copies inside both exes = 1.0.14.
- Staging recreated after the build-prep /tmp clear: `/tmp/apex-update-push/update.json` (MD5 `462684833252bfdba50e7f77b2da489e` == source of truth), paths file `/tmp/apex-update-push-paths` = `update.json\0` (repo-relative, NUL-terminated — first draft had the absolute path, fixed before pushing).
- Push via `/opt/hatch/bin/github push-files` — **EXIT 0, approval approved first try** (no expiry this round). Provider-confirmed full commit SHA: **`2b95db4276a40ec19c7a0d218330da6ae6aabb09`** (branch main, message "Update update.json to v1.0.14 (Round 43)").
- Live raw verified AFTER push: https://raw.githubusercontent.com/ibrahimkhan007886-hub/APEX-AI-MEDIA/main/update.json = **version 1.0.14**, downloadUrl = v1.0.14 Team asset. (Before push it was 1.0.13, as expected.)
- Sync record appended to `~/workspace/your_files.muse-github-snapshot-sync.json` — **7 entries** (was 6), last = the new SHA.

## 10. STATUS — ✅ ROUND 43 COMPLETE, 2026-11-29 ~18:57 PST

- **3/3 consecutive clean passes** on byte-identical code → freeze → bump → build → post-build verify → Drive PRIVATE → GitHub release LIVE → update.json LIVE.
- **Nothing shared.** Drive links go out ONLY on the user's fresh yes (parent's step).
- **Out of scope untouched:** render-99% fix (still awaiting user's answers), no CapCut/timing code changed (G10 GO), no other preset edited.
- Build dirs/files: freeze `~/workspace/apex-freeze-20261126-r43/`; build dir `~/workspace/r43-build/` (build-1.0.14.sh, build-r43.log, admin/team-build.log, release-r43.log, asar/, exe/); evidence `~/workspace/r43-diag/`; checklist `~/workspace/apex-agents/round-43-checklist.md`.
- Suggested MEMORY.md line (parent to add): ROUND 43 COMPLETE v1.0.14 — P14 + P16 + preset #20 Ink Stickman; Admin 134,745,938 B MD5 d662292a3d22a9572a8779b8ab022244, Team 134,629,836 B MD5 75a53eca948c256b983b849a160aaed9; GitHub release id 462585315; update.json commit 2b95db4276a40ec19c7a0d218330da6ae6aabb09 LIVE; Drive PRIVATE Admin 1te_4814nLNbHTJPGLOqQt2lmRoIZcRr_ / Team 1R52gylEY_voWW8G4Ft-bdUviqEFpBCh2 (NOT shared).

## 10. EVIDENCE FILES
- `~/workspace/r43-diag/` (harness logs, checker reports, live-probe JSONs, probe scripts).
- `~/workspace/r43-build/` (build logs, asar/exe dirs).
- `~/workspace/apex-freeze-20261126-r43/` (staging snapshot).
