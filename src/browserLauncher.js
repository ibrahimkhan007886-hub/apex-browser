// Apex Browser - Dual Engine Anti-Detect Launcher
// Engine 1: Rebrowser Chromium (CDP Stealth) | Engine 2: Camoufox (C++ Patched Firefox)
process.env.REBROWSER_PATCHES_RUNTIME_FIX_MODE = process.env.REBROWSER_PATCHES_RUNTIME_FIX_MODE || 'addBinding';
const { chromium } = require('rebrowser-playwright-core');
const { execFile } = require('child_process');
const path = require('path');

function applyApexWindowIcon(iconPath) {
  if (process.platform !== 'win32' || !fs.existsSync(iconPath)) return;
  const psScript = `
    Add-Type -TypeDefinition @"
    using System;
    using System.Runtime.InteropServices;
    public class WinIcon {
      [DllImport("user32.dll", CharSet=CharSet.Auto)]
      public static extern IntPtr SendMessage(IntPtr hWnd, int Msg, IntPtr wParam, IntPtr lParam);
      [DllImport("user32.dll")]
      public static extern bool EnumWindows(EnumWindowsProc lpEnumFunc, IntPtr lParam);
      [DllImport("user32.dll")]
      public static extern uint GetWindowThreadProcessId(IntPtr hWnd, out uint lpdwProcessId);
      [DllImport("user32.dll")]
      public static extern bool IsWindowVisible(IntPtr hWnd);
      public delegate bool EnumWindowsProc(IntPtr hWnd, IntPtr lParam);
    }
"@;
    Add-Type -AssemblyName System.Drawing;
    $ico = New-Object System.Drawing.Icon("${iconPath.replace(/\\/g, '\\\\')}");
    $procs = Get-Process -Name chrome,msedge,camoufox,firefox -ErrorAction SilentlyContinue | Select-Object -ExpandProperty Id;
    [WinIcon]::EnumWindows({
      param($hwnd, $lparam)
      if ([WinIcon]::IsWindowVisible($hwnd)) {
        [uint32]$pidOut = 0;
        [WinIcon]::GetWindowThreadProcessId($hwnd, [ref]$pidOut) | Out-Null;
        if ($procs -contains [int]$pidOut) {
          [WinIcon]::SendMessage($hwnd, 0x0080, [IntPtr]0, $ico.Handle) | Out-Null;
          [WinIcon]::SendMessage($hwnd, 0x0080, [IntPtr]1, $ico.Handle) | Out-Null;
        }
      }
      return $true;
    }, [IntPtr]::Zero) | Out-Null;
  `;
  execFile('powershell.exe', ['-NoProfile', '-WindowStyle', 'Hidden', '-Command', psScript], () => {});
}
const fs = require('fs');
const { buildStealthScript, generateFingerprint } = require('./fingerprint');
const { checkProxy, createProfileTunnel, closeProfileTunnel } = require('./proxy');

const activeSessions = new Map(); // profileId -> { context, tunnelUrl }

function findChromeExecutable() {
  const candidates = [
    process.env['PROGRAMFILES'] && path.join(process.env['PROGRAMFILES'], 'Google', 'Chrome', 'Application', 'chrome.exe'),
    process.env['PROGRAMFILES(X86)'] && path.join(process.env['PROGRAMFILES(X86)'], 'Google', 'Chrome', 'Application', 'chrome.exe'),
    process.env['LOCALAPPDATA'] && path.join(process.env['LOCALAPPDATA'], 'Google', 'Chrome', 'Application', 'chrome.exe'),
    process.env['PROGRAMFILES(X86)'] && path.join(process.env['PROGRAMFILES(X86)'], 'Microsoft', 'Edge', 'Application', 'msedge.exe'),
    process.env['PROGRAMFILES'] && path.join(process.env['PROGRAMFILES'], 'Microsoft', 'Edge', 'Application', 'msedge.exe')
  ].filter(Boolean);

  for (const exe of candidates) {
    if (fs.existsSync(exe)) return exe;
  }
  return null;
}

