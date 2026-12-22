# ROUND 31 CHECKLIST — Round 30 sab + Team gaps GAP 1–4 + Usage username column (built 2026-11-27 ~12:51–13:20 PST)

## Status
- **BUILD COMPLETE, UPLOADED (owner-only), SHARE PENDING.** User go-ahead 2026-11-27 12:50 PST ("yes aap de dijiye", user so raha hai).
- Dono exes Drive par uploaded hain, lekin **share nahi hua**: Admin share ka approval EXPIRE ho gaya (user so raha hai); Team share attempt nahi kiya (same expiry expected — user ke jaagne par dobara attempt karna hai). Files abhi owner-only hain.
- App version **1.0.3** (v1.0.2 overwrite nahi hua). GitHub v1.0.3 release + update.json push = user action jab jaagega (release PEHLE, update.json BAAD me). `~/workspace/your_files/apex-update.json` local 1.0.3 par update kar diya hai — PUSH NAHI KIYA.

## Build
- Freeze: `~/workspace/apex-freeze-20261126-r31/` — Admin 8770 files / 8577 node_modules, Team 8770 / 8577 (r30 se exact match; key files md5-identical to live source).
- Version bump: package.json 1.0.2 → 1.0.3 dono builds; bundled update.json dono builds me 1.0.3 (v1.0.3 URLs + Round 31 changes).
- Build: Admin → Team sequentially, `ELECTRON_BUILDER_COMPRESSION_LEVEL=1`, both exit 0, unsigned (SmartScreen "Run anyway" first install). Admin ~37s, Team ~32s.
- Root exes: `~/workspace/goals/audio-to-image-prompts-tool/files/APEX-AI-MEDIA-{Admin,Team}.exe`
  - Admin: 115,135,593 bytes (~115.1 MB), MD5 `2eeccc3b0448ff92518f489bf8806b3a` (dist == root, verified)
  - Team: 115,126,807 bytes (~115.1 MB), MD5 `6df3cee4ea6e4cfc2a78afbc8b478497` (dist == root, verified)

## Contents (Round 30 ka sab + GAP 1–4 + username column, live source Admin+Team identical)
1. **Team gaps GAP 1–4 (2026-11-27 12:13, source):** (1) approved member hatana — Admin me Approved list + per-member ✕ Remove → revoke → login band (Worker GET /team/approved + POST /team/revoke); (2) heartbeat ACTIVE/BAND — Team har 60s heartbeat + quit par close, Admin Usage me green ● ACTIVE / grey ○ OFFLINE; (3) auto-flow me changelog pehle — persistent popup (Download / Later), download sirf member click par; (4) red blink box Team Settings me (update available → dikhe, lagte hi blink ruke). Test 61/61.
2. **Usage username column (2026-11-27 12:44, source):** Team app /track me username bhejta hai (launch + heartbeat + close; Admin 'admin', login nahi to field nahi), Worker v4 store karta hai (DEPLOYED + VERIFIED 12:50, version: 4, /track me +username), Admin Usage table me Username column (@username, na ho to '—'). Test 43/43. Purane launches ka username nahi aayega — sirf naye launch/heartbeat se.
3. **Round 30 sab kuch:** short-window merge (MIN 5s / MAX 10s, test 61/61 + draft 10/10), transcribe guard (test 52/52), render speed fix (test 59/59), project-switch state leak fix (Team 29/29 + Admin 28/28), 38 Edge TTS voices, Studio Pro final flow.

## Verification — GO
- Harness v2 `run-all.js --both` (live source): **282 PASS, 0 FAIL, 10 SKIP — GO**.
  SKIP breakdown: UPD-M4 Admin (by design) ×1; TEAM by-design Admin-only/Team-only markers ×9.
