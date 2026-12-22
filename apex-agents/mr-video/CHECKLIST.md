# Mr Video Agent — CHECKLIST.md

Har build se pehle run karo. Ek bhi FAIL = NO-GO.
Marker checks harness (`run-all.js`, VID-*) se; functional checks harness + manual PC test se.

## M1 — Timeline total = audio duration (WAPCut benchmark)
- [ ] Big Cycle project: total 4:17.6 (257.6s) — 3:52 jaisa chhota total FAIL hai.
- [ ] Last scene audio ke end tak jaye (`extendLastWindowToAudio` maujood, last window end = audio duration).
- [ ] First scene 0 se shuru ho.
- **Pass:** total == audio duration (±0.5s). **Fail:** total chhota ya bada.

## M2 — Image apne EXACT timecode par (functional, harness VID-F1)
- [ ] Big Cycle ke 61 files → 61 clips, har clip start = us file ka timecode.
- [ ] 2:42–2:43 par scene = clip 40/61 "DRIVEN BY EIGHT STRENGTHS" (WAPCut jaisa).
- [ ] Scene 43/61 "COUNTRY EDUCATES PEOPLE" 2:42 par dikhna FAIL hai (yehi round-22 ka bug tha).
- **Pass:** 61/61 exact + scene-at-2:42 sahi. **Fail:** ek bhi image galat time par.

## M3 — Caption preset = preset (T1 + preview + render)
- [ ] `updateT1CapColors()` maujood aur preset change par chale — T1 clips ka colour/font/uppercase
      active preset jaisa ho, hardcoded `background:#5b5b5b;color:#ffd21f` kabhi nahi.
- [ ] Har ek `CAP_PRESETS` ka apna `hl` highlight ho (≥10 `hl:'` entries).
- [ ] Preset badlo (Cinema Sub-Box → MrBeast → Sentence Highlight): preview overlay + T1 lane
      dono ka style har baar badle.
- **Pass:** teeno sahi. **Fail:** preset dabane par kuch na badle.

## M4 — Transitions / effects
- [ ] `effectiveTransFx` slide → `'slideleft'`; panel map `slide:'slideleft'`.
- [ ] `return 'violet'` = 0 (code me kahin nahi). "Violet Strips" preset khud theek hai —
      par CapCut me uska equivalent nahi, timeline.txt me report hona chahiye.
- [ ] Slide scene ka CapCut draft me real intro animation ho ("Slide Left", 500ms).
- **Pass:** slide→slideleft, violet 0. **Fail:** koi bhi `return 'violet'`.

## M5 — Zero-window / overlap
- [ ] Zero-duration window kabhi emit nahi hoga (`emptyWindows` handling maujood;
      empty scene neighbour me merge ho + report me naam aaye).
- [ ] Overlap ≤0.5s auto-correct ho (`autoCorrected` me naam aaye); real >0.5s overlap
      do non-empty windows ke beech BLOCK kare (scene + time bataye).
- [ ] Carl Jung Scene 22 (2:17–2:17) jaisa empty window dobara export na roke.
- **Pass:** teeno sahi. **Fail:** zero window bane ya real overlap chhup jaye.

## M6 — Fast Render + export dialog (F1–F2)
- [ ] `exFast` (Fast Render toggle) top-level wired ho — `exUHD` handler ke andar nested NA ho;
      pehli baar kholte hi ek baar toggle ho.
- [ ] `exCodec` (VP9 → WebM + normal render, Fast Render fail hone par toast),
      `exColor` (Rec. 2020 → bt2020/pq, fallback Rec. 709 + toast),
      `exAudioFmt` (AAC/WAV → `renderMux` audioCodec; main.js map mp3→libmp3lame, aac→aac, wav→pcm_s16le),
      `bulkAuto` + `maybeAutoStartBulk` — sab wired hon, koi dead control nahi.
- [ ] `RENDER-SPEED` markers (×10) + `hardwareAcceleration:'prefer-hardware'` maujood;
      Fast Render 1080p, no downscale.
- **Pass:** sab wired. **Fail:** koi control dead ho ya toggle double-fire kare.

## M7 — CapCut same-to-same (preflight + draft)
- [ ] `capcutVerifySceneTiming()` + `CAPCUT-PREFLIGHT-VERIFY` maujood; export se pehle chale.
- [ ] Draft total (`totalUs`) = audio duration; clips ke start/end editor jaisi hon;
      audio segment poori length ka ho; captions windows ke andar hon.
- [ ] `capcutVerifyCaptionStyle()` caption-style.json + har text material ko active preset se milaye.
- [ ] Jo transfer nahi ho sakta (sepia, hue-rotate, 14 atmosphere FX, sticker emoji, violet)
      timeline.txt me report ho — kabhi fake nahi.
- [ ] Caption size lock: `force_apply_line_max_width: true` (main.js), long captions wrap hon, shrink nahi.
- **Pass:** preflight pass + draft times editor jaisi. **Fail:** draft ka total/time alag ho.

## M8 — English-only UI (F3)
- [ ] Visible UI me 0 Hinglish lines. Allowed Devanagari sirf: "Hindi (हिन्दी)" dropdown + regex "।".
- **Pass:** 0. **Fail:** ek bhi visible Hinglish string.

## M9 — Preview stable (timeline scroll par preview na hile)
- [ ] `.stage` overflow-x:hidden ho; timeline ka horizontal scroll sirf `#mtScroll`
      (`.mt-scroll`, overflow-x:auto) ke andar ho; ruler + lanes `#mtScroll` ke andar hon;
      preview dock (`#previewDock`) `#mtScroll` se bahar ho.
- [ ] Timeline zoom 230% par bhi preview apni jagah rahe; zoom controls (`.mt-head`)
      scroll area se bahar rahen (dikhte rahen).
- [ ] `.preview-dock` sticky top:0 barkarar rahe (vertical scroll par preview dikhta rahe).
- **Pass:** timeline aage scroll karo to sirf timeline hile, preview ek jagah rahe.
  **Fail:** preview left side me chala jaye ya chhota ho jaye.

## M10 — Caption preset: sirf apna pattern/style/color + auto-apply to all
- [ ] White presets ka `hl` #FFFFFF ho: Montserrat White, Clean Outline Minimal,
      Classic Minimal (pehle cyan/blue/yellow the — pehla word rang-biranga ho jata tha).
- [ ] Viral presets ka `hl` waisa hi rahe: Sentence Highlight / APEX Viral / Karaoke Pop
      #FFD21F (yellow active word unki style hai — ye feature hai, bug nahi).
- [ ] Preset select (grid ya dropdown) karte hi `capPosScope='all'` + `capScenePos={}` ho —
      preset saare scenes par ek saath set ho; "Apply to All Scenes" dabane ki zaroorat nahi;
      toast "applied to all scenes" aaye.
- [ ] Preview overlay + T1 lane + Fast Render + CapCut draft — chaaro jagah sirf selected preset
      ke colours hon (white preset → highlight white, 0 yellow).
- **Pass:** white preset par pehla word white ho; preset ek click me sab scenes par lage.
  **Fail:** white preset par pehla word yellow ho, ya preset sirf current scene par lage.

## M11 — Audio + Media panels (har panel ek-ek karke)
- [ ] Audio panel: Import Music/SFX, Replace A1, My Audio (play/add/delete/drag), music file
      choose, 10-track library, music vol, voice vol, Voice Isolation — sab kaam kare.
- [ ] **Remove Music button** (`#spRemoveMusicBtn`) maujood ho — music choose karne ke baad hatane ka
      tareeka ho; click par `S.musicFile=null`, `S.musicURL=''`, `S.musicStart=0`, `setupMusicAudio()`
      chale; music na ho to "No background music set" toast aaye (galat delete nahi).
- [ ] Media panel: Add Media (overlay/insert), Reaction Video, list me delete/pos/shape/size/
      opacity/Y-drag — sab kaam kare.
- [ ] **Layer ↑/↓** (`data-extra-layer`) har extra media item par ho — up = list me upar (preview
      me pehle dikhe), down = neeche; pehle item par up / aakhri par down no-op ho; move par
      undo push + `buildMultiTrack()` chale.
- **Pass:** remove music + layer order dono kaam kare. **Fail:** music hatane ka tareeka na ho,
  ya layer button dikhe par order na badle.

## M12 — Effects / Transitions / Filters (manual grading)
- [ ] **4 naye classic effects** hon: Neon Pop, Sunset, Frost, Golden Hour — `EFFECTS` map me
      CSS filter strings hon; `combinedFilter` + `gradeOffsetsFor` unhe parse kare
      (brightness/contrast/saturation keyframes; sepia/hue unmapped report hon, fake nahi).
- [ ] **Cut default (R48 2026-11-30):** naye project ka `transFx='cut'` ho (koi transition
      pre-applied nahi); `sceneTransOf` default `'cut'` ho; `effectiveTransFx` default
      `'cut'` ho; user ne khud 'slowfade' chuna ho to wahi rahe aur export me cross-dissolve
      ho (kabhi black frame nahi). CapCut draft me slowfade → Fade In intro animation (effect_id
      6798320778182922760) map ho (explicit pick, unchanged).
