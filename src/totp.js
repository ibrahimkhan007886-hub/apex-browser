// Apex Browser - Built-in 2FA (TOTP RFC 6238) Authenticator
// Generates 6-digit Google/YouTube/Facebook 2FA codes locally from a Base32 secret.

const crypto = require('crypto');

const BASE32_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';

function base32ToBuffer(secret) {
  const clean = String(secret || '')
    .toUpperCase()
    .replace(/[\s=-]+/g, '');
  let bits = '';
  for (const ch of clean) {
    const val = BASE32_ALPHABET.indexOf(ch);
    if (val === -1) throw new Error('Invalid Base32 2FA secret key');
    bits += val.toString(2).padStart(5, '0');
  }
  const bytes = [];
  for (let i = 0; i + 8 <= bits.length; i += 8) {
    bytes.push(parseInt(bits.slice(i, i + 8), 2));
  }
  return Buffer.from(bytes);
}

function generateTOTP(secret, stepSeconds = 30) {
  const key = base32ToBuffer(secret);
  const nowSec = Math.floor(Date.now() / 1000);
  const counter = Math.floor(nowSec / stepSeconds);
  const remaining = stepSeconds - (nowSec % stepSeconds);

  const buf = Buffer.alloc(8);
  buf.writeUInt32BE(Math.floor(counter / 0x100000000), 0);
  buf.writeUInt32BE(counter >>> 0, 4);

  const hmac = crypto.createHmac('sha1', key).update(buf).digest();
  const offset = hmac[hmac.length - 1] & 0x0f;
  const binCode =
    ((hmac[offset] & 0x7f) << 24) |
    ((hmac[offset + 1] & 0xff) << 16) |
    ((hmac[offset + 2] & 0xff) << 8) |
    (hmac[offset + 3] & 0xff);

  const code = String(binCode % 1000000).padStart(6, '0');
  return { code, remaining };
}

module.exports = { generateTOTP };
