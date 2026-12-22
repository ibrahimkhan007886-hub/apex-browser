# Mr Image to Video Agent — CHECKLIST.md

Har build (round) se pehle ke checks. Ek bhi fail → NO-GO, link nahi milega.
User ke order (2026-11-26 15:57 PST) se bana: motion box Step 5 se nikaal kar Home page
par alag section; image upload ke baad Make Video icon.

**2026-11-28 note — Timecode Mastery v2 (SUPERSEDES v1):** MIN 3s / 5s par pehle full stop
par roko / MAX 7s / single sentence >7s → comma par split (complete clauses, har hissa ≥3s);
ek image kabhi 11s nahi. Proof: anarcho-tyranny #0-00 11.0s → 2 windows (~5s + ~6s).
Context only: (b) sentence-wise image prompt rule — koi fixed character kisi prompt me nahi,
har prompt usi line se 100% match; (c) caption accuracy lock — split/merge sirf windows
badle, captions Groq word timestamps se EXACTLY same (0 diff). Mera part: M8 — split ke baad
motion video sahi naye scene par tc-string se lage.

## M1 — Home card + section (dedupe)

- [ ] Home page par "🎬 Apex Image to Video" card ho (`data-go="secMotion"`, exactly once).
- [ ] Alag section `secMotion` maujood (exactly once), `secBulk` me motion ka koi
      reference nahi (`motionUpload` / `motionBox` / `motionReport` = 0).
- [ ] `PAGE_GROUPS` me `secMotion:['secMotion']`, `PAGE_TITLES` me
      `secMotion:'Apex Image to Video'`; step-tabs secMotion page par hidden.
- [ ] Home card click (`goTool('secMotion')`) sirf secMotion page khole — Home, Bulk,
      baaki sections band hon.
- [ ] Section nav buttons: `data-flow-prev="secBulk"`, `data-flow-next="secVideo"`.
- **Pass:** sab sahi. **Fail:** card/section missing, ya Step 5 me motion box ki copy ho.

## M2 — Motion upload box

- [ ] Box `secMotion` me ho: `#motionUpload` (.zip/.mp4/.webm/.mov/.m4v),
      `#motionStatus`, `#motionUndoBtn`, `#motionRedoBtn`, `#motionClearBtn`, `#motionReport`.
- [ ] `motionUpload` change listener wired ho; upload ke baad `input.value=''` reset ho.
- **Pass:** box poora + wired. **Fail:** koi element ya listener missing.

## M3 — Matching: scene-NN, phir timecode

- [ ] `scene-01.mp4` → scene 1, `kind='video'` bane, still image `stillUrl` me save ho.
- [ ] `0-08.mp4` (filename timecode) → sahi scene (window start 8s = scene 2).
- [ ] Matching order: scene-NN pehle, phir tc-string match, phir ±0.25s / containing / nearest ≤3s.
- **Pass:** teeno sahi scene par. **Fail:** video galat scene par lage.

## M4 — Unmatched + duplicates

- [ ] `9-99.mp4` (koi scene nahi) → `ok:false`, wajah ke saath, kahin place nahi.
- [ ] Report (`motionReportHTML`) me matched scenes + unmatched files ke naam hon.
- [ ] Ek scene par doosri motion file → REJECT ("already has a motion video"), overwrite nahi.
- **Pass:** teeno sahi. **Fail:** unmatched silently drop ho ya duplicate overwrite kare.

## M5 — Motion preview / timeline / Fast Render / CapCut me

- [ ] Motion wala scene preview me video dikhaye (kind='video', 🎬 badge grid me).
- [ ] Bina motion wale scenes still image dikhayen — preview, Fast Render, Video Editor.
- [ ] CapCut draft me motion scenes `assets/video/` me `type:'video'` hon, poori scene window
      tak, muted. Still scenes pehle jaisi hon.
- **Pass:** chaaro jagah sahi. **Fail:** motion scene kahin still dikhe ya draft me missing ho.

## M6 — Make Video button (upload ke baad)

- [ ] Button `#bulkGoMakeVideo` Step 5 me ho, shuru me hidden (`bulkGoMakeVideoRow` hidden).
- [ ] Bulk upload Done N/N (`done > 0 && remaining === 0`) hote hi button VISIBLE ho.
- [ ] Ek bhi image pending ho ya 0 images hon to button phir se HIDDEN ho.
- [ ] Click → `openEditor()` chale; PLUS user-ordered P13 auto-advance (2026-11-29): Bulk upload Done N/N hote hi editor apne aap ek baar khulta hai — sirf Bulk screen par, `S._bulkAutoOpened` guard se. Button khud click-only rehta hai.
- **Pass:** chaaro sahi + auto-advance ek baar, sirf Bulk visible par. **Fail:** button pehle se dikhe, Done par na dikhe, click par editor na khule, ya auto-advance baar-baar / galat screen par khule.

