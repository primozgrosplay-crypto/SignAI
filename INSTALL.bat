@echo off
setlocal
cd /d "%~dp0"
title SignAI - Install
where node >nul 2>nul
if errorlevel 1 (
  echo.
  echo [ERROR] Node.js was not found.
  echo Please install Node.js LTS from https://nodejs.org/ then run INSTALL.bat again.
  echo.
  pause
  exit /b 1
)
echo Installing SignAI dependencies...
call npm install
if errorlevel 1 (
  echo.
  echo [ERROR] Installation failed. See the messages above.
  pause
  exit /b 1
)
echo.
echo Installation complete. You can now double-click START.bat.
pause
