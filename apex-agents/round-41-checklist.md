# ROUND 41 CHECKLIST — v1.0.11 Admin Settings BLANK panels (URGENT FIX) — DIAGNOSIS COMPLETE, ON HOLD

Date: 2026-11-29 (PST). Coordinator session `fc47df53`. Workdir `~/workspace/r41-diag/`
(live probe `probe-main.js`, results `live-probe-result.json`, screenshots `panel-*-before.png`
+ `panel-keys-after.png`, fresh exe-asar extraction `exe-admin/asar/index.html`).

## STATUS: 🟢 BUILD GO-AHEAD — user order 2026-11-29 01:14 PST: "sab kuch check karo… 5 baar, phir final banake GitHub par new version k sth" + confirm 01:22 PST "ok kr dijiye". Build coordinator `2bf06064` fixing + 5x verifying → v1.0.12. (Pehla HOLD 00:25 PST superseded.)

- Diagnosis COMPLETE and proven 3 ways (live source + shipped-exe asar + live Electron render).
- **NOT DONE (waiting for parent's "ab banao"):** source fix NOT applied, NO rebuild, NO version bump
  to v1.0.12, NO Drive upload, NO GitHub release, NO update.json push, NO MEMORY.md final line.
- User will send MORE problems — log each one in §1 below and find its root cause the same way
  (source + asar + built exe, live, never on report trust alone).

## 1. PROBLEMS RECEIVED (log — add new ones here as they arrive)

### P1 — Admin Settings: ALL 6 panels BLANK on user's PC (2026-11-29 00:22 PST, 6 screenshots)
- v1.0.11 Admin app. Settings page shows the left sidebar (Profile, Password & Security,
  Team Approvals, Member List, API Keys, Update Email) + "Everything is in your control" card +
  Community Link. Clicking a menu item DOES move the dark-green active highlight, but the RIGHT
  content area stays COMPLETELY BLANK for ALL 6 sections. User cannot approve members, cannot
  enter API keys — Admin Settings fully unusable. Ship-blocking regression.
- Root cause: §2 (TWO stacked kills, both proven live). **Fix plan: §5. NOT applied yet (HOLD).**

### P2 — API Keys panel contents (follow-up task, same round)
- User: "Resend key + Get API Key button, GitHub connected, Pexels/Pixabay keys — iska bhi add krna".
  Required in the API Keys panel: (1) Resend key row (ADMIN-ONLY) + "Get API Key" button →
  https://resend.com/api-keys + short steps; (2) GitHub connected status; (3) Pexels API key row;
  (4) Pixabay API key row (one row each, both builds).
- Verdict: **ALL 4 PRESENT in source — nothing missing, nothing to add.** See §3. The user could not
  see them only because of P1 (panels blank). Live visibility proof comes after the §5 fix.

### P2b — Make Video editor: timeline strip EMPTY + NO audio waveform (2026-11-29 00:29 PST, 1 screenshot)
- v1.0.11 Admin app. 39-scene project (Duration 4:17, "Project 1"). Preview shows Scene 1 image
  ("PRICES FEEL DIFFERENT" whiteboard + caption "Something strange is happening"), Details panel
  shows 39 scenes + "Scene 1 — 0:00–0:06". BUT the bottom timeline strip shows NO scene clips /
  thumbnails (empty lanes) and NO audio waveform — the real audio the user added in Audio is not
  in the editor (no waveform, no play). Ship-blocking: editor unusable for timeline work.
- Root cause: §8 (missing `}` swallows ALL 20 R40-LAY lane functions inside
  `spGenerateCaptionsFromAudio` — `layIsSel` undefined → `buildMultiTrack` throws at line 5985
  AFTER building the ruler, BEFORE writing the lanes). **Fix plan: §8. NOT applied yet (HOLD).**
- NOTE on the user's screenshot vs the probe: probe's FIRST openEditor shows preview EMPTY +
  tpScene "–" (openEditor aborts before showScene); the user's screenshot shows Scene 1 +
  "Scene 1/39" — that is the SECOND-openEditor state (cache-hit early return lets showScene run,
  lanes stay empty). Probe's afterReopen reproduces the user's screenshot pixel-for-pixel.

### P3 — Music / SFX layer me add nahi hote (2026-11-29 00:39 PST, Audio-tab screenshots)
- User Audio tab me Add Music / Sound Effects par click karta hai to wo LAYER me add NAHI hote;
  layer me show hone chahiye. My Audio me clip dikh raha hai ("Calm B... 1:27" + A2 button) —
  matlab "+ My Audio" wala step kaam karta hai — fail uske BAAD ka step hai (+ A2 / drag / Use).
  User kehta hai ye kal bhi bataya tha.
- Root cause: §9 — **yeh P2 ka hi bug hai, doosra symptom.** "+ A2" / drag / "Use" teeno
  `buildMultiTrack()` par end hote hain, jo P2 ke `layIsSel` throw par marti hai (throw
  `try/catch` me daba diya jata hai) — state set ho jata hai (`placed=true`, `S.musicURL` set)
  par A2 lane kabhi render nahi hoti; toast jhooth bolta hai ("placed on A2", "A2 Music layer
  is now on the timeline"). "+ My Audio" BY DESIGN sirf list me add karta hai, layer me nahi —
  woh alag UX-expectation gap hai. **Fix plan: §9. NOT applied yet (HOLD).**

### P4 — Background Music aur SFX ke boxes bahut bade (2026-11-29 00:39 PST)
- User chahta hai inko CHHOTI size me rakho taaki scroll ke baad bhi sab dikh sake; ye bahut space
  cover kar rahe hain; extra space hatao.
- Root cause: §10 — **asli CSS layout bug, guess nahi.** Side panel 302px chauda hai; library row
  me 4 buttons (~207px + gaps) hain, to text column ki width **0px** ho jati hai aur har row
  ~277px lambi ho jati hai (har shabd apni line par). Music goldbox 2,400px + SFX goldbox
  2,511px; poora Audio panel 6,295px scroll vs 664px dikhta hai (8.5× scroll). Live probe se
  measure kiya. **Fix plan: §10. NOT applied yet (HOLD).**

### P5 — Overlay proper kaam nahi kar raha (2026-11-29 00:39 PST, Media-panel screenshot)
- Video select karte hi DIRECT image ke upar set ho jati hai; user chahta hai mouse se MANUALLY
  select karke apni jagah set kar sake, taaki peeche wali image/video clip dikh sake. (Media panel
  me Overlay item — 0:47–8:45, Overlay/Hidden/Lock/Split buttons, "Where should it go? Overlay /
  Main video / Cut in timeline", Corner Top-left/Top-right/Bottom-left/Bottom-right, Shape
  Circle/Box/Frame/1:1 Square.)
- Root cause: §11 — **DO bugs mile.** (a) Default placement dead-center 50% size — upload karte
  hi overlay scene image ke beech me chipak jata hai (choose karne se PEHLE bhi, `mode:'overlay'`
  default hai). Manual drag + resize code source me HAI aur live probe me KAAM karta hai (drag:
  x 50→75, y 50→71.2; resize: 50%→60%) — par user ko pata nahi chalta / playhead span ke bahar
  ho to drag bilkul nahi chalta (silent). (b) **Stale-closure bug (naya, live A/B probe se
  prove):** Media panel ka delegated click listener pehli baar khule panel ka `key` capture kar
  leta hai — Audio pehle khula ho to "Overlay" choose karte hi panel Audio me badal jata hai aur
  media list gayab ho jati hai. **Fix plan: §11. NOT applied yet (HOLD).**
- **ADDITION 2026-11-29 01:09 PST — overlay VIDEO frame/cut/crop with mouse:** frame set SAB kaam karta hai (corner/shape/drag/resize live prove); row ✂ Split kaam karta hai (clean retest: 2 parts + `srcOffset`); toolbar/context Split + Trim SCENE-ONLY hain (V2 lane P2 se hidden hai isliye `S._selExtra` kabhi set nahi hota); overlay Trim ka code hai hi nahi; **CROP bilkul nahi hai** (0 button/field, preview `object-fit:cover` only, export 4-arg `drawImage`). Fix plan: §11 sub-point. **✅ APPLIED 2026-11-29 ~01:47 PST (§11 APPLIED record):** `trimExtraClip` + `trimExtraClipStart` + tlTrim/context routing + trimStart item + V2 edge-drag + crop (fields/handles/drag/preview wrapper/export 9-arg/CapCut note); live probe `probe-p5b-verify.js` ALL 10 stages PASS, 0 page errors. DEVIATION D1: `clip-path` preview replaced by shared `extraCropCover` helper (preview == export). My unclosed-comment typo (crop branch swallowed, `node --check` still passed) caught live + fixed — see §11 lesson.

### P6 — Layers CapCut jaise + Add Media (2026-11-29 00:39 PST)
- (a) Timeline layer me add hui cheezein CapCut jaisi SIMPLE dikhni chahiye; (b) Add Media me
  bahar se layi video ka FRONT (thumbnail) dikhna chahiye aur sirf "+" button, aur kuch nahi;
  + karte hi wo timeline layer me show hone lage; (c) timeline layer me ek layer ko KHEENCHKAR
  upar ya niche set kar sake (drag to reorder).
- Diagnosis: §12 — (a) rows abhi render hi nahi hoti (P2) — CapCut-like simplify karna design
  change hai; (b) **media item me koi thumbnail NAHI hai** (0 `<img>`) aur ek item par **22
  buttons + 4 inputs** hain — user ke "sirf + button" se bahut door; "+" button abhi hai hi
  nahi; (c) **layer reorder drag ka code hai hi nahi** (na timeline lanes me, na overlay list
  me — sirf ↑ Up / ↓ Down buttons hain). **Fix plan: §12. ✅ APPLIED 2026-11-29 ~02:30 PST
  (§12 APPLIED record):** thumbnail + "+ Add" (one-click V2 place) + selected-only detail +
  lane reorder drag + Media row drag + toggles collapse; live probe `probe-p6-verify.js`
  ALL 10 stages PASS, 0 page errors (rows 28px). 3 repairs on the way: P6b extra `)` ×5
  (check-inline.py exit-0 hole), P6c row-closing `</div>` (detail was a sibling, not a child),
  P6d header 31px → 28px, P6e thumbnail key index → stable `it.id`.

### P7 — "5th" — Home layout reorganization (2026-11-29 00:50 PST, 2 screenshots)
- User ki maang: (1) "Audio to Image Prompts" card Home par SABSE PEHLE (top) rakho — ye main
  flow hai; (2) "Script to Audio" wale pehle card par saaf likho ki ye script se audio banane
  wala hai; (3) combined flow me audio + image pattern select karne ke baad 2 options side by
  side — "Transcribe script" aur "Image prompt timecode"; (4) standalone "Transcribe" card
  HATAO — uska kaam combined flow me merge ho gaya; (5) standalone "Image Prompts" card bhi
  HATAO — uska kaam bhi combined flow me merge ho gaya.
- **USER KA FAISLA — DELETE (user 2026-11-29 01:02 PST): "ab mujhe transcribe or image prompt wale box ko hta dena hai unka kaam jb upar wale se ho rha hai to"** — Plan A apply hoga (Transcribe + Image Prompts Home cards hatao; Audio to Image Prompts sabse pehle). Parent ki keep-secondary salah ko user ne override kiya. Plan A consequences §13 me likhe hain (classic flow band, style-change par transcribe-skip wala guard §13-B compulsory hai warna Groq quota jalega). Apply sirf parent ke "ab banao" par.
- **P7 sub-point (user ne 00:56 PST joda): image style ALAG SE change kar sake** — combined flow
  me audio + pattern select + Generate ke baad transcript/timecodes + prompts ban jayein, to user
  ALAG SE image style badal sake — bina dobara transcribe kiye, sirf style badal kar prompts
  dobara generate ho jayein. Diagnosis: §13 (sub-point B) — **abhi dobara Generate dabane par
  POORA dobara transcribe hota hai** (`a2pGenerate` har baar `a2pTranscribe()` chalata hai, koi
  cache nahi; style-card click sirf `A2P.style` set karta hai, prompts rebuild nahi karta) —
  har style change Groq quota jalata hai. Fix: same audio ke liye `A2P.windows` reuse karo, style
  badalne par sirf prompts rebuild karo. **NOT applied yet (HOLD).**
- Diagnosis: §13 — Home cards ki asli list + combined flow ki haalat + standalone sections ki
  POORI dependency list + dono plans (A: delete, B: reorder + relabel + secondary). Delete karne
  par classic flow (Steps 1-2-3-5-6) marr jata hai + har style change par dobara transcribe =
  Groq quota jalega (A2P har Generate par fresh transcribe karta hai, koi cache nahi) — isliye
  parent ne user ko salah di hai delete mat karo, secondary rakho. **Fix plan: §13. NOT applied
  yet (HOLD — faisle ka wait).**

### P9 — Har render job ka ALAG export circle (2026-11-29 01:18 PST, Details-panel screenshot)
- User (project "Doctor Reveals The #1 Best Fruit to Eat for Heal", 2 scenes, 16:24): "jb pehla project ko ready krke render kare to uska circle aata hai, waise dusra project render kre to uska bhi circle uske niche aana chahiye — ya jo ss diya hai us taraf alag se chalte rahe, bas show hona chahiye, dono, 3no ya 5 paancho project, unke time k saath."
- Matlab: render karte waqt jo Exports progress circle aata hai, wo har project ka ALAG dikhna chahiye — pehle project ka circle, uske neeche dusre ka, teesre ka, aise 2, 3 ya 5 projects tak, har ek apne time/progress ke saath (side panel wali taraf alag-alag chalte rahenge).
- Current state (Round 36): header `#hdrExports` button + circle auto-hide 5s after ALL jobs finish — ek hi circle jo saare jobs ka aggregate dikhata hai (diagnosis se confirm karna hai).
- **Fix plan: §15. Diagnosis + implementation BUILD phase me (parent ka order 01:18 PST).**

### P10 — Admin app "STRONG" banaye (user 2026-11-29 01:11 PST)
- User: "admin app ko strong banaye thoda" — robust, aise bugs dobara na aayein.
- Diagnosis complete (§17): app verified STRONG hai (6 Settings panels + 46 buttons, 0 page errors,
  validations, OTP, approvals, usage, update check sab kaam karte hain) — concrete kamzoriyan:
  W1 silent save (saveAdminProfile/saveRules catch(e){} khaali, phir bhi "saved" toast),
  W2 key saves fire-and-forget (Groq/HeyGen/Gemini/Pexels/Pixabay/Resend sab .catch(function(){})),
  W3 no CSP (Electron security warning), W4 Admin photo rd.onerror nahi (Team me hai),
  W5 photo size hard reject (~750 KB, koi remedy nahi — P11 crop solve karta hai),
  W6 feedback inconsistent (approvals refresh ke baad status blank; toast stale).
- **Fix plan: §17. BUILD phase me.**

### P11 — Profile photo lagate waqt CROP + SET ka option (user 2026-11-29 01:11 PST)
- Admin Settings > Profile me photo lagate waqt CROP + SET mile.
- Current flow direct-set hai (Admin 9453–9470, Team 9359–9383); crop ka code DONO builds me
  0 matches. Fix: modal me preview + square 1:1 drag/resize area + zoom slider + Set/Cancel;
  Set tak kuch save NA ho; Set par canvas crop (max 512×512, JPEG q0.85 — 1 MB limit bhi solve);
  save aaj wale path se (Admin localStorage, Team IPC); dono builds; koi external library nahi,
  koi upload nahi; modal `div` ho, `section.panel` NA ho (P1 kills se bache).
- **Fix plan: §18. BUILD phase me.**

### P8 — Add Media me size dekho to Transitions khul jata hai (2026-11-29 01:12 PST, screenshot)
- Symptom: Editor > Add Media me kisi item ki size/details dekhte waqt left panel "Transitions & Cuts" ban jata hai (RANDOM ON, This Scene Only / All Scenes, Slow Fade selected) — jabki user Add Media me tha.
- **ROOT CAUSE — CONFIRMED: wahi stale-closure bug jo P5 §11b me mila tha (ALAG cause nahi).** Admin line 8138 `if(!sp._exBound)` — `#edSide` ke do delegated listeners (click line 8139, input line 8154) sirf pehli `wireSide()` call par bind hote hain aur pehle khule panel ka `key` capture kar lete hain. Unke andar ke `refreshPanel(key)` calls (click handler lines 8140–8152: mode/layer/del/pos/shape/choice/hide/lock/corner; input handler ke LOCKED branches lines 8155–8158: size/op/y/vol) hamesha pehle panel ko render karte hain — `openPanel` 'media' rehte hue bhi. `refreshPanel('transitions')` pure code me 0 baar hai — Transitions sirf captured `key` se khul sakta hai.
- **Live proof (Admin, real Electron render, A/B):** transitions-first → Media → trigger click: 7/7 switch (Lock, Hide, Delete, shape, choice, volume-input, locked-size-input — har baar title "Transitions & Cuts", openPanel='media', Media rail active, listPresent=false). Media-first control: 0/7 switch. Unlocked size slider click/input: no-switch (us path me `refreshPanel` call hi nahi — sirf value label + `applyExtraMedia`). Visual proof: `p8d-lock-switch-visible.png` — user ke screenshot jaisa hi (Transitions panel + Media rail gold/active + "🔒 Layer locked" toast).
- **TEAM:** same bug, same mechanism — Team line 7498 `if(!sp._exBound)`, wireSide line 7477, refreshPanel line 7586; asar MD5 `88ec839a…` == live == freeze. Fix dono builds me chahiye.
- **✅ FIX APPLIED 2026-11-29 01:22 PST — `~/workspace/r41-diag/r41-fix-p8.py`:** delegated handlers
  ke andar ke SAB 13 `refreshPanel(key)` → `refreshPanel(openPanel)` (Admin block lines 8142–8164,
  Team block lines 7502–7524; click handler 9 + input LOCKED branches 4). Direct listeners
  (Admin lines 8122–8136) ko chheda nahi — unka `key` current hai. `_exBound` guard rehta hai.
  MD5s after fix: Admin `ad122fe20c2f4eabd122fb94ca465fce`, Team `33b54831499e838b7118717acc0fe291`.
  Yahi fix P5 §11b wala stale-closure bhi cover karta hai (same 13 calls). Full fix plan + regression
  test §16 me.
- Evidence: `~/workspace/r41-diag/probe-p8-switch.js`, `live-probe-p8-result.json`, `probe-p8b-switch.js`, `live-probe-p8b-result.json`, `p8d-lock-switch-visible.png` (visual proof), `p8c-after-lock.png` (stale frame — reference only).

### P10 — ADDITION 1: "Admin app ko STRONG banaye" (user 2026-11-29 01:11 PST)
- User: "admin app ko strong banaye thoda" — vague order; isko concrete banaya gaya: Admin app me
  aaj kya-kya kamzor hai (P1 blank panels ke ALAWA), live source + freeze + shipped-exe asar +
  live Electron probe se.
- **NUMBERING NOTE:** is task ke brief me ise "P8" kaha gaya tha, lekin parent ke §1 me P8 pehle
  se Add Media → Transitions problem ko mila hua hai — isliye strong-admin = **P10**,
  profile-crop = **P11** (koi collision nahi).
- **VERIFIED STRONG (probe se OK, fix nahi chahiye):** 6 Settings panels render (P1 override ke
  saath) + 46 buttons execute, 0 page errors; key empty-validation (Groq/Pexels/Pixabay/Resend —
  "Paste your … key first"); eye toggles; profile/password validations; OTP verify flow
  (badge "Gmail Verified"); approvals pending row + Approve ("Approved @testuser — they can log
  in now."); Usage boxes (This PC + All PCs, table sahit); Notify validation; update check +
  update-available box + Download button + download click ("Downloaded — new version is opening
  now."); login gate session se hide hota hai (mainView block, secHome 1200px).
- **CONCRETE WEAKNESSES (fix plan §17):** (W1) silent-save — `saveAdminProfile` line 9418 aur
  `saveRules` line 9596 `catch(e){}` me fail dabate hain, phir bhi "Profile saved." / "Photo
  updated." toast aata hai; key saves (Groq 3762/3798/3827/3858/3887, HeyGen 2939, Gemini 2977,
  Pexels/Pixabay 3141, Resend 3181) `.catch(function(){})` ke saath fire-and-forget — store write
  fail ho to bhi status "key is saved too — it stays after refresh" kehta hai. (W2) **No CSP** —
  har load par Electron security warning (unsafe-eval / no CSP). (W3) Admin photo upload me
  `rd.onerror` handler NAHI hai (lines 9453–9470) — FileReader fail ho to kuch nahi dikhta; Team
  me handler HAI (~line 9378). (W4) Photo size limit hard reject (~750 KB) — bada photo ho to
  sirf toast, na resize, na compress, na crop ka rasta. (W5) Status-span feedback inconsistent —
  approvals refresh ke baad status blank rehta hai; toast stale ho jata hai (purana message
  pada rehta hai). (W6) 59× `.catch(function(){})` + 238× `catch(e){}` Admin me (Team: 50 + 206)
  — zyadatar benign guards hain, lekin save paths par ye silent-fail class hai.
- **"Strong" ka matlab (§17):** har save path fail hone par status span me error + success toast
  NAHI; har IPC save `res.ok` check kare; save path par empty catch NAHI; CSP set; Admin
  FileReader onerror; har mutating action ke baad status-span feedback. **Fix plan: §17.
  NOT applied yet (HOLD — diagnosis only).**

### P11 — ADDITION 2: Profile photo lagate waqt CROP + SET ka option (user 2026-11-29 01:11 PST)
- User: "Admin app me jab apni profile lagaye to usko CROP aur SET karne ka option bhi dena" —
  Admin Settings > Profile section me photo lagate waqt CROP + SET mile.
- **Current flow (live probe se prove):** Admin (lines 9453–9470) — "Change Photo" button →
  hidden input → file pick → type check (png/jpeg/gif/webp) → FileReader dataURL → >1,000,000
  chars ho to "Photo is too large — pick a smaller image (under ~750 KB)" → warna DIRECT SET
  (`p.photo = d; saveAdminProfile(p); renderAdminProfile();` + toast "Photo updated."). **Koi
  preview nahi, koi crop nahi, koi Set/Cancel nahi.** Team (lines 9359–9383) — same pattern,
  save `api.teamProfileSaveAvatar({dataUrl})` IPC se, status "Photo saved on this PC."; Team me
  `rd.onerror` handler HAI. **Crop ka code dono builds me 0 matches** (`crop` grep: Admin 0,
  Team 0 — sirf 16:9-video ke unrelated comments). Live probe: 800×600 PNG → photo set (3,638
  chars, img visible, initials hidden, cropMentions 0, cropButtons []); over-limit image →
  "Photo is too large…" + photo UNCHANGED; text file → "Pick an image file (PNG, JPG, GIF or
  WebP)."
- **Fix plan: §18. NOT applied yet (HOLD — diagnosis only).** Crop UI modal me aayega (preview +
  drag/select area + Set + Cancel); photo Admin me localStorage `apex_admin_profile` me, Team me
  IPC `teamProfileSaveAvatar` se — dono builds me chahiye (Team Settings me bhi Profile section
  hai, LAST item, line 532).

## 2. ROOT CAUSE — TWO STACKED KILLS (both from the Settings panels reusing the app's `section.panel` class)

All file/line refs are Admin `index.html` (live source `~/workspace/your_files/apex-admin-build/`,
MD5 `085103ca731a32e42d71d45e3c28d8f4` == r40 freeze == shipped-exe asar — all three identical).

### Kill 1 — whole panel hidden (CSS): `body.page-mode section.panel{display:none !important}`
- **Line 344:** `body.page-mode section.panel{display:none !important}` (line 345 only un-hides
  `section.panel.page-active`).
- **Line 1996 (app startup):** `showPageForSection('secHome');` — body gets class `page-mode`
  the moment the app launches, before the user does anything.
- Settings panels are `<section class="panel" id="panel-profile|security|approvals|members|keys|notify">`
  (lines 809, 868, 941, 979, 1016, 1113) — caught by that rule. They use class `show`, NEVER
  `page-active` (`showPageForSection` line 1933-1938 grants `page-active` only to PAGE_GROUPS
  sections; settings panels get it REMOVED on every navigation).
- **Line 508 (scoped theme):** `#groqSettings .panel.show{display:block}` — NO `!important`.
  `!important` beats any non-important rule regardless of specificity, so the global rule wins.
- The `#mainView .panel` rule (line 340) does NOT apply: the modal `#groqSettings` (line 747)
  closes at line 1150; `#mainView` opens at line 1153 (modal is OUTSIDE #mainView).
- **JS is NOT broken:** `showAdminPanel` (line 9389) correctly toggles `.active` on nav buttons
  and `.show` on panels; nav click handlers wired (line 9400); `openGroqSettings` (line 3708)
  removes `hidden` and calls `showAdminPanel`. That is why the sidebar highlight moves while
  content stays blank — exactly the user's symptom.

### Kill 2 — panel CHILDREN hidden (CSS line 293 + JS accordion init line 2760)
- **Line 293:** `section.panel.collapsed>*:not(h2){display:none !important}` — hides every direct
  child of a collapsed panel. (Settings h2 is nested inside `.panel-head`, NOT a direct child,
  so even the title is hidden.)
- **Lines 2755-2770 (accordion init, runs at load):**
  `document.querySelectorAll('section.panel').forEach(...)` → `sec.classList.add('collapsed')`
  for EVERY `section.panel` in the document — including the 6 Settings panels (each has an h2,
  so the `if(!h) return` guard does not save them). It also appends a `▸` arrow span to each
  Settings h2 and wires h2-click to toggle collapse (unwanted behaviour inside Settings).
- **Critical:** fixing Kill 1 ALONE is NOT enough — the live probe proved it (§4).

### Other causes considered and ruled out (verify_cause_before_asserting)
- Panel HTML missing / empty: NO — all 6 sections exist with full content (DOM text 821–3,113
  chars per panel; API Keys 3,113 chars).
- JS error on load / showAdminPanel broken: NO — live probe: 0 page errors; nav clicks toggle
  classes correctly; modal opens (display flex, h 872).
- Modal container hidden: NO — `#groqSettings` opens fine; sidebar + winbar render (matches the
  user's screenshots pixel-for-pixel).
- Wrong container ID / panels written to a non-existent div: NO — panels are static HTML in the
  modal, ids `panel-*` match `showAdminPanel` and the nav `data-panel` attributes.
- Scoped CSS missing `.show` rule: NO — rule exists (line 508), it just lacks `!important`.
- Team app same bug: NO — Team's `#groqSettings` modal contains 0 `section.panel` (verified by
  parse); Team Settings uses the old single-column layout, unaffected by both kills.

### Why the R40 vm suite (24/0) and loop-2 re-verification missed it
- `admin-settings-preview/test.js` uses STUB DOM elements with NO CSS cascade and never runs the
  accordion init — it checks class toggling only, never computed `display`. The preview artifact
  works because its body never gets `page-mode` and it has no accordion init. No check anywhere
  rendered the real page with the real stylesheet. **Lesson for R41: the regression test must
  check REAL computed style (live Electron probe) + static CSS-precedence, not classes alone.**

## 3. API KEYS PANEL — CONTENTS VERDICT (P2): ALL 4 PRESENT, NOTHING TO ADD

Panel `#panel-keys` (Admin index.html lines 1016–1112). Verified in source AND live DOM
(probe `apiKeys` — all exist; `visible:false` ONLY because of the two kills in §2):

1. ✅ **Resend key row (ADMIN-ONLY):** `id="resendKeyInput"` + "Admin Only" badge + Save/Test/Clear
   + `id="btnGetResendKey"` button text "Get API Key — Open Resend" + 4-step list
   ("Press the button above — resend.com/api-keys will open / Press Create API Key, give it the
   name: APEX / Copy the key, paste it in the box above and press Save Key / Done") + hints
   ("Free signup → API Keys → Create API Key → paste the key here." + Worker-secret note).
   Handler (lines 3172–3176): opens `https://resend.com/api-keys` via `apexAPI.openExternal`,
   fallback `window.open(url,'_blank')`. (Live click-to-open proof comes after the §5 fix —
   external open cannot be proven from a DOM dump; the handler code path is verified.)
2. ✅ **GitHub connected status:** card "GitHub Token" + badge "Connected ✓" + masked display-only
   `id="ghKey"` value `github_pat_••••••••••••••••••` + status line: Token "APEX release" ·
   Repo APEX-AI-MEDIA · Permission: Contents read + write · Verified (older releases v1.0.9,
   v1.0.7 are visible) + 90-day expiry warning.
3. ✅ **Pexels API key row:** `id="pexelsKeyInput"` + Save / Test / Clear + "🔑 Get Pexels Key"
   button (card "📷 Stock Media Keys", Admin Only badge).
4. ✅ **Pixabay API key row:** `id="pixabayKeyInput"` + Save / Test / Clear + "🔑 Get Pixabay Key"
   button (same card).
- Also in the same panel (pre-existing, not part of P2): Groq Keys 1–5 + Gemini Key 1.
- Team build: Pexels/Pixabay rows present (R40 verified 21/21); Team has NO Resend row and NO
  GitHub card by design (Admin-only).

## 4. LIVE PROOF (Electron 33 headless, xvfb-run — real render, real CSS cascade)

Probe: `~/workspace/r41-diag/probe-main.js` (loads the REAL Admin index.html, opens Settings via
the real `openGroqSettings()`, clicks each nav button for real). Results:
`~/workspace/r41-diag/live-probe-result.json`. Screenshots: `panel-{profile,security,approvals,
members,keys,notify}-before.png` (all blank, matching the user's screenshots) +
`panel-keys-after.png`.

- body class at load: `page-mode` ✓ (startup `showPageForSection('secHome')`).
- Modal after open: `display:flex`, height 872 (sidebar/winbar render).
- BEFORE fix (all 6 panels): `display:none`, height 0, width 0, class `panel collapsed show`
  (note `collapsed` — Kill 2 already applied at load), DOM text present (profile 1,377 /
  security 2,460 / approvals 1,089 / members 1,043 / keys 3,113 / notify 821 chars) but
  NOTHING renders. 0 page errors (only a benign Electron CSP console warning).
- PROBE-ONLY OVERRIDE experiment (temporary `<style>` injected into the LIVE DOM only, source
  untouched): `#groqSettings .panel.show{display:block !important}` → all 6 panels became
  `display:block` BUT stayed **height 46, visible text 0** — Kill 2 still hides every child.
  **This proves BOTH kills must be fixed; a display-only fix would still ship blank panels.**
- API Keys live DOM (after override): resendRow exists, getApiKeyBtn exists
  ("Get API Key — Open Resend"), ghKey exists (masked), githubBadge true, pexelsRow exists,
  pixabayRow exists, resendSteps text present — all `visible:false` (children hidden by Kill 2).

### Shipped-exe asar check (fresh extraction, NOT a stale copy)
- Goal exe `APEX-AI-MEDIA-Admin-v1.0.11.exe` MD5 `0e5f8983f4f6ff45397b4690d6e4c399` ✓ (loop-2).
- Extracted `resources/app.asar` with `@electron/asar` `extractFile` (7za cannot read asar):
  `index.html` 2,536,515 B, MD5 `085103ca731a32e42d71d45e3c28d8f4` == live == r40 freeze.
- Asar contains the bug verbatim: line 344 `body.page-mode section.panel{display:none !important}`,
  line 508 `#groqSettings .panel.show{display:block}` (no `!important`), 6 panels, line 1996
  `showPageForSection('secHome');`. The shipped v1.0.11 exe IS the broken build — no doubt.

## 5. FIX PLAN — APPLY ONLY ON PARENT'S "AB BANAO" (NOT applied yet)

Two edits, Admin source ONLY (`~/workspace/your_files/apex-admin-build/index.html`), mirrored
identically into the r40 freeze + the new r41 freeze. Team untouched (no shared code here).

1. **Kill 1 — scoped CSS, line 508:** `#groqSettings .panel.show{display:block}` →
   `#groqSettings .panel.show{display:block !important}`
   Precedence check (both `!important`): scoped (1 ID + 2 classes = 1,2,0) beats global
   `body.page-mode section.panel` (0 IDs + 2 classes + 2 elements = 0,2,2) — ID wins. The
   `#mainView .panel` rule cannot apply (modal is outside #mainView). Stays inside the scoped
   theme block (A8 scoping check still passes — selector starts with `#groqSettings`).
2. **Kill 2 — accordion init selector, line 2760:** `document.querySelectorAll('section.panel')` →
   `document.querySelectorAll('#mainView section.panel')`
   All main-app sections live inside `#mainView` (opens line 1153; secHome is a `div.panel`,
   the rest are `section.panel` at lines 1196–1585+), so accordion behaviour is byte-identical
   for them. Settings panels (outside #mainView) never get `collapsed`, never get the stray `▸`
   arrow, never get the h2-click collapse toggle. Root-cause fix — do NOT instead strip the
   class in `showAdminPanel` (that would leave the arrow + toggle behind).
   - NO change needed at lines 1933 / 5841 (`page-active` toggling over all `.panel`): settings
     panels never carry `page-active` and display no longer depends on it after fix 1.
3. **Regression test (extend `~/workspace/apex-agents/admin-settings-preview/test.js`):**
   (a) static CSS-precedence check — scoped `.panel.show` rule MUST carry `!important`;
   (b) static check — accordion init selector MUST NOT match `#groqSettings` panels
   (assert the selector string contains `#mainView` or an equivalent exclusion);
   (c) live Electron probe (`r41-diag/probe-main.js`, re-run after the fix) MUST show all 6
   panels `display:block`, height > 200, visible text > 500 chars each, and the API Keys
   4 items `visible:true` + screenshots per panel. The probe is the test that would have
   caught this in R40 — it becomes a permanent R41 suite check.
4. **Then (only on go-ahead):** full sweep per G13 — harness `run-all.js --both`, G10
   (`g10-verify.py` — CapCut/timing code MUST NOT change; any G10 fail = NO-GO, report, do not
   self-fix CapCut code), asar verify, admin-settings suite, 8 per-agent checkers, live probe
   re-run on the NEW build, Team Settings re-check (no regression) → freeze → build Admin →
   Team SEQUENTIALLY (`ELECTRON_BUILDER_COMPRESSION_LEVEL=1`) → v1.0.12 → Drive upload PRIVATE
   → GitHub release v1.0.12 (PAT fixed) → update.json 1.0.12 push + live verify → checklist §6
   + MEMORY.md ROUND 41 line. Drive links ONLY on the user's fresh yes.

**✅ APPLIED 2026-11-29 01:15 PST (build go-ahead ke baad) — `~/workspace/r41-diag/r41-fix-p1p2.py`:**
Admin line 508 `!important` added; accordion selector → `#mainView section.panel`; Admin epilogue
lines 6875–6876 MOVED to after 6579 (P2); Team epilogue 6234–6235 MOVED to after 5938.
**Live-verified (Electron 33, xvfb-run):** probe-main.js — 6 panels display:block, heights 572–1433,
text 514–1724, API Keys 4 items visible, 0 page errors; probe-p2-timeline.js — lanes 4 children,
T1 47 clips + V1 39 + A1 1, sceneClips 39, capClips 47, 0 page errors. MD5s after fix:
Admin `f73de78594101e9511a88e0de4255a01`, Team `0a41981cd7ddf0a96057e07c45400cb8`
(before: `085103ca…` / `88ec839a…`). r40 freeze ko mirror NAHI kiya — freeze G10 baseline hai.

## 6. RELEASE RECORD (fill in after "ab banao" — EMPTY while on HOLD)

- Fix applied: ALL (P1, P2, P3, P4, P5, P5b, P6, P7, P8, P9, P10, P11 — see §§11–18).
- Verification numbers: **3-PASS RULE (user order 2026-11-29 02:32 PST — 5 consecutive clean passes ki jagah 3, "kr dijiye", time bachane ke liye).** Each pass = harness + G10 + asar-r41 + admin-settings suite + live probes + user's detail list; any fail = fix + count restarts from ZERO.
  - **PASS 1 (partial — live-probe sweep in flight, 3 subagents):** harness 426 PASS / 0 FAIL / 24 SKIP (GO); G10 GO (all regions == freeze/authorized); asar-r41 203 PASS / 0 FAIL (new script `verify-asar-r41.js` — R40 durable + R41 P1–P11 checks, live build dirs); admin-settings suite 24 PASS / 0 FAIL; P6 live probe 10/10 PASS, 0 page errors. Code at Pass 1: Admin index.html MD5 `7055b8df27e6419beee726de677ca1e2`, Team `3010e0746163f3953edae86861c9ac01`.
  - Pass 1 fixes found DURING the pass (G9 auto-fix): (a) OV40-M1 harness fail — one `R40-OV4` comment lost by the P5 edit → restored comment-only (`r41-fix-ov40m1.py`, R40-OV 20→21, harness back to 426/0/24); (b) asar-r41 script bugs of its own — asset paths used raw `b` instead of the DIR mapping, P1 checks wrongly applied to Team (Admin-only by design, G12), V1/V2 version checks are post-build-only — all fixed in the script, asar now 203/0. Per the 5-pass rule the count restarts at each fix; Pass 1 is NOT yet clean-counted until the live-probe sweep lands.
  - **Re-run probe results (subagent 7/7, 2026-11-29 ~02:40 PST, on the Pass-1 code):** P1 PASS (6 panels, 46-button sweep, 0 errors); P2 PASS (lanes 4, T1 47, V1 39, A1 1 — observation: rebuild renders 47→45 T1 clips, visible-range only, data intact, not a regression); P3 PASS (drop path re-verified by targeted recheck — old `p3_drag` probe expectation stale); P5 PASS; P5b 10/10 PASS; P8 bug fixed (0 switches) BUT 6 console TypeErrors from `refreshPanel(null)` → fixed same session (P8b guard, `r41-fix-rpnull.py`, re-run 0 TypeErrors); P89b/c/d PASS. Stale probe expectations noted (p3456 DOM button counts vs P6 collapsed rows; `dropListenerWouldFire:false` comment).
  - **P4 panel-scroll — DECIDED (user 2026-11-29 02:22 PST, widget: "Theek hai, aise hi rakho"):** criterion RELAXED to the delivered state — rows 49px ≤60px PASS, lists capped 220px PASS, panel scroll 2.27× collapsed (1510px / 664px visible, probe window 1400×900) and ~1.7× at 1080p maximized — all real content, no dead space, no uncapped list. No further compaction (Voice Isolation / library descriptions stay visible). This is now the permanent regression standard for P4: rows ≤60px, lists capped 220px, scroll ratio recorded (not a fail).
  - **P10 + P11 probes (subagent 6/7, 2026-11-29 ~02:50 PST):** P10 PASS (static + live Admin, 0 page errors — CSP call `createWindow()` me 2nd statement hai, functionally correct; probe CSP warning expected); P11 PASS except 1 REAL minor bug — crop preview geometry (S=320 fallback vs real stage 386) → fixed same session as P11b (`r41-fix-p11b.py`, display:flex before measure), re-verified live both builds (box 80.0%, centered, coversStage true, resize +40 exact, zoom double exact, Set dims exact, 0 page errors). Current MD5s: Admin `8fedfc4ff68bca9c3551936a267e9dfa`, Team `07de2800b56937c4d46cd7d3f61ab164`.
  - **P7 + P9 probes (subagent 5/7, 2026-11-29 ~02:55 PST): ALL PASS, Admin + Team, 0 page errors.** P7: Home order/cards, full combined flow (1 transcribe, 2 windows/prompts, `_srcKey` correct), side-by-side + Copy Transcript, style change 0 new transcribes (oil→machiavelli, 429-wait, rebuild button, two-way sync), new audio re-transcribes (guard not over-firing). P9: REAL render path — 3 jobs stacked circles, one-by-one rendering with per-job pct + elapsed + ETA, all `100% ✓`, click→Exports panel, drag moves stack as one unit, auto-hide after 7s, header button reopens. Probes ran on pre-P11b MD5s (`afe636e6…`/`a1e9f516…`); P11b touched only `apexCropOpen`, so P7/P9 results stand for current files. **Live-probe sweep COMPLETE — every fixed part verified live.**
  - **Static suite re-run on FINAL code (Admin `8fedfc4f…`, Team `07de2800…`, after P8b+P11b), 2026-11-29 ~03:00 PST:** harness **426 PASS / 0 FAIL / 24 SKIP — GO**; G10 **GO**; asar-r41 **203 PASS / 0 FAIL**; admin-settings suite **24 PASS / 0 FAIL**. **Pass 1 abhi bhi clean-counted NAHI hai:** (a) P4-scroll parent decision pending; (b) 3-pass count restarts from ZERO after the P8b/P11b fixes found during the sweep — the formal 3 consecutive clean passes (each = harness + G10 + asar-r41 + admin-settings + full live-probe sweep) start once P4 is decided, then build v1.0.12.
  - **PASS 1 (3-pass rule, 2026-11-29 ~03:05 PST, 17 workers — static + 9 live probes + 8 checkers, code Admin `8fedfc4f…` / Team `07de2800…`): NOT CLEAN — 0 live-code defects, 4 checkers flagged STALE checklist/test/baseline items only:**
    - Static: harness 426/0/24 GO, G10 GO, asar-r41 203/0, admin-settings 24/0. Live probes ALL PASS: P1 (6 panels), P2 (T1 47/V1 39/A1 1), P3/P4/P5/P6 (rows 49px, lists 220px, scroll 2.27× recorded per P4 decision, overlay drag, layers reorder), P5b 10/10, P7 (0 transcribes on style change, both builds), P8 (0 switches, 0 TypeErrors, both builds), P9 (3 stacked circles, real render, both builds — Team elapsed all 00:05 = whole-second rounding, not a fail), P10/P11 (0 errors).
    - Checkers GO: Studio Pro 21/21, Video 31/31 + 8/8 R41, Audio 22/22, Team 785/1 (1 stale assertion).
    - Checkers NO-GO (stale text only): Update (M2 Admin 4h = by-design manual-only per M7 + R40 PASS; M3/M5 vs GAP 3 changelog-popup-first user decision; M6 = pre-build version state); Image-to-Video (M8 -2 gap — user-deferred, R40 loop-2 precedent = report-only, NOT a fail); Upload (M12 R4 literal-string vs `apexLsSetVerified()` wrapper; M13 theme hexes vs R40-SET redesign values); Image Prompt (9 fails: "19 Styles" 3rd location = P7-DELETED Home card; taoist freeze diff = R40-added prefix; A34–A36 + H1 crash = old R39 "A2P never writes S.*" rule replaced by P7 feed).
    - Resolution: align the stale checklist/test/harness text with the recorded user decisions + R40 fixes (NO behavior code changes) → count restarts from ZERO → 3 consecutive clean passes required after the alignment fixes.
    - **Alignment fixes APPLIED (2026-11-29 ~03:15 PST, 5 fix workers, all GO):** Update checklist M2/M3/M5/M6 wording (GAP 3 popup-first + Admin manual-only + versioned filenames; re-run 0 FAILs); Upload M12 R4 (stock-search/test.js accepts `apexLsSetVerified()` wrapper, 155/0) + M13 theme hexes → R40-SET values (13/13); Team team-poll C8 assertion + C9 vm `window` stub (20/0); Image Prompt style18/style19 baselines (r40, taoist prefix guard), combined-flow A34–A36 → P7 feed + `a2pSrcKey` stub (142/0), M9 → v2.3, + 2 comment-only source lines per build (Step 3 "19 STYLES", A2P P7 wording — diff-verified comment-only, node --check OK); Studio/Audio editor-core A5 (8 actions), editor-layout AL2/TL2 (laneOrder), studio-pro-caption/editor-overlay extraction lists, combined-flow H6, TRANS_FX 21→22, Audio M5 Gemini 1 row (524/0 across 5 suites). **New code MD5s (comment-only change): Admin index.html `9d7797ea397717e586107c1b4a273fbe`, Team `86097b26fbf3f3f0c87b74fede7ff457`; main.js unchanged (Admin `3a8eb7c7…`, Team `7f136f18…`). M8 -2 gap stays report-only per R40 loop-2 precedent + user deferral (NOT a fail). Count = 0; 3 consecutive clean passes now run on the new MD5s.**
    - **PASS 1 (NEW COUNT, suffix -n1) — ✅ CLEAN (1 of 3), 2026-11-29 ~03:17 PST, 17 workers + 2 respawns (static + 9 live probes + 8 checkers), code Admin `9d7797ea…` / Team `86097b26…`:**
      - Static: harness **426/0/24 GO**; G10 **GO** (6/6 regions authorized, both builds); asar-r41 **203/0**; admin-settings **24/0**.
      - Live probes ALL PASS (0 page errors): P1 (6 panels), P2 (T1 47/V1 39/A1 1), P3/P4/P5/P6 (rows 49px, lists 220px, scroll 2.27× recorded per P4 decision, overlay drag, layers reorder), P5b 10/10, P7 (0 transcribes on style change, both builds), P8 (0 switches, 0 TypeErrors, both builds), P9 (3 stacked circles, real render, both builds), P10/P11 (crop modal 386×386, box 80% centered, Set 271×271 JPEG, oversize → 512×512).
      - Checkers ALL GO, 0 FAIL: Studio Pro 17/17 items, 565/565 suites; Video 31/31 + 8/8 R41, harness re-run 426/0/24, caption 14/14, transition-apply-all 177/177, caption-preset 275/275, editor-grids 211/211, capcut-base-audio 43/43; Audio 22/22 (music-sfx 194/194, Groq-429 122/122, transcribe-guard 52/52, caption 14/14 0-diff); Image Prompt 11 items, style18 40/40, style19 48/48, sentence-match 6/6, combined-flow 142/142, timecode-merge 123/123 both builds; Upload 13/13, stock-search 155/0; Update 13/0; Image-to-Video 11/0 (M8 -2 report-only — correction from Pass 2: the n1 report's "`0-05.mp4`→scene 2" line was a reporting error; fresh run proves `0-05.mp4`→scene 1, the window containing 5s, exactly per the documented fallback order — not a code defect); Team 795/0 across 13 suites (team-poll 20/0 — old fail resolved; earlier Team report's "845" total was a mis-add, corrected to 795 by the respawn; both agree 0 product FAILs).
      - Spawn notes: first Video checker errored at spawn (runtime "restart drain in progress", NOT a result) → respawned, GO; first Team checker errored the same way → respawned, GO (duplicate of the already-GO Team check).
      - Non-fails recorded: render-speed suite 105/3 — all three dissected as harness/VM environment (bench5 `VideoEncoder.isConfigSupported` never settles on this GPU-less VM; instrumented copy proved product behaviour `R5-gate-bailed, probeFps 17.4, frames 90` exactly as M19 requires; R36 patch-in-memory fails because the patch anchor is pre-patch while live `main.js:5` already has `powerSaveBlocker` — patch already applied; test-harness fix, not product). Team test-owner follow-ups: `window` stub for team-instant/team-members, crop-first update for team-profile, live-dir defaults for team-login/team-profile (test files default to r40 freeze dirs). App encoder probe (`index.html:9314`) has no timeout — future hardening note only.
      - **Count = 1 of 3 consecutive clean passes. Pass 2 (-n2) started immediately on the same MD5s.**
    - **PASS 2 (suffix -n2) — ✅ CLEAN (2 of 3), 2026-11-29 ~03:37 PST, 17 workers, same MD5s Admin `9d7797ea…` / Team `86097b26…`:**
      - Static: harness **426/0/24 GO**; G10 **GO** (all 6 CapCut regions hash-identical to freeze, both builds); asar-r41 **203/0**; admin-settings **24/0**.
      - Live probes ALL PASS (0 page errors): P1 (6 panels, n2 output byte-identical to n1 both builds; 2 screenshots 0-byte from a `capturePage` race — secondary evidence only), P2 (T1 47/V1 39/A1 1 both builds, reopen + cache + openProject restore clean), P3/P4/P5/P6 (one-click place; rows 49px; lists 220px; scroll 2.27× recorded; S8 first-frame thumbnail now verified PASS with real JPEG; P3 drag-to-lane still unverified by the probe-target artifact — Audio checker proves the path live, same as Pass 1), P5b 10/10 (probe loads Admin build only; Team covered by Team checker markers, same as Pass 1), P7 (30/30 booleans, 0 transcribes on style change, both builds), P8 (0 switches, 0 TypeErrors, both builds), P9 (3 stacked circles, real render, sequential done t=4/9/14 Admin, t=4/9/13 Team; Admin elapsed all 00:05 = whole-second rounding), P10/P11 (crop modal identical both builds; first P11 attempt died on VM resource contention, clean re-run identical to Pass 1).
      - Checkers ALL GO, 0 FAIL: Studio Pro 17/17, 567/0 suites, harness re-run 426/0/24, G10 GO; Video 31/31 + 8/8 R41, harness 426/0/24 (VIDEO 138/0, CapCut draft 22/22 per build), transition-apply-all 177/177, caption-preset 275/275, editor-grids 211/211, capcut-base-audio 43/43, M1/M2/M21 vm 20/20; Audio 22/22 (music-sfx 194/194, Groq-429 122/122, transcribe-guard 52/52, caption 14/14 0-diff, combined-flow 142/142); Image Prompt 11 items, style18 40/40, style19 48/48, sentence-match 6/6, combined-flow 142/142, timecode-merge 123/123 both builds; Upload 13/13, 405 checks, stock-search 155/0, thumbnail-downloader 132/0, placeImageFile vm 26/0, UPHIST vm 35/0; Update 8 PASS, 0 FAIL (M8 + Manual test need a Windows PC; mock-server test 14/0 — Team bg-download hits Team URL 1×, Admin URL 0×); Image-to-Video 11/0 (M8 -2 report-only; corrected the n1 "`0-05.mp4`→scene 2" reporting error — fresh run proves scene 1, per the documented fallback order); Team 795/0 across 13 suites (team-poll 20/0).
      - Non-fails recorded: render-speed 104/108 — all 4 fails dissected as harness/VM environment (live fps 28.7 vs 30 = VM variance, gate did not bail, probeFps 33.6; slow-path silence = unraced `isConfigSupported` probe hanging in this VM — raced copy proved gate bailed at f=90, probeFps 18.2; R36 patch-script anchor is pre-R36 while live `main.js:5` already has `powerSaveBlocker` — patch already applied; all R36 items verified directly in both builds). Update checker observation: bg-download handler resolves on HTTP `end` before the write stream flushes (0 bytes immediately, exact bytes within 500 ms) — covered by the M7 zero-size guard; suggest awaiting stream `finish` in a future round. Team test-owner follow-ups unchanged (team-profile E11/E12 still expect pre-P11 direct-save flow; team-instant/team-members need the `window` stub; team-login/team-profile default to r40 freeze dirs).
      - **Count = 2 of 3 consecutive clean passes. Pass 3 (-n3) started immediately on the same MD5s.**
    - **PASS 3 (suffix -n3) — ✅ CLEAN (3 of 3), 2026-11-29 ~03:50 PST, 17 workers, same MD5s Admin `9d7797ea…` / Team `86097b26…`:**
      - Static: harness **426/0/24 GO**; G10 **GO** (all CapCut regions match freeze hashes incl. authorized buildWindows v2 + createCapCutDraft R38-fix); asar-r41 **203/0**; admin-settings **24/0**.
      - Live probes ALL PASS (0 page errors): P1 (6 panels, every measured section identical to n2 — third consecutive identical numbers; `probe-main.js` hung 3/3 this session, instrumented copy `probe-p1-n3.js` with identical logic + per-step timeouts completed cleanly with identical values — probe-environment flake, not the build), P2 (T1 47/V1 39/A1 1 both builds; first attempts hung to the 120s watchdog, retries clean), P3/P4/P5/P6 (all four JSONs byte-identical to n2 — zero drift), P5b 10/10 (first retest hung on CPU contention, clean re-run ~8s all green), P7 (0 transcribes on style change, both builds), P8 (0 switches, 0 TypeErrors, both builds; first Admin attempt hung ~7 min on concurrent-load contention, retry ~9s), P9 (3 stacked circles, real render, sequential completion both builds), P10/P11 (all five JSONs byte-identical to n2).
      - Checkers ALL GO, 0 FAIL: Studio Pro 17/17, 565/0 suites, harness re-run 426/0/24, G10 GO (brand-video first run 101/3 ffmpeg-render fails under concurrent load, two immediate re-runs 104/0 — environment flake); Video 31/31 + 8/8 R41, harness 426/0/24 (VIDEO 138/0, CapCut draft 22/22 per build), transition-apply-all 177/177, caption-preset 275/275, editor-grids 211/211, capcut-base-audio 43/43, M1/M2/M21 vm 22/22 (brand-video first two runs 98/104 under parallel load, isolated replay + instrumented full copy 104/104 — environment flake); Audio 22/22 (music-sfx 194/194, Groq-429 122/122, transcribe-guard 52/52, caption 14/14 0-diff, combined-flow 142/142); Image Prompt 11 items, style18 40/40, style19 48/48, sentence-match 6/6, combined-flow 142/142, timecode-merge 123/123 both builds, markers 98/98, vm 16/16; Upload 13/13, stock-search 155/0, thumbnail-downloader 132/0, placeImageFile vm 40/40; Update 8 PASS, 0 FAIL (mock-server test vs v1.0.12 update.json 14/0 — Team URL hit 1×, Admin URL 0×); Image-to-Video 11/0 (M8 -2 report-only; `0-05.mp4`→scene 1 confirmed again), markers 92/0, functional 22/22, BG-remove 108/0; Team 795/0 across 13 suites (team-poll 20/0).
      - Non-fails recorded: render-speed 105/108 — all dissected as harness/VM environment (slow-path bench5 prints nothing: 1080p loop can't reach f=90 in 120s on SwiftShader, probe has no timeout — raced probe proved `R5-gate-bailed` at f=90, probeFps 18.5; healthy path 70.1 fps this run vs 28.7 in n2 = VM variance; R36 patch ×2 = stale suite anchor, live `main.js:5` already patched). App's own `isConfigSupported` probe (`index.html:9314`) has no timeout — future hardening candidate, not a fail. Team test-owner follow-ups unchanged.
      - **Count = 3 of 3 consecutive clean passes. ✅ BUILD PHASE STARTS: freeze → build v1.0.12 → Drive PRIVATE → GitHub release v1.0.12 → update.json 1.0.12 live.**
    - **BUILD v1.0.12 — ✅ COMPLETE, 2026-11-29 ~04:00 PST (final coordinator):**
      - Freeze `~/workspace/apex-freeze-20261126-r41/` (admin 8,792 / team 8,790 files, file lists identical to live; index.html MD5s unchanged after version bump — Admin `9d7797ea397717e586107c1b4a273fbe`, Team `86097b26fbf3f3f0c87b74fede7ff457`).
      - Version bump: package.json 1.0.11 → **1.0.12** both builds; bundled `update.json` refreshed to **1.0.12** (9 changes, correct asset URLs — R41 build step per Update checker; was stale 1.0.7 in v1.0.11).
      - **Build incident (fixed, no code change):** first 3 Admin build attempts failed at makensis (`ERR_ELECTRON_BUILDER_CANNOT_EXECUTE`, exit null) — root cause was /tmp (512 MB tmpfs) at 84% full (only 84 MB free; stale 263 MB `/tmp/electron-linux` probe extraction + old test dirs). Fixed by deleting stale /tmp dirs (→ 420 MB free) + building with `TMPDIR=~/workspace/.tmp-build` on the big disk. Admin + Team then both exit 0, sequential, `ELECTRON_BUILDER_COMPRESSION_LEVEL=1`. **Lesson for future rounds: clear /tmp and set TMPDIR to workspace disk before every build.**
      - Built exes (dist): Admin **134,372,708 B, MD5 `15346ff9725fe83f513ca6299d709d48`**; Team **134,256,707 B, MD5 `764709937f367db740829edc3488ff4e`**. Unsigned (no signing info — as r36–r40).
      - Post-build verification: exe-embedded app.asar == win-unpacked app.asar (Admin `82cefe15…`, Team `f19427d2…`); extracted index.html MD5s == live (`9d7797ea…` / `86097b26…`); bundled update.json 1.0.12 + package.json 1.0.12 inside both asars; asar-r41 on extracted asars **207/0** (203 pre-build + 4 post-build V1/V2 — verifier expectations updated 1.0.11→1.0.12 / 1.0.7→1.0.12, test-alignment fix); harness re-run **426/0/24 GO**; G10 **GO** (re-run twice, all regions == freeze); admin-settings **24/0**. (One transient Node stack trace on the first post-build G10 invocation under memory pressure; immediate re-run GO twice — environment, not product.)
      - Copies: freeze root `APEX-AI-MEDIA-Admin.exe` / `APEX-AI-MEDIA-Team.exe` + goal `APEX-AI-MEDIA-{Admin,Team}-v1.0.12.exe` — MD5s identical in all 3 locations per build. Workdir `~/workspace/r41-build/` (asar/{admin,team}, exe/{admin,team}, logs in /tmp/r41-build-*.log).
- **DRIVE (PRIVATE, sharing NOT set — links only on user's fresh yes):** Admin **`1-IWV_1n9G4PR1pLyJdRQPvaJ5MtiMkK5`** (`APEX-AI-MEDIA-Admin-v1.0.12.exe`); Team **`1iNAH-6BDd77XwJ49-rmwrJPtrwWagQca`** (`APEX-AI-MEDIA-Team-v1.0.12.exe`). Permissions verified after upload: owner entry only on both — PRIVATE.
- **GITHUB RELEASE v1.0.12 — ✅ LIVE:** release **id 462316677**, https://github.com/ibrahimkhan007886-hub/APEX-AI-MEDIA/releases/tag/v1.0.12 (created 201). Both assets uploaded 201, sizes match built exes exactly (Admin 134,372,708; Team 134,256,707): https://github.com/ibrahimkhan007886-hub/APEX-AI-MEDIA/releases/download/v1.0.12/APEX-AI-MEDIA-Admin-v1.0.12.exe and .../APEX-AI-MEDIA-Team-v1.0.12.exe.
- **update.json 1.0.12 — ✅ LIVE:** `~/workspace/your_files/apex-update.json` = 1.0.12 (9 changes); pushed to repo root as `update.json` (staging `/tmp/apex-update-push/update.json`, commit **`d22c96a44e652b8749400ffabcceb53fcb45e56a`**); sync record appended (5 entries). Live verified: raw update.json = 1.0.12, both asset URLs return **302**.
- Drive links shared: NO (link rule — only on user's yes).

## 7. EVIDENCE FILES

- `~/workspace/r41-diag/probe-main.js` — live Electron probe (reusable as the R41 regression check).
- `~/workspace/r41-diag/live-probe-result.json` — full probe numbers (before + override experiment + apiKeys).
- `~/workspace/r41-diag/panel-*-before.png` (×6) — blank-panel screenshots, matching the user's PC.
- `~/workspace/r41-diag/panel-keys-after.png` — keys panel after probe-only override (still blank: Kill 2).
- `~/workspace/r41-diag/exe-admin/` — fresh extraction of the shipped v1.0.11 Admin exe;
  `exe-admin/asar/index.html` (2,536,515 B, MD5 `085103ca…`) — bug confirmed inside the shipped exe.
- P2 evidence (probe-p2-timeline.js, live-probe-p2-result.json, p2-typeof-ladder.json) is listed
  in §8. P3–P7 evidence (probes, results, screenshots) is listed in §14.

## 8. PROBLEM #2 (P2b) — ROOT CAUSE: MISSING `}` SWALLOWS ALL 20 R40-LAY FUNCTIONS

### The defect (Admin `index.html`, live MD5 `085103ca…` == r40 freeze == shipped-exe asar)
- **`"use strict";` is line 1902** — block 1 is strict mode: a function declared inside another
  function is scoped to that function, invisible globally.
- **`async function spGenerateCaptionsFromAudio(){` opens line 6560.** Its `try{...}catch(e){...}`
  closes at **line 6579** (`}` closes the catch). The function itself is NEVER closed there —
  the closing `}` + the epilogue `if(btn) btn.disabled=false;` sit at **lines 6875–6876**,
  ~280 lines late. Everything between (lines 6597–6873) is INSIDE `spGenerateCaptionsFromAudio`.
- **Swallowed (all `typeof === "undefined"` at global scope — probe `p2-typeof-ladder.json`):**
  `var LAYCLIP` (6597) + 20 functions: `layGuardRender` (6598), `layCapChunk` (6599),
  `laySel` (6600), `layIsSel` (6601), `layRenderBar` (6602), `layRemoveScene` (6651),
  `layRemoveCap` (6663), `layUnplaceAudio` (6672), `layCut` (6683), `layPasteScene` (6702),
  `layPaste` (6723), `layRemove` (6741), `layMoveScene` (6749), `layMoveCap` (6765),
  `layMoveAudio` (6784), `layMove` (6795), `layResizeScene` (6803), `layResizeSel` (6820),
  `layWireBar` (6821), `layWireLanes` (6835). Neighbours are fine:
  `spGenerateCaptionsFromAudio` / `spTranscribeAudioFile` / `spApplyGeneratedCaptions` /
  `spMaybeAutoOpen` / `buildMultiTrack` / `buildTimeline` / `openEditor` / `showScene` /
  `drawWaveform` / `mtCacheKey` are all `"function"`. Direct call `layIsSel('a1',0)` throws
  `ReferenceError: layIsSel is not defined`.
- **Brace-scan proof (`/tmp/r41-brace-scan.py`, `/tmp/r41-find-close.py`):** depth at lines
  6590/6596/6600/6601 is **1** with sole opener (6560, col 44) = `spGenerateCaptionsFromAudio`;
  depth returns to 0 only at line 6876. `node --check` PASSES on all 5 script blocks — the
  braces balance (the function just closes 280 lines late), so syntax checks cannot catch this.
  Identifiers are plain ASCII (od-verified) — no homoglyph trick. No `laySel=`/`layIsSel=`
  overwrite exists.
- **Team build: IDENTICAL defect** — `spGenerateCaptionsFromAudio` line 5919, `laySel` 5959,
  `layIsSel` 5960, same catch-close + LAY block pattern; Team MD5 `88ec839a…` == Team freeze.
  Freeze admin 6560/6601, freeze team 5919/5960, shipped-exe asar 6560/6601. **Both builds
  affected — fix both.**

### How it produces the user's exact symptom
- `buildMultiTrack()` (line 5871): cache check → `S._mtKey=_key` → **ruler built** (26 ticks,
  0:00–4:10) → `v1clips` map (no `layIsSel` — survives) → **`a1clips` line 5985 calls
  `layIsSel('a1',0)` because `S.audioURL` is set → `ReferenceError` → `buildMultiTrack`
  aborts BEFORE `L.innerHTML = rows...` → `#mtLanes` stays empty (no rows, no "No layers yet"
  note) → `openEditor` aborts before `showScene(0)` → preview empty, tpScene "–".
  The A1 voiceover lane + waveform never build (same abort) — that is the missing audio.
  The clip toolbar `#layClipBar` stays empty (its `layRenderBar()` call sits AFTER the throw,
  inside try/catch at line 6036) — the empty thin rect in the user's screenshot.
- **Cache poisoning (R40-EC13):** `S._mtKey` is set BEFORE the throw, so every LATER
  `buildMultiTrack()` call early-returns (key match) instead of throwing — the timeline can
  NEVER rebuild in that session. `bisect.buildTimeline` reporting "ok" is this no-op, NOT a
  successful build. The later cache-hit return lets `openEditor` reach `showScene(0)` — that
  is why the user's screenshot shows Scene 1 + "Scene 1/39" while lanes stay empty (probe
  `afterReopen` reproduces it exactly: previewImg = scene-1 SVG data URI, tpScene "1 / 39",
  lanesHtmlLen 0, sceneClips 0).
- **Other causes ruled out:** `section.panel` kills (P1) do NOT touch the timeline — `#mtLanes`
  / `#multiTrack` / `#editorView` are divs, 0 `section.panel` among them; `.mt-row`/`.mt-lane`/
  `.mt-clip` CSS has no hiding rule; eye toggles only change button state, never remove rows;
  `sceneList()`=39, `totalDur()`=256.8, `buildCapChunks()`=47 chunks, `getCapPreset` /
  `capCaseCss` / `capCaseOf` / `extraMediaList` / `updateT1CapColors` / `clipTitleSuffix(0)` /
  `drawWaveform` all return ok in the bisect — ONLY `laySel`/`layIsSel`/`buildMultiTrack` fail.
  `openProject` does NOT restore windows/audio (by design — state is in-memory only, line 1903),
  but the user's Details showed 39 scenes, so working state WAS present; not the cause here.
- **Blast radius beyond the timeline:** lane Cut/Paste/Remove/Move/Lengthen, lane-click select,
  edge-drag resize, clip toolbar — ALL dead (they live in the swallowed region; their only
  callers are inside try/catch at 6036/6098–6099, so they fail SILENTLY). `spGenerateCaptionsFromAudio`
  itself still works (its own code runs; only the nested declarations are hidden).
- **Why R40 missed it:** `layIsSel` is called ONLY when `S.audioURL` is set (5985), or placed
  audio exists (5988), or visible caption clips exist (6013). Empty/partial fixtures never call
  it — the R40 editor suites (editor-core 112, editor-grids 211, editor-layout 123,
  editor-overlay 108) passed on states without audio+captions. No suite ever ran `openEditor`
  with real audio + captions in live Electron.

### LIVE PROOF (Electron 33 headless, xvfb-run — real render)
- Probe: `~/workspace/r41-diag/probe-p2-timeline.js` (39 windows / 39 done SVG images /
  real 10 s WAV as `S.audioURL`, `audioDur` 257). Results:
  `~/workspace/r41-diag/live-probe-p2-result.json`. Screenshots:
  `p2-editor-after-open.png`, `p2-editor-final.png`.
- `openEditor()` threw: `ReferenceError: layIsSel is not defined at buildMultiTrack
  (index.html:5985:18) at buildTimeline (5879:3) at openEditor (5759:3)`.
- afterOpen: editorVisible true, rulerTicks 26 (last "4:10"), tpDur "4:17", tpScene "–",
  previewImg "", lanesHtmlLen 0, lanesChildren 0, lanesH 0, rows [], sceneClips 0,
  capClips 0, a1canvas false, a1clip false, noLayersNote false. 0 page errors (only the
  benign Electron CSP console warning).
- cacheTest: empty-state build → lanesH 43 + "No layers yet" note TRUE (note path works);
  full-state rebuild → SAME ReferenceError at 5985 (deterministic, not flaky).
- openProjectPath: after `openProject`, windows 39, audioURL true, sceneClips 0 (same bug).
- Typeof ladder: `~/workspace/r41-diag/p2-typeof-ladder.json` (21 identifiers undefined,
  neighbours defined, direct call throws).

### FIX PLAN — APPLY ONLY ON PARENT'S "AB BANAO" (NOT applied yet)
1. **Relocate (do NOT just add) the function's close — net brace change ZERO.** Cut lines
   6875–6876 (`if(btn) btn.disabled=false;` + `}`) and paste them directly after line 6579
   (the catch block's closing `}`). Result: `spGenerateCaptionsFromAudio` closes at ~6581
   with its epilogue inside; the LAY block (6597+) becomes top-level; the `}` at 6876 is
   gone (it moved up). Apply IDENTICALLY to Admin (6560/6579/6875–6876) and Team
   (5919/catch-close/~6234–6235 — verify Team's exact epilogue lines before editing).
   Do NOT instead add a `}` without removing 6876 (that would leave an extra `}` → syntax
   error), and do NOT move only the `}` without the `if(btn)` line (top-level `btn` would
   throw ReferenceError at script evaluation and kill the WHOLE script block).
2. **Also reset the poisoned cache key on the fix path:** after the fix, `S._mtKey` from a
   poisoned session is stale — the fix itself must be verified in a FRESH page load (the
   probe does this), and consider clearing `S._mtKey` in `resetWorkingState()` so a future
   stale key can never skip a rebuild (one line, both builds; verify no suite depends on
   the key surviving a reset).
3. **Regression test (new, permanent — this is the test R40 lacked):**
   (a) live Electron probe (`r41-diag/probe-p2-timeline.js`, re-run after the fix) MUST show,
   with 39 windows + 39 done images + `S.audioURL` set + captions: `openEditor()` throws
   NOTHING, lanes rows ≥ 3 (T1+V1+A1), `sceneClips` = 39, `a1canvas` true, ruler 26 ticks,
   previewImg non-empty, tpScene "1 / 39";
   (b) static check: `typeof laySel/layIsSel/layRenderBar/layWireBar/layWireLanes ===
   "function"` at global scope in BOTH builds (add to the admin-settings/timeline suite);
   (c) static scope check: no `function` declaration nested inside another function in the
   R40-LAY region (brace-depth scan — every LAY function must sit at depth 0).
   The probe becomes a permanent R41 suite check; the R40 editor suites must ALSO gain an
   audio+captions fixture (their empty-state fixtures are what let this ship).
4. **Then (only on go-ahead):** same G13 full sweep as §5 step 4 (harness, G10 — CapCut/timing
   code untouched, asar, suites, 8 checkers, live probe re-run on the NEW build, Team
   re-check) → freeze → build Admin → Team SEQUENTIALLY → v1.0.12 → Drive PRIVATE → GitHub
   release → update.json 1.0.12 + live verify. Drive links ONLY on the user's fresh yes.
   NOTE: P1 (§5) + P2 (§8) fixes ship TOGETHER in v1.0.12 — one rebuild, one release.

## 9. PROBLEM #3 — MUSIC / SFX DON'T REACH THE LAYER (root cause = P2, second symptom)

### The defect
- **"+ My Audio" WORKS.** `r40AddLibToMyAudio(kind,idx)` (line 8239) pushes
  `{name,url,dur,kind,start:0,placed:false,off:0,vol:1}` to `S.myAudio` and refreshes the panel.
  The delegated `[data-lib-add]` handler (line 8179, on `sp`, survives `refreshPanel`) is wired.
  Live probe: click `[data-lib-add="music|0"]` → `myAudioLen 1`, list rows 1, first name
  "Calm Background Music (built-in track)", `placed:false`. The user's screenshot shows the clip
  IN My Audio ("Calm B... 1:27") — proof the add step works on his PC too.
- **"+ A2" sets state, never renders.** `placeMyAudio(i,t)` (line 7950) sets `placed=true`,
  `S.musicURL=a.url`, `setupMusicAudio()`, then `try{buildMultiTrack()}catch(e){}`. Live probe:
  click `[data-myau-add="0"]` → `placed:true`, `start:0`, `musicURL` set, My Audio row text
  "1:27 · on A2 at 0:00" — but `lanesChildren 0`, `a2RowPresent false`. The direct
  `buildMultiTrack()` call afterwards returned `threw:false` ONLY because of P2's cache poisoning
  (`S._mtKey` was already set by the failed `openEditor` call → early-return no-op). The toast
  says "🎵 ... — placed on A2 at 0:00" while nothing is on A2.
- **Drag to A2 is dead the same way.** Dragstart works (delegated, line 8172; live probe:
  `DataTransfer` payload `text/apex-audio = "0"` set correctly). But the drop handler lives at
  lines 6067–6073 INSIDE `buildMultiTrack`, AFTER the throw at 5985 — it is never attached, and
  there are no lanes to drop onto anyway. Live probe: drop on `#mtLanes` → `placedAfterDrop
  false`, `lanesChildren 0`.
- **"Use" (whole-timeline background track) is dead the same way.** `[data-music]` handler
  (line 8187) sets `S.musicURL`, unplaces all My Audio clips (R40-MUS13), `setupMusicAudio()`,
  `try{buildMultiTrack()}catch(e){}`, toast "Music added: ... — A2 Music layer is now on the
  timeline". Live probe: `musicURL` set, `placedFlags [false]`, `lanesChildren 0` — and the
  screenshot `p3-audio-panel.png` shows that toast ON SCREEN while no A2 lane exists. The toast
  is a lie in every path.
- **UX-expectation gap (separate from the bug):** "+ My Audio" BY DESIGN only adds to the list —
  its own title says "Add to My Audio, then drag it to the A2 Music lane". The user expects one
  click → layer. That is a design decision, not a code bug; the bug is that the SECOND step
  (+ A2 / drag / Use) is broken by P2.
- Secondary observation (NOT the cause): `sp.addEventListener('input'/'change')` for the
  per-clip volume slider (lines ~8185–8186) is attached on EVERY `wireSide` call (not guarded
  by `_auBound`) — duplicate listeners accumulate on every audio-panel refresh. Harmless
  (idempotent handler) but a leak; fix by moving inside the guard.

### LIVE PROOF
- Probe `~/workspace/r41-diag/probe-p3456.js`, results
  `~/workspace/r41-diag/live-probe-p3456-result.json` (§ stages `p3_openAudio`, `p3_plusMyAudio`,
  `p3_plusA2`, `p3_useBtn`, `p3_drag`); screenshot `p3-audio-panel.png` (lying toast visible).
  0 page errors. Setup: 5 scenes / 30 s / real WAV audio.

### FIX PLAN — ✅ APPLIED 2026-11-29 01:20 PST (parent decision: ONE-CLICK)
1. **No separate P3 code fix is needed for + A2 / drag / Use — the P2 fix (§8) fixes all three**,
   because all three funnel into `buildMultiTrack()`. Do NOT patch the three handlers.
2. **Regression (permanent, live probe):** re-run probe-p3456 P3 stages after the P2 fix and
   assert: + A2 → A2 row present, clip at playhead time, `placed:true`, A1 waveform intact;
   drag My Audio → A2 → `placed:true` at drop time; Use → loop clip on A2 + earlier placed
   clips stepped aside (R40-MUS13 preserved). If any stage shows `lanesChildren 0`, the fix
   is incomplete.
3. **UX decision — DECIDED (parent, build go-ahead): ONE-CLICK.** `r40AddLibToMyAudio` ab push ke
   baad seedha `placeMyAudio(S.myAudio.length-1, ED._tAbs||0)` call karta hai — "+ My Audio" karte
   hi clip A2 layer par place hota hai (two-step nahi). Drag precise time ke liye rehta hai.
4. **Toast truth:** naya helper `r41A2ClipRendered()` — `#mtLanes .mt-lane[data-lane="a2"] .mt-clip`
   DOM check (timeline band ho to state par bharosa). `placeMyAudio` + `[data-music]` "Use" handler
   success toast sirf tab jab A2 clip sach me render hua, warna error toast.
5. **Also:** myau-vol `input`/`change` listeners guard ke ANDAR move kiye
   (`if(!sp._auBound)` block ke andar, click listener ke baad).
6. **Team:** same fix, same lines (Team `placeMyAudio` 7309, `r40AddLibToMyAudio` 7599).
**Applied via `~/workspace/r41-diag/r41-fix-p3.py` (exact-match asserts, check-first):** Admin MD5
`a5f0cdcfa1e28bf99c3b617555dd55b7`, Team MD5 `c00f92d305c08fb7a1f5f36cfcfd3513`.
Node syntax check: all inline scripts OK dono builds me. Live probe (probe-p3456 P3 stages)
verification pass me hoga.
**Observation (fix NAHI kiya — scope se bahar, parent decide kare):** `btnMusicLibraryToggle` /
`btnSfxLibraryToggle` ke click listeners bhi har `wireSide` call par dobara attach hote hain
(guard ke bahar) — myau-vol jaisa hi duplicate-listener pattern; toggle N baar attach hone par
even N = no-op dikhega.

## 10. PROBLEM #4 — MUSIC / SFX BOXES TOO BIG (real CSS layout bug)

### The defect (measured live, not eyeballed)
- **Side panel is 302px wide** (live measure); goldbox inner width 238px.
- **A music library row is 277px tall.** Row contents: text span + FOUR buttons
  (▶ 31px + ⬇ 32px + Use 44px + "+ My Audio" 76px = ~183px + `gap:8px`×3 ≈ 207px).
  `.audio-item` (line 406) is `display:flex;gap:8px;align-items:center` with NO `flex-wrap`;
  buttons can't shrink below content (`min-width:auto`); the text span (`flex:1;min-width:0`)
  absorbs the whole deficit → **span width 0px, height 259px** — the name/meta text wraps
  word-per-line (one word per line) inside a 0px column. Buttons sit vertically centred
  (tops 116–123px) in the 277px row.
- **SFX rows are 189–233px tall** (3 buttons: ▶ ⬇ + My Audio — span gets ~90px, meta wraps
  ~6 lines). **My Audio rows are 101px** (3 smaller buttons).
- **Totals:** Music goldbox 2,400px (7 rows) + SFX goldbox 2,511px (10 rows) + Voice Isolation
  221px; whole Audio panel `scrollHeight 6,295px` vs visible `664px` → **5,631px of scrolling
  (8.5× the panel height)**. The user must scroll ~9 panel-heights to see everything — exactly
  his complaint. First goldbox starts 961px down inside the panel — both libraries are entirely
  below the fold on first open.

### LIVE PROOF
- Probe `probe-p3456.js` stage `p4_measure` + follow-up `probe-p3456b.js` stage `p4_rowLayout`
  (`live-probe-p3456-result.json`, `live-probe-p3456b-result.json`): `panelW 302`,
  `panelInnerW 238`, `rowH 277`, `spanW 0`, `spanH 259`, `flexWrap "nowrap"`, button widths
  `[31,32,44,76]`, goldboxes `[{music,2400,7 rows},{sfx,2511,10 rows},{voice-isolation,221}]`,
  `panelScrollH 6295`, `panelClientH 664`. Screenshots `p4-libraries.png` (wrapped My Audio
  item visible) and `p4-music-row.png`. The user's own P3 screenshots show the same narrow
  panel with the same wrapped item — same layout on his PC.

### FIX PLAN — APPLY ONLY ON PARENT'S "AB BANAO" (NOT applied yet)
1. **Make rows compact (CSS, both builds):** give the text span a floor (`min-width:120px`) and
   single-line ellipsis on the meta line; shrink the button set (icon-only ▶/⬇, "+ My Audio" →
   "+ Add" or move it to a second line with `flex-wrap:wrap` on `.audio-item` so buttons drop
   below the text instead of crushing it to 0px). Target: music/SFX row ≤ 60px.
2. **Cap the lists:** `#musicLibraryList` / `#sfxLibraryList` get their own scroll
   (`max-height:220px; overflow-y:auto`) so a goldbox never grows past ~300px; trim the
   goldbox padding (14px→10px) and the long note paragraphs inside the goldboxes.
3. **Regression (permanent, live probe):** with both libraries expanded, assert music row
   height ≤ 60px, SFX row ≤ 60px, and record panel `scrollHeight` vs visible height. Criterion
   RELAXED per user decision 2026-11-29 02:22 PST ("Theek hai, aise hi rakho"): scroll 2.27× at
   1400×900 / ~1.7× at 1080p maximized is ACCEPTED (all real content, no dead space) — scroll
   ratio is recorded, not a fail. If a row is still > 60px, the fix is incomplete.
4. **Team:** same panel layout expected — verify Team's `.audio-item` / `.goldbox` rules match
   Admin's before applying (same codebase, expected identical), then apply to both builds.

## 11. PROBLEM #5 — OVERLAY DOESN'T WORK PROPERLY (TWO bugs)

### Bug 5a — Default placement: dead-centre, 50%, on top of the scene (by design, wrong default)
- `addExtraMediaFiles` (line 7338) creates every new item with `mode:'overlay'`,
  `pos:'center'`, `size:50`, `x:null`, `y:50`. `extraRectFor` (7253) defaults `cx=50, cy=50`
  when there is no `scenePos` and no `x/y`. The item is active in the preview IMMEDIATELY —
  BEFORE the user picks anything in the "Where should it go?" chooser (`_needsChoice=true`
  does not hide it). Live probe (`p5_setup`): video overlay rect `left 148, top 83, w 293,
  h 165` inside a `588×331` preview box = **dead centre** (overlay centre 294.5,165.5 = box
  centre). That is exactly "video select karte hi DIRECT image ke upar set ho jati hai".
- **Manual drag + resize DO work in the live app** (this is NOT a missing-feature bug):
  `initReactionDrag` IIFE (line 7307) binds `playerBox` mousedown in capture phase
  (`box._rxDragBound===true` live); 4 resize handles `.rx-handle` exist with
  `pointer-events:auto` (line 206) and all show `display:block`. Live probe (`p5_drag`):
  synthetic drag (+160px, +70px) moved the overlay `x 50→75`, `y 50→71.2`,
  `scenePos {0:{x:75,y:71.2}}`, rect `left 148→294, top 83→153`. Live probe (`p5_resize`):
  SE-handle drag moved `size 50%→60%`, width `293→352`. Choice click on a video sets
  `role='reaction'`, `shape='circle'` instantly (rect became 198×198 1:1) — that matches the
  user's earlier rule ("shape fix → instantly that type"), not a bug.
- **BUT the drag silently does nothing outside the clip's time span.** Drag start requires
  `activeExtraItem(ED._tAbs)` non-null (line ~7279): playhead inside `[it.start, it.end)` AND
  V2 eye on AND `mode==='overlay'` AND not hidden. Outside the span the overlay is INVISIBLE
  and undraggable — no toast, no error, no hint. The user's item spans 0:47–8:45; if he tried
  to drag with the playhead elsewhere, nothing would happen and nothing would tell him why.
  The panel note ("Drag the overlay on the preview...") is the only discoverability — easy to miss.

### Bug 5b — STALE-CLOSURE `key`: Media-panel buttons refresh the WRONG panel (new, live A/B proof)
- The Media delegated click listener is attached ONCE (`if(!sp._exBound){sp._exBound=true;
  sp.addEventListener('click',...)}`, line 8138) and captures the `key` variable of the FIRST
  `wireSide()` call. Every handler inside it calls `refreshPanel(key)` (lines 8141, 8143, 8145,
  8146, 8147, 8152 — mode/layer/del/pos/shape/choice/hide/lock/corner) and the size/opacity/
  height/volume `input` handlers (8155–8158) do the same.
- **If the first-opened panel was Audio (or anything ≠ media), every Media-panel button
  re-renders THAT panel instead of Media.** Live A/B proof: (i) audio-first (probes A and B,
  twice, deterministic): click "🎬 Overlay" in the chooser → `#spExtraList` GONE
  (`listPresent false`), `openPanel` still `'media'`, panel NOT hidden — the panel silently
  became the Audio panel and the media item vanished from view; (ii) media-first control
  (`live-probe-p5-control.json`): same click → list survives (`listAfter true`), panel title
  "Media", `shape:'circle'`, `needsChoice:false`. The ONLY difference between the two runs
  is which panel was opened first. The audio delegation (`if(!sp._auBound)`) has the same
  shape but its handlers use `openPanel`, so it is less affected — audit it anyway.

### LIVE PROOF
- Probes `probe-p3456.js` (stages `p5_setup`, `p5_drag`, `p5_resize`, `p5_choice`),
  `probe-p3456b.js` (stage `p6b_and_choice` — the vanishing list), and control
  `/tmp/r41-p7-control.js` (`live-probe-p5-control.json` — media-first). Results:
  `live-probe-p3456-result.json`, `live-probe-p3456b-result.json`. Screenshots
  `p5-overlay-before.png`, `p5-overlay-after-drag.png`, `p6b-media-item.png`. 0 page errors.

### FIX PLAN — APPLY ONLY ON PARENT'S "AB BANAO" (NOT applied yet)
1. **Default placement (parent/user pick ONE):** (i) new items start Hidden until the user picks
   Overlay/Main/Insert in the chooser (nothing lands on the image unasked); OR (ii) default
   pos = bottom-right corner at 30% size (out of the way, behind image visible); OR (iii) keep
   centre but 30% + a one-time hint on the overlay ("drag me"). Recommend (i) — it matches the
   chooser's purpose ("Where should it go?" asked BEFORE showing).
2. **Make drag discoverable + robust:** when the user clicks a media row, auto-move the playhead
   into that item's `[start,end)` span (so the overlay is visible and draggable); show a small
   "↕ drag to move" hint on the overlay itself while its panel row is selected. Never silently
   dead: if a drag can't start, toast why (playhead outside the clip's span).
3. **Fix the stale closure (one-word change per call site):** inside the delegated media
   handlers, replace `refreshPanel(key)` with `refreshPanel(openPanel)` (lines 8141, 8143, 8145,
   8146, 8147, 8152 + input handlers 8155–8158). Do NOT remove the `_exBound` guard and
   re-attach per call (that would duplicate listeners on the surviving `sp` element). Audit the
   audio delegation for the same captured-`key` pattern and fix any occurrence the same way.
   **✅ DONE via P8 fix (r41-fix-p8.py, 2026-11-29 01:22 PST):** block me kul 13 calls nikle
   (click handler 9 + input LOCKED branches 4), sab `refreshPanel(openPanel)` ho gaye dono builds
   me — yahi fix P8 bhi cover karta hai (§16). Baaki P5 parts (default placement + drag
   discoverable) abhi baaki hain.
4. **Regression (permanent, live probe — A/B):** (a) open Audio first, then Media, click
   "Overlay" choice → list survives + panel stays Media; (b) open Media first → same;
   (c) drag overlay with playhead inside span → position saved per scene; (d) click media row
   with playhead outside span → playhead jumps into the span (or overlay shows greyed with a
   reason toast — per the chosen design in step 2). Any (a)/(b) failure = fix incomplete.
5. **Team:** `initReactionDrag` + `extraMediaListHtml` present in Team — verify the same
   `_exBound` capture in Team's `index.html` during the fix (same codebase, expected identical),
   then apply to both builds.

### SUB-POINT — Overlay VIDEO: frame set / cut / crop with MOUSE (user addition 2026-11-29 01:09 PST)
- **User ask (verbatim):** "jb overlay me hm kisi video ko add kre to uska frame bhi set kr ske cut kr ske crop kr ske mouse asa banaye taki aasan rhe" — overlay video ka FRAME set karo, CUT karo, CROP karo — mouse se, aasan tareeke se.
- **Shipped code verified fresh:** Admin exe asar extracted with the `@electron/asar` library API from `dist/win-unpacked/resources/app.asar` (2,536,515 B, MD5 `085103ca…` == live source == r40 freeze == loop-2 asar2); Team asar likewise (2,461,537 B, MD5 `88ec839a…` == live Team). `splitExtraClip` present 3× both builds; **crop: 0 matches both builds** (`data-extra-crop`, `cropLeft`, `cropTop` — none).

#### (1) FRAME SET — ALL WORK (live probe, real Electron render)
- **Corner buttons:** Top-right click → `x:90, y:12`, `scenePos{0:{x:90,y:12}}`, rect `left 294, top 1` (was 148,83) — WORKS. (Handler line 8152 → `setExtraPosFor`, corners tl/tr/bl/bl = 10/90, 12/88.)
- **Shape buttons:** Circle click → `shape:'circle'`, rect 165×165, `borderRadius 50%` — WORKS, instant 1:1 (line 8144; `extraRectFor` forces square for circle/square).
- **Mouse drag:** synthetic drag centre → +160/+70 px → `x 90→85.9, y 12→46.2`, `scenePos` saved per scene — WORKS (`initReactionDrag`, line 7307; 4 `.rx-handle` dots present).
- **Resize handles:** SE-handle drag +60 px → `size 50%→60%`, width 198 px — WORKS (line 7316; uniform size %, 20–100%, snapped to 5%).
- Also present + wired (code-verified handlers): Left/Centre/Right (`data-extra-pos`, 8143), Size / Height / Opacity / Volume sliders (`data-extra-size/op/y/vol`, 8155–8158).
- **Limits (frame is NOT fully mouse-free):** drag only works while the playhead is inside the clip's `[start,end)` span — outside it the overlay is invisible + undraggable, silently (P5a caveat, fix-plan step 2 above). Resize changes uniform SIZE only — no independent width/height. `extraRectFor` clamps the frame inside the preview (never partially off-screen).

#### (2) CUT — row Split WORKS; toolbar/context Split + Trim are SCENE-ONLY (live probe, clean retest)
- **Media-row ✂ Split button WORKS** (`data-extra-split`, line 8148 → `splitExtraClip`, line 7400): clean retest, playhead 1.5 mid-clip (set AFTER `showScene`, see correction note) → 1 item became 2: `[0–1.5, srcOffset 0]` + `[1.5–3, srcOffset 1.5]`, toast "✂ Layer split at 0:02 — two parts, same video continues". Second half carries `srcOffset` so the video continues instead of restarting.
- **Toolbar Split (`#tlSplit`, line 7760) splits a SCENE when no lane clip is selected:** live probe → windows 5→6, extraMedia unchanged. It only routes to `splitExtraClip` when `S._selExtra != null` — and `S._selExtra` is set ONLY by clicking a V2 lane clip (line 6062), which can never happen while P2 hides the V2 lanes (`#mtLanes` innerHTML length 0 live). So in v1.0.11 the toolbar Split NEVER splits an overlay layer.
- **Toolbar Trim (`#tlTrim`, line 7691) + context-menu Split/Trim (lines 7704–7705) are SCENE-ONLY by code:** both call `splitClipAtPlayhead(ED.idx)` / `trimClipToPlayhead(ED.idx)`, which operate only on `S.windows[i]`. Clean retest: playhead 7.5 mid-Scene 2 (6–12) → Trim cut Scene 2 to 6–7.5, extraMedia 0–3 UNCHANGED.
- **NO trim for overlay clips:** no `trimExtraClip`, no `data-extra-trim` anywhere (live + freeze + both asars). No V2 clip edge-drag to lengthen/shorten — `layWireLanes` right-edge drag is V1-only, and V2 lanes don't render (P2).
- **CORRECTION (verify_cause_before_asserting):** the FIRST probe run reported "row Split did nothing" (1 item stayed 1). That was the PROBE's error, not the app's: the probe set `ED._tAbs=1.5` BEFORE `showScene(0)`, and `showScene` resets `ED._tAbs` to the scene start (line 7216: `ED._tAbs=_st`), so `splitExtraClip` correctly refused at `tt=0` (`tt<=start+0.3` guard). The clean retest (playhead set AFTER `showScene`) proves the button works. The first-probe claim is withdrawn — do not revive it.

#### (3) CROP — COMPLETELY MISSING (0% exists)
- **Media panel scan (live):** 19 buttons, 4 inputs (size / opacity / volume / height) — **0 crop buttons, 0 crop inputs**. Item object has 23 keys (`_needsChoice, dur, end, hidden, id, kind, locked, mode, name, natH, natW, opacity, pos, role, scenePos, shape, size, srcOffset, start, url, volume, x, y`) — **no crop field**.
- **Preview:** overlay video uses `object-fit:cover` only (line 7288) — the video IS cover-fit into the frame (edges visually cut to fill), but the user cannot choose WHICH edges or HOW MUCH. Computed style live: `objectFit cover`, `clipPath none`.
- **Export (Fast Render):** 4-arg `ctx.drawImage(_v,_ox,_oy,_ow,_oh)` (line ~8719) — whole source frame stretched into the rect, NO source-rect crop. CapCut draft reaction meta (line 8550) carries shape/x/y/size/natW/natH/scenePos/srcOffset — **no crop fields**.
- **Secondary finding (code-verified, NOT live-rendered):** for circle/square shapes the export STRETCHES the video — `ctx.arc` clip + 4-arg `drawImage` into a square rect (16:9 video squeezed into 1:1, then circle-clipped) — while the preview cover-crops with NO stretch (`object-fit:cover` + `border-radius:50%`). Preview ≠ export for circle/square. Fix with the same 9-arg `drawImage` cover source-rect math as the preview (see fix plan step 3).

### FIX PLAN (SUB-POINT) — APPLY ONLY ON PARENT'S "AB BANAO" (NOT applied yet)
1. **P2 fix FIRST (prerequisite):** the V2 lane must render, or no lane-based mouse op (lane click select, edge-drag trim) can work at all.
2. **Cut — wire the existing Split to the mouse paths:** keep the working row ✂ Split; make `#tlSplit` + context-menu Split route to `splitExtraClip` when `S._selExtra != null` (works once P2 lets lane clicks set it); add `trimExtraClip(i,t)` — shorten the overlay's END to the playhead (mirror `trimClipToPlayhead`, but no ripple: only `end=t`, `srcOffset` untouched) + a Trim-start variant (`start=t`, `srcOffset+=(t-start)`); add V2 clip right-edge drag to lengthen/shorten (mirror V1's `layWireLanes` edge drag). All three must show the result IN the V2 lane (P2 fixed) + toast the new span.
3. **Crop — NEW feature (no code exists):** item fields `cropL/cropR/cropT/cropB` (fractions 0–0.4, default 0); 4 mid-edge handles on the overlay (distinct look from the 4 corner resize dots) + drag with live % readout; preview via `clip-path: inset()` on the overlay element (same math in preview + export); export via 9-arg `drawImage` source rect; CapCut `timeline.txt` note per overlay clip ("Crop: left 10% …"). ALSO fix the circle/square export stretch in the same change (9-arg cover source-rect, preview-identical). Regression: crop 20% left → preview shows cropped, export frame matches, CapCut note lists it.
4. **Mouse-ease (folds into P5 fix-plan step 2):** row click moves the playhead into the clip span; toast a reason whenever a drag/cut can't start (playhead outside span, locked layer).
5. **Regression (permanent live probe):** `probe-p5b-framecutcrop.js` + `probe-p5b-retest.js` — frame (corner/shape/drag/resize), cut (row split → 2 parts + `srcOffset`, tlSplit routes to overlay when selected, trim shortens overlay END), crop (edge drag → `crop*` fields → preview + export match). Any failure = fix incomplete.
6. **Team:** identical code (asar MD5-verified) — apply to both builds.

### APPLIED — P5b frame/cut/crop (2026-11-29 01:31–01:47 PST, scripts `r41-fix-p5b-cut.py` + `r41-fix-p5b-crop.py`, both builds)
- **CUT (`r41-fix-p5b-cut.py`, C1–C6e):** new `trimExtraClip(i,t)` (END to playhead, NO ripple, `srcOffset` untouched) + `trimExtraClipStart(i,t)` (`start=t`, `srcOffset+=(t-start)`); `tlTrim` + context-menu Split/Trim route to the overlay when `S._selExtra!=null`, else scene; context menu gains 8th item "✂ Trim layer start" (`data-clipctx="trimStart"`); V2 clips gain right-edge handle `<span class="mt-rsz" data-rsz-ex="i">` + `dgex` drag state in `layWireLanes` (pointerdown/move/up/cancel; lengthen/shorten, min 0.5s, max totalDur, no ripple; V2-lock + `layGuardRender` guards; toast "Layer length: … — ends …").
- **CORRECTION to §11 diagnosis:** `tlSplit` ALREADY routed to `splitExtraClip` when `_selExtra!=null` (line ~7767) — it only never fired because P2 hid the V2 lanes so `_selExtra` was never set. P2 fix + P5 row-click (sets `_selExtra`) activate it; no tlSplit code change needed. Context menu opens ONLY on scene right-click (`showClipCtxMenu` is scene-only, `document` contextmenu handler checks `[data-scene]`) — menu Split/Trim act on the selected overlay when one is selected, else on the scene. V2 right-click does NOT open the menu (most menu items are scene-only) — documented, not a bug.
- **CROP (`r41-fix-p5b-crop.py`, D1–D10):** new shared helper `extraCropCover(it,fw,fh)` (source rect + cover dest rect) + `extraCropLabel(it)`; preview wrapper `#extraOverlayClip` (frame rect + shape + opacity) with inner img/vid positioned by the cover rect (`object-fit:none`); 4 mid-edge crop handles (`.rx-crop-handle`, `data-rx-crop l/r/t/b`, white squares vs gold corner dots); crop drag in `initReactionDrag` (0–0.4 per edge, L+R/T+B ≤ 0.8, live % in `.rx-hint`, toast on release); row readout (`✂ crop L24%`); export 9-arg `drawImage` (video + image) + rect clip (circle keeps arc clip — successive clips intersect); CapCut crop fields in `reactions` + `reactionMeta` (index.html) and crop suffix in `timeline.txt` `_rxNote` (main.js).
- **DEVIATION D1 (from fix-plan step 3's letter):** preview via `clip-path: inset()` REPLACED by the shared `extraCropCover` helper. `clip-path` alone shows a smaller window of the SAME content while a 9-arg source-rect ZOOMS to fill — they cannot match. One helper for preview + export makes preview == export by construction; crop=0 reproduces the old `object-fit:cover` exactly (live-proved, stage B). Recorded here; plan step 3's wording stands superseded by D1.
- **SCOPE NOTE:** image overlays have NO CapCut draft reaction entry by design (`reactions` are video-only, pre-existing) — the crop note covers video reactions only. The `_rxNote` change is additive note text only (no draft structure/timing/totalUs/pairing change); G10 to be verified in the 5-pass runs — if G10 flags it, report to parent, do not self-fix.
- **BUG CAUGHT LIVE (my typo, fixed same session):** my `NEW_D5A` dropped ` drag starts here */` from the resize-branch comment → `/* R40-OV1: resize-handle` UNCLOSED swallowed the whole crop-mousedown branch + debug line until the next `*/` (crop line's own closing). `node --check` PASSED (valid syntax — dead code, not a syntax error). Live probe caught it: cropL=0 + move-drag toast; 3 diagnostic probes (`probe-p5b-cropdiag*.js`) isolated it (instrument proved target/closest were correct, debug push never ran). Fix: comment closed in both builds + script fixed; debug line removed (Admin `_rxDbg` count 0). **LESSON: node --check cannot catch commented-out code — verify every new branch LIVE, and grep that each inserted `/*` closes on its line.**
- **LIVE VERIFICATION — `probe-p5b-verify.js` → `live-probe-p5b-verify.json`, 0 page errors, ALL 10 stages PASS:** setup (4 fns exist); (A) wrapper + 4 corner + 4 crop handles (l/r/t/b) + V2 rsz handle + ctxTrimStart; (B) no-crop regression — clip==frame rect, vid==cover rect, `nocropIsOldCover` true; (C) frame corner (x90,y12) + circle (radius 50%, square); (D) row click jumps playhead 10→0.05, toast "Jumped to…"; (E) tlSplit → overlay [0–1.5]/[1.5–3] srcOffset 1.5, windows 5 unchanged; (F) tlTrim → part end 3→2.5, scene end unchanged; (G) trimStart → part start 0→0.5, srcOffset 0.5; (H) V2 edge drag → end 1.5→4.6; (I) crop drag +40px → cropL 0.242 (in range), row "✂ crop L24%", hint "Crop L 24%", toast "Crop — left 24% · right 0% · top 0% · bottom 0%"; (J) cover math — no-crop exact, cropL 25% exact (sx80/sw240/dw400/dh300/dy-37.5), mixed exact. (CSP warning in consoleErrors is P10 W3 — pending CSP fix, not P5b.)
- **MD5s after P5b:** Admin index.html `3fa6831991d13c14f5326cdab60137a4`, Team index.html `7be06ae00bf6695d9d8c2487f403c2ee`; Admin main.js `29385b4cca21869d976edfea536abfde`, Team main.js `d7a960cf2104cb672fe0767fdccc6265`. `node --check` OK all inline scripts + both main.js. Diagnosis probes (`probe-p5b-framecutcrop.js`, `probe-p5b-retest.js`) are PRE-fix evidence — do not re-run as verification; `probe-p5b-verify.js` is the post-fix probe.

## 12. PROBLEM #6 — CAPCUT-LIKE LAYERS + ADD MEDIA (design gaps, not bugs — except P2)

### (a) Layers should look CapCut-simple
- **Current rendering** (`buildMultiTrack`, lines 6018–6026): a row is created ONLY when its
  content exists — T1 Captions, V1 Main, A1 Voiceover, A2 Music, V2 Extra Media — each with a
  label ("🎬 V1 · Main"), a subtitle ("Video / Images") and eye/mute/lock toggle buttons, then
  the clips. **Right now NOTHING renders at all (P2)** — the user has never seen the intended
  rows, so "CapCut-like" can't be judged against the live UI yet. The simplification itself is
  a design change: thinner rows, smaller labels, colour-coded clips, toggles tucked away.
  Needs a parent/user decision on the exact CapCut reference (which elements to drop/keep).

### (b) Add Media item: NO thumbnail, 22 buttons + 4 inputs, NO "+" button
- `extraMediaListHtml()` (line 7425) renders per item: name + "✓ Added" badge + meta line +
  5 buttons (Overlay/Insert toggle, Show/Hide, Lock, Split, ✕) + "Where should it go?" row (3)
  + pos row (3) + corner row (4) + layer row (2) + shape row (4) + note + Size / Opacity /
  Volume / Height sliders (4 inputs) + BG row (1) = **22 buttons + 4 inputs per item** (live
  probe count, labels enumerated in `live-probe-p3456b-result.json`) and **0 `<img>` thumbnails**
  (`itemHtmlHasThumb false`). The user wants: the video's FRONT (thumbnail) + ONLY a "+"
  button. The "+" button does not exist at all today, and "add → show in the layer" currently
  goes through `buildMultiTrack` — blocked by P2.

### (c) Drag a layer up/down to reorder: NO code exists
- `layWireLanes` (line 6835 — itself swallowed by P2) = click-select + right-edge resize only.
  `.mt-row` has no `draggable` attribute (live probe: `mtRowDraggable false`); lane order is
  hardcoded T1/V1/A1/A2/V2 (lines 6021–6026). The overlay list has ↑ Up / ↓ Down BUTTONS
  (`data-extra-layer`, line 8141, splice-based reorder) but no drag. So (c) is a feature gap.

### LIVE PROOF
- Probes `probe-p3456.js` (stages `p6b_mediaItem` — panel state after the choice click, see
  §11 bug 5b — plus `p6a_lanes`) and `probe-p3456b.js` (stage `p6b_and_choice` — clean count:
  22 buttons, 4 inputs, 0 imgs, full button-label list). Results in
  `live-probe-p3456-result.json` / `live-probe-p3456b-result.json`. Screenshot
  `p6b-media-item.png`.

### FIX PLAN — APPLY ONLY ON PARENT'S "AB BANAO" (NOT applied yet)
1. **P2 fix first** — lanes must render at all before any of (a)–(c) can be judged or tested.
2. **Media item redesign:** thumbnail first — video → first frame via `<video
   preload="metadata">` + canvas capture (or poster); image → `<img src=url>` — plus ONE "+"
   button per item (adds to the V2 timeline at the playhead: `start=playhead, end=start+dur`,
   same pattern as `placeMyAudio`). Move the 22 controls into a "selected item" detail view:
   only the SELECTED item expands its controls; the rest show thumbnail + name + "+".
3. **Lane reorder drag:** draggable rows (HTML5 drag on a row handle, or pointer-based) with
   drop-to-reorder for the timeline lanes AND the overlay list; persist the order in `S`
   (lane-order array) and reflect it in preview z-order (`activeExtraItem` picks first match —
   order matters). Keep the ↑/↓ buttons as the fallback.
4. **CapCut-like simplification:** per parent/user decision on the reference — proposal: clip
   labels only on hover, toggles collapse into a row menu, thinner rows (~28px), colour-coded
   clips kept.
5. **Regression (permanent, live probe):** media item shows 1 thumbnail + 1 "+" button and
   ≤ 3 visible controls unselected; "+" → V2 clip appears at the playhead; drag a row up/down
   → order changes AND persists after `refreshPanel`; rows render ≤ 28px tall.
6. **Team:** `extraMediaListHtml` present in Team — same redesign applies to both builds.

### APPLIED 2026-11-29 ~02:30 PST — scripts `r41-fix-p6.py` + `r41-fix-p6b.py` + `r41-fix-p6c.py` + `r41-fix-p6d.py` + `r41-fix-p6e.py`, probe `probe-p6-verify.js` (result `live-probe-p6-verify.json`), diag probes `probe-p6-diag.js` / `probe-p6-h.js`
- **Media item redesign:** `extraThumbHtml(it,i)` + `extraCaptureThumb(it,i)` — image = its own
  URL; video = canvas first-frame capture (96×54 JPEG q0.72, cached on `it._thumb`, grey ▶
  placeholder until captured). Row = `ex-head` (⋮⋮ grip + thumb + one-line name + "+ Add"
  button); detail (5 buttons + chooser + pos/corner/layer/shape + sliders + BG) shows ONLY on
  the SELECTED item (CSS `.ex-row.ex-collapsed > :not(.ex-head):not(.ex-chooser)`). Chooser
  stays visible while `_needsChoice` (P5 flow preserved).
- **"+ Add" (one-click, P3 decision):** unplaced → place on V2 at the playhead (mirrors the P5
  Overlay choice: `_needsChoice=false`, video → role reaction + shape circle, mode overlay,
  hidden=false, `start=playhead`, `end=start+dur`, `srcOffset=0`); placed → jump playhead into
  span + select + expand detail. Locked → toast, no-op.
- **Lane reorder drag:** grip `⋮⋮` per `.mt-row` (`data-lane-drag`), drop-to-reorder;
  `S._laneOrder` (default `['t1','v1','a1','a2','v2']`, session-only — NOT saved into the
  project file); `buildMultiTrack` renders rows in `laneOrder()` order; `mtCacheKey` hashes the
  order (fast-path rebuilds); ↑/↓ buttons stay as fallback.
- **Media row drag:** whole row `draggable="true"`, `sp._exDragBound` listeners on `#edSide`
  (dragstart ignores input/select/button; drop splices `S.extraMedia`, selection follows the
  moved item by object identity, `syncExtraMedia` + `buildMultiTrack` + `refreshPanel`).
- **CapCut-like simplification:** lane toggles collapse — `⋯` button per lane (`data-lane-menu`,
  toggles `.show-toggles`) or row hover; lane subtitle shows on hover only. Timeline lanes
  stay 64px (DEVIATION D1: UNIFIED TIMELINE 2026-11-26 — A1 waveform canvas is 56px; ≤28px
  applies to Media-list rows only). V1 clips are thumbnails and T1 clips are caption text, so
  "labels on hover" applies to the lane subtitle only (DEVIATION D3).
- **Repairs on the way (all live-caught, all fixed same session):**
  - **P6b — extra `)` ×5:** `rows.push(lane(` → `_rm.X=lane(` left the line-ending `));`
    (one `)` too many) — app failed to load entirely (`S is not defined`). ALSO exposed that
    `check-inline.py` always exited 0 even on FAIL, so the fix script's "node --check PASS"
    was false. Fixed: `check-inline.py` now exits 1 on FAIL + every fix script greps output
    for FAIL; `r41-fix-p6b.py` removed the 5 parens. LESSON: never trust a checker's exit
    code without verifying it fails on a known-bad input.
  - **P6c — row-closing `</div>`:** the row div closed right after the Delete button, so
    chooser/pos/corner/layer/shape/sliders/BG were SIBLINGS of the row, not children — the
    collapse CSS could never hide them and `row.querySelector()` could never find them.
    Moved the close to after the BG ternary (end of the map return). ALSO: header name span
    was 3 lines (b block + badge + small block) = 61px → b/small forced inline inside
    `.ex-head`, parent span nowrap + ellipsis; subtitle rules got `!important` (original
    `.mt-label small{display:block}` line 207 is later, same specificity).
  - **P6d — 31px → 28px:** name span inherited the panel's 16px font (line box 25px) →
    explicit `font-size:12.5px;line-height:1.15`; thumb 40×24 → 40×22. Row now exactly 28px.
  - **P6e — thumbnail key:** capture's `onseeked` updated the img by LIST INDEX, which goes
    stale after a reorder — keyed by the item's stable unique `it.id` instead (index fallback).
- **Live verification (`probe-p6-verify.js`, ALL 10 stages PASS, 0 page errors):** setup (fns
  exist, order default); S1 unselected row = 1 thumbnail (own URL) + 1 "+ Add" + 1 visible
  control, height 28px; S1b chooser visible (3 buttons) on unplaced row; S2 "+" unplaced →
  placed on V2 at 0:12, reaction/circle, V2 clip at 40%; S3 "+" placed → jump to 2.05 +
  select + detail visible; S4 row click → expand; S5 row drag exC→first, persists after
  `refreshPanel` (DOM order matches); S6 lane drag a2→first, `mtCacheKey` changed,
  `S._mtKey` matches; S7 toggles none→flex→none, subtitle none by default; S8 video thumb
  JPEG in the DOM after reorder; S9 all rows 28px.
- **MD5 chain (index.html):** post-P5b `3fa68319…/7be06ae0…` → post-P7 `8b208395…/6b79cb26…` →
  post-P6 `7d2ff8c1…/61b55a34…` → post-P6b `005e231b…/2af38b45…` → post-P6c
  `c229bed2…/ed69fa4b…` → post-P6d `bc626208…/17a2e476…` → post-P6e (current)
  **`b5bf0a603cd983508903265aff0b3f23` / `3cb6840287941f1f3f6503534af02847`** (Admin/Team).
  main.js unchanged by P6 (CSP md5s from §17 still stand).

## 13. PROBLEM #7 ("5th") — HOME LAYOUT REORGANIZATION

### Home cards — ACTUAL order (live source, verified in freeze + asar + Team)
- `#secHome` `.dash-grid` (Admin lines 1177–1185; r40 freeze 17 matches for
  `a2pHomeCard|secTranscribe`; shipped-exe asar MD5 `085103ca…` == live; Team lines 578–586,
  identical titles/order):
  - Row 1: **"🎙 Audio — Script to Audio"** (chips: Step 1 / TTS / MP3 / 10 Voices →
    `data-go="secAudio"`); **"🌐 Script Translate — 5 Languages"** (→ `secAudio` +
    `data-extra="translate"`); **"📝 Transcribe"** (Step 2 / Whisper / Timecodes →
    `data-go="secTranscribe"`).
  - Row 2: **"🖼 Image Prompts"** (Step 3 / 19 Styles / Prompts → `data-go="secPrompts"`);
    **"🎨 Bulk Image Generator"** (Step 5 → `secBulk`); **"🎬 Make Video — Full Editor"**
    (Step 6 → `secVideo`).
  - BELOW the grid: **`#a2pHomeCard` "🎙️ Audio to Image Prompts"** ("Upload audio, pick one of
    19 styles, and get timecoded image prompts in one click — no separate transcribe step.";
    chips Audio → Prompts / 1 Click / 19 Styles → `data-go="secAudioToPrompts"`).
  - Then: APEX STUDIO PRO + Apex Image to Video row, Recent Projects card, bottom row
    (Social Media Downloader, Support / Live Chat, Thumbnail Downloader).
- User ask #1 (move `#a2pHomeCard` to the very TOP) = move that one div above `.dash-grid`
  (or first inside it). Pure DOM move, no logic change.

### Combined flow `#secAudioToPrompts` (lines 1381–1408) — what it shows TODAY
- Drop zone (`#a2pDropZone`), audio info, "Choose a style — 19 styles" + `#a2pStyleGrid`,
  "✦ Generate Prompts" button, status/error/progress, result = **prompts ONLY**
  (`#a2pPromptList` + Copy All + Download .txt). **NO transcript is shown.**
- State `A2P` (line 4925) is separate: `{audioFile,blob,fname,dur,style,windows:[],prompts:[],
  busy:false}` — **never writes `S.windows` / `S.prompts` / `S.allWords`** (comment at line
  1380 + verified: the only `S.*` touch in `a2pGenerate` is a temporary `S.audioDur` swap,
  restored immediately). No "send to Step 3 / Bulk / editor" button — prompts are export-only
  (copy / .txt). The transcript (`out.segs`/`out.words` from `a2pTranscribe`) is used to build
  `A2P.windows` and then dropped — only windows+prompts are kept.
- User ask #3 (2 options side by side after audio + style): render a second list next to
  `#a2pPromptList` in a 2-column grid — "Transcribe script" (transcript windows, built from
  `A2P.windows` — each window already carries `.text` + `.start/.end/.tc`, so no extra state
  is needed) + "Image prompt timecode" (existing prompts list) + a Copy Transcript button.

### Standalone sections — FULL dependency list (basis for the delete-vs-keep decision)
- `#secTranscribe` (line 1357, Step 2): `btnTranscribeApi` handler (line 4057) → `finish()`:
  `S.allWords = words; S.windows = buildWindows(segs, words); buildCapChunks(); renderWindows();`
  Result `#trResult` with Copy Transcript / .txt / .srt. This is the **ONLY in-app writer of
  `S.windows`/`S.allWords` from fresh audio** (apart from project-load at line 5903 and Studio
  Pro caption import at 6553/6981).
- `#secPrompts` (line 1409, Step 3): style picker + Character/Style/Senior Match + Doctor
  Reference + `btnPrompts` → `buildPrompts(true)` (line 4895) → `S.prompts =
  S.windows.map(...)` (line 4899). The only writer of `S.prompts` from `S.windows`.
- **Downstream readers:** `buildCapChunks()` (line 6114) reads `S.allWords` → editor T1 captions
  + preview/export captions; the editor timeline is built from `S.windows`; `secBulk`
  auto-fills prompts + Match text from Step 3 (`S.prompts`).
- **Navigation refs (all must be touched by a delete):** Home cards (1179, 1182); step-tabs
  (1164–1165); audioPageTabs "Transcribe" tab (line 1972 → `showPageForSection('secTranscribe')`
  + scrollIntoView 1978); data-flow buttons — secAudio "Next: Transcribe →" (1353),
  secTranscribe "Next: Image Prompts →" (1361/1373/1377) + "← Audio" (1377), secPrompts
  "← Transcribe" (1460) + "Next: Bulk Images →", secBulk "← Image Prompts" (1533);
  `PAGE_GROUPS` (1927) + `PAGE_TITLES` (1928); `showPageForSection` collapse logic (1939–1951),
  `.steps` visibility (1954), `audioPageTabs` visibility (1956) — all null-guarded, so deleting
  the sections would NOT throw; the page would just show the remaining group members and the
  nav buttons would land on pages missing their target.
- **Old projects are SAFE either way:** project files carry their own `S.windows`/`S.allWords`
  (load at line 5903) — deleting the SECTIONS does not break opening old projects. But
  re-transcribing or re-prompting an old project dies with the sections.
- **Groq quota (verified, the core of the parent's advice):** A2P re-transcribes on EVERY
  Generate click (see §13 sub-point B) — no cache. A 30-min audio = 1,800 audio-sec; free tier
  is 7,200 audio-sec/hour/org (stated in the app's own `a2pFailWith` text) → **4 style tries =
  the whole hourly allowance**. Step 2 transcribes ONCE; style changes in Step 3 only re-run
  `buildPrompts` (local, 0 Groq). Deleting Steps 2–3 removes the only quota-free re-style path.

### PLAN A — DELETE the standalone cards + sections (user's ask #4/#5 as stated)
1. Remove: Home cards Transcribe (1179) + Image Prompts (1182); sections `#secTranscribe`
   (1357) + `#secPrompts` (1409); step-tabs "2 · Transcribe" (1164) + "3 · Image Prompts"
   (1165); audioPageTabs "Transcribe" tab (1159); rewire 6 data-flow buttons (1353, 1361,
   1373, 1377, 1460, 1533); clean `PAGE_GROUPS`/`PAGE_TITLES` (1927–1928) +
   `showPageForSection` dead refs (1939–1951, 1954, 1956).
2. **Risks:** classic flow (Steps 1-2-3-5-6) dead for NEW projects — no in-app path from Step 1
   audio to `S.windows`/`S.allWords`/`S.prompts`; editor captions for new classic projects gone
   (no `S.allWords` → `buildCapChunks` empty); transcript-only use cases dead (Copy/.srt);
   Bulk auto-fill dead (manual paste only); EVERY A2P style change burns a fresh transcribe
   (quota, see above); any missed nav ref lands the user on a wrong page. A2P itself keeps
   working, but its prompts never enter the pipeline — the only remaining new-project path to
   video would be Studio Pro or manual A2P .txt → Bulk.

### PLAN B — REORDER + RELABEL + KEEP SECONDARY (parent's advice — RECOMMENDED)
1. Move `#a2pHomeCard` to the TOP of `#secHome` (above `.dash-grid`).
2. Relabel card 1: h4 "🎙 Audio — Script to Audio" → add an explicit line "Script se Audio
   banayein" (sub-line under the title; chips stay Step 1 / TTS / MP3 / 10 Voices). NOTE for
   the fix: the "10 Voices" chip is possibly stale (Edge TTS now has 38 working voices) —
   verify the count at fix time, don't assert it here.
3. `#secAudioToPrompts`: side-by-side 2-option result (see above) — transcript list +
   prompts list in a 2-column grid + Copy Transcript.
4. Demote the standalone cards (do NOT delete): move Transcribe + Image Prompts into a smaller
   secondary row ("Classic flow — Steps 1-2-3" / "More tools"); sections stay fully functional.
5. **Risks:** minimal — DOM reorder + 1 render block + label text. No functional loss; Groq
   quota preserved (transcribe once in Step 2, re-prompt freely in Step 3).
6. **User's decision — DELETE (user 2026-11-29 01:02 PST): "ab mujhe transcribe or image prompt wale box ko hta dena hai unka kaam jb upar wale se ho rha hai to"** — Plan A apply hoga. Parent ki keep-secondary salah ko user ne override kiya. Nothing in Plan A is applied until the parent says "ab banao".

### SUB-POINT B — Change image style SEPARATELY in the combined flow (user 00:56 PST; parent's plan 00:57; user confirmed "proper" 00:58)
- **Current behaviour (verified from source):** `a2pGenerate()` (lines 5006–5042) runs, on EVERY
  click: `a2pValidate()` (busy/audio/style/key only — NO cached-windows check) → `groqWaitLeft()`
  gate → `a2pClearOutput()` (line 5018 — **wipes `A2P.windows=[]` and `A2P.prompts=[]`**) →
  `a2pTranscribe(key)` (fresh Groq transcribe, 180s chunks) → `buildWindows` →
  `a2pBuildPromptList(A2P.windows, A2P.style)` → `a2pRender()`. `a2pBuildPromptList` has exactly
  ONE caller (line 5031) and `a2pTranscribe` exactly ONE caller (line 5021) — **no
  prompts-only rebuild path exists**. The style-card click handler (`a2pRenderStyleCards`,
  lines 5072–5082) ONLY sets `A2P.style=k` + toggles `.sel` — it does NOT rebuild prompts,
  does NOT re-render. So today: change style → nothing visible happens; press Generate again →
  FULL re-transcribe (Groq burned) + windows rebuilt. `a2pBuildPromptList(windows, styleKey)`
  (line 4928) and `a2pPromptForWindow(w, st)` (line 4927) are PURE functions of (windows,
  style) — no audio/Groq needed — so reuse is trivially possible. `a2pSetAudio` already calls
  `a2pClearOutput()` on new audio — the cache-invalidation point already exists.
- **WHERE (parent's plan, placement verified):** inside `#secAudioToPrompts` → inside
  `#a2pResult` (lines 1397–1404), directly ABOVE `#a2pPromptList` — a new row inserted between
  the chip/Copy/Download row (lines 1398–1402) and the winlist (line 1403). A small "Style
  badlo" `<select>` (19 styles from `STYLES`, same names as the top cards; two-way sync with
  the card `.sel` highlight) + a **"Prompts dobara banao"** button. `#a2pResult` is hidden
  until the first generation (`a2pRender` unhides it) — so the control only appears when
  windows exist, which is correct. **The top 19 pattern cards stay exactly as-is.** Team:
  same `#a2pResult` structure (lines 798–804) — same insertion point; same `a2pGenerate`
  (line 4365) + `a2pClearOutput` (line 4297) in Team.
- **HOW (guard design, verified against `a2pGenerate` lines 5006–5021):** new function
  `a2pRebuildPromptsOnly()`: `A2P.prompts=a2pBuildPromptList(A2P.windows,A2P.style);
  a2pRender();` + status "✓ Style badli — N prompts dobara ban gaye (style name, bina dobara
  transcribe)". The new button AND the new dropdown call it. Guard at the TOP of
  `a2pGenerate()` (BEFORE `a2pValidate`, BEFORE the `groqWaitLeft` gate, BEFORE
  `a2pClearOutput` at line 5018): if `A2P.windows.length>0 && A2P._srcKey===a2pSrcKey()` →
  call the rebuild function and return — skip validate/key/wait/transcribe entirely (a
  style-only rebuild needs no Groq key and must work even during a 429 wait). `_srcKey` =
  `A2P.fname+'|'+audioFile.size+'|'+Math.round(A2P.dur)`; set after a successful transcribe
  (in the `.then`, after `A2P.windows=buildWindows(...)`); cleared in `a2pSetAudio` (new audio
  → clear). New audio → the full transcribe path runs exactly as today. The dropdown's
  `change` sets `A2P.style` + syncs the top cards' `.sel`; the button does the rebuild (the
  parent's stated plan: dropdown selects, button rebuilds — cards unchanged).
- **VERIFICATION STANDARD — P1 TEST (user: "ye kaam krna chhaiye proper", 00:58 PST). The fix
  is INCOMPLETE unless this live Electron probe passes — do not ship/merge on a fail:**
  1. Style change rebuilds prompts in the NEW style — prompts' style/character text = style B;
     timecodes IDENTICAL to the style-A run; window count IDENTICAL; transcript
     (`A2P.windows[].text`) IDENTICAL.
  2. NO re-transcribe — Groq call count = **0** on the style-change path (verify with a network
     stub: intercept/count the Groq Whisper endpoint — or count `a2pTranscribe` invocations —
     the stub must show zero calls between the style-B select and the rebuilt prompts).
  3. Compulsory live Electron probe sequence: audio load → Generate (style A) → select style B
     (dropdown) → click "Prompts dobara banao" → assert prompts are style B AND count ==
     windows AND zero transcribe calls.
  4. If ANY assertion fails, the fix is incomplete — rework until the probe is green. This test
     becomes a permanent R41 regression check (same standing as the P2 probe in §8).
  5. Extra checks in the same probe: (a) NEW audio → Generate DOES transcribe (guard must not
     over-fire); (b) style change during a simulated 429 wait STILL rebuilds (bypasses
     `groqWaitLeft`); (c) dropdown value and top-card `.sel` stay in sync both ways.

**✅ VERIFIED — P7 PASS (live probe 2026-11-29 ~02:55 PST, `probe-p7-verify.js`, results `live-probe-p7-verify.json` / `live-probe-p7-verify-team.json`, Admin + Team, 0 page errors):** A. Home DOM: `#a2pHomeCard` directly under Home h2 (child index 1, `.dash-grid` index 2), Transcribe + Image Prompts cards absent (6 mini-cards left), card 1 "Script se Audio banayein", `#secTranscribe`/`#secPrompts` sections still present. B. Full combined flow (real `a2pGenerate`, stubbed transcribe, 3 fake segs): 1 transcribe call, 2 windows, 2 prompts, prompts==windows, `_srcKey` = `test-voiceover.wav|882078|10`, `S.windows`/`S.prompts`/`S.allWords` written (2/2/18). C. Side-by-side: `#a2pResult` visible, transcript 2 + prompts 2, grid `1fr 1fr`, Copy Transcript present + enabled, dropdown 19/19 styles. D. Style change (oil→machiavelli): **0 new transcribes**, prompts exactly equal fresh `a2pBuildPromptList(windows,'machiavelli')`, timecodes identical (`#0-00`, `#0-06`), transcript identical, card `.sel` + dropdown sync, status "✓ Style badli — 2 prompts dobara ban gaye (Machiavelli, bina dobara transcribe)". E. Generate again same audio: guard fires, 0 new transcribes, prompts unchanged. F. Style change during simulated 429 wait (`groqWaitLeft()`=120s): rebuilds to whiteboard, 0 new transcribes. G. Card click → dropdown sync; "Prompts dobara banao" rebuilds to oil, 0 new transcribes, timecodes identical. H. Copy Transcript click: 0 page errors. I. New audio → Generate: `_srcKey` cleared, transcribe count 1→2 (guard does not over-fire), windows/prompts rebuilt. NOTE: probe ran on MD5s `afe636e6…`/`a1e9f516…` (pre-P11b); P11b touched only `apexCropOpen` (Settings photo flow) — P7 code untouched since, results stand for current files.

## 14. EVIDENCE FILES — PROBLEMS #3–#7 (added 2026-11-29 00:39–00:58 PST)
- `~/workspace/r41-diag/probe-p3456.js` — combined live probe: P3 click flows, P4 measurements,
  P5 overlay drag/resize simulation, P6b media-item count.
- `~/workspace/r41-diag/live-probe-p3456-result.json` — P3/P4/P5/P6 results (7 stages).
- `~/workspace/r41-diag/probe-p3456b.js` — follow-up probe: P4 row-layout dump (spanW 0),
  clean P6b count, choice-click aftermath.
- `~/workspace/r41-diag/live-probe-p3456b-result.json` — follow-up results (spanW 0, spanH 259,
  22 buttons + 4 inputs, 0 imgs; list vanishes after choice click when Audio opened first).
- `/tmp/r41-p7-control.js` + `~/workspace/r41-diag/live-probe-p5-control.json` — media-first
  control probe: list survives the Overlay choice (proves the stale-closure mechanism).
- Screenshots: `p3-audio-panel.png` (lying "A2 Music layer is now on the timeline" toast),
  `p4-libraries.png`, `p4-music-row.png`, `p5-overlay-before.png`,
  `p5-overlay-after-drag.png`, `p6b-media-item.png`.
- Test media (regenerated, /tmp): `/tmp/r41-p2-test.wav` (10 s sine), `/tmp/r41-overlay-test.mp4`
  (3 s testsrc, 320×180).
- **P5 sub-point evidence (added 2026-11-29 01:09–01:30 PST):** `~/workspace/r41-diag/probe-p5b-framecutcrop.js` + `live-probe-p5b-result.json` (frame: corner/shape/drag/resize all live-pass; row-Split first-run no-op was a probe playhead error, corrected by retest) + `probe-p5b-retest.js` + `live-probe-p5b-retest.json` (clean: row Split 1→2 parts, `srcOffset` 1.5; tlTrim trims Scene 2 only, extra unchanged) + screenshots `p5b-overlay-before.png`, `p5b-frame-after.png`, `p5b-split-after.png` (circle overlay at 60% + "Overlay size: 60%" toast visible). Asar verified fresh via `@electron/asar` library API from `dist/win-unpacked/resources/app.asar` (Admin 2,536,515 B MD5 `085103ca…`, Team 2,461,537 B MD5 `88ec839a…` — both == live source == freeze); scratch extracts `/tmp/asar-r41-p5b-index.html`, `/tmp/asar-r41-p5b-team-index.html`.

## 15. PROBLEM #9 — HAR RENDER JOB KA ALAG EXPORT CIRCLE (user 2026-11-29 01:18 PST)

### User's ask
- Details panel, project "Doctor Reveals The #1 Best Fruit to Eat for Heal", 2 scenes, 16:24:
  "jb pehla project ko ready krke render kare to uska circle aata hai, waise dusra project render
  kre to uska bhi circle uske niche aana chahiye — ya jo ss diya hai us taraf alag se chalte rahe,
  bas show hona chahiye, dono, 3no ya 5 paancho project, unke time k saath."
- Matlab: har render job ka APNA circle/row — stacked, ek ke neeche ek, har ek me project naam +
  progress % + time (elapsed/remaining) + state (rendering/queued/done). Side panel wali taraf
  alag-alag chalte rahenge, 2, 3 ya 5 projects tak.

### Diagnosis (source + code read, 2026-11-29 01:19 PST — build coordinator)
- **Aaj ka circle EK hi hai (aggregate nahi — ACTIVE job ka):** `#exportCircle` (Admin line 738,
  fixed right:18px top:96px, 64px) sirf rendering job dikhata hai (ya jobs[0] agar koi rendering
  nahi) — pct + label + short name. `updateExportQueueUI()` (Admin ~8356) me `active||jobs[0]`
  select hota hai; baaki queued jobs ka circle kabhi nahi banta.
- **Queue:** ONE BY ONE (1 ffmpeg at a time), max 5 jobs (`enqueueExport` — `queueActiveCount()>=5`
  to toast "Max 5 exports at once"). Dusra render start karne par queue hota hai, block nahi —
  `pumpExportQueue()` pehla queued job tab start karta hai jab koi rendering nahi.
  Har job snapshot leta hai (name/images/duration/audio) — project switch karne par galat
  render nahi hota.
- **Per-job progress maujood hai:** job fields `id/name/status/pct/renderURL/outPath/error`;
  `pct` update hota hai `startRender` (~line 8960 `job.pct=Math.min(99,...)`) aur
  `startFastRender` (~line 9214) me. **Time NAHI hai:** job par koi `startedAt`/`elapsed`/
  remaining field nahi — time dikhane ke liye naye fields chahiye.
- **Panel ALREADY lists all jobs:** `#exportQueueRows` me har job ki row (naam + chip + progress
  bar + % + Cancel/Save/Show/Dismiss) — lekin panel sirf circle/header click par khulta hai.
  User ko circles side par chahiye, panel khole bina.
- **Auto-hide aaj:** `EXPORT_CIRCLE_HIDE_MS=5000` — circle last job ke 5s baad hide hota hai;
  job `S.renderJobs` me rehta hai (Save/Download panel se reachable rehta hai).

### Fix plan (BUILD phase me — NOT applied yet)
1. **Job timing fields:** `enqueueExport` me job par `startedAt:null`; `pumpExportQueue` me
   status→rendering par `startedAt=Date.now()`; `exportJobDone` me `doneAt=Date.now()`.
   Helper `fmtEqTime(ms)` → `mm:ss`.
2. **Single circle → STACK:** `#exportCircle` ki jagah container `#exportCircles` (fixed, wahi
   corner, ek unit ki tarah draggable, wahi localStorage key `apexExportCirclePos`): har job
   ka apna mini-circle (max 5), stacked ek ke neeche ek — conic-gradient pct + short project
   naam + % + elapsed `mm:ss` (rendering job par pct>=5 ho to ETA `~mm:ss` bhi) + status label.
   Queued = grey "Queued", done = `100% ✓`, failed = red `✕`.
3. **Click behaviour:** kisi bhi circle par click → Exports panel khulta hai (aaj jaisa).
   Header `⬇ Exports` button unchanged (panel toggle).
4. **Panel rows:** har `#exportQueueRows` row me elapsed time bhi dikhao (circle se consistent).
5. **Auto-hide decision (likha hua faisla):** POORA stack last job ke 5s baad hide hota hai
   (wahi `EXPORT_CIRCLE_HIDE_MS` rule, R36) — jobs `S.renderJobs` + panel me rehte hain
   (Save/Download header Exports button se reachable). Rationale: render chalte waqt circles
   dikhte hain; done ke baad panel rows kaam karti hain; permanent stack sessions bhar pile
   up hota. **User ka flow nahi tootta:** naya render timer clear karke stack wapas lata hai.
6. **Code changes (Admin + Team same):** `updateExportQueueUI()` ka circle part rewrite
   (per-job circles build karna, purane `exportCirclePct/Lbl/Name` IDs hatana — references
   ~8377–8379 update karna); `positionExportPanel()` stack container se anchor; `initExportCircle()`
   drag stack container par; CSS: `#exportCircle` → `#exportCircles` stack (column, gap 8px,
   har circle 64px, naam chip left).
7. **Regression (permanent, live probe):** 2–3 jobs queue me render karo → 2–3 circles stacked,
   har ek ka apna pct + time, progress badhta hai, done par `100% ✓`, sab done ke 5s baad stack
   hide, panel rows me time dikhta hai, stack drag karne par saare circles saath move hote hain,
   header Exports button se panel khulta hai. Team same.
8. **Team:** export block lines alag hain — apply karne se pehle Team ke `enqueueExport` /
   `updateExportQueueUI` / `initExportCircle` lines verify karo.

**✅ VERIFIED — P9 PASS (live probe 2026-11-29 ~02:55 PST, `probe-p9-verify.js`, results `live-probe-p9-verify.json` / `live-probe-p9-verify-team.json`, Admin + Team, 0 page errors — REAL render path):** A. Setup: all functions present (`enqueueExport`, `pumpExportQueue`, `exportJobDone`, `updateExportQueueUI`, `fmtEqTime`, `eqJobElapsed`, `eqJobEta`, `startRender`); old `#exportCircle` absent, `#exportCircles` present; `fmtEqTime(65000)="01:05"`, `eqJobEta` null at pct 4/queued, 10000 ms at pct 50 after 10s. B. Enqueue 3 jobs (tiny 2-scene/4s projects): all accepted; job 1 rendering, jobs 2–3 queued; **3 stacked circles** (tops 96/168/240px), job 1 gold conic `6% · ~00:06`, queued grey `0% / Queued / 00:00`. C. Real render poll (13×1s): jobs one-by-one via real `startRender` — job 1: 29→55→80→done `100% ✓` (00:04); job 2: 23→48→74→99→done (00:05); job 3: 25→50→76→done (00:04); while one renders others stay 0%; ETA shown whenever rendering pct≥5. D. Done display: all 3 `100% ✓` with distinct elapsed (00:04/00:05/00:04); pcts 12/47/83 render exactly; bumping only job 2 to 55% moves only its circle (`onlyJob2Moved: true`). E. Click (trusted input): circle click opens Exports panel (`S._eqPanelOpen=true`), all 3 rows show `⏱` + Save/Download. F. Drag (−90/+70px): whole stack moves as one unit (left 1069px, top 166px), circles stay stacked, `localStorage apexExportCirclePos` updated, panel stays open. G. Auto-hide: timer armed, after 7s stack hidden, jobs remain in `S.renderJobs` (3, all done), header `⬇ Exports` reopens the panel. NOTE: probe ran on MD5s `afe636e6…`/`a1e9f516…` (pre-P11b); P11b touched only `apexCropOpen` — P9 code untouched since, results stand for current files.

## 16. PROBLEM #8 — ADD MEDIA ME SIZE DEKHO TO TRANSITIONS KHUL JATA HAI — ROOT CAUSE CONFIRMED, FIX APPLIED 2026-11-29 01:22 PST

### Symptom (user 01:12 PST, screenshot)
- Editor > Add Media panel me kisi item ki size/details dekhte waqt left panel "Transitions & Cuts" ban jata hai (RANDOM toggle ON, This Scene Only / All Scenes, Slow Fade selected) — jabki user Add Media me tha.

### Root cause — CONFIRMED: P5 §11b wala hi stale-closure bug (ALAG cause nahi hai)
- Admin `index.html` line 8138: `if(!sp._exBound){sp._exBound=true;` — `#edSide` par do delegated listeners (click line 8139, input line 8154) sirf PEHLI `wireSide()` call par bind hote hain. Unke closures us waqt ka `key` (pehle khula panel) capture kar lete hain.
- `wireSide(key)` har `refreshPanel(key)` se call hota hai, lekin `_exBound` guard ki wajah se listeners dobara bind nahi hote — captured `key` hamesha pehla khula panel rehta hai.
- Delegated handlers ke andar `refreshPanel(key)` calls: click handler lines 8140–8152 (mode / layer / del / pos / shape / choice / hide / lock / corner) + input handler ke LOCKED branches lines 8155–8158 (size / op / y / vol — sirf `if(it.locked)` branch me). Direct listeners (data-effect, data-trans, data-color, data-align, data-cap-size, data-cap, data-trans-scope, data-fx-scope, spClearSceneTrans/Fx, lines 8122–8136) har `wireSide` par fresh bind hote hain — unka `key` current hota hai, isliye woh sahi hain; sirf do delegated listeners stale hain.
- `refreshPanel('transitions')` pure code me 0 baar hai — Transitions sirf captured `key` se khul sakta hai. Panel state mix-up / galat handler / koi aur listener — sab reject (grep 0 matches + probe control).
- State mismatch ka proof: switch ke baad title "Transitions & Cuts" lekin `openPanel==='media'` aur Media rail button active rehta hai (probe-p8b JSON). Matlab panel content galat render hua, panel state nahi badla.

### Live Electron probe — A/B (Admin, real render; `probe-p8-switch.js`, `live-probe-p8-result.json`)
- Run A (transitions-first → media → trigger): 7/7 trigger interactions ne panel Transitions me badla — Lock 1/1, Hide 1/1, Delete 1/1, shape 1/1, choice (Overlay/Main/Cut) 1/1, volume-input 1/1, locked-size-input 1/1. Har baar title "Transitions & Cuts", openPanel='media', activeRail='media', listPresent=false.
- Run B (media-first control, same triggers): 0/7 switch — title "Media" hi raha.
- Switch NAHI karte: size slider click/input UNLOCKED item par (2/2 no-switch — unlocked path me `refreshPanel` call hi nahi hai, sirf value label + `applyExtraMedia`), "Added" row par plain click, empty panel par click.
- User ke "size dekhne" ka exact click screenshot se nahi pata chalta — lekin size slider ka LOCKED-branch path (line 8155: `if(it3.locked){toast('Layer is locked — unlock 🔒 first');refreshPanel(key);return;}`) 1/1 switch karta hai, aur Lock/choice/shape/hide/delete/volume paths bhi. Isliye user ke case me ya to layer locked thi, ya row ka koi aur control click hua tha — dono hi isi bug se Transitions kholta hai. Fix sab paths ko ek saath cover karta hai.
- Visual proof: `p8d-lock-switch-visible.png` — user ke screenshot jaisa hi: left panel "Transitions & Cuts" (RANDOM, This Scene Only / All Scenes, Slow Fade selected) + Media rail button gold/active + toast "🔒 Layer locked — it cannot move or be edited". (p8b/p8c screenshots stale compositor frame the — panel dikha nahi; p8d me `scrollIntoView` + window-size nudge se fresh frame liya gaya. DOM state hi authoritative hai; rect diagnostic `/tmp/p8c-check.js`: panel x=-14 y=208 w=312 h=664, display block, visibility visible.)

### Source proof (live + freeze + shipped-exe asar)
- Live Admin `index.html` MD5 `085103ca…` == r40 freeze == shipped-exe asar fresh 7za extraction (`r40-audit/root-admin.asar`): `_exBound` 1 instance (line 8138), `refreshPanel(key)` sirf delegated handlers + direct listeners me, `refreshPanel('transitions')` 0.
- TEAM: same bug, same mechanism — Team `index.html` line 7498 `if(!sp._exBound)`, `wireSide` line 7477, `refreshPanel` line 7586; asar MD5 `88ec839a…` == live == freeze. Fix dono builds me chahiye.

### Fix plan — ✅ APPLIED 2026-11-29 01:22 PST (build go-ahead ke baad)
1. Admin `index.html` — delegated click listener (lines 8139–8153) ke andar ke SAB `refreshPanel(key)` → `refreshPanel(openPanel)` (mode/layer/del/pos/shape/choice/hide/lock/corner branches).
2. Admin `index.html` — delegated input listener (lines 8154–8159) ke LOCKED branches ke `refreshPanel(key)` → `refreshPanel(openPanel)` (size/op/y/vol).
3. Team `index.html` — same do listeners (wireSide block lines 7477–~7520, `_exBound` line 7498) me same change.
4. `openPanel` scope me already available hai (same file me `if(openPanel==='audio')refreshPanel('audio')` use hota hai) — koi naya state nahi chahiye. Direct listeners (lines 8122–8136) ko CHHEDNA NAHI — unka `key` current hai.
5. Alternative (NOT recommended): `_exBound` guard hatao + har `wireSide` par rebind — zyada churn, double-bind ka risk. `openPanel` wala fix minimal hai (sirf delegated handlers).
6. Dono builds ke live source + freeze source me IDENTICAL change lagao (freeze = r40 baseline; build coordinator freeze se build karta hai).
   — NOTE: r40 freeze ko mirror NAHI kiya gaya (freeze G10 baseline hai, pristine rehta hai);
   fix sirf LIVE Admin/Team sources me laga hai, jahan se v1.0.12 build hoga.

**Applied via `~/workspace/r41-diag/r41-fix-p8.py` (block-scoped, exact-count asserts):**
Admin block lines 8142–8164 (P3 ke +4 lines ke baad): 13/13 `refreshPanel(key)` →
`refreshPanel(openPanel)` (click handler 9 + input LOCKED branches 4 — diagnosis ke "10" se zyada
nikle kyunki click handler me 9 the, 6 nahi; line numbers P3 ke baad +4 shift hue). Team block
lines 7502–7524: 13/13. Block ke bahar 32 `refreshPanel(key)` baaki hain — direct listeners,
sahi hain, chhede nahi. `_exBound` guard rehta hai. MD5s after fix: Admin
`ad122fe20c2f4eabd122fb94ca465fce`, Team `33b54831499e838b7118717acc0fe291`.
**Yahi fix P5 §11b wala stale-closure bhi cover karta hai (same 13 calls, same block).**
Regression test (upar) fix ke baad live probe se chalana hai — verification pass me.

**P8b — `refreshPanel(null)` guard (found by Pass-1 re-run probe, fixed 2026-11-29 ~02:45 PST):**
P8 fix ne ~15 delegated handlers ko `refreshPanel(openPanel)` par badla, par `refreshPanel(key)`
me koi guard nahi tha — `openPanel==null` (panel closed) par `PANELS[null].title` TypeError
throw karta hai. Re-run probe me 6 console TypeErrors (7/9 actions recheck me throw karte hain).
Real mouse se reachable NAHI hai (hidden panel par click nahi ho sakta), par delegated handler me
uncaught exception genuine gap hai. Fix `r41-fix-rpnull.py`: `refreshPanel` ke top par
`if(!key||!PANELS[key])return;` (dono builds, 1 line each, code behaviour otherwise unchanged —
invalid key par aaj bhi throw se pehle kuch useful nahi hota). Re-run `probe-p8-size.js` after fix:
**0 TypeErrors** (sirf CSP warnings), 0 switches, pageErrors []. MD5s after fix: Admin
`afe636e66e709a87dad3b3dd4902dc37`, Team `a1e9f5162eff74adae96eadf8db01b6d`.

### Regression test (permanent, live probe — fix ke baad compulsory, ship se pehle green hona chahiye)
1. Transitions-first → Media → har trigger (Lock, Hide, Delete, shape, choice, volume, locked-size, unlocked-size) → title hamesha "Media" rahe, openPanel='media', listPresent=true.
2. Media-first → same triggers → title "Media" (control).
3. Audio-first → Media → Lock click → title "Media" (kisi bhi pehle panel se switch nahi hona chahiye).
4. Transitions panel ka apna kaam na toote: Transitions kholo → transition pick karo → preview/export par apply ho (direct listeners untouched ka proof).
5. Team app me same 1–4.

### Evidence files
- `~/workspace/r41-diag/probe-p8-switch.js` + `live-probe-p8-result.json` (Run A/B, 7 triggers + negatives)
- `~/workspace/r41-diag/probe-p8b-switch.js` + `live-probe-p8b-result.json` (clean A/B: afterTrans/afterMedia/afterLockClick)
- `~/workspace/r41-diag/probe-p8d-shot.js` + `p8d-lock-switch-visible.png` (VISUAL PROOF)
- `~/workspace/r41-diag/p8c-after-lock.png` (stale frame — reference only, visual proof nahi)
- `~/workspace/r41-diag/p8c-after-lock.png` (stale frame — reference only, visual proof nahi)
- `/tmp/p8c-check.js` (rect diagnostic)

## 17. ADDITION 1 (P10) — ADMIN APP "STRONG" — CONCRETE WEAKNESS LIST + "STRONG" DEFINITION + FIX PLAN

### Scope
- User order 2026-11-29 01:11 PST: "admin app ko strong banaye thoda". Vague → concrete: Admin app
  me aaj kya-kya kamzor hai, P1 (blank panels, §2/§5) ke ALAWA. Koi feature invent nahi kiya —
  sirf jo toota/kamzor hai, wahi pakda hai. Sources: live Admin `index.html`
  (`~/workspace/your_files/apex-admin-build/`, MD5 `085103ca…` == r40 freeze == shipped-exe asar)
  + Team `index.html` (cross-check) + 4 live Electron probes (A/B/C/D) + Team photo probe.
- **Diagnosis complete 2026-11-29 ~01:30 PST. Fix NOT applied (HOLD — diagnosis only).**

### "Strong" ka matlab (definition — fix isi ke hisaab se hoga)
1. **Koi silent fail nahi:** har save/write path fail hone par user ko status span me error dikhe
   AUR success toast/status NA aaye. Success message sirf tab jab write sach me confirm ho.
2. **Har IPC save `res.ok` check kare:** `api.*Save*` ka result check kiye bina "saved" na kahe.
3. **Save path par empty catch nahi:** `catch(e){}` / `.catch(function(){})` save paths se hatao;
   benign guards (audio play, JSON.parse, localStorage read) reh sakte hain.
4. **Har mutating action ke baad feedback:** har button click ke baad status span ya toast me
   saaf result (success ya error) — blank status nahi.
5. **CSP set:** Electron security warning band (hardening).
6. **FileReader errors visible:** har FileReader ke paas `onerror` ho.

### VERIFIED STRONG — ye sab kaam karta hai, isko "fix" mat karo
| # | Cheez | Live proof |
|---|-------|-----------|
| S1 | 6 Settings panels render + 46 buttons execute, 0 page errors | probe A (P1 override ke saath): heights 572–1541, text 519–2194 chars/panel |
| S2 | Key empty-validation (Groq/Pexels/Pixabay/Resend) | probe C: "Paste your Groq API Key first" / "Paste your Pexels API key first" / "Paste your Pixabay API key first" / "Paste your Resend API key first" (inputs load par EMPTY — stub v2 se prove) |
| S3 | Eye toggles (ghKey, resendKeyInput) dono taraf | probe A |
| S4 | Profile save / name / password validations | probe A: empty name → "Enter a name first."; save OK → "Profile saved."; empty pw → "New password must be at least 8 characters."; mismatch → "New and Confirm passwords do not match." |
| S5 | OTP verify flow | probe B: verifyBtn → otpBox display block (h 88), otpConfirmBtn visible → badge "Gmail Verified", toast "Gmail verified ✓" |
| S6 | Approvals: pending row render + Approve | probe C (stub v2, 1 pending): row "Test User / @testuser · Worker / time / ✓ Approve / ✕ Reject" → click Approve → status "Approved @testuser — they can log in now." |
| S7 | Usage boxes | probe C: This PC "12 LAUNCHES / 2 PCS (LOCAL)"; All PCs "5 UNIQUE PCS / 3 LAUNCHES TODAY / Oil Painting TOP STYLE (7) / table pc-… @ibrahim312 4 ACTIVE" |
| S8 | Notify validation | probe B: teamNotifySend (kuch select nahi) → "Select at least one member first." |
| S9 | Update check + update-available + Download | probe D (stub v3, configured:true): box "Current version: v1.0.11 · Latest version: v9.9.9 — update available. What's new in v9.9.9: Probe change 1, Probe change 2"; dlBtn display flex (hidden class hata); click → status "Downloaded — new version is opening now.", toast "✓ New version downloaded — opening now." |
| S10 | Login gate session-driven | probe C: `teamAuthStatus().loggedIn===true` → gate display none, mainView block (h 1414), secHome block (h 1200). Probe A/B me gate visible tha kyunki temp profile me session nahi tha — **ye bug nahi, by-design hai** (gate code line 10488: `if (s && s.loggedIn) unlockApp(s);`) |
| S11 | PIN row conditional | Line 10157: `if(info&&info.pinSet)` tabhi `pinRow` dikhe — bina PIN ke hidden rehna by-design hai |
| S12 | Team photo upload | Team probe: 800×600 PNG → img block, src `data:image/png;base64,…` (3,638 chars), status "Photo saved on this PC."; oversize → "Photo is too large…" + avatar unchanged |

### WEAKNESSES — concrete list (file/line + proof)
**W1 — Silent save: `saveAdminProfile` / `saveRules` fail dabate hain (HIGH)**
- Admin line 9418: `function saveAdminProfile(p) { try { localStorage.setItem(PROFILE_KEY, JSON.stringify(p)); } catch (e) {} }` — catch khaali hai.
- Admin line 9596: `function saveRules() { try { localStorage.setItem(RULES_KEY, JSON.stringify(window._apexRules)); } catch (e) {} }` — same.
- Callers success dikhate hain bina check kiye: line 9454 (profile save → toast "Profile saved."),
  line 9471 (photo set → toast "Photo updated."), line 9507 (Gmail verify → badge + save).
- **Asar:** localStorage fail ho (quota full — bada photo dataURL hi quota kha sakta hai — ya
  storage blocked) to user ko "saved" dikhega, restart par profile/photo gayab milega. Koi error
  nahi dikhega. Yehi class Team me bhi hai (Team `catch(e){}` 206×; key saves
  `try{ localStorage.setItem(...); }catch(e){}` lines 2218/2339/2377/2400/2541/2558).
- Fix: `saveAdminProfile`/`saveRules` boolean return karein (true/false); caller false par status
  span me "Could not save — try again." dikhaye aur success toast NA de. localStorage write ke
  baad read-back verify karein (getItem == set value).

**W2 — Key saves fire-and-forget, status phir bhi "saved" kehta hai (HIGH)**
- Lines: Groq save 3762 (`saveGroqKey(k).catch(function(){});`), 3798/3827 (Key 2),
  3858/3887 (Key 3/4/5 loop); HeyGen 2939; Gemini 2977; Pexels/Pixabay generic 3141;
  Resend 3181; clear*Key variants 2944/2982/3146/3186 — sab `.catch(function(){})`.
- Test handler success message save ke result ko check kiye bina set karta hai (e.g. Groq test:
  "✓ Key is correct — connected to Groq (HTTP 200). The key is saved too — it stays after
  refresh."). Electron-store write fail ho to key restart par gayab — user ko pata nahi chalega.
- Fix: save promise ka result await karo; `res.ok` false ho ya reject ho to status me
  "Key correct, but could not be saved — try again." dikhayo; success message sirf save-ok par.

**W3 — No CSP (MEDIUM — hardening)**
- Har live probe me console error: "Electron Security Warning (Insecure Content-Security-Policy)
  … This renderer process has either no Content Security Policy set or a policy with
  'unsafe-eval' enabled." — 4/4 probes me aaya, 0 page errors ke saath.
- Fix: `main.js` me `session.defaultSession.webRequest.onHeadersReceived` se CSP header set karo
  (`default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: https:; connect-src 'self' https:;` — exact policy build-time verify karni hai, inline
  scripts/styles ki wajah se `'unsafe-inline'` zaroori ho sakta hai; policy lagane ke baad poora
  app dobara probe karna hai — CSP todta hai to pehle fail dikhega).

**W4 — Admin photo upload me `rd.onerror` handler NAHI hai (LOW)**
- Admin lines 9453–9470: FileReader ka sirf `onload` hai, `onerror` nahi. File corrupt/unreadable
  ho to kuch nahi hota — na toast, na status (silent). Team me handler HAI (~line 9378:
  `rd.onerror = function(){ teamProfileSetStatus('Could not read that image — try another file.'); }`).
- Fix: Admin me wahi ek line jodo (Team wali copy).

**W5 — Photo size limit hard reject, koi remedy nahi (MEDIUM — P11 se juda)**
- Dono builds: dataURL >1,000,000 chars (~750 KB) ho to sirf toast "Photo is too large — pick a
  smaller image (under ~750 KB)" aur photo unchanged (probe A + Team probe se prove). User ke
  paas andar hi resize/compress/crop ka koi rasta nahi — bahar jaakar photo chhoti karni padti hai.
- Fix: P11 (crop, §18) ke saath — crop modal me hi downscale karo (canvas se max 512×512 JPEG
  ~quality 0.85), to 1 MB limit kabhi cross hi na ho. Crop na bhi ho to bhi auto-downscale karo.

**W6 — Status-span feedback inconsistent + stale toast (LOW)**
- Probe B: `teamApprovalsRefresh` click ke baad `teamApprovalsStatus` blank rehta hai ("") —
  refresh hua ya nahi, user ko pata nahi chalta (list render hoti hai, par koi confirmation nahi).
- Probe A note: toast column stale ho jata hai — purana message ("Test OTP sent — check your
  Gmail.") agle clicks ke baad bhi pada rehta hai.
- Fix: har mutating/refresh action ke baad apna status span update kare ("Refreshed — N pending
  requests." / "No pending requests."); toast har naye action par replace ho (ya 5s me auto-clear).

**W7 — Empty-catch volume (INFO — audit note, alag se fix nahi)**
- Admin: 59× `.catch(function(){})` + 238× `catch(e){}` + 0× bare `catch {}` (fresh grep count;
  pehle ka "329" wala count superseded — looser grep tha). Team: 50× + 206×. 23 localStorage
  write sites Admin me.
- Zyadatar benign guards hain (audio `.play().catch`, JSON.parse, `S.*` assignments, `actx.close`,
  `renderCleanup`). Sirf SAVE paths (W1/W2) risky class hain — unhi ko fix karo, baaki 200+ ko
  chhedo mat (regression risk, G13).

### Fix plan — ✅ APPLIED 2026-11-29 ~01:52 PST (`r41-fix-p10-savepaths.py` W1/W2/W6 + `r41-fix-p10-csp.py` W3; W4/W5 P11 se) + VERIFIED live 2026-11-29 ~02:50 PST
1. W1: `saveAdminProfile` + `saveRules` boolean return + read-back verify; callers (9454/9471/
   9507) false par error status, success toast band. Team me same pattern jahan profile/rules
   save hote hain.
2. W2: key save/test handlers me save promise await + `res.ok` check; fail par "saved" message
   ke bajaye error status. Lines 3762/3798/3827/3858/3887/2939/2977/3141/3181 + clear variants.
3. W3: CSP header `main.js` me; policy verify + full re-probe.
4. W4: Admin photo handler me `rd.onerror` (1 line, Team ~9378 se copy).
5. W5: P11 crop modal (§18) me auto-downscale (max 512×512, JPEG q0.85); crop ke bina bhi
   oversize photo auto-downscale ho (reject ke bajaye).
6. W6: approvals refresh + baaki refresh actions me status-span update; toast auto-clear (5s).
7. Team me W1/W2/W4/W5/W6 ke same-class fixes (Team save paths alag lines par hain — build me
   Team ke liye alag grep karke line numbers confirm karo).

### Verification standard (fix ke baad, ship se pehle — live Electron probe se)
1. localStorage full/blocked simulate karo (stub `localStorage.setItem` ko throw karwao) → profile
   save + photo set par status me ERROR aaye, success toast NA aaye; normal case me "Profile
   saved." wapas aaye.
2. Key save IPC fail simulate karo (stub `saveGroqKey` → `{ok:false}` / reject) → test ke baad
   status "could not be saved" dikhe, "stays after refresh" NA dikhe.
3. Har Settings panel ka full sweep dobara (probe A jaisa, 46 buttons) — 0 page errors, har action
   ke baad status/toast present.
4. CSP ke baad app kholo → security warning GAYAB + saare panels/buttons kaam karein (CSP ne
   kuch toda to nahi).
5. FileReader error simulate karo → Admin me "Could not read that image" status aaye.
6. Oversize photo (1.9 MB) → crop modal me downscale ho kar SET ho jaye (reject nahi).
7. Approvals refresh → status "Refreshed — N pending" dikhe.
8. G13: harness + G10 + asar + 8 checkers dobara green (koi regression nahi).

**✅ VERIFIED — P10 PASS (live probe 2026-11-29 ~02:50 PST, `probe-p10-verify.js` + `stub-preload-p10.js`, result `live-probe-p10-verify.json`, 0 page errors):** Static (dono builds): CSP policy string §17 ke barabar, count 1 per `main.js`; `unsafe-eval` 0; `session` destructure me; `apexApplyCsp` def 1 / call 1; eval/`new Function`/string-setTimeout audit 0 (4 files); toast 5s; W1 boolean + read-back; W2 fail message 13× Admin / 11× Team, 0 fire-and-forget `saveGroqKey`; W4 `rd.onerror` dono photo handlers me; W6 approvals flag ×7. Live (Admin): localStorage-throw par profile save → toast "Could not save — try again.", stored profile unchanged, NO "Profile saved."; key saves IPC `{ok:false}`/reject/localStorage-throw par "Key correct, but could not be saved — try again." (Groq/Pexels/Resend same pattern); approvals Refresh → 3s countdown phir status "Refreshed — 1 pending request."; toast 0.3s visible → 5.9s hidden (5s auto-clear confirmed). **Notes (not fails):** (a) guarded CSP call `createWindow()` me 2nd statement hai (`apexUsage()` ke baad, `new BrowserWindow` se pehle) — functionally correct, CSP window creation se pehle apply hota hai; (b) probe output me CSP console warning abhi bhi aata hai — EXPECTED (probe index.html directly load karta hai, main.js headers ke bina); live CSP header sirf main.js launch se verify hota hai. Groq Test button live nahi chalaya ja saka (real Groq network + valid key chahiye) — uska fail message statically verified hai.

### Probe-history correction (important — galat conclusion se bachne ke liye)
- **Probe B ki key-panel "success" messages STUB ARTIFACT the, app ka proof nahi:** stub v1 ke
  `get*Key` methods object return karte the (`{ok:true,…}`); load code `if(k){ inp.value = k; }`
  (lines ~9295–9315) ne inputs me "[object Object]" bhar diya, isliye empty-click test "pass"
  dikha. Stub v2 (`get*Key` → `null`) se sahi result aaya: inputs EMPTY + validation messages
  sahi hain (probe C). **Probe B ke groq/pexels/resend/pixabay "✓ correct" status ko kabhi
  evidence ke roop me use mat karo.**
- **Probe A/B ka `mainViewVisible:false` NO-SESSION artifact tha, bug nahi:** temp profile me
  session nahi tha → login gate up → mainView display none. Probe C (logged-in session) me gate
  hidden + mainView block (h 1414) + secHome block (h 1200). Gate by-design hai.
- **Probe C ka update Download button hidden rehna STUB ARTIFACT tha:** stub v2 ke checkUpdate
  me `configured` field nahi tha → `apexFillUpdateBox` ne `!r.configured` branch li (button hide).
  Probe D (stub v3, `configured:true` + `downloadUrlAdmin`) me poora path kaam karta hai.
- **Approvals Approve ke baad row ka rehna STUB ARTIFACT hai:** stub static list return karta hai
  (approve ke baad bhi wahi 1 pending), isliye row dobara render hui; app ka approve path status
  se prove hota hai ("Approved @testuser — they can log in now."). Row-removal live test ke liye
  stateful stub (ya real Worker) chahiye — verification me note karo, app weakness mat kaho.
- **Approvals list empty read (`innerText ""`) EXPECTED empty state hai:** empty pending par code
  `list.innerHTML=''` karke `#pendingEmpty` element dikhata hai (line ~9924) — list ka khaali
  hona bug nahi hai.
- **Usage "n/a" GALAT SELECTOR tha:** sahi ids `#apexUsageBox` / `#apexCentralUsageBox` hain
  (lines 1001/1009) — probe C me dono render hote hain.

### Evidence files
- `~/workspace/r41-diag/probe-p89-admin.js` + `live-probe-p89-admin-result.json` + `p9-admin-photo-after.png` (probe A: 46-button sweep, 0 page errors, photo set 3,638 chars)
- `~/workspace/r41-diag/probe-p89b-admin.js` + `live-probe-p89b-admin-result.json` (probe B: status spans, OTP flow, notify validation — key "success" messages STUB ARTIFACT, upar dekho)
- `~/workspace/r41-diag/probe-p89c-admin.js` + `live-probe-p89c-admin-result.json` (probe C: stub v2 — logged-in load, keys validation, approve flow, usage boxes, update check; dlBtn hidden = stub artifact)
- `~/workspace/r41-diag/probe-p89d-admin.js` + `live-probe-p89d-admin-result.json` (probe D: stub v3 — update-available path FULLY WORKS)
- `~/workspace/r41-diag/stub-preload.js` (v1 — FLAWED: get*Key object return karte the; dobara use mat karo)
- `~/workspace/r41-diag/stub-preload-v2.js` (v2 — get*Key null, logged-in session, 1 pending, usage stats)
- `~/workspace/r41-diag/stub-preload-v3.js` (v3 — v2 + checkUpdate configured:true + downloadUrlAdmin)
- Test images: `/tmp/r41-test-photo-800x600.png` (2,711 B), `/tmp/r41-test-photo-over.png` (1,893,370 B), `/tmp/r41-test-photo-big.png` (5,769,334 B)

## 18. ADDITION 2 (P11) — PROFILE PHOTO CROP + SET — CURRENT FLOW + FIX PLAN

### User order
- 2026-11-29 01:11 PST: "Admin app me jab apni profile lagaye to usko CROP aur SET karne ka
  option bhi dena" — Admin Settings > Profile section me photo lagate waqt CROP + SET mile.
- **Diagnosis complete 2026-11-29 ~01:30 PST. Fix NOT applied (HOLD — diagnosis only).**

### Current flow — ADMIN (live source + live probe)
- Trigger: Profile panel me `adminProfileAvatarBtn` ("Change Photo") → hidden
  `adminProfileAvatarInput` (accept image/*) → change handler, lines 9453–9470.
- Handler steps (source, verbatim logic): type check png/jpeg/gif/webp (nahi ho to toast "Pick an
  image file (PNG, JPG, GIF or WebP).") → FileReader dataURL → dataURL >1,000,000 chars ho to
  toast "Photo is too large — pick a smaller image (under ~750 KB)" aur photo UNCHANGED → warna
  `p.photo = d; saveAdminProfile(p); renderAdminProfile();` + toast "Photo updated." — **DIRECT
  SET, koi preview nahi, koi crop nahi, koi Set/Cancel nahi.**
- Save: localStorage key `apex_admin_profile` (via `saveAdminProfile`, line 9418 — silent catch,
  §17 W1). Render: `renderAdminProfile()` — `img.src = p.photo`, initials hide; default photo
  bundled `assets/admin-avatar.jpg` (fresh profile me `photoLen: 23` — yehi path hai).
- Gaps: (a) `rd.onerror` handler NAHI hai — FileReader fail silent (§17 W4). (b) Size limit hard
  reject hai — bada photo andar resize nahi hota (§17 W5).
- Live probe (probe A, 800×600 PNG 2,711 B): toast "Photo updated.", localStorage photo 3,638
  chars (`data:image/png;base64,…`), img visible, initials hidden, **cropMentions 0,
  cropButtons []**. Over-limit image (1,893,370 B): "Photo is too large…" + photo UNCHANGED
  (3,638). Text file: "Pick an image file (PNG, JPG, GIF or WebP)."

### Current flow — TEAM (live source + live probe)
- Profile section Team Settings me LAST item hai (line 532, R40-PROF1). Trigger:
  `teamProfileAvatarBtn` → `teamProfileAvatarPick()` (line ~9360: input clear + click) →
  `teamProfileAvatarChosen()` (lines 9365–9383).
- Handler steps: type check → FileReader → >1,000,000 chars ho to status "Photo is too large —
  pick a smaller image (under ~750 KB)" → warna `api.teamProfileSaveAvatar({dataUrl})` IPC →
  ok par `teamProfileCurrent.avatar = dataUrl`, status "Photo saved on this PC.",
  `teamProfileRender()` (img.src = avatar; header avatar bhi update). **Team me `rd.onerror`
  handler HAI** (~line 9378: "Could not read that image — try another file.").
- Save: IPC se main process (electron-store) — photo sirf isi PC par rehti hai, kabhi upload
  nahi hoti. **Direct set — yahan bhi koi preview/crop/Set/Cancel nahi.**
- Live probe (Team probe, stub v2): Settings modal khulta hai (hidden:false, disp:flex);
  **cropMentions 0, cropButtons []**; 800×600 PNG → img block, src len 3,638, status "Photo
  saved on this PC."; oversize → "Photo is too large…" + avatar unchanged (3,638). 0 page errors.
- **Crop ka code dono builds me 0 matches:** `crop` grep — Admin 0, Team 0 (sirf 16:9-video ke
  unrelated comments). Matlab crop feature poori tarah NAYA hai — koi aadha code nahi hai jise
  poora karna ho.

### Fix plan — crop UI kahan aayega, kaise kaam karega — ✅ APPLIED 2026-11-29 ~01:27 PST (`r41-fix-p11.py`) + VERIFIED live (neeche)
1. **Placement — modal (inline nahi):** photo pick karte hi Settings modal ke upar ek chhota
   crop modal khule (z-index Settings modal se upar). Inline crop Profile panel ko bada aur
   messy bana dega; modal me preview + controls saaf rehte hain. Modal ke bahar click ya Esc se
   Cancel (photo unchanged).
2. **Modal contents:** (a) preview — poori image, dark overlay ke saath; (b) crop area — square
   (1:1, kyunki avatar circular 56px + Settings avatar dono square/circle hain) — drag se move,
   corner handles se resize; (c) zoom slider (agar image chhoti ho to bhi frame bhare); (d)
   buttons: **Set** (primary, gold) + **Cancel** (ghost). Set dabane tak kuch save NA ho.
3. **Flow:** file pick → type check (wahi messages) → FileReader → dataURL → **crop modal
   kholo (preview ke saath)** → user area select kare → **Set** → canvas se crop karo (square,
   max 512×512, JPEG quality 0.85 — isse 1 MB limit kabhi cross nahi hoga, §17 W5 bhi solve) →
   dataURL banao → aaj wala save path chalao (Admin: `p.photo = d; saveAdminProfile(p);
   renderAdminProfile();` + toast "Photo updated."; Team: `api.teamProfileSaveAvatar({dataUrl})`
   + status "Photo saved on this PC.") → modal band. **Cancel** → kuch save nahi, purani photo
   waisi ki waisi, modal band.
4. **Oversize handling:** >1 MB file bhi crop modal me khule (reject ke bajaye) — crop +
   downscale ke baad dataURL 1 MB se neeche aayega hi; agar phir bhi upar ho to wahi purana
   "Photo is too large" message dikhao (edge case).
5. **Admin-only ya Team bhi? DONO.** Team Settings me bhi Profile section hai (LAST item) aur
   Team ka photo flow Admin jaisa hi hai — user ne Admin ke liye kaha, lekin Team members ki
   photo bhi wahi direct-set hai. Dono builds me same crop modal code (ek shared function,
   save step alag: Admin localStorage, Team IPC).
6. **Kya NAHI karna:** koi external crop library add nahi karni (bundle size + offline); plain
   canvas + pointer events se crop area banao (app offline bhi chalta hai). Koi server upload nahi
   — photo pehle jaise hi local rehti hai (Admin: is PC ka localStorage; Team: is PC ka
   electron-store). Koi naya permission nahi.
7. **Files to touch (build phase):** Admin `index.html` — photo handler lines 9453–9470 (crop
   modal open karo, direct set hatao) + modal HTML/CSS (Profile panel ke paas) + canvas crop
   function + `rd.onerror` (§17 W4, saath me). Team `index.html` — `teamProfileAvatarChosen`
   lines 9365–9383 + same modal. **G10/CapCut code se koi lena-dena nahi** — Settings-only change.
8. **Regression risk:** crop modal ka code Settings panels ke bahar ho (modal alag overlay) taaki
   P1 wale `section.panel` kills se na takraye — modal `div` ho, `section.panel` NA ho; CSS me
   `display:none` default + `.open` class se show (P1 wale `!important` rules se bache).

### Verification standard (fix ke baad, ship se pehle — live Electron probe se)
1. Admin: 800×600 PNG pick karo → crop modal khule (preview visible, square area, Set + Cancel
   dikhe) → Set dabaye bina kuch save NA ho (localStorage photo unchanged) → Set dabao → photo
   set ho (img visible, toast "Photo updated.") → Cancel path: dobara pick karo → Cancel dabao →
   purani photo unchanged.
2. Oversize photo (1.9 MB) pick karo → crop modal khule (reject NA ho) → Set → photo set ho,
   dataURL <1,000,000 chars.
3. Text file pick karo → "Pick an image file…" message, modal NA khule.
4. Crop area drag + resize karo → Set ke baad saved photo me wahi hissa dikhe (canvas crop
   verify — probe me cropped dataURL ka size/aspect check karo).
5. Team me same 1–4 (save IPC se; status "Photo saved on this PC.").
6. Modal P1 kills se bache: modal `section.panel` NA ho; Settings panels khule hon to bhi modal
   dikhe; modal band karne par Settings wapas sahi dikhe.
7. FileReader error simulate karo → "Could not read that image" status (Admin, §17 W4).
8. G13: harness + G10 + asar + 8 checkers dobara green.

### Evidence files
- `~/workspace/r41-diag/probe-p89-admin.js` + `live-probe-p89-admin-result.json` + `p9-admin-photo-after.png` (Admin photo set, crop 0)
- `~/workspace/r41-diag/probe-p89-team.js` + `live-probe-p89-team-result.json` (Team photo set, crop 0, oversize reject)
- `~/workspace/r41-diag/stub-preload-v2.js` (Team probe me bhi yahi stub — teamProfileGet returns test profile)
- Test images: `/tmp/r41-test-photo-800x600.png`, `/tmp/r41-test-photo-over.png`, `/tmp/r41-test-photo-big.png`

**✅ VERIFIED — P11 PASS (live probe 2026-11-29 ~02:50 PST, `probe-p11-verify.js`, results `live-probe-p11-verify-admin.json` / `live-probe-p11-verify-team.json`, 0 page errors, dono builds):** Static: `apexCropOpen/Set/Close/EnsureDom/Down/Zoom` defs ×1, modal z-400, stage 1:1, 4 handles, zoom 1–3, JPEG q0.85, out clamp 128–512, >1M guard in Set. Live: modal `div` (body child, `section.panel` nahi), SE-resize +40px exact, zoom 1→2 image width exact double, Set → square JPEG expected dims exact (278×278, 512×512, <1M chars; Admin localStorage + "Photo updated.", Team IPC payload len == avatar src len, "Photo saved on this PC."), Cancel/Esc/outside-click → NOTHING saved, oversize 1.9 MB PNG → modal khula (reject nahi), Set → 218,567 chars, text file → "Pick an image file…", modal closed, garbage bytes → "Could not read that image…", modal closed.
**P11b — crop preview geometry bug (probe ne pakda, fixed same session):** `apexCropOpen` ne `st.clientWidth` tab measure kiya jab modal abhi `display:none` tha → 0 → fallback 320, jabki real stage 386px. Box 66.3% (not ~80%), not centered (left gap 32px vs right 98px), image stage cover nahi karta tha (66px black gap), drag S=320 se clamp, zoom 160px par center. Output phir bhi sahi tha (mapping self-consistent) — preview-UX only. Fix `r41-fix-p11b.py`: `m.style.display='flex'` measure se PEHLE (same sync onload task — paint task ke baad hota hai, flash nahi), duplicate display line baad me hatayi. Re-run verify: box **308.8px = 80.0%**, ratioLeft 0.1 (centered), image 514.7×386 `coversStage:true`, drag/resize/zoom/Set sab exact. MD5s after P11b: Admin `8fedfc4ff68bca9c3551936a267e9dfa`, Team `07de2800b56937c4d46cd7d3f61ab164`.

