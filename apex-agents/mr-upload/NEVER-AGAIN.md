# Mr Upload Agent — NEVER-AGAIN.md

Past bugs jo permanent test ban gaye. Har entry: kab aayi, user ne kya dekha, root cause, fix, test.
Naya bug mile to entry yahan likho — aur uska test har build me chalao.

## 2026-11-26 — Round-21 dead upload: Done 0/61 (button dabane par kuch nahi hota tha)
- **User ne kya dekha:** Round-21 exe, Step 5: "Upload ZIP / Images (multiple)" dabane par kuch
  nahi hota — Done 0/61. Saari 61 files ke naam me timecode tha (screenshot se prove hua),
  phir bhi upload dead tha. User ko bataya gaya tha 10-min audio ke timecode images bhi
  round 21 me same dead-upload problem face karengi — round 22 ka wait karo.
- **Root cause (proven):** Round-20 patch ne `handleBulkUpload` rewrite karte waqt uske turant
  baad wali 5 lines delete kar di — wahi lines jo `bulkUp` / `bulkUpApex` change listeners +
  Step 5 `bulkMakeVideoBtn` click handler wire karti thi. Shipped round-21 asar me
  `bulkUp`/`bulkUpApex` listeners = 0 the. Listener-restoration fix source me 13:33 PST aaya —
  round-21 freeze (08:25) ke BAAD, isiliye shipped build me nahi tha.
- **Fix:** Listeners round-19 se verbatim restore kiye + `input.value=''` reset. Round 22 me shipped.
- **Permanent test:** Harness UPL-M1/M2/M3 + UPL-F1a–d, har build me. CHECKLIST M6 + Headline 1 & 4.

## 2026-11-26 — 32/36 silent overwrite (4 images gayab, koi report nahi)
- **User ne kya dekha:** Bulk generation me 36 me se sirf 32 images done dikhi — 4 gayab, koi wajah nahi.
- **Root cause:** Purana `placeImageFile` filename time ko contain karne wala PEHLA window leta tha
  aur done slot ko silently OVERWRITE kar deta tha. Reproduce karke done=32/36 exact mila.
- **Fix (round 13+):** Empty-slot-first ranking (exact window start ±0.25s → containing window →
  nearest start ≤3s → scene-NN → pehla khaali slot); ZIP per-file isolation; `genImageOnce` 120s
  timeout + `failReason`; `startBulk` 2 automatic sweep rounds; har not-done tile par "+ Add Media" button.
- **Permanent test:** 260-prompt invariant (260 prompts + 260 files → Done 260/260) + harness UPL-M5.
  CHECKLIST Headline 1 & 5.

## 2026-11-26 — Unplaced files silently drop ho jati thi (naam/reason nahi milta tha)
- **User ne kya dekha:** Carl Jung project: 82 scenes, 79/82 images placed — 3 missing, pata nahi kaunsi.
- **Root cause:** `placeImageFile` result return nahi karta tha; duplicates/no-match silently overwrite
  ho jate the; koi report nahi thi.
- **Fix (round 20+):** `placeImageFile` result return karta hai; `handleBulkUpload` report +
  `renderBulkUploadReport()` + `#bulkUploadReport` div — unplaced files + wajah, duplicates,
  missing scenes (timecode ke saath) — sab naam ke saath. Style-agnostic (upload code me koi
  `S.style`/`STYLES` branch nahi).
- **Permanent test:** Harness UPL-M6 + Headline 1 (report checks). CHECKLIST Headline 1.

## 2026-11-26 — ZIP 82/82 issue (Carl Jung 82-file ZIP, 3 missing)
- **User ne kya dekha:** 82-file ZIP upload par 79/82 placed — 3 images missing.
- **Root cause:** Upar wali entry — no-match silently drop ho jata tha, report nahi thi.
- **Fix:** Upload report fix + order-fallback safety net (F5b): bina timecode wali files upload order
  me khaali slots par lagti hain, report me naam aata hai. Verified: 82-file ZIP → 82/82.
