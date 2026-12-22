#!/usr/bin/env node
/* TEAM NOTIFY — focused test (2026-11-28, Round 40, v1.0.11, SCOPE NOTE 5B).
   VERSION NOTIFY BY GMAIL — Admin UI (Admin app only).
   Admin Settings > Team Approvals > "Notify Members — version update":
   lists approved members WITH a verified Gmail (from the approved list
   load() already fetches — no extra Worker list call), Select All, and a
   "Send update notification" button that POSTs the checked members to
   Worker POST /team/notify-update via main (same admin-key mechanism as
   approve/reject: apexTeamWorker admin:true -> x-apex-admin-key header).
   Version comes from APEX_VERSION (app.getVersion() = package.json, via
   api.getAppInfo() / team-notify-info IPC) — never hardcoded. Download
   link is downloadUrlAdmin from apexUpdateConfig() (bundled update.json,
   the same file the updater reads) — prefilled into an EDITABLE field.
   Sent status is persisted per member in localStorage
   (apex_team_notify_last); the Worker's per-member record is the source
   of truth. Fail-soft: v4.3 not deployed (404) or Resend not configured
   (email_not_configured) -> plain error, never a crash, never fake success.
   Checks: static (Admin-only presence, markers, wiring, no hardcoded
   version/link, G10 locked regions untouched) + behaviour in vm with a
   fake DOM + stubbed api (list filter, Select All, send payload, disable
   during send, per-member results, local persistence, fail-soft) + real
   team-auth.js listApproved (email/emailVerified carried).
   No live Worker call — all Worker responses are stubbed.
   Usage: node test.js [adminDir] [teamDir]   (defaults: live build dirs)
   Exit 1 on any FAIL. */
'use strict';
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const vm = require('vm');

const ADMIN = process.argv[2] || '/home/hatch/workspace/your_files/apex-admin-build';
const TEAM = process.argv[3] || '/home/hatch/workspace/your_files/apex-team-build';

let PASS = 0, FAIL = 0;
const fails = [];
function check(id, cond, note) {
  if (cond) { PASS++; console.log('PASS ' + id + (note ? ' — ' + note : '')); }
  else { FAIL++; fails.push(id); console.log('FAIL ' + id + (note ? ' — ' + note : '')); }
}
function countIn(s, pat) { return s.split(pat).length - 1; }
function md5(s) { return crypto.createHash('md5').update(s).digest('hex'); }
// Brace-matched function extraction — same comment/regex-aware scanner as
// team-poll/test.js (a bare brace counter breaks on apostrophes in comments
// and braces inside template literals / regexes).
function braceEnd(src, i) {
  let d = 0, q = null, esc = false;
  for (; i < src.length; i++) {
    const c = src[i];
    if (q) { if (esc) esc = false; else if (c === '\\') esc = true; else if (c === q) q = null; continue; }
    if (c === "'" || c === '"' || c === '`') { q = c; continue; }
    if (c === '/') {
      const nx = src[i + 1];
      if (nx === '/') { while (i < src.length && src[i] !== '\n') i++; continue; }
      if (nx === '*') { i += 2; while (i < src.length && !(src[i] === '*' && src[i + 1] === '/')) i++; i++; continue; }
      let j = i - 1; while (j >= 0 && /\s/.test(src[j])) j--;
      const pc = j < 0 ? '' : src[j];
      let word = '';
      if (pc && /[a-zA-Z_$]/.test(pc)) { let k = j; while (k >= 0 && /[a-zA-Z0-9_$]/.test(src[k])) k--; word = src.slice(k + 1, j + 1); }
      const regexStart = !pc || '=(:,!&|?;{}[+-*%^~<>'.indexOf(pc) >= 0 ||
        ['return', 'typeof', 'case', 'delete', 'void', 'in', 'of', 'new', 'else', 'do'].indexOf(word) >= 0;
      if (regexStart) {
        i++; let inClass = false;
        for (; i < src.length; i++) {
          const rc = src[i];
          if (rc === '\\') { i++; continue; }
          if (rc === '[') inClass = true; else if (rc === ']') inClass = false;
          else if (rc === '/' && !inClass) break;
        }
        continue;
      }
    }
    if (c === '{') d++;
    else if (c === '}') { d--; if (d === 0) return i + 1; }
  }
  return -1;
}
function extractFn(src, name) {
  const i = src.indexOf('function ' + name);
  if (i < 0) return '';
  const e = braceEnd(src, src.indexOf('{', i));
  return e < 0 ? '' : src.slice(i, e);
}
const tick = () => new Promise((r) => setImmediate(r));

