# Mr Update Agent — NEVER-AGAIN.md

Past bugs jo permanent test ban gaye. Har entry: kab aayi, user ne kya dekha, root cause, fix, test.
Naya bug mile to entry yahan likho — aur uska test har build me chalao.

## 2026-11-26 — Update button galat exe download karta tha (Admin ko Team exe mila)
- **Kya hua:** Admin ke Update popup me download Admin exe ki jagah TEAM exe fetch kar raha tha.
- **Root cause:** Admin popup `downloadUrl` (Team) use kar raha tha, `downloadUrlAdmin` nahi.
- **Fix (round 16+):** Admin popup `downloadUrlAdmin || downloadUrl` use karta hai; download verify
  karta hai (`shell.openPath` result) aur naya app launch hone ke 1.2s baad purana app band hota hai
  (`relaunched: true`). Team renderer sirf `downloadUrl` bhejta hai — Team ke download path me
  Admin URL kabhi request nahi hota (mock-server test: 0 hits).
- **Permanent test:** Harness UPD-M1 + UPD-F1a/b. CHECKLIST M1.

## 2026-11-26 — Remote update.json abhi bhi 1.0.1 kehta hai (release publish nahi hua)
- **Status (PENDING, user action):** Remote `update.json` abhi bhi 1.0.1 kehta hai. Jab tak repo-root
  `update.json` replace + release `v1.0.2` (dono exes exact filenames
  `APEX-AI-MEDIA-Team.exe` / `APEX-AI-MEDIA-Admin.exe`, repo `ibrahimkhan007886-hub/APEX-AI-MEDIA`)
  create nahi hota, in-app update kuch offer nahi karega aur members manual Drive link se update karenge.
  Ye bug nahi hai — user action pending hai. User ne poochha "process abhi kr de ya" (15:14 PST) —
  jawab tha: abhi mat karo, timing fix + auto-update aane do, phir ek saath publish karenge.
- **Permanent test:** Har release se pehle CHECKLIST M6 check karo.

## 2026-11-26 — Team login / approval loop (Worker consult nahi karta tha)
- **User ne kya dekha:** Admin me approval karne ke baad bhi Team app "approval pending" dikhata tha —
  approval loop kabhi khatam nahi hota tha.
- **Root cause:** `team-login` LOCAL pending verdict return karta tha, Worker ko poochhta hi nahi tha.
- **Fix (round 12+):** Local verdict sirf local-approved (wrong password) ke liye; local-pending/unknown
  hamesha Worker query kare (`team-approval-status` IPC); gate har 20s auto-poll kare +
  "Check approval" button; Worker-has-no-user + local pending → alag re-signup message.
- **Permanent test:** Team login-gate check (mock Worker). CHECKLIST M6 (manual PC test).

## 2026-11-26 — Import-approved members ko dobara signup karna padta hai
- **Kya hua:** Purane exes par Import-from-file se approve hue members ko naye exe par dobara
  sign up karna padta hai (Worker-approved members ko nahi — wo seedha username + password se login karte hain).
- **Status:** By design (import list local file me thi, Worker me nahi) — bug nahi, par team ko
  batana zaroori hai. Har naye exe ke saath ye dobara hoga jab tak members Worker se approve na hon.
- **Permanent test:** Release notes me likho: "Import-approved members dobara sign up karenge."
  CHECKLIST M6 (manual test).

## 2026-11-26 — In-app update auto nahi tha: re-check nahi, auto-download nahi
- **User ne kya dekha / kaha (15:13 PST):** "ab isko asa ban do me update kru to team ka bhi
  auto update pr chla jaye" — Admin update kare to Team ka bhi auto-update ho jaye.
- **Root cause:** Pehle ka flow: launch par ek baar check + 4-second popup + Settings me manual
  Download button. No re-check, no auto-download, no toggle.
- **Fix (2026-11-26, round 24 me aayega):** Team launch par check + har 4 ghante me dobara check
  (`setInterval(..., 4*60*60*1000)`); Auto-update toggle default ON (`#chkAutoUpdate`, Team only —
  Admin renderer untouched by design); ON ho to naya version background me auto-download
  (progress popup dikhe), poora hote hi "Restart & Update" popup (apne aap band nahi hota);
  OFF ho to purana tareeka (4s popup + manual Download). Download fail ho to fallback 4s popup.
  Dedupe: ek version ek baar download ho (store `apexAutoUpdateDownload` {version, path}).
- **Permanent test:** Harness UPD-M1–M5 + UPD-F1 (mock-server: 25/26 + 17/17 pass, Team download me
  Admin URL 0 hits). CHECKLIST M2–M5.

