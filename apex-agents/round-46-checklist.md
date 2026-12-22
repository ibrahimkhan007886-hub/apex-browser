# ROUND 46 CHECKLIST — v1.0.17 (KV HEARTBEAT FIX, FREE)

**User order 2026-11-29 15:00 PST** — tapped "Heartbeat fix karo (free)". Run in background, do NOT wait for the user.
Coordinator: this session. Speed matters, but NEVER skip the 3 clean passes or verification.

## BACKGROUND
Cloudflare Workers KV free tier: 1,000 PUT ops/day. The app sent a heartbeat every 60s and the Worker does `kv.put(pcKey)` on EVERY heartbeat → ~1,440 PUTs/day per PC. Limit was exceeded 2026-11-29 → PUTs 429 until auto-reset 2026-11-30 00:00 UTC (= 2026-11-29 4:00 PM PST). Reads still work; only writes fail. **KV PUT quota note: /track live PUT tests before 16:00 PST return 429 (expected — quota, NOT a product fail). After 16:00 PST they must return 200.**

## SCOPE — KEPT (only this)
1. **App heartbeat 60s → 30 min (1,800,000 ms)** in `apexTelemetryStartHeartbeat()` in BOTH builds' main.js (Admin line ~743, Team line ~735). Open/close writes ALREADY exist — launch fires at createWindow (Admin ~945, Team ~937), close fires at `app.on('before-quit')` (Admin ~972, Team ~964) — verify the wiring, do NOT duplicate it. Update the HEARTBEAT comment block (60s → 30 min, <3 min → <35 min).
2. **ACTIVE thresholds → ~35 min (2,100,000 ms):**
   - (a) Worker v4.3 line 549 (`< 180000`) → `< 2100000`. Deploy as Worker **v4.4** (copy v4.3 → v4.4, change ONLY version strings + threshold). Verify live GET / returns 4.4 and /stats shows ACTIVE for a heartbeat < 35 min old. All other Worker behavior identical.
   - (b) Admin index.html — THREE spots, all → 2,100,000 ms: usage-table fallback (line ~10255, `<180000`), `teamMemberPillState` (line ~10361, `d<120000`), `refreshAdminStats` active count (`d<120000`). Team index.html has NO pill/usage thresholds (verified: only unrelated 120s image timeouts) — nothing to change there.
   - **Pill correctness (design decision, in scope):** `teamMemberPillState` / `refreshAdminStats` must ALSO respect the Worker's `status` — a closed app (close write → online=false → /stats status OFFLINE) must show "Last seen X", not "Active now", even within 35 min. `_memberPcMap` stores `status` from /stats; active iff `d < 2100000 AND pc.status !== 'OFFLINE'`. (Before this fix the pill ignored status entirely — it would have shown Active for 2 min after a close; with 35 min that lie would last 35 min.)
3. **Live probes:** heartbeat interval reads 30 min in source; launch/close wiring present in both main.js; Worker live = 4.4 with 35-min ACTIVE threshold (verified on live /stats data — a PC with lastHeartbeat 3–35 min old must show ACTIVE); Admin pill shows ACTIVE for a heartbeat < 35 min old and OFFLINE after a close write. No other behavior changes.

## SCOPE — REMOVED (do NOT build)
1. Ink saturation −20% — STILL DEFERRED (user did NOT choose it). No Style Match, lock file, Master Prompt, STYLES, or asset change.
2. Character stability — CANCELLED by user 14:15. No fixed-character text.
3. Render-99% fix — awaiting user answers. Nothing.
4. Do NOT touch `apexTeamSyncTimer` (60s, Team pending-sync poll — a different thing, not telemetry heartbeat) or the Admin 120s approvals poll.

