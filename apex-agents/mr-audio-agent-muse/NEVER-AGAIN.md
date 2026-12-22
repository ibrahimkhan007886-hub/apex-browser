# Mr Audio Agent — Muse-side: NEVER-AGAIN

Mistakes made once, never repeated. Each entry records what went wrong and the rule that now prevents it.

## 1. Paid voice presented as free (2026-11-27)

- What happened: the user asked for the viral faceless voices (ElevenLabs Adam, Josh, Aaron, Natasha, Bella, Rachel, Antoni, David Castlemore, Bill, Jordan, Erin, Cassidy, Joey, Johnny, John, Brandon, Countdown Casey, George, Amelia). Those voices are paid ($6/month, free tier ~10 min non-commercial) and cannot be added free.
- Rule: never add a paid voice without its key, and never label a free Edge voice as Adam, Josh or any paid voice. Say "closest free match for Adam-style" at most, and name the real voice (Christopher / Brian / Guy).

## 2. Voice added without a live test (2026-11-27)

- What happened: 62 candidate Edge voice names were tried from memory of the catalog. 36 of them failed with "Unsupported voice" on the free endpoint — Davis, Tony, Jason, Brandon, Ashley, Amber, Sara, Jane, Oliver, Elliot, Bella, Beatriz, Luciano, Dario, Elias, Teo, Irene, Laia, Jacob, Allison, Olivia, Noah, Ethan, Hollie, Abbi, Alfie, Candela, Cecilio, Gerardo, Marina, Abril, Arnau, Saul, Triana, Vera. Plausible names are not working names.
- Rule: a voice joins the catalog only after a real live synthesis plus ffprobe duration > 0, with the result JSON saved. No exceptions.

## 3. Generating without confirming the voice

- Rule: the confirm gate is never skipped. Ask which voice, wait for the answer, then generate. An assumed voice wastes a full generation and breaks the user's trust.

## 4. Stock voice presented as a person's voice

- Rule: Edge TTS voices are stock Microsoft voices. Never present one as the user's voice, a clone of the user, or a clone of any person (no "Dr Ibrahim", no "brother Shakil" from a supplied file). Cloning needs the owner's own clean recording and consent, done by the user in HeyGen Studio.

## 5. Key value written down

- Rule: never write a Groq, Gemini, HeyGen or ElevenLabs key value into any file, chat, report or script. Keys live in the secure connector flow only.

## 6. Silent retry on Edge TTS failure

- Rule: when Edge TTS returns 403 or a network error, report it plainly and offer the HeyGen free path or the Groq voices in APEX. Do not retry in a loop and do not pretend the failure did not happen. Edge TTS is unofficial with no SLA.

## 7. Touching the APEX app from the Muse-side agent

- Rule: this agent owns Muse-side audio only. APEX Script to Audio / Transcribe belongs to the APEX Mr Audio Agent. Never edit APEX source, builds or its voice list from here, and never mix the two agents' checklists.

## 8. Delivering without ffprobe verification

- Rule: duration 0 means the run failed. The helper enforces this — read its output every time. Never deliver an MP3 that was not verified, and never report a duration you did not read from the tool.

## 9. Mistaking an APEX-side rule for a Muse-side change (2026-11-28)

- What happened: user order 2026-11-28 set three APEX-side rules — (a) Timecode Mastery v2: MIN 3s / close at the first full stop once ≥5s / MAX 7s / single sentence >7s → comma-split into complete clauses (each ≥3s), one image never 11s (proof: anarcho-tyranny #0-00, 11.0s → 2 windows ~5s + ~6s); (b) sentence-wise image prompt rule (UNIVERSAL LOCK, all styles): NO fixed character in ANY image prompt, 100% match to the spoken line; (c) caption accuracy lock: split/merge changes windows only, captions always from real Groq word timestamps (S.allWords → buildCapChunks), chunk times EXACTLY identical before/after a split (0 diff).
- Rule: those rules live in the APEX app (buildWindows / Step 3 prompts / captions) and do NOT change this Muse-side agent. Do not edit the Muse helper, the 38-voice catalog, the confirm gate or the delivery format because of an APEX transcribe/prompts/captions rule. Record such rules as dated context only, verify the Muse-side pieces are untouched, and never touch APEX source (index.html / main.js) from here.
