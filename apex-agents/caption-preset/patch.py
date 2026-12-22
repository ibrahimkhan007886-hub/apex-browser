#!/usr/bin/env python3
"""CAPTION PRESET BG FIX — 2026-11-28 (user report 23:40 PST).

BUG: T1 caption lane forced a dark strip behind EVERY caption clip, even for
presets that have NO background. Both places that map preset bg -> lane clip
background used a ternary whose final fallback was '#3a3a3a':
  box->#1f1f1f, bar->#111111, pill->#141432, bubble->#f5f5f5,
  glow->#1a1a1a, else (none/outline) -> '#3a3a3a'
So 10 of 18 presets (8x 'none' + 'outline' + 'glow') got a black/dark strip
for no reason — the user: "jo style select karo, wahi lagna chahiye; aap sab
me black patti background me de dete ho bina kisi matlab ke".

FIX: 'none'/'outline'/'glow' map to 'transparent'. The .mt-clip CSS already
has border:1px solid rgba(255,255,255,.25), so a transparent clip is still
visible as a clip on the dark lane — no strip needed.
Preview (setCaption), Fast Render (drawRenderFrame) and CapCut (capcutCapBg)
already honor the preset bg correctly — they are NOT touched here.

Applies to apex-team-build/index.html + apex-admin-build/index.html (same
patch, G2). Fail-closed: each anchor must occur EXACTLY ONCE per file.
Usage: python3 patch.py
"""
import sys

OLD_A = ("  var bg=(cpr.bg==='box')?'#1f1f1f':(cpr.bg==='bar')?'#111111':"
         "(cpr.bg==='pill')?'#141432':(cpr.bg==='bubble')?'#f5f5f5':"
         "(cpr.bg==='glow')?'#1a1a1a':'#3a3a3a';")
NEW_A = ("  var bg=(cpr.bg==='box')?'#1f1f1f':(cpr.bg==='bar')?'#111111':"
         "(cpr.bg==='pill')?'#141432':(cpr.bg==='bubble')?'#f5f5f5':'transparent';"
         "/* FIX 2026-11-28 (CAP-PRESET-BG): presets with no background "
         "(none/outline/glow) must NOT get a dark strip - the old '#3a3a3a' "
         "fallback forced a black bar on 10 of 18 presets */")

OLD_B = ("  var _t1Bg=(_cpr.bg==='box')?'#1f1f1f':(_cpr.bg==='bar')?'#111111':"
         "(_cpr.bg==='pill')?'#141432':(_cpr.bg==='bubble')?'#f5f5f5':"
         "(_cpr.bg==='glow')?'#1a1a1a':'#3a3a3a';")
NEW_B = ("  var _t1Bg=(_cpr.bg==='box')?'#1f1f1f':(_cpr.bg==='bar')?'#111111':"
         "(_cpr.bg==='pill')?'#141432':(_cpr.bg==='bubble')?'#f5f5f5':'transparent';"
         "/* FIX 2026-11-28 (CAP-PRESET-BG): same as updateT1CapColors - "
         "no forced black strip for none/outline/glow */")

FILES = [
    '/home/hatch/workspace/your_files/apex-team-build/index.html',
    '/home/hatch/workspace/your_files/apex-admin-build/index.html',
]

fails = []
for path in FILES:
    with open(path, 'r', encoding='utf-8') as f:
        src = f.read()
    for label, old, new in (('updateT1CapColors', OLD_A, NEW_A),
                            ('buildMultiTrack _t1Bg', OLD_B, NEW_B)):
        n = src.count(old)
        if n == 0:
            # already patched?
            if new in src:
                print('SKIP %s %s: already patched' % (path, label))
                continue
            fails.append('%s %s: anchor NOT FOUND (0)' % (path, label))
            continue
        if n != 1:
            fails.append('%s %s: anchor count %d, expected 1' % (path, label, n))
            continue
        src = src.replace(old, new)
        print('PATCHED %s %s' % (path, label))
    # after patching both anchors, the old fallback fragment must be gone
    # (the new comment mentions '#3a3a3a' in prose — that is fine; check the
    # actual ternary fragment instead)
    if "?'#1a1a1a':'#3a3a3a'" in src:
        fails.append('%s: old glow/#3a3a3a fallback still present after patch' % path)
    with open(path, 'w', encoding='utf-8') as f:
        f.write(src)

if fails:
    print('FAIL:')
    for x in fails:
        print('  ' + x)
    sys.exit(1)
print('OK — all anchors patched, no #3a3a3a left')
