# APEX AI MEDIA — Worker v4.3 notes (Round 40, team-otp)

Worker file: `~/workspace/your_files/apex-telemetry-worker-v4.3.js` (1043 lines,
`node --check` as `.mjs` passes). Baseline: v4.2, all v4.2 behaviour intact
(safeGetJson, 5-min in-memory list cache per prefix, stale-cache fallback on
list failure, cache invalidated on approve/reject/revoke, single-record reads).
Tests: `~/workspace/apex-agents/team-otp/test.js` — **31 PASS, 0 FAIL**
(standalone `node test.js`, loads the real worker file with a mock KV + mock
Resend fetch). Deploy script (NOT run): `/tmp/deploy-worker-v43.py`.
NOT deployed — deployment is a parent step.

## Endpoint contract (new in v4.3)

### GET /team/pending-meta
- 200 `{ ok:true, seq, pendingCount, lastSignupAt, lastChangeAt }`.
- SINGLE KV read only — never a list op. Reads one record `team:meta`,
  created if missing (`{seq:0, pendingCount:0, lastSignupAt:null,
  lastChangeAt:<now>}`).
- `seq` +1 on EVERY signup, approve, reject and revoke. `pendingCount` is
  maintained incrementally on those events (never computed by listing).
  `lastSignupAt` updates on every signup; `lastChangeAt` on every event.
- No admin gate (counts only, no PII) — Admin polls this instead of listing.

