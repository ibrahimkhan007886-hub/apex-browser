# ROUND 36 CHECKLIST — v1.0.7 (built 2026-11-28 ~15:15 PST, FINAL GO: user "Ok done kar dijiye ab")

## Status
- **BUILD COMPLETE, DELIVERY IN PROGRESS.** Drive upload + share follows this checklist (Step 10, authorized by FINAL GO).
- App version **1.0.7** (no bump this round — patches only). Bundled update.json **1.0.7** (NOT pushed — user publishes the GitHub v1.0.7 release himself first; update.json push follows his release).
- Phase A (7 workers, all DONE) + Phase B follow-up build worker. G11 respected — only the authorized merges (Mr Audio M14, Mr Video KNOWN-OPEN close) touched other agents' files.

## Build
- Patches (all in live source, both builds, fail-closed patch scripts):
  - **Render — Background render FULL FIX** (`render-speed/patch-r36-fullfix.py`, already in source): `backgroundThrottling:false` (createWindow webPreferences), `powerSaveBlocker` per-render lifetime + IPC (`apex-render-psb-start/stop`, preload `renderPsbStart/Stop`) + before-quit release, `apexYield()` MessageChannel yield on both fast-loop yields, FPS gate background-aware (hidden par kabhi bail nahi), realtime rAF → `setTimeout(draw, 1000/fps)` jab hidden. Hidden-window move REJECTED (render code S/DOM/blob-URL se inseparable).
  - **Export circle auto-hide** (`export-circle/patch.py`, already in source): header `⬇ Exports` button (`hdrExports`, "Make Video" ke baad) pehle, phir circle auto-hide — saare jobs finished (done/failed) hone ke **5 second** baad (`EXPORT_CIRCLE_HIDE_MS=5000`); sirf circle hide hota hai, job `S.renderJobs` me rehta hai; naya render timer clear karke circle wapas lata hai.
  - **Transition Apply All fix** (`transition-apply-all/patch-r36.py`, already in source): Details-panel `data-detanim` pick ab `setSceneTrans` se route hota hai (direct `p.transFx` writer = 0); RANDOM ON par toast me warning ("RANDOM is ON: preview varies per scene, export uses this pick", 6x); Dynamic Auto toast ab "per-scene" kehta hai, "applied to all" nahi.
  - **Voice boxes + Voice Lock** (`voice-boxes/patch.py`): Step 1 Script-to-Audio me `#voiceBoxes` — Edge 38 / Groq 8 / HeyGen 2 = 48 voices, alag boxes; hidden `#ttsGroqVoice` backing select (generation wahi value padhta hai). **Voice lock:** Edge auto-switch HATAYA (selected Edge voice kabhi replace nahi hoti); Groq voice + non-English script + Gemini key → ERROR, koi audio nahi, Gemini ki alag voice se audio nahi banta; Gemini-provider chunk → poori generation abort + voice-lock error; HeyGen bina key → "Send the script to me..." message, koi call nahi.
  - **Thumbnail Downloader** (`thumbnail-downloader/patch.py`): Home Layer 4 = Downloader | Support | **YouTube Thumbnail Downloader**; `secThumbnail` section; main.js `thumb-dl-fetch` IPC (maxresdefault → hqdefault fallback, og:image/twitter:image, login-wall guard → clean "No thumbnail found for this link.", saves to Downloads / APEX-Downloads); preload `thumbDlFetch` bridge.
  - **Voice Preview Play** (`voice-preview-play/patch.py`, this build — Worker 6, applied AFTER voice-boxes, index.html only): har voice button ke bagal me ▶ `.voice-play-btn` (48 buttons). Play dabate hi **ONE FIXED sample line** usi voice me bajti hai — script likhne ki zaroorat nahi. Dusri voice ka Play dabao to pehli ruk jaye; wahi button dobara dabao to stop (toggle); playing state visible (⏸ + gold, `.voice-playing` outline); slow-synth race-safe (`voicePlayToken`). Routing 5-sec Preview wali hi (Edge free `edgeTtsChunk`, Groq `ttsChunk` chunkIndex 0, HeyGen `heygenTtsChunk` language 'en'); audio usi `#ttsPreviewAudio` player me. Key missing → saaf message, voice ka naam + missing key, kabhi silent fail nahi, kabhi doosri voice nahi. 5-sec Preview handler me sirf ek line judi (`stopVoicePlay()` first). Generation path + voice lock untouched.
  - **Sample line (user WhatsApp 2026-11-28 06:58 PST, spelling corrected — ONE line, ALL 48 voices):** "Welcome to APEX Studio here. Please select the voice and enjoy it." — 64 chars, 12 words, ~5–7 sec spoken. Code me ONE constant `VOICE_PLAY_SAMPLE`; per-language lines nahi.
