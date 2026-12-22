# Mr Audio Agent — NEVER-AGAIN.md

Past bugs jo permanent test ban gaye. Har entry: kab aayi, user ne kya dekha, root cause, fix, test.
Naya bug mile to entry yahan likho — aur uska test har build me chalao.

## 2026-11-27 — Groq 429 ASPH limit: 3 keys hone par bhi transcribe ruka (MONEY 1)
- **Kya hua:** Team member ka transcribe 429 par ruka — Groq: "Rate limit reached for model
  'whisper-large-v3-turbo' ... Limit 7200, Used 7077, Requested 159" (164 windows already made).
  User: "but me 3 key lag raha hu na — ek ka khatam ho jaye to dusra ka use karo."
- **Root cause:** Whisper free tier **7,200 audio-seconds/hour PER Groq account (org), not per key**.
  3 keys same account ki hon to ek hi quota share karti hain — rotation kuch nahi kar sakta.
  Keys 2–3 sirf tab rotate hoti hain jab Save Key dabaya ho (Electron rotation SAVED keys hi
  padhta hai). Error JSON `slice(0,300)` se kat jata tha — "try again in XmXXs" dikhta hi nahi
  tha. Retry chunk 1 se dobara shuru hota tha — done chunks ka quota dobara jalta tha.
  65 calls ≠ 65 seconds (65×180s chunks ≈ 11,700s capacity; 7077÷65 ≈ 109s/call normal).
