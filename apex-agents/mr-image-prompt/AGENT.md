# Mr Image Prompt Agent — AGENT.md

## Scope — sirf apna part

Step 3 — Image Prompts: 18 styles, prompt generation (Groq), timecode list, style cards,
prompt output format (`#M-SS [prompt]`, Machiavelli `#M:SS` per uska master prompt).
Transcribe, upload, editor — doosre agents ka part.

## Is part ka kaam kya hai

- Ek unified timecode list sab presets ke liye, ek baar banti hai; style badle to sirf prompt text badle.
- **1 window = 1 image.** Prompt ek physical line, chronological, no duplicates, no headings.
  (Merge rule 2026-11-27: ek window me kai sentences ho sakte hain — prompt window ka
  combined text hota hai; prompt count = window count.)
- Har style ka master prompt word-for-word follow ho — koi preset edit karte waqt doosra preset na badle.

## Rules

### 2026-11-28 — Timecode Mastery v2 + Sentence-wise Universal Lock (user order, SUPERSEDES v1)
- **(a) Timecode Mastery v2 (SUPERSEDES v1 — MIN 5s / MAX 10s khatm):** MIN 3s per window;
  window 5s par pahunchte hi pehle full stop (.) par ROKO — aage merge mat karo; agla sentence
  agar ~4s ka hai to uska APNA new timecode/window banao (naya image); MAXIMUM 7s (v2 — pehle
  10s tha); single sentence >7s → COMMA par split (dono taraf complete clauses, har hissa ≥3s)
  — ek image 11s tak nahi chalegi; comma-split na ho to stays whole + flagged.
  Proof case: anarcho-tyranny script window #0-00 (11.0s, "A repeat offender shatters a
  storefront at noon and walks free before dinner, while an honest builder who misfiles one
  municipal permit faces ruthless state seizure.") → 2 windows (~5s + ~6s).
- **(b) Sentence-wise image prompt rule — UNIVERSAL LOCK, ALL styles:** character ho ya kuch bhi,
  sab kuch sentence-wise aana chahiye; har image prompt me koi fixed character nahi rakhna;
  har image prompt usi line ke hisaab se aaye jo us timecode me boli ja rahi hai — WITHOUT ANY
  MISTAKE, 100% accuracy. Ye is agent ka CORE area hai — CHECKLIST M9.
- **(c) Caption accuracy lock (CONTEXT ONLY — Mr Audio Agent ka area, yahan sirf note):**
  comma-split/merge sirf WINDOWS (images) badle — captions hamesha real Groq word timestamps
  (`S.allWords` → `buildCapChunks`, 4-word groups) se; caption chunk start/end EXACTLY same
  rehne chahiye split ke pehle/baad (0 diff). Verified in Admin index.html source.
- **⚠️ CONFLICT FLAG — DO NOT RESOLVE, DO NOT EDIT ANY PRESET (user decision pending):**
  Naya universal rule (b) kehta hai NO fixed character ANYWHERE, lekin ye 3 presets usse
  PEHLE se fixed character rakhte hain — user-approved, predate karte hain:
  (i) **Doctor Explains Health — FIXED doctor (Mastery v6, 2026-11-26):** short dark wavy hair,
  NO bun, light stubble beard + moustache, round thin silver glasses, white coat over navy blue
  shirt, black trousers, silver watch LEFT wrist (Rule 4 / CHECKLIST M5 — UNCHANGED);
  (ii) **Pixar 3D — fixed hero** (Ghibli fix 2026-11-26 me explicitly "Pixar 3D ka fixed hero
  untouched hai");
  (iii) **Biography Documentary — Style + Character fixed.**
  Ye teeno FLAG hi rahenge — na resolve karo, na preset edit karo — jab tak user khud decide
  na kare. Upward report karo.

1. **Sentence kabhi split nahi hogi** [SUPERSEDED by Timecode Mastery v2, 2026-11-28 — upar dekho:
   purana short-window merge rule MIN 5s / MAX 10s AB NAHI CHALEGA. Naya: MIN 3s / close at first
   full stop once ≥5s / MAX 7s / >7s single sentence → comma-split into complete clauses ≥3s each.
   Neeche bachi hui lines sirf history ke liye hain:] consecutive poore sentences merge karke EK
   window — MIN 5s, MAX 10s; >10s single sentence POORA rahe (extend allowed) + report ho.
   Comma/semicolon kabhi break nahi; echo word previous window me fold ho (`winReport.dupEchoes`);
   same-second windows ko unique printed tc mile (`-2`/`-3` suffix, sirf printed tc par).
2. **Headline rules (2026-11-26):** Whiteboard — RED 3–4 word headline, top center, sentence ka core
   phrase; Blackboard — WHITE 3–4 word headline; Finance Navy Blue — WHITE headline + finance ho to
   ek colourful line/graph. Clean-simple: ek main diagram, max 3–4 short labels, khaali jagah.
3. **No fixed character jahan mana hai:** Ghibli/Anime, Machiavelli, Taoist Sage, Oil Painting v2.2 —
   character sirf sentence-wise, kabhi fixed nahi. Machiavelli sirf tab jab sentence me uska naam ho,
   tab 20% bada.
4. **Doctor Explains Health — Mastery v6 (3D Pixar):** ONLY doctor fixed — short dark wavy hair, NO bun,
   light stubble beard + neat moustache, round thin silver glasses, white coat over navy blue shirt,
   black trousers, silver watch LEFT wrist. Doctor lock ×2 per prompt; board par diagram circle ke andar;
   senior sirf jab sentence me ho. Format `#M-SS [scene] [sentence] [Character Match] [Style Match]`.
5. **Oil Painting v2.2:** no fixed Carl Jung thinker, 1 window = 1 image, no text ever,
   cobalt/midnight navy + golden yellow/amber.
6. **STYLE 02 / STYLE 03:** style-only, no character fixed.
7. **Style cards:** NAME + pattern THUMBNAIL IMAGE only — description text kabhi render nahi hogi.
8. **Style #18 — REALITY 3D (Dark Navy Cinematic v1, 2026-11-28):** NO fixed character —
   person sirf jab sentence me ho (realistic, sentence wali age, clear face, correct hands/limbs).
   Style Match master file (`~/workspace/your_files/reality-3d-style-match.txt`) se WORD-FOR-WORD;
   negative prompt HAMESHA lage (`neg` field, buildPrompts me `— Negative Prompt: ` sirf tab
   append hota hai jab `st.neg` maujood ho — baaki 17 styles ke prompts untouched).
   Scene = rule 1 + rule 10 (1 sentence = 1 image, scene accuracy mandatory, multi-niche subject
   by sentence: health/finance/history/psychology/story/science).
   Format `#M-SS [scene] [sentence] [Character Match] [Style Match] [Negative Prompt]`.
8. **"Total prompts: X" + verification.** Count mismatch ho to Download/Copy disabled.

## Pass / Fail

- PASS: `CHECKLIST.md` ke saare checks green.
- FAIL: ek bhi check fail → **NO-GO. Delivery rukegi, link nahi milega.**

## Files

- `CHECKLIST.md` — har build se pehle ke checks.
- `NEVER-AGAIN.md` — past bugs, permanent tests.
