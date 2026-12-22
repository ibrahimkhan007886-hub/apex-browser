// Apex Browser - Anti-Detect Fingerprint Engine
// Generates unique, realistic, consistent Windows Chrome fingerprints per profile
// Works both WITH proxy (auto-matched GeoIP/Timezone/Language) and WITHOUT proxy.

function hashString(str) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function seededRandom(seed) {
  let s = seed >>> 0;
  return function () {
    s = (s + 0x6D2B79F5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const CHROME_VERSIONS = [
  '131.0.6778.109',
  '131.0.6778.140',
  '132.0.6834.83',
  '132.0.6834.110',
  '133.0.6943.53'
];

const RESOLUTIONS = [
  { width: 1920, height: 1080 },
  { width: 1366, height: 768 },
  { width: 1536, height: 864 },
  { width: 1440, height: 900 },
  { width: 1600, height: 900 },
  { width: 2560, height: 1440 },
  { width: 1280, height: 960 },
  { width: 1680, height: 1050 }
];

const WEBGL_PROFILES = [
  { vendor: 'Google Inc. (NVIDIA)', renderer: 'ANGLE (NVIDIA, NVIDIA GeForce RTX 3060 Direct3D11 vs_5_0 ps_5_0, D3D11)' },
  { vendor: 'Google Inc. (NVIDIA)', renderer: 'ANGLE (NVIDIA, NVIDIA GeForce GTX 1660 SUPER Direct3D11 vs_5_0 ps_5_0, D3D11)' },
  { vendor: 'Google Inc. (Intel)', renderer: 'ANGLE (Intel, Intel(R) UHD Graphics 630 Direct3D11 vs_5_0 ps_5_0, D3D11)' },
  { vendor: 'Google Inc. (Intel)', renderer: 'ANGLE (Intel, Intel(R) Iris(R) Xe Graphics Direct3D11 vs_5_0 ps_5_0, D3D11)' },
  { vendor: 'Google Inc. (AMD)', renderer: 'ANGLE (AMD, AMD Radeon RX 6600 Direct3D11 vs_5_0 ps_5_0, D3D11)' }
];

const HARDWARE_CORES = [4, 6, 8, 12, 16];
const DEVICE_MEMORIES = [4, 8, 16, 32];

function generateFingerprint(profileId, overrides = {}) {
  const seed = hashString(String(profileId || Date.now()) + (overrides.nonce || ''));
  const rand = seededRandom(seed);

  const chromeFull = CHROME_VERSIONS[Math.floor(rand() * CHROME_VERSIONS.length)];
  const chromeMajor = chromeFull.split('.')[0];
  const res = overrides.screen || RESOLUTIONS[Math.floor(rand() * RESOLUTIONS.length)];
  const webgl = WEBGL_PROFILES[Math.floor(rand() * WEBGL_PROFILES.length)];
  const cores = HARDWARE_CORES[Math.floor(rand() * HARDWARE_CORES.length)];
  const memory = DEVICE_MEMORIES[Math.floor(rand() * DEVICE_MEMORIES.length)];
  const os = overrides.os || 'Windows';

  const uaByOs = {
    Windows: `Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/${chromeMajor}.0.0.0 Safari/537.36`,
    macOS: `Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/${chromeMajor}.0.0.0 Safari/537.36`,
    Linux: `Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/${chromeMajor}.0.0.0 Safari/537.36`
  };
  const platformByOs = { Windows: 'Win32', macOS: 'MacIntel', Linux: 'Linux x86_64' };

  return {
    seed,
    os,
    userAgent: uaByOs[os] || uaByOs.Windows,
    chromeMajor,
    chromeFull,
    platform: platformByOs[os] || 'Win32',
    screen: res,
    hardwareConcurrency: cores,
    deviceMemory: memory,
    webglVendor: overrides.webglVendor || webgl.vendor,
    webglRenderer: overrides.webglRenderer || webgl.renderer,
    canvasNoise: (rand() * 0.0001 + 0.00001).toFixed(7),
    audioNoise: (rand() * 0.00001 + 0.000001).toFixed(8),
    locale: overrides.locale || 'en-US',
    languages: overrides.languages || ['en-US', 'en'],
    timezone: overrides.timezone || 'America/New_York',
    noise: {
      canvas: true,
      webglImage: true,
      audioContext: true,
      mediaDevice: true,
      clientRects: true,
      speechVoices: true,
      ...(overrides.noise || {})
    }
  };
}

function buildStealthScript(fp, options = {}) {
  const webrtcMode = options.webrtcMode || 'altered'; // altered | real | disabled | proxy_only
  const locale = fp.locale || 'en-US';
  const languages = JSON.stringify(fp.languages || ['en-US', 'en']);

  return `
(() => {
  // 1. Remove navigator.webdriver
  try {
    Object.defineProperty(navigator, 'webdriver', { get: () => undefined, configurable: true });
    delete Navigator.prototype.webdriver;
  } catch (e) {}

  // 2. Spoof languages & platform
  try {
    Object.defineProperty(navigator, 'languages', { get: () => ${languages}, configurable: true });
    Object.defineProperty(navigator, 'language', { get: () => '${locale}', configurable: true });
    Object.defineProperty(navigator, 'platform', { get: () => '${fp.platform || 'Win32'}', configurable: true });
    Object.defineProperty(navigator, 'hardwareConcurrency', { get: () => ${fp.hardwareConcurrency || 8}, configurable: true });
    Object.defineProperty(navigator, 'deviceMemory', { get: () => ${fp.deviceMemory || 8}, configurable: true });
  } catch (e) {}

  // 3. Spoof Client Hints (Sec-CH-UA / userAgentData)
  try {
    const major = '${fp.chromeMajor || '132'}';
    const uaData = {
      brands: [
        { brand: 'Not A(Brand', version: '8' },
        { brand: 'Chromium', version: major },
        { brand: 'Google Chrome', version: major }
      ],
      mobile: false,
      platform: 'Windows',
      getHighEntropyValues: async (hints) => ({
        architecture: 'x86',
        bitness: '64',
        brands: [
          { brand: 'Not A(Brand', version: '8' },
          { brand: 'Chromium', version: major },
          { brand: 'Google Chrome', version: major }
        ],
        fullVersionList: [
          { brand: 'Not A(Brand', version: '8.0.0.0' },
          { brand: 'Chromium', version: '${fp.chromeFull || '132.0.6834.110'}' },
          { brand: 'Google Chrome', version: '${fp.chromeFull || '132.0.6834.110'}' }
        ],
        mobile: false,
        model: '',
        platform: 'Windows',
        platformVersion: '15.0.0',
        uaFullVersion: '${fp.chromeFull || '132.0.6834.110'}'
      })
    };
    Object.defineProperty(navigator, 'userAgentData', { get: () => uaData, configurable: true });
  } catch (e) {}

  // 4. Spoof Screen Resolution
  try {
    const w = ${fp.screen?.width || 1920};
    const h = ${fp.screen?.height || 1080};
    Object.defineProperty(screen, 'width', { get: () => w, configurable: true });
    Object.defineProperty(screen, 'height', { get: () => h, configurable: true });
    Object.defineProperty(screen, 'availWidth', { get: () => w, configurable: true });
    Object.defineProperty(screen, 'availHeight', { get: () => h - 40, configurable: true });
    Object.defineProperty(screen, 'colorDepth', { get: () => 24, configurable: true });
    Object.defineProperty(screen, 'pixelDepth', { get: () => 24, configurable: true });
  } catch (e) {}

  // 5. WebGL Vendor & Renderer Spoofing
  try {
    const getParameterProto = WebGLRenderingContext.prototype.getParameter;
    WebGLRenderingContext.prototype.getParameter = function (param) {
      if (param === 37445) return '${fp.webglVendor}';
      if (param === 37446) return '${fp.webglRenderer}';
      return getParameterProto.apply(this, arguments);
    };
    if (typeof WebGL2RenderingContext !== 'undefined') {
      const getParameter2Proto = WebGL2RenderingContext.prototype.getParameter;
      WebGL2RenderingContext.prototype.getParameter = function (param) {
        if (param === 37445) return '${fp.webglVendor}';
        if (param === 37446) return '${fp.webglRenderer}';
        return getParameter2Proto.apply(this, arguments);
      };
    }
  } catch (e) {}

  // 6. Canvas 2D Deterministic Noise (if enabled)
  if (${fp.noise?.canvas !== false}) {
    try {
      const seedVal = ${fp.seed % 1000};
      const origToDataURL = HTMLCanvasElement.prototype.toDataURL;
      HTMLCanvasElement.prototype.toDataURL = function (...args) {
        try {
          const ctx = this.getContext('2d');
          if (ctx && this.width > 0 && this.height > 0) {
            const img = ctx.getImageData(0, 0, 1, 1);
            img.data[0] = (img.data[0] + (seedVal % 3)) % 256;
            ctx.putImageData(img, 0, 0);
          }
        } catch (e) {}
        return origToDataURL.apply(this, args);
      };
    } catch (e) {}
  }

  // 6b. ClientRects Noise (if enabled)
  if (${fp.noise?.clientRects !== false}) {
    try {
      const rectDelta = ((${fp.seed % 7}) - 3) * 0.00001;
      const origGetRect = Element.prototype.getBoundingClientRect;
      Element.prototype.getBoundingClientRect = function () {
        const r = origGetRect.apply(this, arguments);
        return new DOMRect(r.x + rectDelta, r.y + rectDelta, r.width, r.height);
      };
    } catch (e) {}
  }

  // 6c. AudioContext Noise (if enabled)
  if (${fp.noise?.audioContext !== false} && typeof AudioBuffer !== 'undefined') {
    try {
      const origGetChannelData = AudioBuffer.prototype.getChannelData;
      AudioBuffer.prototype.getChannelData = function () {
        const data = origGetChannelData.apply(this, arguments);
        if (data && data.length > 0) {
          data[0] = data[0] + ${fp.audioNoise || 0.000001};
        }
        return data;
      };
    } catch (e) {}
  }

  // 7. WebRTC Leak Protection
  try {
    const mode = '${webrtcMode}';
    if (mode === 'disabled') {
      window.RTCPeerConnection = undefined;
      window.webkitRTCPeerConnection = undefined;
      navigator.mediaDevices = undefined;
    }
  } catch (e) {}
})();
`;
}

module.exports = {
  generateFingerprint,
  buildStealthScript
};