- [ ] **Filters panel — Manual Color Grading:** Saturation (0–200), Brightness (50–150),
      Contrast (50–150), Warmth/Temperature (-100..100) sliders hon (`data-adj` + value label);
      slider hilaate hi `p.adjust` badle + preview update ho; `combinedFilter` me warm>0 →
      sepia, warm<0 → hue-rotate; `fixProj`/`newProjectObject` me `adjust.warm:0` default ho.
- **Pass:** naye effects + fade default + 4 grading sliders — preview, Fast Render aur CapCut
  grade keyframes teeno jagah. **Fail:** koi slider dead ho ya naya effect preview me na dikhe.

## M13 — Adjustment: Green Screen (Chroma Key) + Cancel this project
- [ ] **Chroma Key section** Adjustment panel me ho: ON/OFF toggle (`#spChromaToggle`), key colour
      picker (`#spChromaColor`, default #00FF00), Tolerance (0–100), Edge smoothness (0–100);
      `p.chroma` default `{on:false,color:'#00FF00',tol:30,edge:20}` ho (`fixProj` +
      `newProjectObject`).
- [ ] Preview: chroma ON par current scene image keyed dikhe (green pixels alpha 0, baaki kept,
      feathered edge); OFF par original image + filter wapas aaye; motion-video scenes par
      chroma skip ho (note ke saath).
- [ ] Fast Render: `drawRenderFrame` me keyed canvas (`_keyedCv`, max 4 cached) full-frame draw ho;
      chroma ON par base cache band ho (`!_chOn` gate); Ken Burns/motion zoom chroma scene par
      skip ho (documented limitation).
- [ ] CapCut: chroma key ka draft equivalent NAHI hai — `capArgs.chroma` flag se timeline.txt +
      effectsReport me "apply Chroma Key by hand in CapCut" report aaye, kabhi fake nahi.
- [ ] **Cancel this project button** (`#edCancelProject`) top bar me Back/New Project ke paas ho;
      click par confirm aaye ("Cancel this project? Unsaved changes will be lost.");
      Keep Editing (decline) par kuch na badle; Confirm par undo/redo history reset ho,
      editor band ho, Home (`secHome`) khule, aur Saved Projects list intact rahe
      (koi `S.projects.splice` nahi).
- **Pass:** chroma key preview + render + CapCut report, aur cancel flow — teeno. **Fail:**
  chroma ON par image na badle, ya cancel se saved project delete ho.

## M14 — CapCut draft: timeline layers BANTI hain (video + audio + captions)
- [ ] Draft `draft_content.json` me top-level `duration` (= totalUs, 257600000 Big Cycle par)
      aur `fps` (30) hon — `//` comment kabhi object literal ke andar field na nigle.
- [ ] Audio segments ka `clip` **null** ho (VO + music dono); video/text segments ka `clip` object ho.
- [ ] Real draft generation (harness capcut-layers test, 22 checks): video track 61 segments,
      audio track 2 segments full length, text track caption segments, har `material_id` resolve ho,
      koi duplicate id nahi, scene 40 (index 39) 158s par, sidecar me 61 images + 2 audios linked hon.
- [ ] Fail-closed self-check (`createCapCutDraft` me): `content.duration === totalUs && content.fps`
      na ho to draft likha hi nahi jaye + saaf error aaye.
- **Pass:** 22/22 draft checks. **Fail:** duration/fps missing ho, ya audio segment par clip object ho.
- **Regression:** 2026-11-26 16:27 — user ka real CapCut screenshot: draft khula, media "Added",
  preview me image, par timeline KHAALI + total 00:00:00:00 (NEVER-AGAIN entry dekho).

## Manual PC test (user — headless ka replacement nahi)
- [ ] Big Cycle: editor me 2:43 par image 40/61; CapCut draft kholte hi 4:17:20 total,
      saare clips + audio + captions apni jagah (WAPCut draft jaisa).
- [ ] Fast Render toggle pehli baar kholte hi kaam kare; toast seconds dikhe.

## M15 — Render speed: Fast Render GPU-speed par (FIX 2026-11-27, user order 10:12 PST)
- [ ] Fast Render canvas CPU-rasterised ho: `startFastRender` me `getContext('2d',{desynchronized:true, willReadFrequently:true})` — sirf Fast Render canvas par (realtime `startRender` canvas unchanged).
- [ ] Codec resolution ke hisaab se ho (`fastRenderCodec`): 720p → `avc1.42001f`, 1080p → `avc1.640028`, 1440p → `avc1.640032`. Hardcoded `avc1.42001f` kahin nahi.
- [ ] Hardware encoder probe ho: `isConfigSupported` with `hardwareAcceleration:'prefer-hardware'`; mile to configure usi mode me, na mile to explicit `'prefer-software'` + toast "No GPU video encoder found on this PC — Fast Render will use the software encoder (slower). Update GPU drivers to enable hardware encoding."
- [ ] Completion me encoder label aaye: rdName + toast dono me `(encoder: GPU|software)`.
- [ ] `render-mux` re-encode fallback: usable GPU encoder (NVENC/QuickSync/AMF, test-init probe `ffmpegHwEncoderUsable`) mile to wahi, na mile to libx264; GPU attempt fail ho to libx264 retry — export kabhi fail na ho. Stream-copy path unchanged.
- [ ] G10 untouched: `buildWindows`, `placeImageFile`, `extendLastWindowToAudio`, `buildCapChunks`, `createCapCutDraft` ke md5 same hon.
- **Pass:** focused test `render-speed/test.js` 59/59 + live combined loop fps > 30 (VM par 79.2 fps measured) + harness v2 227 PASS GO + regressions (panels 88/88, Studio Pro 36/36, Edge 92/92, merge 61/61). **Fail:** fps ≤ 30, ya encoder label missing, ya G10 md5 badle.
- **Regression:** 2026-11-27 10:12 — 30-min video 40 min me render hui (0.75x realtime). Root causes: (1) GPU-backed canvas + `new VideoFrame(canvas)` per frame = GPU→CPU readback + pipeline flush (combined draw+encode 10.5 fps); (2) codec `avc1.42001f` Level 3.1 1080p par invalid → Fast Render silently realtime fallback. NEVER-AGAIN entry dekho.
- **Manual PC test (user — headless ka replacement nahi):** same 30-min project Fast Render karo; toast seconds pehle vs baad me compare karo (pehle ~40 min). GPU PC par toast me "encoder: GPU" aana chahiye; GPU na ho to "encoder: software" + warning toast.

## M16 — Project-switch render: 2nd project render hamesha chale (FIX 2026-11-27, user report 11:21 PST)
- [ ] `startRender` me fail-safe ho (`_srFail`): throw hone par job `'failed'` + `S._rq`/`S.renderJob` clear + `onDone` EXACTLY ONCE. `rec.onstop` me `_srDone` guard ho (double onDone nahi).
- [ ] rAF draw loop me `drawRenderFrame` try/catch me ho — frame throw par `rec.stop()` + `_srFail`, loop kabhi silently na mare.
- [ ] `pumpExportQueue` me `.catch` safety net ho — render promise reject hone par job fail + agla job pump ho; queue kabhi wedge na ho.
- [ ] `exportJobDone` sirf USI job ke flags clear kare (`S.renderJob===job`, `S._rq.projectId===job.projectId`) — stale double onDone agle job ka snapshot na kha jaye.
- [ ] `edUndo`/`edRedo` sirf tab block hon jab `S._rq.projectId === S.project.id` ho (jo project render ho raha hai wahi) — doosre project par kaam karte waqt undo chale.
- [ ] `exUpdateMeta` duration `S.windows` (current project) se aaye, `totalDur()` se nahi — doosra project render hote waqt dialog me galat duration na dikhe.
- [ ] `enqueueExport` toast saaf bataye jab job peeche queue ho: "starts automatically when the running export finishes".
- [ ] G10 untouched: `buildWindows`, `placeImageFile`, `extendLastWindowToAudio`, `buildCapChunks`, `createCapCutDraft` ke md5 same hon.
- **Pass:** focused test `project-switch/test.js` T10a–T10f + T11a–T11c + T12 (Team 29/29, Admin 28/28) + harness PSL-M5..M9 + harness v2 270 PASS GO + regressions (panels 88/88, Studio Pro 36/36, Edge 92/92, merge 61/61, guard 52/52, render-speed 59/59). **Fail:** reject hone par queue wedge ho, ya stale onDone agle job ke flags clear kare, ya undo galat project par block ho.
- **Regression:** 2026-11-27 11:21 — user: project 1 export par daal kar project 2 banaya to render hi nahi hota tha. Root causes: (1) queue strictly serial hai — job 2 `'queued'` rehta hai jab tak job 1 `'rendering'` hai (30-min video = 10–40 min), user ko lagta hai render nahi ho raha; (2) `startRender` me koi fail-safe nahi tha — rAF loop/MediaRecorder ka throw `onDone` ko kabhi call nahi hone deta tha, job hamesha `'rendering'` rehta aur queue hamesha ke liye wedge ho jata tha. NEVER-AGAIN entry dekho.
- **Manual PC test (user — headless ka replacement nahi):** project 1 export par daalo → Home → project 2 banao → render karo; job 2 queued dikhe + pehla khatam hote hi apne aap start ho.

## M17 — Transition Apply All: pick karte hi SAARI scenes par (FIX 2026-11-28, user order 23:28 PST)
- [ ] `transScope` default `'all'` ho (project literal + `fixProj`); saved `'scene'` scope load par `'all'` me migrate ho — `sceneTrans` entries migrate me NOT erased hon.
- [ ] Transition card (`data-tfx`) pick karte hi `p.transFx` set + `sceneTrans={}` clear ho — saari scenes ko wahi transition mile; toast "Transition: X - applied to all N scenes" aaye.
- [ ] Old Cut/Fade/Slide/Zoom (`data-trans`) pick bhi apply-all ho + toast aaye.
- [ ] Per-scene override KEPT (one-shot): "This Scene Only" tap karke pick karo to sirf us scene par lage, global untouched; scope uske baad apne aap `'all'` par wapas aaye (agli pick phir apply-all).
- [ ] "Clear this scene's transition" button override hatakar global par wapas le aaye.
- [ ] `spApplyFade` / `spFadeSlow` / `spFadeVSlow` ("applied to all cuts" toast) sach me `sceneTrans` clear karen — pehle toast jhootha tha, overrides bach jate the.
- [ ] Nayi scene (koi override nahi) hamesha global `transFx` use kare — last selected transition.
- [ ] Fast Render + CapCut draft me saari scenes par wahi transition ho (`effectiveTransFx` → `sceneTransOf` → global; CapCut mapping unchanged, sirf VALUE propagate ho).
- [ ] G10 untouched: `buildWindows`, `placeImageFile`, `extendLastWindowToAudio`, `buildCapChunks`, `createCapCutDraft` ke md5 same hon (freeze r30 se verify).
- **Pass:** focused test `transition-apply-all/test.js` 100/100 + harness TRANS-M1..M6 + harness v2 294 PASS GO + regressions (panels 88/88, Studio Pro 36/36, Edge 92/92, merge 61/61, guard 52/52, render-speed 59/59, project-switch 29/29+28/28, team-gaps 61/61, usage-username 43/43). **Fail:** pick sirf ek scene par lage, ya toast galat count bataye, ya override clear na ho, ya G10 md5 badle.
- **Regression:** 2026-11-27 23:28 — user: "jab koi ek transition select kare to Apply All par set hona chahiye ek saath". Root cause: Transitions panel ka default scope `'scene'` tha — card pick sirf us scene par lagta tha, "All Scenes" pehle tap karna padta tha; aur Slow Fade buttons ka "applied to all cuts" toast jhootha tha (sceneTrans clear hi nahi karte the). NEVER-AGAIN entry dekho.
- **Manual PC test (user — headless ka replacement nahi):** editor me Transitions panel kholo → koi transition pick karo → saari scenes par wahi transition dikhe (preview me scene badal-badal kar check karo) → Fast Render + CapCut draft me bhi wahi transition aaye; "This Scene Only" se ek scene alag karke dekho ki sirf wahi badla.

**Round 36 additions (2026-11-28, Worker 3):**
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

## M18 — Caption Preset BG: selected style exactly, no forced black strip (FIX 2026-11-28, user report 23:40 PST)
- [ ] T1 lane clip background preset ke `bg` se aaye: box→#1f1f1f, bar→#111111, pill→#141432, bubble→#f5f5f5, glow/outline/none→transparent — kisi bhi preset par bina-matlab black strip nahi.
- [ ] `updateT1CapColors` + `buildMultiTrack` (`_t1Bg`) dono me wahi mapping ho — ek jagah fix karke doosri chhodna nahi.
- [ ] Preview (`setCaption`), Fast Render (`drawRenderFrame`) aur CapCut draft (`capcutCapBg`) bhi preset bg ko exactly follow karen — box/bar/pill/bubble par hi background, none/glow/outline par koi background nahi.
- [ ] `.mt-clip` CSS border (rgba(255,255,255,.25)) transparent clips ko visible rakhe — strip ki jagah border hi kaafi hai.
- [ ] G10 untouched: `buildWindows`, `placeImageFile`, `extendLastWindowToAudio`, `buildCapChunks`, `createCapCutDraft` ke md5 same hon (freeze r30 se verify).
- **Pass:** focused test `caption-preset/test.js` 143/143 + harness CAP-M1..M4 + harness v2 322 PASS GO + regressions (panels 88/88, Studio Pro 36/36, Edge 92/92, merge 61/61, guard 52/52, render-speed 59/59, project-switch 29/29+28/28, team-gaps 61/61, usage-username 43/43, transition-apply-all 100/100). **Fail:** kisi 'none'/'outline'/'glow' preset par T1 clip ke peeche dark strip dikhe, ya preview/Fast Render/CapCut me preset se alag background aaye, ya G10 md5 badle.
- **Regression:** 2026-11-27 23:40 — user: "caption ke multiple format/style diye hain... jo style select karo, wahi lagna chahiye. Aap sab me black patti background me de dete ho bina kisi matlab ke." Root cause: T1 lane ki bg mapping ka final fallback `'#3a3a3a'` tha — 'none' (8 presets) + 'outline' (1) usme girte the, aur 'glow' ko `'#1a1a1a'` milta tha — 10 of 18 presets ko bina-matlab kaala strip. Preview/Fast Render/CapCut pehle se sahi the (preset honor karte the) — sirf T1 lane galat thi. NEVER-AGAIN entry dekho.
- **Manual PC test (user — headless ka replacement nahi):** editor me har preset (18) ek-ek karke select karo → T1 lane me clip ka background preset jaisa dikhe ('none' wale presets par koi strip nahi, sirf border) → preview me bhi wahi → Fast Render + CapCut draft me bhi wahi.

## M19 — Render speed ADAPTIVE fix: dono regimes me safe (FIX 2026-11-28, user order 00:01 PST "mujhe to render speed increase karna hai" + "ab kijiye aap")
- [ ] **R1 SUPERSEDED:** unconditional `willReadFrequently:true` canvas HATAO — ab canvas raster mode probed encoder (`_encHw`) se aaye: GPU encoder ho to GPU-backed canvas `{desynchronized:true}`, software encoder ho to CPU canvas `{desynchronized:true, willReadFrequently:true}`. Realtime `startRender` canvas unchanged (`{desynchronized:true}`).
- [ ] **Base-cache + keyed canvases same mode hon:** `rc._cpuCanvas=!_encHw` (sirf Fast Render `rc` par); base cache `_bc.getContext('2d', ...)` aur `keyedSceneCanvas(..., cpu)` wahi mode use karen — GPU-backed cache CPU canvas me draw karna har frame GPU→CPU readback hai.
- [ ] **FPS gate:** `fastRenderShouldBail(fpsMeasured, framesDone, totalFrames, totalSecs, projFps)` — early probe frames 16–90 (warmup skip), `totalFrames>120` par hi; probe fps < project fps × 1.05 → bail. Rolling check har 300 frames: baaki fast time > full realtime × 1.05 → bail. Bail `FAST-TOO-SLOW` throw kare → catch cleanup → `failBack` realtime render par — toast me "Fast Render is slower than normal render on this PC (X fps)" (koi 'fail' wording nahi).
- [ ] R2 (codec picker) + R3 (stream-copy mux) UNTOUCHED hon. G10 untouched: `buildWindows`, `placeImageFile`, `extendLastWindowToAudio`, `buildCapChunks`, `createCapCutDraft` ke md5 same hon.
- **Pass:** focused test `render-speed/test.js` (markers dono builds + `fastRenderShouldBail` unit tests + G10 md5 + syntax + live bench4 healthy path fps>30 + gate NOT bailed + live bench5 slow path gate bailed at f=90) + harness RND-M7..M10 + harness v2 GO + regressions.
- **Fail:** GPU PC par CPU canvas ho, ya slow path par gate na fire ho, ya healthy path par gate fire ho, ya G10 md5 badle.
- **Regression:** 2026-11-27 12:45 — user: 16-min video 40 min me 56% (0.22x) Round 30 par. Root cause: R1 unconditional CPU canvas — real-GPU PC par draw software me ho gaya (~6.7 fps, 149ms/frame); VM bench (SwiftShader) ne ulta regime measure kiya tha (wahan CPU canvas jeeta). Diagnosis `SLOWER-DIAGNOSIS-20261127.md` dekho. NEVER-AGAIN entry dekho.
- **Manual PC test (user — headless ka replacement nahi):** wahi 16-min project Fast Render karo; toast seconds + `encoder: GPU|software` label batao. GPU PC par fast hona chahiye (pehle ~72 min hota to ab ~16 min ke aas-paas); software PC par bhi realtime se slow kabhi nahi hona chahiye — gate bail karke normal render par chala jayega, toast me "(X fps)" dikhega.

## M20 — Caption accuracy lock: window split ke baad capChunks 0 diff (user order 2026-11-28)
- [ ] **Source fact (verify kiya, r34 Admin index.html:4421):** `buildCapChunks()` real
      `S.allWords` (Groq word timestamps, sorted) se banta hai — 4-word groups, chunk
      start = pehle word ka start, end = aakhri word ka end. Windows ka isme koi input
      nahi hai — isliye comma-split/merge se caption chunks badalne hi nahi chahiye.
- [ ] **0-diff check (headless, real Groq words wale project par):** split se PEHLE
      `S.capChunks` ka snapshot lo (har chunk ka start/end/text); comma-split ke BAAD
      dobara `buildCapChunks()` chalakar compare karo — har chunk ka start/end EXACTLY
      same (0 diff, float rounding bhi nahi). Koi bhi diff = **NO-GO**.
- [ ] **Proof case:** anarcho-tyranny window #0-00 (11.0s) → 2 windows (~5s + ~6s);
      us sentence ke saare caption chunks split se pehle aur baad me identical hon.
- [ ] **Caveat — synth fallback:** `S.allWords` khaali hon to `buildCapChunks` window
      text/times se synthetic words banata hai (per-word time = window duration / words)
      — wo split se BADLEGA. Ye check isliye sirf real Groq `allWords` wale project par
      valid hai; khaali-words project par 0-diff expect mat karo, pehle re-transcribe karo.
- [ ] **Preview / T1 / Fast Render / CapCut chaaro jagah wahi chunks:** `capChunkAt(t)`
      aur T1 lane dono `S.capChunks` se padhte hain — split ke baad chaaro jagah captions
      ek jaise hon, koi jagah purani window boundaries se caption na kaate.
- **Pass:** split ke baad capChunks byte-identical (start/end/text). **Fail:** ek bhi
  chunk ka start/end badle, ya koi jagah caption window boundary par kaate.
- **Regression:** 2026-11-28 — Timecode Mastery v2 ne MAX 10s → 7s kiya + comma-split
  laaya; bina is lock ke har split captions ko bhi kaat deta (caption chunk window
  boundary par toot jata). NEVER-AGAIN entry dekho.
- **Manual PC test (user — headless ka replacement nahi):** split wali window wala
  project editor me kholo → caption us sentence par split se pehle jaisi hi dikhe
  (preview + T1) → Fast Render + CapCut draft me bhi wahi caption timing ho.

## M21 — CapCut draft: split windows ke saath scene pairing + preflight (user order 2026-11-28)
- [ ] **tc-string match (verify kiya, r34 Admin index.html:3651 `placeImageFile`):**
      file ka timecode string `tc(window.start)` se rank-0 match karta hai — split se
      bane naye window ka apna floor timecode hota hai, uski image usi par land kare.
- [ ] **-2/-3 suffix (verify kiya, wahi function):** do windows ek hi second share karein
      (comma-split ke baad aam hai) to prompts file 2nd window ko `#0-14-2` jaisa suffix
      deti hai; `placeImageFile` suffix se Nth same-second window chunta hai — arrival
      order se independent. Suffix wali file galat (pehli) window par land kare to FAIL.
- [ ] **Preflight split windows par bhi chale (verify kiya, r34 Admin main.js:2632
      `capcutVerifySceneTiming`, `createCapCutDraft` se 2828 par call hota hai):**
      saare scenes check hon — first scene 0 se, no gaps/overlaps, total == audio
      duration, captions windows ke andar, duplicate image naam na ho. Split se bani
      extra scene preflight me chhupe nahi — scene count badha ho to preflight utni hi
      scenes verify kare.
- [ ] **Draft times editor jaisi hon:** split ke baad draft me N+1 video segments hon
      (ek extra window = ek extra clip), har clip start = us window ka start, last clip
      audio end tak; audio segment poori length ka ho; `content.duration === totalUs
      && content.fps` self-check pass ho (M14).
- [ ] **G10 untouched (guide text only — code chheda NAHI):** `buildWindows`,
      `placeImageFile`, `extendLastWindowToAudio`, `buildCapChunks`, `createCapCutDraft`
      ke md5 same hon. Ye check sirf guide hai — CapCut/timing code me koi change nahi.
- **Pass:** split ke baad pairing + preflight + draft times teeno sahi. **Fail:** suffix
  wali image galat scene par, ya preflight split scene skip kare, ya draft total/time alag ho.
- **Manual PC test (user — headless ka replacement nahi):** comma-split wala project
  CapCut draft me kholo → split ki dono scenes apni timecode par hon, captions wahi
  hon (M20), total audio duration ke barabar ho.

## M22 — Transition AUTO-APPLY: image + audio set karte hi transition lag jaye (user order 2026-11-28)
**COMMAND:** Jab project me images set hon + audio set ho, to transition APNE AAP saari
scenes par lagna chahiye — user ko transition card par click karne ki zaroorat na ho.
Default transition ('cut', R48 — was Slow Fade before R48) + scope 'all' ka matlab hai: images/audio set hote hi
har cut par default transition active hai (R48 se default = hard cut, koi fade nahi).
**CHECK:**
- [ ] Naya project: images place + audio set → bina kisi click ke har scene par default
      transition ('cut', R48 — was Slow Fade before R48) active dikhe (preview + Fast Render + CapCut draft, teeno me).
- [ ] User koi aur transition pick kare to wahi saari scenes par lag jaye (M17).
- [ ] Verify karo: kya image place / audio set karne wala code `transFx` ya `sceneTrans`
      ko reset to nahi karta — agar karta hai to wahi bug hai, fix karo.
- [ ] Manual PC test: images + audio set karo, transition card ko haath mat lagao, preview
      chalao — har cut par hard cut dikhna chahiye (koi fade/black nahi).

- [x] **VERIFIED 2026-11-28 (Round 36, Worker 3) — M22 already-correct, NO code
      change needed.** Proof (test.js T17, both builds):
  - Static: `placeImageFile`, `setAudio`, `extendLastWindowToAudio`,
    `buildWindows` (real functions extracted from `index.html`, vm-checked)
    contain ZERO references to `transFx` / `sceneTrans` — image-place and
    audio-set code cannot reset the transition. The only writers of
    `transFx`/`sceneTrans` anywhere are: `newProjectObject` defaults
    (cut / scope `'all'`, R48), `fixProj` defaults (null-only), `setSceneTrans`
    (pick paths), Studio Pro build (dropdown + scope `'all'`), `data-detanim`
    (fixed this round), fade buttons (slowfade + clear + scope `'all'`), and
    `spClearSceneTrans` (deletes one override).
  - Behavioural: fresh project via real `fixProj({})` → `transFx='cut'` (R48),
    `transScope='all'`, `sceneTrans={}`, `transRandom=false`; every scene 0–4
    resolves to `'cut'` via real `sceneTransOf` AND real
    `effectiveTransFx` on BOTH paths (deterministic Fast Render/CapCut path
    and non-deterministic preview path).
  - So: images + audio set → 'cut' (hard cut, no transition) is active on every cut with zero
    clicks (R48 — was Slow Fade before R48). The rule holds by default; only a user pick changes it (M17).
- [ ] Manual PC test (user — headless ka replacement nahi): images + audio set
      karo, transition card ko haath mat lagao, preview chalao — har cut par
      hard cut dikhna chahiye (koi fade/black nahi; R48 default 'cut').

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

## M24 — Export circle auto-hide + header Exports button (FIX 2026-11-28, user report Report B)
**COMMAND:** Render khatm hone ke baad circular progress indicator "Done 100%" par
forever atak jata tha — user chahta hai circle apne aap hat jaye. Par circle hi
Exports panel ka EKLAUTA entry point tha (click → `S._eqPanelOpen` toggle;
Save/Download panel row me hai) — circle hata to Save/Download ka rasta band.
Isliye pehle header me Exports button, phir circle auto-hide.
**FIX (dono builds, `index.html` only, version 1.0.7 — no bump):**
- Header me `⬇ Exports` button (`id="hdrExports"`, "Make Video" ke right after) —
  circle click jaisa hi `S._eqPanelOpen` toggle; circle hidden ho tab bhi kaam kare.
- Circle sirf tab auto-hide hota hai jab **saare jobs finished hon** (done/failed,
  koi rendering/queued nahi) — `EXPORT_CIRCLE_HIDE_MS=5000` (5 second) ke baad.
  **Sirf circle hide hota hai — job `S.renderJobs` me REHTA hai**, Save/Download
  row panel me rehti hai. Naya render shuru hote hi timer clear + circle wapas.
  Running job ke dauraan kabhi hide nahi.
- `positionExportPanel()` fallback: circle hidden ho to panel header Exports button
  ke neeche khulta hai — warna hidden circle ka (0,0) rect panel ko top-left
  corner me phenk deta.
**CHECK:**
- [ ] Render complete karo → "Done 100%" dikhe → 5 second baad circle gayab ho
      jaye; job panel me phir bhi dikhe (header `⬇ Exports` se kholo → Save /
      Download row maujood ho).
- [ ] Header `⬇ Exports` button: circle hidden ho tab bhi panel khole/band kare;
      panel khula ho to Save/Download click ho.
- [ ] Do export queue karo: pehla done + doosra queued/running → circle 10 second
      baad bhi dikhe (koi hide nahi jab tak kuch running hai).
- [ ] Naya render shuru karo jab circle hidden ho → circle turant wapas aaye.
- [ ] Done job ko `✕ Dismiss` karo → circle hidden rahe, koi error nahi.
- [ ] Manual PC test: real render par ye saare steps haath se check karo — vm test
      (82 PASS) DOM/timer stub par hai, live Electron proof nahi.

## M25 — Cancel This Project actually closes + Recent Projects list (user report 2026-11-28)
**Report (user, Hinglish):** "jab project ko cancel this project kar dete hai phir bhi close nahi hota hai — close hokar vo recent project me chala jana chahiye. Recent project ka option aana chahiye, usko click karne par jo project cancel kar diya hai / complete ho gaye wo show karna chahiye."
**Current code (Admin index.html:4602):** `edCancelProject` click → confirm → stopPreview → clear EDHIST → ED.idx=0 → `closeEditor()` → `showPageForSection('secHome')` → toast "Project cancelled — back to Home." `closeEditor()` is NOT in try/catch — HYPOTHESIS (not yet proven): if it throws, `showPageForSection` never runs and the editor stays open. There is NO Recent Projects list — only `hdrBackProject` ("Go back to the last recent project").
**VERIFIED ROOT CAUSE (2026-11-28, Round 38 Worker 1 — hypothesis CONFIRMED, and worse):**
- (R1) Cancel was a 5-step UNGUARDED chain: `EDHIST.undo.length=0` (unguarded — while `edHistUI` at :4669 guards `typeof EDHIST==='undefined'`), then `closeEditor()` (unguarded: `stopPreview()` first line `$('tpPlay').textContent` unguarded; `renderProjectLists()` last line with `$('projList')` unguarded + `S.images.filter(i=>i.status)` with no null guard, although the codebase guards `im&&im.status` elsewhere), then `showPageForSection('secHome')`, then `toast`. BEFORE-PROOF (headless vm, freeze code): EDHIST undefined → `Cannot read properties of undefined (reading 'undo')`; tpPlay missing → `Cannot set properties of null (setting 'textContent')`; projList missing → `Cannot set properties of null (setting 'innerHTML')` — editor hidden but Home never shown, Make Video page stays on screen; null image entry → `Cannot read properties of null (reading 'status')`. Any ONE of these strands the editor exactly as the user reported. In a healthy static DOM all elements exist, so the trigger on the user's PC is a transient/corrupt state (mid-render, mid-preview, stale image entry) — the chain had zero defence against any of them.
- (R2) Cancel changed NO state: `S.project` / `S.images` / `S.windows` stayed live, nothing recorded, no Recent list existed — reopening Make Video showed the same project, so it never felt closed. BEFORE-PROOF: healthy-path Cancel left `proj=p1, imgs=1, wins=1`, `recent=[]`.
**FIX (both builds, `apex-agents/cancel-recent/patch.py`, index.html only):**
- New `cancelCurrentProject()` (Admin :4665, Team :4636): records the project in `S.recentProjects` FIRST (`recordRecentProject`, :4622/:4593), then `resetWorkingState()` (render-safe: never touches `S.projects` / `S.renderJobs` / `S._rq`), clears EDHIST (guarded), sets `S.project=null`, then `closeEditor()` + `showPageForSection('secHome')` each guarded with a last-resort direct hide/show fallback, then `renderRecentProjects()` + toast. Handler now only confirms + calls it (Admin :4685, Team :4656).
- `closeEditor()` hardened (Admin :4601, Team :4572): every step in try/catch + calls `renderRecentProjects()`; `stopPreview()` guards the `tpPlay` lookup; `renderProjectLists()` guards `$('projList')` + null-safe images filter; `toast()` guards a missing toast element. Same hardening also fixes `goHomeKeepRender` / `edClose` / `spGoBulk` (they share `closeEditor()`).
- Recent Projects card on Home (Admin :533, Team :507, before `home-bottom` — NOT inside it, so the Layer-4 sibling's work is untouched): `#recentProjectsCard` / `#recentProjectsList`, lists cancelled + completed (completed = `exportJobDone` hook on `job.status==='done'` at Admin :6347 / Team :6319, PLUS derivation from any saved project with `renderURL`); one entry per project (latest status wins, max 10); click `↩ Open` → real `openProject(id)`; `S.lastProjectId` kept, so `hdrBackProject` / `backProject()` still reopen the cancelled project. Cancel never deletes: `S.projects.splice` count is 0 in the whole file.
- G1: all new labels/toasts English-only. G3: one Recent list, one place (reuses `openProject` / `backProject`, no second Saved Projects copy). G10 untouched (all 5 md5s = freeze baselines).
**CHECK:**
- [x] Click "✕ Cancel this project" → confirm → editor closes, Home shows, toast appears — every time, including mid-render/preview states. (`cancel-recent/test.js` B1/B3–B9, both builds; fault-injected cancels all pass.)
- [x] Recent Projects on Home shows the cancelled project + completed projects. (B10/B12/B16.)
- [x] Click a Recent Project → it opens correctly. (B11: real `openProject`, `S.project` + `S.lastProjectId` set, editor shows; B15: `backProject` reopens it.)
- [x] Cancel never deletes a saved project. (B1: `S.projects` length unchanged; whole-file `S.projects.splice` = 0.)
- [ ] Manual PC test: real Cancel + Recent Projects click-through on Windows.
**Pass:** `cancel-recent/test.js` 106/106 (live, both builds) + full harness `run-all.js --both` 364 PASS, 0 FAIL (GO). BEFORE-PROOF: same suite on the Round 37 freeze 46 PASS / 60 FAIL (`cancel-recent/before-proof-freeze.txt`).

## M26 — Caption focus: audio-exact + free + 4 new presets (user order 2026-11-28 10:00)
**User:** "caption ka pura focus krna, caption bilkul audio se match krte chlna chahiye, or free caption, or agr apki najar me ho simple or alag theme me to aap apex studio pro ya fir make video wale sb me add kr dena."
**Rules:**
- (a) Captions match audio word-for-word, in sync, EVERYWHERE (Studio Pro Generate Captions from Audio + Make Video editor). Chunks ONLY from real Groq word timestamps (`S.allWords` → `buildCapChunks`); window split/merge NEVER changes caption times (0-diff). If Studio Pro's `collectOne` path doesn't use word timestamps, fix it.
- (b) FREE only: Groq Whisper (free tier). No paid caption service/API.
- (c) 4 NEW presets (add to BOTH Studio Pro + Make Video lists, same CAP_PRESETS schema):
  1. **Clean White** — white bold text, thin black outline, transparent bg, bottom-center.
  2. **Word Pop** — word-by-word: current word YELLOW, rest white (Machiavellian-laws reference style), transparent bg, bottom-center.
  3. **Red Punch** — white bold text on solid RED rounded highlight (matches Crimson Renaissance), bottom-center.
  4. **Soft Minimal** — light grey text, no box, subtle soft shadow, slightly smaller, bottom-center.
**VERIFIED (2026-11-28, Round 38 coordinator — no code change needed for (a)):**
- (a) Studio Pro's `collectOne` (Admin `index.html:5353`) DOES collect real Groq word timestamps: `res.j.words` → `words[]` with `start:(wd.start||0)+off` / `end:(wd.end||0)+off`, deduped on repeats; `:5413` `SP.capWords=res.words; SP.capSegs=res.segs;` and `spApplyGeneratedCaptions` `:5396` `S.allWords=(SP.capWords||[]).slice(); S.capChunks=null; buildCapChunks();` — `buildCapChunks` reads `S.allWords` only (4 words/chunk, chunk start/end = first/last word times). So Studio Pro captions already come from word timestamps; the 0-diff rule holds in both flows. Proof: `caption-preset/test.js` T11b (8 SP words → 2 chunks, times == word times exactly, 0-diff) + `timecode-merge/caption-test.js` 14/14 (0-diff, both builds).
- (b) FREE only: no paid caption service in source — T11e asserts no caption-API/deepgram/assemblyai/rev/otter reference. Groq Whisper free tier only.
- (c) 4 new presets in `CAP_PRESETS` (both builds, same schema `{id,hl,name,color,font,bg,upper,stroke,size}`): **Clean White** (`cleanwhite`, white/Poppins/bg none/stroke true/size 46 — thin black outline via `webkitTextStroke 1px`), **Word Pop** (`wordpop`, white/Poppins/bg none/stroke true/size 46, `hl #FFD21F` — the preview/Fast Render word-by-word renderer colours the ACTIVE word with `hl`, so the current word is YELLOW, rest white, exactly the Machiavellian-laws style), **Red Punch** (`redpunch`, white/Poppins/bg **`red`**/stroke true/size 46 — NEW bg value: solid `#D90429` rounded highlight, rendered in preview `setCaption`, preset-grid thumb, T1 lane (both ternaries), Fast Render bg rect + fill, and CapCut `capcutCapBg` case `'red'` → native `background_*` fields style 1), **Soft Minimal** (`softmin`, light grey `#D9D9D9`/Poppins/bg none/stroke false/size 38 — smaller, standard soft shadow from the bg-none branch). Bottom-center: all presets inherit the global caption position (default `capPos 82`, bottom-center); no per-preset position in the schema — unchanged behaviour.
**CHECK:**
- [x] Captions 0-diff vs word timestamps in Studio Pro AND editor flows. (T11b + caption-test 14/14.)
- [x] All 4 new presets appear in both preset lists and render as specified. (caption-preset T10a–g + T2/T3 per-preset T1 mappings + T5h/T6d red + T7 CapCut red.)
- [x] Selecting a preset applies instantly to all captions. (Same shared `[data-preset]` handler as the old 18 — T13b/c runs the real handler: Red Punch click sets preset+color+font, toast "applied to all scenes"; `updateT1CapColors` re-applies the lane instantly.)
- [x] Old 18 presets unchanged (caption-preset suite **219/219** — was 143/143; +76 M26/M28 checks; T10a asserts all 18 old ids present).
- [x] No paid caption API introduced. (T11e.)
- [ ] Manual PC test: real audio → captions in sync, presets switch correctly.

## M27 — Transition Apply All STILL broken (user report 2026-11-28 10:01)
**User:** "transition ek sath sb par set nhi ho rha hai — starting se end images tk sb me ek sath transition add hona chahiye jb bhi koi transition select kre."
**History:** Round 32 fixed Apply All (default `transScope:'all'`, picks set `p.transFx` + clear `sceneTrans` + toast); Round 36 fixed the Details-panel `data-detanim` path. User now reports it STILL does not apply to all scenes — RE-DIAGNOSED from scratch, the old fix did NOT hold in preview.
**VERIFIED ROOT CAUSES (2026-11-28, Round 38 coordinator — all 6 pick paths audited in source, Team `index.html`):**
- **R1 — `transRandom` ON by default in the Studio Pro flow, and it beats every pick in PREVIEW.** `spCam` (Camera Motion) select's FIRST option is `'dynamic'` ("✨ Dynamic Auto Mix"), so it is the default; `spBuildStudio` :5456 + `spBuildBrandVideo` :5525 set `p.transRandom=(cam==='dynamic')` → TRUE on every default Studio Pro build. Preview `showScene` calls `effectiveTransFx(p, ED.idx, false)` (non-deterministic) → `if(p.transRandom&&!deterministic) return pool[random]` — preview shows a RANDOM transition per scene even after the user picks one. The pick DID land (`p.transFx` + cleared `sceneTrans` + deterministic/export path correct) — but what the user SEES is different transitions per scene. Exactly his complaint. The R36 toast even admitted it ("RANDOM is ON: preview varies per scene, export uses this pick") — the toast was telling the truth, the preview was the lie.
- **R2 — `dynamic` transFx is varied BY DESIGN.** `effectiveTransFx` returns `pool[idx%10]` for `transFx==='dynamic'` — a different transition per scene. Picking "Dynamic Auto" (2nd card, orange) shows different transitions per scene on purpose.
- **R3 — export paths were already correct.** Fast Render (`drawRenderFrame` via `effectiveTransFx(p,idx,true)`) + CapCut draft (`trans:_tr`, `_tr=effectiveTransFx(p,_pi,true)`) are deterministic — random ignored, pick applied to every scene. Verified, not assumed.
- **NOT a cause:** `sceneTrans` overrides (picks clear them), `fixProj` migration (forces scope 'all'), `[data-tfx]` not setting `p.transition` (cosmetic only — `p.transition` is the legacy label, `p.transFx` governs), `rc.scene[idx].effX` cache (fresh per render — `rc` is built per Fast Render run; the draft path recomputes `_tr` per scene).
**FIX (both builds, M27 2026-11-28 — 6 pick handlers, index.html only):** an explicit transition pick now turns `transRandom` OFF — the pick governs preview + export on ALL scenes. Paths: Details `data-detanim` :6003, `[data-trans]` Cut/Fade/Slide/Zoom :6291, `[data-tfx]` Transitions panel :6359 (incl. 'dynamic' — random off, so preview shows the deterministic pool cycle), Slow Fade buttons :6362/6364/6365 (spApplyFade/spFadeSlow/spFadeVSlow). Each captures `var _wasRandom=p.transRandom;p.transRandom=false;` before the toast; toast suffix changed from "— RANDOM is ON: preview varies per scene, export uses this pick" to "— RANDOM turned off" (only when it was on). The `#spTransRandom` toggle itself is untouched — the user can still deliberately turn variety back on. `spBuildStudio`/`spBuildBrandVideo` untouched (cam='dynamic' still sets random at build — the labelled Dynamic Auto Mix feature; the first editor pick now overrides it). **Most-used 4 (user 10:03 PST):** Fade In = `slowfade`, Zoom In (slow) = `zoomin`, Zoom Out (slow) = `zoomout` — all proven apply-all in preview + export (T18a–d). **Fade Out: NO `fadeout` transition id exists anywhere in source (grep 0 hits)** — the tool has no Fade Out transition; Slow Fade is the fade. Recorded as an open question for the user (do NOT invent an id); T18f documents it. **RESOLVED 2026-11-28 11:34 PST — user ordered "FADE OUT LAGA DO AAP OPTION"; `fadeout` added, see M30 below.**
**CHECK:**
- [x] Every selection path tested: pick transition → ALL scenes (start to end) show it. (transition-apply-all T18a–d: slowfade/zoomin/zoomout/dissolve with RANDOM ON before the pick → RANDOM off after, preview + deterministic effectiveTransFx == pick on all 5 scenes; T14f detanim + T16a/b/d/e updated to the new behaviour.)
- [x] Per-scene override (if any) does not silently block apply-all. (Picks still clear `sceneTrans`; one-shot scene scope preserved as a one-shot, random still turns off.)
- [x] Toast/count (if shown) matches reality. (Toast now says "applied to all N scenes — RANDOM turned off"; no more "preview varies" contradiction.)
- [x] transition-apply-all suite **152/152** green (was 140/140; +12: T18a–f + updated T14f/T15c/T16a/b/d/e + X-T9 needle).
- [ ] Manual PC test: real project, pick a transition, check first + middle + last scene.

## M28 — Caption font style picker (user order 2026-11-28 10:20)
**User:** "caption select krne ke baad ek or add krna — caption font style jo most popular ho, caption to vo hi ho, font style jaise kafi free hote hai na caption me AA, Aa, aa, alag alag font style, taki person aasni se apni video professional bana sake."
**Spec:** after preset selection, show a FONT STYLE picker (CapCut-style "Aa" preview per font). Popular FREE fonts only — fonts actually available in Electron on the user's PC (system/web-safe; verify which font stack the app already uses; do NOT assume a Google Font is bundled). Suggested: Arial, Arial Black, Verdana, Georgia, Times New Roman, Courier New, Impact, Trebuchet MS, Tahoma, Palatino + any free font already bundled. Applies to preview + Fast Render; CapCut draft: font name where schema supports it, else report per scene in timeline.txt (never fake it). Both Studio Pro + Make Video caption settings.
**VERIFIED + IMPLEMENTED (2026-11-28, Round 38 coordinator, both builds):**
- **No font files are bundled in the app** (no .ttf/.woff in either build) — Poppins/Montserrat/Roboto (the 3 existing non-system fonts) render only if installed on the user's Windows PC, otherwise fall back to sans-serif. The 7 NEW fonts are all Windows system fonts, present on every Windows PC: Arial Black (`ariblk.ttf`), Verdana (`verdana.ttf`), Times New Roman (`times.ttf`), Courier New (`cour.ttf`), Trebuchet MS (`trebuc.ttf`), Tahoma (`tahoma.ttf`), Palatino Linotype (`pala.ttf`).
- **Picker:** the old plain `<select id="spCapFont">` (6 fonts) in the Captions panel is REPLACED by a CapCut-style grid directly below the preset grid: 13 buttons, each showing "Aa" rendered in its own font (`font-family` from `FONT_STACKS`) + the font name below; selected button gold-bordered. New CSS `.fontgrid/.fontopt/.faa/.fname`. Click handler (`[data-capfont]` delegation) sets `p.capFont`, rebuilds the panel (selection state), re-renders preview (`setCaption` + `showScene`), re-applies T1 colours, toast "Caption Font: X".
- **Both places = ONE shared panel (G3, no duplication):** Studio Pro has NO caption settings UI of its own (`secStudioPro` help text says "in the editor, open the Captions tab"); Studio Pro builds open the normal Make Video editor, so the editor's Captions panel (`PANELS.captions`) serves BOTH flows. The picker lives there once.
- **Preview + Fast Render:** preview `setCaption` uses `FONT_STACKS[p.capFont||cpr.font]`; Fast Render `drawRenderFrame` uses `capFontName(p)` (`p.capFont`) in `ctx.font` — both follow the pick.
- **CapCut draft:** `main.js capcutResolveFont` now maps all 7 new fonts to real Windows Fonts .ttf files, so on the user's PC the draft carries `font_path` + `font_name` + `fonts[]` for them (same as the existing 6). If a font is NOT installed, the pre-existing honest fallback applies (`fontFallbackToCapCutDefault: true` + a note in `capStyleReport`: "Font X is a webfont in APEX, not installed on this PC — CapCut uses its default font… Install X (.ttf) in the Windows Fonts folder") — never faked, never silently substituted.
**CHECK:**
- [x] Picker appears after preset selection in both places; each "Aa" renders in its own font. (One shared Captions panel serves Studio Pro + Make Video; caption-preset T12c/T13g–j: grid renders 13 buttons, Verdana + Times New Roman Aa spans carry their own font-family.)
- [x] Picking a font changes preview captions + export. (T13e: real handler run — Verdana click sets `p.capFont='Verdana'`, toast names it; preview/Fast Render read `p.capFont`.)
- [x] Only free/available fonts listed (no missing-font fallback surprises). (7 new = Windows system fonts; 6 old kept as before; T12f: CapCut resolve map covers all 7.)
- [x] CapCut behavior verified/reported honestly per font. (`capcutResolveFont` + pre-existing `fontFallbackToCapCutDefault` note.)
- [x] Old 18 + 4 new presets unchanged. (caption-preset 219/219.)
- [ ] Manual PC test: font switch on a real project.

## M29 — CapCut-draft base audio (user order 2026-11-28 11:34 PST, "KR DO AAP TO" — TARGETED G10 EXCEPTION)
**Context:** brand-video base audio survived in the MP4 export (1 audio stream, 6.0s, mean −23.9 dB) but the CapCut draft did NOT carry it — `createCapCutDraft` (main.js, G10-locked) hard-coded scene video materials `has_audio: false` and segment `volume: 0`, so a brand video opened in CapCut played SILENT. Mr Studio Pro M10's audio checkbox was blocked on this.
**Root cause (verified in source + vm repro):** scene-material block in `createCapCutDraft` (Admin main.js ~:3009/3013) — `has_audio: false`, `baseSeg(videoTrackId, id, startUs, durUs, compIds, 14000, 0, stdClip(0,0))` — "muted like every scene clip". The draft's only audio segments were voiceover + background music (`addAudioTrack`, volume 1). Same gap also blocked the draft entirely for motion-only projects: no still photo → no `draft_cover.jpg` ever written, yet `content.cover` unconditionally claimed `'draft_cover.jpg'` and `capcutVerifyDraftLinks` failed the WHOLE draft.
**Fix (both builds, implementation worker 2026-11-28 ~12:30 PST — `main.js` `createCapCutDraft` scene-material block only + `index.html` `openInCapCut` caller):**
- `main.js` (Admin :3004–3013, Team :2996–3005): `var _baseAud = _isMv && !!(args && args.brandVideo);` `var _baseVol = _baseAud ? (isFinite(_bvRaw) ? Math.max(0, Math.min(1, _bvRaw)) : 1) : 0;` material `has_audio: _baseAud` (was `false`); segment `baseSeg(videoTrackId, id, startUs, durUs, compIds, 14000, _baseVol, stdClip(0, 0))` (was volume `0`). No extra audio-track segment — base audio rides the video clip (0 audio-track segments in the draft). Reaction-overlay block untouched (still `has_audio: false`, volume 0).
- `index.html` `openInCapCut` (Admin :6759, Team :6731): `capArgs` gains `brandVideo:!!p.brandVideo, baseVolume:((S.tracks&&S.tracks.v1&&S.tracks.v1.mute)?0:1)`; chunked-path `meta` gains the same two fields (Admin :6780, Team :6752) — flows into `draftArgs` via the pre-existing `Object.assign` in `capcut-finish`.
- Cover enabler, same function (Admin :3299–3310, Team :3291–3302): best-effort 1-frame grab from the first motion video (ffmpeg `-ss 0.5 -frames:v 1 -q:v 3`, 10s timeout); `cover: _coverOk ? 'draft_cover.jpg' : ''` so the link check skips a missing cover (CapCut shows its own thumbnail). If ffmpeg is missing, `cover` is `''` and the draft still succeeds.
- HOLD normalization, `extendLastWindowToAudio`, `placeImageFile`, preflight, totalUs/pairing byte-identical (G10 GO, see below).
**BEFORE / AFTER (NEW test `apex-agents/brand-video/capcut-base-audio-test.js` — real `createCapCutDraft` in vm; 10s fixture clip 1280x720 + 440 Hz tone; `draft_content.json` quoted):**
- BEFORE (r38 freeze, both builds — log `brand-video/logs/capcut-base-audio-BEFORE.txt`, 36 PASS / 7 FAIL): draft call FAILS — `CapCut draft media link check fail — 1 missing: cover: draft_cover.jpg`; written draft quotes material `has_audio=false`, segment `volume=0`, `cover="draft_cover.jpg"`.
- AFTER (live, both builds — log `brand-video/logs/capcut-base-audio-AFTER.txt`, **43 PASS, 0 FAIL**): draft created OK; material `has_audio=true`, segment `volume=1`, 0 audio-track segments, `totalUs=10000000`, draft asset has video+audio streams and is audible (volumedetect), cover file present (frame grabbed).
- Muted case (baseVolume 0): `has_audio=true`, `volume=0`. Non-brand motion video: `has_audio=false`, `volume=0` (unchanged). Narration regression (3 stills + voiceover): live draft structurally identical to freeze (duration, materials, video/audio segments; scene materials `has_audio=false`, video segs volume 0, audio seg volume 1).
- MP4 still survives (post-patch): `brand-video/test.js` D2e/D2f/D2g PASS — `after-branded-6s.mp4`: video + audio, 6.000s, mean_volume −23.9 dB, max −17.9 dB.
**G10:** `createCapCutDraft` hash now **`e8774a8850d57973920cd23e5d0ab64b`** (identical both builds; old `0d9e72e9…` superseded) — exactly 24 added / 5 removed lines, all inside the function. `g10-verify.py` vs r38 freeze **GO** (HOLD/extendLastWindowToAudio/placeImageFile/preflight byte-identical; buildWindows `91011c28…` v2.3). `brand-video/test.js` **104/104** (+2 G10 checks for the new hash). Full harness 364/0/16.
**Known limits (not fixed here):** cut brand scenes — draft `source_timerange.start` still 0 (pre-existing; picture/audio self-consistent but start at source 0, unlike the MP4 which uses `videoOffset` correctly) — follow-up, out of M29 scope. Chunked CapCut path is code-verified (read-through), not live-tested. No real-CapCut verification (draft JSON proven; CapCut opening it on the user's PC is not).
**CHECK:**
- [x] Brand-video CapCut draft carries base audio (`has_audio: true`, correct volume, audio asset present). (capcut-base-audio-test 43/43; live quotes above.)
- [x] MP4 audio still survives after the change (volumedetect). (D2e/D2f/D2g; mean −23.9 dB.)
- [x] Normal (non-brand) projects' CapCut drafts unchanged. (Narration regression structurally identical to freeze.)
- [x] G10 shows only the authorized `createCapCutDraft` audio diff (+ M30 fadeout note). (`g10-verify.py` GO.)
- [ ] Manual PC test: brand video → Open in CapCut → base audio plays in CapCut.

## M30 — Fade Out transition option (user order 2026-11-28 11:34 PST, "FADE OUT LAGA DO AAP OPTION")
**Context:** no `fadeout` id existed in the tool, yet Fade Out is in the user's most-used list (Fade In, Fade Out, Zoom In slow, Zoom Out slow).
**Spec:** new transition id `fadeout`, label "Fade Out", in TRANS_FX — appears in every transition picker (Step 3, Studio Pro default, Details panel). EXIT transition: scene fades out at its END, in preview + Fast Render. Works with Apply All (all scenes start-to-end) + per-scene override. CapCut draft: map to outro/fade-out if supported, else report per scene in timeline.txt (never fake it, never invent an effect id).
**CHECK:**
- [x] Fade Out appears in all transition pickers. (TRANS_FX entry Admin :5260 / Team :5231 — Step 3 picker, Studio Pro `spTrans` dropdown, Details-panel fxgrid all TRANS_FX-driven. Details `data-detanim` row deliberately NOT extended — entrance-only row.)
- [x] Pick once → applies to all scenes (preview + export). (T19b: pick `fadeout` with RANDOM ON → `effectiveTransFx` == `'fadeout'` on all 5 scenes in preview + deterministic paths; T19e/T19f: exit-fade markers in `playScene` Admin :6164 / Team :6135 + `drawRenderFrame` Admin :6937 / Team :6909. Builders map it: Admin :5524/:5593, Team :5495/:5564; `effectiveTransFx` fallback Admin :5648, Team :5619. Not in the random/dynamic pool — an exit effect is never dealt as an entrance.)
- [x] Per-scene override works; old transitions unchanged. (T19c: one-shot per-scene override; T19i: all 21 old TRANS_FX ids present exactly once; T19j: builders map fadeout; entrance transitions untouched.)
- [x] Transition suite green; G10 authorized diffs listed (CapCut mapping if any). (transition-apply-all **177/177**, was 152/152 — T18f rewritten, new T19a–T19j + 5 X needles. CapCut: NO outro id exists — `fadeout` in neither `CAPCUT_INTRO_ANIMS` nor `CAPCUT_TRANSITIONS`; reported per scene in timeline.txt via `effectsReport.unmapped` (main.js Admin :3256, Team :3248) — "apply a Fade Out outro by hand in CapCut (clip Animation > Outro)". No id invented. G10 GO — the fadeout note is inside the authorized `createCapCutDraft` diff.)
- [ ] Manual PC test: Fade Out on a real project.

## M31 — Captions + Effects + Transitions + Filters grids (Round 40, user items No.8 / No.11 / No.12 / No.13 / No.14, 2026-11-28)
**Scope:** ONE shared `PANELS` set serves Studio Pro + Make Video editor (M28 precedent — Studio Pro builds open the same editor; Studio Pro `spTrans` dropdown is `TRANS_FX`-driven, so it shows the same transitions). Apex Image to Video (`secMotion`) has no separate caption/effect panels — its motion clips are edited in the same Make Video editor. So all four grids below appear in every editing section with no duplicated panel code.
**Markers:** `R40-GRID1` … `R40-GRID7` (index.html both builds; `R40-GRID2` also in main.js). Test: `apex-agents/editor-grids/test.js` (patch script `apex-agents/editor-grids/patch.py` — same string replacements in both builds, anchors asserted).
**No.8 — name-by-name comparison (18 screenshot styles vs the old 22 presets):**
- Already present (9): Poppins Yellow (`poppins`), Classic Minimal (`classicmin`), Broadcast Classic (`bclassic`), Cinema Sub-Box (`cinema`), Clean Outline = existing Clean Outline Minimal (`clean`), Timeless Classic (`timeless`), Broadcast Lower = existing Broadcast Lower Third (`blower`), Montserrat White (`montserrat`), MrBeast Viral (`mrbeast`).
- ADDED as new APEX presets (9, same `{id,hl,name,color,font,bg,upper,stroke,size}` schema, own implementations — no CapCut asset/name copied): Purple Tag Box (`purpletag`, white/Poppins/**new bg `purple` #6C2BD9**, hl yellow), Pink Neon Bold (`pinkneon`, pink #FF6EC7/Impact/bg `glow`, upper, hl white), Cyan Minimal (`cyanmin`, cyan #35F0FF/Poppins/bg none/stroke, hl white), Yellow Keyword (`yellowkw`, white/Montserrat/bg `box`, hl yellow), Golden Bloom (`goldenbloom`, gold #FFC94D/Georgia/bg `glow`, hl white), Gold Neon Halo (`goldneon`, yellow #FFD21F/Poppins/bg `glow`, upper, hl white), Green Pop Keyword (`greenpop`, white/Poppins/bg none, hl green #2EE66B), Red Lead Accent (`redlead`, white/Poppins/bg none, hl red #FF3B30), Yellow Lead Modern (`yellowlead`, white/Poppins/bg `pill`, hl yellow). Total presets 22 → 31. New bg `purple` wired end-to-end: preview `setCaption`, preset-grid thumb, T1 lane (both `updateT1CapColors` + `buildMultiTrack`), Fast Render `drawRenderFrame`, CapCut `capcutCapBg` (main.js: solid #6C2BD9 box, same native fields as `red`).
**No.11 — Effects grid:** Classic Effects were plain `.opt` buttons — now CapCut-style `fxgrid` preview cards (name under each) grouped by category: Trending (Neon Pop, Sunset, Golden Hour, Vivid, Honey Glow), Classic (Original, Cinematic, Warm Gold, Cool Blue, Black & White, Retro, Soft), Light (Glow, Frost, Blur), Mood (Dark Moody, Midnight). Each card thumb is the real effect filter rendered on one shared sample gradient (`FX_SAMPLE_GRAD`), not a blank box. 2 new APEX-owned effects: Honey Glow (`sepia(.25) saturate(1.3) brightness(1.04) contrast(1.03)`) + Midnight (`brightness(.8) contrast(1.25) saturate(.85)`) — plain CSS filters, parsed by existing `combinedFilter`/`gradeOffsetsFor` (Honey Glow grade = sepia 0.25 for CapCut keyframes). Atmosphere FX grid untouched (still `ATMO_LIST` cards); picks still flow through existing `setSceneFx`.
**No.12 — Transitions grid:** the `TRANS_FX` `fxgrid` is now grouped by category — Auto, Fade, Zoom, Slide, Light, Motion, Classic (all 22 ids, each exactly once). Picking a card already showed it immediately (existing `[data-tfx]` handler: `setSceneTrans` + `refreshPanel` + `showScene`) — unchanged. NEW button `#spTransApplyAll` "Apply to all images" sits on the line JUST BELOW the grid (Admin :6773 / Team :6746, directly after the grid line, above "Clear this scene's transition") and re-uses the existing TRANS-APPLY-ALL machinery (`p.transScope='all'` + `setSceneTrans(p,ED.idx,current)` + `showScene`, toast "Transition: X - applied to all N images"). No new CapCut mapping ids; `fadeout` stays honestly unmapped (M30).
**No.13 — Filters grid:** filters were 7 plain `.opt` buttons — now 12 CapCut-style preview cards grouped by category: Everyday (Original, Cinematic, Vivid, Warm Gold, Cool Blue), Warm & Golden (Honey Glow, Golden Hour, Sunset), Cool & Dark (Black & White, Dark Moody, Midnight, Frost). Each card thumb is a real before/after split: left half plain sample, right half the same sample through the real filter, labelled "Before | After". Picks still flow through the existing `[data-effect]` → `setSceneFx` handler. Manual Color Grading sliders still follow the grid.
**No.14 — Caption Aa colour grid + small/caps:** the 6-colour swatch row is now an 18-colour Aa grid (White, Yellow, Red, Orange, Blue, Green, Grey, Black, Pink, Cyan, Purple, Gold, Cream, Light Grey, Dark Grey, Brown, Teal, Lime) — each button shows "Aa" in its own colour (outline shadow so it reads on the dark panel; black gets a white outline). Click re-uses the existing `[data-color]` handler (`p.capColor` → preview + Fast Render + CapCut draft `capColor`). NEW case controls (Normal Aa / ALL CAPS / lowercase / Small Caps, `data-capcase`, `p.capCase`, default `'none'` in `newProjectObject` + `fixProj`): preview `setCaption` (CSS `text-transform` + `font-variant: small-caps`), T1 lane (`updateT1CapColors` + `buildMultiTrack`), Fast Render `drawRenderFrame` (`capCaseText`, cache key includes case), CapCut draft (`capPreset.upper` computed from `capCase`, plus `capCase` field). Preset pick resets case to the preset's own `upper` flag (like colour/font/size). Explicit case always wins over the preset fallback (a `smallcaps` pick on an upper preset returns `textTransform: none`, otherwise the preset uppercase would cancel the small-caps look — caught + fixed during this round).
**CHECK:**
- [x] All 18 screenshot styles exist as presets (9 already present + 9 added); old 22 presets field-identical; no duplicate ids. (editor-grids C2–C6.)
- [x] Effects grid: 17 cards, 4 categories, every thumb carries its real filter; new Honey Glow + Midnight flow through `combinedFilter`/`gradeOffsetsFor`. (E1–E13.)
- [x] Transitions grid: 22 cards, 7 categories, each id once; pick shows immediately (`showScene`); "Apply to all images" directly below the grid, re-uses `setSceneTrans`, toast honest. (T1–T12.)
- [x] Filters grid: 12 cards, 3 categories, before/after split + label on every card. (F1–F10.)
- [x] Aa grid: 18 colours incl. all 8 requested; small/caps 4 options; case follows preview + T1 + Fast Render + CapCut draft. (N1–N21, P1–P7.)
- [x] G10 untouched: `g10-verify.py` GO — buildWindows `91011c28…`, HOLD `33bdced6…`, extendLastWindowToAudio `1aa61898…`, placeImageFile `b67663f9…`, createCapCutDraft `e8774a88…`, preflight `50b0eac6…` (all 6 = known hashes, both builds). Only main.js change is the new `purple` case inside `capcutCapBg` (a helper, not `createCapCutDraft`).
- [x] Byte-identical regions Admin vs Team (X1–X10: preset/transition/effect sources, all 3 category tables, `capcutCapBg`, marker counts).
- [x] All inline scripts + main.js parse (`node --check`, both builds). English-only R40 lines (28 marker lines, 0 Devanagari).
- [ ] Manual PC test: pick each new preset / effect / transition / filter on a real project; check Apply to all images + Aa colour + small/caps in preview, Fast Render and CapCut draft.
**Pass:** `editor-grids/test.js` **211/211, 0 FAIL** (both freeze builds). **Fail:** any grid card missing/blank, any old preset/transition/effect changed, or any G10 hash moved.
**Known limits (honest, not fixed here):** (1) Small-caps has no canvas form — Fast Render exports it as uppercase, and the CapCut draft carries it as normal case (`upper:false`); only the preview shows true CSS small-caps. (2) A manual Aa colour updates preview + Fast Render + CapCut draft, but the T1 timeline lane keeps the preset's own colour (M3/M10 lock — preset colour governs the lane). (3) The Atmosphere FX grid (29 items) is still uncategorised — categories were added to the Classic Effects grid only. (4) No live-Electron proof: grids were verified by eval'ing the real panel code in vm + static wiring checks, not by clicking in the app on Windows.
