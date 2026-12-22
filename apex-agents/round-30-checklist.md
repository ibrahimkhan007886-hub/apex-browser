# ROUND 30 CHECKLIST — Round 29 sab + project-switch state-leak fix (built 2026-11-27 ~11:53–12:04 PST)

## Status
- **BUILD COMPLETE, SHARED, LINKS GIVEN.** Build + verify + Drive upload + anyone-with-link share (dono approved + permissions list se verified).
- User go-ahead: "new latest dena ab" (2026-11-27 11:51 PST) — ye Round 29 wale "abhi link mt dena" (08:53 PST) ko override karta hai. Round 29 ka alag share SKIP kiya (superseded by Round 30).
- User rule 11:51 PST: "me fir usko jb bhi update kru to team ka update bhi ho jaye sath" — Team update Admin ke saath ho. Mechanism: GitHub `update.json` (ek publish → Admin + Team dono ko update milta hai; Team auto-update app me hai — check on launch + 4h, background download, Restart & Update popup). **Kaam tabhi karega jab GitHub v1.0.2 publish ho — user action, abhi pending.** Is round me dono exes same version 1.0.2 hain (G2).

## Build
- Freeze: `~/workspace/apex-freeze-20261126-r30/` — Admin 8770 files / 8577 node_modules, Team 8770 / 8577 (r27/r28/r29 se exact match; key files md5-identical to live source).
- Build: Admin → Team sequentially, `ELECTRON_BUILDER_COMPRESSION_LEVEL=1`, both exit 0, unsigned (SmartScreen "Run anyway" first install). Admin ~33.5s, Team ~33.8s.
- Root exes: `~/workspace/goals/audio-to-image-prompts-tool/files/APEX-AI-MEDIA-{Admin,Team}.exe`
  - Admin: 115,134,023 bytes (~115.1 MB), MD5 `65680dcab0a086458dee062ad8d1a0bb` (dist == root, verified)
  - Team: 115,125,236 bytes (~115.1 MB), MD5 `a325ae62c595bd5e51143508b3b6cd45` (dist == root, verified)
- Build hiccup (caught by check, no harm): pehla `cp` fail hua — quoted tilde (`"~/..."`) expand nahi hota; MD5 check se pakda gaya (root abhi bhi Round 29 MD5 dikha raha tha), absolute path se dobara copy kiya, phir MD5 match. Lesson: dist→root copy hamesha absolute path se + MD5 verify.

## Contents (Round 29 ka sab + project-switch fix, live source Admin+Team identical)
1. **Short-window merge (Round 29):** consecutive complete sentences merge into ONE window — MIN 5s / MAX 10s; single sentence >10s stays whole; sentence NEVER splits; echo dedup; unique timecode via `-2`/`-3` suffix. Test 61/61 + draft 10/10.
2. **Transcribe guard (Round 29):** DETECT (3-way cross-check + accent-truncation scan) + RETRY + WARN, never silent, never auto-correct. Test 52/52.
3. **Render speed fix (Round 29):** `willReadFrequently:true` CPU canvas + `fastRenderCodec(h)` (1080p avc1.640028) + HW probe + libx264 fallback. Test 59/59 (live Electron 240/240 chunks).
4. **Project-switch state leak fix (2026-11-27 11:47 PST, user report 11:21 PST):** 27 patches. Root cause 1 — `startNewProject()` sirf naam badalta tha, images/windows/prompts/audio rehte the + `prepareBulk` DONE images preserve karta hai → purani images naye project me; fix: `resetWorkingState()` + `setAudio` reset + `_bulkGen` token. Root cause 2 — queue strictly serial (job 2 queued rehta hai jab tak job 1 rendering) + `startRender` me fail-safe nahi tha (throw par `onDone` kabhi nahi, queue wedge); fix: fail-safe + `onDone` exactly once + queued toast. Test Team 29/29, Admin 28/28. G10 CapCut/timing untouched (md5 verified).
- Plus: 38 Edge TTS voices, Studio Pro final flow, Round 26/25 sab kuch (harness se verified).

## Verification — GO
- Harness v2 `run-all.js --both` (live source): **270 PASS, 0 FAIL, 10 SKIP — GO**.
  SKIP breakdown: UPD-M4 Admin (by design) ×1; TEAM-M1/M2/M5 on Team build (Admin-only UI) ×3; TEAM-M7/M8/M9 pending gaps ×2 builds = 6 (heartbeat, auto-flow changelog, blink box — not built yet, user approval pending).
- Per-agent: AUDIO 60, VIDEO 110, STUDIO-PRO 26, IMAGE-PROMPT 10, UPLOAD 26, UPDATE 9, IMAGE-TO-VIDEO 20, TEAM 9 PASS + 9 SKIP.
- Asar verify `~/workspace/apex-agents/edge-tts/verify-asar-r30.js` (extracted asars /tmp/asar-r30/): **83 PASS, 0 FAIL** — r29 ke 74 + PSL L1–L4 ×2 + X7 resetWorkingState identical.
- Focused tests: panels **88/88**, Studio Pro flow **36/36**, Edge TTS **92/92** (real synthesis Asad 16,272 B / 2.712s), merge **61/61** + draft **10/10**, guard **52/52**, render-speed **59/59**, project-switch Team **29/29** + Admin **28/28**.

## Drive (UPLOADED + SHARED — verified anyoneWithLink)
- Admin: file `1yyPDsR0d2xpYVXsXzSKR6TQuSRoObpvX` — https://drive.google.com/file/d/1yyPDsR0d2xpYVXsXzSKR6TQuSRoObpvX/view?usp=sharing
- Team: file `1AiIYbD2nHvlZYK9-g7v8F140eyqvqX8e` — https://drive.google.com/file/d/1AiIYbD2nHvlZYK9-g7v8F140eyqvqX8e/view?usp=sharing
- Share: dono par `drive permissions create` (anyone/reader) — dono **approved** (userConfirmationStatus: approved), `drive permissions list` se verified: anyoneWithLink + owner present.

## Honest gaps
- No Windows live test — headless proof only. Real proof = user's PC test: (1) project 1 export → Home → project 2 (naya audio → transcribe → prompts → images load) — Step 5 me sirf khaali tiles + naya upload setup, purani image ek bhi nahi; (2) Make Video → Render — job 2 pehle queued dikhe, phir pehla khatam hote hi apne aap start ho; (3) same 30-min project Fast Render toast seconds (before ~40 min) + toast `encoder: GPU|software`; (4) re-transcribe → merged 5–10s windows + unique `-2` timecodes; (5) Spanish transcribe → suspect chunks retry/warn, never silent.
- Existing projects must re-transcribe for the merge to apply; `-2` suffix depends on the external generator keeping it.
- Live Groq A/B test not done (no key on VM); VM has no GPU (GPU path code + args + fallback only).
- "bazo"→"vaso" (Whisper recognition error) NOT fixed by code — remedy is script-restore.
- Studio Pro caption path (`collectOne`) guard not wired yet (follow-up, Studio Pro agent's area, G11). `spSetAudio` me wahi leak class hai (G11, Mr Studio Pro area) — jaan-boojh kar fix nahi kiya.
- Saved project dobara kholne par working state restore nahi hoti (pehle se design limitation). TTS se naya script reset nahi karta — New Project button use karo.
- GitHub v1.0.2 release still pending (user action) — Team auto-update (Admin ke saath) tabhi kaam karega jab publish ho.
- Team gaps (5) abhi bhi unbuilt: remove approved member, heartbeat ACTIVE/BAND, auto-flow changelog, red blink box, fully-auto restart decision — user approval pending.
