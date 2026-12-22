# Mr Audio Agent — Muse-side: CHECKLIST

Run this checklist before every audio task. Any FAIL means stop and fix it first — never deliver on a failed check.

## Before generation

- [ ] C1. Script saved verbatim to a file (path recorded). The file still exists and matches what the user sent.
- [ ] C2. Voice confirmed by the user in chat (not assumed). The confirmed voice is written down.
- [ ] C3. Confirmed voice is in the working catalog: one of the 38 Edge TTS voices, or a HeyGen clone (my vioce spanish / IBRAHIM KNIGHT), or a HeyGen stock voice (Magnus / Warwick / Gordon / Wade).
- [ ] C4. Voice language matches the script language (Spanish script = Spanish voice).
- [ ] C5. Helper exists and parses: `node --check ~/workspace/apex-agents/edge-tts/muse-tts.js` passes, and `--list` shows 38 voices.
- [ ] C6. Output path set, directory exists or will be created by the helper.
- [ ] C7. If the voice is HeyGen: free model `heygen-voice-1-turbo-free` only, wallet stays $0.00, and the AGENTS.md lock steps are followed exactly.

## After generation

- [ ] C8. Helper exited 0 and printed a JSON summary with `ok: true`.
- [ ] C9. Output MP3 exists, size > 0, and ffprobe duration > 0 (the helper already enforces this — read its output, do not assume).
- [ ] C10. Word count before generation equals the word count the helper reported. A mismatch means a dropped chunk — regenerate, do not deliver.
- [ ] C11. Delivery message reports ONLY: total words, duration, speed 0.95, wallet $0.00 — plus the MP3 file itself. No extra claims.
- [ ] C12. If Edge TTS failed (403 / network): the failure was reported plainly to the user with the HeyGen free path or Groq-in-APEX offered as the alternative. No silent retry loop.

## Voice-catalog changes (rare)

- [ ] C13. Any new voice was live-tested first (real synthesis + ffprobe duration > 0) and the result JSON is saved under `~/workspace/apex-agents/edge-tts/`.
- [ ] C14. Failed candidates are listed with their reason and were NOT added to the helper or the skill.
- [ ] C15. Helper, skill and this agent's AGENT.md all agree on the voice count (38 as of 2026-11-27).
- [ ] C16. No key value (Groq / Gemini / HeyGen / ElevenLabs) was written anywhere during the change.

## 2026-11-28 — No-change note (context only, APEX-side rules)

- The 2026-11-28 user rules affect the APEX app's transcribe / prompts / captions ONLY — this Muse-side agent's area (voice confirm gate, HeyGen clones, 38 working Edge TTS voices, narration delivery) is UNAFFECTED. No change is needed on this side.
- Context recorded so this agent knows them: (a) Timecode Mastery v2 (SUPERSEDES v1): MIN 3s / close at the first full stop once ≥5s / MAX 7s / single sentence >7s → split at a COMMA into complete clauses (each ≥3s); one image must never run 11s (proof: anarcho-tyranny #0-00, 11.0s → 2 windows ~5s + ~6s). (b) Sentence-wise image prompt rule (UNIVERSAL LOCK, all styles): NO fixed character in ANY image prompt; every prompt must match exactly the line spoken in that timecode, 100% accuracy. (c) Caption accuracy lock: comma-split/merge changes WINDOWS (images) only; captions always come from real Groq word timestamps (S.allWords → buildCapChunks, 4-word groups); caption chunk start/end EXACTLY identical before/after a split (0 diff).
- [ ] C17. 2026-11-28 rules checked: confirmed they touch APEX transcribe/prompts/captions only — helper, voice catalog (38), confirm gate and delivery format verified unchanged on 2026-11-28 (node --check PASS, --list 38); no APEX source touched.
