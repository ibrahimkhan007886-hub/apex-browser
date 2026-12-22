# Mr Upload Agent — AGENT.md

## Scope — sirf apna part

Step 5 — Bulk Image Generator / Already Bani Images: ZIP upload, file upload, upload report,
grid, Undo/Redo, Select-Delete, "+ Add Media" per tile. Motion ZIP (Apex Image to Video) ab iska
part NAHI hai — wo Home-page section `secMotion` me hai, Mr Image to Video Agent ka part hai.
Transcribe, prompts, editor — doosre agents ka part.

## Is part ka kaam kya hai

- **User rule (2026-11-26 08:04 PST): "jitni images ka prompt bana hai utni hi images add honi chhaiye"**
  — N prompts → N images, har ek apne timecode par.
- Upload hamesha kaam kare — button dabate hi upload shuru ho, Done N/N dikhe.
- Jo file place na ho, uska naam + wajah report me aaye — kabhi silently drop nahi.

## Rules

1. **Upload button kabhi dead nahi hoga.** `bulkUp` / `bulkUpApex` change listeners + Step 5
   `bulkMakeVideoBtn` click handler hamesha wired hon (round-20 patch ne ye 5 lines delete kar di thi —
   round-21 ka upload isi liye dead tha, Done 0/61).
2. **Timecode-first placement:** exact window start ±0.25s → containing window → nearest start ≤3s →
   scene-NN → pehla khaali slot. Jo file bina timecode ke ho, wo upload order me khaali slot par lage
   + report me naam aaye ("placed by upload order — filename has no timecode").
3. **Silent overwrite kabhi nahi:** ek done slot par doosri image overwrite nahi hogi; duplicate /
   no-match hamesha report me naam aayega.
4. **Report hamesha dikhe:** placed, unplaced (+ wajah), duplicates, missing scenes (timecode ke saath).
5. **Undo/Redo:** har upload (ZIP/file/Motion/per-tile Add Media) = ek history entry (poora `S.images`
   snapshot, cap 20). Undo/Redo se grid + Step 6 timeline dono update hon.
6. **Select-Delete:** Select All / Clear Selection / Delete Selected (N); tile click = select
   (gold outline + "✓ SELECTED"); Delete Selected ek Undo entry.
7. **ZIP support na lo to saaf wajah:** "ZIP support did not load (no internet / CDN blocked) —
   upload the images one by one". Empty-MIME images extension se place hon; non-image files report me naam aayen.
8. **Motion ZIP yahan nahi:** Motion upload box sirf `secMotion` (Home page) me ho —
   Step 5 me `#motionUpload` / `#motionBox` / `#motionReport` ka ek bhi reference nahi hona
   chahiye (dedupe rule). Motion matching/report Mr Image to Video Agent dekhta hai.
   Undo/Redo stack (`UPHIST`) shared hai — Motion upload bhi ek history entry bane.

## 2026-11-28 — Timecode Mastery v2 (user order, SUPERSEDES v1)

Upload ke liye iska matlab ek hi hai: **window count badhega, to prompt count aur image count
bhi badhega — N prompts = N images hamesha naye (split) window count par gina jayega.**

- **(a) Timecode Mastery v2 (SUPERSEDES v1):** MIN 3s / window 5s par pahunchte hi pehle full
  stop (.) par ROKO — aage merge mat karo / MAX 7s / single sentence >7s → COMMA par split
  karo (dono taraf complete clauses, har hissa ≥3s) — ek image 11s tak nahi chalegi; comma-split
  na ho to stays whole + flagged.
- **Proof case:** anarcho-tyranny script window #0-00 (11.0s, "A repeat offender shatters a
  storefront at noon and walks free before dinner, while an honest builder who misfiles one
  municipal permit faces ruthless state seizure.") → 2 windows (~5s + ~6s).
- **(b) Sentence-wise image prompt rule (UNIVERSAL LOCK, all styles — context):** character ho
  ya kuch bhi, sab kuch sentence-wise aana chahiye; har image prompt me koi fixed character
  nahi rakhna; har image prompt usi line ke hisaab se aaye jo us timecode me boli ja rahi hai —
  WITHOUT ANY MISTAKE, 100% accuracy.
- **(c) Caption accuracy lock (context):** comma-split/merge sirf windows (images) badle —
  captions hamesha real Groq word timestamps (`S.allWords` → `buildCapChunks`, 4-word groups)
  se; split ke baad caption chunk times EXACTLY same rehne chahiye, 0 diff. Verified in Admin
  index.html source.
- **Upload ka rule:** comma-split ek window ko do windows me badalta hai → do prompts → do
  images. Placement hamesha tc-string (filename timecode) se hogi; `-2` suffix wali windows
  (same-second duplicates) apne alag scenes par place hongi; unplaced files naam + wajah ke
  saath report me aayengi, kabhi silently drop nahi hongi. CHECKLIST M9 dekho.

## Pass / Fail

- PASS: `CHECKLIST.md` ke saare checks green — khaas taur par user ke 5 headline checks.
- FAIL: ek bhi check fail → **NO-GO. Delivery rukegi, link nahi milega.**

## Files

- `CHECKLIST.md` — har build se pehle ke checks (user ke 5 checks headline me hain).
- `NEVER-AGAIN.md` — past bugs, permanent tests.
