# Mr Apex Studio Pro Agent — NEVER-AGAIN.md

Past bugs jo permanent test ban gaye. Har entry: kab aayi, user ne kya dekha, root cause, fix, test.
Naya bug mile to entry yahan likho — aur uska test har build me chalao.

## 2026-11-28 — Timecode Mastery v2 + Caption accuracy lock (user order — MERA area: captions-from-audio)
- **User ne kya bola (2026-11-28):** (a) Timecode Mastery v2 (SUPERSEDES v1): MIN 3s / close at the
  first full stop once ≥5s / MAX 7s / single sentence >7s → split at a COMMA into complete clauses
  (each ≥3s); one image must never run 11s. Proof case: anarcho-tyranny script window #0-00 (11.0s,
  "A repeat offender shatters a storefront at noon and walks free before dinner, while an honest
  builder who misfiles one municipal permit faces ruthless state seizure.") → 2 windows (~5s + ~6s).
  (b) Sentence-wise image prompt rule (UNIVERSAL LOCK, all styles — CONTEXT ONLY): character or
  anything — everything sentence-wise; NO fixed character in ANY image prompt; every prompt must
  match exactly the line spoken in that timecode, 100% accuracy, without any mistake. (c) Caption
  accuracy lock: comma-split/merge changes WINDOWS (images) only; captions always come from real
  Groq word timestamps (`S.allWords` → `buildCapChunks`, 4-word groups); caption chunk start/end
  must be EXACTLY identical before/after a split (0 diff). Verified in Admin index.html source.
- **Root cause (kyun lock chahiye):** Window split image timing badalta hai; agar captions bhi
  window boundaries se bante to split ke baad har caption ka start/end shift ho jata — caption
  drift. Isiliye captions ka source sirf word timestamps hona chahiye, window boundaries kabhi nahi.
- **Fix (guide only — source chheda NAHI):** Admin index.html source me verify kiya (2026-11-28):
  `buildCapChunks` (line 4421) chunks sirf `S.allWords` se banata hai — start sort + 4-word groups,
  chunk start = pehle word ka start, end = aakhri word ka end; window boundaries kahin use nahi
  hoti (window-derived synthetic words sirf tab jab `S.allWords` khaali ho). `collectOne` (line 4793)
  Groq words ko `start+off` / `end+off` se jodta hai. `spGenerateCaptionsFromAudio` (line 4843) →
  `spTranscribeAudioFile` → `SP.capWords=res.words` → `spApplyGeneratedCaptions` →
  `S.allWords=(SP.capWords||[]).slice()` → `buildCapChunks()`. Captions-from-audio path me
  `S.allWords` hamesha real Groq words hota hai, to synthetic fallback kabhi nahi chalta — window
  split caption timing ko chhoo hi nahi sakta. Window TEXT (`applyScriptTextToWindows` se) badal
  sakta hai; caption CHUNKS nahi badalte.
- **Permanent test:** `~/workspace/apex-agents/mr-apex-studio-pro/caption-lock-test.js` — real
  `buildCapChunks` Admin source se extract karke vm me chalata hai; proof-case sentence (28 words,
  11.0s) par 1 window vs comma-split 2 windows ke chunks ka 0-diff check. CHECKLIST M9.
  AGENT.md rules 8–9 + 2026-11-28 note. — **Rule (b) Mr Image Prompt Agent ka area hai; rule (a)
  ka buildWindows part Mr Audio Agent ka — yahan sirf context + apna caption lock likha hai (G11).**

## 2026-11-26 — FINAL FLOW: script-paste hatao, audio+images drop → editor auto-open, captions sirf audio se (user 23:29/23:31/23:32 PST)
- **User ne kya bola:** 23:29 — "Bina script paste kiye audio se caption banana hai — APEX STUDIO PRO me."
  23:31 — "Script wala tareeka hat do aap." 23:32 FINAL — "Jaise hi audio or image drag and drop kare,
  video editor wala segment open ho, phir caption par click kare aur waha se caption generate kare."
  + WARNING: sab detail me check karo, pehle ki saari problems solve karte hue, koi mistake na ho.