- Freeze: `~/workspace/apex-freeze-20261126-r36/` — Admin **8775 files** / Team **8774** / node_modules 8577 (r35 freeze se 1 file kam per build — r35 freeze me `dist/` ka built 1.0.7 exe bhi tha; r36 freeze build se PEHLE bana). `diff -rq` live vs r36 freeze = **0 differences**; index.html md5s match (Admin `15753af4…`, Team `007d086a…`).
- Version: package.json **1.0.7** dono builds (unchanged); bundled update.json dono builds me **1.0.7** (URLs v1.0.7 assets ki taraf — NOTE: uska `changes` list abhi bhi Round 35 ka hai; version + URLs sahi hain; parent update.json push ke time `changes` refresh kare).
- Build: Admin → Team **sequentially** (parallel nahi — 6 GB VM OOM), `ELECTRON_BUILDER_COMPRESSION_LEVEL=1`, both exit 0, unsigned (SmartScreen "Run anyway" first install). Admin ~34s, Team ~48s.
- Exes (goal files root `~/workspace/goals/audio-to-image-prompts-tool/files/`):
  - Admin: **APEX-AI-MEDIA-Admin-v1.0.7.exe — 115,541,254 bytes** (~115.5 MB), MD5 **`46d9fb411bdc77866d8e07837b452932`** (dist == goal copy, verified)
  - Team: **APEX-AI-MEDIA-Team-v1.0.7.exe — 115,533,382 bytes** (~115.5 MB), MD5 **`07fff81a2adc87ca50f75e36671f186f`** (dist == goal copy, verified)
  - Dist names: `APEX AI MEDIA Admin 1.0.7.exe` / `APEX AI MEDIA Team 1.0.7.exe`.

## REGRESSION SWEEP (mandatory — all 0 FAIL, after Worker 6's patch)
- Harness v2 `run-all.js --both` (live source): **364 PASS, 0 FAIL, 16 SKIP — GO** (AUDIO 104, IMAGE-PROMPT 10, IMAGE-TO-VIDEO 20, STUDIO-PRO 26, TEAM 25 + 13 SKIP, UPDATE 15 + 3 SKIP, UPLOAD 26, VIDEO 138). Same total as pre-freeze baseline — Worker 6's patch adds no new run-all markers.
- Focused tests (dono builds):
  - timecode-merge **123/123**, draft **10/10**, caption-preset **143/143**, groq-429 **122/122**
  - project-switch **29/29 Team + 28/28 Admin**, gap5 **78/78**, team-latest **61/61**, transcribe-guard **52/52**
  - panels **88/88**, studio-pro-caption **36/36**, edge-tts **92/92**, team-gaps **61/61**, usage-username **43/43**
  - transition **140/140**, circle **82/82**, render-speed **166/166** (first run — is baar live-bench flake nahi aaya; r36 pre-freeze run me 163/1 flake phir re-run 166/0 tha, dbus environmental)
  - voice-boxes **152/152**, thumbnail **132/132**, voice-preview-play **158/158**
