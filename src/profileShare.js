// Apex Browser - Encrypted Profile Share (.apexprofile) & Trust Score Calculator
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

function deriveKey(password, salt) {
  return crypto.scryptSync(String(password), salt, 32);
}

function exportEncryptedProfile(profile, password, cookies = []) {
  if (!password || String(password).length < 4) {
    throw new Error('Password must be at least 4 characters.');
  }
  const salt = crypto.randomBytes(16);
  const iv = crypto.randomBytes(12);
  const key = deriveKey(password, salt);

  const payload = JSON.stringify({
    format: 'apex-profile-v1',
    exportedAt: new Date().toISOString(),
    profile: {
      ...profile,
      pinned: false,
      disabled: false
    },
    cookies
  });

  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const encrypted = Buffer.concat([cipher.update(payload, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();

  return JSON.stringify({
    magic: 'APEX_ENC_V1',
    salt: salt.toString('hex'),
    iv: iv.toString('hex'),
    tag: tag.toString('hex'),
    data: encrypted.toString('base64')
  }, null, 2);
}

function importEncryptedProfile(rawFileContent, password) {
  const pkg = JSON.parse(rawFileContent);
  if (pkg.magic !== 'APEX_ENC_V1') {
    throw new Error('Invalid .apexprofile file.');
  }
  const salt = Buffer.from(pkg.salt, 'hex');
  const iv = Buffer.from(pkg.iv, 'hex');
  const tag = Buffer.from(pkg.tag, 'hex');
  const key = deriveKey(password, salt);

  const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv);
  decipher.setAuthTag(tag);
  const decrypted = Buffer.concat([
    decipher.update(Buffer.from(pkg.data, 'base64')),
    decipher.final()
  ]).toString('utf8');

  const parsed = JSON.parse(decrypted);
  if (parsed.format !== 'apex-profile-v1' || !parsed.profile) {
    throw new Error('Corrupted profile payload.');
  }
  return parsed;
}

function calculateTrustScore(profile, proxyCheckRes) {
  let score = 40; // Base anti-detect browser score
  const checks = [];

  if (profile.webrtcMode !== 'real') {
    score += 15;
    checks.push({ label: 'WebRTC Protection', ok: true, detail: profile.webrtcMode || 'altered' });
  } else {
    checks.push({ label: 'WebRTC Protection', ok: false, detail: 'Real IP can leak' });
  }

  const noise = profile.fingerprint?.noise || {};
  const noiseCount = ['canvas', 'webglImage', 'audioContext', 'clientRects'].filter((k) => noise[k] !== false).length;
  if (noiseCount >= 3) {
    score += 20;
    checks.push({ label: 'Hardware Fingerprint Noise', ok: true, detail: `${noiseCount}/4 active` });
  } else {
    score += noiseCount * 4;
    checks.push({ label: 'Hardware Fingerprint Noise', ok: false, detail: `Only ${noiseCount}/4 active` });
  }

  if (profile.proxy && proxyCheckRes) {
    if (proxyCheckRes.ok) {
      score += 25;
      checks.push({ label: 'Proxy & GeoIP Match', ok: true, detail: `${proxyCheckRes.ip} (${proxyCheckRes.country}, ${proxyCheckRes.ping}ms)` });
    } else {
      checks.push({ label: 'Proxy & GeoIP Match', ok: false, detail: proxyCheckRes.error || 'Proxy failed' });
    }
  } else {
    score += 10;
    checks.push({ label: 'Proxy Status', ok: false, detail: 'No proxy (Direct IP)' });
  }

  return {
    score: Math.min(100, score),
    grade: score >= 85 ? 'EXCELLENT' : score >= 65 ? 'GOOD' : 'NEEDS_IMPROVEMENT',
    checks
  };
}

module.exports = {
  exportEncryptedProfile,
  importEncryptedProfile,
  calculateTrustScore
};
