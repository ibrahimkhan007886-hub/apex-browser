# PLAN — APEX Studio Pro: "Brand an Outside Video" (CapCut-style layer editing)

- Date: 2026-11-28
- Status: PLAN ONLY — no code changed, no build. Read-only analysis of the live source.
- Source read: `~/workspace/your_files/apex-admin-build/index.html` (2,254,657 bytes) + `main.js`
  (246,724 bytes) — Round 35 / v1.0.7 source (Timecode Mastery v2 in buildWindows).
  All anchors below are from that source. Anything marked UNVERIFIED was not found in the
  files read and needs a code check before building.
- Related standing rules: G13 NO REGRESSION (README.md — every round: full harness 0 FAIL +
  all old fix-tests re-pass + ALL entry points around a fix checked; REGRESSION SWEEP section
  mandatory in the round checklist). v1.0.7 is DEFERRED by the user (no upload / share /
  release / update.json push until everything is set) — this feature also ships local-only
  until the user orders links.

## (a) The feature in one paragraph

In APEX Studio Pro, the user drops in a video from OUTSIDE (not made in APEX — e.g. a
downloaded clip, a phone recording, a client video) and brands it the way CapCut does:
change its frame (aspect 16:9 / 9:16 / 1:1 / 4:3), put layers on top of it — a logo
image, a text, or another video as picture-in-picture — and for every layer change its
size, set its shape (box / circle / 1:1 square), and park it in a corner (or drag it
anywhere). Layers can be cut on the timeline, a part can be removed with the next part
dragged to close the gap (ripple), and a layer can be locked so it cannot be moved or
edited by mistake. The finished video exports with ALL layers burned in — the final MP4
and the CapCut draft both carry the layers, never preview-only.

## (b) User flow (step by step)

1. Home → APEX STUDIO PRO → NEW "Brand a Video" mode (separate from the existing
   audio + storyboard-images flow; see (d) Q1).
