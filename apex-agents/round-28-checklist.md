# ROUND 28 CHECKLIST — 38 Edge TTS voices (built 2026-11-27 ~08:49 PST)

## Build
- Freeze: `~/workspace/apex-freeze-20261126-r28/` — Admin 8770 files / 8577 node_modules, Team 8770 / 8577 (verified 2026-11-27).
- Build: Admin → Team sequentially, `ELECTRON_BUILDER_COMPRESSION_LEVEL=1`, both exit 0, unsigned (SmartScreen "Run anyway" first install).
- Root exes: `~/workspace/goals/audio-to-image-prompts-tool/files/APEX-AI-MEDIA-{Admin,Team}.exe`
  - Admin: 115,124,110 bytes (~115.1 MB), MD5 `79acc54cf870b39e3c468f9d21e0f941` (re-verified from root exe 2026-11-27)
  - Team: 115,115,791 bytes (~115.1 MB), MD5 `91619a56dfb90de5aecf4b93095794e3` (re-verified from root exe 2026-11-27)

## Contents (Round 28 — 38 Edge TTS voices, user tap 2026-11-27 08:40 PST)
- 26 new voices on top of Round 27's 12 (total 38): Documentary/History Christopher, Brian, Roger; Motivation Andrew; Horror Steffan; Education Emma, Ana; Reels/Lifestyle Michelle, Ava; British Ryan, Thomas, Sonia, Libby, Maisie, Mia; Spanish Elena, Tomas, Gonzalo, Salome, Catalina, Lorenzo, Ximena; **Urdu (new language) Asad, Uzma, Gul, Salman** (language option added, default Asad, auto-match: Arabic-script = definite Urdu, Roman Urdu = best-effort word detection).
- 36 names FAILED the free endpoint ("Unsupported voice") — never added (Davis, Tony, Jason, Brandon, Ashley, Amber, Sara, Jane, Oliver, Elliot, Bella, Beatriz, Luciano, Dario, Elias, Teo, Irene, Laia, Jacob, Allison, Olivia, Noah, Ethan, Hollie, Abbi, Alfie, Candela, Cecilio, Gerardo, Marina, Abril, Arnau, Saul, Triana, Vera).
- ElevenLabs 19 paid-only — never added as free.
- Plus Round 27 (Edge TTS base) + Round 26 (Studio Pro final flow) + Round 25 (motion box Home, editor/panel fixes, CapCut layers fix).

## Verification — GO
- Harness v2 `run-all.js --both` (frozen staging): **191 PASS, 0 FAIL, 1 SKIP — GO** (SKIP = UPD-M4 Admin by design).
- Asar verify: **53/53 PASS**.
- Focused tests (frozen staging): panels **88/88**, Studio Pro flow **36/36**, Edge TTS **92/92** (real synthesis: Christopher 45,792 B / 7.632s, Asad 16,272 B / 2.712s).

## Drive (UPLOADED, NOT SHARED — share pending user's yes)
- Admin: file `1FgvyH84-k0xUQDYW4dQfJ7ocpMxtAZtl` — uploaded, NOT shared (link won't open).
- Team: file `1HHrnnk81IjmLclI5rbOfU0Eyc0EpK7qd` — uploaded, share never attempted.
- Share status: the build agent's anyone-with-link share for Admin triggered an approval card and the **user DECLINED it** (approval_id `connector-attempt-2719722a995655f64713ff0146245a5250a387a396e5a6ae52d64c5cb7ac26b8`). Do NOT retry without the user's fresh yes. "Haan, share kar do" widget (widget-5926b8b4) offered 2026-11-27 08:49 PST — unanswered.

## Honest gaps
- No Windows live test — headless proof only. Real proof = user's PC test: Edge TTS voices (Christopher documentary, Asad Urdu, Elena Spanish) → Generate → MP3 + Step 1 auto-load + Preview; Groq voices check; Roman Hindi script → Urdu auto-detect check (mis-detect possible).
- Edge TTS unofficial endpoint, no SLA — Microsoft can change/kill it anytime; Groq primary remains.
- "Download Latest Version" button code is complete but live never tested (remote still says 1.0.1) — GitHub v1.0.2 release still pending (user action).
