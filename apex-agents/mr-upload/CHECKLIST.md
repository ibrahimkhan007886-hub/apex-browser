# Mr Upload Agent — CHECKLIST.md

Har build se pehle run karo. Ek bhi FAIL = NO-GO.
**Neeche ke 5 headline checks user ne khud bataye hain (2026-11-26 15:41 PST) — ye is agent ke
sabse important checks hain.** Marker checks harness (`run-all.js`, UPL-*) se;
functional checks harness + manual PC test se.

## ★ HEADLINE CHECK 1 — Upload complete hua ya nahi (Done N/N)
**User ka check (exact): "Jab image file upload ho to check kare — jitne image prompts bane hain,
utni images apne timecode ke saath kaam kar rahi hain ya nahi, aur kaam COMPLETE hua hai ya nahi (Done N/N)."**
- [ ] Upload ke baad report dikhe: **Done N/N** — N = prompts ki ginti.
- [ ] Har image apne timecode par lagi ho (timecode-first: exact window start ±0.25s →
      containing window → nearest start ≤3s → scene-NN → pehla khaali slot).
- [ ] Big Cycle test: 61 prompts → 61 images → **Done 61/61**, sab timecode se.
      82-file ZIP → 82/82. 260 prompts → Done 260/260.
- [ ] Jo file place na ho, uska naam + wajah report me aaye — silently drop kabhi nahi.
- **Pass:** Done N/N poora + har image apne timecode par. **Fail:** Done kam ho ya image galat scene par.
- **Regression:** round-21 dead upload (Done 0/61 — listeners missing the); 32/36 silent overwrite
      (pehla window match karke done slot overwrite kar deta tha).

## ★ HEADLINE CHECK 2 — Undo / Redo kaam kar raha hai ya nahi
**User ka check (exact): "Undo / Redo kaam kar raha hai ya nahi."**
- [ ] Step 5 upload row me Undo/Redo buttons hon (`UPHIST`, cap 20 batches); motion box
      (secMotion, Home page) me bhi Undo/Redo hon — shared stack.
- [ ] Har upload (ZIP/file/Motion/per-tile "+ Add Media") = ek history entry (poora `S.images` snapshot).
- [ ] Undo dabate hi grid + Step 6 timeline dono pehle jaisi ho jayen; Redo dabate hi wapas aayen.
- [ ] Ctrl+Z / Ctrl+Y Step 5 khula ho aur editor band ho tab kaam kare (editor ke EDHIST se alag).
- **Pass:** Undo + Redo dono kaam karein, grid + timeline sync hon.
  **Fail:** Undo dabane par kuch na badle, ya Redo kaam na kare.
- **Regression:** round-19 se pehle Undo/Redo tha hi nahi — har galat upload ka koi wapas rasta nahi tha.

## ★ HEADLINE CHECK 3 — Delete kaam kar raha hai ya nahi
**User ka check (exact): "Delete kaam kar raha hai ya nahi."**
- [ ] Select row maujood ho: "☑ Select All" / "Clear Selection" / "🗑 Delete Selected (N)"
      (`bulkRemoveSelBtn`).
- [ ] Tile click se select ho (gold outline + "✓ SELECTED"); Select All se sab select hon.
- [ ] Delete Selected dabate hi selected slots khaali hon — aur ye ek Undo entry bane
      (Undo se wapas aayen).
- [ ] Delete ke baad Step 6 timeline bhi update ho.
- **Pass:** Select + Delete + Undo-wapas — teeno kaam karein. **Fail:** Delete dabane par kuch na hate.
- **Regression:** Delete se pehle "ek-ek tile hatao" hi ek rasta tha; Select-Delete round-19 me aaya.

## ★ HEADLINE CHECK 4 — Wapas nayi file upload hui hai ya nahi
**User ka check (exact): "Wapas nayi file upload hui hai ya nahi."**
- [ ] Delete All ke baad dobara ZIP/file upload karo → upload shuru ho, Done N/N dikhe.
- [ ] Dobara upload karte hi input reset ho (`input.value=''`) taaki wahi file dobara choose karne par
      bhi `change` event fire ho.
