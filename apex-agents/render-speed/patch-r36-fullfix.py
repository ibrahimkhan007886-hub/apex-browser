#!/usr/bin/env python3
# RENDER-SPEED FIX 2026-11-28 — Round 36 FULL FIX (background render throttle), v1.0.7 (no version bump).
#
# APPROACH CHOSEN: mitigation stack (investigation options 1 + 2 + 3 + realtime fallback).
# Hidden BrowserWindow (option 4) was assessed FIRST and REJECTED for this round:
#   startRender/startFastRender are inseparable from the visible renderer — they read
#   the S global + DOM ($ renderDone/rdName/rdSave, updateExportQueueUI, toast,
#   renderProjectLists), draw via drawRenderFrame (S + DOM + preloaded images),
#   and use canvas.captureStream + MediaRecorder + VideoEncoder + AudioContext /
#   OfflineAudioContext, all renderer objects. S.audioURL / S.musicURL are blob:
#   URLs created in the visible renderer and are NOT usable in another window;
#   moving the loop would mean serialising all audio + images over IPC and keeping
#   a second copy of S (projects/windows/extraMedia/captions) in sync — a second
#   app instance, not a loop move. Unsafe within one round; the stack below closes
#   every throttle vector the investigation found, at the source.
#
# WHAT IT DOES (both builds, byte-identical logic):
#   main.js    (a) backgroundThrottling:false in createWindow webPreferences —
#                  renderer timers + rAF keep firing while backgrounded.
#              (b) powerSaveBlocker.start('prevent-app-suspension'), per-render
#                  lifetime: renderer asks at render start, releases at render
#                  end/fail; before-quit releases as a safety net. NOT app
#                  lifetime (would hold the PC awake while idle).
#              (c) IPC handlers apex-render-psb-start / apex-render-psb-stop.
#   preload.js (d) apexAPI.renderPsbStart / renderPsbStop exposed.
#   index.html (e) apexYield(): MessageChannel yield — NOT subject to Chromium's
#                  ~1000ms background setTimeout clamp. Replaces both setTimeout(0)
#                  yields in the fast loop.
#              (f) fps gate background-aware: fastRenderShouldBail(..., isHidden)
#                  NEVER bails while hidden; probe/rolling checkpoints reset
#                  their measurement windows while hidden instead of bailing,
#                  so a backgrounded probe can never throw FAST-TOO-SLOW into
#                  the (background-frozen) realtime path.
#              (g) realtime path: rAF draw loop falls back to a setTimeout timer
#                  while document.hidden. The timer is itself ~1000ms-clamped
#                  while hidden, so background realtime draws ~1 frame/sec —
#                  but el is wall-clock, so the render still FINISHES on
#                  schedule (MediaRecorder keeps recording); it just never
#                  freezes at zero progress the way rAF does.
#              (h) PSB start/stop wired into startRender + startFastRender
#                  (success + _srFail paths; fast-render catch falls back to
#                  startRender, which re-starts the idempotent blocker).
#
# USAGE:  python3 patch-r36-fullfix.py            (applies to both builds)
#         python3 patch-r36-fullfix.py --print <file>
#             prints the patched content of one file to stdout WITHOUT writing
#             (used by render-speed/test.js: patch applied IN MEMORY, then the
#             patched text is extracted + vm-tested).
# Idempotent: re-running skips replacements already applied. Any anchor that is
# neither found exactly as expected nor already applied FAILS LOUDLY (exit 1).
# NEVER touches: Home sections, transition/circle code, CapCut/timing code
# (G10: buildWindows, placeImageFile, extendLastWindowToAudio, buildCapChunks,
# createCapCutDraft, preflight), version strings, freeze dir, .exe files.
import sys, os

ADMIN = '/home/hatch/workspace/your_files/apex-admin-build'
TEAM = '/home/hatch/workspace/your_files/apex-team-build'
BUILDS = [ADMIN, TEAM]

