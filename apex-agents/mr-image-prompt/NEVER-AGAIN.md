# Mr Image Prompt Agent — NEVER-AGAIN.md

Past bugs jo permanent test ban gaye. Har entry: kab aayi, user ne kya dekha, root cause, fix, test.
Naya bug mile to entry yahan likho — aur uska test har build me chalao.

## 2026-11-26 — Style-card description dikhta tha (hataya gaya)
- **User ne kya dekha (05:25 PST):** Style-picker cards me naam ke neeche pattern describe karne
  wala text tha — "ISME JO IMAGE PATTERN KO DESCRIBE KR RKHA HAI BS USKO HTA DO BAKI NAME OR
  PATTERN IMAGE RKHN DE."
- **Fix (round 19+):** Card markup se `<span>DESC</span>` hataya — sirf NAME + pattern THUMBNAIL IMAGE.
  (Data fields STYLES objects me rehte hain, kabhi render nahi hote.)
- **Permanent test:** Harness IMG-M6 (card markup me DESC element = 0). CHECKLIST M6.

## 2026-11-26 — Whiteboard / Blackboard headline rule nahi thi
- **User ne kya dekha:** Images par headline nahi hoti thi ya galat jagah hoti thi.
- **Fix (2026-11-26):** HAR image par 3–4 word headline, top center, sentence ka core phrase —
  **RED bold marker Whiteboard par, WHITE bold chalk Blackboard par** (real white chalk texture).
  Clean-simple: ek main diagram, max 3–4 short labels (1–2 words), khaali jagah.
  "Fill the whole board / no large empty areas" aur "ultra detailed" hataye gaye.
  Purane generated prompts nahi badalte — regenerate karne par naya rule lagega.
- **Permanent test:** Preset text me headline rule + colour check. CHECKLIST M3.

## 2026-11-26 — Finance Navy Blue headline + graph rule nahi thi
- **User ne kya dekha:** Finance images par headline aur graph ka rule nahi tha.
- **Fix (2026-11-26):** HAR image: 3–4 word WHITE chalk headline, top front, sentence se;
  neeche ek simple diagram; finance-related ho to ek colourful line/graph
  (green/gold rising line ya bar chart); max 3–4 short labels, clean, khaali navy space.
  4 sample images user ko dikhaye gaye ("MONEY GROWS SLOWLY", "SAVE BEFORE YOU SPEND",
  "DEBT DESTROYS WEALTH", "INVEST EARLY WINS BIG").
- **Permanent test:** Preset text check. CHECKLIST M3.

## 2026-11-26 — Ghibli / Anime me fixed hero tha (hataya gaya)
- **User ne kya dekha:** Ghibli preset me fixed hero character tha — har image me wahi chehra.
- **Fix (2026-11-26):** Fixed hero HATAYA — `char` field me NO-CHARACTER-IS-FIXED instruction;
  sentence-wise only. (Pixar 3D ka fixed hero untouched hai.)
- **Permanent test:** Harness IMG-M2. CHECKLIST M4.

## 2026-11-26 — Machiavelli preset me character fix tha (galat — hataya gaya)
- **User ne kya dekha / kaha (08:11 PST):** "machiavelli me character fix style ko hta do, sentence me
  Machiavelli ka naam aaye to hi image aani chhaiye, baki style same, red colour aur 20% bada do."
- **Root cause:** Machiavelli Ink-Wash preset me fixed character lock tha.
- **Fix (round 21+):** Lock hataya (0 occurrences "DO NOT CHANGE THE CHARACTER" / "NEVER change the
  character" / "Character consistency is mandatory" / "FIXED in every image" /
  "Same face, same hair, same robe"). Naya rule: "NO CHARACTER IS FIXED in this style.
  Machiavelli appears in an image ONLY when the sentence itself names him (Machiavelli or Niccolò).
  When the sentence does NOT name him, do NOT show him at all." Naam aaye to 20% bada.
  Physical description (45, pale olive, long narrow face, shoulder-length dark brown hair,
  high forehead, thin features, subtle short beard, dark charcoal robe, black Florentine cap)
  sirf conditional branch ke andar bachi hai. Red: "bold deep red accents (red seals, crimson ink
  details, dark red robe trim), red clear but restrained". Baaki Chinese ink-wash same.
