# Mr Team Agent — CHECKLIST.md

Har build se pehle run karo. Ek bhi FAIL = NO-GO.
Marker checks harness (`run-all.js`, TEAM-*) se; behaviour checks code-read + manual PC test se.

> Context note 2026-11-28 (user order — brief; rules mainly live with Mr Audio / Mr Image Prompt /
> Mr Video): (a) Timecode Mastery v2 — MIN 3s / close ≥5s at first full stop / MAX 7s / >7s sentence
> → comma-split, each clause ≥3s; (b) Sentence-wise image prompt rule, UNIVERSAL LOCK — NO fixed
> character in ANY prompt, 100% match with the spoken line; (c) Caption accuracy lock — split/merge
> changes windows only, captions always from real Groq word timestamps (`S.allWords` →
> `buildCapChunks`), chunk start/end EXACTLY identical (0 diff). Team-side impact: none directly —
> ye rules transcribe/prompts/captions ke hain; Team app sirf inka result dikhata hai.

## T1 — Approve button hai + kaam karta hai
- [ ] Admin Settings → Team Approvals me har pending request par "✓ Approve" button dikhe
      (Admin `index.html` `buildTeamApprovals`, `api.teamApprove`).
- [ ] Click par local approve + Worker POST `/team/approve` dono hon (Admin `main.js`
      `team-approve` IPC); status me "Approved @username — they can log in now." aaye; list se
      request hat jaye.
- [ ] Approved member turant Team app se login kar sake (Worker `/team/login` → approved).
- **Pass:** teeno sahi. **Fail:** button missing ya approve ke baad login na ho.

## T2 — Reject / hatane ka button hai + kaam karta hai (pending requests)
- [ ] Har pending request par "✕ Reject" button dikhe (Admin `index.html`, `api.teamReject`).
- [ ] Click par local reject + Worker POST `/team/reject` dono hon (Admin `main.js` `team-reject`
      IPC); status me "Rejected @username — request removed." aaye; record delete ho (Worker
      `team:user:*` + `team:pending:*` dono delete).
- **Pass:** dono sahi. **Fail:** button missing ya record bacha rahe.

## T3 — Approved members ki list + unhe hatane ka button
- [ ] Admin Team Approvals me APPROVED members ki alag list dikhe (naam + @username + kab approve hua).
- [ ] Har approved member par "✕ Remove" button ho → confirm dialog → Worker record delete
      (`/team/reject` ya naya `/team/revoke`) + local approved cache se bhi hat jaye → member ka
      aage login band ho jaye.
- **Pass (BUILT 2026-11-27 12:02 go-ahead):** Admin Team Approvals me APPROVED members ki alag list dikhti hai (naam + @username + kab approve hua) + har member par "✕ Remove" → confirm dialog → Worker `/team/revoke` + local delete → login band. Worker v3 draft file taiyar (`apex-telemetry-worker-v3.js`) — DEPLOY user khud karega; deploy hone tak list local-only + grey note. **Fail (2026-11-27 AUDIT):** approved list hi nahi hai — approve hote hi member UI se gayab ho jata hai; hatane ka koi rasta nahi. GAP — build karna hai.

## T4 — Kitne PCs par Team app chal raha hai (count)
- [ ] Admin Usage dashboard me "Unique PCs" count dikhe (Worker `GET /stats` → `uniquePCs`).
- [ ] Team flavour ke PCs alag gine ja sakein (per-PC `flavour: 'team'`).
- **Pass:** count + flavour sahi. **Fail:** count 0 dikhe jabki Team PCs chal rahe hon.

## T5 — Per-PC last-seen table
- [ ] Admin Usage me per-PC table ho: pcId (short), flavour, launches, lastSeen timestamp
      (Admin `index.html`, `s.lastSeen` map).
- [ ] Har Team launch par `POST /track {type:'launch'}` jaye (Team `main.js`
      `apexTelemetryLaunch()` on app ready).
- **Pass:** table me har Team PC dikhe. **Fail:** PC missing ya lastSeen purana atka ho.

## T6 — Live ACTIVE / BAND status
- [ ] Har PC ke saamne LIVE status dikhe — green "● ACTIVE" (abhi chal raha hai) ya grey
      "○ OFFLINE" (band hai).
- [ ] Status heartbeat par based ho (app chalte hue har 60s `POST /track {type:'heartbeat'}`),
      sirf launch time par nahi.
- **Pass (BUILT 2026-11-27 12:02 go-ahead):** har PC ke saamne LIVE status — green "● ACTIVE" / grey "○ OFFLINE" (Admin Usage table, Status column); heartbeat har 60s + quit par close event; Worker v3 `/stats` me per-PC status. Deploy hone tak renderer lastSeen fallback (<3 min → ACTIVE) dikhata hai. **Fail (2026-11-27 AUDIT):**
  heartbeat nahi hai — `/track` sirf launch + generate par fire hota hai; lastSeen timestamp se
  "abhi chal raha hai" pata nahi chalta. GAP — build karna hai.

## T7 — Changelog update se PEHLE dikhe (manual flow)
- [ ] Update available ho to Settings update box me "What's new in vX:" + point-by-point bullet
      list dikhe (Team `index.html` `apexFillUpdateBox` + `apexChangesHtml`, `update.json` `changes[]`).
- [ ] 4-second popup me bhi changes list dikhe (Team `index.html` `apexUpdatePopup`).
- [ ] Changes list remote `update.json` se aaye (max 20), khaali na ho.
- **Pass:** manual check + popup dono me list dikhe. **Fail:** list khaali ya missing ho.

## T8 — Changelog update se PEHLE dikhe (auto flow)
- [ ] Auto-update ON ho to bhi background download shuru hone se PEHLE member ko changes list
      dikhe (popup ya Settings box) — download silent shuru na ho.
- **Pass (BUILT 2026-11-27 12:02 go-ahead):** auto flow me bhi background download se PEHLE changelog popup dikhta hai (`apexAutoUpdShowChanges` — persistent, "Download Update" / "Later"); download sirf member ke click par shuru hota hai. **Fail (2026-11-27 AUDIT):** auto flow
  (`apexAutoUpdStartDownload`) download turant shuru karta hai — changes sirf Settings box me
  hain, member dekhe to dekhe. GAP — build karna hai.

## T9 — RED blinking "Update Latest Version" box (Team Settings)
- [ ] Team Settings → App Update section ke neeche RED box dikhe jab update available ho:
      "⚠ Update Available — Latest Version vX" + BLINK animation (CSS `@keyframes` blink).
- [ ] Update na ho to box dikhe hi nahi (hidden).
- [ ] Box sirf Team app me ho (Admin ka apna flow alag hai).
- **Pass (BUILT 2026-11-27 12:02 go-ahead):** Team Settings → App Update ke neeche RED box (`#apexUpdateLatestBox`, red border + blink animation) update available ho tab dikhta hai; na ho to hidden. Box sirf Team app me hai. **Fail (2026-11-27 AUDIT):** aisa box
  kahin nahi hai — `blink` ka 0 match hai Team `index.html`/`main.js` me. GAP — build karna hai.

