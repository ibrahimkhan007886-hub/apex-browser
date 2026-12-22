#!/usr/bin/env python3
"""TEAM SETTINGS — LATEST VERSION SECTION AT BOTTOM (2026-11-28, user order 00:04 PST).
Team app Settings ke SABSE NEECHE (last section) "Latest Version" display:
- current version vs latest available version (existing update-check flow ka result;
  naya check mechanism nahi).
- Update available -> "New Version Available: vX" + Download button (existing
  apex-download-update-bg flow; GAP 5 next-launch apply; GAP 3 changelog popup
  ko haath nahi).
- Up to date -> "You are on the latest version (vX)".
- Check fail (offline/error) -> version unknown, error chhupaya nahi.
- GAP 4 red blink box waisa hi rahe (alag kaam: indicator vs version info, G3).
Team ONLY. Admin + main.js untouched. Fail-closed: har anchor exactly once, nahi
to kuch nahi likhta. Race guard: likhne se pehle file ka md5 dobara check karta hai
(GAP 5 agent parallel me kaam kar raha hai) — badla ho to abort.
"""
import hashlib
import sys

TEAM = '/home/hatch/workspace/your_files/apex-team-build/index.html'

HTML_ANCHOR = '    <div id="apexAdminSection"></div>\n  </div>\n</div>'
HTML_NEW = '''    <div id="apexAdminSection"></div>
    <hr>
    <h3 style="margin-top:10px">⬇ Latest Version</h3>
    <div id="apexLatestVersionBox" style="font-size:13px;color:#c8d2e8">Latest version: checking…</div>
    <div class="keyrow"><button class="btn gold small hidden" id="btnDownloadLatestVersion">⬇ Download New Version</button><span class="status" id="latestVersionStatus"></span></div>
  </div>
</div>'''