def replace(src, old, new, expect=1, label=''):
    # Idempotent: if the replacement text is already present, this step is done.
    # (Checked FIRST because insertion replacements keep their anchor in the file —
    # re-matching the anchor would duplicate the insert.)
    if new in src:
        return src
    n = src.count(old)
    if n == expect:
        return src.replace(old, new)
    raise SystemExit('PATCH FAIL [%s]: anchor count=%d expected=%d\nANCHOR: %r' % (label, n, expect, old[:160]))

def patch_index(src):
    # --- (helpers) apexYield + apexRenderPsb, hoisted function decls, before startFastRender ---
    src = replace(src,
"""async function startFastRender(project, imgs, qjob, onDone){""",
"""/* RENDER-SPEED FIX 2026-11-28 (R36 FULL FIX — background render throttle):
   apexYield: MessageChannel yield — postMessage is NOT subject to Chromium's
   ~1000ms background setTimeout clamp, so the fast loop keeps its pace when the
   user switches to Chrome. Falls back to setTimeout(0) only where MessageChannel
   does not exist. apexRenderPsb: asks main for the power-save blocker at render
   start, releases it at render end/fail; no-op in the browser (no apexAPI). */
var _apexYieldCh=(typeof MessageChannel!=='undefined')?new MessageChannel():null;
var _apexYieldQ=[];
if(_apexYieldCh){ _apexYieldCh.port1.onmessage=function(){ var _fn=_apexYieldQ.shift(); if(_fn) _fn(); }; }
function apexYield(){ if(_apexYieldCh){ return new Promise(function(res){ _apexYieldQ.push(res); _apexYieldCh.port2.postMessage(0); }); } return new Promise(function(res){ setTimeout(res,0); }); }
function apexRenderPsb(on){ try{ if(window.apexAPI&&window.apexAPI.renderPsbStart&&window.apexAPI.renderPsbStop){ if(on){ var _p=window.apexAPI.renderPsbStart(); if(_p&&_p.catch)_p.catch(function(){}); } else { var _q=window.apexAPI.renderPsbStop(); if(_q&&_q.catch)_q.catch(function(){}); } } }catch(e){} }
async function startFastRender(project, imgs, qjob, onDone){""",
        1, 'index helpers before startFastRender')
    # --- (f) fps gate: 6th param isHidden, never bail while hidden ---
    src = replace(src,
"""  function fastRenderShouldBail(fpsMeasured, framesDone, totalFrames, totalSecs, projFps){
    if(!fpsMeasured||fpsMeasured<=0) return false;""",
"""  function fastRenderShouldBail(fpsMeasured, framesDone, totalFrames, totalSecs, projFps, isHidden){
    if(isHidden) return false; /* R36: a backgrounded probe measures the throttle, not the PC — never bail on it */
    if(!fpsMeasured||fpsMeasured<=0) return false;""",
        1, 'index gate isHidden')
    # --- (f) probe checkpoint at f=90: hidden -> reset windows, never bail ---
    src = replace(src,
"""      if(f===90 && totalFrames>120){
        var _frProbeFps=75/Math.max(0.001,(performance.now()-_frProbeT0)/1000);
        if(fastRenderShouldBail(_frProbeFps,90,totalFrames,total,fps)){ _frSlowFps=_frProbeFps; throw new Error('FAST-TOO-SLOW'); }
        _frWinT0=performance.now(); _frWinF0=90;
      }""",
"""      if(f===90 && totalFrames>120){
        if(document.hidden){ _frProbeT0=performance.now(); _frWinT0=performance.now(); _frWinF0=90; /* R36: hidden probe is throttle-polluted — reset the windows, never bail; rolling checks re-measure when visible */ }
        else{
        var _frProbeFps=75/Math.max(0.001,(performance.now()-_frProbeT0)/1000);
        if(fastRenderShouldBail(_frProbeFps,90,totalFrames,total,fps,document.hidden)){ _frSlowFps=_frProbeFps; throw new Error('FAST-TOO-SLOW'); }
        _frWinT0=performance.now(); _frWinF0=90;
        }
      }""",
        1, 'index probe hidden reset')
    # --- (f) rolling checkpoint: hidden -> reset window, never bail ---
    src = replace(src,
"""      if(f>90 && f%300===0 && f<totalFrames-30){
        var _frWinFps=(f-_frWinF0)/Math.max(0.001,(performance.now()-_frWinT0)/1000);
        if(fastRenderShouldBail(_frWinFps,f,totalFrames,total,fps)){ _frSlowFps=_frWinFps; throw new Error('FAST-TOO-SLOW'); }
        _frWinT0=performance.now(); _frWinF0=f;
      }""",
"""      if(f>90 && f%300===0 && f<totalFrames-30){
        if(document.hidden){ _frWinT0=performance.now(); _frWinF0=f; /* R36: hidden window restarts, never bails */ }
        else{
        var _frWinFps=(f-_frWinF0)/Math.max(0.001,(performance.now()-_frWinT0)/1000);
        if(fastRenderShouldBail(_frWinFps,f,totalFrames,total,fps,document.hidden)){ _frSlowFps=_frWinFps; throw new Error('FAST-TOO-SLOW'); }
        _frWinT0=performance.now(); _frWinF0=f;
        }
      }""",
        1, 'index rolling hidden reset')
    # --- gate comment: background clamping is no longer a bail regime ---
    src = replace(src,
"""       covers regimes no probe can see: software-encoder bottleneck, background-window setTimeout
       clamping (~1000ms), Ken Burns-heavy scenes. */""",
"""       covers regimes no probe can see: software-encoder bottleneck, Ken Burns-heavy scenes.
       Background windows are NOT a bail regime any more (R36: MessageChannel yield +
       backgroundThrottling:false + powerSaveBlocker keep the fast loop running; the gate
       never bails while document.hidden). */""",
        1, 'index gate comment')
    # --- (e) both setTimeout(0) yields -> apexYield ---
    src = replace(src, "await new Promise(function(r){ setTimeout(r,0); });",
                  "await apexYield();", 2, 'index yields to apexYield')
    # --- (g) realtime rAF -> timer fallback while hidden ---
    src = replace(src,
"""    if(el<total && job.active){requestAnimationFrame(draw)}""",
"""    if(el<total && job.active){ if(document.hidden){ setTimeout(draw, 1000/fps); } else { requestAnimationFrame(draw); } } /* R36: rAF never fires while hidden — timer fallback keeps the realtime render moving (el is wall-clock, so it still finishes on time) */""",
        1, 'index realtime hidden fallback')
    # --- (h) startRender: PSB start (anchor = job line WITHOUT the Fast suffix) ---
    src = replace(src,
"""  var job=qjob||{active:true,pct:0,projectId:project.id,name:project.name+' · '+(parseInt(project.res,10)===1440?'2K':project.res+'p')+' · '+(project.aspect||'16:9')};
  job.active=true; job.status='rendering'; job.pct=0; S.renderJob=job;""",
"""  var job=qjob||{active:true,pct:0,projectId:project.id,name:project.name+' · '+(parseInt(project.res,10)===1440?'2K':project.res+'p')+' · '+(project.aspect||'16:9')};
  job.active=true; job.status='rendering'; job.pct=0; S.renderJob=job;
  apexRenderPsb(true); /* R36: hold the power-save blocker for this render */""",
        1, 'index startRender psb start')
    # --- (h) _srFail: PSB stop ---
    src = replace(src,
"""    job.active=false; job.status='failed'; job.error=String((err&&err.message)?err.message:err||'Render fail').slice(0,80);""",
"""    job.active=false; job.status='failed'; job.error=String((err&&err.message)?err.message:err||'Render fail').slice(0,80);
    apexRenderPsb(false); /* R36: release the blocker on render fail */""",
        1, 'index _srFail psb stop')
    # --- (h) startRender onstop success: PSB stop ---
    src = replace(src,
"""    renderProjectLists(); updateExportQueueUI();
    toast("✓ Render complete — "+job.name+" download is ready");
    S._rq=null; if(onDone)onDone(job);""",
"""    renderProjectLists(); updateExportQueueUI();
    toast("✓ Render complete — "+job.name+" download is ready");
    apexRenderPsb(false); /* R36: release the blocker on render done */
    S._rq=null; if(onDone)onDone(job);""",
        1, 'index startRender onstop psb stop')
    # --- (h) startFastRender: PSB start (after the encoder checks, before the loop) ---
    src = replace(src,
"""  var total=totalDur();
  var t0=performance.now();""",
"""  var total=totalDur();
  var t0=performance.now();
  apexRenderPsb(true); /* R36: hold the power-save blocker for this render */""",
        1, 'index fastRender psb start')
    # --- (h) startFastRender success: PSB stop ---
    src = replace(src,
"""    toast('✓ Fast Render complete — '+fname+' ('+secs+'s for '+fmt(total)+' video, encoder: '+_encLabel+')');
    S._rq=null; if(onDone)onDone(job);""",
"""    toast('✓ Fast Render complete — '+fname+' ('+secs+'s for '+fmt(total)+' video, encoder: '+_encLabel+')');
    apexRenderPsb(false); /* R36: release the blocker on render done */
    S._rq=null; if(onDone)onDone(job);""",
        1, 'index fastRender success psb stop')
    # --- post-conditions ---
    if 'setTimeout(r,0)' in src:
        raise SystemExit('PATCH FAIL [index post]: setTimeout(r,0) still present')
    if src.count('await apexYield();') != 3:
        raise SystemExit('PATCH FAIL [index post]: apexYield call sites != 3') # R51 2026-11-30: was 2 — R50 added a third yield site (_r50LastYield 100ms gate); all 3 are legitimate render-loop yields
    if src.count('document.hidden') != 6:
        raise SystemExit('PATCH FAIL [index post]: document.hidden count=%d expected=6' % src.count('document.hidden'))
    if src.count('apexRenderPsb(true)') != 2 or src.count('apexRenderPsb(false)') != 4:
        raise SystemExit('PATCH FAIL [index post]: psb start/stop counts wrong') # R51 2026-11-30: stops were 3 in R36 — a 4th release was added later on a render-fail path (line ~10187: apexRenderPsb(false); S._rq=null; S.renderJob=null); all 4 are legitimate releases, identical in the pre-R51 backup
    return src

