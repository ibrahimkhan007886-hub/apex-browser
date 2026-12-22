# APEX QA AGENTS — ek part, ek agent

Har part ka ek alag QA agent. Har agent ka kaam SIRF apna part dekhna hai — kuch aur nahi.
Har build (round) se pehle saare 8 agents apne checks chalate hain. **Ek bhi check fail ho to delivery
NO-GO hai — link nahi milega, chahe baaki sab pass ho.**

## Roster

| # | Agent | Part | Folder |
|---|-------|------|--------|
| 1 | **Mr Apex Studio Pro Agent** | APEX STUDIO PRO section — audio + timestamped images sync, no transcribe | `mr-apex-studio-pro/` |
| 2 | **Mr Video Agent** | Make Video editor — caption, transition, audio, image, timecode match, render speed, CapCut same-to-same | `mr-video/` |
| 3 | **Mr Image Prompt Agent** | Step 3 prompts — 17 styles, sentence-wise, timecode, headline rules | `mr-image-prompt/` |
| 4 | **Mr Audio Agent** | Script to Audio / Transcribe — voice gate, free model, wallet $0, Timecode Mastery v2.1 (MIN 3s / close 5s / MAX 7s / comma-split >7s incl. predicate-start + no-punct largest-gap fallback) | `mr-audio/` |
| 5 | **Mr Upload Agent** | Step 5 bulk upload — N prompts = N images, report, Undo/Redo, Select-Delete | `mr-upload/` |
| 6 | **Mr Update Agent** | Admin + Team auto-update — Team sirf `downloadUrl`, Admin `downloadUrlAdmin` | `mr-update/` |
| 7 | **Mr Image to Video Agent** | Apex Image to Video — motion videos ZIP, Home-page section `secMotion`, Make Video button | `mr-image-to-video/` |
| 8 | **Mr Team Agent** | Team app end-to-end — approvals (approve + remove), active windows (kitne PCs, ACTIVE/BAND), update flow (changelog pehle, red blink box, Restart & Update) | `mr-team-agent/` |

**Separate — NOT part of the 8 APEX build agents:** **Mr Audio Agent — Muse-side** (`mr-audio-agent-muse/`) owns Muse-side narration only (helper `muse-tts.js`, 38 working Edge TTS voices, HeyGen clones, confirm gate, delivery words/duration/speed 0.95/wallet $0.00). It never touches APEX app code or builds, and it never runs the build checks above. Do not confuse it with #4 Mr Audio Agent (APEX app).

## Har agent ke paas 3 files hain

- **AGENT.md** — scope (sirf apna part), rules, pass/fail criteria, NO-GO rule.
- **CHECKLIST.md** — har build se pehle run hone wale concrete, verifiable checks.
- **NEVER-AGAIN.md** — past bugs jo permanent test ban gaye. Jab bhi koi bug fix ho, uski entry
  yahan aati hai — aur uska test har build me chalta hai, taaki wo galti dobara kabhi na ho.

## Pre-build gate — har round se pehle kaise run hoga

1. Source freeze se pehle: `node ~/workspace/apex-agents/run-all.js <build-dir>` chalao.
   Default build dir: `~/workspace/your_files/apex-team-build`.
   Admin ke liye: `node ~/workspace/apex-agents/run-all.js ~/workspace/your_files/apex-admin-build`.
   Dono ek saath: `node ~/workspace/apex-agents/run-all.js --both`.
2. Harness har agent ke marker checks + functional tests chalata hai aur PASS/FAIL deta hai.
3. **Koi ek FAIL = NO-GO.** Fix karo, phir harness dobara chalao. Tabhi freeze + build.
4. Harness headless hai — ye code-level proof hai, Windows live test ka replacement nahi.
   User ke PC test ke baad jo bug mile, wo us agent ki NEVER-AGAIN.md me likha jayega.

## Rules (sab agents ke liye)