- Asar verify `~/workspace/apex-agents/verify-asar-r36.js` (extracted asars `/tmp/asar-r36/`, rebuilt 1.0.7 exes se): **199 PASS, 0 FAIL** — r35 ke checks + 24 naye R36 checks (render PSB ×2, apexYield, hdrExports, circle 5s, setSceneTrans detanim, RANDOM warning 6x, voice boxes, voice lock, secThumbnail + thumb-dl-fetch, VOICE_PLAY_R36 + exact sample line, voice-play-btn; X10 voice-play block identical + X11 thumbnail block identical across builds). Extracted asar index.html md5s live se match; package.json + bundled update.json 1.0.7 dono asars me.
- Home 4-layer check (dono builds, identical): Row 1 Audio < Translate < Transcribe; Row 2 Image Prompts < Bulk < Make Video; Row 3 APEX STUDIO PRO < Image to Video; Layer 4 Downloader < Support < Thumbnail Downloader; icons YouTube < Facebook < Instagram.
- Transition entry points (dono builds, identical): `data-detanim` fixed handler 1x, `spTransRandom` 2x, RANDOM warning 6x, `setSceneTrans` 4x, fade buttons present.
- Voice-lock spot check (Worker 6 patch ke baad): `#voiceBoxes` 1x/build, 3 boxes (Edge 38 / Groq 8 / HeyGen 2 = 48), LOCK vm scenarios S1–S5 dobara pass (voice-preview test ke andar).
- ID diff live vs r35 freeze (BOTH builds, identical): ADDED 17 (hdrExports, secThumbnail, 7x thumbDl*, voiceBoxes, voiceBoxesSel, voiceBoxEdge/Groq/Heygen, voiceBtnsEdge/Groq/Heygen); REMOVED 0. Admin-only vs team-only IDs pre-existing per-build features hain. Pre-existing dup id spClose x2 (innerHTML-recreated button — DOM me ek hi).

## G10 — CapCut/timing lock (live vs r35 freeze)
- Helper `~/workspace/apex-agents/g10-verify.py` (r35 freeze): all 6 locked regions live == freeze, dono builds — buildWindows `ab6e7123245e0abf58e703364db0710d` (authorized v2), HOLD loop `33bdced6b23ff8c6e15364e86cf445cf`, extendLastWindowToAudio `1aa6189893f9d40c2e02d045496c7973`, placeImageFile `b67663f9c55a061b5b36643868050ab7`, createCapCutDraft `0d9e72e9587bb4e35e8d2937f151ba02`, preflight `50b0eac6a74be57f131091ec15923528`. (Script ka "NO-GO — 1 mismatch" sirf uska stale r34 baseline hai — freeze ka buildWindows v2 hash hai, r34 hash nahi; live == freeze sab 6 regions par PASS hai.)
- Full `diff -rq` live vs r35 freeze (excl. node_modules): sirf **3 source files differ per build** — index.html (render/circle/transition/voice-boxes/thumbnail/voice-preview-play/Home reorder), main.js (render PSB + thumbnail IPC), preload.js (render PSB + thumbnail bridge). Baaki diffs sirf `dist/` build artifacts hain (builder-debug.yml, win-unpacked exe/asar — r36 build ke outputs). Kisi bhi diff me CapCut/timing function ka naam 0 baar. Root exes (r35-era) untouched, md5 identical dono taraf.
- Docs merged: Mr Video CHECKLIST M17/M22/M23 (render) + M24 (circle), NEVER-AGAIN render + circle + transition (4 entries); **Mr Video NEVER-AGAIN ka purana "KNOWN OPEN" entry CLOSED mark kiya** (detanim/RANDOM/Dynamic-Auto ab fixed hain); Mr Audio CHECKLIST M13 (voice boxes + lock) + **M14 (voice preview play)**; Mr Audio NEVER-AGAIN voice lock + picker + **2 voice-preview entries**; Mr Upload CHECKLIST M10 (thumbnail downloader + G11 ownership note) + NEVER-AGAIN 4 thumbnail entries.