- Asar verify `~/workspace/apex-agents/edge-tts/verify-asar-r31.js` (extracted asars /tmp/asar-r31/): **102 PASS, 0 FAIL** — r30 ke 83 + 19 naye Round 31 checks (GAP1/GAP2/GAP3/GAP4/U1/U2/V1/V2 ×2 builds + X8 apexTelemetryUsername identical).
- Focused tests: panels **88/88**, Studio Pro flow **36/36**, Edge TTS **92/92** (real synthesis Asad 16,272 B / 2.712s), merge **61/61** + draft **10/10**, guard **52/52**, render-speed **59/59**, project-switch Team **29/29** + Admin **28/28**, team-gaps **61/61**, usage-username **43/43**.
- G10 CapCut/timing untouched: 6 functions (buildWindows, extendLastWindowToAudio, placeImageFile, createCapCutDraft, capcutVerifySceneTiming, buildCapChunks) dono builds me r30 freeze se byte-UNCHANGED.

## Drive (UPLOADED, NOT SHARED — owner-only)
- Admin: file `1AklnwYNwq4MFkJZ7dec2FbpJY_K6m6hN` — https://drive.google.com/file/d/1AklnwYNwq4MFkJZ7dec2FbpJY_K6m6hN/view?usp=sharing
- Team: file `1KUVgEzBbnu_tKbYMwBNS0LduHdMhX_BG` — https://drive.google.com/file/d/1KUVgEzBbnu_tKbYMwBNS0LduHdMhX_BG/view?usp=sharing
- Share: Admin `drive permissions create` (anyone/reader) — pehla attempt service restart se interrupt hua (koi effect nahi — permissions list se owner-only verify kiya), retry par **approval_expired** (approval_id `connector-attempt-2680f53c486562f7be73bcd5ddf12b40b130f15ecbe7541db7a27582da953165`; user so raha hai, ~30 min me expire). Team share attempt nahi kiya (user so raha hai — same expiry expected). **User ke jaagne par dobara attempt karna hai** (Admin + Team dono). Approval card future work ke liye available reh sakta hai.

## GitHub (user action, jaagne par)
- v1.0.3 release banao (github.com → Releases → New → tag v1.0.3 → dono exes attach, exact filenames) — **v1.0.2 overwrite mat karna**.
- Phir `~/workspace/your_files/apex-update.json` (1.0.3, ready) ko repo root `update.json` par paste + Commit. Tab auto-update v1.0.3 live hoga.

## Honest gaps
- **Render-slower fix IS build me NAHI hai.** DIAGNOSIS COMPLETE 2026-11-27 12:52 (alag agent, read-only, NO fix applied): fix-caused regression — prime suspect R1 `willReadFrequently` CPU canvas (VM SwiftShader bench ne mislead kiya; real-GPU PC par GPU canvas fast hota hai). 56% Fast Render frame loop ka hai (~6.7 fps, 149ms/frame), ffmpeg mux baad me aata hai — R3 ruled out. R2 ne 1080p fast loop khola (pehle realtime fallback tha 0.75x). Fix toast encoder label par depend karta hai (GPU → R1 revert 1 line; software → adaptive canvas design). User se pending: toast label, resolution, window minimised tha ya nahi, Ken Burns on/off. Fix agle round me aayega agar confirm hua.
- No Windows live test — headless proof only. Real proof = user's PC test: (1) Team gaps — approved member remove → login band; heartbeat ACTIVE/BAND Usage me; auto-update me changelog popup pehle; Settings me red blink box; (2) Usage table me har PC ke saamne @username (naye launches se); (3) Round 30 tests (project-switch, render toast + encoder, merge re-transcribe, guard warnings).
- GAP 5 fully-auto restart decision abhi bhi pending (30s countdown vs next-launch).
- Team auto-update v1.0.3 tabhi kaam karega jab GitHub release + update.json publish ho.
- Existing projects must re-transcribe for the merge to apply; `-2` suffix depends on the external generator keeping it.
- Live Groq A/B test not done (no key on VM); VM has no GPU (GPU path code + args + fallback only).
- "bazo"→"vaso" (Whisper recognition error) NOT fixed by code — remedy is script-restore.
- Studio Pro `collectOne` guard not wired yet (G11, Mr Studio Pro area). `spSetAudio` leak class (G11). Saved project reopen par working state restore nahi hoti (design limitation). TTS naya script reset nahi karta — New Project button use karo.