- Apna part chhodo, doosre agent ke part ko mat chhedo.
- Preset locks, voice gate, free-only rule — kabhi mat todo.
- Check concrete hona chahiye: marker, number ya behaviour — "lagta hai theek hai" nahi chalega.
- Live source files (`apex-team-build`, `apex-admin-build`, `apex-ai-media-electron`) ko
  QA agent khud kabhi edit nahi karta — sirf padhta hai aur report karta hai. Fix alag step hai.
- Har naye bug ki entry: date, user ne kya dekha, root cause, fix, test — NEVER-AGAIN.md me.

## Harness

`~/workspace/apex-agents/run-all.js` — marker checks (fixed-string grep) + functional
CapCut draft test (22 checks/build, `capcut-layers/gen.js` — real `createCapCutDraft`).
Test data: `~/workspace/apex-agents/data/big-cycle-61.js` — Big Cycle ke 61 timecode-named
files (WAPCut benchmark: total 4:17.6, 2:43 par clip 40/61 "DRIVEN BY EIGHT STRENGTHS").
Harness v2 (2026-11-26 16:28+): v1 `/tmp/apex-agents/run-all.js` /tmp cleanup me kho gaya —
v2 workspace me dobara bana hai (markers + draft test). v1 ke purane vm functional tests
(placement, sentence-fix, Studio Pro caption flow) v2 me NAHI hain — dobara banane hain.

## Status

- Banaya: 2026-11-26. Pehla naam user ne diya: **Mr Apex Studio Pro Agent**.
- Mr Upload Agent ke 5 headline checks user ne khud bataye (2026-11-26 15:41 PST) —
  `mr-upload/CHECKLIST.md` me exactly wahi likhe hain.
- Poori history (2026-11-22 se ab tak ki saari problems) user ke order par 2026-11-26 15:44 PST
  har agent ki NEVER-AGAIN.md me likhi gayi — har problem ke saath kab aayi, kya fix hua, kaunsa test rokta hai.
- 7th agent 2026-11-26 15:57 PST user ke order par bana: motion box Step 5 se nikaal kar Home page
  par alag section (`secMotion`) + image upload ke baad Make Video button. Motion ab
  Mr Upload Agent ka part NAHI hai — Mr Image to Video Agent ka hai.

## GENERAL — sab agents par lagu (kisi ek part ka nahi)

Ye rules/problems saare parts par lagu hote hain. Koi bhi agent inhe tode to NO-GO hai.

### G1 — Hindi UI text (English-only rule, F3)
- **User rule (2026-11-24):** "sb english me hona chhiaye", "koi words apne tools me hindi nhi likha ho".
  Header me sirf "APEX AI MEDIA / by Ibrahim Khan".
- **Bug:** Tool UI me Roman-Hindi strings thi (Step 5 notes, toasts, labels jaise "Script ki bhasha").
- **Fix (2026-11-26, F3):** Saari visible Roman-Hindi strings English me badli; final scan 0 Hinglish.
  Allowed Devanagari sirf: "Hindi (हिन्दी)" dropdown + sentence-split regex terminator "।".
- **Permanent test:** Har build me UI scan — 0 visible Hinglish (Mr Video Agent, CHECKLIST M8).

### G2 — Admin / Team same version, same fixes
- **User rule (2026-11-26 05:36–05:37 PST):** "TEAM OR ADMIN DONO AAP SAME BANANA" / "TAKI ME CHEAK KR SKU" —
  dono builds same version, same fixes, taaki user dono ko ek jaise check kar sake.
- **Bug (pehle):** Rounds me Admin aur Team ke fixes alag-alag hote the; round 20 me Machiavelli
  change Admin/Team me aaya par freeze ke baad — round 21 me dobara build karna pada.
- **Fix:** Har round me Admin → Team sequential, ek hi freeze se, dono ke asar marker checklist se verify hon.
  Admin-only features (Usage dashboard, Worker Admin Key) Team me nahi aate — ye version/fix parity hai,
  features parity nahi (user ne options widget par jawab nahi diya — assume mat karo).
- **Permanent test:** Dono builds par harness `--both` chalao; version + markers dono me same hon.

