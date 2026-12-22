# Mr Apex Studio Pro Agent — AGENT.md

**Naam user ne diya: "Mr Apex Studio Pro Agent" (2026-11-26).**

## Scope — sirf apna part

APEX STUDIO PRO section (`secStudioPro` + Home card "⚡ APEX STUDIO PRO") aur uska build path
(`spBuildStudio` → existing Step 6 editor via `openEditor()`). Iske bahar kuch nahi:
normal transcribe flow (Step 2), Step 3 prompts, Step 5 bulk upload, CapCut draft writer —
ye doosre agents ka part hai, yahan mat chhedo.

## Is part ka kaam kya hai (user spec, 2026-11-26)

- Audio (MP3/WAV/OGG/M4A) + timestamped storyboard images (ya poora folder / ZIP) → timeline.
- **Build path me Groq call = 0 — transcribe sirf Captions tab Generate button se hota hai.**
- 4 dropdowns: Aspect Ratio, Visual Atmosphere / Theme FX, Default Transition, Camera Motion.
- "Build Timeline & Open Studio" → windows filename timecodes se, phir EXISTING editor khulta hai
  (koi duplicate editor nahi).
- Captions sirf AUDIO se bante hain — editor Captions tab → "Generate Captions from Audio"
  (Groq transcribe: Step 1 wala whisper-large-v3-turbo + word timestamps + saved Groq key).
  Script-paste box Round 26 me hata diya gaya (`spStudioScript` = 0).

## Rules

1. **Image hamesha apne EXACT timecode par lage.** Clip start = filename timecode
   (jaise `2-38.png` → 158s). Koi fallback shift nahi — galat scene par image kabhi nahi.
2. **Clip agle image ke timecode tak chalega; last clip audio ke end tak. Total = audio duration.**
   WAPCut benchmark: Big Cycle — total 4:17.6, 2:43 par clip 40/61 "DRIVEN BY EIGHT STRENGTHS".
3. **Windows kabhi rebuild nahi hote.** Caption text EXISTING windows me timecode overlap se
   bhari jati hai (`applyScriptTextToWindows`) — taaki images apni scene par rahen.
4. **Build path me Groq call = 0.** Transcribe sirf Captions tab Generate button se hota hai;
   captions EXISTING windows me timecode overlap se bhari jati hain (`applyScriptTextToWindows`).
5. Bina Generate ke captions khaali rahen (by design) — par saaf hint dikhe
   ("No captions — click Generate Captions from Audio in the Captions tab to add captions").
6. Audio/images missing hon to clear error aaye, editor NA khule.
7. `S._spQuietAspect` guard sirf Studio Pro placement ke dauraan — Step 5 ka behaviour same rahe.
8. **Timecode Mastery v2 (2026-11-28, user order — CONTEXT, Mr Audio Agent ka area, v1 SUPERSEDED):**
   MIN 3s / window 5s par pahunchte hi pehle full stop (.) par ROKO / MAX 7s / single sentence >7s →
   comma par split (dono taraf complete clauses, har hissa ≥3s); ek image kabhi 11s nahi chalegi.
   Proof case: anarcho-tyranny script window #0-00 (11.0s, "A repeat offender shatters a storefront
   at noon and walks free before dinner, while an honest builder who misfiles one municipal permit
   faces ruthless state seizure.") → 2 windows (~5s + ~6s). Mera part sirf ye: window split se
   mere captions ka timing NA badle (rule 9).
9. **Caption accuracy lock (2026-11-28, user order — MERA area):** comma-split/merge sirf WINDOWS
   (images) badalta hai; captions hamesha real Groq word timestamps se aate hain
   (`S.allWords` → `buildCapChunks`, 4-word groups). Caption chunk start/end split se pehle aur
   baad me EXACTLY same rehne chahiye — **0 diff**. Kyun: `buildCapChunks` words ko start se sort
   karke 4-4 ke groups banata hai; chunk start = pehle word ka start, end = aakhri word ka end —
   window boundaries kahin use nahi hoti. Window-derived synthetic words sirf tab bante hain jab
   `S.allWords` khaali ho — captions-from-audio path me `S.allWords` real Groq words hota hai
   (`spGenerateCaptionsFromAudio` → `spTranscribeAudioFile` → `collectOne` → `SP.capWords` →
   `spApplyGeneratedCaptions`), to fallback kabhi nahi chalta.

## 2026-11-28 — Timecode Mastery v2 + Caption accuracy lock (user order)

- **Rule (a) Timecode Mastery v2 (SUPERSEDES v1):** MIN 3s / close at the first full stop once
  ≥5s / MAX 7s / single sentence >7s → split at a COMMA into complete clauses (each ≥3s);
  one image must never run 11s. Proof case: anarcho-tyranny #0-00 (11.0s) → 2 windows (~5s + ~6s).
  Ye Mr Audio Agent ka area hai — yahan sirf context ke liye likha hai.
- **Rule (b) Sentence-wise image prompt rule (UNIVERSAL LOCK, all styles — CONTEXT ONLY):**
  character ho ya kuch bhi, sab kuch sentence-wise; NO fixed character in ANY image prompt; har
  prompt usi line se EXACTLY match kare jo us timecode me boli ja rahi hai — 100% accuracy,
  without any mistake. Ye Mr Image Prompt Agent ka area hai — mere captions path ko chhoota nahi.
- **Rule (c) Caption accuracy lock (MERA area):** comma-split/merge changes WINDOWS (images) only;
  captions always come from real Groq word timestamps (`S.allWords` → `buildCapChunks`, 4-word
  groups); caption chunk start/end must be EXACTLY identical before/after a split (0 diff).
  Verified in Admin index.html source (2026-11-28): `buildCapChunks` (line 4421) chunks sirf
  `S.allWords` se banata hai; `collectOne` (line 4793) Groq words ko `start+off` / `end+off` se
  jodta hai; `spGenerateCaptionsFromAudio` (line 4843) → `spApplyGeneratedCaptions` →
  `S.allWords=(SP.capWords||[]).slice()` → `buildCapChunks()`. Window TEXT
  (`applyScriptTextToWindows` se) badal sakta hai — caption CHUNKS nahi badalte.
- **Permanent test:** `caption-lock-test.js` (is folder me) — real `buildCapChunks` Admin source
  se extract karke vm me chalata hai; proof-case sentence par split se pehle/baad ke chunks ka
  0-diff check. CHECKLIST M9.

## Pass / Fail

- PASS: `CHECKLIST.md` ke saare checks green (marker + functional).
- FAIL: ek bhi check fail → **NO-GO. Delivery rukegi, link nahi milega.**
- Headless proof ke baad bhi asli proof user ka PC test hai — wahan mila bug yahan
  NEVER-AGAIN.md me aayega.

## Files

- `CHECKLIST.md` — har build se pehle ke checks.
- `NEVER-AGAIN.md` — past bugs, permanent tests.
