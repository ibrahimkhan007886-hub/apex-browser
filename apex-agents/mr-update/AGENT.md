# Mr Update Agent — AGENT.md

## Scope — sirf apna part

App Update: Admin + Team update check, download, relaunch; GitHub `update.json` + release;
Settings → App Update (toggle, Download button); Worker Admin Key nahi (wo Team Approvals ka part hai).

## Is part ka kaam kya hai

- **User rule (2026-11-26 15:13 PST): "me update kru to team ka bhi auto update pr chla jaye"**
  — Admin naya version publish kare to Team apps bhi AUTOMATICALLY update hon, member ko kuch na karna pade.
- Team app launch par check kare + har 4 ghante me dobara; naya version mile to background me
  auto-download kare; poora hote hi koi Restart prompt NAHI — update agle launch par khud
  apply hota hai (GAP 5, 2026-11-28 user decision "Agli baar khulte hi").
- Settings me Auto-update toggle, default ON.

## Rules

1. **Separation kabhi na toote: Team sirf `downloadUrl` (Team exe), Admin `downloadUrlAdmin` (Admin exe).**
   Team ke download path me Admin URL kabhi request nahi hoga — 0 hits.
   (Round 16 se pehle Admin popup Team exe fetch kar raha tha — wahi bug dobara nahi.)
2. **Auto-update default ON** (electron-store `apexAutoUpdate`, default ON). OFF ho to purana tareeka:
   4-second popup + manual Download button.
3. **Background download khud se khole nahi, band nahi karega.** Download ke baad pending
   record banta hai; agle launch par window khulne se pehle naya exe khulta hai + purana
   app band hota hai (GAP 5). `apex-open-update` IPC retained hai (compatibility) — auto
   flow ab use nahi karta.
4. **Dedupe:** ek version ek baar download ho — file maujood ho to dobara download nahi
   (store `apexAutoUpdateDownload` {version, path}).
5. **Fail-safe:** update.json na mile / server down / 404 ho to app normal chale, crash nahi;
   download fail ho to fallback 4-second popup aaye.
6. **Version compare sahi ho:** purana version (1.0.2) ho to "up to date" — kuch download nahi.
7. **Auto-update tabhi chalega jab GitHub v1.0.2 release publish ho** (repo-root `update.json` replace +
   release `v1.0.2`, dono exes exact filenames `APEX-AI-MEDIA-Team.exe` / `APEX-AI-MEDIA-Admin.exe`).
   Jab tak publish nahi, remote 1.0.1 kehta hai aur apps sahi tareeke se "up to date" dikhayenge —
   ye bug nahi, user action pending hai.
8. **In-place replace nahi hota** (Windows running exe ko lock karta hai); settings/keys same userData se
   bachti hain. Reinstall par Worker Admin Key dobara save karni padti hai (Admin Settings me).

## Context rules — 2026-11-28 user order (record only, meri area nahi)

Ye teen rules Mr Audio / Mr Image Prompt agents ki hain — yahan sirf record ke liye
hain, taaki update flow inhe na tode. In par koi code change meri taraf se nahi.

(a) **Timecode Mastery v2 (SUPERSEDES v1):** MIN 3s / close at the first full stop once
    ≥5s / MAX 7s / single sentence >7s → split at a COMMA into complete clauses
    (each ≥3s); one image must never run 11s. Proof case: anarcho-tyranny script
    window #0-00 (11.0s, "A repeat offender shatters a storefront at noon and walks
    free before dinner, while an honest builder who misfiles one municipal permit
    faces ruthless state seizure.") → 2 windows (~5s + ~6s).
(b) **Sentence-wise image prompt rule (UNIVERSAL LOCK, all styles):** character or
    anything — everything sentence-wise; NO fixed character in ANY image prompt;
    every prompt must match exactly the line spoken in that timecode, 100% accuracy,
    without any mistake.
(c) **Caption accuracy lock:** comma-split/merge changes WINDOWS (images) only;
    captions always come from real Groq word timestamps (S.allWords → buildCapChunks,
    4-word groups); caption chunk start/end must be EXACTLY identical before/after
    a split (0 diff). Verified in Admin index.html source.

## OPEN report — v1.0.5 → v1.0.6 auto-update (2026-11-28, UNCONFIRMED, bug NAHI)

- **Report:** ek Team PC click karne ke baad bhi v1.0.5 par hai.
- **Expected behaviour (GAP 5):** v1.0.5 update sirf NEXT LAUNCH par apply karta hai —
  115 MB download pehle poora hona chahiye, phir app band karo + dobara kholo, tab
  naya version lagega. Changelog popup me 15 changes dikhte hain (v1.0.6 update.json
  me `changes` array = 15 entries, verified headless).
- **Status: OPEN / UNCONFIRMED — bug NAHI.** Ye confirm nahi hai ki download poora
  hone ke baad PC par app band karke dobara khola gaya ya nahi. Jab tak ye confirm
  na ho, isko failure mat likho. Real-PC test se confirm karo (CHECKLIST M8).

## Pass / Fail

- PASS: `CHECKLIST.md` ke saare checks green.
- FAIL: ek bhi check fail → **NO-GO. Delivery rukegi, link nahi milega.**

## Files

- `CHECKLIST.md` — har build se pehle ke checks.
- `NEVER-AGAIN.md` — past bugs, permanent tests.