## DESIGN (locked by coordinator 2026-11-29 15:00 PST)
- main.js (both builds): only `setInterval(..., 60000)` → `setInterval(..., 1800000)` in `apexTelemetryStartHeartbeat()` + HEARTBEAT comment update. Launch/close wiring already exists — verified, not duplicated.
- Admin index.html: 3 threshold edits (above) + `_memberPcMap` gains `status`; pill + active-count gain `pc.status !== 'OFFLINE'` guard.
- Worker v4.4: version strings 4.3 → 4.4 (header line 3 + line 110 + GET / line 452) + line 549 threshold 180000 → 2100000. Diff vs v4.3 must show ONLY those lines.
- Math: 30-min heartbeat = 48 PUTs/day/PC; 5 PCs = 240/day vs 1,000 limit. Launch (3 PUTs) + close (1 PUT) + generate (3 PUTs each) stay as-is — generate PUTs only happen when the user actually generates.
- Test scaffolding: run-all.js (R46-M1..M7) + verify-asar-r46.js (from r45, version 1.0.17 + R46 markers) + probe-p46-heartbeat.js (new). g10-verify.py: buildWindows untouched → V6 hash stays (verify, do not change). g10-verify.py is coordinator-owned — checkers must NOT edit it.
- Files touched: Admin main.js + Team main.js + Admin index.html + Worker v4.4 (new file) + deploy-worker-v44.py (new). No Team index.html, no lock/Master-Prompt/STYLES, no asset changes.

