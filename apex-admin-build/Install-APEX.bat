@echo off
REM ============================================================
REM APEX AI MEDIA — ONE-CLICK INSTALLER (WAPCut Studio style)
REM Double-click this file. No terminal typing needed.
REM 1) Checks Node.js — if missing, opens nodejs.org download
REM 2) Runs npm install automatically
REM 3) Runs npm run build (Windows installer .exe)
REM 4) Creates Desktop + Start Menu shortcut, then launches app
REM ============================================================
title APEX AI MEDIA — Install
cd /d "%~dp0"
echo.
echo  ============================================
echo   APEX AI MEDIA — One-Click Install
echo  ============================================
echo.

REM --- 1) Node.js check ---
where node >nul 2>nul
if errorlevel 1 (
  echo [1/4] Node.js NAHI mila. nodejs.org khul raha hai...
  echo       Wahan se LTS version download karke install karo,
  echo       phir PC restart karke ye file dobara double-click karo.
  start https://nodejs.org/
  pause
  exit /b 1
)
for /f "tokens=*" %%v in ('node -v') do echo [1/4] Node.js mil gaya: %%v

REM --- 2) npm install ---
echo.
echo [2/4] npm install chal raha hai... (pehli baar 1-3 minute lagega, internet chahiye)
call npm install
if errorlevel 1 (
  echo.
  echo [ERROR] npm install fail ho gaya.
  echo         Node.js LTS dobara install karo, phir ye file dobara chalao.
  echo         Error ka screenshot bhej dena.
  pause
  exit /b 1
)

REM --- 3) Build Windows installer ---
echo.
echo [3/4] Installer ban raha hai (npm run build)... isme kuch minute lag sakte hain.
call npm run build
if errorlevel 1 (
  echo.
  echo [NOTE] Build fail ho gaya, par app phir bhi chal sakta hai.
  echo        Neeche app seedha launch ho raha hai (npm run start).
  goto :launch
)
echo [3/4] Installer ban gaya: dist folder me "APEX AI MEDIA Setup" .exe milega.

REM --- 4) Desktop + Start Menu shortcut to the built app ---
echo.
echo [4/4] Desktop + Start Menu shortcut bana raha hoon...
powershell -NoProfile -ExecutionPolicy Bypass -Command "$exe = Get-ChildItem -Path '%~dp0dist' -Filter '*.exe' -Recurse -ErrorAction SilentlyContinue | Where-Object { $_.Name -match 'Setup' } | Select-Object -First 1; if ($exe) { $W = New-Object -ComObject WScript.Shell; $s = $W.CreateShortcut(\"$env:USERPROFILE\Desktop\APEX AI MEDIA.lnk\"); $s.TargetPath = $exe.FullName; $s.WorkingDirectory = $exe.DirectoryName; $s.Save(); $s2 = $W.CreateShortcut(\"$env:APPDATA\Microsoft\Windows\Start Menu\Programs\APEX AI MEDIA.lnk\"); $s2.TargetPath = $exe.FullName; $s2.WorkingDirectory = $exe.DirectoryName; $s2.Save(); Write-Host 'Shortcut ban gaya.' } else { Write-Host 'Setup .exe nahi mila — shortcut nahi bana.' }"

:launch
echo.
echo App launch ho raha hai...
call npm run start
echo.
echo App band ho gaya. Dobara chalane ke liye Run-APEX.bat double-click karo.
pause
