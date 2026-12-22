# Mr Image to Video Agent — NEVER-AGAIN.md

Past bugs jo permanent test ban gaye. Jab bhi koi bug fix ho, uski entry yahan aati hai —
aur uska test har build me chalta hai, taaki wo galti dobara kabhi na ho.

## 1 — Motion box Step 5 me tha, Home page par alag section nahi tha (2026-11-26 15:57 PST)

- **User ne kya kaha (screenshot ke saath):** "Is folder ko alag se box dena hai or iska alg se
  agent honga ye bahar show krega home page pr yaha pr nhi. Image upload ke baad seedha
  Make Video ka icon aana chahiye."
- **Pehle:** Motion Videos ZIP box Step 5 (`secBulk`) ke andar tha — Bulk Images ke neeche daba hua.
- **Fix (2026-11-26, Round 25):** Box `secBulk` se nikaal kar alag section `secMotion`
  banaya — Home page par "🎬 Apex Image to Video" card + Launch button; section me wahi box
  (same IDs: `#motionUpload`, `#motionReport`, `#motionStatus`, Undo/Redo/Remove) taaki JS
  wiring bina badle chale. `PAGE_GROUPS` / `PAGE_TITLES` me entry; step-tabs us page par hidden.
  Bulk upload Done N/N hote hi Step 5 me gold "🎬 Make Video — Open Editor" button dikhta hai
  (`#bulkGoMakeVideo`, click → `openEditor()`, auto-open nahi).
- **Permanent test:** Harness ITV-M1…M10 + ITV-F1 (Home card, secMotion, secBulk me 0 motion refs,
  matching, duplicates, report, Make Video button reveal + click).

## 2 — Motion clip scene window se chhota ho to CapCut behaviour unverified

- **User ne kya dekha / status:** Motion video part-wise banta hai (Muse se 6 per part);
  agar motion clip apni scene window se chhota ho to CapCut me kya hoga — freeze hoga ya loop —
  ye verify nahi hua.
- **Rule:** .mp4 expected; chhota clip mile to CapCut draft me uska behaviour user ke PC test
  se confirm karo, assume mat karo.
- **Permanent test:** Manual PC test — chhota motion clip wala scene CapCut me kholo,
  freeze/loop note karo, phir is entry ko update karo.

## 3 — Clips removal / Summarize Clips se replace (history — Mr Video ke saath shared)

- **User ne kya kaha:** Summarize Clips ko hatakar future 'Apex Image to Video' ZIP-motion
  segment se replace karo.
- **Status:** Clips removal markers 0 hain (round 15+), par user ne Windows par test karke confirm
  nahi kiya — "user-tested" mat likho jab tak user confirm na kare.
- **Permanent test:** Har build me Clips markers = 0 (`secClips` 0); motion box hi uski jagah hai.

## 4 — Motion videos part-wise workflow (6 per part)

- **Workflow (2026-11-26):** Muse motion videos part-wise banata hai, 6 per part; user ZIP upload
  karta hai Apex Image to Video box me. Pehla part: whisky ke scene-01…scene-06 ki images.
- **Status:** User ko abhi scene-01…scene-06 whisky images bhejni hain — 122 whisky images
  unke PC par hain. Koi motion video abhi generate nahi hua.
- **Permanent test:** Har part ke 6 videos ZIP me hon; scene-NN se match hon; unmatched report me aayen.

## 5 — Motion matching: scene-NN pehle, phir timecode (pehle se rule, yahan lock)

- **Rule:** `motionSceneFor` — scene-NN (`scene-01`) pehle, phir filename timecode (`#0-00`):
  tc-string match, phir ±0.25s, containing window, nearest ≤3s.
- **Bug jo rokna hai:** Timecode match galat scene par lagana (jaise bulk upload ka 32/36
  silent overwrite tha — pehla containing window pakad kar done slot overwrite).
- **Permanent test:** Harness ITV-F1 — scene-01 → scene 1, 0-08 → scene 2, 9-99 unmatched,
  duplicate reject.

## 6 — Timecode Mastery v2: comma-split ke baad motion video galat scene par lag sakta hai (2026-11-28)

- **User order (2026-11-28):** Timecode Mastery v2 (SUPERSEDES v1): MIN 3s / window 5s par
  pahunchte hi pehle full stop (.) par ROKO / MAX 7s / single sentence >7s → COMMA par split
  (dono taraf complete clauses, har hissa ≥3s); ek image kabhi 11s nahi chalegi. Proof case:
  anarcho-tyranny window #0-00 (11.0s, "A repeat offender shatters a storefront at noon and
  walks free before dinner, while an honest builder who misfiles one municipal permit faces
  ruthless state seizure.") → 2 windows (~5s + ~6s).
- **Context only (doosre agents ka part):** (b) Sentence-wise image prompt rule (UNIVERSAL
  LOCK, sab styles): koi fixed character kisi bhi image prompt me nahi; har prompt usi line
  se 100% match jo us timecode me boli ja rahi hai. (c) Caption accuracy lock: comma-split/
  merge sirf WINDOWS (images) badle; captions hamesha real Groq word timestamps
  (`S.allWords` → `buildCapChunks`, 4-word groups) se; split ke baad caption chunk start/end
  EXACTLY same (0 diff) — Admin index.html source me verified.
- **Mera risk:** Comma-split ek purane window ko do naye windows/scenes me todta hai. Agar
  motion video purane window number / purane tc-string se match kare to wo galat (ya purane)
  scene par lag jayega — bulk upload ke 32/36 silent overwrite jaisa bug, par motion side par.
  Same-second duplicate windows (`-2` suffix) par bhi suffix ignore hua to motion galat scene par.
- **Rule:** Split ke baad motion matching hamesha CURRENT windows ke tc-string se ho; har
  motion video apne naye scene par lage; `-2` suffix wali file sirf suffixed scene par;
  duplicate reject split ke baad bhi chale.
- **Permanent test:** CHECKLIST M8 — split proof case (#0-00 → 2 windows) + `-2` suffix match
  + duplicate reject after split. Har build me chale; ek bhi mismatch → NO-GO.
- **Headless verification 2026-11-28 (Admin build index.html, read-only — source NOT touched):**
  `motionSceneFor` (line 3825) tc-string match karta hai (`tc(w.start)===tc(sec)`, first match
  wins) — split ke baad bane naye windows ke naye starts se match karega, isliye split-window
  part M8 ka PASS hai. **MAGAR `-2` sub-check abhi FAIL hai:** `-2` suffix sirf PRINTED
  timecode `w.tc` par hota hai (UNIQUE TIMECODE fix 2026-11-27) — `w.start` dono same-second
  windows ka ek jaisa rehta hai. Bulk image placement (`placeImageFile`) suffix parse karta
  hai (`(\d+)-(\d{2})-(\d+)`) aur Nth same-second window chunta hai, par `motionSceneFor`
  ka regex sirf `(\d+)-(\d{2})` leta hai — suffix ignore hota hai, isliye `0-00-2.mp4` pehle
  `#0-00` window par lag jayega, `-2` wale par nahi. Ye M8 ka OPEN GAP hai — agle build me
  motion matcher ko bhi suffix parse karna hoga (placeImageFile jaisa); tab tak `-2` motion
  file ko scene-NN naam (`scene-NN.mp4`) se upload karna safe workaround hai.
