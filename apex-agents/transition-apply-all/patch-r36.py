#!/usr/bin/env python3
# TRANSITION APPLY ALL — Round 36 patch (Worker 3, Mr Video transitions)
# Investigation: ~/workspace/apex-agents/transition-apply-all/INVESTIGATION-20261128.md
# Version stays 1.0.7. No build / upload / link. No Home, render-loop/circle,
# or CapCut/timing (G10) changes.
#
# (a) Details panel -> Animation tab (data-detanim) was the ONE pick path the
#     Round 32 patch missed: it wrote p.transFx directly, never cleared
#     sceneTrans, never touched scope. Now routes through setSceneTrans +
#     one-shot scope revert + "applied to all N scenes" toast, mirroring the
#     data-tfx handler. Also fixes the 'violet' mapping: the "Slide In"
#     button set transFx='violet' (Violet Strips) while p.transition='slide'
#     — it now sets 'slideleft', what the label says. ("Violet Strips" is
#     still pickable from the Transitions panel fxgrid.)
# (b) 'Dynamic Auto' fxgrid card: toast no longer claims "applied to all N
#     scenes" — it is per-scene by design (pool[idx % pool.length]). No
#     behaviour change.
# (c) RANDOM ON warning: picking a transition while p.transRandom is true
#     appends a warning to the SAME toast (toast() replaces text, so a second
#     toast() call would hide the first): "RANDOM is ON: preview varies per
#     scene, export uses this pick". NO behaviour change — RANDOM is NOT
#     auto-turned off, camera-dynamic/transRandom coupling untouched
#     (user decision still pending). Dynamic Auto pick gets no RANDOM warning
#     (it already varies per scene by design).
# (d) M22 auto-apply: VERIFIED already-correct, no code change. Proof: the
#     only writers of transFx/sceneTrans anywhere are newProjectObject
#     defaults (slowfade/'all'), fixProj defaults (null-only), setSceneTrans,
#     Studio Pro build, detanim (fixed here), fade buttons, and
#     spClearSceneTrans. placeImageFile / setAudio / extendLastWindowToAudio /
#     buildWindows contain zero references to transFx/sceneTrans — image
#     place / audio set cannot reset the transition. Default (Slow Fade +
#     scope 'all') is therefore active on every scene with zero clicks.
#     Covered by test.js T17 (static + behavioural proof).
# Fail-closed: every anchor must occur EXACTLY once per file, else abort.
import sys

