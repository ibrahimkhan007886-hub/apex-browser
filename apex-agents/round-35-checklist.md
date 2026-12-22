# ROUND 35 CHECKLIST — Timecode Mastery v2 code + build v1.0.7 (built 2026-11-28 ~14:14 PST)

## Status
- **BUILD COMPLETE, NOT SHARED.** Local only — **NO Drive upload, NO share, NO link, NO update.json push, NO GitHub release** (link rule).
- App version **1.0.7**. `~/workspace/your_files/apex-update.json` 1.0.7 par ready hai (15 changes, suffixed v1.0.7 URLs) — **PUSH NAHI KIYA**.
- Phase 1 (patch worker) + Phase 2 (this build, BUILD + VERIFY worker) — G11 respected, koi clobber nahi; motionSceneFor ko haath nahi lagaya.

## Build
- Patches (Phase 1, Mr Audio area):
  - **Timecode Mastery v2:** `buildWindows` — `var MAXW=7, MINW=3, CLOSEW=5;` (v1 se MAX 10→7), comma-split: single sentence >7s sirf clause-boundary comma par split (dono hisse complete clauses, har hissa ≥3s), warna whole + flagged long. Status/Done line: "TIMECODE MASTERY v2 — MIN 3s / close 5s / MAX 7s / comma-split >7s". Merge condition text same (`_cd<CLOSEW && (_cd<MINW || _d<3) && (_cd+_d)<=MAXW`), constants badle.
  - **STEP 0 — stale UI copy fix (this build, user-ordered zero-mistakes scope):** dono live `index.html` me Step 2 sub "each window is **max 10 seconds**, a sentence is never cut in the middle" → "each window is **max 7 seconds**; a sentence is split only at a comma between complete clauses" (Admin line 675, Team line 649, dono me identical wording). Baad me verify: "max 10 seconds" count 0 dono files me; buildWindows md5 phir bhi v2 `ab6e7123…`, baaki 4 G10 functions identical; fixed files freeze r35 me copy karke md5 se match verify kiya.
- Freeze: `~/workspace/apex-freeze-20261126-r35/` — Admin 8775 files / Team 8774 / node_modules 8577 (Phase 1). Build **freeze staging se** hua; build se pehle `diff -r` se live == freeze verify kiya (index.html / package.json / update.json sync ke baad).
- Version bump: package.json 1.0.6 → **1.0.7** dono builds (live + freeze staging, 4 files); bundled update.json dono builds me **1.0.7** (15 changes, v1 entry → v2 entry, suffixed URLs `APEX-AI-MEDIA-{Team,Admin}-v1.0.7.exe`).
- Build: Admin → Team **sequentially** (parallel nahi), `ELECTRON_BUILDER_COMPRESSION_LEVEL=1`, both exit 0, unsigned (SmartScreen "Run anyway" first install). Admin ~32s, Team ~35s.
- Root exes: `~/workspace/goals/audio-to-image-prompts-tool/files/APEX-AI-MEDIA-{Admin,Team}.exe`
  - Admin: **115,532,405 bytes** (~115.5 MB), MD5 **`80d3bb18fd628d604c333b1fcc6ce489`** (dist == root, verified)
  - Team: **115,524,497 bytes** (~115.5 MB), MD5 **`2a9603ecaa67ecb9b03513ba1a7df805`** (dist == root, verified)
  - Dist names: `APEX AI MEDIA Admin 1.0.7.exe` / `APEX AI MEDIA Team 1.0.7.exe` (freeze staging `dist/`).

## Contents (Round 34 ka sab + Timecode Mastery v2)
1. **Timecode Mastery v2 (2026-11-28, user order):** transcribe windows ab complete sentences/clauses: MIN 3s, 5s par full stop par roko, agla ~4s sentence apni window, MAX 7s, single >7s sentence comma-split (dono clauses ≥3s) warna whole + flagged. Status/Done line par "TIMECODE MASTERY v2" dikhta hai. G10 EXCEPTION (user-ordered): HOLD loop, extendLastWindowToAudio, placeImageFile, createCapCutDraft, preflight — byte-identical verify (md5 neeche).
2. **Style #18 REALITY 3D + Round 34/33 sab kuch unchanged:** baaki 17 styles + reality3d byte-unchanged (STYLES literal md5 live == r34 freeze, dono builds).

## Verification — GO
- Harness v2 `run-all.js --both` (live source, 2 baar — build ke baad + G10 refresh ke baad): **364 PASS, 0 FAIL, 16 SKIP — GO** dono baar (AUDIO 104, IMAGE-PROMPT 10, IMAGE-TO-VIDEO 20, STUDIO-PRO 26, TEAM 25 + 13 SKIP, UPDATE 15 + 3 SKIP, UPLOAD 26, VIDEO 138).
- Asar verify `~/workspace/apex-agents/verify-asar-r35.js` (extracted asars `/tmp/asar-r35/`, rebuilt exes se): **171 PASS, 0 FAIL** — r34 ke 155 + 16 naye v2 checks (TMV3b v1-string-absent + TMV7–TMV13 ×2 builds: UI copy max 7s, max-10 absent, COMMA-SPLIT, splitClauses, MAXW=7, bundled update.json v2 entry, 3-7s comment). X4 buildWindows identical across builds bhi PASS.
- Focused tests (dono builds, UI-copy fix ke baad dobara):
  - timecode-merge **123/123** (Team + Admin).
  - caption-accuracy **14/14** (Team + Admin) — **0 diff** proof: anarcho comma-split 7 chunks before AND after, 0 diff start/end/text; machiavelli sentence-split 7 chunks, 0 diff; chunk 4 straddles 5.5s split intact (5.08–6.77s); CAP-X3a real v2 split 0–5.5 / 5.5–11; CAP-X3c machiavelli 0–2.0 / 2.0–9.1; Admin == Team 7 chunks 0 diff.
  - draft **10/10 × 2 builds**.
  - style18-reality3d **38/38** (19 per build, real STYLES + buildPrompts vm-eval; T10 other 17 byte-unchanged vs r33 freeze).