- **Root cause (kyun badla):** Script paste karna user ke liye extra step tha jo wo karta hi nahi tha —
  isiliye captions baar-baar "kaam nahi kar rahe" lagte the (upar wali 2 entries). Captions ka source
  audio hi hona chahiye — Groq transcribe (Step 1 wala) se.
- **Fix (FINAL FLOW, sirf Studio Pro + editor Captions tab, CapCut/timing code chheda nahi — G10):**
  (1) `spMaybeAutoOpen()`: audio + images dono maujood hote hi editor AUTOMATIC khul jata hai
  (debounce 1.5s, `_autoBuilt` once-flag; manual "Build Timeline & Open Studio" button fallback
  rehta hai; sirf audio ya sirf images → auto-open NAHI). (2) Editor Captions tab me prominent
  "🎙 Generate Captions from Audio" button (`spCapGenBtn`) → `spGenerateCaptionsFromAudio()`:
  guards (no audio → "Upload voiceover audio first"; no Groq key → "Add your Groq key in Settings"
  + Settings khulti hai; fail → "Captions failed" + Captions tab hint) → `spTranscribeAudioFile`
  (chunked 180s decode via `encodeWavChunk` + `groqTranscribeBlob`, fallback direct upload;
  wahi Step 1 call — whisper-large-v3-turbo, verbose_json, word timestamps, saved Groq key) →
  `spApplyGeneratedCaptions` (segments → `applyScriptTextToWindows`, `S.allWords` = words,
  `buildCapChunks()`; windows REBUILD NAHI hote). (3) Studio Pro se paste box POORA hata diya:
  `#spStudioScript` = 0, Generate button row → note-only div, heading "CAPTIONS — FROM YOUR AUDIO".
  Editor Captions tab ka paste flow (`loadCaptionSegs` / "Fill Captions from Script") + shared helper
  `applyScriptTextToWindows` + normal transcribe flow (Step 1) CHHEDE NAHI — wo intact hain.
  (4) Hints update: T1 note + overlay hint ab "Generate Captions from Audio" + "Captions tab"
  bolte hain, "in Studio Pro" paste reference NAHI.
- **Permanent test:** `~/workspace/apex-agents/studio-pro-caption/test.js` 36/36 PASS
  (A Generate 10: 5/5 windows, overlay, T1, chunks, allWords, toast/status; B auto-open 5: debounce +
  guards; C errors 4; D static 7: paste box 0, Generate button, tab intact; E hints 4; F editor paste
  intact 4; G CapCut untouched 2). Harness markers SP-M2/M9/M10 updated + SP-M11/M12/M13 naye.
  CHECKLIST M3/M4/M6/M8 updated. — **Upar wali 2026-11-26 entries ka "CAPTIONS (OPTIONAL)" heading
  aur script-box fix is entry se SUPERSEDED hai.**

## 2026-11-26 — Bina script ke captions CHHUP kar gayab ho gaye (koi hint nahi)
- **User ne kya dekha:** Round-24 exe, Transitions panel screenshot (Scene 32/61, 1:54/4:18).
  User: "APEX STUDIO PRO ME caption kaam nhi kr hai jb me video editing k liye lekar jata hu
  audio or image merge krke tb."
- **Root cause (headless reproduce kiya, 21 checks):** Script paste karne par captions KAAM KARTE
  hain (9/9 PASS: overlay, T1 lane, SRT, draft). Asli problem: user ne script paste HI nahi kiya —
  box "CAPTIONS (OPTIONAL)" chhota aur aasani se skip ho jata hai — aur bina script ke editor
  me kuch bhi nahi batata tha ki captions kyun nahi hain: T1 lane me 5 KHAALI clips dikhte the
  (`caps = capChunks.length ? capChunks : S.windows` fallback ne khaali state ko chhupa diya —
  "No captions" note kabhi aata hi nahi tha), preview overlay khaali, Fast Render/CapCut me
  captions khaali. Ekmatra warning Studio Pro status line ki parenthetical thi, jo editor khulte
  hi dikhti nahi.
