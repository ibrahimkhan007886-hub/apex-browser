# EXPORT-CIRCLE FIX — Round 36 (v1.0.7, NO version bump) — 2026-11-28.
# User report (Report B, INVESTIGATION-20261128-BACKGROUND.md): after a render
# finishes, the circular progress indicator stays on "Done 100%" forever.
# Root cause (verified in source): updateExportQueueUI() showed the circle whenever
# any job existed and jobs left S.renderJobs ONLY by user click (Dismiss/Cancel).
# Design constraint: the circle was the ONLY entry point to the Exports panel
# (click toggles S._eqPanelOpen; Save/Download lives in the panel row), so the
# circle must NOT auto-hide until the panel is reachable another way.
#
# Fix (this patch, BOTH builds, byte-identical logic):
#   (1) FIRST add a header "⬇ Exports" button (id hdrExports) that toggles
#       S._eqPanelOpen exactly like the circle click does — works even when the
#       circle is hidden. Admin + Team each keep their own header; the button is
#       added right after hdrOpenEditor ("Make Video") in both.
#   (2) THEN auto-hide ONLY the circle 5 seconds (EXPORT_CIRCLE_HIDE_MS=5000)
#       after ALL jobs are finished (done/failed — i.e. none rendering/queued).
#       The JOB stays in S.renderJobs; only the circle hides. A new render clears
#       the timer and the circle reappears. No hide while any job is running.
#   (3) positionExportPanel() falls back to the hdrExports button's rect when the
#       circle is hidden — otherwise a hidden circle's (0,0) rect would throw the
#       panel into the top-left corner when opened from the header button.
#
# TOUCHED: index.html only, in each build. NOT touched: Home sections, render-loop
# code, transition code, any CapCut/timing code (G10), main.js, package.json
# (version stays 1.0.7). No freeze, no build, no upload, no link.
# Fail-closed: every anchor must exist exactly once or the patch aborts with
# NO writes to that build.
# Run:  python3 patch.py            (both live builds)
#       python3 patch.py <dir> ...  (only the given build dirs — used by test.js
#                                    on temp copies, live source untouched)
import hashlib
import json
import os
import sys

BUILDS = [
    "/home/hatch/workspace/your_files/apex-admin-build",
    "/home/hatch/workspace/your_files/apex-team-build",
]

# Delay before the circle auto-hides once every job is finished. Documented here
# and in r36-staging/circle-docs.md (M23). 5 s: long enough to read "Done 100%",
# short enough that the circle is gone when the user looks back at the app.
EXPORT_CIRCLE_HIDE_MS = 5000

MARKER = "EXPORT_CIRCLE_HIDE_MS"


def md5(s):
    return hashlib.md5(s.encode("utf-8")).hexdigest()


def must_not_contain(src, anchor, label):
    if anchor in src:
        raise SystemExit("UNEXPECTED PRESENT (already patched?): " + label)
    return src


def replace_once(src, old, new, label):
    i = src.find(old)
    if i < 0:
        raise SystemExit("ANCHOR MISSING: " + label)
    if src.find(old, i + 1) >= 0:
        raise SystemExit("ANCHOR NOT UNIQUE: " + label)
    return src[:i] + new + src[i + len(old):]


