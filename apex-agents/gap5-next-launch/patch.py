#!/usr/bin/env python3
"""GAP 5 NEXT-LAUNCH AUTO-APPLY — 2026-11-28 00:00 PST (user decision).

User ne 2 options me se "Next launch par auto-apply" chuna (30s countdown nahi):
"Agli baar khulte hi: kuch nahi hoga abhi. Member jab app band karke dobara
kholega, tab naya version laga hua milega. Koi button, koi countdown nahi. Asa kr do."

CURRENT FLOW (Team): launch + 4h check -> GAP 3 changelog popup -> member
"Download Update" -> background download (apex-download-update-bg) -> success
par "Restart & Update" popup (apexUpdRestartPopup) -> click par apex-open-update
(naya exe kholo + purana 1.2s baad band). Admin renderer me auto flow hai hi
nahi — Admin sirf manual Download karta hai (apex-download-update, immediate
apply); Admin ka renderer chheda nahi jata.

NEW FLOW (GAP 5):
- Background download ke baad koi Restart prompt nahi. Download sirf
  electron-store me pending record karta hai: 'apexAutoUpdatePending'
  {version, path} (fresh download + already-downloaded dono paths).
- Agle launch par, window khulne se PEHLE, apexApplyPendingUpdate() pending
  update apply karta hai: naya exe launch + purana app band. Member ko kuch
  dabana nahi, koi countdown nahi.
- Guards (fail-safe, loop impossible): pending.version current se NEWER honi
  chahiye (apexVerNewer) — naya version khud ko dobara launch nahi karega;
  file maujood + size > 0 + .exe honi chahiye; openPath fail ho to pending +
  dedupe dono clear (agle check par fresh download) + normal launch.
- Renderer (Team only): apexUpdRestartPopup hata kar apexUpdNextLaunchPopup —
  sirf batata hai update agle launch par khud lag jayega, OK button se band
  hota hai, exe kholta nahi. GAP 3 changelog + Download click waisa hi.
- apex-open-update IPC handler RETAINED (harness UPD-M3, preload exposure) —
  auto flow ab use nahi karta; koi caller nahi bachta.
- main.js shared engine hai — dono builds me same patch (G2). Admin renderer
  me kuch badla nahi (wahan auto flow + restart prompt kabhi tha hi nahi).

Applies to: apex-team-build/main.js + apex-admin-build/main.js (M1-M4),
apex-team-build/index.html (T1-T4). Fail-closed: har anchor exactly once.
Usage: python3 patch.py
"""
import sys

# ---------------- main.js (both builds, identical update section) ----------------
M_ALREADY_OLD = (
    "    try {\n"
    "      var prev = store.get('apexAutoUpdateDownload', null);\n"
    "      if (prev && prev.version === version && prev.path === dest && fs.existsSync(dest) && fs.statSync(dest).size > 0) {\n"
    "        return { ok: true, path: dest, already: true, size: fs.statSync(dest).size };\n"
    "      }\n"
    "    } catch (e3) {}"
)
M_ALREADY_NEW = (
    "    try {\n"
    "      var prev = store.get('apexAutoUpdateDownload', null);\n"
    "      if (prev && prev.version === version && prev.path === dest && fs.existsSync(dest) && fs.statSync(dest).size > 0) {\n"
    "        /* GAP 5 NEXT-LAUNCH (2026-11-28): pehle se downloaded file bhi next launch par apply ho. */\n"
    "        try { store.set('apexAutoUpdatePending', { version: version, path: dest }); } catch (e3b) {}\n"
    "        return { ok: true, path: dest, already: true, size: fs.statSync(dest).size };\n"
    "      }\n"
    "    } catch (e3) {}"
)

