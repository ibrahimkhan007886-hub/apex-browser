# Mr Image Prompt Agent — CHECKLIST.md

Har build se pehle run karo. Ek bhi FAIL = NO-GO.
Marker checks harness (`run-all.js`, IMG-*) se; functional checks harness + manual test se.

## M1 — 19 styles maujood
- [ ] Step 3 me 19 styles hon (Oil Painting, Machiavelli, Whiteboard, Doctor, Blackboard,
      Simple History, Military, Dark Cinematic, Pixar 3D, Anime/Ghibli, Taoist Sage,
      Psychology 2D Stickman, Finance Navy Blue, Relationship Monochrome, Biography,
      STYLE 02, STYLE 03, STYLE #18 REALITY 3D, STYLE #19 CRIMSON RENAISSANCE).
- [ ] Har style ka master prompt word-for-word ho; ek preset edit karte waqt doosra na badle.
- **Pass:** 19/19. **Fail:** koi style missing ya uska prompt badla hua.

## M2 — Sentence-wise (merge rule 5–10s, functional harness IMG-F1)
> ⚠️ SUPERSEDED 2026-11-28 by Timecode Mastery v2.3 — CHECKLIST M9 dekho. Governing rule
> ab v2.3 hai: MIN 5s / close at first full stop after 5s / MAX 8s / >8s single sentence →
> comma-split (complete clauses, har hissa ≥3s). v2 (MIN 3s / MAX 7s) bhi superseded hai.
> Purana MIN 5s / MAX 10s + ">10s poora rahe" AB NAHI CHALEGA.
> Neeche ke checks sirf history ke liye rakhe hain.
- [ ] `splitNoPunctUnit` maujood; sentence kabhi split nahi; consecutive poore sentences
      merge karke ek window (MIN 5s, MAX 10s).
- [ ] Test cases (10-case suite): Whisper segment boundary mid-sentence merge ho;
      "World War I." kabhi split na ho; Groq ke dropped full stops se 4-sentence clause na bane;
      comma/semicolon kabhi break na kare; >10s single sentence poora rahe + report ho;
      Dr./Mr./U.S./e.g./i.e. protected hon.
- [ ] Big Cycle ke 3 tool-side cases: #0-24 (ek window me 2 sentences — merge rule se sahi
      hai, split NAHI hone chahiye), #1-24 (missing full stop — capital + pause se boundary),
      #1-34→#1-36 (mid-sentence split — juden).
- **Pass:** 10/10 + 3/3. **Fail:** ek bhi sentence split ya merge galat.

## M3 — Headline rules
- [ ] Whiteboard: har image par RED 3–4 word headline, top center, sentence ka core phrase.
- [ ] Blackboard: har image par WHITE 3–4 word headline, top center, real white chalk texture.
- [ ] Finance Navy Blue: WHITE 3–4 word headline + finance ho to ek colourful line/graph.
- [ ] Clean-simple: ek main diagram, max 3–4 short labels (1–2 words), khaali jagah;
      "fill the whole board / no large empty areas" aur "ultra detailed" kahin nahi (boards/finance me).
- **Pass:** chaaro sahi. **Fail:** headline missing, galat colour, ya bheed-bhaad wala diagram.

