@echo off
cd /d "%~dp0"
title Free smoking place - STOP demo
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0scripts\stop-demo.ps1"
echo.
pause
