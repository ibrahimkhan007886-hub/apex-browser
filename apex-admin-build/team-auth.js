// TEAM LOGIN — Option 2 (self-register + Admin approval).
// Main process ONLY (Node crypto). Renderer never sees hashes/salts.
// Passwords are NEVER stored in plain text, never logged, never sent to
// telemetry. Stored record: {username, name, passwordHash, salt, status,
// createdAt, updatedAt}. Hash = crypto.scrypt(password, salt, 64),
// salt = per-user random 16 bytes (hex). Compare via timingSafeEqual.
// electron-store keys used: teamUsers, teamSession, teamPendingQueue,
// teamApprovedCache. `store` here is the electron-store instance passed
// in from main.js (same shape: get(key, fallback) / set(key, val)).
const crypto = require('crypto');

const USERNAME_RE = /^[a-z0-9._-]{3,32}$/;
// R40-LOGIN9 — signup/forgot Gmail format (shared helper; renderer also
// validates client-side with the same pattern). Never logs an address.
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
function validateTeamEmail(email) { return EMAIL_RE.test(String(email || '').trim()); }
const HASH_BYTES = 64; // scrypt output length (128 hex chars)
const SALT_BYTES = 16; // per-user random salt (32 hex chars)

function normalizeUsername(u) { return String(u || '').trim().toLowerCase(); }

function validateSignup(name, username, password) {
  var n = String(name || '').trim();
  var u = normalizeUsername(username);
  var p = String(password || '');
  if (!n) return 'Naam likhiye';
  if (n.length > 60) return 'Naam 60 characters se zyada nahi ho sakta';
  if (!USERNAME_RE.test(u)) return 'Username 3-32 characters: sirf a-z, 0-9, . _ -';
  if (p.length < 6) return 'Password kam se kam 6 characters ka ho';
  return null;
}

function hashPassword(password, saltHex) {
  var salt = saltHex || crypto.randomBytes(SALT_BYTES).toString('hex');
  var hash = crypto.scryptSync(String(password), Buffer.from(salt, 'hex'), HASH_BYTES).toString('hex');
  return { salt: salt, passwordHash: hash };
}

function verifyPassword(password, saltHex, passwordHashHex) {
  try {
    if (typeof saltHex !== 'string' || typeof passwordHashHex !== 'string') return false;
    if (!/^[0-9a-f]{32}$/.test(saltHex) || !/^[0-9a-f]{128}$/.test(passwordHashHex)) return false;
    var derived = crypto.scryptSync(String(password), Buffer.from(saltHex, 'hex'), HASH_BYTES);
    var expected = Buffer.from(passwordHashHex, 'hex');
    if (derived.length !== expected.length) return false;
    return crypto.timingSafeEqual(derived, expected);
  } catch (e) { return false; }
}

function getUsers(store) {
  var u = store.get('teamUsers', {});
  return (u && typeof u === 'object' && !Array.isArray(u)) ? u : {};
}
function setUsers(store, users) { store.set('teamUsers', users); }
function publicUser(rec) {
  if (!rec) return null;
  return { username: rec.username, name: rec.name, status: rec.status, createdAt: rec.createdAt, updatedAt: rec.updatedAt || null };
}
function getQueue(store) {
  var q = store.get('teamPendingQueue', []);
  return Array.isArray(q) ? q : [];
}
function setQueue(store, q) { store.set('teamPendingQueue', q); }
function queueUpsert(store, rec) {
  var q = getQueue(store).filter(function (r) { return r && r.username !== rec.username; });
  q.push({ username: rec.username, name: rec.name, email: rec.email || '', passwordHash: rec.passwordHash, salt: rec.salt, createdAt: rec.createdAt });
  setQueue(store, q);
}
function queueRemove(store, username) {
  setQueue(store, getQueue(store).filter(function (r) { return r && r.username !== username; }));
}
function getApprovedCache(store) {
  var c = store.get('teamApprovedCache', []);
  return Array.isArray(c) ? c : [];
}
function cacheApprove(store, username, name) {
  var c = getApprovedCache(store).filter(function (r) { return r && r.username !== username; });
  c.push({ username: username, name: name || username, approvedAt: new Date().toISOString() });
  store.set('teamApprovedCache', c);
}
function cacheRemove(store, username) {
  store.set('teamApprovedCache', getApprovedCache(store).filter(function (r) { return r && r.username !== username; }));
}

