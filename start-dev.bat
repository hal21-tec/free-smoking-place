@echo off
cd /d "%~dp0"
title Free smoking place
echo Free smoking place
echo ------------------
if not exist "node_modules\" (
  echo npm install...
  call npm install
)
if not exist "prisma\dev.db" (
  echo DB init...
  call npm run db:reset
)
echo Starting http://localhost:3000
start "" "http://localhost:3000"
call npm run dev
pause