## M4 — No fixed character (jahan mana hai)
- [ ] Ghibli/Anime, Machiavelli, Taoist Sage, Oil Painting: `NO CHARACTER IS FIXED` (×8 —
      4 presets + #18/#19 + taoist R40 M4-fix prefix; checklist ka ×5 #18/#19 se pehle ka tha).
- [ ] Machiavelli: naam aaye tabhi dikhe, tab 20% bada (`20% LARGER` ×1); naam na aaye to dikhe hi nahi.
      "DO NOT CHANGE THE CHARACTER" / "FIXED in every image" / "Same face, same hair, same robe" = 0.
- [ ] Oil Painting v2.2: no fixed Carl Jung thinker, 1 sentence = 1 image, no text ever.
- **Pass:** sab sahi. **Fail:** kahin fixed character wapas aaya.

## M5 — Doctor preset lock (Mastery v6, 3D)
- [ ] "Mastery v6" + "3D Pixar" maujood; doctor lock byte-identical:
      short dark wavy hair, NO bun, light stubble beard + neat moustache, round thin silver glasses,
      white coat over navy blue shirt, black trousers, silver watch LEFT wrist.
- [ ] Doctor lock ×2 per prompt; board par diagram circle ke andar; senior sirf jab sentence me ho.
- [ ] Format `#M-SS [scene] [sentence] [Character Match] [Style Match]`.
- [ ] Lock file: `~/workspace/your_files/doctor-explains-health-character-style-match.txt`.
- **Pass:** lock poora sahi. **Fail:** ek bhi lock word badla.

## M6 — Style cards + output format
- [ ] Style cards me NAME + pattern THUMBNAIL IMAGE only — `<span>DESC</span>` render nahi hota.
- [ ] Prompt output: sirf prompts list, har prompt ek line `#M-SS [prompt]`, chronological,
      no duplicates/headings; "Total prompts: X" + verification; count mismatch par Download/Copy disabled.
- **Pass:** dono sahi. **Fail:** description dikhe ya count galat ho.

## Manual test (user)
- [ ] Ek audio 3 styles me (Whiteboard / Blackboard / Doctor 3D): same transcribe,
      prompts regenerate hon, images swap hon — style badle to sirf prompt text badle.

## M7 — Merged windows + unique timecode (2026-11-27)
- [ ] Prompt = merged window ka text (SAARI sentences, combined) — ek window = ek prompt; prompt count = window count.
- [ ] Prompt tc = window ka unique printed tc (`w.tc`): pehli `#0-14`, 2nd `#0-14-2` — duplicate tc wali prompts kabhi nahi (301/311 ZIP overwrite ka root cause).
- [ ] Echo word prompt me do baar nahi aana chahiye (e.g. "propósito." ek baar).
- [ ] Garbled prompt text waisa hi rahe (words guess karke theek mat karo).
- **Pass:** prompts = windows, tc unique, combined text sahi. **Fail:** duplicate tc ya aadha sentence prompt me.

## M8 — Style #18 REALITY 3D (Dark Navy Cinematic v1, 2026-11-28)
- [ ] `reality3d` entry maujood (Admin + Team, STYLES ke end me): name
      `STYLE #18 — REALITY 3D — DARK NAVY CINEMATIC`; img `assets/reality-3d/reality-3d-1.jpg`
      (thumbnail dono builds me, 2048×1152, elderly woman + untouched coffee cup, no text).
- [ ] Style Match master file (`~/workspace/your_files/reality-3d-style-match.txt`) se
      word-for-word; negative prompt `neg` field me + buildPrompts se har generated prompt me lage.
- [ ] `char` me NO CHARACTER IS FIXED; person sirf jab sentence me ho; `senior` field absent.
- [ ] `scene`: 1 sentence = 1 image, scene accuracy mandatory, multi-niche subject by sentence
      (health, finance, history, psychology, story, science).
- [ ] Baaki 18 styles byte-unchanged (Round 40 freeze se compare — taoist carries the R40
      M4-fix prefix); total 19 styles.
- [ ] Test: `~/workspace/apex-agents/style18-reality3d/test.js` — 40/40 pass
      (verbatim Style Match + neg, real buildPrompts/fillMatch/card functional, freeze compare;
      R41: re-baselined to r40 + T10b taoist-prefix guard).
- **Pass:** sab sahi. **Fail:** Style Match/neg badla, ya koi purana style badla.

## M9 — Timecode Mastery v2.3 + Sentence-wise Universal Lock (2026-11-28, user-approved 10:34 PST, SUPERSEDES v2/v1/M2)
- [ ] **Timecode Mastery v2.3:** MIN 5s per window; window 5s par pahunchte hi pehle full stop (.)
      par ROKO — aage merge mat karo; agla sentence uska APNA new timecode/window
      (naya image); MAXIMUM 8s; single sentence >8s → COMMA par split (dono taraf complete
      clauses, har hissa ≥3s) — ek image 11s tak nahi chalegi; comma-split na ho to stays whole
      + flagged (longSentence). 7.5s window poora rehta hai, flagged NAHI hota.
- [ ] **Proof case:** anarcho-tyranny window #0-00 (11.0s, "A repeat offender shatters a
      storefront at noon and walks free before dinner, while an honest builder who misfiles one
      municipal permit faces ruthless state seizure.") → 2 windows (5.5s + 5.5s).
- [ ] **Sentence-wise image prompt — UNIVERSAL LOCK, ALL styles (is agent ka CORE check):**
      har image prompt sentence-wise ho, NO fixed character — prompt EXACTLY usi line se match
      kare jo us timecode me boli ja rahi hai, 100% accuracy, WITHOUT ANY MISTAKE.
      Har prompt ki line uske timecode ki spoken line se word-for-word verify ho.
- [ ] **Caption accuracy lock (CONTEXT ONLY — Mr Audio Agent ka area):** comma-split/merge
      sirf WINDOWS (images) badle; captions hamesha real Groq word timestamps
      (`S.allWords` → `buildCapChunks`, 4-word groups) se; caption chunk start/end EXACTLY
      identical before/after split (0 diff).
- [ ] **⚠️ CONFLICT FLAG — DO NOT RESOLVE, DO NOT EDIT ANY PRESET (user decision pending):**
      universal rule (b) kehta hai NO fixed character ANYWHERE, lekin ye 3 presets usse PEHLE
      se fixed character rakhte hain — user-approved, predate karte hain:
      (i) Doctor Explains Health — FIXED doctor (Mastery v6, 2026-11-26): short dark wavy hair,
      NO bun, light stubble beard + moustache, round thin silver glasses, white coat over navy
      blue shirt, black trousers, silver watch LEFT wrist (M5 UNCHANGED);
      (ii) Pixar 3D — fixed hero; (iii) Biography Documentary — Style + Character fixed.
      + R40 10x re-verification (2026-11-29) ne 3 aur fixed-character presets prove kiye — (iv) Relationship Monochrome — FIXED COUPLE (same two people); (v) Psychology 2D Stickman — FIXED STICKMAN (same stickman); (vi) Dark Cinematic — FIXED FIGURE (same lone figure). Ye bhi flag hi rahenge — na resolve karo, na preset edit karo — user decision pending (chalkboard/military/finance ke "FIXED" locks style/subject hain — board/machine/pattern — character nahi, isliye list me nahi).
      Flag hi rahega — na resolve karo, na preset edit karo — jab tak user khud decide na kare.
- **Pass:** v2.3 windows sahi + har prompt sentence-wise 100% match + chhe (6) conflicts flagged.
  **Fail:** koi window >8s (comma-split ke bina), koi prompt apni spoken line se mismatch,
  ya koi prompt me fixed character (flagged 6 presets ke alawa).

## M10 — Style #19 Crimson Renaissance Oil Painting — RED THEME (user order 2026-11-28 09:33)
- User: "is style ko samjo isme jo caption hai uso hta dena baki is style ko samjo" — 3 reference images (Machiavelli-style Renaissance frames). Style: classical Renaissance oil painting, RICH deep crimson red background + warm golden amber light, realistic period figures in Renaissance clothing, palace/court, old maps, books, crowds, dramatic chiaroscuro, soft brushstrokes, psychological power/strategy/intrigue, 16:9.
- Reference captions REMOVED, never reused, never in any prompt: "ACTUALLY MOVES THROUGH PEOPLE" / "TO HAPPEN TRY SAYING LESS ABOUT IT DIRECTLY" / "THOSE ARE OFTEN THE ONES WHO END UP AHEAD".
- Lock file (source of truth): `~/workspace/your_files/crimson-renaissance-oil-painting-style-match.txt`. Style Match verbatim x2 per prompt (REPEAT clause, same pattern as STYLE 02), Negative Prompt verbatim, format #M-SS [scene] [sentence] [Style Match], sentence-wise only, NO fixed character (person only when the sentence mentions one), NO text ever, 16:9, single panel only.
- Distinct from STYLE 02 Dark Renaissance (navy/charcoal + amber/gold, masks/mirrors) — this one is RED-dominant.
- Card image: `assets/crimson-renaissance/crimson-1.jpg` — cropped top 0–460px of reference image-dc727456 (caption band cut off), visually verified caption-free.
- "18 Styles" → "19 Styles" (Home chip + Step 3 heading, both builds); Admin comment "AFTER the 18 locked styles" → 19.
**CHECK (test: `~/workspace/apex-agents/style19-crimson/test.js` — 48 checks, ALL PASS, R41 re-run on new MD5s):**
- [ ] 19 styles in Step 3 in both builds; card `crimsonrenaissance` renders with the red thumbnail.
- [ ] Generated prompt carries the lock file's Style Match verbatim x2 + Negative Prompt verbatim.
- [ ] No reference caption wording anywhere in the file or any generated prompt.
- [ ] Other 18 presets byte-identical to the r40 freeze (test compares all 18 keys;
      R41 re-baseline — r40 carries the taoist M4-fix prefix, do NOT revert).
- [ ] Manual PC test: pick Style #19 in Step 3 → prompts generate with the crimson Style Match; card shows the red image.

### M10 — v2 LOCKED update (user approved 3 samples "bahut perfect", 2026-11-28 09:36)
- Lock file REWRITTEN v2 (LOCKED). Style Match now: "Rich deep crimson red background **dominates every image**, with warm golden amber candlelight" + "**One main subject, clean composition with empty space**". Negative Prompt expanded (full text/typography ban + no modern clothing/objects + no photography/photorealism + no collage/panels/borders) and "no painting" REMOVED (the style IS a painting). Prompt template: #M-SS [scene] [sentence] [Style Match] + [Negative Prompt] (app already assembles exactly this + Character Match between sentence and Style Match — no code change needed).
- Scene field hardened to v2 wording (red dominates + one main subject). Both builds updated; test `style19-crimson/test.js` re-run on v2 constants — **48/48 PASS (R41: r40 freeze baseline, "19 Styles" x2, taoist-prefix guard)**.
- Approved samples: `~/workspace/imagine_media/media-generation-crimson-renaissance-sample-1-m-*.webp` (map table), `sample-2-p-*.webp` (palace minister), `sample-3-c-*.webp` (crowd thinker).
- **Generation checklist (check EVERY image before delivery — also in round-38 checklist):**
  - [ ] Deep red dominates the background?
  - [ ] Warm gold/amber light present?
  - [ ] ZERO text/letters/numbers anywhere in the image?
  - [ ] Period (Renaissance) clothing only — nothing modern?
  - [ ] One clear main subject, not crowded?
  - [ ] 16:9, single panel?
  - Any check fails → regenerate, do NOT deliver. Palette rule: navy/blue/white-dominant image = WRONG, regenerate.

### M10 — 100% sentence-match wiring verification (user 2026-11-28 09:38)
- User: "abhi isko tool me add krna taki jb me tools ki madad se images script bane to 100% accuracy ke sath banaye image prompt jo ki sentence wise match ho engagement."
- No code change needed: Step 3 `buildPrompts()` already carries each window's sentence VERBATIM (in quotes) + v2 Style Match + Negative Prompt — verified by running the REAL `buildPrompts()` code extracted from each live build (vm, DOM stubbed) over a 6-window test script (person-name, number, apostrophe, long sentence).
- Test: `~/workspace/apex-agents/style19-crimson/accuracy-test.js` — **ALL PASS, sentence-match 6/6 = 100% on BOTH builds** (prompts == windows, zero dropped; Style Match verbatim x2 + Negative Prompt verbatim in every prompt; zero caption wording; Character Match present).
- Pass = 100% sentence-match on the test script. Recorded for the round-38 checklist.

## M11 — Combined-flow prompts: "Audio to Image Prompts" (Round 39, v1.0.10 — user order 2026-11-28 12:33 PST)
- User: audio upload + pattern select on the SAME screen → ONE click Generate → auto transcribe → timecode (v2.3, 5–8s) → prompts with timecode. NO separate transcribe step.
- Prompts use the SAME formula as Step 3 `buildPrompts()`: `scene + ' "' + window.text + '"' + ' — Character Match: ' + char + (senior ? ' Senior Lock: ' + senior : '') + ' Style Match: ' + style + (neg ? ' — Negative Prompt: ' + neg : '')`, built by `a2pBuildPromptList()` from the SAME `STYLES` object (all 19 built-ins; Admin custom styles included). Every prompt's sentence MUST be its window sentence VERBATIM — 100% sentence-match is the acceptance test. Download file: same naming as Step 3 (`STYLES[style].file || 'image-prompts-'+style+'.txt'`), one prompt per line (`tc + " " + full`, joined with "\n"). Download/Copy DISABLED when prompts.length !== windows.length.
- [x] vm, REAL `a2pBuildPromptList()` (test `~/workspace/apex-agents/combined-flow/test.js`, 142/142 PASS, R41 re-run on new MD5s, both builds): merged window carries BOTH sentences verbatim; comma-split + mid-split windows each prompt their own sentence verbatim; sentence-match 4/4 = 100%, zero dropped; Style Match + Character Match + Negative Prompt verbatim in every prompt; style without neg/senior emits neither. R41: A34–A36 rewritten to the P7 feed rule (S.windows ×2 / S.prompts ×2 / S.allWords ×1 in A2P block) + real `a2pSrcKey` extracted into the H-section sandbox (was the H1 crash); H-section runs to completion (H0–H6).
- [ ] Manual PC test (user): pick each of the 19 styles in the new screen → prompt carries THAT style's Style Match verbatim. NOT yet done on a real PC.
- **Pass:** 100% sentence-match on the vm script + manual 19-style spot check. **Fail:** any prompt whose quoted sentence differs from its window text by even one word, or any prompt missing its Style Match.
**BUILD (v1.0.10, 2026-11-28 — build worker; full record `~/workspace/apex-agents/round-39-checklist.md` §5):**
- [x] A2P prompts ship in v1.0.10: Admin 115,626,043 B MD5 `0edd170ed38821dbaa83211d2ccf278a`, Team 115,617,011 B MD5 `2b49cabf9c80720c42eceb71b11feb39`; asar verify 280 PASS, 0 FAIL (A2P markers + Fix-4 HOLD order green in both asars); Drive PRIVATE (Admin `1uUpxI2_7YFYPdIUW5gB7ZK5tgf6JuD_r`, Team `1cmUOWK_z1Tf6DSfNLVprjfWOTmls-pqp`; owner-only). NO share — HOLD 13:12 PST ("isko abhi link mat dena"), round OPEN pending outside-video fixes.
- [x] Combined-flow test 142 PASS, 0 FAIL (R41 re-run on new MD5s; sentence-match 4/4 = 100% in vm); harness 401 PASS, 0 FAIL, 23 SKIP. Manual 19-style PC spot check above still open.
