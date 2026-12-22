# ROUND 34 CHECKLIST — Timecode Mastery v1 code change + Style #18 REALITY 3D (built 2026-11-28 ~12:00–12:13 PST)

## Status
- **BUILD COMPLETE, NOT SHARED.** User order 2026-11-28 04:02 PST ("round 34 m image bhi add krna hai ek pattern") + verbatim confirmation for Style #18.
- Dono exes Drive par uploaded + **OWNER-ONLY verified** (`drive permissions list` — sirf owner, koi anyoneWithLink nahi). **Share APPROVAL trigger nahi kiya, link nahi diya** — link rule: links sirf user ke kehne par.
- App version **1.0.6**. GitHub v1.0.6 release + update.json push = user action (release PEHLE, update.json BAAD me). Local `~/workspace/your_files/apex-update.json` 1.0.6 par ready hai (15 changes, suffixed asset URLs) — PUSH NAHI KIYA.

## Build
- Patches (2 parallel agents, G11 respected — koi clobber nahi):
  - **Item A (Mr Audio):** buildWindows merge — `var MAXW=10, MINW=3, CLOSEW=5;`, merge condition `_cd<CLOSEW && (_cd<MINW || _d<3) && (_cd+_d)<=MAXW`; status line "TIMECODE MASTERY v1 — every window 3-10 sec, close at 5s, NEVER split"; merge/header comments rewritten; run-all.js MRG-M1/M3/M5 updated + TMV-M1..M8 added; timecode-merge test updated; M11 proof line updated.
  - **Item B (Mr Image Prompt):** STYLES entry `reality3d` appended after `vintagegraphic` (name "STYLE #18 — REALITY 3D — DARK NAVY CINEMATIC", Style Match word-for-word, `neg` field = Negative Prompt word-for-word, `buildPrompts` me ` — Negative Prompt: ` wiring — baaki 17 styles ke prompts byte-identical); thumbnail `assets/reality-3d/reality-3d-1.jpg` (2048×1152, MD5 `310adcbec3e17b514921e718ee0501d0` dono builds me); style-count strings 17→18; AGENT.md/CHECKLIST.md (M1 + new M8)/NEVER-AGAIN.md updated.
- **PACKAGING FIX (coordinator, G9 auto-fix):** pehli build ke asar me `assets/reality-3d/` MISSING tha — electron-builder `files` list me sirf enumerated asset folders the. Fix: `"assets/reality-3d/**"` dono package.json files lists me add kiya → dobara build kiya → thumbnail dono asars me aa gaya (MD5 verified). Pehli build ke exes (Admin MD5 `7a59d16b2bd1c45ebe3d95efd9fd40d5`, Team `0df6b9e1eab7ff672ca2a0b59dd5a0a8`) SUPERSEDED — kabhi upload nahi hue.
- Freeze: `~/workspace/apex-freeze-20261126-r34/` — Admin 8775 files / 8577 node_modules, Team 8774 / 8577 (r33 se Admin +3, Team +2: thumbnail +1 each, Admin-only media-generation JSON +1, stale dist 1.0.5 exes +1 each — freeze r33 se pehle liya gaya tha isliye dist exes usme nahi the).
- Version bump: package.json 1.0.5 → 1.0.6 dono builds; bundled update.json dono builds me 1.0.6 (15 changes, suffixed URLs `APEX-AI-MEDIA-{Team,Admin}-v1.0.6.exe` — v1.0.5 release ka suffix pattern; bundled 1.0.5 copy me suffix missing tha, is baar fix hai).
- Build: Admin → Team sequentially, `ELECTRON_BUILDER_COMPRESSION_LEVEL=1`, both exit 0, unsigned (SmartScreen "Run anyway" first install). Admin ~32s, Team ~35s (rebuild).
- Root exes: `~/workspace/goals/audio-to-image-prompts-tool/files/APEX-AI-MEDIA-{Admin,Team}.exe`
  - Admin: 115,531,282 bytes (~115.5 MB), MD5 `38f54e9602e7068bce19f6f4b9fa9b3b` (dist == root, verified)
  - Team: 115,523,372 bytes (~115.5 MB), MD5 `3306a5266deffd3a57412c73b3599e41` (dist == root, verified)

## Contents (Round 33 ka sab + 2 naye items)
1. **Timecode Mastery v1 code change (2026-11-28, user order):** transcribe windows ab complete sentences: MIN 3s, 5s par full stop par roko, agla ~4s sentence apni window, MAX 10s, single >10s stays whole + flagged, <3s sirf jab merge se 10s cross ho + flagged. Status/Done line par "TIMECODE MASTERY v1" dikhta hai. G10 EXCEPTION (user-ordered): HOLD loop, extendLastWindowToAudio, placeImageFile, createCapCutDraft, preflight — byte-identical verify (md5 neeche).
2. **Style #18 REALITY 3D — Dark Navy Cinematic (2026-11-28, user order):** Photorealistic 3D, dark navy bg (#0A1931/#0B1E3A), warm golden light + teal glow, no fixed character, no text ever, 1 sentence = 1 image, multi-niche (health/finance/history/psychology/story/science). Style Match + Negative Prompt **verbatim** (neeche proof). Baaki 17 styles byte-unchanged.
3. **Round 33 sab kuch:** GAP 5 next-launch auto-apply, render speed adaptive fix, Team Settings Latest Version, Groq 429 resilience, Transition Apply All, Caption preset fix, Team gaps GAP 1–4, Usage username column, Round 31/30 sab (merge/guard/project-switch, 38 Edge voices, Studio Pro final flow).

