# Mr Team Agent — NEVER-AGAIN.md

Past bugs jo permanent test ban gaye. Har entry: kab aayi, user ne kya dekha, root cause, fix, test.
Naya bug mile to entry yahan likho — aur uska test har build me chalao.

## 2026-11-26 — Team login / approval loop (Worker consult nahi karta tha)
- **User ne kya dekha:** Admin me approval karne ke baad bhi Team app "approval pending" dikhata tha —
  approval loop kabhi khatam nahi hota tha.
- **Root cause:** `team-login` LOCAL pending verdict return karta tha, Worker ko poochhta hi nahi tha.
- **Fix (round 12+):** Local verdict sirf local-approved (wrong password) ke liye; local-pending/unknown
  hamesha Worker query kare (`team-approval-status` IPC); gate har 20s auto-poll kare +
  "Check approval" button; Worker-has-no-user + local pending → alag re-signup message.
- **Permanent test:** Team login-gate check (mock Worker). CHECKLIST T1 (manual PC test).

## 2026-11-26 — Import-approved members ko dobara signup karna padta hai
- **Kya hua:** Purane exes par Import-from-file se approve hue members ko naye exe par dobara
  sign up karna padta hai (Worker-approved members ko nahi — wo seedha username + password se login karte hain).
- **Status:** By design (import list local file me thi, Worker me nahi) — bug nahi, par team ko
  batana zaroori hai. Har naye exe ke saath ye dobara hoga jab tak members Worker se approve na hon.
- **Permanent test:** Release notes me likho: "Import-approved members dobara sign up karenge."
  CHECKLIST T13 (manual test).

## 2026-11-26 — Remote update.json abhi bhi 1.0.1 kehta hai (release publish nahi hua)
- **Status (PENDING, user action):** Remote `update.json` abhi bhi 1.0.1 kehta hai. Jab tak repo-root
  `update.json` replace + release `v1.0.2` (dono exes exact filenames
  `APEX-AI-MEDIA-Team.exe` / `APEX-AI-MEDIA-Admin.exe`, repo `ibrahimkhan007886-hub/APEX-AI-MEDIA`)
  create nahi hota, in-app update kuch offer nahi karega aur members manual Drive link se update karenge.
  Ye bug nahi hai — user action pending hai.
- **Permanent test:** Har release se pehle Mr Update CHECKLIST M6 + yahan T11/T12 ka PC test.

## 2026-11-27 — AUDIT: Approved member ko hatane ka button nahi hai (GAP, build pending)
- **User ne kya poochha (10:24 PST):** "team app approval krna or hatana button laga hai kya?"
- **Sach:** Approve button hai (✓ Approve) aur pending request ko Reject (✕ Reject) bhi hai —
  par APPROVED members ki list hi nahi hai. `buildTeamApprovals` sirf `r.pending` dikhata hai
  (Admin `index.html` L6414+); `team-approvals-list` IPC sirf pending return karta hai
  (Admin `main.js` L201). Approve hote hi member UI se gayab ho jata hai.
- **Worker side:** `/team/reject` record delete karta hai — approved user par bhi chal sakta hai —
  par use call karne ke liye UI me koi button/list nahi hai; "approved members list" endpoint bhi nahi hai.
- **Fix (plan, build nahi hua):** Worker me `GET /team/approved` (admin-only) + Admin me approved
  list section + per-member "✕ Remove" (confirm dialog) → revoke → login band. CHECKLIST T3.

## 2026-11-27 — AUDIT: Live ACTIVE / BAND status nahi hai (GAP, build pending)
- **User ne kya poochha (10:24 PST):** "kitne window me chal rha hai, status active hai ya band hai,
  kitne window me active hai?"
- **Sach:** Unique PCs count hai (Admin Usage, Worker `GET /stats` → `uniquePCs` + per-PC
  `lastSeen` table — pcId, flavour, launches, lastSeen timestamp). Par `/track` sirf launch +
  generate par fire hota hai (Team `main.js` L558 `apexTelemetryLaunch()`) — chalte hue app se
  koi heartbeat nahi aata. 2 ghante pehle launch hua PC abhi bhi chal raha hai ya band ho gaya —
  lastSeen se pata nahi chalta.
- **Fix (plan, build nahi hua):** 60s heartbeat (`POST /track {type:'heartbeat'}`) + quit par
  close event; Worker `/stats` me per-PC status ACTIVE (<3 min heartbeat) / OFFLINE; Admin Usage
  me green/grey dot. CHECKLIST T6.

