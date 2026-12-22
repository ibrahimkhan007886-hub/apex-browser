# Render Issues — Investigation 2026-11-28 (READ-ONLY, no fix applied)

Two user reports, 2026-11-28 06:24 PST (Mr Video Agent's area). Live source checked:
`~/workspace/your_files/apex-admin-build/` (+ Team spot-check — same logic, same gaps).
Line numbers below are Admin `index.html` unless noted (`main.js` where stated).

## Report A — Render slows down when the user switches away from the app (to Chrome)

### Root cause: CONFIRMED — the frame loop lives in the renderer and awaits throttled timers

- **Fast Render** (`startFastRender`, index.html:6490) runs in the **renderer process**.
  Its frame loop (index.html:6599 `for(var f=0; f<totalFrames; f++){`) awaits a
  `setTimeout(0)` yield **every `_yieldEvery` frames** (index.html:6622) and again
  **whenever `enc.encodeQueueSize>12`** (index.html:6624).
  `_yieldEvery` = 60 / 30 / 15 by CPU cores (index.html:6587).
- Chromium **clamps `setTimeout` to ~1000 ms in occluded / minimised / backgrounded
  windows**. Every yield then costs up to 1 s instead of ~0 ms:
  - At `_yieldEvery=30`, the yield alone caps throughput near ~30 frames per 1 s+
    (before draw + encode cost).
  - If the encoder queue backs up (`encodeQueueSize>12` — slow/software encoder,
    heavy scenes), **every frame** hits the 1 s clamp → **~1 fps**.
  - That is the slowdown the user sees when he switches to Chrome.
- **Realtime path is worse:** `startRender` (index.html:6306) draws via
  `requestAnimationFrame(draw)` (index.html:6424). **rAF does not fire at all while
  the page is hidden/minimised** — a realtime render makes zero progress in the
  background.
- **Interaction with the Round 33 adaptive fix (makes it worse):** the fps gate
  (`fastRenderShouldBail`, probe at f=90 + rolling check every 300 frames) measures
  fps with `performance.now()`. If the user backgrounds the window during the
  probe, measured fps collapses → gate throws `FAST-TOO-SLOW` → falls back to
  **realtime (rAF) — which is paused while backgrounded** → the render effectively
  freezes until the user returns to the app. The gate's own comment lists
  "background-window setTimeout clamping (~1000ms)" as a covered regime, but its
  bail destination is itself background-broken.
- **Nothing mitigates this today (verified by grep, both builds):**
  - `powerSaveBlocker`: **0 hits** in index.html and main.js (Admin + Team).
  - `backgroundThrottling`: **0 hits** anywhere.
  - `document.hidden` / `visibilitychange` / `document.visibilityState`: **0 hits** —
    the app never detects being backgrounded.
  - `main.js` `createWindow()` (main.js:682): `webPreferences` has only
    `preload / contextIsolation / nodeIntegration / sandbox` — no
    `backgroundThrottling:false`.
- The toast even promises the opposite: "Render started in the background — press
  New Project to make another video, the render keeps running" (`startRender`).
  That promise is false while the window is minimised/backgrounded.

### Fix options for A (not applied — needs a decision + PC test)

1. **`backgroundThrottling: false` + `powerSaveBlocker` in main.js (recommended,
   cheapest).** One-line `webPreferences` change keeps renderer timers and rAF
   firing while backgrounded; `powerSaveBlocker.start('prevent-app-suspension')`
   during a render stops the OS suspending the app. Trade-offs: the whole renderer
   stays unthrottled while backgrounded (more CPU/battery while a render runs);
   needs the user's PC to verify (this VM is headless — background behaviour
   cannot be measured here).
2. **Non-throttled yield in the fast loop.** Replace the `setTimeout(0)` yields
   with a `MessageChannel` postMessage yield (not subject to the 1 s timer
   clamp). Trade-off: still renderer-bound; does not fix the realtime rAF path.
