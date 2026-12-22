# ROUND 32 CHECKLIST — Round 31 sab + Groq 429 resilience + Transition Apply All + Caption preset fix (built 2026-11-28 ~07:49–07:56 PST)

## Status
- **BUILD COMPLETE + SHARED.** User go-ahead 2026-11-28 23:48 PST ("abhi fix karke hi dena link" + "link de do build karke sabhi problem ko solved karke ek saath").
- Dono exes Drive par uploaded + **share APPROVED by user + verified anyoneWithLink** (Admin + Team, first attempt).
- App version **1.0.4** (v1.0.3 overwrite nahi hua — Round 31 v1.0.3 built par kabhi share/publish nahi hua; v1.0.2 bhi overwrite nahi). GitHub v1.0.4 release + update.json push = user action (release PEHLE, update.json BAAD me). `~/workspace/your_files/apex-update.json` local 1.0.4 par update kar diya hai (11 changes) — PUSH NAHI KIYA.
- LINK HOLD (user 2026-11-27 23:44) is build ke liye lift ho gaya — user ne 23:48 PST build + link order diya.

## Build
- Freeze: `~/workspace/apex-freeze-20261126-r32/` — Admin 8771 files / 8577 node_modules, Team 8771 / 8577 (r31 se +1 file per build = 1.0.3 dist exe, expected).
- Version bump: package.json 1.0.3 → 1.0.4 dono builds; bundled update.json dono builds me 1.0.4 (v1.0.4 URLs + 11 changes: 3 Round 32 + 8 purane).
- Build: Admin → Team sequentially, `ELECTRON_BUILDER_COMPRESSION_LEVEL=1`, both exit 0, unsigned (SmartScreen "Run anyway" first install). Admin ~34s, Team ~31s.
- Root exes: `~/workspace/goals/audio-to-image-prompts-tool/files/APEX-AI-MEDIA-{Admin,Team}.exe`
  - Admin: 115,141,222 bytes (~115.1 MB), MD5 `a46bdcd4ea336ae0006622c86dd0f43c` (dist == root, verified)
  - Team: 115,132,866 bytes (~115.1 MB), MD5 `2e977305d0ea6305a905914e3c320b7e` (dist == root, verified)

## Contents (Round 31 ka sab + 3 naye fixes, live source Admin+Team identical)
1. **Groq 429 resilience (2026-11-28, source):** rotation visible (toast "Key 1 quota khatam → Key 2 use kar raha hoon"; dedupe; 401 par no rotation); 429-aware wait (Groq "try again in XmXXs" parse + retry block, wait project-switch se survive karta hai); model fallback on 429 (whisper-large-v3 non-turbo, alag 7,200 ASPH); resume-from-failed-chunk (done chunks reuse, quota save); truncation fix (full Groq JSON, slice(0,300) khatam); unsaved-key warning (Key 2–5 save kiye bina rotate nahi hongi). Test 122/122. HONEST LIMIT: free tier 7,200s/hour/org hard hai — 40× 30-min = 72,000s = 10x quota; fix se ~2x hota hai, 40/hour ab bhi possible nahi — alag orgs ya Dev Tier chahiye. Rotation tabhi kaam karega jab keys alag accounts ki hon — user ka jawab pending.
2. **Transition Apply All (2026-11-28, source):** default scope 'all' (pehle 'scene' tha); transition pick → `sceneTrans` clear + toast "applied to all N scenes"; fade buttons ab sach me clear karte hain (pehle toast jhootha tha); per-scene override kept (This Scene Only, one-shot). `transRandom` ON ho to apply-all kaam nahi karta (by design). Test 100/100.
3. **Caption preset fix (2026-11-28, source):** T1 lane bg mapping ka final fallback `'#3a3a3a'` → `'transparent'` (2 jagah per build: `updateT1CapColors` + `buildMultiTrack` `_t1Bg`, marker `CAP-PRESET-BG`). 10/18 presets ka bina-matlab black strip khatam (bg='none' 8 + bg='outline' 1 + bg='glow' near-black 1). Preview + Fast Render + CapCut pehle se sahi the — bug sirf T1 lane me tha. Test 143/143.
4. **Round 31 sab kuch:** Team gaps GAP 1–4 (test 61/61), Usage username column (test 43/43; Worker v4 DEPLOYED live, version: 4), Round 30 sab (merge 61/61 + draft 10/10, guard 52/52, render 59/59, project-switch 29/29+28/28, 38 Edge voices, Studio Pro final flow).

## Verification — GO
- Harness v2 `run-all.js --both` (live source): **322 PASS, 0 FAIL, 10 SKIP — GO**.
  SKIP breakdown: UPD-M4 Admin (by design) ×1; TEAM by-design Admin-only/Team-only markers ×9.
