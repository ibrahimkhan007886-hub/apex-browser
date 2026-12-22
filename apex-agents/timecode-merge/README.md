# SHORT-WINDOW MERGE — Timecode Mastery v5 (2026-11-27)

User order 2026-11-27 08:53 PST ("is ko fix kr dijiye"). Reverses the
2026-11-26 "1 sentence = 1 window" rule and the 01:12 PST cancelled merge
proposal. User ne kaha "abhi link mt dena" — Round 29 build ka link sirf
uske kehne par.

## Rule (user ke exact words)

1. Consecutive POORE sentences merge karke EK window banao jab tak window
   MINIMUM 5s na ho jaye.
2. MAXIMUM 10s per window — 10s se zyada merge mat karo.
3. Ek sentence jo khud 10s se bada ho, POORA rehta hai (extend allowed) —
   sentence KABHI split nahi hota, ek sentence ke 2 timecode kabhi nahi.
4. Agar merge karne se 10s cross ho jaye to chhoti window waisi hi rehne do
   aur report me flag karo (silently drop mat karo).
5. Merged window ka image prompt (Step 3) us window ke SAARI sentences se
   bane — combined prompt. Prompt count = window count.
6. Timecode list, upload placement, CapCut draft, captions — sab merged
   windows ko follow karein.

## Short windows kyun aate the (source-verified)

Timecode Mastery v4 rule "1 sentence = 1 window" tha, isliye 1.3s ka
sentence = 1.3s ki window. Short window bug nahi tha — sentence ki asli
length hi window ki length thi. Merge ab floor lagata hai (5s), sentence
ko tode bina.

## CONFIRMED ROOT CAUSE — 301/311 (user screenshots + programmatic check)

- Generator ne 311 images banayi thi; ZIP/extract me sirf 301 aayi.
- Wajah generation failure NAHI hai. Wajah duplicate-timecode filenames:
  `tc(w.start)` sirf second-precision (M-SS) likhta hai; do windows ek hi
  second (0:14) me shuru hon to dono ko same timecode milta hai → dono
  images ka naam `0-14.png` → ZIP/extract me ek ne doosre ko overwrite
  kar diya.
- Programmatic check (09:03 PST): 311 prompts, 301 unique timecodes,
  10 duplicates CONFIRMED, har ek x2: #0-14, #0-24, #0-39, #3-11, #3-24,
  #11-14, #15-42, #16-00, #18-40, #26-04. Order chronological, har prompt
  me sentence hai.
- Merge isko permanently khatam karta hai (duplicate-start windows ek
  merged window ban jate hain → ek prompt, ek image, ek unique filename).
- Turant workaround (purane projects ke liye): 10 colliding images
  generator se alag se Download karke Step 5 ki khali tile par Add Media
  se lagao.

## Mechanism chuna — `-2`/`-3` suffix, sirf PRINTED timecode par

**Chuna gaya:** har window ko ek unique PRINTED timecode `w.tc` milta hai
(`buildWindows` me assign hota hai). Pehli window apna plain tc rakhti
hai (`#0-14`); usi second ki 2nd/3rd window ko `-2`/`-3` suffix milta hai
(`#0-14-2`). Sirf prompt line (filename ka source) suffix carry karti
hai; `tc()` function, winList, transcript aur real window starts UNCHANGED
rehte hain.

**Kyun ye form (alternatives ke against):**
- `tc()` ko sub-second precision me badalna (e.g. `#0-14.4`) poora
  matching tod deta: `placeImageFile` ka rank-0 tc-string match, Studio
  Pro ka `spTcOf`, aur saare timecode displays `M-SS` par bane hain.
- Scene-number suffix (`#0-14-sc09`) `placeImageFile` ke `scene-NN`
  regex (`/scene[-_ ]?(\d+)/i`) se match nahi karta ("sc09" ≠ "scene09")
  aur external generator ke filename parse ka bharosa nahi.
- `-2` suffix timecode-shaped token rehta hai: generator leading token ko
  filename banata hai (`0-14-2.png`), aur `placeImageFile` suffix parse
  karke (`/(\d+)-(\d{2})-(\d+)\./`) file ko Nth same-second window par
  EXACT place karta hai — arrival order se independent (pehle file
  reverse order me aaye to bhi sahi scene par lagti hai). No suffix =
  purana behaviour (first empty candidate), backward compatible.
- CapCut draft scene-NN naam (`scene-01.jpg`) use karta hai, timecode
  nahi — draft bilkul unaffected hai.

