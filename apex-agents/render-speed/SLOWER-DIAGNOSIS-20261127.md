# Render SLOWER — Diagnosis 2026-11-27 12:45–12:50 PST (READ-ONLY, no fix applied)

## User report
- Video: "5 Subtle Signs an Elderly Person May Be in Their Final Year of Life", 16 min.
- Round 30 build (fix wala build hi chal raha hai — user confirmed 12:48).
- ffmpeg EXPORT (Exports popup), 40 min elapsed, only **56%** → ~0.22x realtime.
- Before: 30-min video in 40 min (0.75x). User: "itne time to pehle wala ka nhi laga" — Round 27/28 was faster. **Fix-caused regression, strong signal.**

## Correction: the 56% is NOT the ffmpeg mux
- `runFfmpeg()` (main.js) reports NO progress — it resolves only on process close.
- The 56% is `job.pct` from the renderer loop. Two loops exist:
  - `startRender` (realtime): `pct = wall-clock elapsed / totalDur()`. `totalDur()` = sum of window durations ≈ 960 s for this video (verified: `sceneDur` returns real durations, 0.1 s floor only). At 40 min elapsed, pct would be 100% (done). **Ruled out.**
  - `startFastRender` (WebCodecs): `pct = frames encoded / totalFrames`. 16 min × 30 fps = 28,800 frames; 56% = ~16,128 frames in 2,400 s = **~6.7 fps = ~149 ms/frame**. **This is the job in the screenshot.**
- The ffmpeg mux (`render-mux`) runs AFTER the loop (stream copy, seconds). R3 cannot explain 56%-at-40-min.

## r28 → r30 diff — complete (verified)
### main.js (export/mux): ONLY R3
- Stream-copy path byte-identical (`-c:v copy`, same args).
- libx264 fallback args byte-identical (`veryfast`, crf 18).
- Added: `ffmpegHwEncoderUsable()` probe + HW encoder attempt before libx264 + libx264 retry if the HW attempt fails. Only runs if stream copy fails, and only after the frame loop. **Cannot slow the 56% phase.**

### index.html Fast Render loop: ONLY R1 + R2
- **R1**: Fast Render canvas `{desynchronized:true}` → `{desynchronized:true, willReadFrequently:true}` (CPU raster).
- **R2**: codec `avc1.42001f` → `fastRenderCodec(h)` (1080p → `avc1.640028`); HW probe + `_encHwMode`; `enc.configure` with probed mode (was hardcoded `prefer-hardware`); encoder label in toast/rdName (cosmetic).
- Frame loop body, `drawRenderFrame`, `flushUp`, `_yieldEvery`, `encodeQueueSize>12` wait — **byte-identical**.

## Root cause (prime suspect, high confidence): R1 CPU canvas
- R1 is the ONLY change to the per-frame draw path.
- What a frame does in `drawRenderFrame` (unchanged code, now software-rasterised):
  - Scaled photographic `drawImage` (cover-fit + Ken Burns zoom) with `ctx.filter` (contrast/saturate/sepia — per-pixel software math on 2M pixels).
  - Captions: per-word `fillText` with `shadowBlur=10` (26 for glow) — software blur, notoriously slow in CPU raster.
  - Base-cache canvas is created with DEFAULT `getContext('2d')` (GPU-backed) → every `drawImage(baseCv)` into the CPU canvas forces a full-frame GPU→CPU readback (~8 MB/frame).
  - Ken Burns ON disables the base cache (`renderBaseCacheable` returns false) → full filtered draw EVERY frame.
- Why the VM bench misled: it ran on SwiftShader (no GPU) with a simple gradient test scene. On SwiftShader, a GPU-backed canvas IS software + readback, so CPU canvas won (10.5 → 61 fps). On a real Windows PC with a GPU, the GPU canvas does all of the above on hardware and `VideoFrame` costs one readback (software encoder) or zero (NVENC). The bench's "draw cost unchanged (0.2 ms/frame)" never covered photographic images + filters + Ken Burns.
- **R2's role (second layer):** at 1080p, r28's codec `avc1.42001f` (Baseline L3.1, max 1280×720) made `isConfigSupported` return false → Fast Render silently fell back to the REALTIME path (1x wall-clock; the user's 0.75x). R2's codec fix now lets the fast loop actually run at 1080p — exposing the slow R1 loop where realtime used to run. (At 720p the codec is unchanged, so R1 alone explains a slowdown there.)

## Alternative / contributing factors (not ruled out, need user data)
- **Software encoder bottleneck:** if the toast says `encoder: software`, the encoder is OpenH264 at 1080p / 10 Mbps on the user's CPU — that alone can be 20–100 ms/frame. In that case the bottleneck may be encode, not draw. The toast label decides this.
- **Background-window timer throttle:** the fast loop awaits `setTimeout(0)` every `_yieldEvery` frames and whenever `encodeQueueSize>12`. In a backgrounded/minimised Electron window, `setTimeout` clamps to ~1000 ms. This hits the iteration-based fast loop hard but NOT the wall-clock realtime path — a second R2-interaction. Ask: was the app window minimised/backgrounded during the render? (Loop code identical in r28, so this alone is not the regression.)

## Ruled out
- R3 mux (post-loop), frame loop body, `drawRenderFrame`, `totalDur`/`sceneDur`, `flushUp`/yield/queue-wait (identical in r28), progress % honesty (56% is genuine frame progress).

## Data needed from user (exact list)
1. Toast encoder label: `encoder: GPU` or `encoder: software` (completion toast / rdName line).
2. Export resolution for this job: 1080p / 720p / 2K?
3. Was the app window minimised or in the background during the 40 min?
4. Ken Burns on or off for this project?
5. (Optional) GPU model — Device Manager → Display adapters.

## Fix options (NOT applied — waiting on the data)
- **Option 1 (recommended if toast = GPU):** revert R1 — one line, remove `willReadFrequently:true` from the Fast Render canvas (restore r28 GPU canvas). Keep R2 + R3. On a real-GPU PC this restores hardware draw + zero/one-copy encode.
- **Option 2 (if toast = software / no GPU):** bigger design change — adaptive canvas (measure first ~30 frames, keep the faster canvas) and/or fps-gated fallback to realtime when the fast loop runs below realtime. Needs a design decision; do NOT apply silently.
- Why not fixed now: the VM has no GPU, so no candidate fix is verifiable here — the VM bench measures the opposite regime (SwiftShader). A plain R1 revert is not unconditionally safe on a SwiftShader PC at 1080p (fast loop at ~10 fps < realtime 1x). Real proof is the user's PC: toast seconds + encoder label after the fix.

## Files / evidence
- `~/workspace/apex-agents/render-speed/README.md` (original bench: SwiftShader, simple gradient scene)
- `~/workspace/apex-agents/render-speed/bench.html`, `bench3.html` (decisive combined run)
- Diff: `diff apex-freeze-20261126-r28/team/index.html apex-freeze-20261126-r30/team/index.html` (540 lines; render hunks only R1/R2 + PSL fail-safe), `diff .../main.js` (R3 only)
- G10 CapCut/timing untouched. G11: Video/render area only. No build/upload/share/links made.
