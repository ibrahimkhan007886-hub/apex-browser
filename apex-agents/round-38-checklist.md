# ROUND 38 CHECKLIST — v1.0.9 (M25 Cancel + Recent · M10 Brand Video · Home Layer 4 · Preset #19 Crimson Renaissance v2 · Timecode v2.2 · M26 Captions + 4 Presets · M27 Transition Apply All · M28 Caption Font Picker · Timecode v2.3 M17)

Date: 2026-11-28. Coordinator: Round 38 coordinator (parent). Workers: W1 Mr Video M25 (cancel + Recent Projects), W2 Mr Studio Pro M10 (brand an outside video), W3 verification sweep (this checklist, G13), W4 build (pending). Implementation of Timecode v2.2 + M26 + M27 + M28 done directly by the coordinator (no extra workers — worker budget used). Final G13 sweep re-run by the coordinator 2026-11-28 ~10:30 PST: harness 364/0/16 GO + ALL focused suites green (see §5). **Timecode Mastery v2.3 (M17) implemented + verified by the coordinator 2026-11-28 ~11:00 PST after the user's 10:34 PST approval ("transcribe PERFECT"); W4 build was HELD for it and awaits the GO below.**
Baseline: Round 37 freeze `~/workspace/apex-freeze-20261126-r37/` (v1.0.8 source). Live sources: `~/workspace/your_files/apex-admin-build/index.html`, `~/workspace/your_files/apex-team-build/index.html`.
Line numbers below are Admin build unless stated; Team is the same code at a small offset (G2 parity verified by the suites).

## 1. USER REPORTS

### M25 — "Cancel this project" (Mr Video)
- User report: "Cancel this project" did not close the editor, and there was no Recent list — the cancelled project never "went to Recent", and reopening Make Video showed the same project.
- Expected: Cancel closes the editor + shows Home + toast, the project is recorded (cancelled), and a Recent Projects list on Home shows cancelled + completed projects; clicking one reopens it. Cancelling must NEVER delete a saved project.

### M10 — "Brand an Outside Video" (Mr Studio Pro)
- User report: dropping an outside video into Studio Pro exported SILENT — the base video's audio was lost (fast-render mix returned null with no voiceover/music; preview #sceneVid stayed muted; overlay cache muted; render seeks restarted at 0).
- Expected: 3rd drop zone → normal Make Video editor opens with the video; base audio present in preview AND in the exported MP4; Add Media video plays with its audio; NO extra layers (no phantom T1/caption layers on a brand project); timeline zoom + cut in the middle removes a part.
- Refinement 2026-11-28 09:27 PST: Add Media → outside video SAME-TO-SAME with audio (audio-disappearing = confirmed user-hit bug, both paths), NO extra layers (video-only → only video layer), timeline ZOOM + cut in the middle to remove useless parts (not given last time), FULL regular APEX Studio editor toolset on imported video.

### Home Layer 4 — Thumbnail Downloader own box
- User order 2026-11-28 09:29 PST: Thumbnail Downloader out of the Support box into its OWN 3rd box — 3 boxes in one row on Home (Social Media Downloader, Support / Live Chat, YouTube Thumbnail Downloader).

### Preset #19 — Crimson Renaissance Oil Painting (RED THEME)
- User order 2026-11-28 09:33 PST: NEW PRESET #19 "Crimson Renaissance Oil Painting" — red theme; 3 reference images (Renaissance oil painting, deep crimson red + gold, period figures, palace/maps/books/crowds, captions REMOVED, no text ever). Lock file `~/workspace/your_files/crimson-renaissance-oil-painting-style-match.txt`.
- LOCKED 2026-11-28 09:36 PST — user approved 3 samples ("bahut perfect"), ordered it fixed + hardened (v2 lock file: red-dominates-every-image, one main subject, expanded negative prompt, prompt template, 6-point generation checklist). Samples in `~/workspace/imagine_media/media-generation-crimson-renaissance-sample-{1,2,3}-*.webp`.
- Accuracy clarification 2026-11-28 09:38 PST: add it INTO THE TOOL so Step 3 prompt generation gives 100% accuracy — every prompt sentence-wise (window sentence verbatim) + Style Match verbatim.

