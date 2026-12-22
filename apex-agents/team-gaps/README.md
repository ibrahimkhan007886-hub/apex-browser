# TEAM GAPS BUILD — GAP 1–4 (2026-11-27, user go-ahead 12:02 PST)

User: "ab update wala kaam karwa do" — Mr Team Agent audit ke 5 gaps me se GAP 1–4
banao. **GAP 5 (fully-auto restart) NOT built** — design decision pending
(30s countdown vs apply-on-next-launch), user se alag se aayega.

## Kya bana

### GAP 1 — Approved member hatana (CHECKLIST T3)
- **Worker v3** (`~/workspace/your_files/apex-telemetry-worker-v3.js`, NEW file —
  v2 file untouched): `GET /team/approved` (admin-only) + `POST /team/revoke`
  (admin-only). Revoke = record delete (reject jaisa), login band. Health check
  ab `version: 3` kehta hai.
- **team-auth.js** (dono builds, identical): `listApproved(store)` (hash kabhi
  leak nahi karta) + `revoke(store, username)`.
- **main.js** (dono builds): IPC `team-approved-list` (local + Worker merge,
  username se dedupe) + `team-revoke` (local + Worker, team-reject jaisa pattern).
- **Admin preload.js**: `teamApprovedList` + `teamRevoke` expose kiye.
- **Admin index.html**: Team Approvals section me "Approved members" list +
  har member par "✕ Remove" → `confirm()` dialog → revoke → status text +
  list reload. Worker v2 abhi bhi deployed ho to approved list sirf local
  dikhegi + grey note "Worker v3 not deployed yet" (fail-soft, kabhi khaali nahi).
- Note: Worker-only approved member (kabhi local nahi aaya) ka revoke tabhi
  kaam karega jab Worker v3 deploy ho — usse pehle "User nahi mila" aayega.

### GAP 2 — Live ACTIVE / BAND heartbeat (CHECKLIST T6)
- **main.js** (dono builds, shared telemetry code): `apexTelemetryHeartbeat()`
  (`POST /track {type:'heartbeat'}`), `apexTelemetryClose()` (quit par
  `{type:'close'}`, `keepalive: true`, best-effort), `apexTelemetryStartHeartbeat()`
  (60s `setInterval`, double-start guard). `createWindow()` me launch ke baad
  start; `app.on('before-quit')` par close event.
- **Worker v3**: `/track` ab `heartbeat` + `close` accept karta hai. PC record
  me `lastHeartbeat` + `online` fields. Heartbeat launch count nahi badhata.
  `/stats` har PC par `status: 'ACTIVE'` (<3 min heartbeat, online) / `'OFFLINE'`
  deta hai. Close par turant OFFLINE; heartbeat expiry (3 min) backstop hai.
  Purane records (bina heartbeat) ke liye fallback: recent `lastSeen` (<3 min)
  → ACTIVE.
- **Admin index.html** `fillCentralUsage`: Usage table me **Status** column —
  green `● ACTIVE` / grey `○ OFFLINE`. Renderer me bhi wahi 3-min fallback hai
  (purana Worker v2 ho to bhi kaam kare).
- pcId anonymous hi hai — username se link nahi kiya (user ka privacy decision).

### GAP 3 — Changelog AUTO flow me bhi PEHLE (CHECKLIST T8)
- **Team index.html**: naya `apexAutoUpdShowChanges(r)` — persistent popup
  (4s me band nahi hota) jisme "What's new" point-by-point list +
  "⬇ Download Update" + "Later" buttons.
- `apexAutoUpdStartDownload(r)` ab sirf gate hai — download se PEHLE popup
  dikhata hai; asli download `apexAutoUpdDownloadNow(r)` me gaya (purana body
  unchanged). Member "Download Update" dabaye tabhi download shuru hota hai;
  "Later" par kuch nahi hota — agle check (4h / next launch) par popup dobara
  aayega. Download fail hone par purana fallback (`apexUpdatePopup`) waise hi.
- Manual flow (auto OFF) unchanged — wahi 4-second popup + Settings box.