- **PROOF CASES (user examples, real buildWindows vm):** anarcho #0-00 11.0s single sentence → 2 windows 0–5.5 / 5.5–11, window 1 ends "dinner,", dono 5.5s, splitSentences=1; machiavelli #0-00 9.1s → 2 windows 0–2.0 / 2.0–9.1, window 2 ke 3 commas intact (no comma-split), 7.1s flagged long; food example 6s alone + next 2 sentences merged; "I didn't think anything of it. Nobody does." ek window me poora.
- G10 CapCut/timing byte-identical (live vs r34 freeze, dono builds; helper `~/workspace/apex-agents/g10-verify.py` — brace-match md5, `python3 g10-verify.py <freeze-dir>`):
  - buildWindows ONLY changed (authorized v2): `0ce25aad1a0df9fc5f6c6dcbb58091a8` → **`ab6e7123245e0abf58e703364db0710d`** (dono builds identical).
  - HOLD loop `33bdced6b23ff8c6e15364e86cf445cf`, extendLastWindowToAudio `1aa6189893f9d40c2e02d045496c7973`, placeImageFile `b67663f9c55a061b5b36643868050ab7`, createCapCutDraft (main.js) `0d9e72e9587bb4e35e8d2937f151ba02`, preflight (capcutVerifySceneTiming) `50b0eac6a74be57f131091ec15923528` — sab identical.
  - motionSceneFor untouched: `c939f6c0c49aee29c4a9b347e43a55ab` live == r34 freeze, dono builds.
  - Scope proof (`diff -rq` live vs r34 freeze, excl. node_modules/dist): sirf **3 files differ per build** — index.html (v2 code + UI copy), package.json (1.0.7), update.json (1.0.7). Aur kuch nahi chheda.
- **Style #18 REALITY 3D untouched:** STYLES literal md5 live == r34 freeze dono builds (`8c7e86b76a878eb773b12900184cf771`); thumbnail dono asars me (S18-4 PASS).
- **G10 BASELINE REFRESH (Round 35, 2026-11-28 — 2026-11-28 wale pattern par):** purana hash `0ce25aad…` → naya `ab6e7123…`, **16 replacements in 12 live files ONLY**: gap5-next-launch/test.js (×2), team-latest-version/test.js (×2), render-speed/test.js (×1), transcribe-guard/patch.py (×1), transcribe-guard/test.js (×1), project-switch/patch.js (×1), project-switch/test.js (×1), groq-429-resilience/patch.py (×1), groq-429-resilience/test.js (×1), transition-apply-all/test.js (×2), transition-apply-all/README.md (×1), caption-preset/test.js (×2). 4 baseline comments "freeze r34 … Round 34 v1" → "freeze r35 … Round 35 v2". `round-34-checklist.md` NOT touched (historical record — purana hash wahi rahega). Refresh ke baad re-run: gap5 **78/78**, team-latest **61/61**, harness **364 PASS / 0 FAIL / 16 SKIP** (dobara GO); transcribe-guard 52/52, project-switch 29/29 (Team; Admin byte-identical S5), groq-429 122/122, transition-apply-all 100/100, caption-preset 143/143.
- Mr Audio agent files: `~/workspace/apex-agents/mr-audio/CHECKLIST.md` M12 ka "Tool-side code change + build (Round 35)" item **[x] DONE** mark kiya (sizes + MD5s + test counts ke saath; rule text nahi badla).

## Drive / GitHub (NOT done — link rule)
- Drive upload NAHI kiya, share NAHI kiya, koi link NAHI diya.
- GitHub v1.0.7 release NAHI banaya; `~/workspace/your_files/apex-update.json` (1.0.7, ready) PUSH NAHI kiya — ye user action hai (release PEHLE, update.json BAAD me).

## Honest gaps
- No Windows live test — headless proof only. Real proof = user's PC test: (1) naya transcribe karo → windows Timecode Mastery v2 rule se aayen (min 3s, 5s par dot par roko, MAX 7s, status line par "TIMECODE MASTERY v2" dikhe, Step 2 sub me "max 7 seconds" dikhe); (2) 11s single sentence comma par 2 windows me toote; (3) captions split ke baad bhi same rahen.
- Naya v2 merge/comma-split behaviour real transcribe par live test nahi hua (VM-only functional tests); anarcho/machiavelli proofs synthetic evenly-paced words par hain.
- Render-speed focused test (`render-speed/test.js`) is round me dobara nahi chalaya — live benches VM par hang karte hain (known dbus flake, r34 me bhi same); harness ke static render checks (R1–R5, VIDEO 138 PASS) pass hain.
- Existing projects must re-transcribe for Timecode Mastery v2 to apply; `-2` suffix depends on the external generator keeping it.
- Admin assets me ek extra file hai (`assets/reality-3d/media-generation-reality-3d-1-1795867534.json`, 631 bytes, media tool ka metadata — Team me nahi hai). Harmless, asar me bundled hai (r34 se same).
- Baaki purane honest gaps Round 34 checklist se same hain (Groq 429 hard quota, CapCut reverse-engineered, update flow ka live PC test pending, Claude credits 0).
