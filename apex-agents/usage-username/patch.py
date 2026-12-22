#!/usr/bin/env python3
"""USAGE USERNAME COLUMN — patch (2026-11-27 12:41 PST, user screenshot request).
Admin Usage table me har PC ke saamne USERNAME dikhe (kaun login hai: user 1/2/3/4/5).
Abhi sirf anonymous pcId dikhta hai.
Fail-closed: every anchor must occur exactly once per file, else abort
BEFORE writing anything. No build/upload/share/links here.

Targets:
  - NEW ~/workspace/your_files/apex-telemetry-worker-v4.js (from v3; v3 AND v2 untouched)
  - apex-{admin,team}-build/main.js  (apexTelemetryUsername helper + send/close payload)
  - apex-admin-build/index.html      (Username column in Usage — All PCs table)
  - ~/workspace/apex-agents/run-all.js (TEAM-M13..M15)
"""
import os, sys, hashlib

HOME = os.path.expanduser('~')
YF = os.path.join(HOME, 'workspace', 'your_files')
ADMIN = os.path.join(YF, 'apex-admin-build')
TEAM = os.path.join(YF, 'apex-team-build')
AGENTS = os.path.join(HOME, 'workspace', 'apex-agents')

def read(p):
    with open(p, 'r', encoding='utf-8') as f:
        return f.read()

def write(p, s):
    with open(p, 'w', encoding='utf-8') as f:
        f.write(s)

def md5(p):
    return hashlib.md5(open(p, 'rb').read()).hexdigest()

def patch(path, anchor, replacement, count=1):
    s = read(path)
    n = s.count(anchor)
    if n != count:
        print('ABORT: %s anchor found %d times (need %d): %r' % (path, n, count, anchor[:90]))
        sys.exit(1)
    write(path, s.replace(anchor, replacement, 1))
    print('patched: %s :: %s' % (os.path.basename(path), anchor[:60].replace('\n', ' ')))

def patch_text(s, anchor, replacement, label):
    n = s.count(anchor)
    if n != 1:
        print('ABORT (worker v4): anchor found %d times (need 1): %r' % (n, anchor[:90]))
        sys.exit(1)
    print('worker v4: %s' % label)
    return s.replace(anchor, replacement, 1)

# ---------------------------------------------------------------- Worker v4 (from v3; v3 untouched)
v3_path = os.path.join(YF, 'apex-telemetry-worker-v3.js')
v3_md5_before = md5(v3_path)
v3 = read(v3_path)
v4 = v3
v4 = patch_text(v4,
    "// WORKER v3 — based on apex-telemetry-worker-v2.js (v2 endpoints UNCHANGED).\n// v3 ADDS: (1) POST /track types 'heartbeat' + 'close' for live ACTIVE/BAND\n//   status (GAP 2, 2026-11-27); (2) GET /team/approved (admin-only) + POST\n//   /team/revoke (admin-only) to remove an approved member (GAP 1); (3) GET\n//   /stats returns per-PC 'status' ACTIVE (<3 min heartbeat) / OFFLINE.",
    "// WORKER v4 — based on apex-telemetry-worker-v3.js (v3 endpoints UNCHANGED).\n// v4 ADDS: POST /track accepts 'username' (logged-in team username, or\n//   'admin' for the Admin app) — stored per-PC, returned by GET /stats so\n//   Admin Usage shows WHO is on each PC (user decision 2026-11-27 12:41 PST:\n//   pcId alone is anonymous, a Username column was requested). NEVER password/hash.",
    "header")
v4 = patch_text(v4,
    "// v3: POST /team/revoke {username} (ADMIN ONLY) -> approved member removed,\n//       record deleted (same delete as reject; separate endpoint for audit).",
    "// v3: POST /team/revoke {username} (ADMIN ONLY) -> approved member removed,\n//       record deleted (same delete as reject; separate endpoint for audit).\n// v4: POST /track {username} -> per-PC username stored; GET /stats returns\n//       'username' per PC ('' when unknown — v3 Worker / old launches).",
    "header endpoints")
v4 = patch_text(v4,
    "// What it NEVER stores: plain-text passwords (only scrypt hashes + salts),\n//   no file names/paths, no scripts, no prompts, no API keys, no IP addresses.",
    "// What it NEVER stores: plain-text passwords (only scrypt hashes + salts),\n//   no file names/paths, no scripts, no prompts, no API keys, no IP addresses.\n//   Per-PC username IS stored (user decision 2026-11-27, Usage Username column)\n//   — username only, never password/hash.",
    "never-stores note")