// R40-PROF9 — Team Profile (Round 40, v1.0.11, Settings last item, Team only UI).
// Local profile store: the member's own record in electron-store (teamUsers).
// Name/avatar/email live here first and are never lost if the Worker is
// unreachable; the Worker sync happens in main.js (fail-soft). The avatar is
// a data URL stored ONLY on this PC — there is no avatar storage on the
// Worker, so it is never sent anywhere. No password, hash, or OTP is ever
// written here.
function getProfile(store, username) {
  var u = normalizeUsername(username);
  var users = getUsers(store);
  var rec = users[u];
  if (!rec) return { ok: false, error: 'user_not_found' };
  return { ok: true, profile: { username: rec.username, name: rec.name || rec.username, email: rec.email || '', emailVerified: !!rec.emailVerified, avatar: rec.avatar || '' } };
}

// Change the display name locally (1-60 chars). Also updates the session
// name and the approved-cache name so the header/logout button stays in sync.
function updateProfileName(store, username, name) {
  var u = normalizeUsername(username);
  var n = String(name || '').trim();
  if (!n) return { ok: false, error: 'Enter a name' };
  if (n.length > 60) return { ok: false, error: 'Name must be 60 characters or less' };
  var users = getUsers(store);
  var rec = users[u];
  if (!rec) return { ok: false, error: 'user_not_found' };
  rec.name = n;
  rec.updatedAt = new Date().toISOString();
  users[u] = rec;
  setUsers(store, users);
  if (rec.status === 'approved') { try { cacheApprove(store, rec.username, n); } catch (e) {} }
  try {
    var s = getSession(store);
    if (s && s.username === u) store.set('teamSession', { username: s.username, name: n, loggedInAt: s.loggedInAt || new Date().toISOString() });
  } catch (e) {}
  return { ok: true, username: u, name: n };
}

// Mark a Gmail verified AND store it: the Worker just verified this exact
// address with an OTP code, so the flag and the address are saved together.
// (The old setEmailVerified only flips the flag; a verify for a NEW address
// must also move the stored address, otherwise set-email could never prove
// which address was verified.)
function setVerifiedEmail(store, username, email) {
  var u = normalizeUsername(username);
  var em = String(email || '').trim().toLowerCase().slice(0, 100);
  if (!validateTeamEmail(em)) return false;
  var users = getUsers(store);
  if (!users[u]) return false;
  users[u].email = em;
  users[u].emailVerified = true;
  users[u].updatedAt = new Date().toISOString();
  setUsers(store, users);
  return true;
}

// Store a profile photo locally only (data URL, images only, ~750 KB max).
// Never sent to the Worker — there is no avatar storage server-side.
function setProfileAvatar(store, username, dataUrl) {
  var u = normalizeUsername(username);
  var d = String(dataUrl || '');
  if (!/^data:image\/(png|jpeg|gif|webp);base64,/.test(d)) return { ok: false, error: 'Pick an image file (PNG, JPG, GIF or WebP)' };
  if (d.length > 1000000) return { ok: false, error: 'Photo is too large — pick a smaller image (under ~750 KB)' };
  var users = getUsers(store);
  if (!users[u]) return { ok: false, error: 'user_not_found' };
  users[u].avatar = d;
  users[u].updatedAt = new Date().toISOString();
  setUsers(store, users);
  return { ok: true, username: u };
}

// R40-LOGIN9 — mark the stored Gmail verified (after Worker OTP verify).
function setEmailVerified(store, username) {
  var u = normalizeUsername(username);
  var users = getUsers(store);
  if (!users[u]) return false;
  users[u].emailVerified = true;
  users[u].updatedAt = new Date().toISOString();
  setUsers(store, users);
  return true;
}

// R40-LOGIN9 — set a new password locally (after the Worker verified the
// reset OTP). Re-hashes with a fresh salt; plain password never stored.
function updatePassword(store, username, newPassword) {
  var u = normalizeUsername(username);
  var p = String(newPassword || '');
  if (p.length < 6) return { ok: false, error: 'Password kam se kam 6 characters ka ho' };
  var users = getUsers(store);
  if (!users[u]) return { ok: false, error: 'User nahi mila' };
  var h = hashPassword(p);
  users[u].passwordHash = h.passwordHash;
  users[u].salt = h.salt;
  users[u].updatedAt = new Date().toISOString();
  setUsers(store, users);
  return { ok: true, username: u };
}

// R40-LOGIN9 — store a hash+salt pair directly (forgot-password reset: the
// hash sent to the Worker IS the hash stored locally, so both sides agree).
// Rejects anything that is not a 128-hex scrypt hash + 32-hex salt.
function setPasswordHash(store, username, passwordHash, salt) {
  var u = normalizeUsername(username);
  if (typeof passwordHash !== 'string' || !/^[0-9a-f]{128}$/.test(passwordHash)) return false;
  if (typeof salt !== 'string' || !/^[0-9a-f]{32}$/.test(salt)) return false;
  var users = getUsers(store);
  if (!users[u]) return false;
  users[u].passwordHash = passwordHash;
  users[u].salt = salt;
  users[u].updatedAt = new Date().toISOString();
  setUsers(store, users);
  return true;
}

