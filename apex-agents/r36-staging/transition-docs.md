# Round 36 — Transition docs (Worker 3, Mr Video transitions)
**Staging file — merge into Mr Video CHECKLIST.md / NEVER-AGAIN.md by the parent.
Do NOT edit those files from here. Version stays 1.0.7. No build / upload / link.**

Patch: `~/workspace/apex-agents/transition-apply-all/patch-r36.py`
Tests: `~/workspace/apex-agents/transition-apply-all/test.js` (140/140 PASS)
Investigation: `~/workspace/apex-agents/transition-apply-all/INVESTIGATION-20261128.md`

## CHECKLIST — M17 additions (append to M17)

- [ ] **Details panel → Animation tab (`data-detanim`) applies to ALL scenes now**
      (Round 36 fix — the Round 32 patch missed this 5th pick path). Pick routes
      through `setSceneTrans(p, ED.idx, id)` + one-shot scope revert + toast
      "Animation: X - applied to all N scenes" (Admin `index.html:5421-5423`,
      Team `:5392-5394`). `wireDetails()` has no `key` in scope, so no
      `refreshPanel(key)` call — `showScene(ED.idx)` only, as before.
- [ ] **'violet' mapping fixed:** the "Slide In" button (`data-detanim="violet"`)
      set `transFx='violet'` (Violet Strips) while `p.transition='slide'` — it now
      sets `'slideleft'`, what the label says. "Violet Strips" is still pickable
      from the Transitions panel fxgrid. No `p.transFx=b.getAttribute('data-detanim')`
      writer remains anywhere.
- [ ] **'Dynamic Auto' card toast is honest now:** picking it toasts
      "Transition: Dynamic Auto — a different transition on every scene"
      (Admin `index.html:5772`, Team `:5744`) — never "applied to all N scenes".
      Behaviour unchanged: `effectiveTransFx` still returns `pool[idx % pool.length]`
      for `'dynamic'` (deterministic per-scene cycle: scene 0 slowfade, 1 zoomin,
      2 lightning, 3 glare, …). One-shot scene-only pick keeps its suffix.
- [ ] **RANDOM ON warning toast (warning ONLY — no behaviour change):** picking a
      transition while `p.transRandom` is true appends "— RANDOM is ON: preview
      varies per scene, export uses this pick" to the SAME toast (a second
      `toast()` call would hide the first — `toast()` replaces text). Covered
      paths: `data-tfx` (except Dynamic Auto — already per-scene by design),
      `data-trans`, `data-detanim`, `spApplyFade` / `spFadeSlow` / `spFadeVSlow`.
      RANDOM is NOT auto-turned off; camera-dynamic ↔ `transRandom` coupling
      untouched (user decision still pending).
- [ ] **M22 verified — see M22 section below.**
- **Pass:** `transition-apply-all/test.js` 140/140 (old 100 + new 40: T14 detanim ×7,
  T15 Dynamic Auto ×3, T16 RANDOM ×5, T17 M22 ×3, per build + 4 new cross-build
  needles) + G10 md5 unchanged (all 5 functions, both builds) + all script
  blocks compile.
- **Fail:** detanim pick leaves any override, Dynamic Auto toast claims apply-all,
  RANDOM pick shows no warning, or G10 md5 changes.
- **Regression:** 2026-11-28 06:17 — user: "transition me ek baar click karne par
  Apply All nahi ho raha hai". Root causes: (1) Details-panel `data-detanim`
  handler wrote `transFx` directly, never cleared `sceneTrans` — override scenes
  kept their old transition; (2) RANDOM ON (every Studio Pro project starts with
  it — camera defaults to Dynamic Auto Mix) makes Play Preview show a random
  transition per scene while the pick itself was correct; (3) 'Dynamic Auto'
  toast claimed apply-all while the result is per-scene by design. NEVER-AGAIN
  entries below.

## CHECKLIST — M22 verification result (append to M22)