## T10 — Update hote hi blink ruk jaye
- [ ] Update apply hote hi (naya version khulne par) red box hat jaye / blink ruk jaye —
      version check ke baad box hidden ho.
- [ ] Box tabhi wapas aaye jab usse naya version aaye.
- **Pass (BUILT 2026-11-27 12:02 go-ahead):** update apply hote hi (naya version khulne par) `apexFillUpdateBox` box ko hidden kar deta hai — blink ruk jata hai; box tabhi wapas aata hai jab usse naya version aaye. **Fail:** purana version hone par bhi blink chalta
  rahe, ya naye version me bhi box dikhe. (T9 par depend karta hai.)

## T11 — "Download Latest Version" button kaam karta hai
- [ ] Update available ho to Settings me "⬇ Download Latest Version" button dikhe
      (`btnDownloadUpdate`, update milte hi hidden se visible).
- [ ] Click par download ho + naya exe khule + purana app 1.2s baad band ho (Team `main.js`
      `apex-download-update` IPC → `shell.openPath` → `app.quit()`).
- [ ] Download fail ho to download page khule (fallback `api.openExternal`).
- **Pass:** click → download → naya version khula → purana band. **Fail:** button dikhe par
  click par kuch na ho, ya naya version na khule.
- **Note:** Code path poora hai, par live kabhi test nahi hua (remote abhi bhi 1.0.1 kehta hai —
  GitHub v1.0.2 release publish hone ke baad hi PC test possible hai).

## T12 — Auto-download ke baad "Restart & Update"
- [ ] Auto-update ON ho to naya version background me download ho (progress dikhe),
      poora hote hi "Restart & Update" popup aaye jo apne aap band NA ho.
- [ ] "Restart & Update" click par naya exe khule + purana 1.2s baad band ho (Team `main.js`
      `apex-open-update` IPC, `relaunched: true`).
