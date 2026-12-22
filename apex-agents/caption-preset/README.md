# Caption Preset BG — no forced black strip (Mr Video Agent)

User report 2026-11-27 23:40 PST: "caption ke multiple format/style diye hain,
color wale aur text wale — jo style select karo, wahi lagna chahiye. Aap sab me
black patti background me de dete ho bina kisi matlab ke."

## Root cause (verified from code, not guessed)

T1 caption lane mapped preset `bg` → clip background with a ternary whose
final fallback was `'#3a3a3a'` — in TWO places per build:

- `updateT1CapColors()` (re-applies colours when the preset changes)
- `buildMultiTrack()` (`_t1Bg`, builds the T1 clips)

```
box → #1f1f1f | bar → #111111 | pill → #141432 | bubble → #f5f5f5
glow → #1a1a1a | else (none/outline) → #3a3a3a   ← the bug
```

10 of 18 presets got a strip they should not have:
- `bg='none'` (8): APEX Viral, MrBeast Viral, Timeless Classic, Poppins Yellow,
  Clean Outline Minimal, Classic Minimal, Montserrat White, Big Soft Shadow
- `bg='outline'` (1): Gold Outline
- `bg='glow'` (1): Neon Glow → near-black #1a1a1a strip

The 2026-11-26 T1 fix ("lane uses the ACTIVE preset's own style") mapped only
box/bar/pill/bubble/glow and never checked the fallback.

## What was already correct (NOT touched)

- Preview `setCaption`: none/glow/outline → `background='transparent'`.
- Fast Render `drawRenderFrame`: bg rect only for box/bar/pill/bubble.
- CapCut `capcutCapBg` (main.js): none/glow/outline → `null`; the
  pre-export verify enforces `background_style === 0` for those presets.

## Fix (patch.py — fail-closed, each anchor exactly once per file)

Both ternaries now end `'transparent'` instead of the dark fallback, with a
`CAP-PRESET-BG` marker. `.mt-clip` CSS already has
`border:1px solid rgba(255,255,255,.25)`, so a transparent clip stays visible
as a clip on the dark lane — no strip needed.

## Verification

- `test.js`: **143/143 PASS** — every preset × both T1 mappings run in vm,
  preview branches, Fast Render bg-rect condition, real `capcutCapBg` (main.js),
  G10 md5 vs freeze r30, Admin==Team.
- Harness v2: **322 PASS, 0 FAIL, 10 SKIP — GO** (CAP-M1..M4).
- Regressions: panels 88/88, Studio Pro 36/36, Edge 92/92, merge 61/61 +
  draft 10/10, guard 52/52, render-speed 59/59, project-switch Team 29/29 +
  Admin 28/28, team-gaps 61/61, usage-username 43/43, transition-apply-all
  100/100.
- Mr Video CHECKLIST M18 + NEVER-AGAIN entry (2026-11-28).

## Honest gaps

- Live PC test pending — select each of the 18 presets in the editor and check
  the T1 lane (no strip on none/outline/glow), preview, Fast Render, CapCut.
- Fix is in source only — rides into the next build round (Round 32); Round 31
  is already built.
- T1 clip text uses the preset colour — a future preset with dark text +
  transparent bg would be hard to read on the lane (no such preset today).
