#!/usr/bin/env node
/* TEAM PROFILE — Round 40 (v1.0.11) focused test.
   Scope: Team Settings -> "Profile" as the LAST item (photo local-only,
   name editable + Worker sync, username read-only, Gmail optional + OTP
   verify -> VERIFIED badge). Shared helpers (team-auth.js, main.js IPC,
   preload.js) are mirrored byte-identically in Admin (G2) but the Profile
   UI itself is Team-only — Admin Settings must have none of it.
   Checks: static (HTML order/ids/markers/IPC/endpoints/parity/G10) +
   real behaviour via vm: (a) renderer profile IIFE with a fake DOM +
   stubbed apexAPI, (b) main.js R40-PROF10 IPC handlers with a stubbed
   ipcMain + the REAL team-auth.js + stubbed Worker calls, (c) team-auth.js
   helpers directly via require(). No live Worker call — all Worker
   responses are stubbed. No password, hash, or OTP value is written here.
   FOLLOW-UP (Round 40, Notes 6+7, user order 2026-11-28 14:59 PST): Change
   Password in Profile (current + new + confirm, scrypt in main, Worker POST
   /team/change-password) + show/hide eye toggle per Profile password field.
   Usage: node test.js [adminDir] [teamDir] (defaults: the r40 freeze dirs).
   Exit 1 on any FAIL. */
'use strict';
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const vm = require('vm');

const ADMIN = process.argv[2] || '/home/hatch/workspace/apex-freeze-20261126-r40/admin';
const TEAM = process.argv[3] || '/home/hatch/workspace/apex-freeze-20261126-r40/team';

let PASS = 0, FAIL = 0;
const fails = [];
function check(id, cond, note) {
  if (cond) { PASS++; console.log('PASS ' + id + (note ? ' — ' + note : '')); }
  else { FAIL++; fails.push(id); console.log('FAIL ' + id + (note ? ' — ' + note : '')); }
}
function countIn(s, pat) { return s.split(pat).length - 1; }
function md5(s) { return crypto.createHash('md5').update(s).digest('hex'); }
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

const teamHtml = fs.readFileSync(path.join(TEAM, 'index.html'), 'utf8');
const adminHtml = fs.readFileSync(path.join(ADMIN, 'index.html'), 'utf8');
const teamMain = fs.readFileSync(path.join(TEAM, 'main.js'), 'utf8');
const adminMain = fs.readFileSync(path.join(ADMIN, 'main.js'), 'utf8');
const teamPreload = fs.readFileSync(path.join(TEAM, 'preload.js'), 'utf8');
const adminPreload = fs.readFileSync(path.join(ADMIN, 'preload.js'), 'utf8');
const teamAuthSrc = fs.readFileSync(path.join(TEAM, 'team-auth.js'), 'utf8');
const adminAuthSrc = fs.readFileSync(path.join(ADMIN, 'team-auth.js'), 'utf8');

function profileScript(html) {
  const i = html.indexOf('/* TEAM PROFILE —');
  const j = html.indexOf('})();', i) + 5;
  return html.slice(i, j);
}
function settingsHtml(html) {
  const i = html.indexOf('<div id="groqSettings"');
  const j = html.indexOf('<!-- ================= MAIN VIEW ================= -->', i);
  return html.slice(i, j);
}
const prof = profileScript(teamHtml);
const teamSettings = settingsHtml(teamHtml);
const adminSettings = settingsHtml(adminHtml);

// ---------- A. Static: Profile HTML is the LAST Settings item (Team only) ----------
check('P1', teamHtml.includes('id="teamProfileSection"') && teamHtml.includes('R40-PROF1'),
  'Team Settings has the Profile section (R40-PROF1)');
check('P2', teamSettings.indexOf('teamProfileSection') > teamSettings.indexOf('apexLatestVersionBox') &&
  teamSettings.indexOf('teamProfileSection') > teamSettings.indexOf('apexUpdateLatestBox'),
  'Profile is AFTER the Latest Version section (last item in Team Settings)');
check('P3', teamSettings.indexOf('teamProfileSection') > teamSettings.lastIndexOf('<h3'),
  'no Settings heading comes after the Profile heading — Profile is last');
check('P4', !adminHtml.includes('teamProfileSection') && !adminHtml.includes('R40-PROF1') &&
  countIn(adminHtml, 'R40-PROF') === 0,
  'Admin has NO Profile section and NO R40-PROF marker in index.html');
check('P5', teamHtml.includes('id="teamProfileAvatarImg"') && teamHtml.includes('id="teamProfileAvatarInput"') &&
  teamHtml.includes('accept="image/*"') && teamHtml.includes('id="teamProfileAvatarBtn"'),
  'photo: img + images-only file picker + Change photo button');
check('P6', teamHtml.includes('stored only on this PC') && teamHtml.includes('never uploaded'),
  'photo note says local-only, never uploaded');
check('P7', teamHtml.includes('<span id="teamProfileUsername">') && teamHtml.includes('(cannot be changed)') &&
  !/<input[^>]*id="teamProfileUsername"/.test(teamHtml) &&
  !/<input[^>]*id="[^"]*[Uu]sername[^"]*"/.test(teamSettings.slice(teamSettings.indexOf('teamProfileSection'))),
  'username is a read-only <span>, never an input (no username input in the Profile section)');
check('P8', teamHtml.includes('id="teamProfileName"') && teamHtml.includes('id="teamProfileSaveNameBtn"') &&
  teamHtml.includes('id="teamProfileEmail"') && teamHtml.includes('Gmail (optional)') &&
  teamHtml.includes('id="teamProfileVerifyBtn"') && teamHtml.includes('id="teamProfileEmailBadge"'),
  'name field + Save, Gmail field (optional) + Verify + VERIFIED badge span');
check('P9', teamHtml.includes('id="teamProfileOtpRow"') && teamHtml.includes('id="teamProfileOtpCode"') &&
  teamHtml.includes('type="password" id="teamProfileOtpCode"') &&
  teamHtml.includes('id="teamProfileOtpVerifyBtn"') && teamHtml.includes('id="teamProfileOtpResendBtn"'),
  'OTP row: password-type code input + Verify + Resend');
check('P10', teamHtml.includes('id="teamProfileForgotNote"') &&
  teamHtml.includes('Forgot Password needs a verified Gmail. Without one, ask the admin to reset your password.'),
  'no-Gmail note: Forgot Password needs a verified Gmail, else the Admin reset path');
check('P11', !/console\.log\([^)]*(code|otp|password)/i.test(prof),
  'profile script never logs an OTP code or password');
