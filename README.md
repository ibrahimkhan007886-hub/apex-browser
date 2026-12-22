# Apex Browser

Free, local Windows 10/11 (64-bit) Multi-Profile & Fail-Closed Proxy Browser Manager with **Public** (10 free profiles) and **Admin** (unlimited profiles) editions.

## Features
- **Profile Manager:** Create, Edit, Delete, Clone, Disable, Pin to Top, Tags, Groups, Search/Filter, Batch Launch, CSV Export, and ZIP Backup & Recovery (export/import profiles with user data).
- **Per-Profile Proxy + Fail-Closed Kill-Switch:** HTTP, HTTPS, and SOCKS5 support with `ip:port:username:password` auto-split, live Proxy Check (`ipwho.is`, `ip-api.com`, `ipinfo.io`), remote DNS routing (`--host-resolver-rules`), WebRTC non-proxied UDP restriction, and fail-closed local proxy relay (never falls back to direct internet if the proxy disconnects).
- **Two Modes:**
  - **Local Web Dashboard** (runs immediately with Node.js — zero extra binaries)
  - **Electron Desktop App / Windows `.exe`** (NSIS installer & portable `.exe` via `electron-builder`)

## Quick Start

### 1. Local Web Dashboard (Runs Immediately)
```powershell
npm.cmd run start:web:admin
# or Public Edition (10 profile limit):
npm.cmd run start:web:public
```

### 2. Electron Desktop App & Building Windows `.exe`
Because npm 11 blocks postinstall scripts by default, run Electron's binary installer once if you haven't already:
```powershell
node node_modules/electron/install.js
```
Then launch or build `.exe`:
```powershell
npm.cmd run start:admin
npm.cmd run start:public

# Build Windows x64 installer + portable .exe:
npm.cmd run build:public
npm.cmd run build:admin
```

### 3. Run Automated Tests
```powershell
npm.cmd test
```
