@echo off
title Apex Browser by Ibrahim Khan
cd /d "%~dp0"
set APEX_EDITION=admin
call "%~dp0node_modules\.bin\electron.cmd" .
pause