PATCHES = [
    # B1 — (a) data-detanim handler: setSceneTrans + one-shot revert + toast
    #      + RANDOM warning + 'violet' -> 'slideleft' fix.
    #      NOTE: wireDetails() has no `key` in scope, so no refreshPanel(key)
    #      call (the old handler only called showScene); showScene kept.
    ("  d.querySelectorAll('[data-detanim]').forEach(function(b){b.addEventListener('click',function(){\n"
     "    var p=ensureProject(); p.transFx=b.getAttribute('data-detanim'); if(p.transFx==='cut')p.transition='none'; else if(p.transFx==='slowfade')p.transition='fade'; else if(p.transFx==='zoomin')p.transition='zoom'; else p.transition='slide';\n"
     "    toast('Animation: '+b.textContent.trim()); showScene(ED.idx);\n"
     "  });});",
     "  d.querySelectorAll('[data-detanim]').forEach(function(b){b.addEventListener('click',function(){\n"
     "    var p=ensureProject(); var _wasScene=(p.transScope==='scene'); var _raw=b.getAttribute('data-detanim'); var _id=(_raw==='violet'?'slideleft':_raw); setSceneTrans(p,ED.idx,_id); if(_raw==='cut')p.transition='none'; else if(_raw==='slowfade')p.transition='fade'; else if(_raw==='zoomin')p.transition='zoom'; else p.transition='slide'; if(_wasScene)p.transScope='all'; var _n=(S.windows||[]).length; toast('Animation: '+b.textContent.trim()+(_wasScene?' (Scene '+(ED.idx+1)+' only - next pick applies to all scenes)':' - applied to all '+_n+' scenes')+(p.transRandom?' \\u2014 RANDOM is ON: preview varies per scene, export uses this pick':'')); showScene(ED.idx);\n"
     "  });});"),
    # B1b — (a) detAnim panel note: it said "for the selected scene", which
    #       described the old per-scene behaviour. Now apply-all.
    ("<p class=\"note\">In-animation for the selected scene \u2014 plays at the start of the scene in preview and export.</p>",
     "<p class=\"note\">In-animation \u2014 applies to all scenes. Plays at the start of each scene in preview and export.</p>"),
    # B2 — (b)+(c) data-tfx handler toast: Dynamic Auto gets the per-scene
    #      toast; every other pick appends the RANDOM warning when RANDOM is on.
    ("var _n=(S.windows||[]).length;toast('Transition: '+b.textContent.trim()+(_wasScene?' (Scene '+(ED.idx+1)+' only - next pick applies to all scenes)':' - applied to all '+_n+' scenes'))})});",
     "var _n=(S.windows||[]).length;toast(_tid==='dynamic'?('Transition: '+b.textContent.trim()+' \\u2014 a different transition on every scene'+(_wasScene?' (Scene '+(ED.idx+1)+' only - next pick applies to all scenes)':'')):('Transition: '+b.textContent.trim()+(_wasScene?' (Scene '+(ED.idx+1)+' only - next pick applies to all scenes)':' - applied to all '+_n+' scenes')+(p.transRandom?' \\u2014 RANDOM is ON: preview varies per scene, export uses this pick':'')))})});"),
    # B3 — (c) data-trans handler toast: RANDOM warning appended.
    ("toast('Transition: '+_nm+(_wasScene?' (Scene '+(ED.idx+1)+' only - next pick applies to all scenes)':' - applied to all '+_n+' scenes'))})});",
     "toast('Transition: '+_nm+(_wasScene?' (Scene '+(ED.idx+1)+' only - next pick applies to all scenes)':' - applied to all '+_n+' scenes')+(p.transRandom?' \\u2014 RANDOM is ON: preview varies per scene, export uses this pick':''))})});"),
    # B4 — (c) Apply Slow Fade button toast: RANDOM warning appended.
    ("toast('Slow Fade applied to all cuts')});",
     "toast('Slow Fade applied to all cuts'+(p.transRandom?' \\u2014 RANDOM is ON: preview varies per scene, export uses this pick':''))});"),
    # B5 — (c) Slow Fade (1.0s) button toast: RANDOM warning appended.
    ("toast('Slow Fade (1.0s) applied to all cuts')});",
     "toast('Slow Fade (1.0s) applied to all cuts'+(p.transRandom?' \\u2014 RANDOM is ON: preview varies per scene, export uses this pick':''))});"),
    # B6 — (c) Very Slow Fade (1.5s) button toast: RANDOM warning appended.
    ("toast('Very Slow Fade (1.5s) applied to all cuts')});",
     "toast('Very Slow Fade (1.5s) applied to all cuts'+(p.transRandom?' \\u2014 RANDOM is ON: preview varies per scene, export uses this pick':''))});"),
]

FILES = [
    "/home/hatch/workspace/your_files/apex-admin-build/index.html",
    "/home/hatch/workspace/your_files/apex-team-build/index.html",
]

def main():
    files = sys.argv[1:] or FILES
    for path in files:
        with open(path, "r", encoding="utf-8") as f:
            src = f.read()
        for i, (old, new) in enumerate(PATCHES, start=1):
            n = src.count(old)
            if n != 1:
                print("ABORT %s B%d: anchor count=%d (need exactly 1)" % (path, i, n))
                sys.exit(1)
            src = src.replace(old, new)
        with open(path, "w", encoding="utf-8") as f:
            f.write(src)
        print("OK %s — %d patches applied" % (path, len(PATCHES)))

if __name__ == "__main__":
    main()