2. Drop the outside video (MP4 / WebM / MOV — UNVERIFIED which containers Electron
   `<video>` + ffmpeg accept on the user's PC; MP4 H.264 is the safe baseline).
   The video becomes ONE project: 1 scene = the whole video, duration = the video's
   duration. Its own audio becomes the soundtrack (see (e) R1 — biggest new work).
3. Pick the frame: aspect dropdown (16:9 / 9:16 / 1:1 / 4:3 — same `ASPECTS` list) +
   fit mode: Cover (crop, today's behaviour) or Fit (whole video visible, bars/blur —
   NEW, see (d) Q2).
4. Add layers from the editor Media panel → "＋ Add Media" (image / video) and the
   Text tab:
   - Logo (image): PNG/JPG with transparency. Size slider, shape (box / circle /
     1:1), corner preset or drag.
   - Text: type the text, size, colour, font; size, shape, corner preset or drag.
   - Video (PiP): a second video file; plays inside its layer box/circle; size,
     shape, corner preset or drag; muted by default (see (d) Q3).
5. Timeline (below the preview): V1 = the base video (one clip), V2 = layers (one
   clip per layer, draggable). Click a layer clip → cut it at the playhead (✂ Split
   on layers — NEW). Select a part → Delete → drag the next part left to close the
   gap (ripple — NEW, manual drag; auto-ripple is a later option, see §5.4).
6. Lock a layer (🔒 on the V2 lane / per-layer lock — NEW): locked layer cannot be
   dragged, resized, cut or deleted until unlocked.
7. Export: Fast Render (MP4) or Normal Render, or "Open in CapCut" draft. The
   exported video shows the base video + every layer, in the same place/size/shape
   as the preview (§7 — the export guarantee).

## (c) What EXISTS vs what is NEW (with code anchors)

### EXISTS — reuse as-is

| Piece | Anchor (index.html unless noted) | Notes |
|---|---|---|
| Studio Pro section + drop zones | `secStudioPro`, `spAudioZone`, `spImgZone`, `spAudioInput`/`spImgInput`/`spFolderInput`, `spBuildBtn`, `spMaybeAutoOpen` (1500 ms debounce, auto-opens editor when audio + images ready), `spBuildStudio()` | Flow today REQUIRES audio + images; a video-only entry is NEW (§f step 1). |
| Aspect system | `ASPECTS` (16:9, 9:16, 3:4, 1:1, 4:3), `aspectOf(p)`, `aspectDims(res, aspect)`, `applyAspect()` (sets `#playerBox` aspect-ratio + maxWidth), `spAspect` select → `p.aspect` in `spBuildStudio()` | Frame change for the BASE reuses this directly. |
| Editor + project model | `openEditor()`, `closeEditor()`, `newProjectObject()` (`aspect:'16:9'`, `res:'720'`, `extraMedia:[]`, `textOverlay:{on,text,size,color}`, `chroma`, `mask`, `motion:{}`), `fixProj()`, `ensureProject()` | New mode is a project with 1 window; no new model needed, only a new builder. |
| Scene = video (base video per scene) | `S.images[].kind='video'`, `placeMotionVideoFile()` (scene-NN or timecode match, keeps `im.stillUrl` for Remove), `motionSceneFor()`, preview `#sceneVid` (`muted loop playsinline`, `object-fit:cover`), `showScene()` (switches `#sceneImg` / `#sceneVid`), `preloadRenderImages()` (video → muted `<video>` element) | A base video already plays as a scene. The NEW part is making a WHOLE project from one outside video (1 window = full duration) + keeping its audio (see R1). |
| Extra-media overlay engine (layers!) | `S.extraMedia[]`, `addExtraMediaFiles(files, isReaction)` (video → `kind:'video'`, image → `kind:'image'`; `mode:'overlay'`, `start` at playhead, `end`, `pos:'center'`, `size:50`, `opacity:1`, `x:null`, `y:50`, `natW/natH`, `role`, `shape:'circle'` for reaction / `'box'` for extra, `scenePos:{}`), `extraRectFor(it, sceneIdx, W, H)` (SINGLE source of truth for preview + Fast Render + CapCut), `extraShapeOf(it)` (circle/frame/box), `setExtraPosFor()` (per-scene + project default, clamped 5–95%), `activeExtraItem(tAbs)` (time-gated, V2 eye), `syncExtraMedia()` | This IS the layer system. Logo image + video PiP layers already work end-to-end in preview + MP4. |
| Overlay controls (Media panel) | `extraMediaListHtml()`: Left/Centre/Right buttons, Layer ↑/↓, Shape ◯ Circle / ▢ Box / ▣ Frame, Size slider 20–100% step 5, Opacity 0.1–1, Height (y) slider 5–95%, drag-on-preview note, `data-extra-mode` (Overlay/Insert toggle), `data-extra-del` (✕ remove), `spAddMediaBtn`/`spAddMediaFile` (`accept="image/*,video/*"`), `spAddReactionBtn`/`spAddReactionFile` (`accept="video/*"`, circle by default) | Corner presets + 1:1 square shape are NEW (see §5.2). |
| Preview overlay rendering | `applyExtraMedia(tAbs)`: `#extraOverlay` + `#extraOverlayImg` / `#extraOverlayVid` (`muted loop`), `border-radius:50%` for circle, gold border for frame, `object-fit:cover`, opacity; `initReactionDrag()` (mousedown on overlay in `#playerBox`, capture phase, saves via `setExtraPosFor()`) | Drag-to-move already works for layers. |
| Fast Render compositing | `drawRenderFrame(ctx, project, imgs, preImgs, el, W, H, capCache, rc)`: base cover-fit (`base=Math.max(W/iw,H/ih)`), video scenes seek `currentTime=within`, extra-media loop (`mode==='overlay'`, time-gated, `extraRectFor`, circle `ctx.arc()+clip()`, video overlays seek `el-it.start`, `globalAlpha=opacity`, frame gold `strokeRect`), captions, transitions | MP4 export already burns image + video layers in. Text does NOT go through here (see §7). |
| Normal render | `startRender()`: canvas + `canvas.captureStream(fps)` + MediaRecorder (WebM/VP9 or MP4/H.264), realtime rAF loop calling `drawRenderFrame`, audio mixed from `S.audioURL` + music via AudioContext, save via Download button or `apexAPI.renderWriteOpen/Chunk/Finish` to the chosen export folder | Same layer compositing as Fast Render (shared `drawRenderFrame`). |
| Fast Render (WebCodecs) | `startFastRender()`: `VideoEncoder` H.264 + ffmpeg mux to MP4, `aspectDims(resH, project.aspect)`, falls back to normal render on failure | Same `drawRenderFrame` → same layers. |
| Timeline (multi-track) | `buildMultiTrack()`: lanes V1 (scenes, video thumbnails for `kind='video'`), A1 (voiceover waveform), A2 (music/my-audio), T1 (captions), V2 (extra media — `draggable="true"`, `data-extra`); ruler, zoom 50–300%, playhead; click clip = seek/select; drag V2 clip = move in time (see §5.4); `S.tracks` (`v1:{eye,lock,mute}`, `a1/a2/t1:{eye,mute}`, `v2:{eye,mute}`) | V2 lane + V2 drag already exist. V2 cut / V2 lock / V2 ripple are NEW. |
| Timeline tools (V1 only today) | `wireTimelineTools()`: `tlSplit` (splits current SCENE at playhead, duplicates image), `tlDelete` (deletes current scene, arrays splice → later scenes shift left), `tlDelLeft`/`tlDelRight`, `tlDup`, `tlSlip` (UI-only toast), `tlSnap`, `tlFit`, zoom | Split/Delete are V1-scene tools. Layer cut + layer-part delete are NEW (§5.3/§5.4). |
| Insert clip | `insertExtraClip(i)`: video-only; splices a NEW window + `S.images` entry `{kind:'video'}` after the current scene, `reindexImages()`, toast "Video inserted as Scene N" | Proves a video file can become a full timeline scene — the pattern for the base-video entry. |
| Title text (single, global) | `p.textOverlay={on,text,size:48,color:'#FFFFFF'}` (`newProjectObject`, `fixProj`), Text tab (`spTextInput`, `spTextSize` 20–90, 6 colour swatches), `applyTextSticker()` (DOM `#textOverlay`, top-centre, preview only) | A TRUE text LAYER (per-layer, draggable, resizable, corner-placed, MP4-burned) is NEW — see §7. |
| CapCut draft (main.js) | `createCapCutDraft(base, args, exe)`: tracks video (scenes, `isMotionVideo` → `assets/video/`, `type:'photo'` stills / `'video'` motion in `mats.videos`), reaction (extra-media videos → own `reaction` video track, muted, `rxClip={scale,transform}` from size/x/y — SAME math as `extraRectFor`), audio, text (captions), text-overlay (title text, full-timeline segment), effect; `openInCapCut()` builds `args.reactions` from `S.extraMedia` filtered `kind==='video' && mode==='overlay'` (+ `shape,x,y,size,natW/natH,scenePos,startScene`); `stdClip(tx,ty)`, `baseSeg()`; fail-closed on missing sources; `timeline.txt` carries the shape instruction ("in CapCut: select the reaction clip > Mask > Circle…", gold border for frame) | Video PiP → CapCut works today. Image overlays + text layers need the §7 solutions. |
| Text in CapCut | `overlaySegs` in `createCapCutDraft`: `args.textOverlay` → one full-timeline text segment (`mats.texts`, font size mapped from `tov.size`) | Title text reaches CapCut today (but NOT the MP4 — see §7). |

### NEW — must be built

1. **"Brand a Video" entry in Studio Pro** — a third drop zone (video file) + a builder
   (`spBuildBrandVideo()` or a mode flag in `spBuildStudio()`) that creates a project
   with ONE window `{start:0, end:videoDuration}`, ONE `S.images` entry
   `{kind:'video', url, status:'done'}`, NO audio/images required, aspect from the
   video (or the `spAspect` select), and the video's own audio as the soundtrack.
   Reuses `insertExtraClip()`'s scene-creation pattern and `placeMotionVideoFile()`'s
   video-scene handling. (G11: Mr Studio Pro Agent's area.)
2. **Base-video audio in the render** — the single biggest new piece (see (e) R1).
   Today every video element is muted and render audio comes only from `S.audioURL` +
   music. New: route the base video's audio into the mix (normal render:
   `createMediaElementSource` on the scene video element; Fast Render: decode/mux the
   video's audio track — UNVERIFIED which ffmpeg step carries it today, needs a code
   check in `startFastRender`'s audio path).
3. **Fit mode for the base frame** — today the base is cover-fit only
   (`drawRenderFrame`: `base=Math.max(W/iw,H/ih)`; preview `#sceneVid`/`#sceneImg`
   `object-fit:cover`). New: `p.frameFit='cover'|'fit'` — Fit = whole video visible
   with pillar/letterbox bars (or blurred-fill background — see (d) Q2). Must be
   honoured in preview CSS, `drawRenderFrame`, AND the CapCut draft (clip scale).
4. **1:1 square shape** — today `extraShapeOf()` knows only circle/frame/box; circle
   forces square AND round. New: `shape:'square'` (1:1 box, no rounding) in
   `extraShapeOf()` + `extraRectFor()` + preview CSS + `drawRenderFrame` clip +
   Media-panel button + CapCut `timeline.txt` note. Small, but touches all four
   render paths — do it in one place (`extraRectFor` + `extraShapeOf`) or it drifts.
5. **Corner presets** — today Left/Centre/Right + Height (y) slider + drag. New:
   four one-tap corner buttons (top-left, top-right, bottom-left, bottom-right) that
   set `x/y` (+ per-scene `scenePos`) — margin-aware (e.g. 8% inset), using the
   existing `setExtraPosFor()` + `data-extra-pos` handler pattern.
6. **True text LAYERS** — today one global `p.textOverlay` (top-centre, preview DOM +
   CapCut only, NOT in MP4). New: text as a layer item (same item shape as
   `S.extraMedia` entries: `{kind:'text', text, size, color, font, ...}`), drawn in
   `drawRenderFrame` with canvas `fillText` (same font/size/color/position as the
   preview), draggable + resizable + corner-placed like other layers, and sent to
   CapCut as a text segment with position (today's `overlaySegs` is full-timeline,
   top-centre, no per-layer position — extend it). The old global title text can
   stay as "Text layer #1" or be migrated — decide in build (see (d) Q4).
7. **Layer cut on the timeline** — NEW (§5.3).
8. **Layer-part delete + drag-to-close-gap (ripple)** — NEW (§5.4).
9. **Per-layer lock** — NEW (§5.5). (V1 track lock exists; V2 has none.)
10. **Image overlays → CapCut draft** — NEW (§7): today `openInCapCut()` sends only
    `kind==='video'` overlays. Extend `args.reactions` (or a new `args.imageOverlays`)
    to image overlays as `type:'photo'` materials on the overlay track with the same
    `rxClip` math (proven pattern — scene stills already use `type:'photo'`).
11. **Manual circle crop UI** — mostly EXISTS (shape circle + size slider + drag);
    NEW is the explicit "Circle crop" affordance (§5.2): a visible circle boundary
    on the preview while editing + size/position handles, so the user SEES the crop
    they are setting.

## (d) Design decisions

- **LOCKED — Layer types: logo (image) + text + video (PiP).** All three, every layer
  with size change + shape (box / circle / 1:1) + corner position (or free drag).
  Image layers = any image (logo PNG with transparency, or any photo); video layers =
  any video file as PiP; text layers = typed text. No other layer types in v1.
- **Q1 — Where does "Brand a Video" live?** Option A: third drop zone inside
  `secStudioPro` ("3. Brand an outside video") next to the audio/images zones.
  Option B: a separate Home card + section (like `secMotion`). Recommendation: A —
  it IS Studio Pro, and the editor is the same. OPEN: user to confirm.
- **Q2 — Frame change = aspect convert with crop / fit / blur?** Cover (crop) exists.
  Fit needs a decision: plain black bars (simplest, always correct) vs blurred-fill
  background (CapCut-style, prettier, costs a blur pass in `drawRenderFrame` +
  preview). Recommendation: ship Cover + Fit-black-bars first; blurred-fill as a
  follow-up if the user asks. OPEN: user to confirm.
- **Q3 — Layer video audio?** PiP video layers are muted today (preview + render +
  CapCut `has_audio:false`, `volume:0`). Keep muted in v1 (branding layers are
  visual), with a per-layer "unmute" toggle as a later option. The BASE video's
  audio is the opposite: ON by default (it is the video's own sound). OPEN: user to
  confirm PiP stays muted.
- **Q4 — Old global title text: keep or migrate?** Keep `p.textOverlay` working as-is
  (it already reaches CapCut) and ADD text layers alongside it; OR migrate it into
  "Text layer #1" on first open of the new editor. Recommendation: keep both, no
  migration — migration risks breaking saved projects. OPEN: builder's call, note it
  in the checklist.
- **Q5 — Export: Fast Render only, or CapCut draft too?** BOTH from day one (see §7
  — the user asked "video me layer ya images aayegi?", and the answer must be yes
  on both export paths). If a layer type cannot reach one path, build the §7
  solution — never ship a "preview-only" layer.
- **Q6 — Where does the branded video save?** Same as today: Download button
  (`project.renderURL`, `rdSave`) or the chosen export folder via
  `apexAPI.renderWriteOpen/Chunk/Finish` (`S.exportPath`); CapCut draft goes to the
  CapCut Drafts folder via `createCapCutDraft`. No new save location. File name:
  `<video-name>-branded.mp4` (suggested, not locked).
- **Q7 — Long outside videos?** The render loop is realtime (normal) or
  frame-pumped (fast); a 30-min outside video renders like a 30-min APEX video.
  No new limit, but the plan must include a long-video smoke test (see §f step 7).
  UNVERIFIED: max video duration / memory behaviour of `preloadRenderImages` on a
  1-hour file — needs a check, not an assumption.

## (e) Risks

- **R1 — Base-video audio in the render (BIGGEST).** Today the render audio graph
  has exactly two sources: voiceover (`S.audioURL`) + music. A scene video's audio
  is never routed anywhere (all `<video>` elements are `muted`). Wiring the base
  video's audio in means: normal render — a second `createMediaElementSource` on
  the scene video element, kept in sync with the rAF clock (seek drift is the
  classic failure — the video element's `currentTime` is set from `within` in
  `drawRenderFrame`, audio sync must follow the same clock); Fast Render — the
  audio is a WAV mixed in before ffmpeg mux, so the base video's audio must be
  decoded to WAV (or ffmpeg must mux the original audio track directly — UNVERIFIED
  which path `startFastRender` uses today). If this is not solved, the branded
  video comes out SILENT — the most visible failure possible. Mitigation: build
  this FIRST (§f step 2), prove it with a 10-second clip that has audible audio,
  before any layer UI is built.
- **R2 — Circle mask in CapCut does not transfer.** The draft schema has no mask
  field for overlay segments (code comment in `createCapCutDraft`, verified). Today
  the shape is written into `timeline.txt` ("select the reaction clip > Mask >
  Circle"). That stays the solution for v1 — do NOT fake a mask field. Risk is
  user confusion only; the MP4 path is exact (canvas `arc()` clip).
- **R3 — Aspect conversion quality.** Cover-cropping a 16:9 video to 9:16 throws
  away ~70% of the frame width; a logo/text placed for 16:9 can land off-frame in
  9:16. Layer positions are % -based (`cx/cy`), so they adapt, but the user must
  re-check corners after a frame change. Mitigation: changing aspect re-opens the
  preview at the new frame and toasts "check your layer positions".
- **R4 — Performance on long outside videos.** `drawRenderFrame` seeks the base
  video (`currentTime=within`) every frame; long files + 1080p + overlays is the
  slowest combination on the render-speed fix's history (Round 33 adaptive fix).
  The fps-gate (`fastRenderShouldBail`) already exists — the branded flow must use
  it, not bypass it. UNVERIFIED: seek cost on a 30-min H.264 file in this VM's
  headless Electron (no GPU) — measure on the user's PC, do not quote VM numbers.
- **R5 — Regression (G13).** This feature touches `drawRenderFrame`, `openInCapCut`,
  `buildMultiTrack`, `extraRectFor` — the exact paths the transition/caption/gap
  fixes live on. The transition investigation (2026-11-28) already proved one
  entry point (`data-detanim`) can be missed while its test passes 100/100. The
  round checklist MUST have a REGRESSION SWEEP section: full harness 0 FAIL + all
  old fix-tests re-pass + every entry point around each touched function checked
  (not just the patched path).
- **R6 — Object URLs + memory.** Layers and the base video are `URL.createObjectURL`
  blobs held for the session (`addExtraMediaFiles`, `placeMotionVideoFile`). A long
  base video + several PiP videos = several large blobs in RAM; `data-extra-del`
  already revokes (`URL.revokeObjectURL`), the new delete paths must do the same.
- **R7 — CapCut draft is reverse-engineered.** The draft schema is undocumented;
  the new image-overlay track + text-layer positions ride on the same
  `baseSeg`/`rxClip` pattern the reaction track already uses — low risk, but the
  real proof is the user's own CapCut (same as every CapCut change).

## (f) Suggested build order (small steps — each step verified before the next)

1. **Entry (Studio Pro, Mr Studio Pro Agent).** Third drop zone + `spBuildBrandVideo()`
   (1 window = video duration, 1 `kind:'video'` scene, aspect from video/select).
   Verify: editor opens, preview plays the video, V1 shows one clip, duration right.
2. **Base-video audio (Mr Video Agent).** Route the base video's audio into normal +
   Fast Render. Verify with a 10 s clip WITH audio: exported MP4 has audible sound
   in sync (volumedetect + listen check). NO-GO if silent.
3. **Frame change (Mr Video Agent).** Aspect switch + Fit (black bars) in preview +
   `drawRenderFrame` + CapCut clip scale. Verify all three match.
4. **Layers on the base (Mr Video Agent).** Wire the existing `S.extraMedia` engine
   to the new entry (Add Media already works in the editor — confirm it works with
   no voiceover/images project). Verify: logo + PiP + text layer show in preview.
5. **Shapes + corners (Mr Video Agent).** 1:1 square shape + 4 corner presets +
   manual circle-crop affordance. Verify in preview + MP4 + draft note.
6. **Timeline: layer cut / delete+drag / lock (§5).** Verify each on the V2 lane.
7. **Export guarantee (§7).** Per-layer-type matrix (video PiP / image / text) ×
   (Fast Render / Normal / CapCut). Verify every cell — including a long-video
   smoke test and the circle → CapCut `timeline.txt` instruction.
8. **Regression sweep (G13, all agents).** Full harness 0 FAIL + all old fix-tests
   re-pass + every entry point around the touched functions. Checklist
   REGRESSION SWEEP section. No link until the sweep is green.

---

## §5 — THE FIVE LOCKED POINTS (user detail, 2026-11-28 — the core of this plan)

### §5.1 — LAYER VIDEO: a NEW video on top of the FIRST video

**User's words (translated):** "Go to Add Media and put a NEW video on top of the FIRST
video — that new video becomes a LAYER on the first video."

- **How it works:** The "first video" is the base video (V1, one scene = the whole
  outside video, §f step 1). In the editor Media panel, "＋ Add Media" →
  `spAddMediaFile` (`accept="image/*,video/*"`) → `addExtraMediaFiles(files)` →
  a video file becomes `S.extraMedia` item `{kind:'video', mode:'overlay',
  start:<playhead>, end:start+dur, pos:'center', size:50, shape:'box'}` and renders
  on top of the base in preview (`applyExtraMedia` → `#extraOverlayVid`), in MP4
  (`drawRenderFrame` extra-media loop), and in CapCut (`reaction` track). "Add
  Reaction Video" (`spAddReactionFile`, `accept="video/*"`) does the same with
  `shape:'circle'` by default.
- **Reuse:** the whole `addExtraMediaFiles` → `extraRectFor` → preview/Fast
  Render/CapCut chain. Nothing in the layering itself is new.
- **NEW:** only the entry (§f step 1 — a base video with no voiceover/images
  project) and the "first video" framing: the Media panel copy should say the layer
  goes "on top of your video" (today it says "Extra image / video — overlay or
  insert clip"). Also: a layer video's `start` defaults to the playhead and its
  `end` to `start+dur` (capped at `totalDur()`); for a brand video the natural
  default is full-timeline (start 0, end = base duration) — decide in build, and
  show it in the V2 clip.
- **Risks:** a PiP video is muted today (see (d) Q3); a layer video longer than the
  base is capped at `totalDur()`; `preloadExtraMedia` holds one `<video>` element
  per layer (R6 memory).

### §5.2 — LAYER VIDEO FRAME CHANGE: MANUAL circle crop

**User's words:** "Change the layer video's frame — crop the layer video into a CIRCLE,
MANUALLY (the user sets the circle's size/position himself)."

- **How it works:** Select the layer (click its V2 clip or its Media-panel row) →
  Shape ◯ Circle → the layer becomes a circle. The user sets it MANUALLY with the
  controls that already exist: Size slider (20–100%), Height (y) slider, Left /
  Centre / Right, and mouse-drag on the preview (`initReactionDrag` →
  `setExtraPosFor()`). While a circle layer is selected, the preview shows the
  circle boundary (the overlay element itself, `border-radius:50%`) so the user
  SEES the crop they are setting.
- **Reuse:** `extraShapeOf()` (`'circle'`), `extraRectFor()` (circle forces a
  square: `s=Math.min(ow,oh)`), preview `border-radius:50%`,
  `drawRenderFrame` (`ctx.arc()+clip()`), CapCut `rxClip` square sizing + the
  `timeline.txt` "Mask > Circle" instruction.
- **NEW:** (1) an explicit "Circle crop" affordance: when a circle layer is
  selected, show its boundary + size/position handles prominently (today the
  circle is just a shape button — the user has to discover the sliders); (2) the
  1:1 square shape (§c NEW #4) — the user also asked for 1:1, and a square box is
  NOT the same as a circle; (3) corner presets (§c NEW #5) so "circle, top-right
  corner" is one tap, not a drag.
- **Risks:** the circle is a SQUARE crop — a wide PiP video loses its left/right
  edges inside the circle (that is what a circle crop means; the preview shows it
  honestly). In CapCut the circle does NOT transfer automatically (R2) — the
  `timeline.txt` instruction is the v1 solution. UNVERIFIED: whether the draft
  schema has ANY mask field that was simply not tried — needs a code check before
  anyone claims it is impossible; do not fake one.

### §5.3 — CUT: click the layer on the timeline below to cut it

**User's words:** "If I want to cut the video — I should be able to click the layer
on the timeline below and cut it."

- **How it works:** Click a V2 clip in `buildMultiTrack()` (today a click seeks to
  the clip start + opens the Media panel). With the layer selected, press ✂ Split
  (or a new "Cut layer" button on the V2 clip / right-click): the layer item
  `{start, end}` splits at the playhead into TWO items — `[start, t]` and
  `[t, end]` — same `url/kind/shape/size/pos`, second item's video offset shifted
  so the picture continues seamlessly (video layers: the second half must start
  its source at `t - start`, not at 0 — this needs a per-item source offset, see
  NEW below). Image/text layers split trivially (same image/text, two time ranges).
- **Reuse:** the V1 `tlSplit` handler pattern (`wireTimelineTools()`: split at
  `ED._tAbs`, `edPush()` for undo, `buildTimeline()` + `showScene()` refresh,
  toast) and the V2 clip click + drag infrastructure (`data-extra`,
  `draggable="true"`).
- **NEW:** (1) a layer-split function (e.g. `splitExtraClip(i, t)`) — `tlSplit`
  today splits ONLY V1 scenes (`S.windows` + `S.images`) and refuses without a
  scene image; it never touches `S.extraMedia`; (2) a `srcOffset` (or equivalent)
  on video layer items so the second half of a cut video continues from the right
  source time — in `drawRenderFrame` the overlay seek is `el - it.start`, so the
  second half needs `el - it.start + srcOffset`; same in preview
  (`applyExtraMedia`: `want = tm - it.start`) and in the CapCut `reactionSegs`
  (`source_timerange.start` — today always 0); (3) the cut must respect the layer
  lock (§5.5 — locked layer: Split button disabled / toast).
- **Risks:** off-by-one frame at the cut (both halves drawing the same frame, or a
  1-frame gap) — verify by rendering a cut layer and checking the frame at `t`
  in the MP4; undo must restore ONE item (the `edPush()` snapshot already covers
  `S.extraMedia` via `edSnapState()` — verify, don't assume).

### §5.4 — REMOVE A PART + DRAG: delete a part, drag the NEXT part to close the gap (ripple)

**User's words:** "If I want to remove a part, I should be able to remove it; and
when a part is removed, I should be able to drag the NEXT part and change its
location — gap-close / ripple-like behaviour."

- **How it works:** Select a layer part (a V2 clip, or a half created by a §5.3 cut)
  → Delete (✕ in the Media panel row, or a Delete key / toolbar button) → the part
  is removed and a GAP opens on the V2 lane. Then the user drags the NEXT part
  left along the lane and drops it where the removed part was — the gap closes.
  (Ripple = the drag that closes the gap. Auto-ripple — everything after the gap
  sliding left by itself — is NOT in v1; the user explicitly described MANUAL
  drag, so v1 ships manual drag and auto-ripple stays a later option.)
- **Reuse:** V2 clip drag already exists (`dragstart` sets `text/apex-extra`;
  drop on the V2 lane sets `itx.start = clamped t`, `itx.end = start + duration`
  — duration preserved, position free). V2 delete already exists
  (`data-extra-del`: `S.extraMedia.splice(di,1)` + `URL.revokeObjectURL` +
  `buildMultiTrack()` refresh). V1 delete already ripples by array splice
  (`tlDelete`: later scenes shift left) — but that is V1 scenes, not layers.
- **NEW:** (1) delete must work on a CUT HALF, not just a whole layer item — so
  the delete action needs the same selection the cut creates (§5.3: a selected
  part, not just a selected layer); (2) a snap-to-gap affordance while dragging:
  when the dragged part's left edge comes within ~0.5 s of the previous part's
  end (or of 0), snap it exactly there — reuses the existing `tlSnap`/`S._snap`
  pattern (today snap only affects seeks); (3) a "Close gap" helper is OPTIONAL
  in v1 — a button on the empty gap ("⇤ Close gap") that moves the next part to
  the gap start in one tap. Decide in build; manual drag is the requirement,
  the button is convenience.
- **Risks:** dragging a part over another part (overlap) — today the drop code does
  NOT check overlap (`activeExtraItem` returns the FIRST matching item, so an
  overlap hides the later part in preview/render). V1 must define: overlap allowed
  (topmost wins, by list order — the existing Layer ↑/↓ already orders that) or
  blocked with a toast. Decide in build and write it in the checklist. Also:
  deleting a part must revoke its object URL only if no other part shares it
  (after a §5.3 cut, two halves share one `url` — naive revoke breaks the other
  half; refcount or revoke-on-layer-delete-only).

### §5.5 — LAYER LOCK: a locked layer cannot move or be edited

**User's words:** "If I want to lock a layer — the locked layer should not move/edit."

- **How it works:** Each layer row (Media panel) and the V2 lane get a 🔒 toggle.
  Locked = the layer cannot be dragged (preview drag + timeline drag), resized,
  re-shaped, re-positioned, cut, deleted, or have its opacity changed — until
  unlocked. The lock is per-layer (`it.locked=true/false` on the `S.extraMedia`
  item, saved with the project via `syncExtraMedia()`), plus the existing track
  lock stays as the whole-V2 mute/eye equivalent (see below).
- **Reuse:** the V1 track-lock pattern — `S.tracks.v1.lock` + `v1lock` toggle
  (`ticBtn('v1lock','🔒',...)`) + the guard in the timeline click handler
  (`if(S.tracks.v1.lock){toast('V1 track is locked — unlock 🔒 first');return;}`).
  The guard POINTS to copy: preview drag (`initReactionDrag` mousedown),
  timeline drag (`dragstart` on `[data-extra]`), Media-panel controls
  (`data-extra-pos/shape/size/op/layer/del/mode` handlers in `wireSide`), and the
  new cut/delete actions (§5.3/§5.4).
- **NEW:** (1) `it.locked` on the item + a lock button per row + a `v2lock` track
  toggle (V2 has only `v2eye`/`v2mute` today — `S.tracks.v2` has no `lock` field;
  `tracks:{... v2:{eye:true,mute:false}}`); (2) guards in EVERY mutation path —
  the transition investigation (2026-11-28) proved a single missed entry point
  (`data-detanim`) can pass a 100/100 test and still be a live bug, so the
  checklist must enumerate every handler that touches a layer and verify the lock
  in each; (3) locked state must survive save/load (`fixProj` migration) and
  render (a locked layer still renders — lock blocks EDITING, not rendering).
- **Risks:** a guard missed in one path (e.g. the timeline drop handler or the
  Layer ↑/↓ reorder) = the lock silently fails — the G13 regression sweep must
  test the lock against EVERY edit affordance, not just the lock button. Also:
  the V1 lock today only guards clip-click selection (the `tlSplit`/`tlDelete`
  handlers I read do NOT check `v1.lock` — UNVERIFIED whether that is intended or
  the same class of gap; the lock work should check it and either fix it or
  record it as intended).

---

## §7 — CORE ANSWER: "Video me layer ya images aayegi?" (will the layers / images appear IN the video?)

**Short answer: HAAN — YES. Every layer (video PiP, image/logo, text) MUST appear in
the FINAL exported video — Fast Render MP4, Normal Render, AND the CapCut draft.
A layer that only shows in the editor preview is an incomplete feature. No layer
type is "preview-only" in this plan; where a path cannot carry a layer today, the
solution is written below, not a "preview-only" label.**

### Export matrix (verified against the r35 source)

| Layer type | Preview (editor) | Fast / Normal MP4 export | CapCut draft | Status / solution |
|---|---|---|---|---|
| **Video PiP** (`S.extraMedia`, `kind:'video'`, `mode:'overlay'`) | ✅ `#extraOverlayVid` (`applyExtraMedia`) | ✅ `drawRenderFrame` extra-media loop (seeks `el-it.start`, circle `arc()` clip, opacity) — shared by both renders | ✅ `reaction` video track (`openInCapCut` → `args.reactions` → `createCapCutDraft` `reactionSegs`, `rxClip` scale/transform from size/x/y, muted) | **SHIPS TODAY.** Only gap: circle/frame SHAPE does not encode in the draft schema → `timeline.txt` instruction ("Mask > Circle") — keep, do not fake. |
| **Image / logo** (`kind:'image'`, `mode:'overlay'`) | ✅ `#extraOverlayImg` | ✅ `drawRenderFrame` (same loop, image branch) | ❌ **NOT SENT TODAY** — `openInCapCut` filters `kind==='video' && mode==='overlay'` only | **SOLUTION (build it):** extend the draft send to image overlays — same `reaction`-track pattern, material `type:'photo'` (scene stills already use `type:'photo'` in `mats.videos`), copied to `assets/image/`, segment with the same `rxClip` math (size/x/y → scale/transform). Small change, proven pattern. Until it is built, image layers are MP4-only — that is a KNOWN GAP to close in §f step 7, never a "preview-only" feature. |
| **Text** (text layer) | ✅ (today: global `textOverlay` DOM `#textOverlay`; new: per-layer, see §c NEW #6) | ❌ **NOT BURNED TODAY** — `textOverlay` is NOT in `drawRenderFrame` or `startRender` (verified: no occurrence) | ✅ title text → `overlaySegs` full-timeline text segment (`mats.texts`) | **SOLUTION (build it):** draw text layers in `drawRenderFrame` with canvas `fillText` (font/size/color/position = the preview values; wrap to max 2 lines like captions) so the MP4 carries them; extend CapCut `overlaySegs` from one global top-centre text to per-layer text segments with position (reuse the `rxClip`-style transform). Until it is built, text is CapCut-only — that is a KNOWN GAP to close in §f step 7, never "preview-only". |
| **Base video itself** | ✅ `#sceneVid` | ✅ (scene `kind:'video'` drawn in `drawRenderFrame`) | ✅ (`isMotionVideo` scene → `assets/video/`) | Ships today for PICTURE. **AUDIO is the gap** — see R1 (§e): the base video's sound is muted everywhere today; routing it into the render is §f step 2. A branded video with no sound is a failed export. |
| **Stickers** (`p.sticker`, emoji) | ✅ DOM `#stickerOverlay` | UNVERIFIED — no occurrence found in `drawRenderFrame` in the read; needs a code check | ❌ code comment: "The emoji sticker has no CapCut resource id — reported below, never faked" | Out of scope for v1 (not a user-asked layer type). If a check shows it is preview-only, leave it — do NOT add stickers to the brand flow. |

### Export rules for the build (non-negotiable)

1. **One source of truth:** `extraRectFor()` already is the single source for
   position/size/shape across preview + Fast Render + CapCut (code comment, verified).
   Every new shape/position feature (1:1 square, corner presets, manual circle crop)
   MUST go through `extraRectFor()` + `extraShapeOf()` — never a second math copy.
2. **Preview = export:** any layer visible in the preview at time `t` must be visible
   at the same place/size/shape in the MP4 frame at time `t` and in the CapCut draft
   at time `t`. The §f step 7 verification compares the three (preview screenshot vs
   MP4 frame vs CapCut screenshot) for one branded clip.
3. **No silent drops:** if a layer cannot be written to a draft (missing file, bad
   shape), fail the export with the exact layer named — the same fail-closed rule
   `createCapCutDraft` already uses for missing sources. Never silently drop a layer.
4. **Shape honesty:** circle/frame in CapCut = `timeline.txt` instruction (existing
   pattern). Do not invent a mask field in the draft JSON.

---

## Appendix — code anchors used (all verified in the r35 source)

- Studio Pro: `secStudioPro`, `spAudioZone`/`spImgZone`, `spBuildStudio()`,
  `spMaybeAutoOpen()` (1500 ms), `spTcOf()`, `spAspect`/`spTrans`/`spAtmo`/`spCam`.
- Editor: `openEditor()`, `showScene()` (`#sceneImg`/`#sceneVid`), `newProjectObject()`,
  `fixProj()`, `ensureProject()`, `ASPECTS`, `aspectOf()`, `aspectDims()`,
  `applyAspect()`, `sceneDur()`, `totalDur()`, `buildTimeline()`, `buildMultiTrack()`
  (V1/A1/A2/T1/V2 lanes, `S.tracks`), `wireTimelineTools()` (`tlSplit/tlDelete/
  tlDelLeft/tlDelRight/tlDup/tlSlip/tlSnap/tlFit`), `insertExtraClip()`.
- Layers: `S.extraMedia`, `addExtraMediaFiles()`, `extraMediaListHtml()`,
  `extraRectFor()`, `extraShapeOf()`, `setExtraPosFor()`, `activeExtraItem()`,
  `applyExtraMedia()`, `initReactionDrag()`, `_extraCacheEl()`,
  `preloadExtraMedia()`, `syncExtraMedia()`, `motionSceneFor()`,
  `placeMotionVideoFile()`.
- Render: `drawRenderFrame()`, `startRender()`, `startFastRender()`,
  `fastRenderShouldBail()`, `preloadRenderImages()`, `aspectDims()`.
- Text: `p.textOverlay`, `applyTextSticker()`, `spTextInput`/`spTextSize`, Text tab.
- CapCut: `openInCapCut()`, `sendCapCutPackage()`/`sendCapCutChunked()`,
  `createCapCutDraft()` (main.js), `baseSeg()`, `stdClip()`, `rxClip`,
  `reactionSegs`, `overlaySegs`, `mats.videos` (`type:'photo'`/`'video'`),
  `capcutMetaEntry()`, `timeline.txt`.
- Locks today: `S.tracks.v1.lock` + `v1lock` toggle; V2 has eye/mute only.
- UNVERIFIED items (need a code check before building, do not assume): which video
  containers Electron `<video>` + ffmpeg accept on the user's PC (MP4 H.264 is the
  safe baseline); which audio path `startFastRender` uses for muxing (for R1);
  whether the draft schema has ANY mask field (for §5.2); whether stickers render
  in `drawRenderFrame`; whether `tlSplit`/`tlDelete` respect `v1.lock`; max
  duration / memory behaviour of a 1-hour base video in `preloadRenderImages`.

## USER ADDITIONS 2026-11-28 09:14 PST — build order (screenshot: Studio Pro zones 1+2)

User's words (Hinglish, verbatim gist): "jo video edition wala segment diya hai usko APEX STUDIO PRO me dijiye, isme 3rd folder add kr do jaise ye 2 dekh rhe hai audio or images ka, vaise hi option me extra jisme bahar ki koi video add kr skte hai. Pehle jb add kr rha tha to audio gaayab ho rhi h is video ki me add kr rha tha. Aur extra add krne k liye Add Layer me jakr dusri video add krna hai, usko bhi proper check kijiye. Us layer ka frame jaise mujhe circle rkhna hai chhota krke jaise reaction dete hai vaise, bilkul normal editor software ke jaise kaam krna chahiye. Jisme audio or image ka role nhi h, bs video dala or start kiya to apna editing wala file open ho jayega, normal apne Edit Video / Make Video wala hota hai same vaise open ho jaye. Sb check krna bahar se layi gayi video ka awaaj visual sb sahi hai na. Aur jo layer me video add krenge uski awaaj ko kam krna hai ya jyada, sb option hona chahiye. Aur layer wali video ko mouse ki madad se left right kar sake aisa banana hai."

### Spec (in addition to §(a)–§(g) above)
1. **3rd drop zone in Studio Pro** — same look as Zone 1 (Voiceover Audio) and Zone 2 (Storyboard Images): "3. Outside Video" — drop any outside video (downloaded clip, phone recording, client video).
2. **Video-only flow:** video dropped, NO audio/images needed → Build → the NORMAL Make Video editor opens (same editor as Edit Video / Make Video), with the video on the timeline. No script paste, no transcribe needed for this flow.
3. **BUG — base video audio disappears (USER ALREADY HIT THIS):** when he added a video earlier, its audio went missing. #1 CHECK: base video audio must survive preview → timeline → Fast Render → MP4 export AND CapCut draft. Prove first with a 10s audible clip (plan §step-2 already ordered this — now a confirmed user-hit bug, not a hypothetical risk).
4. **Layer video via Add Layer:** second video added from Add Layer — full check: add, show, play, cut, move, lock.
5. **Layer frame = reaction style:** circle shape, small size (like reaction videos), resize + drag with mouse (left/right, anywhere) — must behave exactly like a normal editor software.
6. **Layer video volume controls:** per-layer volume up AND down options (slider/buttons).
7. **Verify imported video:** audio + visuals both correct (sound present, picture correct, sync OK) — checked end-to-end before delivery.
8. **Normal-editor behaviour:** layers, cuts, lock, timeline tools work exactly as in the normal Make Video editor — nothing preview-only.

### Open (unchanged from plan)
Q2 fit (black bars vs blurred fill — plan recommends black bars), Q3 PiP muted? (plan assumes yes; base audio ON), Q6 filename `<video-name>-branded.mp4`, Q7 auto-ripple vs manual drag (v1 = manual).

## USER REFINEMENT 2026-11-28 09:27 PST — Add Media same-to-same + zoom/cut (build order for v1.0.9)

User's words (Hinglish, verbatim gist): "jb me Add Media me jau or koi bahar ki video upload kru to same to same chlna chahiye with audio. Kyu jb me video bahar se laekr aa rha tha usme video ki aawaj gayab ho rhi thi, asa nhi hona chahiye. Jitna screen pr kuch laga ho sirf uski layer banni chahiye, extra layer nhi — jaise abhi sirf video hai to video show honi chahiye layer me. Or jisko me zoom krke bich bich me cut kr krke bekar parts ko hata sake asa bhi option dena, aap last time nhi diya tha aapne. Ab me chahta hu asa hona chahiye. Ye same function kaam krna chahiye jo apne regular video editor jaise jo APEX Studio me hota h, sb kuch asa hona chahiye khaskar."

### Spec (adds to the 09:14 spec above)
1. **Add Media → outside video → SAME-TO-SAME with audio.** Upload an outside video from Add Media (Step 5 / editor) and it must play exactly as-is, WITH its audio. Audio disappearing is a CONFIRMED user-hit bug — must NOT happen. (Same rule as §3 above, now explicitly for the Add Media path too, not only the 3rd drop zone.)
2. **NO extra layers.** Only layers for what is actually on screen. Video only → ONLY the video layer shows. No phantom/empty extra layers.
3. **Timeline ZOOM + cut in the middle.** Zoom into the timeline and cut out useless parts from the middle (split + delete middle sections). User says this was NOT given last time — it MUST be in this build.
4. **Same functions as the regular APEX Studio editor — ESPECIALLY.** The imported video must get the full regular-editor toolset (timeline tools, cuts, layers, lock, volume, shapes, drag) — nothing missing vs the normal editor.

### Version decision (user 2026-11-28 09:27 PST)
"mujhe ab direct 1.0.9 wala hi chhaiye" — v1.0.8 is SKIPPED for delivery; v1.0.9 (Round 38) = v2.1 fix + M25 Cancel/Recent + M10 brand-video with the 09:14 + 09:27 specs. v1.0.8 exes stay PRIVATE on Drive, never shared.
