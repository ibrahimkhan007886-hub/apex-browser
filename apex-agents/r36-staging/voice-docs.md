# Mr Audio additions — Round 36 (v1.0.7) — Voice Boxes + Voice Lock
# Worker 4. STAGING ONLY — parent merges into mr-audio/CHECKLIST.md (new M13) and
# mr-audio/NEVER-AGAIN.md. Do NOT edit those files directly (another worker shares them).
# Patch: apex-agents/voice-boxes/patch.py | Tests: apex-agents/voice-boxes/test.js (152 PASS, 0 FAIL)
# Fix verified in source + vm tests on BOTH builds (Admin + Team, byte-identical logic).
# Patch NOT applied to live source by this worker — build worker applies it.
# No live Windows PC test yet — manual PC test still pending (see M13 last check).

## CHECKLIST — M13 (paste after M12)

## M13 — Voice Boxes + Voice Lock (Step 1 Script to Audio) — 2026-11-28 (user order, screenshots)
**COMMAND:** Voice selection Step 1 ke FIRST "upload script" section me ho; voices
ALG-ALG box me dikhein (free Edge TTS ek box, Groq ek box, HeyGen/tools ek box) —
dropdown ke bajay box se select karein; jis voice ko select karein, audio EXACTLY
usi voice me aaye — voice change na ho; ye voice UI SIRF script-to-audio ke liye hai;
version check (v1.0.7, 48 voices: 10 VOICE_OPTIONS + 38 Edge).
**FIX (dono builds, `index.html` only, version 1.0.7 — no bump):**
- Step 1 paneTTS ke top me (Language/Listen grid ke neeche, Script box se pehle)
  `#voiceBoxes`: 3 boxes — FREE Edge TTS (38 buttons) / Groq Orpheus (8) /
  HeyGen (2). Voice Group filter (`#voiceMode`, wahi label) boxes ke header me.
  Buttons SAME `VOICE_OPTIONS` / `EDGE_VOICE_OPTIONS` arrays se bante hain —
  naam/label/value EXACT, sirf regrouping. Box click hidden `#ttsGroqVoice`
  select (wahi single value jo Generate Audio padhta hai) + `syncVoice` set karta
  hai. `troy`/`austin` ke do-do labels hain — dono ek saath selected dikhte hain.
  HeyGen box FREE group me hidden rehta hai (pehle jaisa hi), ALL me dikhta hai.
- VOICE LOCK (btnGroqTTS handler): (a) Edge auto-switch HATAYA — selected Edge
  voice kabhi doosri Edge voice se replace nahi hoti; (b) Groq voice + non-English
  script + Gemini key par ab ERROR aata hai (selected voice ka naam + language)
  — Gemini ki ALAG voice se audio nahi banta; (c) koi chunk `provider: 'gemini'`
  (main.js Groq-fail fallback) lautaaye to poori generation abort + voice-lock
  error; (d) browser-mode Gemini fallback bhi fail-closed throw karta hai.
  Lock fail par KOI audio nahi banta. Preview (5-sec) is lock ke bahar hai —
  woh file nahi banata; uska Gemini mapping waisa hi hai (label ke saath).
- Step-1-only: Listen `#ttsVoice`, `ttsGroqLang`, Translate aur baaki voice UIs
  untouched. TTS routing, voice naam/label, `main.js` untouched.
**CHECK:**
- [ ] Step 1 kholo → Script box se PEHLE 3 voice boxes dikhein (Edge 38 / Groq 8 /
      HeyGen 2 — FREE group me HeyGen box hidden; ALL chuno to dikhe).
- [ ] Har box se ek voice chuno → "Selected voice" note wahi naam dikhaye;
      Generate Audio dabao → audio EXACTLY usi voice me bane (Edge Guy chuno to
      Guy, Jorge nahi; Groq VALENTINO chuno to troy).
