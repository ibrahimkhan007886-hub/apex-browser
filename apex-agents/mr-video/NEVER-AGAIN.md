# Mr Video Agent — NEVER-AGAIN.md

Past bugs jo permanent test ban gaye. Har entry: kab aayi, user ne kya dekha, root cause, fix, test.
Naya bug mile to entry yahan likho — aur uska test har build me chalao.

## 2026-11-22/23 — CapCut "Media lost" / path missing
- **User ne kya dekha:** CapCut me draft kholte hi "Media lost" — images ka path nahi mil raha tha.
- **Root cause:** Draft me image paths relative/galalt tareeke se likhe ja rahe the.
- **Fix:** CapCut absolute-path fix — draft me images ke absolute paths likhe jate hain
  (`capcutVerifyDraftLinks` verify karta hai).
- **User-confirmed:** Round-6 exe ka CapCut export user ne 2026-11-26 02:01 PST test kiya:
  "pathway to mill gya ab image not fine wala nhi aa rha hai" — saare scenes linked, no "Media lost".
- **Permanent test:** Harness VID-M8/M9 + PC test (CapCut me koi "Media lost" nahi). CHECKLIST M7.

## 2026-11-22–26 — Images audio se sentence-wise match nahi (start, middle, end)
- **User ne kya dekha:** CapCut v1.0.2 word-timestamp fix uske PC par fail hua — windows sentences
  split kar rahe the, images audio se match nahi kar rahi thi (start, middle aur end — teeno jagah).
- **Root cause:** Windows sentence-wise nahi bante the (Whisper boundaries + Groq dropped periods).
- **Fix:** Timecode Mastery v4 (sentence fix, round 19+) + WAPCut-style placement (round 24, in progress):
  image apne EXACT filename timecode par.
- **Permanent test:** Harness VID-F1 (61/61 exact + scene-at-2:42) + IMG-F1 (sentence suite).
  CHECKLIST M1–M2.

## 2026-11-26 — Timeline me black gaps
- **User ne kya dekha:** Timeline me scenes ke beech kaale gaps dikhte the.
- **Root cause:** Scenes apne window end par khatm ho jati thi, agle scene ke start se pehle gap rehta tha.
- **Fix:** HOLD rule — har scene agle scene ke start tak extend hoti hai, last scene audio end tak;
  totalUs poora audio cover karta hai.
- **Permanent test:** Harness VID-M1 (extendLastWindowToAudio) + VID-F1 (total = audio duration).
  CHECKLIST M1.

## 2026-11-26 — Caption size / pattern drift
- **User ne kya dekha:** Captions ka size aur pattern scene-to-scene badal jata tha; lambi captions
  shrink ho jati thi.
- **Root cause:** Caption size lock nahi tha; `fitCaption` preview/Fast Render me auto-shrink karta tha.
- **Fix:** Caption size lock (round 9+): `force_apply_line_max_width: true`, `line_max_width`
  0.88 landscape / 0.92 portrait, `text_size` = 2× font_size, `initial_scale: 1` —
  lambi captions 2 lines me WRAP hoti hain, shrink nahi.
- **Permanent test:** Harness VID-M10. CHECKLIST M7.
- **OPEN (fix nahi hua):** APEX preview / Fast Render ka `fitCaption` auto-shrink abhi bhi waisa hi hai —
  flagged follow-up hai, chheda nahi gaya. Ise fix karne se pehle user se poochho.

## 2026-11-26 — Caption T1 lane hardcoded yellow-on-grey (sab presets par)
- **User ne kya dekha:** Editor timeline ke T1 caption clips har preset par
  `background:#5b5b5b;color:#ffd21f` (yellow-on-grey) dikhte the — preset badlo to bhi wahi.
- **Root cause:** T1 clips hardcoded colour the; `updateT1CapColors()` tha hi nahi.
- **Fix:** `updateT1CapColors()` active preset (text colour, bg, font, uppercase) lagata hai,
  preset change par existing clips turant re-style hote hain.
- **Permanent test:** Harness VID-M2. CHECKLIST M3.

## 2026-11-26 — Editor captions preset ko exactly follow nahi karte the
- **User ne kya dekha (QA checklist item 5, 13:40 PST):** "editor captions follow selected preset
  exactly (full white → full white)" — preset select karo to caption waisa hi dikhna chahiye.
- **Root cause:** Preview (`setCaption`) aur Fast Render (`drawRenderFrame`) preset use karte the,
  par T1 lane hardcoded thi (upar wali entry) — teeno jagah ek jaisa nahi tha.
- **Fix:** T1 fix + per-preset `hl` highlight (round 13+): har ek `CAP_PRESETS` ka apna `hl`
  (yellow `#FFD21F` zyada tar; MrBeast Viral/Poppins Yellow/Gold Outline/Neon Glow/Timeless Classic
  `#FFFFFF`; Clean Outline Minimal `#35A7FF` blue; Montserrat White `#35F0FF` cyan;
  Speech Bubble `#FF3B30` red — blue/cyan agent judgement calls hain, user bole to ek line me badlenge).
- **Permanent test:** Harness VID-M2 + preset-switch test. CHECKLIST M3.
- **UPDATE 2026-11-26 (user live test):** user ne bola white presets ka highlight white chahiye —
  Montserrat White / Clean Outline Minimal / Classic Minimal ka `hl` ab `#FFFFFF` hai (upar wali
  "pehla word yellow" entry). Viral presets ka yellow `hl` waisa hi hai.

## 2026-11-26 — 0.1s overlap se export block (Scene 34)
- **User ne kya dekha:** Round-17 build: CapCut export block hua — "Scene 34 (3:58–4:06) overlaps
  Scene 35 by 0.1s".
- **Root cause:** Preflight kisi bhi overlap ko block karta tha; float rounding bug bhi tha.
- **Fix:** Overlap ≤0.5s auto-correct (pehle scene ka end trim, `autoCorrected` me naam);
  real >0.5s overlap do non-empty windows ke beech hi BLOCK kare. Float bug fixed
  (`gap<0`, `ov=Math.round((-gap)*10)/10`).
- **Permanent test:** Harness VID-M5. CHECKLIST M5.

## 2026-11-26 — Zero window Scene 22 (2:17–2:17) se Carl Jung export block
- **User ne kya dekha:** Carl Jung project (82 scenes) ka CapCut export Scene 22 par block hua —
  window `[137.2, 137.2]`, 0.7s overlap.
- **Root cause:** Groq zero-duration words (start==end) deta hai; punctuation-less unit proportional
  fallback bypass karke zero-duration window bana deta tha.
- **Fix:** Builder kabhi zero-duration window emit nahi karta (neighbour me merge + report);
  preflight <0.1s scenes auto-correct/drop karta hai, naam batakar. Dropped empty scene ki image
  draft me use nahi hoti (0s on timeline) — `autoCorrected` me noted hai.
- **Permanent test:** Harness VID-M5. CHECKLIST M5.

## 2026-11-26 — Total duration 3:52 vs audio 4:17.6, images aage chal rahi thi
- **User ne kya dekha:** WAPCut: 4:17.6 total, 2:43 par image 40/61 "DRIVEN BY EIGHT STRENGTHS".
  APEX: 3:52 total, 2:42 par scene 43/61 "COUNTRY EDUCATES PEOPLE". Same time, alag image —
  aage ki images pehle chal rahi thi. WAPCut ka CapCut draft perfect same-to-same (4:17:20).
  User: "jis timing pr jo image chalna chhaiye vo nhi chal rha… aap wapcut ke jaise kyu nhi kr dte."
- **Root cause:** Images audio ke timecode par sahi jagah nahi jam rahi thi — timeline total hi
  ~25.6s chhota tha, isiliye har image ~10% jaldi aati thi.
- **Fix:** Round 24 (in progress, 2026-11-26) — WAPCut-style placement: clip start = filename
  timecode EXACTLY, clip agle timecode tak, last clip audio end tak, total = audio duration.
- **Permanent test:** Harness VID-F1 (timing oracle) — 61 clips, total 257.6s,
  2:42–2:43 par clip 40/61. CHECKLIST M1–M2.

## 2026-11-26 — CapCut draft same-to-same nahi (transitions/effects/captions/audio layer)
- **User ne kya dekha (13:40 PST):** "capcut me open krte hi draft me same to same set hona chhaiye" —
  images apni timecode par, audio poora, captions wahi style/color/size, transitions/effects wahi,
  background audio layer wahi; kuch shift, missing ya alag nahi.
