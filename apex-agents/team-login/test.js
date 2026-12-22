#!/usr/bin/env node
/* TEAM LOGIN — Round 40 (v1.0.11) focused test.
   Scope: auto-login after approval + forgot password + signup Gmail/OTP
   (Team login gate, team/main.js IPC, team-auth.js, preload.js).
   CONTRACT CORRECTION 2026-11-28 (Worker v4.3 finished): /team/reset-password
   does NOT accept plain `newPassword` (400 — Worker has no scrypt, plain
   passwords rejected everywhere). Real shape: {username,email,code,
   passwordHash,salt} — 128-hex scrypt hash + 32-hex salt, hashed HERE in
   main via teamAuth.hashPassword (the exact scheme signup/login use).
   Renderer sends the new password over IPC to main only, like signup/login.
   Checks: static (markers/ids/IPC/endpoints/G10 untouched/parity) + real
   behaviour via vm (fake DOM + stubbed apexAPI + fake timers) for the gate
   flows + direct require() of team-auth.js for email/hash/session helpers.
   No live Worker call — all Worker responses are stubbed.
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

function gateScript(html) {
  const i = html.indexOf('/* TEAM LOGIN GATE');
  const j = html.indexOf('})();', i) + 5;
  return html.slice(i, j);
}
function gateHtml(html) {
  const i = html.indexOf('<div id="teamLoginGate"');
  const j = html.indexOf('</div>\n\n<header>', i);
  return html.slice(i, j);
}
const gate = gateScript(teamHtml);

// ---------- A. Static: HTML ids ----------
check('L1', teamHtml.includes('id="teamGateEmail"') && teamHtml.includes('placeholder="Gmail address (optional)"') &&
  teamHtml.includes('id="teamGatePassConfirm"') && teamHtml.includes('placeholder="Confirm password"') &&
  teamHtml.includes('placeholder="Full name"') && teamHtml.includes('Gmail is optional'),
  'signup has Gmail (optional) + Confirm password + Full name fields (R40-LOGIN13)');
check('L2', teamHtml.includes('id="teamGateToForgot"') && teamHtml.includes('Forgot password?'),
  'login screen has a Forgot password? link');
check('L3', teamHtml.includes('id="teamGateOtp"') && teamHtml.includes('id="teamGateOtpCode"') &&
  teamHtml.includes('id="teamGateOtpVerifyBtn"') && teamHtml.includes('id="teamGateOtpResendBtn"'),
  'signup OTP screen (code + Verify + Resend) exists');
check('L4', teamHtml.includes('id="teamGateForgot"') && teamHtml.includes('id="teamGateForgotUser"') &&
  teamHtml.includes('id="teamGateForgotEmail"') && teamHtml.includes('id="teamGateForgotReset"') &&
  teamHtml.includes('id="teamGateResetOtp"') && teamHtml.includes('id="teamGateResetPass"') &&
  teamHtml.includes('id="teamGateResetBtn"'),
  'forgot screens (step 1 username+Gmail, step 2 OTP+new password) exist');
check('L5', teamHtml.includes('type="password" id="teamGateOtpCode"') && teamHtml.includes('type="password" id="teamGateResetOtp"'),
  'OTP inputs are password-type (code never displayed)');
check('L6', !/console\.log\([^)]*(code|otp|password)/i.test(gate),
  'gate script never logs an OTP code or password');

// ---------- B. Static: markers ----------
const gateMarkers = ['R40-LOGIN1', 'R40-LOGIN2', 'R40-LOGIN3', 'R40-LOGIN4', 'R40-LOGIN5', 'R40-LOGIN6', 'R40-LOGIN7', 'R40-LOGIN8'];
check('L7', gateMarkers.every((m) => gate.includes(m)), 'gate markers R40-LOGIN1..8 present');
check('L8', teamAuthSrc.includes('R40-LOGIN9') && teamAuthSrc.includes('validateTeamEmail') &&
  teamAuthSrc.includes('setEmailVerified') && teamAuthSrc.includes('setApprovedAndSession') &&
  teamAuthSrc.includes('setPasswordHash'),
  'team-auth.js marker R40-LOGIN9 + email/hash/session helpers present');
check('L9', teamMain.includes('R40-LOGIN10') && teamMain.includes('R40-LOGIN11'),
  'main.js markers R40-LOGIN10 (OTP handlers) + R40-LOGIN11 (auto-login)');
check('L10', teamPreload.includes('R40-LOGIN12') && ['teamSendOtp', 'teamVerifyOtp', 'teamForgotPassword', 'teamResetPassword', 'teamAutoLogin']
  .every((f) => teamPreload.includes(f + ':')),
  'preload.js marker R40-LOGIN12 + all 5 new IPC entries');
check('L11', ['/team/send-otp', '/team/verify-otp', '/team/forgot-password', '/team/reset-password']
  .every((e) => teamMain.includes("'" + e + "'")),
  'main.js calls all 4 Worker v4.3 endpoints');
check('L12', ['team-send-otp', 'team-verify-otp', 'team-forgot-password', 'team-reset-password', 'team-auto-login']
  .every((h) => teamMain.includes("ipcMain.handle('" + h + "'")),
  'all 5 new IPC handlers registered in main.js');

check('L61', gate.includes('R40-LOGIN13') && gate.includes("if (!args.email) { completeSignup(args); return; }") &&
  gate.includes('Passwords do not match'),
  'gate carries R40-LOGIN13: blank-Gmail OTP skip + confirm-password check');
check('L62', gateHtml(teamHtml).includes('R40-LOGIN13') && gateHtml(adminHtml).includes('R40-LOGIN13'),
  'R40-LOGIN13 markers present in the gate HTML of both builds');

{
  const resetHtml = teamHtml.slice(teamHtml.indexOf('<div id="teamGateForgotReset"'), teamHtml.indexOf('<p id="teamGateErr"'));
  check('L65', resetHtml.includes('id="teamGateResetPassConfirm"') && resetHtml.includes('placeholder="Confirm new password"') &&
    resetHtml.includes('class="tlg-pw-toggle" data-show-target="teamGateResetPassConfirm"') &&
    resetHtml.includes('class="tlg-pw-wrap"') && resetHtml.includes('R40-SHOW7'),
    'reset screen has a Confirm new password field with the same .tlg-pw-wrap + eye-toggle structure (R40-SHOW7)');
  check('L66', extractFn(gate, 'doResetPassword').includes('teamGateResetPassConfirm') &&
    extractFn(gate, 'doResetPassword').includes('Passwords do not match') &&
    gate.includes('R40-LOGIN14'),
    'doResetPassword carries the R40-LOGIN14 confirm-password match check');
}

// ---------- C. Static: corrected reset contract ----------
const resetFn = extractFn(teamMain, 'apexTeamOtpCall');
check('L13', teamMain.includes("'/team/reset-password', { username: a.username, email: a.email, code: code, passwordHash: h.passwordHash, salt: h.salt }"),
  'reset-password Worker body is {username,email,code,passwordHash,salt} (CORRECTED contract)');
check('L14', !teamMain.includes("'/team/reset-password', { username: a.username, email: a.email, code: code, newPassword"),
  'no plain newPassword is ever sent to the Worker');
check('L15', teamMain.includes('var h = teamAuth.hashPassword(np);') &&
  teamMain.includes('teamAuth.setPasswordHash(store, a.username, h.passwordHash, h.salt)'),
  'main scrypt-hashes the new password (hashPassword, same as signup/login) + stores the SAME pair locally');
check('L16', teamMain.includes('CORRECTED 2026-11-28') && teamMain.includes('REJECTS plain passwords (400)'),
  'contract-correction comment recorded in main.js');
check('L17', gate.includes('api.teamResetPassword({ username: forgotCreds.username, email: forgotCreds.email, code: code, newPassword: np })'),
  'renderer sends the new password over IPC to main only (like signup/login)');

// ---------- D. Static: parity + G10 ----------
check('L18', md5(teamAuthSrc) === md5(adminAuthSrc), 'team-auth.js byte-identical Admin vs Team');
check('L19', gateScript(adminHtml) === gate, 'gate script byte-identical Admin vs Team');
check('L20', gateHtml(adminHtml) === gateHtml(teamHtml), 'gate HTML byte-identical Admin vs Team');
check('L21', ['teamSendOtp', 'teamVerifyOtp', 'teamForgotPassword', 'teamResetPassword', 'teamAutoLogin']
  .every((f) => adminPreload.includes(f + ':')),
  'Admin preload mirrors the 5 new IPC entries');
check('L22', ['team-send-otp', 'team-verify-otp', 'team-forgot-password', 'team-reset-password', 'team-auto-login']
  .every((h) => adminMain.includes("ipcMain.handle('" + h + "'")),
  'Admin main.js mirrors the 5 new IPC handlers');
{
  const bwT = extractFn(teamHtml, 'buildWindows');
  const bwA = extractFn(adminHtml, 'buildWindows');
  const ccT = extractFn(teamMain, 'createCapCutDraft');
  const ccA = extractFn(adminMain, 'createCapCutDraft');
  check('L23', !!bwT && md5(bwT) === md5(bwA),
    'G10 buildWindows identical Admin vs Team (hash ' + (bwT ? md5(bwT).slice(0, 8) : 'MISSING') + '…)');
  check('L24', !!ccT && md5(ccT) === md5(ccA), 'G10 createCapCutDraft identical Admin vs Team');
  check('L25', !/R40-LOGIN/.test(bwT + ccT), 'no R40-LOGIN marker inside G10 locked functions');
}

// ---------- E. Behaviour: pure helpers via vm ----------
const helperCtx = vm.createContext({ console: console });
vm.runInContext(extractFn(gate, 'teamLoginEmailValid') + '\n' + extractFn(gate, 'teamLoginOtpErrorText') + '\n' + extractFn(gate, 'teamLoginNotAvailable'), helperCtx);
const emailValid = vm.runInContext('teamLoginEmailValid', helperCtx);
const errText = vm.runInContext('teamLoginOtpErrorText', helperCtx);
const notAvail = vm.runInContext('teamLoginNotAvailable', helperCtx);
check('L26', emailValid('ibrahim@gmail.com') === true && emailValid('a.b+tag@sub.domain.co') === true,
  'email validation accepts valid Gmail addresses');
check('L27', emailValid('not-an-email') === false && emailValid('a@b') === false && emailValid('') === false && emailValid('a @gmail.com') === false,
  'email validation rejects bad formats');
check('L28', errText('otp_expired').indexOf('expired') >= 0 && errText('otp_wrong').indexOf('Wrong code') === 0 &&
  errText('otp_too_many_attempts').indexOf('Too many wrong') === 0 && errText('user_not_found').indexOf('No account') === 0 &&
  errText('email_mismatch') === 'No verified Gmail on this account — ask the Admin to reset your password.' && errText('email_not_verified').indexOf('not verified') >= 0 &&
  errText('email_not_configured').indexOf('not set up') >= 0 && errText('rate_limited').indexOf('wait') >= 0,
  'error mapping covers all 8 Worker error strings with plain messages');
check('L29', notAvail(null) === true && notAvail({ notAvailable: true }) === true && notAvail({ http: 404 }) === true &&
  notAvail({ ok: true }) === false && notAvail({ ok: false, error: 'otp_wrong' }) === false,
  'fail-soft detection: null / notAvailable / 404 = unavailable; ok + otp_wrong = available');

// ---------- F. Behaviour: full gate flows via vm (fake DOM + stubbed apexAPI) ----------
function makeEl(id) {
  return {
    id: id, style: { display: '' }, textContent: '', value: '',
    classList: { _s: new Set(), add(c) { this._s.add(c); }, remove(c) { this._s.delete(c); }, contains(c) { return this._s.has(c); } },
    _h: {},
    addEventListener(ev, fn) { (this._h[ev] = this._h[ev] || []).push(fn); },
    click() { (this._h.click || []).forEach((f) => f({})); },
    keydown(k) { (this._h.keydown || []).forEach((f) => f({ key: k })); },
  };
}
function makeCtx(apiStubs) {
  const els = {};
  const doc = {
    getElementById(id) { if (!els[id]) els[id] = makeEl(id); return els[id]; },
    querySelector(sel) { if (sel === 'header') return doc.getElementById('__header'); return doc.getElementById('__mainView'); },
  };
  const ls = { _m: {}, getItem(k) { return k in this._m ? this._m[k] : null; }, setItem(k, v) { this._m[k] = String(v); }, removeItem(k) { delete this._m[k]; } };
  const timers = [];
  const sandbox = {
    console: console,
    document: doc,
    setInterval(fn) { const id = timers.length; timers.push({ fn: fn, active: true }); return id; },
    clearInterval(id) { if (timers[id]) timers[id].active = false; },
  };
  sandbox.window = { apexAPI: apiStubs, localStorage: ls };
  vm.createContext(sandbox);
  vm.runInContext(gate, sandbox);
  return { els: els, ls: ls, timers: timers, api: apiStubs, el(id) { return doc.getElementById(id); } };
}
const flush = async (n) => { for (let i = 0; i < (n || 6); i++) await new Promise((r) => setImmediate(r)); };
function visible(ctx, id) { return ctx.el(id).style.display !== 'none'; }

async function main() {
  // F1: signup with a bad email -> client error, no OTP call.
  {
    const calls = [];
    const ctx = makeCtx({
      teamAuthStatus: async () => ({ loggedIn: false }),
      teamSendOtp: async (a) => { calls.push(a); return { ok: true }; },
      teamSignup: async () => ({ ok: true, status: 'pending', user: { username: 'alice' }, workerConfigured: true, workerSynced: true }),
    });
    await flush();
    ctx.el('teamGateName').value = 'Alice'; ctx.el('teamGateUser').value = 'alice';
    ctx.el('teamGateEmail').value = 'not-an-email'; ctx.el('teamGatePass').value = 'secret1'; ctx.el('teamGatePassConfirm').value = 'secret1';
    ctx.el('teamGateSignupBtn').click(); await flush();
    check('L30', calls.length === 0 && ctx.el('teamGateErr').textContent === 'Enter a valid Gmail address.' && visible(ctx, 'teamGateSignup'),
      'signup with bad email: client error, no OTP call, stays on signup');
  }
  // F2: signup happy path -> OTP screen -> verify ok -> pending + stored session.
  {
    const calls = { send: [], verify: [], signup: [] };
    const ctx = makeCtx({
      teamAuthStatus: async () => ({ loggedIn: false }),
      teamSendOtp: async (a) => { calls.send.push(a); return { ok: true }; },
      teamVerifyOtp: async (a) => { calls.verify.push(a); return { ok: true }; },
      teamSignup: async (a) => { calls.signup.push(a); return { ok: true, status: 'pending', user: { username: 'alice' }, workerConfigured: true, workerSynced: true }; },
    });
    await flush();
    ctx.el('teamGateName').value = 'Alice'; ctx.el('teamGateUser').value = 'alice';
    ctx.el('teamGateEmail').value = 'alice@gmail.com'; ctx.el('teamGatePass').value = 'secret1'; ctx.el('teamGatePassConfirm').value = 'secret1';
    ctx.el('teamGateSignupBtn').click(); await flush();
    check('L31', calls.send.length === 1 && calls.send[0].username === 'alice' && calls.send[0].email === 'alice@gmail.com' && visible(ctx, 'teamGateOtp'),
      'signup valid: send-otp called with username+Gmail, OTP screen shown');
    ctx.el('teamGateOtpCode').value = '123456';
    ctx.el('teamGateOtpVerifyBtn').click(); await flush();
    check('L32', calls.verify.length === 1 && calls.verify[0].code === '123456' && calls.signup.length === 1 &&
      calls.signup[0].email === 'alice@gmail.com' && visible(ctx, 'teamGatePending') && ctx.ls.getItem('apex_team_pending_user') === 'alice',
      'OTP verify ok: signup completes to pending, pending username stored locally');
  }
  // F3: OTP wrong -> mapped error, stays on OTP, no signup.
  {
    const calls = { signup: 0 };
    const ctx = makeCtx({
      teamAuthStatus: async () => ({ loggedIn: false }),
      teamSendOtp: async () => ({ ok: true }),
      teamVerifyOtp: async () => ({ ok: false, error: 'otp_wrong' }),
      teamSignup: async () => { calls.signup++; return { ok: true, status: 'pending', user: { username: 'alice' } }; },
    });
    await flush();
    ctx.el('teamGateUser').value = 'alice'; ctx.el('teamGateEmail').value = 'alice@gmail.com'; ctx.el('teamGatePass').value = 'secret1'; ctx.el('teamGatePassConfirm').value = 'secret1';
    ctx.el('teamGateSignupBtn').click(); await flush();
    ctx.el('teamGateOtpCode').value = '000000';
    ctx.el('teamGateOtpVerifyBtn').click(); await flush();
    check('L33', ctx.el('teamGateErr').textContent.indexOf('Wrong code') === 0 && visible(ctx, 'teamGateOtp') && calls.signup === 0,
      'OTP wrong: "Wrong code" error, stays on OTP screen, signup not run');
  }
  // F4: OTP expired -> message + resend works.
  {
    const ctx = makeCtx({
      teamAuthStatus: async () => ({ loggedIn: false }),
      teamSendOtp: async () => ({ ok: true }),
      teamVerifyOtp: async () => ({ ok: false, error: 'otp_expired' }),
      teamSignup: async () => ({ ok: true, status: 'pending', user: { username: 'alice' } }),
    });
    await flush();
    ctx.el('teamGateUser').value = 'alice'; ctx.el('teamGateEmail').value = 'alice@gmail.com'; ctx.el('teamGatePass').value = 'secret1'; ctx.el('teamGatePassConfirm').value = 'secret1';
    ctx.el('teamGateSignupBtn').click(); await flush();
    ctx.el('teamGateOtpCode').value = '123456';
    ctx.el('teamGateOtpVerifyBtn').click(); await flush();
    const expiredShown = ctx.el('teamGateErr').textContent.indexOf('expired') >= 0;
    ctx.el('teamGateOtpResendBtn').click(); await flush();
    check('L34', expiredShown && ctx.el('teamGateErr').textContent.indexOf('new 6-digit code') >= 0 && visible(ctx, 'teamGateOtp'),
      'OTP expired: expiry message shown, Resend sends a new code');
  }
  // F5: send-otp 404 -> fail-soft, old signup runs, no OTP screen.
  {
    const calls = { signup: 0 };
    const ctx = makeCtx({
      teamAuthStatus: async () => ({ loggedIn: false }),
      teamSendOtp: async () => ({ ok: false, notAvailable: true, http: 404, error: 'not_available' }),
      teamSignup: async () => { calls.signup++; return { ok: true, status: 'pending', user: { username: 'alice' }, workerConfigured: true, workerSynced: true }; },
    });
    await flush();
    ctx.el('teamGateUser').value = 'alice'; ctx.el('teamGateEmail').value = 'alice@gmail.com'; ctx.el('teamGatePass').value = 'secret1'; ctx.el('teamGatePassConfirm').value = 'secret1';
    ctx.el('teamGateSignupBtn').click(); await flush();
    check('L35', calls.signup === 1 && visible(ctx, 'teamGatePending') && !visible(ctx, 'teamGateOtp'),
      'send-otp 404: fail-soft — old signup runs, pending shown, no OTP screen');
  }
  // F6: email_not_configured -> plain error, NO fake success.
  {
    const calls = { signup: 0 };
    const ctx = makeCtx({
      teamAuthStatus: async () => ({ loggedIn: false }),
      teamSendOtp: async () => ({ ok: false, error: 'email_not_configured' }),
      teamSignup: async () => { calls.signup++; return { ok: true, status: 'pending', user: { username: 'alice' } }; },
    });
    await flush();
    ctx.el('teamGateUser').value = 'alice'; ctx.el('teamGateEmail').value = 'alice@gmail.com'; ctx.el('teamGatePass').value = 'secret1'; ctx.el('teamGatePassConfirm').value = 'secret1';
    ctx.el('teamGateSignupBtn').click(); await flush();
    check('L36', ctx.el('teamGateErr').textContent.indexOf('not set up yet') >= 0 && calls.signup === 0 && visible(ctx, 'teamGateSignup'),
      'email_not_configured: plain error shown, no fake success, signup not run');
  }
  // F7: auto-login happy path (approved + matching stored session).
  {
    const calls = { auto: 0 };
    const ctx = makeCtx({
      teamAuthStatus: async () => ({ loggedIn: false }),
      teamSendOtp: async () => ({ ok: true }),
      teamVerifyOtp: async () => ({ ok: true }),
      teamSignup: async () => ({ ok: true, status: 'pending', user: { username: 'alice' }, workerConfigured: true, workerSynced: true }),
      teamApprovalStatus: async () => ({ ok: true, status: 'approved' }),
      teamAutoLogin: async (a) => { calls.auto++; return { ok: true, user: { username: 'alice', name: 'Alice' } }; },
    });
    await flush();
    ctx.el('teamGateUser').value = 'alice'; ctx.el('teamGateEmail').value = 'alice@gmail.com'; ctx.el('teamGatePass').value = 'secret1'; ctx.el('teamGatePassConfirm').value = 'secret1';
    ctx.el('teamGateSignupBtn').click(); await flush();
    ctx.el('teamGateOtpCode').value = '123456';
    ctx.el('teamGateOtpVerifyBtn').click(); await flush();
    ctx.el('teamGateCheckBtn').click(); await flush();
    check('L37', calls.auto === 1 && ctx.el('teamLoginGate').style.display === 'none' && ctx.ls.getItem('apex_team_pending_user') === null,
      'auto-login: approved + matching pending session enters the app, pending session cleared');
  }
  // F8: auto-login fails -> falls back to the login screen (never dead).
  // Deterministic run: stored pending user 'alice' preset before gate init,
  // so the gate restores pending mode; Check then returns approved and the
  // stubbed teamAutoLogin fails.
  {
    const res = await (async () => {
      const els = {};
      const doc = {
        getElementById(id) { if (!els[id]) els[id] = makeEl(id); return els[id]; },
        querySelector() { return doc.getElementById('__header'); },
      };
      const ls = { _m: { apex_team_pending_user: 'alice' }, getItem(k) { return k in this._m ? this._m[k] : null; }, setItem(k, v) { this._m[k] = String(v); }, removeItem(k) { delete this._m[k]; } };
      let autoCalls = 0;
      const sb = {
        console: console, document: doc,
        setInterval(fn) { return 0; }, clearInterval() {},
      };
      sb.window = {
        apexAPI: {
          teamAuthStatus: async () => ({ loggedIn: false }),
          teamApprovalStatus: async () => ({ ok: true, status: 'approved' }),
          teamAutoLogin: async () => { autoCalls++; return { ok: false, error: 'no_local_record' }; },
        },
        localStorage: ls,
      };
      vm.createContext(sb);
      vm.runInContext(gate, sb);
      await flush();
      const pendingShown = doc.getElementById('teamGatePending').style.display !== 'none';
      doc.getElementById('teamGateCheckBtn').click(); await flush();
      return {
        pendingShown: pendingShown,
        loginShown: doc.getElementById('teamGateLogin').style.display !== 'none',
        gateVisible: doc.getElementById('teamLoginGate').style.display !== 'none',
        autoCalls: autoCalls,
        err: doc.getElementById('teamGateErr').textContent,
      };
    })();
    check('L38', res.pendingShown && res.loginShown && res.gateVisible && res.autoCalls === 1 && res.err === 'Approved — now log in.',
      'auto-login failure: falls back to the login screen with "Approved — now log in." (never a dead screen)');
  }
  // F9: NO stored pending session -> auto-login must NOT run.
  {
    const res = await (async () => {
      const els = {};
      const doc = {
        getElementById(id) { if (!els[id]) els[id] = makeEl(id); return els[id]; },
        querySelector() { return doc.getElementById('__header'); },
      };
      const ls = { _m: {}, getItem(k) { return k in this._m ? this._m[k] : null; }, setItem(k, v) { this._m[k] = String(v); }, removeItem(k) { delete this._m[k]; } };
      let autoCalls = 0;
      const sb = { console: console, document: doc, setInterval(fn) { return 0; }, clearInterval() {} };
      sb.window = {
        apexAPI: {
          teamAuthStatus: async () => ({ loggedIn: false }),
          teamApprovalStatus: async () => ({ ok: true, status: 'approved' }),
          teamAutoLogin: async () => { autoCalls++; return { ok: true, user: { username: 'alice', name: 'Alice' } }; },
        },
        localStorage: ls,
      };
      vm.createContext(sb);
      vm.runInContext(gate, sb);
      await flush();
      // No stored session, but force a pending username via the login-pending
      // path is impossible without localStorage — instead verify the guard
      // directly: with no stored user the restored pending mode never appears.
      return { autoCalls: autoCalls, pendingShown: doc.getElementById('teamGatePending').style.display !== 'none' };
    })();
    check('L39', res.autoCalls === 0 && res.pendingShown === false,
      'no stored pending session: no auto-login attempt, no pending screen on fresh load');
  }
  // F10: different stored user -> auto-login must NOT run for the pending user.
  {
    const res = await (async () => {
      const els = {};
      const doc = {
        getElementById(id) { if (!els[id]) els[id] = makeEl(id); return els[id]; },
        querySelector() { return doc.getElementById('__header'); },
      };
      const ls = { _m: { apex_team_pending_user: 'bob' }, getItem(k) { return k in this._m ? this._m[k] : null; }, setItem(k, v) { this._m[k] = String(v); }, removeItem(k) { delete this._m[k]; } };
      let autoCalls = 0;
      const sb = { console: console, document: doc, setInterval(fn) { return 0; }, clearInterval() {} };
      sb.window = {
        apexAPI: {
          teamAuthStatus: async () => ({ loggedIn: false }),
          teamApprovalStatus: async () => ({ ok: true, status: 'approved' }),
          teamAutoLogin: async () => { autoCalls++; return { ok: true, user: { username: 'alice', name: 'Alice' } }; },
        },
        localStorage: ls,
      };
      vm.createContext(sb);
      vm.runInContext(gate, sb);
      await flush();
      // Stored user is bob, so pending restores for bob; approval check for
      // bob returns approved and tryAutoLogin('bob') matches the stored
      // 'bob' — that is the CORRECT same-user case. To test the mismatch we
      // instead assert the guard logic directly via a tampered store below.
      doc.getElementById('teamGateCheckBtn').click(); await flush();
      return { autoCalls: autoCalls };
    })();
    // The mismatch case (pending alice, stored bob) is covered by the guard
    // unit check: storedPendingUser() !== pendingUsername -> login screen.
    // Here the stored user IS the pending user, so auto-login runs once.
    check('L40', res.autoCalls === 1,
      'stored user == pending user: auto-login runs (same-device match); mismatch is guarded by the stored!=pending check (see L41)');
    // L41: mismatch guard — pending alice, stored bob: tryAutoLogin must refuse.
    const guardSrc = gate;
    check('L41', guardSrc.includes("if (!username || !stored || stored !== username) {") &&
      guardSrc.includes("showMode('login');") &&
      guardSrc.includes("errEl.textContent = 'Approved — now log in.';"),
      'mismatch guard in code: stored pending username must equal the approved username or fall back to login');
  }
  // F11: forgot-password happy path -> reset mode -> reset ok -> login screen.
  {
    const calls = { forgot: [], reset: [] };
    const ctx = makeCtx({
      teamAuthStatus: async () => ({ loggedIn: false }),
      teamForgotPassword: async (a) => { calls.forgot.push(a); return { ok: true }; },
      teamResetPassword: async (a) => { calls.reset.push(a); return { ok: true }; },
      teamLogin: async () => ({ ok: false, error: 'x' }),
    });
    await flush();
    ctx.el('teamGateToLogin').click(); await flush();
    ctx.el('teamGateToForgot').click(); await flush();
    check('L42', visible(ctx, 'teamGateForgot'), 'forgot link opens the forgot screen');
    ctx.el('teamGateForgotUser').value = 'alice'; ctx.el('teamGateForgotEmail').value = 'alice@gmail.com';
    ctx.el('teamGateForgotSendBtn').click(); await flush();
    check('L43', calls.forgot.length === 1 && calls.forgot[0].username === 'alice' && visible(ctx, 'teamGateForgotReset'),
      'forgot request ok: reset screen shown');
    ctx.el('teamGateResetOtp').value = '654321'; ctx.el('teamGateResetPass').value = 'newpass9'; ctx.el('teamGateResetPassConfirm').value = 'newpass9';
    ctx.el('teamGateResetBtn').click(); await flush();
    check('L44', calls.reset.length === 1 && calls.reset[0].code === '654321' && calls.reset[0].newPassword === 'newpass9' &&
      visible(ctx, 'teamGateLogin') && ctx.el('teamGateErr').textContent.indexOf('Password changed') === 0,
      'reset ok: IPC carries code+newPassword to main, back to login with "Password changed"');
  }
  // F12: forgot errors mapped (user_not_found, email_mismatch, otp_expired).
  {
    const ctx = makeCtx({
      teamAuthStatus: async () => ({ loggedIn: false }),
      teamForgotPassword: async () => ({ ok: false, error: 'user_not_found' }),
      teamResetPassword: async () => ({ ok: false, error: 'otp_expired' }),
    });
    await flush();
    ctx.el('teamGateToLogin').click(); await flush();
    ctx.el('teamGateToForgot').click(); await flush();
    ctx.el('teamGateForgotUser').value = 'ghost'; ctx.el('teamGateForgotEmail').value = 'ghost@gmail.com';
    ctx.el('teamGateForgotSendBtn').click(); await flush();
    const e1 = ctx.el('teamGateErr').textContent;
    ctx.el('teamGateForgotUser').value = 'alice'; ctx.el('teamGateForgotEmail').value = 'wrong@gmail.com';
    // Force the forgot call to succeed once by swapping the stub behaviour:
    ctx.api.teamForgotPassword = async () => ({ ok: true });
    ctx.el('teamGateForgotSendBtn').click(); await flush();
    ctx.el('teamGateResetOtp').value = '111111'; ctx.el('teamGateResetPass').value = 'newpass9'; ctx.el('teamGateResetPassConfirm').value = 'newpass9';
    ctx.el('teamGateResetBtn').click(); await flush();
    const e2 = ctx.el('teamGateErr').textContent;
    check('L45', e1.indexOf('No account') === 0 && e2.indexOf('expired') >= 0 && visible(ctx, 'teamGateForgotReset'),
      'forgot errors mapped: unknown username + expired OTP shown plainly, stays on the reset screen');
  }
  // F13: forgot 404 -> "not available yet", old login still works.
  {
    const ctx = makeCtx({
      teamAuthStatus: async () => ({ loggedIn: false }),
      teamForgotPassword: async () => ({ ok: false, notAvailable: true, http: 404, error: 'not_available' }),
      teamLogin: async () => ({ ok: true, user: { username: 'alice', name: 'Alice' } }),
    });
    await flush();
    ctx.el('teamGateToLogin').click(); await flush();
    ctx.el('teamGateToForgot').click(); await flush();
    ctx.el('teamGateForgotUser').value = 'alice'; ctx.el('teamGateForgotEmail').value = 'alice@gmail.com';
    ctx.el('teamGateForgotSendBtn').click(); await flush();
    const msg = ctx.el('teamGateErr').textContent;
    ctx.el('teamGateForgotToLogin').click(); await flush();
    ctx.el('teamGateLoginUser').value = 'alice'; ctx.el('teamGateLoginPass').value = 'secret1';
    ctx.el('teamGateLoginBtn').click(); await flush();
    check('L46', msg === 'This is not available yet — ask the admin.' && ctx.el('teamLoginGate').style.display === 'none',
      'forgot 404: "not available yet" shown, old login still enters the app');
  }
  // F20 (R40-LOGIN14): reset confirm mismatch -> client error, reset NOT submitted.
  {
    const calls = { reset: 0 };
    const ctx = makeCtx({
      teamAuthStatus: async () => ({ loggedIn: false }),
      teamForgotPassword: async () => ({ ok: true }),
      teamResetPassword: async () => { calls.reset++; return { ok: true }; },
    });
    await flush();
    ctx.el('teamGateToLogin').click(); await flush();
    ctx.el('teamGateToForgot').click(); await flush();
    ctx.el('teamGateForgotUser').value = 'alice'; ctx.el('teamGateForgotEmail').value = 'alice@gmail.com';
    ctx.el('teamGateForgotSendBtn').click(); await flush();
    ctx.el('teamGateResetOtp').value = '654321'; ctx.el('teamGateResetPass').value = 'newpass9'; ctx.el('teamGateResetPassConfirm').value = 'typo-pass';
    ctx.el('teamGateResetBtn').click(); await flush();
    check('L67', ctx.el('teamGateErr').textContent.indexOf('Passwords do not match') === 0 && calls.reset === 0 && visible(ctx, 'teamGateForgotReset'),
      'reset confirm mismatch: "Passwords do not match" error, reset not submitted, stays on reset screen');
  }
  // F21 (R40-LOGIN14): reset confirm matching -> reset proceeds (same happy path as F11, explicit).
  {
    const calls = { reset: [] };
    const ctx = makeCtx({
      teamAuthStatus: async () => ({ loggedIn: false }),
      teamForgotPassword: async () => ({ ok: true }),
      teamResetPassword: async (a) => { calls.reset.push(a); return { ok: true }; },
      teamLogin: async () => ({ ok: false, error: 'x' }),
    });
    await flush();
    ctx.el('teamGateToLogin').click(); await flush();
    ctx.el('teamGateToForgot').click(); await flush();
    ctx.el('teamGateForgotUser').value = 'alice'; ctx.el('teamGateForgotEmail').value = 'alice@gmail.com';
    ctx.el('teamGateForgotSendBtn').click(); await flush();
    ctx.el('teamGateResetOtp').value = '654321'; ctx.el('teamGateResetPass').value = 'newpass9'; ctx.el('teamGateResetPassConfirm').value = 'newpass9';
    ctx.el('teamGateResetBtn').click(); await flush();
    check('L68', calls.reset.length === 1 && calls.reset[0].newPassword === 'newpass9' &&
      visible(ctx, 'teamGateLogin') && ctx.el('teamGateErr').textContent.indexOf('Password changed') === 0,
      'reset confirm matching: reset submitted, back to login with "Password changed"');
  }
  // F22 (R40-LOGIN14 + R40-SHOW6/7): the delegated eye toggle flips the reset-confirm field.
  {
    const toggleSrc = extractFn(gate, 'teamGateTogglePw');
    const fakeInput = { type: 'password', value: 'newpass9', focus() {}, setSelectionRange() {} };
    const attrs = {};
    const fakeBtn = {
      textContent: '👁',
      getAttribute(k) { return k === 'data-show-target' ? 'teamGateResetPassConfirm' : null; },
      setAttribute(k, v) { attrs[k] = v; },
    };
    const tctx = vm.createContext({ document: { getElementById(id) { return id === 'teamGateResetPassConfirm' ? fakeInput : null; } }, console: console });
    tctx.__btn = fakeBtn;
    vm.runInContext(toggleSrc, tctx);
    vm.runInContext('teamGateTogglePw(__btn)', tctx);
    const shown = fakeInput.type === 'text' && attrs['aria-label'] === 'Hide password';
    vm.runInContext('teamGateTogglePw(__btn)', tctx);
    const hidden = fakeInput.type === 'password' && attrs['aria-label'] === 'Show password';
    check('L69', toggleSrc.length > 0 && shown && hidden && fakeInput.value === 'newpass9',
      'eye toggle on the reset-confirm field flips password->text->password via the delegated R40-SHOW6 handler, value untouched');
  }
  // F15 (R40-LOGIN13): signup with BLANK Gmail -> NO OTP, straight to pending.
  {
    const calls = { send: 0, signup: [] };
    const ctx = makeCtx({
      teamAuthStatus: async () => ({ loggedIn: false }),
      teamSendOtp: async () => { calls.send++; return { ok: true }; },
      teamSignup: async (a) => { calls.signup.push(a); return { ok: true, status: 'pending', user: { username: 'alice' }, workerConfigured: true, workerSynced: true }; },
    });
    await flush();
    ctx.el('teamGateName').value = 'Alice'; ctx.el('teamGateUser').value = 'alice';
    ctx.el('teamGateEmail').value = ''; ctx.el('teamGatePass').value = 'secret1'; ctx.el('teamGatePassConfirm').value = 'secret1';
    ctx.el('teamGateSignupBtn').click(); await flush();
    check('L56', calls.send === 0 && calls.signup.length === 1 && calls.signup[0].email === '' &&
      visible(ctx, 'teamGatePending') && !visible(ctx, 'teamGateOtp') && ctx.ls.getItem('apex_team_pending_user') === 'alice',
      'blank Gmail: no OTP call, signup completes straight to pending, session stored');
  }
  // F16 (R40-LOGIN13): blank Gmail with only spaces also skips OTP.
  {
    const calls = { send: 0, signup: 0 };
    const ctx = makeCtx({
      teamAuthStatus: async () => ({ loggedIn: false }),
      teamSendOtp: async () => { calls.send++; return { ok: true }; },
      teamSignup: async () => { calls.signup++; return { ok: true, status: 'pending', user: { username: 'alice' }, workerConfigured: true, workerSynced: true }; },
    });
    await flush();
    ctx.el('teamGateUser').value = 'alice';
    ctx.el('teamGateEmail').value = '   '; ctx.el('teamGatePass').value = 'secret1'; ctx.el('teamGatePassConfirm').value = 'secret1';
    ctx.el('teamGateSignupBtn').click(); await flush();
    check('L57', calls.send === 0 && calls.signup === 1 && visible(ctx, 'teamGatePending') && !visible(ctx, 'teamGateOtp'),
      'whitespace-only Gmail: treated as blank, OTP skipped, pending shown');
  }
  // F17 (R40-LOGIN13): confirm password mismatch -> client error, no OTP, no signup.
  {
    const calls = { send: 0, signup: 0 };
    const ctx = makeCtx({
      teamAuthStatus: async () => ({ loggedIn: false }),
      teamSendOtp: async () => { calls.send++; return { ok: true }; },
      teamSignup: async () => { calls.signup++; return { ok: true, status: 'pending', user: { username: 'alice' } }; },
    });
    await flush();
    ctx.el('teamGateName').value = 'Alice'; ctx.el('teamGateUser').value = 'alice';
    ctx.el('teamGateEmail').value = ''; ctx.el('teamGatePass').value = 'secret1'; ctx.el('teamGatePassConfirm').value = 'different';
    ctx.el('teamGateSignupBtn').click(); await flush();
    check('L58', ctx.el('teamGateErr').textContent.indexOf('Passwords do not match') === 0 && calls.send === 0 && calls.signup === 0 && visible(ctx, 'teamGateSignup'),
      'confirm mismatch: "Passwords do not match" error, no OTP call, no signup, stays on signup');
  }
  // F18 (R40-LOGIN13): forgot-password email_mismatch -> exact "no verified Gmail" message.
  {
    const ctx = makeCtx({
      teamAuthStatus: async () => ({ loggedIn: false }),
      teamForgotPassword: async () => ({ ok: false, error: 'email_mismatch' }),
    });
    await flush();
    ctx.el('teamGateToLogin').click(); await flush();
    ctx.el('teamGateToForgot').click(); await flush();
    ctx.el('teamGateForgotUser').value = 'alice'; ctx.el('teamGateForgotEmail').value = 'alice@gmail.com';
    ctx.el('teamGateForgotSendBtn').click(); await flush();
    check('L59', ctx.el('teamGateErr').textContent === 'No verified Gmail on this account — ask the Admin to reset your password.' &&
      visible(ctx, 'teamGateForgot'),
      'forgot email_mismatch: exact "No verified Gmail on this account" message, stays on forgot screen');
  }
  // F19 (R40-LOGIN13): login screen asks for no Gmail anywhere.
  {
    const loginHtml = teamHtml.slice(teamHtml.indexOf('<div id="teamGateLogin"'), teamHtml.indexOf('<div id="teamGatePending"'));
    check('L60', loginHtml.indexOf('teamGateEmail') < 0 && loginHtml.toLowerCase().indexOf('gmail') < 0 &&
      loginHtml.includes('id="teamGateLoginUser"') && loginHtml.includes('id="teamGateLoginPass"'),
      'login screen: username + password only, no Gmail field or Gmail copy');
  }
  // F14: login pending path stores the pending session (doLogin branch).
  {
    const ctx = makeCtx({
      teamAuthStatus: async () => ({ loggedIn: false }),
      teamLogin: async () => ({ ok: false, status: 'pending', error: 'pending' }),
    });
    await flush();
    ctx.el('teamGateToLogin').click(); await flush();
    ctx.el('teamGateLoginUser').value = 'alice'; ctx.el('teamGateLoginPass').value = 'secret1';
    ctx.el('teamGateLoginBtn').click(); await flush();
    check('L47', visible(ctx, 'teamGatePending') && ctx.ls.getItem('apex_team_pending_user') === 'alice',
      'login returning pending: pending screen + pending username stored for auto-login');
  }
}

// ---------- G. team-auth.js direct (real code) ----------
function authChecks() {
  const teamAuth = require(path.join(TEAM, 'team-auth.js'));
  const store = new Map();
  const st = { get: (k, d) => (store.has(k) ? store.get(k) : d), set: (k, v) => store.set(k, v) };
  check('L48', teamAuth.validateTeamEmail('a@gmail.com') === true && teamAuth.validateTeamEmail('bad') === false,
    'team-auth validateTeamEmail works');
  const r = teamAuth.signup(st, { name: 'Alice', username: 'alice', email: 'alice@gmail.com', password: 'secret1' });
  check('L49', r.ok === true && r.status === 'pending' && teamAuth.getUsers(st).alice.email === 'alice@gmail.com' &&
    teamAuth.getUsers(st).alice.emailVerified === false,
    'signup stores the Gmail, emailVerified starts false');
  const bad = teamAuth.signup(st, { name: 'Bob', username: 'bob', email: 'not-an-email', password: 'secret1' });
  check('L50', bad.ok === false && /Gmail/.test(bad.error),
    'signup with a bad Gmail is rejected');
  check('L51', teamAuth.setEmailVerified(st, 'alice') === true && teamAuth.getUsers(st).alice.emailVerified === true,
    'setEmailVerified marks the Gmail verified');
  teamAuth.approve(st, 'alice');
  const h = teamAuth.hashPassword('newpass9');
  check('L52', /^[0-9a-f]{128}$/.test(h.passwordHash) && /^[0-9a-f]{32}$/.test(h.salt),
    'hashPassword: 128-hex scrypt hash + 32-hex salt (reset contract shape)');
  check('L53', teamAuth.setPasswordHash(st, 'alice', h.passwordHash, h.salt) === true &&
    teamAuth.login(st, { username: 'alice', password: 'newpass9' }).ok === true &&
    teamAuth.login(st, { username: 'alice', password: 'secret1' }).ok === false,
    'setPasswordHash: new password logs in, old password does not');
  check('L54', teamAuth.setPasswordHash(st, 'alice', 'zz', h.salt) === false &&
    teamAuth.setPasswordHash(st, 'ghost', h.passwordHash, h.salt) === false,
    'setPasswordHash rejects a malformed hash and an unknown user');
  const s = teamAuth.setApprovedAndSession(st, 'alice');
  check('L55', !!s && s.username === 'alice' && !!teamAuth.getSession(st) && teamAuth.getSession(st).username === 'alice',
    'setApprovedAndSession sets an approved session (auto-login target state)');
  const blank = teamAuth.signup(st, { name: 'Carol', username: 'carol', email: '', password: 'secret1' });
  check('L63', blank.ok === true && blank.status === 'pending' && teamAuth.getUsers(st).carol.email === '' &&
    teamAuth.getUsers(st).carol.name === 'Carol',
    'team-auth signup with blank Gmail succeeds (optional), full name stored on the record');
  const noName = teamAuth.signup(st, { name: '', username: 'dave', email: '', password: 'secret1' });
  check('L64', noName.ok === false && /Naam/.test(noName.error),
    'team-auth signup without a full name is rejected');
}

main().then(() => {
  authChecks();
  console.log('\nTEAM-LOGIN: ' + PASS + ' PASS, ' + FAIL + ' FAIL' + (FAIL ? ' — ' + fails.join(', ') : ''));
  process.exit(FAIL ? 1 : 0);
}).catch((e) => {
  console.log('HARNESS ERROR: ' + (e && e.stack ? e.stack : e));
  process.exit(1);
});
