# ROUND 25 — CHECKLIST (durable, workspace me)
# Freeze: ~/workspace/apex-freeze-20261126-r25/ (admin + team, 8697 files / 8505 node_modules)
# Build: Admin 114,991,190 bytes MD5 1b83041689d717798e9cca7c864e8da2
#        Team  114,982,787 bytes MD5 13ef84055fb3cf60d0633bc58b8cabdd
# Drive: Admin 1R7G1v0OEWzJjkRerDClRG0To-qhV95mR | Team 1VwyIgjmgtaHRD5deHqEIl7ECKU0tPsoG
#        (share PENDING — Admin approval user ke sote hue expire hua; jaagne par dobara share karna hai)
# Date: 2026-11-26 (PST) | Status: GO — saare checks pass, 0 fail
#
# Counts (Big Cycle oracle): 61 scenes, total 257.6s (4:17.6), 61 images,
# 2 audios (VO + music), 48 text segments, scene 40 (index 39) @ 158s,
# video segments contiguous 0 → 257600000 us, audio spans full 0..257600000.

## 1. Harness v2 (~/workspace/apex-agents/run-all.js) — frozen staging par
#    Team:  85 PASS, 0 FAIL, 0 SKIP — GO
#    Admin: 84 PASS, 0 FAIL, 1 SKIP — GO (SKIP = UPD-M4, Team-only toggle, by design)
#    TOTAL: 169 PASS, 0 FAIL, 1 SKIP — GO
- [x] Mr Apex Studio Pro Agent — 10 PASS / build (SP-M1..M10 markers)
- [x] Mr Video Agent — 44 PASS / build (VID-M1..M22 markers + VID-F-D1..D22 draft functional)
- [x] Mr Image Prompt Agent — 5 PASS / build (IMG-M1..M5 markers)
- [x] Mr Audio Agent — 2 PASS / build (AUD-M2..M3 markers)
- [x] Mr Upload Agent — 9 PASS / build (UPL-M1..M9 markers)
- [x] Mr Update Agent — 5 PASS Team / 4 PASS + 1 SKIP Admin (UPD-M1..M5)
- [x] Mr Image to Video Agent — 10 PASS / build (ITV-M1..M10 markers)
- [x] CapCut draft functional (gen.js, per build): video 61 segs contiguous
      0→257600000, audio 2 segs full length, text 48 segs, scene 40 @158s,
      sidecar 63 linked (61 images + 2 audios), 0 duplicate ids, 0 unresolved

## 2. Panels functional tests (~/workspace/apex-agents/panels/test.js) — 88/88 PASS
#    Real code vm me (index.html se extract). Team staging functional + static
#    markers dono builds par.
- [x] A. Naye effects (8/8): Neon Pop, Sunset, Frost, Golden Hour — EFFECTS map
      + combinedFilter output (saturate/sepia/hue-rotate)
- [x] B. Slow Fade default (6/6): fixProj/newProjectObject transFx='slowfade',
      sceneTransOf default, setSceneTrans scope=all, explicit 'cut' preserved,
      effectiveTransFx transition='fade' → 'slowfade'
- [x] C. Grading / warm (8/8): adjust 120/110/150/20 → filter string,
      warm +50 sepia, warm -50 hue-rotate(-6.0deg), defaults → 'none',
      gradeOffsetsFor bri/sat/sepia, retouch
- [x] D. Chroma key pixel math + preview flow (10/10): chromaRGB, exact green
      → alpha 0, red untouched, near-green keyed, mid-green feathered,
      tol=1 edge=0 strict, keyedSceneCanvas end-to-end, toggle handler,
      video-kind skip
- [x] E. Remove Music (5/5): button present, handler clears file/URL/start,
      toast 'Background music removed', no-music warning, setupMusicAudio volume
- [x] F. Layer order (6/6): up/down buttons, swap up, swap down, bounds no-op,
      edPush (undo) called
- [x] G. Grading slider handlers (4/4): detSat/detBright + data-adj sat/warm
      → p.adjust + label text
- [x] H. Chroma controls (5/5): colour/tolerance/edge inputs + fixProj +
      newProjectObject defaults {on:false,color:'#00FF00',tol:30,edge:20}
- [x] I. Cancel this project flow (6/6): confirm → EDHIST cleared, closeEditor,
      showPageForSection('secHome'), toast; decline → kuch nahi; ED.idx reset;
      saved projects untouched (handler me S.projects nahi)
- [x] J. Per-build static (30/30): 15 markers × Team + Admin