def patch_main(src):
    # --- (b) powerSaveBlocker import ---
    # R51 2026-11-30: idempotency here is semantic — later rounds added `session` to the
    # same import line, so the exact R36 replacement text no longer appears verbatim even
    # though powerSaveBlocker IS imported. Skip when the import already carries it.
    _imp_line = src.split("require('electron')")[0].rsplit('\n', 1)[-1]
    if 'powerSaveBlocker' not in _imp_line:
        src = replace(src,
"const { app, BrowserWindow, ipcMain, dialog, shell } = require('electron');",
"const { app, BrowserWindow, ipcMain, dialog, shell, powerSaveBlocker } = require('electron');",
        1, 'main electron import')
    # --- (b) PSB helpers + IPC handlers, before createWindow ---
    src = replace(src,
"""function createWindow() {""",
"""// ---- RENDER-SPEED FIX 2026-11-28 (R36 FULL FIX — background render throttle) ----
// powerSaveBlocker keeps the OS from suspending the app while a render runs.
// Lifetime is PER RENDER (not app lifetime — holding 'prevent-app-suspension'
// forever would keep the PC awake while idle): the renderer asks at render start
// (apexRenderPsb(true)) and releases at render end/fail; start is idempotent so
// a Fast Render falling back to realtime render never double-starts, and
// before-quit releases it as a safety net.
var _apexPsbId=null;
function apexRenderPsbStart(){ try{ if(_apexPsbId===null){ _apexPsbId=powerSaveBlocker.start('prevent-app-suspension'); } return {ok:true, id:_apexPsbId}; }catch(e){ return {ok:false, error:String((e&&e.message)||e)}; } }
function apexRenderPsbStop(){ try{ if(_apexPsbId!==null){ powerSaveBlocker.stop(_apexPsbId); _apexPsbId=null; } return {ok:true}; }catch(e){ _apexPsbId=null; return {ok:false, error:String((e&&e.message)||e)}; } }
ipcMain.handle('apex-render-psb-start', function(){ return apexRenderPsbStart(); });
ipcMain.handle('apex-render-psb-stop', function(){ return apexRenderPsbStop(); });

function createWindow() {""",
        1, 'main psb helpers')
    # --- (a) backgroundThrottling:false in createWindow webPreferences ---
    src = replace(src,
"""      sandbox: false
    }""",
"""      sandbox: false,
      backgroundThrottling: false /* R36: renderer timers + rAF keep firing while the window is backgrounded/minimised */
    }""",
        1, 'main backgroundThrottling')
    # --- (b) before-quit safety release ---
    src = replace(src,
"""app.on('before-quit', () => { try { apexTelemetryClose(); } catch (e) {} });""",
"""app.on('before-quit', () => { try { apexTelemetryClose(); } catch (e) {} try { apexRenderPsbStop(); } catch (e) {} });""",
        1, 'main before-quit psb stop')
    if "powerSaveBlocker.start('prevent-app-suspension')" not in src:
        raise SystemExit('PATCH FAIL [main post]: powerSaveBlocker.start missing')
    if 'backgroundThrottling: false' not in src:
        raise SystemExit('PATCH FAIL [main post]: backgroundThrottling missing')
    return src

