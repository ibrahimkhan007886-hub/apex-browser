const http = require('http');
const https = require('https');
const { FailClosedProxyRelay } = require('./proxy-relay');

const PROXY_PROVIDERS = {
  'ip-api': {
    id: 'ip-api',
    name: 'ip-api.com (HTTP)',
    url: 'http://ip-api.com/json/?fields=status,message,country,countryCode,timezone,isp,query',
    parse: (data) => {
      if (data.status !== 'success') {
        throw new Error(data.message || 'ip-api check failed');
      }
      return {
        ip: data.query || '',
        country: data.country || data.countryCode || '',
        countryCode: data.countryCode || '',
        timezone: data.timezone || '',
        isp: data.isp || '',
      };
    },
  },
  ipwhois: {
    id: 'ipwhois',
    name: 'ipwho.is (HTTPS)',
    url: 'https://ipwho.is/',
    parse: (data) => {
      if (data.success === false) {
        throw new Error(data.message || 'ipwho.is check failed');
      }
      return {
        ip: data.ip || '',
        country: data.country || data.country_code || '',
        countryCode: data.country_code || '',
        timezone: (data.timezone && data.timezone.id) || '',
        isp: (data.connection && data.connection.isp) || '',
      };
    },
  },
  ipinfo: {
    id: 'ipinfo',
    name: 'ipinfo.io (HTTPS)',
    url: 'https://ipinfo.io/json',
    parse: (data) => ({
      ip: data.ip || '',
      country: data.country || '',
      countryCode: data.country || '',
      timezone: data.timezone || '',
      isp: data.org || '',
    }),
  },
};

/**
 * Checks connectivity, exit IP, country, timezone, and latency strictly through
 * the fail-closed proxy relay (or direct if proxy is disabled).
 */
async function checkProxy(proxyConfig, providerId = 'ipwhois', timeoutMs = 12000) {
  const provider = PROXY_PROVIDERS[providerId] || PROXY_PROVIDERS.ipwhois;
  const startedAt = Date.now();

  if (!proxyConfig || !proxyConfig.enabled || !proxyConfig.host || !proxyConfig.port) {
    const data = await fetchDirectJson(provider.url, timeoutMs);
    const parsed = provider.parse(data);
    return {
      connected: true,
      mode: 'direct',
      provider: provider.name,
      pingMs: Date.now() - startedAt,
      ...parsed,
    };
  }

  const relay = new FailClosedProxyRelay({
    profileId: 'proxy-check',
    upstream: proxyConfig,
    killSwitchEnabled: false,
    connectTimeoutMs: timeoutMs,
  });

  try {
    const relayPort = await relay.start();
    const data = await fetchViaLocalRelay(relayPort, provider.url, timeoutMs);
    const parsed = provider.parse(data);
    return {
      connected: true,
      mode: 'proxy',
      provider: provider.name,
      pingMs: Date.now() - startedAt,
      ...parsed,
    };
  } catch (err) {
    return {
      connected: false,
      mode: 'proxy',
      provider: provider.name,
      pingMs: Date.now() - startedAt,
      ip: '',
      country: '',
      countryCode: '',
      timezone: '',
      isp: '',
      error: err.message,
    };
  } finally {
    await relay.stop();
  }
}

function fetchDirectJson(targetUrl, timeoutMs) {
  return new Promise((resolve, reject) => {
    const parsed = new URL(targetUrl);
    const client = parsed.protocol === 'https:' ? https : http;
    const req = client.get(
      targetUrl,
      { timeout: timeoutMs, headers: { 'User-Agent': 'ApexBrowser-ProxyChecker/1.0' } },
      (res) => handleJsonResponse(res, resolve, reject)
    );
    req.on('timeout', () => {
      req.destroy(new Error('Request timed out'));
    });
    req.on('error', reject);
  });
}

function fetchViaLocalRelay(relayPort, targetUrl, timeoutMs) {
  return new Promise((resolve, reject) => {
    const parsed = new URL(targetUrl);
    if (parsed.protocol === 'http:') {
      const req = http.request(
        {
          host: '127.0.0.1',
          port: relayPort,
          method: 'GET',
          path: targetUrl,
          timeout: timeoutMs,
          headers: {
            Host: parsed.host,
            'User-Agent': 'ApexBrowser-ProxyChecker/1.0',
          },
        },
        (res) => handleJsonResponse(res, resolve, reject)
      );
      req.on('timeout', () => req.destroy(new Error('Proxy check timed out')));
      req.on('error', reject);
      req.end();
      return;
    }

    // HTTPS via CONNECT tunnel through local fail-closed relay
    const targetPort = Number(parsed.port) || 443;
    const connectReq = http.request({
      host: '127.0.0.1',
      port: relayPort,
      method: 'CONNECT',
      path: `${parsed.hostname}:${targetPort}`,
      timeout: timeoutMs,
    });

    connectReq.on('connect', (res, socket) => {
      if (res.statusCode !== 200) {
        socket.destroy();
        reject(new Error(`Proxy CONNECT failed with HTTP ${res.statusCode}`));
        return;
      }

      const tlsReq = https.get(
        {
          hostname: parsed.hostname,
          port: targetPort,
          path: `${parsed.pathname || '/'}${parsed.search || ''}`,
          createConnection: () => socket,
          servername: parsed.hostname,
          timeout: timeoutMs,
          headers: {
            'User-Agent': 'ApexBrowser-ProxyChecker/1.0',
            Connection: 'close',
          },
        },
        (httpsRes) => handleJsonResponse(httpsRes, resolve, reject)
      );
      tlsReq.on('timeout', () => tlsReq.destroy(new Error('TLS check over proxy timed out')));
      tlsReq.on('error', reject);
    });

    connectReq.on('timeout', () => connectReq.destroy(new Error('Proxy CONNECT timed out')));
    connectReq.on('error', reject);
    connectReq.end();
  });
}

function handleJsonResponse(res, resolve, reject) {
  let body = '';
  res.setEncoding('utf8');
  res.on('data', (chunk) => {
    body += chunk;
  });
  res.on('end', () => {
    if (res.statusCode < 200 || res.statusCode >= 300) {
      reject(new Error(`HTTP ${res.statusCode}: ${body.slice(0, 160)}`));
      return;
    }
    try {
      resolve(JSON.parse(body));
    } catch {
      reject(new Error('Invalid JSON response from proxy info provider'));
    }
  });
  res.on('error', reject);
}

module.exports = {
  PROXY_PROVIDERS,
  checkProxy,
};
