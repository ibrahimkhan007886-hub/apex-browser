# Team Settings — "Latest Version" section at the bottom

User order 2026-11-28 00:04 PST: "new version ka model dikhna chahiye team ke
setting app me last me niche" — the new version must be visible at the very
bottom of the Team app's Settings.

## What was built (Team `index.html` ONLY — Admin + `main.js` untouched)

Settings (`.settings-card`) ke bilkul last me, `#apexAdminSection` ke baad:

- Heading `⬇ Latest Version`
- `#apexLatestVersionBox` — version text
- `#btnDownloadLatestVersion` ("⬇ Download New Version") + `#latestVersionStatus`

Render function `apexFillLatestVersionSection(r)` runs via a wrapper on the
EXISTING `apexFillUpdateBox` — no new check mechanism is built. The result of
the existing check (launch + every 4h auto-check, manual "Check for Updates")
is reused. States:

| Check result | Section shows | Download button |
|---|---|---|
| `null` (no check API) | Latest version: unknown — update check not available in this build. | hidden |
| `r.error` | Current vX · Latest version: unknown — update check failed: `<error>` (error NOT hidden) | hidden |
| `!r.configured` | Current vX · Latest version: unknown — no update URL configured. | hidden |
| `updateAvailable` | Current vX · Latest vY — **New Version Available: vY** | visible (if download URL exists) |
| up to date | Current vX · Latest vY — you are on the latest version. | hidden |

Download button calls the EXISTING `apex-download-update-bg` flow
(`api.downloadUpdateBg`, GAP 5: download → auto-apply on next launch, no
Restart prompt). It does NOT open the GAP 3 changelog popup (that is the
auto-flow's; this is a manual Settings click → direct download). After a
successful download the button hides and the status reads "Downloaded — new
version will be applied automatically the next time you open the app."; a
re-render keeps that state. Failure keeps the button visible with
"Download failed: … — try again." Fallback when the bg IPC is missing:
`apexDoDownload` (same flow as the existing Settings Download button).

GAP 4 red blink box (`#apexUpdateLatestBox`) is untouched — it is the
update-available INDICATOR, this section is version INFO (dedupe G3).
Admin has NO equivalent section (Admin's `apexUpdateBox` + Download button
unchanged) — Team-only by user order.

## Files

- `patch.py` — fail-closed patcher (2 anchors, exactly once each; race guard
  re-checks file md5 before writing — GAP 5 agent was editing the same file
  in parallel; patch applied cleanly, GAP 5 markers verified intact after).
- `test.js` — focused test, 61/61 PASS.
- `README.md` — this file.

## Verification

- Focused test `test.js`: **61/61 PASS** — real render/download functions run
  in vm (all 5 states, download success/fail/no-URL, bg fallback, wrapper
  calls original + section, no new check mechanism, GAP 4 intact, Admin
  untouched, G10 md5s, GAP 5 intact).
- Harness v2 `--both`: **340 PASS, 0 FAIL, 16 SKIP — GO** (TEAM 25 PASS —
  M16..M19 new).
- Regressions: panels 88/88, Studio Pro 36/36, Edge 92/92, merge 61/61 +
  draft 10/10, guard 52/52, project-switch Team 29/29, team-gaps 61/61,
  usage-username 43/43, groq-429 122/122, transition 100/100, caption 143/143,
  gap5-next-launch 78/78 — all 0 FAIL.
- render-speed: **90 PASS, 2 FAIL — known environmental flake, NOT this
  patch.** Both failures are the live-bench checks
  ("live combined patched shape ran", "live slow path: gate bailed at probe")
  failing on `Failed to connect to the bus: /run/dbus/system_bus_socket`
  (this VM has no dbus socket; headless Electron cannot launch the bench).
  The identical failures were already reported by the caption-preset agent
  (56/59) and the groq-429 agent (56/1 first run) BEFORE this patch existed,
  and this patch touches no render code (all static render checks pass).
- G10 CapCut/timing: 5/5 md5 unchanged in BOTH builds (freeze r30 baseline).

## Honest gaps

- Live PC test pending — real proof is on the user's PC: open Team Settings,
  scroll to the bottom → "Latest Version" section shows current vs latest;
  pick each state (available / up-to-date / offline) and check the Download
  button behaviour.
- This fix is in source only — rides into **Round 33** (Round 32 v1.0.4
  already built/shared without it).
- Manual "Check for Updates" failure path only updates `#updateStatus`
  ("Check failed — try again."); the section keeps its previous state — the
  auto-check (launch + 4h) covers the error state via `apexFillUpdateBox(null)`.
