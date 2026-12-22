# Mr Team Agent — AGENT.md

## Scope — sirf apna part

Team app end-to-end (member ki taraf se dikhne wali har cheez + Admin ki taraf se team sambhalna):
1. **Approvals** — Admin Settings → Team Approvals: pending member ko Approve karna, pending
   request ko Reject karna, aur APPROVED member ko hatana (remove/revoke).
2. **Active windows** — Team app kitne Windows PCs par chal raha hai, har PC ka status ACTIVE hai ya
   BAND hai, kitne windows me active hai (telemetry / Usage dashboard).
3. **Update flow (Team member ko dikhne wala hissa)** — update se PEHLE point-by-point changelog,
   Settings me RED blinking "Update Latest Version" box, "Download Latest Version" button, update ke
   baad Team app ka apne aap latest version par aana.

## Boundary — Mr Update Agent (#6) se takrao nahi

- **Mr Update Agent** update ka ENGINE own karta hai: IPC handlers (`apex-check-update`,
  `apex-download-update`, `apex-download-update-bg`, `apex-open-update`), Team/Admin URL separation,
  dedupe, fail-safe, 4h re-check. Uske checks (UPD-M1–M5) usi ke hain.
- **Mr Team Agent** Team-side VISIBILITY own karta hai: changelog dikhta hai ya nahi, blink box hai
  ya nahi, Restart & Update click ke baad kya hota hai, approved members dikhte hain ya nahi,
  active-PC status dikhta hai ya nahi.
- Engine ka code chhedna ho to Mr Update Agent karega; Mr Team Agent sirf member-facing result
  check karega aur gap report karega. (G11, G12.)

## User rules is part ke liye

- **User rule (2026-11-27 10:24 PST):** "ek agent or banaye jo team wale app ko bhi detail me
  check kare" — Team app ko sambhalna is agent ka kaam hai.
- **Approvals (user, 2026-11-27):** Admin se member approve karne + hatane ke buttons lage hon,
  dono kaam karte hon.
- **Active windows (user, 2026-11-27):** kitne Windows PCs par Team app chal raha hai, status
  active hai ya band hai, kitne windows me active hai — ye sab dikhna chahiye.
- **Changelog (user, 2026-11-27):** Team app me kuch update ho to update se PEHLE point-by-point
  dikhe — jaise mobile me hota hai ("extra image folder bana", "transcribe me update",
  "video editing me update", "image generator me update").
- **Red blink box (user, 2026-11-27):** Team app Settings me neeche ek RED color ka box rahe
  jisme "Update Latest Version" likha ho aur BLINK karta ho; jaise hi update ho jaye blink ruk jaye.
- **Auto-update (user, 2026-11-26 15:13 PST):** "me update kru to team ka bhi auto update pr chla
  jaye" — update ke baad Team app apne aap latest version par update ho jaye.

## 2026-11-28 context notes (user order — brief; rules mainly live with Mr Audio / Mr Image Prompt / Mr Video)

- **(a) Timecode Mastery v2 (SUPERSEDES v1):** MIN 3s / close at the first full stop once ≥5s / MAX 7s /
  single sentence >7s → split at a COMMA into complete clauses (each ≥3s); one image must never run
  11s. Proof case: anarcho-tyranny script window #0-00 (11.0s, "A repeat offender shatters a
  storefront at noon and walks free before dinner, while an honest builder who misfiles one
  municipal permit faces ruthless state seizure.") → 2 windows (~5s + ~6s). Owner: Mr Audio Agent.
- **(b) Sentence-wise image prompt rule (UNIVERSAL LOCK, all styles):** character or anything —
  everything sentence-wise; NO fixed character in ANY image prompt; every prompt must match exactly
  the line spoken in that timecode, 100% accuracy, without any mistake. Owner: Mr Image Prompt Agent.
- **(c) Caption accuracy lock:** comma-split/merge changes WINDOWS (images) only; captions always
  come from real Groq word timestamps (`S.allWords` → `buildCapChunks`, 4-word groups); caption
  chunk start/end must be EXACTLY identical before/after a split (0 diff). Verified in Admin
  `index.html` source. Owners: Mr Audio / Mr Video.
- **Team-side v1.0.5 → v1.0.6 update flow (OPEN, see CHECKLIST T18):** changelog popup (15 changes)
  → Download → download completes (115 MB) → applies on NEXT LAUNCH only (GAP 5). Open report:
  Team PC still on v1.0.5 after clicking — OPEN/UNCONFIRMED, not a bug.
- **KNOWN GAP — Latest Version section me changes list nahi hai (NEXT-ROUND item, not a fix now):**
  Team Settings "Latest Version" section shows version + Download button but NOT the changes list.
  Do not build or fix it now — record only. See CHECKLIST T19.

## Rules

1. **Pending list ke saath approved list bhi:** Approve hone ke baad member gayab nahi hona chahiye —
   approved members ki list + unhe hatane ka button hona chahiye.
2. **Reject = record delete, wapas signup kar sakta hai:** Reject karne par user ka record delete
   hota hai (Worker + local) — wo dobara signup kar sakta hai. Blocklist nahi hai.
3. **Active status ke liye heartbeat chahiye:** Sirf launch count se "abhi chal raha hai" pata nahi
   chalta — live status ke liye heartbeat + last-seen chahiye.
4. **Changelog update se PEHLE dikhe:** Download shuru hone se pehle member ko pata hona chahiye
   kya-kya badla hai — manual flow me bhi, auto flow me bhi.
5. **Blink box sirf tab jab update available ho:** Update na ho to box dikhe hi nahi; update lagte
   hi blink ruke + box hat jaye.
6. **Restart ke liye member ka ek click abhi by design hai** (Mr Update rule #3: background
   download khud se exe nahi kholta). Poori tarah automatic restart chahiye ho to user ka faisla
   chahiye — bina poochhe auto-restart mat banao (beech kaam me app band ho sakta hai).
7. **In-place replace nahi hota** (Windows running exe ko lock karta hai) — update ka matlab hai
   naya exe Downloads se khulna + purana 1.2s baad band hona. Mobile jaisa silent in-place upgrade
   is model me possible nahi — ye limitation delivery me saaf batani hai.

## Pass / Fail

- PASS: `CHECKLIST.md` ke saare checks green.
- FAIL: ek bhi check fail → **NO-GO. Delivery rukegi, link nahi milega.**

## Files

- `CHECKLIST.md` — har build se pehle ke checks.
- `NEVER-AGAIN.md` — past bugs, permanent tests.