M_FRESH_OLD = (
    "      sendProgress(true);\n"
    "      try { store.set('apexAutoUpdateDownload', { version: version, path: dest }); } catch (e6) {}\n"
    "      return { ok: true, path: dest, already: false, size: received };"
)
M_FRESH_NEW = (
    "      sendProgress(true);\n"
    "      try { store.set('apexAutoUpdateDownload', { version: version, path: dest }); } catch (e6) {}\n"
    "      /* GAP 5 NEXT-LAUNCH (2026-11-28, user decision \"Agli baar khulte hi\"): background\n"
    "         download ke baad koi Restart prompt nahi — ye pending record agle launch par\n"
    "         khud apply hota hai (apexApplyPendingUpdate, createWindow se pehle). */\n"
    "      try { store.set('apexAutoUpdatePending', { version: version, path: dest }); } catch (e6b) {}\n"
    "      return { ok: true, path: dest, already: false, size: received };"
)

M_COMMENT_OLD = (
    "// Team app: launch par check + har 4 ghante me dobara; naya version mile to background me\n"
    "// auto-download (progress events), download poora hote hi renderer \"Restart & Update\" dikhata hai."
)
M_COMMENT_NEW = (
    "// Team app: launch par check + har 4 ghante me dobara; naya version mile to background me\n"
    "// auto-download (progress events). GAP 5 NEXT-LAUNCH (2026-11-28): download poora hote hi\n"
    "// koi Restart prompt nahi — pending record ('apexAutoUpdatePending' {version, path}) agle\n"
    "// launch par khud apply hota hai (apexApplyPendingUpdate, window khulne se pehle)."
)

M_SETTING_OLD = (
    "// Setting: electron-store 'apexAutoUpdate' (default ON). Download record: 'apexAutoUpdateDownload'\n"
    "// {version, path} — dobara download nahi hota jab tak file maujood hai."
)
M_SETTING_NEW = (
    "// Setting: electron-store 'apexAutoUpdate' (default ON). Download record: 'apexAutoUpdateDownload'\n"
    "// {version, path} — dobara download nahi hota jab tak file maujood hai. Pending record:\n"
    "// 'apexAutoUpdatePending' {version, path} — next launch par apply hota hai."
)

APPLY_FN = """/* GAP 5 NEXT-LAUNCH AUTO-APPLY (2026-11-28, user decision "Agli baar khulte hi"):
   Background download ke baad koi "Restart & Update" prompt nahi aata — download
   sirf electron-store me pending record karta hai ('apexAutoUpdatePending'
   {version, path}). Agle launch par, window khulne se PEHLE, ye function pending
   update ko apply karta hai: naya exe launch + purana app band. Member ko kuch
   dabana nahi padta, koi countdown nahi.
   Guards (fail-safe, koi loop nahi):
   - pending.version current version se NEWER hona chahiye (apexVerNewer) — naya
     version khud ko dobara launch nahi karega (isliye loop impossible hai).
   - file maujood + size > 0 + .exe honi chahiye; warna pending clear + normal launch.
   - shell.openPath fail ho to pending + dedupe dono clear (agle check par fresh
     download) + normal launch — app kabhi atakti nahi.
   Returns true = update apply hua (caller window NA banaye), false = normal launch. */
async function apexApplyPendingUpdate(){
  var pend = null;
  try { pend = store.get('apexAutoUpdatePending', null); } catch (e) { pend = null; }
  if (!pend || !pend.path || !pend.version) return false;
  var p = String(pend.path), v = String(pend.version);
  var stale = !apexVerNewer(v, APEX_VERSION) || !/\\.exe$/i.test(p);
  if (!stale) {
    try { stale = !fs.existsSync(p) || fs.statSync(p).size <= 0; } catch (e2) { stale = true; }
  }
  if (stale) { try { store.delete('apexAutoUpdatePending'); } catch (e3) {} return false; }
  var openErr = null;
  try { openErr = await shell.openPath(p); } catch (e4) { openErr = String((e4 && e4.message) || e4); }
  if (openErr) {
    /* Naya exe khula nahi — pending + dedupe clear taaki agla check fresh download kare; app normal chalegi. */
    try { store.delete('apexAutoUpdatePending'); } catch (e5) {}
    try { store.delete('apexAutoUpdateDownload'); } catch (e6) {}
    return false;
  }
  try { store.delete('apexAutoUpdatePending'); } catch (e7) {}
  try { app.quit(); } catch (e8) {}
  return true;
}

"""

