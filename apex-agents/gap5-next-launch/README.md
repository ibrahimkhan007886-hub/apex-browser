# GAP 5 — Next-Launch Auto-Apply (BUILT 2026-11-28)

User decision 2026-11-28 00:00 PST: 2 options me se **"Next launch par auto-apply"**
chuna gaya (30s countdown nahi). User ke shabd: "Agli baar khulte hi: kuch nahi
hoga abhi. Member jab app band karke dobara kholega, tab naya version laga hua
milega. Koi button, koi countdown nahi. Asa kr do."

## Old flow (Team)

Launch + 4h check → GAP 3 changelog popup → member "Download Update" → background
download (`apex-download-update-bg`) → success par **"Restart & Update" popup**
(`apexUpdRestartPopup`) → click par `apex-open-update` (naya exe kholo + purana
1.2s baad band).

## New flow (GAP 5)

1. Changelog popup (GAP 3) + Download click — **waisa hi, chheda nahi**.
2. Background download poora hote hi **koi Restart prompt nahi**. Download sirf
   electron-store me pending record karta hai: `apexAutoUpdatePending`
   `{version, path}` — fresh download + already-downloaded dono paths.
3. Renderer sirf ek notice dikhata hai (`apexUpdNextLaunchPopup`): "Update vX
   downloaded — it will be applied automatically the next time you open the app."
   Sirf OK button, exe kholta nahi.
4. Agle launch par, **window khulne se PEHLE**, `apexApplyPendingUpdate()` pending
   update apply karta hai: naya exe launch (`shell.openPath`) + purana app band
   (`app.quit()`). Member ko kuch dabana nahi, koi countdown nahi.
5. Member update download karke app band kiye bina kaam karta rahe to purana version
   chalta rahta hai — koi force nahi. Do updates ek ke baad ek aayein to latest
   pending hi apply hoti hai (har successful download pending overwrite karta hai).

## Guards (fail-safe — koi loop nahi, app kabhi atakti nahi)

- Pending version current version se **NEWER** honi chahiye (`apexVerNewer`) — naya
  version khud ko dobara launch nahi karega, isliye relaunch loop impossible hai.
- File maujood + size > 0 + `.exe` honi chahiye; warna pending clear + normal launch.
- `shell.openPath` fail ho to pending **+ dedupe** dono clear (agle check par fresh
  download) + normal launch.
- Pending record malformed ho (path/version missing) to normal launch.

## Admin vs Team (report me saaf)

- **Team:** poora flow upar jaisa — changelog → download → next-launch notice →
  agle launch par auto-apply.
- **Admin:** renderer me auto-update flow hai hi nahi (na toggle, na background
  download, na restart prompt kabhi tha). Admin manual flow unchanged: Settings →
  "Download Latest Version" → download + turant apply (user-initiated, 2026-11-26
  ka flow). Shared engine (`main.js`) dono builds me byte-identical hai — agar
  Admin renderer kabhi background download call kare to pending-apply wahan bhi
  kaam karega.
- `apex-open-update` IPC handler **retained** hai (preload exposure + harness
  UPD-M3) — auto flow ab use nahi karta; koi caller nahi bachta.

## Files changed

- `patch.py` — fail-closed patcher (main.js 6 anchors × 2 builds, Team
  index.html 4 anchors; restart popup brace-matched replace).
- `test.js` — focused test (real `apexApplyPendingUpdate` vm me + renderer
  behaviour + G10 md5).
- `run-all.js` — UPD-M6..M9 naye markers.
- `../mr-update/CHECKLIST.md` — M3 rewritten (GAP 5), M7 naya.
- `../mr-update/AGENT.md` — rules 2–3 updated (Restart prompt → next-launch).
- `../mr-update/NEVER-AGAIN.md` — GAP 5 entry.
- `../mr-team-agent/CHECKLIST.md` — T16 naya (GAP 5 → BUILT).
- `../mr-team-agent/NEVER-AGAIN.md` — GAP 5 "NOT built" → BUILT.

## Verification

- **Focused test: `test.js` — 78/78 PASS** — real `apexApplyPendingUpdate` vm me:
  newer apply (openPath + delete + quit), same/older/missing/zero-size/non-exe →
  no apply + stale cleared, openPath fail → pending+dedupe cleared + no quit,
  no pending → false, malformed → false, double update → latest wins; bg handler
  pending dono paths me; whenReady gate; manual download untouched; G10 md5
  freeze r32 se unchanged (5 functions).
- **Harness v2 `--both`: 328 PASS, 0 FAIL, 12 SKIP — GO** (322 + 6 naye UPD-M6..M9;
  SKIP 12 = by-design Admin-only/Team-only markers).
- **Regressions, sab green:** panels 88/88, Studio Pro 36/36, Edge 92/92, merge
  61/61 + draft 10/10, guard 52/52, render-speed 59/59, project-switch Team 29/29
  + Admin 28/28, team-gaps 61/61, usage-username 43/43, groq-429 122/122,
  transition 100/100, caption 143/143.
- `node --check` dono main.js clean.

## Honest gaps

- **Live PC test pending** — asli proof user/member ke PC par: update download karo
  → koi Restart prompt nahi → app band karke dobara kholo → naya version laga hua
  mile. Headless/vm proof only.
- Ye fix **source me hai, kisi built exe me nahi** — Round 33 me jayega (Round 32
  already built + shared hai).
- Test me 2 false starts the (test bugs, code bugs nahi): `extractFn` se `async`
  keyword chhoota tha; `makeStubs` `app` return nahi karta tha — dono fix karke
  78/78 green.
- `capcut-layers/gen.js` bare run (bina args) `path` TypeError deta hai — pre-existing
  usage requirement hai (harness use args ke saath chalata hai, draft test exit 0);
  is patch se koi lena-dena nahi.