**Residual risk (honest):** suffix external generator par depend karta
hai — agar generator leading token ko strictly `M-SS` parse karke `-2`
strip kar de to collision wapas aayega. Us case me bhi loss SILENT nahi
hoga: `placeImageFile` duplicate report + Studio Pro `dupTc` report me
naam aayega.

## Echo dedup

Groq/Whisper kabhi segment boundary par aakhri word repeat kar deta hai
(`#8-57` me poora sentence "...a propósito." + `#9-00` me akela
"propósito."). Aisi window — ONE short word (≤2s) jo previous window ke
aakhri word se `normWord`-identical ho — echo hai, sentence nahi: previous
window me fold hoti hai (end extend, word repeat NAHI hota), aur
`winReport.dupEchoes` me report hoti hai. Merge se PEHLE chalta hai, isliye
merged text me word kabhi do baar nahi aata. Merge thresholds se
independent hai (≥5s window ke baad bhi fold hota hai).

## Merge se THEEK NAHI HOGA — alag issue (transcribe-quality)

11 sentences GARBLED hain (prompt file me hi, transcribe issue — paste
artifact nahi): #1-19, #4-24, #7-19, #9-00 (split fragment, upar echo
dekho), #10-13, #13-19, #16-18, #17-53 (truncated), #19-20, #22-15,
#25-14 (words ke letters/syllables missing, e.g. "todav", "ox", "est pr",
"evoluci", "respiraci"). Merge text ko chhoota nahi — words guess karke
theek MAT karo. Fix = original script se sahi sentences restore karna ya
dobara transcribe.

## Kya badla (live sources, dono builds identical)

- `buildWindows` (`index.html`): constants `MAXW=8, MINW=4` → `MAXW=10,
  MINW=5`; merge pass (spoken durations par, HOLD se pehle); echo-dedup
  pass (merge se pehle); unique-tc assignment (`w.tc`); `winReport` me
  `mergedWindows`, `dupEchoes`, `tcCollisions` naye.
- `buildPrompts` + Studio Pro prompt map: prompt tc = `w.tc ||
  tc(w.start)` — combined prompt merged window ke saare sentences se.
- `placeImageFile`: `-N` suffix parse + Nth same-second window selection;
  no suffix = purana behaviour.
- Status line + `renderWindows`: merged badge (✓ green), collision count,
  echo count.
- UNTOUCHED (G10, sirf grouping chheda): HOLD normalization,
  `extendLastWindowToAudio`, `placeImageFile` tc-string rank-0 match,
  `createCapCutDraft` totalUs/pairing, preflight structure,
  `buildCapChunks` (captions real word times se, window-independent).
- Studio Pro ka `spTcOf`/`dupTc` NAHI chheda (G11): disambiguated file
  Studio Pro me drop karne par 2nd file `dupTc` report me aayegi (visible,
  silent nahi) — known limitation.

## Existing projects par asar

- Merge sirf NAYE transcribe par lagega. Breath-hold 311-window project ko
  dobara transcribe karna padega.
- Re-transcribe ke baad kuch purani timecode-named images (2nd sentence
  wali, e.g. `0-15`) unplaced hongi — report me naam aayenge, silently
  drop nahi hongi; dobara generate karni hongi.

## Files

- `patch-merge.js` — merge pass (MAXW/MINW, status, badge).
- `patch-merge2.js` — echo dedup + unique tc + placeImageFile suffix.
- `test.js` — focused merge test, real `buildWindows` + `placeImageFile`
  vm me: **61/61 PASS** (breath-hold example 8→3 windows, boundaries
  2+3=5, 3+5=8, 12s whole, 4+8 no-merge+flag, duplicate-start, echo,
  garbled passthrough, suffix placement incl. reverse order + duplicate
  re-upload + date-name fail-safe, Admin output identical).
- `draft-test.js` — real `createCapCutDraft` on 3 merged breath-hold
  windows: **10/10 PASS** dono builds (duration 19200000us, fps 30,
  3 video segs contiguous 0→19.2s, audio clip null, preflight 3/3).
- Harness v2 markers MRG-M1..M12 (`run-all.js`, AUDIO agent).

## Verification (2026-11-27)

- Focused merge test: 61/61 PASS. CapCut draft test: 10/10 PASS × 2 builds.
- Harness v2 `--both`: **215 PASS, 0 FAIL, 1 SKIP — GO** (191 + 24 naye
  MRG markers; 1 SKIP = UPD-M4 Admin by design).
- Regression: panels 88/88, Studio Pro final flow 36/36, Edge TTS 92/92.
- NO Windows live test — asli proof user ka PC test hai (re-transcribe →
  merged windows → prompts → images → Step 5 → CapCut draft).