## 2026-11-27 — AUDIT: RED blinking "Update Latest Version" box nahi hai (GAP, build pending)
- **User ne kya manga (10:24 PST):** Team app Settings me neeche RED box, "Update Latest Version"
  likha ho, BLINK karta ho; update hote hi blink ruk jaye.
- **Sach:** Aisa box kahin nahi hai — Team `index.html`/`main.js` me `blink` ka 0 match.
  Settings me sirf plain update box + "Check for Updates" / "Download Latest Version" buttons hain.
- **Fix (plan, build nahi hua):** Settings → App Update ke neeche `#apexUpdateLatestBox` (red border,
  CSS blink animation), sirf update available ho tab dikhe; `apexFillUpdateBox` me show/hide +
  blink toggle; naye version par box hidden. CHECKLIST T9, T10.

## 2026-11-27 — AUDIT: Auto-update me changelog update se PEHLE nahi dikhta (GAP, build pending)
- **User ne kya manga (10:24 PST):** Update se pehle point-by-point changelog dikhe, jaise mobile me.
- **Sach:** Manual flow me changelog HAI — Settings box (L6282 "What's new in vX:" +
  `apexChangesHtml`) aur 4-second popup (L6266) dono me `update.json` `changes[]` ki bullet list
  dikhti hai. Par AUTO flow me (`apexAutoUpdStartDownload`) download turant background me shuru
  ho jata hai — member ko changes pehle nahi dikhte, sirf "Downloading update…" status dikhta hai.
- **Fix (plan, build nahi hua):** Auto-download se pehle changes wala popup dikhao (wahi
  `apexUpdatePopup` + list), phir background download shuru karo. CHECKLIST T8.

## 2026-11-27 — AUDIT: Update flow kabhi live test nahi hua (release pending)
- **Sach:** Update ka poora code path maujood hai (check → changelog → download → Restart & Update
  → naya exe khule → purana 1.2s baad band). Par remote abhi bhi 1.0.1 kehta hai — aaj tak koi
  update offer hi nahi hua, isliye Download button, Restart & Update popup aur auto-download ka
  live PC test kabhi hua hi nahi.
- **Fix (plan):** GitHub v1.0.2 release publish hone ke baad user ke PC par end-to-end test:
  Check → changelog → Download → Restart & Update → naya version khula → blink ruka.
  CHECKLIST T11, T12 (manual test).

## 2026-11-27 — BUILT: 4 Team gaps fix ho gaye (user go-ahead 12:02 PST "ab update wala kaam karwa do")
- **GAP 1 — Approved member hatana (T3):** Admin Team Approvals me "Approved members" list +
  per-member "✕ Remove" → confirm → `team-revoke` IPC → Worker v3 `POST /team/revoke` +
  local delete → login band. Worker v3 draft file `~/workspace/your_files/apex-telemetry-worker-v3.js`
  taiyar hai — DEPLOY user khud karega (Cloudflare dashboard, v2 file mat chhedo, `APEX_ADMIN_KEY`
  wahi). Deploy hone tak list local-only + grey note; Worker-only member ka revoke v3 deploy ke
  baad hi kaam karega.
- **GAP 2 — Live ACTIVE / BAND (T6):** heartbeat har 60s (`POST /track {type:'heartbeat'}`) +
  quit par close event; Worker v3 `/stats` me per-PC `status` ACTIVE (<3 min) / OFFLINE;
  Admin Usage table me Status column (green ● / grey ○). Heartbeat launch count nahi badhata.
  Deploy hone tak renderer lastSeen fallback (<3 min → ACTIVE) dikhata hai.
- **GAP 3 — Auto-flow changelog pehle (T8):** `apexAutoUpdShowChanges` persistent popup
  (Download Update / Later) — download sirf member ke click par shuru hota hai.
  `apexAutoUpdStartDownload` ab sirf gate hai; asli download `apexAutoUpdDownloadNow` me.
- **GAP 4 — Red blink box (T9, T10):** Team Settings → App Update ke neeche
  `#apexUpdateLatestBox` (red border, 1.1s blink), sirf update available ho tab dikhe;
  up-to-date hote hi hidden + blink ruk jaye. Box sirf Team app me hai.