3. **Make the fps gate background-aware.** Do not bail to realtime while
   `document.hidden`; pause the probe while hidden and resume measurement when
   visible. Small change; prevents the worst case (bail → frozen realtime) but
   does not speed up the backgrounded fast loop itself. Pairs with option 1.
4. **Move rendering out of the visible window** (hidden BrowserWindow /
   `utilityProcess` with `backgroundThrottling:false`). Most robust — the render
   runs independent of the visible window's occlusion state. Biggest change;
   needs a design decision (VideoEncoder + canvas + IPC progress).

## Report B — After a render finishes, the circular progress indicator stays; it should disappear on its own

### Root cause: CONFIRMED — by design, not a missing hide call

- The "circle" is `#exportCircle` (index.html, markup near the header; styled with
  `conic-gradient` at 100% = full gold ring).
- `updateExportQueueUI()` (index.html:5889) controls it:
  - index.html:5893 — comment: "Circle: visible whenever any export exists
    (active/queued/done/failed) — **never auto-hides while queue has jobs**."
  - index.html:5895 — `circle.classList.toggle('hidden', !jobs.length);`
  - On done it shows label "Done" + 100% and **stays**.
- Jobs leave `S.renderJobs` **only by user click**: "✕ Dismiss" on done/failed jobs
  (button index.html:5914; handler index.html:5942–5943 filters the job out) or
  "✕ Cancel" on queued jobs (index.html:5941). There is **no auto-removal, no
  timeout, no auto-dismiss** anywhere.
- `exportJobDone()` (index.html:5880) calls `updateExportQueueUI()` but does not
  remove the job — so after completion the circle sits at "Done 100%" forever
  until the user dismisses it. That is exactly the user's complaint.
- **Design constraint for the fix:** the circle is the **only entry point** to the
  Exports panel — its click toggles `S._eqPanelOpen` (index.html:5934); the panel
  close button only sets it `false` (index.html:5937); no header button opens the
  panel. The Save / Download button for a finished export lives in the panel row.
  If the circle auto-hides, the user loses the only way to reach Save/Download
  for that export (unless the panel is already open).

### Fix options for B (not applied — needs a decision)

1. **Auto-hide the circle a few seconds after done (e.g. 5–8 s), but keep the job
   in the queue** — and make sure the Exports panel stays reachable (e.g. keep the
   circle's click target, or add a header "Exports" button first). Simplest match
   to the user's expectation.
2. **Auto-dismiss done jobs after a delay** — also removes the Save/Download row;
   only safe if the file is already saved to disk / the toast links to it.
3. **Keep the circle, change its done state** — show a checkmark and fade it out
   after ~8 s, reappearing on the next render. Cosmetic; same reachability
   question as (1).

## What is still needed from the user

1. **Report A:** minimised the window, or just switched to Chrome (window still
   visible behind)? Which render — Fast Render or normal? Which project / how long?
   (Decides whether the throttle hits the `setTimeout` yields, the rAF path, or
   the fps-gate bail.)
2. **Report B:** after the circle stays on "Done 100%", is the Save / Download
   button the reason he keeps the panel — i.e. should the circle hide only after
   he has saved/downloaded, or always a few seconds after done?
3. **Fix decision for A:** option 1 (backgroundThrottling off + powerSaveBlocker)
   is the recommended first step; option 4 (render outside the visible window)
   is the full fix. Both need a live PC test — the VM cannot verify background
   behaviour.

## Files / evidence
- `~/workspace/apex-agents/render-speed/SLOWER-DIAGNOSIS-20261127.md` (background
  throttle was listed NOT RULED OUT, 2026-11-27).
- `~/workspace/apex-agents/render-speed/patch-render-fix2.js` (Round 33 adaptive
  fix — fps gate + adaptive canvas).
- Mr Video CHECKLIST M15 (render speed v1) + M19 (adaptive fix).
- Team build verified identical for all quoted points (loop yields, circle
  comment, FAST-TOO-SLOW ×4, no powerSaveBlocker / backgroundThrottling).
- G10 CapCut/timing untouched. No code, tests, or other agents' files touched.
