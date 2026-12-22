// APEX AI MEDIA — Worker v4.3 tests (Round 40, team-otp).
// Standalone: `node test.js` (Node 18+). Loads the REAL worker file
// (~/workspace/your_files/apex-telemetry-worker-v4.3.js) with a MOCK KV
// (in-memory Map with TTL support) and a MOCK fetch for Resend (records
// calls, returns 200). The worker registers via `export default`, so the
// source is compiled with `export default` -> `module.exports =`.
// Exits non-zero if any test fails. 100% PASS required.
'use strict';

const fs = require('fs');
const path = require('path');

const WORKER_PATH = path.join(
  process.env.HOME || '/home/hatch',
  'workspace/your_files/apex-telemetry-worker-v4.3.js'
);

// ---------- Mock KV (in-memory Map with TTL support) ----------
class MockKV {
  constructor() {
    this.store = new Map(); // key -> { value: string, expiresAt: number|null }
    this.listCalls = 0;
  }
  _expired(entry) {
    return entry.expiresAt !== null && Date.now() >= entry.expiresAt;
  }
  async get(key, type) {
    const entry = this.store.get(key);
    if (!entry) return null;
    if (this._expired(entry)) {
      this.store.delete(key);
      return null;
    }
    if (type === 'json') return JSON.parse(entry.value); // throws on bad JSON, like real KV
    return entry.value;
  }
  async put(key, value, opts = {}) {
    let expiresAt = null;
    if (opts && typeof opts.expirationTtl === 'number') {
      expiresAt = Date.now() + opts.expirationTtl * 1000;
    } else if (opts && typeof opts.expiration === 'number') {
      expiresAt = opts.expiration * 1000;
    }
    this.store.set(key, { value: String(value), expiresAt });
  }
  async delete(key) {
    this.store.delete(key);
  }
  async list({ prefix }) {
    this.listCalls += 1;
    const keys = [];
    for (const [k, entry] of this.store) {
      if (this._expired(entry)) continue;
      if (!prefix || k.startsWith(prefix)) keys.push({ name: k });
    }
    return { keys, list_complete: true, cursor: undefined };
  }
}

// ---------- Mock fetch (Resend) ----------
// Fails deliberately for fail@example.com so the notify-update "one send
// failure" case can be tested; every other address returns 200.
const resendCalls = [];
async function mockFetch(url, opts = {}) {
  const parsed = opts.body ? JSON.parse(opts.body) : null;
  resendCalls.push({
    url: String(url),
    method: opts.method || 'GET',
    headers: opts.headers || {},
    body: parsed,
  });
  if (parsed && Array.isArray(parsed.to) && parsed.to.includes('fail@example.com')) {
    return { ok: false, status: 400, json: async () => ({ error: 'mock send failure' }) };
  }
  return { ok: true, status: 200, json: async () => ({ id: 're_mock_id' }) };
}

// ---------- Load the REAL worker ----------
const src = fs.readFileSync(WORKER_PATH, 'utf8');
if (!src.includes('export default')) throw new Error('worker does not use export default');
const moduleObj = { exports: {} };
const factory = new Function(
  'module',
  'exports',
  src.replace('export default', 'module.exports =')
);
factory(moduleObj, moduleObj.exports);
const worker = moduleObj.exports;
if (!worker || typeof worker.fetch !== 'function') {
  throw new Error('worker did not export a fetch handler');
}

// ---------- Harness ----------
const kv = new MockKV();
const ADMIN_KEY = 'test-admin-key';
const envWithResend = {
  TELEMETRY_KV: kv,
  APEX_ADMIN_KEY: ADMIN_KEY,
  RESEND_API_KEY: 're_test_dummy_key',
};
const envNoResend = { TELEMETRY_KV: kv, APEX_ADMIN_KEY: ADMIN_KEY };

globalThis.fetch = mockFetch;

