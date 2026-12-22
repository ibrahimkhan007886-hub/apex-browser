const http = require('http');
const net = require('net');
const tls = require('tls');
const { EventEmitter } = require('events');

/**
 * Fail-closed local HTTP/HTTPS CONNECT proxy relay.
 * Every outbound request MUST pass through the configured upstream proxy (HTTP, HTTPS, or SOCKS5).
 * It NEVER falls back to direct internet connections. If the upstream proxy drops or fails,
 * the kill-switch trips, closes active sockets, and rejects new requests with 502 Bad Gateway.
 */
class FailClosedProxyRelay extends EventEmitter {
  constructor(options = {}) {
    super();
    this.profileId = options.profileId || 'default';
    this.upstream = options.upstream; // { protocol, host, port, username, password }
    this.killSwitchEnabled = options.killSwitchEnabled !== false;
    this.connectTimeoutMs = options.connectTimeoutMs || 15000;
    this.heartbeatIntervalMs = options.heartbeatIntervalMs || 0;

    this.server = null;
    this.port = null;
    this.activeSockets = new Set();
    this.killSwitchTripped = false;
    this.lastError = null;
    this._heartbeatTimer = null;
  }

  async start() {
    if (!this.upstream || !this.upstream.host || !this.upstream.port) {
      throw new Error('Cannot start fail-closed relay without valid upstream proxy host and port.');
    }
    if (this.server) {
      return this.port;
    }

    this.server = http.createServer((req, res) => this._handleHttpRequest(req, res));
    this.server.on('connect', (req, clientSocket, head) => this._handleConnectRequest(req, clientSocket, head));
    this.server.on('clientError', (_err, socket) => {
      if (socket && !socket.destroyed) {
        socket.end('HTTP/1.1 400 Bad Request\r\n\r\n');
      }
    });

    await new Promise((resolve, reject) => {
      this.server.once('error', reject);
      this.server.listen(0, '127.0.0.1', () => {
        this.server.removeListener('error', reject);
        const addr = this.server.address();
        this.port = addr.port;
        resolve();
      });
    });

    if (this.killSwitchEnabled && this.heartbeatIntervalMs > 0) {
      this._startHeartbeat();
    }

    this.emit('started', { profileId: this.profileId, port: this.port });
    return this.port;
  }

  async stop() {
    this._stopHeartbeat();
    for (const socket of this.activeSockets) {
      if (!socket.destroyed) socket.destroy();
    }
    this.activeSockets.clear();

    if (!this.server) return;
    const srv = this.server;
    this.server = null;
    this.port = null;
    await new Promise((resolve) => srv.close(() => resolve()));
    this.emit('stopped', { profileId: this.profileId });
  }

  resetKillSwitch() {
    this.killSwitchTripped = false;
    this.lastError = null;
    this.emit('kill-switch-reset', { profileId: this.profileId });
  }

  tripKillSwitch(reason = 'Upstream proxy disconnected') {
    if (this.killSwitchTripped) return;
    this.killSwitchTripped = true;
    this.lastError = reason;
    for (const socket of this.activeSockets) {
      if (!socket.destroyed) socket.destroy();
    }
    this.activeSockets.clear();
    this.emit('kill-switch', { profileId: this.profileId, reason });
  }

  _trackSocket(socket) {
    this.activeSockets.add(socket);
    socket.once('close', () => this.activeSockets.delete(socket));
  }

  _startHeartbeat() {
    this._stopHeartbeat();
    this._heartbeatTimer = setInterval(() => {
      if (this.killSwitchTripped || !this.server) return;
      this._checkUpstreamReachable()
        .catch((err) => {
          this.tripKillSwitch(`Heartbeat failed: ${err.message}`);
        });
    }, this.heartbeatIntervalMs);
    if (this._heartbeatTimer.unref) this._heartbeatTimer.unref();
  }

  _stopHeartbeat() {
    if (this._heartbeatTimer) {
      clearInterval(this._heartbeatTimer);
      this._heartbeatTimer = null;
    }
  }

  _checkUpstreamReachable() {
    return new Promise((resolve, reject) => {
      const socket = net.connect({
        host: this.upstream.host,
        port: Number(this.upstream.port),
      });
      socket.setTimeout(Math.min(this.connectTimeoutMs, 6000));
      socket.once('connect', () => {
        socket.destroy();
        resolve();
      });
      socket.once('timeout', () => {
        socket.destroy();
        reject(new Error('Upstream proxy heartbeat timed out'));
      });
      socket.once('error', (err) => {
        socket.destroy();
        reject(err);
      });
    });
  }

