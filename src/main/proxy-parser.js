const SUPPORTED_PROTOCOLS = new Set(['http', 'https', 'socks5']);

/**
 * Parses single-field proxy strings into structured proxy config.
 * Supported formats:
 *   - ip:port
 *   - ip:port:username:password (password may contain colons)
 *   - protocol://ip:port
 *   - protocol://username:password@ip:port
 */
function parseProxyInput(input, fallbackProtocol = 'http') {
  const raw = String(input || '').trim();
  const normalizedFallback = SUPPORTED_PROTOCOLS.has(String(fallbackProtocol).toLowerCase())
    ? String(fallbackProtocol).toLowerCase()
    : 'http';

  if (!raw) {
    return null;
  }

  // URL style: protocol://[user:pass@]host:port
  if (raw.includes('://')) {
    let parsed;
    try {
      parsed = new URL(raw);
    } catch {
      throw new Error('Invalid proxy URL format. Use ip:port:username:password or protocol://user:pass@ip:port');
    }
    const protocol = parsed.protocol.replace(':', '').toLowerCase();
    if (!SUPPORTED_PROTOCOLS.has(protocol)) {
      throw new Error(`Unsupported proxy protocol "${protocol}". Supported: HTTP, HTTPS, SOCKS5.`);
    }
    const host = parsed.hostname;
    const port = Number(parsed.port);
    if (!host || !Number.isInteger(port) || port < 1 || port > 65535) {
      throw new Error('Invalid proxy host or port.');
    }
    return {
      protocol,
      host,
      port,
      username: decodeURIComponent(parsed.username || ''),
      password: decodeURIComponent(parsed.password || ''),
    };
  }

  // Colon-separated: host:port or host:port:username:password
  const parts = raw.split(':');
  if (parts.length < 2) {
    throw new Error('Proxy must include host and port (e.g. 127.0.0.1:8080 or ip:port:user:pass).');
  }

  const host = parts[0].trim();
  const port = Number(parts[1].trim());
  if (!host || !Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error('Invalid proxy host or port.');
  }

  let username = '';
  let password = '';
  if (parts.length === 3) {
    username = parts[2].trim();
  } else if (parts.length >= 4) {
    username = parts[2].trim();
    password = parts.slice(3).join(':');
  }

  return {
    protocol: normalizedFallback,
    host,
    port,
    username,
    password,
  };
}

function formatProxySingleField(proxy) {
  if (!proxy || !proxy.host || !proxy.port) return '';
  if (proxy.username || proxy.password) {
    return `${proxy.host}:${proxy.port}:${proxy.username || ''}:${proxy.password || ''}`;
  }
  return `${proxy.host}:${proxy.port}`;
}

function maskProxyDisplay(proxy) {
  if (!proxy || !proxy.enabled || !proxy.host || !proxy.port) {
    return 'Direct (No Proxy)';
  }
  const proto = String(proxy.protocol || 'http').toUpperCase();
  return `${proto}://${proxy.host}:${proxy.port}`;
}

module.exports = {
  SUPPORTED_PROTOCOLS,
  parseProxyInput,
  formatProxySingleField,
  maskProxyDisplay,
};