### POST /team/send-otp `{ username, email, purpose? }`
- `purpose` `'signup'` (default), `'reset'` or `'profile'` (follow-up #1).
  Unknown purpose → 400 `'invalid_purpose'`. Server-side email validation.
- Rate limits: max **5 sends per email per hour**, max **3 per username per
  hour** (KV counters, 1 h TTL). Over the limit → 429 `{ok:false,
  error:'rate_limited'}`.
- Random 6-digit OTP stored server-side ONLY in KV `otp:<email>` as
  `{ code, purpose, username, expiresAt, attempts:0 }`, KV TTL **600 s**
  (10 min). The code is NEVER returned in a response and NEVER logged.
- Email via Resend: `POST https://api.resend.com/emails`, `Authorization:
  Bearer <env.RESEND_API_KEY>`, from `APEX AI MEDIA
  <onboarding@resend.dev>`, to the email, subject `Your APEX AI MEDIA
  verification code`, plain-text body with the code + 10-minute expiry note.
- Missing/empty `RESEND_API_KEY` → **503** `{ok:false,
  error:'email_not_configured'}` (not 500, no crash). Resend non-2xx/network
  failure → 502 `{ok:false, error:'email_send_failed'}` and the stored OTP
  is removed (a code the user never received must not linger).

### POST /team/verify-otp `{ username, email, code, purpose? }`
- Missing/expired record → 400 `'otp_expired'`. Wrong code → `attempts`+1;
  at 5 wrong attempts the record is deleted → `'otp_too_many_attempts'`,
  else `'otp_wrong'`. Wrong username also counts as wrong.
- **Purpose rule (follow-up #1):** a supplied `purpose` must match the
  stored OTP purpose (else `'otp_wrong'`); unknown purpose → 400
  `'invalid_purpose'`. **No purpose supplied → purpose is NOT enforced.**
  This is deliberate, not an oversight: the Team/Admin app's
  `team-verify-otp` IPC forwards `{username, email, code}` with NO purpose
  (`apex-freeze-20261126-r40/admin/main.js`), while `team-send-otp` DOES
  forward `purpose:'profile'` for the Profile flow — enforcing a default
  `'signup'` here would make every profile verification fail with
  `'otp_wrong'`. `/team/reset-password` always passes `'reset'` explicitly,
  so reset OTPs stay strict. If the app is ever changed to forward the
  purpose on verify, the strict path already works (tested).
- Success: OTP deleted, verified marker `verified:<email>` =
  `{ username, at }` set with TTL **30 minutes**; returns `{ok:true}`.

### POST /team/signup — extended (not rewritten)
- Same fields as before (`name`, `username`, `passwordHash`, `salt`);
  plain `password` field still rejected.
- **Gmail is OPTIONAL (user correction 2026-11-28, supersedes the
  mandatory-email rule):** missing or blank email → signup completes
  exactly as before (no email stored, no verification required). A
  PROVIDED email must be valid (else 400 `'email_required'`) AND verified
  (else 400 `'email_not_verified'`); on success it is stored with
  `emailVerified:true`.
- `name` (full name) was already accepted and stored on the record
  (follow-up #2 — verified, no code change needed): missing name → 400
  `'Name required.'`, unchanged.
- On success: pending record created exactly as before, marker consumed
  (deleted) when an email was given, `team:meta` updated (seq+1,
  pendingCount+1, lastSignupAt/lastChangeAt = now).

### POST /team/update-profile `{ username, name, passwordHash }` (follow-up #1)
- Verifies `passwordHash` against the stored hash with the same
  constant-time compare login uses; unknown user or mismatch → 404
  `{ok:false, status:'not-found'}` (same as login, never leaks which).
  Missing/blank name → 400 `'Name required.'`.
- On success updates the stored name (and the pending copy, if one
  exists). Does NOT touch `team:meta`.

### POST /team/set-email `{ username, email, passwordHash }` (follow-up #1)
- Verifies the hash as above (else 404 `'not-found'`); invalid email → 400
  `'email_required'`; requires a live verified marker for that
  email+username (from verify-otp, purpose `'profile'`), else 400
  `'email_not_verified'`.
- On success stores `email` + `emailVerified:true` (and on the pending
  copy, if one exists) and consumes the marker. This is how
  already-logged-in members add/verify a Gmail later (Profile section)
  without re-signing up — and how old accounts get an email so
  forgot-password can work for them.

### POST /team/change-password `{ username, currentPasswordHash, newPasswordHash, newSalt }` (follow-up #4)
- Verifies `currentPasswordHash` against the stored hash with the same
  constant-time compare login uses; unknown user or mismatch → 404
  `{ok:false, status:'not-found'}` (same as login, never leaks which).
- `newPasswordHash` must be 128 hex chars, `newSalt` 32 hex chars, else
  400. Any plain-text field (`password` / `newPassword` /
  `currentPassword`) → 400 (never accepted, same rule as signup/login).
- On success replaces the stored `passwordHash` + `salt` (name / email /
  `emailVerified` untouched; pending copy updated too if one exists).
  Does NOT touch `team:meta`.

### POST /team/notify-update `{ usernames, version, downloadUrl }` (follow-up #3)
- **ADMIN ONLY** — same `x-apex-admin-key` check as approve/reject
  (`isAdmin`); wrong/missing key → 401, never sends.
- `version` + `downloadUrl` come from the Admin app in the request —
  NEVER hardcoded in the Worker. `version` required (else 400
  `'version_required'`); `downloadUrl` must be `https://…` (else 400
  `'downloadUrl_required'`). Max **50** usernames per call (else 400
  `'too_many_usernames'`); empty/missing list → 400 `'usernames_required'`.
  Duplicate usernames in one call are deduped silently.
- Sends ONLY to members with a stored email AND `emailVerified:true`.
  Everyone else is skipped silently and listed in `skipped`:
  `'no_email'` / `'not_verified'` / `'not_found'`. Resend, same sender;
  missing key → 503 `'email_not_configured'` (checked before any send).
- One send failure → that member skipped as `'send_failed'`, the rest
  continue — never fail the whole batch on one address.
- Email: subject `APEX AI MEDIA update available: version <version>`,
  plain-text body with the new version number + "open the app to update"
  + the download link (all from the request body).
- Sent status recorded per member in KV `notify:<version>:<username>` =
  `{ sentAt, email }` and returned. Response:
  `{ ok:true, sent:[{username, email, sentAt}], skipped:[{username, reason}] }`.

### GET /team/approved — email fields (follow-up #3)
- Each member now also returns `email` (`''` when none stored) and
  `emailVerified` (`true` only when verified). Read-only addition; the
  Admin UI filters on them for Notify Members. No behaviour change.

### POST /team/forgot-password `{ username, email }`
- Unknown username → 404 `'user_not_found'`. Stored email missing or !=
  given email → 400 `'email_mismatch'`. Otherwise reuses the send-otp path
  with purpose `'reset'` (same rate limits, same 503 when unconfigured).

### POST /team/reset-password `{ username, email, code, passwordHash, salt }`
- Verifies the OTP exactly like `/team/verify-otp` but purpose `'reset'`
  (a signup-purpose OTP gives `'otp_wrong'`). On success the stored
  `passwordHash`+`salt` are replaced with the SAME scheme signup/login use,
  and the OTP record is deleted.
- **Field-name note:** the task text says `newPassword`, but a plain-text
  password CANNOT be accepted here — signup/login reject plain passwords
  and the Worker cannot scrypt-hash (no scrypt in Workers; WebCrypto has
  no scrypt). The app must hash client-side exactly as signup does and
  send `passwordHash` (128 hex) + `salt` (32 hex). A plain `password` /
  missing-hash body gets 400 (`'passwordHash must be 128 hex chars…'`).

### Meta updates on existing handlers
- Approve: seq+1, pendingCount−1 if the user was pending. Reject: seq+1,
  pendingCount−1 if pending. Revoke: seq+1, pendingCount unchanged when
  removing an approved member (they were never counted as pending),
  −1 if the record was still pending. `pendingCount` is clamped at 0.

## Meta-record shape

KV key `team:meta`:
```json
{ "seq": 0, "pendingCount": 0, "lastSignupAt": null, "lastChangeAt": "<ISO>" }
```

## Password-storage scheme (found in the existing code, verbatim)

- Signup stores `passwordHash` + `salt` on the user record
  (`team:user:<username>`): `passwordHash` must match `/^[0-9a-f]{128}$/`
  (scrypt, 64 bytes, hex-encoded) and `salt` must match
  `/^[0-9a-f]{32}$/` (16 random bytes, hex-encoded). Hashing is done
  **client-side** (the app scrypt-hashes the typed password with the salt);
  the Worker only stores and compares. Login compares server-side with a
  constant-time hex compare (`hexEqual`); unknown user and wrong password
  both return status `'not-found'`. **Plain-text passwords are never
  accepted or stored** — any `password` field in signup/login/reset
  requests is rejected with 400. Reset-password replaces `passwordHash`
  and `salt` with the same 128-hex/32-hex values; nothing else changed.

## Resend setup

- Free tier: **100 emails/day**, 3,000/month (resend.com free plan).
  OTP traffic is tiny (a few sends per signup/reset), well inside it.
  **Notify-update is the heavy user: one email per verified member per
  notify call.** A team bigger than ~100 verified members exceeds the
  free daily cap in a single notify — the Worker has no queue/retry, so
  members past the cap get `send_failed` that call (recorded as skipped,
  not retried). If the team grows past ~100, either notify in batches
  across days or upgrade Resend / verify a domain (paid tiers raise the
  cap). Recorded honestly: no batching was built into this endpoint.
- **Sender (LOCKED 2026-11-28, user decision):** exactly
  `APEX AI MEDIA <onboarding@resend.dev>` — display name "APEX AI MEDIA",
  Resend's default onboarding address, until the user verifies his own
  domain. No invented domain. The same sender is used for OTP and
  notify-update emails. The key comes ONLY from `env.RESEND_API_KEY`.
- Get a key: resend.com → API Keys → create one. The default sender
  `onboarding@resend.dev` works without adding/verifying a domain
  (Resend test sender; sends only to the account owner's verified email
  on some plans — if delivery to arbitrary team emails fails, verify a
  domain in Resend and change the `from` address in the worker).
- Set the secret (key comes ONLY from `env.RESEND_API_KEY` — never a
  literal in the file, never a fallback demo key):
  - Dashboard: Workers & Pages → `apex-telemetry` → Settings →
    Variables → **Add secret** → name `RESEND_API_KEY`, value = the key.
  - Or CLI: `npx wrangler secret put RESEND_API_KEY` (in the worker dir).
- After setting the secret, redeploy is NOT needed for a secret change
  (secrets apply on next request), but verify with a live send-otp call.

## Deploy steps (parent step — NOT run by this worker)

1. Set the `RESEND_API_KEY` secret (above).
2. Run `/tmp/deploy-worker-v43.py` (multipart FormData PUT, same account
   `803f41afe0fb718f1745e7b23de12779`, same KV binding `TELEMETRY_KV` →
   `60e7ffac6cae4f4e81c5aa34818a25e1`).
3. Verify live: `GET /` shows version `4.3`; `GET /team/pending-meta`
   returns seq/pendingCount; one live `send-otp` → email arrives.
4. Do NOT edit any Mr Agent checklist — the coordinator folds these notes
   into the round-40 checklist.

## Admin password-reset path — CHECKED, no endpoint built (follow-up #1.3)

Searched Worker v4.2 + v4.3 and the Admin app code
(`~/workspace/your_files/apex-admin-build/` and
`~/workspace/apex-freeze-20261126-r40/admin/` — main.js, team-auth.js,
preload.js, index.html).

**Finding: NO Admin password-reset mechanism exists for members without a
verified Gmail.** What exists:
- Worker `/team/forgot-password` + `/team/reset-password` (v4.3) — the
  member's OWN self-service reset, needs a stored verified Gmail.
- Admin app `team-reset-password` IPC
  (`apex-freeze-20261126-r40/admin/main.js:235`) — the SAME self-service
  flow for the person sitting at the Admin app's own login gate (their own
  username/email/OTP), NOT an admin resetting another member.
- Admin app IPC handlers are only: auth-status, signup, login, send/verify
  OTP, forgot/reset (self-service), auto-login, profile get/save-name/
  save-avatar/set-email, logout, approval-status, approvals-list,
  pending-meta, notify-info, notify-update, approve, reject,
  approved-list, revoke, approvals-import-file, admin-key get/save.
  No `team-admin-reset-password` or any handler that sets a member's
  password/hash. The older `apex-admin-build` has even fewer (no OTP or
  profile handlers at all).
- **Current fallback (unchanged): Admin removes the member
  (`/team/revoke`, Admin-only) and the member re-signs up.** No new
  endpoint was built for this — per the task (report only).

**Related:** old accounts with no stored email can now fix themselves
without re-signup: the logged-in member verifies a Gmail in the Profile
section (`send-otp` purpose `'profile'` → `verify-otp` → `set-email`),
after which forgot-password works for them. That is the intended path;
Admin does not set emails for members (no such endpoint).

## Honest gaps / known limits

- **Live Resend untested** — no key was available; the Resend call is
  covered only by the mock-fetch test (URL, auth header, to, subject,
  body asserted). First live send-otp after deploy is the real proof.
- **Notify-update + Resend free tier:** a team over ~100 verified
  members exceeds 100 emails/day in one notify; excess members get
  `send_failed`, no queue/retry. See Resend setup above.
- **Old accounts have no stored email**, so `/team/forgot-password`
  returns `'email_mismatch'` for them until the member adds one via
  Profile → `set-email` (verified by OTP). No admin backfill exists.
- **Verify-otp purpose leniency:** no purpose supplied → purpose not
  enforced (see contract above). Deliberate compatibility with the app's
  verify-otp IPC; reset-password stays strict (always `'reset'`).
- **`pendingCount` is only accurate for events after v4.3 deploys.**
  Pre-existing pending users were never counted (no list-based backfill
  — a list would burn the free-tier list quota the v4.2 cache protects).
  If the count looks low right after deploy, that is why; it self-heals
  as new signups/approvals flow through.
- **Meta increments are read-modify-write, not atomic.** Two simultaneous
  signup/approve events can theoretically lose one `seq` increment.
  Acceptable for a poll-change signal; not a ledger.
- **Rate-limit counters are per KV key with a fixed 1 h TTL**, not a
  sliding window, and also read-modify-write (same race caveat).
- **Wrong-guess re-store preserves the original expiry** (remaining TTL
  recomputed), so guessing cannot extend an OTP's life.
- **Reset-password field name differs from the task text**
  (`passwordHash`+`salt` instead of plain `newPassword`) — see above.
  The Team app must hash client-side exactly as signup does.
- **Resend `onboarding@resend.dev` sender** may only deliver to the
  Resend account owner's email until a domain is verified — if team
  members don't receive codes, verify a domain in Resend first.
