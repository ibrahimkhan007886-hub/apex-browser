# ROUND 27 CHECKLIST — Edge TTS free voices (built 2026-11-27 ~08:12 PST)

## Build
- Freeze: `~/workspace/apex-freeze-20261126-r27/` — Admin 8770 files / 8577 node_modules, Team 8770 / 8577 (r26: 8697/8505; +73 = edge-tts.js + @andresaya/edge-tts + ws).
- Build: Admin → Team sequentially, `ELECTRON_BUILDER_COMPRESSION_LEVEL=1`, both exit 0, unsigned (SmartScreen "Run anyway" first install).
- Root exes: `~/workspace/goals/audio-to-image-prompts-tool/files/APEX-AI-MEDIA-{Admin,Team}.exe`
  - Admin: 115,122,715 bytes (~115.1 MB), MD5 `11e38ebf1338e23ee0c3ade971cf2285`
  - Team: 115,114,319 bytes (~115.1 MB), MD5 `12236546700dae69f23c41e02ee0b380`
  - MD5 dist == root (verified).

## Contents (Round 27 — Edge TTS free voices)
- 12 Microsoft Edge voices, optgroup "FREE — Edge TTS (no key)": es-MX Jorge/Dalia, es-ES Alvaro/Elvira, es-US Alonso/Paloma, en-US Guy/Jenny/Aria/Eric, hi-IN Madhur/Swara.
- No key, no credits; synthesis in main process via `edge-tts.js` (@andresaya/edge-tts 1.9.1, `ws`); offline → clear "Internet needed" error; Groq stays primary, Groq voices untouched.
- Plus Round 26: Studio Pro final flow (auto-open, Captions tab Generate, paste box = 0). Plus Round 25: motion box Home (secMotion), editor fixes, panel fixes, CapCut layers fix.

## Verification — GO
- Asar verify `~/workspace/apex-agents/edge-tts/verify-asar-r27.js` (extracted asars /tmp/asar-r27/): **41/41 PASS, 0 FAIL** — Edge TTS E1–E8, Studio Pro S1–S4, panels P1–P3, CapCut C1–C3, Groq untouched G1, cross-build identical X1–X3.
- Harness v2 `run-all.js --both` (frozen staging): **187 PASS, 0 FAIL, 1 SKIP — GO** (Audio 16, Video 88, Studio Pro 26, Image Prompt 10, Upload 18, Update 9 + 1 SKIP UPD-M4 Admin by design, Image to Video 20).
- Focused tests (frozen staging): panels **88/88**, Studio Pro final flow **36/36**, Edge TTS **78/78** (real live synthesis: ES sample 54144 bytes / 9.024s; joined MP3 79488 bytes / 13.248s).
- NOTE: task brief assumed EDG-M1..M6 markers — patch uses real code identifiers instead (EDGE_VOICE_OPTIONS, apex-edge-tts-chunk, isEdgeVoice); verified by those.

## Drive (shared, anyone-with-link, approved)
- Admin: file `1qcMlK7xi-lOIQkAeXsoxl-v0hO1ck744` — https://drive.google.com/file/d/1qcMlK7xi-lOIQkAeXsoxl-v0hO1ck744/view?usp=sharing
- Team: file `1Gumtx1AljpoepvwceVjDavwxvdvp1CjA` — https://drive.google.com/file/d/1Gumtx1AljpoepvwceVjDavwxvdvp1CjA/view?usp=sharing
- Permissions list verified on both: owner + anyoneWithLink.

## Honest gaps
- No Windows live test — headless proof only. Real proof = user's PC test (uninstall old app first; Script to Audio → FREE Edge TTS voice select → Generate; Spanish Jorge/Dalia try karo; Groq voices bhi check karo).
- Edge TTS unofficial endpoint, no SLA — Microsoft can change/close it; Groq primary remains.
- GitHub v1.0.2 release still pending (user action) — Team auto-update offers nothing until published.