- **Root cause:** Draft writer editor ke times/styles ko hamesha same-to-same nahi likhta tha;
  kuch effects ka CapCut equivalent hi nahi hai.
- **Fix:** CapCut pre-export verification (round 14+): `capcutVerifySceneTiming()` export se pehle
  chale — pairing scene-NN filename se, image exists, window valid, first scene 0 se, no gaps/overlaps,
  total == audio duration, captions windows ke andar; fail ho to export ruke (scene + time + problem)
  aur khaali draft folder delete ho. `capcutVerifyCaptionStyle()` caption-style.json + har text
  material ko active preset se milata hai. Effects parity (round 14+): transitions entrance effects
  hain (slowfade/dissolve → Fade In; zoomin → Zoom In; slideleft/right → Slide Left/Right; etc.),
  Ken Burns → `common_keyframes` UNIFORM_SCALE 1.0↔1.08, colour grade → brightness/contrast/saturation
  keyframe offsets; 14 atmosphere FX mapped.
- **Permanent test:** Harness VID-M8/M9/M10 + PC test (CapCut draft 4:17:20 total, WAPCut draft jaisa).
  CHECKLIST M7.

## 2026-11-26 — Violet transition ka CapCut equivalent nahi
- **Root cause:** `effectiveTransFx` slide → `'violet'` map kar raha tha; Violet Strips ka koi
  CapCut equivalent nahi hai.
- **Fix:** slide → `'slideleft'` + panel map `slide:'slideleft'`; `return 'violet'` = 0.
  Slide scene ko real CapCut intro animation milta hai ("Slide Left", 500ms).
  Baaki `violet` ×4 sirf TRANS_FX entry "Violet Strips" khud hai — user khud Violet Strips
  chune to bhi uska equivalent nahi hai, timeline.txt me report hota hai (pre-existing, disclosed).
- **Permanent test:** Harness VID-M3/M4. CHECKLIST M4.

## 2026-11-26 — Sepia / hue-rotate unmapped (CapCut me transfer nahi hote)
- **Root cause:** Sepia (in `warm`) aur hue-rotate (in `cool`) ka koi CapCut keyframe property nahi hai.
- **Fix:** Kabhi fake nahi kiya — dono ko per-scene timeline.txt + effectsReport me
  unmapped report kiya jata hai. Alpha/fade keyframes bhi kabhi nahi likhe jate (CapCut me render nahi hote).
- **Permanent test:** Draft me unmapped effects ki report check karo. CHECKLIST M7.

## 2026-11-26 — 14 atmosphere FX unmapped
- **Root cause:** 29 me se 14 atmosphere FX (vintagenoise, whitenoise, dust, bwnoise, bwpulse, horror,
  dreamy, vintage, cinematic4k, anime, fantasy, slowfire, dots, cinbars) ka CapCut equivalent nahi hai.
- **Fix:** 14 mapped hain (Snowfall, stars, neon, noir, vignette, lightleak, sparkle, filmgrain, shake,
  zoomblur, blacknoise, noise, noise1, noise2); baaki 14 per-scene report hote hain, kabhi fake nahi.
- **Permanent test:** Draft effectsReport check karo. CHECKLIST M7.

## 2026-11-26 — Fast Render slow / GPU use nahi ho raha tha
- **User ne kya dekha (08:10 PST):** "reddor speed graphic card ki speed pr hona chhiaye" —
  render graphics card ki speed par hona chahiye.
- **Root cause:** Dono render raste (`startRender` realtime + `startFastRender` WebCodecs) har frame me
  `drawRenderFrame` se poora frame dobara banate the.
- **Fix (round 19+):** Static base-frame cache (image+filter+atmo ek baar render, max 4 scenes),
  per-scene precomputed values, caption word-width cache, PC-capability scaling
  (`navigator.hardwareConcurrency`, `desynchronized` canvas, VideoEncoder
  `hardwareAcceleration:'prefer-hardware'` — GPU/NVENC/QuickSync jahan Chromium allow kare).
  Output same (1080p, no downscale). Speed % measure nahi hua — asli proof Fast Render completion
  toast seconds hain (`Fast render: Xs for Y video`) user ke PC par.
- **Permanent test:** Harness VID-M6/M7. CHECKLIST M6.
- **Note:** Dedicated NVENC path abhi bhi nahi hai (partially addressed by hardwareAcceleration) —
  user ne poochha tha, pending hai.

## 2026-11-26 — F1: Fast Render toggle double-toggle / pehli baar kaam nahi karta tha
- **Root cause:** `exFast` listener `$('exUHD')` click handler ke ANDAR nested tha —
  sirf UHD dabane ke baad register hota tha, double-toggle karta tha.
- **Fix:** Top-level statement banaya (comment `/* FIX 2026-11-26 (F1) */`), exactly 1 listener.
- **Permanent test:** Harness VID-M11. CHECKLIST M6.

## 2026-11-26 — F2: Codec / Color / Audio Format controls wired nahi the
- **Root cause:** `exCodec` / `exColor` / `exAudioFmt` / `bulkAuto` dikhte the par kisi real
  behaviour se wired nahi the.
- **Fix:** Sab real behaviour se wired: VP9 → WebM + normal render (Fast Render fail hone par toast
  "VP9 uses normal render — Fast Render is H.264 only"); Rec. 2020 → VideoEncoder `colorSpace`
  bt2020/pq, `isConfigSupported` se validate, fallback Rec. 709 + toast; AAC/WAV → `renderMux`
  audioCodec (main.js map mp3→libmp3lame, aac→aac, wav→pcm_s16le); `bulkAuto` → `maybeAutoStartBulk`
  (ON ho to Generate Prompts par ek baar auto-start).
- **Permanent test:** Harness VID-M12. CHECKLIST M6.

## 2026-11-26 — Make Video dead click (EDHIST bug)
- **User ne kya dekha:** "Make Video" dabane par kuch nahi hota tha.
- **Root cause:** `var EDHIST` top-level `wire…()` call line ke BAAD declare tha, isiliye
  `wireUndoRedo()` har load par throw karta tha aur poora main script block abort ho jata tha.
- **Fix (round 15+):** EDHIST ko `wire…()` line se turant pehle move kiya; guards add kiye.
- **Permanent test:** Harness marker — `var EDHIST` declaration `wire…()` line se pehle ho.
  CHECKLIST M7 (editor khulna).

## 2026-11-26 — Background audio layer + volume set nahi hota tha
- **User ne kya dekha (QA checklist item 7, 13:40 PST):** Background audio layer honi chahiye
  aur uska volume set hona chahiye.
- **Status:** QA sweep (2026-11-26) me ye check PASS tha — background audio layer + volume kaam karte hain.
  Koi code fix nahi chahiye tha; permanent check bana hai taaki dobara toote to pakda jaye.
- **Permanent test:** Har build se pehle background audio layer + volume control kaam kare.
  CHECKLIST M7 (manual PC test).

## 2026-11-26 — Timeline scroll karte hi preview left side me chala jata tha
- **User ne kya dekha (16:08 PST, Round 24 Team exe, Scene 36/61, 2:20/4:17 — timing fix kaam kar
  raha tha):** "me jasie jasie audio or image ko cheak krta hu niche se scroll baar ko aage krke
  to video screen bhi left side me jati h" — timeline ki neeche wali scroll bar aage karte hi
  video preview screen bhi left chali jati thi, edit me dikkat aati thi.
- **Root cause:** `.stage` (preview + timeline ka common container) `overflow-y:auto` tha —
  CSS rule se uska `overflow-x` bhi `auto` ban jata tha. Timeline zoom par `#mtLanes` /
  `#mtRuler` ki width 230% ho jati thi, `.mt-wrap` me koi overflow nahi tha, to poora `.stage`
  horizontally scroll hone lagta tha — preview dock bhi uske saath left khisak jata tha.
- **Fix:** Timeline ka horizontal scroll sirf apne box me: ruler + lanes ko
  `<div class="mt-scroll" id="mtScroll">` (overflow-x:auto, pehle se defined par unused class)
  me wrap kiya; `.stage` ko `overflow-x:hidden` diya (vertical scroll barkarar);
  `.preview-dock` sticky top:0 barkarar. Zoom controls (`.mt-head`) scroll area se bahar hain.
