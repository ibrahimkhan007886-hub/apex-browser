// Apex Browser - Anti-Detect Fingerprint Engine
// Generates unique, realistic, consistent Windows Chrome fingerprints per profile
// Works both WITH proxy (auto-matched GeoIP/Timezone/Language) and WITHOUT proxy.

const crypto = require('crypto');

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
  '128.0.6613.138',
  '129.0.6668.101',
  '130.0.6723.117',
  '131.0.6778.109',
  '131.0.6778.140',
  '132.0.6834.83',
  '132.0.6834.110',
  '133.0.6943.53',
  '134.0.6998.89',
  '135.0.7049.42',
  '136.0.7103.93'
];

const RESOLUTIONS = [
  { width: 1920, height: 1080 },
  { width: 1366, height: 768 },
  { width: 1536, height: 864 },
  { width: 1440, height: 900 },
  { width: 1600, height: 900 },
  { width: 2560, height: 1440 },
  { width: 1280, height: 720 },
  { width: 1280, height: 800 },
  { width: 1280, height: 960 },
  { width: 1680, height: 1050 },
  { width: 1920, height: 1200 },
  { width: 2560, height: 1080 }
];

const WEBGL_PROFILES = [
  { vendor: 'Google Inc. (NVIDIA)', renderer: 'ANGLE (NVIDIA, NVIDIA GeForce RTX 4090 Direct3D11 vs_5_0 ps_5_0, D3D11)' },
  { vendor: 'Google Inc. (NVIDIA)', renderer: 'ANGLE (NVIDIA, NVIDIA GeForce RTX 4070 Direct3D11 vs_5_0 ps_5_0, D3D11)' },
  { vendor: 'Google Inc. (NVIDIA)', renderer: 'ANGLE (NVIDIA, NVIDIA GeForce RTX 4060 Direct3D11 vs_5_0 ps_5_0, D3D11)' },
  { vendor: 'Google Inc. (NVIDIA)', renderer: 'ANGLE (NVIDIA, NVIDIA GeForce RTX 3080 Direct3D11 vs_5_0 ps_5_0, D3D11)' },
  { vendor: 'Google Inc. (NVIDIA)', renderer: 'ANGLE (NVIDIA, NVIDIA GeForce RTX 3070 Direct3D11 vs_5_0 ps_5_0, D3D11)' },
  { vendor: 'Google Inc. (NVIDIA)', renderer: 'ANGLE (NVIDIA, NVIDIA GeForce RTX 3060 Direct3D11 vs_5_0 ps_5_0, D3D11)' },
  { vendor: 'Google Inc. (NVIDIA)', renderer: 'ANGLE (NVIDIA, NVIDIA GeForce RTX 2060 Direct3D11 vs_5_0 ps_5_0, D3D11)' },
  { vendor: 'Google Inc. (NVIDIA)', renderer: 'ANGLE (NVIDIA, NVIDIA GeForce GTX 1660 SUPER Direct3D11 vs_5_0 ps_5_0, D3D11)' },
  { vendor: 'Google Inc. (NVIDIA)', renderer: 'ANGLE (NVIDIA, NVIDIA GeForce GTX 1650 Direct3D11 vs_5_0 ps_5_0, D3D11)' },
  { vendor: 'Google Inc. (Intel)', renderer: 'ANGLE (Intel, Intel(R) UHD Graphics 770 Direct3D11 vs_5_0 ps_5_0, D3D11)' },
  { vendor: 'Google Inc. (Intel)', renderer: 'ANGLE (Intel, Intel(R) UHD Graphics 630 Direct3D11 vs_5_0 ps_5_0, D3D11)' },
  { vendor: 'Google Inc. (Intel)', renderer: 'ANGLE (Intel, Intel(R) Iris(R) Xe Graphics Direct3D11 vs_5_0 ps_5_0, D3D11)' },
  { vendor: 'Google Inc. (Intel)', renderer: 'ANGLE (Intel, Intel(R) Arc(TM) A770 Graphics Direct3D11 vs_5_0 ps_5_0, D3D11)' },
  { vendor: 'Google Inc. (AMD)', renderer: 'ANGLE (AMD, AMD Radeon RX 7800 XT Direct3D11 vs_5_0 ps_5_0, D3D11)' },
  { vendor: 'Google Inc. (AMD)', renderer: 'ANGLE (AMD, AMD Radeon RX 6800 XT Direct3D11 vs_5_0 ps_5_0, D3D11)' },
  { vendor: 'Google Inc. (AMD)', renderer: 'ANGLE (AMD, AMD Radeon RX 6600 Direct3D11 vs_5_0 ps_5_0, D3D11)' },
  { vendor: 'Google Inc. (AMD)', renderer: 'ANGLE (AMD, AMD Radeon(TM) Graphics Direct3D11 vs_5_0 ps_5_0, D3D11)' }
];