- **Permanent test:** Harness IMG-M3/M5. CHECKLIST M4.

## 2026-11-25/26 — Doctor preset 2D vs 3D (v6 3D bana)
- **User ne kya dekha / kaha (04:57 PST):** Doctor preset ko alag 2D style rakhne ke bajaye
  preset ko hi 3D me convert karo — user ne converting the preset itself chuna.
- **Fix (Mastery v6, round 17+):** Preset desc "3D Pixar-style animated doctor explaining health
  WITH A BOARD (Mastery v6 — 3D)"; Style Match = 3D Pixar-style animation, soft rounded 3D look,
  big expressive eyes, NOT photorealistic, NOT flat 2D. Character lock byte-identical
  (short dark wavy hair, NO bun, light stubble beard + neat moustache, round thin silver glasses,
  white coat over navy blue shirt, black trousers, silver watch LEFT wrist); doctor lock ×2 per prompt;
  board par diagram circle ke andar; senior NOT fixed. Format
  `#M-SS [scene] [sentence] [Character Match] [Style Match]`.
  Pehle bani 2D images nahi badalti — sirf naye prompts 3D render honge.
  Lock file: `~/workspace/your_files/doctor-explains-health-character-style-match.txt`.
  App ke `assets/doctor-ref/` me abhi bhi 2D originals hain; 3D remakes `~/workspace/imagine_media/` me
  hain — swap karna user se poochhkar hi hoga.
- **Permanent test:** Harness IMG-M4. CHECKLIST M5.

## 2026-11-22–26 — Images sentence se match nahi karti thi
- **User ne kya dekha:** CapCut v1.0.2 word-timestamp fix uske PC par fail hua — images audio ke
  sentence se match nahi kar rahi thi.
- **Root cause (prompt side):** Prompts sentence-wise nahi bante the — timecode windows hi
  sentence-wise nahi the (audio/timecode side ka bug, Mr Audio Agent ki file me bhi hai).
- **Fix:** Timecode Mastery v4 (1 sentence = 1 image) + har preset me sentence-wise generation;
  Marc pomegranate-video pattern Doctor preset ke liye lock hai.
- **Permanent test:** Harness IMG-F1 (sentence suite) + VID-F1 (61/61 match). CHECKLIST M2.

## 2026-11-26 — 260 prompts → 260 images rule tooti thi
- **User rule (08:04 PST):** "jitni images ka prompt bana hai utna hi images add honi chhaiye" —
  jaise 260 prompts bane to 260 images hi apne timecode ke saath set hon.
- **Root cause:** Upload side silent overwrite + no-match drop (Mr Upload Agent ki file dekho).
- **Fix:** Prompt count = image count, har image apne timecode par; unplaced files naam + wajah
  ke saath report me. Verified: 260 prompts + 260 files → Done 260/260.
- **Permanent test:** Harness UPL-M5/M6 + Headline 1. CHECKLIST M2 (prompt side) / Mr Upload Headline 1.

## 2026-11-25 — "Comic collage panels" vs anti-collage clause (STYLE 03, UNDECIDED)
- **Status:** `vintagegraphic` preset me "comic collage panels" phrase hai, jabki saare 17 presets me
  "single panel only" anti-collage clause hai. User se decide karna baaki hai — abhi tak koi fix nahi.
- **Permanent test:** Jab user decide kare, entry update karo aur test likho.