## 2026-11-26 — Purana app relaunch par band nahi hota tha
- **Kya hua:** Update download karke naya app kholta tha, par purana app chalta rehta tha —
  do apps ek saath.
- **Fix (round 16+):** Naya app launch hone ke 1.2s baad purana app band hota hai
  (`relaunched: true`); download `shell.openPath` result verify karta hai.
  Background download khud se exe kholta nahi, app band nahi karta — sirf "Restart & Update"
  click par khulta hai.
- **Permanent test:** Harness UPD-M3. CHECKLIST M3.

## 2026-11-28 — OPEN / UNCONFIRMED report: Team PC v1.0.5 par raha (bug NAHI)
- **User ne kya dekha:** ek Team PC click karne ke baad bhi v1.0.5 par hai, v1.0.6 par nahi gaya.
- **Expected behaviour (GAP 5):** v1.0.5 update sirf NEXT LAUNCH par apply karta hai — 115 MB
  download pehle poora hona chahiye, phir app band karo + dobara kholo, tab naya version
  lagega. Changelog popup me v1.0.6 ke 15 changes dikhte hain.
- **Status: OPEN / UNCONFIRMED — ye confirmed failure NAHI hai.** Ye confirm nahi hai ki
  download poora hone ke baad app band karke dobara khola gaya ya nahi. Jab tak ye
  confirm na ho, isko bug mat likho, fix mat banao.
- **Headless verification (2026-11-28):** local `~/workspace/your_files/apex-update.json` —
  version 1.0.6, `changes` array = 15 entries, Team URL `.../v1.0.6/APEX-AI-MEDIA-Team-v1.0.6.exe`,
  Admin URL `.../v1.0.6/APEX-AI-MEDIA-Admin-v1.0.6.exe` (alag, sahi filenames). Live raw
  update.json bhi version 1.0.6 dikhata hai (browser fetch 2026-11-28 13:50 UTC, 15 changes).
  GAP 5 focused test `~/workspace/apex-agents/gap5-next-launch/test.js` dobara chalaya:
  **76 PASS, 2 FAIL** — dono FAIL sirf `A-A18/T-A18 buildWindows` G10 md5 check hain
  (buildWindows ka md5 Timecode Mastery v2 change se badla — Mr Audio ki area, G11:
  meri taraf se koi fix nahi). Update-engine ke saare checks PASS (pending apply,
  guards, bg download, changelog popup, OFF-mode, D1/D2 identical Admin+Team).
- **Permanent test:** CHECKLIST M8 (real-PC test: download complete → close → reopen →
  v1.0.6 + changelog 15 changes). Sirf us test ke FAIL par yahan bug entry banao.

## 2026-11-28 — BUILT: GAP 5 next-launch auto-apply (user decision "Agli baar khulte hi")
- **User ne kya manga:** update download ke baad koi Restart click/countdown nahi —
  member jab app dobara khole, naya version laga hua mile. 30s countdown REJECTED.
- **Fix:** background download sirf pending record karta hai (`apexAutoUpdatePending`
  {version, path}, fresh + already-downloaded dono paths); agle launch par window
  khulne se PEHLE `apexApplyPendingUpdate()` naya exe launch + purana band karta hai.
  Renderer me `apexUpdRestartPopup` hata kar `apexUpdNextLaunchPopup` (sirf OK button,
  exe kholta nahi). GAP 3 changelog + Download click waisa hi.
- **Guards:** pending.version current se NEWER honi chahiye (loop impossible); file
  missing / zero-size / non-exe ho to pending clear + normal launch; openPath fail ho
  to pending + dedupe clear (agle check par fresh download) + normal launch.
- **Admin vs Team:** Admin renderer me auto flow hai hi nahi (manual Download se turant
  apply, unchanged) — shared engine (main.js) dono builds me identical hai.
- **Verification:** focused test `~/workspace/apex-agents/gap5-next-launch/test.js`
  **78/78 PASS** (real `apexApplyPendingUpdate` vm me: newer/same/older/missing/
  zero-size/non-exe/openPath-fail/no-pending/malformed/double-update + G10 md5);
  harness v2 **328 PASS, 0 FAIL, 12 SKIP — GO** (UPD-M6..M9 naye); regressions sab
  green (panels 88/88, Studio Pro 36/36, Edge 92/92, merge 61/61 + draft 10/10,
  guard 52/52, render-speed 59/59, project-switch 29/29 + 28/28, team-gaps 61/61,
  usage-username 43/43, groq-429 122/122, transition 100/100, caption 143/143).
  G10 CapCut/timing untouched. Rides into Round 33 — live PC test pending.
- **Permanent test:** `gap5-next-launch/test.js` + harness UPD-M6..M9. CHECKLIST M3 + M7.