### GAP 4 — RED blinking "Update Latest Version" box (CHECKLIST T9, T10)
- **Team index.html**: CSS `@keyframes apexBlink` + `#apexUpdateLatestBox`
  (red border `#ff3b30`, dark red bg, blink 1.1s). Box element Settings →
  App Update section ke neeche, default `hidden`.
- `apexFillUpdateBox(r)` me wiring: update available ho to box dikhe +
  "Latest Version vX" text; up-to-date / error / not-configured ho to hidden —
  update lagte hi blink ruk jata hai (T10). Box sirf Team app me hai (Admin me
  nahi — T9).

## Files
- `patch.py` — fail-closed patch script (har anchor exactly once per file;
  G10 CapCut/timing untouched, freeze-diff se verified).
- `test.js` — focused test (61 checks, niche).
- `README.md` — ye file.

## Verification
- **Focused test: 61/61 PASS** (`node test.js`) — Worker v3 real logic (KV stub):
  signup → approve → approved list → revoke → list khaali → login blocked;
  heartbeat → ACTIVE, close → OFFLINE, stale PC → OFFLINE, launch count stable,
  401 bina admin key, v2 generate event unchanged. team-auth real module:
  listApproved/revoke/login-block. Wiring: saare markers + `node --check`.
- **Harness v2 `--both`: 278 PASS, 0 FAIL, 8 SKIP — GO** (pehle 270/10).
  TEAM: 17 PASS, 7 SKIP (SKIP sirf by-design Admin-only/Team-only markers).
  M7/M8/M9 SKIP→PASS; M10/M11/M12 naye.
- **Regressions:** panels 88/88, Studio Pro 36/36, Edge 92/92, merge 61/61 +
  draft 10/10, guard 52/52, render-speed 59/59 (pehli run 56/1 — known
  parallel-load fps flake, dobara run par 59/59), project-switch Team 29/29 +
  Admin 28/28.
- **G10:** CapCut/timing code untouched — Round 30 freeze se diff me 0
  CapCut lines. Diff sirf intended files/regions me (Admin index 32 lines,
  main.js 52, preload 2, team-auth 24; Team index 32, main.js 52, team-auth 24).

## Worker v3 — DEPLOY STEPS (user khud karega, Cloudflare dashboard)
1. File: `~/workspace/your_files/apex-telemetry-worker-v3.js` (v2 file mat chhedo).
2. Cloudflare Dashboard → Workers & Pages → `apex-telemetry` → Edit code →
   poora v3 file paste karo → Deploy.
3. Settings → Variables: `APEX_ADMIN_KEY` pehle se set hai (v2 wala hi) — koi
   naya secret nahi chahiye. KV binding `TELEMETRY_KV` wahi rehta hai.
4. Verify: Worker URL browser me kholo → `version: 3` dikhe. Phir Admin app
   → Settings → Team Approvals → approved list me Worker members dikhenge;
   Usage me Status column live hoga.
5. **Deploy hone tak:** app v2 ke saath gracefully chalta hai — approved list
   local-only + grey note; heartbeat Worker 400 karega (ignored, app chalta
   rahega); Status column lastSeen fallback se dikhega.

## Honest gaps (live test pending)
- **Worker v3 deploy nahi hua** (user action) — isliye approved-list Worker
  merge, revoke-of-Worker-only-member aur live ACTIVE/BAND ka PC test pending hai.
- **GitHub v1.0.2 publish PARTIAL hai** (parent note 2026-11-27 12:10): user ko
  github.com par release v1.0.2 banana hai (dono exes attach). **Ye gaps
  Round 31 me ride karenge → v1.0.3 publish karna hoga, v1.0.2 overwrite nahi.**
- Update flow (Download button, Restart & Update, auto-download) ka live PC
  test abhi bhi GitHub release ke baad hi possible hai (remote 1.0.1).
- GAP 5 (fully-auto restart) NOT built — design decision pending.
- `spSetAudio` (Studio Pro) leak + saved-project reopen restore — pehle se
  known, is build ka scope nahi (G11, Mr Studio Pro area).