async function call(env, method, pathname, body, extraHeaders = {}) {
  const req = new Request('https://worker.test' + pathname, {
    method,
    headers: { 'Content-Type': 'application/json', ...extraHeaders },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const res = await worker.fetch(req, env, {});
  let jsonBody = null;
  try {
    jsonBody = await res.json();
  } catch (e) {
    jsonBody = null;
  }
  return { status: res.status, body: jsonBody };
}
const admin = () => ({ 'x-apex-admin-key': ADMIN_KEY });
const HASH_A = 'a'.repeat(128);
const SALT_A = 'b'.repeat(32);
const HASH_B = 'c'.repeat(128);
const SALT_B = 'd'.repeat(32);

let passed = 0;
let failed = 0;
const failures = [];
async function test(name, fn) {
  try {
    await fn();
    passed += 1;
    console.log('PASS  ' + name);
  } catch (e) {
    failed += 1;
    failures.push(name + ': ' + e.message);
    console.log('FAIL  ' + name + ' — ' + e.message);
  }
}
function assert(cond, msg) {
  if (!cond) throw new Error(msg);
}
function assertEq(actual, expected, msg) {
  if (actual !== expected) {
    throw new Error(msg + ' (expected ' + JSON.stringify(expected) + ', got ' + JSON.stringify(actual) + ')');
  }
}
// Full OTP signup flow helper: send -> read code from mock KV -> verify.
async function otpVerifyUser(username, email) {
  const s = await call(envWithResend, 'POST', '/team/send-otp', { username, email });
  assertEq(s.status, 200, 'send-otp status for ' + username);
  assertEq(s.body.ok, true, 'send-otp ok for ' + username);
  const rec = await kv.get('otp:' + email, 'json');
  assert(rec && /^\d{6}$/.test(rec.code), 'OTP record stored for ' + username);
  const v = await call(envWithResend, 'POST', '/team/verify-otp', { username, email, code: rec.code });
  assertEq(v.status, 200, 'verify-otp status for ' + username);
  assertEq(v.body.ok, true, 'verify-otp ok for ' + username);
  return rec.code;
}
async function signupUser(name, username, email, hash, salt) {
  const s = await call(envWithResend, 'POST', '/team/signup', {
    name,
    username,
    passwordHash: hash,
    salt,
    email,
  });
  assertEq(s.status, 201, 'signup status for ' + username);
  assertEq(s.body.ok, true, 'signup ok for ' + username);
  return s.body;
}

async function main() {
  // 1. Root version.
  await test('GET / reports version 4.3', async () => {
    const r = await call(envWithResend, 'GET', '/');
    assertEq(r.status, 200, 'root status');
    assertEq(r.body.version, 4.3, 'root version');
    assertEq(r.body.ok, true, 'root ok');
  });

  // 2. pending-meta creates the record; zero list ops.
  await test('GET /team/pending-meta creates fresh meta (seq 0, pending 0)', async () => {
    const r = await call(envWithResend, 'GET', '/team/pending-meta');
    assertEq(r.status, 200, 'pending-meta status');
    assertEq(r.body.ok, true, 'pending-meta ok');
    assertEq(r.body.seq, 0, 'seq');
    assertEq(r.body.pendingCount, 0, 'pendingCount');
    assertEq(r.body.lastSignupAt, null, 'lastSignupAt');
    assert(typeof r.body.lastChangeAt === 'string', 'lastChangeAt set');
    assertEq(kv.listCalls, 0, 'no list ops yet');
  });

  // 3. Missing Resend key -> 503, no Resend call.
  await test('send-otp without RESEND_API_KEY -> 503 email_not_configured, no Resend call', async () => {
    const before = resendCalls.length;
    const r = await call(envNoResend, 'POST', '/team/send-otp', { username: 'nokey', email: 'nokey@example.com' });
    assertEq(r.status, 503, 'status');
    assertEq(r.body.error, 'email_not_configured', 'error');
    assertEq(resendCalls.length, before, 'Resend not called');
  });

  // 4. OTP send stores code + calls Resend once with right to/subject; code never in response.
  let aliceCode;
  await test('send-otp stores 6-digit code, Resend called once with right to/subject, code not in response', async () => {
    const before = resendCalls.length;
    const r = await call(envWithResend, 'POST', '/team/send-otp', { username: 'alice', email: 'alice@example.com' });
    assertEq(r.status, 200, 'status');
    assertEq(r.body.ok, true, 'ok');
    assertEq(resendCalls.length, before + 1, 'exactly one Resend call');
    const c = resendCalls[resendCalls.length - 1];
    assertEq(c.url, 'https://api.resend.com/emails', 'Resend URL');
    assertEq(c.method, 'POST', 'Resend method');
    assertEq(c.body.subject, 'Your APEX AI MEDIA verification code', 'subject');
    assert(Array.isArray(c.body.to) && c.body.to[0] === 'alice@example.com', 'to address');
    assert(String(c.headers.Authorization || '').startsWith('Bearer '), 'Bearer auth present');
    const rec = await kv.get('otp:alice@example.com', 'json');
    assert(rec, 'OTP record stored');
    assert(/^\d{6}$/.test(rec.code), 'code is 6 digits');
    assertEq(rec.purpose, 'signup', 'purpose signup');
    assertEq(rec.username, 'alice', 'username stored');
    assertEq(rec.attempts, 0, 'attempts 0');
    assert(Date.parse(rec.expiresAt) > Date.now(), 'expiresAt in future');
    aliceCode = rec.code;
    assert(!JSON.stringify(r.body).includes(aliceCode), 'code must not appear in response');
    assert(String(c.body.text).includes(aliceCode), 'email body contains the code');
    assert(String(c.body.text).includes('10 minutes'), 'email body notes 10-minute expiry');
  });

  // 5. Wrong OTP -> otp_wrong, 5th wrong -> otp_too_many_attempts + record deleted.
  await test('wrong OTP -> otp_wrong, 5th wrong -> otp_too_many_attempts, record deleted', async () => {
    for (let i = 1; i <= 4; i++) {
      const r = await call(envWithResend, 'POST', '/team/verify-otp', { username: 'alice', email: 'alice@example.com', code: '000000' });
      assertEq(r.status, 400, 'wrong attempt ' + i + ' status');
      assertEq(r.body.error, 'otp_wrong', 'wrong attempt ' + i + ' error');
    }
    const r5 = await call(envWithResend, 'POST', '/team/verify-otp', { username: 'alice', email: 'alice@example.com', code: '000000' });
    assertEq(r5.status, 400, '5th attempt status');
    assertEq(r5.body.error, 'otp_too_many_attempts', '5th attempt error');
    const rec = await kv.get('otp:alice@example.com', 'json');
    assertEq(rec, null, 'OTP record deleted after 5 wrong attempts');
  });

  // 6. Expired OTP -> otp_expired.
  await test('expired OTP -> otp_expired', async () => {
    const s = await call(envWithResend, 'POST', '/team/send-otp', { username: 'alice', email: 'alice@example.com' });
    assertEq(s.body.ok, true, 'resend ok');
    const rec = await kv.get('otp:alice@example.com', 'json');
    assert(rec, 'OTP record exists');
    await kv.put('otp:alice@example.com', JSON.stringify({ ...rec, expiresAt: new Date(Date.now() - 1000).toISOString() }));
    const r = await call(envWithResend, 'POST', '/team/verify-otp', { username: 'alice', email: 'alice@example.com', code: rec.code });
    assertEq(r.status, 400, 'status');
    assertEq(r.body.error, 'otp_expired', 'error');
    const gone = await kv.get('otp:alice@example.com', 'json');
    assertEq(gone, null, 'expired record deleted');
  });

  // 7. Rate limit per email: 5 ok, 6th blocked.
  await test('rate limit: 6th OTP send per email -> rate_limited', async () => {
    for (let i = 1; i <= 5; i++) {
      const r = await call(envWithResend, 'POST', '/team/send-otp', { username: 'rl' + i, email: 'rl@example.com' });
      assertEq(r.status, 200, 'send ' + i + ' status');
      assertEq(r.body.ok, true, 'send ' + i + ' ok');
    }
    const r6 = await call(envWithResend, 'POST', '/team/send-otp', { username: 'rl6', email: 'rl@example.com' });
    assertEq(r6.status, 429, '6th send status');
    assertEq(r6.body.error, 'rate_limited', '6th send error');
  });

  // 8. Rate limit per username: 3 ok, 4th blocked.
  await test('rate limit: 4th OTP send per username -> rate_limited', async () => {
    for (let i = 1; i <= 3; i++) {
      const r = await call(envWithResend, 'POST', '/team/send-otp', { username: 'rlu', email: 'rlu' + i + '@example.com' });
      assertEq(r.status, 200, 'send ' + i + ' status');
      assertEq(r.body.ok, true, 'send ' + i + ' ok');
    }
    const r4 = await call(envWithResend, 'POST', '/team/send-otp', { username: 'rlu', email: 'rlu4@example.com' });
    assertEq(r4.status, 429, '4th send status');
    assertEq(r4.body.error, 'rate_limited', '4th send error');
  });

  // 9. verify-otp success sets verified marker, deletes OTP.
  await test('verify-otp success sets verified marker and deletes OTP', async () => {
    const s = await call(envWithResend, 'POST', '/team/send-otp', { username: 'bob', email: 'bob@example.com' });
    assertEq(s.body.ok, true, 'send ok');
    const rec = await kv.get('otp:bob@example.com', 'json');
    const r = await call(envWithResend, 'POST', '/team/verify-otp', { username: 'bob', email: 'bob@example.com', code: rec.code });
    assertEq(r.status, 200, 'verify status');
    assertEq(r.body.ok, true, 'verify ok');
    assertEq(await kv.get('otp:bob@example.com', 'json'), null, 'OTP deleted after verify');
    const marker = await kv.get('verified:bob@example.com', 'json');
    assert(marker, 'verified marker set');
    assertEq(marker.username, 'bob', 'marker username');
  });

  // 10. Signup with an INVALID email -> email_required; with a valid but
  // unverified email -> email_not_verified. (Gmail is OPTIONAL since the
  // 2026-11-28 correction: missing/blank email succeeds — tested at the
  // end, after the seq-sensitive flow, so earlier seq numbers stay put.)
  await test('signup invalid email -> email_required; unverified -> email_not_verified', async () => {
    const badEmail = await call(envWithResend, 'POST', '/team/signup', {
      name: 'Carol',
      username: 'carol',
      passwordHash: HASH_A,
      salt: SALT_A,
      email: 'not-an-email',
    });
    assertEq(badEmail.status, 400, 'bad-email status');
    assertEq(badEmail.body.error, 'email_required', 'bad-email error');
    const unverified = await call(envWithResend, 'POST', '/team/signup', {
      name: 'Carol',
      username: 'carol',
      passwordHash: HASH_A,
      salt: SALT_A,
      email: 'carol@example.com',
    });
    assertEq(unverified.status, 400, 'unverified status');
    assertEq(unverified.body.error, 'email_not_verified', 'unverified error');
  });

  // 11. Signup with verification creates pending + updates meta.
  await test('verified signup creates pending, stores email, consumes marker, meta seq 1 / pending 1', async () => {
    await signupUser('Bob', 'bob', 'bob@example.com', HASH_A, SALT_A);
    const rec = await kv.get('team:user:bob', 'json');
    assert(rec, 'user record exists');
    assertEq(rec.email, 'bob@example.com', 'email stored on record');
    assertEq(rec.emailVerified, true, 'emailVerified true on verified signup');
    assertEq(rec.status, 'pending', 'status pending');
    assertEq(await kv.get('verified:bob@example.com', 'json'), null, 'marker consumed');
    const meta = await call(envWithResend, 'GET', '/team/pending-meta');
    assertEq(meta.body.seq, 1, 'seq 1 after signup');
    assertEq(meta.body.pendingCount, 1, 'pendingCount 1 after signup');
    assert(typeof meta.body.lastSignupAt === 'string', 'lastSignupAt set');
  });

  // 12. Zero list ops across the whole meta flow so far.
  await test('ZERO kv.list ops across pending-meta + signup flow', async () => {
    assertEq(kv.listCalls, 0, 'listCalls must be 0');
  });

  // 13. Approve updates meta (seq+1, pending-1).
  await test('approve: meta seq 2 / pending 0', async () => {
    const r = await call(envWithResend, 'POST', '/team/approve', { username: 'bob' }, admin());
    assertEq(r.status, 200, 'approve status');
    assertEq(r.body.ok, true, 'approve ok');
    const meta = await call(envWithResend, 'GET', '/team/pending-meta');
    assertEq(meta.body.seq, 2, 'seq 2 after approve');
    assertEq(meta.body.pendingCount, 0, 'pendingCount 0 after approve');
  });

  // 14. Reject flow updates meta.
  await test('reject: signup then reject -> meta seq 4 / pending 0', async () => {
    await otpVerifyUser('dave', 'dave@example.com');
    await signupUser('Dave', 'dave', 'dave@example.com', HASH_A, SALT_A);
    let meta = await call(envWithResend, 'GET', '/team/pending-meta');
    assertEq(meta.body.seq, 3, 'seq 3 after dave signup');
    assertEq(meta.body.pendingCount, 1, 'pendingCount 1 after dave signup');
    const r = await call(envWithResend, 'POST', '/team/reject', { username: 'dave' }, admin());
    assertEq(r.status, 200, 'reject status');
    meta = await call(envWithResend, 'GET', '/team/pending-meta');
    assertEq(meta.body.seq, 4, 'seq 4 after reject');
    assertEq(meta.body.pendingCount, 0, 'pendingCount 0 after reject');
  });

  // 15. Revoke of an approved member bumps seq, pendingCount unchanged.
  await test('revoke approved member: meta seq 5 / pending still 0', async () => {
    const r = await call(envWithResend, 'POST', '/team/revoke', { username: 'bob' }, admin());
    assertEq(r.status, 200, 'revoke status');
    assertEq(r.body.ok, true, 'revoke ok');
    const meta = await call(envWithResend, 'GET', '/team/pending-meta');
    assertEq(meta.body.seq, 5, 'seq 5 after revoke');
    assertEq(meta.body.pendingCount, 0, 'pendingCount unchanged after revoke of approved user');
    assertEq(await kv.get('team:user:bob', 'json'), null, 'bob record deleted');
  });

  // 16. Full flow for eve (approved user for forgot/reset tests); list ops still zero.
  await test('eve: OTP + signup + approve; list ops still zero', async () => {
    await otpVerifyUser('eve', 'eve@example.com');
    await signupUser('Eve', 'eve', 'eve@example.com', HASH_A, SALT_A);
    const a = await call(envWithResend, 'POST', '/team/approve', { username: 'eve' }, admin());
    assertEq(a.body.ok, true, 'eve approved');
    const meta = await call(envWithResend, 'GET', '/team/pending-meta');
    assertEq(meta.body.seq, 7, 'seq 7 (eve signup 6, approve 7)');
    assertEq(meta.body.pendingCount, 0, 'pendingCount 0');
    assertEq(kv.listCalls, 0, 'listCalls still 0 before any list endpoint');
  });

  // 17. forgot-password: unknown user.
  await test('forgot-password unknown user -> user_not_found', async () => {
    const r = await call(envWithResend, 'POST', '/team/forgot-password', { username: 'ghost', email: 'ghost@example.com' });
    assertEq(r.status, 404, 'status');
    assertEq(r.body.error, 'user_not_found', 'error');
  });

  // 18. forgot-password: email mismatch.
  await test('forgot-password wrong email -> email_mismatch', async () => {
    const r = await call(envWithResend, 'POST', '/team/forgot-password', { username: 'eve', email: 'not-eve@example.com' });
    assertEq(r.status, 400, 'status');
    assertEq(r.body.error, 'email_mismatch', 'error');
  });

  // 19. reset-password with a signup-purpose OTP -> otp_wrong.
  await test('reset-password with signup-purpose OTP -> otp_wrong', async () => {
    const s = await call(envWithResend, 'POST', '/team/send-otp', { username: 'eve', email: 'eve@example.com', purpose: 'signup' });
    assertEq(s.body.ok, true, 'signup OTP sent');
    const rec = await kv.get('otp:eve@example.com', 'json');
    const r = await call(envWithResend, 'POST', '/team/reset-password', {
      username: 'eve',
      email: 'eve@example.com',
      code: rec.code,
      passwordHash: HASH_B,
      salt: SALT_B,
    });
    assertEq(r.status, 400, 'status');
    assertEq(r.body.error, 'otp_wrong', 'error');
  });

  // 20. forgot-password success sends reset OTP; reset-password success updates password (same scheme) + consumes OTP.
  await test('forgot-password ok (purpose reset); reset-password updates hash+salt, OTP consumed', async () => {
    const f = await call(envWithResend, 'POST', '/team/forgot-password', { username: 'eve', email: 'eve@example.com' });
    assertEq(f.status, 200, 'forgot status');
    assertEq(f.body.ok, true, 'forgot ok');
    const rec = await kv.get('otp:eve@example.com', 'json');
    assert(rec, 'reset OTP stored');
    assertEq(rec.purpose, 'reset', 'purpose reset');
    const r = await call(envWithResend, 'POST', '/team/reset-password', {
      username: 'eve',
      email: 'eve@example.com',
      code: rec.code,
      passwordHash: HASH_B,
      salt: SALT_B,
    });
    assertEq(r.status, 200, 'reset status');
    assertEq(r.body.ok, true, 'reset ok');
    assertEq(await kv.get('otp:eve@example.com', 'json'), null, 'OTP consumed after reset');
    const user = await kv.get('team:user:eve', 'json');
    assertEq(user.passwordHash, HASH_B, 'passwordHash updated (same 128-hex scrypt scheme)');
    assertEq(user.salt, SALT_B, 'salt updated (same 32-hex scheme)');
  });

  // 21. Login works with the new hash, fails with the old hash.
  await test('login with new hash succeeds; old hash fails (not-found)', async () => {
    const okLogin = await call(envWithResend, 'POST', '/team/login', { username: 'eve', passwordHash: HASH_B });
    assertEq(okLogin.status, 200, 'new-hash login status');
    assertEq(okLogin.body.ok, true, 'new-hash login ok');
    assertEq(okLogin.body.status, 'approved', 'new-hash login approved');
    const oldLogin = await call(envWithResend, 'POST', '/team/login', { username: 'eve', passwordHash: HASH_A });
    assertEq(oldLogin.status, 404, 'old-hash login status');
    assertEq(oldLogin.body.status, 'not-found', 'old-hash login not-found');
  });

  // 22. Used reset code is gone -> otp_expired on re-verify.
  await test('consumed OTP re-verify -> otp_expired', async () => {
    const r = await call(envWithResend, 'POST', '/team/verify-otp', { username: 'eve', email: 'eve@example.com', code: '123456' });
    assertEq(r.body.error, 'otp_expired', 'error');
  });

  // 23. Existing behaviour intact: plain password rejected; /team/user never leaks hash; /track + /stats work.
  await test('existing behaviour: plain password rejected, /team/user hides hash, /track + /stats ok', async () => {
    const plain = await call(envWithResend, 'POST', '/team/signup', {
      name: 'Zed',
      username: 'zed',
      password: 'secret',
      email: 'zed@example.com',
    });
    assertEq(plain.status, 400, 'plain-password signup rejected');
    const u = await call(envWithResend, 'GET', '/team/user/eve');
    assertEq(u.status, 200, 'user read status');
    assertEq(u.body.salt, SALT_B, 'salt returned');
    assert(!JSON.stringify(u.body).includes(HASH_B), 'hash never leaked in /team/user');
    const t = await call(envWithResend, 'POST', '/track', {
      type: 'launch',
      pcId: 'test-pc-12345678',
      flavour: 'team',
      username: 'eve',
    });
    assertEq(t.status, 200, 'track status');
    assertEq(t.body.ok, true, 'track ok');
    const st = await call(envWithResend, 'GET', '/stats');
    assertEq(st.status, 200, 'stats status');
    assert(typeof st.body.launchesTotal === 'number', 'stats launchesTotal');
  });

  // ---- Follow-up #1 (2026-11-28): Gmail OPTIONAL ----
  // 24. Signup without an email, and with a blank email, both succeed with
  // no email stored (seq/pending move by exactly +1 each, relatively).
  await test('follow-up #1: signup without email + blank email both pass, no email stored', async () => {
    const before = await call(envWithResend, 'GET', '/team/pending-meta');
    const noEmail = await call(envWithResend, 'POST', '/team/signup', {
      name: 'Carol',
      username: 'carol',
      passwordHash: HASH_A,
      salt: SALT_A,
    });
    assertEq(noEmail.status, 201, 'no-email signup status');
    assertEq(noEmail.body.ok, true, 'no-email signup ok');
    const carol = await kv.get('team:user:carol', 'json');
    assert(carol, 'carol record exists');
    assertEq(carol.email, undefined, 'no email stored when omitted');
    assertEq(carol.emailVerified, undefined, 'no emailVerified when omitted');
    const blank = await call(envWithResend, 'POST', '/team/signup', {
      name: 'Blank Mail',
      username: 'blankmail',
      passwordHash: HASH_A,
      salt: SALT_A,
      email: '   ',
    });
    assertEq(blank.status, 201, 'blank-email signup status');
    const bm = await kv.get('team:user:blankmail', 'json');
    assertEq(bm.email, undefined, 'no email stored when blank');
    const after = await call(envWithResend, 'GET', '/team/pending-meta');
    assertEq(after.body.seq, before.body.seq + 2, 'seq +2 for two signups');
    assertEq(after.body.pendingCount, before.body.pendingCount + 2, 'pending +2');
  });

  // ---- Follow-up #2: signup full name (already supported — verify it) ----
  // 25. Signup with a name stores it; signup without a name keeps the
  // existing behaviour (400 'Name required.').
  await test('follow-up #2: signup-with-name stores it; without name -> Name required (unchanged)', async () => {
    await signupUser('Named Person', 'named', undefined, HASH_A, SALT_A);
    const rec = await kv.get('team:user:named', 'json');
    assertEq(rec.name, 'Named Person', 'full name stored on record');
    const noName = await call(envWithResend, 'POST', '/team/signup', {
      username: 'noname',
      passwordHash: HASH_A,
      salt: SALT_A,
    });
    assertEq(noName.status, 400, 'no-name status');
    assertEq(noName.body.error, 'Name required.', 'no-name error (existing behaviour)');
    assertEq(await kv.get('team:user:noname', 'json'), null, 'no record created without name');
  });

  // ---- Follow-up #1: profile OTP purpose ----
  // 26. send-otp/verify-otp accept purpose 'profile'; a supplied purpose
  // must match the stored one; no purpose supplied -> purpose not enforced
  // (the app's verify-otp IPC sends no purpose while send-otp sends
  // 'profile' — this leniency is what keeps that flow working).
  // Unknown purpose -> 400 'invalid_purpose'.
  await test('follow-up #1: profile purpose OTP (match enforced when supplied, lenient when absent)', async () => {
    const bad = await call(envWithResend, 'POST', '/team/send-otp', { username: 'badp', email: 'badp@example.com', purpose: 'bogus' });
    assertEq(bad.status, 400, 'bogus purpose send status');
    assertEq(bad.body.error, 'invalid_purpose', 'bogus purpose send error');
    const s = await call(envWithResend, 'POST', '/team/send-otp', { username: 'priya', email: 'priya@example.com', purpose: 'profile' });
    assertEq(s.body.ok, true, 'profile send ok');
    const rec = await kv.get('otp:priya@example.com', 'json');
    assertEq(rec.purpose, 'profile', 'stored purpose profile');
    const wrongPurpose = await call(envWithResend, 'POST', '/team/verify-otp', { username: 'priya', email: 'priya@example.com', code: rec.code, purpose: 'signup' });
    assertEq(wrongPurpose.status, 400, 'wrong-purpose verify status');
    assertEq(wrongPurpose.body.error, 'otp_wrong', 'wrong-purpose verify error');
    const okPurpose = await call(envWithResend, 'POST', '/team/verify-otp', { username: 'priya', email: 'priya@example.com', code: rec.code, purpose: 'profile' });
    assertEq(okPurpose.status, 200, 'matching-purpose verify status');
    assertEq(okPurpose.body.ok, true, 'matching-purpose verify ok');
    // Second profile OTP, verified with NO purpose (exactly what the app's
    // team-verify-otp IPC sends) — must still pass.
    const s2 = await call(envWithResend, 'POST', '/team/send-otp', { username: 'priya', email: 'priya@example.com', purpose: 'profile' });
    assertEq(s2.body.ok, true, 'second profile send ok');
    const rec2 = await kv.get('otp:priya@example.com', 'json');
    const noPurpose = await call(envWithResend, 'POST', '/team/verify-otp', { username: 'priya', email: 'priya@example.com', code: rec2.code });
    assertEq(noPurpose.status, 200, 'no-purpose verify status');
    assertEq(noPurpose.body.ok, true, 'no-purpose verify ok');
    const badVerify = await call(envWithResend, 'POST', '/team/verify-otp', { username: 'priya', email: 'priya@example.com', code: '123456', purpose: 'bogus' });
    assertEq(badVerify.status, 400, 'bogus purpose verify status');
    assertEq(badVerify.body.error, 'invalid_purpose', 'bogus purpose verify error');
  });

  // ---- Follow-up #1: update-profile ----
  // 27. update-profile: wrong/unknown/malformed hash -> 404 not-found;
  // missing name -> 400; success updates the name, meta untouched.
  await test('follow-up #1: update-profile auth + name update, meta untouched', async () => {
    const metaBefore = await call(envWithResend, 'GET', '/team/pending-meta');
    const wrong = await call(envWithResend, 'POST', '/team/update-profile', { username: 'eve', name: 'Eve X', passwordHash: HASH_A });
    assertEq(wrong.status, 404, 'wrong-hash status');
    assertEq(wrong.body.status, 'not-found', 'wrong-hash not-found');
    const ghost = await call(envWithResend, 'POST', '/team/update-profile', { username: 'ghost', name: 'Ghost', passwordHash: HASH_B });
    assertEq(ghost.status, 404, 'unknown-user status');
    assertEq(ghost.body.status, 'not-found', 'unknown-user not-found');
    const malformed = await call(envWithResend, 'POST', '/team/update-profile', { username: 'eve', name: 'Eve X', passwordHash: 'xyz' });
    assertEq(malformed.status, 404, 'malformed-hash status');
    const noName = await call(envWithResend, 'POST', '/team/update-profile', { username: 'eve', passwordHash: HASH_B });
    assertEq(noName.status, 400, 'missing-name status');
    const ok = await call(envWithResend, 'POST', '/team/update-profile', { username: 'eve', name: 'Eve Updated', passwordHash: HASH_B });
    assertEq(ok.status, 200, 'update status');
    assertEq(ok.body.ok, true, 'update ok');
    const rec = await kv.get('team:user:eve', 'json');
    assertEq(rec.name, 'Eve Updated', 'name updated on record');
    const u = await call(envWithResend, 'GET', '/team/user/eve');
    assertEq(u.body.name, 'Eve Updated', 'name updated via /team/user');
    const metaAfter = await call(envWithResend, 'GET', '/team/pending-meta');
    assertEq(metaAfter.body.seq, metaBefore.body.seq, 'meta seq untouched by update-profile');
  });

  // ---- Follow-up #1: set-email ----
  // 28. set-email: wrong hash -> 404 not-found; no verified marker ->
  // email_not_verified; profile OTP flow -> email + emailVerified:true,
  // marker consumed.
  await test('follow-up #1: set-email auth + verified-marker flow', async () => {
    const wrong = await call(envWithResend, 'POST', '/team/set-email', { username: 'carol', email: 'carol@example.com', passwordHash: HASH_B });
    assertEq(wrong.status, 404, 'wrong-hash status');
    assertEq(wrong.body.status, 'not-found', 'wrong-hash not-found');
    const noMarker = await call(envWithResend, 'POST', '/team/set-email', { username: 'carol', email: 'carol@example.com', passwordHash: HASH_A });
    assertEq(noMarker.status, 400, 'no-marker status');
    assertEq(noMarker.body.error, 'email_not_verified', 'no-marker error');
    const s = await call(envWithResend, 'POST', '/team/send-otp', { username: 'carol', email: 'carol@example.com', purpose: 'profile' });
    assertEq(s.body.ok, true, 'profile send ok');
    const rec = await kv.get('otp:carol@example.com', 'json');
    const v = await call(envWithResend, 'POST', '/team/verify-otp', { username: 'carol', email: 'carol@example.com', code: rec.code });
    assertEq(v.body.ok, true, 'verify ok (no purpose, as the app sends it)');
    const ok = await call(envWithResend, 'POST', '/team/set-email', { username: 'carol', email: 'carol@example.com', passwordHash: HASH_A });
    assertEq(ok.status, 200, 'set-email status');
    assertEq(ok.body.ok, true, 'set-email ok');
    const user = await kv.get('team:user:carol', 'json');
    assertEq(user.email, 'carol@example.com', 'email stored');
    assertEq(user.emailVerified, true, 'emailVerified true');
    assertEq(await kv.get('verified:carol@example.com', 'json'), null, 'marker consumed');
  });

  // ---- Follow-up #4: change-password ----
  // 29. change-password: wrong current hash / unknown user -> 404
  // not-found; malformed new hash/salt -> 400; success replaces hash+salt
  // (name/email/emailVerified untouched), old hash no longer logs in.
  await test('follow-up #4: change-password (wrong -> not-found, malformed -> 400, success swaps hash)', async () => {
    const metaBefore = await call(envWithResend, 'GET', '/team/pending-meta');
    const wrong = await call(envWithResend, 'POST', '/team/change-password', { username: 'eve', currentPasswordHash: HASH_A, newPasswordHash: HASH_A, newSalt: SALT_A });
    assertEq(wrong.status, 404, 'wrong-current status');
    assertEq(wrong.body.status, 'not-found', 'wrong-current not-found');
    const ghost = await call(envWithResend, 'POST', '/team/change-password', { username: 'ghost', currentPasswordHash: HASH_B, newPasswordHash: HASH_A, newSalt: SALT_A });
    assertEq(ghost.status, 404, 'unknown-user status');
    const badHash = await call(envWithResend, 'POST', '/team/change-password', { username: 'eve', currentPasswordHash: HASH_B, newPasswordHash: 'xyz', newSalt: SALT_A });
    assertEq(badHash.status, 400, 'malformed new hash status');
    const badSalt = await call(envWithResend, 'POST', '/team/change-password', { username: 'eve', currentPasswordHash: HASH_B, newPasswordHash: HASH_A, newSalt: 'zz' });
    assertEq(badSalt.status, 400, 'malformed new salt status');
    const plain = await call(envWithResend, 'POST', '/team/change-password', { username: 'eve', currentPasswordHash: HASH_B, newPassword: 'secret123' });
    assertEq(plain.status, 400, 'plain newPassword rejected');
    const ok = await call(envWithResend, 'POST', '/team/change-password', { username: 'eve', currentPasswordHash: HASH_B, newPasswordHash: HASH_A, newSalt: SALT_A });
    assertEq(ok.status, 200, 'change status');
    assertEq(ok.body.ok, true, 'change ok');
    const rec = await kv.get('team:user:eve', 'json');
    assertEq(rec.passwordHash, HASH_A, 'hash replaced');
    assertEq(rec.salt, SALT_A, 'salt replaced');
    assertEq(rec.name, 'Eve Updated', 'name untouched');
    assertEq(rec.email, 'eve@example.com', 'email untouched');
    assertEq(rec.emailVerified, true, 'emailVerified untouched');
    const loginNew = await call(envWithResend, 'POST', '/team/login', { username: 'eve', passwordHash: HASH_A });
    assertEq(loginNew.status, 200, 'new hash logs in');
    assertEq(loginNew.body.ok, true, 'new hash login ok');
    const loginOld = await call(envWithResend, 'POST', '/team/login', { username: 'eve', passwordHash: HASH_B });
    assertEq(loginOld.status, 404, 'old hash no longer logs in');
    const metaAfter = await call(envWithResend, 'GET', '/team/pending-meta');
    assertEq(metaAfter.body.seq, metaBefore.body.seq, 'meta seq untouched by change-password');
  });

  // ---- Follow-up #3: notify-update ----
  // 30. notify-update: admin-key wrong/missing -> 401; missing Resend key
  // -> 503; >50 / empty / bad version / bad URL -> 400; all-verified ->
  // all sent + KV records; mixed list -> sent + skipped with reasons;
  // one send failure -> rest still sent.
  await test('follow-up #3: notify-update auth, validation, 503, batch behaviour', async () => {
    const body = { usernames: ['eve', 'carol'], version: '1.0.11', downloadUrl: 'https://example.com/apex-1.0.11.exe' };
    const wrongKey = await call(envWithResend, 'POST', '/team/notify-update', body, { 'x-apex-admin-key': 'wrong' });
    assertEq(wrongKey.status, 401, 'wrong admin key status');
    const noKey = await call(envWithResend, 'POST', '/team/notify-update', body);
    assertEq(noKey.status, 401, 'missing admin key status');
    const noResend = await call(envNoResend, 'POST', '/team/notify-update', body, admin());
    assertEq(noResend.status, 503, 'missing Resend key status');
    assertEq(noResend.body.error, 'email_not_configured', 'missing Resend key error');
    const tooMany = await call(envWithResend, 'POST', '/team/notify-update', { usernames: Array.from({ length: 51 }, (_, i) => 'u' + i), version: '1.0.11', downloadUrl: 'https://example.com/x.exe' }, admin());
    assertEq(tooMany.status, 400, '51 usernames status');
    assertEq(tooMany.body.error, 'too_many_usernames', '51 usernames error');
    const empty = await call(envWithResend, 'POST', '/team/notify-update', { usernames: [], version: '1.0.11', downloadUrl: 'https://example.com/x.exe' }, admin());
    assertEq(empty.status, 400, 'empty usernames status');
    const noVersion = await call(envWithResend, 'POST', '/team/notify-update', { usernames: ['eve'], downloadUrl: 'https://example.com/x.exe' }, admin());
    assertEq(noVersion.status, 400, 'missing version status');
    const badUrl = await call(envWithResend, 'POST', '/team/notify-update', { usernames: ['eve'], version: '1.0.11', downloadUrl: 'http://example.com/x.exe' }, admin());
    assertEq(badUrl.status, 400, 'non-https URL status');
    // Setup: nina (no email), vera (email, not verified), failu (verified
    // but Resend fails for fail@example.com in the mock).
    await signupUser('Nina', 'nina', undefined, HASH_A, SALT_A);
    const now = new Date().toISOString();
    await kv.put('team:user:vera', JSON.stringify({ name: 'Vera', username: 'vera', passwordHash: HASH_A, salt: SALT_A, email: 'vera@example.com', status: 'approved', createdAt: now, updatedAt: now }));
    await kv.put('team:user:failu', JSON.stringify({ name: 'Fail', username: 'failu', passwordHash: HASH_A, salt: SALT_A, email: 'fail@example.com', emailVerified: true, status: 'approved', createdAt: now, updatedAt: now }));
    // All-verified batch.
    const resendBefore = resendCalls.length;
    const all = await call(envWithResend, 'POST', '/team/notify-update', body, admin());
    assertEq(all.status, 200, 'all-verified status');
    assertEq(all.body.ok, true, 'all-verified ok');
    assertEq(all.body.sent.length, 2, 'all-verified sent count');
    assertEq(all.body.skipped.length, 0, 'all-verified skipped count');
    assert(all.body.sent.some((s) => s.username === 'eve' && s.email === 'eve@example.com'), 'eve sent');
    assert(all.body.sent.some((s) => s.username === 'carol' && s.email === 'carol@example.com'), 'carol sent');
    assertEq(resendCalls.length, resendBefore + 2, 'two Resend calls');
    const lastMail = resendCalls[resendCalls.length - 1];
    assert(String(lastMail.body.subject).includes('1.0.11'), 'subject carries version');
    assert(String(lastMail.body.text).includes('https://example.com/apex-1.0.11.exe'), 'body carries download link');
    assert(String(lastMail.body.text).toLowerCase().includes('open the app to update'), 'body says open the app to update');
    const eveNotify = await kv.get('notify:1.0.11:eve', 'json');
    assert(eveNotify && eveNotify.email === 'eve@example.com' && typeof eveNotify.sentAt === 'string', 'notify record written for eve');
    const carolNotify = await kv.get('notify:1.0.11:carol', 'json');
    assert(carolNotify && carolNotify.email === 'carol@example.com', 'notify record written for carol');
    // Mixed batch.
    const mixed = await call(envWithResend, 'POST', '/team/notify-update', { usernames: ['eve', 'nina', 'vera', 'ghost'], version: '1.0.11', downloadUrl: 'https://example.com/apex-1.0.11.exe' }, admin());
    assertEq(mixed.body.sent.length, 1, 'mixed sent count');
    assertEq(mixed.body.sent[0].username, 'eve', 'mixed sent eve');
    const reasons = {};
    mixed.body.skipped.forEach((s) => { reasons[s.username] = s.reason; });
    assertEq(reasons.nina, 'no_email', 'nina skipped no_email');
    assertEq(reasons.vera, 'not_verified', 'vera skipped not_verified');
    assertEq(reasons.ghost, 'not_found', 'ghost skipped not_found');
    // One send failure must not fail the batch.
    const failBatch = await call(envWithResend, 'POST', '/team/notify-update', { usernames: ['eve', 'failu', 'carol'], version: '1.0.11', downloadUrl: 'https://example.com/apex-1.0.11.exe' }, admin());
    assertEq(failBatch.status, 200, 'failure batch status');
    assertEq(failBatch.body.sent.length, 2, 'failure batch sent count');
    assert(failBatch.body.sent.some((s) => s.username === 'eve'), 'eve still sent after failure');
    assert(failBatch.body.sent.some((s) => s.username === 'carol'), 'carol still sent after failure');
    assertEq(failBatch.body.skipped.length, 1, 'failure batch skipped count');
    assertEq(failBatch.body.skipped[0].username, 'failu', 'failu skipped');
    assertEq(failBatch.body.skipped[0].reason, 'send_failed', 'failu reason send_failed');
  });

  // 31. /team/approved returns email + emailVerified per member.
  await test('follow-up #3: /team/approved includes email + emailVerified', async () => {
    const a = await call(envWithResend, 'POST', '/team/approve', { username: 'carol' }, admin());
    assertEq(a.body.ok, true, 'carol approved');
    const r = await call(envWithResend, 'GET', '/team/approved', undefined, admin());
    assertEq(r.status, 200, 'approved status');
    assertEq(r.body.ok, true, 'approved ok');
    const byName = {};
    r.body.approved.forEach((m) => { byName[m.username] = m; });
    assert(byName.eve, 'eve in approved list');
    assertEq(byName.eve.email, 'eve@example.com', 'eve email field');
    assertEq(byName.eve.emailVerified, true, 'eve emailVerified field');
    assert(byName.carol, 'carol in approved list');
    assertEq(byName.carol.email, 'carol@example.com', 'carol email field');
    assertEq(byName.carol.emailVerified, true, 'carol emailVerified field');
  });

  console.log('\n' + passed + ' PASS, ' + failed + ' FAIL');
  if (failures.length) {
    console.log('Failures:\n- ' + failures.join('\n- '));
    process.exitCode = 1;
  }
}

main().catch((e) => {
  console.error('HARNESS ERROR: ' + (e && e.stack ? e.stack : e));
  process.exitCode = 1;
});