check('P12', !/teamProfile[a-zA-Z]*\s*=\s*['"][^'"]*password/i.test(prof) && !prof.includes('passwordHash'),
  'profile renderer never handles a password or hash (main owns those)');

// ---------- B. Static: markers ----------
check('P13', ['R40-PROF1', 'R40-PROF2', 'R40-PROF3', 'R40-PROF4', 'R40-PROF5', 'R40-PROF6', 'R40-PROF7', 'R40-PROF8']
  .every((m) => prof.includes(m) || teamHtml.includes(m)),
  'renderer markers R40-PROF1..8 present in Team index.html');
check('P14', teamAuthSrc.includes('R40-PROF9') && teamAuthSrc.includes('getProfile') &&
  teamAuthSrc.includes('updateProfileName') && teamAuthSrc.includes('setVerifiedEmail') &&
  teamAuthSrc.includes('setProfileAvatar'),
  'team-auth.js marker R40-PROF9 + getProfile/updateProfileName/setVerifiedEmail/setProfileAvatar');
check('P15', teamMain.includes('R40-PROF10') && teamMain.includes('R40-PROF11') &&
  teamMain.includes("'/team/update-profile'") && teamMain.includes("'/team/set-email'"),
  'main.js markers R40-PROF10/11 + Worker endpoints /team/update-profile + /team/set-email');
check('P16', teamPreload.includes('R40-PROF12') && ['teamProfileGet', 'teamProfileSaveName', 'teamProfileSaveAvatar', 'teamProfileSetEmail']
  .every((f) => teamPreload.includes(f + ':')),
  'preload.js marker R40-PROF12 + all 4 profile IPC entries');

// ---------- C. Static: IPC + parity + G10 ----------
check('P17', ['team-profile-get', 'team-profile-save-name', 'team-profile-save-avatar', 'team-profile-set-email']
  .every((h) => teamMain.includes("ipcMain.handle('" + h + "'")),
  'all 4 profile IPC handlers registered in Team main.js');
check('P18', teamMain.includes("'/team/update-profile', { username: s.username, name: r.name, passwordHash: rec.passwordHash }") &&
  teamMain.includes("'/team/set-email', { username: s.username, email: email, passwordHash: rec.passwordHash }"),
  'Worker bodies carry {username, name/email, passwordHash} — no plain password');
check('P19', !/newPassword/.test(teamMain.slice(teamMain.indexOf('R40-PROF10'), teamMain.indexOf('// R40-PROF13'))) &&
  teamMain.includes('synced: false, notAvailable: true'),
  'profile sync is fail-soft (synced:false + notAvailable) and sends no plain password');
check('P20', teamMain.includes("purpose: 'profile'") || teamMain.includes("purpose:'profile'"),
  'profile Gmail verify sends purpose:\'profile\' on send-otp');
check('P21', md5(teamAuthSrc) === md5(adminAuthSrc), 'team-auth.js byte-identical Admin vs Team');
check('P22', ['team-profile-get', 'team-profile-save-name', 'team-profile-save-avatar', 'team-profile-set-email']
  .every((h) => adminMain.includes("ipcMain.handle('" + h + "'")) &&
  adminMain.includes("'/team/update-profile'") && adminMain.includes("'/team/set-email'"),
  'Admin main.js mirrors the 4 profile IPC handlers + both Worker endpoints (G2)');
check('P23', ['teamProfileGet', 'teamProfileSaveName', 'teamProfileSaveAvatar', 'teamProfileSetEmail']
  .every((f) => adminPreload.includes(f + ':')) && adminPreload.includes('R40-PROF12'),
  'Admin preload mirrors the 4 profile entries + R40-PROF12 (G2)');
{
  const bwT = extractFn(teamHtml, 'buildWindows');
  const bwA = extractFn(adminHtml, 'buildWindows');
  const ccT = extractFn(teamMain, 'createCapCutDraft');
  const ccA = extractFn(adminMain, 'createCapCutDraft');
  check('P24', !!bwT && md5(bwT) === md5(bwA), 'G10 buildWindows identical Admin vs Team');
  check('P25', !!ccT && md5(ccT) === md5(ccA), 'G10 createCapCutDraft identical Admin vs Team');
  check('P26', !/R40-PROF/.test(bwT + ccT), 'no R40-PROF marker inside G10 locked functions');
}

// ---------- C2. Static: Change Password + show/hide (follow-up, Notes 6+7) ----------
check('P65', teamHtml.includes('id="teamProfileCurrentPass"') && teamHtml.includes('type="password" id="teamProfileCurrentPass"') &&
  teamHtml.includes('type="password" id="teamProfileNewPass"') && teamHtml.includes('type="password" id="teamProfileConfirmPass"') &&
  teamHtml.includes('id="teamProfileChangePassBtn"') && teamHtml.includes('Change password'),
  'change password: current + new + confirm fields (all password-type) + Change button');
check('P66', ['teamProfileShowCurrent', 'teamProfileShowNew', 'teamProfileShowConfirm'].every((id) => teamHtml.includes('id="' + id + '"')) &&
  countIn(teamHtml, 'id="teamProfileShow') === 3,
  'show/hide: exactly 3 eye buttons, one per Profile password field');
check('P67', teamMain.includes('R40-PROF13') && prof.includes('R40-PROF14') && prof.includes('R40-PROF15') && teamPreload.includes('R40-PROF16'),
  'markers R40-PROF13 (main) / 14+15 (renderer) / 16 (preload) present');
check('P68', teamMain.includes("ipcMain.handle('team-profile-change-password'") && teamMain.includes("'/team/change-password'") &&
  teamMain.includes("'/team/change-password', { username: s.username, currentPasswordHash: rec.passwordHash, newPasswordHash: h.passwordHash, newSalt: h.salt }"),
  'main calls POST /team/change-password {username, currentPasswordHash, newPasswordHash, newSalt}');
check('P69', adminMain.includes("ipcMain.handle('team-profile-change-password'") && adminMain.includes("'/team/change-password'") &&
  adminPreload.includes('teamProfileChangePassword:') && teamPreload.includes('teamProfileChangePassword:'),
  'Admin main/preload mirror the change-password handler + endpoint + preload entry (G2)');
check('P70', !adminHtml.includes('teamProfileCurrentPass') && !adminHtml.includes('teamProfileChangePassBtn') &&
  !adminHtml.includes('R40-PROF14') && !adminHtml.includes('R40-PROF15') && !teamHtml.includes('teamGateShow'),
  'Admin has no change-password UI; login gate has no show/hide toggle (Profile fields only)');

// ---------- D. Behaviour: pure helpers via vm ----------
const helperCtx = vm.createContext({ console: console });
vm.runInContext("var TEAM_PROFILE_NOT_AVAILABLE_MSG = 'This is not available yet — ask the admin.';\n" + extractFn(prof, 'teamProfileEmailValid') + '\n' + extractFn(prof, 'teamProfileNotAvailable') + '\n' + extractFn(prof, 'teamProfileOtpErrorText'), helperCtx);
const emailValid = vm.runInContext('teamProfileEmailValid', helperCtx);
const notAvail = vm.runInContext('teamProfileNotAvailable', helperCtx);
const errText = vm.runInContext('teamProfileOtpErrorText', helperCtx);
check('P27', emailValid('alice@gmail.com') === true && emailValid('a.b+tag@sub.domain.co') === true,
  'email validation accepts valid Gmail addresses');
check('P28', emailValid('not-an-email') === false && emailValid('a@b') === false && emailValid('') === false,
  'email validation rejects bad formats');
check('P29', notAvail(null) === true && notAvail({ notAvailable: true }) === true && notAvail({ http: 404 }) === true &&
  notAvail({ ok: true }) === false && notAvail({ ok: false, error: 'otp_wrong' }) === false,
  'fail-soft detection: null / notAvailable / 404 = unavailable; ok + otp_wrong = available');
check('P30', errText('otp_expired').indexOf('expired') >= 0 && errText('otp_wrong').indexOf('Wrong code') === 0 &&
  errText('email_not_configured').indexOf('not set up') >= 0 && errText('email_not_verified').indexOf('not verified') >= 0 &&
  errText('not_available') === 'This is not available yet — ask the admin.',
  'OTP error mapping covers expired/wrong/not-configured/not-verified/not-available');

// ---------- E. Behaviour: renderer profile IIFE via vm (fake DOM + stubbed apexAPI) ----------
function makeEl(id) {
  const parent = { insertBefore() {}, removeChild() {} };
  return {
    id: id, style: { display: '' }, textContent: '', value: '', src: '', files: [],
    parentNode: parent,
    classList: { _s: new Set(), add(c) { this._s.add(c); }, remove(c) { this._s.delete(c); }, contains(c) { return this._s.has(c); } },
    _h: {},
    addEventListener(ev, fn) { (this._h[ev] = this._h[ev] || []).push(fn); },
    click() { (this._h.click || []).forEach((f) => f({})); },
    input() { (this._h.input || []).forEach((f) => f({})); },
    change() { (this._h.change || []).forEach((f) => f({})); },
    focus() {},
  };
}
function makeCtx(apiStubs) {
  const els = {};
  const created = [];
  const doc = {
    activeElement: null,
    getElementById(id) { if (!els[id]) els[id] = makeEl(id); return els[id]; },
    createElement(tag) { const el = makeEl('created-' + tag + '-' + created.length); created.push(el); return el; },
  };
  const sandbox = {
    console: console, document: doc,
    FileReader: function () {
      this.result = '';
      this.readAsDataURL = function () { this.result = 'data:image/png;base64,AAAABBBB'; if (this.onload) this.onload(); };
    },
  };
  sandbox.window = { apexAPI: apiStubs };
  vm.createContext(sandbox);
  vm.runInContext(prof, sandbox);
  return { els: els, created: created, api: apiStubs, doc: doc, el(id) { return doc.getElementById(id); } };
}
const flush = async (n) => { for (let i = 0; i < (n || 6); i++) await new Promise((r) => setImmediate(r)); };
function visible(ctx, id) { return !ctx.el(id).classList.contains('hidden'); }

async function rendererChecks() {
  const baseProfile = { username: 'alice', name: 'Alice', email: 'alice@gmail.com', emailVerified: true, avatar: '' };
  // E1: load fills fields, username read-only text, VERIFIED badge, verified forgot note.
  {
    const ctx = makeCtx({
      teamProfileGet: async () => ({ ok: true, profile: Object.assign({}, baseProfile) }),
    });
    ctx.el('hdrSettings').click(); await flush();
    check('P31', ctx.el('teamProfileUsername').textContent === '@alice' &&
      ctx.el('teamProfileName').value === 'Alice' && ctx.el('teamProfileEmail').value === 'alice@gmail.com' &&
      ctx.el('teamProfileEmailBadge').textContent === '✓ VERIFIED' &&
      ctx.el('teamProfileForgotNote').textContent.indexOf('verified — Forgot Password can send') >= 0,
      'load: username @alice as text, name + Gmail filled, ✓ VERIFIED badge, verified forgot note');
  }
  // E2: no Gmail -> no badge + plain forgot-password note.
  {
    const ctx = makeCtx({
      teamProfileGet: async () => ({ ok: true, profile: { username: 'bob', name: 'Bob', email: '', emailVerified: false, avatar: '' } }),
    });
    ctx.el('hdrSettings').click(); await flush();
    check('P32', ctx.el('teamProfileEmailBadge').textContent === '' &&
      ctx.el('teamProfileForgotNote').textContent === 'Forgot Password needs a verified Gmail. Without one, ask the admin to reset your password.',
      'no Gmail: no badge, plain Forgot Password note (Admin reset path)');
  }
  // E3: name save, Worker synced -> "Name saved.", no sync note.
  {
    const calls = [];
    const ctx = makeCtx({
      teamProfileGet: async () => ({ ok: true, profile: Object.assign({}, baseProfile) }),
      teamProfileSaveName: async (a) => { calls.push(a); return { ok: true, name: a.name, synced: true }; },
    });
    ctx.el('hdrSettings').click(); await flush();
    ctx.el('teamProfileName').value = 'Alice Smith';
    ctx.el('teamProfileSaveNameBtn').click(); await flush();
    check('P33', calls.length === 1 && calls[0].name === 'Alice Smith' &&
      ctx.el('teamProfileStatus').textContent === 'Name saved.' &&
      ctx.el('teamProfileSyncNote').classList.contains('hidden'),
      'name save: IPC called with the new name, "Name saved.", no sync note when synced');
  }
  // E4: name save, Worker 404 -> local save kept + "will sync when the Worker is updated".
  {
    const ctx = makeCtx({
      teamProfileGet: async () => ({ ok: true, profile: Object.assign({}, baseProfile) }),
      teamProfileSaveName: async (a) => ({ ok: true, name: a.name, synced: false, notAvailable: true }),
    });
    ctx.el('hdrSettings').click(); await flush();
    ctx.el('teamProfileName').value = 'Alice Jones';
    ctx.el('teamProfileSaveNameBtn').click(); await flush();
    check('P34', ctx.el('teamProfileStatus').textContent === 'Name saved.' &&
      !ctx.el('teamProfileSyncNote').classList.contains('hidden') &&
      ctx.el('teamProfileSyncNote').textContent === 'Saved on this PC — will sync when the Worker is updated.',
      'name save with Worker missing: local edit kept + "will sync when the Worker is updated" note');
  }
  // E5: changing Gmail clears the badge (input event, before any verify).
  {
    const ctx = makeCtx({
      teamProfileGet: async () => ({ ok: true, profile: Object.assign({}, baseProfile) }),
    });
    ctx.el('hdrSettings').click(); await flush();
    ctx.doc.activeElement = ctx.el('teamProfileEmail'); // typing: the field is focused, render must not clobber the typed value
    ctx.el('teamProfileEmail').value = 'alice.new@gmail.com';
    ctx.el('teamProfileEmail').input(); await flush();
    check('P35', ctx.el('teamProfileEmailBadge').textContent === '',
      'changing Gmail clears the VERIFIED badge until the new one is verified');
  }
  // E6: Gmail verify happy path -> OTP row -> verify -> set-email -> VERIFIED badge.
  {
    const calls = { send: [], verify: [], setEmail: [] };
    const ctx = makeCtx({
      teamProfileGet: async () => ({ ok: true, profile: { username: 'bob', name: 'Bob', email: '', emailVerified: false, avatar: '' } }),
      teamSendOtp: async (a) => { calls.send.push(a); return { ok: true }; },
      teamVerifyOtp: async (a) => { calls.verify.push(a); return { ok: true }; },
      teamProfileSetEmail: async (a) => { calls.setEmail.push(a); return { ok: true, email: a.email, synced: true }; },
    });
    ctx.el('hdrSettings').click(); await flush();
    ctx.el('teamProfileEmail').value = 'bob@gmail.com';
    ctx.el('teamProfileVerifyBtn').click(); await flush();
    check('P36', calls.send.length === 1 && calls.send[0].email === 'bob@gmail.com' && calls.send[0].purpose === 'profile' &&
      visible(ctx, 'teamProfileOtpRow') && ctx.el('teamProfileStatus').textContent.indexOf('6-digit code') >= 0,
      'Gmail Verify: send-otp called with email + purpose profile, OTP row shown');
    ctx.el('teamProfileOtpCode').value = '123456';
    ctx.el('teamProfileOtpVerifyBtn').click(); await flush();
    check('P37', calls.verify.length === 1 && calls.verify[0].code === '123456' &&
      calls.setEmail.length === 1 && calls.setEmail[0].email === 'bob@gmail.com' &&
      ctx.el('teamProfileEmailBadge').textContent === '✓ VERIFIED' &&
      ctx.el('teamProfileStatus').textContent === 'Gmail verified.' && !visible(ctx, 'teamProfileOtpRow'),
      'OTP verify ok: verify-otp + set-email called, ✓ VERIFIED badge, OTP row hidden');
  }
  // E7: OTP wrong -> mapped error, stays on OTP row, no set-email.
  {
    const calls = { setEmail: 0 };
    const ctx = makeCtx({
      teamProfileGet: async () => ({ ok: true, profile: { username: 'bob', name: 'Bob', email: '', emailVerified: false, avatar: '' } }),
      teamSendOtp: async () => ({ ok: true }),
      teamVerifyOtp: async () => ({ ok: false, error: 'otp_wrong' }),
      teamProfileSetEmail: async () => { calls.setEmail++; return { ok: true, email: 'bob@gmail.com', synced: true }; },
    });
    ctx.el('hdrSettings').click(); await flush();
    ctx.el('teamProfileEmail').value = 'bob@gmail.com';
    ctx.el('teamProfileVerifyBtn').click(); await flush();
    ctx.el('teamProfileOtpCode').value = '000000';
    ctx.el('teamProfileOtpVerifyBtn').click(); await flush();
    check('P38', ctx.el('teamProfileStatus').textContent.indexOf('Wrong code') === 0 &&
      visible(ctx, 'teamProfileOtpRow') && calls.setEmail === 0,
      'OTP wrong: "Wrong code" error, stays on OTP row, set-email not called');
  }
  // E8: send-otp 404 -> "not available yet", no OTP row.
  {
    const ctx = makeCtx({
      teamProfileGet: async () => ({ ok: true, profile: { username: 'bob', name: 'Bob', email: '', emailVerified: false, avatar: '' } }),
      teamSendOtp: async () => ({ ok: false, notAvailable: true, http: 404, error: 'not_available' }),
    });
    ctx.el('hdrSettings').click(); await flush();
    ctx.el('teamProfileEmail').value = 'bob@gmail.com';
    ctx.el('teamProfileVerifyBtn').click(); await flush();
    check('P39', ctx.el('teamProfileStatus').textContent === 'This is not available yet — ask the admin.' &&
      !visible(ctx, 'teamProfileOtpRow'),
      'send-otp 404: "not available yet — ask the admin", no OTP row, old profile intact');
  }
  // E9: email_not_configured -> plain error, no fake success.
  {
    const ctx = makeCtx({
      teamProfileGet: async () => ({ ok: true, profile: { username: 'bob', name: 'Bob', email: '', emailVerified: false, avatar: '' } }),
      teamSendOtp: async () => ({ ok: false, error: 'email_not_configured' }),
    });
    ctx.el('hdrSettings').click(); await flush();
    ctx.el('teamProfileEmail').value = 'bob@gmail.com';
    ctx.el('teamProfileVerifyBtn').click(); await flush();
    check('P40', ctx.el('teamProfileStatus').textContent.indexOf('not set up yet') >= 0 && !visible(ctx, 'teamProfileOtpRow'),
      'email_not_configured: plain error shown, no fake success, no OTP row');
  }
  // E10: already-verified Gmail -> Verify is a no-op message, no OTP call.
  {
    const calls = { send: 0 };
    const ctx = makeCtx({
      teamProfileGet: async () => ({ ok: true, profile: Object.assign({}, baseProfile) }),
      teamSendOtp: async () => { calls.send++; return { ok: true }; },
    });
    ctx.el('hdrSettings').click(); await flush();
    ctx.el('teamProfileVerifyBtn').click(); await flush();
    check('P41', calls.send === 0 && ctx.el('teamProfileStatus').textContent === 'That Gmail is already verified.',
      'already-verified Gmail: no OTP sent, "already verified" message');
  }
  // E11: avatar pick -> FileReader data URL -> save-avatar -> photo shown.
  {
    const calls = [];
    const ctx = makeCtx({
      teamProfileGet: async () => ({ ok: true, profile: Object.assign({}, baseProfile) }),
      teamProfileSaveAvatar: async (a) => { calls.push(a); return { ok: true }; },
    });
    ctx.el('hdrSettings').click(); await flush();
    ctx.el('teamProfileAvatarInput').files = [{ type: 'image/png', name: 'me.png' }];
    ctx.el('teamProfileAvatarInput').change(); await flush();
    check('P42', calls.length === 1 && calls[0].dataUrl === 'data:image/png;base64,AAAABBBB' &&
      ctx.el('teamProfileAvatarImg').src === 'data:image/png;base64,AAAABBBB' &&
      ctx.el('teamProfileStatus').textContent === 'Photo saved on this PC.',
      'photo: file picker -> data URL -> save-avatar called, photo shown, local-only status');
  }
  // E12: non-image file -> rejected client-side, no save-avatar call.
  {
    const calls = { save: 0 };
    const ctx = makeCtx({
      teamProfileGet: async () => ({ ok: true, profile: Object.assign({}, baseProfile) }),
      teamProfileSaveAvatar: async () => { calls.save++; return { ok: true }; },
    });
    ctx.el('hdrSettings').click(); await flush();
    ctx.el('teamProfileAvatarInput').files = [{ type: 'application/pdf', name: 'x.pdf' }];
    ctx.el('teamProfileAvatarInput').change(); await flush();
    check('P43', calls.save === 0 && ctx.el('teamProfileStatus').textContent.indexOf('Pick an image file') === 0,
      'non-image file: rejected client-side, save-avatar never called');
  }
  // E13: avatar loads from the stored profile (img + header avatar).
  {
    const ctx = makeCtx({
      teamProfileGet: async () => ({ ok: true, profile: { username: 'alice', name: 'Alice', email: 'alice@gmail.com', emailVerified: true, avatar: 'data:image/jpeg;base64,ZZZZ' } }),
    });
    ctx.el('hdrSettings').click(); await flush();
    check('P44', ctx.el('teamProfileAvatarImg').src === 'data:image/jpeg;base64,ZZZZ' &&
      ctx.el('teamProfileAvatarImg').style.display === '' &&
      ctx.el('teamProfileHeaderAvatarImg').src === 'data:image/jpeg;base64,ZZZZ',
      'stored photo: shown in Profile and next to the username in the header');
  }
  // E14: load failure -> plain error, never a crash.
  {
    const ctx = makeCtx({
      teamProfileGet: async () => ({ ok: false, error: 'not_logged_in' }),
    });
    ctx.el('hdrSettings').click(); await flush();
    check('P45', ctx.el('teamProfileStatus').textContent === 'Could not load your profile — try again.',
      'profile load failure: plain error, no crash');
  }
  // E15: show/hide toggle flips each Profile password field password<->text.
  {
    const pairs = [['teamProfileShowCurrent', 'teamProfileCurrentPass'], ['teamProfileShowNew', 'teamProfileNewPass'], ['teamProfileShowConfirm', 'teamProfileConfirmPass']];
    const ctx = makeCtx({
      teamProfileGet: async () => ({ ok: true, profile: Object.assign({}, baseProfile) }),
    });
    ctx.el('hdrSettings').click(); await flush();
    let okAll = true;
    for (const [btnId, inputId] of pairs) {
      ctx.el(inputId).type = 'password'; ctx.el(btnId).textContent = '👁';
      ctx.el(btnId).click();
      if (ctx.el(inputId).type !== 'text' || ctx.el(btnId).textContent !== '🙈') okAll = false;
      ctx.el(btnId).click();
      if (ctx.el(inputId).type !== 'password' || ctx.el(btnId).textContent !== '👁') okAll = false;
    }
    check('P71', okAll, 'eye toggle: each of the 3 Profile password fields flips password<->text + 👁/🙈');
  }
  // E16: change-password happy path -> "Password changed.", fields cleared.
  {
    const calls = [];
    const ctx = makeCtx({
      teamProfileGet: async () => ({ ok: true, profile: Object.assign({}, baseProfile) }),
      teamProfileChangePassword: async (a) => { calls.push(a); return { ok: true }; },
    });
    ctx.el('hdrSettings').click(); await flush();
    ctx.el('teamProfileCurrentPass').value = 'secret1';
    ctx.el('teamProfileNewPass').value = 'newpass9';
    ctx.el('teamProfileConfirmPass').value = 'newpass9';
    ctx.el('teamProfileChangePassBtn').click(); await flush();
    check('P72', calls.length === 1 && calls[0].currentPassword === 'secret1' && calls[0].newPassword === 'newpass9' &&
      ctx.el('teamProfileStatus').textContent === 'Password changed.' &&
      ctx.el('teamProfileCurrentPass').value === '' && ctx.el('teamProfileNewPass').value === '' && ctx.el('teamProfileConfirmPass').value === '',
      'change password ok: IPC carries current+new to main, "Password changed.", fields cleared');
  }
  // E17: confirm mismatch -> client error, no IPC call.
  {
    const calls = { n: 0 };
    const ctx = makeCtx({
      teamProfileGet: async () => ({ ok: true, profile: Object.assign({}, baseProfile) }),
      teamProfileChangePassword: async () => { calls.n++; return { ok: true }; },
    });
    ctx.el('hdrSettings').click(); await flush();
    ctx.el('teamProfileCurrentPass').value = 'secret1';
    ctx.el('teamProfileNewPass').value = 'newpass9';
    ctx.el('teamProfileConfirmPass').value = 'different';
    ctx.el('teamProfileChangePassBtn').click(); await flush();
    check('P73', calls.n === 0 && ctx.el('teamProfileStatus').textContent.indexOf('do not match') >= 0,
      'confirm mismatch: client error, no IPC call');
  }
  // E18: new == current -> explicit warning, no IPC call (warned, never silently blocked).
  {
    const calls = { n: 0 };
    const ctx = makeCtx({
      teamProfileGet: async () => ({ ok: true, profile: Object.assign({}, baseProfile) }),
      teamProfileChangePassword: async () => { calls.n++; return { ok: true }; },
    });
    ctx.el('hdrSettings').click(); await flush();
    ctx.el('teamProfileCurrentPass').value = 'secret1';
    ctx.el('teamProfileNewPass').value = 'secret1';
    ctx.el('teamProfileConfirmPass').value = 'secret1';
    ctx.el('teamProfileChangePassBtn').click(); await flush();
    check('P74', calls.n === 0 && ctx.el('teamProfileStatus').textContent.indexOf('same as the current one') >= 0,
      'new == current: explicit warning shown, no IPC call (warned, never silently blocked)');
  }
  // E19: empty current / short new -> client errors, no IPC call.
  {
    const calls = { n: 0 };
    const ctx = makeCtx({
      teamProfileGet: async () => ({ ok: true, profile: Object.assign({}, baseProfile) }),
      teamProfileChangePassword: async () => { calls.n++; return { ok: true }; },
    });
    ctx.el('hdrSettings').click(); await flush();
    ctx.el('teamProfileCurrentPass').value = '';
    ctx.el('teamProfileNewPass').value = 'newpass9';
    ctx.el('teamProfileConfirmPass').value = 'newpass9';
    ctx.el('teamProfileChangePassBtn').click(); await flush();
    const e1 = ctx.el('teamProfileStatus').textContent;
    ctx.el('teamProfileCurrentPass').value = 'secret1';
    ctx.el('teamProfileNewPass').value = 'short';
    ctx.el('teamProfileConfirmPass').value = 'short';
    ctx.el('teamProfileChangePassBtn').click(); await flush();
    const e2 = ctx.el('teamProfileStatus').textContent;
    check('P75', calls.n === 0 && e1 === 'Enter your current password.' && e2 === 'New password must be at least 6 characters.',
      'empty current / short new: client errors, no IPC call');
  }
  // E20: wrong current from main -> mapped error, fields NOT cleared.
  {
    const ctx = makeCtx({
      teamProfileGet: async () => ({ ok: true, profile: Object.assign({}, baseProfile) }),
      teamProfileChangePassword: async () => ({ ok: false, error: 'current_password_wrong' }),
    });
    ctx.el('hdrSettings').click(); await flush();
    ctx.el('teamProfileCurrentPass').value = 'wrongpass';
    ctx.el('teamProfileNewPass').value = 'newpass9';
    ctx.el('teamProfileConfirmPass').value = 'newpass9';
    ctx.el('teamProfileChangePassBtn').click(); await flush();
    check('P76', ctx.el('teamProfileStatus').textContent === 'Current password is wrong — try again.' &&
      ctx.el('teamProfileNewPass').value === 'newpass9',
      'wrong current: "Current password is wrong", fields kept (nothing changed)');
  }
  // E21: Worker 404 -> "not available yet", fields kept, nothing changed.
  {
    const ctx = makeCtx({
      teamProfileGet: async () => ({ ok: true, profile: Object.assign({}, baseProfile) }),
      teamProfileChangePassword: async () => ({ ok: false, notAvailable: true, http: 404, error: 'not_available' }),
    });
    ctx.el('hdrSettings').click(); await flush();
    ctx.el('teamProfileCurrentPass').value = 'secret1';
    ctx.el('teamProfileNewPass').value = 'newpass9';
    ctx.el('teamProfileConfirmPass').value = 'newpass9';
    ctx.el('teamProfileChangePassBtn').click(); await flush();
    check('P77', ctx.el('teamProfileStatus').textContent === 'This is not available yet — ask the admin.' &&
      ctx.el('teamProfileNewPass').value === 'newpass9',
      'change-password 404: "not available yet — ask the admin", fields kept (nothing changed)');
  }
}

// ---------- F. Behaviour: main.js R40-PROF10 IPC handlers via vm ----------
// The handler block is run with a stubbed ipcMain (captures handlers), the
// REAL team-auth.js, a Map-backed store, and a stubbed apexTeamOtpCall
// (the Worker). This proves the local-save + Worker-sync + fail-soft logic
// in the real handler code — not just its source text.
function profHandlers(flavour) {
  const start = teamMain.indexOf('// R40-PROF10');
  const end = teamMain.indexOf("ipcMain.handle('team-logout'");
  const src = teamMain.slice(start, end);
  const handlers = {};
  const teamAuth = require(path.join(TEAM, 'team-auth.js'));
  const storeMap = new Map();
  const store = { get: (k, d) => (storeMap.has(k) ? storeMap.get(k) : d), set: (k, v) => storeMap.set(k, v) };
  const workerCalls = [];
  let workerMode = 'ok'; // 'ok' | 'missing' (404)
  const sandbox = {
    console: console,
    APEX_FLAVOUR: flavour,
    store: store,
    teamAuth: teamAuth,
    apexTeamOtpCall: async (pathname, body) => {
      workerCalls.push({ pathname: pathname, body: body });
      if (workerMode === 'missing') return { ok: false, notAvailable: true, http: 404, error: 'not_available' };
      return { ok: true, data: { ok: true } };
    },
    ipcMain: { handle: (name, fn) => { handlers[name] = fn; } },
  };
  vm.createContext(sandbox);
  vm.runInContext(src, sandbox);
  return { handlers: handlers, store: store, teamAuth: teamAuth, workerCalls: workerCalls, setWorkerMode: (m) => { workerMode = m; } };
}
function seedMember(h) {
  const r = h.teamAuth.signup(h.store, { name: 'Alice', username: 'alice', email: '', password: 'secret1' });
  if (!r.ok) throw new Error('seed signup failed: ' + r.error);
  h.teamAuth.approve(h.store, 'alice');
  const lg = h.teamAuth.login(h.store, { username: 'alice', password: 'secret1' });
  if (!lg.ok) throw new Error('seed login failed');
  return h.teamAuth.getUsers(h.store).alice;
}

async function mainHandlerChecks() {
  // F1: get returns the stored profile.
  {
    const h = profHandlers('team');
    seedMember(h);
    const r = await h.handlers['team-profile-get']();
    check('P46', r.ok === true && r.profile.username === 'alice' && r.profile.name === 'Alice' &&
      r.profile.email === '' && r.profile.emailVerified === false && r.profile.avatar === '',
      'main get: returns the logged-in member profile (no Gmail yet, not verified)');
  }
  // F2: save-name updates locally + POSTs /team/update-profile with the hash.
  {
    const h = profHandlers('team');
    const rec = seedMember(h);
    const r = await h.handlers['team-profile-save-name']({}, { name: 'Alice Smith' });
    const after = h.teamAuth.getUsers(h.store).alice;
    check('P47', r.ok === true && r.synced === true && r.name === 'Alice Smith' && after.name === 'Alice Smith' &&
      h.workerCalls.length === 1 && h.workerCalls[0].pathname === '/team/update-profile' &&
      h.workerCalls[0].body.username === 'alice' && h.workerCalls[0].body.name === 'Alice Smith' &&
      h.workerCalls[0].body.passwordHash === rec.passwordHash && !('password' in h.workerCalls[0].body),
      'main save-name: local name updated + POST /team/update-profile {username,name,passwordHash} (no plain password)');
  }
  // F3: save-name with the Worker missing (404) -> local edit KEPT, synced:false.
  {
    const h = profHandlers('team');
    seedMember(h);
    h.setWorkerMode('missing');
    const r = await h.handlers['team-profile-save-name']({}, { name: 'Alice Jones' });
    const after = h.teamAuth.getUsers(h.store).alice;
    check('P48', r.ok === true && r.synced === false && r.notAvailable === true && after.name === 'Alice Jones' &&
      h.workerCalls.length === 1 && h.workerCalls[0].pathname === '/team/update-profile',
      'main save-name 404: local edit kept, synced:false + notAvailable (fail-soft, never lost)');
  }
  // F4: set-email without a verified Gmail -> refused, Worker never called.
  {
    const h = profHandlers('team');
    seedMember(h);
    const r = await h.handlers['team-profile-set-email']({}, { email: 'alice@gmail.com' });
    check('P49', r.ok === false && r.error === 'email_not_verified' && h.workerCalls.length === 0,
      'main set-email unverified: refused with email_not_verified, Worker never called');
  }
  // F5: set-email after OTP verify (setVerifiedEmail) -> POSTs /team/set-email.
  {
    const h = profHandlers('team');
    const rec = seedMember(h);
    h.teamAuth.setVerifiedEmail(h.store, 'alice', 'alice@gmail.com');
    const r = await h.handlers['team-profile-set-email']({}, { email: 'alice@gmail.com' });
    check('P50', r.ok === true && r.synced === true && r.email === 'alice@gmail.com' &&
      h.workerCalls.length === 1 && h.workerCalls[0].pathname === '/team/set-email' &&
      h.workerCalls[0].body.email === 'alice@gmail.com' && h.workerCalls[0].body.passwordHash === rec.passwordHash,
      'main set-email verified: POST /team/set-email {username,email,passwordHash}, synced:true');
  }
  // F6: set-email with the Worker missing -> local verified Gmail kept, synced:false.
  {
    const h = profHandlers('team');
    seedMember(h);
    h.teamAuth.setVerifiedEmail(h.store, 'alice', 'alice@gmail.com');
    h.setWorkerMode('missing');
    const r = await h.handlers['team-profile-set-email']({}, { email: 'alice@gmail.com' });
    const after = h.teamAuth.getUsers(h.store).alice;
    check('P51', r.ok === true && r.synced === false && r.notAvailable === true &&
      after.email === 'alice@gmail.com' && after.emailVerified === true,
      'main set-email 404: verified Gmail kept locally, synced:false + notAvailable');
  }
  // F7: set-email for a DIFFERENT address than the verified one -> refused.
  {
    const h = profHandlers('team');
    seedMember(h);
    h.teamAuth.setVerifiedEmail(h.store, 'alice', 'alice@gmail.com');
    const r = await h.handlers['team-profile-set-email']({}, { email: 'other@gmail.com' });
    check('P52', r.ok === false && r.error === 'email_not_verified' && h.workerCalls.length === 0,
      'main set-email different address: refused — only the OTP-verified address may be saved');
  }
  // F8: save-avatar valid / bad type / too large.
  {
    const h = profHandlers('team');
    seedMember(h);
    const good = await h.handlers['team-profile-save-avatar']({}, { dataUrl: 'data:image/png;base64,AAAABBBB' });
    const bad = await h.handlers['team-profile-save-avatar']({}, { dataUrl: 'https://example.com/me.png' });
    const big = await h.handlers['team-profile-save-avatar']({}, { dataUrl: 'data:image/png;base64,' + 'A'.repeat(1000000) });
    const after = h.teamAuth.getUsers(h.store).alice;
    check('P53', good.ok === true && after.avatar === 'data:image/png;base64,AAAABBBB' &&
      bad.ok === false && big.ok === false && h.workerCalls.length === 0,
      'main save-avatar: valid data URL stored locally, URL/big rejected, Worker never called (local-only)');
  }
  // F9: Admin flavour -> not_available on every handler.
  {
    const h = profHandlers('admin');
    const g = await h.handlers['team-profile-get']();
    const n = await h.handlers['team-profile-save-name']({}, { name: 'X' });
    check('P54', g.ok === false && g.error === 'not_available' && n.ok === false && n.error === 'not_available',
      'main Admin flavour: profile handlers refuse with not_available (no team session)');
  }
  // F10: no session -> not_logged_in.
  {
    const h = profHandlers('team');
    const g = await h.handlers['team-profile-get']();
    const n = await h.handlers['team-profile-save-name']({}, { name: 'X' });
    check('P55', g.ok === false && g.error === 'not_logged_in' && n.ok === false && n.error === 'not_logged_in',
      'main no session: profile handlers refuse with not_logged_in');
  }
  // F11: change-password happy path: Worker body shape, fresh salt, local hash updated, still logged in.
  {
    const h = profHandlers('team');
    const rec = seedMember(h);
    const oldHash = rec.passwordHash, oldSalt = rec.salt;
    const r = await h.handlers['team-profile-change-password']({}, { currentPassword: 'secret1', newPassword: 'newpass9' });
    const after = h.teamAuth.getUsers(h.store).alice;
    const wc = h.workerCalls[0] || {};
    check('P78', r.ok === true && h.workerCalls.length === 1 && wc.pathname === '/team/change-password' &&
      wc.body.username === 'alice' && wc.body.currentPasswordHash === oldHash &&
      /^[0-9a-f]{128}$/.test(wc.body.newPasswordHash) && wc.body.newPasswordHash !== oldHash &&
      /^[0-9a-f]{32}$/.test(wc.body.newSalt) && wc.body.newSalt !== oldSalt &&
      !('currentPassword' in wc.body) && !('newPassword' in wc.body) &&
      after.passwordHash === wc.body.newPasswordHash && after.salt === wc.body.newSalt &&
      h.teamAuth.login(h.store, { username: 'alice', password: 'newpass9' }).ok === true &&
      h.teamAuth.login(h.store, { username: 'alice', password: 'secret1' }).ok === false &&
      !!h.teamAuth.getSession(h.store) && h.teamAuth.getSession(h.store).username === 'alice',
      'main change-password ok: POST {username,currentPasswordHash,newPasswordHash,newSalt} (fresh salt, no plain passwords); local hash updated, new password logs in, old does not, still logged in');
  }
  // F12: wrong current -> refused, Worker never called, old password still works.
  {
    const h = profHandlers('team');
    seedMember(h);
    const r = await h.handlers['team-profile-change-password']({}, { currentPassword: 'wrongpass', newPassword: 'newpass9' });
    check('P79', r.ok === false && r.error === 'current_password_wrong' && h.workerCalls.length === 0 &&
      h.teamAuth.login(h.store, { username: 'alice', password: 'secret1' }).ok === true,
      'main change-password wrong current: refused, Worker never called, old password still works');
  }
  // F13: Worker missing (404) -> notAvailable, local hash UNCHANGED.
  {
    const h = profHandlers('team');
    seedMember(h);
    h.setWorkerMode('missing');
    const r = await h.handlers['team-profile-change-password']({}, { currentPassword: 'secret1', newPassword: 'newpass9' });
    check('P80', r.ok === false && r.notAvailable === true && r.error === 'not_available' &&
      h.teamAuth.login(h.store, { username: 'alice', password: 'secret1' }).ok === true &&
      h.teamAuth.login(h.store, { username: 'alice', password: 'newpass9' }).ok === false,
      'main change-password 404: notAvailable, nothing changed locally (old password still works, new does not)');
  }
  // F14: same-as-current + too-short rejected in main (defense in depth), Worker never called.
  {
    const h = profHandlers('team');
    seedMember(h);
    const same = await h.handlers['team-profile-change-password']({}, { currentPassword: 'secret1', newPassword: 'secret1' });
    const short = await h.handlers['team-profile-change-password']({}, { currentPassword: 'secret1', newPassword: 'abc' });
    check('P81', same.ok === false && same.error === 'password_same_as_current' &&
      short.ok === false && short.error === 'password_too_short' && h.workerCalls.length === 0,
      'main change-password guards: same-as-current + too-short rejected, Worker never called');
  }
  // F15: Admin flavour / no session -> refused.
  {
    const h = profHandlers('admin');
    const g = await h.handlers['team-profile-change-password']({}, { currentPassword: 'x', newPassword: 'newpass9' });
    const h2 = profHandlers('team');
    const n = await h2.handlers['team-profile-change-password']({}, { currentPassword: 'x', newPassword: 'newpass9' });
    check('P82', g.ok === false && g.error === 'not_available' && n.ok === false && n.error === 'not_logged_in',
      'main change-password: Admin flavour -> not_available; no session -> not_logged_in');
  }
}

// ---------- G. team-auth.js direct (real code) ----------
function authChecks() {
  const teamAuth = require(path.join(TEAM, 'team-auth.js'));
  const storeMap = new Map();
  const st = { get: (k, d) => (storeMap.has(k) ? storeMap.get(k) : d), set: (k, v) => storeMap.set(k, v) };
  const r = teamAuth.signup(st, { name: 'Alice', username: 'alice', email: '', password: 'secret1' });
  check('P56', r.ok === true && teamAuth.getProfile(st, 'alice').profile.email === '' &&
    teamAuth.getProfile(st, 'alice').profile.emailVerified === false,
    'team-auth getProfile: fresh member, no Gmail, not verified');
  check('P57', teamAuth.getProfile(st, 'ghost').ok === false,
    'team-auth getProfile: unknown user -> ok:false');
  const up = teamAuth.updateProfileName(st, 'alice', 'Alice Smith');
  check('P58', up.ok === true && up.name === 'Alice Smith' && teamAuth.getUsers(st).alice.name === 'Alice Smith',
    'team-auth updateProfileName: name updated locally');
  teamAuth.approve(st, 'alice');
  teamAuth.login(st, { username: 'alice', password: 'secret1' });
  teamAuth.updateProfileName(st, 'alice', 'Alice Jones');
  check('P59', teamAuth.getSession(st).name === 'Alice Jones' &&
    st.get('teamApprovedCache', []).some((x) => x.username === 'alice' && x.name === 'Alice Jones'),
    'team-auth updateProfileName: session name + approved cache follow the new name');
  check('P60', teamAuth.updateProfileName(st, 'alice', '   ').ok === false &&
    teamAuth.updateProfileName(st, 'alice', 'x'.repeat(61)).ok === false &&
    teamAuth.getUsers(st).alice.name === 'Alice Jones',
    'team-auth updateProfileName: empty / >60 chars rejected, old name kept');
  check('P61', teamAuth.setVerifiedEmail(st, 'alice', 'alice@gmail.com') === true &&
    teamAuth.getUsers(st).alice.email === 'alice@gmail.com' &&
    teamAuth.getUsers(st).alice.emailVerified === true,
    'team-auth setVerifiedEmail: stores the JUST-verified Gmail + flag together');
  check('P62', teamAuth.setVerifiedEmail(st, 'alice', 'not-an-email') === false &&
    teamAuth.setVerifiedEmail(st, 'ghost', 'a@gmail.com') === false,
    'team-auth setVerifiedEmail: bad email / unknown user rejected');
  const av = teamAuth.setProfileAvatar(st, 'alice', 'data:image/jpeg;base64,ZZZZ');
  check('P63', av.ok === true && teamAuth.getProfile(st, 'alice').profile.avatar === 'data:image/jpeg;base64,ZZZZ',
    'team-auth setProfileAvatar: valid data URL stored, visible via getProfile');
  check('P64', teamAuth.setProfileAvatar(st, 'alice', 'https://x/y.png').ok === false &&
    teamAuth.setProfileAvatar(st, 'alice', 'data:image/png;base64,' + 'A'.repeat(1000000)).ok === false &&
    teamAuth.getProfile(st, 'alice').profile.avatar === 'data:image/jpeg;base64,ZZZZ',
    'team-auth setProfileAvatar: URL / oversize rejected, stored photo unchanged');
}

(async () => {
  try {
    await rendererChecks();
    await mainHandlerChecks();
    authChecks();
  } catch (e) {
    console.log('HARNESS ERROR: ' + (e && e.stack ? e.stack : e));
    process.exit(1);
  }
  console.log('\nTEAM-PROFILE: ' + PASS + ' PASS, ' + FAIL + ' FAIL' + (FAIL ? ' — ' + fails.join(', ') : ''));
  process.exit(FAIL ? 1 : 0);
})();