- **Lesson:** (1) ROTATION — har chunk par, VISIBLE ("Key 1 quota khatam → Key 2 use kar raha
  hoon"), sirf tab kaam karegi jab keys ALAG Groq accounts ki hon — ye caveat UI me saaf likho,
  chhupao mat. (2) WAIT — Groq ka apna "try again in" parse karo, usse pehle retry block karo.
  (3) FALLBACK — 429 par `whisper-large-v3` (non-turbo, alag 7,200 ASPH). (4) RESUME — done
  chunks dobara mat bhejo. (5) HONEST MATH — 40× 30-min = 72,000s = 10x quota; free tier par
  40/hour ka promise code se kabhi mat do; alag orgs ya Dev Tier chahiye.
- **Verified 2026-11-27:** Focused test `apex-agents/groq-429-resilience/test.js` 122/122 PASS
  (wait parse/format, rotation matrix vm me stubbed fetch se, resume key, unsaved-key warning,
  G10 md5, node --check); harness GR429-M1..M10; CHECKLIST M10. Live PC test baki hai.
- **Permanent test:** Focused test + harness GR429-M1..M10.
- **Known gap (fix NAHI hua, scope se bahar):** Electron shim guard ki `textOnly` retry ka flag
  drop kar deta hai — text-only retry bhi app me word timestamps bhejta hai (browser path hi
  honour karta hai). Agli baar guard area chhedo to isko bhi dekho.

## 2026-11-27 — Transcribe guard: Whisper garbles Spanish at first accent (breath-hold 311)
- **Kya hua:** 11 sentences garbled mile (transcribe issue): "todavía"→"todav", "oxígeno"→"ox",
  "prácticamente"→"pr", "respiración"→"respiraci" — har garbled word pehle accented char par kata.
  Diagnosis (09:43): APEX ka code text ko corrupt NAHI karta — poora transcribe path padha, kahin
  truncation nahi; corruption Groq Whisper ke response me hi thi (segments + words dono identically
  truncate, isliye `wordMismatches` 0 raha aur koi warning nahi baji).
- **Lesson:** Missing letters response me hi nahi hain — APEX repair nahi kar sakta. Fix = defensive
  guard: (1) DETECT — 3-way cross-check (segments vs words vs top text) + 350-word Spanish
  accent-truncation scan; (2) RETRY — suspect chunk same settings se, phir text-only verbose_json
  (word timestamps ke bina); (3) WARN — `S.winReport.transcriptSuspect` + status line warning,
  kabhi silent nahi. Garbled text kabhi auto-correct mat karo (T24 passthrough lock).
- **Scan precision:** exact-prefix + accented cut char rule; stoplist (si/su/se/as/a/ni/el/la/...) —
  "mayoría"→"mayor", "comprenderás"→"comprender", "extraño"→"extra" jaise stems dict se HATAO,
  warna har sahi word flag hoga. Ground truth: poora sahi breath-hold script 0 flags deta hai.
- **Alag issue (code se fix NAHI hoga):** Whisper ne "bazo"→"vaso" 6 jagah suna (b/v confusion) —
  recognition error hai; remedy script-restore hai.
- **Verified 2026-11-27:** Focused test `apex-agents/transcribe-guard/test.js` 52/52 PASS
  (scan true/false positives, chunk checks, guardTranscribe retry matrix stubbed fetch se,
  buildWindows passthrough, dono builds static + G10 md5); harness TRG-M1..M8; CHECKLIST M9.
- **Permanent test:** Focused test + harness TRG-M1..M8. Live Groq A/B test (word timestamps trigger
  karte hain ya nahi) abhi baki hai — Groq key + live run chahiye; Windows live test bhi baki hai.

## 2026-11-27 — Round 28: 26 nayi Edge TTS voices APEX me add hui (total 38)
- **Kya hua:** User order — "APEX me bhi add karo (Round 28)". Muse-side verified 26 working voices
  APEX me add hui: Spanish +7 (Elena/Tomas/Gonzalo/Salome/Catalina/Lorenzo/Ximena),
  Documentary Christopher/Brian/Roger, Motivation Andrew, Horror Steffan, Education Emma/Ana,
  Reels Michelle/Ava, British Ryan/Thomas/Sonia/Libby/Maisie/Mia, Urdu Asad/Uzma/Gul/Salman
  (nayi language). Original 12 + Groq 10 + HeyGen untouched.
- **Lesson (pehle hi seekha tha, dobara confirm hua):** Patch script ka anchor count galat tha —
  Hindi option line 2 nahi, 4 baar thi (ttsLang + ttsGroqLang + translate trSource/trTarget).
  Script ne abort kiya (fail-closed, kuch likha nahi) — phir anchor ko 12-space indent se
  target kiya (sirf 2 TTS selects). Translate selects chhedna scope se bahar hai (G11).
- **Urdu detection:** Arabic-script (Nastaliq) = pakka Urdu; Roman Urdu best-effort (distinctive
  words, >=4 hits + clear lead) — Roman Hindi bhi 'ur' par aa sakta hai (shared vocabulary),
  user ek click me voice badal sakta hai. Default Asad (ur-PK).
- **Verified live 2026-11-27:** Christopher 45,792 bytes / 7.6s, Asad 16,272 bytes / 2.7s,
  ffprobe-valid. Focused test `apex-agents/edge-tts/test.js` 92/92 PASS; harness v2 191 PASS,
  0 FAIL (EDG-M7/M8 naye). Windows live test abhi baki hai.
- **Permanent test:** Focused test (38 voices + banned-names absent + Urdu) + harness EDG-M1..M8.
  CHECKLIST M7.

## 2026-11-27 — Edge TTS free voices add hue (12 voices, no key)
- **Kya hua:** User order — "Free voices add karo (Edge TTS)". Microsoft Edge "Read Aloud"
  online voices APEX me add hui: Spanish 6, English 4, Hindi 2 — 'FREE — Edge TTS (no key)'
  group, Make Audio select me. Koi key/credits nahi; internet chahiye.
- **Research (pehle):** Old endpoint `speech.platform.bing.com` dead hai (voices list 401) —
  Microsoft ne service `wss://api.msedgeservices.com/tts/cognitiveservices/websocket/v1` par
  move kar di + Sec-MS-GEC token. Maintained npm package `@andresaya/edge-tts` v1.9.1 use kiya
  (endpoint/token changes track karta hai, Node 18/20/24 tested, CJS). Renderer (Chromium,
  Edge nahi) ko service 403 deti hai — isliye synthesis main process me hoti hai, renderer me nahi.
- **Implementation:** `edge-tts.js` module (main) + `apex-edge-tts-chunk` IPC + preload expose;
  renderer: Edge branch (900-char chunks, sequential, MP3 concat via `combineMp3Buffers`,
  save reuse `groq-tts-save` MP3 path, no-ffmpeg MP3 fix) + preview branch + voice-lang auto-match
  (Spanish script + English Edge voice = auto-switch to Spanish default). Groq/HeyGen untouched.
- **Verified live 2026-11-27:** Spanish sample 54,144 bytes, 9.024s, ffprobe MP3 OK; 12/12 voices OK;
  joined MP3 79,488 bytes, 13.248s. Focused test `apex-agents/edge-tts/test.js` 78/78 PASS;
  harness v2 187 PASS, 0 FAIL (EDG-M1..M6 naye). Windows live test abhi baki hai.
- **Permanent test:** Focused test + harness EDG-M1..M6. CHECKLIST M7.
- **Note:** Edge unofficial/free hai — no SLA, Microsoft kabhi bhi band/badalkar sakta hai. Fail ho to
  saaf error + Groq primary rahe. VM probe me sandbox egress proxy tha — app ko proxy workaround
  nahi chahiye (user PC direct internet).

## 2026-11-26 — Sentence beech me split ho jati thi
- **User ne kya dekha:** Transcribe ke baad windows sentences ko beech me tod deti thi —
  ek sentence do windows me, ya do sentences ek window me.
- **Root cause:** Whisper segment boundaries sentence ke beech me girte hain; Groq full stops drop
  kar deta hai; abbreviation rule kisi bhi single capital + `.` ko initial maanta tha.
- **Fix (Timecode Mastery v4, round 19+):** `splitNoPunctUnit` fragments ko segment boundaries ke
  paar merge karta hai jab tak terminal punctuation na mile; comma/semicolon kabhi break nahi;
  missing-period boundary = capital + pause ≥0.5s, ya comma + sentence-starter (The, So, Let…)
  + pause ≥0.35s; no-punctuation splits sirf real word-gap + capitalisation par (proper nouns
  kabhi split nahi); >8s sentence poora rahe + report (`longSentence`); MAXW=8/MINW=4 sirf poori
  sentences par; Dr./Mr./Mrs./Ms./St./No./vs./e.g./i.e./U.S./U.K. protected.
  Verified: 10-case suite do baar 10/10 + arm-training transcript par 25/25 asserts.
- **Permanent test:** Harness IMG-F1 (sentence suite) + AUD-M2/M3. CHECKLIST M4.
- **Note:** Sentence fix sirf NAYE transcribes par lagta hai — purane prompts/images nahi badalte.

## 2026-11-26 — Whisper boundaries sentence ke beech me girte the
- **Root cause:** Groq/Whisper ke segment boundaries ka sentence se koi lena-dena nahi hota —
  segment khatm hote hi purana clause-packer window band kar deta tha.
- **Fix:** Upar wali entry — `splitNoPunctUnit` boundaries ke paar merge karta hai.
- **Permanent test:** 10-case suite. CHECKLIST M4.

## 2026-11-26 — Abbreviation split ("World War I.")
- **Root cause:** Abbreviation rule kisi bhi single capital + `.` ko initial (jaise "I.") maanta tha
  aur wahan split kar deta tha.
- **Fix:** "World War I." kabhi split nahi hota — abbreviation protection list me hai.
- **Permanent test:** 10-case suite me "World War I." case. CHECKLIST M4.

## 2026-11-26 — Groq full stop drop karna (14s clause me 4 sentences)
- **Root cause:** Groq kabhi full stops drop kar deta hai — ek 14s "clause" me 4 sentences pack ho jate the.
- **Fix:** Missing-period boundary detection (capital + pause ≥0.5s, ya comma + sentence-starter +
  pause ≥0.35s) — bina punctuation ke bhi sentence boundary pehchani jati hai.
- **Permanent test:** 10-case suite. CHECKLIST M4.

## 2026-11-26 — Zero-duration words → zero windows
- **Root cause:** Groq zero-duration words deta hai (start==end); punctuation-less unit proportional
  fallback bypass karke `[137.2, 137.2]` jaisi window bana deta tha (Carl Jung Scene 22, 2:17–2:17).
- **Fix:** Builder kabhi zero-duration window emit nahi karta (neighbour me merge + report in
  `S.winReport.emptyWindows`); preflight <0.1s scenes auto-correct/drop karta hai.
- **Permanent test:** Harness VID-M5. CHECKLIST M4.

## 2026-11-22/26 — Windows 4–8s rule todna
- **User rule (final):** Timecode windows 4–8 sec max, sentence/clause kabhi break nahi,
  break sirf comma ya full stop ke baad; lambi clause poori rahe aur report ho.
  (Pehla rule "max 10 sec" tha — final rule 4–8s hai, Timecode Mastery v4 me implement hai.)
- **Fix:** Sentence-atomic windows; >8s sentence poora rahe + `longSentence` report.
- **Permanent test:** 10-case suite + Big Cycle cases. CHECKLIST M4.

## 2026-11-26 — Big Cycle ke 3 tool-side issues
- **User ne kya dekha:** Tool se transcribe hua Big Cycle timecode (~4:08, ~60 windows):
  (1) #0-24 (6s): ek window me DO sentences ("The gap between rich and poor grows wider." +
  "And then, slowly at first…"); (2) #1-24: full stop missing ("…earning Again other countries…"),
  2 sentences ek 10s window me; (3) #1-34→#1-36: sentence beech me split
  ("…And again the president" / "went on television…").
  Note file: `~/workspace/your_files/big-cycle-timecode-problems.txt`.