async function launchProfile(profile, dataRoot, onStatus) {
  if (activeSessions.has(profile.id)) {
    return { ok: true, alreadyRunning: true };
  }

  let tunnelUrl = null;
  let geoInfo = null;

  // Step 1: If proxy is configured, check it first (Fail-Closed + Backup Proxy Auto-Failover)
  if (profile.proxy && profile.proxy.host && profile.proxy.port) {
    if (onStatus) onStatus('Proxy check kar rahe hain...');
    let activeProxy = profile.proxy;
    let check = await checkProxy(activeProxy);
    if (!check.ok && profile.backupProxy && profile.backupProxy.host && profile.backupProxy.port) {
      if (onStatus) onStatus('Primary proxy failed — trying Backup Proxy failover...');
      const backupCheck = await checkProxy(profile.backupProxy);
      if (backupCheck.ok) {
        activeProxy = profile.backupProxy;
        check = backupCheck;
      }
    }
    if (!check.ok) {
      return {
        ok: false,
        error: `Proxy kaam nahi rahi — check karo, browser open nahi hoga (${check.error})`
      };
    }
    geoInfo = check;
    if (onStatus) {
      onStatus(`Connected — ${check.ip} • ${check.country} • ${check.timezone} • ${check.ping}ms`);
    }
    tunnelUrl = await createProfileTunnel(activeProxy);
  } else {
    if (onStatus) onStatus('Launching without proxy (Anti-Detect mode)...');
  }

  const userDataDir = path.join(dataRoot, 'profiles_data', profile.id);
  fs.mkdirSync(userDataDir, { recursive: true });

  const fp = profile.randomFingerprintOnStartup
    ? generateFingerprint(profile.id, { nonce: String(Date.now()), os: profile.fingerprint?.os })
    : profile.fingerprint;
  let engine = profile.engine || 'camoufox';
  const executablePath = findChromeExecutable();

  try {
    let context;

    if (engine === 'camoufox') {
      try {
        if (onStatus) onStatus('Launching Auto-Stealth Engine (Apex Fox C++)...');
        const { Camoufox } = await import('camoufox-js');
        const osMap = { Windows: 'windows', macOS: 'macos', Linux: 'linux' };
        const camoufoxOpts = {
          headless: false,
          user_data_dir: userDataDir,
          os: osMap[fp?.os || 'Windows'] || 'windows',
          humanize: true
        };
        if (tunnelUrl) {
          camoufoxOpts.proxy = { server: tunnelUrl };
        }
        context = await Camoufox(camoufoxOpts);
      } catch (foxErr) {
        if (onStatus) onStatus('Auto-switching to Apex Chrome (Rebrowser Stealth)...');
        engine = 'chrome';
      }
    }

    if (engine !== 'camoufox') {
      const args = [
        '--disable-blink-features=AutomationControlled',
        '--no-first-run',
        '--no-default-browser-check',
        '--disable-quic',
        '--test-type',
        '--force-webrtc-ip-handling-policy=disable_non_proxied_udp',
        `--window-size=${fp.screen?.width || 1366},${fp.screen?.height || 768}`
      ];

      if (Array.isArray(profile.extensions) && profile.extensions.length > 0) {
        const validExts = profile.extensions.filter((extPath) => fs.existsSync(extPath));
        if (validExts.length > 0) {
          args.push(`--disable-extensions-except=${validExts.join(',')}`);
          args.push(`--load-extension=${validExts.join(',')}`);
        }
      }

      if (tunnelUrl) {
        args.push(`--proxy-server=${tunnelUrl}`);
      }

      context = await chromium.launchPersistentContext(userDataDir, {
        executablePath: executablePath || undefined,
        headless: false,
        args,
        ignoreDefaultArgs: ['--enable-automation'],
        viewport: null,
        userAgent: fp.userAgent,
        locale: geoInfo?.countryCode === 'US' ? 'en-US' : (fp.locale || 'en-US'),
        timezoneId: geoInfo?.timezone || fp.timezone || 'America/New_York',
        geolocation: geoInfo?.lat && geoInfo?.lon ? { latitude: geoInfo.lat, longitude: geoInfo.lon } : undefined,
        permissions: geoInfo?.lat ? ['geolocation'] : []
      });

      const stealthScript = buildStealthScript(fp, {
        webrtcMode: profile.webrtcMode || 'altered'
      });
      await context.addInitScript(stealthScript);
    }

    // Import JSON cookies if provided
    if (profile.cookiesRaw && profile.cookiesRaw.trim().startsWith('[')) {
      try {
        const parsedCookies = JSON.parse(profile.cookiesRaw);
        if (Array.isArray(parsedCookies) && parsedCookies.length > 0) {
          const normalized = parsedCookies
            .filter((c) => c && c.name && c.value && (c.domain || c.url))
            .map((c) => ({
              name: String(c.name),
              value: String(c.value),
              domain: c.domain,
              path: c.path || '/',
              httpOnly: Boolean(c.httpOnly),
              secure: Boolean(c.secure)
            }));
          if (normalized.length) await context.addCookies(normalized);
        }
      } catch (_) {}
    }

    const pages = context.pages();
    const firstPage = pages.length > 0 ? pages[0] : await context.newPage();

    const startupTabs = (profile.startupTabs || '')
      .split(/\r?\n/)
      .map((u) => u.trim())
      .filter(Boolean)
      .map((u) => (/^https?:\/\//i.test(u) ? u : `https://${u}`));

    if (startupTabs.length > 0) {
      firstPage.goto(startupTabs[0], { waitUntil: 'domcontentloaded', timeout: 30000 }).catch(() => {});
      for (let i = 1; i < startupTabs.length; i++) {
        context.newPage().then((p) => p.goto(startupTabs[i], { waitUntil: 'domcontentloaded', timeout: 30000 }).catch(() => {})).catch(() => {});
      }
    } else if (tunnelUrl) {
      firstPage.goto('https://whatismyipaddress.com/', { waitUntil: 'domcontentloaded', timeout: 30000 }).catch(() => {});
    } else {
      firstPage.goto('https://www.google.com/', { waitUntil: 'domcontentloaded', timeout: 30000 }).catch(() => {});
    }

    activeSessions.set(profile.id, { context, tunnelUrl });

    // Apply custom Apex Browser icon to launched profile window on Windows taskbar
    const icoPath = path.join(__dirname, '..', 'icon.ico');
    setTimeout(() => applyApexWindowIcon(icoPath), 1200);
    setTimeout(() => applyApexWindowIcon(icoPath), 3000);

    context.on('close', async () => {
      activeSessions.delete(profile.id);
      await closeProfileTunnel(tunnelUrl);
      if (onStatus) onStatus('CLOSED');
    });

    return { ok: true, geoInfo };
  } catch (err) {
    await closeProfileTunnel(tunnelUrl);
    return { ok: false, error: `Browser launch failed: ${err.message}` };
  }
}

async function stopProfile(profileId) {
  const session = activeSessions.get(profileId);
  if (!session) return { ok: true };
  try {
    await session.context.close();
  } catch (e) {}
  await closeProfileTunnel(session.tunnelUrl);
  activeSessions.delete(profileId);
  return { ok: true };
}

function isProfileRunning(profileId) {
  return activeSessions.has(profileId);
}

function getActiveSessions() {
  return activeSessions;
}

module.exports = {
  launchProfile,
  stopProfile,
  isProfileRunning,
  getActiveSessions
};
