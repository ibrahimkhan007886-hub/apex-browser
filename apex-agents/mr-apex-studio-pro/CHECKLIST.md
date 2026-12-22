# Mr Apex Studio Pro Agent — CHECKLIST.md

Har build se pehle run karo. Ek bhi FAIL = NO-GO.
Marker checks harness (`run-all.js`, SP-*) se; functional checks harness + manual PC test se.

## M1 — Section maujood hai
- [ ] `secStudioPro` section maujood hai (index.html, ≥1).
- [ ] Home card "⚡ APEX STUDIO PRO" maujood hai, `data-go="secStudioPro"`.
- [ ] Section me likha hai: "Sync timestamped images to voiceover automatically — no transcribe needed."
- **Pass:** teeno maujood. **Fail:** koi ek missing.

## M2 — 4 dropdowns
- [ ] Aspect Ratio (`spAspect`, ASPECTS: 16:9/9:16/1:1/4:3, default 16:9).
- [ ] Visual Atmosphere / Theme FX (`spAtmo`, ATMO_LIST 29 options, default Dreamy Stories).
- [ ] Default Transition (`spTrans`, TRANS_FX 22 options, default Slow Fade).
- [ ] Camera Motion (`spCam`: Dynamic Auto Mix / Slow Zoom In / Slow Zoom Out / No Motion).
- **Pass:** chaaro dropdown options se bhare hon. **Fail:** koi dropdown khaali ya missing.

## M3 — Groq transcribe sirf Generate button se (SUPERSEDED 2026-11-26, Round 26)
- [ ] ~~`spBuildStudio` ke build path me Groq call = 0~~ — **SUPERSEDED:** Studio Pro captions ab
      Groq transcribe se bante hain (Captions tab → "Generate Captions from Audio" button, wahi Step 1
      wala whisper-large-v3-turbo + word timestamps + saved Groq key).
- [ ] `spBuildStudio` ke build path me ab bhi 0 Groq call — transcribe sirf Generate button se hota hai.
- [ ] Captions sirf audio se bante hain — Studio Pro se script-paste box HATA diya gaya (spStudioScript = 0).
- **Pass:** transcribe sirf Generate se, build path clean. **Fail:** build karte hi Groq call ho.

## M4 — Build → editor khulta hai (auto-open, FINAL FLOW 2026-11-26)
- [ ] Audio + images drag-drop hote hi (dono maujood) editor AUTOMATIC khul jaye — timeline bane
      + `openEditor()` (debounced 1.5s, sirf ek baar — `_autoBuilt` guard).
- [ ] Manual "Build Timeline & Open Studio" button fallback ke liye rahe — dabate hi wahi behaviour.
- [ ] Audio missing ho to error: "Add a voiceover audio first"; images missing hon to
      "Add storyboard images first" — editor NA khule. Sirf audio ya sirf images → auto-open NAHI.
- [ ] Clear button audio + images + status — sab reset kare (script box ab hai hi nahi).
- **Pass:** teeno behaviour sahi. **Fail:** editor galat time par khule ya error na aaye.

## M5 — Images apne EXACT timecode par (functional, harness SP-F1)
- [ ] Big Cycle ke 61 files (0-00…4-08) → 61 windows, har window start = us file ka timecode.
- [ ] 2:42–2:43 par wahi image jo WAPCut me hai (clip 40/61, "DRIVEN BY EIGHT STRENGTHS").
- [ ] Total = audio duration (Big Cycle 257.6s / 4:17.6). Last window end = audio duration,
      last start + 5s nahi (jab audio duration mile).
- [ ] Duplicate timecode wali file report me aaye ("duplicate timecode …"), silently drop nahi.
- **Pass:** 61/61 exact, scene-at-2:42 sahi, total sahi. **Fail:** ek bhi image galat scene par.

## M6 — Captions sirf AUDIO se (FINAL FLOW, functional, harness studio-pro-caption/test.js A-section)
- [ ] 5 images + audio → auto-open → editor Captions tab → "Generate Captions from Audio":
      mock transcribe → 5 windows, har window ka caption text sahi, preview overlay me caption
      dikhe, T1 lane me caption clips hon, `capChunks` bane, `S.allWords` real word times ke saath.
- [ ] Generate ke baad windows ki ginti NA badle (5 → 5 hi rahe — windows rebuild NAHI hote).
- [ ] Bina audio ke Generate: saaf error "Upload voiceover audio first"; bina Groq key ke:
      "Add your Groq key in Settings" + Settings khule; transcribe fail (429): "Captions failed" +
      Captions tab hint; fail ke baad `SP.capWords` null rahe (khaali captions nahi).
- **Pass:** saare sahi. **Fail:** caption na bane, ya windows rebuild hon, ya error na aaye.