- **Fix status:** Fix agent spawn hua, phir user ne 13:28 PST "chlo chodo isko" kaha — agent band kiya,
  fix NAHI hua. Dobara shuru mat karo jab tak user na kahe.
- **Permanent test:** Jab user kahe, tab ye 3 cases sentence suite me add honge. CHECKLIST M4.
- **NOTE — duplicate line "Printing does not create new wealth." (#2-15 aur #2-17): YE AUDIO KI
  REPEAT HAI, TOOL BUG NAHI HAI.** Audio khud do baar bolta hai — isko fix mat karo, report mat karo.

## 2026-11-21 — "Dr Ibrahim" clone decline (audio doosre creator ka tha)
- **Kya hua:** User ne 10.24s audio file di, kaha ye unki voice hai, 'Dr Ibrahim' naam se clone karo.
- **Root cause:** File metadata se prove hua audio Dr. Ares Senior ke anesthesia video ka hai —
  user ki voice nahi thi.
- **Decision:** Clone decline kiya (impersonation + copyright risk). Safe path: khud ki clean
  30s–1min recording + HeyGen Studio me clone, ya stock Spanish voice.
- **Permanent test:** Koi bhi clone request aaye to pehle file ka provenance check karo —
  filename + metadata + source. CHECKLIST M3.

## 2026-11-21 — "Brother Shakil" clone decline (same audio, dobara upload)
- **Kya hua:** User ne Machiavelli YouTube video ka audio (mp3cut.net se kata hua, 44.47s) bhejkar
  kaha ye bhai Shakil ki voice hai, 'brother shakil' naam se clone karo. Dobara `Shakil_Vioce.mp3`
  ke naam se bheja — MD5 identical tha, wahi audio tha.
- **Decision:** Dono baar decline kiya. Safe path: Shakil khud clean 1–3 min sample record kare,
  uski consent ho, aur slot khaali ho ya plan upgrade ho.
- **Permanent test:** Re-upload ka MD5 check karo — identical MD5 = wahi audio, dobara decline.
  CHECKLIST M3.

## 2026-11-07 — HeyGen wallet 0.0 USD (video generation needs credits)
- **Kya hua:** HeyGen account verify hua — wallet 0.0 USD. Video generation credits ke bina nahi hoti.
- **Rule:** Audio sirf FREE voice model se (`heygen-voice-1-turbo-free`), wallet $0.00.
  Video generation shuru karne se pehle balance/top-up check karo.
- **Permanent test:** Har audio delivery me wallet $0.00 verify karo. CHECKLIST M2.

## 2026-11-20 — Claude API key verified par POST 400 'credit balance too low'
- **Kya hua:** GET /v1/models 200 (14 models), par POST /v1/messages 400 — credits nahi hain.
- **Rule:** User Console Plans & Billing me credits add kare, tabhi message runs. Ek baar bataya,
  chase nahi karna.

## 2026-11-26 — Philosophy audio stuck: 13/43 chunks, 401 Invalid API Key
- **Kya hua:** "The Quiet Power of Letting Go" audio 13/43 chunks par ruka (390 words, 133.6s) —
  Groq Key 2 kaam nahi kar rahi thi (401). 30 chunks missing.
- **Fix pending:** Working Groq Key 2 ya 2 din me split. Resume karte waqt pehle bug fix:
  `e.read()` ko try/except me wrap karo; key resume par transiently do, kabhi kisi file me mat likho.
- **Permanent test:** Resume flow: key file me kahin save nahi hoti; 401 aaye to ruko + user ko batao.

## 2026-11-27 — Short windows + duplicate timecodes (301/311)
- **Kya hua:** Breath-hold project: 311 prompts, 301 images ZIP me. Root cause generation failure NAHI — `tc()` second-precision (M-SS) se 10 timecodes duplicate the (#0-14 x2 ...), dono images ka naam `0-14.png` → ZIP overwrite.
- **Rule:** Merge consecutive poore sentences (MIN 5s, MAX 10s, >10s single whole, never split) + unmergeable same-second windows ko `-2` suffix (sirf printed tc). Echo word (lone repeat) fold karo, word ek baar.
- **Kabhi mat karo:** Garbled transcribe words guess karke theek mat karo (11 garbled sentences — original script restore ya dobara transcribe). Merge ko dobara cancel mat samjho — user ne 08:53 PST explicitly fix karne ko kaha hai (01:12 cancellation superseded).
- **Permanent test:** `timecode-merge/test.js` 61/61 + `draft-test.js` 10/10 + harness MRG-M1..M12.

## 2026-11-28 — Timecode Mastery v1: rule transcribe ke beech me toota (5-signs, images aage-peeche)
- **Kya hua:** User ne APEX timecode (129 windows, 16-min "5 Subtle Signs" video) bheja — images
  kabhi aage, kabhi peeche ho rahi thi. Audit me mila: **11 echo windows + 1 echo sentence**
  (Whisper ne wahi baat dobara likh di — #1-30, #4-08, #4-10, #7-17, #8-32, #8-38, #10-23,
  #12-35, #13-31, #14-34, #15-56) + **~60 mid-sentence splits** (lambe sentences comma par
  kaat diye) + 7 short (<5s) + 13 long (>10s) windows + 1 hallucination (#1-36 "A film can be
  a story that transcends time" x2). Sabse saaf example: window #0-00 "I didn't" par khatm hui —
  dangling fragment; poora sentence "I didn't think anything of it. Nobody does." agle window
  me tha.
- **Root cause:** Purana merge rule (MIN 5s / MAX 10s) time par kaat-ta tha, sentence par nahi —
  5s bharte hi agla tukda le leta tha, chahe sentence beech me ho; aur echo (Whisper repeat)
  ko window bana deta tha, jisse uske baad ki saari images shift ho jati thi.
- **Rule (TIMECODE MASTERY v1 — user order 2026-11-28, M4/M8 ka merge-rule hissa superseded):**
  Har window = COMPLETE meaningful sentence(s), kabhi beech me na kate; MINIMUM 3s; window 5s
  par pahunchte hi pehle full stop par ROKO; agla ~4s sentence apna new window; MAXIMUM 10s;
  single sentence >10s stays whole + flagged; <3s sirf tab jab merge se 10s cross ho + flagged.
  Rule transcribe ke START se DONE tak har stage par lagoo hai — beech me tootna NO-GO hai.
  **Version header har verification me likho:** `TIMECODE MASTERY v1 — MIN 3s / close 5s / MAX 10s`.
- **Kabhi mat karo:** Sentence ko comma/time par mat kaato ("I didn't" window-end kabhi nahi);
  5s ke baad merge mat chalao; echo sentence ko dobara window mat banao; garbled/hallucinated
  words guess karke mat bharo (hallucination line hatao, asli shabd audio se confirm karo).
  Purane 5–10s merge ko dobara default mat samjho — v1 ab rule hai.
- **Permanent test:** Corrected file v3: 167 windows, 0 duplicate, 0 split, 0 garble (files:
  `five-signs-timecode-original.txt`, `five-signs-timecode-corrected.txt`,
  `five-signs-rebuild.py`, `five-signs-audit.py`). `timecode-merge/test.js` ko naye rule
  (MIN 3 / close 5) par update karna hai — purane 5–10s expectations ab valid nahi.
  CHECKLIST M11.

- **2026-11-28 — Timecode Mastery v2: MAX 10s → 7s + comma-split (anarcho-tyranny #0-00, 11.0s).**
  Kya hua: v1 rule me single sentence >10s POORA rehta tha — pehli window 11 sec ki ban gayi,
  ek hi image 11 sec tak chalti. User: "ek hi image 11 sec tk nhi chlegi" + comma split ka
  raasta bataya ("while" se pehle comma hai — wahan se dusri timecode laga do).
  Rule v2: MAXIMUM 7s; single sentence >7s ho to comma par split karo — sirf tab jab comma ke
  dono taraf COMPLETE clauses hon (har hissa ≥3s). Dono hisse apna timecode + apni image payenge.
  Kabhi mat karo: chhote commas (list, "Chapter 1,") par split; adhoora tukda comma ke baad
  window banake; 7s se badi window bina flag ke chhodna. Permanent test: #0-00 → 2 windows
  (~5s + ~6s), timecode-merge test v2, CHECKLIST M12.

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


- **2026-11-28 — Voice boxes me per-voice Play button nahi tha: user ko voice
  sunne ke liye pehle script likhni padti thi, phir selected voice ka 5-sec
  Preview dabana padta tha; HeyGen preview to blocked hi tha.**
- **User order (WhatsApp 06:57 PST):** "Step 1 Voice Boxes me HAR voice ke
  saamne ▶ Play button — 48 voices, har ek ka apna button. Play dabate hi usi
  voice me FIXED sample line baje (script likhne ki zaroorat nahi)."
- **Sample line (user WhatsApp 06:58 PST, spelling corrected):** "Welcome to
  APEX Studio here. Please select the voice and enjoy it." — EK line, sabhi
  48 voices me wahi; sirf voice alag. Per-language lines nahi.
- **Kya tha:** Voice buttons sirf SELECT karte the. Ek hi ▶ 5 sec Preview
  button tha — selected voice ke liye, script likhne ke baad. HeyGen voice par
  woh `HEYGEN_MSG` toast dikhakar ruk jata tha, kabhi bajta nahi tha.
- **Fix (2026-11-28, Team + Admin, patch `apex-agents/voice-preview-play/patch.py`):**
  har voice ke bagal me ▶ button (`voiceBoxBtn` me `.voice-item` wrapper);
  `playVoiceSample()` ek hi `VOICE_PLAY_SAMPLE` constant ko 5-sec Preview wali
  routing se bajata hai (Edge free / Groq `ttsChunk` / HeyGen `heygenTtsChunk`,
  audio `#ttsPreviewAudio` me); stop-first + toggle + visible playing state
  (⏸ + gold, `.voice-playing` outline) + race guard; key missing par voice ka
  naam + missing key wala saaf message, kabhi silent fail nahi. Generation path
  aur voice lock chheda nahi — Play preview path hi hai. Patch Worker 4 ke
  voice-boxes patch ke UPAR lagta hai (precondition assert karta hai).
- **Permanent test:** `apex-agents/voice-preview-play/test.js` — 158 PASS,
  0 FAIL (dono builds): 48 play buttons exact voices/order + har voice apne
  backend ko exact voice + exact sample line deti hai + stop-first/toggle/
  ended/race + Groq/HeyGen missing-key messages (koi call nahi, koi audio nahi)
  + HeyGen with-key path + browser fallback + G10 md5 + generation handler
  byte-identical (Worker 4 ke lock scenarios S1–S5 dobara pass). CHECKLIST M14.
- **Lesson (hamesha yaad rakho):** Preview ka matlab hai "bina kuch likhe suno"
  — agar sunne ke liye pehle script likhni pade, to woh preview nahi, ek aur
  kaam hai. Aur har play button ko usi backend se bajao jo generation use
  karta hai — alag preview path banao ge to preview aur file ki voice alag
  ho jayegi, aur user ko pata bhi nahi chalega.

- **2026-11-28 — Timecode Mastery v2.1: v2 comma-split ne subject-predicate boundary
  chhodi + no-punct splitter Groq ke period-wale run-on par kabhi chala hi nahi (Round 37).**
- **User ne kya dekha:** v1.0.7 fresh transcribe (screenshot): #4-10 10.9s
  "Pulling back from people, from hobbies, from the things that once defined a person,
  can be one of the quietest signals..." poora ek window me raha; #4-22 18.1s
  no-punctuation run-on bhi poora ek window me raha. User: "transcribe me problem ko
  solved kyu nahi kar rahe" + "me chahta hu transcribe me accuracy rhe."
- **Root cause (2 gaps):** (1) v2 comma-split ki list me sirf SUB (while/when/because...)
  aur COORD+PRON boundaries the — comma + modal/aux verb ("person, can be...") jaisi
  subject-predicate boundary list me thi hi nahi, isliye split hua hi nahi. (2) No-punct
  splitter sirf un units par chalta tha jinke end par koi terminal punctuation na ho —
  Groq ne run-on ke end par period laga diya, to `buildWindows` pieces test ne use
  punctuated sentence samjha aur no-punct split se immune kar diya.
- **Fix (2026-11-28, Round 37, Worker 1, dono builds):** (a) `commaSplitSentence` me
  PREDICATE-START boundary — comma + can/could/will/would/shall/should/may/might/must/
  is/are/was/were/has/have/had/do/does/did, dono hisse ≥3s; list commas, "Chapter 1,"
  intros, decimals/thousands, abbreviations, SUB/COORD+PRON exclusions pehle jaise;
  comma + "not" par KABHI split nahi. (b) `splitNoPunctUnit` me LARGEST-GAP fallback —
  >7s no-punct unit, koi pause boundary qualify na kare → capitalised word se pehle ke
  LARGEST word gap par split (nahi to largest gap overall), dono hisse ≥3s, tukda abhi
  bhi >7s ho to recurse; word timings na hon to capital-word boundary par proportional
  split. (c) `buildWindows` pieces test trailing terminal period strip karta hai — period
  wala run-on bhi no-punct unit hai.
- **Gap rule (fallback me blind cut kabhi nahi):** fallback ko REAL gap ≥0.02s chahiye —
  contiguous (even-spaced) words par kabhi split mat karo, warna #4-22 jaisa evenly-spaced
  case manmaane jagah se kat jayega. Gap na mile to split mat karo, flagged chhodo.
- **Verified:** `apex-agents/timecode-merge/r37-repro-test.js` **13/13 PASS** (#4-10 →
  4.9s + 6.0s split after "person,"; #4-22 → 4 windows 5.7/4.6/4.7/3.1s; sequence
  #4-10 + #4-21 + #4-22 → 6 windows 4.9/6.0/6.9/4.6/4.7/3.1s, #4-21 merged 1.2 + ~5.5
  = ~6.7s; words byte-identical har case me); `caption-test.js` **14/14 PASS** (0 diff).
  v2 proof cases unchanged (anarcho #0-00 11.0s → 5.5 + 5.5; Machiavelli #0-00 9.1s →
  0–2.0 / 2.0–9.1; #0-09 / #0-27 6.7s, #0-33 5.0s).
- **Permanent test:** `r37-repro-test.js` + `caption-test.js` (0 diff) + v2 proof cases.
  CHECKLIST M15.
- **Lesson (hamesha yaad rakho):** Comma-split ki boundary list hamesha incomplete hogi —
  naya clause pattern mile to list badhao, rule ko "poora" mat samjho. Aur Groq ke
  punctuation par bharosa mat karo — period sentence ka end nahi, sirf ek nishan hai;
  no-punct check hamesha punctuation strip karke karo, warna run-on immune ho jayega.
- **2026-11-28 — HeyGen preview blocked tha, jabki HeyGen generation key se
  chalta tha (5-sec Preview me `heygen:` dekhte hi toast + return).**
- **Kya tha:** `btnTtsPreview` handler me `if(heygen:) { toast(HEYGEN_MSG); return; }`
  — key save hone par bhi HeyGen voice kabhi preview me nahi bajti thi.
- **Fix (2026-11-28, Team + Admin, patch `apex-agents/voice-preview-play/patch.py`):**
  per-voice Play HeyGen key hone par `apexAPI.heygenTtsChunk` call karta hai
  (free model, `language: 'en'` — sample line English hai); key na ho to saaf
  "HeyGen key needed in Settings to preview …" message, koi call nahi. 5-sec
  Preview ka purana block waisa hi hai — sirf Play button se HeyGen bajta hai.
- **Permanent test:** `apex-agents/voice-preview-play/test.js` — NO-HEYGEN-KEY
  + HEYGEN-WITH-KEY scenarios. CHECKLIST M14.
- **Lesson:** Ek feature ko "blocked" rakhna bhi ek decision hai — jab key
  milne par wohi backend generation me chalta hai, to preview me use rokna
  user ko andhere me rakhta hai. Block sirf tab rakho jab backend hi na ho;
  key-gating ka matlab message + rasta hai, hamesha-band nahi.
