# USAGE USERNAME COLUMN — notes (2026-11-27 12:41 PST, user screenshot request)

Admin Usage — All PCs table me har PC ke saamne uska USERNAME dikhna chahiye —
kaun login hai (user 1/2/3/4/5). Abhi sirf anonymous pcId dikhta hai
(1f0d12b0-5c5d… team, 5db24bd2-048e… admin).

## Diagnosis
- pcId anonymous tha by design (user ka privacy decision, 2026-11-25/26) — ab
  user ne khud haa kar diya username dikhane par (screenshot + "is me kis
  username ka hai login btana chahiye").
- Sender side: Team app `/track` bhejta tha (launch + heartbeat + close) par
  username kabhi nahi bhejta tha. Login state main process me maujood hai
  (`teamAuth.getSession(store)`; Admin flavour par username `'admin'`).
- Worker side: v3 PC record `{flavour, appVersion, lastSeen, launches,
  lastHeartbeat, online}` — username ke liye koi field nahi thi.
- UI side: Admin `fillCentralUsage()` table me PC / Type / Launches / Last seen
  / Status — Username column nahi thi. Team me Usage UI hai hi nahi (Admin-only).

## Changes (patch.py — fail-closed, har anchor exactly once)
- **main.js (dono builds, identical):** naya `apexTelemetryUsername()` —
  Admin → `'admin'`; Team → session username; login nahi → `''` (field omitted).
  `apexTelemetrySend()` payload + `apexTelemetryClose()` payload me username
  judta hai (launch + heartbeat + generate + close). Telemetry comment update:
  username sirf Usage table ke liye jata hai; password/hash KABHI nahi.
- **Worker v4 draft** `~/workspace/your_files/apex-telemetry-worker-v4.js`
  (20,783 bytes; v3 file untouched, md5 verified): `/track` `username` accept
  kare (same `validUsername` rule; invalid/missing → ignore, existing rakhe);
  per-PC record me `username` store; `GET /stats` har PC ke saath `username`
  return kare; health check `version: 4`. v3 ke saare endpoints unchanged.
  **DEPLOY NAHI KIYA — Worker user khud deploy karega.**
- **Admin index.html:** Usage table me naya `Username` column (PC ke baad):
  `@username` dikhe, na ho to `—` (v3 Worker / purane launches — fallback).
- **Harness:** TEAM-M13 (Username `<th>`, Admin only), TEAM-M14
  (`apexTelemetryUsername` ×3, dono builds), TEAM-M15 (`@` prefix + `—`
  fallback, Admin only).

## Deploy steps (user action)
1. Cloudflare Dashboard → Workers & Pages → `apex-telemetry` → Edit code →
   `apex-telemetry-worker-v4.js` ka poora content paste → Deploy.
   (`APEX_ADMIN_KEY` wahi, KV binding `TELEMETRY_KV` wahi.)
2. Verify: Worker URL kholo → `version: 4` dikhe.
3. Uske baad Team/Admin apps ke naye launch/heartbeat se username aane lagega
   (Round 31 build me aayega — v1.0.3 publish).

## Verification
- Focused test `test.js`: **43/43 PASS** — Worker v4 real logic KV stub se
  (launch→stats username, heartbeat bina username ke preserve kare, alag user
  overwrite kare, close username rakhe + OFFLINE, admin 'admin', bina username
  ke '', invalid username ignore, password/hash hostile body kabhi store na ho,
  v3-era record → '', v3 endpoints unchanged) + wiring (helper/payload/close,
  column order, fallback, Team me column nahi, syntax, ESM parse) + G10.
- Harness v2 `--both`: **282 PASS, 0 FAIL, 10 SKIP — GO** (TEAM 21 PASS, 9 SKIP
  by design; pehle 278/8 — M13/M14/M15 se +4 PASS/+2 SKIP).
- Regressions: panels 88/88, Studio Pro 36/36, Edge 92/92, merge 61/61 +
  draft 10/10, guard 52/52, render-speed 59/59, project-switch 29/29 + 28/28,
  team-gaps 61/61. G10 CapCut/timing untouched (diff vs Round 30 freeze).
- Docs: Mr Team Agent CHECKLIST.md T15 + NEVER-AGAIN.md entry.

## Honest gaps
- **Worker v4 deploy nahi hua** (user action) — deploy ke baad hi username
  dikhega; usse pehle sab '—' (expected).
- **Purane launches ka username nahi aayega** — sirf naye launch/heartbeat se
  (Round 31 build + v4 deploy ke baad).
- **Live PC test nahi hua** — asli proof user ke PC par: Admin Usage me har PC
  ke saamne @username dikhe.
- Rides into Round 31 → v1.0.3 publish (v1.0.2 overwrite nahi karna).
- NOTE (2026-11-27 12:45, memory worker): MEMORY.md se is kaam ki line ek baar
  delete ho gayi thi (worker ne RENDER SLOWER REPORT line se replace kar diya)
  — line restore kar di gayi hai; render-slower report alag kaam hai, isse
  chheda nahi gaya.