- [ ] Naya upload purane upload se takraye nahi — purani report clear ho, nayi report aaye.
- **Pass:** Delete → dobara upload → Done N/N, bina refresh ke. **Fail:** dobara upload dabane par
      kuch na ho ya purani report chipki rahe.
- **Regression:** round-21 dead upload — button dabane par kuch nahi hota tha (Done 0/61).

## ★ HEADLINE CHECK 5 — Same prompt/scene par nayi image upload ho rahi hai ya nahi
**User ka check (exact): "Same prompt/scene par nayi image upload ho rahi hai ya nahi
(replace sahi scene par ho raha hai ya galat jagah)."**
- [ ] Ek scene ki image dobara upload karo (same timecode / same scene-NN) → nayi image
      **usi scene** par lage, kisi aur scene par nahi.
- [ ] Replace karne par purani image overwrite ho sirf usi scene ki; doosre done slots ko chhoo nahi.
- [ ] Per-tile "+ Add Media" bhi sahi scene par image lagaye (ek Undo entry ke saath).
- [ ] Bina timecode wali file upload order me khaali slot par lage + report me naam aaye —
      kabhi kisi done scene par zabardasti na lage.
- **Pass:** replace hamesha sahi scene par. **Fail:** nayi image galat scene par lage ya done slot overwrite ho.
- **Regression:** 32/36 silent overwrite — pehla containing window pakad kar done slot overwrite kar
      deta tha, isiliye 4 images gayab hoti thi.

## M6 — Upload wiring kabhi na toote (marker checks)
- [ ] `bulkUp` change listener maujood (line ~3279) + `bulkUpApex` change listener (line ~3280-3281).
- [ ] Step 5 `bulkMakeVideoBtn` click handler maujood (line ~3281).
- [ ] Dono listeners me `input.value=''` reset maujood.
- [ ] `handleBulkUpload`, `placeImageFile`, `renderBulkUploadReport`, `#bulkUploadReport` maujood.
- **Pass:** sab wired. **Fail:** ek bhi listener missing (yehi round-21 ka dead upload tha).

## M7 — Motion ZIP yahan NAHI (dedupe — Mr Image to Video Agent ka part)
- [ ] Step 5 me motion box NAHI hai: `secBulk` me `motionUpload` / `motionBox` / `motionReport` = 0.
- [ ] Motion upload sirf Home-page section `secMotion` me hai (Mr Image to Video Agent dekhta hai).
- **Pass:** Step 5 motion-free. **Fail:** Step 5 me motion box ki copy ho.

## Manual PC test (user — headless ka replacement nahi)
- [ ] Big Cycle 61 files upload → Done 61/61; Delete All → dobara upload → Done 61/61;
      ek scene ki image dobara upload → wahi scene badle, baaki same.

