@echo off
setlocal
title SignAI - Stop
for /f "tokens=5" %%a in ('netstat -aon ^| findstr ":3100" ^| findstr "LISTENING"') do (
  echo Stopping SignAI process %%a...
  taskkill /PID %%a /F >nul 2>nul
)
echo SignAI server on port 3100 has been stopped.
timeout /t 2 /nobreak >nul
