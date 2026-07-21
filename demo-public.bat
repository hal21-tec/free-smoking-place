@echo off
cd /d "%~dp0"
title Free smoking place - public demo
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0scripts\demo-public.ps1"
if errorlevel 1 pause
pause
