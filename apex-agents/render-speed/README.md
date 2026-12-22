# Render Speed Fix — 2026-11-27

User order 10:12 PST: 30-min video took **40 min to render (0.75x realtime)**.
Standing ask (2026-11-26): render must run at graphics-card speed (hardware encoder).

## Diagnosis (measured, headless Electron 33, 1920×1080, 240 frames)

| Test | Result |
|---|---|
| Draw only (`drawRenderFrame` shape) | 0.16 ms/frame (6201 fps) — NOT the bottleneck |
| Draw + filter | 0.07 ms/frame — NOT the bottleneck |
| Caption cached vs per-word shadow | 0.02 vs 0.16 ms/frame — negligible, NOT fixed |
| `new VideoFrame(canvas)` alone | 0.01–0.03 ms/frame — NOT the bottleneck (bench1's 37.74 ms was a first-run warm-up artifact; bench2/bench3 reproduced 0.01 ms) |
| Encode only, prefer-software, corrected codec | 5.6 ms/frame (178 fps) |
| **Combined draw + VideoFrame + encode, DEFAULT canvas** | **94.94 ms/frame = 10.5 fps — THE bottleneck** |
| **Combined, `willReadFrequently:true` canvas** | **16.28 ms/frame = 61.4 fps** |
| **Combined, patched shape (live test, `test.js`)** | **12.63 ms/frame = 79.2 fps** |

Mechanism: the Fast Render canvas was GPU-backed, so every frame forced a
GPU→CPU readback + pipeline flush between draw and encode. A CPU-rasterised
canvas (`willReadFrequently:true`) keeps draw + readback + encode on CPU.

Second bug: codec was hardcoded `avc1.42001f` = H.264 Baseline **Level 3.1**
(max frame 1280×720). At 1080p `VideoEncoder.isConfigSupported` returns
**false** → Fast Render silently fell back to realtime render. (At 720p the
same codec is supported — the bug only bites at ≥1080p.)

Chromium enum note (Electron 33): only `prefer-hardware` / `prefer-software`
are valid `HardwarePreference` values — `'allow'` and `'require-hardware'`
THROW. HW detection must probe `prefer-hardware` support, not
`require-hardware`.

## Fix (`patch-render.js`, Team + Admin, byte-identical patched regions)

1. **R1** — Fast Render canvas only: `getContext('2d',{desynchronized:true, willReadFrequently:true})`. Realtime canvas untouched.
2. **R2** — `fastRenderCodec(h)`: 720p → `avc1.42001f`, 1080p → `avc1.640028` (High L4.0), 1440p → `avc1.640032` (High L5.0). HW probe (`prefer-hardware` supported?) → configure probed mode; no GPU → explicit `prefer-software` + warning toast ("No GPU video encoder found…"). Completion toast + rdName show `encoder: GPU|software`. Job stores `encHw`/`encLabel`.
3. **R3** — `render-mux` re-encode fallback (stream-copy path unchanged): `ffmpegHwEncoderUsable()` test-initialises NVENC/QSV/AMF candidates (1 frame to null, cached) — `ffmpeg -encoders` alone is NOT proof (nvenc/qsv list even without a GPU). Usable GPU encoder → HW args; else libx264; HW attempt fails → libx264 retry.

Quality/output unchanged: 1080p, no downscale, same timeline/captions/effects. G10 CapCut/timing code untouched (md5-verified in `test.js`).

## Files

- `patch-render.js` — fail-closed patcher (exact anchors, both builds)
- `patch-render-fix2.js` — ADAPTIVE fix 2026-11-28 (probe-driven canvas + fps gate, both builds)
- `test.js` — checks: markers both builds + G10 md5 + syntax (`node --check` main.js + inline script blocks) + `fastRenderCodec` unit test + `fastRenderShouldBail` unit tests + ffmpeg HW probe behaviour + live Electron combined-loop test (bench4: fps > 30, gate NOT bailed) + live slow-path test (bench5: gate bailed at f=90)
- `bench.html` / `bench-main.js` — first benchmark (T0–T6)
- `bench2.html` / `bench-main2.js` — codec probe + VideoFrame cost by canvas type
- `bench3.html` / `bench-main3.js` — Q0–Q6 (combined shape, the decisive run)
- `bench4.html` / `bench-main4.js` — patched-shape live test used by `test.js`
- `bench5.html` / `bench-main5.js` — slow-path live test (50ms/frame busy-wait, gate must bail at f=90)

## ADAPTIVE FIX 2026-11-28 (R1 regression — user order 2026-11-28 00:01 PST)

User report 2026-11-27 12:45: 16-min video, Round 30, 40 min me 56% (~0.22x, ~6.7 fps).
Diagnosis `SLOWER-DIAGNOSIS-20261127.md`: R1 unconditional CPU canvas — VM bench (SwiftShader)
ne ulta regime measure kiya; real-GPU PC par GPU canvas fast hota hai. Fix toast answers par
depend NAHI karta (user ke 4 jawab — toast GPU/software, resolution, minimised, Ken Burns —
abhi bhi pending hain, verification ke liye useful hain).

1. **Adaptive canvas** — raster mode probed encoder `_encHw` se: GPU ho to GPU-backed canvas
   `{desynchronized:true}` (hardware draw + zero-copy VideoFrame), software ho to CPU canvas
   `{desynchronized:true, willReadFrequently:true}`. Base-cache + keyed canvases same mode
   (`rc._cpuCanvas=!_encHw` — sirf Fast Render `rc` par; realtime `rc` unchanged → GPU).
2. **FPS gate** — `fastRenderShouldBail(fpsMeasured, framesDone, totalFrames, totalSecs, projFps)`:
   early probe frames 16–90 (skip warmup), `totalFrames>120` par hi, bail iff probe fps <
   project fps × 1.05; rolling check har 300 frames, bail iff remaining fast time > full
   realtime × 1.05. Bail = `FAST-TOO-SLOW` throw → catch cleanup → `startRender` fallback,
   toast "Fast Render is slower than normal render on this PC (X fps)" (no 'fail' wording).
   Worst case = probe cost + realtime duration — kabhi 0.22x stall nahi. Gate software-encoder
   bottleneck, background-window setTimeout clamping aur Ken Burns-heavy scenes ko bhi cover karta hai.
3. R2 (codec picker) + R3 (stream-copy mux) UNTOUCHED. G10 CapCut/timing UNTOUCHED.

## Verification (2026-11-27)

- `node test.js`: **59 PASS, 0 FAIL** (live combined patched shape 79.2 fps, 240/240 chunks, no encoder error)
- Harness v2 `node run-all.js --both`: **227 PASS, 0 FAIL, 1 SKIP — GO** (was 215; +RND-M1..M6 × 2 builds)
- Regressions: panels 88/88, Studio Pro 36/36, Edge TTS 92/92, merge 61/61, merge draft 10/10
- Mr Video Agent CHECKLIST.md M15 + NEVER-AGAIN.md updated

## Verification (2026-11-28, adaptive fix)

- `node test.js`: **97 PASS, 0 FAIL** — live bench4 healthy path 87.5 fps, 240/240 chunks, probeFps 78.4, gate NOT bailed; live bench5 slow path gate bailed at f=90 (probeFps 17.1); `fastRenderShouldBail` unit tests 11/11; G10 md5 unchanged; syntax ok.
- Harness v2 `node run-all.js --both`: **340 PASS, 0 FAIL, 16 SKIP — GO** (RND-M7..M10 × 2 builds added)
- Regressions all green: panels 88/88, Studio Pro 36/36, Edge 92/92 (first run B4/B5 live-synthesis flake — re-run 92/92; Edge TTS unofficial endpoint, network flake, is patch se koi lena-dena nahi), merge 61/61 + draft 10/10, guard 52/52, project-switch Team 29/29, team-gaps 61/61, usage-username 43/43, groq-429 122/122, transition 100/100, caption 143/143.
- Mr Video Agent CHECKLIST.md M19 + NEVER-AGAIN.md updated (R1 regression entry).

## Honest gaps

- This VM has **no GPU**: GPU-path verification is code + args inspection + software-fallback test only. Real speed proof is the user's PC test — same 30-min project, Fast Render toast seconds before (~40 min) vs after, and the toast should read `encoder: GPU` on a GPU PC (`encoder: software` + warning toast when no GPU encoder exists).
- No % claim: VM measured ~6–7.5x on the combined loop (10.5 → 61–79 fps); the user's PC number will differ.
- NO build / upload / share / links were made by this task — patch lives in source only, rides into the next round build.