## M8 — Project-switch: naye project me purani images kabhi na aayein (FIX 2026-11-27, user report 11:21 PST)- [ ] `resetWorkingState()` maujood ho — `S.images`, `S.windows`, `S.prompts`, `S.audioFile/URL/Dur`, `S.capChunks`, `S.allWords`, `S.myAudio`, `S.extraMedia`, `S.winReport`, `S.bulkUploadReport` clear kare; `S.bulkStop=true`, `S.bulkRunning=false`, generation token (`S._bulkGen`) bump kare.
- [ ] `resetWorkingState()` kabhi na chhede: `S.projects` (Saved Projects), `S.renderJobs` / `S.renderJob` / `S._rq` (chal raha export), `S.projSeq`, keys, style, export folder.
- [ ] `startNewProject()` sabse pehle `resetWorkingState()` call kare; `setAudio()` alag user-uploaded audio file (name OR size alag) + non-empty working state par reset kare.
- [ ] `setAudio()` TTS (`apex-script-audio-*`) aur Voice Isolation (`apex-voice-isolated.wav`) se `{keepState:true}` ke saath call ho — wahan reset kabhi na ho (same project, same transcript).
- [ ] Blob-URL revoke guarded ho (`revokeUrlSafe`): queued/rendering export snapshot me jo URL ho wo kabhi revoke na ho — warna in-flight export silent ho jata hai.
- [ ] Bulk generation token ho (`S._bulkGen`): `genImageOnce` ke 4 write sites + `startBulk` loop ke 3 break checks + post-await writes + final `bulkRunning=false` — stale generation kabhi naye project ki `S.images` me na likhe, aur `S.images[idx]` undefined par throw karke loop na maare.
- [ ] G10 untouched: `buildWindows`, `placeImageFile`, `extendLastWindowToAudio`, `buildCapChunks`, `createCapCutDraft` ke md5 same hon.
- **Pass:** focused test `project-switch/test.js` T1–T9 (Team 29/29, Admin 28/28) + harness PSL-M1..M4 + harness v2 270 PASS GO + regressions (panels 88/88, Studio Pro 36/36, Edge 92/92, merge 61/61, guard 52/52, render-speed 59/59). **Fail:** naye project me ek bhi purani image dikhe, ya reset Saved Projects/export queue ko chhede, ya stale bulk write naye project me ho.
- **Regression:** 2026-11-27 11:21 — user: project 1 export par daal kar project 2 me transcribe → prompts → images load karne par PURANI images aati thi, nayi upload ka setup nahi aata tha. Root cause: `startNewProject()` sirf `S.project` badalta tha; `S.images`/`S.windows`/`S.prompts`/`S.audioFile` waise ke waise rehte the, aur `prepareBulk()` done images ko deliberately preserve karta hai (black-tile fix 2026-11-25). NEVER-AGAIN entry dekho.
- **Manual PC test (user — headless ka replacement nahi):** project 1 export par daalo → Home → project 2 (naya audio → transcribe → prompts → images load) — Step 5 me sirf khaali tiles + naya upload setup dikhe, purani image ek bhi nahi.

## M9 — Timecode Mastery v2: split windows par bhi N prompts = N images (2026-11-28, user order)
- [ ] **N hamesha split ke BAAD ka count hai:** comma-split ek window ko do windows me badalta
      hai → prompts aur images dono badhte hain. Done N/N me N = `S.windows.length` (split ke
      baad), purana pre-split count kabhi nahi. Proof case: anarcho-tyranny window #0-00 (11.0s)
      → 2 windows (~5s + ~6s) → 1 ki jagah 2 prompts aur 2 images.
- [ ] **Placement tc-string se:** har file apne filename timecode se apne window par lage
      (exact window start ±0.25s → containing window → nearest start ≤3s → scene-NN → pehla
      khaali slot). Split se bani nayi window ka apna alag timecode hai — uski image usi par lage.
- [ ] **`-2` suffix windows sahi place hon:** same-second duplicate windows (`...-2` filename
      suffix) apne alag scene par place hon — pehle window ka done slot overwrite kabhi na ho
      (silent-overwrite regression 2026-11-26).
- [ ] **Unplaced files naam + wajah ke saath report me:** split ke baad bani extra window ke
      liye image missing ho to missing scene timecode ke saath report me aaye; koi file silently
      drop na ho. Report me "placed, unplaced (+ wajah), duplicates, missing scenes" sab hon.
- [ ] **Captions upload ko chhoo nahi:** comma-split/merge sirf windows (images) badle —
      captions hamesha real Groq word timestamps (`S.allWords` → `buildCapChunks`) se; upload
      placement caption chunks par depend nahi karta.
- **Pass:** split ke baad Done N/N poora ho (N = split windows), har split image apne timecode
      par, `-2` windows apne scenes par, unplaced files report me naam ke saath.
  **Fail:** Done purane count par atka ho, split image galat window par lage, ya `-2` file
  pehle slot ko overwrite kare.
- **Regression risk:** purana count ya pehla-containing-window match — dono hi silent-overwrite
  (2026-11-26, 32/36) wali class ke bugs hain. NEVER-AGAIN entry 2026-11-28 dekho.
