# Mr Audio Agent — CHECKLIST.md

Har build se pehle run karo. Ek bhi FAIL = NO-GO.
Marker checks harness (`run-all.js`, AUD-*) se; functional checks harness + manual test se.

## M1 — Voice gate
- [ ] Script aane par voice confirm gate maujood hai — 'my vioce spanish'
      (`d51968d376d646c6bb1657f0ed9aba7c`) ya 'IBRAHIM KNIGHT'
      (`2329f1e2d1ee4438ac59e9853ff2a610`) poochhe bina audio generation shuru nahi hota.
- [ ] Sirf VOICE, kabhi avatar nahi; voice settings kabhi change/reset nahi hoti.
- **Pass:** gate maujood. **Fail:** gate missing ya default voice se audio ban jaye.

## M2 — Free model + wallet $0
- [ ] Sirf `heygen-voice-1-turbo-free` use hota hai (es/en by script), kabhi paid model nahi.
- [ ] Wallet $0.00 verify hota hai; 429 aaye to generation ruke + user ko bataya jaye.
- [ ] Assemble: concat → atempo 0.95 → loudnorm I=-16 LUFS → MP3 128k.
- **Pass:** teeno sahi. **Fail:** paid model ya wallet charge.

## M3 — No voice cloning
- [ ] Supplied audio file se clone karne ka koi rasta nahi; doosre creator ki voice ko
      user/bhai ke naam se rename karne ka koi rasta nahi.
- [ ] Safe path hi dikhe: owner ki khud ki clean 1–3 min recording + consent, HeyGen Studio me clone.
- **Pass:** clone path band. **Fail:** clone/rename ka option maujood.

## M4 — Transcribe + merge rule (5–10s)
> NOTE 2026-11-28: is section ka merge-rule hissa SUPERSEDED — ab **M12 (Timecode Mastery v2)**
> chalta hai. Baaki checks (model, splitNoPunctUnit, zero-duration) same hain.
- [ ] Groq: model `whisper-large-v3-turbo`, `verbose_json`, word timestamps; free per-file limit 25 MB.
- [ ] `splitNoPunctUnit` maujood; 10-case sentence suite 10/10 (Mr Image Prompt Agent ke IMG-F1 jaisa).
- [ ] Zero-duration words (start==end) kabhi window na banayen — proportional fallback ya
      neighbour merge + report.
- **Pass:** teeno sahi. **Fail:** zero-duration window bane.

## M5 — Keys
- [ ] Groq/Gemini key ki koi value chat, memory ya kisi file me record nahi hoti.
- [ ] Team 3 Groq + 1 Gemini row, Admin 5 Groq + 1 Gemini row; rotation capped 1→2→3 (Team). (R40 user order: "Gemini ka 3 hai to 2 hta dena" — `getGeminiKeys` returns `[key1]` only, both builds.)
- [ ] Har member apni key khud paste/test/save kare — per-PC keys.
- **Pass:** teeno sahi. **Fail:** key value kahin likhi mile.

## M6 — Script-to-Audio limits
- [ ] Max 10,000 words/generation; Groq/HeyGen list maujood (APEX VALENTINO, Apex Horror,
      APEX PSYCHOLOGY 2D, APEX BRAIN, APEX KNIGHT, Atlas-PlayAI, Celeste-PlayAI, Mason-PlayAI + 2 clones)
      + 38 Edge TTS free voices (Spanish 13, English 19, Hindi 2, Urdu 4) — Make Audio select me
      'FREE — Edge TTS (no key)' group me, niche-wise (Documentary/Motivation/Horror/Education/Reels/British).
- [ ] APEX voices Groq ready-made hain, clones nahi — ye kahin galat claim na ho.
- **Pass:** dono sahi. **Fail:** limit ya voice list galat.

## M7 — Edge TTS (FREE, no key) — 2026-11-27 (38 voices Round 28 se)
- [ ] 38 voices: Spanish 13 (es-MX Jorge/Dalia, es-ES Alvaro/Elvira/Ximena, es-US Alonso/Paloma,
      es-AR Elena/Tomas, es-CO Gonzalo/Salome, es-CL Catalina/Lorenzo), English 19 (en-US
      Guy/Jenny/Aria/Eric + Christopher/Brian/Roger/Andrew/Steffan/Emma/Ana/Michelle/Ava,
      en-GB Ryan/Thomas/Sonia/Libby/Maisie/Mia), Hindi 2 (hi-IN Madhur/Swara),
      Urdu 4 (ur-PK Asad/Uzma, ur-IN Gul/Salman) — sab live verify.
- [ ] 36 FAILED naam (Davis, Tony, Jason, Brandon, Ashley, Amber, Sara, Jane, Oliver, Elliot,
      Bella, Beatriz, Luciano, Dario, Elias, Teo, Irene, Laia, Jacob, Allison, Olivia, Noah,
      Ethan, Hollie, Abbi, Alfie, Candela, Cecilio, Gerardo, Marina, Abril, Arnau, Saul,
      Triana, Vera) + ElevenLabs naam (Adam, Josh, Aaron, Natasha...) kabhi add NAHI hone chahiye.
- [ ] Urdu: language select me Urdu option (ttsLang + ttsGroqLang), default Asad; script Urdu ho
      to auto-switch (Arabic script = pakka; Roman Urdu best-effort — Roman Hindi bhi 'ur' par
      aa sakta hai, user ek click me voice badal sakta hai).
- [ ] Edge voice select karne par Generate → MP3 bane + Step 1 me auto-load; preview bhi kaam kare.
- [ ] Edge ke liye key field/key check kabhi na aaye; offline ho to saaf error
      ('Internet needed for Edge TTS voices').
- [ ] Groq/HeyGen flow untouched — Groq English-only routing, key checks, 200-char chunking same.
- [ ] Edge unofficial/free endpoint hai (no SLA) — Groq primary rahe; fail ho to error saaf bataye.
- **Pass:** sab sahi. **Fail:** Edge voice se audio na bane, ya Groq flow toote.

## Manual test (user)
- [ ] HeyGen audio: total words, duration, speed 0.95, wallet $0.00 — delivery me sirf ye chaar cheezein.