## M8 — Bina captions ke chhup kar gayab NA hon (FINAL FLOW, functional, harness SP-F3)
- [ ] Bina Generate ke Build: `capChunks` khaali (koi phantom caption nahi), Fast Render me kuch burn nahi hota.
- [ ] T1 lane me khaali clips NA dikhen — "No captions — click Generate Captions from Audio in the
      Captions tab to add captions" note dikhe.
- [ ] Preview overlay me wahi hint dikhe (preview-only); editor ke Captions tab me Generate karte hi
      hint gayab aur captions aa jayein (bina rebuild, windows 5 → 5).
- [ ] Studio Pro box ka heading bole: "CAPTIONS — FROM YOUR AUDIO".
- **Pass:** saare sahi. **Fail:** khaali clips dikhen, ya hint na dikhe, ya hint render me burn ho.

## M9 — Caption accuracy lock: window split se caption timing NA badle (2026-11-28, functional, harness caption-lock-test.js)
- [ ] `spGenerateCaptionsFromAudio` → `spTranscribeAudioFile` → `collectOne` real Groq word
      timestamps (`wd.start+off`, `wd.end+off`) `SP.capWords` me; `spApplyGeneratedCaptions` →
      `S.allWords=(SP.capWords||[]).slice()` → `buildCapChunks()`.
- [ ] `buildCapChunks` chunks sirf `S.allWords` se banata hai (start sort + 4-word groups; chunk
      start = pehle word ka start, end = aakhri word ka end) — window boundaries use nahi hoti
      (window-derived synthetic words sirf tab jab `S.allWords` khaali ho).
- [ ] Proof case: anarcho-tyranny sentence (11.0s, 26 words) → 1 window [0,11] par chunks snapshot
      lo → window ko comma-split karke 2 windows [0,5.5] + [5.5,11] banao → chunks dobara banao →
      snapshot EXACTLY same (0 diff: har chunk ka start/end/text identical).
- [ ] Window TEXT (`applyScriptTextToWindows` se) badal sakta hai — caption CHUNKS nahi badalte.
- **Pass:** 0 diff + markers maujood. **Fail:** koi chunk start/end/text badle, ya allWords khaali ho.

## M7 — Aspect warning guard
- [ ] `S._spQuietAspect` guard sirf Studio Pro placement ke dauraan ho; Step 5 ka 16:9 warning same rahe.
- **Pass:** guard maujood + Step 5 unchanged. **Fail:** guard missing ya Step 5 ka warning toota.

## Manual PC test (user — headless ka replacement nahi)
- [ ] Studio Pro: Big Cycle audio + 61 images drag-drop → editor AUTOMATIC khule (1.5s),
      Captions tab → Generate Captions from Audio → captions preview/T1/Fast Render/CapCut me dikhen.

## M10 — Brand an Outside Video: 3rd drop zone + layer video (user order 2026-11-28 09:14)
- **3rd drop zone in Studio Pro** ("3. Outside Video"), same look as Zone 1 (audio) + Zone 2 (images). Video-only flow: drop video → Build → NORMAL Make Video editor opens (same editor as Edit Video / Make Video) — no audio/images/script needed.
- **BUG (user already hit): base video audio disappeared when he added a video.** #1 CHECK: base audio must survive preview → timeline → Fast Render → MP4 + CapCut draft. Prove with a 10s audible clip FIRST.
- **Layer video via Add Layer** (2nd video): full check — add, show, play, cut, move, lock.
- **Layer frame = reaction style:** circle shape, small size, resize + drag with mouse (left/right, anywhere) — like a normal editor.
- **Layer video volume:** per-layer volume up AND down options.
- **Verify imported video:** audio + visuals both correct, sync OK, end-to-end before delivery.
- **REFINEMENT 2026-11-28 09:27 (user): Add Media → outside video → SAME-TO-SAME with audio** (audio disappearing is a confirmed bug — must NOT happen, Add Media path too). **NO extra layers** — only what is on screen (video only → only video layer). **Timeline ZOOM + cut in the middle** to remove useless parts (NOT given last time — must be in this build). **Same functions as the regular APEX Studio editor, ESPECIALLY** — full toolset on the imported video.
**CHECK:**
- [x] 3rd zone visible in Studio Pro; video drop → Build → normal editor opens with the video on the timeline.
- [x] Base video audio plays in preview AND is present in the exported MP4 (volumedetect) AND in the CapCut draft. (MP4: proven in R38 W2; CapCut draft: FIXED in R38-fix M29 — see update below.)
- [x] Add Layer → 2nd video: shows, plays, cuts, drags with mouse, locks; circle + small size works.
- [x] Layer video volume up/down changes the actual output volume.
- [x] **Add Media → outside video plays same-to-same WITH audio (preview + export).**
- [x] **No extra layers: video-only project shows ONLY the video layer.**
- [x] **Timeline zoom works; mid-cut removes a useless part and the gap closes/plays correctly.**
- [ ] Manual PC test: real outside video (with sound) through the whole flow on Windows.