- [ ] Groq voice + Spanish script + Gemini key saved ho → error aaye ("Voice lock
      — you picked APEX VALENTINO ..."), KOI audio na bane, Gemini voice na bole.
- [ ] Groq fail (limit) par Gemini backup se audio NA bane — voice-lock error aaye,
      mixed-voice file na bane.
- [ ] HeyGen voice bina HeyGen key ke → "Send the script to me..." message, koi
      HeyGen call nahi, koi audio nahi.
- [ ] Listen (browser voice) dropdown pehle jaisa kaam kare; Translate me koi
      voice box na aaya ho.
- [ ] Manual PC test: upar ke saare steps real app par haath se check karo — vm test
      (152 PASS) fake DOM/backend par hai, live Electron proof nahi.

## NEVER-AGAIN — entries (paste at end of NEVER-AGAIN.md)

- **2026-11-28 — Voice lock toota hua tha: generation selected voice ko chupchaap
  badal deta tha (3 substitution paths, source se verify kiya).**
- **User order:** "jis voice ko select karein, audio EXACTLY usi voice me aaye —
  voice change na ho."
- **Paths (Admin `index.html`, btnGroqTTS handler):** (1) Edge auto-switch —
  selected Edge voice ko `EDGE_VOICE_DEFAULTS[detected-lang]` se replace karta tha
  (aaj dead code tha: `isEdge` us block ke neeche declare hai, isliye undefined —
  par source me live substitution path tha); (2) Groq voice + non-English script +
  Gemini backup key → Gemini TTS bolta tha ek ALAG prebuilt voice se
  (Aoede/Kore/Leda/Charon/Fenrir/Puck), status me "using Gemini backup voice"
  likh kar; (3) `main.js` `groq-tts-chunk` Groq fail (429/limit/network) par
  Gemini fallback karta hai — wahi ALAG voice, kabhi ek hi file me Groq +
  Gemini chunks mixed. Teeno me user ko pata bhi nahi chalta tha ki voice badal gayi.
- **Fix (2026-11-28, Team + Admin, patch `apex-agents/voice-boxes/patch.py`):**
  (a) Edge auto-switch hata diya — selected Edge voice jaisi hai waisi bolti hai;
  (b) Groq + non-English + Gemini key par ab ERROR (selected voice ka naam +
  language), koi audio nahi; (c) `provider: 'gemini'` chunk milte hi poori
  generation abort + voice-lock error — mixed-voice file kabhi nahi; (d) browser-mode
  Gemini fallback fail-closed throw karta hai. `main.js` chheda nahi — substitution
  renderer-side roki gayi hai. Handler me ab `voice` ki ek hi assignment hai
  (read), aur har backend ko exact `voice: voice` milta hai.
- **Permanent test:** `apex-agents/voice-boxes/test.js` — 152 PASS, 0 FAIL (dono
  builds): 48 buttons exact values/labels + box click → generation value +
  duplicate troy/austin dono selected + HeyGen gating + FREE→ALL→FREE reset +
  REAL handler vm scenarios (Edge Guy, Spanish+Groq+Gemini error, Gemini-provider
  abort, Groq happy path exact passthrough, HeyGen bina key error) + G10 md5 +
  untouched voice helpers + inline-script syntax. CHECKLIST M13.
- **Lesson (hamesha yaad rakho):** "Backup/fallback" ka matlab kabhi voice badalna
  nahi hota. Koi bhi fallback jo output ki pehchan (voice) badal de, woh
  substitution hai — use ERROR banao, silent nahi. Aur dead code bhi substitution
  path hota hai: `isEdge` jaisi hoisting bug use aaj rok rahi thi, kal koi
  "fix" use zinda kar deta — isliye dead substitution ko bhi hatao, chhodo nahi.

- **2026-11-28 — Voice picker galat jagah tha + ek combined dropdown me 48 voices
  (user report, Step 1 screenshots).**
- **User report:** "voice selection pehle 'upload script' section me ho; voices
  ALG-ALG box me dikhein — dropdown ke bajay box se select karein."
- **Kya tha:** Asli generation voice (`#ttsGroqVoice` + `#voiceMode`) neeche
  "Script to Audio — Groq / Edge TTS" subsection me tha — Generate Audio button
  ke NEECHE — jabki upar sirf Listen-only browser voice dikhta tha. 48 voices ek
  hi dropdown + optgroup me the.
- **Fix (2026-11-28, Team + Admin, patch `apex-agents/voice-boxes/patch.py`):**
  picker paneTTS ke FIRST section me `#voiceBoxes` ke roop me — Edge (38) /
  Groq (8) / HeyGen (2) alag boxes, `#voiceMode` header me. Purana `#ttsGroqVoice`
  select hidden backing value ke roop me rakha gaya hai (wahi value generation
  padhta hai), isliye naam/label/value/routing EXACT same hain — sirf UI grouping
  badli. `#ttsVoice` Listen dropdown untouched.
- **Permanent test:** `apex-agents/voice-boxes/test.js` — boxes first-section order
  + 38/8/2 counts + exact values/labels + hidden backing select + Listen intact.
  CHECKLIST M13.
- **Lesson:** Selection UI ko us action ke paas rakho jo use karta hai — voice
  picker Script box aur Generate button se door hoga to user galat voice se
  audio bana lega. Aur backing value ko kabhi do jagah mat rakho: ek hidden
  select = ek sach (single source of truth), boxes sirf uska chehra hain.