## Verification — GO
- Harness v2 `run-all.js --both` (live source, coordinator re-run): **356 PASS, 0 FAIL, 16 SKIP — GO** (AUDIO 96, IMAGE-PROMPT 10, VIDEO 138, TEAM 25 + 13 SKIP, UPDATE 15 + 3 SKIP, baaki 0 FAIL).
- Asar verify `~/workspace/apex-agents/edge-tts/verify-asar-r34.js` (extracted asars /tmp/asar-r34/, rebuilt exes se): **155 PASS, 0 FAIL** — r33 ke 133 + 22 naye Round 34 checks (M1 updated, TMV1–TMV6 ×2, S18-1..S18-5 ×2). X4 buildWindows identical across builds bhi PASS.
- Focused tests: timecode-merge **83/83** (Team + Admin; Food example + "I didn't think anything of it. Nobody does." cases incl.) + draft **10/10 × 2 builds**; style18-reality3d **38/38** (19 per build, real STYLES + buildPrompts vm-eval).
- **VERBATIM PROOF (user confirmation, built app se verify):** dono asars ki index.html me exact strings mile (count 1 each, reality3d entry region me): Style Match "Photorealistic 3D render, 4K quality, ultra detailed, dark navy blue background, cinematic warm golden light with teal glow accents, realistic skin, fabric, food and nature texture, one main subject, clean composition with empty space, shallow depth of field, 16:9, no text ever." + Negative Prompt "No cartoon, no flat 2D, no vector, no anime, no illustration, no painting, no text, no words, no letters, no numbers, no watermark, no logo, no blurry face, no distorted hands, no extra limbs, no extra fingers, no deformed body, no crowded scene, no bright white background." — master file se bhi exact match. Koi rewording/shortening nahi.
- G10 CapCut/timing byte-identical (before = after = Round 33 freeze, dono builds): HOLD loop `33bdced6b23ff8c6e15364e86cf445cf`, extendLastWindowToAudio `1aa6189893f9d40c2e02d045496c7973`, placeImageFile `b67663f9c55a061b5b36643868050ab7`, createCapCutDraft (main.js) `0d9e72e9587bb4e35e8d2937f151ba02`, preflight `50b0eac6a74be57f131091ec15923528`. Sirf buildWindows whole-function md5 badla (authorized): `9bfc50f71bfbba061c2c0f702de1b726` → `0ce25aad1a0df9fc5f6c6dcbb58091a8` (dono builds identical).
- Other 17 styles byte-unchanged vs Round 33 freeze (17/17, dono builds).

## Drive (OWNER-ONLY, NOT SHARED)
- Admin: file `1p_FzpuDZi46VjsDoMzrLK6hwLR9p0lZN` — name `APEX-AI-MEDIA-Admin-v1.0.6.exe`
- Team: file `1blSLFfls2bWw853ifgwP7Y7TshkIFljD` — name `APEX-AI-MEDIA-Team-v1.0.6.exe`
- Permissions list verified: sirf owner — koi anyoneWithLink nahi. Share card trigger nahi kiya.

## GitHub (user action — NOT done)
- v1.0.6 release banao (github.com → Releases → New → tag v1.0.6 → dono exes attach, exact filenames `APEX-AI-MEDIA-Admin-v1.0.6.exe` / `APEX-AI-MEDIA-Team-v1.0.6.exe`) — **v1.0.5 overwrite mat karna**.
- Phir `~/workspace/your_files/apex-update.json` (1.0.6, ready, 15 changes, suffixed URLs) ko repo root `update.json` par paste + Commit. Tab auto-update v1.0.6 live hoga (Admin + Team dono).

## Honest gaps
- No Windows live test — headless proof only. Real proof = user's PC test: (1) naya transcribe karo → windows Timecode Mastery v1 rule se aayen (min 3s, 5s par dot par roko, status line par "TIMECODE MASTERY v1" dikhe); (2) Step 3 me Style #18 select karo → card thumbnail + Style Match dikhe → prompts me Style Match + Negative Prompt verbatim aayen; (3) GAP 5 / render / Latest Version — Round 33 wale tests abhi bhi pending hain.
- Naya merge behaviour real transcribe par live test nahi hua (VM-only functional tests); 5-signs corrected timecode v3 (167 windows) ko naye merge se dobara nahi chalaya — uske liye re-transcribe chahiye.
- Style #18 card click-through Electron app me live test nahi hua (focused test stubbed DOM par hai, real browser render nahi).
- Render-speed focused test (live benches) is round me dobara nahi chalaya — VM dbus flake pehle se known hai; harness ke static checks pass hain.
- Existing projects must re-transcribe for Timecode Mastery v1 to apply; `-2` suffix depends on the external generator keeping it.
- Admin assets me ek extra file hai (`assets/reality-3d/media-generation-reality-3d-1-1795867534.json`, 631 bytes, media tool ka metadata — Team me nahi hai). Harmless, asar me bundled hai.
- Baaki purane honest gaps Round 33 checklist se same hain (Groq 429 hard quota, CapCut reverse-engineered, update flow ka live PC test pending, Claude credits 0).