def patch_index(src, build_name):
    must_not_contain(src, MARKER, build_name + " already patched?")
    must_not_contain(src, "hdrExports", build_name + " already patched?")
    must_not_contain(src, "_eqCircleHidden", build_name + " already patched?")
    must_not_contain(src, "_eqHideTimer", build_name + " already patched?")

    # ---- (1) Header Exports button, right after "Make Video" (same line, both builds) ----
    src = replace_once(
        src,
        '    <button class="btn" id="hdrOpenEditor">🎬 Make Video</button>',
        '    <button class="btn" id="hdrOpenEditor">🎬 Make Video</button>\n'
        '    <button class="btn" id="hdrExports" title="Exports — finished and running exports, Save / Download">⬇ Exports</button>',
        build_name + " header Exports button",
    )

    # ---- (2a) Hide-delay constant, just before updateExportQueueUI() ----
    src = replace_once(
        src,
        "function updateExportQueueUI(){",
        "/* EXPORT-CIRCLE R36 2026-11-28: circle auto-hide delay (ms) — the circle hides\n"
        "   this long after the LAST job finishes (all jobs done/failed, none rendering or\n"
        "   queued). Only the circle hides; the job STAYS in S.renderJobs so its\n"
        "   Save/Download row stays in the Exports panel (reachable via the header\n"
        "   Exports button). A new render clears the timer and the circle reappears. */\n"
        "var EXPORT_CIRCLE_HIDE_MS=" + str(EXPORT_CIRCLE_HIDE_MS) + ";\n"
        "function updateExportQueueUI(){",
        build_name + " EXPORT_CIRCLE_HIDE_MS constant",
    )

    # ---- (2b) Circle visibility: auto-hide 5 s after all jobs finish ----
    src = replace_once(
        src,
        "  // Circle: visible whenever any export exists (active/queued/done/failed) — never auto-hides while queue has jobs.\n"
        "  if(circle){\n"
        "    circle.classList.toggle('hidden', !jobs.length);",
        "  // Circle: visible while any export is active/queued, and for EXPORT_CIRCLE_HIDE_MS\n"
        "  // after the last job finishes — then it auto-hides (Report B fix, R36 2026-11-28).\n"
        "  // The job is NEVER removed here: only the circle hides, S.renderJobs keeps the\n"
        "  // job so Save/Download stays reachable via the header Exports button.\n"
        "  if(circle){\n"
        "    var _eqAnyActive=false; for(var _eqAi=0;_eqAi<jobs.length;_eqAi++){if(jobs[_eqAi].status==='rendering'||jobs[_eqAi].status==='queued'){_eqAnyActive=true;break}}\n"
        "    if(jobs.length&&!_eqAnyActive){\n"
        "      if(!S._eqHideTimer&&!S._eqCircleHidden){S._eqHideTimer=setTimeout(function(){S._eqHideTimer=null;S._eqCircleHidden=true;updateExportQueueUI();},EXPORT_CIRCLE_HIDE_MS);}\n"
        "    } else {\n"
        "      if(S._eqHideTimer){clearTimeout(S._eqHideTimer);S._eqHideTimer=null;}\n"
        "      S._eqCircleHidden=false;\n"
        "    }\n"
        "    circle.classList.toggle('hidden', !jobs.length||!!S._eqCircleHidden);",
        build_name + " circle auto-hide logic",
    )

    # ---- (1b) Wire the header button: same toggle the circle click uses ----
    src = replace_once(
        src,
        "  var closeBtn=document.getElementById('eqPanelClose'); if(closeBtn) closeBtn.addEventListener('click',function(){S._eqPanelOpen=false;updateExportQueueUI();});",
        "  var closeBtn=document.getElementById('eqPanelClose'); if(closeBtn) closeBtn.addEventListener('click',function(){S._eqPanelOpen=false;updateExportQueueUI();});\n"
        "  /* EXPORT-CIRCLE R36 2026-11-28: header Exports button opens the Exports panel —\n"
        "     same S._eqPanelOpen toggle as the circle click, works even when the circle\n"
        "     has auto-hidden. (initExportCircle runs after the header is in the DOM.) */\n"
        "  var hdrBtn=document.getElementById('hdrExports'); if(hdrBtn) hdrBtn.addEventListener('click',function(){S._eqPanelOpen=!S._eqPanelOpen;updateExportQueueUI();});",
        build_name + " hdrExports wiring",
    )

    # ---- (3) Panel position: fall back to the header button when circle is hidden ----
    src = replace_once(
        src,
        "  var r=circle.getBoundingClientRect();",
        "  var r=circle.getBoundingClientRect();\n"
        "  /* EXPORT-CIRCLE R36 2026-11-28: circle hidden (auto-hide) has a (0,0) rect —\n"
        "     anchor the panel under the header Exports button instead, or it would land\n"
        "     in the top-left corner when opened from the header. */\n"
        "  if((!r.width&&!r.height)||circle.classList.contains('hidden')){var _eqHb=document.getElementById('hdrExports');if(_eqHb) r=_eqHb.getBoundingClientRect();}",
        build_name + " positionExportPanel header fallback",
    )

    return src


def main():
    dirs = sys.argv[1:] or BUILDS
    for d in dirs:
        idx_path = os.path.join(d, "index.html")
        pkg_path = os.path.join(d, "package.json")
        with open(idx_path, "r", encoding="utf-8") as f:
            src = f.read()
        before = md5(src)
        with open(pkg_path, "r", encoding="utf-8") as f:
            version_before = json.load(f)["version"]
        patched = patch_index(src, os.path.basename(d))
        with open(idx_path, "w", encoding="utf-8") as f:
            f.write(patched)
        with open(pkg_path, "r", encoding="utf-8") as f:
            version_after = json.load(f)["version"]
        print(
            "%s: index.html md5 %s -> %s | version %s -> %s | delay %d ms"
            % (
                os.path.basename(d),
                before,
                md5(patched),
                version_before,
                version_after,
                EXPORT_CIRCLE_HIDE_MS,
            )
        )
        assert version_before == version_after == "1.0.7", "version must stay 1.0.7"
        assert MARKER in patched and "hdrExports" in patched
    print("PATCH OK — %d build(s), index.html only" % len(dirs))


if __name__ == "__main__":
    main()