## Harness gaps found + DURABLE fixes (product failures nahi — test harness ke)
- **thumbnail-downloader/test.js** post-apply crash karta tha: patchedCopy() already-patched live source ko /tmp copy karke fail-closed patch.py dobara chalata tha. Durable fix: test ab already-patched source detect karta hai, `/tmp` copy ko `r36-staging/unthumb-r36.py` se reverse karke exact pre-patch base banata hai, phir re-patch karta hai aur md5 se prove karta hai ki re-patch live se byte-identical hai (naya check, +2/build). Ab **132 PASS, 0 FAIL** (130 original + 2 naye). Manual `unthumb-r36.py` workaround ab test ke andar hai — alag step nahi chahiye.
- **voice-preview-play/test.js** 156 PASS, 2 FAIL aaya tha already-patched live source par: "5-sec Preview handler unchanged except stopVoicePlay()" check — test ka `preSrc` patched source ko hi baseline bana raha tha (`preSrc === src`), isliye wo check kabhi pass nahi ho sakta tha. Direct proof: live-minus-one-line == r35 preview slice byte-identical, dono builds. Durable fix: test ab patch ko memory me reverse karke (strings patch.py se hi leta hai) true pre-patch `preSrc` banata hai; reverse-then-re-patch live md5 byte-for-byte reproduce karta hai (dono builds verified). Ab **158 PASS, 0 FAIL**.

## Live thumbnail results (thumbnail-downloader/test.js section g, this VM, real network)
- YouTube `dQw4w9WgXcQ` maxres **65,324 bytes, JPEG 1280×720** — PASS.
- YouTube `jNQXAC9IVRw` ("Me at the zoo") maxres 404 → hq fallback **15,921 bytes, 480×360** — PASS.
- Bogus ID `AAAAAAAAAAA` → clean no-thumbnail message — PASS.
- Instagram post/reel/profile + TikTok: HTTP 200, zero og:image → clean message — PASS.
- Facebook: login-wall redirect detected → clean message — PASS.
- FB/IG real thumbnails unauthenticated download nahi hote (login walls) — by design, clean message aata hai.

## Live voice-preview results (Worker 6, this VM, real synthesis)
- Sample line (har row me same): "Welcome to APEX Studio here. Please select the voice and enjoy it." Rate 0.95.
- Edge TTS — REAL synthesis, **6/6 PASS** (same `@andresaya/edge-tts` library + voice names jo app use karta hai; proxy transport se, kyunki build ka `edge-tts.js` is VM par direct fail hota hai — neeche caveat dekho):
  - es-MX-JorgeNeural — 32,832 B / 5.47 s; es-MX-DaliaNeural — 34,848 B / 5.81 s
  - en-US-GuyNeural — 34,704 B / 5.78 s; en-US-ChristopherNeural — 35,712 B / 5.95 s
  - hi-IN-MadhurNeural — 42,192 B / 7.03 s (English line Hindi voice se slow — by design, line user ki fixed choice hai)
  - ur-PK-AsadNeural — 35,136 B / 5.86 s
  - Bytes har voice me alag = genuinely alag voices, ek recording replay nahi.
- Groq Orpheus — NO KEYS ON THIS VM: no-key probe → HTTP 401 (endpoint reachable, key-gated). Missing-key message vm tests me verified (158 PASS): `✗ Groq key needed in Settings to preview "APEX VALENTINO — deep (troy)" — save your Groq API key in Settings first.` + toast + Settings opens. Koi backend call nahi, koi audio nahi. Real Groq voice playback = PC test (Groq key ke saath).
- HeyGen — NO KEYS ON THIS VM: no-key probe `api.heygen.com/v3/users/me` → HTTP 401. Missing-key message verified: `✗ HeyGen key needed in Settings to preview "IBRAHIM KNIGHT — HeyGen voice (needs your HeyGen key)" — paste your HeyGen key in Settings, or send the script in the Muse chat.` Koi call nahi. Real HeyGen voice playback = PC test (HeyGen key ke saath).
- Edge VM proxy caveat: build ka `edge-tts.js` is VM par direct call karne par "Internet needed for Edge TTS voices" deta hai — is VM ka egress authenticated proxy mangta hai aur build me proxy support BY DESIGN nahi hai (user ke Windows PC ko proxy nahi chahiye; app wahan direct synthesise karta hai). In-app Edge playback Windows par MANUAL PC TEST hai.
- In-app playback (Electron `#ttsPreviewAudio` + `apexAPI` wiring) kisi bhi group ke liye is VM par prove nahi hua — vm tests renderer logic prove karte hain, Electron player nahi. PC par pehli baar har group ki ek voice bajakar suno, tabhi M14 done.