- **Fix (sirf Studio Pro captions area, CapCut draft/timing code chheda nahi — G10):**
  (F1) T1 lane: windows fallback sirf tab jab windows me ASLI caption text ho (`_spHasCapText`);
  bina text ke T1 row me saaf note dikhta hai ("No captions — paste your timestamped script in
  Studio Pro (Captions box) or in the Captions tab to add captions"). (F2) Preview overlay:
  project me ZERO caption text ho to wahi hint dikhta hai — PREVIEW ONLY (Fast Render/CapCut
  `captionPhraseAt` padhte hain, overlay element kabhi nahi, to hint burn nahi hota); captions
  bharte hi hint gayab. (F3) Studio Pro box ka heading/note ab saaf bolta hai:
  "CAPTIONS (OPTIONAL — no captions without this)" + "the editor shows NO captions — audio +
  images alone have no caption text. You can also paste it later in the editor's Captions tab."
- **Permanent test:** Harness SP-M8/M9/M10 + SP-F3a–h; CHECKLIST M8. Repro `/tmp/spcap/test-repro.js`
  29/29 PASS (script → 9/9 captions; no-script → T1 note + overlay hint + Fast Render clean;
  editor paste → captions wapas, hint gayab; windows 5 → 5, no rebuild).
- **Note:** Normal transcribe flow ko chheda nahi — wo theek tha aur theek hai.

## 2026-11-26 — Studio Pro me captions kaam nahi kar rahe the (captions empty)
- **User ne kya dekha:** Round-22 Team exe, Big Cycle project: Cinema Sub-Box preset select kiya,
  par preview par caption dikha hi nahi; caption script box khaali tha. Screenshot 14:54 PST.
  User: "caption kaam nhi kr rha hai… ye sirf APEX STUDIO PRO me ho rha h, baki thik h."
- **Root cause:** `spBuildStudio()` windows `{start, end:0, text:''}` banata tha aur `S.allWords=[]`
  chhod deta tha. `buildCapChunks()` window text se words banata hai → zero words → zero chunks →
  `captionPhraseAt()` `''` → `setCaption()` khaali overlay. Captions kabhi ban hi nahi sakte the.
  (Normal transcribe flow theek tha — user ne confirm kiya.)
- **Fix:** Studio Pro section me "CAPTIONS (OPTIONAL)" box (`#spStudioScript`); Build par pasted
  timestamped script `parseTranscriptText` se parse hokar `applyScriptTextToWindows` se EXISTING
  windows me bhari jati hai. Bina script ke saaf hint dikhta hai
  ("No captions — paste your timestamped script above to add captions"). No transcribe (0 Groq).
- **Permanent test:** Harness SP-F2 — 5 images + 5-line script → 5/5 windows me caption text,
  overlay + T1 lane + capChunks; bina script → hint dikhe. CHECKLIST M6.

## 2026-11-26 — "Fill Captions from Script" dabane par 61 scenes 60 ho gaye
- **User ne kya dekha:** (Headless reproduce hua) Big Cycle project par Fill Captions dabane par
  windows 61 → 60 ho gaye; #0-24 wali do-sentence line 2 windows me split hui,
  #1-24/#1-34 fragments merge ho gaye — har promptIdx-aligned image ek scene shift ho gayi.
- **Root cause:** `loadCaptionSegs` windows ko `buildWindows(segs)` se REBUILD kar deta tha.
- **Fix:** `loadCaptionSegs` ab windows hon to `applyScriptTextToWindows` se text bharta hai —
  windows kabhi rebuild nahi hote; sirf tab rebuild jab project me windows hi na hon.
  Pehla version off-by-one tha (boundary seg jaise #0-30 galat window me gaya, last window khaali
  rahi, 60/61) — 61-window test ne pakda aur fix hua (boundary seg agle window ka hota hai).
- **Permanent test:** Harness SP-F2d–h — 61 windows, 61/61 filled, window 7 = poora #0-24 text,
  boundary seg #0-30 sahi window me. CHECKLIST M6.

## 2026-11-26 — Audio duration probe fail (last scene ka end galat ho sakta tha)
- **User ne kya dekha:** Studio Pro me audio duration metadata load na ho to total duration galat
  ho sakta tha — last scene ka end audio end ki jagah last start + 5s ban jata tha.
- **Root cause:** Audio duration `Audio` metadata probe par depend karta hai; probe fail ho to
  `dur` = 0 rehta hai.
- **Fix (by design fallback):** 3s probe timeout; duration mile to last window end = audio duration,
  na mile to last start + 5s. Ye fallback hai, bug nahi — par total hamesha audio duration hona
  chahiye jab metadata mile.
- **Permanent test:** Harness SP-M6 (`dur>wins[w].start` rule) + VID-F1 (total = 257.6s).
  CHECKLIST M5.
- **Note:** Round 24 ka WAPCut-style fix isi ko pakka karta hai — total hamesha audio duration.

## 2026-11-28 — Brand (outside) video ka audio gaayab ho jata tha (M10, Round 38 v1.0.9)
- **User ne kya dekha:** Studio Pro me outside video add karne par uski audio gaayab ho jati thi
  ("pehle jb add kr rha tha to audio gaayab ho rhi h") — preview me bhi nahi, export MP4 me bhi nahi.
- **Root cause (4 alag jagah, sab verify kiye gaye — freeze source):**
  1. Preview, base video: `#sceneVid` HTML me `muted` tha aur `showScene`/`playScene` use kabhi
     unmute nahi karte the — preview hamesha silent.
  2. Preview, layer video: `#extraOverlayVid` muted + `_extraCacheEl` ne `v.muted=true` banaya;
     `applyExtraMedia` kabhi volume/unmute nahi karta tha.
  3. Normal render (`startRender`): audio graph sirf `if(_au)` (voiceover ho to) banta tha — brand
     project me voiceover nahi hota, to `actx` banta hi nahi; voiceover hone par bhi base video
     audio kabhi `MediaElementSource` ke roop me add nahi hua.
  4. Fast Render: audio sirf `renderMixedAudioWav` (voiceover + music) se aata tha; dono na hon to
     `null` → `renderMux` video-only MP4 banata tha (silent).
  5. Related visual bug: `drawRenderFrame` scene video ko scene-relative `within` par seek karta
     tha — mid-cut split ke baad dusra half video ko 0 se restart kar deta (isiliye per-scene
     `videoOffset` + per-layer `srcOffset` add karna pada).
- **Fix (index.html only, main.js untouched):** base scenes sirf tab unmute hoti hain jab
  `videoOffset!=null` ho (motion-video scenes pehle jaise muted rehti hain); layer videos ka
  default volume 1 (naye layers audible, purane muted hi rehte hain); `renderMixedAudioWav` ab
  base scenes (per-scene slice: `start(timeline), videoOffset, duration`) + layer videos (gain =
  volume) bhi mix karta hai; normal render har video scene/layer ke liye unmuted `<video>` +
  `MediaElementSource` → gain → destination banata hai; split `videoOffset`/`srcOffset` stamp
  karta hai taaki cut ke baad video continue kare, restart na ho.
- **Permanent test:** `~/workspace/apex-agents/brand-video/test.js` — 100 PASS, 0 FAIL. BEFORE:
  freeze source me 4 causes maujood (B1–B8) + video-only mux me 0 audio streams. AFTER: 6s export
  (10s clip, middle [3,7] cut) — 1 audio stream, duration 6.0s, audible, FFT 0–1s = 440 Hz,
  4–5s = 660 Hz (no restart), layer 880 Hz mix + volume ratio ~0.50. CHECKLIST M10.
- **Note:** CapCut draft me base-audio track ABHI BHI NAHI hai — `createCapCutDraft` (main.js,
  G10 locked) hard-codes scene segments `volume: 0, has_audio: false`; locked change bina
  approval ke nahi kiya gaya. Is box ko tabhi check karna jab woh change approved + done ho.