const adminHtml = fs.readFileSync(path.join(ADMIN, 'index.html'), 'utf8');
const teamHtml = fs.readFileSync(path.join(TEAM, 'index.html'), 'utf8');
const adminMain = fs.readFileSync(path.join(ADMIN, 'main.js'), 'utf8');
const teamMain = fs.readFileSync(path.join(TEAM, 'main.js'), 'utf8');
const adminPreload = fs.readFileSync(path.join(ADMIN, 'preload.js'), 'utf8');
const teamPreload = fs.readFileSync(path.join(TEAM, 'preload.js'), 'utf8');
const adminAuth = fs.readFileSync(path.join(ADMIN, 'team-auth.js'), 'utf8');
const teamAuthSrc = fs.readFileSync(path.join(TEAM, 'team-auth.js'), 'utf8');

// Notify JS block (renderer): from its header comment to the INSTANT block.
const nStart = adminHtml.indexOf('/* NOTIFY MEMBERS');
const nEnd = adminHtml.indexOf('/* INSTANT SIGNUP DISPLAY', nStart);
const notifySrc = (nStart >= 0 && nEnd > nStart) ? adminHtml.slice(nStart, nEnd) : '';

// ---- Static: Admin-only section present, inside Team Approvals ----
check('N1', adminHtml.includes('id="teamNotifySection"') &&
  adminHtml.includes('Notify Members — version update') &&
  adminHtml.includes('id="teamNotifySelectAll"') &&
  adminHtml.includes('id="teamNotifyList"') &&
  adminHtml.includes('id="teamNotifyExcluded"') &&
  adminHtml.includes('id="teamNotifyVersion"') &&
  adminHtml.includes('id="teamNotifyDownloadUrl"') &&
  adminHtml.includes('id="teamNotifySend"') &&
  adminHtml.includes('Send update notification') &&
  adminHtml.includes('id="teamNotifyStatus"') &&
  adminHtml.includes('id="teamNotifyResult"'),
  'Notify Members section + all ids + Send button present in Admin index.html');
check('N2', adminHtml.indexOf('id="teamApprovalsSection"') >= 0 &&
  adminHtml.indexOf('id="teamNotifySection"') > adminHtml.indexOf('id="teamApprovalsSection"') &&
  adminHtml.indexOf('id="teamNotifySection"') < adminHtml.indexOf('App Update'),
  'section sits inside the Team Approvals area (after its heading, before App Update)');
check('N3', countIn(teamHtml, 'teamNotify') === 0 &&
  countIn(teamHtml, 'R40-NOTIFY') === 0 &&
  countIn(teamHtml, 'Notify Members') === 0 &&
  countIn(teamHtml, 'notify-update') === 0,
  'Team build has zero trace of Notify (no section, no markers, no endpoint)');
check('N4', countIn(teamPreload, 'teamNotifyUpdate') === 0 &&
  countIn(teamPreload, 'teamNotifyInfo') === 0,
  'Team preload exposes no Notify APIs (Admin-only, no leak)');

// ---- Static: markers 1-12 present where they belong ----
check('N5', adminHtml.includes('R40-NOTIFY1') && adminHtml.includes('R40-NOTIFY2') &&
  adminHtml.includes('R40-NOTIFY3') && adminHtml.includes('R40-NOTIFY4') &&
  adminHtml.includes('R40-NOTIFY5') && adminHtml.includes('R40-NOTIFY6') &&
  adminHtml.includes('R40-NOTIFY12'),
  'renderer markers R40-NOTIFY1..6 + R40-NOTIFY12 present in Admin index.html');
check('N6', adminMain.includes('R40-NOTIFY7') && adminMain.includes('R40-NOTIFY8') &&
  adminMain.includes('R40-NOTIFY11') &&
  teamMain.includes('R40-NOTIFY7') && teamMain.includes('R40-NOTIFY8') &&
  teamMain.includes('R40-NOTIFY11'),
  'main markers R40-NOTIFY7/8/11 present in BOTH mains (shared-handler mirror)');