// R40-LOGIN9 — auto-login after approval: only ever called for a user whose
// record already exists on THIS PC (created here at signup) and whose Worker
// status is approved (checked in main.js). Sets status approved + session.
function setApprovedAndSession(store, username) {
  var u = normalizeUsername(username);
  var users = getUsers(store);
  var rec = users[u];
  if (!rec) return null;
  rec.status = 'approved';
  rec.updatedAt = new Date().toISOString();
  users[u] = rec;
  setUsers(store, users);
  cacheApprove(store, rec.username, rec.name);
  var session = { username: rec.username, name: rec.name, loggedInAt: new Date().toISOString() };
  store.set('teamSession', session);
  return { username: rec.username, name: rec.name };
}

// Sign Up: creates a PENDING user. Duplicate username (any status) is rejected.
function signup(store, args) {
  var name = String((args && args.name) || '').trim();
  var username = normalizeUsername(args && args.username);
  var password = String((args && args.password) || '');
  var email = String((args && args.email) || '').trim().toLowerCase().slice(0, 100);
  var err = validateSignup(name, username, password);
  if (err) return { ok: false, error: err };
  if (email && !validateTeamEmail(email)) return { ok: false, error: 'Enter a valid Gmail address' };
  var users = getUsers(store);
  if (users[username]) return { ok: false, error: 'Ye username pehle se hai' };
  var h = hashPassword(password);
  var now = new Date().toISOString();
  var rec = { username: username, name: name.slice(0, 60), email: email, emailVerified: false, passwordHash: h.passwordHash, salt: h.salt, status: 'pending', createdAt: now, updatedAt: now };
  users[username] = rec;
  setUsers(store, users);
  queueUpsert(store, rec);
  return { ok: true, status: 'pending', user: publicUser(rec) };
}

// Login: approved + hash match -> sets teamSession. Pending -> pending status.
// Unknown username and wrong password give the SAME generic error.
function login(store, args) {
  var username = normalizeUsername(args && args.username);
  var password = String((args && args.password) || '');
  var users = getUsers(store);
  var rec = users[username];
  if (!rec) return { ok: false, error: 'Username ya password galat hai' };
  if (rec.status === 'pending') return { ok: false, status: 'pending', error: 'Apka approval ke liye gaya hai — Admin approve karenge, phir aap login kar sakenge.' };
  if (rec.status !== 'approved') return { ok: false, error: 'Username ya password galat hai' };
  if (!verifyPassword(password, rec.salt, rec.passwordHash)) return { ok: false, error: 'Username ya password galat hai' };
  var session = { username: rec.username, name: rec.name, loggedInAt: new Date().toISOString() };
  store.set('teamSession', session);
  cacheApprove(store, rec.username, rec.name);
  return { ok: true, user: { username: rec.username, name: rec.name } };
}

function getSession(store) {
  var s = store.get('teamSession', null);
  if (!s || typeof s !== 'object' || !s.username) return null;
  return { username: String(s.username), name: String(s.name || s.username), loggedInAt: String(s.loggedInAt || '') };
}
function logout(store) { store.set('teamSession', null); return { ok: true }; }

// Admin: pending list (name/username/requestedAt only — never hashes).
function listPending(store) {
  var users = getUsers(store);
  return Object.keys(users).map(function (k) { return users[k]; })
    .filter(function (r) { return r && r.status === 'pending'; })
    .sort(function (a, b) { return String(a.createdAt || '').localeCompare(String(b.createdAt || '')); })
    .map(function (r) { return { name: r.name, username: r.username, requestedAt: r.createdAt }; });
}

// Admin: approved list (name/username/approvedAt only — never hashes).
function listApproved(store) {
  var users = getUsers(store);
  return Object.keys(users).map(function (k) { return users[k]; })
    .filter(function (r) { return r && r.status === 'approved'; })
    .sort(function (a, b) { return String(b.updatedAt || b.createdAt || '').localeCompare(String(a.updatedAt || a.createdAt || '')); })
    .map(function (r) { return { name: r.name, username: r.username, approvedAt: r.updatedAt || r.createdAt, createdAt: r.createdAt, email: r.email || '', emailVerified: !!r.emailVerified }; }); /* R40-NOTIFY10: email + emailVerified carried so Admin Notify Members can filter to verified-Gmail members only (never hashes) */
}