v4 = patch_text(v4,
    "return json({ ok: true, service: 'apex-telemetry', version: 3, track: 'POST /track (launch|generate|heartbeat|close)', stats: 'GET /stats', team: 'POST /team/signup, GET /team/user/:username, POST /team/login, GET /team/pending, POST /team/approve, POST /team/reject, GET /team/approved, POST /team/revoke' });",
    "return json({ ok: true, service: 'apex-telemetry', version: 4, track: 'POST /track (launch|generate|heartbeat|close, +username)', stats: 'GET /stats', team: 'POST /team/signup, GET /team/user/:username, POST /team/login, GET /team/pending, POST /team/approve, POST /team/reject, GET /team/approved, POST /team/revoke' });",
    "health version")
v4 = patch_text(v4,
    "// ---- POST /track {type:'launch'|'generate', pcId, flavour, appVersion, styleName, timestamp} ----",
    "// ---- POST /track {type:'launch'|'generate'|'heartbeat'|'close', pcId, flavour, appVersion, styleName, username, timestamp} ----",
    "track comment")
v4 = patch_text(v4,
    "      const styleName = typeof (body && body.styleName) === 'string' ? body.styleName.trim().slice(0, 100) : '';",
    "      const styleName = typeof (body && body.styleName) === 'string' ? body.styleName.trim().slice(0, 100) : '';\n      // v4: logged-in username (Team session username, or 'admin'). Validated\n      // with the same rule as team usernames; invalid/missing -> ignored (keep\n      // existing). NEVER password/hash — the app never sends them, and any such\n      // field in the body is dropped unread.\n      const _un = typeof (body && body.username) === 'string' ? body.username.trim().toLowerCase() : '';\n      const username = validUsername(_un) ? _un : '';",
    "username parse")
v4 = patch_text(v4,
    "        lastSeen: ts,\n        launches: (existing && existing.launches) || 0,",
    "        lastSeen: ts,\n        username: username || (existing && existing.username) || '', // v4\n        launches: (existing && existing.launches) || 0,",
    "pc record username")
v4 = patch_text(v4,
    "          return { pcId: key.slice(3), flavour: (v && v.flavour) || '', appVersion: (v && v.appVersion) || '', launches: (v && v.launches) || 0, lastSeen: ls, lastHeartbeat: lh, status: active ? 'ACTIVE' : 'OFFLINE' };",
    "          return { pcId: key.slice(3), flavour: (v && v.flavour) || '', username: (v && v.username) || '', appVersion: (v && v.appVersion) || '', launches: (v && v.launches) || 0, lastSeen: ls, lastHeartbeat: lh, status: active ? 'ACTIVE' : 'OFFLINE' };",
    "stats row username")
write(os.path.join(YF, 'apex-telemetry-worker-v4.js'), v4)
print('wrote: apex-telemetry-worker-v4.js (%d bytes)' % len(v4))
assert md5(v3_path) == v3_md5_before, 'v3 file changed during v4 build — abort'
print('v3 untouched (md5 %s)' % v3_md5_before)