check('N7', adminPreload.includes('R40-NOTIFY9') &&
  adminPreload.includes("teamNotifyInfo: () => ipcRenderer.invoke('team-notify-info')") &&
  adminPreload.includes("teamNotifyUpdate: (args) => ipcRenderer.invoke('team-notify-update', args)"),
  'preload markers R40-NOTIFY9: teamNotifyInfo + teamNotifyUpdate bridges (Admin only)');
check('N8', adminAuth.includes('R40-NOTIFY10') && teamAuthSrc.includes('R40-NOTIFY10'),
  'team-auth marker R40-NOTIFY10 present in BOTH builds (shared helper)');

// ---- Static: list is built from the approved list load() already fetches ----
check('N9', countIn(adminHtml, 'renderTeamNotify(a&&a.approved)') === 1,
  'load() approved-response hook calls renderTeamNotify(a&&a.approved) exactly once');
check('N10', notifySrc.includes('emailVerified===true') &&
  notifySrc.includes("String((m&&m.email)||'')") &&
  notifySrc.includes("em.indexOf('@')>0"),
  'filter requires emailVerified true AND a non-empty email (with @)');
check('N11', notifySrc.includes('have no verified Gmail — they cannot be notified by email'),
  'excluded-count note uses the exact required wording');
check('N12', notifySrc.includes("getElementById('teamNotifySelectAll')") &&
  notifySrc.includes('boxes[i].checked=sa.checked'),
  'Select All wiring present (sets every listed checkbox)');

// ---- Static: send + fail-soft + persistence ----
check('N13', notifySrc.includes('api.teamNotifyUpdate({usernames:usernames, version:_notifyVersion, downloadUrl:dl})') &&
  notifySrc.includes('btn.disabled=true') &&
  notifySrc.includes('_notifySending=true'),
  'send posts {usernames, version, downloadUrl} and disables the button while in flight');
check('N14', notifySrc.includes("code==='email_not_configured'") &&
  notifySrc.includes('Resend is not set up yet — add the API key as the Worker secret RESEND_API_KEY'),
  'email_not_configured maps to the plain Resend message (no crash, no fake success)');
check('N15', notifySrc.includes("code==='not_available'") &&
  notifySrc.includes('Worker v4.3 with /team/notify-update is not deployed'),
  '404 / not_available maps to a plain v4.3-not-deployed message');
check('N16', notifySrc.includes("localStorage.getItem('apex_team_notify_last')") &&
  notifySrc.includes("localStorage.setItem('apex_team_notify_last'") &&
  notifySrc.includes('Last notified '),
  'sent status persisted per member in localStorage + "Last notified" stamp rendered');
check('N17', notifySrc.includes('boxes[j].checked=false') || notifySrc.includes('renderTeamNotify(_notifyLastApproved)'),
  'sent members unchecked after a successful send (no accidental double-send)');

// ---- Static: version + downloadUrl sourcing (no hardcode) ----
check('N18', !notifySrc.includes('1.0.11') && !notifySrc.includes('1.0.7') &&
  !notifySrc.includes('github.com'),
  'notify renderer hardcodes NO version and NO download URL (both come from IPC)');
check('N19', notifySrc.includes("(info && info.version)") &&
  notifySrc.includes('api.teamNotifyInfo()') &&
  notifySrc.includes('nf.downloadUrlAdmin'),
  'version from getAppInfo (package.json) + downloadUrlAdmin prefill from team-notify-info');
check('N20', adminMain.includes("ipcMain.handle('team-notify-info'") &&
  adminMain.includes('version: APEX_VERSION') &&
  adminMain.includes('apexUpdateConfig()') &&
  adminMain.includes('cfg.downloadUrlAdmin'),
  'main team-notify-info: version = APEX_VERSION, link = downloadUrlAdmin from apexUpdateConfig() (bundled update.json)');
check('N21', adminMain.includes("ipcMain.handle('team-notify-update'") &&
  adminMain.includes("apexTeamWorker('/team/notify-update', { method: 'POST', admin: true, body: { usernames: usernames, version: version, downloadUrl: downloadUrl } })") &&
  adminMain.includes('res.http === 404') &&
  adminMain.includes("error: 'not_available'") &&
  adminMain.includes('sent: Array.isArray(d.sent)') &&
  adminMain.includes('skipped: Array.isArray(d.skipped)'),
  'main team-notify-update: POST /team/notify-update, admin:true (same key as approve/reject), 404 fail-soft, sent/skipped passthrough');