def patch_preload(src):
    # --- (d) expose PSB calls to the renderer ---
    src = replace(src,
"""  renderShowInFolder: (p) => ipcRenderer.invoke('render-show-in-folder', p),""",
"""  renderShowInFolder: (p) => ipcRenderer.invoke('render-show-in-folder', p),
  // R36 FULL FIX: power-save blocker for renders (main: apex-render-psb-start/stop).
  renderPsbStart: () => ipcRenderer.invoke('apex-render-psb-start'),
  renderPsbStop: () => ipcRenderer.invoke('apex-render-psb-stop'),""",
        1, 'preload psb api')
    return src

PATCHERS = {'index.html': patch_index, 'main.js': patch_main, 'preload.js': patch_preload}

def patched_text(build_dir, fname):
    with open(os.path.join(build_dir, fname), encoding='utf-8') as f:
        return PATCHERS[fname](f.read())

def main():
    if len(sys.argv) == 3 and sys.argv[1] == '--print':
        # print patched content of one file to stdout; writes NOTHING (test.js uses this)
        fpath = sys.argv[2]
        fname = os.path.basename(fpath)
        build_dir = os.path.dirname(os.path.abspath(fpath))
        with open(fpath, encoding='utf-8') as f:
            sys.stdout.write(PATCHERS[fname](f.read()))
        return 0
    if len(sys.argv) != 1:
        print('usage: patch-r36-fullfix.py [--print <file>]', file=sys.stderr)
        return 2
    for build_dir in BUILDS:
        for fname in ('index.html', 'main.js', 'preload.js'):
            fpath = os.path.join(build_dir, fname)
            with open(fpath, encoding='utf-8') as f:
                new = PATCHERS[fname](f.read())
            with open(fpath, 'w', encoding='utf-8') as f:
                f.write(new)
            print('patched', fpath)
    print('R36 FULL FIX applied to Admin + Team (v1.0.7, no version bump)')
    return 0

if __name__ == '__main__':
    sys.exit(main())