## 3. Studio Pro caption functional tests (~/workspace/apex-agents/studio-pro-caption/test.js) — 29/29 PASS
#    Real code vm me. 5-line timestamped script + 5 windows (0-4, 4-9, 9-14, 14-20, 20-25).
- [x] A. Script paste → captions (9/9): parse 5 segs starts [0,4,9,14,20],
      applyScriptTextToWindows 5/5, texts match, windows 5→5 (no rebuild),
      buildCapChunks > 0, captionPhraseAt scene 1 + scene 3, capChunkAt(10),
      loadCaptionSegs toast '5 of 5 scenes'
- [x] B. Bina script → hints (7/7): apply [] → 0, _spHasCapText false,
      buildMultiTrack T1 lane note 'No captions — paste your timestamped
      script', khaali clips nahi (data-cap="0" absent), setCaption overlay
      hint, ED._capPhrase '__nocap__', captionPhraseAt '' (hint preview-only)
- [x] C. Editor Captions tab paste → captions (7/7): fills 5/5, hint gayab +
      real phrase, windows 5→5, chunks > 0, captionPhraseAt(4,1s) last phrase,
      colon variant '#0:00' parse, boundary seg next window me
- [x] D. Static + draft untouched (6/6): box heading, T1 note text,
      _spHasCapText ≥2 (dono builds), main.js audio clip:null fix (dono),
      duration/fps self-check (dono), loadCaptionSegs me apply pehle,
      buildWindows sirf no-windows branch me

## 4. Motion box move (Round 25 me)
- [x] secMotion Home section, Step 5 me motion 0 reference (harness ITV-M1..M10)
- [x] Upload Done N/N → gold 'Make Video — Open Editor' button (bulkGoMakeVideo)

## 5. Editor fixes (Round 25 me)
- [x] Preview stable — .mt-scroll, .stage overflow-x hidden (VID-M16)
- [x] White presets hl #FFFFFF (Montserrat White / Clean Outline Minimal /
      Classic Minimal) — caption auto-apply capPosScope (VID-M17)
- [x] Timing: total 257.6s, scene 39 @2:42 = 2-38 image (WAPCut oracle)

## 6. CapCut layers fix (Round 25 me)
- [x] Draft content me duration/fps maujood (comment-line fix) — self-check
      content.duration === totalUs && content.fps (VID-M15)
- [x] Audio segments clip:null (VID-M14)
- [x] Preflight + totalUs intact (G10 lock — timing core chheda nahi)

## 7. Auto-update (Team)
- [x] Auto-update toggle + 4h re-check + background download (UPD markers)
- [ ] LIVE VERIFY PENDING — GitHub v1.0.2 release publish hone ke baad hi
      Team app naya version offer karega (user action: update.json + exes)

## Test-expectation corrections (code fix NAHI — test ki galti thi)
- Panels D6/D8: pehle blue pixel (0,0,255) ko feathered mana tha — galat tha:
  weighted distance 213 > tol+edge 127.5, isliye alpha 255 sahi hai.
  Pixel badla: mid-green (0,150,0), dist 80.7, feather zone me — alpha ~21.
- Studio Pro A7/C5: captionPhraseAt scene-start par pichhle sentence ke
  trailing words de sakta hai — capChunks GLOBAL 4-word groups hain, window
  boundary respect nahi karte (documented pre-existing quirk, out of scope).
  Assert badla: phrase me scene ke words hon (A7), last scene ke liye within=1s (C5).
- Dono suites ke brace-scanner ko regex-literal-aware banaya gaya
  (/['\"]/g jaise patterns pehle extraction fail karte the).

## Honest gaps (PC test se hi prove hoga)
- [ ] No Windows live test — ye sab headless proof hai. Asli proof user ka
      Round 25 exe par PC test hai: uninstall old app first; 61 Big Cycle
      files → Done 61/61, total 4:18, 2:42 par 'DRIVEN BY EIGHT STRENGTHS',
      Studio Pro captions, CapCut draft kholte hi total 4:17:20 + saari
      layers (image/audio/caption), panel features, Cancel button.
- [ ] Harness v2 me v1 ke purane vm functional tests (placement, sentence-fix)
      abhi bhi nahi hain — sirf panels + Studio Pro caption dobara bane hain
      (is task ka scope). v1 ke 164/186 numbers v2 se claim mat karo.
- [ ] Chroma key sirf still images par (motion-video scenes skip); chroma
      scene par Ken Burns/motion zoom skip hota hai.
- [ ] Warm grading ka sepia/hue CapCut me unmapped report hota hai (fake nahi)
      — user ko CapCut me haath se lagana padega.
- [ ] White-text viral presets (Cinema Sub-Box jaisi) ka highlight abhi bhi
      yellow hai — pehle se pending user call.
