# ROUND 29 CHECKLIST — merge + transcribe guard + render fix (built 2026-11-27 ~11:16 PST)

## Status
- **BUILD COMPLETE, SHARE PENDING.** Build + verify + Drive upload done. **NO share, NO links** — user: "abhi link mt dena" (2026-11-27 08:53 PST); share/link sirf uske alag se kehne par.
- **SUPERSEDED BY ROUND 30 (2026-11-27 ~12:04 PST):** user ne "new latest dena ab" (11:51 PST) kaha — Round 29 ka alag share SKIP kiya; Round 30 me Round 29 ka sab kuch + project-switch fix hai, aur Round 30 ke links diye gaye. Round 29 ke exes Drive par uploaded (NOT shared) rehte hain, backup ke taur par.
- User go-ahead for build: "Round 29 build kar do" (2026-11-27 11:08 PST).

## Build
- Freeze: `~/workspace/apex-freeze-20261126-r29/` — Admin 8770 files / 8577 node_modules, Team 8770 / 8577 (verified; key files md5-identical to live source).
- Build: Admin → Team sequentially, `ELECTRON_BUILDER_COMPRESSION_LEVEL=1`, both exit 0, unsigned (SmartScreen "Run anyway" first install). Admin 34.7s, Team 35.6s.
- Root exes: `~/workspace/goals/audio-to-image-prompts-tool/files/APEX-AI-MEDIA-{Admin,Team}.exe`
  - Admin: 115,131,101 bytes (~115.1 MB), MD5 `345908322e1cf248bc1e7dd76f2e1f43` (dist == root == build-dir copy, verified)
  - Team: 115,122,258 bytes (~115.1 MB), MD5 `9950df825afb1ecfb5d01d44582b646d` (dist == root == build-dir copy, verified)

## Contents (3 patches, all in live source Admin+Team identical)
1. **Short-window merge (2026-11-27 ~09:15 PST, user order 08:53 PST — supersedes 01:12 cancellation):**
   Consecutive complete sentences merge into ONE window — MIN 5s, MAX 10s; single sentence >10s stays whole (extend allowed); sentence NEVER splits; merge na ho sake to short window flagged, never silently dropped. Merged window's Step 3 prompt = ALL its sentences (combined prompt). Echo dedup (#9-00 "propósito." folds into #8-57). Unique timecode via `-2`/`-3` suffix on printed tc only (`tc()`/matching unchanged). Breath-hold example 8→3 windows (8.4s, 5.4s, 5.4s). Focused test `timecode-merge/test.js` **61/61**, CapCut draft test **10/10 × 2 builds**.