### G3 — Dedupe: ek cheez, ek jagah (naam do baar nahi)
- **User rule (2026-11-24):** "SIRF EK CHIJ EK JAGH SHOW KRNA CHHAIYE" — ek cheez ek jagah dikhe,
  naam/description kahin do baar nahi.
- **Bug:** Buttons aur naam kai jagah duplicate the (top-bar Render/CapCut vs right-panel
  `#proRenderBtn`/`#proCapCutBtn`; `#btnGenerateAudio` vs `#btnGroqTTS` set;
  Downloader `#btnDl1080`/`#btnDl4k`/`#btnDlMp3` vs `#btnDl`+`#dlQuality`; header `#hdrOpenEditor`
  vs Step 6 `#openEditor`).
- **Fix (dedupe audit, round 13+):** Top-bar Render/CapCut rakho, right-panel wale hatao;
  `#btnGenerateAudio` rakho, `#btnGroqTTS` set hatao; Downloader wale teen rakho, `#btnDl`+`#dlQuality` hatao;
  ZIP upload sirf Step 5 me; header `#hdrOpenEditor` rakho, Step 6 `#openEditor` hatao.
- **Status:** Audit build explicitly close nahi hua — har build me dedupe check karo.
- **Permanent test:** Har build me duplicate-button scan (dedupe list ke saare IDs).