  _handleConnectRequest(req, clientSocket, head) {
    this._trackSocket(clientSocket);

    if (this.killSwitchTripped) {
      clientSocket.end(
        'HTTP/1.1 502 Bad Gateway\r\nX-Apex-KillSwitch: offline\r\nConnection: close\r\n\r\n'
      );
      clientSocket.destroy();
      return;
    }

    const [targetHost, targetPortRaw] = String(req.url || '').split(':');
    const targetPort = Number(targetPortRaw) || 443;
    if (!targetHost) {
      clientSocket.end('HTTP/1.1 400 Bad Request\r\n\r\n');
      return;
    }

    this._openUpstreamTunnel(targetHost, targetPort)
      .then((upstreamSocket) => {
        if (this.killSwitchTripped || clientSocket.destroyed) {
          upstreamSocket.destroy();
          if (!clientSocket.destroyed) clientSocket.destroy();
          return;
        }
        this._trackSocket(upstreamSocket);

        clientSocket.write('HTTP/1.1 200 Connection Established\r\nProxy-Agent: Apex-FailClosed-Relay\r\n\r\n');
        if (head && head.length > 0) {
          upstreamSocket.write(head);
        }

        upstreamSocket.pipe(clientSocket);
        clientSocket.pipe(upstreamSocket);

        const cleanup = () => {
          if (!upstreamSocket.destroyed) upstreamSocket.destroy();
          if (!clientSocket.destroyed) clientSocket.destroy();
        };
        upstreamSocket.on('error', () => cleanup());
        clientSocket.on('error', () => cleanup());
      })
      .catch((err) => {
        if (err.isUpstreamFatal && this.killSwitchEnabled) {
          this.tripKillSwitch(err.message);
        }
        if (!clientSocket.destroyed) {
          clientSocket.end(
            'HTTP/1.1 502 Bad Gateway\r\nX-Apex-KillSwitch: upstream-unreachable\r\nConnection: close\r\n\r\n'
          );
          clientSocket.destroy();
        }
      });
  }

  _handleHttpRequest(req, res) {
    if (this.killSwitchTripped) {
      res.writeHead(502, {
        'Content-Type': 'text/plain',
        'X-Apex-KillSwitch': 'offline',
      });
      res.end('Apex Browser Kill-Switch Active: Upstream proxy disconnected. Direct internet blocked.');
      return;
    }

    let parsedUrl;
    try {
      parsedUrl = new URL(req.url);
    } catch {
      res.writeHead(400, { 'Content-Type': 'text/plain' });
      res.end('Invalid proxy HTTP request URL.');
      return;
    }

    const targetHost = parsedUrl.hostname;
    const targetPort = Number(parsedUrl.port) || 80;

    if (this.upstream.protocol === 'socks5') {
      // Tunnel raw HTTP over SOCKS5
      this._openSocks5Tunnel(targetHost, targetPort)
        .then((upstreamSocket) => {
          this._forwardRawHttpOverSocket(req, res, parsedUrl, upstreamSocket);
        })
        .catch((err) => this._failHttpResponse(res, err));
      return;
    }

    // Forward plain HTTP request directly to upstream HTTP/HTTPS proxy (never to target host directly)
    this._connectUpstreamRawSocket()
      .then((upstreamSocket) => {
        this._trackSocket(upstreamSocket);
        const headers = { ...req.headers };
        delete headers['proxy-connection'];
        headers.connection = 'close';
        if (this.upstream.username || this.upstream.password) {
          const token = Buffer.from(`${this.upstream.username || ''}:${this.upstream.password || ''}`).toString('base64');
          headers['proxy-authorization'] = `Basic ${token}`;
        }

        const options = {
          createConnection: () => upstreamSocket,
          method: req.method,
          path: req.url,
          headers,
        };

        const proxyReq = http.request(options, (proxyRes) => {
          res.writeHead(proxyRes.statusCode || 502, proxyRes.headers);
          proxyRes.pipe(res);
        });

        proxyReq.on('error', (err) => this._failHttpResponse(res, err));
        req.pipe(proxyReq);
      })
      .catch((err) => this._failHttpResponse(res, err));
  }