const HARDWARE_CORES = [4, 6, 8, 10, 12, 16, 20, 24];
const DEVICE_MEMORIES = [8, 16, 32, 64];

function generateFingerprint(profileId, overrides = {}) {
  const entropy = overrides.nonce || crypto.randomBytes(12).toString('hex');
  const seed = hashString(`${profileId || Date.now()}_${entropy}`);
  const rand = seededRandom(seed);

  const chromeFull = CHROME_VERSIONS[Math.floor(rand() * CHROME_VERSIONS.length)];
  const chromeMajor = chromeFull.split('.')[0];
  const res = overrides.screen || RESOLUTIONS[Math.floor(rand() * RESOLUTIONS.length)];
  const webgl = WEBGL_PROFILES[Math.floor(rand() * WEBGL_PROFILES.length)];
  const cores = HARDWARE_CORES[Math.floor(rand() * HARDWARE_CORES.length)];
  const memory = DEVICE_MEMORIES[Math.floor(rand() * DEVICE_MEMORIES.length)];
  const os = overrides.os || 'Windows';

  const isMobile = os === 'Android' || os === 'iPhone';
  const ANDROID_MODELS = [
    { name: 'Samsung Galaxy S24 Ultra', code: 'SM-S928B', screen: { width: 412, height: 915 }, vendor: 'Qualcomm', renderer: 'Adreno (TM) 750', dpr: 3 },
    { name: 'Samsung Galaxy A54 5G', code: 'SM-A546B', screen: { width: 384, height: 854 }, vendor: 'ARM', renderer: 'Mali-G68 MP5', dpr: 2.625 },
    { name: 'Oppo Reno 11 Pro', code: 'CPH2607', screen: { width: 393, height: 873 }, vendor: 'ARM', renderer: 'Mali-G610 MC6', dpr: 2.75 },
    { name: 'Oppo Find X7', code: 'PHZ110', screen: { width: 412, height: 915 }, vendor: 'ARM', renderer: 'Immortalis-G720', dpr: 3 },
    { name: 'Vivo V30 Pro', code: 'V2319', screen: { width: 393, height: 873 }, vendor: 'ARM', renderer: 'Mali-G610 MC6', dpr: 2.75 },
    { name: 'Vivo X100', code: 'V2309A', screen: { width: 412, height: 915 }, vendor: 'ARM', renderer: 'Immortalis-G720', dpr: 3 },
    { name: 'OnePlus 12', code: 'CPH2581', screen: { width: 412, height: 919 }, vendor: 'Qualcomm', renderer: 'Adreno (TM) 750', dpr: 3 },
    { name: 'Xiaomi 14', code: '23127PN0CG', screen: { width: 393, height: 873 }, vendor: 'Qualcomm', renderer: 'Adreno (TM) 750', dpr: 3 },
    { name: 'Google Pixel 8 Pro', code: 'Pixel 8 Pro', screen: { width: 412, height: 915 }, vendor: 'ARM', renderer: 'Mali-G715', dpr: 3 }
  ];
  const IPHONE_MODELS = [
    { name: 'iPhone 15 Pro Max', code: 'iPhone', screen: { width: 430, height: 932 }, vendor: 'Apple Inc.', renderer: 'Apple GPU', dpr: 3 },
    { name: 'iPhone 14 Pro', code: 'iPhone', screen: { width: 393, height: 852 }, vendor: 'Apple Inc.', renderer: 'Apple GPU', dpr: 3 },
    { name: 'iPhone 13', code: 'iPhone', screen: { width: 390, height: 844 }, vendor: 'Apple Inc.', renderer: 'Apple GPU', dpr: 3 }
  ];

  let chosenModel = null;
  if (os === 'Android') {
    chosenModel = overrides.deviceModel
      ? (ANDROID_MODELS.find((m) => m.name === overrides.deviceModel) || ANDROID_MODELS[Math.floor(rand() * ANDROID_MODELS.length)])
      : ANDROID_MODELS[Math.floor(rand() * ANDROID_MODELS.length)];
  } else if (os === 'iPhone') {
    chosenModel = overrides.deviceModel
      ? (IPHONE_MODELS.find((m) => m.name === overrides.deviceModel) || IPHONE_MODELS[Math.floor(rand() * IPHONE_MODELS.length)])
      : IPHONE_MODELS[Math.floor(rand() * IPHONE_MODELS.length)];
  }

  const finalRes = overrides.screen || (chosenModel ? chosenModel.screen : res);
  const finalWebgl = chosenModel ? { vendor: chosenModel.vendor, renderer: chosenModel.renderer } : webgl;

  const uaByOs = {
    Windows: `Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/${chromeMajor}.0.0.0 Safari/537.36`,
    macOS: `Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/${chromeMajor}.0.0.0 Safari/537.36`,
    Linux: `Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/${chromeMajor}.0.0.0 Safari/537.36`,
    Android: `Mozilla/5.0 (Linux; Android 14; ${chosenModel ? chosenModel.code : 'SM-S928B'}) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/${chromeMajor}.0.0.0 Mobile Safari/537.36`,
    iPhone: `Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/${chromeMajor}.0.0.0 Mobile/15E148 Safari/604.1`
  };
  const platformByOs = { Windows: 'Win32', macOS: 'MacIntel', Linux: 'Linux x86_64', Android: 'Linux armv8l', iPhone: 'iPhone' };

  return {
    seed,
    os,
    deviceModel: chosenModel ? chosenModel.name : os,
    deviceCode: chosenModel ? chosenModel.code : '',
    isMobile,
    hasTouch: isMobile,
    deviceScaleFactor: chosenModel ? chosenModel.dpr : 1,
    maxTouchPoints: isMobile ? 5 : 0,
    userAgent: uaByOs[os] || uaByOs.Windows,
    chromeMajor,
    chromeFull,
    platform: platformByOs[os] || 'Win32',
    screen: finalRes,
    hardwareConcurrency: isMobile ? 8 : cores,
    deviceMemory: isMobile ? 8 : memory,
    webglVendor: overrides.webglVendor || finalWebgl.vendor,
    webglRenderer: overrides.webglRenderer || finalWebgl.renderer,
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
    Object.defineProperty(navigator, 'maxTouchPoints', { get: () => ${fp.maxTouchPoints || 0}, configurable: true });
  } catch (e) {}

  // 3. Spoof Client Hints (Sec-CH-UA / userAgentData)
  try {
    const major = '${fp.chromeMajor || '132'}';
    const isMob = ${Boolean(fp.isMobile)};
    const platName = '${fp.os === 'macOS' ? 'macOS' : fp.os === 'Linux' ? 'Linux' : fp.os === 'Android' ? 'Android' : fp.os === 'iPhone' ? 'iOS' : 'Windows'}';
    const uaData = {
      brands: [
        { brand: 'Not A(Brand', version: '8' },
        { brand: 'Chromium', version: major },
        { brand: 'Google Chrome', version: major }
      ],
      mobile: isMob,
      platform: platName,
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
        mobile: isMob,
        model: '${fp.deviceCode || ''}',
        platform: platName,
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
