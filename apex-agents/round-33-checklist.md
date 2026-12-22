# ROUND 33 CHECKLIST — Round 32 sab + GAP 5 next-launch auto-apply + Render speed adaptive fix + Team Settings Latest Version (built 2026-11-28 ~10:40–11:00 PST)

## Status
- **BUILD COMPLETE + SHARED.** User go-ahead 2026-11-28 02:39 PST ("round 33 hi dijiye direct").
- Dono exes Drive par uploaded + **share APPROVED by user + verified anyoneWithLink** (Admin + Team, first attempt).
- App version **1.0.5** (v1.0.4/v1.0.3/v1.0.2 overwrite nahi hua — v1.0.4 ka GitHub release kabhi publish nahi hua, isliye Team auto-update seedha v1.0.5 par jayega; ye theek hai). GitHub v1.0.5 release + update.json push = user action (release PEHLE, update.json BAAD me). `~/workspace/your_files/apex-update.json` local 1.0.5 par update kar diya hai (14 changes) — PUSH NAHI KIYA.

## Build
- Source consistency check pehle: GAP 5 markers (`apexApplyPendingUpdate` 4×, `apexAutoUpdatePending` 9×, dono main.js), render markers (`fastRenderShouldBail` 3×, `_cpuCanvas`/`_encHw` 13×, dono index.html), Team Latest Version (`apexLatestVersionBox` 2× Team only, Admin 0 — by design), Restart popup absent (0× dono) — teeno parallel agents ka kaam intact, koi clobber nahi.
- Freeze: `~/workspace/apex-freeze-20261126-r33/` — Admin 8772 files / 8577 node_modules, Team 8772 / 8577 (r32 se +1 file per build).
- Version bump: package.json 1.0.4 → 1.0.5 dono builds; bundled update.json dono builds me 1.0.5 (v1.0.5 URLs + 14 changes: 3 Round 33 + 11 purane). package-lock.json untouched (past rounds ki tarah — top version 1.0.2 stale hai, electron-builder package.json padhta hai).
- Build: Admin → Team sequentially, `ELECTRON_BUILDER_COMPRESSION_LEVEL=1`, both exit 0, unsigned (SmartScreen "Run anyway" first install). Admin ~35s, Team ~33s.
- Root exes: `~/workspace/goals/audio-to-image-prompts-tool/files/APEX-AI-MEDIA-{Admin,Team}.exe`
  - Admin: 115,143,473 bytes (~115.1 MB), MD5 `9a6caea1f099093754302706fba04a2e` (dist == root, verified)
  - Team: 115,135,917 bytes (~115.1 MB), MD5 `bbc9386a9c5e563d5f4864e14420ad4c` (dist == root, verified)

## Contents (Round 32 ka sab + 3 naye fixes, live source Admin+Team identical)
1. **GAP 5 next-launch auto-apply (2026-11-28, source):** download → pending record `apexAutoUpdatePending` {version, path} (fresh + already-downloaded dono paths); download ke baad koi Restart prompt nahi — sirf notice "Update vX downloaded — it will be applied automatically the next time you open the app."; agle launch par window khulne se PEHLE `apexApplyPendingUpdate()` naya exe launch + purana band; guards (pending newer honi chahiye, file missing/zero-size/non-exe → pending clear + normal launch, openPath fail → pending+dedupe clear, loop impossible). Admin me auto flow hai hi nahi — manual flow unchanged. `apex-open-update` IPC retained (compatibility). Test 78/78.
2. **Render speed adaptive fix (2026-11-28, source):** R1 unconditional CPU canvas hata — probe-driven: GPU encoder present (`_encHw`) → GPU-backed canvas `{desynchronized:true}` (drawImage/filter/Ken Burns hardware par, VideoFrame zero-copy HW encoder me); software → CPU canvas (`willReadFrequently` kept). Base-cache + keyed (chroma) canvas bhi same mode. FPS gate `fastRenderShouldBail` — early probe frames 16–90 + rolling check har 300 frames; slow ho to bail → realtime fallback, toast "Fast Render is slower than normal render on this PC (X fps)"; worst case = probe cost + realtime, kabhi 0.22x stall nahi. R2 (codec picker) + R3 (stream-copy mux) UNTOUCHED. Test 97/97 (live bench healthy 87.5 fps gate NOT bailed; slow path bailed f=90 — agent ke run me).
3. **Team Settings Latest Version section (2026-11-28, source):** Settings (`.settings-card`) ke bilkul last me `#apexLatestVersionBox` + `#btnDownloadLatestVersion` + `#latestVersionStatus`; render `apexFillLatestVersionSection(r)` existing `apexFillUpdateBox` wrapper se (koi naya check mechanism nahi — launch + 4h auto-check ka result hi use hota hai). States: update available → "New Version Available: vX" + Download button; up to date → "You are on the latest version (vX)"; error/offline → "Latest version: unknown" + error. Download button existing `apex-download-update-bg` flow (GAP 5: download → agle launch par auto-apply). GAP 4 red blink box untouched; Admin ko haath nahi lagaya; main.js untouched. Test 61/61.
4. **Round 32 sab kuch:** Groq 429 resilience (test 122/122), Transition Apply All (100/100), Caption preset fix (143/143), Team gaps GAP 1–4 (61/61), Usage username column (43/43; Worker v4 live, version: 4), Round 31/30 sab (merge 61/61 + draft 10/10, guard 52/52, project-switch 29/29+28/28, 38 Edge voices, Studio Pro final flow).

## Verification — GO
- Harness v2 `run-all.js --both` (live source): **340 PASS, 0 FAIL, 16 SKIP — GO**.
  SKIP breakdown: UPD-M4 Admin (by design) ×1; TEAM by-design Admin-only/Team-only markers ×12; UPDATE ×3.
