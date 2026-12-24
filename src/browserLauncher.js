// Apex Browser - Dual Engine Anti-Detect Launcher
// Engine 1: Rebrowser Chromium (CDP Stealth) | Engine 2: Camoufox (C++ Patched Firefox)
process.env.REBROWSER_PATCHES_RUNTIME_FIX_MODE = process.env.REBROWSER_PATCHES_RUNTIME_FIX_MODE || 'addBinding';
const { chromium } = require('rebrowser-playwright-core');
const { execFile } = require('child_process');
const path = require('path');

function applyApexWindowIcon(pngPath, icoFallbackPath, badgeLabel, profileId) {
  if (process.platform !== 'win32') return;
  const imgSource = fs.existsSync(pngPath) ? pngPath : icoFallbackPath;
  if (!fs.existsSync(imgSource)) return;

  const badge = String(badgeLabel || 'A').slice(0, 3);
  const safeId = String(profileId || 'default').replace(/[^a-zA-Z0-9_-]/g, '');
  const psScript = `
    Add-Type -AssemblyName System.Drawing;
    $outIco = [System.IO.Path]::Combine([System.IO.Path]::GetTempPath(), "apex_prof_${safeId}.ico");
    try {
      $src = [System.Drawing.Image]::FromFile("${imgSource.replace(/\\/g, '\\\\')}");
      $bmp = New-Object System.Drawing.Bitmap(256, 256);
      $g = [System.Drawing.Graphics]::FromImage($bmp);
      $g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias;
      $g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic;
      $g.DrawImage($src, 0, 0, 256, 256);
      $bgBrush = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(245, 245, 184, 29));
      $borderPen = New-Object System.Drawing.Pen([System.Drawing.Color]::FromArgb(255, 10, 22, 40), 6);
      $g.FillEllipse($bgBrush, 140, 140, 108, 108);
      $g.DrawEllipse($borderPen, 140, 140, 108, 108);
      $font = New-Object System.Drawing.Font("Segoe UI", 54, [System.Drawing.FontStyle]::Bold, [System.Drawing.GraphicsUnit]::Pixel);
      $txtBrush = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(255, 10, 22, 40));
      $sf = New-Object System.Drawing.StringFormat;
      $sf.Alignment = [System.Drawing.StringAlignment]::Center;
      $sf.LineAlignment = [System.Drawing.StringAlignment]::Center;
      $g.DrawString("${badge}", $font, $txtBrush, (New-Object System.Drawing.RectangleF(140, 142, 108, 108)), $sf);
      $g.Dispose(); $src.Dispose();
      $ms = New-Object System.IO.MemoryStream;
      $bmp.Save($ms, [System.Drawing.Imaging.ImageFormat]::Png);
      $bmp.Dispose();
      $pngBytes = $ms.ToArray(); $ms.Dispose();
      $fs = [System.IO.File]::Create($outIco);
      $bw = New-Object System.IO.BinaryWriter($fs);
      $bw.Write([uint16]0); $bw.Write([uint16]1); $bw.Write([uint16]1);
      $bw.Write([byte]0); $bw.Write([byte]0); $bw.Write([byte]0); $bw.Write([byte]0);
      $bw.Write([uint16]1); $bw.Write([uint16]32);
      $bw.Write([uint32]$pngBytes.Length); $bw.Write([uint32]22);
      $bw.Write($pngBytes); $bw.Close(); $fs.Close();
    } catch {}

    $icoToUse = if (Test-Path $outIco) { $outIco } else { "${icoFallbackPath.replace(/\\/g, '\\\\')}" };
    if (-not (Test-Path $icoToUse)) { return; }

    Add-Type -TypeDefinition @"
    using System;
    using System.Runtime.InteropServices;
    public class WinApexIcon {
      [DllImport("user32.dll", CharSet=CharSet.Auto)]
      public static extern IntPtr SendMessage(IntPtr hWnd, int Msg, IntPtr wParam, IntPtr lParam);
      [DllImport("user32.dll")]
      public static extern bool EnumWindows(EnumWindowsProc lpEnumFunc, IntPtr lParam);
      [DllImport("user32.dll")]
      public static extern uint GetWindowThreadProcessId(IntPtr hWnd, out uint lpdwProcessId);
      [DllImport("user32.dll")]
      public static extern bool IsWindowVisible(IntPtr hWnd);
      public delegate bool EnumWindowsProc(IntPtr hWnd, IntPtr lParam);

      [StructLayout(LayoutKind.Sequential, Pack = 4)]
      public struct PROPERTYKEY { public Guid fmtid; public uint pid; }

      [ComImport, Guid("886D8EEB-8CF2-4446-8D02-CDBA1DBDCF99"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
      public interface IPropertyStore {
        int GetCount(out uint cProps);
        int GetAt(uint iProp, out PROPERTYKEY pkey);
        int GetValue(ref PROPERTYKEY key, [Out] IntPtr pv);
        int SetValue(ref PROPERTYKEY key, IntPtr pv);
        int Commit();
      }

      [DllImport("shell32.dll")]
      public static extern int SHGetPropertyStoreForWindow(IntPtr hwnd, ref Guid iid, out IPropertyStore propertyStore);

      [StructLayout(LayoutKind.Sequential)]
      public struct PROPVARIANT {
        public ushort vt; public ushort w1; public ushort w2; public ushort w3;
        public IntPtr pwszVal; public IntPtr p2;
      }

      public static void SetAppIdAndIcon(IntPtr hwnd, string appId, string iconPath) {
        try {
          Guid iid = new Guid("886D8EEB-8CF2-4446-8D02-CDBA1DBDCF99");
          IPropertyStore store;
          if (SHGetPropertyStoreForWindow(hwnd, ref iid, out store) == 0 && store != null) {
            PROPERTYKEY pkId = new PROPERTYKEY { fmtid = new Guid("9F4C2855-9F79-4B39-A8D0-E1D42DE1D5F3"), pid = 5 };
            PROPERTYKEY pkIcon = new PROPERTYKEY { fmtid = new Guid("9F4C2855-9F79-4B39-A8D0-E1D42DE1D5F3"), pid = 3 };
            SetStringProp(store, ref pkId, appId);
            SetStringProp(store, ref pkIcon, iconPath + ",0");
            store.Commit();
            Marshal.ReleaseComObject(store);
          }
        } catch {}
      }

      private static void SetStringProp(IPropertyStore store, ref PROPERTYKEY key, string val) {
        PROPVARIANT pv = new PROPVARIANT();
        pv.vt = 31; // VT_LPWSTR
        pv.pwszVal = Marshal.StringToCoTaskMemUni(val);
        IntPtr ptr = Marshal.AllocHGlobal(Marshal.SizeOf(pv));
        Marshal.StructureToPtr(pv, ptr, false);
        store.SetValue(ref key, ptr);
        Marshal.FreeCoTaskMem(pv.pwszVal);
        Marshal.FreeHGlobal(ptr);
      }
    }
"@;
    $ico = New-Object System.Drawing.Icon($icoToUse);
    $procs = Get-CimInstance Win32_Process -Filter "Name='chrome.exe' OR Name='msedge.exe' OR Name='camoufox.exe' OR Name='firefox.exe'" -ErrorAction SilentlyContinue | Where-Object { $_.CommandLine -and $_.CommandLine -like "*${safeId}*" } | Select-Object -ExpandProperty ProcessId;
    if (-not $procs) { return; }
    [WinApexIcon]::EnumWindows({
      param($hwnd, $lparam)
      if ([WinApexIcon]::IsWindowVisible($hwnd)) {
        [uint32]$pidOut = 0;
        [WinApexIcon]::GetWindowThreadProcessId($hwnd, [ref]$pidOut) | Out-Null;
        if ($procs -contains [int]$pidOut) {
          [WinApexIcon]::SetAppIdAndIcon($hwnd, "com.apexaimedia.profile.${safeId}", $icoToUse);
          [WinApexIcon]::SendMessage($hwnd, 0x0080, [IntPtr]0, $ico.Handle) | Out-Null;
          [WinApexIcon]::SendMessage($hwnd, 0x0080, [IntPtr]1, $ico.Handle) | Out-Null;
        }
      }
      return $true;
    }, [IntPtr]::Zero) | Out-Null;
  `;
  const os = require('os');
  const tmpPs1 = path.join(os.tmpdir(), `apex_icon_${safeId}.ps1`);
  try {
    fs.writeFileSync(tmpPs1, psScript, 'utf8');
  } catch (_) {
    return;
  }
  execFile('powershell.exe', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-WindowStyle', 'Hidden', '-File', tmpPs1], () => {
    try { fs.unlinkSync(tmpPs1); } catch (_) {}
  });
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

    if (engine === 'camoufox' && !fp?.isMobile) {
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

      const isMob = Boolean(fp?.isMobile);
      context = await chromium.launchPersistentContext(userDataDir, {
        executablePath: executablePath || undefined,
        headless: false,
        args,
        ignoreDefaultArgs: ['--enable-automation'],
        viewport: isMob ? { width: fp.screen?.width || 412, height: fp.screen?.height || 915 } : null,
        isMobile: isMob ? true : undefined,
        hasTouch: isMob ? true : undefined,
        deviceScaleFactor: isMob ? (fp.deviceScaleFactor || 3) : undefined,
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

    // Apply numbered Apex Browser icon to launched profile window on Windows taskbar
    const pngPath = path.join(__dirname, '..', 'icon.png');
    const icoPath = path.join(__dirname, '..', 'icon.ico');
    const badgeNum = (profile.name || '').match(/\d+/)?.[0] || String(activeSessions.size);
    setTimeout(() => applyApexWindowIcon(pngPath, icoPath, badgeNum, profile.id), 1200);
    setTimeout(() => applyApexWindowIcon(pngPath, icoPath, badgeNum, profile.id), 3000);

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
