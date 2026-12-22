# R36 Staging — Render docs (Worker 1, Render) — 2026-11-28

Staging file for Mr Video Agent. MERGE into `apex-agents/mr-video/CHECKLIST.md`
(new M23, next free number after M22) and `apex-agents/mr-video/NEVER-AGAIN.md`
(new entries at the end). Do NOT edit those two files from here — another worker
uses them via staging too.

Source: `apex-agents/render-speed/INVESTIGATION-20261128-BACKGROUND.md` (spec),
patch `apex-agents/render-speed/patch-r36-fullfix.py`,
tests `apex-agents/render-speed/test.js` (R36 section, in-memory `--print` + vm).

## M23 — Background render FULL FIX: Chrome par switch karne par bhi render slow na ho (user order 2026-11-28 06:30 PST "Full fix kar do")

**COMMAND:** Full fix — version 1.0.7 hi rahegi (no bump), no build/upload/link is round me.

**APPROACH (decided, source se verify karke):** Hidden BrowserWindow / utilityProcess
(investigation option 4) is round me REJECT kiya — unsafe. `startRender` /
`startFastRender` visible renderer se inseparable hain: S global + DOM (`$`
renderDone/rdName/rdSave, `updateExportQueueUI`, toast, `renderProjectLists`),
`drawRenderFrame` (S + DOM + preloaded images), `canvas.captureStream` +
MediaRecorder + VideoEncoder + AudioContext — sab renderer objects. `S.audioURL` /
`S.musicURL` blob: URLs hain jo doosri window me kaam hi nahi karte; loop move
karne ka matlab hota audio + images IPC se serialise karna aur S ka doosra copy
(projects/windows/extraMedia/captions) sync rakhna — second app instance, loop
move nahi. Isliye MITIGATION STACK (options 1+2+3 + realtime fallback) — har
throttle vector investigation se band hota hai:

**CHECK:**
- [ ] `main.js` `createWindow()` webPreferences me `backgroundThrottling: false` —
      renderer timers + rAF backgrounded/minimised window me bhi chalte rahein.
- [ ] `powerSaveBlocker.start('prevent-app-suspension')` main process me — PER-RENDER
      lifetime (app lifetime NAHI — warna PC idle par bhi awake rehta): renderer
      render start par `apexAPI.renderPsbStart()` maange, render end/fail par
      `renderPsbStop()` chhode; `before-quit` par safety release; start idempotent
      hai (Fast Render → realtime fallback par double-start nahi).
- [ ] Fast loop yields `setTimeout(0)` se NAHI — `apexYield()` (MessageChannel
      postMessage, ~1000ms background clamp se immune); dono yield jagah
      (har `_yieldEvery` frames + `enc.encodeQueueSize>12`) par. `setTimeout(r,0)`
      index.html me kahin nahi bachna chahiye.
- [ ] FPS gate background-aware: `fastRenderShouldBail(..., isHidden)` hidden par
      KABHI bail nahi kare; probe (f=90) + rolling (har 300 frames) checkpoints
      hidden par measurement windows RESET karein, bail nahi — backgrounded probe
      throttle measure karta hai, PC nahi. Visible par gate pehle jaisa hi kaam
      kare (probe < project fps × 1.05 → bail; rolling baaki time > realtime × 1.05
      → bail; `FAST-TOO-SLOW` ×2 abhi bhi).
- [ ] Realtime path: rAF draw loop hidden par `setTimeout(draw, 1000/fps)` timer
      par gire. Timer khud ~1000ms clamp hota hai, isliye background realtime
      ~1 draw/sec karega — par `el` wall-clock hai, isliye render schedule par
      FINISH hoga (MediaRecorder chalta rehta hai), rAF jaisa zero progress nahi.
- [ ] PSB wiring: `apexRenderPsb(true)` ×2 (startRender + startFastRender),
      `apexRenderPsb(false)` ×3 (realtime done + realtime `_srFail` + fast done).
      Fast-render catch me stop NAHI — catch `failBack` → `startRender` karta hai
      jo blocker dobara (idempotent) start karta hai aur apne end par chhodta hai.
- [ ] G10 untouched: `buildWindows`, `placeImageFile`, `extendLastWindowToAudio`,
      `buildCapChunks`, `createCapCutDraft` — md5 same (patched text par bhi check).