  _forwardRawHttpOverSocket(req, res, parsedUrl, upstreamSocket) {
    this._trackSocket(upstreamSocket);
    const headers = { ...req.headers };
    delete headers['proxy-connection'];
    delete headers['proxy-authorization'];
    headers.host = parsedUrl.host;
    headers.connection = 'close';

    const pathWithQuery = `${parsedUrl.pathname || '/'}${parsedUrl.search || ''}`;
    const proxyReq = http.request(
      {
        createConnection: () => upstreamSocket,
        method: req.method,
        path: pathWithQuery,
        headers,
      },
      (proxyRes) => {
        res.writeHead(proxyRes.statusCode || 502, proxyRes.headers);
        proxyRes.pipe(res);
      }
    );
    proxyReq.on('error', (err) => this._failHttpResponse(res, err));
    req.pipe(proxyReq);
  }

  _failHttpResponse(res, err) {
    if (err && err.isUpstreamFatal && this.killSwitchEnabled) {
      this.tripKillSwitch(err.message);
    }
    if (!res.headersSent) {
      res.writeHead(502, {
        'Content-Type': 'text/plain',
        'X-Apex-KillSwitch': 'upstream-unreachable',
      });
    }
    res.end(`Apex Browser Fail-Closed Relay Error: ${err ? err.message : 'Upstream proxy failed'}`);
  }

  async _openUpstreamTunnel(targetHost, targetPort) {
    if (this.upstream.protocol === 'socks5') {
      return this._openSocks5Tunnel(targetHost, targetPort);
    }
    return this._openHttpConnectTunnel(targetHost, targetPort);
  }

  _connectUpstreamRawSocket() {
    return new Promise((resolve, reject) => {
      const isTls = this.upstream.protocol === 'https';
      const opts = {
        host: this.upstream.host,
        port: Number(this.upstream.port),
      };

      const socket = isTls
        ? tls.connect({ ...opts, servername: this.upstream.host })
        : net.connect(opts);

      const timer = setTimeout(() => {
        socket.destroy();
        const err = new Error(`Upstream proxy connection timed out (${this.upstream.host}:${this.upstream.port})`);
        err.isUpstreamFatal = true;
        reject(err);
      }, this.connectTimeoutMs);

      const readyEvent = isTls ? 'secureConnect' : 'connect';
      socket.once(readyEvent, () => {
        clearTimeout(timer);
        resolve(socket);
      });

      socket.once('error', (rawErr) => {
        clearTimeout(timer);
        socket.destroy();
        const err = new Error(`Upstream proxy error: ${rawErr.message}`);
        err.isUpstreamFatal = true;
        reject(err);
      });
    });
  }

  async _openHttpConnectTunnel(targetHost, targetPort) {
    const socket = await this._connectUpstreamRawSocket();

    return new Promise((resolve, reject) => {
      const headers = [
        `CONNECT ${targetHost}:${targetPort} HTTP/1.1`,
        `Host: ${targetHost}:${targetPort}`,
        'Proxy-Connection: Keep-Alive',
      ];
      if (this.upstream.username || this.upstream.password) {
        const token = Buffer.from(`${this.upstream.username || ''}:${this.upstream.password || ''}`).toString('base64');
        headers.push(`Proxy-Authorization: Basic ${token}`);
      }
      headers.push('', '');

      let buffer = Buffer.alloc(0);
      const timer = setTimeout(() => {
        cleanup();
        socket.destroy();
        const err = new Error('Upstream HTTP CONNECT handshake timed out');
        err.isUpstreamFatal = true;
        reject(err);
      }, this.connectTimeoutMs);

      const onData = (chunk) => {
        buffer = Buffer.concat([buffer, chunk]);
        const headerEnd = buffer.indexOf('\r\n\r\n');
        if (headerEnd === -1) return;

        cleanup();
        const headerText = buffer.slice(0, headerEnd).toString('utf8');
        const statusLine = headerText.split('\r\n')[0] || '';
        const match = statusLine.match(/^HTTP\/\d\.\d\s+(\d{3})/);
        const statusCode = match ? Number(match[1]) : 0;

        if (statusCode !== 200) {
          socket.destroy();
          const err = new Error(`Upstream proxy rejected CONNECT (${statusLine})`);
          err.isUpstreamFatal = statusCode === 407 || statusCode === 0;
          reject(err);
          return;
        }

        const leftover = buffer.slice(headerEnd + 4);
        if (leftover.length > 0) {
          socket.unshift(leftover);
        }
        resolve(socket);
      };

      const onError = (rawErr) => {
        cleanup();
        socket.destroy();
        const err = new Error(`Upstream proxy tunnel error: ${rawErr.message}`);
        err.isUpstreamFatal = true;
        reject(err);
      };

      const onClose = () => {
        cleanup();
        const err = new Error('Upstream proxy closed connection during CONNECT');
        err.isUpstreamFatal = true;
        reject(err);
      };

      function cleanup() {
        clearTimeout(timer);
        socket.removeListener('data', onData);
        socket.removeListener('error', onError);
        socket.removeListener('close', onClose);
      }

      socket.on('data', onData);
      socket.once('error', onError);
      socket.once('close', onClose);
      socket.write(headers.join('\r\n'));
    });
  }