- [x] **VERIFIED 2026-11-28 (Round 36, Worker 3) — M22 already-correct, NO code
      change needed.** Proof (test.js T17, both builds):
  - Static: `placeImageFile`, `setAudio`, `extendLastWindowToAudio`,
    `buildWindows` (real functions extracted from `index.html`, vm-checked)
    contain ZERO references to `transFx` / `sceneTrans` — image-place and
    audio-set code cannot reset the transition. The only writers of
    `transFx`/`sceneTrans` anywhere are: `newProjectObject` defaults
    (slowfade / scope `'all'`), `fixProj` defaults (null-only), `setSceneTrans`
    (pick paths), Studio Pro build (dropdown + scope `'all'`), `data-detanim`
    (fixed this round), fade buttons (slowfade + clear + scope `'all'`), and
    `spClearSceneTrans` (deletes one override).
  - Behavioural: fresh project via real `fixProj({})` → `transFx='slowfade'`,
    `transScope='all'`, `sceneTrans={}`, `transRandom=false`; every scene 0–4
    resolves to `'slowfade'` via real `sceneTransOf` AND real
    `effectiveTransFx` on BOTH paths (deterministic Fast Render/CapCut path
    and non-deterministic preview path).
  - So: images + audio set → Slow Fade is active on every cut with zero
    clicks. The rule holds by default; only a user pick changes it (M17).
- [ ] Manual PC test (user — headless ka replacement nahi): images + audio set
      karo, transition card ko haath mat lagao, preview chalao — har cut par
      Slow Fade dikhna chahiye.

## NEVER-AGAIN entries (append to Mr Video NEVER-AGAIN.md)

### 2026-11-28 — Details-panel pick path missed by the Apply All patch
Round 32 patched four transition pick paths and missed the fifth: Details panel
→ Animation tab (`data-detanim`, `wireDetails()`). It wrote `p.transFx` directly,
never cleared `sceneTrans`, never touched scope — so override scenes ignored the
pick and the user saw "Apply All nahi ho raha". RULE: a "pick applies to all"
fix must enumerate EVERY pick path by grepping `transFx=` writers, not by
patching the panel you know about. The writer list is the checklist: after any
transition fix, `grep -n "transFx\s*=" index.html` must show no direct writer
outside `setSceneTrans` / defaults / Studio Pro build / fade buttons.
Test T14g enforces it (`p.transFx=b.getAttribute('data-detanim')` count = 0).

### 2026-11-28 — A toast that describes the data model while the preview shows something else
With RANDOM ON, the pick DID land (transFx set, overrides cleared, export
correct) but Play Preview showed a random transition per scene — the toast
"applied to all N scenes" was true about the model and false about what the user
saw. Same shape for 'Dynamic Auto': toast claimed apply-all, result is per-scene
by design. RULE: every apply-all toast must also be true about the preview. If a
mode makes the preview vary (RANDOM ON, Dynamic Auto), the toast must say so in
the same message — never a second toast (toast() replaces text). Tests T15/T16
enforce both wordings.

### 2026-11-28 — Button label ≠ transition id ('violet' / "Slide In")
The Details "Slide In" button carried `data-detanim="violet"` — it applied
Violet Strips while `p.transition` said slide. A label and its id must agree;
when they don't, the label wins and the id is fixed (here: `'slideleft'`).
RULE: when adding a pick button, check the id against TRANS_FX + the
`p.transition` fallback mapping in the same edit, and add a test that asserts
the resulting `transFx` (T14c does this for Slide In).

### 2026-11-28 — M22 auto-apply: verify before "fixing"
Before changing image/audio code for M22, the writer-grep + T17 proof showed the
default (Slow Fade + scope 'all') already satisfies auto-apply and no
image/audio function touches transition state. RULE: for "X should happen
automatically" reports, first prove with a writer-grep + behavioural test whether
the default already does it — do not change working code to "fix" a correct
default.
