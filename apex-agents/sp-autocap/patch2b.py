# APEX QA — Studio Pro FINAL FLOW patch 2b (Q9a fix only)
# patch2.py ki Q9a anchor me `+` ke baad real newline tha, literal \n nahi —
# isliye Captions tab panel HTML insert nahi hua tha (wiring Q9b lag gaya tha).
# Ye sirf Q9a lagata hai; baaki Q1-Q10 patch2.py se lag chuke hain.
# Usage: python3 patch2b.py — exit 0 = OK, 1 = mismatch (NO-GO).
import sys

BUILDS = [
    '/home/hatch/workspace/your_files/apex-team-build/index.html',
    '/home/hatch/workspace/your_files/apex-admin-build/index.html',
    '/home/hatch/workspace/your_files/apex-ai-media-electron/index.html',
]

OLD = r"""    return '<button class="capbox'+(p.capOn?' on':'')+'" data-cap="toggle"><b>'+(p.capOn?'\u2713 Captions ON':'Captions OFF')+'</b><small>Transcript text shows on every scene</small></button>'+
"""
NEW = r"""    return '<button class="capbox'+(p.capOn?' on':'')+'" data-cap="toggle"><b>'+(p.capOn?'\u2713 Captions ON':'Captions OFF')+'</b><small>Transcript text shows on every scene</small></button>'+
    '<button class="btn gold" id="spCapGenBtn" type="button" style="width:100%;text-align:center;margin-top:10px">🎙 Generate Captions from Audio<small>Transcribes your voiceover with Groq — no script to paste</small></button>'+
    '<span class="note" id="spCapGenStatus" style="display:block;margin-top:4px">'+(SP.capWords?('✓ Captions ready — '+SP.capWords.length+' words'):'Captions are made from the voiceover audio (Groq transcribe).')+'</span>'+
"""

failed = []
for path in BUILDS:
    with open(path, encoding='utf-8') as f:
        src = f.read()
    n = src.count(OLD)
    if n != 1:
        failed.append(f'{path}: Q9a anchor count={n} (want 1)')
        continue
    src = src.replace(OLD, NEW)
    # post-checks
    if 'spStudioScript' in src:
        failed.append(f'{path}: spStudioScript still present')
    if src.count('spCapGenBtn') != 3:  # panel HTML + function ref + wiring
        failed.append(f'{path}: spCapGenBtn count={src.count("spCapGenBtn")} (want 3)')
    if 'spMaybeAutoOpen' not in src:
        failed.append(f'{path}: spMaybeAutoOpen missing')
    if 'applyScriptTextToWindows' not in src:
        failed.append(f'{path}: shared helper LOST')
    if 'Fill Captions from Script' not in src:
        failed.append(f'{path}: editor Captions tab button LOST')
    with open(path, 'w', encoding='utf-8') as f:
        f.write(src)
    print(f'OK {path}')

if failed:
    print('FAIL:')
    for x in failed:
        print(' - ' + x)
    sys.exit(1)
print('PATCH2b OK — all 3 builds')