  async _openSocks5Tunnel(targetHost, targetPort) {
    const socket = await this._connectUpstreamRawSocket();

    const readExactly = (expectedBytes) =>
      new Promise((resolve, reject) => {
        let chunks = [];
        let total = 0;

        const timer = setTimeout(() => {
          cleanup();
          const err = new Error('SOCKS5 handshake timed out');
          err.isUpstreamFatal = true;
          reject(err);
        }, this.connectTimeoutMs);

        const onData = (chunk) => {
          chunks.push(chunk);
          total += chunk.length;
          if (total >= expectedBytes) {
            const combined = Buffer.concat(chunks);
            const result = combined.slice(0, expectedBytes);
            const leftover = combined.slice(expectedBytes);
            cleanup();
            if (leftover.length > 0) socket.unshift(leftover);
            resolve(result);
          }
        };

        const onError = (rawErr) => {
          cleanup();
          const err = new Error(`SOCKS5 error: ${rawErr.message}`);
          err.isUpstreamFatal = true;
          reject(err);
        };

        const onClose = () => {
          cleanup();
          const err = new Error('SOCKS5 proxy closed connection unexpectedly');
          err.isUpstreamFatal = true;
          reject(err);
        };

        function cleanup() {
          clearTimeout(timer);
          socket.removeListener('data', onData);
          socket.removeListener('error', onError);
          socket.removeListener('close', onClose);
        }

        socket.on('data', onData);
        socket.once('error', onError);
        socket.once('close', onClose);
      });

    try {
      const hasAuth = Boolean(this.upstream.username || this.upstream.password);
      // Greeting: VER=5, NMETHODS, METHODS (0x00 no-auth, 0x02 user/pass)
      const methods = hasAuth ? [0x00, 0x02] : [0x00];
      socket.write(Buffer.from([0x05, methods.length, ...methods]));

      const methodReply = await readExactly(2);
      if (methodReply[0] !== 0x05 || methodReply[1] === 0xff) {
        const err = new Error('SOCKS5 proxy rejected authentication methods');
        err.isUpstreamFatal = true;
        throw err;
      }

      if (methodReply[1] === 0x02) {
        if (!hasAuth) {
          const err = new Error('SOCKS5 proxy requires username and password');
          err.isUpstreamFatal = true;
          throw err;
        }
        const userBuf = Buffer.from(this.upstream.username || '', 'utf8');
        const passBuf = Buffer.from(this.upstream.password || '', 'utf8');
        const authReq = Buffer.concat([
          Buffer.from([0x01, userBuf.length]),
          userBuf,
          Buffer.from([passBuf.length]),
          passBuf,
        ]);
        socket.write(authReq);

        const authReply = await readExactly(2);
        if (authReply[1] !== 0x00) {
          const err = new Error('SOCKS5 proxy authentication failed');
          err.isUpstreamFatal = true;
          throw err;
        }
      }

      // Request CONNECT using ATYP=0x03 (Domain name) so DNS resolves remotely on proxy!
      const hostBuf = Buffer.from(targetHost, 'utf8');
      if (hostBuf.length > 255) {
        throw new Error('Target hostname too long for SOCKS5');
      }
      const portBuf = Buffer.alloc(2);
      portBuf.writeUInt16BE(Number(targetPort), 0);

      const connectReq = Buffer.concat([
        Buffer.from([0x05, 0x01, 0x00, 0x03, hostBuf.length]),
        hostBuf,
        portBuf,
      ]);
      socket.write(connectReq);

      const head = await readExactly(4);
      if (head[1] !== 0x00) {
        throw new Error(`SOCKS5 CONNECT rejected with code 0x${head[1].toString(16)}`);
      }

      // Consume BND.ADDR + BND.PORT
      const atyp = head[3];
      if (atyp === 0x01) {
        await readExactly(4 + 2);
      } else if (atyp === 0x03) {
        const lenBuf = await readExactly(1);
        await readExactly(lenBuf[0] + 2);
      } else if (atyp === 0x04) {
        await readExactly(16 + 2);
      }

      return socket;
    } catch (err) {
      if (!socket.destroyed) socket.destroy();
      throw err;
    }
  }
}

module.exports = {
  FailClosedProxyRelay,
};
