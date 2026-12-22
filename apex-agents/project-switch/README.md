# PROJECT-SWITCH STATE LEAK — fix (2026-11-27)

User report 11:21 PST (exact): "jb hm ek project ko export pr dalte hai or home pr
jakr dusre project ko banate hai to usme new audio se transcribe or us se image
prompt or image prompt se jb image load krte hai to old image nhi aani chhaiye jo
new upload hone wali images ka setup hona chahiye or jb ho jaye make video pr
click kre to first to render ho rha hai kya 2nd render hone me problem ho rhi h
jb render pr click krte hai to vo 2nd project render nhi hota h balki hona chahiye"

NO build, NO upload/share, NO links — source patch only. Next round build me ride karega.

## Files
- `patch.js` — fail-closed patch (exact-text anchors, G10 md5 pre+post check, dono builds). Run: `node patch.js`
- `test.js` — focused test, REAL patched functions vm me chalata hai (no re-implementation). Run: `node test.js` (Team) / `node test.js <admin-build-dir>` (Admin). Exit 0 = pass.
- `README.md` — ye file.

## Root causes (dono alag — diagnosis evidence ke saath)

### BUG 1 — stale images (deterministic)
`startNewProject()` (~L3863) sirf `S.project` (naya object), `S.extraMedia=[]` aur UI
fields reset karta tha. `S.images`, `S.windows`, `S.prompts`, `S.audioFile/URL/Dur`,
`S.capChunks`, `S.myAudio` waise ke waise rehte the. `setAudio()` (~L1213) bhi kuch
clear nahi karta tha; transcribe `finish()` sirf `S.windows` badalta tha.
`buildPrompts()` ke baad `prepareBulk()` done images ko **deliberately preserve**
karta hai (black-tile fix 2026-11-25) — isliye project 1 ki DONE images project 2
ki Step 5 me dikhti thi; khaali tiles sirf un `promptIdx` par aati thi jo project 1
ki image count se aage hon.

Saath me mile leaks: (a) `setAudio` purana `S.audioURL` bina guard ke revoke karta
tha — queued/rendering export ka snapshot wahi URL string rakhta hai, isliye revoke
se in-flight render silent ho jata tha; (b) `S.musicURL` bhi project 2 ke snapshot
me leak karta tha; (c) render chalte waqt `S._rq` set rehta hai, isliye `totalDur()` /
export-dialog meta project 1 ki duration dikhate the; (d) `edUndo`/`edRedo` render
chalte waqt har project ke liye block hote the; (e) `genImageOnce` ke async
continuations bina token guard ke `S.images[idx]` me likhte the — reset ke baad naye
(chhote) array par `undefined.url` throw karke loop maar deta tha aur `S.bulkRunning`
hamesha true reh jata tha.

### BUG 2 — 2nd project render nahi hota (do layered causes)
- **Primary (by design):** export queue **strictly serial** hai — `pumpExportQueue`
  tab tak return karta hai jab tak koi job `'rendering'` hai. Job 2 `'queued'`
  rehta hai jab tak job 1 khatam na ho (30-min video = 10–40 min) — sirf ek chhota
  "Queued" chip dikhta hai. Parallel renders safe fix NAHI hain: `S._rq` single
  global hai, do renders ek doosre ki timing kha jayenge.
- **Secondary (asli bug — wedge):** `startRender` me koi top-level fail-safe nahi
  tha. `new MediaRecorder(...)` throw kare, ya rAF loop ke andar `drawRenderFrame`
  throw kare (loop marr jata hai, `rec.stop()` kabhi call nahi hota), to `onDone`
  kabhi call nahi hota — job hamesha `'rendering'` rehta aur queue **hamesha ke
  liye wedge** ho jata tha, app restart tak project 2 kabhi render nahi hota.
  `preloadRenderImages` / `preloadExtraMedia` kabhi reject nahi karte — wahan
  wedge nahi tha.

