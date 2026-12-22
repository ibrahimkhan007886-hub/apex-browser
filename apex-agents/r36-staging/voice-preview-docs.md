# Mr Audio additions — Round 36 (v1.0.7) — Voice Preview Play Button
# Worker 6. STAGING ONLY — parent merges into mr-audio/CHECKLIST.md (new M14,
# after Worker 4's M13) and mr-audio/NEVER-AGAIN.md, and copies the sample line
# + live results into the round-36 checklist. Do NOT edit those files directly
# (another worker shares them).
# Patch: apex-agents/voice-preview-play/patch.py | Tests: apex-agents/voice-preview-play/test.js (158 PASS, 0 FAIL)
# Fix verified in source + vm tests on BOTH builds (Admin + Team, byte-identical logic).
# Patch NOT applied to live source by this worker — build worker applies it
# (AFTER Worker 4's voice-boxes patch — this patch asserts the boxes exist first).
# Edge voices verified with REAL synthesis on this VM (see live table below).
# Groq/HeyGen real-voice playback is still a MANUAL PC TEST — this VM has no keys.

## SAMPLE LINE (user WhatsApp 2026-11-28 06:58 PST, spelling corrected — ONE line, ALL voices)
**"Welcome to APEX Studio here. Please select the voice and enjoy it."**
— the SAME line for all 48 voices (Edge 38 + Groq Orpheus 8 + HeyGen 2); only
the voice differs. NO per-language sample lines. In code it is ONE constant,
`VOICE_PLAY_SAMPLE`, used by every play button (Edge/Groq/HeyGen + browser
fallback). 64 chars, 12 words, ~5–7 sec spoken at speed 0.95 — under Groq's
200-char Orpheus limit and the 900-char Edge/HeyGen limit.

## CHECKLIST — M14 (paste after M13)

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

## NEVER-AGAIN — entries (paste at end of NEVER-AGAIN.md)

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

## LIVE TEST RESULTS — 2026-11-28 (this VM, real synthesis)
Sample line for every row: "Welcome to APEX Studio here. Please select the voice and enjoy it."
Rate 0.95 (Speed slider default) in all Edge rows. Audio files: /tmp/voiceplay-live-*.mp3 (VM scratch, not delivered).

### Edge TTS — REAL synthesis, 6/6 PASS (all 4 languages)
Same `@andresaya/edge-tts` library + same voice names the APEX app uses
(`apex-edge-tts-chunk` in main.js). Direct call from the build's `edge-tts.js`
FAILS on this VM (see note below), so synthesis ran through the VM's proxy
transport via `apex-agents/edge-tts/muse-tts.js` (ProxyEdgeTTS = same library +
proxy agent). ffprobe-valid MP3 in every row; bytes differ per voice = genuinely
different voices, not one recording replayed.

| Voice (Edge) | Language | Backend | Bytes | Duration (ffprobe) | Result |
|---|---|---|---|---|---|
| es-MX-JorgeNeural | Spanish | Edge TTS (proxy transport) | 32,832 | 5.47 s | PASS |
| es-MX-DaliaNeural | Spanish | Edge TTS (proxy transport) | 34,848 | 5.81 s | PASS |
| en-US-GuyNeural | English | Edge TTS (proxy transport) | 34,704 | 5.78 s | PASS |
| en-US-ChristopherNeural | English | Edge TTS (proxy transport) | 35,712 | 5.95 s | PASS |
| hi-IN-MadhurNeural | Hindi | Edge TTS (proxy transport) | 42,192 | 7.03 s | PASS |
| ur-PK-AsadNeural | Urdu | Edge TTS (proxy transport) | 35,136 | 5.86 s | PASS |

Note: Madhur reads the English line slower (7.03 s) — expected, the line is
English and the voice is Hindi; the line is the user's fixed choice for all
voices, so this is by design, not a bug.
VM LIMIT (not an app bug, recorded honestly): the build's `edge-tts.js` called
directly on this VM returns "Internet needed for Edge TTS voices — check your
connection, then try again" for all 6 voices — this VM's egress needs the
authenticated proxy and the build has no proxy support BY DESIGN (the user's
Windows PC needs no proxy; the app synthesises directly there). In-app Edge
playback on Windows is therefore still a MANUAL PC TEST.

### Groq Orpheus — NO KEYS ON THIS VM (real-voice playback = PC test)
- No Groq key in the VM environment (checked: no GROQ*KEY vars).
- Direct no-key probe to the Groq TTS endpoint returns **HTTP 401** — endpoint
  reachable, key-gated. (Probe sent no key; no audio attempted.)
- Exact missing-key message verified in vm tests (158 PASS):
  `✗ Groq key needed in Settings to preview "APEX VALENTINO — deep (troy)" — save your Groq API key in Settings first.`
  + toast `Save your Groq API Key in ⚙ Settings first` + Settings opens.
  No backend call, no audio. With a key, the vm test proves `ttsChunk` is
  called with the exact voice + exact sample line — but hearing a REAL Groq
  voice say the line still needs a PC with a saved Groq key.

### HeyGen — NO KEYS ON THIS VM (real-voice playback = PC test)
- No HeyGen key in the VM environment (checked: no HEYGEN*KEY vars).
- Direct no-key probe to `api.heygen.com/v3/users/me` returns **HTTP 401** —
  endpoint reachable, key-gated. (Probe sent no key; no audio attempted.)
- Exact missing-key message verified in vm tests (158 PASS):
  `✗ HeyGen key needed in Settings to preview "IBRAHIM KNIGHT — HeyGen voice (needs your HeyGen key)" — paste your HeyGen key in Settings, or send the script in the Muse chat.`
  No backend call, no audio. With a key, the vm test proves `heygenTtsChunk`
  is called with the exact voice + exact sample line + `language: 'en'` — but
  hearing a REAL HeyGen voice say the line still needs a PC with a saved
  HeyGen key.

### What is still NOT proven live (honest list)
- In-app playback on Windows (Electron `#ttsPreviewAudio` + `apexAPI` wiring)
  for ANY group — vm tests prove the renderer logic, not the Electron player.
- Groq real-voice playback (needs a Groq key on the PC).
- HeyGen real-voice playback (needs a HeyGen key on the PC).
- Edge in-app playback on Windows (needs the PC's direct internet, no proxy).
All four are MANUAL PC TESTS — see M14 CHECK. Do NOT call M14 done until the
user (or a PC test) has heard at least one voice from each group play the line.