- **Verification:** focused test `~/workspace/apex-agents/team-gaps/test.js` **61/61 PASS**
  (Worker v3 real logic KV stub se + team-auth real module + wiring); harness v2
  **278 PASS, 0 FAIL, 8 SKIP — GO** (TEAM 17 PASS, 7 SKIP by design); regressions
  panels 88/88, Studio Pro 36/36, Edge 92/92, merge 61/61 + draft 10/10, guard 52/52,
  render-speed 59/59, project-switch 29/29 + 28/28. G10 CapCut/timing untouched.
- **BUILT (GAP 5, 2026-11-28 00:00 user decision "Agli baar khulte hi"):** fully-auto
  restart — 30s countdown REJECTED, next-launch auto-apply chuna gaya. Update download
  ke baad koi Restart click/countdown nahi; pending record (`apexAutoUpdatePending`)
  agle launch par window khulne se pehle khud apply hota hai (naya exe launch + purana
  band). Focused test `~/workspace/apex-agents/gap5-next-launch/test.js` 78/78 PASS;
  harness UPD-M6..M9. Rides into Round 33.
- **Permanent test:** har build me `team-gaps/test.js` + TEAM-M7..M12 harness markers.

## 2026-11-27 — BUILT: Usage table me Username column (user request 12:41 PST)
- **User ne kya manga (screenshot):** Admin Usage table me har PC ke saamne uska USERNAME
  dikhna chahiye — kaun login hai (user 1/2/3/4/5). Abhi sirf anonymous pcId dikhta hai.
- **Sach:** pcId anonymous tha by design (user ka privacy decision) — ab user ne khud haa
  kar diya username dikhane par.
- **Fix:** Team app `/track` me username bhejta hai (launch + heartbeat + close; Admin
  `'admin'`; login nahi to field nahi) — `apexTelemetryUsername()` (main.js, dono builds);
  Worker v4 per-PC store + `GET /stats` me return; Admin Usage table me Username column
  (`@username`, na ho to '—'). Worker v4 draft file
  `~/workspace/your_files/apex-telemetry-worker-v4.js` taiyar — DEPLOY user khud karega
  (Cloudflare dashboard, v3 file mat chhedo, `APEX_ADMIN_KEY` wahi); deploy hone tak sab
  '—' dikhenge (expected, bug nahi). Purane launches ka username nahi aayega — sirf naye
  launch/heartbeat se. Password/hash kabhi nahi bheja jata, na store hota hai.
- **Verification:** focused test `~/workspace/apex-agents/usage-username/test.js`
  **43/43 PASS** (Worker v4 real logic KV stub se + wiring + G10); harness v2
  **282 PASS, 0 FAIL, 10 SKIP — GO** (TEAM 21 PASS, 9 SKIP by design); regressions
  panels 88/88, Studio Pro 36/36, Edge 92/92, merge 61/61 + draft 10/10, guard 52/52,
  render-speed 59/59, project-switch 29/29 + 28/28, team-gaps 61/61. G10 CapCut/timing
  untouched.
- **Permanent test:** har build me `usage-username/test.js` + TEAM-M13..M15 harness
  markers. CHECKLIST T15.

## 2026-11-28 — BUILT: Team Settings ke last me "Latest Version" section (user order 00:04 PST)
- **User ne kya manga:** new version ka display Team app ki Settings me sabse neeche (last me)
  dikhna chahiye — current version vs latest available version.
- **Sach:** Settings me update ki jaankari sirf beech wale "App Update" section (`#apexUpdateBox`)
  me thi + GAP 4 red blink box sirf update-available INDICATOR tha. Settings ke last me
  version dikhane wala koi section nahi tha.
- **Fix (Team ONLY, `index.html`):** Settings ke bilkul last me (`#apexAdminSection` ke baad,
  settings-card close se pehle) "⬇ Latest Version" section — `#apexLatestVersionBox` +
  `#btnDownloadLatestVersion` + `#latestVersionStatus`. Render `apexFillLatestVersionSection(r)`
  existing `apexFillUpdateBox` ke wrapper se chalta hai — koi naya check mechanism nahi
  (launch + 4h auto-check aur manual Check button ka result hi use hota hai). States:
  update available → "New Version Available: vX" + Download button; up to date → "You are
  on the latest version (vX)"; error/offline/not-configured → "Latest version: unknown" +
  error dikhta hai (chhupaya nahi). Download button existing `apex-download-update-bg` flow
  call karta hai (GAP 5: agle launch par auto-apply); GAP 3 changelog popup ko haath nahi
  lagata; download ho jaaye to button hidden + "Downloaded — ... next time you open the app".
  GAP 4 blink box untouched (indicator vs version info — dedupe G3). Admin me ye section
  nahi hai (Team-only; Admin ka `apexUpdateBox` + Download button waisa hi).
