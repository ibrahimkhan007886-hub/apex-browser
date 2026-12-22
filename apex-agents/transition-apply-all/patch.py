#!/usr/bin/env python3
# TRANSITION APPLY ALL — patch 2026-11-28 (user order 23:28 PST)
# "jab koi ek transition select kare to Apply All par set hona chahiye ek saath"
# Design (mirrors the 2026-11-26 caption-preset auto-apply-to-all fix):
#  - transScope default 'all' (new projects + saved 'scene' migrates on load via fixProj)
#  - transition pick (fxgrid cards + old Cut/Fade/Slide/Zoom) applies to ALL scenes:
#    setSceneTrans with scope 'all' sets p.transFx + clears p.sceneTrans
#  - per-scene override KEPT: tap "This Scene Only" first -> that pick is scene-only
#    (one-shot: scope auto-resets to 'all' after a scene-only pick)
#  - spApplyFade / spFadeSlow / spFadeVSlow now REALLY clear sceneTrans (their
#    "applied to all cuts" toast was a lie before: overrides survived)
#  - Studio Pro spTrans dropdown already cleared sceneTrans; scope='all' added
# G10: buildWindows / placeImageFile / extendLastWindowToAudio / buildCapChunks /
# createCapCutDraft untouched. CapCut mapping untouched — only the VALUE propagates
# (Fast Render + CapCut draft both read sceneTransOf/effectiveTransFx per scene).
# Fail-closed: every anchor must occur EXACTLY once per file, else abort.
import sys

