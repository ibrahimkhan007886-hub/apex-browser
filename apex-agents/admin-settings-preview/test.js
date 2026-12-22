#!/usr/bin/env node
/* ADMIN SETTINGS = PREVIEW PAGE (R40-SET, 2026-11-28, user order 15:35 PST).
   Admin Settings in the app must be the SAME as the preview artifact
   (workspace/your_files/admin-settings-preview/admin-settings-preview.html):
   same 6 sections, same options, same cream + green premium theme.
   - Static: 6 panels + nav + all functional ids + preview palette + photo asset
   - VM: the new settings JS block (panel switching, profile save, pw meter,
     rules persistence) runs clean against a stub DOM.
   - Team must have zero trace of the Admin preview panels/theme.
   Exit 1 on any FAIL. */
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const crypto = require('crypto');

const HOME = '/home/hatch';
const ADMIN = path.join(HOME, 'workspace', 'your_files', 'apex-admin-build');
const TEAM = path.join(HOME, 'workspace', 'your_files', 'apex-team-build');
const PREVIEW = path.join(HOME, 'workspace', 'your_files', 'admin-settings-preview', 'admin-settings-preview.html');
const PHOTO = path.join(HOME, 'workspace', 'user', 'media_library', 'image', 'WhatsApp_Image_2026-11-26_at_3.24.41_AM.jpeg');

let PASS = 0, FAIL = 0;
const fails = [];
function check(id, cond, note) {
  if (cond) { PASS++; console.log('PASS ' + id + (note ? ' — ' + note : '')); }
  else { FAIL++; fails.push(id); console.log('FAIL ' + id + (note ? ' — ' + note : '')); }
}
function countIn(s, pat) { return s.split(pat).length - 1; }

const adminHtml = fs.readFileSync(path.join(ADMIN, 'index.html'), 'utf8');
const teamHtml = fs.readFileSync(path.join(TEAM, 'index.html'), 'utf8');
const previewHtml = fs.readFileSync(PREVIEW, 'utf8');
const adminPkg = JSON.parse(fs.readFileSync(path.join(ADMIN, 'package.json'), 'utf8'));