### Timecode Mastery v2.2 — Fix 2c (user 09:59 PST, CORRECTED 10:06 PST, REVISED 10:12 PST)
- REVISED spec (current, supersedes the 09:59 + 10:06 readings): NO object-word guessing — split candidates are CLOSED WORD LISTS ONLY: (a) comma + predicate-start (v2.1); (b) capitalised word after a real pause (v2.1); (c) conjunction "and/but/or/so" + subject pronoun (he/she/it/they/we/you/I/this/that/there). COMPLETENESS CHECK after every split (fail-closed): both halves ≥3s + each half has a subject word + a verb word (closed verb lists) + neither half ends with a hanging word (and/but/or/to/of/in/on/with/a/the) — ANY fail → NO split, window stays whole + flagged. PREFER split points with a real Groq word gap ≥0.35s. Implemented as `midSplit()` in `splitNoPunctUnit` (both builds, byte-identical, md5 `a8ce9899d9791719f65d5e2f47c3cd5d`); `buildWindows` unchanged (`beda296e…`). Verified: `timecode-merge/r38-v22-repro-test.js` 25 checks ALL PASS both builds; r37 repro ALL PASS; timecode-merge 123/123; caption 14/14 (0-diff). Recorded as Mr Audio CHECKLIST M16 + AGENT.md rule 4 (v2.2) + rule 5 version string.
- **APPROVED 2026-11-28 10:34 PST — IN THIS BUILD (Mr Audio M17, see §1 M17 below):** transcribe PERFECT — NO 2-3s windows (image blink, viewer can't study); every window's image prompt must match WORD-TO-WORD. Fix: 5-8s windows (v2.3, MIN 5s). The 3–7s close rule is SUPERSEDED — do not keep both.

### M17 — Timecode Mastery v2.3: 5–8s windows (user goal 2026-11-28 10:28 PST, APPROVED 10:34 PST — IN ROUND 38 SCOPE)
- User goal: transcribe PERFECT — NO 2-3s windows (image blink, viewer can't study); every window's image prompt must match WORD-TO-WORD (diagram/character/style relatable). Fix: MIN 5s / MAX 8s. Close at first full stop after 5s; short sentence merges with next until ≥5s; >8s sentence → comma-split (predicate-start); no-comma → pause/capital; >10s → middle check per REVISED M16 (closed lists only, NO object guessing, completeness check, fail = whole + flagged); captions 0-diff.
- HARMS-CLEARED (user: "jo nuksan ho skta hai is se usko clear kr dijiye"): (1) merged window's prompt carries BOTH sentences VERBATIM, image = COMBINED scene of both (main visual from the longer sentence); (2) combined-scene prompt + word-exact captions in sync + slow Ken Burns motion, so the image never lags or feels static; (3) slow Ken Burns motion + slow Fade transition as DEFAULT; (4) old projects keep working as-is with old windows (no forced change; re-transcribe only when the user wants it).

### M26 — Caption Focus (user order 2026-11-28 10:00 PST)
- User: "caption ka pura focus krna, caption bilkul audio se match krte chlna chahiye, or free caption, or agr apki najar me ho simple or alag theme me to aap apex studio pro ya fir make video wale sb me add kr dena."
- (a) Audio-exact: captions ONLY from real Groq word timestamps (`S.allWords` → `buildCapChunks`); window splits/merges NEVER change caption times (0-diff). (b) FREE only: Groq Whisper, no paid caption service. (c) 4 NEW presets in BOTH lists (same `CAP_PRESETS` schema): Clean White, Word Pop (current word YELLOW, rest white), Red Punch (white bold on solid RED rounded highlight), Soft Minimal (light grey, no box, soft shadow, smaller).

### M27 — Transition Apply All STILL BROKEN (user report 2026-11-28 10:01 PST)
- User: "transition ek sath sb par set nhi ho rha hai — starting se end images tk sb me ek sath transition add hona chahiye jb bhi koi transition select kre." Re-diagnosed from scratch (R32 + R36 fixes did not hold in preview — see §2). Most-used (user 10:03 PST): Fade In, Fade Out, Zoom In slow, Zoom Out slow — verify these 4 first, preview AND export.

### M28 — Caption Font Style Picker (user order 2026-11-28 10:20 PST)
- User: "caption select krne ke baad ek or add krna — usme caption font style jo most popular ho, jisme caption to vo hi ho or font style jo jaise kafi free hote hai na caption me AA, Aa, aa, or alag alag font style, jo taki person aasni se apni video professional bana sake."
- Spec: after preset selection, a FONT STYLE picker (CapCut-style "Aa" preview per font). Popular FREE fonts only — actually available in Electron on the user's PC (system/web-safe; verify the font stack the app already uses). Suggested: Arial, Arial Black, Verdana, Georgia, Times New Roman, Courier New, Impact, Trebuchet MS, Tahoma, Palatino + any free font already bundled. Preview + Fast Render must show it; CapCut draft: font name where the schema supports it, else report per scene in timeline.txt (never fake it). BOTH Studio Pro + Make Video caption settings.

## 2. ROOT CAUSES (verified in source, W1/W2 + W3 re-check)

### M25 — two root causes (W1, `apex-agents/cancel-recent/test.js` header + freeze source)
- **R1 — unguarded 5-step cancel chain.** Freeze Admin `index.html:4602`: the Cancel handler was one inline chain — `confirm → stopPreview() (guarded) → EDHIST.undo.length=0 (UNGUARDED) → edHistUI() → ED.idx=0 → closeEditor() → showPageForSection('secHome') → toast(...)`. Any step throwing stranded the editor: the before-proof reproduces `B3 EDHIST undefined: Cannot read properties of undefined (reading 'undo')`. Inside `closeEditor`, `stopPreview()` and `renderProjectLists()` were also unguarded (`$('tpPlay')` lookup, `$('projList')` lookup, `S.images.filter` with no null guard) — if `closeEditor` threw at `renderProjectLists`, the editor hid but Home never showed.
- **R2 — Cancel changed NO state.** No `recentProjects` existed, nothing was recorded, `S.project / S.images / S.windows` stayed live — so the project never "went to Recent" and reopening Make Video showed the same project.

### M10 — audio-loss chain (W2, `apex-agents/brand-video/test.js` B-series, freeze source)
- **B4** Freeze Admin `index.html:6867`: fast-render mix `if(!_au2 && !_mu2) return null;` — no voiceover/music ⇒ null audio ⇒ silent MP4.
- **B2** Freeze `index.html:1051`: `<video id="sceneVid" muted` with no unmute path (`_sv.muted=` absent) — preview scene video always silent.
- **B3** Freeze `index.html:5488`: overlay video cache `v.muted=true;v.loop=true;...` — Add Media videos muted by construction.
- **B5** Freeze: normal-render audio graph only existed inside `if(_au){...}` (voiceover branch) — a video-only project built no audio graph at all.
- **B6/B7** Freeze: overlay/base render seeks restarted at 0 (`_v.currentTime=el-_it.start`, `im.currentTime=within`) — after a cut, audio restarted instead of continuing from the source offset.
- **B8** Freeze: no `splitExtraClip`, no per-layer volume, no layer lock.

### Layer 4
- Freeze Admin `index.html:533`: the Thumbnail Downloader `dash-card` was NESTED inside the Support card's `<div>` (2 direct cards in `home-bottom`, 3rd card nested) — not its own box.

### Preset #19
- Freeze `STYLES` (Admin `index.html:3796`) had 18 styles, no crimson entry; no `assets/crimson-renaissance/` asset.

### M26 — caption focus (coordinator verification, 2026-11-28)
- (a) **No code fix needed:** Studio Pro's `collectOne` (Admin `index.html:5353`) DOES collect real Groq word timestamps (`res.j.words` → `words[]`, `start:(wd.start||0)+off` / `end:(wd.end||0)+off`); `:5413` `SP.capWords=res.words; SP.capSegs=res.segs;`; `spApplyGeneratedCaptions` `:5396` feeds `S.allWords=(SP.capWords||[]).slice()` into `buildCapChunks()` (reads `S.allWords` only). Verified 0-diff in both flows (caption-preset T11b + caption-test 14/14).
- (c) **New bg value needed for Red Punch:** the 7 existing bg types (box/bar/pill/bubble/glow/outline/none) have no red — a new `bg:'red'` (`#D90429`) had to be rendered in 5 places (preview `setCaption`, preset-grid thumb, T1 lane ×2 ternaries, Fast Render bg rect) + CapCut `capcutCapBg` (main.js). Word Pop needs NO new mechanism: the preview/Fast Render word-by-word renderer already colours the ACTIVE word with the preset's `hl` (`#FFD21F` = yellow).

### M27 — transition apply-all (coordinator re-diagnosis, 2026-11-28 — all 6 pick paths audited)
- **R1 — `transRandom` ON by default, beats every pick in PREVIEW.** `spCam` first option is `'dynamic'` ("✨ Dynamic Auto Mix"), so it is the default; `spBuildStudio` :5456 + `spBuildBrandVideo` :5525 set `p.transRandom=(cam==='dynamic')` → TRUE on every default Studio Pro build. Preview `showScene` → `effectiveTransFx(p, ED.idx, false)` → `if(p.transRandom&&!deterministic) return pool[random]` — preview shows a RANDOM transition per scene even after a pick. The pick DID land (`p.transFx` + cleared `sceneTrans` + deterministic/export correct) — but what the user SEES differs per scene. Exactly his complaint. R36's toast admitted it ("RANDOM is ON: preview varies per scene, export uses this pick").
- **R2 — `dynamic` transFx is varied BY DESIGN** (`pool[idx%10]` — different transition per scene).
- **R3 — export paths were already correct** (Fast Render + CapCut draft use deterministic `effectiveTransFx(p,idx,true)`).
- NOT causes: `sceneTrans` overrides (picks clear them), `fixProj` migration (forces scope 'all'), `[data-tfx]` not setting `p.transition` (legacy label only), `rc.scene[idx].effX` cache (fresh per render).
- **Fade Out: NO `fadeout` transition id exists anywhere in source (grep 0 hits)** — open question, do NOT invent one.

### M28 — font picker (coordinator verification, 2026-11-28)
- **No font files are bundled** (no .ttf/.woff in either build) — Poppins/Montserrat/Roboto render only if installed on the user's Windows PC. The 7 new fonts are all Windows system fonts (Arial Black `ariblk.ttf`, Verdana `verdana.ttf`, Times New Roman `times.ttf`, Courier New `cour.ttf`, Trebuchet MS `trebuc.ttf`, Tahoma `tahoma.ttf`, Palatino Linotype `pala.ttf`).
- **Studio Pro has NO caption settings UI of its own** (`secStudioPro` text says "in the editor, open the Captions tab") — Studio Pro builds open the normal editor, so the editor's Captions panel (`PANELS.captions`) serves BOTH flows (G3: one picker, one place).
- The Make Video panel already had a plain `<select id="spCapFont">` (6 fonts) — the user asked for a CapCut-style "Aa" grid, which is what was built (select replaced).

### M17 — Timecode v2.3: why 2–3s windows happened under v2 (coordinator verification, 2026-11-28)
- **R1 — the v2 merge gate made short windows by design.** `buildWindows` merged ONLY while the current window was under 5s AND (it was under 3s OR the next sentence was under 3s) — a ~4s sentence got its OWN window (v2 rule), and a 1–2s sentence whose neighbour was already ≥5s could not merge (sum would cross MAX 7s, e.g. #4-21 1.2s + next 18.1s). MINW was 3s, so 3–4s windows were "fine" by the rule — exactly the blink the user reports.
- **R2 — no rule forced a 5s floor.** Nothing in v2 required a window to reach 5s; the merge stopped at the first full stop once ≥5s was reached only when the merge conditions allowed it.

## 3. FIXES (both builds, G2 parity)

### M25 (W1, `apex-agents/cancel-recent/patch.py` — index.html only, never main.js)
- New functions (live Admin): `recordRecentProject` :4631 (records id/name/created/status/renderURL/at, dedupe by id, completed wins, cap 10), `renderRecentProjects` :4649, `cancelCurrentProject` :4674 (records FIRST, then clears working state, then closes editor + shows Home, every step guarded; NEVER deletes — `S.projects` only read, never spliced).
- Handler :4694 is now one call: `cancelCurrentProject()` after confirm.
- Guards added: `toast` :1199 (`if(!t)return`), `renderProjectLists` :4535 (`(S.images||[]).filter(i=>i&&i.status==="done")`, guarded `$('projList')`), `closeEditor` :4610 (every step try/catch + null-checked lookups), `stopPreview` :6001 (guarded `$('tpPlay')`), `showPageForSection` refreshes Recent on Home.
- Home card (live Admin :533): `<div class="dash-card" id="recentProjectsCard"><h3>🕘 Recent Projects</h3>…` — "Cancelled and completed projects — click Open to continue working on one. Cancelling never deletes a saved project." `S.recentProjects:[]` init :1192.
- `exportJobDone` records `completed` only for done jobs; a `renderURL` also derives Completed.

### Timecode v2.2 (coordinator, both builds — see Mr Audio CHECKLIST M16)
- `midSplit()` inside `splitNoPunctUnit`: closed lists only (CONJ2C/PRON2C/SUBJ2C/VERB2C/HANG2C), candidates in the middle band [start+4s, start+7s] sorted by real gap ≥0.35s first then closest to 5s; `fbOk` (both halves ≥3s) + `complete()` on both halves; first passing candidate wins, else whole + flagged. Hooked after `fallbackSplit()` returns null in the `bounds.length===1` branch. `buildWindows` source UNCHANGED.

### Timecode v2.3 M17 (coordinator, both builds, index.html only — see Mr Audio CHECKLIST M17 + AGENT.md rule 4/5)
- `buildWindows` thresholds: `var MAXW=8, MINW=5, CLOSEW=5, SPLITW=3;` (was `MAXW=7, MINW=3, CLOSEW=5`). Merge condition simplified to `if(_cd<CLOSEW && (_cd+_d)<=MAXW)` — short merges with the next until ≥5s (sum ≤8s); the v2 "~4s gets its own window" rule is GONE. `commaSplitSentence` halves use the new `SPLITW=3` (NOT MINW 5s) so a 9s sentence still splits 4+5 — verified by repro V5. Long/short flags now >8s / <5s (automatic via MAXW/MINW). Merge + status-line + Step 2 UI copy updated to v2.3 / 5s / 8s.
- `splitNoPunctUnit`: fallback/recursion thresholds 7s→8s (`fallbackSplit` gate, both recursion loops, comments); `fbOk`/`midSplit` ≥3s floors UNCHANGED (hardcoded, not MINW — v2.2 fail-closed behaviour intact).
- Harms-cleared: (1) merged prompt verbatim — NO code change needed: `buildPrompts` quotes `w.text` verbatim, so a merged window's prompt carries BOTH sentences (proven by real-`buildPrompts` repro V2). (2) captions 0-diff — NO code change: `buildCapChunks` reads `S.allWords` only (caption-test 14/14). (3) defaults — `newProjectObject` gains `kenburns:'in'` (slow Ken Burns ON for NEW projects; Slow Fade was already default via `transFx:'slowfade'`); `fixProj` UNTOUCHED so old projects keep what they had. (4) old projects — `openProject` never calls `buildWindows` (only 2 call sites: Step 2 transcribe + Studio Pro build); old windows stay as-is.

### M26 (coordinator, both builds — index.html + main.js)
- 4 presets appended to `CAP_PRESETS` (now 22): `cleanwhite` (white/Poppins/none/stroke/size 46), `wordpop` (white/Poppins/none/stroke/size 46, `hl #FFD21F`), `redpunch` (white/Poppins/bg `red`/stroke/size 46), `softmin` (light grey `#D9D9D9`/Poppins/none/no-stroke/size 38).
- New bg `'red'` (`#D90429`): preset-grid thumb, preview `setCaption` branch, T1 ternaries in `updateT1CapColors` + `buildMultiTrack`, Fast Render bg rect condition + fill, `main.js capcutCapBg` case `'red'` → native `background_*` fields (style 1, alpha 1, round 0.08).
- (a) verified, no change: `collectOne` + `spApplyGeneratedCaptions` + `buildCapChunks` already word-timestamp-only. (b) no paid service added.

### M27 (coordinator, both builds — index.html only)
- All 6 pick handlers now turn `transRandom` OFF on an explicit pick (`var _wasRandom=p.transRandom;p.transRandom=false;` + toast suffix "— RANDOM turned off"): Details `data-detanim` :6003, `[data-trans]` :6291, `[data-tfx]` :6359, Slow Fade buttons :6362/6364/6365. `#spTransRandom` toggle untouched (deliberate variety stays); `spBuildStudio`/`spBuildBrandVideo` untouched (cam='dynamic' still sets random at build; first editor pick overrides it).

### M28 (coordinator, both builds — index.html + main.js)
- `FONT_STACKS` + 7 Windows system fonts (13 keys total); `fonts` list 6 → 13; plain `<select id="spCapFont">` REPLACED by the Aa grid (`.fontgrid/.fontopt/.faa/.fname` CSS) directly below the preset grid in the shared Captions panel; click handler (`[data-capfont]` delegation) sets `p.capFont`, rebuilds the panel, re-renders preview, re-applies T1 colours, toast "Caption Font: X".
- `main.js capcutResolveFont` maps all 7 new fonts to real Windows Fonts .ttf files; uninstalled fonts fall back to the pre-existing honest `fontFallbackToCapCutDefault` note (never faked).

### M10 (W2, `apex-agents/brand-video/patch.py` — index.html only, never main.js, never W1 area, never Layer 4 / #19)
- 3rd zone (live Admin :873): `<div id="spVideoZone">🎬 3. Outside Video — Drop an outside video</div>`; grid 2→3 columns; `spBuildBrandVideo` :5427 (resets state, 1 window = whole video, 1 video scene `kind:'video',videoOffset:0`, `p.brandVideo=true`, `capOn=false`, `openEditor()` — the NORMAL editor).
- Audio fix: mix early-return fixed (base/layer audio now count — `_mxBase`/`_mxLayers` decoded, layer volume gain `_lg.gain.value=_lv`); normal render builds `S._renderBaseAu` + `S._renderLayerAu` elements kept in sync with the render clock (`_syncRenderVideoAudio`, scene element plays from its source offset, others paused); seeks use `videoOffset`/`srcOffset` (`(_voff+within)`, `(_it.srcOffset||0)`); `snapshot` keeps `videoOffset` + v1/v2 mute.
- Add Media video now plays WITH its audio (copy "with its audio", old "its own audio stays muted" copy removed); reaction meta carries `srcOffset` + `volume` (main.js ignores unknown fields today — see §8 gap).
- No extra layers: T1 lane hidden on brand projects (`!ensureProject().brandVideo`); brand builder makes exactly 1 window / 1 video scene.
- Zoom + mid-cut: `mtZoomRange` controls, clamp 50–300% (`S.tlZoom=Math.max(.5,Math.min(3,…))`); `splitExtraClip` :5795 (second half `srcOffset` continues, keeps url/shape/size, selection moves, locked layer refuses, edge playhead refuses); `tlSplit` absolute-time mapping (mid-cut maps cumulative → absolute, third part keeps correct `videoOffset`).
- Per-layer Volume slider, lock button, split button, corner presets, 1:1 Square shape, V2 lock toggle + snap-to-gap.

### Layer 4 (direct edit, live sources)
- `home-bottom` now has exactly 3 DIRECT `dash-card` children in order [Social Media Downloader, Support / Live Chat, YouTube Thumbnail Downloader], no nesting; all buttons/sections intact (`data-go="secDownloader"`, `data-go="secThumbnail"`, `btnWhatsAppHome`, `btnCommunityHome`, `id="secThumbnail"`).

### Preset #19 v2 (direct edit, live sources)
- `STYLES` (live Admin :3807): 19 styles; `crimsonrenaissance` :3891 — name `STYLE #19 — CRIMSON RENAISSANCE OIL PAINTING — RED THEME`, Style Match verbatim ×2, Negative Prompt verbatim (v2 expanded bans, "no painting" removed), `char` = NO CHARACTER IS FIXED, `scene` = sentence-wise, single-panel clause, `img: "assets/crimson-renaissance/crimson-1.jpg"`, output file `Final_Crimson_Renaissance_Oil_Painting_Image_Prompts.txt`.
- Asset `assets/crimson-renaissance/crimson-1.jpg` (64,745 bytes, MD5 `a461116db31ffc1b0ebbb8be4af5c142`) — identical in both builds. "19 Styles" ×2, "18 Styles" gone. Other 18 presets byte-identical to the r37 freeze.
- Distinct from STYLE 02 Dark Renaissance: no `navy`/`charcoal` in the crimson style — RED-dominant.

## 4. BEFORE / AFTER PROOF

### M25 — `apex-agents/cancel-recent/test.js` (real functions in vm, fake DOM)
- BEFORE (freeze, `--freeze` run by W3): **46 PASS, 60 FAIL** — the user's report reproduced. Log: `apex-agents/cancel-recent/before-proof-freeze.txt`. Samples: `FAIL admin S literal has recentProjects:[]`, `FAIL admin Home has Recent Projects card + list`, `FAIL admin closeEditor is fail-safe`, `FAIL admin stopPreview guards tpPlay lookup`, `FAIL admin B3 EDHIST undefined: … Cannot read properties of undefined (reading 'undo')`, `FAIL admin B1 healthy cancel: recorded as cancelled []`, `FAIL admin B1 … working state cleared`.
- AFTER (live, re-run by W3): **106 PASS, 0 FAIL** (both builds + G2 parity checks). Log: `apex-agents/cancel-recent/after-proof-live.txt`.
- Check 1 — Cancel closes + Home + toast: **PASS** — B1 (healthy cancel: no handler error, editor closed, Home shown, toast confirms "Project cancelled — back to Home. Saved projects are untouched.", working state cleared, saved projects intact), B3 (EDHIST undefined still closes + Home + toast), B2 (decline = no change).
- Check 2 — Recent lists cancelled + completed, click opens: **PASS** — B10 (cancelled + completed both listed), B11 (click a Recent row reopens that project — real `openProject`, editor shows), B12 (`exportJobDone` records completed only for done jobs; renderURL derives Completed), B14 (dedupe: cancel twice = 1 entry; cancel then complete = 1 entry, completed wins), B15 (`backProject` still reopens the cancelled project), B16 (Home refresh: list empty before `showPage`, filled after).

### M10 — `apex-agents/brand-video/test.js` (real functions in vm + ffmpeg proof)
- BEFORE (freeze B1–B8, all PASS as reproduction): no 3rd zone; `#sceneVid` muted, never unmuted; overlay cache muted; fast-render mix returns null with no voiceover/music; audio graph only inside `if(_au)`; seeks restart at 0; no splitExtraClip / layer volume / layer lock.
- AFTER (live, re-run by W3): **100 PASS, 0 FAIL**.
- Check 3 — 3rd zone → normal editor opens with video: **PASS** — A1/A2 (zone + "3. Outside Video" label), A5 (auto-open), C4a–C4g (`spBuildBrandVideo` extracted, resets state first, 1 window = whole video, 1 video scene `videoOffset:0`, `brandVideo=true` + no captions, opens the normal editor via `openEditor()`, refuses without a duration).
- Check 4 — base audio present in preview + MP4 volumedetect + CapCut draft: **PASS for preview + MP4; CapCut draft is a KNOWN GAP (see §8).** A22 (mix decodes base video audio), A23 (mix applies layer volume gain), A24 (mix early-return fixed), A25/A26 (normal render builds base + layer audio elements), D-series ffmpeg proof: BEFORE export has NO audio stream (D1); AFTER export HAS an audio stream (D2e), duration 6.0s with the gap closed not 10s (D2f), audible (D2g), 0–1s is base 440Hz (D2h), 4–5s is base 660Hz — cut content CONTINUES from source 8s, no restart (D2i), 1.5–2.5s carries BOTH base 440Hz + layer 880Hz (D2j), layer volume 0.5 vs 1.0 ratio ~0.5 (D2k), 5.2–5.9s has NO layer 880Hz after the layer ends (D2l). **W3 independent re-verification of the surviving clips** (`/tmp/brand-video-test/`): `after-branded-6s.mp4` — video h264 + audio mp3, 6.000s, volumedetect mean_volume **−23.9 dB**, max −17.9 dB; FFT 0–1s dominant **440 Hz**; `before-silent.mp4` — video stream ONLY, no audio stream. Fixture tones verified: base 440Hz 0–5s + 660Hz 5–10s, layer 880Hz 4s (D0a–D0e).
- Check 5 — Add Media video plays with audio: **PASS** — A31 (copy "with its audio"), A32 (old muted-reaction copy gone), A19 (overlay `srcOffset` seek in render), A26 (layer audio elements), B3-before vs after.
- Check 6 — no extra layers: **PASS** — A28 (T1 lane hidden on brand projects — no phantom layers), C4c/C4d (exactly 1 window, 1 video scene).
- Check 7 — zoom + mid-cut removes a part: **PASS** — A29/A30 (timeline zoom controls, clamp 50–300%), A27 (`tlSplit` absolute-time mapping), C2a–C2h (`splitExtraClip`: [2,5]+[5,9], second half `srcOffset=3`, keeps url/shape/size, selection moves, locked layer refuses, edge playhead refuses), C3a–C3f (scene split 10s at 4s → [0,4]+[4,10] with `videoOffset=4`; mid-cut maps cumulative 4.5s → absolute 8.5s; split with a selected layer splits the layer only, scene untouched). D2c (video with middle [3,7] cut renders).

### Layer 4 — `apex-agents/home-layer4/test.js` (re-run by W3)
- **2/2 PASS** (Admin + Team): direct cards 3, headings ["📥 Social Media Downloader", "💬 Support / Live Chat", "🖼 YouTube Thumbnail Downloader"], nested: false, `data-go="secThumbnail"` + `data-go="secDownloader"` + `btnWhatsAppHome` + `btnCommunityHome` present, `id="secThumbnail"` present.

### Preset #19 — `apex-agents/style19-crimson/test.js` + `accuracy-test.js` (re-run by W3)
- `test.js`: **42 PASS, 0 FAIL** (both builds; 2 lock-file checks + 20 per build). NOTE: the worker brief claimed 44/44 — the file contains 42 `t()` checks (2 lock + 20×2); all 42 pass, 0 fail. The count claim was wrong, the substance is green.
- `accuracy-test.js`: **64 PASS, 0 FAIL — sentence-match 6/6 = 100% on BOTH builds** (user's 09:38 requirement). Real `buildPrompts()` extracted from each live build, `S.style='crimsonrenaissance'`, 6 windows incl. person-name, number, apostrophe, long sentence: every prompt's quoted sentence == its window sentence EXACTLY (verbatim), every prompt carries the v2 Style Match verbatim ×2 + Negative Prompt verbatim, zero reference-caption wording, zero dropped windows (prompts == windows).
- 6-point generation checklist (from the v2 lock file — check EVERY image before delivery; any fail → regenerate, do NOT deliver):
  1. Deep red dominates the background?
  2. Warm gold/amber light present?
  3. ZERO text/letters/numbers anywhere in the image?
  4. Period (Renaissance) clothing only — nothing modern?
  5. One clear main subject, not crowded?
  6. 16:9, single panel?
- Palette (mandatory): deep crimson red #8B0000–#A4161A dominates + warm golden amber #D4A017 / ochre clothing + candlelight; dark shadows. Navy/blue/white-dominant = WRONG, regenerate. Prompt template: `#M-SS [scene] [sentence] [Style Match] + [Negative Prompt]`; scene invented fresh from the sentence only, never copied from a reference image.

### M17 — Timecode v2.3 (`apex-agents/timecode-merge/r38-v23-repro-test.js`, NEW — 32 checks ALL PASS both builds)
- **V1 #4-21 merges (the headline user ask):** sequence #4-10 + #4-21 + #4-22 → 5 windows `[4.9 SHORT, 6.0, 6.9 MERGED, 4.6 SHORT, 7.8]`; window 2 = 6.9s holding "Often it's energy." + #4-22 piece 1 verbatim, `mergedWindows=1`. (Before v2.3: 6 windows, #4-21 alone 1.2s SHORT.)
- **V2 merged prompt verbatim:** REAL `buildPrompts()` (crimson #19) on the merged window — prompt holds BOTH sentences verbatim + Style Match ×2 + Negative Prompt verbatim; prompts == windows (5/5, zero dropped).
- **V3 no window <5s / >8s except flagged:** violations none across sequence + anarcho + machiavelli + both run-ons.
- **V4 v2.1 proofs under 5–8s:** anarcho 5.5+5.5; machiavelli 2.0 SHORT + 7.1 (in-range, NOT long); #4-10 4.9 SHORT + 6.0; #4-22 5.7 + 4.6 SHORT + 7.8.
- **V5 comma-split halves floor:** 9s sentence, comma at 4.3s → splits 4.3+4.7 (both SHORT-flagged — a 9s sentence cannot make two ≥5s halves; SPLITW=3 is what allows the split at all).
- **V6 defaults:** new project `kenburns='in'` + `transFx='slowfade'`; `fixProj({})` leaves `kenburns` undefined (old projects as-is).
- Supporting: `timecode-merge/test.js` **123/123 PASS** (12 v2 expectations recomputed to v2.3 by hand — each verified against the new rules, not blindly accepted); `r37-repro-test.js` ALL PASS (updated: #4-22 = 3 windows, new R37-SEQc merge check); `r38-v22-repro-test.js` 25/25 ALL PASS (midSplit unchanged); `caption-test.js` **14/14 PASS** both builds (0-diff).

## 5. VERIFICATION SWEEP (W3, G13 — read-only, all re-run by W3)

### Full harness
- `node ~/workspace/apex-agents/run-all.js --both`: **364 PASS, 0 FAIL, 16 SKIP** — identical to Round 37 baseline. Per-agent: AUDIO 104, IMAGE-PROMPT 10, IMAGE-TO-VIDEO 20, STUDIO-PRO 26, TEAM 25 (13 SKIP), UPDATE 15 (3 SKIP), UPLOAD 26, VIDEO 138.

### New Round 38 suites (W3 re-runs)
| Suite | Result |
|---|---|
| cancel-recent (live) | 106 PASS, 0 FAIL |
| cancel-recent (freeze, before-proof) | 46 PASS, 60 FAIL (expected — M25 absent in freeze) |
| brand-video | 102 PASS, 0 FAIL |
| home-layer4 | 2/2 PASS |
| style19-crimson test.js | 42 PASS, 0 FAIL (brief claimed 44 — file has 42 checks) |
| style19-crimson accuracy-test.js | 64 PASS, 0 FAIL; sentence-match 6/6 = 100% both builds |

### Focused suites — Round 37 → Round 38 (W3 re-runs)
| Suite | R37 | R38 (W3) | Status |
|---|---|---|---|
| timecode-merge | 123/123 | 123/123 Admin + 123/123 Team | ✓ identical |
| draft (timecode-merge/draft-test.js) | 10/10 | 10/10 Admin + 10/10 Team | ✓ identical |
| caption (timecode-merge/caption-test.js) | 14/14 | 14/14 Admin + 14/14 Team | ✓ identical |
| panels | 88 | **89 PASS, 0 FAIL** (fixture fixed — sandbox loads real `extraMediaList` + F7 locked-layer check; test defaults to LIVE builds) | ✓ GO |
| studio-pro-caption | 36/36 | 36 PASS, 0 FAIL | ✓ identical |
| edge-tts | 92/92 | 92 PASS, 0 FAIL | ✓ identical |
| team-gaps | 61/61 | 61 PASS, 0 FAIL | ✓ identical |
| usage-username | 43/43 | 43 PASS, 0 FAIL | ✓ identical |
| thumbnail-downloader | 132 | **132 PASS, 0 FAIL** (fixture fixed — patch.py Layer 4 insert updated to the R38 3-box layout; version assertions 1.0.7→1.0.8) | ✓ GO |
| voice-boxes | 152 | **152 PASS, 0 FAIL** (version assertions refreshed 1.0.7→1.0.8) | ✓ GO |
| voice-preview-play | 158 | **158 PASS, 0 FAIL** (version assertions refreshed 1.0.7→1.0.8) | ✓ GO |
| transition-apply-all | 140 | **152 PASS, 0 FAIL** (final re-run 2026-11-28 ~10:30 PST — M27: T14f/T15c/T16a/b/d/e updated + new T18a–f for the 4 most-used transitions) | ✓ GO |
| caption-preset | 143 | **219 PASS, 0 FAIL** (final re-run — M26: 22 presets + red bg in all 5 render paths + CapCut; M28: 13-font Aa grid + click behaviour T13) | ✓ GO |
| groq-429-resilience | 122 | **122 PASS, 0 FAIL** (G10 hash refreshed to v2.3 `91011c28…`) | ✓ GO |
| project-switch | Team 29 / Admin 28 | **Team 29 PASS, 0 FAIL / Admin 28 PASS, 0 FAIL** (G10 hash refreshed to v2.3 `91011c28…`) | ✓ GO |
| gap5-next-launch | 78 | **78 PASS, 0 FAIL** (G10 hash refreshed to v2.3 `91011c28…`) | ✓ GO |
| team-latest-version | 61 | **61 PASS, 0 FAIL** (G10 hash refreshed to v2.3 `91011c28…`) | ✓ GO |
| transcribe-guard | 52 | **52 PASS, 0 FAIL** (G10 hash refreshed to v2.3 `91011c28…`) | ✓ GO |
| render-speed | 166 | **159 PASS, 2 FAIL** (v2.3 re-run — BOTH fails are the known VM dbus-probe flake, NOT code: "live combined patched shape ran" + "live slow path: gate bailed at probe", both `Failed to connect to the bus: /run/dbus/system_bus_socket`; reproduced identically twice; G10 hash refreshed to v2.3 `91011c28…` passes) | ⚠ env only |
| export-circle | 82 | **82 PASS, 0 FAIL** (version assertions refreshed 1.0.7→1.0.8) | ✓ GO |
| style18-reality3d | 38 | **38 PASS, 0 FAIL** (T9 updated 18→19 styles) | ✓ GO |

The `+N` fails present in BOTH R37 and R38 (caption-preset, groq-429, project-switch S1, gap5, team-latest, transcribe-guard, render-speed G10×4) were all the SAME stale check: `buildWindows` md5 vs the old authorized hash `ab6e7123…` (R35/R36). The authorized hash is now **`91011c28db5cb7097beb983fd323d46b`** (v2.3, M17 — identical in both builds, see §7); all suite baselines were refreshed to it and re-run green. The R37 hash `beda296e…` is superseded. This was the R37-known baseline note (§7 of the R37 checklist), not a new regression.

**FINAL SWEEP (coordinator re-run 2026-11-28 ~10:30 PST, after the v2.2 + M26 + M27 + M28 patches):** harness `run-all.js --both` **364 PASS, 0 FAIL, 16 SKIP — GO** (identical total to R37; run-all CAP-M3/CAP-M4 markers updated for the authorized M26 red bg). Focused suites, ALL GREEN: cancel-recent 106/106, brand-video **102/102** (was 100 — +2 G10 refresh checks, see §6-P6), home-layer4 2/2, style19 test 42/42 + accuracy 100% (6/6 sentence-match), style18 38/38, transition-apply-all **152/152** (was 140), caption-preset **219/219** (was 143), caption 0-diff 14/14, timecode-merge 123/123, r38-v22 repro 25/25, r37 repro ALL PASS, panels 89/89, studio-pro-caption 36/36, edge-tts 92/92, team-gaps 61/61, usage-username 43/43, voice-boxes 152/152, voice-preview-play 158/158, export-circle 82/82, groq-429 122/122, project-switch Team 29/29 + Admin 28/28, gap5 78/78, team-latest 61/61, transcribe-guard 52/52, render-speed 166/166, draft 10/10, `g10-verify.py` **GO** (all G10 regions as expected vs r37 freeze).

**v2.3 SWEEP (coordinator re-run 2026-11-28 ~11:00 PST, after the M17 patches):** harness `run-all.js --both` **364 PASS, 0 FAIL, 16 SKIP — GO** (identical total; run-all timecode markers MRG-M1/M3/M5 + TMV-M2/M3/M4/M5/M7 + TMV2-M1/M3 updated to v2.3). Focused suites: timecode-merge **123/123** (12 v2 expectations recomputed to v2.3 by hand), **NEW `r38-v23-repro-test.js` 32/32 both builds** (V1 #4-21 merge, V2 merged-prompt verbatim via real `buildPrompts`, V3 no <5s/>8s except flagged, V4 v2.1 proofs, V5 SPLITW 4.3+4.7, V6 kenburns/transFx defaults), r37 repro ALL PASS (updated), r38-v22 repro 25/25, caption 0-diff **14/14** both builds, `g10-verify.py` **GO** (buildWindows == authorized v2.3 hash `91011c28…`; HOLD/extendLastWindowToAudio/placeImageFile/createCapCutDraft/preflight byte-identical to r37 freeze). Hash-refreshed suites re-run green: transition 152/152, caption-preset 219/219, groq-429 122/122, project-switch 29/28, gap5 78/78, team-latest 61/61, transcribe-guard 52/52, export-circle 82/82, voice-boxes 152/152, voice-preview-play 158/158, cancel-recent 106/106. **brand-video: 99 + 3 G10 fails found in this sweep** (stale hashes for buildWindows/commaSplitSentence/splitNoPunctUnit — all three changed by authorized v2.3) → test refreshed to the v2.3 hashes → **102/102**. **render-speed: 159 PASS, 2 FAIL — both are the known VM dbus-probe flake** (`Failed to connect to the bus: /run/dbus/system_bus_socket` on the two headless-Electron live-bench probes; reproduced identically twice; all 159 code checks pass incl. the refreshed G10 hash). Not a code regression — same flake class as R37 §8 (totals varied 163→166→164 across runs there).

## 6. REGRESSION FINDINGS — why the sweep is NO-GO (verification instrument, NOT app code)

No app-code defect was found in this sweep: all four features work, all locked code is intact (§7), and every apparent regression below was root-caused to a test baseline/fixture that is stale relative to an AUTHORIZED Round 38 change — with the app behaviour independently verified intact. But per the G13 rule (any suite regressing vs its Round 37 number = NO-GO), the sweep cannot be certified clean until the coordinator decides on the five items below. W3 did NOT edit app code or test files (verification-only role; G9 auto-fix does not apply to the verification worker).

- **P1 — panels crashes (88/88 → crash after 38 PASS).** Cause: the M10 patch added a locked-layer guard to the layer up/down handler (live Admin `index.html:6299`: `var _li0=extraMediaList()[li];if(_li0&&_li0.locked){toast('Layer is locked — unlock 🔒 first');return;}` — freeze handler had no such call). The panels test extracts that handler into a vm sandbox (`panels/test.js` §F) that never defines `extraMediaList` (0 mentions in the test file), so `__lyH()` throws `ReferenceError: extraMediaList is not defined` and the process aborts — F1–F6 and all later sections never run. Freeze re-run by W3: 88/88 PASS, exit 0. **App behaviour verified intact by W3 probe** (`/tmp/panels-probe2.js`, real `extraMediaList` + real handler from live source, both builds): up [A,B,C]→[B,A,C], locked C up → blocked with toast "Layer is locked — unlock 🔒 first", down → [B,C,A], edPush called 2×. Fix (coordinator decision): load/extract the real `extraMediaList` into the panels test sandbox (and add a locked-layer F-check).
- **P2 — thumbnail-downloader crashes at setup (132/132 → 0 checks).** Cause: the test rebuilds its pre-patch baseline by reversing the R36 patch on a /tmp copy (`thumbnail-downloader/test.js:147` → `r36-staging/unthumb-r36.py`). The reverse asserts the OLD Layer 4 structure (`btnCommunityHome</button></div>` + HOME_CARD + `</div>` — thumbnail card nested inside Support). The authorized Layer 4 change moved the card out, so the assertion finds 0 occurrences: `AssertionError: apex-admin-build layer4-box: expected 1 occurrence, found 0` → `TEST CRASH Error: unthumb reverse failed on apex-admin-build`, before any of the 132 checks run. **Feature verified intact by W3 marker check** (both builds): `thumbDlUrl` 2, `thumbDlBtn` 6, `thumbDlStatus`/`thumbDlResult`/`thumbDlImg`/`thumbDlInfo`/`thumbDlShowBtn` present in index.html; `thumb-dl-fetch` in main.js (1) + preload.js (1); `secThumbnail` 4; `THUMBNAIL DOWNLOADER` 1. Fix (coordinator decision): update the unthumb reverse fixture to the new Layer 4 home-bottom structure.
- **P3 — voice-boxes / voice-preview-play / export-circle: +2 fails each ("version stays 1.0.7").** Cause: the suites expect version `1.0.7`, but live builds carry `1.0.8` — the R37 build bump (package.json `1.0.8` in BOTH the r37 freeze and live; `grep -c "1.0.8"` in index.html is 0 in both — the check reads package.json). In R37 the sweep ran BEFORE the W4 version bump, so the check passed then; it is stale since the R37 build, not an R38 change. The other 2 fails in each suite are the known stale G10 buildWindows hash. Fix: refresh the expected version to 1.0.9 at build time (W4) / 1.0.8 now.
- **P4 — transition-apply-all: T11e fails in both builds (138+2 → 136+4).** Cause: the test asserts `countIn(html, "p.transFx=tr; p.sceneTrans={}; p.transScope='all';") === 1`. The M10 patch added a SECOND, identical line in the NEW `spBuildBrandVideo` builder (live Admin :5446) alongside the original in `spBuildStudio` (:5515) — count is now 2 in both builds (freeze: 1). W3 ran the same test against the r37 freeze: 138 PASS, 2 FAIL (only the stale buildWindows fails) — T11e passes there, fails only on live. **Behaviour intact, in fact present twice:** both builders set `transScope='all'` from the Studio Pro dropdown. T11a–T11d and the T17 M22 behaviour checks still pass. Fix: relax the assertion to the Studio Pro builder (or expect 2 / ≥1).
- **P5 — style18-reality3d: T9 "exactly 18 styles" fails in both builds (38 → 36+2).** Cause: the authorized preset #19 makes 19 styles; T9 asserts exactly 18. All other style18 checks pass (T5c/T5d/T7/T11 — other styles unaffected, no Negative Prompt appended elsewhere). Fix: update T9 to expect 19 styles.

**UPDATE — all five fixed by the coordinator (test code only, no app code) before the final sweep:**
- P1 panels: sandbox now loads the real `extraMediaList` + new F7 locked-layer check; test defaults to LIVE builds (was stale r25 freeze) → **89/89**.
- P2 thumbnail: `patch.py` Layer 4 insert updated to the R38 3-box layout + version assertions 1.0.7→1.0.8 → **132/132**.
- P3 version: assertions refreshed 1.0.7→1.0.8 in `voice-boxes/test.js:333`, `voice-preview-play/test.js:425`, `export-circle/test.js:176` (+ thumbnail `patch.py:392`/`test.js:169`) → 152/158/82 all green. **W4 must bump these to 1.0.9 at build time.**
- P4 transition T11e: count 1→2 (spBuildBrandVideo duplicates the scope-all line) → suite now **152/152** with the M27 updates.
- P5 style18 T9: 18→19 styles → **38/38**.
- **P6 — brand-video G10 (found in the final sweep, fixed the same way):** `G10-splitNoPunctUnit` failed (v2.2 changed it — authorized, hash `a8ce9899…` both builds) and `G10-mainjs` failed (whole-file main.js equality — M26/M28 changed main.js). Verified the main.js diff vs r37 freeze is EXACTLY 3 lines, both authorized (`capcutResolveFont` 7 fonts + `capcutCapBg` 'red' case), and `createCapCutDraft` is byte-identical to the freeze in both builds. Test refreshed: splitNoPunctUnit asserts the authorized v2.2 hash; main.js asserts `createCapCutDraft` equality + the two authorized additions → **102/102**.

## 7. G10 DIFF vs R37 FREEZE

- `diff -rq` (excl. `node_modules`, `dist/`, `*.exe`): Admin — only `index.html` differs + new `assets/crimson-renaissance/`; Team — same. No other source file differs.
- `main.js` DIFFERS from the freeze in BOTH builds — **authorized M26/M28 only**: exactly 3 diff lines (`capcutResolveFont` 7-font map + `capcutCapBg` case `'red'`); `createCapCutDraft` byte-identical to the freeze (verified by the brand-video G10 checks, both builds). The W3-era line above (md5-identical) is superseded.
- `g10-verify.py` (updated by the coordinator for v2.3 — `V2_BUILDWINDOWS` now the authorized v2.3 hash): **GO** vs r37 freeze. The substantive region hashes:
  - `buildWindows`: live == **`91011c28db5cb7097beb983fd323d46b`** in BOTH builds — the AUTHORIZED v2.3 hash (M17: `MAXW=8, MINW=5, CLOSEW=5, SPLITW=3` + merge-condition rewrite + 8s fallback thresholds). R37 hash `beda296e…` is superseded — do NOT treat the change as a regression.
  - `splitNoPunctUnit`: live == **`ddebafff0de4d36a096d33d6e751f597`** in BOTH builds — authorized v2.3 change (fallback/recursion 7s→8s only; `fbOk`/`midSplit` ≥3s floors unchanged).
  - `HOLD-loop` `33bdced6b23ff8c6e15364e86cf445cf` == freeze, both builds.
  - `extendLastWindowToAudio` `1aa6189893f9d40c2e02d045496c7973` == freeze, both builds.
  - `placeImageFile` `b67663f9c55a061b5b36643868050ab7` == freeze, both builds.
  - `createCapCutDraft` (main.js) `0d9e72e9587bb4e35e8d2937f151ba02` == freeze, both builds.
  - `preflight (capcutVerifySceneTiming)` `50b0eac6a74be57f131091ec15923528` == freeze, both builds.
  - `commaSplitSentence` (inside `buildWindows`, covered by its hash), `motionSceneFor` unchanged (brand-video test G10 checks PASS, both builds); `newProjectObject` md5 `529db425b3f18aa9bc4c725923062cb5` (only change: `kenburns:'in'` default, M17 harm 3).
- Hunk audit (W3, `diff` hunks mapped to enclosing function/region, both builds — same shape): all changed hunks fall inside M25 paths (`closeEditor`, `renderProjectLists`, `stopPreview`, `toast`, `showPageForSection`, `exportJobDone`, new `recordRecentProject`/`renderRecentProjects`/`cancelCurrentProject`, Recent card HTML), M10 paths (`spBuildBrandVideo`, `spBuildStudio` dropdown line, `spSetVideo`/`spMaybeAutoOpenBrand`, `splitExtraClip`, `extraMediaListHtml`/`addExtraMediaFiles`/`insertExtraClip`/`extraRectFor`/`setExtraPosFor`/`applyExtraMedia`/`preloadExtraMedia`, timeline `lane` v1/v2 mute + lock guards, `drawRenderFrame`/`frame`/`playScene` video sync, `_syncRenderVideoAudio` + `_mxBase`/`_mxLayers` mix code, `decCached`, `renderMixedAudioWav`, `makeExportSnapshot`, `openInCapCut`), Layer 4 `home-bottom` HTML + `secThumbnail` section, preset #19 `STYLES` entry + "19 Styles" strings + `assets/crimson-renaissance/crimson-1.jpg` (new file, both builds), plus small guarded edits (`S.images` null-safe filter, `v2` track `lock:false`, `SP` Studio Pro state). No hunk touches a locked function (proven by the hashes above).
- Coexistence (marker counts, identical in both builds): `recentProjectsCard` 1, `spVideoZone` 2, `spBuildBrandVideo` 3, `crimsonrenaissance` 1, `YouTube Thumbnail Downloader` 2, `19 Styles` 2, `cancelCurrentProject` 2, `recordRecentProject` 3. W2's patch did not clobber W1's or the direct edits — cancel-recent (106/106), layer4 (2/2) and style19 (42/42 + accuracy 100%) were re-run by W3 AFTER all patches were applied.

## 8. HONEST GAPS / LIMITS

- **CapCut-draft base audio NOT done — KNOWN GAP, decision pending (needs a locked-code change).** Verified by W3 in source (both builds, `main.js` G10-locked, md5-identical to freeze): `createCapCutDraft` (Admin `main.js:2898`) places every scene clip as a video material with `has_audio: false` and segment `volume: 0` (`baseSeg(videoTrackId, id, startUs, durUs, compIds, 14000, 0, stdClip(0,0))`, Admin main.js ~line 2998; comment: "muted like every scene clip"). Reaction overlay videos are the same (`has_audio: false`, ~line 3036). The draft's only audio segments are voiceover + background music (`addAudioTrack`, volume 1). So a brand video's base audio IS in the exported MP4 (Check 4, ffmpeg-proven) but is NOT in the CapCut draft — a brand video opened in CapCut has no base-audio track. Fixing it means changing G10-locked `createCapCutDraft` (material `has_audio` + segment volume for scene videos) — user decision required; W3 did not touch it. Related: the brand patch's R53 note — "CapCut reaction meta carries srcOffset + volume (main.js ignores unknown fields today)". **RESOLVED 2026-11-28 ~12:30 PST (R38-fix, §10): user authorized the locked-code change 11:34 PST ("KR DO AAP TO"); `createCapCutDraft` now carries base audio (`has_audio: true`, segment volume = base volume, 0 extra audio-track segments) — new `capcut-base-audio-test.js` 43/43, G10 GO with the authorized diff.**
- **No Windows live test** (VM only). Real proof = user's PC: Cancel click, Recent click-open, 3rd-zone drop, brand export, Layer 4 row, preset #19 image generation.
- **Layer volume >100% preview clamp** (per round brief / W2 — not independently re-verified in this sweep beyond D2k volume-ratio ~0.5).
- **Long-video memory** (per round brief / W2 — brand-video mix decodes whole base + layer audio; no long-video run was made in this sweep).
- **Motion-video videoOffset edge** (per round brief / W2 — scene motion videos reuse the `videoOffset` path; covered by A18/A20 markers, no dedicated edge case run in this sweep).
- **Recent Projects is session-only** (verified in source: `S.recentProjects` in-memory, live Admin `index.html:1192` + `recordRecentProject` :4631–4647; no persistence call in the M25 code — entries do not survive an app restart).
- **Render-speed live-bench is environment-dependent**: the "live slow path" check fails on this VM with the dbus error (`Failed to connect to the bus: /run/dbus/system_bus_socket`, same as R37 §8); check totals varied 163→166→164 across runs. **v2.3 re-run: 159 PASS, 2 FAIL — the 2 fails are exactly the two dbus-probe checks** ("live combined patched shape ran" + "live slow path: gate bailed at probe"), reproduced identically twice; v2.3 touches no render code (only buildWindows/splitNoPunctUnit/newProjectObject). Not an app signal.
- **Style19 test count claim**: the brief said 44/44; the file has 42 checks — all pass. No substance issue.
- **Fade Out has NO transition id in the tool** (M27, T18f): the user's most-used list includes "Fade Out" but grep finds 0 `fadeout` ids — Slow Fade (`slowfade`) is the fade. Open question for the user; do NOT invent an id. **RESOLVED 2026-11-28 11:34 PST (user: "FADE OUT LAGA DO AAP OPTION") — `fadeout` id added in §10 (M30); transition suite 177/177, G10 GO.**
- **Timecode v2.3 honest limits:** a 9s sentence whose only comma sits at ~4.3s splits 4.3+4.7 — BOTH halves <5s, both flagged SHORT (cannot make two ≥5s halves from 9s; the split is still better than one 9s LONG window). An 8–10s unsplittable sentence stays whole + flagged LONG. A midSplit half with an uncommon verb (not in closed VERB2C) stays whole + flagged (v2.2 fail-closed, unchanged). The 3–7s close rule is SUPERSEDED by 5–8s — do not keep both. The v2.3 proof is vm-level (real functions); a live Groq transcribe on the user's PC is the final proof, as with every timecode change.
- **M26/M28 main.js change is additive only** (3 lines, verified diff) — no other main.js function touched.
- **Panels/thumbnail suites cannot certify their areas until their fixtures are refreshed** (§6 P1/P2) — W3's probe (panels) and marker check (thumbnail) are substitute evidence, not the suites themselves.

## 9. VERDICT (W3 + coordinator final sweep)

**GO FOR BUILD (W4) — final sweep green, now INCLUDING Timecode Mastery v2.3 (M17).** The W3 NO-GO below was verification-instrument only (stale test baselines/fixtures, no app-code defect); all five items (§6 P1–P5) plus the final-sweep P6 were fixed in test code only and every suite re-run green: harness 364/0/16 GO + all focused suites green except render-speed's 2 known VM dbus-probe fails (environmental, §5/§8 — not code). G10 locked code intact (`g10-verify.py` GO; `buildWindows` is the authorized v2.3 hash `91011c28…`; `createCapCutDraft` byte-identical to the r37 freeze in both builds; the only main.js diff is the 3 authorized M26/M28 lines). v2.3 verified: r38-v23 repro 32/32 both builds, timecode-merge 123/123, caption 14/14 (0-diff), r37 + r38-v22 repros ALL PASS. The one remaining open item is the **CapCut-draft base-audio gap** (§8 — needs a locked-code change + user decision; v1.0.9 ships with MP4-audio-only unless the user authorizes the exception) and the **Fade Out id question** (M27). No build should start on a GO claim until those re-runs are green — they now are.

### W3 verdict (superseded, kept for the record)

**NO-GO — verification-instrument only, NOT app code.** The app code passes everything verifiable: harness 364/0/16 identical to R37, all four features green on re-run (cancel 106/106, brand 100/100, Layer 4 2/2, preset #19 42/42 + 100% sentence-match), all 7 before/after proofs green except the documented CapCut-draft audio gap, G10 locked code byte-identical, `main.js` md5-identical, `buildWindows` hash unchanged at `beda296e…`, coexistence confirmed in both builds. What blocks a clean GO is that five focused suites regress vs their Round 37 numbers for reasons root-caused in §6 — two suites crash on fixtures stale to authorized changes (panels P1, thumbnail P2), three carry new stale-baseline fails (voice-boxes/circle/voice-preview P3, transition P4, style18 P5) — plus the pre-existing stale G10-hash/version fails carried from R37. Coordinator decision needed: refresh the five test baselines/fixtures listed in §6 (panels sandbox + `extraMediaList`; thumbnail unthumb fixture for Layer 4; transition T11e count 1→2; style18 T9 18→19; version 1.0.7→1.0.8/1.0.9 + G10 hash `beda296e…`), re-run those five suites, and decide the CapCut-draft base-audio gap (locked-code change — user decision). No build (W4) should start on a GO claim until those re-runs are green.

## BUILD (v1.0.9) — W4 (replacement build worker, 2026-11-28) — ⛔ BLOCKED at asar-verify step — STOPPED, no Drive upload, no links

- Version bump: 1.0.9 already in both package.json (verified by grep; W4 did NOT re-bump). Test-file version assertions already 1.0.9 (voice-boxes/test.js:333, voice-preview-play/test.js:425, export-circle/test.js:176, thumbnail-downloader/patch.py:394, thumbnail-downloader/test.js:169 — verified, not re-bumped).
- Pre-freeze verification: `g10-verify.py apex-freeze-20261126-r37` **GO** (all G10 regions as expected). Authorized v2.3 hashes verified in BOTH live builds before freezing: buildWindows `91011c28db5cb7097beb983fd323d46b`, splitNoPunctUnit `ddebafff0de4d36a096d33d6e751f597`, commaSplitSentence `44a7617695762797e2bfd1b26b408e4d`, newProjectObject `529db425b3f18aa9bc4c725923062cb5` — all match.
- Freeze: `~/workspace/apex-freeze-20261126-r38/` (fresh, cp -r from live). Counts Admin **8,778** / Team **8,777** files (r37: 8,776 / 8,775 — +2 each is the built 1.0.8 exe already in dist/). `diff -rq` live vs freeze: **0 differences**, both builds. `assets/crimson-renaissance/crimson-1.jpg` present in freeze (md5 `a461116db31ffc1b0ebbb8be4af5c142`).
- Builds (Admin then Team, sequential, `npm run build`, electron-builder 25.1.8 / electron 33.4.11, ELECTRON_BUILDER_COMPRESSION_LEVEL=1): **both exit 0**. Unsigned (no signing info, signing skipped — as r36/r37).
  - Admin `APEX AI MEDIA Admin 1.0.9.exe` — **115,552,865 bytes, MD5 `a44217f20ad2e867cce2132101df7dc1`** (dist copy; no final/goal copy made — stopped before upload)
  - Team `APEX AI MEDIA Team 1.0.9.exe` — **115,544,930 bytes, MD5 `d4ed64e4d963947971a5e66a8a4eed91`** (dist copy; no final/goal copy made)
- Asar verify (`/tmp/verify-asar-r38.js`, fresh r38 script — r37's was in /tmp and is gone; adapted from `apex-agents/verify-asar-r35.js` with r38 markers): **88 PASS, 4 FAIL**.
  - 2 FAILs EXPECTED (known, per task): V2 bundled update.json still **1.0.7** in both builds — do NOT touch; refresh at release time.
  - ⛔ 2 FAILs NEW — **preset #19 reference image NOT packaged**: `assets/crimson-renaissance/crimson-1.jpg` is ABSENT from the extracted asar in BOTH builds (and absent from `dist/win-unpacked` entirely). Everything else green: asar == live source md5s (index.html, main.js, preload.js, edge-tts.js, update.json), all R38 markers (M25/M10/Layer 4/#19 text/M26/M27/M28), all 4 v2.3 hashes, all 5 G10 locks, 38 Edge voices, 10/10 cross-build parity checks.
  - ROOT CAUSE: `package.json` "files" (both builds) lists `assets/music/**`, `assets/doctor-ref/**`, `assets/dark-renaissance/**`, `assets/vintage-graphic-novel/**`, `assets/reality-3d/**` — but NO `assets/crimson-renaissance/**` (grep count 0 in both package.json). The style entry (`index.html:3962`, `img:"assets/crimson-renaissance/crimson-1.jpg"`) IS in the asar and the style picker renders `<img class="ref" src="'+STYLES[k].img+'">`, so in the shipped 1.0.9 exe the #19 style card shows a BROKEN reference image. Prompt generation itself is unaffected (Style Match text is in index.html).
  - FIX NEEDED (coordinator decision — W4 did NOT edit live sources per task): add `"assets/crimson-renaissance/**",` to the "files" list in BOTH live package.json, then re-freeze (freeze must stay 0-diff vs live) and rebuild both exes. One line per build; no other source change.
- buildWindows md5 (both builds): **`91011c28db5cb7097beb983fd323d46b`** (authorized v2.3 — NOTE: the pre-filled expectation `beda296e…` in this section was stale R37 text, superseded by v2.3 M17).
- G10 vs r37 freeze: **GO** (see pre-freeze verification above; HOLD/extendLastWindowToAudio/placeImageFile/createCapCutDraft/preflight byte-identical to r37 freeze in both builds).
- Drive upload (PRIVATE): **NOT DONE — stopped at asar-verify failure per task instructions. No file IDs. No exes uploaded.**
- NOT done: no `permissions create`, no update.json touch, no GitHub release, no links without user's yes.

## BUILD (v1.0.9) — REBUILD after the #19 packaging fix (coordinator, 2026-11-28 ~19:00 PST) — ✅ COMPLETE, uploaded PRIVATE

- **Fix (coordinator, auto-fix rule G9 — one line per build, no G10 code touched):** added `"assets/crimson-renaissance/**",` to `build.files` in BOTH live `package.json` (after `assets/reality-3d/**`). Verified: files parse, version still 1.0.9, `g10-verify.py` vs r37 freeze still **GO** (buildWindows `91011c28…` both builds). The asset file was already present in both live builds (64,745 bytes, md5 `a461116db31ffc1b0ebbb8be4af5c142`).
- **Re-freeze:** `~/workspace/apex-freeze-20261126-r38/` recreated from live (old freeze deleted first). Counts Admin **8,778** / Team **8,777** files; `diff -rq` live vs freeze **0 differences** both builds; crimson image present in the freeze (both builds).
- **Rebuild (Admin then Team, sequential, `npm run build`, electron-builder 25.1.8 / electron 33.4.11, ELECTRON_BUILDER_COMPRESSION_LEVEL=1): both exit 0** (`ADMIN_EXIT=0`, `TEAM_EXIT=0`, log `/tmp/r38-rebuild.log`). Unsigned, as r36/r37.
  - Admin `APEX AI MEDIA Admin 1.0.9.exe` — **115,620,222 bytes, MD5 `255c73ae498991c69221bfc99ca1f4a0`** (~67 KB larger than the blocked attempt — exactly the crimson image now packaged)
  - Team `APEX AI MEDIA Team 1.0.9.exe` — **115,611,668 bytes, MD5 `a144395ef584ff75b6ca496319bbe488`**
  - (The blocked attempt's exes — Admin `a44217f2…`, Team `d4ed64e4…` — are superseded and must NOT be delivered.)
- **Asar verify (`/tmp/verify-asar-r38.js`, extracted asars `/tmp/asar-r38/{admin,team}`): 90 PASS, 2 FAIL** — only the two known update.json V2 fails (bundled update.json still 1.0.7 in both builds, untouched by design). The crimson image **IS now in the asar in both builds** (md5 `a461116db31ffc1b0ebbb8be4af5c142`, matches live source). All R38 markers, v2.3 hashes, G10 locks, 38 Edge voices, 10/10 cross-build parity green.
- **Goal-file copies:** `~/workspace/goals/audio-to-image-prompts-tool/files/APEX-AI-MEDIA-{Admin,Team}-v1.0.9.exe` — MD5s re-verified identical to the freeze dist builds.
- **Drive upload (PRIVATE): DONE 2026-11-28 ~19:04 PST.** No share, no links given, no update.json push, no GitHub release.
  - Admin: Drive ID **`1AF5bqzzdxtcvH8WnfXzhIyd8X0LS0lJs`** — `APEX-AI-MEDIA-Admin-v1.0.9.exe`
  - Team: Drive ID **`1dO1yJK0r2OxJpIWCMvLZ5KNI7UkFT5EV`** — `APEX-AI-MEDIA-Team-v1.0.9.exe`
  - Permissions list checked on both files after upload: **empty — PRIVATE confirmed.**
- NOT done: no `permissions create`, no update.json touch, no GitHub release, no links without user's yes.

## 10. ROUND 38-FIX — CapCut-draft base audio (M29) + Fade Out option (M30) — ✅ CODE + VERIFICATION COMPLETE (implementation worker, 2026-11-28 ~12:30 PST)

**Authorization:** user 2026-11-28 11:34 PST — "KR DO AAP TO" (M29) + "FADE OUT LAGA DO AAP OPTION" (M30). Scope: code + verification ONLY. No exes built, no Drive upload, no links, no update.json push — a separate builder worker rebuilds after this. **Live sources now differ from the r38 freeze BY DESIGN (the fix); the builder must re-freeze from live before rebuilding, and the next round's G10 baseline is the new freeze.**

### M29 — CapCut-draft base audio (Mr Video; TARGETED G10 EXCEPTION, user-authorized)

**Gap (was §8):** brand-video base audio survived in the MP4 export (1 audio stream, 6.0s, mean −23.9 dB) but the CapCut draft did NOT carry it — `createCapCutDraft` hard-coded `has_audio: false`, `volume: 0` for scene clips, so a brand video opened in CapCut played SILENT.

**Fix — `main.js` `createCapCutDraft`, scene-material block only (Admin :3004–3013, Team :2996–3005):**
- `var _baseAud = _isMv && !!(args && args.brandVideo);` — true only for a motion-video scene in a brand-video project.
- `var _baseVol = _baseAud ? (isFinite(_bvRaw) ? Math.max(0, Math.min(1, _bvRaw)) : 1) : 0;` — `baseVolume` clamped 0–1, default 1; muted v1 track → 0.
- Material: `has_audio: _baseAud` (was `false`); segment: `baseSeg(videoTrackId, id, startUs, durUs, compIds, 14000, _baseVol, stdClip(0, 0))` (was volume `0`).
- No extra audio-track segment is added — the base audio rides the video clip, exactly like a video material with sound (0 audio-track segments in the draft). The reaction-overlay block is untouched (still `has_audio: false`, volume 0).
- Caller — `index.html` `openInCapCut`: `capArgs` gains `brandVideo:!!p.brandVideo, baseVolume:((S.tracks&&S.tracks.v1&&S.tracks.v1.mute)?0:1)` (Admin :6759, Team :6731); chunked-path `meta` gains `brandVideo:!!capArgs.brandVideo, baseVolume:(capArgs.baseVolume!=null?capArgs.baseVolume:1)` (Admin :6780, Team :6752) — flows into `draftArgs` via the pre-existing `Object.assign` in `capcut-finish`, no main.js change needed for the chunked path.

**Enabler found during verification (same function, documented):** a motion-only brand project could NEVER produce a CapCut draft at all — no still photo exists, so no `draft_cover.jpg` was ever written, yet `content.cover` unconditionally claimed `'draft_cover.jpg'` and the final link check (`capcutVerifyDraftLinks`) failed the WHOLE draft. Fixed in the same function (Admin :3299–3310, Team :3291–3302): best-effort 1-frame grab from the first motion video (ffmpeg `-ss 0.5 -frames:v 1 -q:v 3`, 10s timeout); `cover: _coverOk ? 'draft_cover.jpg' : ''` so the link check skips a missing cover (CapCut shows its own thumbnail). Without this, M29 would be unverifiable and useless in the real flow. If ffmpeg is missing on the PC, `cover` is `''` and the draft still succeeds.

**BEFORE / AFTER proof — NEW test `apex-agents/brand-video/capcut-base-audio-test.js` (real `createCapCutDraft` in vm; 10s fixture clip 1280x720 + 440 Hz tone, `draft_content.json` quoted):**
- BEFORE (r38 freeze, both builds — log `brand-video/logs/capcut-base-audio-BEFORE.txt`, 36 PASS / 7 FAIL): draft call FAILS — `CapCut draft media link check fail — 1 missing: cover: draft_cover.jpg`; written draft quotes material `has_audio=false`, segment `volume=0`, `cover="draft_cover.jpg"`.
- AFTER (live, both builds — log `brand-video/logs/capcut-base-audio-AFTER.txt`, **43 PASS, 0 FAIL**): draft created OK; material `has_audio=true`, segment `volume=1`, 0 audio-track segments, `totalUs=10000000`, draft asset has video+audio streams and is audible (volumedetect), cover file present (frame grabbed).
- Muted case (baseVolume 0): `has_audio=true`, `volume=0`. Non-brand motion video: `has_audio=false`, `volume=0` (unchanged).
- Narration regression (3 stills + voiceover): live draft structurally identical to freeze (duration, materials, video/audio segments; all scene materials `has_audio=false`, video segs volume 0, audio seg volume 1, clip null).

**MP4 audio still survives (post-patch, fresh run):** `brand-video/test.js` D2e/D2f/D2g PASS — `after-branded-6s.mp4`: video + audio streams, duration 6.000s, **mean_volume −23.9 dB, max −17.9 dB** (volumedetect, direct ffmpeg run on the test export). FFT: 0–1s = 440 Hz, 4–5s = 660 Hz (cut content continues from source 8s — no restart).

### M30 — Fade Out transition option (Mr Video)

**Fix — `index.html`, both builds (line numbers Admin / Team):**
- `TRANS_FX` after `slowfade`: `{id:'fadeout',name:'Fade Out',grad:'linear-gradient(135deg,#2c3e50,#000000)'}` (Admin :5260, Team :5231). Covers the Step 3 picker, the Studio Pro `spTrans` dropdown, and the Details-panel fxgrid (all TRANS_FX-driven). The Details `data-detanim` row was deliberately NOT extended — it is an in-animation (entrance) row; Fade Out is an exit effect.
- Both builders (`spBuildStudio` + `spBuildBrandVideo`): `p.transition=(tr==='cut'?'none':tr==='slowfade'?'fade':tr==='fadeout'?'fadeout':tr==='zoomin'?'zoom':'slide');` (Admin :5524/:5593, Team :5495/:5564).
- `effectiveTransFx` fallback: `if(p.transition==='fadeout')return 'fadeout';` (Admin :5648, Team :5619). Fadeout is NOT in the random/dynamic pool — an exit effect is never dealt as an entrance.
- Preview (`playScene` frame loop, Admin :6164, Team :6135): in the last `transDur` of the scene, `transOverlay` fades to black (`opacity = 1 - remaining/transDur`); works for image AND video scenes; sits under captions (same DOM order as export). `stopPreview` (Admin :6083, Team :6054) resets the overlay opacity to 0, so pausing mid-fade cannot leave a black overlay.
- Fast Render (`drawRenderFrame`, Admin :6937, Team :6909): `if(effX==='fadeout'&&dur-within<durX){...rgba(0,0,0,alpha)...fillRect(0,0,W,H)}` — black fade over the scene's last `transDur`.
- Entrance transitions untouched.

**CapCut draft (M30, main.js Admin :3256, Team :3248):** `fadeout` is in NEITHER `CAPCUT_INTRO_ANIMS` nor `CAPCUT_TRANSITIONS` (verified: `countIn(mainJs, 'fadeout:') === 0`). No outro id invented. Instead the pre-existing `transUnmapped` path reports it per scene in `timeline.txt` via `effectsReport.unmapped`: `"Scene N: transition 'Fade Out' is an exit fade (the scene fades out at its end) — CapCut has no verified outro-animation id in this draft, so apply a Fade Out outro by hand in CapCut (clip Animation > Outro)"`.

**Tests — `apex-agents/transition-apply-all/test.js` (was 152/152, now 177/177, 0 FAIL):** T18f rewritten (fadeout now EXISTS — the old "no fadeout" assertion is superseded); new T19a–T19j (TRANS_FX entry, apply-all pick with RANDOM ON, one-shot per-scene override, preview + Fast Render exit-fade markers, not in random pool, no invented CapCut id + honest note, all 21 old TRANS_FX ids present exactly once, builders map fadeout); 5 new cross-build X needles. T19b/c prove the pick/override behaviourally via real `effectiveTransFx` on all 5 scenes; T19e/f prove the fade code is present in the preview + Fast Render functions.

### Diff proof (freeze → live, both builds identical)
- `createCapCutDraft`: exactly **24 added / 5 removed lines**, all inside the function (M29 audio, M30 fadeout note, M29 cover fallback). New authorized hash **`e8774a8850d57973920cd23e5d0ab64b`** (identical in both builds; old hash `0d9e72e9587bb4e35e8d2937f151ba02` superseded).
- `index.html` diff vs r38 freeze: **19 diff lines per build**, exactly the 9 authorized hunks (TRANS_FX +1, builders ×2, effectiveTransFx, stopPreview +1, playScene +4, capArgs, meta, drawRenderFrame +3). `main.js` diff: 29 lines.
- Post-patch md5s: Admin main.js `b7f86fb1741ff5b6eee64a36d1a38de8`, index.html `557c0fa741d213c7f60ed84a156362d5`; Team main.js `a0d748b05432ed1ac7998d545d3ca987`, index.html `2f00a96956b836c72eb519ff13bdd52f`.

### Verification sweep (all post-patch, this session)
- Full harness `node run-all.js --both`: **364 PASS, 0 FAIL, 16 SKIP** (identical to R38 baseline; per-agent AUDIO 104, IMAGE-PROMPT 10, IMAGE-TO-VIDEO 20, STUDIO-PRO 26, TEAM 25/13 SKIP, UPDATE 15/3 SKIP, UPLOAD 26, VIDEO 138).
- Focused suites, all green: brand-video **104/104** (was 102; +2 G10 checks for the new hash + `has_audio: _baseAud`), transition-apply-all **177/177** (was 152; +25), capcut-base-audio **43/43** (NEW), cancel-recent 106/106, home-layer4 2/2, style18 38/38, style19 test 42/42 + accuracy 100%, caption-preset 219/219, timecode-merge 123/123, draft-test 10/10 (both builds), caption 0-diff 14/14, r38-v22 repro ALL PASS, r38-v23 repro ALL PASS (both builds), r37 repro ALL PASS, panels 89/89, studio-pro-caption 36/36, edge-tts 92/92, team-gaps 61/61, usage-username 43/43, thumbnail-downloader 132/132, voice-boxes 152/152, voice-preview-play 158/158, export-circle 82/82, groq-429-resilience 122/122, gap5-next-launch 78/78, team-latest-version 61/61, transcribe-guard 52/52, project-switch **Team 29/29 + Admin 28/28**, render-speed **166/166 on two consecutive runs** (the known VM dbus-probe flake did NOT reproduce this time — both runs clean).
- `g10-verify.py` vs r38 freeze: **GO — all G10 regions as expected.** HOLD `33bdced6…`, extendLastWindowToAudio `1aa61898…`, placeImageFile `b67663f9…`, preflight `50b0eac6…` byte-identical; buildWindows `91011c28…` v2.3; createCapCutDraft `e8774a88…` = the authorized R38-fix hash. The 13 test files that assert the old `createCapCutDraft` hash were refreshed to the new hash (render-speed, transcribe-guard, project-switch test + patch, groq-429 test + patch, caption-preset, gap5, team-latest, export-circle, voice-boxes, voice-preview-play, cancel-recent); historical round-34/35/36 checklists NOT edited. `transition-apply-all/README.md` hash line updated.

### Honest gaps / limits (carried forward)
- **No Windows live test** (VM only); **no real-CapCut verification** — the draft JSON is proven, CapCut opening it on the user's PC is not. Manual PC test still pending for both fixes (M29/M30 checklists).
- **Cut brand scenes:** the draft's `source_timerange.start` is still 0 (pre-existing; picture and audio are self-consistent with each other but start at source 0, unlike the MP4 which uses `videoOffset` correctly). Fix sketched for a follow-up, NOT implemented (out of M29 scope).
- Fade Out has no CapCut outro mapping (no verified id exists); reported per scene in timeline.txt.
- The chunked CapCut path (`meta` → `capcut-finish` → `draftArgs`) is code-verified (read-through of the `Object.assign` flow), not live-tested — the fast path (`capArgs` → `capcutFinishFlow`) is the one the new vm test exercises.
- The v1.0.9 exes from the §9 rebuild (Admin MD5 `255c73ae…`, Team `a144395e…`) are SUPERSEDED by the coming rebuild — they do not contain M29/M30.

### For the builder worker
- Re-freeze `~/workspace/apex-freeze-20261126-r38/` from live (live ≠ freeze now, by design), rebuild both exes, asar-verify (incl. crimson image + new M29/M30 markers), upload PRIVATE, no links without user's yes.

## 11. BUILD-FIX (v1.0.9, M29 + M30) — ✅ COMPLETE, uploaded PRIVATE (builder worker, 2026-11-28 ~20:00 PST)

Same version 1.0.9 — NOT shared, NOT released, no update.json push, no GitHub release, no links given.

### Pre-build check
- `diff -rq` live vs r38 freeze (excl. dist/node_modules): ONLY `index.html` + `main.js` differ in EACH build (Admin + Team). (dist/ differs only by build artefacts — win-unpacked/app.asar from the r38 rebuild + the r38 dist exe captured in the freeze; source is clean.)
- Fix markers confirmed in live source before building: Admin + Team `main.js` `has_audio: _baseAud` ×1 each; `index.html` `id:'fadeout'` ×1 each; `g10-verify.py` vs r38 freeze **GO** — `createCapCutDraft` = authorized hash `e8774a8850d57973920cd23e5d0ab64b` in BOTH builds (old hash `0d9e72e9…` superseded).
- No code was changed by the builder — live sources untouched.

### Freeze
- NEW staging snapshot `~/workspace/apex-freeze-20261126-r38-fix/` (cp -r from live; `~/workspace/apex-freeze-20261126-r38/` NOT overwritten — it stays the G10 baseline). Layout mirrors r38: `admin/` + `team/` subdirs.
- Counts: Admin **8,778** / Team **8,777** files (live counts; the r38 freeze showed 8,779 / 8,778 only because it captured the built 1.0.9 exe in `dist/` — no source files added/removed).
- `diff -rq` live vs new freeze: **0 differences**, both builds. Crimson image present in freeze, md5 `a461116db31ffc1b0ebbb8be4af5c142` both builds.

### Builds (Admin then Team, sequential, `npm run build`, electron-builder 25.1.8 / electron 33.4.11, ELECTRON_BUILDER_COMPRESSION_LEVEL=1)
- Admin: **exit 0** (log `/tmp/r38-fix-build-admin.log`). Unsigned (no signing info, signing skipped — as r36/r37/r38).
- Team: **exit 0** (log `/tmp/r38-fix-build-team.log`). Unsigned, same.
- Admin `APEX AI MEDIA Admin 1.0.9.exe` — **115,621,340 bytes, MD5 `f07234e4534eb1aa337d7a5e049aa6c9`**
- Team `APEX AI MEDIA Team 1.0.9.exe` — **115,612,783 bytes, MD5 `2756f98241dc8872ebbfa7dd11eb72cf`**
- (Superseded r38 exes — Admin `255c73ae498991c69221bfc99ca1f4a0` / Team `a144395ef584ff75b6ca496319bbe488` — do NOT deliver; they lack M29/M30. The blocked-attempt exes `a44217f2…` / `d4ed64e4…` likewise superseded.)

### Asar verify (`/tmp/verify-asar-r38-fix.js`, adapted from `/tmp/verify-asar-r38.js` — NOT the r38 script blindly: createCapCutDraft hash updated to the authorized `e8774a88…`, plus 10 new M29/M30 checks; extracted asars `/tmp/asar-r38-fix/{admin,team}`)
- **111 PASS, 2 FAIL** — only the two KNOWN update.json V2 fails (bundled update.json still **1.0.7** in both builds, untouched by design; refresh at release time).
- All green: asar == live source md5s (index.html, main.js, preload.js, edge-tts.js, update.json), all R38 markers (M25/M10/Layer 4/#19 text/M26/M27/M28), all v2.3 hashes (buildWindows `91011c28…`, splitNoPunctUnit `ddebafff…`, commaSplitSentence `44a76176…`, newProjectObject `529db425…`), all G10 locks (HOLD/extendLastWindowToAudio/placeImageFile/preflight byte-identical; createCapCutDraft == authorized R38-fix hash), 38 Edge voices, 11/11 cross-build parity checks (incl. `fadeout` admin=9 team=9).
- M29 in asar: `has_audio: _baseAud`, `_baseVol`, `brandVideo:!!p.brandVideo`, cover fallback `cover: _coverOk ? 'draft_cover.jpg' : ''`. M30 in asar: TRANS_FX `id:'fadeout'`, builder map `'fadeout'?'fadeout'`, `effectiveTransFx` fallback, Fast Render `effX==='fadeout'`, CapCut honest unmapped note ("is an exit fade").
- Crimson image **in the asar in both builds**, md5 `a461116db31ffc1b0ebbb8be4af5c142` (matches live source).
- Admin/Team asar diff: only expected branding (icon-admin vs icon-team, index.html/main.js/preload.js Admin/Team branding) + one PRE-EXISTING Admin-only asset `assets/reality-3d/media-generation-reality-3d-1-1795867534.json` (present in live Admin source and in the r38 Admin asar too; not a fix-build change).

### Goal-file copies
- `~/workspace/goals/audio-to-image-prompts-tool/files/APEX-AI-MEDIA-{Admin,Team}-v1.0.9.exe` — overwritten with the new builds; MD5s re-verified identical to the built dist exes (Admin `f07234e4…`, Team `2756f982…`).

### Drive upload (PRIVATE) — DONE 2026-11-28 ~20:02 PST. No share, no links given, no update.json push, no GitHub release.
- Admin: Drive ID **`1R7o7F-Wead1rlh7_I5KtHR1PNjApHtCg`** — `APEX-AI-MEDIA-Admin-v1.0.9.exe`
- Team: Drive ID **`14_GZ49czp8hq45FzaTHhkZU2JbMYDZ-Y`** — `APEX-AI-MEDIA-Team-v1.0.9.exe`
- Privacy verified after upload (`drive files get` + `drive permissions list` on both): permissions list contains ONLY the owner entry (role owner, type user) — no shared permissions, no "anyone" entry. **PRIVATE confirmed.**

### Honest gaps / limits (carried forward)
- **No Windows live test** (VM only); **no real-CapCut verification** — draft JSON proven, CapCut opening it on the user's PC is not. Manual PC test still pending for M29/M30.
- Bundled update.json still says 1.0.7 (known, by design — refresh at release time).
- Cut brand scenes: draft `source_timerange.start` still 0 (pre-existing, out of M29 scope).
- Fade Out has no CapCut outro mapping (honest timeline.txt note instead).