**RESULTS 2026-11-28 — Round 38 v1.0.9 (W2, M10): test `~/workspace/apex-agents/brand-video/test.js` — 100 PASS, 0 FAIL; full harness 364 PASS, 0 FAIL, 16 SKIP (baseline preserved).**
- Base audio preview + MP4: PROVEN. BEFORE: freeze source — `#sceneVid` muted + never unmuted, `renderMixedAudioWav` returned `null` with no voiceover/music → silent MP4 (video-only mux of the 10s test clip: 0 audio streams). AFTER (ffmpeg mix mirroring the new `renderMixedAudioWav` slice plan): 6s export from a 10s clip with middle [3,7] cut — 1 audio stream, duration 6.0s, audible (mean −21.1 dB on the source tone; export volumedetect > −30 dB), FFT: 0–1s = 440 Hz, 4–5s = 660 Hz (cut content CONTINUES from source 8s — no restart), 1.5–2.5s = 440 + 880 Hz (layer mixed in).
- Layer video: `splitExtraClip` vm tests pass (second half `srcOffset` = cut point − start; locked layer refuses split); `tlSplit` vm tests pass (plain split `videoOffset`=4; mid-cut cumulative 4.5s → absolute 8.5s, third part `videoOffset`=8.5); circle/square force 1:1 in `extraRectFor`; corners clamp 5–95.
- Layer volume: 880 Hz magnitude ratio vol 0.5 vs 1.0 = ~0.50 (D2k) — volume wiring works in the mix; preview clamps at 100% (HTMLVideoElement max 1.0) while export gain goes to 150% — documented mismatch.
- Add Media same-to-same: defaults are start 0 / end = totalDur / size 30 / circle if reaction, volume 1; layer audio enters both the Fast Render mix and the normal render audio graph.
- No extra layers: T1 lane gated on `!brandVideo`; brand builder clears audio/music/extraMedia.
- Zoom: pre-existing `tlZoom` 0.5–3x + `mtZoomIn/Out/Range`/`tlFit` (no new zoom code needed); mid-cut proven by C3d/C3e + D2f (6.0s).
- **UPDATE 2026-11-28 ~12:30 PST (R38-fix, Mr Video M29 — user authorized 11:34 PST "KR DO AAP TO", G10 exception): CapCut draft base audio FIXED.** `createCapCutDraft` (main.js, scene-material block) now sets `has_audio: true` + segment volume = base volume for brand-video motion clips (muted v1 track → volume 0); no extra audio-track segment — base audio rides the video clip. Caller passes `brandVideo` + `baseVolume` from `openInCapCut` (fast path + chunked `meta`). NEW test `apex-agents/brand-video/capcut-base-audio-test.js`: **43 PASS, 0 FAIL** — BEFORE (freeze): draft FAILED on missing `draft_cover.jpg`, material `has_audio=false`, segment `volume=0`; AFTER (live, both builds): draft OK, `has_audio=true`, `volume=1`, 0 audio-track segments, `totalUs=10000000`, draft asset audible (volumedetect), cover present. Bonus fix in the same function: motion-only projects can now produce a draft at all — best-effort 1-frame cover grab from the first motion video, `cover: ''` if none (CapCut shows its own thumbnail). MP4 still survives post-patch (D2e/D2f/D2g; mean −23.9 dB). `createCapCutDraft` hash now `e8774a8850d57973920cd23e5d0ab64b`; `g10-verify.py` **GO** vs r38 freeze (HOLD/extendLastWindowToAudio/placeImageFile/preflight byte-identical). Full harness 364/0/16; brand-video 104/104. STILL OPEN (same locked area, NOT fixed here): draft hold logic stretches a pre-gap video scene across a deleted middle part, and a square layer reaches CapCut as a box (`rxClip` squares only for circle). Also still open: draft `source_timerange.start` is 0 for cut brand scenes (picture/audio self-consistent but start at source 0, unlike the MP4) — follow-up sketched, out of M29 scope.
- Manual PC test still pending (user's Windows PC): preview play, Fast Render, CapCut open.

## M11 — R40 No.1: Overlay sits ON TOP of outside-uploaded media (2026-11-28, Round 40 v1.0.11)
- **ROOT CAUSE (found in freeze source, not guessed):** in the `playerBox` DOM, `#sceneVid` came AFTER `#extraOverlay`, so an outside-uploaded (brand) video painted OVER the overlay in preview — the overlay was invisible on outside media. Fast Render export already had it right (`drawRenderFrame` draws base first, overlay after) and the CapCut draft already had it right (reaction video track in main.js) — only the preview was wrong.
- **FIX (index.html only, both builds, markers R40-OV1/R40-OV2):** `#extraOverlay` moved AFTER `#sceneVid` in the DOM + `z-index:3` (CSS rule + inline style); 4 corner resize handles (`.rx-handle`, drag to resize 20–100%, snapped to 5%, Size slider follows, locked layers refuse with a toast); corner preset buttons (Top-left 10/12, Top-right 90/12, Bottom-left 10/88, Bottom-right 90/88, clamped 5–95 via `setExtraPosFor`); shape buttons (Circle / Box / Frame / 1:1 Square) apply INSTANTLY — `extraRectFor` forces 1:1 for circle/square and the shape handler calls `applyExtraMedia()` at once (preview + export + CapCut note read the same shape). Existing overlay engine reused (`S.extraMedia`, `extraRectFor`, `extraShapeOf`); nothing rewritten.
- **CHECK:**
- [x] Overlay renders above base media in preview (DOM order + z-index), Fast Render export (overlay drawn after base frame, circle clipped), and CapCut draft (reaction track, shape/x/y/size carried).
- [x] Manual resize: drag handles change `it.size` → `extraRectFor` rect changes (vm: size 50 → w 400, size 80 → w 640 on an 800px box); size slider still works.
- [x] Move to a corner: drag on preview + 4 corner preset buttons; vm: `setExtraPosFor(200,-20)` clamps to x=95,y=5 and saves per-scene + default.
- [x] Shape instant: vm circle/square rects are square (225x225), box keeps 16:9 (400x225).
- [ ] Manual PC test: real outside video + overlay on Windows — drag/resize/corner/shape in preview, Fast Render MP4, CapCut open.

## M12 — R40 No.2: Media panel = ONLY Add Media (2026-11-28, Round 40 v1.0.11)
- **CHANGE (index.html only, both builds, marker R40-OV4):** the separate `🎬 Add Reaction Video` button + `spAddReactionFile` input REMOVED from the Media panel (`PANELS.media`) in both builds, in the only editor where it appears (wiring removed too). Its capability merges INTO Add Media: uploading via Add Media sets `_needsChoice` and the panel shows a chooser — **🎬 Overlay** (video becomes a reaction-style overlay: `role='reaction'`, `shape='circle'`, draggable, Circle/Box/Frame row below) / **📺 Main video** (new `setExtraAsMain()` replaces the current scene's media in place — direct `S.images` edit like `insertExtraClip`, G10 `placeImageFile` untouched) / **✂ Cut in timeline** (existing `insertExtraClip`, video only). The underlying engine `addExtraMediaFiles(files,true)` is KEPT, not deleted.
- **CHECK:**
- [x] `spAddReactionBtn` / `spAddReactionFile` elements: 0 in both builds; exactly one `spAddMediaBtn` per build.
- [x] Chooser renders for a fresh Add Media upload (vm: `Where should it go?` + all 3 destinations); Overlay choice sets reaction/circle (vm + source); Main video replaces scene media and removes the V2 item (vm: scene 1 url replaced, `extraMedia` empty, toast shown).
- [x] Team-only difference preserved: Team media panel keeps its trailing `＋ More Images` (`spGoBulk`) button; Admin never had it.
- [ ] Manual PC test: Add Media → upload a video → pick each of the 3 destinations on Windows.

## M13 — R40 No.3: CapCut-style layers — Added badge + lock / show-hide / order (2026-11-28, Round 40 v1.0.11)
- **CHANGE (index.html only, both builds, markers R40-OV3/R40-OV5):** media bin (`extraMediaListHtml`) now renders a `✓ Added` badge via `extraMediaAddedBadge()` — ONLY on media already placed on the timeline (in `S.extraMedia` with a real time span); unplaced/removed media renders NO badge, and the list re-renders on every add/remove so the badge updates live. Layers: per-layer **show/hide** is NEW (`it.hidden` + 👁/🙈 button; hidden layers are skipped in the preview pick, the Fast Render frame, the CapCut-draft `reactionP` filter, and both render-audio mixes, and dimmed to 45% on the V2 lane); **lock** and **up/down ordering** already existed and are pinned by tests (lock refuses move/edit/split/delete; list order governs which overlapping overlay the preview shows — first visible wins). Timeline left intact: no lane/layout code touched; `node --check` passes on all 4 inline scripts + main.js in both builds.
- **CHECK:**
- [x] Badge: vm placed item → `✓ Added`; item not in `S.extraMedia` → no badge; after removal list shows no badge.
- [x] Hide: vm hidden first layer skipped (next visible layer becomes active); all hidden → no active overlay; source: hidden skipped in preview/export/CapCut/render mixes.
- [x] Lock/order: lock toggle + up/down buttons present; vm order swap changes the active preview pick.
- [ ] Manual PC test: hide a layer and confirm preview + export + CapCut all skip it; badge appears/disappears live on Windows.

**RESULTS 2026-11-28 — Round 40 (this worker, M11–M13): test `~/workspace/apex-agents/editor-overlay/test.js` — 108 PASS, 0 FAIL** (run against the r40 freeze dirs; log `/tmp/r40ov/test-final.log`). G10 verified with the official `apex-agents/g10-verify.py` extractor: buildWindows `91011c28…`, HOLD `33bdced6…`, `extendLastWindowToAudio` `1aa61898…`, `placeImageFile` `b67663f9…`, `createCapCutDraft` `e8774a88…`, preflight `50b0eac6…` — all == known hashes in BOTH builds; `main.js` carries 0 R40 markers. Admin `index.html` +6,148 B, Team `index.html` +6,148 B (identical patch; admin/team diff stays at the pre-existing 543 lines). Markers: 21 × `R40-OV*` per build (OV1 ×6, OV2 ×1, OV3 ×1, OV4 ×6, OV5 ×7 — Admin lines 198, 199, 1104, 5145, 5971, 5988, 6010, 6037, 6048, 6073, 6082, 6141, 6157, 6460, 6634, 6642, 6643, 7010, 7171, 7303, 7465; Team lines 200, 201, 1078, 5116, 5942, 5959, 5981, 6008, 6019, 6044, 6053, 6112, 6128, 6431, 6606, 6614, 6615, 6982, 7143, 7275, 7437).
- **HONEST GAPS (not fixed here, all outside this worker's region):**
  - **Image overlays do NOT reach the CapCut draft** (video overlays do, as the reaction track). The `reactionP` filter and `createCapCutDraft` in main.js are video-only, and main.js is G10-locked — the timeline.txt note for it also lives in `createCapCutDraft`, so no note could be added from index.html. Needs a G10 exception or a follow-up worker with main.js access. Preview + Fast Render DO show image overlays on top.
  - **Only one overlay renders at a time in preview** (`applyExtraMedia` has a single img/video element; `activeExtraItem` returns the first visible layer). Layer order decides WHICH one shows when several overlap — true multi-overlay stacking in preview would need extra overlay elements.
  - **No Windows live test** (VM only): preview drag/resize, Fast Render MP4 volumedetect, and CapCut-open checks are manual-PC items above. No live Groq/network call was needed or made.
  - **NOTE for coordinator:** while this worker ran, `main.js` in the freeze changed after this worker's patch (mtime 2026-11-28 22:18:38 UTC; Admin md5 now `6c931e488a95215f9a265b3449dc1d66`, Team `de04fa02967f3343d3ecba4f44185f93`, vs live v1.0.10 `b7f86fb1…`/`a0d748b0…`). This worker never touched `main.js`; its G10 regions still match the known hashes (re-verified after the change), so the delta is another worker's region — flagging so the merge check doesn't attribute it here.

## M14 — R40 No.4/5/6: Clip operations + speed/pitch/flip/split + timeline smoothness (2026-11-28, Round 40 v1.0.11)
- **CHANGE (index.html only, both builds, markers R40-EC1–EC17, 60 occurrences per build; `main.js` never written):** clip settings live ON the window object (`{speed, pitch, flip, srcDur}`; `srcDur` = duration at speed 1) so they ride undo snapshots, the render snapshot and CapCut file times automatically.
  - **No.4 — select / delete / cut / clip / move:** click a V1 clip = select it (`selectClip`, gold `.mt-clip.sel` outline, follows seeks via `showScene` without a rebuild); toolbar buttons `tlSpeed` / `tlFlip` / `tlMoveL` / `tlMoveR` / `tlTrim` + right-click menu (7 actions: speed/split/trim/flip/moveL/moveR/delete) + keyboard (capture-phase `window` keydown: **Ctrl+R** speed dialog, **Delete/Backspace** delete clip, **Ctrl+ArrowLeft/Right** move clip; plain keys and input targets ignored, Ctrl+R never reloads, Ctrl+Arrow never moves captions). Delete ripples: later windows re-time contiguous so the gap closes (`deleteClipAt` + `rippleCloseFrom`); Delete Left ripples from 0. Move swaps neighbouring windows — settings travel with the clip.
  - **Speed:** `setClipSpeed(i, rate)` validates 0.25–4 (0/−1/99/NaN/abc rejected, clip unchanged), retimes the clip (`end = start + srcDur/rate`), ripples later windows, and shifts time-anchored extra media / placed My Audio / `musicStart` with it. Speed back to 1x restores exact original times. Dialog (`#clipSpeedDlg`) has presets **0.95× / 1× / 1.5× / 2×**, a manual number input (0.25–4), a pitch slider −12…+12 semitones, and a Flip toggle — one `edPush()` per Apply (single undo step).
  - **Pitch:** effective rate `clipEffRateOfWin(w) = speed × 2^(pitch/12)`; pitch 0 = pitch follows speed. Preview sets `playbackRate = effectiveRate` + `preservesPitch=false`; the same effective rate drives picture seek and audio in preview (`playScene`), Fast Render (`drawRenderFrame` seek, `_syncRenderVideoAudio`) and the Fast Render mix (`renderMixedAudioWav` via `BufferSource.playbackRate`), so A/V stay in sync.
  - **No.5 — flip + split out useless parts:** `w.flip` boolean; preview via `applyMotion` (re-applied in the `playScene` frame loop) + `#sceneVid` transform in `showScene`; Fast Render via `scaleF *= -1` in `drawRenderFrame` (negative `dw` recentres); flipped scenes skip the base cache and keyed-chroma canvas (both draw unflipped). `splitClipAtPlayhead(i, tAbs)` splits at the playhead (keeps `videoOffset`, splits `srcDur` pro-rata, carries speed/pitch/flip to the second half); split + delete-middle + ripple = the "remove useless part" flow. `trimClipToPlayhead(i)` shortens a clip to the playhead and ripples later clips earlier (refused <0.5s from an edge). Split refused at the edge and with no image yet.
  - **CapCut honesty (G10 untouched):** `createCapCutDraft` NOT modified; `clipNotesFor()` emits a per-scene note into `timeline.txt` via `openInCapCut` (Fade Out precedent), e.g. "NOTE: Scene 2 — APEX clip speed 1.5x, pitch +2 semitones, flipped left-right. The CapCut draft plays this clip at 1x … set … by hand in CapCut." Clean project → zero notes. No CapCut field invented.
  - **No.6 — timeline smoothness (MAIN):** (1) `scheduleTimelineBuild()` — rAF-coalesced rebuilds; zoom sliders/buttons route through it (no rebuild per mousemove). (2) `mtCacheKey()` change-cache in `buildMultiTrack` — cheap numeric fingerprint (window times/speed/pitch/flip/text, capChunks length + `S._capVer` bumped in `buildCapChunks`, image done-count, extra-media times, zoom, `ED.idx`, audio/music, track toggles, caption preset, visible range); unchanged key → skip the `innerHTML` rebuild (thumbnails stay decoded), only the playhead updates. (3) Visible-window-only T1 captions: `mtVisibleRange()` from `#mtScroll` (+10% buffer); off-screen caption clips get no DOM nodes (original `data-cap` index preserved); scroll listener on `#mtScroll` (rAF-throttled) schedules rebuilds; null range (no layout / fully zoomed out) renders everything. V1 clips always rendered (61 divs, the editing surface). (4) `drawWaveform` early return when cached peaks already drawn at the same width (skips the canvas resize that clears it).
- **CHECK — test `~/workspace/apex-agents/editor-core/test.js` (`node test.js [adminDir] [teamDir]`, defaults to the live build dirs): 112 PASS, 0 FAIL against the r40 freeze dirs** (A static 58 + B vm behaviour 40 + C perf 14, per build where applicable). B (real extracted functions in a stub-DOM vm): speed 1.5x/0.95x/manual 2.25x retime + ripple + restore; invalid speeds rejected; pitch math (1.5 / 2.0 / 0.5) + clamp ±12; flip toggle + title; delete-middle ripple + undo snapshot; split video at 4s (2nd part `videoOffset` 9) + at 7s, delete middle → gap closes (`videoOffset` 12 kept); trim to 6s + edge refusal; move with settings travelling + bounds; CapCut notes; dialog Apply 0.95/1.5/2.25/invalid-99/pitch-3; keyboard vm (Ctrl+R / Delete / plain-r / Ctrl+ArrowRight / input target); context menu vm; export snapshot carries speed 1.5 / pitch −2 / flip. C (Big Cycle: 61 scenes, 257.6s, 650 caption chunks): first build 61 V1 + 650 T1; identical rebuild = 0 lane writes; `selectClip(5)` = 1 rebuild + scene 5 marked; 20 rapid schedules = 1 rebuild; scrolled T1 = 305 visible captions (239 at scroll 0) vs 650; waveform width set 0 extra times.
- **BEFORE/AFTER smoothness (VM stub-DOM harness, string-build cost only — Electron layout/paint + thumbnail re-decode are NOT measurable here; the user's PC is the real proof):** full rebuild (cache bypassed, 20 runs) Admin **113.90 → ~70–72 ms**, Team **71.75 → ~67–72 ms**. The full-rebuild string cost barely moved — the real wins are rebuilds AVOIDED: cache-hit rebuilds ~0 ms (was a full ~114/72 ms rebuild), zoom drags coalesce to 1 rebuild/frame (was 1 per mousemove), scrolled timeline builds ~half the caption DOM (305 vs 650 nodes). Before: 2 lane `innerHTML` writes per rebuild, ~368 KB HTML per rebuild.
- **G10 verified by the same test run (A10–A15, both builds):** buildWindows `91011c28…`, HOLD `33bdced6…`, `extendLastWindowToAudio` `1aa61898…`, `placeImageFile` `b67663f9…`, `createCapCutDraft` `e8774a88…`, `capcutVerifySceneTiming` byte-identical; `main.js` carries 0 R40 markers. Helpers block byte-identical admin vs team; R40-EC lines identical as sets. Current freeze lines: Admin 5293–8365, Team 5265–8338. Patch script kept at `~/workspace/apex-agents/editor-core/patch.py` (31 exact-anchor edits, fails loudly on anchor mismatch); pre-patch backup at `~/workspace/apex-agents/editor-core/backup-r40-orig/` (Admin 2,399,023 B MD5 `d08e2950…`, Team 2,388,068 B MD5 `73a18362…`).
- [ ] Manual PC test: Ctrl+R speed dialog + preview + Fast Render MP4 (speed/pitch/flip audible/visible), CapCut draft open + timeline.txt note, 61-scene project scroll/zoom/drag smoothness on Windows.
- **HONEST GAPS (not fixed here):**
  - **No live Electron/Windows proof** — preview, Fast Render export and CapCut draft opening verified only by static source checks + vm logic tests, never run in the app on a real PC. The pitch-shift coupling and `preservesPitch=false` preview behaviour need a human ear/eye check.
  - **Voiceover/captions are NOT retimed** when a clip speeds up or moves (captions come from absolute Groq word timestamps; the voiceover file is uncut) — same pre-existing caveat as delete.
  - **Pitch shift is resampling-style** (source advances with the shift); ±2–3 semitones is near-exact, large shifts visibly advance the picture. No phase-vocoder / ffmpeg `asetrate` path (out of region — main.js).
  - **Flip transition (`transFx='flip'`) + clip flip double-negates** during the 0.4s transition (net normal image) — cosmetic edge case, accepted.
  - **Freeze kept changing under this worker** (siblings editing concurrently; Admin `index.html` grew 2,399,023 → 2,433,774 B during the task). Tests were re-run green (112/0) against the freeze as it stood at delivery; the coordinator owns the final merge check. LAY marker count moved 30 → 29 in the same period (LAY worker's own edit, not mine).

## M15 — WapCut-studio lane layout (Round 40, No.7 + No.10, 2026-11-28)
**What it is:** captions lane ON TOP, image slab in the MIDDLE, audio lane at the BOTTOM — the WapCut-studio arrangement — in ALL THREE editors at once. The three editors (Studio Pro `spBuildStudio`, Make Video `bulkGoMakeVideo`, Image to Video `secMotion` + `placeMotionVideoFile`) all open the ONE shared editor (`openEditor()` → `buildTimeline()` → `buildMultiTrack()`), so one patched timeline covers all three — proven by test E-section (5 `openEditor()` occurrences = 4 call sites + 1 definition; chain verified in both builds).
**Changed (both builds, byte-identical patch, +20,649 B each; `main.js` untouched):**
- **No.7 lane order (R40-LAY3):** the five `rows.push(lane(...))` calls in `buildMultiTrack()` reordered to T1 captions → V1 images → A1 voiceover → A2 music → V2 extra media. Same rows, same toggles, only the order changes.
- **No.7 image slab (R40-LAY4):** every V1 clip now shows its duration (`mt-dur` badge, `fmt(d)`), has a right-edge resize handle (`mt-rsz`, `data-rsz`), and the SELECTED clip gets the existing `.mt-clip.sel` outline + a remove × (`mt-x`, `data-lay-x`). T1/A1/A2 clips get `.sel` when selected (`layIsSel`).
- **No.10 clip toolbar (R40-LAY2/LAY5/LAY7):** a `#layClipBar` strip directly above the lanes (inside `#multiTrack`) shows the selected clip + Cut / Paste / Remove / ◀ Back / Fwd ▶ / −0.5s / +0.5s — always visible, no hidden modes. Buttons disable honestly where an op has no meaning (A1 voiceover: all 5 disabled — it is one full-length clip; T1 window-fallback captions: note says to Generate Captions from Audio first).
- **No.10 ops (R40-LAY6–LAY12, new `lay*` functions after `buildMultiTrack`):** `laySel`/`layIsSel` (selection, default = selected V1 scene), `layCut`/`layPaste`/`layRemove` (clipboard `LAYCLIP`, project-id guard — cross-project paste refused), `layMoveScene`/`layMoveCap`/`layMoveAudio` (V1: swap window+image pairs, durations travel with the image; T1: swap the two chunks' word-time spans; A2: shift start ±1s), `layResizeScene` (ripple: this window's end moves, ALL later windows shift by the same amount — windows stay contiguous, no gaps/overlaps; 0.5s–30s clamp; last scene never runs past the voiceover end), `layWireBar` (delegated toolbar clicks on `#multiTrack`) + `layWireLanes` (delegated lane-click selection + pointer-drag edge resize with live ghost badge, commit on release). Every op reuses existing machinery — `edPush()` (undo), tlDelete/tlDup splice pattern (windows + images + `reindexImages()`), `capChunks=null` rebuild from `S.allWords` only (M9 holds: 0-diff proven in test F20) — and is blocked while a render runs (same gate as `edUndo`). G10 functions NEVER touched.
- **CSS (R40-LAY1):** `.mt-dur`, `.mt-rsz`, `.mt-x`, `.lay-bar` (+ `.lay-sel`, disabled-button style).
**Markers:** `R40-LAY1`..`R40-LAY12` (30 occurrences per build).
**Tests — `~/workspace/apex-agents/editor-layout/test.js` (`node test.js [adminDir] [teamDir]`, defaults = live builds): 123 PASS, 0 FAIL** vs the r40 freeze dirs (L static per-build + E three-editor convergence + G G10 + F vm functional on the REAL extracted LAY code: ripple resize [0,5],[5,9],[9,14] → +1s → [0,6],[6,10],[10,15]; 0.5s min clamp; last-scene audio clamp; V1 move swap; T1 move/remove/cut/paste incl. playhead paste; cross-project paste refused; render guard; toolbar + lane-click + edge-drag wiring end to end). `node --check` on the extracted inline scripts: **0 syntax errors, both builds.** `g10-verify.py`: **GO** (all 6 regions = authorized hashes; `buildMultiTrack` + LAY block byte-identical admin vs team).
**Two bugs found by the worker's own checks and fixed in-region (both builds):**
1. **Missing quote (reported by the BG-remove worker, also caught by this worker's `node --check`):** the R40-LAY4 line had `...</span>+(i===ED.idx?'<button ...` — one closing `'` missing after `</span>` → `SyntaxError: Unexpected token 'class'`, whole main script failed to parse. Fixed to `...</span>'+(i===ED.idx?'<button ...` (admin line 5272, team line 5244); `node --check` clean after.
2. **Misplaced wiring (caught by this worker's own test, AL15/TL15):** the first patch script's Python brace matcher used `for k in range()` (rebinding discards comment-skip increments), so it overshot `buildMultiTrack`'s end and put the `layWireBar()`/`layWireLanes()` calls at the end of `spGenerateCaptionsFromAudio` instead — toolbar/lane selection would only have been wired after a caption generation. Fixed with a corrected while-loop brace matcher that PROVES the insertion point is `buildMultiTrack`'s true end (lands exactly on the `}` before the Captions comment); wiring now at admin 5424–5426 / team 5396–5398, and `spGenerateCaptionsFromAudio` contains no `layWire` reference. Patch script corrected for the record (`/tmp/patch_lay.py`); wiring fix script `/tmp/fix_lay_wiring.py`.
**Honest gaps / user-directed-edit notes:**
- V1 lengthen/move RIPPLES later windows (CapCut behaviour) — a manual edit changes later scenes' absolute times; build-time exact-timecode placement (M5) is only changed when the user edits it, and Ctrl+Z restores it (every op does `edPush()` first).
- A1 voiceover has no cut/paste/move/remove — it is a single full-length clip with no per-segment model; the toolbar says so. A2 (My Audio / music) clips have the full op set; V2 extra-media clips are the overlay worker's region (untouched here).
- T1 ops need REAL Groq-word captions; window-fallback/synthetic captions are not editable words (toolbar explains).
- No live-browser / Windows-PC test done in this round (headless checks only, same as other R40 workers) — user PC test still pending, like M10.
- **Concurrent-edit note:** other R40 workers were editing the same freeze files during this work (admin `index.html` md5 changed 3× between reads; R40-OV + R40-EC12 + R40-GRID7 markers landed mid-round). Patch + fix scripts used content anchors + a re-read md5 guard before every write, and the final test re-verified the finished files — but the coordinator should re-run `editor-layout/test.js` + `g10-verify.py` at merge time in case a later worker edit touches `buildMultiTrack` again.
**Files:** patched `~/workspace/apex-freeze-20261126-r40/admin/index.html` + `~/workspace/apex-freeze-20261126-r40/team/index.html` (same +20,649 B, then −1 B wiring move); test `~/workspace/apex-agents/editor-layout/test.js`; scratch scripts `/tmp/patch_lay.py`, `/tmp/fix_lay_wiring.py`, `/tmp/lay_block.js` (not deliverables).- 3rd zone → normal editor: markers A1–A7 + C4 (builder resets state, 1 window = whole video, 1 scene `videoOffset:0`, `brandVideo=true`, `openEditor()`).