## 2026-11-27 — Duplicate timecodes in prompt file (301/311)
- **Kya hua:** 311 prompts me 10 timecodes duplicate the (#0-14 x2 ...) kyunki `tc()` second-precision hai — dono images ka naam `0-14.png` → ZIP me overwrite → 301 files.
- **Fix:** Merge (5–10s) + unmergeable same-second windows ko `-2` suffix sirf printed tc par; prompt count = window count.
- **Kabhi mat karo:** Prompt file me duplicate timecode dobara mat aane do; garbled transcribe words guess karke theek mat karo (11 garbled — original script ya dobara transcribe).
- **Permanent test:** `timecode-merge/test.js` T22 + harness MRG-M8/M9/M11.

## 2026-11-28 — Style #18 REALITY 3D add hua (Dark Navy Cinematic v1)
- **Kya hua:** Naya style #18 add kiya gaya — photorealistic 3D render, dark navy bg
  (#0A1931/#0B1E3A), warm golden light + teal glow, no fixed character, multi-niche.
  Koi existing style nahi badla — baaki 17 entries Round 33 freeze se byte-identical.
- **Fix/notes:** Style Match master file (`~/workspace/your_files/reality-3d-style-match.txt`)
  se word-for-word. Negative prompt pehli baar `neg` field ke roop me add hua — buildPrompts me
  `— Negative Prompt: ` sirf tab append hota hai jab `st.neg` maujood ho, isliye baaki 17
  styles ke prompts bilkul same rehte hain. Thumbnail `assets/reality-3d/reality-3d-1.jpg`
  (dono builds, 2048×1152, elderly woman + untouched coffee cup, no text).
- **Permanent test:** `~/workspace/apex-agents/style18-reality3d/test.js` — 38 checks
  (verbatim Style Match + neg, real buildPrompts/fillMatch/card functional, 17 purane entries
  R33 freeze se byte-identical). CHECKLIST M8.

## 2026-11-28 — Timecode Mastery v2 + Sentence-wise Universal Lock (user order)
- **Naye rules (verbatim):**
  (a) **Timecode Mastery v2 (SUPERSEDES v1 — MIN 5s / MAX 10s khatm):** MIN 3s per window;
  window 5s par pahunchte hi pehle full stop (.) par ROKO — aage merge mat karo; agla sentence
  agar ~4s ka hai to uska APNA new timecode/window banao (naya image); MAXIMUM 7s (v2 — pehle
  10s tha); single sentence >7s → COMMA par split (dono taraf complete clauses, har hissa ≥3s)
  — ek image 11s tak nahi chalegi; comma-split na ho to stays whole + flagged.
  Proof case: anarcho-tyranny window #0-00 (11.0s, "A repeat offender shatters a storefront at
  noon and walks free before dinner, while an honest builder who misfiles one municipal permit
  faces ruthless state seizure.") → 2 windows (~5s + ~6s).
  (b) **Sentence-wise image prompt rule — UNIVERSAL LOCK, ALL styles:** character ho ya kuch bhi,
  sab kuch sentence-wise aana chahiye; har image prompt me koi fixed character nahi rakhna; har
  image prompt usi line ke hisaab se aaye jo us timecode me boli ja rahi hai — WITHOUT ANY
  MISTAKE, 100% accuracy. Ye is agent ka CORE area hai.
  (c) **Caption accuracy lock (CONTEXT ONLY — Mr Audio Agent ka area):** comma-split/merge sirf
  WINDOWS (images) badle; captions hamesha real Groq word timestamps (`S.allWords` →
  `buildCapChunks`, 4-word groups) se; caption chunk start/end EXACTLY identical before/after
  split (0 diff).
- **Kabhi mat karo:** 7s se lambi window bina comma-split ke mat chhodo; kisi prompt me apni
  timecode ki spoken line se alag scene/character mat likho; fixed character wapas mat lao.
- **⚠️ CONFLICT FLAG — DO NOT RESOLVE, DO NOT EDIT ANY PRESET (user decision pending):**
  Naya universal rule (b) kehta hai NO fixed character ANYWHERE, lekin ye 3 presets usse PEHLE
  se fixed character rakhte hain — user-approved, predate karte hain:
  (i) **Doctor Explains Health — FIXED doctor (Mastery v6, 2026-11-26):** short dark wavy hair,
  NO bun, light stubble beard + moustache, round thin silver glasses, white coat over navy blue
  shirt, black trousers, silver watch LEFT wrist — CHECKLIST M5 UNCHANGED, preset untouched;
  (ii) **Pixar 3D — fixed hero** (2026-11-26 Ghibli fix me explicitly "Pixar 3D ka fixed hero
  untouched hai");
  (iii) **Biography Documentary — Style + Character fixed.**
  Ye teeno FLAG hi rahenge — na resolve karo, na preset edit karo — jab tak user khud decide
  na kare. Upward report karo.
- **Permanent test:** CHECKLIST M9 (v2 windows + har prompt sentence-wise 100% match + teeno
  conflicts flagged).