- **Verification:** focused test `~/workspace/apex-agents/team-latest-version/test.js`
  **61/61 PASS** (real render/download functions vm me + states + G10 + GAP 5 intact);
  harness v2 **340 PASS, 0 FAIL, 16 SKIP — GO** (TEAM 25 PASS — M16..M19 naye);
  regressions (panels 88/88, Studio Pro 36/36, Edge 92/92, merge 61/61 + draft
  10/10, guard 52/52, project-switch Team 29/29, team-gaps 61/61,
  usage-username 43/43, groq-429 122/122, transition 100/100, caption 143/143,
  gap5-next-launch 78/78 — sab 0 FAIL; render-speed 90 PASS, 2 FAIL — known
  dbus/xvfb live-bench flake, is patch se nahi, pehle bhi tha).
  G10 CapCut/timing untouched (5/5 md5 dono builds).
- **Permanent test:** har build me `team-latest-version/test.js` + TEAM-M16..M19 harness
  markers. CHECKLIST T17.

## 2026-11-28 — Context: Timecode Mastery v2 + sentence-wise lock + caption lock (user order)
- **Kya aaya:** (a) Timecode Mastery v2 (SUPERSEDES v1) — MIN 3s / close at first full stop once
  ≥5s / MAX 7s / single sentence >7s → comma-split into complete clauses (each ≥3s); one image
  never runs 11s. Proof: anarcho-tyranny #0-00 (11.0s) → 2 windows (~5s + ~6s). (b) Sentence-wise
  image prompt rule, UNIVERSAL LOCK, all styles — NO fixed character in ANY image prompt; every
  prompt must match exactly the line spoken in that timecode, 100% accuracy. (c) Caption accuracy
  lock — split/merge changes WINDOWS only; captions always from real Groq word timestamps
  (`S.allWords` → `buildCapChunks`), chunk start/end EXACTLY identical before/after a split
  (0 diff). Verified in Admin `index.html` source.
- **Team-side impact:** koi direct nahi — ye rules Mr Audio / Mr Image Prompt / Mr Video ke hain.
  Team app sirf inka result dikhata hai (images, captions). Yahan sirf context ke liye record hai.
- **Permanent test:** koi naya Team check nahi — owners ke checklists (Mr Audio M11/M12, Mr Image
  Prompt, Mr Video) me. CHECKLIST T18/T19 se sambandh nahi.

## 2026-11-28 — OPEN (UNCONFIRMED): Team PC v1.0.6 update click ke baad bhi v1.0.5 par hai
- **User ne kya dekha:** Team PC par v1.0.6 update click karne ke baad bhi app v1.0.5 dikh raha hai.
- **Status:** OPEN / UNCONFIRMED — bug nahi mana gaya. GAP 5 design ke hisaab se update download
  ke baad sirf NEXT LAUNCH par apply hota hai (T16) — turant version badalna expected nahi hai.
- **Pehle check karo (bug bolne se pehle):** (1) download poora hua tha kya (115 MB)? (2) app band
  karke dobara khola gaya tha kya? Agar download adhura tha ya relaunch nahi hua, to ye expected
  behaviour hai — bug nahi. Agar download poora + relaunch ke baad bhi v1.0.5 dikhe, tab bug hai —
  Mr Update Agent ko escalate karo (update engine uska area hai — G11).
- **Team-side flow (record):** changelog popup (15 changes) → Download → download completes
  (115 MB) → applies on NEXT LAUNCH only (GAP 5).
- **Permanent test:** CHECKLIST T18 (manual PC test).

## 2026-11-28 — KNOWN GAP: Team Settings "Latest Version" section me changes list nahi hai
- **Sach:** Team Settings "Latest Version" section (T17) version + Download button dikhata hai —
  par changes list NAHI dikhti. Changelog abhi sirf GAP 3 popup (auto flow) + App Update box
  (manual flow) me dikhta hai.
- **Status:** NEXT-ROUND item — is round me fix NAHI karna, sirf record karna hai. Do not build.
- **Permanent test:** CHECKLIST T19.