M_CREATE_OLD = "function createWindow() {\n  try { apexUsage(); } catch (e) {}"
M_CREATE_NEW = APPLY_FN + "function createWindow() {\n  try { apexUsage(); } catch (e) {}"

M_READY_OLD = "app.whenReady().then(createWindow);"
M_READY_NEW = (
    "app.whenReady().then(async function(){\n"
    "  /* GAP 5 NEXT-LAUNCH (2026-11-28): pending update ho to window khole bina naya\n"
    "     version launch karo + purana band karo. */\n"
    "  try { if (await apexApplyPendingUpdate()) return; } catch (e) {}\n"
    "  createWindow();\n"
    "});"
)

# ---------------- Team index.html ----------------
T_LABEL_OLD = "Auto-update — new version downloads automatically in the background, then asks once to Restart &amp; Update"
T_LABEL_NEW = "Auto-update — new version downloads automatically in the background and applies the next time you open the app"

T_COMMENT_OLD = (
    "   background me download hota hai (progress dikhta hai), poora hote hi \"Restart & Update\"\n"
    "   ka ek-click prompt aata hai — member ko kuch dabane ki zaroorat nahi. OFF ho to purana"
)
T_COMMENT_NEW = (
    "   background me download hota hai (progress dikhta hai). GAP 5 NEXT-LAUNCH (2026-11-28):\n"
    "   download poora hote hi koi \"Restart & Update\" prompt NAHI aata — update agle launch\n"
    "   par khud apply hota hai (main.js apexApplyPendingUpdate). Member ko kuch dabane ki\n"
    "   zaroorat nahi. OFF ho to purana"
)

T_CALL_OLD = "if(res&&res.ok){ _autoUpdDlPath=res.path; if(st) st.textContent='Update v'+r.latestVersion+' downloaded — restart to apply.'; apexUpdRestartPopup(r.latestVersion, res.path); }"
T_CALL_NEW = "if(res&&res.ok){ _autoUpdDlPath=res.path; if(st) st.textContent='Update v'+r.latestVersion+' downloaded — it will be applied automatically the next time you open the app.'; apexUpdNextLaunchPopup(r.latestVersion, res.path); }"

NEXT_LAUNCH_FN = """function apexUpdNextLaunchPopup(ver, filePath){
  /* GAP 5 NEXT-LAUNCH (2026-11-28): download poora hone par koi Restart button nahi —
     sirf ye bataya jata hai ki update agle launch par khud lag jayega. filePath sirf
     reference ke liye hai (Downloads me kahan pada hai); ye popup exe kholta nahi. */
  var old=document.getElementById('apexUpdDlPopup'); if(old) old.remove();
  var old2=document.getElementById('apexUpdPopup'); if(old2) old2.remove();
  var old3=document.getElementById('apexUpdChangesPopup'); if(old3) old3.remove();
  var p=document.createElement('div'); p.id='apexUpdPopup';
  p.style.cssText='position:fixed;right:16px;bottom:16px;z-index:400;background:#f5c542;color:#111;padding:12px 14px;font-weight:700;border-radius:12px;box-shadow:0 8px 30px rgba(0,0,0,.5);font-size:13px;max-width:440px';
  var t=document.createElement('div'); t.textContent='Update v'+ver+' downloaded — it will be applied automatically the next time you open the app.'; p.appendChild(t);
  var row=document.createElement('div'); row.style.cssText='display:flex;gap:10px;align-items:center;margin-top:10px';
  var x=document.createElement('button'); x.textContent='OK'; x.style.cssText='background:#111;color:#f5c542;border:none;border-radius:8px;padding:6px 14px;font-weight:900;cursor:pointer;white-space:nowrap';
  x.addEventListener('click',function(){ p.remove(); });
  row.appendChild(x); p.appendChild(row); document.body.appendChild(p);
}"""