// ---- Static: email carried through the approved-list chain (both builds) ----
check('N22', adminAuth.includes("email: r.email || '', emailVerified: !!r.emailVerified") &&
  teamAuthSrc.includes("email: r.email || '', emailVerified: !!r.emailVerified"),
  'team-auth listApproved carries email + emailVerified (both builds)');
check('N23', adminMain.includes("email: m.email || '', emailVerified: !!m.emailVerified") &&
  teamMain.includes("email: m.email || '', emailVerified: !!m.emailVerified"),
  'main team-approved-list Worker merge passes email/emailVerified through (both builds)');
check('N24', md5(adminAuth) === md5(teamAuthSrc),
  'team-auth.js byte-identical Admin vs Team (G2 shared-helper mirror)');
{
  const hA = adminMain.slice(adminMain.indexOf('/* R40-NOTIFY8'), adminMain.indexOf("ipcMain.handle('team-approve'"));
  const hT = teamMain.slice(teamMain.indexOf('/* R40-NOTIFY8'), teamMain.indexOf("ipcMain.handle('team-approve'"));
  check('N25', hA.length > 500 && hA === hT,
    'notify IPC handlers byte-identical Admin vs Team main.js (shared region, ' + hA.length + ' chars)');
}

// ---- Static: G10 locked regions untouched (authorized hashes) ----
const G10 = {
  buildWindows: 'ab860c498e0d50fd49c7e0dbeb7759fa', // R45 FINAL re-pin (test-only): V6 3-style 3-7s split rule; V5 b7c288d0… R44 Ink-only superseded
  'HOLD-loop': '33bdced6b23ff8c6e15364e86cf445cf',
  extendLastWindowToAudio: '1aa6189893f9d40c2e02d045496c7973',
  placeImageFile: 'b67663f9c55a061b5b36643868050ab7',
  createCapCutDraft: 'e8774a8850d57973920cd23e5d0ab64b',
  'preflight(capcutVerifySceneTiming)': '50b0eac6a74be57f131091ec15923528',
};
function g10Regions(html, main) {
  const out = {};
  out.buildWindows = md5(extractFn(html, 'buildWindows'));
  const i = html.indexOf('/* FIX 2026-11-26 (WAPCut-style HOLD — editor showed');
  const k = html.indexOf('  for(var _hi=0;_hi<wins.length;_hi++){', i);
  const ret = html.indexOf('  return wins;', i);
  out['HOLD-loop'] = md5(html.slice(k, ret));
  out.extendLastWindowToAudio = md5(extractFn(html, 'extendLastWindowToAudio'));
  out.placeImageFile = md5(extractFn(html, 'placeImageFile'));
  out.createCapCutDraft = md5(extractFn(main, 'createCapCutDraft'));
  out['preflight(capcutVerifySceneTiming)'] = md5(extractFn(main, 'capcutVerifySceneTiming'));
  return out;
}
['admin', 'team'].forEach((fl) => {
  const r = g10Regions(fl === 'admin' ? adminHtml : teamHtml, fl === 'admin' ? adminMain : teamMain);
  Object.keys(G10).forEach((k) => {
    check('G10-' + fl + '-' + k, r[k] === G10[k], 'G10 ' + fl + ' ' + k + ' still authorized hash ' + G10[k].slice(0, 8) + '…');
  });
});