### G4 — WhatsApp number UI me kabhi nahi dikhna chahiye
- **User rule (2026-11-24/25):** User ka WhatsApp number kahin nahi dikhna chahiye; inbuilt icon-only.
  Number hardcoded hai (`WA_DEFAULT_NUMBER = '918619086224'`), community link button-only
  (https://chat.whatsapp.com/CHvzGbf1YAyH4vEh8cauAz, gold "👥 Join APEX AI COMMUNITY" button, Home + Support).
- **Permanent test:** Har build me UI scan — number string kahin visible nahi hona chahiye.

### G5 — 88 vs 115 MB compression confusion
- **User ne kya dekha / kaha:** File size 88 MB vs 115 MB — user ko laga compression ki wajah se
  tool me kamiyan aa rahi hain ("aap compress krne ki chakkar me mere tools me kamiya kr dte ho").
- **Sach:** Compression sirf package ko ZIP ki tarah band karta hai — khulne par andar ka code
  bilkul wahi rehta hai, ek line nahi badalti. 115 MB aur 88 MB wale builds ka content identical hai
  (asar MD5s staging se match karte hain). Asli bugs code ke the (jaise round-20 patch ne upload
  listeners delete kar diye the), compression ke nahi.
- **User rule (2026-11-25 15:13 PST):** Quality fit karne ke liye exe ko shrink/recompress mat karo —
  115 MB builds ke liye Google Drive use karo.
- **Fix:** Round 23 se builds `ELECTRON_BUILDER_COMPRESSION_LEVEL=1` par bante hain (~115 MB),
  user ki marzi se ("size badhe to badhe").
- **Permanent test:** Har build me size + MD5 report karo; asar MD5 staging se match kare.

### G6 — SmartScreen "Unknown publisher" (limitation, bug nahi)
- **Kya hota hai:** Har build pehli install par Windows SmartScreen dikhata hai —
  "Windows protected your PC / Unknown publisher" — exe unsigned hai (signing cert ~$200–400/saal).
- **Status:** Bug nahi hai; user "Run anyway" click karta hai. Har delivery me batana hai.
- **Permanent test:** N/A (signing ka decision user ka hai).

### G7 — Summarize Clips removal inconsistent (user-tested fact nahi hai)
- **User ne kya kaha:** Summarize Clips ko hatakar future 'Apex Image to Video' ZIP-motion segment se
  replace karo.
- **Bug (process):** Assistant ne 12:14 admit kiya us build me remove nahi hua tha; baad ke rounds ne
  remove claim kiya — par user ne Windows par test karke confirm nahi kiya.
- **Rule:** Removal ko user-tested fact mat batao jab tak user ke PC test se confirm na ho.
- **Permanent test:** Har build me Clips markers = 0 check karo (`secClips` 0), par delivery me
  "user-tested" tabhi likho jab user ne confirm kiya ho.

### G8 — Voice Isolation maujood hai jabki user ne mana kiya tha (decision pending — REMOVE MAT KARO)
- **User rule (2026-11-24):** "Do NOT add a Voice Isolation layer" — user ne mana kiya tha.
- **Sach:** Feature phir bhi app me hai aur KAAM KARTA HAI (QA sweep 2026-11-26: button `spVoiceIsolation`
  wired, LOCAL OfflineAudioContext processing, status "✓ Voice Isolation done — music reduced, voice kept",
  `S.audioFile` replace hota hai `apex-voice-isolated.wav` se). User ne 13:40 PST poochha kya ye kaam
  karta hai (karta hai) — rakhna hai ya hatana hai, is par koi decision record nahi hai.
- **Rule:** Jab tak user khud na kahe, REMOVE MAT KARO. Sirf note karo aur user se decision lo.
- **Permanent test:** Feature maujood hai aur kaam karta hai — har build me check karo; user ke decision
  ka wait karo.

### G9 — AUTO-FIX RULE (user, 2026-11-26 15:49 PST — har run par laagu)
- **User rule:** "Aapko koi fail nazar aaye to mera Ha / yes ka wait mat karna — uska tod nikaalkar khud usko sahi kar dena taaki tool ready mile." User ne saaf kaha: "aap mere Ha ya yes ke chakkar me rok dete ho kaam."
- **Rule:** Koi bhi check FAIL ho to sirf report mat karo — uska tod nikaalo aur KHUD fix karo (live source, all 3 builds), phir checks dobara chalao jab tak PASS na ho. User ke haa/yes ka wait mat karo, kaam mat roko. Exception: link dena — link rule alag hai, link tabhi jab user bole.
- **Frozen staging:** Freeze kiya hua snapshot (jaise round-23 staging) history hai — usko patch mat karo. Uske fail ka matlab hai fix freeze ke baad aaya; tod hai agla freeze (round 24), staging ko badalna nahi.
- **Parallel agent ka area:** Agar doosra agent kisi area me fix kar raha ho (jaise timing/placement), us area me takrao mat — uske fails ko "IN-PROGRESS EDIT" mark karo, khud fix mat karo. Baaki har fail khud fix karo aur NEVER-AGAIN.md me entry badhao.
### G10 — ⚠️ CAPCUT LOCK — CapCut same-to-same CONFIRMED, ab isme KUCH MAT KARO (user warning, 2026-11-26 16:09 PST)
- **User ne PC par test karke confirm kiya (Round 24):** "Ab CapCut bhi proper kaam kar raha hai — same to same file ja rahi hai, same timecode ke saath." Duration 4:17, scene 36/61 at 2:20, CapCut draft 4:17:20 same-to-same.
- **LOCK — koi bhi agent is code ko CHHEDEGA NAHI:** `buildWindows` HOLD normalization, `extendLastWindowToAudio()` + 4 hooks, `placeImageFile` tc-string match (rank 0), `motionSceneFor` tc-string match, `createCapCutDraft` (totalUs, audio segment, scene-NN pairing), CapCut preflight (`CAPCUT-PREFLIGHT-VERIFY`), caption draft inputs. Inme ek line bhi mat badlo — na "improve" karo, na refactor karo, na side-effect fix ke naam par chhedo.
- **Agar CapCut/timing area me koi check fail dikhe to:** khud fix MAT karo — turant user ko batao aur ruko. Ye G9 auto-fix rule ka EXCEPTION hai.
- **EXCEPTION (user order, 2026-11-26 16:27 PST):** 16:09 wali confirmation galat nikli — real CapCut screenshot me timeline KHAALI thi (media Added, preview dikha, par total 00:00:00:00, koi layer nahi). User ne khud is specific issue ko fix karne ko kaha ("is agent ko bolkar iska kaam bhi verified kre") — isliye sirf is issue ke liye G10 lock khula: root causes the (1) `//` comment ne draft_content.json se duration/fps/etc. nigal liye the, (2) audio segments par clip object tha (capcut-cli: audio clip crashes CapCut). Fix + fail-closed self-check + 22-check draft test — Mr Video CHECKLIST M14 + NEVER-AGAIN entry. Baaki timing code (HOLD, extendLastWindowToAudio, tc-string match, totalUs) ko chheda NAHI gaya. Aage se G10 phir se poora lock hai — CapCut area me koi bhi aur change sirf user ke order par.
- **Permanent test:** Har build me WAPCut oracle — 61 clips, total 257.6s (4:17.6), 2:42–2:43 par clip 40/61 (file `2-38.png`), last clip `4-08.png` 248s → 257.6s. Oracle fail ho to NO-GO + user ko batao, khud haath mat lagao.

### G11 — NO INTERFERENCE — jis agent ko jo kaam diya hai wo hi kare (user rule, 2026-11-26 16:28 PST)
- **User rule:** "Jis agent ko jo kaam diya hai vo hi kare, doosre agent me interfere na kare."
- **Rule:** Har agent sirf apne assigned scope me kaam kare. Doosre agent ke area ka code, files ya fails ko mat chhedo. Doosre agent ka kaam chal raha ho to uske fails ko "IN-PROGRESS EDIT" mark karo, khud fix mat karo. Apna kaam complete karke report do, doosre ka kaam usi par chhodo.
- **Permanent test:** Har run ke baad check karo — kisi agent ne doosre ke scope ki file to nahi badli.

### G12 — Mr Team Agent owns the Team app end-to-end (user rule, 2026-11-27 10:24 PST)
- **User rule:** "ek agent or banaye jo team wale app ko bhi detail me check kare" — Team app ko
  sambhalna Mr Team Agent ka kaam hai.
- **Scope:** Approvals (Admin Team Approvals — approve + remove), active windows (kitne PCs par Team
  app chal raha hai, status ACTIVE hai ya BAND hai), update flow ka Team ko dikhne wala hissa
  (update se pehle point-by-point changelog, Settings me RED blinking "Update Latest Version" box,
  Download Latest Version button, update ke baad apne aap latest version).
- **Boundary — Mr Update Agent (#6) se takrao nahi:** Mr Update Agent update ka ENGINE own karta
  hai (IPC handlers, Team/Admin URL separation, dedupe, fail-safe, 4h re-check). Mr Team Agent
  Team-side VISIBILITY own karta hai (changelog dikhta hai ya nahi, blink box hai ya nahi, Restart &
  Update ke baad kya hota hai, approved members dikhte hain ya nahi, active-PC status dikhta hai ya
  nahi). Engine ka code chhedna ho to Mr Update Agent karega; Mr Team Agent sirf member-facing
  result check karega aur gap report karega.
- **Permanent test:** Har build me Mr Team CHECKLIST T1–T14 chalao; ek bhi FAIL = NO-GO.

### G13 — NO REGRESSION — purani problem wapas nahi aani chahiye (user rule, 2026-11-28 06:22 PST)
- **User rule:** "Jab bhi kuch update karte ho, peeche kuch na kuch mistake kar dete ho. Itna bataya hai ki purani problem wapas nahi aani chahiye."
- **Rule:** Har round me sirf naya kaam verify karna kaafi NAHI hai. Build tab tak DONE nahi jab tak (1) full harness 0 FAIL na ho, (2) saare pehle ke fix-tests dobara pass na hon (transition Apply All, caption preset, Groq 429, project-switch, GAP 5, team gaps, username — sab), (3) har pehle wale fix ka scope phir se check na ho — test sirf wahi path na cover kare jo patch ne chhua tha; fix ke aas-paas ke saare entry points (saare pickers, saare panels, saare buttons) bhi check hon. Transition case iska saboot hai: test 100/100 pass tha, par Details panel (`data-detanim`) wala rasta patch se chhoot gaya tha — test ne wahi rasta kabhi check hi nahi kiya.
- **Permanent test:** Har round ke checklist me "REGRESSION SWEEP" section likho — purane fixes ki list + har ek ka dobara-pass proof. Ek bhi purana fix fail ho to NO-GO, naya feature kitna bhi achha kyun na ho.

