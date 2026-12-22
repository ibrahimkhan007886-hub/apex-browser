#!/usr/bin/env node
/* TEAM SHOW/HIDE PASSWORD — Round 40 (v1.0.11, 2026-11-28) focused test.
   SCOPE: show/hide (eye) toggle on the Team gate password fields ONLY:
     signup  teamGatePass, teamGatePassConfirm
     login   teamGateLoginPass
     forgot-reset teamGateResetPass
   Out of scope by design (asserted here): the 6-digit OTP code fields
   (teamGateOtpCode, teamGateResetOtp — codes, not passwords), the Profile
   section fields (another worker owns Profile, incl. its change-password
   fields), and the Settings API-key rows (groqKeyInput etc.).
   NOTE: the forgot-reset screen has NO confirm-password field in the
   shipped gate (T22 built it with a single new-password field); the toggle
   covers that one field. Adding a confirm field would change validation
   behaviour, which this display-only task must not do.
   Checks: (a) static — one eye button per gate password field, type=button,
   default hidden, CSS present, gate HTML/JS byte-identical Admin vs Team
   (G2 mirror), no toggle anywhere else, validation/submit code untouched;
   (b) behaviour in vm with a stubbed DOM — click toggles password<->text
   and back, value preserved, per-field independence, focus returns to the
   field with caret at end, preventDefault (no submit), non-toggle clicks
   do nothing, and a field+button added AFTER wiring still toggles
   (delegation — covers the reset panel, which only appears after OTP).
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

const adminHtml = fs.readFileSync(path.join(ADMIN, 'index.html'), 'utf8');
const teamHtml = fs.readFileSync(path.join(TEAM, 'index.html'), 'utf8');
const adminMain = fs.readFileSync(path.join(ADMIN, 'main.js'), 'utf8');
const teamMain = fs.readFileSync(path.join(TEAM, 'main.js'), 'utf8');

const FIELDS = [
  { id: 'teamGatePass', marker: 'R40-SHOW2', screen: 'signup password' },
  { id: 'teamGatePassConfirm', marker: 'R40-SHOW3', screen: 'signup confirm password' },
  { id: 'teamGateLoginPass', marker: 'R40-SHOW4', screen: 'login password' },
  { id: 'teamGateResetPass', marker: 'R40-SHOW5', screen: 'forgot-reset new password' },
  { id: 'teamGateResetPassConfirm', marker: 'R40-SHOW7', screen: 'forgot-reset confirm password' },
];

// ---- (a) static: markers + one toggle button per gate password field ----
['R40-SHOW1', 'R40-SHOW2', 'R40-SHOW3', 'R40-SHOW4', 'R40-SHOW5', 'R40-SHOW6'].forEach(function (m, i) {
  check('S' + (i + 1) + 'a', countIn(teamHtml, m) === 1, m + ' exactly once in Team index.html');
  check('S' + (i + 1) + 'b', countIn(adminHtml, m) === 1, m + ' exactly once in Admin index.html');
});
check('S7a', countIn(teamHtml, 'R40-SHOW7') === 2, 'R40-SHOW7 twice in Team index.html (wrap comment + docs reference at the delegated wiring)');
check('S7b', countIn(adminHtml, 'R40-SHOW7') === 2, 'R40-SHOW7 twice in Admin index.html (wrap comment + docs reference at the delegated wiring)');
FIELDS.forEach(function (f, i) {
  const n = 'S' + (7 + i);
  [ ['Team', teamHtml], ['Admin', adminHtml] ].forEach(function (pair) {
    const re = new RegExp('<span class="tlg-pw-wrap">[\\s\\S]*?<input type="password" id="' + f.id + '"[^>]*><button type="button" class="tlg-pw-toggle" data-show-target="' + f.id + '" aria-label="Show password" title="Show password">👁</button></span>');
    check(n + pair[0][0], re.test(pair[1]), pair[0] + ' ' + f.screen + ' (' + f.id + ') wrapped with its own eye button, type=button, default 👁/Show password');
  });
  check(n + 'c', teamHtml.includes('<!-- ' + f.marker + ' — show/hide password toggle'),
    f.marker + ' comment on the ' + f.screen + ' wrap');
});
check('S11', countIn(teamHtml, 'tlg-pw-toggle') === 9 && countIn(teamHtml, 'class="tlg-pw-toggle"') === 5,
  'Team: exactly 5 toggle buttons (9 mentions: 5 HTML + 4 in CSS/JS) — 5th is R40-SHOW7 reset-confirm');
check('S12', countIn(adminHtml, 'class="tlg-pw-toggle"') === 5,
  'Admin: exactly 5 toggle buttons (G2 mirror)');
check('S13', teamHtml.includes('#teamLoginGate .tlg-pw-wrap{position:relative;display:block;margin-bottom:10px}') &&
  teamHtml.includes('#teamLoginGate .tlg-pw-toggle{position:absolute;right:6px;top:50%') &&
  teamHtml.includes('.tlg-pw-wrap .tlg-input{margin-bottom:0;padding-right:42px}'),
  'R40-SHOW1 CSS: wrapper relative, toggle absolute inside the end of the field, input padded so text never runs under the eye');
check('S14', teamHtml.includes('function teamGateTogglePw(btn){') &&
  teamHtml.includes("gate.addEventListener('click', function(e){") &&
  teamHtml.includes("e.target.closest('.tlg-pw-toggle')") &&
  teamHtml.includes('input.type = show ? \'text\' : \'password\''),
  'R40-SHOW6 JS: toggle fn + ONE delegated gate click listener (no per-button wiring)');
check('S15', !teamHtml.includes('data-show-target="teamGateOtpCode"') &&
  !teamHtml.includes('data-show-target="teamGateResetOtp"'),
  'OTP code fields have NO toggle (6-digit codes, not passwords)');
check('S16', !teamHtml.includes('data-show-target="teamProfileOtpCode"') &&
  !teamHtml.includes('data-show-target="groqKeyInput"') &&
  !teamHtml.includes('data-show-target="geminiKeyInput"') &&
  countIn(teamHtml, 'data-show-target=') === 5,
  'Profile + Settings key fields have NO toggle — only the 5 gate fields (other workers\' regions untouched)');
check('S17', teamHtml.includes('type="password" id="teamGatePass"') &&
  teamHtml.includes('type="password" id="teamGatePassConfirm"') &&
  teamHtml.includes('type="password" id="teamGateLoginPass"') &&
  teamHtml.includes('type="password" id="teamGateResetPass"') &&
  teamHtml.includes('type="password" id="teamGateResetPassConfirm"'),
  'default state is hidden (all 5 fields still type=password in the HTML)');
// ---- G2 mirror: gate HTML + gate JS byte-identical Admin vs Team ----
function gateBlock(s) {
  const a = s.indexOf('<div id="teamLoginGate"');
  const b = s.indexOf('<header>', a);
  return s.slice(a, b);
}
function gateJs(s) {
  const a = s.indexOf('/* TEAM LOGIN GATE');
  const b = s.indexOf('})();', a) + len0('})();');
  return s.slice(a, b);
  function len0(x) { return x.length; }
}
check('S18', md5(gateBlock(teamHtml)) === md5(gateBlock(adminHtml)),
  'gate HTML block byte-identical Admin vs Team (G2) — md5 ' + md5(gateBlock(teamHtml)));
check('S19', md5(gateJs(teamHtml)) === md5(gateJs(adminHtml)),
  'gate JS block byte-identical Admin vs Team (G2) — md5 ' + md5(gateJs(teamHtml)));
// ---- validation / submit behaviour untouched ----
check('S20', countIn(teamHtml, 'R40-LOGIN') === countIn(adminHtml, 'R40-LOGIN') &&
  countIn(teamHtml, 'R40-LOGIN') >= 20,
  'R40-LOGIN markers intact in both builds (' + countIn(teamHtml, 'R40-LOGIN') + ' each) — login/signup/forgot code not rewritten');
check('S21', teamHtml.includes("document.getElementById('teamGateResetPass').value") &&
  teamHtml.includes("document.getElementById('teamGateLoginPass').value") &&
  teamHtml.includes("document.getElementById('teamGatePass').value"),
  'submit handlers still read the same field values (display-only change)');
check('S22', !teamMain.includes('R40-SHOW') && !adminMain.includes('R40-SHOW') &&
  !teamMain.includes('tlg-pw-toggle') && !adminMain.includes('tlg-pw-toggle'),
  'main.js untouched by this change in both builds (index.html-only)');
// ---- G10 spot check: locked function still authorized (full check: g10-verify.py) ----
function braceEnd(src, i) {
  // Same comment/regex-aware scanner as team-poll/test.js (a bare brace
  // counter breaks on apostrophes in comments and braces inside regexes).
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
{
  const g = extractFn(teamMain, 'createCapCutDraft');
  check('S23', !!g && md5(g) === 'e8774a8850d57973920cd23e5d0ab64b',
    'G10 spot: createCapCutDraft still authorized hash e8774a88…', g ? md5(g) : 'NOT FOUND');
}

// ---- (b) behaviour in vm with a stubbed DOM ----
function extractShow6(src) {
  const a = src.indexOf('  function teamGateTogglePw(btn){');
  const l = src.indexOf("gate.addEventListener('click'", a);
  const e = src.indexOf('\n  });', l);
  return src.slice(a, e + len0('\n  });'));
  function len0(x) { return x.length; }
}
const show6 = extractShow6(teamHtml);
check('B1', show6.includes('function teamGateTogglePw') && show6.includes("gate.addEventListener('click'"),
  'R40-SHOW6 snippet extracts cleanly from Team index.html');

function makeInput(id, value) {
  const el = {
    id: id, tagName: 'INPUT', type: 'password', value: value || '',
    selStart: null, selEnd: null,
    focus: function () { fakeDoc.activeElement = el; },
    setSelectionRange: function (a, b) { el.selStart = a; el.selEnd = b; },
    getAttribute: function () { return null; },
    setAttribute: function () {},
    closest: function () { return null; },
  };
  return el;
}
function makeBtn(targetId) {
  const attrs = { 'data-show-target': targetId, 'aria-label': 'Show password', 'title': 'Show password' };
  const el = {
    tagName: 'BUTTON', type: 'button', className: 'tlg-pw-toggle', textContent: '👁', attrs: attrs,
    getAttribute: function (n) { return this.attrs[n] || null; },
    setAttribute: function (n, v) { this.attrs[n] = v; },
    closest: function (sel) { return sel === '.tlg-pw-toggle' ? this : null; },
    focus: function () {},
  };
  return el;
}
const registry = {};
const fakeDoc = {
  activeElement: null,
  getElementById: function (id) { return registry[id] || null; },
};
const listeners = {};
const fakeGate = {
  addEventListener: function (t, fn) { listeners[t] = fn; },
  contains: function () { return true; },
};
const sandbox = { document: fakeDoc, gate: fakeGate };
vm.createContext(sandbox);
let vmOk = true;
try { vm.runInContext(show6, sandbox); } catch (e) { vmOk = false; console.log('vm load error: ' + e.message); }
check('B2', vmOk && typeof listeners.click === 'function',
  'SHOW6 loads in vm + registers the delegated gate click listener');
if (vmOk) {
  const inputs = {}, btns = {};
  FIELDS.forEach(function (f) {
    inputs[f.id] = makeInput(f.id, 'Secret' + f.id.length + '!');
    btns[f.id] = makeBtn(f.id);
    registry[f.id] = inputs[f.id];
  });
  function clickBtn(btn) {
    let prevented = false;
    listeners.click({ target: btn, preventDefault: function () { prevented = true; } });
    return prevented;
  }
  // B3: toggle signup password on + back, value preserved, icon/label swap.
  const v0 = inputs.teamGatePass.value;
  const prevented = clickBtn(btns.teamGatePass);
  check('B3', inputs.teamGatePass.type === 'text' && btns.teamGatePass.textContent === '🙈' &&
    btns.teamGatePass.getAttribute('aria-label') === 'Hide password' &&
    inputs.teamGatePass.value === v0 && prevented === true,
    'click 1: signup password -> text, icon 🙈, label Hide, value kept, preventDefault (no submit)');
  clickBtn(btns.teamGatePass);
  check('B4', inputs.teamGatePass.type === 'password' && btns.teamGatePass.textContent === '👁' &&
    btns.teamGatePass.getAttribute('aria-label') === 'Show password' &&
    inputs.teamGatePass.value === v0,
    'click 2: back to password, icon 👁, label Show, value still kept');
  // B5: per-field independence.
  clickBtn(btns.teamGateLoginPass);
  check('B5', inputs.teamGateLoginPass.type === 'text' &&
    inputs.teamGatePass.type === 'password' &&
    inputs.teamGatePassConfirm.type === 'password' &&
    inputs.teamGateResetPass.type === 'password',
    'toggling login leaves the other 3 fields hidden');
  clickBtn(btns.teamGateLoginPass); // restore
  // B6: focus returns to the field, caret at end.
  fakeDoc.activeElement = null;
  inputs.teamGateResetPass.selStart = null;
  clickBtn(btns.teamGateResetPass);
  check('B6', fakeDoc.activeElement === inputs.teamGateResetPass &&
    inputs.teamGateResetPass.selStart === inputs.teamGateResetPass.value.length &&
    inputs.teamGateResetPass.selEnd === inputs.teamGateResetPass.value.length,
    'reset-field toggle: focus returns to the field, caret at end of value');
  clickBtn(btns.teamGateResetPass); // restore
  // B7: dynamically added field+button (after wiring) still toggles — delegation.
  const dynInput = makeInput('teamGateDynPass', 'DynPass99');
  const dynBtn = makeBtn('teamGateDynPass');
  registry.teamGateDynPass = dynInput;
  clickBtn(dynBtn);
  check('B7', dynInput.type === 'text' && dynBtn.textContent === '🙈' && dynInput.value === 'DynPass99',
    'field+button added AFTER wiring toggles (delegated listener — dynamically shown reset panel covered)');
  clickBtn(dynBtn);
  check('B8', dynInput.type === 'password' && dynBtn.textContent === '👁',
    'dynamic field toggles back to password');
  // B9: click on a non-toggle element inside the gate does nothing.
  const before = FIELDS.map(function (f) { return inputs[f.id].type; }).join(',');
  const plain = { closest: function () { return null; } };
  listeners.click({ target: plain, preventDefault: function () {} });
  check('B9', FIELDS.map(function (f) { return inputs[f.id].type; }).join(',') === before,
    'click on a non-toggle element changes nothing');
  // B10: toggle pointing at a missing field does not throw.
  let threw = false;
  try { clickBtn(makeBtn('teamGateNoSuchField')); } catch (e) { threw = true; }
  check('B10', !threw, 'toggle with an unknown target fails silently, no throw');
} else {
  ['B3', 'B4', 'B5', 'B6', 'B7', 'B8', 'B9', 'B10'].forEach(function (id) { check(id, false, 'vm setup failed'); });
}

console.log('\n===== team-showhide/test.js: ' + PASS + ' PASS, ' + FAIL + ' FAIL =====');
if (FAIL) { console.log('FAILED: ' + fails.join(', ')); process.exit(1); }
