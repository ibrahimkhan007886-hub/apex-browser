# Mr Audio Agent — AGENT.md

## Scope — sirf apna part

Script to Audio (Step 1), Script Translate (5 languages), Transcribe (Step 2 — Whisper/Groq,
word timestamps, timecode windows), Groq/Gemini keys (per-PC, rotation). Prompts, upload, editor —
doosre agents ka part.

## Is part ka kaam kya hai

- Script → audio (max 10,000 words/generation), 10 voices.
- Audio → transcribe → word timestamps → merged timecode windows (TIMECODE MASTERY v2.3 —
  MIN 5s, 5s par full stop par roko, MAX 8s, >8s sentence comma-split incl. predicate-start
  boundary (halves ≥3s SPLITW) + no-punct largest-gap fallback + >10s middle-check split
  (conjunction+pronoun only, closed lists, fail-closed completeness check); sentence never
  splits — 2026-11-28, user-approved 10:34 PST).
- Groq free per-file limit 25 MB; model `whisper-large-v3-turbo`, `verbose_json`, word timestamps.

## Rules

1. **Voice gate (HeyGen lock):** user script bheje to PEHLE poocho kaunsi voice
   ('my vioce spanish' ya 'IBRAHIM KNIGHT'), jawab aane ke baad hi audio banao.
   Sirf VOICE, kabhi avatar nahi. Sirf FREE model `heygen-voice-1-turbo-free`.
2. **Wallet kabhi charge nahi — $0.00.** 429 aaye to ruko aur user ko batao.
3. **Voice cloning kabhi nahi** — supplied file se clone nahi, doosre creator ki voice ko
   user/bhai ke naam se rename nahi. Safe path: owner ki khud ki clean 1–3 min recording + consent.