## M8 — Short-window merge (5–10s) + unique timecode + echo dedup (2026-11-27)
> NOTE 2026-11-28: is section ka merge-rule hissa SUPERSEDED — ab **M12 (Timecode Mastery
> v2: MIN 3s / close 5s / MAX 7s / comma-split >7s)** chalta hai. Unique tc (`-2` suffix), echo dedup, garbled-sentence
> note — same hain, M12 ke saath padho.
- [ ] Rule (SUPERSEDED — live rule M12 v2 hai): consecutive POORE sentences merge karke EK window — MIN 3s, MAX 7s; >7s single sentence comma-split (dono hisse ≥3s, COMPLETE clauses); sentence comma ke alawa kabhi split nahi.
- [ ] `buildWindows`: v1 code `MAXW=10, MINW=3, CLOSEW=5` (Round 34 DONE, M11); v2 me `MAXW=7` — tool-side code change Round 35 me, user ke haan par (M12). Merge spoken durations par (HOLD se pehle); merge na ho sake to chhoti window flagged (`shortWindows`), silently drop nahi.
- [ ] Merged window ka prompt uske SAARI sentences se bane (combined prompt); prompt count = window count.
- [ ] CONFIRMED ROOT CAUSE 301/311: duplicate second-precision timecodes (`tc()` M-SS) → same filename `0-14.png` → ZIP overwrite. 10 duplicates x2: #0-14, #0-24, #0-39, #3-11, #3-24, #11-14, #15-42, #16-00, #18-40, #26-04.
- [ ] Unique tc: pehli window plain `#0-14`, 2nd/3rd ko `-2`/`-3` suffix SIRF printed tc (`w.tc`) par; real starts + `tc()` unchanged; `placeImageFile` suffix se Nth same-second window par exact place kare (reverse order bhi).
- [ ] Echo dedup: akela word jo previous window ke aakhri word ka repeat ho (e.g. "propósito." #9-00) previous window me fold ho, word ek baar; `winReport.dupEchoes` me report.
- [ ] Garbled sentences (11: #1-19, #4-24, #7-19, #10-13, #13-19, #16-18, #17-53, #19-20, #22-15, #25-14) merge se theek NAHI hote — words guess karke theek mat karo; fix = original script restore ya dobara transcribe.
- [ ] Captions (`buildCapChunks`) real word times se — merge se untouched; HOLD / extendLastWindowToAudio / createCapCutDraft / preflight structure untouched.
- [ ] Tests: `~/workspace/apex-agents/timecode-merge/test.js` 61/61 + `draft-test.js` 10/10 × 2 builds + harness MRG-M1..M12.
- **Pass:** sab sahi. **Fail:** short window merge na ho, duplicate tc file overwrite ho, ya echo word do baar aaye.

## M9 — Transcribe guard: garbled Spanish kabhi silent nahi (2026-11-27)
- [ ] ROOT CAUSE (diagnosis 09:43): APEX code text ko corrupt NAHI karta — corruption Groq Whisper ke
      response me hi thi (segments + words dono identically truncate, isliye `wordMismatches` 0 raha).
      APEX missing letters repair NAHI kar sakta — guard DETECT + RETRY + WARN karta hai.
- [ ] DETECT: har chunk ka cross-check (`segments[].text` join vs `words[].word` join vs top-level
      `json.text`, count mismatch > max(2, 5%)) + accent-truncation scan (350-word Spanish dict:
      token = dict word ka exact prefix + cut char accented ho, e.g. "todav"→"todavía", "ox"→"oxígeno").
- [ ] RETRY: suspect chunk ek baar same settings se dobara, phir text-only verbose_json
      (word timestamps ke bina); retry fail ho to original data use ho (chunk kabhi lose nahi).
- [ ] WARN: `S.winReport.transcriptSuspect` me timecodes ke saath report + transcribe status line me
      saaf warning ("transcript suspect item(s) — check words at ..."); retry se fixed chunks
      "suspect chunk(s) fixed by retry" ke roop me dikhein. Final scan (backstop) finished windows par.
- [ ] Garbled text kabhi auto-correct NAHI hota — buildWindows se byte-identical passthrough (T24 lock);
      user script se theek kare. "bazo"→"vaso" recognition error hai, truncation nahi — code se fix nahi.
- [ ] Scope: sirf Step 2 transcribe (`collect()` path). Studio Pro caption path (`collectOne`),
      merge, CapCut/timing (G10) untouched. G1 English-only UI.
- [ ] Tests: `~/workspace/apex-agents/transcribe-guard/test.js` 52/52 + harness TRG-M1..M8.
- **Pass:** sab sahi. **Fail:** garbled chunk bina warning ke guzar jaye, ya retry me chunk lose ho.

## M10 — Groq 429 resilience: rotation + wait + fallback + resume (2026-11-27, user order 23:22 PST)
- [ ] ROOT CAUSE (diagnosis 23:15 PST): Groq free tier = **7,200 audio-seconds/hour PER Groq account
      (org), not per key** — 429 tha `Used 7077 + Requested 159` (MONEY 1, 164 windows safe).
      Same account ki 3 keys ek hi quota share karti hain — rotation un par kuch nahi kar sakta.
- [ ] ROTATION (central, 23:25 PST user follow-up): `groqTryModel()` — ek model, saari saved keys
      order me; 429 → 5s sleep → agli key. Non-429 (401/413) par turant fail, rotation nahi.
      Keys labeled hain (slot numbers only, values kabhi log/return nahi) — UI me VISIBLE:
      toast + status line + Done line: "Key 1 quota khatam → Key 2 use kar raha hoon".
      Shim `x-apex-model/key/tried/retry-after` headers se metadata pass karta hai.
- [ ] WAIT: Groq ka "try again in XmXXs" parse hota hai (`5m12s`→312s) + retry-after header;
      429 par `S._groqWaitUntil` set + status me "⏳ Wait X, phir Transcribe dabao"; wait khatm
      hone se pehle retry BLOCK hota hai (manual bhi). Wait project-switch se survive karta hai.
- [ ] FALLBACK: turbo 429 (saari keys) → wahi chunk `whisper-large-v3` (non-turbo, alag 7,200 ASPH)
      se retry — SIRF 429 par. Done line me fallback chunk count dikhe.
- [ ] RESUME: successful chunks `S._trResume` me (same File + name + size + duration match) —
      retry sirf failed chunk se, done chunks bina Groq call ke reuse ("already done, reusing").
      `finish()` par clear. 164 windows wala MONEY 1 case: dobara transcribe MAT karo, Step 3 par jao.
- [ ] TRUNCATION: transcribe path me `slice(0,300)` khatm — `groqFullError()` poora JSON rakhta hai
      (cap 4000 safety net). (HeyGen TTS / Groq translate / Groq TTS errors me abhi bhi hai —
      alag features, wait-time nahi hota — scope se bahar, G11.)
- [ ] UNSAVED-KEY WARNING: Key 2–5 type hui par Save nahi hui to warning ("Save Key dabao warna
      rotation me nahi aayegi") — input + blur + Settings open par. Electron rotation SAVED keys
      hi padhta hai.
- [ ] HONEST MATH (kabhi mat chhupao): free tier 7,200s/hour/org; 40× 30-min = 72,000s = 10x quota.
      Fix se ~14,400s/hour (2x) hota hai — 40/hour ab bhi possible NAHI; uske liye alag Groq
      accounts (alag orgs) ya Dev Tier chahiye. Ye limit 429 error box + status + Settings note me
      saaf likhi hai. Kabhi 40/hour ka promise mat karo.
- [ ] Tests: `~/workspace/apex-agents/groq-429-resilience/test.js` 122/122 + harness GR429-M1..M10.
      G10 CapCut/timing md5 unchanged. Live PC test abhi baki hai (real 429 par toast + wait + resume).
- **Pass:** sab sahi. **Fail:** 429 par rotation invisible ho, retry wait se pehle chale, ya 40/hour claim ho.

## M11 — TIMECODE MASTERY v1: transcribe START se DONE tak rule kabhi na toote (2026-11-28, user order)
**COMMAND (user: "jb tk transcribe complete nhi ho, rule nhi bigdea"):** ye rule transcribe ke
har stage par lagoo hai — chunk, guard, buildWindows, merge, HOLD, preflight, status line.
Kisi bhi stage par rule toote to **NO-GO** — transcribe aage mat badhao, pehle theek karo.
**VERSION (user: "agent version bataye"):** har verification/report ke header me likho —
`TIMECODE MASTERY v1 — MIN 3s / close 5s / MAX 10s`. Bina version ke verification adhuri hai.
**RULE (SUPERSEDES M4/M8 ka merge-rule hissa — purana MIN 5s khatm; MAX 10s hissa M12 v2 se superseded):**
- [ ] Har window = COMPLETE meaningful sentence(s). Sentence KABHI beech me na kate —
      comma par bhi nahi. Window ka aakhri word hamesha sentence ka aakhri word ho.
- [ ] MINIMUM 3s per window. 3s se chhoti window FAULT hai — sirf tab allowed jab wo ek
      akeli sentence ho jo merge nahi ho sakti bina 7s cross kiye (tab flagged, silently nahi).
- [ ] CLOSE AT 5s: window 5s par pahunchte hi pehle full stop (.) par ROKO — aage merge mat karo.
      (User example: "Food that used to taste like something starts to taste like nothing, or
      worse, like metal." = 1 window; "I didn't know that. So when she pushed her plate away,
      I did what a loving son does." = 2nd window — 2nd me uske aage kuch nahi.)
- [ ] Agla sentence ~4s ka ho to uska APNA new timecode/window banao (naya image) — pichhli
      window me merge mat karo, chahe pichhli 5s se kam ho.
- [ ] MAXIMUM 7s. Single sentence >7s → COMMA par split (**v2**, 2026-11-28): comma ke dono
      taraf COMPLETE meaningful clauses hon (har hissa ≥3s) to 2 windows banao — ek hi image 11s
      tak nahi chalegi. Comma-split possible na ho (ek hissa <3s, ya comma ke baad adhoora tukda)
      to sentence POORA rahe + flagged. Chhote commas par kabhi split mat karo.
- [ ] DANGLING FRAGMENT kabhi nahi: window ke end par "I didn't" jaisa adhoora tukda kabhi na
      rahe — "I didn't think anything of it. Nobody does." ek hi window me poora aaye.
      (Root cause tha: purana merge comma/time par kaat deta tha.)
**STAGE-BY-STAGE ENFORCEMENT (transcribe complete hone tak):**
- [ ] Stage 1 — Chunk + Groq: word timestamps aayen; zero-duration words kabhi window na banayen
      (M4). Chunk boundaries rule ko tod nahi sakte — chunk beech sentence me khatm ho to
      sentence agle chunk se judkar poora bane.
- [ ] Stage 2 — Guard (M9): garbled chunk detect/retry/warn; garbled text kabhi auto-correct
      nahi — words guess karke theek mat karo (original script restore ya dobara transcribe).
- [ ] Stage 3 — buildWindows: sentence boundaries `splitNoPunctUnit` + capital + pause ≥0.5s /
      comma + sentence-starter + pause ≥0.35s se; abbreviation (Dr./Mr./U.S./e.g.) protected.
      Boundary galat ho to window galat — pehle boundary theek karo.
- [ ] Stage 4 — Merge (yahi M11 rule): upar wale 5 points; merge sirf POORE sentences ka;
      merged window ka prompt uske SAARI sentences se bane.
- [ ] Stage 5 — Echo dedup + unique tc: repeated sentence/word ek baar (15s ke andar repeat =
      echo, hatao; 30s+ baad genuine repeat rehta hai — e.g. "If that's you" 2 baar bola gaya
      tha, dono real the). Same-second windows ko `-2`/`-3` suffix sirf printed tc par.
- [ ] Stage 6 — HOLD + extendLastWindowToAudio + preflight + CapCut draft: structure untouched
      (G10) — HOLD sirf window END badalta hai (agle window ke start tak), sentence ko nahi kaat-ta.
- [ ] Stage 7 — Status/Done line: transcribe complete hone par status line me windows count +
      rule version dikhe; koi bhi warning (short/long/suspect) timecode ke saath report ho.
**PROOF (5-signs case, 2026-11-28 — isi liye ye rule bana):**
- [ ] Original APEX output me 11 echo windows + 1 echo sentence + ~60 mid-sentence splits the —
      isiliye images aage-peeche ho rahi thi. Corrected file v3: 167 windows, 0 duplicate, 0 split.
- [ ] Tests: `~/workspace/apex-agents/timecode-merge/test.js` ko is naye rule (MIN 3 / close 5)
      par update karna hai — purane 5–10s expectations ab valid nahi. Harness markers TMV-M1..M8.
      **DONE 2026-11-28 (Round 34, Item A):** code change COMPLETE — `buildWindows` merge
      section only, Admin + Team `index.html` (byte-identical logic): `var MAXW=10, MINW=3,
      CLOSEW=5;` + merge condition `_cd<CLOSEW && (_cd<MINW || _d<3) && (_cd+_d)<=MAXW`
      + status line `TIMECODE MASTERY v1 — every window 3-10 sec, close at 5s, NEVER split`
      + `under 3 sec` short text. Tests: `timecode-merge/test.js` **83/83 PASS** (Team + Admin,
      incl. Food example TMV-T1 + "I didn't think anything of it. Nobody does." TMV-T2),
      `draft-test.js` **10/10 PASS × 2 builds**, harness `run-all.js --both` **356 PASS,
      0 FAIL, 16 SKIP (GO)** incl. TMV-M1..M8 all PASS. G10 verified: HOLD loop,
      `extendLastWindowToAudio`, `placeImageFile`, `createCapCutDraft` (main.js) aur preflight
      (`capcutVerifySceneTiming`) ke md5 BEFORE = AFTER = Round 33 freeze (koi locked region
      nahi badla); sirf `buildWindows` whole-function md5 badla (authorized merge change).
- **Pass:** saare stages + version header sahi. **Fail:** kisi bhi stage par sentence split ho,
      <3s window bina flag ke ho, 5s ke baad bhi merge chalta rahe, ya version header missing ho.

## M12 — TIMECODE MASTERY v2: MAX 7s + comma-split (2026-11-28, user order)
**COMMAND:** v1 ka rule same hai, sirf MAXIMUM 10s → **7s**. Single sentence >7s ho to COMMA par
split karo — lekin sirf tab jab comma ke dono taraf COMPLETE meaningful clauses hon aur har hissa
≥3s ho. Ek hi image 11s tak nahi chalegi — yahi v2 ki wajah hai.
**VERSION:** har verification/report ke header me likho —
`TIMECODE MASTERY v2 — MIN 3s / close 5s / MAX 7s / comma-split >7s`.
**RULE (SUPERSEDES M11 ka MAX 10s hissa — baaki sab M11 jaisa):**
- [ ] Har window = COMPLETE meaningful sentence(s) ya COMPLETE clause(s). Clause split sirf
      comma par, aur sirf tab jab dono hisse apne aap me poori baat hon.
- [ ] MINIMUM 3s per window (same as v1). CLOSE AT 5s (same as v1).
- [ ] MAXIMUM 7s. Window 7s cross kare to: (a) agla full stop aaye to wahan band karo;
      (b) single sentence chal rahi ho to comma par split karo (dono hisse ≥3s);
      (c) na stop na comma ho to POORA rahe + flagged.
- [ ] Comma-split ke baad har hissa apna timecode + apni image payega.
- [ ] Chhote commas (list, address, "Chapter 1," jaisi) par kabhi split mat karo — sirf
      clause-boundary commas (jaise "dinner, while an honest builder...").
- [ ] **CAPTION ACCURACY LOCK (user order 2026-11-28):** comma-split/merge sirf WINDOWS (images)
      badalta hai — captions hamesha `S.allWords` ke REAL Groq word timestamps se bante hain
      (`buildCapChunks`: words sorted by `start`, 4-word groups; window boundaries se caption
      timing kabhi nahi banti). Split ke baad bhi har caption chunk ka start/end EXACTLY same
      rehna chahiye — verify karo: split se pehle vs baad me `capChunks` compare karo, 0 diff.
      Sirf fallback (word timestamps na hon) me synthetic times windows se bante hain — wo path
      bhi split-proof rahe (words ke times window ke andar evenly, window change par chunk times
      na badlen). Caption timing bigdi to NO-GO.
**PROOF (anarcho-tyranny script, 2026-11-28 — isi liye v2 bana):**
- [ ] #0-00 (11.0s, single sentence, "long clause — kept whole") → v2 me 2 windows:
      W1 "A repeat offender shatters a storefront at noon and walks free before dinner." (~5s) +
      W2 "while an honest builder who misfiles one municipal permit faces ruthless state seizure." (~6s).
- [ ] Tests: `~/workspace/apex-agents/timecode-merge/test.js` ko v2 (MIN 3 / close 5 / MAX 7 /
      comma-split) par update karna hai — purane MAX 10 expectations ab valid nahi.
      Harness markers TMV-M1..M8 (v2 markers TMV2-M1..M4 add karo).
- [x] Tool-side code change + build (Round 35) — DONE 2026-11-28: buildWindows v2 live (`MAXW=7`, md5 `ab6e7123245e0abf58e703364db0710d` dono builds), v1.0.7 exes built (Admin 115,532,405 B / `80d3bb18fd628d604c333b1fcc6ce489`, Team 115,524,497 B / `2a9603ecaa67ecb9b03513ba1a7df805`), timecode-merge 123/123 ×2 builds, caption 14/14 (0 diff), draft 10/10 ×2, harness 364 PASS / 0 FAIL / 16 SKIP. Build local hai — Drive share / update.json push nahi hua (link rule).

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

## M14 — Voice Preview Play Button (Step 1 Voice Boxes) — 2026-11-28 (user order, WhatsApp 06:57 PST)
**COMMAND:** Step 1 Voice Boxes me HAR voice ke saamne ▶ Play button ho (Edge
38 + Groq Orpheus 8 + HeyGen 2 = 48 voices, har ek ka apna button). Play dabate
hi usi voice me FIXED sample line baje — script likhne ki zaroorat nahi. Dusri
voice ka Play dabao to pehli ruk jaye; playing state dikhe.
**SAMPLE LINE (user 06:58 PST, spelling corrected):** "Welcome to APEX Studio
here. Please select the voice and enjoy it." — yehi EK line har voice me bajegi,
sirf voice alag hogi; per-language lines nahi.
**FIX (dono builds, `index.html` only, version 1.0.7 — no bump):**
- `voiceBoxBtn()` har voice ko `<span class="voice-item">` me banata hai: voice
  button + uske bagal me ▶ `.voice-play-btn` (same `data-voice`, title "Play
  sample in this voice: …"). 48 play buttons — voice select karna aur Play
  dabana ALAG kaam hain; Play dabane se selection NAHI badalti.
- `playVoiceSample(voice)`: pehle `stopVoicePlay()` (jo bhi sample baj raha ho,
  ruk jata hai + `speechSynthesis` bhi cancel), phir usi voice me sample line
  — routing 5-sec Preview wali hi, koi doosra TTS path nahi: Edge free
  (`apexAPI.edgeTtsChunk`, no key, voice bina `edge:` prefix ke, rate = Speed
  slider); Groq (`apexAPI.ttsChunk`, `chunkIndex: 0`, Groq key chahiye — sample
  English hai isliye Groq seedha bolta hai; Groq fail par main.js ka Gemini
  backup aaye to status me "(Gemini backup)" likha aata hai, bilkul 5-sec
  Preview jaisa); HeyGen (`apexAPI.heygenTtsChunk`, HeyGen key chahiye,
  `language: 'en'` — sample line English hai). Audio usi `#ttsPreviewAudio`
  player me bajta hai jo 5-sec Preview use karta hai.
- Playing state VISIBLE: bajti hui voice ka Play button ⏸ + gold ho jata hai,
  uska voice button gold outline (`.voice-playing`) pata hai; state tab clear
  hoti hai jab audio khatm ho, pause ho, error aaye, ya dobara dabakar stop
  karo. Wahi button dobara dabao to stop (toggle). Slow synth race-safe hai
  (`voicePlayToken` — pehle wala late aakar doosri voice ki state nahi chheenta).
- Key missing → SAAF English message, voice ka naam + missing key ke saath,
  kabhi silent fail nahi, kabhi doosri voice nahi:
  Groq: `✗ Groq key needed in Settings to preview "<label>" — save your Groq
  API key in Settings first.` (+ toast + Settings khulta hai, 5-sec Preview jaisa).
  HeyGen: `✗ HeyGen key needed in Settings to preview "<label>" — paste your
  HeyGen key in Settings, or send the script in the Muse chat.` — koi backend
  call nahi. HeyGen preview key hone par UNBLOCKED hai (pehle 5-sec Preview me
  blocked tha — ab key se bajta hai).
- 5-sec Preview handler me sirf ek line judi: shuru me `stopVoicePlay()` — ek
  preview player, ek playing state. GENERATION path aur Worker 4 ka voice lock
  bilkul untouched (generation ab bhi substitute karne ke bajay error deta hai —
  Play SIRF preview path use karta hai).
**CHECK:**
- [ ] Step 1 kholo → har voice button ke bagal me chhota ▶ button dikhe (Edge
      38 / Groq 8 / HeyGen 2 = 48). Voice button dabane se sirf select ho, koi
      audio na baje.
- [ ] Bina script likhe kisi Edge voice ka ▶ dabao → turant wahi line usi voice
      me baje (Jorge → Jorge, Guy → Guy), button ⏸ + gold dikhe, voice button
      par gold outline aaye; audio khatm hote hi state clear ho.
- [ ] Ek voice bajte hue doosri voice ka ▶ dabao → pehli turant ruk jaye,
      doosri baje; wahi button dobara dabao → ruk jaye.
- [ ] Groq voice ka ▶ bina Groq key ke dabao → "Groq key needed in Settings
      to preview …" message aaye, koi audio na baje, koi call na jaye.
- [ ] HeyGen voice ka ▶ bina HeyGen key ke dabao → "HeyGen key needed in
      Settings to preview …" message aaye, koi audio na baje.
- [ ] HeyGen key save karke ▶ dabao → sample usi HeyGen voice me baje.
- [ ] Groq key save karke ▶ dabao → sample usi Groq voice me baje (troy →
      troy, daniel → daniel).
- [ ] 5-sec Preview dabate hi koi bajta hua sample ruk jaye.
- [ ] Manual PC test: upar ke saare steps real app par haath se check karo —
      vm test (158 PASS) fake DOM/backend par hai; Groq/HeyGen ki REAL-voice
      playback is VM par verify NAHI hui (koi key nahi) — PC par pehli baar
      bajakar suno, tabhi M14 done.

## M15 — TIMECODE MASTERY v2.1: predicate-start comma-split + no-punct largest-gap fallback + terminal-period strip (2026-11-28, Round 37, user order)
**COMMAND (user screenshot, v1.0.7 fresh transcribe):** "transcribe me problem ko solved kyu
nahi kar rahe" + "me chahta hu transcribe me accuracy rhe" — accuracy = words byte-identical,
captions 0-diff, no blind cuts. v2 ka comma-split SUB/COORD+PRON-only tha — subject-predicate
boundary ("person, can be...") chhoot gaya tha; no-punct splitter Groq ke period-wale run-on
par kabhi chalta hi nahi tha.
**VERSION:** har verification/report ke header me likho —
`TIMECODE MASTERY v2.1 — MIN 3s / close 5s / MAX 7s / comma-split >7s incl. predicate-start + no-punct largest-gap fallback`.
**FIX (Worker 1, dono builds — code DONE):**
- [x] `commaSplitSentence` me PREDICATE-START boundary: comma + modal/aux verb
      (can/could/will/would/shall/should/may/might/must/is/are/was/were/has/have/had/do/does/did)
      = clause boundary, jab dono hisse ≥3s hon. Exclusions pehle jaise: list commas,
      "Chapter 1," intros, decimals/thousands, abbreviations, SUB aur COORD+PRON rules.
      Comma + "not" par KABHI split nahi.
- [x] `splitNoPunctUnit` me LARGEST-GAP fallback: >7s no-punct unit, koi pause boundary
      qualify na kare → capitalised word se pehle ke LARGEST word gap par split (nahi to
      largest gap overall), dono hisse ≥3s, tukda abhi bhi >7s ho to recurse. Real gap
      ≥0.02s chahiye — contiguous words kabhi split nahi (no blind cuts). Word timings na
      hon to capital-word boundary par proportional split.
- [x] `buildWindows` pieces test trailing terminal period strip karta hai — Groq run-on ke
      end par period laga de to bhi woh no-punct unit hai, split se immune nahi.
**PROOF (Worker 1 verified; docs worker ne `r37-repro-test.js` khud chalakar dobara confirm kiya — 13/13 PASS, 0 FAIL):**
- [x] #4-10 10.9s "Pulling back from people, from hobbies, from the things that once defined
      a person, can be one of the quietest signals..." → 2 windows 4.9s + 6.0s, split after
      "person,"; comma + "not" par split NAHI ("...not out of sadness necessarily." intact).
- [x] #4-22 18.1s no-punctuation run-on → 4 windows 5.7s / 4.6s / 4.7s / 3.1s, sab 3–7s.
- [x] Sequence #4-10 + #4-21 + #4-22 → 6 windows 4.9s / 6.0s / 6.9s / 4.6s / 4.7s / 3.1s;
      #4-21 "Often it's energy." (1.2s) agle window me merged (1.2 + ~5.5 = ~6.7s ≤ 7s).
- [x] Words byte-identical har case me (joined == input) — koi word khoya/joda nahi.
- [x] Caption chunks 0-diff — docs worker ne `caption-test.js` khud chalaya: **14/14 PASS**.
**VERIFICATION WORKER KA KAAM (docs worker ne ye nahi chalaya — claim mat karo):**
- [ ] v2 proof cases abhi bhi pass: anarcho #0-00 11.0s → 5.5 + 5.5; Machiavelli #0-00 9.1s →
      0–2.0 / 2.0–9.1; #0-09 / #0-27 6.7s, #0-33 5.0s unchanged (full harness / timecode-merge
      test.js se).
- [ ] Full harness 0 FAIL (G13 regression sweep) + dono builds par markers same.
- **Pass:** code items [x] + proof items [x] + verification items bhi green. **Fail:** koi bhi
      window >7s bina flag ke, comma + "not" par split, contiguous words par blind cut, ya
      caption chunk me 1 bhi diff.

## M16 — Timecode Mastery v2.2: >10s sentence → check the MIDDLE for conjunction+pronoun (user order 2026-11-28 09:59, CORRECTED 10:06, REVISED 10:12 — "object" guessing REMOVED, windows must be PERFECT or whole+flagged)
**Rule (user):** "agr jaise apko lag rha hai koi sentence 10sec se jyda ja rha hai to usko bich me check kro 5 sec ya 7 sec ya 4 sec pr koi object ya and ya koi words jo us sentence se lag bana skta hai to usko new timecode k sath banaye."
**Spec (REVISED 10:12 PST — user wants PERFECT windows; "object" guessing is unreliable):** NO object-word guessing. Split candidates are CLOSED WORD LISTS ONLY: (a) comma + predicate-start (v2.1); (b) capitalised word after a real pause (v2.1); (c) conjunction "and/but/or/so" + subject pronoun (he/she/it/they/we/you/I/this/that/there). **Completeness check after every split (fail-closed):** both halves ≥3s AND each half has a subject word + a verb word AND neither half ends with a hanging word (and/but/or/to/of/in/on/with/a/the). ANY check fails → NO SPLIT, window stays whole + flagged. Prefer split points with a real word gap ≥0.35s. Words byte-identical, captions 0-diff.
**CHECK (Round 38 coordinator verified 2026-11-28, `timecode-merge/r38-v22-repro-test.js` REVISED — ALL PASS both builds):**
- [x] No-comma >10s run-on splits at a middle (4/5/7s) word that starts a new sentence.
- [x] Split word starts a complete meaningful sentence (not a fragment).
- [x] "fish and chips" style — "and" WITHOUT a following pronoun does NOT split.
- [x] A half ending with "to/of" does NOT split (stays whole + flagged).
- [x] Both halves ≥3s; recurse works if still >10s.
- [x] v2.1 proof cases unchanged (anarcho 5.5+5.5, Machiavelli 0–2.0/2.0–9.1, #4-10 4.9+6.0, #4-22 5.7/4.6/4.7/3.1).
- [x] Captions 0-diff; harness 0 FAIL.
**PROOF (r38-v22-repro-test.js REVISED, Admin + Team, 25 checks ALL PASS):**
- [x] C1 e2e: 22-word 11s run-on (gaps 0) → 2 windows 5.0s + 6.0s, split AT "and he" (5.0s mark), words byte-identical.
- [x] C2 unit, NO timings: same sentence → 2 pieces 5.0s + 6.0s via proportional 4/5/7s marks, split AT "and he".
- [x] C3a "fish and chips": "and pepper" (4.5s, "and" NOT followed by a pronoun) → NO split, stays whole 10.5s.
- [x] C3b first half ends "to" ("...road to") → NO split, stays whole 11.5s.
- [x] C3c second half ends "to" ("...wanted to go to") → NO split, stays whole 10.5s.
- [x] C4 e2e recursion: 34-word 17s run-on → 3 windows 5.0s + 6.0s + 6.0s, 2nd + 3rd start with "and he".
- [x] C5 guard: 9.5s run-on stays whole (2c gate is >10s).
- [x] C6 gap preference: "but she" at 6.9s with a real 0.4s Groq pause BEATS nearer "and he" at 4.5s (gap 0) → split at "but she", pieces 6.5s + 4.5s (unit level; HOLD extends first window to 6.9s in buildWindows output).
- [x] r37-repro-test.js ALL PASS both builds (v2.1 proofs unchanged); caption-test.js 14/14 PASS (0-diff); timecode-merge/test.js 123/123 PASS (T11/T6/T22/T25 back to v2.1 expectations — the revised rule does NOT split the T11 "that"/"and going" sentence, and the T22 12s sentence has no conjunction+pronoun so the collision scenario is unchanged); G10 GO vs r37 freeze (buildWindows hash unchanged `beda296e…` — edit is in splitNoPunctUnit only, revised hash `a8ce9899…` both builds, byte-identical).
- [x] Honest limit: 7–10s unsplittable piece stays whole + flagged (2c gate is >10s only); a half with an uncommon verb (not in the closed VERB2C list) fails the completeness check → whole + flagged (safe, never a fragment).

## M17 — Timecode Mastery v2.3: 5–8s windows + harms CLEARED (APPROVED by user 2026-11-28 10:34 PST — IN ROUND 38 SCOPE)
**Proposal:** MIN 5s / MAX 8s (was MIN 3s / close 5s / MAX 7s). Close at first full stop after 5s; short sentence merges with next until ≥5s; >8s sentence → comma-split (predicate-start); no-comma → pause/capital; >10s → middle check (v2.2 revised); completeness check after split (fail = whole + flagged); captions 0-diff.
**HARMS + FIXES (user: "jo nuksan ho skta hai is se usko clear kr dijiye"):**
1. **Harm: short sentence loses its own window (merge) → image won't match it exactly.** FIX: merged window's prompt carries BOTH sentences VERBATIM; image is built as the COMBINED scene of both sentences (main visual from the longer sentence, other as context). Exact match holds at window level.
2. **Harm: image lags fast narration (2 sentences in one 8s window).** FIX: combined-scene prompt (above) stays relevant through the whole window + captions stay word-exact in sync + slow Ken Burns motion keeps the frame alive. Max lag is a few seconds, never a wrong scene.
3. **Harm: video feels slow/static.** FIX: slow Ken Burns motion + slow Fade transition as DEFAULT (no rule change needed) — the image moves even while it holds 5–8s.
4. **Harm: old projects need re-transcribe.** FIX: none needed — old projects keep working exactly as-is with old windows; re-transcribe only when the user wants the new windows.
**CHECK (user APPROVED 5–8s 2026-11-28 10:34 PST — implemented + verified 2026-11-28, Round 38):**
- [x] No window <5s (except flagged exceptions); no window >8s (except flagged whole) — `timecode-merge/r38-v23-repro-test.js` V3: violations none, both builds; sequence windows 4.9 SHORT / 6.0 / 6.9 / 4.6 SHORT / 7.8 (flagged SHORTs are the only <5s).
- [x] Merged window prompt contains BOTH sentences verbatim — V2 runs the REAL `buildPrompts()` (crimson #19) on the merged window: prompt holds "Often it's energy." + "Conversation costs something Even love costs something and at some point the account runs low" verbatim, Style Match x2 + Negative Prompt verbatim, prompts == windows (5/5, zero dropped).
- [x] Repro: #4-21 "Often it's energy." (1.2s) merges into next window (≥5s total) — V1: window 2 = 6.9s (1.2+5.7), mergedWindows=1, both sentences verbatim in the window text.
- [x] v2.1 proof cases re-checked under 5–8s — V4: anarcho 5.5+5.5; machiavelli 2.0 SHORT + 7.1 (in-range, NOT long); #4-10 4.9 SHORT + 6.0; #4-22 5.7 + 4.6 SHORT + 7.8. All in `r38-v23-repro-test.js` (32 checks ALL PASS both builds).
- [x] Captions 0-diff; harness 0 FAIL — `timecode-merge/caption-test.js` 14/14 PASS both builds (buildCapChunks untouched); harness `run-all.js --both` 364 PASS, 0 FAIL, 16 SKIP — GO; `timecode-merge/test.js` 123/123 PASS (12 v2 expectations updated to v2.3 by hand-verified recompute); `r37-repro-test.js` ALL PASS (updated: #4-22 = 3 windows, #4-21 merge check R37-SEQc); `r38-v22-repro-test.js` 25/25 ALL PASS (midSplit unchanged by v2.3).
**CODE (both builds, byte-identical, index.html only):** `buildWindows` md5 `91011c28db5cb7097beb983fd323d46b` (authorized v2.3 change — `MAXW=8, MINW=5, CLOSEW=5, SPLITW=3`; merge condition simplified to `cur<5s && sum<=8s`; comma-split halves use SPLITW=3 so a 9s sentence still splits 4+5); `splitNoPunctUnit` md5 `ddebafff0de4d36a096d33d6e751f597` (fallback/recursion thresholds 7s→8s; fbOk/midSplit ≥3s floors UNCHANGED — hardcoded, not MINW); `newProjectObject` md5 `529db425b3f18aa9bc4c725923062cb5` (`kenburns:'in'` added — slow Ken Burns default for NEW projects only; `fixProj` untouched so old projects keep what they had). G10 GO vs r37 freeze (`g10-verify.py`: HOLD/extendLastWindowToAudio/placeImageFile/createCapCutDraft/preflight byte-identical; buildWindows == authorized v2.3 hash). Transcribe status line + Step 2 UI copy updated to v2.3 / 5s / 8s. **Honest limits:** a 9s sentence whose only comma sits at 4.3s splits 4.3+4.7 — BOTH halves <5s, both flagged SHORT (cannot make two ≥5s halves from 9s); an 8–10s unsplittable sentence stays whole + flagged LONG; a midSplit half with an uncommon verb (not in closed VERB2C) stays whole + flagged (v2.2 fail-closed, unchanged).

## M18 — Combined flow "Audio to Image Prompts" (Round 39, v1.0.10 — user order 2026-11-28 12:33 PST)
**Rule (user):** audio upload karte hi usi screen par image-pattern select → ONE click Generate → auto transcribe → timecode (v2.3, 5–8s) → prompts with timecode. NO separate transcribe step.
**Spec:** new section `secAudioToPrompts` (own page in `PAGE_GROUPS`/`PAGE_TITLES`, Home card `a2pHomeCard` as its own full-width dash-card row — the 3-card merged-tabs grid does NOT take a 4th card cleanly). Separate state `A2P` only — `S.windows` / `S.prompts` / `S.allWords` NEVER written, so an in-progress Step 2→3 project is untouched. Reuse, never duplicate: Groq key via `getGroqKeys()[0]`; transcribe via `guardTranscribe` + `groqTranscribeBlob` with the SAME 180s chunking / `encodeWavChunk` / collect-dedupe as the Step 2 handler; windows via existing `buildWindows` (v2.3); prompts via the SAME formula as `buildPrompts`; Copy via `copyText`; errors via `groqStatusMeaning` / `groqBodyDetail` / `networkErrorDetail` / `groqFreeTierNote`; Groq wait via `groqWaitLeft()`. Only S contact: `buildWindows` writes its own `S.winReport` + reads `S.audioDur` for the last-window HOLD — clamped to THIS audio's duration. Pattern cards render from the SAME `STYLES` object as Step 3 (all 19 built-ins; Admin custom styles included, Team has none). Download/Copy DISABLED when prompts.length !== windows.length. English-only UI, no WhatsApp number.
**FAIL-CLOSED:** no key → "First paste your Groq API Key in Settings and press Save Key" + Groq settings open, zero prompts; 429 → wait time + "all keys quota is over" note + free-tier note, zero prompts; empty transcript / count mismatch → clear error, zero prompts kept.
**CHECK (test: `~/workspace/apex-agents/combined-flow/test.js` — 132 checks, ALL PASS 2026-11-28, both builds):**
- [x] Home card + section + PAGE_GROUPS/PAGE_TITLES entries in both builds; all 19 STYLES keys with img+name+char+style+scene.
- [x] A2P JS + HTML blocks byte-identical Admin vs Team (G2); main.js byte-identical to r38-fix freeze; G10 locked functions (`extendLastWindowToAudio`, `placeImageFile`, `buildWindows`, `createCapCutDraft`) unchanged vs freeze.
- [x] vm, REAL `buildWindows` + REAL `a2pBuildPromptList`: 1.2s sentence merges (no own window, both sentences verbatim in the merged window); >8s comma sentence splits; >10s no-comma run-on splits at middle "and he" (5.5s mark); 0 dropped words (joined text byte-identical); no window <5s except flagged SHORT, none >8s except flagged LONG; sentence-match 4/4 = 100%, Style/Character/Negative Match verbatim.
- [x] vm, REAL `a2pValidate`: no-audio / no-key / busy / no-style all refuse; no-key message names Settings; zero prompts after failed validation; audio + key passes.
- [x] vm, REAL `a2pRender`: matching counts → Copy + Download enabled, 2 items listed; mismatch (1 prompt / 2 windows) → BOTH disabled; empty → BOTH disabled.
- [ ] Manual PC test (user): upload audio → pick a style → Generate → prompts appear with timecodes; Download .txt opens with one prompt per line; no-key case shows the Settings error. NOT yet done on a real PC — headless vm only, no live Groq call made here.
- **Pass:** test 132/132 + manual PC test green. **Fail:** any transcribe path that writes S.windows/S.prompts, any prompt whose sentence is not its window sentence verbatim, or any failure that still leaves prompts on screen.
**BUILD (v1.0.10, 2026-11-28 — build worker; full record `~/workspace/apex-agents/round-39-checklist.md` §5):**
- [x] Frozen `~/workspace/apex-freeze-20261126-r39/` (Admin 8,778 / Team 8,777 files; index.html Admin +233/−7, Team +205/−2 vs r38-fix freeze — A2P + poll 120s + Refresh countdown; main.js byte-identical); package.json 1.0.10; built Admin → Team sequential, both exit 0.
- [x] Asar verify 280 PASS, 0 FAIL (`/tmp/verify-asar-r39.js`); A2P markers + Fix-4 HOLD save/set/restore order + all v2.3/G10 hashes green; bundled update.json still 1.0.7 by design.
- [x] Exes: Admin 115,626,043 B MD5 `0edd170ed38821dbaa83211d2ccf278a`, Team 115,617,011 B MD5 `2b49cabf9c80720c42eceb71b11feb39`; goal-file MD5s match; Drive PRIVATE (Admin `1uUpxI2_7YFYPdIUW5gB7ZK5tgf6JuD_r`, Team `1cmUOWK_z1Tf6DSfNLVprjfWOTmls-pqp`; owner-only permissions). NO share — HOLD 13:12 PST ("isko abhi link mat dena"), round OPEN pending outside-video fixes.
- [x] Harness 401 PASS, 0 FAIL, 23 SKIP; combined-flow test 139 PASS, 0 FAIL (was 132 — +7 Fix-4/HOLD checks); team-poll test 20 PASS, 0 FAIL; G10 GO. Manual PC test above still open (not yet done on a real PC).

## M19 — Background Music + Sound Effects libraries (Round 40, v1.0.11 — user items No.15 + No.16, 2026-11-28)
**AUDIT — old 10 tracks were DUMMIES (do not restore):** all exactly 721,441 B /
45.0 s / 128 kbps / 22.05 kHz mono, encoder `Lavf62.12.102`, FFT peaks ONLY at
exact note frequencies (261.6 / 329.6 / 392 / 440 / 523.2 / 784 Hz) = locally
synthesized sine-chord pads. Distinct audio, but not real music. All 10 files
deleted from both builds; zero references remain in `index.html`.
**REPLACEMENT — 7 real music tracks + 10 SFX, all Freesound CC0 (public
domain, no attribution, bundling in a tool permitted):** full per-file source
page + CDN URL + licence + duration + size + md5 in
`~/workspace/apex-agents/music-sfx/SOURCES.md`. Music total 16,155,090 B
(758.7 s); SFX total 550,258 B; bundle 16,705,348 B (~15.9 MiB, under 20 MB).
Music: Calm Background Music / MrCatfishing 1:27, Calm Ambient Piano Loop /
Jadis0x 1:26, Calming Piano Loop / Seth_Makes_Sounds 1:49, Soft Piano Loop /
arseniiv 2:23, Ambient Piano Guitar / deadrobotmusic 2:42, Day in the Park /
SterlingRay 1:12, Piano Ambience Chords / CVLTIV8R 1:39. SFX: Whoosh 3.3 s,
Transition Swoosh 1.5 s, Click 0.5 s, Pop 0.7 s, Camera Shutter 1.6 s, Bell
Chime 0.3 s, Drum Hit 2.0 s, Notification 0.6 s, Applause 10.4 s, Cinematic
Impact 3.5 s.
**SOURCING (why not Pixabay/Mixkit):** Pixabay was the first choice, but
`pixabay.com` is blocked by runtime policy (browser.open denied — not retried,
not bypassed). Mixkit was checked and REJECTED for bundling — its Free License
says "You can't redistribute the Item on its own, as stock, in a tool or
template". Chosic pages are JS shells with no extractable MP3 URLs.
**WHERE IT LIVES:** one implementation serves ALL editing sections — Studio
Pro, Make Video editor and Image to Video all open the SAME Make Video editor,
so the Audio panel (music library + SFX library + My Audio) is shared.
**FIX (both builds, `index.html` only + `assets/music/` + `assets/sfx/` +
one `package.json` line each — `assets/sfx/**` added to `build.files`):**
- [x] `MT_MUSIC` = 7 real tracks `[path, name, artist, durSec, genre]`;
      `MT_SFX` = 10 effects `[path, name, artist, durSec]`; rows rendered by
      `r40LibRowHtml()` — name / artist / genre / duration + ▶ play + ⬇
      download + Use (music only) + + My Audio, draggable. Markers R40-MUS1/2.
- [x] Audio panel: music goldbox "7 Free Tracks" + SFX goldbox "10 Free SFX",
      each with its own Show/Hide toggle (`btnMusicLibraryToggle` /
      `btnSfxLibraryToggle`). Marker R40-MUS3.
- [x] Play (`r40PreviewLib`) uses its own preview element; a second ▶ stops
      the first; missing file → toast naming the track + its path, never a
      silent fail. Download (`r40DownloadLib`) fetches the bundled file and
      saves it to Downloads with the track filename; missing file → toast
      naming the track. Marker R40-MUS11.
- [x] Drag-to-place (R40-MUS10): library rows drag with `text/apex-library`;
      dropping on the A2 Music lane OR on a V1 scene clip (the timecode image)
      places the track/SFX at that time (`r40PlaceLibAt` → `placeMyAudio`).
      Same for My Audio items (`text/apex-audio`, pre-existing). + My Audio
      adds the track to My Audio first, then the normal drag works.
- [x] Per-clip data (R40-MUS4): every `myAudio` item carries `off` (source
      offset, sec) + `vol` (0–1, default 1); import + place + library-add all
      set them; old saved items default safely (`||0` / `!=null?...:1`).
- [x] Cut (R40-MUS7 `cutMyAudio`): ✂ Cut at playhead splits a placed clip
      into two entries — part 1 keeps `[start, cut)`, part 2 gets
      `start=cut, dur=rest, off=oldOff+(cut-start)`, same vol; undo-pushed;
      playhead outside the clip or clip unplaced → clear toast, no split.
- [x] Per-cut volume (R40-MUS12): each My Audio item has its own volume
      slider (0–100%) + % label; Cut button only on placed clips; A2 lane
      clips show `· vol X%` when quieter. Effective gain =
      `musicVol × clip.vol` (`r40MusicGain`, A2 mute → 0), applied in preview
      sync, mute toggles, volume slider and both renders (R40-MUS9).
- [x] Clip-aware playback (R40-MUS8 `musicSyncToVoice`): with placed clips,
      the clip covering the voiceover time plays from its own offset at its
      own volume; a gap (e.g. a cut part that was deleted) stays silent — so
      cut + delete really removes the music there. No placed clips = the old
      single-track loop, byte-identical behaviour.
- [x] Export (R40-MUS14): placed clips (url/start/dur/off/vol) travel in the
      export snapshot (`snap.my`); realtime render plays one element per
      placed clip (`_syncRenderMusic` per frame, with cleanup on fail/done);
      Fast Render mixes each placed clip as an OfflineAudioContext slice
      (`decCached`, `start(start, off, dur)`, gain `musicVol × vol`) — a
      deleted part leaves a real gap. Legacy single-track mix unchanged when
      no clips are placed.
- [x] "Use" (R40-MUS13): a library track's Use button = the whole-timeline
      background track (old semantics) — placed clips step aside (kept in My
      Audio, `placed=false`) so the chosen track is what plays.
**CHECK (test: `~/workspace/apex-agents/music-sfx/test.js` — 194 checks, ALL
PASS 2026-11-28, both freeze builds):**
- [x] Files: 7 music + 10 SFX exist in both builds, ffprobe-valid audio with
      duration > 0, all 17 md5s distinct, bundle 15.9 MiB < 20 MB, old 10
      dummy files gone, no old names referenced, `package.json` has
      `assets/sfx/**` in both.
- [x] Code: MT_MUSIC 7 / MT_SFX 10, markers R40-MUS1..R40-MUS14 present in
      both, all 18 music functions byte-identical admin vs team (G2), inline
      JS parses, G10 GO (`buildWindows 91011c28…`, `extendLastWindowToAudio
      1aa61898…`, `placeImageFile b67663f9…`, `createCapCutDraft e8774a88…`,
      `capcutVerifySceneTiming 50b0eac6…` — all unchanged vs pre-patch
      baseline; `main.js` untouched).
- [x] vm, REAL extracted functions: library rows (music has Use, SFX has
      none; durations 1:27 / 3.3 s), clip-at-time (gap → null, unplaced never
      matches), gain 0.25 × 0.5 = 0.125, cut [10,30) at 18 → [10,18) + [18,30)
      off 8 with durations summing to 20, cut refusals (outside / unplaced),
      My Audio list (vol slider on every item, Cut only on placed), preview
      sync (clip plays from its offset at its vol, gap pauses, legacy loop
      when nothing placed), missing-file preview/download errors name the
      track + path, working download clicks an anchor with the track filename.
- [ ] Manual PC test (user): open the editor → Audio panel → Show 7 Tracks →
      ▶ plays a real piano track, ⬇ downloads it, drag a track onto a scene
      image → it lands at that time; place a track, move playhead inside it,
      ✂ Cut → two parts; delete part 2 → music stops there in preview;
      lower part 2 to 50% → only that part is quieter; export → same in the
      video. NOT yet done on a real PC — headless vm only, no live Electron run.
**HONEST GAPS (not hidden):**
- [ ] CapCut export still writes the SINGLE background-music file
      (`createCapCutDraft` is G10-locked, cannot touch) — per-cut volumes and
      cut parts apply in preview + realtime render + Fast Render, but the
      CapCut draft carries one music file (the active `S.musicURL`).
- [ ] Preview music only syncs to the voiceover (pre-existing): with no
      voiceover audio in the project, placed music does not play in the
      timeline preview (library ▶ preview still works for listening).
- [ ] `S.myAudio` placed clips are not part of the saved-project file (only
      of the undo snapshot) — pre-existing: placed/cut clips do not survive a
      project save + reload. Cut parts are lost with them.
- [ ] Direct drop onto the WapCut image slab (other worker's layout region)
      was not implemented — drops land on the A2 lane or the V1 scene clip
      (the timecode image on the timeline), which is the same time.
- **Pass:** test 194/194 + manual PC test green. **Fail:** any library button
      that does nothing, any placed clip that plays at the wrong time/volume,
      or any cut that loses audio.