- **Permanent test:** Headless test A1–A7 (structure: stage overflow-x hidden, ruler/lanes
  #mtScroll ke andar, preview dock bahar) + PC test (timeline 230% zoom par preview stable).
  CHECKLIST M9.

## 2026-11-26 — White caption preset par pehla word yellow ho jata tha
- **User ne kya dekha (16:08 PST):** "me jb bhi pura white select krta hu usme starting wal
  yelllo ho jata h" — full-white caption preset select karte hi pehla word yellow dikhta tha.
- **Root cause:** Paused state me `captionActiveWord()` hamesha word 0 return karta hai, aur
  `setCaption` / `drawRenderFrame` us word ko preset ke `hl` colour se rangte hain. White presets
  ka `hl` white nahi tha: Montserrat White `#35F0FF` (cyan), Clean Outline Minimal `#35A7FF`
  (blue), Classic Minimal `#FFD21F` (yellow) — agent judgement calls, round 13 se.
- **Fix:** Teenon white presets ka `hl` `#FFFFFF` kiya (CAP_PRESETS data only — `setCaption`,
  `drawRenderFrame`, CapCut draft `capHlColor` sab `getCapPreset(p).hl` padhte hain, isliye
  chaaro jagah ek saath theek hua; draft ka code chheda nahi gaya — G10 CapCut lock).
  Viral presets (Sentence Highlight / APEX Viral / Karaoke Pop) ka `hl` #FFD21F hi rakha —
  yellow active word unki style hai.
- **Permanent test:** Headless test B1–B17 (overlay/T1/Fast Render/draft hl white presets par
  #FFFFFF, viral par #FFD21F). CHECKLIST M10.
- **Judgement call (user bole to ek line me badlega):** Cinema Sub-Box jaisi white-text viral
  presets ka `hl` yellow hi rakha hai — agar user unhe bhi pura white chahiye to bata de.

## 2026-11-26 — Caption preset select karne par Apply to All dabana padta tha
- **User ne kya dekha (16:08 PST):** "pure caption ko jasie hi salect kre automatic sb pr set
  hona chhiaye apply to all ki jarurt nhi pde" — caption preset select karte hi wo sab scenes
  par set hona chahiye, "Apply to All Scenes" button dabane ki zaroorat nahi.
- **Root cause:** Preset click sirf project-level style (`capPreset`/`capColor`/`capFont`/`capSize`)
  badalta tha; caption POSITION ka scope (`capPosScope`) waisa hi rehta tha — agar user ne kabhi
  "This Scene Only" chuna tha to position per-scene hi rehti thi, preset poori tarah "sab par"
  set nahi hota tha.
- **Fix:** Dono preset handlers (grid click + dropdown change) me preset select karte hi
  `p.capPosScope='all'` + `p.capScenePos={}` — preset + position, dono sab scenes par ek saath;
  toast "Caption Style: <name> — applied to all scenes". "Apply to All Scenes" button rehne diya
  (manual option, zaroorat nahi padegi).
- **Permanent test:** Headless test C1–C7 (real handlers vm me: scope 'scene' se 'all', overrides
  cleared, toast). CHECKLIST M10.

## 2026-11-26 — Background music hatane ka button hi nahi tha
- **User ne kya dekha (16:18 PST, editor screenshot):** "music add or remove" — music add to hota tha
  (Choose Music File / 10-track library / My Audio), par ek baar choose karne ke baad background
  music hatane ka koi button nahi tha. Library track to My Audio list me bhi nahi aata tha.
- **Root cause:** `spMusicFile` choose aur library select sirf set karte the; `S.musicFile=null`
  karne wala koi control nahi tha (sirf My Audio se delete karne par matching URL clear hoti thi).
- **Fix:** Audio panel me "✕ Remove Music" button (`#spRemoveMusicBtn`): click par `S.musicFile=null`,
  `S.musicURL=''` (blob URL revoke, library `assets/music/` path revoke nahi), `S.musicStart=0`,
  `setupMusicAudio()` + `buildMultiTrack()` + panel refresh + toast "Background music removed";
  music na ho to "No background music set" toast.
- **Permanent test:** Headless test E1–E4 (real handler vm me). CHECKLIST M11.

## 2026-11-26 — Extra media ki layer order badalne ka tareeka nahi tha
- **User ne kya dekha (16:18 PST):** "layer me kahan lagna hai ye sb cheak krna chhaiye" — overlay
  add/remove/size/opacity sab tha, par do overlays overlap karein to kaunsa upar dikhe, ye badalne
  ka koi control nahi tha.
- **Root cause:** `activeExtraItem()` list order me pehla covering overlay dikhata hai — par list
  order badalne ka UI hi nahi tha (`data-extra-layer` 0 hits).
- **Fix:** Har extra media item par Layer ↑/↓ buttons (`data-extra-layer="i|up|down"`): array me
  swap (undo push + `syncExtraMedia()` + `buildMultiTrack()` + preview refresh); pehle item par up /
  aakhri par down no-op; note "Top of the list shows first in the preview". Render me overlays
  list order me draw hote hain (baad wala upar) — preview priority aur render stacking alag ho
  sakte hain jab do overlays ek hi time par active hon (documented, overlap rare hai).
- **Permanent test:** Headless test F1–F4 (real delegated handler vm me). CHECKLIST M11.

## 2026-11-26 — Nayi image/scene aate hi fade nahi, cut aata tha
- **User ne kya dekha (16:18 PST):** "transition me jb new image aaye to fade me aaye" — nayi
  image/scene cut se aati thi, fade nahi.
- **Root cause:** Default transition CUT tha — `newProjectObject` + `fixProj` default
  `transFx:'cut'`, `sceneTransOf` fallback `p.transFx||'cut'`. Fade sirf manual "Apply Slow Fade
  to all cuts" dabane par lagta tha.
- **Fix:** Default badla — `transFx:'slowfade'` (new projects + fixProj default + `sceneTransOf`
  fallback). User ne khud 'cut' chuna ho to wahi rehta hai (explicit choice override nahi hoti).
  CapCut draft me slowfade pehle se Fade In intro animation map hai (effect_id
  6798320778182922760) — draft code chheda nahi gaya (G10 lock).
- **Permanent test:** Headless test B1–B5 (real functions vm me). CHECKLIST M12.

## 2026-11-26 — Filters panel me manual saturation / color grading nahi thi
- **User ne kya dekha (16:18 PST):** "filters me color saturation manually jisme saturation set kr
  ske khus banda color grading ho" — Filters panel me sirf 7 preset the; saturation khud set
  karne ka control wahan nahi tha (Adjustment panel ke sliders the, par Filters me nahi).
- **Root cause:** Filters panel sirf `p.effect` preset set karta tha; manual grading sirf
  Adjustment panel me thi.
- **Fix:** Filters panel me "Manual Color Grading" section: Saturation (0–200), Brightness
  (50–150), Contrast (50–150), Warmth/Temperature (-100..100) — `data-adj` sliders + live value
  labels, `p.adjust` me likhte hain, preview + Fast Render + CapCut grade keyframes teeno jagah
  apply hote hain (`combinedFilter`; warm>0 → sepia, warm<0 → hue-rotate — sepia/hue CapCut me
  unmapped report hote hain, fake nahi). `adjust.warm:0` default har jagah (`newProjectObject`,
  `fixProj`, dono `data-adj` handlers, Adjustment panel default).
- **Permanent test:** Headless test C1–C5 + G1–G2 (real functions + real slider handler vm me).
  CHECKLIST M12.

## 2026-11-26 — Adjustment me Green Screen (Chroma Key) tha hi nahi
- **User ne kya dekha (16:18 PST):** "adjustment me green key jo green screen me chroma key wala
  effect ho" — Adjustment panel me Brightness/Contrast/Saturation/Hue the, par chroma key
  bilkul nahi tha (`chroma` 0 hits).
- **Root cause:** Feature maujood hi nahi thi.
- **Fix:** Adjustment panel me Green Screen (Chroma Key) section: ON/OFF toggle, key colour picker
  (default #00FF00 green), Tolerance (0–100), Edge smoothness (0–100); `p.chroma`
  `{on:false,color:'#00FF00',tol:30,edge:20}` default. Implementation: `chromaKeyPixels`
  (weighted colour distance, tolerance ke andar alpha 0, edge tak feather) + `keyedSceneCanvas`
  (cover-fit draw + filter + pixel keying, max 4 cached) — preview me `applyChromaPreview`
  (keyed dataURL, OFF par original wapas), Fast Render me `drawRenderFrame` keyed canvas
  full-frame (chroma ON par base cache band). Sirf still images par — motion-video scenes par
  skip (per-frame keying bahut mehenga hai). CapCut me draft equivalent nahi hai — `capArgs.chroma`
  flag se timeline.txt + effectsReport me "apply Chroma Key by hand in CapCut" report aata hai,
  kabhi fake nahi. Chroma scene par Ken Burns/motion zoom skip hota hai (documented limitation).
- **Permanent test:** Headless test D1–D9 + H1–H4 + J10–J12 (pixel math + preview flow + handlers
  vm me). CHECKLIST M13.

## 2026-11-26 — Editor se project cancel karke Home jaane ka button nahi tha
- **User ne kya dekha (16:21 PST, editor screenshot):** "Is project ko cancel karna ho to Cancel
  this project bhi jaye taki back jakr wapes kuch kr ske" — editor se bahar nikalne ke liye
  Home/Back/Back Project the, par "cancel this project" jaisa saaf tareeka nahi tha.
  `backProject` purana project kholta hai, Home nahi jata; `confirm(` code me kahin use nahi hota tha.
- **Root cause:** Button hi nahi tha.
- **Fix:** Top bar me "✕ Cancel this project" button (`#edCancelProject`, Back/New Project ke paas):
  click par native `confirm('Cancel this project? Unsaved changes will be lost.')` — decline
  (Keep Editing) par kuch nahi badalta; confirm par `EDHIST.undo/redo` reset, `ED.idx=0`,
  `closeEditor()` + `showPageForSection('secHome')` + toast "Saved projects are untouched".
  Saved Projects list delete NAHI hoti — discard sirf current editor session ka hai; project
  list me rehta hai, user chahe to dobara khol ya wahan se delete kar sakta hai.
- **Permanent test:** Headless test I1–I5 (real wiring vm me: confirm text, decline no-op, history
  reset, Home, projects intact). CHECKLIST M13.

## 2026-11-26 — F3: Tool UI me Roman-Hindi strings the
- **User ne kya dekha:** "sb english me hona chhiaye", "koi words apne tools me hindi nhi likha ho".
- **Fix:** Saari visible Roman-Hindi strings English me badli; final scan 0 Hinglish.
  Allowed Devanagari sirf: "Hindi (हिन्दी)" dropdown + regex "।".
- **Permanent test:** Harness VID-M8 (UI scan) — 0 visible Hinglish. CHECKLIST M8 + README GENERAL.

## 2026-11-26 — CapCut me draft khula par timeline KHAALI thi (koi layer nahi)
- **User ne kya dekha (16:27 PST, REAL CapCut screenshot):** Draft khula — media panel me
  scene-52..61 images + audio "Added", preview me whiteboard image dikh rahi thi, Details me
  project sahi tha (16:9, 30fps) — LEKIN timeline bilkul KHAALI thi, image/audio/caption ki
  koi layer nahi bani; player me total 00:00:00:00 dikh raha tha. Ye 16:09 wali "CapCut
  same-to-same confirm" ko CORRECT karta hai — wo confirmation sirf media-import + preview
  dekh kar di gayi thi, timeline kabhi check hi nahi hui thi.
- **Root cause 1 (PRIMARY — proof: generated draft_content.json):** `createCapCutDraft` me
  `content` object literal ki line `config: {}, cover: ..., static_cover_image_path: '',
  // FIX 2026-11-25: ...` — `//` comment ne usi line ke baaki saare fields nigal liye:
  `create_time, update_time, color_space, mute, volume, duration, fps, keyframe_list,
  group_container, free_render_index, free_render_index_mode_on, last_modified_platform,
  source` — likhi hui draft_content.json me ye 13 fields the hi NAHI. CapCut ko na duration
  mila (isiliye total 00:00:00:00) na fps — timeline ban hi nahi saki. Media phir bhi "Added"
  dikha kyunki wo draft_meta_info.json (sidecar) se aata hai, timeline se nahi; preview image
  draft_cover.jpg thi.
- **Root cause 2 (documented crasher):** Audio segments (VO + music) par `clip` OBJECT likha
  ja raha tha (`stdClip(0,0)`). capcut-cli docs (00-overview + 01-tracks-and-segments, do jagah):
  "Audio segments need `clip: null`. Setting `clip: {...}` on an audio segment crashes CapCut."
  Video/text segments par clip object sahi hai — sirf audio par null chahiye.
- **Fix (2026-11-26, all 3 builds, main.js):** (1) Comment wali line todi — fields apni line
  par, `//` comment ke baad kabhi field nahi. (2) `addAudioTrack` me audio segment ka clip
  `stdClip(0,0)` → `null`. (3) Fail-closed self-check `createCapCutDraft` me: `content.duration
  === totalUs && content.fps` na ho to draft likha hi nahi jata + saaf error. Timing core
  (buildWindows HOLD, extendLastWindowToAudio, placeImageFile tc-string, totalUs) ko chheda NAHI
  — ye G10 lock ka user-ordered exception tha, sirf is issue ke liye.
- **Permanent test:** Harness capcut-layers test (real `createCapCutDraft` vm me, Big Cycle
  61 scenes): fix se pehle 3 FAIL (D3 duration missing, D4 fps missing, D8 audio clip object);
  fix ke baad 22/22 PASS × 3 builds (video 61 segs, audio 2 segs full length, text 48 segs,
  scene 40 @158s, sidecar 63 linked). CHECKLIST M14. Harness marker VID-M14 (audio clip null)
  + VID-M15 (duration/fps self-check).
- **Lesson (hamesha yaad rakho):** "CapCut khul gaya + media Added" = timeline kaam kar rahi hai,
  YE NAHI. Timeline ka proof sirf: total duration sahi + tracks/layers dikhen. Aur kabhi bhi
  `//` comment ke baad object literal me field mat likho — comment poori line kha jata hai.

## 2026-11-27 — Fast Render 30-min video in 40 min (0.75x realtime, slower than realtime)
- **User order:** "pehle is problem ko solved kro" / "meri render speed kyu nhi increase ho rhi h". Standing ask (2026-11-26): render graphics card ki speed par hona chahiye.
- **Root cause 1 (MAIN, measured):** Fast Render loop draw → `new VideoFrame(canvas)` → `VideoEncoder.encode` GPU-backed canvas par chal raha tha. Har frame par GPU→CPU readback + pipeline flush. Headless benchmark (Electron 33, 1920×1080, 240 frames): draw alone 0.16ms/frame, encode alone 5.6ms/frame (178 fps), VideoFrame alone ~0ms — par **combined draw+encode 94.94ms/frame = 10.5 fps**. 54,000 frames (30 min @30fps) × ~45ms (user ke PC par) ≈ 40 min — user ka number match karta hai. `willReadFrequently:true` canvas (CPU raster) se combined **16.28ms/frame = 61.4 fps** (pehle run), patched-shape live test me **79.2 fps** — ~6-7.5x faster.
- **Root cause 2 (codec bug):** codec hardcoded `avc1.42001f` = H.264 Baseline **Level 3.1**, jiska max frame 1280×720 hai. 1080p par `VideoEncoder.isConfigSupported` returns **false** → Fast Render silently realtime render par fail-back ho jata hai. 720p par wahi codec supported:true (Q6) — bug sirf ≥1080p par bite karta hai.
- **Red herring (measure karke reject kiya):** bench1 me `new VideoFrame(canvas)` 37.74ms/frame dikha — ye pehle Electron run ka warm-up artifact tha; bench2/bench3 me 0.01-0.03ms. Caption shadow cache bhi negligible nikla (0.16→0.02ms/frame) — fix nahi kiya. Sirf measure kiya hua bottleneck fix karo, guess par nahi.
- **Fix (2026-11-27, Team + Admin, patch `apex-agents/render-speed/patch-render.js`):** (1) Fast Render canvas `willReadFrequently:true`. (2) `fastRenderCodec(h)`: 720p→`avc1.42001f`, 1080p→`avc1.640028`, 1440p→`avc1.640032`. (3) HW probe: isConfigSupported `prefer-hardware` — mile to wahi, na mile to explicit `prefer-software` + saaf toast (kabhi silently slow nahi). Note: is Chromium me sirf `prefer-hardware`/`prefer-software` valid enum values hain — `'allow'` aur `'require-hardware'` THROW karte hain. (4) Completion toast/rdName me `encoder: GPU|software`. (5) `render-mux` re-encode fallback: NVENC/QSV/AMF test-init probe (`ffmpegHwEncoderUsable` — `ffmpeg -encoders` list karna kaafi NAHI, bina GPU ke bhi nvenc/qsv list hote hain; 1-frame test-init chahiye), GPU fail ho to libx264 retry. Stream-copy path unchanged.
- **Permanent test:** `apex-agents/render-speed/test.js` (59 checks: markers dono builds + G10 md5 + syntax + codec unit test + ffmpeg probe + live Electron combined loop fps>30) + harness markers RND-M1..M6. Harness v2: 227 PASS, 0 FAIL, 1 SKIP. CHECKLIST M15.
- **Lesson (hamesha yaad rakho):** (1) `hardwareAcceleration:'prefer-hardware'` sirf Electron compositing ko affect karta hai — VideoEncoder ko nahi; GPU speed ke liye encoder config + canvas path dono dekhne padte hain. (2) Codec string ka AVC level resolution se match karna chahiye — galat level silently fallback kar deta hai. (3) Ek benchmark run par bharosa mat karo — pehla run warm-up artifact de sakta hai; repeat karo. (4) VM me GPU NAHI hai — GPU-path ki verification code + args + software-fallback test tak hai; asli speed proof user ke PC par Fast Render toast seconds hai.

## 2026-11-27 — 2nd project render nahi hota tha (project-switch leak, render side)
- **User ne kya dekha:** Project 1 export par daal kar Home → project 2 banaya → Make Video → Render click par project 2 render nahi hota tha (project 1 hota tha).
- **Root cause 1 (by design, samjhana zaroori):** Export queue **strictly serial** hai — `pumpExportQueue` tab tak return karta hai jab tak koi job `'rendering'` hai. Job 2 `'queued'` rehta hai jab tak job 1 khatam na ho (30-min video = 10–40 min) — sirf ek chhota "Queued" chip dikhta hai. User ko lagta hai render nahi ho raha. Ye bug nahi hai — par user ko batana zaroori hai (ab toast saaf batata hai: "starts automatically when the running export finishes"). Parallel renders safe fix NAHI hain: `S._rq` single global hai, do renders ek doosre ki timing kha jayenge.
- **Root cause 2 (asli bug — wedge):** `startRender` me koi top-level fail-safe nahi tha. `new MediaRecorder(...)` throw kare, ya rAF loop ke andar `drawRenderFrame` throw kare (loop marr jata hai, `rec.stop()` kabhi call nahi hota), to `onDone` kabhi call nahi hota — job hamesha `'rendering'` rehta aur queue **hamesha ke liye wedge** ho jata tha, app restart tak project 2 kabhi render nahi hota. `preloadRenderImages`/`preloadExtraMedia` kabhi reject nahi karte (saare paths resolve) — wahan wedge nahi tha.
- **Fix (2026-11-27, Team + Admin, patch `apex-agents/project-switch/patch.js`):** (1) `startRender` me `_srFail` — job `'failed'` + flags clear + `onDone` EXACTLY ONCE (`_srDone` guard onstop + draw-loop catch dono me). (2) `pumpExportQueue` me `.catch` safety net — reject hone par job fail + agla pump (status check se double onDone nahi). (3) `exportJobDone` sirf usi job ke flags clear kare. (4) `edUndo`/`edRedo` gate sirf us project par jiska `projectId` match kare. (5) `exUpdateMeta` duration `S.windows` se. (6) Queued-behind toast explicit.
- **Permanent test:** `apex-agents/project-switch/test.js` T10a–T10f, T11, T12 + harness markers PSL-M5..M9. Harness v2: 270 PASS, 0 FAIL, 10 SKIP. CHECKLIST M16.
- **Lesson (hamesha yaad rakho):** Koi bhi async render/export flow bina fail-safe ke mat likho — `onDone` EXACTLY ONCE hona chahiye, warna queue hamesha ke liye atak jata hai aur user ko lagta hai app kaam nahi kar raha. Aur serial queue ko "bug" mat kaho — user ko batayo ki pehla khatam hote hi doosra apne aap start hoga.
- **Known gap (fix nahi kiya):** Render chalte waqt editor `S._rq` (render snapshot) se timing padhta hai — `rqWindows()` ko projectId se key karna render ko TOD dega (draw loop global `S._rq` par depend karta hai), isliye editor display render ke dauraan render wale project ka dikhega. Data sahi hai, display ka limitation hai — user ko batana, chupana nahi.

## 2026-11-28 — Transition pick sirf ek scene par lagta tha (Apply All nahi tha)
- **User order:** "jab koi ek transition select kare to Apply All par set hona chahiye ek saath" / "transition wala agent konsa hai, usko bolo...".
- **Root cause:** Transitions panel ka default scope `'scene'` tha (`fixProj` + project literal dono me). Card pick `setSceneTrans` se sirf `sceneTrans[ED.idx]` set karta tha — "All Scenes" pehle tap karna padta tha, user ko pata hi nahi tha. Doosra, latent jhooth: `spApplyFade` / `spFadeSlow` / `spFadeVSlow` ke "applied to all cuts" toast ke bawjood `sceneTrans` clear hi nahi karte the — per-scene overrides chup-chap bach jate the.
- **Fix (2026-11-28, Team + Admin, patch `apex-agents/transition-apply-all/patch.py`):** (1) Default scope `'all'` (literal + `fixProj` migration — saved `'scene'` load par `'all'` ho jata hai, `sceneTrans` entries migrate me NOT erased). (2) Card pick + old Cut/Fade/Slide/Zoom pick apply-all karte hain (`p.transFx` set + `sceneTrans={}` clear) + toast "applied to all N scenes". (3) Per-scene override KEPT as one-shot: "This Scene Only" tap karke pick karo to sirf us scene par lage, scope uske baad apne aap `'all'` par wapas. (4) Slow Fade buttons ab sach me `sceneTrans` clear karte hain. (5) Panel note badla: "Pick a transition - it applies to ALL scenes at once". (6) Studio Pro dropdown me `transScope='all'` add. Fast Render + CapCut draft me kuch nahi badla — dono `effectiveTransFx` → `sceneTransOf` se padhte hain, value apne aap propagate hoti hai; CapCut mapping untouched (G10-safe).
- **Permanent test:** `apex-agents/transition-apply-all/test.js` (100 checks: real handler bodies vm me chalakar — apply-all, one-shot override, next-pick revert, fade buttons, new-scene fallback, Fast Render + CapCut value propagation, G10 md5 vs freeze r30, Admin==Team) + harness markers TRANS-M1..M6. Harness v2: 294 PASS, 0 FAIL, 10 SKIP.
- **Lesson (hamesha yaad rakho):** (1) Jo toast "applied to all" kahe, wo code me sach me saare overrides clear kare — toast ko code se verify karo, bharosa mat karo. (2) Kisi panel ka default scope wahi ho jo user 90% baar chahta hai — extra toggle tap karwana default nahi hona chahiye. (3) `fixProj` migration point hai: saved projects ka default wahi badalta hai — scope jaisi mode-values migrate karte waqt CONTENT (`sceneTrans` entries) kabhi mat chhedo.
- **Known gap (fix nahi kiya):** `transRandom` ON ho to har cut par random transition aati hai — apply-all us mode me kaam nahi karta (by design, random ka matlab hi alag-alag hai). Effects (`fxScope`) ka default abhi bhi `'scene'` hai — user ne sirf transition ke liye bola tha, effects ko haath nahi lagaya.

## 2026-11-28 — T1 caption lane forced a black strip on presets with no background
- **User report:** "caption ke multiple format/style diye hain, color wale aur text wale — jo style select karo, wahi lagna chahiye. Aap sab me black patti background me de dete ho bina kisi matlab ke. 15 style hain, sabka alag style hai — jo select karte ho, wahi aana chahiye na."
- **Root cause:** T1 lane ki bg mapping (`updateT1CapColors` + `buildMultiTrack` `_t1Bg`) ek ternary thi jiska final fallback `'#3a3a3a'` tha: box→#1f1f1f, bar→#111111, pill→#141432, bubble→#f5f5f5, glow→#1a1a1a, else→#3a3a3a. `bg==='none'` (8 presets: APEX Viral, MrBeast Viral, Timeless Classic, Poppins Yellow, Clean Outline Minimal, Classic Minimal, Montserrat White, Big Soft Shadow) aur `bg==='outline'` (Gold Outline) us else me girte the — 9 presets ko dark-grey strip; 'glow' (Neon Glow) ko near-black #1a1a1a strip. Total 10 of 18 presets galat. 2026-11-26 wala T1 fix ("lane uses the ACTIVE preset's own style") sirf box/bar/pill/bubble/glow map karke reh gaya tha — fallback ko kisi ne check nahi kiya.
- **Kya sahi tha (chheda nahi):** Preview `setCaption` (none/glow/outline → transparent), Fast Render `drawRenderFrame` (bg rect sirf box/bar/pill/bubble par), CapCut `capcutCapBg` (none/glow/outline → null, verify background_style 0 enforce karta hai) — teeno pehle se preset honor karte the. Isliye fix sirf T1 lane ke 2 ternaries me hai.
- **Fix (2026-11-28, Team + Admin, patch `apex-agents/caption-preset/patch.py`):** dono ternaries me final fallback `'transparent'` (glow bhi) + `CAP-PRESET-BG` marker. `.mt-clip` CSS border (rgba(255,255,255,.25)) transparent clips ko visible rakhta hai — strip ki jagah border hi kaafi hai.
- **Permanent test:** `apex-agents/caption-preset/test.js` (143 checks: har preset × dono T1 mappings vm me chalakar, preview branches, Fast Render condition, capcutCapBg real function, G10 md5 vs freeze r30, Admin==Team) + harness markers CAP-M1..M4. Harness v2: 322 PASS, 0 FAIL, 10 SKIP.
- **Lesson (hamesha yaad rakho):** (1) Kisi bhi style-mapping ternary ka final fallback kabhi "dark default" mat rakho — fallback wahi ho jo "kuch nahi" ka matlab ho (transparent/null), warna har naya preset chup-chap galat style pakad lega. (2) Ek style 4 jagah render hoti hai (preview, Fast Render, CapCut, timeline lane) — fix karte waqt chaaron check karo, sirf wahi nahi jahan bug dikha. (3) Jo comment kahe "lane uses the ACTIVE preset's own style", use test se verify karo — comment bharosa nahi, proof hai.
- **Known gap (fix nahi kiya):** T1 lane clips ka text preset color use karta hai — 'bubble' preset ka dark text (#1A1A1A) sirf white bg par readable hai; agar koi future preset dark text + transparent bg le aaye to lane me padhna mushkil hoga (tab lane ko text ke liye alag contrast rule chahiye). Preview/Fast Render/CapCut me aisa koi issue nahi (wahan preset ka apna bg/text combo chalta hai).

## 2026-11-28 — R1 fix REGRESSED on the user's real-GPU PC (16-min video 40 min me 56%, 0.22x)
- **User report:** "5 Subtle Signs an Elderly Person May Be in Their Final Year of Life", 16-min video, Round 30, ffmpeg EXPORT 40 min me 56%. Pehle 30-min video 40 min me hota tha (0.75x). "Itne time to pehle wala ka nhi laga."
- **Root cause (diagnosis `render-speed/SLOWER-DIAGNOSIS-20261127.md`, code diff se prove kiya):** R1 unconditional `willReadFrequently:true` CPU canvas. VM bench SwiftShader (no GPU) par chala tha — wahan GPU-backed canvas IS software + readback, isliye CPU canvas jeeta (10.5 → 61 fps). Real-GPU Windows PC par GPU canvas drawImage/filter/Ken Burns hardware par karta hai; CPU canvas ne sab kuch software me kar diya (~6.7 fps, ~149ms/frame). 56% Fast Render frame loop ka tha (28,800 frames), ffmpeg mux nahi (mux loop ke BAAD aata hai — R3 ruled out). Second layer: R2 ne 1080p par fast loop khola (pehle `avc1.42001f` invalid → silent realtime fallback 0.75x) — R1 ka slow loop tab expose hua. Base-cache canvas bhi GPU-backed tha — CPU canvas me har frame GPU→CPU readback.
- **Fix (2026-11-28, Team + Admin, patch `apex-agents/render-speed/patch-render-fix2.js`):** (1) ADAPTIVE canvas: raster mode probed encoder `_encHw` se — GPU ho to GPU canvas, software ho to CPU canvas (`willReadFrequently`). (2) Base-cache + keyed canvases same mode (`rc._cpuCanvas`). (3) FPS GATE `fastRenderShouldBail`: real end-to-end fps measure karo — early probe frames 16–90 (fps < project fps × 1.05 → bail), rolling check har 300 frames (baaki fast time > full realtime × 1.05 → bail); bail `FAST-TOO-SLOW` → catch cleanup → `startRender` fallback, toast "Fast Render is slower than normal render on this PC (X fps)" — koi 'fail' wording nahi. R2/R3 untouched.
- **Permanent test:** `apex-agents/render-speed/test.js` (markers + `fastRenderShouldBail` unit tests + G10 md5 + live bench4 healthy path fps>30 gate NOT bailed + live bench5 slow path gate bailed at f=90) + harness markers RND-M7..M10. CHECKLIST M19.
- **Lesson (hamesha yaad rakho):** (1) VM bench (SwiftShader, no GPU) ulta regime measure karta hai — GPU-path ka fix VM fps se kabhi justify mat karo; fix aisa banao jo DONO regimes me safe ho (probe + fps gate), aur VM numbers ko user ke PC ki speed mat samjho. (2) Koi bhi render-path change jo ek regime me fast ho, doosre me slow ho sakta hai — hamesha ek runtime guard (fps gate) saath me lagao jo galat regime me realtime par wapas le jaye. (3) Cache canvases ka raster mode main canvas jaisa hona chahiye — mixed mode har frame readback hai.
- **Known gap (fix nahi kiya):** GPU path VM par verify nahi ho sakta (no GPU) — GPU canvas + zero-copy VideoFrame sirf code-inspection se verify hai; asli proof user ke PC par toast seconds + `encoder: GPU|software` label hai. User ke 4 jawab (toast label, resolution, minimised, Ken Burns) abhi bhi pending hain — verification ke liye useful hain, fix ke liye zaroori nahi (fix toast-independent hai).

## 2026-11-28 — Timecode Mastery v2 + caption accuracy lock (comma-split captions ko kaat deta)
- **User order:** Timecode Mastery v2 (SUPERSEDES v1): MIN 3s / 5s par pehle full stop par roko / MAX 7s (pehle 10s) / single sentence >7s → comma par split (dono taraf complete clauses, har hissa ≥3s); ek image kabhi 11s nahi. Proof case: anarcho-tyranny window #0-00 (11.0s) → 2 windows (~5s + ~6s). Saath me UNIVERSAL sentence-wise image prompt rule (koi fixed character nahi, har prompt usi line ka jo us timecode me boli ja rahi hai — context, prompt agent ka area) aur CAPTION ACCURACY LOCK (mera area).
- **Kya risk tha (mera area):** Window split karne se captions bhi split ho jati agar captions windows se banti hoti — caption chunk window boundary par toot jata, word timing badal jata, preview/T1/Fast Render/CapCut chaaro jagah caption drift hota.
- **Kyun safe hai (source se verify kiya, r34 Admin index.html:4421):** `buildCapChunks()` sirf real Groq word timestamps (`S.allWords`, sorted) se banta hai — 4-word groups, chunk start = pehle word ka start, end = aakhri word ka end. Windows ka isme koi input nahi — comma-split/merge sirf windows (images) badalta hai, captions bilkul nahi. Isliye split ke baad capChunks EXACTLY identical rehne chahiye — 0 diff.
- **Caveat (mat bhoolna):** `S.allWords` khaali hon to `buildCapChunks` ka synth fallback window text/times se synthetic words banata hai — wo split se BADLEGA. 0-diff check sirf real Groq words wale project par valid hai.
- **CapCut side (source se verify kiya):** `placeImageFile` (index.html:3651) tc-string rank-0 match + `-2`/`-3` suffix se Nth same-second window chunta hai — split se bane same-second windows ki images sahi scene par land karengi. `capcutVerifySceneTiming` (main.js:2632, `createCapCutDraft` se 2828 par call) saare scenes verify karta hai — split se bani extra scene preflight se chhup nahi sakti.
- **Guide only — code chheda NAHI (G10):** `buildWindows` (abhi bhi MAXW=10 v1 code, r34 me verify kiya — v2 code change Mr Audio Agent / tool-side ka pending kaam hai, mera nahi), `placeImageFile`, `extendLastWindowToAudio`, `buildCapChunks`, `createCapCutDraft` — kisi ka md5 nahi badla.
- **Permanent test:** CHECKLIST M20 (capChunks 0 diff after split) + M21 (CapCut pairing + preflight with split windows).
- **Lesson (hamesha yaad rakho):** Jab bhi windows badlo, captions ka source poochho — agar captions words se banti hain to wo window-change se immune hain; agar windows se banti hoti to har split ek caption bug hota. "Window badla" ≠ "caption badla" — par ye sirf isliye true hai kyunki `buildCapChunks` ka input `S.allWords` hai, ye assume mat karo, source me check karo.

- **2026-11-28 — Transition AUTO-APPLY (user order).** Image + audio set karte hi transition
  apne aap lagna chahiye — click ka wait mat karo. Kabhi mat karo: image/audio set karne par
  transition ko reset karna; default transition ko sirf card click ke baad active manna.
  Permanent test: CHECKLIST M22.
- **2026-11-28 — KNOWN OPEN (investigation INVESTIGATION-20261128.md, fix next round) — ✅ CLOSED 2026-11-28 (Round 36, v1.0.7).**
  (1) Details panel → Animation tab (`data-detanim`, wireDetails) `p.transFx` seedha likhta
  hai — `sceneTrans` kabhi clear nahi karta, scope ko haath nahi lagata — patch se chhoot gaya
  tha; one click par Apply All wahan fail hota hai. (2) RANDOM ON (Studio Pro Build camera
  "Dynamic Auto Mix" default se ON ho jata hai) preview me har scene par alag transition
  dikhata hai — user ko lagta hai Apply All fail hua, jabki export sahi hai. (3) "Dynamic Auto"
  card ka toast "applied to all N scenes" kehta hai jabki har scene par alag transition lagta
  hai — toast galat hai. Fix: (1) ko `setSceneTrans` se route karo; (2)/(3) ka faisla user se
  (toast warn / RANDOM auto-OFF on pick / camera-dynamic se transRandom alag karo).
  **CLOSED — fix applied Round 36 (`apex-agents/transition-apply-all/patch-r36.py`, both builds, test 140 PASS, 0 FAIL):** (1) detanim handler ab `setSceneTrans` se route hota hai (T14g: direct `p.transFx=b.getAttribute('data-detanim')` count = 0); (2) RANDOM ON par toast me warning aati hai ki preview per-scene vary karega (T15); (3) Dynamic Auto toast ab "per-scene" kehta hai, "applied to all" nahi (T16). See CHECKLIST M17 additions.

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

- **2026-11-28 — Export circle "Done 100%" par atak jata tha (user report Report B).**
- **User report:** "Render complete hone par circle wala progress indicator apne aap
  HATNA chahiye — abhi nahi hat ta."
- **Root cause (source se verify kiya, Admin `index.html:5889` `updateExportQueueUI()`):**
  comment `:5893` khud kehta tha "never auto-hides while queue has jobs" — `:5895`
  `circle.classList.toggle('hidden', !jobs.length)` sirf jobs khatm hone par hide
  karta tha, aur jobs `S.renderJobs` se sirf user click par nikalti thi
  (`✕ Dismiss` `:5942–5943`, `✕ Cancel` `:5941`). `exportJobDone()` `:5880` job
  remove nahi karta tha. Isliye circle "Done 100%" par forever baitha rehta tha.
  Design constraint: circle hi Exports panel ka eklauta entry point tha
  (`S._eqPanelOpen` toggle `:5934`; close button sirf `false` karta hai `:5937`;
  koi header button panel nahi kholta tha) aur Save/Download panel row me hai —
  seedha auto-hide karne se user ka Save/Download ka rasta band ho jata.
- **Fix (2026-11-28, Team + Admin, patch `apex-agents/export-circle/patch.py`):**
  (1) Pehle header `⬇ Exports` button (`hdrExports`, "Make Video" ke baad) —
  wahi `S._eqPanelOpen` toggle jo circle click karta hai. (2) Phir circle auto-hide:
  saare jobs finished (done/failed) hone ke **5 second** baad (`EXPORT_CIRCLE_HIDE_MS=5000`,
  timer ek baar arm hota hai) — **sirf circle hide hota hai, job `S.renderJobs` me
  rehta hai**; naya render timer clear karke circle wapas lata hai; running job
  par kabhi hide nahi. (3) `positionExportPanel()` fallback: circle hidden ho to
  panel header button ke neeche khule, warna (0,0) rect use top-left phenk deta.
- **Permanent test:** `apex-agents/export-circle/test.js` — 82 PASS, 0 FAIL (dono
  builds): header button toggle + circle 4999ms visible / 5000ms hidden + job
  `S.renderJobs` me barkaraar + naya render par circle wapas + done+queued par
  no-hide + failed par same 5s rule + dismiss par timer clear + panel anchor
  fallback (header button ke neeche 500px/50px, circle ke neeche 712px/170px) +
  G10 md5 (CapCut/timing untouched) + inline-script syntax. CHECKLIST M24.
- **Lesson (hamesha yaad rakho):** Koi UI element hatane se pehle poochho — "is tak
  pahunchne ka doosra rasta hai?" Agar element hi entry point hai, to pehle doosra
  rasta banao, phir hatayo. Aur auto-hide/dismiss me hamesha alag rakho: **visual
  hide ≠ data delete** — job delete karne se Save/Download row bhi mar jati.

- **2026-11-28 — `\u` escape HTML me kaam nahi karta (button text bug, fix se pehle pakda gaya).**
- **Kya hua:** Pehle patch run me header button `\\u2014` / `\\u2b07` Python escapes
  se bana tha — Python ne unhe literal `\u2014` / `\u2b07` text me badal diya, aur
  HTML markup me `\u` escape ka koi matlab nahi hota — button par literally
  "\u2b07 Exports" dikhta. Static marker test bhi isse pakad nahi paya (sirf
  `id="hdrExports"` check karta tha).
- **Fix:** `apex-agents/export-circle/fix-escapes.py` — sirf button line me literal
  sequences ko real UTF-8 chars (`—`, `⬇`) se badla (file me `\u2014` JS strings
  me 144 baar valid escape ke roop me bhi hai — unhe chheda NAHI, sirf button line).
  Test me regression check add kiya: button line me real `⬇ Exports</button>` +
  `Exports — finished` hona chahiye, `\u` bilkul nahi.
- **Lesson (hamesha yaad rakho):** HTML markup me kabhi `\uXXXX` mat likho — seedha
  real UTF-8 character likho (jaise baaki buttons me `🎬` / `⬇` pehle se hain).
  `\u` escape sirf JS string ke andar valid hai. Aur marker test me sirf id mat
  check karo — button ka dikhne wala text bhi assert karo.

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

### 2026-11-28 — Cancel This Project: an unguarded 5-step chain + a Cancel that changed nothing
- **Kya hua:** User: "Cancel this project kar dete hai phir bhi close nahi hota hai — close hokar vo recent project me chala jana chahiye." The editor stayed open (or the Make Video page stayed on screen) after Cancel, and there was no Recent Projects list at all — only "Back Project".
- **Root cause (verified in code + headless vm repro, NOT assumed):**
  (R1) The handler (Admin index.html:4602) was a 5-step chain with ZERO guards: unguarded `EDHIST.undo.length=0` (while `edHistUI` at :4669 already guards `typeof EDHIST==='undefined'` — the handler did not); unguarded `closeEditor()` whose `stopPreview()` first line did unguarded `$('tpPlay').textContent`, and whose last line `renderProjectLists()` did unguarded `$('projList').innerHTML` plus `S.images.filter(i=>i.status)` with no null guard (the codebase guards `im&&im.status` in other places). Reproduced on freeze code: EDHIST undefined → `Cannot read properties of undefined (reading 'undo')`; tpPlay missing → `Cannot set properties of null (setting 'textContent')`; projList missing → `Cannot set properties of null (setting 'innerHTML')` (editor hid, but Home never showed); null image entry → `Cannot read properties of null (reading 'status')`. In a healthy static DOM every element exists, so the user's PC trigger is a transient state — but the chain had no defence against ANY of them.
  (R2) Cancel changed no state at all: `S.project` / `S.images` / `S.windows` stayed live, nothing was recorded — reopening Make Video showed the same project, so it never felt closed. Reproduced: healthy-path Cancel left `proj=p1, imgs=1, wins=1`, `recent=[]`.
- **Fix:** `cancelCurrentProject()` (Admin :4665, Team :4636) — record in `S.recentProjects` FIRST, then `resetWorkingState()` (render-safe), guarded EDHIST clear, `S.project=null`, then `closeEditor()` + `showPageForSection('secHome')` each guarded with a last-resort direct hide/show fallback, then `renderRecentProjects()` + toast. `closeEditor()` itself hardened (every step try/catch) — which also fixes `goHomeKeepRender` / `edClose` / `spGoBulk`, they share it. `stopPreview()` guards `tpPlay`; `renderProjectLists()` guards `projList` + null-safe images; `toast()` guards a missing element. Recent Projects card on Home (Admin :533, Team :507, before `home-bottom`): cancelled + completed, one entry per project, click → real `openProject(id)`; completed via `exportJobDone` hook on `job.status==='done'` + derivation from `renderURL`. Cancel never deletes (`S.projects.splice` = 0 in the whole file).
- **Test:** `apex-agents/cancel-recent/test.js` 106/106 live (both builds) — B1 healthy cancel, B2 decline, B3 EDHIST-undefined, B4 tpPlay-missing, B5 projList-missing, B6 null-image, B7 mid-render (render untouched), B8 mid-preview, B9 no-project, B10/B12/B16 recent listing + Home refresh, B11 click-opens, B14 dedupe, B15 backProject; G10 md5s = freeze baselines; harness `--both` 364 PASS GO. Before-proof on the Round 37 freeze: 46 PASS / 60 FAIL (`cancel-recent/before-proof-freeze.txt`).
- **Lesson (hamesha yaad rakho):** A close/navigation handler must NEVER be a bare sequence of unguarded calls — one throw anywhere strands the user on the old screen with no toast and no clue. Every step gets its own try/catch, and the hide-editor / show-Home steps get a last-resort direct DOM fallback. And "Cancel" must change STATE (record + clear working state), not just navigate — navigation-only cancel looks exactly like "close nahi hota" when the same project is still sitting in the editor. RULE: any future close/exit handler must pass the same fault-injection cancels (missing element, undefined helper, null list entry) in `cancel-recent/test.js`.

## M27 — Transition pick silently overridden by a default RANDOM (user report 2026-11-28, Round 38)
- **Report (user, Hinglish):** "transition ek sath sb par set nhi ho rha hai — starting se end images tk sb me ek sath transition add hona chahiye jb bhi koi transition select kre."
- **Verified root causes (coordinator, all 6 pick paths audited in source):**
  (R1) `transRandom` was ON by default in the Studio Pro flow and beat every pick in PREVIEW. `spCam` (Camera Motion) select's FIRST option is `'dynamic'` ("✨ Dynamic Auto Mix"), so it is the default; `spBuildStudio` + `spBuildBrandVideo` set `p.transRandom=(cam==='dynamic')` → TRUE on every default Studio Pro build. Preview `showScene` calls `effectiveTransFx(p, ED.idx, false)` (non-deterministic) → `if(p.transRandom&&!deterministic) return pool[random]` — preview shows a RANDOM transition per scene even after the user picks one. The pick DID land (`p.transFx` + cleared `sceneTrans` + deterministic/export path correct) — but what the user SEES is different transitions per scene. Exactly his complaint. The R36 toast even admitted it ("RANDOM is ON: preview varies per scene, export uses this pick") — the toast was telling the truth, the preview was the lie. Rounds 32 + 36 "fixed" Apply All in the state (transFx/sceneTrans/scope) but never in what the user sees.
  (R2) `dynamic` transFx is varied BY DESIGN (`effectiveTransFx` returns `pool[idx%10]`) — picking "Dynamic Auto" shows a different transition per scene on purpose; it is not an apply-all failure.
  (R3) Export paths were already correct: Fast Render + CapCut draft use `effectiveTransFx(p,idx,true)` (deterministic, random ignored).
- **Fix:** an explicit transition pick now turns `transRandom` OFF in all 6 pick handlers (Details `data-detanim`, `[data-trans]`, `[data-tfx]`, 3 Slow Fade buttons) — `var _wasRandom=p.transRandom;p.transRandom=false;` + toast suffix "— RANDOM turned off". The `#spTransRandom` toggle is untouched (deliberate variety stays available); `spBuildStudio`/`spBuildBrandVideo` untouched (cam='dynamic' still sets random at build — the labelled feature; the first editor pick overrides it).
- **Test:** `apex-agents/transition-apply-all/test.js` 152/152 (was 140/140) — T18a–d prove slowfade/zoomin/zoomout/dissolve apply to ALL 5 scenes in preview AND export with RANDOM ON before the pick; T14f/T15c/T16a/b/d/e updated to the new behaviour. T18f documents the open gap: NO `fadeout` transition id exists in the tool (user's most-used "Fade Out" — do NOT invent one; ask him).
- **Lesson (hamesha yaad rakho):** a fix that changes STATE but not what the user SEES is not a fix — verify the pick in PREVIEW (non-deterministic path), not just in the deterministic/export path. And an invisible default (first-option `'dynamic'`) that silently overrides an explicit user pick is a bug, not a feature: an explicit pick must always win over a default. Any future "random/variety" default must (a) be visible, (b) lose to an explicit pick, (c) never make the toast contradict the screen. RULE: every transition-pick test must assert `effectiveTransFx(p,i,false)` (preview) for ALL scenes, not only the deterministic path.

## M29 — CapCut draft must carry the audio the export already has (2026-11-28, Round 38-fix)
- **Kya hua:** brand-video base audio survived in the MP4 (1 audio stream, 6.0s, mean −23.9 dB) but the CapCut draft was SILENT — `createCapCutDraft` hard-coded scene video materials `has_audio: false` and segment `volume: 0` ("muted like every scene clip"). The user opened his brand video in CapCut and heard nothing. Worse, the draft could not even be CREATED for a motion-only project: no still photo → no `draft_cover.jpg` ever written, yet `content.cover` unconditionally claimed `'draft_cover.jpg'` and `capcutVerifyDraftLinks` failed the WHOLE draft — so the audio bug was invisible behind a cover bug.
- **Root cause (verified in source + vm repro, NOT assumed):** the scene-material block muted every clip by design (the still-image path needs it — a still has no audio), and nobody distinguished a motion-video scene in a brand-video project from a still. The cover claim was unconditional while the cover file was conditional (only written when a still photo exists).
- **Fix:** `createCapCutDraft` scene block only — `_baseAud = _isMv && args.brandVideo`, `has_audio: _baseAud`, segment volume `_baseVol` (clamped 0–1, 0 when the v1 track is muted); no extra audio-track segment (audio rides the video clip). Cover: best-effort 1-frame grab from the first motion video, `cover: _coverOk ? 'draft_cover.jpg' : ''`.
- **Lesson (hamesha yaad rakho):** an export format that loses a track the MP4 already has is a bug in THAT format's writer, not a missing feature — every export path (MP4, CapCut draft, any future one) must be checked track-by-track against the same source: video + base audio + voiceover + music + layer audio. And never claim a file in a manifest/draft that the writer did not actually write — a claimed-but-missing file fails the WHOLE draft, not just the cover. RULE: any new draft/export writer must pass a before/after test that quotes the draft JSON fields (`has_audio`, `volume`, `cover`) for (a) brand motion video, (b) muted brand video, (c) non-brand motion video, (d) narration stills project — the four cases in `capcut-base-audio-test.js`.

## M30 — Never invent a CapCut effect id (2026-11-28, Round 38-fix)
- **Kya hua:** the user ordered "FADE OUT LAGA DO AAP OPTION" — Fade Out was in his most-used list but no `fadeout` id existed in the tool. The CapCut draft schema has no verified outro-animation id for it (`fadeout` is in neither `CAPCUT_INTRO_ANIMS` nor `CAPCUT_TRANSITIONS`).
- **Fix:** `fadeout` added to TRANS_FX + preview + Fast Render as a real exit fade (scene fades out at its END); in the CapCut draft it is reported per scene in `timeline.txt` via `effectsReport.unmapped` — "apply a Fade Out outro by hand in CapCut (clip Animation > Outro)" — and NOT mapped to any CapCut id.
- **Lesson (hamesha yaad rakho):** when the target format has no equivalent for a feature, the honest answer is a per-scene note in timeline.txt, never a guessed id — a fake id either silently does nothing (user thinks it worked) or breaks the draft. RULE: any CapCut mapping for a new transition/effect must be verified against the draft schema constants first (`grep` the id in `CAPCUT_INTRO_ANIMS` / `CAPCUT_TRANSITIONS`); if it is in neither, it goes to `transUnmapped` with a hand-apply instruction, and a test asserts that.