- Asar verify `~/workspace/apex-agents/edge-tts/verify-asar-r32.js` (extracted asars /tmp/asar-r32/): **119 PASS, 0 FAIL** — r31 ke 102 + 17 naye Round 32 checks (GR1–GR5 ×2, TR1 ×2, CP1–CP2 ×2, X9 groqTryModel identical).
- Focused tests: panels **88/88**, Studio Pro flow **36/36**, Edge TTS **92/92**, merge **61/61** + draft **10/10**, guard **52/52**, render-speed **59/59** (is baar flake nahi aaya — pehle dbus/xvfb flake 56/1 phir 59/59 raha hai), project-switch Team **29/29** + Admin **28/28**, team-gaps **61/61**, usage-username **43/43**, groq-429 **122/122**, transition-apply-all **100/100**, caption-preset **143/143**.
- G10 CapCut/timing untouched: 6 functions (buildWindows, extendLastWindowToAudio, placeImageFile, buildCapChunks — index.html; createCapCutDraft, capcutVerifySceneTiming — main.js) dono builds me r31 freeze se byte-UNCHANGED (md5 verify).

## Drive (SHARED + VERIFIED anyoneWithLink)
- Admin: file `11fJmLvvhHL_RxOf2YbgDvPe1q2249IJm` — https://drive.google.com/file/d/11fJmLvvhHL_RxOf2YbgDvPe1q2249IJm/view?usp=sharing
- Team: file `1rj8C9-lOtPbUgoANH5EXivITj9iBRmzt` — https://drive.google.com/file/d/1rj8C9-lOtPbUgoANH5EXivITj9iBRmzt/view?usp=sharing
- Share: Admin + Team `drive permissions create` (anyone/reader) — dono pehle attempt me user ne APPROVE kiya; `drive permissions list` se anyoneWithLink verify kiya. (Drive CLI `files get` size/md5Checksum nahi deta — local MD5 upload se pehle verified hai.)

## GitHub (user action)
- v1.0.4 release banao (github.com → Releases → New → tag v1.0.4 → dono exes attach, exact filenames) — **v1.0.3 / v1.0.2 overwrite mat karna**.
- Phir `~/workspace/your_files/apex-update.json` (1.0.4, ready) ko repo root `update.json` par paste + Commit. Tab auto-update v1.0.4 live hoga (Admin + Team dono).

## Honest gaps
- **Render-slower fix IS build me NAHI hai.** DIAGNOSIS COMPLETE 2026-11-27 12:52 (read-only, NO fix applied): fix-caused regression — prime suspect R1 `willReadFrequently` CPU canvas (VM SwiftShader bench ne mislead kiya; real-GPU PC par GPU canvas fast hota hai). 56% Fast Render frame loop ka hai (~6.7 fps, 149ms/frame), ffmpeg mux baad me aata hai — R3 ruled out. R2 ne 1080p fast loop khola (pehle realtime fallback tha 0.75x). Fix toast encoder label par depend karta hai (GPU → R1 revert 1 line; software → adaptive canvas design). User se pending: toast label, resolution, window minimised tha ya nahi, Ken Burns on/off. Fix agle round me aayega agar confirm hua.
- No Windows live test — headless proof only. Real proof = user's PC test: (1) Groq 429 — Key 1 → Key 2 toast dikhe, wait message, resume done chunks reuse kare; (2) Transition pick → saari scenes par wahi; (3) Caption presets — 'none'/'outline'/'glow' par T1 lane me koi black strip nahi; (4) Team gaps + Usage @username (Round 31 tests, abhi bhi pending).
- GAP 5 fully-auto restart decision abhi bhi pending (30s countdown vs next-launch).
- Team auto-update v1.0.4 tabhi kaam karega jab GitHub release + update.json publish ho.
- Groq 429: 40 transcribe/hour free tier par possible nahi (hard quota) — alag orgs ya Dev Tier chahiye. User ki 3 keys alag accounts ki hain ya ek hi — jawab pending (rotation usi par depend karta hai).
- Existing projects must re-transcribe for the merge to apply; `-2` suffix depends on the external generator keeping it.
- Live Groq A/B test not done (no key on VM); VM has no GPU (GPU path code + args + fallback only).
- "bazo"→"vaso" (Whisper recognition error) NOT fixed by code — remedy is script-restore.
- Studio Pro `collectOne` guard not wired yet (G11, Mr Studio Pro area). `spSetAudio` leak class (G11). Saved project reopen par working state restore nahi hoti (design limitation). TTS naya script reset nahi karta — New Project button use karo.
- Pre-existing gap (report only, fix nahi kiya): Electron shim guard ka `textOnly` flag drop karta hai — guard ka text-only retry app me word timestamps bhejta hai (browser path honours karta hai). Mr Audio Agent ka area agar order ho.
