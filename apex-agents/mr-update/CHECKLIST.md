# Mr Update Agent — CHECKLIST.md

Har build se pehle run karo. Ek bhi FAIL = NO-GO.
Marker checks harness (`run-all.js`, UPD-*) se; functional checks harness (mock server) + manual test se.

## M1 — Separation: Team sirf Team exe, Admin sirf Admin exe
- [ ] Team renderer auto-download sirf `downloadUrl` bhejta hai — Team ke download path me
      `downloadUrlAdmin` kabhi request nahi hota (mock-server test: Admin URL hits = 0).
- [ ] Admin renderer `downloadUrlAdmin||downloadUrl` bhejta hai.
- [ ] Team `index.html` me `downloadUrlAdmin` sirf comment me ho (line ~9098), koi code use nahi.
- **Pass:** Team download me Admin URL 0 hits. **Fail:** ek bhi Admin URL hit Team se.
- **Regression:** round-16 se pehle Admin popup Team exe fetch kar raha tha.

## M2 — Auto-update default ON + 4h re-check (TEAM only; Admin manual-only BY DESIGN)
- [ ] electron-store `apexAutoUpdate`, default ON (`apex-auto-update-get/set` IPCs maujood).
- [ ] TEAM: Launch par check + har 4 ghante me dobara check (`setInterval(..., 4*60*60*1000)`).
- [ ] Settings → App Update me "Auto-update" toggle maujood (Team: `#chkAutoUpdate`, default ON).
- [ ] ADMIN (by design, M7 se consistent — Admin renderer me auto flow hai hi nahi):
      na toggle, na 4h re-check. Admin sirf launch par ek baar check karta hai +
      manual "Check for Updates" button. Admin manual Download se turant apply hota hai.
- **Pass:** Team me teeno sahi + Admin manual-only carve-out sahi. **Fail:** Team toggle
  missing, default OFF, ya Team re-check na ho.

## M3 — Background download + next-launch apply (GAP 5, 2026-11-28; GAP 3 popup-first, 2026-11-27)
- [ ] Naya version mile to PEHLE GAP 3 changelog popup aaye (user decision 2026-11-27:
      changelog popup BEFORE auto-update); member "⬇ Download Update" dabaye TABHI
      background auto-download chale (`apex-download-update-bg`,
      progress events `apex-update-progress`). Koi silent/unattended download nahi —
      purani "unattended auto-download" wording GAP 3 se superseded hai.
- [ ] Download poora hote hi koi "Restart & Update" prompt NA aaye — sirf next-launch
      notice (OK button, exe kholta nahi) + status "applied next time you open the app".
- [ ] Download ke baad pending record bane (`apexAutoUpdatePending` {version, path}).
- [ ] Background download khud se exe khole nahi, app band nahi kare.
- **Pass:** chaaro sahi. **Fail:** download ke baad restart prompt aaye ya pending record na bane.

## M4 — Dedupe + fail-safe
- [ ] Ek version ek baar download ho (store `apexAutoUpdateDownload` {version, path});
      file maujood ho to dobara download nahi.
- [ ] update.json na mile / server down / 404 ho to app normal chale, crash nahi.
- [ ] Download fail ho to fallback 4-second popup aaye.
- [ ] Purana version (jaise 1.0.2) ho to "up to date" — kuch download nahi.
- **Pass:** chaaro sahi. **Fail:** dobara download ho ya error par crash ho.

## M5 — OFF mode (purana tareeka)
- [ ] Auto-update OFF ho to 4-second popup + manual Download button kaam kare, koi auto-download nahi.
- [ ] Toggle OFF→ON karte hi GAP 3 changelog popup khule; download "Download Update"
      click par shuru ho — silent/unattended download nahi (GAP 3, 2026-11-27).
- **Pass:** dono sahi. **Fail:** OFF me bhi download ho.

## M6 — Release process (user action — har release se pehle check karo)
- [ ] Repo-root `update.json` = `~/workspace/your_files/apex-update.json` jaisa.
- [ ] Release tag = current version (fix ke waqt `v1.0.12`; 1.0.12→1.0.13 bump BUILD
      step hai, checklist bump nahi karti), dono exes VERSIONED filenames se attached:
      `APEX-AI-MEDIA-Team-vX.Y.Z.exe` / `APEX-AI-MEDIA-Admin-vX.Y.Z.exe`
      (jaise `APEX-AI-MEDIA-Team-v1.0.12.exe`), repo `ibrahimkhan007886-hub/APEX-AI-MEDIA`.
      Purane unversioned naam (`APEX-AI-MEDIA-Team.exe`) ab use nahi hote.
- [ ] Jab tak release publish nahi, remote purana version kehta hai aur apps "up to date"
      dikhate hain — ye bug nahi hai.
- **Pass:** release published + version bump. **Fail:** release bina publish ke (tab auto-update kuch nahi karega).

## M7 — GAP 5 next-launch apply (2026-11-28, user decision "Agli baar khulte hi")
- [ ] Agle launch par window khulne se PEHLE pending update apply ho
      (`apexApplyPendingUpdate`): naya exe launch + purana app band, koi click nahi.