PATCHES = [
    # A1 — project literal default
    ("transScope:'scene',fxScope:'scene',",
     "transScope:'all',fxScope:'scene',"),
    # A2 — fixProj migration (runs on every ensureProject, incl. saved projects)
    ("if(!p.transScope)p.transScope='scene';",
     "p.transScope='all';/* TRANS-APPLY-ALL 2026-11-28: apply-all is the default - saved 'scene' scope migrates to 'all' on load; per-scene is a one-shot override via the panel toggle, scope resets to 'all' after a scene-only pick */"),
    # A3 — panel note (transitions panel only; effects panel text untouched)
    ("'<p class=\"note\" style=\"margin-top:8px\">CapCut popular transitions — applied <b>per scene (per clip)</b>, not on the whole video. Pick a scene on the timeline, then pick a transition. New scenes fade in by default.</p>'+",
     "'<p class=\"note\" style=\"margin-top:8px\">Pick a transition - it applies to <b>ALL scenes at once</b>. Tap \"This Scene Only\" first if you want a different transition on just one scene. New scenes use the All Scenes transition.</p>'+"),
    # A4 — old Cut/Fade/Slide/Zoom options: apply-all + toast + one-shot revert
    ("sp.querySelectorAll('[data-trans]').forEach(function(b){b.addEventListener('click',function(){p.transition=b.getAttribute('data-trans');setSceneTrans(p,ED.idx,({none:'cut',fade:'slowfade',slide:'slideleft',zoom:'zoomin'})[p.transition]||'cut');refreshPanel(key);showScene(ED.idx)})});",
     "sp.querySelectorAll('[data-trans]').forEach(function(b){b.addEventListener('click',function(){var _wasScene=(p.transScope==='scene');p.transition=b.getAttribute('data-trans');setSceneTrans(p,ED.idx,({none:'cut',fade:'slowfade',slide:'slideleft',zoom:'zoomin'})[p.transition]||'cut');if(_wasScene)p.transScope='all';refreshPanel(key);showScene(ED.idx);var _n=(S.windows||[]).length;var _nm=({none:'Cut',fade:'Fade',slide:'Slide',zoom:'Zoom Cut'})[p.transition]||p.transition;toast('Transition: '+_nm+(_wasScene?' (Scene '+(ED.idx+1)+' only - next pick applies to all scenes)':' - applied to all '+_n+' scenes'))})});"),
    # A5 — fxgrid transition cards: apply-all + toast + one-shot revert
    ("sp.querySelectorAll('[data-tfx]').forEach(function(b){b.addEventListener('click',function(){setSceneTrans(p,ED.idx,b.getAttribute('data-tfx'));refreshPanel(key);showScene(ED.idx);toast('Transition: '+b.textContent.trim()+(p.transScope==='scene'?' (Scene '+(ED.idx+1)+' only)':' (all scenes)'))})});",
     "sp.querySelectorAll('[data-tfx]').forEach(function(b){b.addEventListener('click',function(){var _wasScene=(p.transScope==='scene');var _tid=b.getAttribute('data-tfx');setSceneTrans(p,ED.idx,_tid);if(_wasScene)p.transScope='all';refreshPanel(key);showScene(ED.idx);var _n=(S.windows||[]).length;toast('Transition: '+b.textContent.trim()+(_wasScene?' (Scene '+(ED.idx+1)+' only - next pick applies to all scenes)':' - applied to all '+_n+' scenes'))})});"),
    # A6 — Apply "Slow Fade" to all cuts: really clear overrides now
    ("var af=$('spApplyFade');if(af)af.addEventListener('click',function(){p.transFx='slowfade';p.transition='fade';refreshPanel(key);showScene(ED.idx);toast('Slow Fade applied to all cuts')});",
     "var af=$('spApplyFade');if(af)af.addEventListener('click',function(){p.transFx='slowfade';p.transition='fade';p.sceneTrans={};p.transScope='all';refreshPanel(key);showScene(ED.idx);toast('Slow Fade applied to all cuts')});"),
    # A7 — Slow Fade (1.0s): really clear overrides now
    ("var fs1=$('spFadeSlow');if(fs1)fs1.addEventListener('click',function(){p.transFx='slowfade';p.transition='fade';p.transDur=1.0;refreshPanel(key);showScene(ED.idx);toast('Slow Fade (1.0s) applied to all cuts')});",
     "var fs1=$('spFadeSlow');if(fs1)fs1.addEventListener('click',function(){p.transFx='slowfade';p.transition='fade';p.transDur=1.0;p.sceneTrans={};p.transScope='all';refreshPanel(key);showScene(ED.idx);toast('Slow Fade (1.0s) applied to all cuts')});"),
    # A8 — Very Slow Fade (1.5s): really clear overrides now
    ("var fs2=$('spFadeVSlow');if(fs2)fs2.addEventListener('click',function(){p.transFx='slowfade';p.transition='fade';p.transDur=1.5;refreshPanel(key);showScene(ED.idx);toast('Very Slow Fade (1.5s) applied to all cuts')});",
     "var fs2=$('spFadeVSlow');if(fs2)fs2.addEventListener('click',function(){p.transFx='slowfade';p.transition='fade';p.transDur=1.5;p.sceneTrans={};p.transScope='all';refreshPanel(key);showScene(ED.idx);toast('Very Slow Fade (1.5s) applied to all cuts')});"),
    # A9 — Studio Pro transition dropdown: scope='all' for consistency
    ("var tr=(($('spTrans')||{}).value)||'slowfade'; p.transFx=tr; p.sceneTrans={};",
     "var tr=(($('spTrans')||{}).value)||'slowfade'; p.transFx=tr; p.sceneTrans={}; p.transScope='all';"),
]

FILES = [
    "/home/hatch/workspace/your_files/apex-admin-build/index.html",
    "/home/hatch/workspace/your_files/apex-team-build/index.html",
]

def main():
    for path in FILES:
        with open(path, "r", encoding="utf-8") as f:
            src = f.read()
        for i, (old, new) in enumerate(PATCHES, start=1):
            n = src.count(old)
            if n != 1:
                print("ABORT %s A%d: anchor count=%d (need exactly 1)" % (path, i, n))
                sys.exit(1)
            src = src.replace(old, new)
        with open(path, "w", encoding="utf-8") as f:
            f.write(src)
        print("OK %s — %d patches applied" % (path, len(PATCHES)))

if __name__ == "__main__":
    main()