- Asar verify `~/workspace/apex-agents/edge-tts/verify-asar-r33.js` (extracted asars /tmp/asar-r33/): **133 PASS, 0 FAIL** — r32 ke 119 + 14 naye Round 33 checks (G5-1..G5-3 ×2, R4–R5 ×2, LV1–LV2 ×2).
- Focused tests: panels **88/88**, Studio Pro flow **36/36**, Edge TTS **92/92**, merge **61/61** + draft **10/10**, guard **52/52**, render-speed **90/92 static PASS + 2 live-bench FAIL (VM dbus flake — neeche dekho)**, project-switch Team **29/29** + Admin **28/28**, team-gaps **61/61**, usage-username **43/43**, groq-429 **122/122**, transition-apply-all **100/100**, caption-preset **143/143**, gap5-next-launch **78/78**, team-latest-version **61/61**.
- Render-speed live-bench flake (KNOWN, environment ka hai, code ka nahi): re-run me dono FAILs ke naam capture kiye — "live combined patched shape ran" + "live slow path: gate bailed at probe", dono `bus.cc(407) Failed to connect to socket /run/dbus/system_bus_socket: No such file or directory` par girte hain (VM me dbus socket hai hi nahi; headless Electron bench launch nahi ho pata). Pehla run 94/1 tha (ek bench section poora chala hi nahi), re-run 90/2 — yehi 2 checks caption-preset agent (56/59) aur groq-429 agent (56/1 first run) ke runs me bhi fail hue the. Saare 90 static checks pass hain. Asli proof = user ke PC par toast seconds + encoder label.
- G10 CapCut/timing untouched: 5 functions (buildWindows `9bfc50f71bfb`, placeImageFile, extendLastWindowToAudio, buildCapChunks — index.html; createCapCutDraft `0d9e72e9587b` — main.js) dono builds me r32 freeze se byte-UNCHANGED (md5 verify).

## Drive (SHARED + VERIFIED anyoneWithLink)
- Admin: file `1l2pNPdGxmX-RSV2caY4GDovwB0miFqyw` — https://drive.google.com/file/d/1l2pNPdGxmX-RSV2caY4GDovwB0miFqyw/view?usp=sharing
- Team: file `19K750OYvAaxmKC4KL6rUbD2unQLj2Nqm` — https://drive.google.com/file/d/19K750OYvAaxmKC4KL6rUbD2unQLj2Nqm/view?usp=sharing
- Share: Admin + Team `drive permissions create` (anyone/reader) — dono pehle attempt me user ne APPROVE kiya; `drive permissions list` se anyoneWithLink verify kiya. (Drive CLI `files get` size/md5Checksum nahi deta — local MD5 upload se pehle verified hai.)

## GitHub (user action)
- v1.0.5 release banao (github.com → Releases → New → tag v1.0.5 → dono exes attach, exact filenames) — **v1.0.4 / v1.0.3 / v1.0.2 overwrite mat karna**. (v1.0.4 release skip hoga — user seedha v1.0.5 karega.)
- Phir `~/workspace/your_files/apex-update.json` (1.0.5, ready, 14 changes) ko repo root `update.json` par paste + Commit. Tab auto-update v1.0.5 live hoga (Admin + Team dono; Team seedha v1.0.5 par update hoga).

## Honest gaps
- No Windows live test — headless proof only. Real proof = user's PC test: (1) GAP 5 — update download karo → koi Restart prompt nahi → app band karke dobara kholo → naya version laga hua mile; (2) Render speed — wahi 16-min project Fast Render karke toast seconds compare karo + `encoder: GPU|software` label batao (GPU PC par fast hona chahiye; software PC par bhi realtime se slow kabhi nahi — gate bail karega); (3) Team Settings kholo, neeche scroll karo → "Latest Version" section (available / up-to-date / offline states + Download button).
- Team auto-update v1.0.5 tabhi kaam karega jab GitHub release + update.json publish ho. Us update flow ka live PC test bhi kabhi nahi hua — pehla member update hi asli proof hai.
- Groq 429: 40 transcribe/hour free tier par possible nahi (hard quota 7,200s/hour/org) — alag orgs ya Dev Tier chahiye. User ki 3 keys alag accounts ki hain ya ek hi — jawab pending (rotation usi par depend karta hai).
- User ke render 4 jawab (toast label, resolution, minimised, Ken Burns) abhi bhi pending — fix ke liye zaroori nahi (fix toast-independent hai), verification ke liye useful hain.
- Existing projects must re-transcribe for the merge to apply; `-2` suffix depends on the external generator keeping it.
- Live Groq A/B test not done (no key on VM); VM has no GPU (GPU path code-inspection only).
- "bazo"→"vaso" (Whisper recognition error) NOT fixed by code — remedy is script-restore.
- Studio Pro `collectOne` guard not wired yet (G11, Mr Studio Pro area). `spSetAudio` leak class (G11). Saved project reopen par working state restore nahi hoti (design limitation). TTS naya script reset nahi karta — New Project button use karo.
- Pre-existing gap (report only, fix nahi kiya): Electron shim guard ka `textOnly` flag drop karta hai — guard ka text-only retry app me word timestamps bhejta hai (browser path honours karta hai). Mr Audio Agent ka area agar order ho.
- Team Settings Latest Version nuance: manual "Check for Updates" fail hone par sirf `#updateStatus` me "Check failed" dikhta hai; section apni pichhli state rakhta hai — error state auto-check (launch + 4h) se cover hoti hai via `apexFillUpdateBox(null)`.
