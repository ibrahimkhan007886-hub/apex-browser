# Mr Video Agent — AGENT.md

## Scope — sirf apna part

Make Video — Full Editor (Step 6): preview, timeline (V1 / A1 / T1 lanes), caption presets,
transitions, effects, Fast Render / realtime render, export dialog (Codec / Color / Audio Format),
CapCut draft export. Step 2 transcribe, Step 3 prompts, Step 5 upload — doosre agents ka part.

## Is part ka kaam kya hai

- Jo scene dikhe, wahi sentence bole — **image, audio aur caption teeno ek hi time par.**
- Caption preset dabate hi preview + T1 lane + Fast Render + CapCut — chaaron jagah wahi style.
- Render fast ho — Fast Render canvas CPU-rasterised (`willReadFrequently:true`, GPU→CPU
  readback nahi), resolution ke hisaab se level-valid codec (`fastRenderCodec`: 720p
  `avc1.42001f`, 1080p `avc1.640028`, 1440p `avc1.640032`), hardware encoder probe
  (NVENC/QuickSync/AMF via `ffmpegHwEncoderUsable` + VideoEncoder probe; na mile to software
  + warning toast "Update GPU drivers"). NOTE: `hardwareAcceleration:'prefer-hardware'` sirf
  Electron compositing hai — ye VideoEncoder ko affect NAHI karta (render fix 2026-11-27 ne
  prove kiya). Quality 1080p, no downscale.
- CapCut me kholte hi draft **same-to-same** set ho — images apni timecode par, audio poora,
  captions wahi style/color/size, transitions/effects wahi. Kuch shift, missing ya alag nahi.

## Rules

1. **Timeline total hamesha = audio duration.** WAPCut benchmark: Big Cycle 4:17.6.
   Total chhota bana (jaise 3:52) to images aage chalengi — ye sabse bada bug hai.
2. **Image apne EXACT timecode par.** Clip start = filename timecode; clip agle timecode tak;
   last clip audio end tak.
3. **Caption preset = preset.** T1 lane kabhi hardcoded colour nahi (`updateT1CapColors` har preset
   change par chale). Transition `slide` ka CapCut map `slideleft` hai — `violet` kabhi nahi.
4. **Zero-duration window kabhi emit nahi hoga.** Empty scene neighbour me merge ho, report me naam aaye.
5. **Overlap ≤0.5s auto-correct** (pehle scene ka end trim, `autoCorrected` me naam); real >0.5s overlap
   do non-empty windows ke beech BLOCK kare, scene + time bataye.
6. **CapCut preflight export se pehle chale** — pairing scene-NN filename se, image exists, window valid,
   first scene 0 se, no gaps/overlaps, total == audio duration, captions windows ke andar.
   Fail ho to export ruke, scene + time + problem bataye, khaali draft folder delete ho.
7. **Jo CapCut me transfer nahi ho sakta, wo report ho — kabhi fake nahi.**
   (sepia, hue-rotate, 14 atmosphere FX, sticker emoji, `violet` transition — timeline.txt me likha jaye.)
8. **Caption size lock:** long captions 2 lines me wrap hon, shrink nahi
   (`force_apply_line_max_width: true`, `line_max_width` 0.88 landscape / 0.92 portrait).
9. **Timecode Mastery v2 (user order 2026-11-28, SUPERSEDES v1 — guide only, code
   Mr Audio Agent / tool-side ka hai, main chhedunga nahi):** MIN 3s / window 5s par
   pahunchte hi pehle full stop (.) par ROKO / MAX 7s (pehle 10s tha) / single sentence
   >7s → COMMA par split, dono taraf complete clauses, har hissa ≥3s; ek image kabhi
   11s nahi chalegi. Proof case: anarcho-tyranny window #0-00 (11.0s, "A repeat offender
   shatters a storefront at noon and walks free before dinner, while an honest builder
   who misfiles one municipal permit faces ruthless state seizure.") → 2 windows (~5s + ~6s).
   Mera area: split ke baad captions + CapCut draft wahi rahen (Rule 10, CHECKLIST M20–M21).
10. **Caption accuracy lock (user order 2026-11-28 — MERA area):** comma-split/merge sirf
    WINDOWS (images) badle — captions hamesha real Groq word timestamps se aati hain
    (`S.allWords` → `buildCapChunks`, 4-word groups; chunk start = pehle word ka start,
    end = aakhri word ka end — Admin index.html:4421 me verify kiya). Window split ke
    baad har caption chunk ka start/end EXACTLY same rehna chahiye — **0 diff**,
    koi bhi diff = NO-GO. Caveat: ye sirf tab true hai jab real `S.allWords` hon;
    words khaali hon to `buildCapChunks` ka synth fallback window text/times se banta hai
    (aur split se badlega) — isliye M20 check hamesha real Groq words wale project par chalao.

## Pass / Fail

- PASS: `CHECKLIST.md` ke saare checks green.
- FAIL: ek bhi check fail → **NO-GO. Delivery rukegi, link nahi milega.**

## Files

- `CHECKLIST.md` — har build se pehle ke checks.
- `NEVER-AGAIN.md` — past bugs, permanent tests.