// ---------- A. Static: 6 panels, same as preview ----------
const PANELS = ['profile', 'security', 'approvals', 'members', 'keys', 'notify'];
check('A1-six-panels', PANELS.every(function (p) { return adminHtml.includes('id="panel-' + p + '"'); }) &&
  (adminHtml.match(/<section class="panel( show)?" id="panel-/g) || []).length === 6,
  '6 panels: profile/security/approvals/members/keys/notify');
check('A2-nav-buttons', PANELS.every(function (p) { return adminHtml.includes('data-panel="' + p + '"'); }) &&
  countIn(adminHtml, 'class="nav-btn') === 6, '6 sidebar nav buttons, one per panel');
check('A3-panel-titles', ['Admin Profile', 'Password &amp; Security', 'Team Approvals', 'Member List', 'API Keys', 'Send Update Email'].every(function (t) { return adminHtml.includes(t); }),
  'same 6 section titles as the preview');
check('A4-preview-options-present', ['Change Password', 'Forgot Password — Reset with OTP', 'Login &amp; Approval Rules', 'Pending Requests', 'Approved — Latest', 'All Members', 'Resend API Key', 'GitHub Token', 'Stock Media Keys', 'Latest Version', 'App Update'].every(function (t) { return adminHtml.includes(t); }),
  'same options/cards as the preview (profile/security/approvals/members/keys/notify)');
check('A5-no-old-modal', countIn(adminHtml, 'class="set-sec"') === 0 && adminHtml.includes('id="groqSettings" class="settings-overlay hidden apex-premium"'),
  'old single-column set-sec modal is gone (container class kept)');
check('A6-no-team-profile-markers', countIn(adminHtml, 'R40-PROF') === 0 && !adminHtml.includes('teamProfileSection'),
  'Admin has no R40-PROF markers / teamProfileSection (team-profile P4)');
check('A7-theme-values', ['#FAF4E4', '#F4EBD2', '#FFFDF6', '#123A24', '#175233', '#1E6B41', '#278552', '#1E2A1C', '#C19A3D'].every(function (v) { return adminHtml.includes(v); }),
  'preview cream + green palette in the Admin build');
check('A8-theme-scoped', (function () {
  const b0 = adminHtml.indexOf('<style id="apexPremiumSettings">');
  const b1 = adminHtml.indexOf('</style>', b0);
  const blk = adminHtml.slice(b0, b1);
  const css = blk.slice(blk.indexOf('#groqSettings')).replace(/\/\*[\s\S]*?\*\//g, '');
  const rules = css.split('}').map(function (r) { return r.split('{')[0].trim(); }).filter(function (x) { return x.length > 0; });
  return blk.length > 500 && rules.length >= 15 && rules.every(function (s) { return s.indexOf('#groqSettings') === 0; });
})(), 'theme block scoped to #groqSettings (>=15 rules)');
check('A9-team-clean', !teamHtml.includes('panel-profile') && !teamHtml.includes('R40-SET') && !teamHtml.includes('#FAF4E4') && !teamHtml.includes('apexPremiumSettings'),
  'Team has zero trace of the Admin preview panels/theme');

// ---------- B. Photo asset (Aaru avatar) ----------
check('B1-photo-bundled', fs.existsSync(path.join(ADMIN, 'assets', 'admin-avatar.jpg')) &&
  crypto.createHash('md5').update(fs.readFileSync(path.join(ADMIN, 'assets', 'admin-avatar.jpg'))).digest('hex') ===
  crypto.createHash('md5').update(fs.readFileSync(PHOTO)).digest('hex'),
  'assets/admin-avatar.jpg = user photo (WhatsApp 2026-11-26 3.24.41 AM)');
check('B2-photo-packaged', Array.isArray(adminPkg.build && adminPkg.build.files) && adminPkg.build.files.includes('assets/admin-avatar.jpg'),
  'package.json build.files includes assets/admin-avatar.jpg (ships inside the exe)');
check('B3-photo-default', adminHtml.includes("photo: 'assets/admin-avatar.jpg'"),
  'default Admin photo is the bundled asset');

// ---------- C. Functional ids preserved ----------
const IDS = ['groqKeyInput', 'geminiKeyInput', 'pexelsKeyInput', 'pixabayKeyInput', 'resendKeyInput',
  'btnGetResendKey', 'btnSaveResendKey', 'btnTestResendKey', 'btnClearResendKey',
  'communityLinkInput', 'btnSaveCommunityLink', 'teamApprovalsPinInput', 'teamAdminKeyInput', 'teamAdminKeySave',
  'btnCheckUpdate', 'btnDownloadUpdate', 'teamNotifySend', 'teamNotifySelectAll', 'teamNotifyCount',
  'teamNotifyList', 'teamNotifyVersion', 'teamNotifyDownloadUrl', 'teamApprovalsList', 'teamApprovedList',
  'teamApprovalsRefresh', 'teamApprovalsImport', 'teamApprovalsStatus', 'teamApprovalsLastChecked',
  'teamMembersExportCsv', 'apexUsageBox', 'apexCentralUsageBox', 'admUsageRefresh', 'btnCentralUsageRefresh',
  'apexUpdateBox', 'updateStatus', 'groqClose', 'apexAdminSection'];
check('C1-ids', IDS.every(function (id) { return adminHtml.includes('id="' + id + '"'); }),
  'all ' + IDS.length + ' functional ids preserved');
check('C2-remove-lock', adminHtml.includes('✕ Remove') && adminHtml.includes("confirm('Remove @'"),
  "'✕ Remove' + confirm('Remove @' kept (team-gaps C2)");
check('C3-notify-order', adminHtml.indexOf('id="teamApprovalsSection"') < adminHtml.indexOf('id="teamNotifySection"') &&
  adminHtml.indexOf('id="teamNotifySection"') < adminHtml.indexOf('App Update'),
  'notify section sits after approvals, before App Update (team-notify N2)');
check('C4-groq-5-keys', [1, 2, 3, 4, 5].every(function (n) { return adminHtml.includes('id="groqKeyInput' + (n === 1 ? '' : n) + '"'); }),
  'Groq keys 1-5 present');

// ---------- D. VM: new settings JS block ----------
function mkEl(id) {
  const el = {
    id: id || '', value: '', textContent: '', innerHTML: '', style: {}, disabled: false, checked: false,
    files: [], _h: {}, _cls: new Set(),
    classList: {
      add: function (c) { el._cls.add(c); }, remove: function (c) { el._cls.delete(c); },
      toggle: function (c, f) { if (f === undefined) { if (el._cls.has(c)) el._cls.delete(c); else el._cls.add(c); } else if (f) el._cls.add(c); else el._cls.delete(c); },
      contains: function (c) { return el._cls.has(c); }
    },
    addEventListener: function (t, fn) { el._h[t] = fn; },
    click: function () { if (el._h.click) el._h.click(); },
    focus: function () {}
  };
  return el;
}
const jsStart = adminHtml.indexOf('/* ADMIN SETTINGS — PREVIEW LAYOUT');
const jsEnd = adminHtml.indexOf('</script>', jsStart);
const jsSrc = adminHtml.slice(jsStart, jsEnd);
check('D0-js-found', jsStart > 0 && jsSrc.length > 1000, 'new settings JS block present (' + jsSrc.length + ' chars)');
let ctx = null;
try {
  const els = {};
  function getEl(id) { if (!els[id]) els[id] = mkEl(id); return els[id]; }
  const navStubs = PANELS.map(function (p) {
    const b = mkEl('nav-' + p);
    b.getAttribute = function (n) { return n === 'data-panel' ? p : null; };
    return b;
  });
  const panelStubs = PANELS.map(function (p) {
    const s = mkEl('panel-' + p);
    if (p === 'profile') s._cls.add('show');
    return s;
  });
  panelStubs.forEach(function (s) { els[s.id] = s; }); // getElementById('panel-x') returns the SAME stub querySelectorAll returns
  const store = {};
  ctx = {
    console: console,
    document: {
      getElementById: function (id) { return getEl(id); },
      querySelectorAll: function (sel) {
        if (sel.indexOf('.nav-btn') >= 0) return navStubs;
        if (sel.indexOf('.panel') >= 0) return panelStubs;
        return [];
      }
    },
    localStorage: {
      getItem: function (k) { return Object.prototype.hasOwnProperty.call(store, k) ? store[k] : null; },
      setItem: function (k, v) { store[k] = String(v); }
    },
    window: null,
    _els: els, _store: store, _nav: navStubs, _panels: panelStubs
  };
  ctx.window = ctx;
  ctx.window.toast = function () {};
  vm.createContext(ctx);
  vm.runInContext(jsSrc, ctx);
  check('D1-js-loads', true, 'settings JS block loads clean against a stub DOM');
} catch (e) {
  check('D1-js-loads', false, 'JS load threw: ' + (e && e.message));
}
if (ctx) {
  const E = ctx._els;
  check('D2-profile-defaults', ctx._apexAdminProfile && ctx._apexAdminProfile.name === 'Ibrahim Khan' &&
    ctx._apexAdminProfile.gmail === 'ibrahimkhan007886@gmail.com' &&
    ctx._apexAdminProfile.photo === 'assets/admin-avatar.jpg',
    'profile defaults: name/Gmail/bundled photo');
  check('D3-avatar-shown', E.adminProfileAvatarImg && E.adminProfileAvatarImg.style.display === 'block',
    'profile avatar img visible with the default photo');
  vm.runInContext("showAdminPanel('keys')", ctx);
  check('D4-panel-switch', ctx._panels.filter(function (p) { return p._cls.has('show'); }).length === 1 &&
    ctx._els['panel-keys'] && ctx._els['panel-keys']._cls.has('show') &&
    ctx._nav.filter(function (b) { return b._cls.has('active'); }).length === 1,
    'showAdminPanel(keys): exactly one panel shown, one nav active');
  vm.runInContext("adminPwMeter('abc')", ctx);
  const weakTxt = E.meterTxt.textContent;
  vm.runInContext("adminPwMeter('Str0ng!Pass123')", ctx);
  check('D5-pw-meter', weakTxt.indexOf('weak') >= 0 && E.meterTxt.textContent.indexOf('strong') >= 0 &&
    E.meterBar.style.width === '100%', 'password meter: weak -> very strong (100%)');
  vm.runInContext("document.getElementById('ruleInstant').checked=false; document.getElementById('ruleInstant')._h.change()", ctx);
  check('D6-rules-persist', ctx._apexRules.instant === false &&
    JSON.parse(ctx._store.apex_admin_rules).instant === false,
    'rule toggle persists to localStorage (instant OFF)');
  E['f-name'].value = 'Test Name';
  vm.runInContext("document.getElementById('saveProfileBtn').click()", ctx);
  check('D7-profile-save', JSON.parse(ctx._store.apex_admin_profile).name === 'Test Name' &&
    E.adminProfileName.textContent === 'Test Name',
    'Save Profile persists name + updates the header');
}

console.log('\n===== admin-settings-preview/test.js: ' + PASS + ' PASS, ' + FAIL + ' FAIL =====');
if (FAIL) { console.log('FAILED: ' + fails.join(', ')); process.exit(1); }
