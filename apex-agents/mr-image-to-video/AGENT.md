# Mr Image to Video Agent — AGENT.md

## Scope — sirf apna part

**Apex Image to Video — Motion Videos ZIP** — Home page ka alag section (`secMotion`),
Home card "🎬 Apex Image to Video", motion upload box (`#motionBox`, `#motionUpload`,
`#motionReport`, `#motionStatus`, `#motionUndoBtn` / `#motionRedoBtn` / `#motionClearBtn`),
matching (`motionSceneFor`, `placeMotionVideoFile`), motion videos ka preview / timeline /
Fast Render / CapCut draft me flow, aur Step 5 me bulk upload ke baad dikhne wala
"🎬 Make Video — Open Editor" button (`#bulkGoMakeVideo`).

Step 5 bulk image upload, prompts, transcribe, editor — doosre agents ka part.
(Motion box 2026-11-26 15:57 PST user ke order par Step 5 se nikaal kar Home page par
alag section bana — ab ye Mr Upload Agent ka part NAHI hai.)

## Is part ka kaam kya hai

- **User rule (2026-11-26):** Motion box ko alag box do, Home page par dikhe, Step 5 par nahi.
  Ek cheez ek jagah (dedupe) — motion upload sirf `secMotion` me ho.
- **User rule (2026-11-26):** Image upload ke baad seedha Make Video ka icon aaye —
  bulk upload Done N/N hote hi Step 5 me gold "🎬 Make Video — Open Editor" button dikhe,
  jo editor khole. Auto-open mat karo — sirf button dikhe.
- Muse se bani har motion video apne scene par lage — scene-NN pehle, phir filename timecode.
- Jo video match na ho, uska naam + wajah report me aaye — kabhi silently drop nahi,
  kabhi galat scene par nahi.

## Rules

1. **Ek jagah:** Motion upload box sirf `secMotion` me ho. Step 5 (`secBulk`) me
   `#motionUpload` / `#motionBox` / `#motionReport` ka ek bhi reference nahi hona chahiye.
2. **Home card + section:** Home page par "🎬 Apex Image to Video" card ho
   (`data-go="secMotion"`); click karne par sirf `secMotion` page khule, koi aur section nahi.
   `PAGE_GROUPS` / `PAGE_TITLES` me `secMotion` entry ho; step-tabs us page par hidden hon
   (jaise Studio Pro page par).
3. **Matching order:** scene-NN (`scene-01`) pehle, phir filename timecode (`#0-00`) —
   tc-string match pehle, phir ±0.25s, containing window, nearest ≤3s.
4. **Duplicate reject:** Ek scene par pehle se motion video ho to doosri file reject ho —
   overwrite kabhi nahi.
5. **Still image safe rahe:** Motion lagte hi purani still image `stillUrl` me save ho
   ("✕ Remove motion videos" se wapas aaye). Bina motion wale scenes hamesha still image dikhayen —
   preview, Fast Render, Video Editor, CapCut draft — chaaro jagah.
6. **Report hamesha dikhe:** matched (scene number ke saath), unmatched (naam + wajah),
   duplicates — sab `#motionReport` me.
7. **Make Video button:** Sirf tab dikhe jab bulk upload Done N/N ho
   (`done > 0 && remaining === 0`); upload se pehle, beech me, ya 0 images par chhupa rahe.
   Click → `openEditor()` — auto-open kabhi nahi.
8. **Undo/Redo:** Motion upload bhi `UPHIST` history me ek entry ho (Step 5 wali stack);
   Undo/Redo buttons motion box me hon.
9. **Timecode Mastery v2 (2026-11-28, user order — SUPERSEDES v1):** MIN 3s / window 5s par
   pahunchte hi pehle full stop (.) par ROKO / MAX 7s / single sentence >7s → COMMA par split
   (dono taraf complete clauses, har hissa ≥3s); ek image kabhi 11s nahi chalegi. Proof case:
   anarcho-tyranny window #0-00 (11.0s, "A repeat offender shatters a storefront at noon and
   walks free before dinner, while an honest builder who misfiles one municipal permit faces
   ruthless state seizure.") → 2 windows (~5s + ~6s). Mera part: comma-split se naye
   windows/scenes bante hain — motion video hamesha tc-string se SAHI naye scene par lage
   (CHECKLIST M8). Context only (doosre agents ka part): (b) Sentence-wise image prompt rule
   (UNIVERSAL LOCK, sab styles): koi fixed character kisi bhi image prompt me nahi; har prompt
   usi line se 100% match jo us timecode me boli ja rahi hai. (c) Caption accuracy lock:
   comma-split/merge sirf WINDOWS (images) badle; captions hamesha real Groq word timestamps
   (`S.allWords` → `buildCapChunks`, 4-word groups) se; split ke baad caption chunk start/end
   EXACTLY same (0 diff) — Admin index.html source me verified.

## Pass / Fail

- PASS: `CHECKLIST.md` ke saare checks green.
- FAIL: ek bhi check fail → **NO-GO. Delivery rukegi, link nahi milega.**

## Files

- `CHECKLIST.md` — har build se pehle ke checks.
- `NEVER-AGAIN.md` — past bugs, permanent tests.
