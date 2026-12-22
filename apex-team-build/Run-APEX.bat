@echo off
REM ============================================================
REM APEX AI MEDIA — RUN (WAPCut Studio style)
REM Double-click this file. App seedha khul jayega.
REM Agar app abhi install/build nahi hua hai, to ye file
REM Install-APEX.bat wale steps khud chala degi.
REM ============================================================
title APEX AI MEDIA
cd /d "%~dp0"

REM Agar node_modules nahi hai = pehli baar hai -> installer chalao
if not exist "node_modules" (
  echo Pehli baar hai — installer chal raha hai...
  call "%~dp0Install-APEX.bat"
  exit /b 0
)

where node >nul 2>nul
if errorlevel 1 (
  echo Node.js nahi mila. Install-APEX.bat chalao — wo nodejs.org khol dega.
  pause
  exit /b 1
)

echo APEX AI MEDIA launch ho raha hai...
call npm run start
echo.
echo App band ho gaya. Dobara chalane ke liye ye file dobara double-click karo.
pause