## PROCESS
- Evidence: ~/workspace/r46-diag/. Build dir: ~/workspace/r46-build/. Freeze: ~/workspace/apex-freeze-20261126-r46/ (cp -r from LIVE sources; verify file counts).
- 3 CONSECUTIVE clean passes. Each pass = harness GO + G10 GO + asar verify + live probes (probe-p46-heartbeat both builds + Worker live 4.4 check + admin-settings) + 8 checkers GO, 0 page errors. Any fail → fix it yourself, restart the pass count.
- Clear /tmp + set TMPDIR on workspace disk before building (R41 lesson). Build Admin → Team SEQUENTIALLY. Verify asar contents + bundled update.json/package.json = 1.0.17 in both exes.
- GitHub release v1.0.17 via PAT helper; update.json push via github push-files (staging /tmp/apex-update-push/update.json from ~/workspace/your_files/apex-update.json); Drive upload PRIVATE ONLY, NO sharing (links only on the user's fresh yes — that step stays with the parent).

## STATUS
- [x] Checklist written
- [x] Fix script applied (both builds + Worker v4.4 file) + diff vs v4.3 verified (only version/threshold lines) — SEE NOTE 1: v1 script had a read-modify-write bug, only the LAST edit per file survived; v2 completed all edits, independently grep-verified
- [x] Worker v4.4 deployed + live verified (GET / = 4.4, /stats ACTIVE threshold on live data) — /stats invariants hold (0.4-min PC ACTIVE; 39.5-min+ OFFLINE); the +4min timing proof is a separate one-time script, post-16:00 PST only
- [x] probe-p46-heartbeat.js written + dev-run expectations pinned — probe n1 15/29 FAIL (caught the v1 bug); probe n2 29/30 PASS (only C3, list-cache lag — SEE NOTE 3)
- [x] run-all.js (R46-M1..M7) + verify-asar-r46.js updated; G10 V6 verified unchanged (TODO: run g10-verify.py in pass n1)
- [ ] Freeze created ~/workspace/apex-freeze-20261126-r46/
- [x] PASS n1 (harness + G10 + asar + probes + 8 checkers, 0 page errors) — DONE: coordinator harness 485/0/27, G10 GO, asar 263/0, probes Admin p1 30/30 + Team p1 20/20; all 8 checkers GO (Studio Pro, Video, Image Prompt, Audio, Upload, Update, Image to Video, Team)
- [x] PASS n2 (same, consecutive) — DONE: coordinator harness 247/0/9 + 238/0/18, G10 GO, asar 263/0, probes Admin p2 30/30 + Team p2 20/20; 8/8 checkers GO (Upload, Team, Video, Image to Video, Audio, Update, Image Prompt, Studio Pro)
- [ ] PASS n3 (same, consecutive) — IN PROGRESS: coordinator checks green (harness 247/0/9 + 238/0/18, G10 GO, asar 263/0, probes Admin p3 30/30 + Team p3 20/20); 8 checkers re-spawned (marker-only briefs)
- [ ] Freeze + version bump 1.0.17 + Admin build + Team build (sequential)
- [ ] GitHub release v1.0.17 + update.json push (live verified)
- [ ] Drive upload PRIVATE (no share) — IDs recorded
- [ ] Final report to parent (MD5s + sizes + release id + commit SHA + Drive IDs + Worker live version + pass counts)

## NOTES
- NOTE 1 (2026-11-29 ~15:10 PST, probe n1 caught it): fix-r46-heartbeat.py v1 had a read-modify-write bug — edit() re-read the file from disk on EVERY call, so only the LAST edit per file survived the write. Survived v1: main.js interval (both builds) + Admin refreshAdminStats. LOST v1: main.js HEARTBEAT comment (both builds), Admin usage-table fallback, _memberPcMap status, pill comment + threshold. Fixed by fix-r46-heartbeat-v2.py (read once, all edits in memory, write once) — all edits now in, independently grep-verified: both main.js comment 1x + interval 1x + 0x old 60s; Admin index.html `d<2100000&&pc.status!=='OFFLINE'` 2x, usage fallback 1x, old pill 0x, old fallback 0x, _memberPcMap status 1x; node --check OK both main.js. LESSON for future rounds: a fix script must verify its OWN writes by re-reading the file after write (or the probe must run before the script is declared done) — the script's "OK" prints proved nothing.
- NOTE 2 (probe fixes, same session): (a) vm sandbox needs `__dirname: BASE` — apexTelemetryConfig uses path.join(__dirname,'telemetry.json') OUTSIDE its try block, so a missing __dirname threw and apexTelemetrySend silently swallowed it (B3/B5/B6 calls=0 in n1). (b) Worker live checks in the probe use curl via child_process, NOT fetch — Electron's fetch cannot do TLS in this VM (NSS handshake failure); curl reaches the Worker fine (GET / = 4.4 confirmed via curl).
- NOTE 3 (probe n2 29/30 PASS, resolved in n3 30/30 PASS): only C3 failed in n2 — /track heartbeat PUT returned 200 but the test pc was not in the immediately-following GET /stats. Cause CONFIRMED: /stats uses cachedList with LIST_CACHE_TTL_MS = 300000 (5 min, Worker line 224) + KV list eventual consistency — a brand-new pcId appears only after the cache TTL. After 240s the n2 pc appeared ACTIVE in /stats (uniquePCs 6→8); at 23:17:31 UTC it was 4.5 min old and STILL ACTIVE — live proof the 35-min threshold works (old 3-min rule would say OFFLINE). Fix applied: C3 polls /stats every 30s up to 6 min; probe timeout raised 300s→600s. Probe n3 (Admin) 30/30 PASS, Team n1 20/20 PASS.
- NOTE 4 (one-time timing proof + QUOTA 500 finding): ~/workspace/r46-diag/verify-worker-threshold-timing.py — RUN ONLY AFTER 16:00 PST (00:00 UTC): heartbeat PUT -> poll /stats ACTIVE -> wait 4 min -> STILL ACTIVE (proves threshold > 3 min) -> close PUT -> OFFLINE at once. Runtime ~10 min. QUOTA FINDING 2026-11-29 23:20 UTC (15:20 PST): live /track PUTs that returned 200 at 23:12/23:16 now return HTTP 500 "error code: 1101" while GET / and GET /stats still return 200 — the 1,000/day KV PUT cap was reached in between; the Worker's kv.put throws on quota and there is no try/catch around it, so Cloudflare surfaces it as 500, NOT a clean 429. Probe C3 now treats pre-reset 429 OR 500 as quota-deferred (expected, not a fail); post-reset it must be 200 or it is a real FAIL. The timing script is the post-reset proof and must run before the final report claims the live PUT path verified.
- NOTE 5 (arrived during R46, NOT in scope): user locked INK TIMECODE RULE v3 FINAL 15:14 PST (MIN 3s / MAX 5s for Ink + History + Psychology 2D; close at first dot/comma after 3s; fallback he/she/and then capital word; merge only if total ≤5s) — ships in v1.0.18 (Round 47) AFTER v1.0.17 completes; builds never run in parallel; awaiting user's lock tap. Also: Ink window-count complaint (15:04, 141 vs expected ~200) + #1-24 14.7s run-on (15:07) + STICK ANCIENTS channel name locked (handle @StickAncients) — all parent-chat items, not R46.
- NOTE 6 (harness): R46 checks are M1..M7 (7, not 6 — launch + close are separate checks).

- NOTE 7 (PASS n1, harness concurrency race — NOT a product fail): the Studio Pro checker (GO for its area: 13/13 harness, all markers, no R46 leak, timecode intact) reported its admin harness run as 225 PASS / 1 FAIL on VID-F-D1 (missing /tmp/capcut-layers/proj-admin/images/scene-32..36.jpg), while the coordinator's own serial runs were 247/0/9 (admin) and 238/0/18 (team). ROOT CAUSE: capcut-layers/gen.js line 43 does fs.rmSync on the SHARED fixture dir /tmp/capcut-layers/proj-<build> then recreates 61 images — 8 checkers running the harness concurrently delete/recreate the same fixture mid-run. Coordinator's serial runs are the authoritative harness result; checkers were told to classify a concurrent VID-F-D1 as ARTIFACT, not FAIL. PROCESS FIX for passes n2/n3: checkers do marker/static checks only; the coordinator runs the harness + draft test SERIALLY itself.

## RESULTS (filled as they land)
- PASS n1 coordinator checks: harness freeze/admin 247 PASS 0 FAIL 9 SKIP GO; freeze/team 238 PASS 0 FAIL 18 SKIP GO (combined 485/0/27); G10 GO (V6 a53d88b10aeb19710efa17de7bbae4a9); asar verify pre-build 263 PASS 0 FAIL; live probes Admin p1 30/30 PASS, Team p1 20/20 PASS (C3 quota-deferred pre-reset)
- PASS n1 checkers: Studio Pro GO — Update GO — Image to Video GO — Mr Team GO — Image Prompt GO — Video GO — Audio GO — Upload GO (8/8 GO; details in NOTE 7 + handoffs)
- PASS n2: coordinator harness 247/0/9 + 238/0/18; G10 GO; asar 263/0; probes Admin p2 30/30 + Team p2 20/20 — 8/8 checkers GO (Upload, Team, Video, Image to Video, Audio, Update, Image Prompt, Studio Pro)
- PASS n3: coordinator harness 247/0/9 + 238/0/18; G10 GO; asar 263/0; probes Admin p3 30/30 + Team p3 20/20 — checkers: Studio Pro GO, Upload GO, Image to Video GO, Team GO (Worker live 4.4, /stats 0 violations; 16-min-old probe pc ACTIVE), Audio GO (38 voices, banned guard clean), Video GO (G10 independently GO), Image Prompt GO (R45 rule intact, ink asset MD5 matches) (7/8), 1 pending (Update)
- PASS n1: —
- PASS n2: —
- PASS n3: —
- Post-build asar verify: —
- Admin exe: — B, MD5 —
- Team exe: — B, MD5 —
- GitHub release: id —, URL —
- update.json commit: —
- Drive (private): Admin —, Team —
- Worker live: version —, /stats ACTIVE threshold verified —