- **Manual PC test (user — headless ka replacement nahi):** anarcho-tyranny jaisa 11s window wala
      project transcribe karo → split ke baad windows gino → utni hi images upload karo →
      Done N/N (N = split count), har image apne timecode par.

## M10 — Thumbnail Downloader (FIX 2026-11-28, user order 06:43 PST "thumbnail downloader kaam karna chahiye")
**Owner (G11, Round 36): Mr Upload Agent owns the Thumbnail Downloader AND the Social Media Downloader area from Round 36 onward.** No agent owned the Social Media Downloader / Home bottom area before this (grep of every agent's AGENT.md + CHECKLIST.md finds no owner). Closest fit is downloads / media intake — his scope is media files coming INTO the workflow, and his standing rule ("never silently drop, always report by name") is exactly the no-fake-thumbnail rule. Mr Video owns Make Video / render, not downloads.
**CHECK:**
- [ ] **Home Layer 4 is 3 boxes in order:** Social Media Downloader |
      Support (WhatsApp) | 🖼 YouTube Thumbnail Downloader — Rows 1–3 unchanged,
      platform icons under the Downloader still YouTube, Facebook, Instagram.
- [ ] **Paste a real YouTube link → real thumbnail file:** maxres video
      (e.g. `dQw4w9WgXcQ`) downloads `dQw4w9WgXcQ-thumbnail.jpg` (1280×720)
      to Downloads / APEX-Downloads; preview shows; status names the file.
- [ ] **Fallback:** a video with no maxres (e.g. `jNQXAC9IVRw`, "Me at the
      zoo") downloads the HQ file (480×360) and says so (hq, not maxres).
- [ ] **No thumbnail → clean message:** bogus/unsupported link shows
      "No thumbnail found for this link." — result area hidden, NO image
      shown, NO file in Downloads, button stays alive for the next try.
- [ ] **Facebook / Instagram / TikTok (manual PC test):** paste a real FB/IG
      video link → either a real thumbnail file OR the clean no-thumbnail
      message. NEVER a platform logo or placeholder image.
- [ ] **Show in Folder** opens Downloads / APEX-Downloads on the saved file.
- [ ] **No regressions:** `thumbnail-downloader/test.js` 130/130 PASS on both
      builds; G10 CapCut/timing md5s unchanged; no existing ID removed;
      version stays 1.0.7.
- **Pass:** all of the above + live VM results in the table above.
  **Fail:** any dead button, silent fail, fake image, or wrong quality label
  → NO-GO, fix before delivery.

## M11 — Stock Search + Settings Keys (R40 2026-11-28, user item No.9 + "Gemini ka 3 hai to 2 hta dena")
**Owner (G11, Round 40): Stock Search worker owns the stock-search UI + IPC and the
Settings key rows (Pixabay/Pexels add, Gemini dedupe). No other region touched.**
**CHECK:**
- [ ] **Stock search in ALL 3 editing sections, both builds:** Studio Pro
      (`stkBox-sp`, `index.html` ~946 Admin / ~921 Team), Image to Video
      (`stkBox-mo`, ~968 / ~943), Make Video editor Media tab (via
      `stkPanelHtml('ed')` appended to `PANELS.media.html`, ~7028 / ~7000).
      Each panel: keyword box + provider select (Pexels + Pixabay / Pexels /
      Pixabay) + type select (Photos / Videos) + Search button + results grid.
- [ ] **No key → clear note, never fake results:** without a saved key the
      panel shows "paste a free Pexels/Pixabay key in ⚙ Settings" and
      `stockSearch()` returns BEFORE any IPC call (vm-proven in
      `stock-search/test.js` S20 — IPC never called, grid cleared). With only
      one provider's key, the other provider is searched on its key and the
      missing one is named in the note.
- [ ] **API calls ONLY through the main process:** `stock-search` +
      `stock-download` IPC in `main.js` (R40-STK4/STK5), exposed in
      `preload.js` (R40-STK6). Renderer never fetches `api.pexels.com` /
      `pixabay.com` (S5). Verified shapes (official docs): Pexels
      `GET https://api.pexels.com/v1/search` (photos) +
      `/v1/videos/search` (videos), bare `Authorization: <KEY>` header (NOT
      Bearer); Pixabay `GET https://pixabay.com/api/?key=…&q=…` (images) +
      `/api/videos/?key=…&q=…` (videos), key as query param.
- [ ] **Add to timeline = existing V2 extra-media path:** "+ Add to timeline"
      downloads the file (main `stock-download` → Downloads / APEX-Downloads,
      host allowlist `images/videos.pexels.com`, `cdn.pixabay.com`, 80 MB cap)
      and calls `addExtraMediaFiles([file])` — the clip lands on the V2 layer
      at the playhead: draggable on the timeline to the end, removable from
      the Media panel list, splittable, undoable. If the timeline is not
      ready, the file is still saved and the note says so (never silently
      dropped).
- [ ] **Settings keys (both builds):** exactly ONE Pexels row + ONE Pixabay
      row (Admin `index.html` ~485–487 set-sec; Team ~468–469 flat style),
      each with Get Key / Test / Save / Clear + status, mirroring the Groq
      Key 1 row. Get Key opens `https://www.pexels.com/api/` /
      `https://pixabay.com/api/docs/` (both added to the `open-external`
      allowlist). Storage, exactly like Gemini Key 1: localStorage
      `apex_pexels_key` / `apex_pixabay_key` + electron-store `pexelsKey` /
      `pixabayKey` (get/save/clear/test IPC in `main.js`, bridge in
      `preload.js`). No key value is ever written into any file.
- [ ] **Gemini dedupe — verified counts BEFORE → AFTER:** Admin 4 rows
      (Key 1–4) → 1 row (Key 1); Team 4 rows (Key 1–3 visible + Key 4 hidden
      `data-team-keys-hidden="gemini4"`) → 1 row (Key 1). Rows 2–4 HTML
      removed in both builds; heading now singular ("Gemini Backup Key" /
      "Gemini Backup Key (1)"). `getGeminiKeys()` returns `[key1]` only
      (vm-proven S17); gm wiring loop is `[1]` only; `syncAllGeminiKeysToStore()`
      is a safe no-op; all four `ttsChunk`/`translateScript` call sites had
      their `geminiKey2/3/4` params removed (main.js tolerates missing
      params); startup store-load block for keys 2–4 removed. Renderer has
      ZERO `geminiKey2/3/4`, `geminiKeyInput2/3/4`, `apex_gemini_key_2/3/4`
      references. Key 1 storage keys UNCHANGED: localStorage
      `apex_gemini_key` + electron-store `geminiKey` — the saved Key 1 value
      is preserved. Deliberate: `main.js`/`preload.js` still expose the
      (now unused) `geminiKey2/3/4` IPC handlers — not deleted, so any
      stored key 2–4 values stay untouched in the store (no data loss);
      they cannot throw on missing inputs (invoke-only).
- [ ] **Markers:** R40-STK1 (stock JS) / STK2 (keys wiring) / STK3 (delegated
      listener) in `index.html`; STK4 (key IPC) / STK5 (search+download IPC)
      in `main.js`; STK6 (preload bridge) in `preload.js`.
- [ ] **G10 untouched:** `buildWindows` `91011c28…`, `extendLastWindowToAudio`
      `1aa61898…`, `placeImageFile` `b67663f9…` (`index.html`),
      `createCapCutDraft` `e8774a88…`, `capcutVerifySceneTiming` `50b0eac6…`
      (`main.js`) — md5s identical in both builds, before and after.
- [ ] **Tests:** `~/workspace/apex-agents/stock-search/test.js` —
      `node test.js` (defaults: the r40 freeze dirs) — **132 PASS, 0 FAIL**
      (stock UI ×3 editors ×2 builds, IPC handlers, key rows, Gemini 1-row,
      vm: getGeminiKeys [key1], no-key IPC guard, base64 decode, G10 md5s).
      `node --check` clean on all 4 inline scripts + `main.js` + `preload.js`
      in both builds.
- **Pass:** all of the above + live PC test with a real free key (see below).
  **Fail:** any dead Search/Add button, a search without a key, a fake
  result, a Gemini row 2–4 still present, or a G10 md5 change → NO-GO.
- **Manual PC test (user — headless ka replacement nahi):** paste a free
  Pexels key in Settings → Test → Save → search "sunrise" in Studio Pro →
  real Pexels photos appear → "+ Add to timeline" → clip on the V2 layer →
  drag it to the end on the timeline → remove it from the Media panel list.
  Same with a Pixabay key + a video search. Live API was NOT tested in this
  round (no user key in the VM) — first live search is the user's PC test.
- **Regression notes (this round):** (1) First patch pass accidentally
  dropped the closing `});` on the 4 `ttsChunk`/`translateScript` call sites
  when removing `geminiKey2/3/4` — caught by `node --check` on the extracted
  inline scripts, closers restored, re-verified clean. (2) `/tmp` was 99%
  full (parallel workers' scratch) and corrupted an extraction write —
  syntax checks were re-run from `~/workspace` scratch, all clean. Never
  trust a `/tmp` write when the disk is full; check `df` first.
- **Boundary touch to report:** the Make Video editor stock block is
  APPENDED to `PANELS.media.html` (one `+stkPanelHtml('ed')`, no existing
  media-panel line changed) — the media panel is the overlay worker's region,
  but the user order puts stock search in the Make Video editor and the Media
  tab is its only home. Team's media panel already carried the parallel
  overlay worker's R40-OV4 change (Reaction button removed) when this patch
  landed; the stock append sits after `spExtraList` in both builds.

## M12 — Resend API Key Row, ADMIN ONLY (R40 follow-ups 2026-11-28 14:54 + 14:55 PST)
- **What:** ONE "Resend API Key" row in ADMIN Settings only (never in Team).
  Password input (`resendKeyInput`, placeholder `re_… Resend API key`) +
  🔑 Get Key + 🔍 Test + 💾 Save + 🗑 Clear + status, same visual pattern as
  the Groq/Gemini/stock key rows. Get Key opens
  https://resend.com/api-keys (open-external allowlist + renderer wiring).
  Inline steps next to the row: "Free signup → API Keys → Create API Key →
  paste the key here." Worker-secret note: "Stored here for the Worker
  deploy — also add the same key as the Worker secret RESEND_API_KEY in
  Cloudflare." Test validates WITHOUT sending any email: main process
  `GET https://api.resend.com/domains`, header `Authorization: Bearer <key>`
  (200 = valid, 401 = invalid; 403 = send-only key that cannot list domains).
  The Worker reads the key from its own Cloudflare secret — this row only
  stores the admin's copy. Storage mirrors the other keys: localStorage
  `apex_resend_key` + electron-store `resendKey` — the localStorage save
  goes through the verified helper `apexLsSetVerified('apex_resend_key', k)`
  (Save `:3223`, Test-save `:3240`; helper at `index.html:1957` does
  `localStorage.setItem(k,v)` + read-back `getItem(k)===v`, so a save only
  counts when the write is confirmed — R41 FIX 2026-11-29, see note below).
  No key value in any file.
- **Files (Admin ONLY — Team untouched):**
  `~/workspace/apex-freeze-20261126-r40/admin/index.html` — Settings row
  (new set-sec after the Stock set-sec, before `communityLinkBlock`); wiring
  IIFE R40-RSD1 (after the STK2 IIFE close); startup store-load after the
  Pixabay load block. `admin/main.js` — allowlist +1 URL
  (`https://resend.com/api-keys`); IPC handlers R40-RSD2
  (`resend-get-key` / `resend-save-key` / `resend-clear-key` /
  `resend-test-key`). `admin/preload.js` — bridge R40-RSD3
  (`get/save/clear/testResendKey`).
- **Markers:** R40-RSD1 (index), R40-RSD2 (main), R40-RSD3 (preload) — Admin
  only; Team has none.
- **Test:** `~/workspace/apex-agents/stock-search/test.js` — R1–R10 added
  (Admin row ×1, password type, Get Key URL in wiring + allowlist, steps
  text, Worker note verbatim, storage keys, 4 IPC + 4 preload methods,
  Test = GET /domains + Bearer + 200/401, no /emails / no POST / single
  fetch URL, markers, Team absence incl. OTP "Resend Code" button intact,
  no key value, vm: RSD1 IIFE loads clean + Get Key click calls
  `openExternal("https://resend.com/api-keys")` with no window.open
  fallback). Full run: **145 PASS, 0 FAIL** (132 prior + 13 new).
  `node --check` clean on all 4 Admin inline scripts + `main.js` +
  `preload.js`; G10 md5s unchanged (S15 in the same test run).
- **Pass:** all of the above + live PC test (see below).
  **Fail:** a Resend row/IPC/preload in Team, a Test that sends an email, or
  a G10 md5 change → NO-GO.
- **Manual PC test (user):** Admin Settings → paste a real Resend key →
  Test → expect "✓ Resend key is correct (HTTP 200). No email was sent."
  (a wrong key → 401 message). Get Key → resend.com/api-keys opens in the
  browser. Team Settings → NO Resend row anywhere. Live API was NOT tested
  in this round (no user key in the VM) — first live Test is the user's PC.
- **Regression notes (this round):** first patch pass consumed the STK2
  IIFE's closing `})();` (anchor `})();\n/* R40-STK3` swallowed it) — Admin
  inline script 1 failed `node --check` ("Unexpected end of input"); Team
  block 1 passed as control and the RSD1 IIFE alone passed, proving the
  join was the fault; the closer was restored and all 4 scripts re-verified
  clean. Same dropped-closer class as M11 note (1) — always keep the anchor's
  closing line in the replacement.
- **R41 FIX 2026-11-29 (Pass 1 FAIL — stale test string, NOT a defect):**
  `stock-search/test.js` R4-storage required the literal string
  `localStorage.setItem('apex_resend_key'`; the live Admin build (R41 save-path
  rework, `/* R41-P10 W2 */`) saves through `apexLsSetVerified()` instead.
  The check is NOT weakened: R4 now accepts the wrapper call
  `apexLsSetVerified('apex_resend_key',k)` ONLY together with the helper
  definition proving it does `localStorage.setItem(k,v)` + read-back verify
  (`index.html:1957`), plus the unchanged `getItem` + electron-store checks.
  Functional storage verified working; re-run after the fix: 0 FAILs.
- **Out of scope / NOT built:** the 14:55 PST MEMORY addition (b) — Admin
  bulk "notify-update" email to all members with verified Gmail via Worker
  `/team/notify-update` — was not in either assigned follow-up task; needs
  its own order before anyone builds it.

## M13 — Admin Settings Premium Redesign, cream + deep green (R40 follow-up #3, 2026-11-28 15:00 PST)
- **What:** whole ADMIN Settings page restyled into a PREMIUM theme — warm
  cream background, deep green accents / buttons / headers, clean spacing,
  plain-English labels (no label text changed — G1 already English). Visual
  restyle ONLY: no input/button id changed, no JS touched, every setting
  still saves/loads exactly as before. Team Settings untouched.
- **Exact values (R40-SET redesign — verified live 2026-11-29; the 10
  values in the original R40 follow-up text are STALE, 0 hits each in the
  live Admin build — do NOT re-add them):** CSS vars on `#groqSettings`
  (`<style id="apexPremiumSettings">`, Admin `index.html:443+`) — cream
  `--cream #FAF4E4`, `--cream-2 #F4EBD2`, `--cream-3 #EFE3C4`; paper
  `--paper #FFFDF6`; ink `--ink #1E2A1C`, `--ink-soft #4A5546`,
  `--ink-faint #7C877A`; deep greens `--green-950 #0C2B1B`,
  `--green-900 #123A24` (headers, primary buttons), `--green-800 #175233`,
  `--green-700 #1E6B41`, `--green-600 #278552`; soft greens
  `--green-100 #DDEEDF`, `--green-50 #EFF7EC`; gold `--gold #C19A3D`,
  `--gold-soft #F3E7C3`; red `--red #B3402E`, `--red-soft #F9E4DE`;
  amber `--amber #9A6B12`, `--amber-soft #F7ECD2`; lines `--line #E3D9BC`,
  `--line-soft #EDE4CB`. Test T2 pins the 8 canonical values
  `#FAF4E4`, `#F4EBD2`, `#FFFDF6`, `#123A24`, `#175233`, `#1E6B41`,
  `#278552`, `#1E2A1C` — each present (1×) in the live theme block.
- **Files (Admin ONLY):** `~/workspace/apex-freeze-20261126-r40/admin/index.html`
  — new scoped `<style id="apexPremiumSettings">` after the main `</style>`
  (157 rules, every selector starts with `#groqSettings`, so nothing
  outside Settings changes); class `apex-premium` added to the
  `#groqSettings` overlay; the old single-column modal + 9 `set-sec`
  sections are GONE (R40-SET redesign: preview page, 6 panels + sidebar
  nav — see below). No other file touched.
- **Sections covered (6/6 preview panels, R40-SET):** `panel-profile`
  (Admin Profile), `panel-security` (Admin PIN / Change Password),
  `panel-approvals` (Team Approvals), `panel-members` (Member List +
  Usage — This PC / All PCs), `panel-keys` (Groq API Keys, Gemini Backup
  Key, Stock Pexels + Pixabay, Resend API Key — THEME2/3/4/5),
  `panel-notify` (Notify Members + Community invite link in the sidebar
  foot, THEME6). App Update is THEME10. Markers R40-THEME2..THEME10 sit
  directly above their sections; `class="set-sec"` count is 0 in the live
  Admin build. Note: there is NO separate Gmail/OTP section in Admin
  Settings HTML — the OTP email surface is the Resend row + Notify Members,
  both themed.
- **Markers:** R40-THEME1 (container class), R40-THEME2..THEME10 (one per
  section), R40-THEME11 (style block, twice: HTML comment + CSS comment).
- **Test:** `~/workspace/apex-agents/stock-search/test.js` — T1–T9 added
  (container class, exact cream/green values, style block, all 157 rules
  scoped, markers 2–10, all 6 preview panels present with old `set-sec`
  sections gone, all 15 key ids unchanged, Team absence, Resend inside
  themed container, overlay intact). Full run: **155 PASS, 0 FAIL**
  (145 prior + 10 new).
  `node --check` clean on all 4 Admin inline scripts; G10 md5s unchanged
  (S15 in the same test run).
- **R41 FIX 2026-11-29 (Pass 1 FAIL — stale checklist values, NOT a
  defect):** the checklist's original 10 hex values (`#FAF6EC`, `#FFFDF7`,
  `#F3EDD9`, `#1B5E20`, `#2E7D32`, `#E4EFE2`, `#C8DCC8`, `#2D2A26`,
  `#6B6558`, `#D8CDB4`) are 0 hits each in the live Admin build; the live
  theme is the R40-SET redesign (values above, T2's 8 canonical values
  each 1× in the theme block), which test.js T1–T9 passes. The "29 rules /
  9 set-sec sections" text was likewise stale — live: 157 rules scoped to
  `#groqSettings`, 6 preview panels, `set-sec` count 0. Checklist updated
  to the live values; re-run after the fix: 0 FAILs.
- **Pass:** all of the above + visual PC check (see below).
  **Fail:** any theme value/class/marker in Team, any id changed, any
  unscoped rule, or a G10 md5 change → NO-GO.
- **Manual PC check (user):** Admin → ⚙ Settings → cream page, deep-green
  headings and Save buttons, white input fields, all 6 panels readable via
  the sidebar nav;
  Test/Save a key (e.g. Resend) still works exactly as before. Theme is
  CSS-only, so a visual check on the Admin PC is the real proof — the test
  verifies presence, values and scoping, not rendered pixels.
