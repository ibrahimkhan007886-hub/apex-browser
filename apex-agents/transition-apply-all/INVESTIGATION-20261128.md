# Transition Apply All — Investigation 2026-11-28

**User report (2026-11-28 06:17 PST):** "transition me ek baar click karne par Apply All nahi ho raha hai"
— clicking a transition ONCE does not apply it to all scenes.

**Verdict: BUG IS REAL, but NOT in the main Transitions panel.** The Rounds 32+ fix
is intact in all four paths it touched. The failure lives in (1) a fifth pick path
the patch missed — the Details panel Animation tab — and (2) a by-design behaviour
(RANDOM / 'Dynamic Auto') that makes the preview contradict the "applied to all"
toast. Which one bit this user is UNVERIFIED — the report has no version, panel,
transition name, or RANDOM state. Questions for the user are at the bottom.

Scope of this investigation: read-only. Patch + test.js + Mr Video CHECKLIST M17
read; live source `apex-admin-build/index.html` + `apex-team-build/index.html`
read line-by-line for every transition path. No code changed, no test re-run
(Round 35 build is in flight — verification is by direct code reading, not by
re-running test.js against a possibly mid-write file). Test last verified
100/100 at ship (Rounds 32–34).

## Per pick-path — one line each

| # | Pick path | File:line (Admin / Team) | Verdict |
|---|-----------|--------------------------|---------|
| 1 | Transitions panel fxgrid cards (`data-tfx`) | L5772 / L5744 | ✅ WORKS — scope all → `transFx` + `sceneTrans={}`; one-shot revert; toast with count |
| 2 | Old Cut/Fade/Slide/Zoom (`data-trans`) | L5708 / L5680 | ✅ WORKS — same apply-all logic + toast |
| 3 | Slow Fade buttons (`spApplyFade` / `spFadeSlow` / `spFadeVSlow`) | L5775+ / L5747+ | ✅ WORKS — really clear `sceneTrans` + scope all now |
| 4 | Studio Pro transition dropdown (`spTrans`) | L4983 / L4954 | ✅ WORKS — `p.transFx=tr; p.sceneTrans={}; p.transScope='all';` |
| 5 | **Details panel → Animation tab (`data-detanim`)** | **L5420 / L5391** | ❌ **BROKEN — sets `transFx` only; never clears `sceneTrans`, never touches scope** |
| 6 | Scope toggle (`data-trans-scope`) | L~5772 (same block) | ✅ WORKS — sets scope + toast |
| 7 | Clear-this-scene (`spClearSceneTrans`) | — | ✅ WORKS (test T10) |

## Confirmed root cause #1 — Details panel `data-detanim` (REAL CODE GAP, patch missed it)

Location: `wireDetails()`, Admin `index.html:5420`, Team `index.html:5391`.
Buttons (Details panel → Animation tab, `#detAnim`): None (`cut`), Fade In
(`slowfade`), Zoom In (`zoomin`), Slide In (`violet`).

Exact handler (identical in both builds):
```js
d.querySelectorAll('[data-detanim]').forEach(function(b){b.addEventListener('click',function(){
  var p=ensureProject(); p.transFx=b.getAttribute('data-detanim');
  if(p.transFx==='cut')p.transition='none';
  else if(p.transFx==='slowfade')p.transition='fade';
  else if(p.transFx==='zoomin')p.transition='zoom';
  else p.transition='slide';
  toast('Animation: '+b.textContent.trim()); showScene(ED.idx);
});});
```

What is wrong: it writes `p.transFx` directly instead of going through
`setSceneTrans()`. It never clears `p.sceneTrans` and never sets scope.
Consequence: any scene that has a per-scene override — set earlier via
"This Scene Only", or carried in a saved project — KEEPS its old transition
after a Details-panel pick. The user clicks once, the global changes, the
override scenes do not. That is exactly "ek baar click karne par Apply All
nahi ho raha". The toast does not lie here (it only says "Animation: X"),
so the user gets no warning either.

Side note: the 'violet' button sets `transFx='violet'` but `p.transition='slide'`
— inconsistent mapping, pre-existing, minor.

## Confirmed root cause #2 — RANDOM ON makes the editor preview show a different transition on every scene

`effectiveTransFx(p, idx, deterministic)` (Admin L5032 / Team L5003):
```js
var pool=['slowfade','zoomin','lightning','glare','zoomout','ray','dissolve','wipe','spin','flash'];
if(p.transRandom&&!deterministic)return pool[Math.floor(Math.random()*pool.length)];
```

Callers:
- **Play Preview (`playScene`, Admin L5466): `effectiveTransFx(p, ED.idx, false)`**
  — NON-deterministic. With RANDOM ON, every scene previews a RANDOM transition.
- Fast Render (`drawRenderFrame`, Admin L6158): `effectiveTransFx(project, idx, true)`
  — deterministic, respects the pick.
- CapCut draft (Admin L6055): `effectiveTransFx(p,_pi,true)` — deterministic,
  respects the pick.