- [ ] "Later" dabane par popup band ho, par agle launch par dobara prompt aaye.
- **Pass:** chaaro sahi. **Fail:** popup na aaye, ya click par naya version na khule.
- **Note:** Restart ke liye ek click by design hai (Mr Update rule #3) — poori tarah automatic
  restart user ke faisle ke bina mat banao.

## T13 — Update ke baad settings/keys bachi rahein
- [ ] Update ke baad Team app khule, login kaam kare, Groq/Gemini keys + settings bachi hon
      (same userData folder).
- [ ] Import-approved members ko dobara signup karna pade (by design — release notes me likho).
- **Pass:** login + keys dono sahi. **Fail:** update ke baad logout ho ya keys gayab hon.

## T14 — Team sirf Team exe download kare (cross-check, owner: Mr Update Agent)
- [ ] Team ke download path me Admin URL kabhi request na ho (Mr Update M1 — yahan sirf
      cross-check, fix Mr Update Agent karega).
- **Pass:** Team download me Admin URL 0 hits. **Fail:** ek bhi Admin URL hit Team se.

## T15 — Usage table me har PC ke saamne Username dikhe
- [ ] Admin Usage — All PCs table me PC ke baad Username column ho: logged-in team
      username `@username` dikhe (Team: session username; Admin PC: `@admin`).
- [ ] Username na ho to '—' dikhe (v3 Worker / purane launches — fallback, bug nahi).
- [ ] Username launch + heartbeat (har 60s) + close par Worker ko jaye
      (`POST /track {username}` — `apexTelemetryUsername()`); Worker v4 per-PC store
      kare + `GET /stats` me return kare.
- [ ] Password/hash kabhi na bheja jaye, na store ho — sirf username.
- **Pass (BUILT 2026-11-27 12:41 user request):** Username column dikhta hai (`@username`,
  na ho to '—'); launch/heartbeat/close sab username bhejte hain; Worker v4 draft file
  taiyar (`apex-telemetry-worker-v4.js`) — DEPLOY user khud karega; deploy hone tak sab
  '—' dikhenge (expected). **Fail:** username column missing, ya password/hash payload
  ya KV record me dikhe.

## T16 — GAP 5 next-launch auto-apply (BUILT 2026-11-28 00:00 user decision)
- [ ] Update download hone ke baad Team app me koi "Restart & Update" prompt/button na aaye —
      sirf next-launch notice (OK button, exe kholta nahi).
- [ ] Member jab app band karke dobara khole, tab naya version laga hua mile — koi click nahi,
      koi countdown nahi.
- [ ] Changelog popup (GAP 3) + Download click pehle jaisa hi rahe — sirf download-ke-baad ka
      restart step khatam hua hai.
- [ ] Pending update corrupt/missing ho to app normal khule (purana version), atakna nahi.
- **Pass (BUILT 2026-11-28, Mr Update Agent — update engine):** download ke baad restart
  prompt nahi; agle launch par naya version; corrupt pending par normal launch.
  **Fail:** restart prompt dikhe, ya agle launch par purana version hi khule, ya corrupt
  pending par app na khule.

## T17 — Settings ke bilkul last me "Latest Version" section dikhe (BUILT 2026-11-28 00:04 user order)
- [ ] Team Settings me sabse neeche, sab sections ke baad, "⬇ Latest Version" section ho —
      current version vs latest available version dikhe.
- [ ] Update available ho to "New Version Available: vX" saaf dikhe + "⬇ Download New Version"
      button dikhe; click par existing background-download flow chale (GAP 5: agle launch
      par auto-apply, koi Restart prompt nahi).
- [ ] Up to date ho to "You are on the latest version (vX)" dikhe, Download button hidden ho.
- [ ] Check na ho paya ho (offline/error) to "Latest version: unknown" + error dikhe — error
      chhupaya na jaye.
- [ ] GAP 4 red blink box waisa hi rahe (alag kaam: indicator vs version info — dedupe G3).
- [ ] Admin me ye section NA ho (Team-only) — Admin ka Settings waisa hi rahe.
- **Pass (BUILT 2026-11-28, Mr Team Agent):** section Settings ke last me hai; saare states
  sahi dikhte hain; Download button background download karta hai; GAP 4 blink box
  untouched; Admin untouched. **Fail:** section last me na ho, ya galat version dikhe, ya
  Download button GAP 3 changelog popup khole, ya blink box badla ho.

## T18 — v1.0.5 → v1.0.6 update flow, Team side (OPEN / UNCONFIRMED — bug nahi)
- [ ] Changelog popup dikhe (15 changes, v1.0.6) → Download click → download poora ho (115 MB).
- [ ] Download ke baad update agle LAUNCH par hi lage (GAP 5, T16) — turant apply na ho, koi
      Restart prompt na aaye.
- [ ] App band karke dobara kholne par version v1.0.6 dikhe.
- **Status (2026-11-28, OPEN/UNCONFIRMED):** Team PC par update click karne ke baad bhi version
  v1.0.5 dikh raha hai — ye abhi CONFIRMED bug nahi hai. Pehle check karo: kya download poora hua
  tha (115 MB), kya app band karke dobara khola gaya tha (GAP 5: apply sirf next launch par hota
  hai). Agar download adhura tha ya relaunch nahi hua to ye expected behaviour hai, bug nahi.
  **Fail:** download poora + relaunch ke baad bhi v1.0.5 dikhe → tab bug, Mr Update Agent ko
  escalate karo (engine uska area hai — G11).

## T19 — KNOWN GAP: "Latest Version" section me changes list nahi hai (NEXT-ROUND item)
- [ ] Team Settings "Latest Version" section me version + Download button dikhte hain (T17) —
      par changes list NAHI dikhti.
- [ ] Ye NEXT-ROUND item hai — is round me fix NAHI karna, sirf record karna hai.
- **Status (2026-11-28):** KNOWN GAP, fix pending next round. Changelog abhi sirf GAP 3 popup
  (auto flow) + App Update box (manual flow) me dikhta hai.

## Manual test (user — headless ka replacement nahi)
- [ ] Admin: pending member Approve karo → Team app se login karo → kaam kare.
- [ ] Admin: pending member Reject karo → dobara signup kar sake.
- [ ] Admin: approved member ko hatane ki koshish karo (T3 — abhi button hi nahi hai).
- [ ] 2 Team PCs chalao → Admin Usage me 2 unique PCs + per-PC lastSeen dikhe.
- [ ] Naya version publish karo → Team app me changelog + red blink box + Download button dikhe →
      update karo → blink ruke → naya version khule.

## T20 — ROUND 40 TEAM PARITY AUDIT (v1.0.11, 2026-11-28, Mr Team Agent)
- [ ] Team build me Round 40 ke saare features Admin jitne hon — same markers, same behaviour.
- [ ] Admin-only sections Team me leak na hon (Usage/telemetry panels, Worker Admin Key row, Team Approvals panel).
- [ ] Team login flow + Team Settings keys untouched (1 Gemini row, 1 Pixabay + 1 Pexels row).
- [ ] G10 ke 6 locked regions Team build me authorized hashes par hon.
- **Pass (AUDITED 2026-11-28, freeze `apex-freeze-20261126-r40`): GO — `apex-agents/team-parity/test.js`
  166 PASS, 0 FAIL** (`node test.js [adminDir] [teamDir]`, defaults live build dirs).
  Per-item: version 1.0.11 dono builds me; R40 ke saare 63 individual markers
  (OV1–OV5, EC1–EC17, LAY1–LAY12, GRID1–GRID7, STK1–STK3, MUS1–MUS14, BGR1–BGR9)
  count-identical Admin vs Team (index.html; main.js/preload.js families bhi identical;
  R40-EC lines set-identical); No.1 overlay z-index 3 + resize handles + 4 corners + shape
  buttons (Circle/Box/Frame/1:1); No.2 Reaction button gone (sirf R40-OV4 removal comments
  mention karte hain) + Add Media exactly 1x; No.3 ✓ Added badge + lock/hide/layer; No.4
  Ctrl+R speed preset 0.95 + pitch (`preservesPitch`); No.5 flip `scaleX(-1)` + `splitClip`;
  No.6 `scheduleTimelineBuild`; No.7/10 secMotion + secVideo exactly 1x each; No.8 CAP_PRESETS
  31 dono me, 23–31 identical (Purple Tag Box, Pink Neon Bold, Cyan Minimal, Yellow Keyword,
  Golden Bloom, Gold Neon Halo, Green Pop Keyword, Red Lead Accent, Yellow Lead Modern);
  No.14 Aa colour grid (`#6C2BD9` purpletag) + small-caps; No.11/12/13 grids + "Apply to all";
  No.9 stock panels + key rows + "No stock key saved" note dono me; No.15/16 music 7 tracks +
  SFX 10 files byte-identical team/ me; No.17 BG remove (3 files byte-identical) + spBgRemoveBtn.
  Admin-only leakage: 13 Admin-only ids (teamApprovalsSection/List/Refresh, teamAdminKeyInput/Save,
  teamApprovalsImport/PinRow/Status, hdrUsage, apexUsageBox, apexCentralUsageBox, admUsageRefresh,
  btnCentralUsageRefresh) + "Worker Admin Key" text + "Team Approvals" heading + startPoll —
  sab Team me 0. Team ka eklauta "Usage" hit ek comment hai (no usage UI in Team).
  Team-specific: team-auth.js byte-identical (md5 f22b91f2b6dc54c31dd671a2f323c4d5);
  team-login/team-signup IPC team main.js + preload.js me; Settings me exactly 1 Gemini row
  ("Gemini Backup Key (1)", geminiKeyInput x1, rows 2–4 ka koi trace nahi — hidden bhi nahi)
  + 1 Pixabay + 1 Pexels key row; Latest Version section Team-only (apexLatestVersionBox
  Team 2 / Admin 0; Admin ka ek "Latest Version" hit sirf shared Download button ka label hai).
  G10 Team: buildWindows 91011c28…, HOLD 33bdced6…, extendLastWindowToAudio 1aa61898…,
  placeImageFile b67663f9…, createCapCutDraft e8774a88…, preflight 50b0eac6… — sab authorized
  (g10-verify.py bhi GO). Feature agents ke apne tests bhi isi freeze par 100% PASS:
  overlay 108/108, core 112/112, grids 211/211, layout 123/123, stock 132/132,
  music-sfx 194/194, bg-remove 108/108.
- **Fixes: KOI FIX NAHI KIYA — koi Team-only gap mila hi nahi** (freeze team/ files untouched).
- **Notes / reported (fail nahi):** (1) `caption-preset/test.js` isi freeze par 243 PASS, 12 FAIL
  deta hai — 6 Admin + SAME 6 Team (T1a/T1b/T2-purpletag/T3-purpletag/T6b/T9-buildCapChunks):
  ye us test ki stale M26-era expectations hain (22 presets, purpletag→undefined, buildCapChunks
  hash 6816c5c0…), Team gap nahi — R40 ne presets 31 kiye, purpletag→#6C2BD9, buildCapChunks
  hash 2fbf0696… DONO builds me identical. Parity test isliye admin==team assert karta hai,
  stale hash nahi. Caption-preset test ka update uske owner ka kaam hai — yahan edit nahi kiya.
  (2) Trivial non-blocking note: `admin/assets/reality-3d/media-generation-reality-3d-1-1795867534.json`
  (Runway generation receipt, kisi code se referenced nahi) Team assets me nahi hai; music/sfx/
  bg-remove assets byte-identical hain. Copy nahi kiya — fix scope sirf team/index.html
  marker/row tha; coordinator decide kare agar byte-identical assets chahiye.
- **Limits (honest):** no Windows live test; no live API call (stock/music/SFX/BG-remove
  behaviour VM/file-level verified, real Electron run user ke PC par hoga).
- **Fail:** team-parity/test.js me ek bhi FAIL, ya upar koi Admin-only id Team me dikhe.

## T21 — ROUND 40 ADMIN APPROVALS AUDIT + INSTANT SIGNUP DISPLAY (v1.0.11, 2026-11-28, Round 40 worker)
- [ ] Admin Team Approvals audit: findings listed below, small safe fixes applied, big items left alone with reasons.
- [ ] NEW pending-meta poll: Admin polls Worker `GET /team/pending-meta` every 10s ONLY while the Team Approvals panel (Settings overlay `#groqSettings`) is open; a `seq` change fetches the full lists ONCE via existing `load()`; first sighting only sets the baseline.
- [ ] Fail-soft: v4.3 not deployed / non-200 / error → silently keep the 120s list poll, NO error toast, retry on the next 10s tick; "Last checked" hint shows the panel is live.
- [ ] 120s auto-poll, Refresh 3s countdown, and all G10-locked code untouched.
- **Pass (BUILT + VERIFIED 2026-11-28, freeze `apex-freeze-20261126-r40`): GO — `apex-agents/team-instant/test.js` 60 PASS, 0 FAIL** (`node test.js [adminDir] [teamDir]`, defaults live build dirs; run against the freeze). Team-poll re-run on the same freeze still 20 PASS, 0 FAIL (no regression). All 4 edited-file script blocks `node --check` OK; G10 hashes unchanged (`buildWindows` 91011c28…, `extendLastWindowToAudio` 1aa61898…, `placeImageFile` b67663f9…, `createCapCutDraft` e8774a88… both mains).
- **Files changed (freeze only — live builds, update.json, Drive, exes NEVER touched):**
  - `admin/index.html` — hint span :537 (R40-INST1); load token guard :8888–8892 + approved-side guard :8916 (R40-INST2); "Worker connected" note :8894 (R40-INST3); status-clobber guard :8895 (R40-INST4); Approve/Reject disable :8905/:8907, Remove disable :8929–8932 (R40-INST6); meta-poll block :8974–8993 (R40-INST7, incl. panel-open check :8979, last-checked :8980/:8988, fail-soft :8986/:8991, 10s `startMetaPoll` :8993); PIN-gate `_metaUnlocked` :8978 + unlock set :9021 (R40-INST10).
  - `admin/main.js` + `team/main.js` (byte-identical additions) — "Worker v2 is LIVE" comment :62 (R40-INST5); `team-pending-meta` IPC handler :299–314 (R40-INST8); approved-list error "Worker v3 not deployed yet?" → generic :358 (R40-INST5).
  - `admin/preload.js` — `teamPendingMeta` bridge :128 (R40-INST9). Team preload gains NO Admin APIs (no leak); Team index.html has 0 INST markers, 0 `startPoll`, 0 Approvals panel.
- **Audit findings — FIXED (one test check per fix):**
  - (1) Stale "Worker v2 connected" note → "Worker connected" (Worker is v4.2 now; no version number in UI any more).
  - (2) Stale approved-list error "Worker v3 not deployed yet?" → generic "showing this PC only." (same in the main.js header comment "Worker v2 is LIVE").
  - (3) `load()` clobbered success messages: after Approve/Reject/Remove/Import set the status text, the immediate `load()` overwrote it with `workerError`. Now `workerError` writes to the status line only when it is empty.
  - (4) `load()` race: 120s poll + manual Refresh + post-approve `load()` could overlap and a slow earlier response re-showed an already-approved member. Monotonic `_loadToken`; stale pending + approved responses ignored (vm-proved: slow u1 load loses to fast u2 load).
  - (5) Double-submit: Approve/Reject/Remove buttons stayed enabled during the in-flight request. Both row buttons now disable until the request finishes (failure re-enables; success re-renders). Vm-proved: double-click = 1 call each.
  - (6) Already-fixed before this task, verified not regressed: stale "20 seconds" copy (now "every 2 minutes" / "Auto-refresh every 2 minutes"); KV quota via Worker v4.2 + 120s poll.
- **Audit findings — CHECKED, NO BUG (no change):** empty pending state still loads the approved list (separate call); pending/approved merge dedupes by username; Import-from-file records enter the sync queue (`queueUpsert` in `team-auth.js` importPending) so the 60s retry pushes them to the Worker — local-only import is not a bug; member-side `pendingPoll` 20s is a single-record GET, not a list op (per R39, left alone); Usage Refresh buttons out of scope (R39 decision).
- **Audit findings — LEFT ALONE (deliberate, needs a decision elsewhere):** (a) `load()` still fetches both lists on every 120s tick even when Settings is closed — by design, quota-safe via the v4.2 cache; closing that would need a coordinator call. (b) No live end-to-end proof that a signup appears within ~10s — see Limits.
- **Meta-poll implementation (contract shape, not invented):** `GET /team/pending-meta` → 200 `{ok, seq, pendingCount, lastSignupAt, lastChangeAt}`. Renderer: `checkPendingMeta()` → `api.teamPendingMeta()` → new IPC `team-pending-meta` → main `apexTeamWorker('/team/pending-meta', {GET, admin:true})` → passthrough of all four fields, `{ok:false}` on not-configured / unreachable / non-200. Panel-open = `#groqSettings` overlay not `hidden` + `#teamApprovalsSection` present. Last-checked hint `#teamApprovalsLastChecked` shows e.g. "Last checked 2:41:03 PM · 1 pending". PIN-locked: hint still updates, but `load()` never fires behind the PIN gate (`_metaUnlocked`).
- **Limits (honest):** Worker v4.3 does NOT exist yet — no `apex-telemetry-worker-v4.3.js` on disk, v4.2 has no `/team/pending-meta` route — so the meta endpoint is UNTESTABLE live until v4.3 is deployed; until then the poll fails soft every tick (verified in vm: ok:false + rejected + missing IPC all silent, 120s poll keeps running). No Windows live test; no live Worker call (vm/file-level verified only; real Electron run on the user's PC pending).
- **Fail:** team-instant/test.js me ek bhi FAIL, ya 120s poll / Refresh countdown / G10 hash badla ho, ya Team build me koi INST marker / Approvals panel dikhe.

## T22 — ROUND 40 TEAM LOGIN: AUTO-LOGIN AFTER APPROVAL + FORGOT PASSWORD + SIGNUP EMAIL/OTP (v1.0.11, 2026-11-28, Round 40 worker)
- [ ] Auto-login: pending screen polls approval; on "approved" the app enters automatically ("Approved — welcome in!") ONLY when the locally stored pending username (this device/session, `localStorage apex_team_pending_user`) matches the approved user — never a different user, never with no pending session (fresh install). Any failure falls back to the normal login screen, never a dead screen.
- [ ] Forgot password: login screen "Forgot password?" → username + Gmail → OTP → new password → success → back to login ("Password changed — log in with your new password."). Errors mapped plainly: unknown username, email mismatch, wrong/expired OTP, too many attempts, rate-limited, email not configured.
- [ ] Signup Gmail + OTP: signup form has a Gmail field (client-side format validation) → Worker sends a 6-digit OTP → verify → signup completes as pending approval. Wrong/expired OTP shows an error + Resend; `email_not_configured` shows plainly, never a fake success. OTP is never displayed or logged.
- [ ] Fail-soft: Worker v4.3 endpoints missing (404 / non-200 / unreachable) → "This is not available yet — ask the admin." and old signup/login keep working — never a crash, never a hang.
- [ ] CONTRACT CORRECTION 2026-11-28 (Worker v4.3 finished): `/team/reset-password` does NOT accept plain `newPassword` (400 — Worker has no scrypt, plain passwords rejected everywhere). Real shape `{username, email, code, passwordHash, salt}` — 128-hex scrypt hash + 32-hex salt, hashed in main via `teamAuth.hashPassword` (the exact scheme signup/login use); the SAME pair is stored locally on success. Renderer sends the new password over IPC to main only, like signup/login; no plain password ever leaves main.
- **Pass (BUILT 2026-11-28, freeze `apex-freeze-20261126-r40`):** `apex-agents/team-login/test.js` **55 PASS, 0 FAIL** (`node test.js [adminDir] [teamDir]`, defaults the r40 freeze dirs; also re-run with explicit freeze args — 55/0). Static: gate HTML/JS + team-auth.js byte-identical Admin vs Team (G2 mirror — gate code is shared); 5 new IPC handlers + 4 Worker endpoints in both main.js files; preload 5 new entries both builds. Behaviour (vm, fake DOM + stubbed Worker): bad-email client error; OTP happy path → pending + stored session; wrong/expired OTP + resend; send-otp 404 → old signup; `email_not_configured` → no fake success; auto-login happy path enters app; auto-login failure → login screen; no stored session → no auto-login; forgot happy path + error mapping + 404 fail-soft with old login still working; login-pending stores the session. team-auth direct: email stored/verified, `setPasswordHash` (new password logs in, old does not, malformed hash rejected), `setApprovedAndSession` sets the session. Markers R40-LOGIN1..12 (gate 1–8, team-auth 9, main 10–11, preload 12). G10 GO (`g10-verify.py` vs r40 freeze: buildWindows `91011c28…`, HOLD `33bdced6…`, extendLastWindowToAudio `1aa61898…`, placeImageFile `b67663f9…`, createCapCutDraft `e8774a88…`, preflight `50b0eac6…` — all authorized).
- **Files changed (freeze only, never live builds / exes / Drive / update.json):** `team/index.html` + `admin/index.html` (gate HTML: Gmail field, OTP + forgot screens; gate JS: R40-LOGIN1–8), `team/main.js` + `admin/main.js` (R40-LOGIN10/11: 5 IPC handlers, OTP fail-soft helper, auto-login; Worker signup sync now carries the Gmail), `team/preload.js` + `admin/preload.js` (R40-LOGIN12: 5 entries), `team/team-auth.js` + `admin/team-auth.js` (R40-LOGIN9: `validateTeamEmail`, email stored on signup, `setEmailVerified`, `updatePassword`, `setPasswordHash`, `setApprovedAndSession`). No other files touched.
- **Limits (honest):** no live Worker call — OTP/forgot/auto-login against the real Worker v4.3 + a configured Resend key is still untested (stubbed responses only); no Windows live test; the different-username mismatch case is guard-level only (reachable in practice only via tampered localStorage — the guard refuses and falls back to login, verified statically as L41); Worker `/team/signup` now receives the Gmail, so the deployed Worker must accept/ignore the extra field.
- **Fail:** team-login/test.js me ek bhi FAIL, ya auto-login bina stored pending session ke chale, ya reset-password Worker body me plain `newPassword` dikhe.
- **CORRECTION 2026-11-28 14:52 PST — GMAIL OPTIONAL (user) — R40-LOGIN13 (follow-up worker):** Gmail is OPTIONAL at signup. Blank Gmail skips the OTP step entirely — signup completes exactly as before (old flow, pending approval); a Gmail that IS entered runs the OTP flow as built. Signup form now: Full name (was already present as "Name" — relabelled to "Full name", required server-side via `validateSignup`, stored on the member record + sent to the Worker as `name`), username, Gmail (optional, placeholder + hint copy), password + **Confirm password (ADDED — was missing; client-side mismatch error "Passwords do not match — type the same password in both fields.")**. Login: username + password only, no Gmail anywhere (verified, test L60). Forgot password: `email_mismatch` (incl. accounts with no Gmail on file) now shows exactly "No verified Gmail on this account — ask the Admin to reset your password." (was "That email does not match this account."). No change needed in `team-auth.js` / `main.js`: blank email was already accepted locally (`signup` only validates a non-blank email) and the Worker sync already sends `email: rec.email || ''` — the deployed Worker must accept a blank/missing email (separate Worker worker's job, v4.3 update). **Test: `apex-agents/team-login/test.js` 64 PASS, 0 FAIL** (was 55/55 — all old checks green; new L56 blank Gmail → no OTP + straight to pending, L57 whitespace-only Gmail treated as blank, L58 confirm mismatch, L59 forgot `email_mismatch` exact message, L60 login has no Gmail, L61/L62 R40-LOGIN13 markers, L63 blank-email signup stores name + empty email, L64 no full name rejected). Gate HTML/JS still byte-identical Admin vs Team (L19/L20); G10 GO re-verified (`g10-verify.py` vs r40 freeze). Files changed (freeze only): `team/index.html` + `admin/index.html` (gate only, R40-LOGIN13), `apex-agents/team-login/test.js`. Limits: no live Worker call — blank-email signup against the real Worker v4.3 is still untested until the Worker-side update deploys (stubbed responses only); no Windows live test.

## T24 — ROUND 40 VERSION NOTIFY BY GMAIL — ADMIN UI (v1.0.11, 2026-11-28, Round 40 worker, SCOPE NOTE 5B)
- [ ] Admin Settings → Team Approvals → "Notify Members — version update" section (Admin ONLY, Team build has zero trace): lists approved members WITH a verified Gmail — name/@username + verified Gmail + checkbox each, "Select All" at the top; members without a verified Gmail are NOT listed, with the note "N members have no verified Gmail — they cannot be notified by email".
- [ ] "Send update notification" button sends the checked members to Worker POST `/team/notify-update` with the Admin key (same mechanism as approve/reject) + current version + current download link; after sending, per-member results render (sent ✓ with time, or skipped + reason) and sent status is recorded locally so it survives reload; button disabled while a send is in flight; sent members unchecked after success (no accidental double-send).
- [ ] Fail-soft: Worker endpoint missing (v4.3 not deployed, 404) or Resend not configured (`email_not_configured`) → the plain error is shown ("Resend is not set up yet — add the API key as the Worker secret RESEND_API_KEY"), never a crash, never a fake success.
- **Pass (BUILT + VERIFIED 2026-11-28, freeze `apex-freeze-20261126-r40`): GO — `apex-agents/team-notify/test.js` 56 PASS, 0 FAIL** (`node test.js [adminDir] [teamDir]`, defaults live build dirs; run against the freeze). Static (25 checks N1–N25): section + all ids in Admin only, Team 0 hits (index + preload), markers R40-NOTIFY1–12 in place, hook + filter + Select All + send + error mapping + persistence, NO hardcoded version/link in the notify code, version/link sourcing, email carried through the approved-list chain, team-auth byte-identical + notify IPC handlers byte-identical Admin vs Team, G10 all 6 regions authorized in BOTH builds. Behaviour in vm (fake DOM + stubbed api, 17 checks B1–B17): prefill v1.0.11 + downloadUrlAdmin; list shows only verified-Gmail members (2 of 5 in the fixture, 3 excluded + exact note); Select All checks/unchecks + row uncheck clears it; send posts exactly `{usernames:["alice","eve"], version:"1.0.11", downloadUrl:<downloadUrlAdmin>}`; sent ✓ with time + skipped ✕ with reason render; sent member persisted in `localStorage apex_team_notify_last` (sentAt + version) and unchecked after send; "Last notified … · v1.0.11" stamp on re-render; button + Select All disabled during an in-flight send and re-enabled after; 404 → plain v4.3 message, nothing persisted; `email_not_configured` → exact Resend message, no fake success; no selection → no Worker call. Real `team-auth.js` (required in Node, 2 checks A1–A2): `listApproved` returns email + `emailVerified` for verified and unverified members. Regression re-runs on the same freeze: team-instant 60/0, team-login 64/0, `g10-verify.py` GO. (team-poll re-run: 19/1 — P10 only, PRE-EXISTING: it asserts main.js byte-identical to the r38-fix freeze, which already fails on the R40 freeze before this work — 394 diff lines from R40-INST5 + R40-LOGIN10/11; the notify additions are a subset of that diff, not the cause.)
- **Files changed (freeze only — live builds, update.json, Drive, exes NEVER touched):**
  - `admin/index.html` — Notify HTML :550–560 (R40-NOTIFY1); approved-list hook :8978 (R40-NOTIFY12: `renderTeamNotify(a&&a.approved)` — the SAME approved list `load()` already fetches, no extra Worker list call); notify JS block :9032–9127 (R40-NOTIFY2 filter/render, R40-NOTIFY3 Select All, R40-NOTIFY4 send + disable, R40-NOTIFY5 error mapping, R40-NOTIFY6 localStorage persist).
  - `admin/main.js` + `team/main.js` (byte-identical additions, :378–415) — `team-notify-info` IPC (R40-NOTIFY8) + `team-notify-update` IPC (R40-NOTIFY7); approved-list Worker merge email passthrough :450 (R40-NOTIFY11).
  - `admin/preload.js` — `teamNotifyInfo` + `teamNotifyUpdate` bridges :141–142 (R40-NOTIFY9). Team preload gains NO Notify APIs (no leak).
  - `admin/team-auth.js` + `team/team-auth.js` (byte-identical) — `listApproved` carries `email` + `emailVerified` :275 (R40-NOTIFY10). No other files touched. All edited script blocks `node --check` OK.
- **Version + download link sourcing (exact):** version = `APEX_VERSION` = `app.getVersion()` = the app's own `package.json` version (1.0.11) — reached in the renderer via `api.getAppInfo()` (`info.version` in `buildTeamApprovals`) and via the `team-notify-info` IPC; it is never hardcoded anywhere in the notify code (test N18 asserts no `1.0.11`/`1.0.7`/`github.com` literal in the notify block). Download link = `downloadUrlAdmin` from `apexUpdateConfig()` — userData/update.json override else the BUNDLED `update.json`, the same file the updater reads — returned by `team-notify-info` and prefilled into an EDITABLE text field, so Admin can correct a stale bundled link. Note: the bundled `update.json` in this freeze still says **1.0.7**, so the prefilled link currently points at the v1.0.7 Admin asset until the release-time refresh rewrites it to 1.0.11 — the editable field is the cover for that.
- **Data gap found + fixed in this task (report to coordinator):** the approved-members list as fetched carried NO email fields at all — `team-auth.js listApproved()` returned only name/username/approvedAt and the main.js Worker merge dropped `email`/`emailVerified` — so the spec's "filter client-side to emailVerified" was impossible without a payload change. Fixed minimally in-region: `listApproved` + Worker merge now carry `email` + `emailVerified` (never hashes). Residual dependency: a Worker-only member appears in Notify ONLY if the deployed Worker `/team/approved` returns `email` + `emailVerified` for it — if v4.3 omits them, such members stay excluded + counted (safe direction, but the Worker worker should confirm the field is returned).
- **Spec question (no code change made):** the brief says the download link is `downloadUrlAdmin` (the Admin exe asset), yet the email goes to TEAM members — if the intended link is the Team asset (`downloadUrl`), that is a one-line change in `team-notify-info` + the renderer prefill. Left as specified (`downloadUrlAdmin`, editable field).
- **Limits (honest):** no live Worker call — the real send against Worker v4.3 + a configured Resend key is still untested (stubbed responses only; the main.js handler's 404/`not_available` mapping and sent/skipped passthrough are statically verified, not live-run); no Windows live test; the `team-notify-update` IPC handler itself was not vm-executed (Electron main process — same as the approve/reject handlers it mirrors). No API key value anywhere in any file.
- **Fail:** team-notify/test.js me ek bhi FAIL, ya Team build me koi NOTIFY marker/section dikhe, ya version/download link kahin hardcode ho, ya G10 hash badla ho.

## T25 — ROUND 40 SHOW/HIDE PASSWORD TOGGLE — TEAM GATE SCREENS (v1.0.11, 2026-11-28, Round 40 worker, SCOPE NOTE 6)
- [ ] Every gate password field has a show/hide eye toggle: signup `teamGatePass` + `teamGatePassConfirm`, login `teamGateLoginPass`, forgot-reset `teamGateResetPass`. Eye button (`👁` / `🙈`, `type="button"`) sits inside the end of its field; click toggles that field `password` ↔ `text` only.
- [ ] Toggling never clears the value, never submits the form (`type="button"` + `preventDefault`), never moves focus away (focus returns to the field, caret at end); toggle state is per-field; default is hidden (`type="password"`).
- [ ] Dynamically shown fields work too: one delegated click listener on `#teamLoginGate` (not per-button wiring), so the reset panel — which only appears after the OTP step — has a working toggle.
- [ ] Display-only: validation/submit behaviour exactly as-is; OTP code fields, Profile section fields, and Settings key rows have NO toggle (other workers' regions).
- **Pass (BUILT + VERIFIED 2026-11-28, freeze `apex-freeze-20261126-r40`):** `apex-agents/team-showhide/test.js` **47 PASS, 0 FAIL** (`node test.js [adminDir] [teamDir]`, defaults live build dirs; run against the freeze). Static (S1–S23): markers R40-SHOW1–6 exactly once each in both builds; each of the 4 fields wrapped with its own eye button (default 👁 / "Show password"); CSS (wrapper relative, toggle absolute, input padded); ONE delegated gate listener; gate HTML block byte-identical Admin vs Team (md5 `c45f746942d53d25a98a75bb33b0710a`) + gate JS block byte-identical (md5 `fdc073eb68e60e3077c5c388b4bdb6c6`); no toggle on OTP/Profile/key fields (`data-show-target=` exactly 4); R40-LOGIN markers intact (25 each); submit handlers still read the same field values; main.js has zero SHOW markers (index.html-only); G10 spot `createCapCutDraft` authorized hash `e8774a88…`. Behaviour in vm with a stubbed DOM (B1–B10): toggle on → text + 🙈 + "Hide password", value kept, `preventDefault`; toggle back → password + 👁; toggling login leaves the other 3 hidden; focus returns to the field with caret at end; a field+button added AFTER wiring still toggles (delegation); non-toggle clicks change nothing; unknown target fails silently. Regression re-runs on the same freeze: team-login 64/0, `g10-verify.py` GO (all 6 regions authorized in both builds).
- **Files changed (freeze only — live builds, update.json, Drive, exes NEVER touched):**
  - `team/index.html` + `admin/index.html` (gate only, byte-identical gate blocks) — CSS :402 (R40-SHOW1); signup password wrap :418 (R40-SHOW2), confirm wrap :420 (R40-SHOW3); login wrap :426 (R40-SHOW4); forgot-reset wrap :461 (R40-SHOW5); toggle fn + delegated listener :9015 (R40-SHOW6, Team; :9343 Admin). No other files touched.
  - `apex-agents/team-showhide/test.js` (new).
- **Scope gap found (report to coordinator, NO code change made):** the brief says the forgot-reset screen has "new password + confirm", but the shipped gate (T22) has NO confirm-password field on the reset screen — only one new-password field (`teamGateResetPass`) plus the 6-digit OTP code field. The toggle covers the one real password field. Adding a confirm field would change validation behaviour, which this display-only task must not do — if a reset-confirm field is wanted, that is a T22 follow-up, not this task. The OTP code fields (`teamGateOtpCode`, `teamGateResetOtp`) were deliberately left without toggles: they are 6-digit codes, not passwords.
- **Limits (honest):** no Windows live test (vm/file-level verified only; real Electron run on the user's PC pending); the eye icon renders as the 👁/🙈 glyph — on a PC without emoji font support it may show as a box, in which case the `aria-label`/`title` ("Show/Hide password") still names the action.
- **Fail:** team-showhide/test.js me ek bhi FAIL, ya kisi gate password field par toggle na ho, ya toggle karne par value badle / form submit ho / focus field se hat jaye, ya Profile/key field par toggle dikhe, ya G10 hash badla ho.

## T23 — ROUND 40 TEAM PROFILE SECTION + CHANGE PASSWORD + SHOW/HIDE (v1.0.11, 2026-11-28, Round 40 worker, SCOPE ADDITION 2 + follow-up Notes 6+7)
- [ ] Team Settings → "Profile" as the LAST item (after the Latest Version section): photo (upload/change, images only, stored ONLY on this PC — never uploaded, no avatar storage on the Worker), Name (editable, saves locally immediately + syncs to the Worker), Username READ-ONLY (plain text, never an input — it is the login key), Gmail OPTIONAL + "Verify" → OTP → VERIFIED badge.
- [ ] No Gmail → no badge + plain note: "Forgot Password needs a verified Gmail. Without one, ask the admin to reset your password." Changing to a different Gmail clears the badge until the new one is verified.
- [ ] Change Password (Note 7, DECIDED 2026-11-28 14:59 PST): current + new + confirm, separate from the forgot-password OTP flow; same scrypt scheme as signup/login (128-hex hash + 32-hex salt, fresh salt); Worker POST `/team/change-password {username, currentPasswordHash, newPasswordHash, newSalt}`; missing endpoint → "not available yet", nothing changes; success → "Password changed", stays logged in.
- [ ] Show/hide password eye toggle (Note 6) on the 3 Profile password fields only (current/new/confirm) — login/signup/forgot fields untouched.
- [ ] Fail-soft everywhere: any new Worker endpoint missing (v4.3 not deployed, 404/non-200/unreachable) → plain "not available yet — ask the admin" / "will sync when the Worker is updated", local edits never lost, never a crash. OTP never displayed or logged. No password/hash/OTP value in any file.
- **Pass (BUILT 2026-11-28, freeze `apex-freeze-20261126-r40`):** `apex-agents/team-profile/test.js` **82 PASS, 0 FAIL** (`node test.js [adminDir] [teamDir]`, defaults the r40 freeze dirs; also re-run with explicit freeze args — 82/0). Static: Profile last in Team Settings (after Latest Version, no heading after it), Admin Settings has 0 Profile markers/ids; username is a `<span>`, no username input in the section; markers R40-PROF1..16; 5 IPC handlers + 3 Worker endpoints (`/team/update-profile`, `/team/set-email`, `/team/change-password`) in both mains; preload 5 entries both builds; team-auth.js byte-identical Admin vs Team (G2). Behaviour (vm, fake DOM + stubbed apexAPI): load fills fields + ✓ VERIFIED badge + verified forgot note; no Gmail → no badge + plain note; name save synced + 404-kept-local with sync note; Gmail change clears badge; OTP happy path (send purpose `profile` → verify → set-email → badge) + wrong/expired/not-configured/404 paths; photo pick → data URL → saved local-only + shown in Profile and in the header next to the username; non-image rejected. Main IPC handlers vm-run with the REAL team-auth.js + stubbed Worker: save-name/set-email bodies carry the local scrypt hash (no plain password), 404 keeps the local edit; set-email refuses unverified/different addresses; change-password verifies current locally, POSTs `{username, currentPasswordHash, newPasswordHash, newSalt}` with a fresh salt, stores the SAME pair locally (new password logs in, old does not, session intact), wrong current / 404 change nothing. team-auth direct: getProfile/updateProfileName (session + approved cache follow; empty/>60 rejected — a >60-char name is REJECTED, not truncated, fixed after the test caught a silent truncate)/setVerifiedEmail/setProfileAvatar. G10 GO (`g10-verify.py` vs r40 freeze: buildWindows `91011c28…`, createCapCutDraft `e8774a88…` — all authorized). Regression: `team-login/test.js` still 64 PASS, 0 FAIL.
- **Files changed (freeze only — live builds, update.json, Drive, exes NEVER touched):**
  - `team/index.html` — Profile HTML :530–546 (R40-PROF1, photo/name/username/Gmail/OTP rows; Change Password block :538–543, R40-PROF14/15); Profile JS :9264–9467 (R40-PROF2 load/render, R40-PROF3 name, R40-PROF4 Gmail OTP, R40-PROF5 photo, R40-PROF6 badge/forgot note, R40-PROF7 fail-soft, R40-PROF8 header avatar, R40-PROF14 change password :9432–9459, R40-PROF15 eye toggle :9424–9430). Admin `index.html` untouched (no Profile UI).
  - `team/main.js` + `admin/main.js` (byte-identical profile blocks) — R40-PROF10/11 :269–323 (4 IPC handlers, `/team/update-profile` + `/team/set-email` via `apexTeamOtpCall` fail-soft; `team-send-otp` purpose passthrough :218; `team-verify-otp` also stores the just-verified address via `setVerifiedEmail`); R40-PROF13 :324–360 (`team-profile-change-password`, POST `/team/change-password`, wrong-current/404 guards, local `setPasswordHash` on success).
  - `team/preload.js` + `admin/preload.js` — R40-PROF12 :120–126 (4 entries), R40-PROF16 :127–128 (`teamProfileChangePassword`).
  - `team/team-auth.js` + `admin/team-auth.js` (byte-identical) — R40-PROF9 :85–160 (`getProfile`, `updateProfileName`, `setVerifiedEmail`, `setProfileAvatar`) + exports :364–367.
- **Decisions / notes for the coordinator:** (1) New-password-equals-current is REFUSED with an explicit warning ("New password is the same as the current one — pick a different password.") — read as "warn, do not block silently" = warn loudly, not silently; if the user meant "warn but allow it", that is a one-line change (drop the check in renderer + main `password_same_as_current` guard). (2) Profile `team-profile-get` uses the Team session username only — a member can never edit another member's profile; Admin flavour gets `not_available`. (3) Avatar cap is a ~750 KB data URL (1,000,000 chars) — larger photos are refused with a plain message; the photo is also shown as a 28px circle next to the Logout button in the header.
- **Limits (honest):** no live Worker call — `/team/update-profile`, `/team/set-email`, `/team/change-password` against the real Worker v4.3 are still untested (stubbed responses only; the v4.3 endpoint shapes are the brief's contract, not yet confirmed live); no Windows live test; the Profile UI is Team-only by design (Admin members use the Admin flow, not this section).
- **Fail:** team-profile/test.js me ek bhi FAIL, ya Profile section Team Settings me last me na ho, ya username input ban jaye, ya Admin Settings me Profile dikhe, ya change-password Worker body me plain password dikhe, ya G10 hash badla ho.
- **Note:** this T23 sits after T24 in the file because the T24 (Notify) worker appended first in parallel; the number was still free when this section was written.

## T26 — ROUND 40 ADMIN MEMBER LIST: LAST ACTIVE + VERSION + CSV EXPORT (v1.0.11, 2026-11-28, Round 40 worker, SCOPE NOTES 6+7)
- [ ] Approved-members list: every member shows last active (relative time — "just now" / "5m ago" / "2h ago" / "3d ago") + app version ("v1.0.11"), with the exact last-seen timestamp on hover (title). Unknown → "Last active — · Version —", never a crash.
- [ ] Pending list: same last-active + version line where heartbeat data exists (a pending member's Team app heartbeats while they wait), "—" when unknown.
- [ ] Last active + version come from the EXISTING heartbeat data — Worker GET /stats per-PC rows {username, lastSeen, appVersion}, joined by username (newest PC wins when a member has 2 PCs); fetched via the existing api.getTelemetryStats() (no new IPC, no new Worker endpoint). Admin's own PC is excluded from member matching.
- [ ] "Export members CSV" button in the Admin Approved section downloads apex-members-<YYYY-MM-DD>.csv with the exact header username,name,gmail,status,last_active,version; Gmail ONLY when emailVerified is true (unverified / no Gmail → empty cell); last_active is the ISO timestamp (empty when unknown); version is the app version (empty when unknown); RFC4180 quoting; built from the already-loaded lists (no re-fetch); download via the app's established download() anchor+Blob pattern. No password/hash/salt/key ever in the CSV.
- [ ] CSV button + activity columns are Admin-only: ZERO trace in the Team build.
- [ ] Fail-soft: /stats down / missing IPC / missing helper → columns show "—", lists still render, export still works from the loaded lists; empty member list → "No members to export yet.", no download.
- **Pass (BUILT + VERIFIED 2026-11-28, freeze `apex-freeze-20261126-r40`): GO — `apex-agents/team-members/test.js` 51 PASS, 0 FAIL** (`node test.js [adminDir] [teamDir]`, defaults live build dirs; run against the freeze). G10 GO (`g10-verify.py` vs r40 freeze: buildWindows `91011c28…`, HOLD `33bdced6…`, extendLastWindowToAudio `1aa61898…`, placeImageFile `b67663f9…`, createCapCutDraft `e8774a88…`, preflight `50b0eac6…` — all authorized). Regression: `team-instant/test.js` still 60 PASS, 0 FAIL on the same freeze; `team-poll/test.js` 19 PASS, 1 FAIL — the single fail is P10 (main.js byte-identical to the r38-fix freeze), PRE-EXISTING and unrelated: the r40 freeze main.js already carries other R40 workers' handlers (R40-INST8, R40-LOGIN10, R40-NOTIFY7, R40-RSD2) and this task never touched main.js.
- **Files changed (freeze only — live builds, update.json, Drive, exes NEVER touched; team/ untouched):**
  - `admin/index.html` ONLY — Export button + status span :597 (R40-MEM7); MEM helpers :9008–9083 (R40-MEM1 rel-time/lookup/activity line+title, R40-MEM6 PC map from /stats + in-place span refresh, R40-MEM4 CSV cell/filename/verified-Gmail/builder, R40-MEM5 export from loaded lists); `load()` :9085 guarded `try{ refreshMemberPcMap(); }catch(e){}` (R40-MEM6) + `_lastPending` :9090 / `_lastApproved` :9116 (R40-MEM5); pending row activity span :9100 (R40-MEM3, guarded try/catch); approved row activity span :9126 (R40-MEM2, guarded try/catch); CSV button wiring :9171 (R40-MEM5). All 4 inline script blocks `node --check` OK. (Line numbers re-verified after the append — another parallel worker added ~46 lines above in the shared freeze.)
- **Audit result — NO Worker change needed for the version, NO heartbeat change needed (verified, not assumed):** main.js `apexTelemetrySend` ALREADY sends `appVersion: APEX_VERSION` (= package.json via `app.getVersion()`, never hardcoded) on launch/heartbeat/generate, and `apexTelemetryClose` too (both mains); the DEPLOYED Worker v4.2 `/track` ALREADY stores `appVersion` per PC and `/stats` ALREADY returns it per PC (verified in `apex-telemetry-worker-v4.2.js`). So the version column works as soon as any Team PC heartbeats on v1.0.11 — nothing for the Worker worker to add. **Gap for the coordinator (NOT a blocker):** deployed v4.2 `/team/approved` returns NO email/emailVerified (v4.3 file adds them) — until v4.3 deploys, Worker-sourced members carry no Gmail, so their CSV Gmail cells are empty (fail-soft, correct per the verified-only rule); locally-known verified Gmails still export.
- **Guards added after the test caught them (regression protection):** (1) `load()`'s first line calls `refreshMemberPcMap()` inside try/catch — a standalone-extracted `load()` (as team-instant's harness does) no longer throws ReferenceError. (2) Both row activity-span insertions are wrapped in try/catch — a missing helper can never wipe the whole list render (caught live: without the guard the pending `.then` rejected and the list went empty). team-instant L1/L-SETUP failed on the unguarded version and pass (60/0) on the guarded one; team-members L7 locks the guard in.
- **Limits (honest):** no live Worker call — last-seen/version against the real deployed Worker v4.2 + a real Team PC heartbeat is still untested (stubbed /stats responses only); no Windows live test; a member who has never launched the Team app after approval shows "—" until their first heartbeat (expected); the CSV reflects the lists as last loaded (120s poll / Refresh), not a live re-fetch by design.
- **Fail:** team-members/test.js me ek bhi FAIL, ya CSV button / activity span Team me dikhe, ya CSV me unverified Gmail aa jaye, ya password/hash/salt/key CSV me dikhe, ya load() stats-down par lists na dikhaye, ya G10 hash badla ho.