# ---------------------------------------------------------------- main.js (both builds, identical)
for build in (TEAM, ADMIN):
    p = os.path.join(build, 'main.js')
    patch(p,
        "// Bheja jata hai: launch {pcId, flavour, appVersion, timestamp}; generate {pcId, styleName, timestamp}.",
        "// Bheja jata hai: launch {pcId, flavour, appVersion, timestamp}; generate {pcId, styleName, timestamp}.\n// USAGE USERNAME (2026-11-27, user decision): har /track event me logged-in\n// username bhi jata hai (Team: session username; Admin: 'admin'; login nahi to\n// field nahi bheja jata) taaki Admin Usage me har PC ke saamne kaun login hai dikhe.")
    patch(p,
        "// KABHI NAHI bheja jata: naam, file naam/path, script, prompt, API key. Fire-and-forget, 5s timeout, offline ho to chupchaap skip.",
        "// KABHI NAHI bheja jata: file naam/path, script, prompt, API key, password/hash.\n// (Username sirf Usage table ke liye jata hai — user decision 2026-11-27.)\n// Fire-and-forget, 5s timeout, offline ho to chupchaap skip.")
    patch(p,
        "function apexTelemetrySend(body){",
        "/* USAGE USERNAME (2026-11-27): logged-in username for /track events.\n   Team: teamAuth session username; Admin: 'admin'; not logged in: '' (field\n   omitted). NEVER password/hash — username only. */\nfunction apexTelemetryUsername(){\n  try {\n    if (APEX_FLAVOUR === 'admin') return 'admin';\n    var s = teamAuth.getSession(store);\n    return (s && s.username) ? String(s.username) : '';\n  } catch (e) { return ''; }\n}\nfunction apexTelemetrySend(body){")
    patch(p,
        "    var payload = Object.assign({ pcId: u.pcId, flavour: APEX_FLAVOUR, appVersion: APEX_VERSION, timestamp: new Date().toISOString() }, body || {});",
        "    var payload = Object.assign({ pcId: u.pcId, flavour: APEX_FLAVOUR, appVersion: APEX_VERSION, timestamp: new Date().toISOString() }, body || {});\n    var _tu = apexTelemetryUsername(); if (_tu) payload.username = _tu; // USAGE USERNAME (2026-11-27): username only, never password/hash")
    patch(p,
        "    fetch(url + '/track', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ pcId: u.pcId, flavour: APEX_FLAVOUR, appVersion: APEX_VERSION, timestamp: new Date().toISOString(), type: 'close' }), keepalive: true }).catch(function(){});",
        "    var _cp = { pcId: u.pcId, flavour: APEX_FLAVOUR, appVersion: APEX_VERSION, timestamp: new Date().toISOString(), type: 'close' };\n    var _cu = apexTelemetryUsername(); if (_cu) _cp.username = _cu; // USAGE USERNAME (2026-11-27)\n    fetch(url + '/track', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(_cp), keepalive: true }).catch(function(){});")

# ---------------------------------------------------------------- Admin index.html (Username column)
p = os.path.join(ADMIN, 'index.html')
patch(p,
    "h+='<table class=\"set-table\"><tr><th>PC</th><th>Type</th><th>Launches</th><th>Last seen</th><th>Status</th></tr>';",
    "h+='<table class=\"set-table\"><tr><th>PC</th><th>Username</th><th>Type</th><th>Launches</th><th>Last seen</th><th>Status</th></tr>';")
patch(p,
    "'<tr><td>'+escHtml(String(p.pcId||'').slice(0,13))+'…</td><td>'+escHtml(p.flavour||'')+'</td>",
    "'<tr><td>'+escHtml(String(p.pcId||'').slice(0,13))+'…</td><td>'+(p.username?escHtml('@'+String(p.username)):'—')+'</td><td>'+escHtml(p.flavour||'')+'</td>")

# ---------------------------------------------------------------- Harness markers TEAM-M13..M15
p = os.path.join(AGENTS, 'run-all.js')
patch(p,
    "  { agent: 'TEAM', id: 'TEAM-M12', desc: 'Usage per-PC live Status column (● ACTIVE)', file: 'index.html', pattern: '● ACTIVE', mode: 'min', n: 1, skipOnTeam: true },",
    "  { agent: 'TEAM', id: 'TEAM-M12', desc: 'Usage per-PC live Status column (● ACTIVE)', file: 'index.html', pattern: '● ACTIVE', mode: 'min', n: 1, skipOnTeam: true },\n  { agent: 'TEAM', id: 'TEAM-M13', desc: 'Usage Username column (Admin only)', file: 'index.html', pattern: '<th>Username</th>', mode: 'min', n: 1, skipOnTeam: true },\n  { agent: 'TEAM', id: 'TEAM-M14', desc: '/track carries username (apexTelemetryUsername)', file: 'main.js', pattern: 'apexTelemetryUsername', mode: 'min', n: 3 },\n  { agent: 'TEAM', id: 'TEAM-M15', desc: 'Username cell @ prefix + — fallback (Admin only)', file: 'index.html', pattern: \"'@'+String(p.username)\", mode: 'min', n: 1, skipOnTeam: true },")
patch(p,
    "  // checks. TEAM-M10..M12 added with the same build.",
    "  // checks. TEAM-M10..M12 added with the same build.\n  // TEAM-M13..M15: Usage Username column (2026-11-27 12:41 user request).")

print('PATCH OK — all anchors exactly once, all targets written.')