2. **Transcribe guard (2026-11-27 ~10:46 PST, user permission 10:11 PST "ha permistion to hai"):**
   Defensive guard — DETECT (3-way cross-check segments vs words vs top-level text + accent-truncation scan, 350-word Spanish dict) + RETRY (suspect chunk once same settings, then text-only verbose_json) + WARN (never silent — `S.winReport.transcriptSuspect` + status warning with timecodes). Garbled text never auto-corrected (T24 passthrough lock). Focused test `transcribe-guard/test.js` **52/52**. Demo `transcribe-guard/demo.js` (real guard code + real #1-19/#4-24 sentences, 3/3 cases).
3. **Render speed fix (2026-11-27 ~10:33 PST, user order 10:12 PST "pehle is problem ko solved kro"):**
   Root cause 1 — Fast Render canvas GPU-backed tha, har frame GPU→CPU readback (default canvas 10.5 fps; fix: `willReadFrequently:true` CPU canvas → 61–79 fps VM). Root cause 2 — codec bug: hardcoded `avc1.42001f` (H.264 Baseline L3.1, max 720p) 1080p par unsupported → silent realtime fallback; fix: `fastRenderCodec(h)` (720p avc1.42001f, 1080p avc1.640028, 1440p avc1.640032) + hardware probe (GPU → GPU mode, else software + toast "Update GPU drivers"). R3: render-mux ffmpeg HW probe (NVENC/QSV/AMF 1-frame test) + libx264 retry fallback. Focused test `render-speed/test.js` **59/59**.
- Plus: Mr Team Agent harness markers (TEAM M1–M9) + synced AGENT.md files + round checklists 26/28/29 (docs/harness only — app source untouched by audit fixes).

## Verification — GO
- Harness v2 `run-all.js --both` (live source): **252 PASS, 0 FAIL, 10 SKIP — GO**.
  SKIP breakdown: UPD-M4 Admin (by design, pre-existing) ×1; TEAM-M1/M2/M5 on Team build (Admin-only UI) ×3; TEAM-M7/M8/M9 pending gaps ×2 builds = 6 (GAP 2 heartbeat, GAP 3 auto-flow changelog, GAP 4 blink box — not built yet, user approval pending).
- Per-agent: AUDIO 60, VIDEO 100, STUDIO-PRO 26, IMAGE-PROMPT 10, UPLOAD 18, UPDATE 9, IMAGE-TO-VIDEO 20, TEAM 9 PASS + 9 SKIP.
- Asar verify `~/workspace/apex-agents/edge-tts/verify-asar-r29.js` (extracted asars /tmp/asar-r29/): **74 PASS, 0 FAIL** — Edge E1–E14, Studio Pro S1–S4, panels P1–P3, CapCut C1–C3, Groq G1, merge M1–M3, guard T1–T3, render R1–R3, cross-build X1–X6 (buildWindows + guardTranscribe brace-matched identical; X4/X5 first failed on a bad region slice in the script — fixed to brace matching, then PASS; the packaged code itself was identical throughout).
- Focused tests: panels **88/88**, Studio Pro flow **36/36**, Edge TTS **92/92** (real synthesis in r29 run: Asad 16,272 B / 2.712s), merge **61/61** + draft **10/10**, guard **52/52**, render-speed **59/59** (live Electron combined loop 240/240 chunks, no encoder error).

## Drive (UPLOADED, NOT SHARED — share pending user's yes)
- Admin: file `16Nw1_AuZ_a9Tva_h7ux-zMBGxiSvYDBO` — uploaded, NOT shared. Permissions verified: owner only, no anyoneWithLink.
- Team: file `1MR3RZgvquTrw_uU_Ewre-rReXBFv-_lH` — uploaded, NOT shared. Permissions verified: owner only, no anyoneWithLink.
- Share attempt bilkul nahi kiya (user: "abhi link mt dena"). Share/link sirf uske alag se kehne par.

## Honest gaps
- No Windows live test — headless proof only. Real proof = user's PC test after build: same 30-min project Fast Render toast seconds (before ~40 min) + toast `encoder: GPU|software`; re-transcribe a project → merged 5–10s windows + unique `-2` timecodes; transcribe a Spanish audio → suspect chunks retry/warn, never silent.
- Existing projects must re-transcribe for the merge to apply; after re-transcribe some old timecode-named images (2nd-sentence ones) become unplaced — named in report, never silently dropped.
- `-2` suffix depends on the external generator keeping it in the filename; if stripped, collisions could return (reported, not silent).
- Live Groq A/B test not done (no key on VM) — whether word timestamps trigger truncation is still open; guard works regardless (it acts on the response).
- VM has no GPU — GPU encoder path verified code + args + software-fallback only.
- "bazo"→"vaso" (Whisper recognition error) is NOT fixed by code — remedy is script-restore.
- Studio Pro caption path (`collectOne`) shares the same Groq risk — guard helpers not wired there yet (follow-up, Studio Pro agent's area, G11).
- GitHub v1.0.2 release still pending (user action) — Team auto-update offers nothing until published.
- Round 26 MD5s disk se re-verify nahi ho sake (root exes ab Round 29 ke hain) — build-time record se liye hain, round-26 checklist me note likha hai.