## M7 — Undo / Redo / Remove

- [ ] Motion upload `UPHIST` me ek history entry ho; Undo/Redo buttons motion box me hon.
- [ ] "✕ Remove motion videos" se saari motion videos haten aur still images wapas aayen.
- **Pass:** dono sahi. **Fail:** Undo/Redo ya Remove kaam na kare.

## M8 — Motion matching after comma-split windows (Timecode Mastery v2, 2026-11-28)

- [ ] Comma-split ke baad bane naye windows/scenes par `motionSceneFor` tc-string match
      sahi scene de — purana (pre-split) window number ya purani scene par motion na lage.
- [ ] Same-second duplicate windows (`-2` suffix, jaise `#0-00` aur `#0-00-2`) par motion
      video sahi suffixed scene par lage; `-2` wali file bina suffix wale scene par kabhi na lage.
      ⚠️ OPEN GAP 2026-11-28 (headless verify): `motionSceneFor` suffix parse NAHI karta
      (regex sirf M-SS) — `0-00-2.mp4` abhi pehle `#0-00` window par lagta hai. Fix (agle
      build, source change — is agent ki guide me nahi): matcher me `placeImageFile` jaisa
      `-N` parse + Nth same-second window. Workaround tab tak: `-2` motion file ko
      `scene-NN.mp4` naam se upload karo.
- [ ] Proof case: anarcho-tyranny #0-00 (11.0s) → 2 windows (~5s + ~6s); pehle hisse ki
      motion video window 1 par, doosre hisse ki window 2 par — dono alag scenes, koi overlap nahi.
- [ ] Split ke baad bhi duplicate reject chale: ek (naye) scene par pehle se motion ho to
      doosri file reject ho, overwrite nahi.
- **Pass:** split ke baad har motion video apne naye scene par. **Fail:** motion video
      galat / purane scene par lage, ya `-2` suffix ignore ho.

## M9 — BG remove (Round 40, user item No.17) — shared Make Video editor

- [ ] BG-remove control present in BOTH builds (Admin + Team, byte-identical regions):
      Adjust tab block (`spBgRemoveBtn`, marker R40-BGR6) next to Chroma Key, and per-layer
      buttons in the Media panel (`data-extra-bgremove` / `data-extra-bgrestore` /
      `data-extra-bgremove-video`, marker R40-BGR7).
