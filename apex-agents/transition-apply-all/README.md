# TRANSITION APPLY ALL — 2026-11-28

User order 2026-11-27 23:28 PST: "jab koi ek transition select kare to Apply All
par set hona chahiye ek saath" — picking a transition in the Make Video editor
must apply it to ALL scenes at once. Mr Video Agent's area (Make Video editor
+ CapCut). NO build/upload/share/links — source patch + verify only.

## Root cause (verified from code, not guessed)

Transitions panel ka default scope `'scene'` tha (`fixProj` + project literal
dono me). Card pick `setSceneTrans` se sirf `sceneTrans[ED.idx]` set karta
tha — "All Scenes" pehle tap karna padta tha. Doosra, latent jhooth:
`spApplyFade` / `spFadeSlow` / `spFadeVSlow` ke "applied to all cuts" toast
ke bawjood `sceneTrans` clear hi nahi karte the — per-scene overrides
chup-chap bach jate the.

## Fix (9 anchors, dono builds, `patch.py` — fail-closed, har anchor exactly once)

1. Project literal default `transScope:'scene'` → `'all'`.
2. `fixProj`: scope migrate — saved `'scene'` load par `'all'` ho jata hai.
   `sceneTrans` entries migrate me NOT erased (sirf mode badalta hai).
3. Panel note: "Pick a transition - it applies to ALL scenes at once..."
   (effects panel ka per-scene note untouched — alag panel hai).
4. `data-trans` (old Cut/Fade/Slide/Zoom) pick: apply-all + toast
   "Transition: X - applied to all N scenes".
5. `data-tfx` (fxgrid cards) pick: apply-all + toast.
6-8. `spApplyFade` / `spFadeSlow` / `spFadeVSlow`: ab sach me
   `sceneTrans={}` clear karte hain (+ scope `'all'`).
9. Studio Pro `spTrans` dropdown: `p.transScope='all'` add (sceneTrans pehle
   se clear karta tha).

## Per-scene override — KEPT (one-shot, not removed)

- "This Scene Only" tap karke pick karo to sirf us scene par lage, global
  untouched. Uske baad scope apne aap `'all'` par wapas aata hai — agli
  pick phir apply-all hoti hai.
- "Clear this scene's transition" button override hatakar global par wapas
  le aata hai.
- Existing per-scene overrides migrate se erase NAHI hote — sirf tab clear
  hote hain jab user All Scenes scope me koi transition pick kare.

## Propagation (kuch aur badla nahi — isiliye G10-safe)

Fast Render + CapCut draft dono `effectiveTransFx(p, idx)` → `sceneTransOf`
se padhte hain (per-scene override, warna global `p.transFx`). `p.transFx`
set + `sceneTrans` clear karne se value apne aap dono jagah pahunchti hai.
CapCut mapping (slowfade → Fade In, etc.) untouched. Timing code untouched.

## Verification

- Focused test `test.js`: **100/100 PASS** (real handler bodies vm me
  chalakar — apply-all, one-shot override, next-pick revert, fade buttons,
  new-scene fallback, Fast Render + CapCut value propagation, G10 md5 vs
  freeze r30, Admin==Team).
- Harness v2 `node run-all.js --both`: **294 PASS, 0 FAIL, 10 SKIP — GO**
  (pehle 282; +12 = TRANS-M1..M6 x 2 builds).
- Regressions (live builds): panels 88/88, Studio Pro 36/36, Edge 92/92,
  merge 61/61 + draft 10/10, guard 52/52, render-speed 59/59,
  project-switch Team 29/29 + Admin 28/28, team-gaps 61/61,
  usage-username 43/43 — sab 0 FAIL.
- G10 md5s freeze r30 se byte-identical (buildWindows, placeImageFile,
  extendLastWindowToAudio, buildCapChunks, createCapCutDraft).
- NOTE: G10 baseline pehle galat nikla tha (one-liner braceEnd me regex
  handling nahi thi — buildWindows/createCapCutDraft ke galat md5 aaye).
  Sahi md5 (regex-aware braceEnd, freeze r35 se verify — Round 35 refresh 2026-11-28, pehle freeze r30 se verify tha):
  buildWindows `ab6e7123245e0abf58e703364db0710d`,
  createCapCutDraft `e8774a8850d57973920cd23e5d0ab64b` (dono builds same — Round 38-fix M29+M30 authorized change, 2026-11-28; old `0d9e72e9…` superseded).
  Test.js me yehi sahi baseline hai.

## Honest gaps

- Live PC test pending — asli proof user ke PC par: Transitions panel me
  koi transition pick karo → saari scenes par wahi dikhe (preview me scene
  badal-badal kar), Fast Render + CapCut draft me bhi wahi aaye.
- `transRandom` ON ho to har cut par random transition aati hai — apply-all
  us mode me kaam nahi karta (by design).
- Effects (`fxScope`) ka default abhi bhi `'scene'` hai — user ne sirf
  transition ke liye bola tha, effects ko haath nahi lagaya.
- Docs: Mr Video CHECKLIST M17 + NEVER-AGAIN entry (2026-11-28).