def brace_end(src, i):
    """Balanced-brace end (string/comment aware, caption test.js pattern)."""
    d = 0
    q = None
    esc = False
    while i < len(src):
        c = src[i]
        if q:
            if esc:
                esc = False
            elif c == '\\':
                esc = True
            elif c == q:
                q = None
            i += 1
            continue
        if c in ("'", '"', '`'):
            q = c
            i += 1
            continue
        if c == '/':
            nx = src[i + 1] if i + 1 < len(src) else ''
            if nx == '/':
                while i < len(src) and src[i] != '\n':
                    i += 1
                continue
            if nx == '*':
                i += 2
                while i < len(src) and not (src[i] == '*' and i + 1 < len(src) and src[i + 1] == '/'):
                    i += 1
                i += 2
                continue
            i += 1
            continue
        if c in '{[':
            d += 1
        elif c in '}]':
            d -= 1
            if d == 0:
                return i + 1
        i += 1
    return -1


def replace_once(src, old, new, label, path):
    n = src.count(old)
    if n == 0:
        if new in src:
            print('SKIP %s %s: already patched' % (path, label))
            return src, True
        print('FAIL %s %s: anchor NOT FOUND (0)' % (path, label))
        return src, False
    if n != 1:
        print('FAIL %s %s: anchor found %d times (need exactly 1)' % (path, label, n))
        return src, False
    return src.replace(old, new), True


def replace_restart_fn(src, path):
    """Replace the whole apexUpdRestartPopup function (brace-matched) with the
    next-launch notice. Fail-closed: exactly one definition must exist."""
    marker = 'function apexUpdRestartPopup(ver, filePath){'
    n = src.count(marker)
    if n == 0:
        if 'function apexUpdNextLaunchPopup(' in src:
            print('SKIP %s restart-fn: already patched' % path)
            return src, True
        print('FAIL %s restart-fn: definition NOT FOUND (0)' % path)
        return src, False
    if n != 1:
        print('FAIL %s restart-fn: definition found %d times' % (path, n))
        return src, False
    start = src.index(marker)
    b = src.index('{', start)
    end = brace_end(src, b)
    if end < 0:
        print('FAIL %s restart-fn: unbalanced braces' % path)
        return src, False
    return src[:start] + NEXT_LAUNCH_FN + src[end:], True


MAIN_FILES = [
    '/home/hatch/workspace/your_files/apex-team-build/main.js',
    '/home/hatch/workspace/your_files/apex-admin-build/main.js',
]
TEAM_HTML = '/home/hatch/workspace/your_files/apex-team-build/index.html'

fails = []
for path in MAIN_FILES:
    with open(path, 'r', encoding='utf-8') as f:
        src = f.read()
    for label, old, new in (
        ('already-path pending', M_ALREADY_OLD, M_ALREADY_NEW),
        ('fresh-download pending', M_FRESH_OLD, M_FRESH_NEW),
        ('header comment', M_COMMENT_OLD, M_COMMENT_NEW),
        ('setting comment', M_SETTING_OLD, M_SETTING_NEW),
        ('apply fn insert', M_CREATE_OLD, M_CREATE_NEW),
        ('whenReady gate', M_READY_OLD, M_READY_NEW),
    ):
        src, good = replace_once(src, old, new, label, path)
        if not good:
            fails.append('%s %s' % (path, label))
    if fails:
        continue
    with open(path, 'w', encoding='utf-8') as f:
        f.write(src)
    print('OK %s (6 anchors)' % path)

with open(TEAM_HTML, 'r', encoding='utf-8') as f:
    src = f.read()
for label, old, new in (
    ('settings label', T_LABEL_OLD, T_LABEL_NEW),
    ('header comment', T_COMMENT_OLD, T_COMMENT_NEW),
    ('download success call', T_CALL_OLD, T_CALL_NEW),
):
    src, good = replace_once(src, old, new, label, TEAM_HTML)
    if not good:
        fails.append('%s %s' % (TEAM_HTML, label))
src, good = replace_restart_fn(src, TEAM_HTML)
if not good:
    fails.append('%s restart-fn' % TEAM_HTML)
if not fails:
    with open(TEAM_HTML, 'w', encoding='utf-8') as f:
        f.write(src)
    print('OK %s (4 anchors)' % TEAM_HTML)

if fails:
    print('PATCH ABORTED — %d failures, NO file written for failed items' % len(fails))
    sys.exit(1)
print('PATCH DONE')