- **Permanent test:** Harness UPL-M6 + 82/82 regression. CHECKLIST Headline 1.

## 2026-11-26 — JSZip CDN missing (ZIP khulta hi nahi tha)
- **Root cause:** JSZip cdnjs CDN se load hota hai (bundled nahi); CDN block / no internet ho to
  ZIP khulta hi nahi tha — aur ye dead upload ka cause NAHI tha (round-21 ka cause listeners the).
- **Fix:** ZIP open-fail `.catch` report refresh karta hai; message: "ZIP support did not load
  (no internet / CDN blocked) — upload the images one by one". Empty-MIME images extension se
  place hoti hain; non-image files report me naam aate hain.
- **Permanent test:** CHECKLIST Headline 1 (report me wajah dikhe).

## 2026-11-26 — Undo/Redo nahi tha
- **User ne kya dekha (05:30 PST):** "SB IMAGE EK SATH SALECT HO DELECT HO FIR WAPES NEW IMAGE ZIP
  FILE LOAD KRTE HI SET HO JAYE ASA BANANAH" — galat upload ka koi wapas rasta nahi tha.
- **Fix (round 19+):** Shared stack `UPHIST` (cap 20 batches); Undo/Redo buttons Step 5 upload row
  AND Motion ZIP row me; har ZIP/file upload, Motion ZIP upload, per-tile "+ Add Media" = ek history
  entry (poora `S.images` snapshot); grid + Step 6 timeline Undo/Redo par update hote hain;
  Ctrl+Z/Ctrl+Y Step 5 khula ho aur editor band ho tab (editor ke EDHIST se alag).
- **Permanent test:** Harness UPL-M7. CHECKLIST Headline 2.

## 2026-11-26 — Select-Delete nahi tha
- **User ne kya dekha:** Images ek-ek karke hatani padti thi; sab ek saath select/delete nahi hoti thi.
- **Fix (round 19+):** Select row: "☑ Select All" / "Clear Selection" / "🗑 Delete Selected (N)"
  (`bulkRemoveSelBtn`); tile click = select (gold outline + "✓ SELECTED"); Delete Selected slots
  khaali karta hai, ek Undo entry ke saath.
- **Permanent test:** Harness UPL-M8. CHECKLIST Headline 3.

## 2026-11-26 — Nayi ZIP galat scene par place hoti thi
- **User ne kya dekha:** Delete ke baad nayi ZIP load karte hi images galat scenes par lag jati thi.
- **Fix (round 19+):** Nayi ZIP auto-places by scene-NN pehle, phir filename timestamp
  (exact window start → containing window → nearest start ≤3s), empty-slot-first.
- **Permanent test:** Harness UPL-M5 + Headline 4 (Delete → dobara upload → Done N/N).
  CHECKLIST Headline 4.

## 2026-11-26 — Same-prompt re-upload galat scene par lagta tha
- **User ne kya dekha:** Ek scene ki image dobara upload karo to nayi image galat jagah lag jati thi
  (32/36 overwrite wala root cause).
- **Fix:** Timecode-first placement + empty-slot-first ranking (upar); replace hamesha usi scene par
  hota hai jiska timecode/scene-NN match kare; per-tile "+ Add Media" bhi sahi scene par lagata hai.
- **Permanent test:** Harness UPL-M5 + Headline 5 (same-prompt replace test). CHECKLIST Headline 5.