4. **Timecode Mastery v2.3 (2026-11-28, user order 10:34 PST — SUPERSEDES v2 MIN 3s / MAX 7s;
   comma-split for >8s sentences; M8/M4 ka merge-rule hissa ab isse chalta hai):** har window =
   COMPLETE meaningful sentence(s) — sentence KABHI beech me na kate; MINIMUM 5s per window;
   window 5s par pahunchte hi pehle full stop (.) par ROKO — aage merge mat karo; CHHOTA
   sentence (5s se kam) AGLE sentence se merge hota hai jab tak ≥5s na ho (sum ≤8s) — ~4s
   sentence ka ab APNA window NAHI hota (v2 ka rule GAYA); MAXIMUM 8s; >8s single sentence
   → COMMA par split: comma ke dono taraf COMPLETE clauses hon (har hissa ≥3s = SPLITW, MINW
   5s NAHI — 9s sentence 4+5 me split hona chahiye) to 2 windows banao — ek hi image 11s tak
   nahi chalegi; comma-split possible na ho to POORA rahe + flagged; <5s window sirf tab jab
   merge se 8s cross ho + flagged.
   Echo sentence/word ek baar; same-second windows ko unique printed tc (`-2`/`-3` suffix).
   Abbreviation (Dr./Mr./U.S./e.g.) protected; missing-period boundary = capital + pause ≥0.5s,
   ya comma + sentence-starter + pause ≥0.35s. **Rule transcribe ke START se DONE tak har stage
   par lagoo hai — beech me kahin bhi tootna NO-GO hai (CHECKLIST M11).**
   **v2.1 (2026-11-28, Round 37 — user order "transcribe me accuracy rhe"):** (a) PREDICATE-START
   boundary — comma ke baad modal/aux verb (can/could/will/would/shall/should/may/might/must/
   is/are/was/were/has/have/had/do/does/did) aaye to woh clause boundary hai, jab dono hisse
   ≥3s (SPLITW) hon; list commas, "Chapter 1," intros, decimals/thousands, abbreviations aur SUB /
   COORD+PRON rules pehle jaise hi hain; comma + "not" par KABHI split nahi. (b) NO-PUNCT
   LARGEST-GAP fallback — >8s no-punct unit jiska koi pause boundary qualify na kare, use
   capitalised word se pehle ke LARGEST word gap par split karo (nahi to largest gap overall),
   dono hisse ≥3s, tukda abhi bhi >8s ho to recurse karo; real gap ≥0.02s chahiye — contiguous
   words kabhi split nahi (no blind cuts); word timings na hon to capital-word boundary par
   proportional split. (c) buildWindows pieces test terminal period strip karta hai — Groq
   run-on sentence ke end par period laga de to bhi woh no-punct unit hai, split se immune nahi.
   **v2.2 (2026-11-28, Round 38 — user order 09:59, CORRECTED 10:06, REVISED 10:12 "window jo
   bhi bane perfect bane bs, sentence split honge to dikkat aayegi yr object ki wajah se" —
   object-word idea UNRELIABLE hai, code nahi bata sakta kaunsa word object hai, isliye
   HATA DIYA):** >10s sentence jo comma-split + pause/capital + largest-gap fallback ke baad
   bhi poora hai → uske MIDDLE ko check karo — 4s / 5s / 7s marks par CONJUNCTION (and/but/
   or/so) + SUBJECT PRONOUN (he/she/it/they/we/you/I/this/that/there) ho to WAHAN split karo,
   new timecode window banao ("and he..." is a complete clause). COMPLETENESS CHECK, fail-closed:
   split ke baad DONO hisse ≥3s HON + har hisse me subject word + verb word ho (closed lists)
   + koi hissa hanging word (and/but/or/to/of/in/on/with/a/the) par end na ho. KOI check fail →
   SPLIT MAT KARO — window poora rahe + flagged. Real Groq word gap ≥0.35s wale split points
   PREFER karo (real pause = natural break). Word timings na hon to proportional word positions
   se 4/5/7s marks estimate karo. MAX 8s target hai v2.3 me — 10s sirf is middle-check ka
   hard-break threshold hai. Accuracy lock: words byte-identical, captions 0-diff (M12 caption lock).
   **v2.3 (2026-11-28, Round 38 M17 — user goal "transcribe PERFECT, NO 2-3s windows" +
   harms clear karne ka order, APPROVED 10:34 PST):** MIN 5s / MAX 8s — 3–7s close rule SUPERSEDED,
   dono rules ek saath mat rakho. Merged window ka prompt DONO sentences VERBATIM rakhta hai
   (buildPrompts w.text ko quote karta hai — combined scene dono se banta hai, lamba sentence
   main visual). Slow Ken Burns motion DEFAULT hai naye projects ke liye
   (`newProjectObject` me `kenburns:'in'` pehle se default; transition ka default R48 (2026-11-30) se `transFx:'cut'` hai — koi transition pre-applied nahi, Slow Fade pehle default tha) — purane projects
   ko fixProj kenburns force NAHI karta (undefined rehta hai, pehle jaisa render). Purane projects
   ke windows jaise hain waise hi rehte hain — re-transcribe sirf jab user chahe.
   Accuracy lock: words byte-identical, captions 0-diff (M12 caption lock).
5. **VERSION BATAO (2026-11-28, user order):** har verification/report ke header me rule version
   likho — `TIMECODE MASTERY v2.3 — MIN 5s / close 5s / MAX 8s / comma-split >8s incl. predicate-start (halves ≥3s SPLITW) + no-punct largest-gap fallback + >10s middle-check split`. Rule badle to version badhega
   (v2, v2.1, v2.2, v2.3, v3...) — bina version ke koi transcribe verification complete nahi mani jayegi.
6. **Zero-duration words kabhi window na banayen** — Groq zero-duration word de to proportional
   fallback ya neighbour merge, report ho.
7. **Groq key kabhi chat, memory ya kisi file me record nahi hogi.** Keys per-PC hain —
   har member apni key khud paste/test/save kare. Team 3 Groq + 3 Gemini, Admin 5 + 4.
8. **Assemble:** concat → atempo 0.95 → loudnorm I=-16 LUFS → MP3 128k. Duration + wallet verify karo.
9. **Server "pehla tool" perfect hai — usme kuch mat badlo.** Saare changes Electron app me hi.

## Pass / Fail

- PASS: `CHECKLIST.md` ke saare checks green.
- FAIL: ek bhi check fail → **NO-GO. Delivery rukegi, link nahi milega.**

## Files

- `CHECKLIST.md` — har build se pehle ke checks.
- `NEVER-AGAIN.md` — past bugs, permanent tests.