// ---- Real team-auth.js: listApproved carries email/emailVerified ----
{
  const teamAuth = require(path.join(ADMIN, 'team-auth.js'));
  const fakeStore = { _d: {}, get(k, f) { return (k in this._d) ? this._d[k] : f; }, set(k, v) { this._d[k] = v; } };
  fakeStore.set('teamUsers', {
    alice: { username: 'alice', name: 'Alice', email: 'alice@gmail.com', emailVerified: true, status: 'approved', createdAt: '2026-11-27T10:00:00.000Z', updatedAt: '2026-11-27T11:00:00.000Z' },
    bob: { username: 'bob', name: 'Bob', email: 'bob@gmail.com', emailVerified: false, status: 'approved', createdAt: '2026-11-27T10:00:00.000Z', updatedAt: '2026-11-27T11:00:00.000Z' },
    carol: { username: 'carol', name: 'Carol', email: '', emailVerified: false, status: 'approved', createdAt: '2026-11-27T10:00:00.000Z', updatedAt: '2026-11-27T11:00:00.000Z' },
  });
  const approved = teamAuth.listApproved(fakeStore);
  const a = approved.find((m) => m.username === 'alice');
  const b = approved.find((m) => m.username === 'bob');
  check('A1', approved.length === 3 && a && a.email === 'alice@gmail.com' && a.emailVerified === true,
    'listApproved returns verified member with email + emailVerified true');
  check('A2', b && b.email === 'bob@gmail.com' && b.emailVerified === false,
    'listApproved returns unverified member with email + emailVerified false (renderer must exclude)');
}

// ---- Behaviour in vm: fake DOM + stubbed api ----
function makeEl(tag) {
  const el = {
    tagName: (tag || 'div').toUpperCase(), children: [], style: {}, className: '',
    _text: '', _html: '', value: '', checked: false, disabled: false, type: '',
    _listeners: {},
    appendChild(c) { this.children.push(c); return c; },
    addEventListener(ev, fn) { (this._listeners[ev] = this._listeners[ev] || []).push(fn); },
    click() { (this._listeners.click || []).forEach((f) => f.call(this)); },
    change() { (this._listeners.change || []).forEach((f) => f.call(this)); },
    querySelectorAll(sel) {
      const out = [];
      const walk = (n) => { n.children.forEach((c) => { if (sel === '.teamNotifyCheck' && c.className === 'teamNotifyCheck') out.push(c); walk(c); }); };
      walk(this); return out;
    },
  };
  Object.defineProperty(el, 'textContent', { get() { return this._text; }, set(v) { this._text = String(v); } });
  Object.defineProperty(el, 'innerHTML', { get() { return this._html; }, set(v) { this._html = String(v); this.children = []; } });
  return el;
}