## 2026-11-27 — Naye project me purani project ki images aati thi (project-switch leak, stale images)
- **User ne kya dekha:** Project 1 export par daal kar Home → project 2 (naya audio → transcribe → prompts → images load) me PURANI images aati thi; nayi upload ka setup (khaali tiles) nahi aata tha.
- **Root cause:** `startNewProject()` sirf `S.project` (naya object), `S.extraMedia=[]` aur UI fields reset karta tha — `S.images`, `S.windows`, `S.prompts`, `S.audioFile/URL/Dur`, `S.capChunks`, `S.myAudio` waise ke waise rehte the. `setAudio()` bhi kuch clear nahi karta tha; transcribe `finish()` sirf `S.windows` badalta tha. `buildPrompts()` ke baad `prepareBulk()` done images ko **deliberately preserve** karta hai (black-tile fix 2026-11-25) — isliye project 1 ki DONE images project 2 ki Step 5 me dikhti thi; khaali tiles sirf un `promptIdx` par aati thi jo project 1 ki image count se aage hon.
- **Saath me mile doosre leaks (same fix me band):** (1) `setAudio` purana `S.audioURL` bina guard ke revoke karta tha — queued/rendering export ka snapshot wahi URL string rakhta hai, isliye revoke karne se in-flight render silent ho jata tha (realtime) ya Fast Render ka offline mix fail hota tha. (2) `S.musicURL` bhi project 2 ke snapshot me leak karta tha. (3) Render chalte waqt `S._rq` set rehta hai, isliye `totalDur()`/export-dialog meta project 1 ki duration dikhate the. (4) `edUndo`/`edRedo` render chalte waqt har project ke liye block hote the. (5) `genImageOnce` ke async continuations bina token guard ke `S.images[idx]` me likhte the — reset ke baad naye (chhote) array par `undefined.url` throw karke loop maar deta tha aur `S.bulkRunning` hamesha true reh jata tha.
- **Fix (2026-11-27, Team + Admin, patch `apex-agents/project-switch/patch.js`):** (1) Naya `resetWorkingState()` — bulk pehle roko (token bump), guarded blob-URL revoke (snapshot URLs kabhi nahi), working state clear, UI refresh. `startNewProject()` se aur `setAudio()` se (alag file + non-empty state) call hota hai; TTS/isolation `{keepState:true}` se call karte hain. Saved Projects / export queue / running render ko haath nahi lagata. (2) Generation token `S._bulkGen` — `genImageOnce` ke 4 write sites + `startBulk` loop breaks + post-await writes + final `bulkRunning=false`. (3) `exUpdateMeta` duration `S.windows` se.
- **Permanent test:** `apex-agents/project-switch/test.js` T1–T9 + harness markers PSL-M1..M4. Harness v2: 270 PASS, 0 FAIL, 10 SKIP. CHECKLIST M8.
- **Lesson (hamesha yaad rakho):** "New project" ka matlab sirf naya project OBJECT nahi — poora ACTIVE working state reset hona chahiye. Jo bhi naya state-keeping array/field add karo, use `resetWorkingState()` me bhi add karo, warna agla project-switch leak wahi se aayega. Aur `prepareBulk()` ka done-preserve by design hai — usko mat chhedo, reset ko sahi jagah lagao.
- **Known gaps (fix nahi kiya):** (1) `spSetAudio` (Studio Pro, Mr Studio Pro Agent ka area) bhi `S.audioFile` set karta hai bina reset ke — wahi leak class Studio Pro flow me; us agent ka kaam hai, yahan haath nahi lagaya (G11). (2) Saved project dobara kholne par working state restore nahi hoti (project objects sirf settings + renderURL store karte hain) — pehle se maujood design limitation hai. (3) TTS se naya script generate karna reset nahi karta (keepState) — naya project chahiye to New Project button use karo.

## 2026-11-28 — Timecode Mastery v2: split windows par N prompts = N images ka count badalta hai
- **User order (2026-11-28):** Timecode Mastery v2 (SUPERSEDES v1) — MIN 3s / window 5s par
  pahunchte hi pehle full stop (.) par ROKO / MAX 7s / single sentence >7s → COMMA par split
  (dono taraf complete clauses, har hissa ≥3s) — ek image 11s tak nahi chalegi.
  Proof case: anarcho-tyranny window #0-00 (11.0s) → 2 windows (~5s + ~6s).