function approve(store, username) {
  var u = normalizeUsername(username);
  var users = getUsers(store);
  var rec = users[u];
  if (!rec) return { ok: false, error: 'User nahi mila' };
  if (rec.status === 'approved') { queueRemove(store, u); return { ok: true, user: publicUser(rec), alreadyApproved: true }; }
  rec.status = 'approved';
  rec.updatedAt = new Date().toISOString();
  users[u] = rec;
  setUsers(store, users);
  queueRemove(store, u);
  cacheApprove(store, rec.username, rec.name);
  return { ok: true, user: publicUser(rec) };
}

function reject(store, username) {
  var u = normalizeUsername(username);
  var users = getUsers(store);
  if (!users[u]) return { ok: false, error: 'User nahi mila' };
  delete users[u];
  setUsers(store, users);
  queueRemove(store, u);
  cacheRemove(store, u);
  return { ok: true, username: u };
}

// Admin: remove an APPROVED member — record deleted (same as reject), so
// they can no longer log in. They may sign up again from scratch.
function revoke(store, username) {
  var u = normalizeUsername(username);
  var users = getUsers(store);
  if (!users[u]) return { ok: false, error: 'User nahi mila' };
  delete users[u];
  setUsers(store, users);
  queueRemove(store, u);
  cacheRemove(store, u);
  return { ok: true, status: 'revoked', username: u };
}

// Manual import (Admin): merge pending records exported from a Team PC
// (team-pending-export.json). Records without a valid hash+salt are skipped
// — an approval without a hash can never log in, so it must not be listed.
function importPending(store, records) {
  var imported = 0, skipped = 0;
  if (!Array.isArray(records)) return { ok: false, error: 'Import data galat hai' };
  var users = getUsers(store);
  records.forEach(function (r) {
    if (!r || typeof r !== 'object') { skipped++; return; }
    var u = normalizeUsername(r.username);
    var n = String(r.name || '').trim().slice(0, 60);
    if (!USERNAME_RE.test(u) || !n) { skipped++; return; }
    if (typeof r.passwordHash !== 'string' || !/^[0-9a-f]{128}$/.test(r.passwordHash)) { skipped++; return; }
    if (typeof r.salt !== 'string' || !/^[0-9a-f]{32}$/.test(r.salt)) { skipped++; return; }
    if (users[u]) { skipped++; return; }
    var now = new Date().toISOString();
    var rec = { username: u, name: n, passwordHash: r.passwordHash, salt: r.salt, status: 'pending', createdAt: (typeof r.createdAt === 'string' && r.createdAt) ? r.createdAt : now, updatedAt: now };
    users[u] = rec;
    queueUpsert(store, rec);
    imported++;
  });
  setUsers(store, users);
  return { ok: true, imported: imported, skipped: skipped };
}

// Worker-approved user record (from /team/login success): store locally so
// the member stays logged in / can log in again on this PC.
function saveApprovedFromWorker(store, rec) {
  if (!rec || !USERNAME_RE.test(normalizeUsername(rec.username))) return false;
  if (typeof rec.passwordHash !== 'string' || !/^[0-9a-f]{128}$/.test(rec.passwordHash)) return false;
  if (typeof rec.salt !== 'string' || !/^[0-9a-f]{32}$/.test(rec.salt)) return false;
  var users = getUsers(store);
  var now = new Date().toISOString();
  users[normalizeUsername(rec.username)] = {
    username: normalizeUsername(rec.username), name: String(rec.name || '').slice(0, 60) || normalizeUsername(rec.username),
    passwordHash: rec.passwordHash, salt: rec.salt, status: 'approved',
    createdAt: rec.createdAt || now, updatedAt: now,
  };
  setUsers(store, users);
  return true;
}

module.exports = {
  USERNAME_RE: USERNAME_RE,
  normalizeUsername: normalizeUsername,
  validateSignup: validateSignup,
  validateTeamEmail: validateTeamEmail,
  getProfile: getProfile,
  updateProfileName: updateProfileName,
  setVerifiedEmail: setVerifiedEmail,
  setProfileAvatar: setProfileAvatar,
  setEmailVerified: setEmailVerified,
  updatePassword: updatePassword,
  setPasswordHash: setPasswordHash,
  setApprovedAndSession: setApprovedAndSession,
  hashPassword: hashPassword,
  verifyPassword: verifyPassword,
  getUsers: getUsers,
  getQueue: getQueue,
  getSession: getSession,
  signup: signup,
  login: login,
  logout: logout,
  listPending: listPending,
  listApproved: listApproved,
  approve: approve,
  reject: reject,
  revoke: revoke,
  importPending: importPending,
  saveApprovedFromWorker: saveApprovedFromWorker,
  cacheApprove: cacheApprove,
};
