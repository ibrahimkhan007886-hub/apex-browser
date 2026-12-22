# Mr Motion Agent — Muse-side — NEVER-AGAIN.md

Past bugs jo permanent test ban gaye. Jab bhi koi bug fix ho, uski entry yahan aati hai —
aur uska test har delivery me chalta hai, taaki wo galti dobara kabhi na ho.

## 1 — Doctor motion me character drift (2026-11-28)

- **Kya hua:** Doctor + heart diagram ki motion video me doctor bolta/point karta dikha, heart stable raha — par baal pehle frame me straight, baad me curly ho gaye; ghadi bracelet se round watch ban gayi; chehra bhi badla.
- **Lesson:** Generic motion (bina sentence ke) character drift karta hai. Motion hamesha sentence + still camera ke saath banao.
- **Permanent test:** CHECKLIST M5 — har video ke start/mid/end frames me chehra, baal, ghadi, text same hon.

## 2 — GOLD chart v1 me end zoom ne title kaat diya (2026-11-28)

- **Kya hua:** GOLD REAL MONEY motion v1 me bars bhare, coins solid gold bane — par end me camera zoom ho gaya, title "GOLD REAL MONEY" cut gaya, TIME axis aur "EXCESSIVE SPENDING" side se cut ho gaye.
- **Fix:** v2 no-zoom redo — prompt me "camera completely still, NO zoom in, NO zoom out, NO pan, NO crop, title aur TIME hamesha fully visible" likha; full frame end tak raha.
- **Permanent test:** CHECKLIST M4 — koi bhi frame zoomed/cropped ho to FAIL, dobara banao.

## 3 — GOLD chart me text glitch (2026-11-28)

- **Kya hua:** v1 aur v2 dono me beech ke ek frame me "EXCESSIVE SPENDING" ka "SPENDING" gayab / aadha dikha, phir wapas aa gaya.
- **Lesson:** AI motion text glitch karta hai. Ye chhupane wali baat nahi — user ko batao, aur sentence-matched redo me text ko "stays readable and unchanged" likho.
- **Permanent test:** CHECKLIST M5 — text loss check har frame me.

## 4 — Motion me voice ka risk / SFX rule (2026-11-28)

- **User rule:** Motion me koi voice nahi honi chahiye; jarurat ho to sound effects use karo, 25% volume ke saath.
- **Fix:** SFX sirf synth, master gain 0.25 / ffmpeg `volume=0.25`; Gold case me coin pings, mean −40.5 dB / max −14.0 dB, no voice. SFX ki awaaz sun kar verify nahi hui — sirf code-level gain fixed hai, ye caveat hamesha batao.
- **Permanent test:** CHECKLIST M6 — voice none, SFX 25% ya none, volumedetect se check.

## 5 — Runway credits 0 — Runway se SFX/video mat maango (2026-11-28)

- **Kya hua:** Runway Free plan, remaining credits ~0 (plan 0, purchased 0) — checked 2026-11-28. Runway video/SFX paid-only hai.
- **Rule:** Runway se motion ya SFX generate mat karo. Muse `media.generate_video` + locally synthesised SFX (ffmpeg / Python numpy, free) use karo. User ko ye limit saaf batao.
- **Permanent test:** CHECKLIST M6 — Runway call se pehle credits check; 0 ho to free path lo.

## 6 — Duration: media tool 10s deta hai, timecode 5–8s hota hai (2026-11-28)

- **Kya hua:** Timecode v2.3 MIN 5s / MAX 8s hai, par `media.generate_video` 10s video deta hai (Doctor 10.0s, Gold v1/v2 10.0s).
- **Rule:** 10s ko 5–8s mat kaho. Duration honestly report karo, edit me trim karo.
- **Permanent test:** CHECKLIST M7.

## 7 — ZIP me sirf plan nahi, asli videos hone chahiye (2026-11-28)

- **Kya hua:** Pehle audit ka P0: ZIP me sirf plan ja raha tha. Fix: ZIP me ab asli `.webm` motion videos jaate hain (`videoBlob` generate hote hi set hota hai).
- **Rule:** ZIP deliver karne se pehle check karo — videos asli hon, sirf `motion_plan.txt` nahi.
- **Permanent test:** CHECKLIST M8.

## 8 — ZIP JSZip CDN par depend karta hai (2026-11-28)

- **Kya hua:** Audit capture me JSZip CDN (`cdnjs.cloudflare.com/ajax/libs/jszip/3.10.1/jszip.min.js`) 2 baar load fail hua (ERR_SOCKS_CONNECTION_FAILED). ZIP upload/download us library par depend karta hai.
- **Rule:** Live page par ZIP download alag se test karo; CDN fail ho to JSZip ko locally bundle karo.
- **Permanent test:** CHECKLIST M8 — ZIP path live test.

## 9 — Bina sentence ke motion generic hota hai (2026-11-28)

- **Kya hua:** Inspection ne confirm kiya: bina timecode+sentence ke har scene default 6s banta hai, warning aata hai "Sentence nahi hai — motion generic banega", motion generic glow/pulse hota hai.
- **Rule:** Sentence-matched motion ke liye timecode + sentence maango; bina sentence ke generic motion ko sentence-matched mat kaho. Audio/transcribe is tool ke inputs hi nahi hain.
- **Permanent test:** CHECKLIST M1 / M3.