JS_ANCHOR = "  if(st) st.textContent='';\n}\nfunction apexCheckUpdateManual(){"
JS_NEW = """  if(st) st.textContent='';
}
/* TEAM LATEST-VERSION SECTION (2026-11-28, user: new version dikhe Team Settings ke
   LAST me, niche — TEAM-LATEST-VERSION): version INFO only — current vs latest.
   Check naya nahi banata: existing apexFillUpdateBox ka result use karta hai (wrapper
   neeche). GAP 4 blink box (apexUpdateLatestBox) alag hai — wo update-available
   INDICATOR hai, ye section version INFO hai (dedupe G3: ek cheez do jagah duplicate
   nahi, kaam alag). Download button existing apex-download-update-bg flow call karta
   hai (GAP 5: download → agle launch par auto-apply, koi Restart prompt nahi).
   GAP 3 changelog popup ko haath nahi lagata — wo auto-flow ka hai, ye manual
   Settings click hai (seedha download). */
var _latestVerAvailable=null, _latestVerDownloaded=null;
function apexFillLatestVersionSection(r){
  var box=document.getElementById('apexLatestVersionBox'); if(!box) return;
  var dl=document.getElementById('btnDownloadLatestVersion');
  var st=document.getElementById('latestVersionStatus');
  if(!r){ box.textContent='Latest version: unknown — update check not available in this build.'; if(dl) dl.classList.add('hidden'); if(st) st.textContent=''; return; }
  var cur=r.currentVersion||'unknown';
  if(r.error){ box.textContent='Current version: v'+cur+' · Latest version: unknown — update check failed: '+r.error; if(dl) dl.classList.add('hidden'); if(st) st.textContent=''; return; }
  if(!r.configured){ box.textContent='Current version: v'+cur+' · Latest version: unknown — no update URL configured.'; if(dl) dl.classList.add('hidden'); if(st) st.textContent=''; return; }
  if(r.updateAvailable){
    _latestVerAvailable=r.latestVersion;
    box.innerHTML='Current version: v'+apexEsc(cur)+' · Latest version: v'+apexEsc(r.latestVersion)+' — <b>New Version Available: v'+apexEsc(r.latestVersion)+'</b>';
    if(_latestVerDownloaded===r.latestVersion){
      if(dl) dl.classList.add('hidden');
      if(st) st.textContent='Downloaded — new version will be applied automatically the next time you open the app.';
    } else {
      if(dl){ if(_updDlUrl) dl.classList.remove('hidden'); else dl.classList.add('hidden'); }
      if(st) st.textContent='';
    }
  } else {
    box.textContent='Current version: v'+cur+' · Latest version: v'+(r.latestVersion||cur)+' — you are on the latest version.';
    if(dl) dl.classList.add('hidden');
    if(st) st.textContent='';
  }
}
function apexDownloadLatestVersion(){
  var st=document.getElementById('latestVersionStatus');
  var dl=document.getElementById('btnDownloadLatestVersion');
  if(!_updDlUrl){ if(st) st.textContent='No download URL — check for updates first.'; return; }
  var ver=_latestVerAvailable||(_autoUpdLast&&_autoUpdLast.latestVersion)||null;
  if(dl) dl.disabled=true;
  if(st) st.textContent='Downloading new version…';
  var done=function(ok,msg){
    if(dl) dl.disabled=false;
    if(st) st.textContent=msg;
    if(ok){ _latestVerDownloaded=ver; if(dl) dl.classList.add('hidden'); }
  };
  if(api.downloadUpdateBg){
    api.downloadUpdateBg(_updDlUrl, ver).then(function(res){
      if(res&&res.ok) done(true,'Downloaded — new version will be applied automatically the next time you open the app.');
      else done(false,'Download failed: '+((res&&res.error)||'unknown')+' — try again.');
    }).catch(function(){ done(false,'Download failed — try again.'); });
  } else {
    apexDoDownload(_updDlUrl, ver, st);
    if(dl) dl.disabled=false;
  }
}
var _apexFillUpdateBoxOrig=apexFillUpdateBox;
apexFillUpdateBox=function(r){ _apexFillUpdateBoxOrig(r); apexFillLatestVersionSection(r); };
(function(){ var b=document.getElementById('btnDownloadLatestVersion'); if(b) b.addEventListener('click',apexDownloadLatestVersion); if(!api.checkUpdate) apexFillLatestVersionSection(null); })();
function apexCheckUpdateManual(){"""


def md5(b):
    return hashlib.md5(b).hexdigest()


def main():
    with open(TEAM, 'rb') as f:
        raw = f.read()
    before = md5(raw)
    src = raw.decode('utf-8')

    # Idempotency: already patched -> nothing to do.
    if 'apexLatestVersionBox' in src:
        print('ALREADY PATCHED — apexLatestVersionBox present, nothing written. md5=' + before)
        return 0

    for name, anchor in (('HTML_ANCHOR', HTML_ANCHOR), ('JS_ANCHOR', JS_ANCHOR)):
        n = src.count(anchor)
        if n != 1:
            print('ABORT: %s count=%d (expected 1) — nothing written.' % (name, n))
            return 1

    new = src.replace(HTML_ANCHOR, HTML_NEW, 1).replace(JS_ANCHOR, JS_NEW, 1)

    # Race guard: GAP 5 agent may be editing the same file in parallel.
    with open(TEAM, 'rb') as f:
        raw2 = f.read()
    if md5(raw2) != before:
        print('ABORT: file changed under us (md5 %s -> %s) — nothing written.' % (before, md5(raw2)))
        return 1

    with open(TEAM, 'w', encoding='utf-8') as f:
        f.write(new)
    print('PATCHED Team index.html md5 %s -> %s' % (before, md5(new.encode('utf-8'))))
    print('anchors: HTML x1, JS x1; marker TEAM-LATEST-VERSION')
    return 0


if __name__ == '__main__':
    sys.exit(main())