So with RANDOM ON: the pick DOES land in the data model (transFx set,
overrides cleared, toast "applied to all N scenes" is technically true),
but Play Preview shows a different random transition on each scene. The user
watches the preview and concludes Apply All failed. Export would actually be
correct — the preview is the liar here, not the pick.

How RANDOM gets turned on WITHOUT the user knowing:
- Studio Pro Build (Admin L4988 / Team L4959): `p.transRandom=(cam==='dynamic')`.
  The Camera Motion dropdown (`spCam`) defaults to its FIRST option,
  `✨ Dynamic Auto Mix` (`value="dynamic"`). **Every Studio Pro-built project
  therefore starts with RANDOM ON unless the user changes the camera.**
- The Transitions-panel RANDOM toggle (`spTransRandom`, Admin L5602) does show
  the state and toasts "RANDOM ON — a different transition on every cut" when
  tapped — but nothing connects that to "your pick will not show in preview",
  and the panel note still says "Pick a transition - it applies to ALL scenes
  at once" while RANDOM is on.

## Confirmed case #3 — 'Dynamic Auto' fxgrid card (misleading toast, by design)

`TRANS_FX` contains `{id:'dynamic', name:'Dynamic Auto'}` — a pickable card.
Picking it sets `transFx='dynamic'` (scope all, overrides cleared) and toasts
"Transition: Dynamic Auto - applied to all N scenes". But `effectiveTransFx`
returns `pool[idx % pool.length]` for `'dynamic'` — a DIFFERENT transition per
scene, deterministically cycling. The toast claims apply-all; the result is
per-scene variety by design. If the user clicked this card expecting one
transition everywhere, they would report exactly this bug.

## Hypotheses (a)–(e) — verdicts

- **(a) transRandom ON blocks the pick — CONFIRMED as a real mechanism**
  (root cause #2). Whether it is THE cause for this user: UNVERIFIED — need
  the RANDOM toggle state / whether the project came from Studio Pro.
- **(b) Saved project with `transScope='scene'`, migration not running — RULED OUT.**
  `fixProj` (Admin L4137 / Team L4108) sets `p.transScope='all'` UNCONDITIONALLY
  on every `ensureProject()` call; `newProjectObject` also defaults to `'all'`.
  Saved per-scene overrides are deliberately NOT erased by migration — but the
  next apply-all pick clears them (paths 1–4). Note: opening a saved project
  and NOT picking anything leaves old overrides in place — that is the designed
  behaviour, not a bug.
- **(c) A picker path the patch missed — CONFIRMED.** `data-detanim`
  (root cause #1). It is the only transition pick path outside the patch.
- **(d) sceneTrans re-populated after clearing — RULED OUT.** The ONLY writer
  of `sceneTrans[idx]` anywhere in either index.html is `setSceneTrans` itself
  (Admin L5009 / Team L4980). No render/preview/showScene path re-populates it.
- **(e) Toast says "applied to all" while sceneTrans is NOT cleared — RULED OUT
  for paths 1–4 + fade buttons + spTrans** (all clear before toasting).
  **CONFIRMED misleading for the 'Dynamic Auto' card** (#3) and effectively for
  RANDOM ON (#2: toast true about the data model, false about what the preview
  shows).

## Old-build possibility — UNVERIFIED

If the user is on a pre-Round-32 build (e.g. the Round 30 Team exe that was
forwarded to the team), the Apply All fix is not in their build at all and the
old behaviour (default scope `'scene'`) is exactly what they would see.
Need the version: exe file name, or Settings → version.

## Proposed fix (no code yet — Mr Video's area)

1. `wireDetails()` `data-detanim` handler (Admin L5420 / Team L5391): route the
   pick through `setSceneTrans(p, ED.idx, id)` + the one-shot scope revert +
   "applied to all N scenes" toast, mirroring the A5 `data-tfx` handler.
   Also fix the 'violet' mapping inconsistency while there.
2. RANDOM (needs a user decision — do not guess): either (i) picking a
   transition while RANDOM is ON toasts a warning ("RANDOM ON — preview will
   vary, export uses the pick"), or (ii) picking a transition auto-turns RANDOM
   OFF, or (iii) leave as is. Separately: decouple Studio Pro camera
   'dynamic' from `transRandom`, or label the camera option so the coupling is
   visible ("Dynamic Auto Mix — also randomises transitions").
3. 'Dynamic Auto' card: toast should say "Dynamic Auto — a different
   transition per scene" instead of "applied to all N scenes".
4. Regression tests to add to `transition-apply-all/test.js`: detanim pick
   clears overrides; RANDOM ON preview path returns random (documented) while
   the deterministic path returns the pick; dynamic-card toast text.

## What is needed from the user (do not guess)

1. App version — which Round (exe file name, or Settings → version)?
2. Which panel — Transitions panel cards, or Details panel → Animation tab
   (None / Fade In / Zoom In / Slide In)?
3. Which transition name was picked?
4. Is the RANDOM toggle ON in the Transitions panel?
5. Did the project come from Studio Pro Build (camera left on Dynamic Auto Mix)?