- [ ] **Pass:** focused test `render-speed/test.js` R36 section — patch IN MEMORY
      apply hota hai (`patch-r36-fullfix.py --print`, kuch write nahi hota), phir
      patched text par checks: backgroundThrottling, powerSaveBlocker, apexYield ×2,
      gate hidden/vm tests, realtime fallback marker, PSB counts, G10 md5, syntax
      (patched main/preload/inline scripts) + vm me `apexYield` <500ms (MessageChannel
      aur setTimeout-fallback dono) + harness GO + regressions. **Fail:** koi bhi
      R36 check fail, ya `setTimeout(r,0)` bache, ya gate hidden par bail kare, ya
      G10 md5 badle.
- [ ] **Manual PC test (user — headless ka replacement nahi):** 16-min project Fast
      Render karo → render chalte hi Chrome par switch karo (window minimise bhi
      karke dekho) → render waapis aane par utni hi der me complete hona chahiye
      jitni foreground me hoti (toast seconds compare karo); realtime (normal)
      render par bhi switch karo — render rukna nahi chahiye, finish hona chahiye.
      GPU PC par toast me `encoder: GPU|software` label pehle jaisa hi aaye.

## NEVER-AGAIN entries (merge at end of NEVER-AGAIN.md)

- **2026-11-28 — Background render throttle (user report, investigation
  INVESTIGATION-20261128-BACKGROUND.md).** Fast Render loop renderer me
  `setTimeout(0)` yield karta tha (har 15/30/60 frames + encoder queue >12 par);
  backgrounded window me Chromium setTimeout ko ~1000ms par clamp kar deta hai →
  ~1 fps. Realtime path rAF par tha jo hidden page par bilkul nahi chalta → zero
  progress. Round 33 fps gate background me bail karke realtime (rAF) par bhej
  deta tha → render freeze. `powerSaveBlocker` / `backgroundThrottling` /
  `document.hidden` — teeno 0 hits the (koi mitigation nahi tha).
- **Fix (2026-11-28, Team + Admin, patch `apex-agents/render-speed/
  patch-r36-fullfix.py`, v1.0.7, no bump):** (1) `backgroundThrottling:false`
  (createWindow webPreferences). (2) `powerSaveBlocker` per-render lifetime +
  IPC (`apex-render-psb-start/stop`, preload `renderPsbStart/Stop`) + before-quit
  release. (3) `apexYield()` MessageChannel yield, dono fast-loop yields par.
  (4) FPS gate background-aware — hidden par kabhi bail nahi, checkpoints windows
  reset karte hain. (5) Realtime rAF → `setTimeout(draw, 1000/fps)` jab hidden
  (wall-clock `el` se schedule par finish). Hidden-window move REJECT kiya:
  render code S/DOM/blob-URL se inseparable hai — doosri window matlab second app
  instance, ek round me unsafe.
- **Lesson (hamesha yaad rakho):** (1) Background behaviour VM par measure nahi
  hota — headless + code verification hi proof hai yahan; asli proof user ke PC
  par hai. (2) Koi bhi fps/speed gate jo background me measure kare, throttle ko
  PC ki slowness samajh kar galat decision lega — gate ko hamesha `document.hidden`
  se aware rakho, ya measurement ko hidden par pause/reset karo. (3) `setTimeout(0)`
  background me 0ms nahi hota — jo bhi loop us par yield karta hai, background me
  freeze/slow hoga; yield ke liye MessageChannel (ya backgroundThrottling:false)
  chahiye. (4) Per-render resource (powerSaveBlocker) ko render ke saare exit
  paths (done + fail + fallback) par chhodna hai — ek rasta chhoota to blocker leak
  hoga aur PC awake rahega.
- **Permanent test:** CHECKLIST M23 + `render-speed/test.js` R36 section
  (in-memory `--print` patch + vm: gate hidden never bails, apexYield <500ms).
- **Known gap (fix nahi kiya — VM limit):** Background speed ka koi live proof
  nahi hai is VM par (headless; minimise/background ko measure nahi kar sakte).
  Realtime background path ~1 draw/sec hi karega (setTimeout clamp) — finish
  on-time hoga par us stretch me video choppy frames se bharega; Fast Render hi
  background-proof path hai. Live PC test user ka hai (M23 manual test dekho).