- [ ] IMAGE BG remove works free + on-device: U2-Net-P model `assets/bg-remove/u2netp.onnx`
      (4,574,861 B, md5 `8e83ca70e441ab06c318d82300c84806`) run by onnxruntime-web 1.17.3
      WASM (`ort.min.js` 542,655 B md5 `e33e734fd36c710ae2f57f9145e38f5c`,
      `ort-wasm-simd.wasm` 10,551,547 B md5 `ab1a9d2fff72f6ab328cacb6c35b7b27`,
      single-threaded SIMD — no SharedArrayBuffer, works under file://). Total added
      bundle: **15,669,063 B (~14.9 MB)** per build. Everything BUNDLED — no runtime
      download, no paid API, works offline. `package.json` build.files lists
      `assets/bg-remove/**` (else electron-builder drops the model from the exe).
- [ ] Scene still image: "Remove background" replaces the scene image URL with the cutout
      PNG dataURL (preview, Fast Render and CapCut draft all read the same URL); original
      kept in `origUrl`, "Restore original background" puts it back (R40-BGR3).
- [ ] Layer image: "Remove BG" replaces the layer URL with the cutout, "Restore original"
      puts it back; locked layers refuse (R40-BGR4). Video layers never get segmentation.
- [ ] Headless verification (this VM): Node probe — synthetic person image 15.9% foreground,
      real Lenna photo 9.6% foreground, cutout PNGs produced with transparent background.
      Electron headless (real bundled files + verbatim app code, default webSecurity):
      person cutout 16.1% opaque, Lenna cutout 21.0% opaque, `BGR-ELECTRON-DONE PASS`.
- [ ] Harness: `~/workspace/apex-agents/bg-remove/test.js` — **108 PASS, 0 FAIL** against
      the freeze dirs (markers, bundled-file sizes+MD5s, package.json entry, no paid-API
      strings, no model CDN, chroma route, G10 clean, parity, real segmentation runs
      on EACH build's bundled model). Run: `node test.js <adminDir> <teamDir>`.
- **Pass:** all of the above. **Fail:** model missing/unbundled, or a cutout that is all
  opaque / all transparent, or any paid-API URL in the code.

## M10 — Image to Video editor parity (Round 40)

- [ ] The Image-to-Video flow IS the shared Make Video editor: `secMotion` exists exactly
      once, its Next button targets `secVideo`, `bulkGoMakeVideo` click calls `openEditor()`,
      and `editorView` carries the BG-remove control — so the secMotion flow gets every
      R40 editor piece in that editor.
- [ ] Other R40 workers' pieces present in the same shared editor (verified in freeze):
      R40-GRID1 (caption/effects/transitions/filters grids), R40-OV1 (overlay/media panel),
      R40-STK1 (stock search) — all in the shared editor code paths.
- [ ] GAP — music/SFX (items No.15/16) and timeline-clip-ops / WapCut-layout (No.4/5/6/7)
      workers had landed NO markers in the freeze at check time, so their presence in the
      Image-to-Video flow could not be verified yet; they land in the same shared editor
      by construction, EXCEPT Studio Pro which is a separate editor.
- [ ] GAP — BG remove is NOT in Studio Pro (separate editor, own panels). No.17 was ordered
      for every video-editing segment; Studio Pro wiring is a follow-up for the coordinator
      to assign (outside this worker's regions).
- **Pass:** shared-editor parity proven for landed pieces. **Fail:** a landed R40 editor
  piece missing from the editor `secMotion` opens.

## M11 — Video BG-remove limits (HONEST — read before promising the user anything)

- [ ] There is NO frame-by-frame video background removal in this build. Video layers get
      a "Chroma Key (video route)" button that only OPENS the Adjust tab on the EXISTING
      Chroma Key controls (R40-BGR5) — and Chroma Key itself works on still scene images
      (green-screen source), not on overlay videos. The UI says this in plain words
      ("frame-by-frame removal is not in this build").
- [ ] No paid API was invented, bought or wired: zero occurrences of remove.bg / Clipdrop /
      PhotoRoom / Replicate / any paid key in `index.html`, `main.js`, `preload.js`
      (asserted by the harness).
- [ ] G10 untouched: `main.js` has zero R40-BGR markers; `buildWindows`,
      `extendLastWindowToAudio`, `placeImageFile`, `createCapCutDraft`,
      `capcutVerifySceneTiming` bodies contain no R40-BGR marker (asserted by the harness).
- [ ] ⚠️ CROSS-WORKER BLOCKER found during verification (NOT this worker's region — do NOT
      fix here, coordinator to route to the timeline/layout worker): the main script
      currently FAILS to parse — `admin/index.html` line 5272 / `team/index.html` line
      5244, marker `R40-LAY4` (V1 image slab): a closing `'` is missing after `</span>`,
      file has `...</span>+(i===ED.idx?'<button ...` and must be
      `...</span>'+(i===ED.idx?'<button ...`. Symptom: `SyntaxError: Unexpected token
      'class'` — the whole main script block fails, so the app cannot run until that one
      quote is restored. This break landed AFTER this worker's patch (the file parsed
      clean before R40-LAY4 appeared). This worker's own regions still verify 108/108.
- **Pass:** limits stated in the UI + in this checklist, no paid API, G10 clean.
  **Fail:** anyone claims video BG removal works frame-by-frame, or the LAY4 quote is
  still missing at handover.

## Manual PC test (user — headless ka replacement nahi)

- [ ] Open Make Video editor → Adjust tab → "Remove background — Scene N" on a still
      scene with a person → background goes transparent in preview; Fast Render keeps the
      cutout; "Restore original background" brings the photo back.
- [ ] Media panel → Add Media → an image layer → "Remove BG" → cutout on the preview,
      "Restore original" brings it back. A video layer shows only the Chroma Key route
      button (no fake video segmentation).
- [ ] Image-to-Video flow: Home → "Apex Image to Video" → motion ZIP → Next: Make Video →
      the editor shows the BG-remove control in the Adjust tab (same editor as Step 6).

- [ ] Home card → section khule; 6 whisky motion videos ka ZIP upload → 6 scenes par match,
      baaki scenes still image; preview me motion chale; CapCut draft khule to motion scenes
      video hon, still scenes still.
- [ ] Bulk upload Done 61/61 hote hi Make Video button dikhe; click par editor khule.