## Kya badla (27 patches, dono builds byte-identical)
- **Naya `resetWorkingState()`** (+ `renderSnapshotUrls()` / `revokeUrlSafe()`):
  bulk pehle roko (token bump), guarded blob-URL revoke (snapshot URLs kabhi
  nahi), working state clear (images/windows/prompts/audio/capChunks/allWords/
  myAudio/extraMedia/winReport/bulkUploadReport), UI refresh. Kabhi NAHI chhede:
  `S.projects`, `S.renderJobs` / `S.renderJob` / `S._rq`, `S.projSeq`, keys,
  style, export folder.
- **`startNewProject()`** sabse pehle `resetWorkingState()` call kare.
- **`setAudio(f, opts)`** — alag user-uploaded audio (name OR size alag) +
  non-empty working state par reset kare. TTS (`apex-script-audio-*`) aur Voice
  Isolation (`apex-voice-isolated.wav`) `{keepState:true}` se call karte hain.
  Revoke ab guarded (`revokeUrlSafe`).
- **Generation token `S._bulkGen`** — `genImageOnce` ke 4 write sites + `startBulk`
  loop ke 3 break checks + 4 post-await write guards + final `bulkRunning=false`.
- **Render fail-safe** — `startRender` me `_srFail` (job `'failed'` + flags clear +
  `onDone` EXACTLY ONCE; `_srDone` guard onstop + draw-loop catch dono me) aur
  poora body `try/catch` me; `pumpExportQueue` me `.catch` safety net;
  `exportJobDone` sirf usi job ke flags clear kare.
- **`edUndo`/`edRedo`** gate sirf us project par jiska `projectId` match kare.
- **`exUpdateMeta`** duration `S.windows` (current project) se, `totalDur()` se nahi.
- **`enqueueExport`** toast explicit: "starts automatically when the running export finishes".
- G10 CapCut/timing code **untouched** (md5 verified pre+post patch).

## Verification (2026-11-27)
- Focused test `test.js`: **Team 29/29, Admin 28/28** (S5 team-only: patched
  functions byte-identical Team vs Admin).
- Harness v2 `run-all.js --both`: **270 PASS, 0 FAIL, 10 SKIP — GO** (pehle 252;
  +18 = 9 naye PSL markers × 2 builds). PSL-M1..M9 sab PASS dono builds.
- Regressions: panels **88/88**, Studio Pro **36/36**, Edge TTS **92/92**, merge
  **61/61**, transcribe guard **52/52**, render-speed **59/59** (pehli run me
  56/1 aaya tha — parallel load par live Electron fps flake; dobara run karne
  par 59/59).
- Docs: Mr Video CHECKLIST M16 + NEVER-AGAIN entry; Mr Upload CHECKLIST M8 +
  NEVER-AGAIN entry.

## Honest gaps — Windows live test nahi hua
Asli proof user ke PC par hai: project 1 export → Home → project 2 (naya audio →
transcribe → prompts → images load) — Step 5 me sirf khaali tiles + naya upload
setup dikhe, purani image ek bhi nahi; phir Make Video → Render — job 2 pehle
queued dikhe, phir pehla khatam hote hi apne aap start ho.

## Known gaps (fix nahi kiya — jaan-boojh kar)
1. `spSetAudio` (Studio Pro, Mr Studio Pro Agent ka area) bhi `S.audioFile` set
   karta hai bina reset ke — wahi leak class Studio Pro flow me (G11, us agent ka kaam).
2. Saved project dobara kholne par working state restore nahi hoti (project objects
   sirf settings + renderURL store karte hain) — pehle se maujood design limitation.
3. TTS se naya script generate karna reset nahi karta (`keepState`) — naya project
   chahiye to New Project button use karo.
4. Render chalte waqt editor `S._rq` (render snapshot) se timing padhta hai —
   `rqWindows()` ko projectId se key karna render ko TOD dega (draw loop global
   `S._rq` par depend karta hai), isliye editor display render ke dauraan render
   wale project ka dikhega. Data sahi hai, display ka limitation hai.