async function runBehaviour() {
  const els = {};
  ['teamNotifyList', 'teamNotifyExcluded', 'teamNotifyCount', 'teamNotifyVersion',
   'teamNotifyInfoStatus', 'teamNotifySend', 'teamNotifyStatus', 'teamNotifyResult'
  ].forEach((id) => { els[id] = makeEl('div'); });
  els.teamNotifySelectAll = makeEl('input'); els.teamNotifySelectAll.type = 'checkbox';
  els.teamNotifyDownloadUrl = makeEl('input'); els.teamNotifyDownloadUrl.type = 'text';
  const ls = { _d: {}, getItem(k) { return (k in this._d) ? this._d[k] : null; }, setItem(k, v) { this._d[k] = String(v); }, removeItem(k) { delete this._d[k]; } };
  const notifyCalls = [];
  let notifyImpl = (args) => Promise.resolve({
    ok: true,
    sent: [{ username: 'alice', email: 'alice@gmail.com', sentAt: '2026-11-28T22:00:00.000Z' }],
    skipped: [{ username: 'bob', reason: 'no_verified_email' }],
  });
  const api = {
    teamNotifyInfo: () => Promise.resolve({ ok: true, version: '1.0.11', downloadUrlAdmin: 'https://example.com/APEX-AI-MEDIA-Admin-v1.0.11.exe', downloadUrl: 'https://example.com/APEX-AI-MEDIA-Team-v1.0.11.exe' }),
    teamNotifyUpdate: (args) => { notifyCalls.push(JSON.parse(JSON.stringify(args))); return notifyImpl(args); },
  };
  const sandbox = {
    document: {
      getElementById: (id) => els[id] || null,
      createElement: (tag) => makeEl(tag),
      querySelectorAll: (sel) => (sel.indexOf('teamNotifyCheck') >= 0 ? els.teamNotifyList.querySelectorAll('.teamNotifyCheck') : []),
    },
    localStorage: ls, api: api, info: {}, load: function () {},
  };
  vm.createContext(sandbox);
  let vmOk = true;
  try { vm.runInContext(notifySrc, sandbox); } catch (e) { vmOk = false; console.log('vm load error: ' + ((e && e.message) || e)); }
  check('B1', vmOk, 'notify JS block loads in vm (fake DOM + stubbed api)');
  if (!vmOk) return;
  await tick(); await tick();
  // B2: prefill from team-notify-info (version + downloadUrlAdmin, editable field).
  check('B2', els.teamNotifyVersion.textContent === 'v1.0.11' &&
    els.teamNotifyDownloadUrl.value === 'https://example.com/APEX-AI-MEDIA-Admin-v1.0.11.exe',
    'prefill: version v1.0.11 + downloadUrlAdmin in the editable link field', 'version=' + els.teamNotifyVersion.textContent);
  // B3: list filter — only verified-Gmail members listed, excluded counted.
  const approved = [
    { name: 'Alice', username: 'alice', email: 'alice@gmail.com', emailVerified: true },
    { name: 'Bob', username: 'bob', email: 'bob@gmail.com', emailVerified: false },
    { name: 'Carol', username: 'carol', email: '', emailVerified: false },
    { name: 'Dave', username: 'dave', email: 'dave@gmail.com', emailVerified: false },
    { name: 'Eve', username: 'eve', email: 'eve@gmail.com', emailVerified: true },
  ];
  vm.runInContext('renderTeamNotify(' + JSON.stringify(approved) + ');', sandbox);
  const boxes = () => els.teamNotifyList.querySelectorAll('.teamNotifyCheck');
  check('B3', boxes().length === 2 &&
    boxes().map((b) => b.value).sort().join(',') === 'alice,eve',
    'list shows ONLY verified-Gmail members (alice, eve); unverified/no-email excluded', 'listed=' + boxes().map((b) => b.value).join(','));
  check('B4', els.teamNotifyExcluded.textContent === '3 members have no verified Gmail — they cannot be notified by email' &&
    els.teamNotifyCount.textContent === '2 members with a verified Gmail',
    'excluded note counts 3 left out + count line says 2 verified', 'note=' + els.teamNotifyExcluded.textContent);
  // B5: Select All checks/unchecks all; unchecking one row unchecks Select All.
  els.teamNotifySelectAll.checked = true; els.teamNotifySelectAll.change();
  check('B5', boxes().every((b) => b.checked === true),
    'Select All checks every listed member');
  boxes()[0].checked = false; boxes()[0].change();
  check('B6', els.teamNotifySelectAll.checked === false,
    'unchecking one row unchecks Select All');
  boxes()[0].checked = true; boxes()[0].change();
  check('B7', els.teamNotifySelectAll.checked === true,
    're-checking all rows re-checks Select All');
  // B8: send posts the right usernames + version + downloadUrl.
  notifyCalls.length = 0;
  els.teamNotifySend.click();
  await tick(); await tick();
  check('B8', notifyCalls.length === 1 &&
    JSON.stringify(notifyCalls[0].usernames) === '["alice","eve"]' &&
    notifyCalls[0].version === '1.0.11' &&
    notifyCalls[0].downloadUrl === 'https://example.com/APEX-AI-MEDIA-Admin-v1.0.11.exe',
    'send posts checked usernames + version 1.0.11 + downloadUrlAdmin', 'call=' + JSON.stringify(notifyCalls[0] || null));
  // B9: per-member results render (sent with time, skipped with reason).
  check('B9', els.teamNotifyStatus.textContent.indexOf('Sent to 1 member, skipped 1.') === 0 &&
    els.teamNotifyResult.textContent.indexOf('✓ @alice — sent') === 0 &&
    els.teamNotifyResult.textContent.indexOf('✕ @bob — skipped: no_verified_email') >= 0,
    'result shows sent ✓ with time + skipped ✕ with reason', 'result=' + els.teamNotifyResult.textContent.slice(0, 120));
  // B10: sent status persisted locally; sent members unchecked after send.
  let saved = {};
  try { saved = JSON.parse(ls.getItem('apex_team_notify_last') || '{}'); } catch (e) { saved = {}; }
  check('B10', saved.alice && saved.alice.sentAt === '2026-11-28T22:00:00.000Z' && saved.alice.version === '1.0.11' && !saved.bob,
    'sent member persisted in localStorage (alice, sentAt + version); skipped member not recorded as sent');
  check('B11', boxes().every((b) => b.checked === false) && els.teamNotifySelectAll.checked === false,
    'sent members unchecked after success (no accidental double-send)');
  // B12: "Last notified" stamp appears on re-render from persisted status.
  vm.runInContext('renderTeamNotify(' + JSON.stringify(approved) + ');', sandbox);
  let stamp = '';
  els.teamNotifyList.children.forEach((row) => { row.children.forEach((lab) => { lab.children.forEach((sp) => { (sp.children || []).forEach((s) => { if (String(s.textContent || '').indexOf('Last notified') === 0) stamp = s.textContent; }); }); }); });
  check('B12', stamp.indexOf('Last notified') === 0 && stamp.indexOf('v1.0.11') >= 0,
    '"Last notified … · v1.0.11" stamp renders for the sent member', 'stamp=' + stamp);
  // B13: button disabled DURING a send (deferred stub), re-enabled after.
  notifyImpl = () => new Promise((resolve) => { sandbox.__resolveSend = resolve; });
  els.teamNotifySelectAll.checked = true; els.teamNotifySelectAll.change();
  notifyCalls.length = 0;
  els.teamNotifySend.click();
  await tick();
  check('B13', els.teamNotifySend.disabled === true && els.teamNotifySelectAll.disabled === true && notifyCalls.length === 1,
    'button + Select All disabled while the send is in flight');
  sandbox.__resolveSend({ ok: true, sent: [{ username: 'alice', email: 'alice@gmail.com', sentAt: '2026-11-28T22:05:00.000Z' }, { username: 'eve', email: 'eve@gmail.com', sentAt: '2026-11-28T22:05:00.000Z' }], skipped: [] });
  await tick(); await tick();
  check('B14', els.teamNotifySend.disabled === false && els.teamNotifySelectAll.disabled === false &&
    els.teamNotifyStatus.textContent.indexOf('Sent to 2 members') === 0,
    'button re-enabled after the send completes; both members sent');
  // B15: fail-soft on 404 / v4.3 not deployed — plain error, no fake success.
  notifyImpl = () => Promise.resolve({ ok: false, notAvailable: true, error: 'not_available', http: 404 });
  els.teamNotifySelectAll.checked = true; els.teamNotifySelectAll.change();
  const savedBefore = ls.getItem('apex_team_notify_last');
  els.teamNotifySend.click();
  await tick(); await tick();
  check('B15', els.teamNotifyStatus.textContent.indexOf('Update notifications are not available yet') === 0 &&
    els.teamNotifyStatus.textContent.indexOf('(not_available)') >= 0 &&
    els.teamNotifyStatus.textContent.indexOf('Sent to') < 0 &&
    els.teamNotifySend.disabled === false &&
    ls.getItem('apex_team_notify_last') === savedBefore,
    '404 fail-soft: plain v4.3 message, button re-enabled, nothing persisted', 'status=' + els.teamNotifyStatus.textContent);
  // B16: fail-soft on email_not_configured — exact Resend message, no fake success.
  notifyImpl = () => Promise.resolve({ ok: false, error: 'email_not_configured' });
  els.teamNotifySend.click();
  await tick(); await tick();
  check('B16', els.teamNotifyStatus.textContent.indexOf('Resend is not set up yet — add the API key as the Worker secret RESEND_API_KEY') === 0 &&
    els.teamNotifyStatus.textContent.indexOf('Sent to') < 0 &&
    els.teamNotifySend.disabled === false,
    'email_not_configured fail-soft: exact Resend message, no fake success', 'status=' + els.teamNotifyStatus.textContent.slice(0, 100));
  // B17: no selection -> no API call.
  notifyCalls.length = 0;
  boxes().forEach((b) => { b.checked = false; });
  els.teamNotifySelectAll.checked = false;
  els.teamNotifySend.click();
  await tick(); await tick();
  check('B17', notifyCalls.length === 0 && els.teamNotifyStatus.textContent === 'Select at least one member first.',
    'no selection: no Worker call, plain prompt to select a member');
}

runBehaviour().then(() => {
  console.log('\n===== team-notify/test.js: ' + PASS + ' PASS, ' + FAIL + ' FAIL =====');
  if (FAIL) { console.log('FAILED: ' + fails.join(', ')); process.exit(1); }
}).catch((e) => {
  console.log('TEST RUNNER ERROR: ' + ((e && e.stack) || e));
  process.exit(1);
});