## Voice-lock note
- Groq + Gemini-backup ab ERRORS deta hai, audio nahi banta — as ordered. Generation me substitute voice kabhi nahi banti. Play button SIRF preview path use karta hai; generation path untouched.

## Render limits
- VM background behaviour measure nahi kar sakta (headless + code verification hi proof hai yahan). Live PC proof user ka test hai: Chrome khula rakhkar render background me chalao — Fast Render hi background-proof path hai; realtime background path ~1 draw/sec karega (setTimeout clamp) — finish on-time hoga par us stretch me video choppy frames se bharega.

## Drive / GitHub (Step 10 — delivery)
- **UPLOADED + VERIFIED (Drive `files get` — size + md5Checksum local se match):**
  - Admin: file `1Ia-v9LYttxhlMpVhcV2Il3qr9DNt9pwg` — https://drive.google.com/file/d/1Ia-v9LYttxhlMpVhcV2Il3qr9DNt9pwg/view?usp=drivesdk — 115,541,254 bytes, md5 `46d9fb411bdc77866d8e07837b452932`
  - Team: file `15qtBCGTbZcvcA75aV0GtioPlhrck6U5r` — https://drive.google.com/file/d/15qtBCGTbZcvcA75aV0GtioPlhrck6U5r/view?usp=drivesdk — 115,533,382 bytes, md5 `07fff81a2adc87ca50f75e36671f186f`
- **SHARE (anyone-with-link, reader): TEAM ✅ DONE + VERIFIED; ADMIN ❌ NOT DONE — approval expired.**
  - Team: `permissions create` exit 0 — permission `anyoneWithLink / reader / type anyone` returned; verified via `permissions list` (anyoneWithLink reader + owner). Link: https://drive.google.com/file/d/15qtBCGTbZcvcA75aV0GtioPlhrck6U5r/view?usp=drivesdk
  - Admin: `permissions create` exit 3 — `approval_expired` (approval_id `connector-attempt-48db609d717588c46332c196f55fa5ebb44e35150431ec4cd616de46d5393c81`, "egress approval timed out for this invocation. The action was not performed."). Verified via `permissions list`: owner ONLY — koi anyone permission nahi. Link abhi private hai: https://drive.google.com/file/d/1Ia-v9LYttxhlMpVhcV2Il3qr9DNt9pwg/view?usp=drivesdk
  - **NO RETRY without the user asking** — expired approval ko user ke fresh yes ke bina dobara try nahi karna. Parent: user se Admin share ke liye dobara approval maango, phir retry karo.
- update.json PUSH NAHI kiya, GitHub release NAHI banaya — user khud release publish karega; update.json uske release ke baad.

## Honest gaps
- No Windows live test; background-render proof needs the user's PC with Chrome open.
- Groq/HeyGen voice-preview real playback needs the user's keys on PC (no keys on VM).
- FB/IG thumbnails show the clean no-thumbnail message by design (login walls).
- Existing projects must re-transcribe for Timecode Mastery v2.
- Bundled update.json ka `changes` list Round 35 ka hai (version 1.0.7 + URLs sahi hain) — push ke time refresh karna hai.
- Render-speed live bench is VM par dbus flake de sakta hai (is baar first run 166/166 pass hua).
- Thumbnail Maker EXCLUDED (user dropped it). Brand-video NOT in Round 36 scope.
