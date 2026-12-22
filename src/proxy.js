// Apex Browser - Proxy Parser, GeoIP Checker & Local Fail-Closed Tunnel
const ProxyChain = require('proxy-chain');
const http = require('http');
const https = require('https');

function parseProxyString(raw) {
  if (!raw || typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;

  // Support protocol://user:pass@ip:port or ip:port:user:pass or ip:port
  let protocol = 'http';
  let rest = trimmed;
  if (rest.includes('://')) {
    const parts = rest.split('://');
    protocol = parts[0].toLowerCase();
    rest = parts[1];
  }

  if (rest.includes('@')) {
    const [auth, hostPort] = rest.split('@');
    const [username, password] = auth.split(':');
    const [host, port] = hostPort.split(':');
    return { protocol, host, port: Number(port), username: username || '', password: password || '' };
  }

  const segments = rest.split(':');
  if (segments.length >= 4) {
    return {
      protocol,
      host: segments[0],
      port: Number(segments[1]),
      username: segments[2],
      password: segments.slice(3).join(':')
    };
  } else if (segments.length === 2) {
    return {
      protocol,
      host: segments[0],
      port: Number(segments[1]),
      username: '',
      password: ''
    };
  }
  return null;
}

function buildUpstreamUrl(proxy) {
  if (!proxy || !proxy.host || !proxy.port) return null;
  const proto = proxy.protocol || 'http';
  if (proxy.username && proxy.password) {
    return `${proto}://${encodeURIComponent(proxy.username)}:${encodeURIComponent(proxy.password)}@${proxy.host}:${proxy.port}`;
  }
  return `${proto}://${proxy.host}:${proxy.port}`;
}

// Free GeoIP + Proxy Connectivity Check using proxy-chain local tunnel
async function checkProxy(proxy) {
  const upstreamUrl = buildUpstreamUrl(proxy);
  if (!upstreamUrl) {
    return { ok: false, error: 'Invalid proxy format. Use ip:port:username:password' };
  }

  let anonymizedUrl = null;
  const start = Date.now();
  try {
    anonymizedUrl = await ProxyChain.anonymizeProxy(upstreamUrl);
    const parsedLocal = new URL(anonymizedUrl);

    const geo = await new Promise((resolve, reject) => {
      const req = http.request(
        {
          host: parsedLocal.hostname,
          port: Number(parsedLocal.port),
          path: 'http://ip-api.com/json/?fields=status,message,country,countryCode,regionName,city,zip,isp,org,lat,lon,timezone,query',
          method: 'GET',
          timeout: 12000
        },
        (res) => {
          let data = '';
          res.on('data', (chunk) => (data += chunk));
          res.on('end', () => {
            try {
              const json = JSON.parse(data);
              resolve(json);
            } catch (e) {
              reject(new Error('Invalid GeoIP response'));
            }
          });
        }
      );
      req.on('timeout', () => {
        req.destroy();
        reject(new Error('Proxy connection timed out'));
      });
      req.on('error', (err) => reject(err));
      req.end();
    });

    const ping = Date.now() - start;
    if (geo && geo.status === 'success') {
      return {
        ok: true,
        ip: geo.query,
        country: geo.country,
        countryCode: geo.countryCode,
        region: geo.regionName,
        city: geo.city,
        zip: geo.zip || '',
        isp: geo.isp || geo.org || '',
        timezone: geo.timezone || 'America/New_York',
        lat: geo.lat,
        lon: geo.lon,
        ping
      };
    }
    return { ok: false, error: geo?.message || 'Proxy check failed' };
  } catch (err) {
    return { ok: false, error: err.message || 'Proxy unreachable' };
  } finally {
    if (anonymizedUrl) {
      try {
        await ProxyChain.closeAnonymizedProxy(anonymizedUrl, true);
      } catch (e) {}
    }
  }
}

// Creates a persistent local proxy tunnel for a launched browser profile (Kill-Switch: fail-closed)
async function createProfileTunnel(proxy) {
  const upstreamUrl = buildUpstreamUrl(proxy);
  if (!upstreamUrl) return null;
  const localUrl = await ProxyChain.anonymizeProxy(upstreamUrl);
  return localUrl;
}

async function closeProfileTunnel(localUrl) {
  if (!localUrl) return;
  try {
    await ProxyChain.closeAnonymizedProxy(localUrl, true);
  } catch (e) {}
}

module.exports = {
  parseProxyString,
  buildUpstreamUrl,
  checkProxy,
  createProfileTunnel,
  closeProfileTunnel
};