- **Upload par asar (is agent ka area):** comma-split se window count badhta hai → prompt count
  aur image count bhi badhte hain. Agar upload/report purane pre-split N par atka rahe to
  Done N/N galat dikhega aur nayi split window ki image ya to galat scene par lagegi ya
  silently drop hogi — wahi class ka bug jo 2026-11-26 ke 32/36 silent overwrite me tha.
- **Context (doosre agents ka area, yahan sirf note):** (b) Sentence-wise image prompt rule
  (UNIVERSAL LOCK, all styles) — koi fixed character nahi, har prompt usi line ke hisaab se jo
  us timecode me boli ja rahi hai, 100% accuracy. (c) Caption accuracy lock — comma-split/merge
  sirf windows (images) badle; captions hamesha real Groq word timestamps
  (`S.allWords` → `buildCapChunks`) se, split ke baad caption chunk times EXACTLY same, 0 diff.
- **Fix (guide text only — is agent ne app source nahi chheda):** CHECKLIST M9 — N hamesha
  split ke baad ka `S.windows.length`; placement tc-string se; `-2` suffix windows apne alag
  scenes par; unplaced files naam + wajah ke saath report me.
- **Permanent test:** CHECKLIST M9 + Headline 1 (Done N/N split count par) + Headline 5
  (replace sahi scene par) + harness UPL-M5/M6. NOTE: harness UPL-M9 pehle se M7
  (motion-free) ka marker hai — is M9 ke liye abhi koi harness marker nahi; agla marker
  UPL-M10 hoga.

- **2026-11-28 — Thumbnail Downloader: never ship a downloader that only
  exists.** User emphasis (06:43 PST): "thumbnail downloader kaam karna
  chahiye" — a button that opens nothing / silently fails is worse than no
  feature. G13 bar: a REAL YouTube link must download a REAL file at the
  expected quality, verified live (link + bytes + resolution recorded) before
  the round ships. VM proof this round: maxres 65,324 bytes 1280×720;
  fallback hq 15,921 bytes 480×360.
- **2026-11-28 — Never save a login-wall / platform-logo image as a
  thumbnail.** Facebook 302-redirects to `/login/`; Instagram/TikTok serve
  200-OK login shells with zero og:image. The fetch MUST check the final URL
  for `/login/` and require a real `og:image` — otherwise the "thumbnail"
  would be the Facebook logo. Found by live probing; guard is in
  `thumb-dl-fetch` (`main.js`).
- **2026-11-28 — Never trust an image URL without checking it.** YouTube
  maxres returns 404 (with a ~1 KB body) for videos that have none; the code
  must GET and check status + `content-type: image/*` + size ≥1,024 bytes
  before saving — never assume maxres exists. "Me at the zoo" (maxres 404 →
  hq 480×360) is the regression case.
- **2026-11-28 — `?v=` alone does not make a YouTube link.** The first
  extractor matched `?v=<11 chars>` on ANY domain (e.g. example.com) — fixed
  with a `youtube.com|youtu.be` host guard before any extraction. Regression
  test: `yt id: non-youtube -> null` in test.js.

## Notes for the G13 sweep / build worker
- Patch applies to BOTH builds via exact-string anchors (all verified unique
  in both); re-running it on a patched copy fails loudly (tested).
- Pre-existing note (NOT mine, NOT changed): live `index.html` contains the
  string `id="spClose"` twice in source — both are the same side-panel close
  button re-created by `innerHTML` in two functions (`:5695`, `:5793`), so
  only one exists in the DOM at a time. The test's duplicate-ID check
  compares before-vs-after, so this pre-existing case does not fail it.
- Manual PC test still pending (cannot be done on this VM): run the built
  1.0.7 app, paste a real YouTube link, confirm the file + preview + Show in
  Folder; paste an FB/IG link, confirm clean message or real file (see table).