- [ ] Pending version current se NEWER ho tabhi apply ho — naya version khud ko dobara
      launch na kare (loop impossible).
- [ ] Pending file missing / zero-size / non-exe ho to pending clear + normal launch.
- [ ] openPath fail ho to pending + dedupe clear (agle check par fresh download) + normal launch.
- [ ] Do updates ek ke baad ek aayein to latest pending hi apply ho.
- [ ] Admin behaviour: Admin renderer me auto flow hai hi nahi — Admin manual Download
      se turant apply hota hai (unchanged); shared engine (main.js) dono builds me same.
- **Pass:** saare sahi. **Fail:** launch par pending apply na ho, ya loop ho, ya corrupt
  pending par app atak jaye.

## M8 — Next-launch apply path + changelog popup — REAL PC TEST (2026-11-28, OPEN report se)
- [ ] Team PC v1.0.5 par: update.json live v1.0.6 dikhaye; background download chale aur
      115 MB poora ho (download complete hone se pehle close/reopen ka test mat karo).
- [ ] Download poora hone ke BAAD app band karo → dobara kholo → v1.0.6 laga hua mile,
      koi click nahi, koi Restart prompt nahi.
- [ ] Changelog popup me v1.0.6 ke 15 changes dikhein (update.json `changes` array = 15).
- [ ] Agar PC phir bhi v1.0.5 par rahe to pehle ye confirm karo: download poora hua tha?
      app band karke dobara khola gaya tha? Dono confirm hone ke baad hi bug likho —
      usse pehle OPEN/UNCONFIRMED hi rahega.
- **Pass:** close → reopen par v1.0.6 + changelog me 15 changes. **Fail:** download
  poora + close/reopen ke baad bhi v1.0.5 (tabhi NEVER-AGAIN entry banao).
- **Regression source:** 2026-11-28 open report — Team PC v1.0.5 par raha (unconfirmed:
  close/reopen hua ya nahi, pata nahi).

## Manual test (user — headless ka replacement nahi)
- [ ] Team app kholo → naya version aate hi background download + next-launch notice aaye
      (koi Restart & Update prompt nahi — GAP 5, 2026-11-28).
- [ ] App band karke dobara kholo → naya version laga hua mile, login kaam kare,
      settings/keys bachi hon.

## R40 — Version bump 1.0.10 → 1.0.11 + stale copy fix (2026-11-28, v1.0.11)
- [x] **Changed (freeze ONLY — `~/workspace/apex-freeze-20261126-r40/`, live builds /
      `~/workspace/your_files/apex-*-build`, update.json, Drive, exe untouched, no build):**
  - `admin/package.json` line 60: `"version": "1.0.10"` → `"1.0.11"` (top-level field only).
  - `team/package.json` line 60: same bump. Both still parse as JSON.
  - `admin/index.html` line 488 (`helpTeamApprovals`): "appear here automatically
    every ~20 seconds" → "every 2 minutes".
  - `admin/index.html` line 7924 (`load()` note): "Auto-refresh every 20 seconds."
    → "Auto-refresh every 2 minutes."
  - Poll code untouched: `startPoll` line 7973 still `},120000)`; `package-lock.json`
    untouched in both builds (top-level version still "1.0.2"); no dependency touched.
  - G10 untouched: buildWindows, extendLastWindowToAudio, placeImageFile,
    createCapCutDraft, capcutVerifySceneTiming — all still present, 1 definition each.
- [x] **Test:** `~/workspace/apex-agents/version-bump/test.js`
      `node test.js <adminDir> <teamDir>` (defaults: live build dirs) —
      run against freeze dirs: **11 PASS, 0 FAIL** (markers R40-VER1…R40-VER11).
      Covers: both package.json parse + version exactly "1.0.11"; both copy strings
      present; zero "every ~20 seconds" / "Auto-refresh every 20 seconds" /
      "20 seconds" in either index.html; startPoll 120000 exactly once on its line;
      Team has no startPoll; package-lock.json untouched; pendingPoll still 20000.
- [x] **Other "20 second" / "20000" references found (reported, NOT changed):**
  - `startPendingPoll()` — Admin line 8113, Team line 8036:
    `setInterval(checkApproval, 20000)` — single-record member approval check,
    NOT a Worker list endpoint, no user-visible "20 seconds" string. Left as-is.
  - Admin lines 7969–7970 AUTO-POLL comment: "slowed 20s -> 120s" / "20s polling
    burned 8,640 KV list ops/day" — history comment, not user copy. Left as-is.
  - `20000` inside `120000` (Admin lines 4673, 4691, 7973; Team 4644, 4662) — 120s
    timeouts / the 120000 poll itself, not 20s values. Admin line 3460 / Team 3433
    "0.05-0.20s gaps" is caption word-gap text, unrelated.
  - `main.js` both builds: GROQ backoff `[5000, 10000, 20000, 40000]`, ffprobe /
    AbortController 20000 timeouts — unrelated network timeouts, not the approvals poll.
