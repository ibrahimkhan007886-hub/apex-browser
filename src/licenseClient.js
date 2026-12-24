// Apex Browser - Supabase License, Device Lock & Telemetry Client
const https = require('https');
const crypto = require('crypto');
const os = require('os');
const { execSync } = require('child_process');

const SUPABASE_URL = 'https://sdunkukisyjmkgbzqfbf.supabase.co';
const SUPABASE_KEY = 'sb_publishable_PAqIoYbFhWrIW75jotjNjw_6geqZaRB';

let cachedDeviceId = null;

function getHardwareDeviceId() {
  if (cachedDeviceId) return cachedDeviceId;
  let machineRaw = `${os.hostname()}|${os.platform()}|${os.arch()}|${(os.cpus()[0] && os.cpus()[0].model) || ''}`;
  if (process.platform === 'win32') {
    try {
      const reg = execSync('reg query "HKLM\\SOFTWARE\\Microsoft\\Cryptography" /v MachineGuid', {
        encoding: 'utf8',
        timeout: 3000
      });
      const m = reg.match(/MachineGuid\s+REG_SZ\s+([^\r\n]+)/i);
      if (m && m[1]) machineRaw = m[1].trim();
    } catch (_) {}
  }
  const hash = crypto.createHash('sha256').update(machineRaw).digest('hex').slice(0, 16).toUpperCase();
  cachedDeviceId = `APEX-${hash}`;
  return cachedDeviceId;
}

function callSupabaseRpc(fnName, bodyObj) {
  return new Promise((resolve) => {
    const payload = JSON.stringify(bodyObj || {});
    const url = new URL(`${SUPABASE_URL}/rest/v1/rpc/${fnName}`);
    const req = https.request(
      {
        hostname: url.hostname,
        path: url.pathname,
        method: 'POST',
        timeout: 8000,
        headers: {
          'Content-Type': 'application/json',
          'apikey': SUPABASE_KEY,
          'Authorization': `Bearer ${SUPABASE_KEY}`,
          'Content-Length': Buffer.byteLength(payload)
        }
      },
      (res) => {
        let data = '';
        res.on('data', (c) => (data += c));
        res.on('end', () => {
          try {
            const parsed = JSON.parse(data || '{}');
            if (res.statusCode >= 400) {
              resolve({ ok: false, error: parsed.message || `HTTP ${res.statusCode}` });
            } else {
              resolve(parsed);
            }
          } catch (_) {
            resolve({ ok: false, error: 'Invalid server response' });
          }
        });
      }
    );
    req.on('error', (err) => resolve({ ok: false, error: err.message }));
    req.on('timeout', () => {
      req.destroy();
      resolve({ ok: false, error: 'License server timeout' });
    });
    req.write(payload);
    req.end();
  });
}

async function sendTelemetryHeartbeat(appVersion) {
  const deviceId = getHardwareDeviceId();
  const osInfo = `${os.platform()} ${os.release()} (${os.arch()})`;
  return await callSupabaseRpc('apex_heartbeat', {
    p_device_id: deviceId,
    p_version: String(appVersion || '1.3.2'),
    p_os: osInfo
  });
}

async function verifyLicenseKey(licenseKey, appVersion) {
  const key = String(licenseKey || '').trim();
  if (!key) return { ok: false, error: 'Enter a license key.' };
  const deviceId = getHardwareDeviceId();
  return await callSupabaseRpc('apex_activate_license', {
    p_license_key: key,
    p_device_id: deviceId,
    p_version: String(appVersion || '1.3.2')
  });
}

module.exports = {
  getHardwareDeviceId,
  sendTelemetryHeartbeat,
  verifyLicenseKey
};
