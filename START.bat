@echo off
setlocal
cd /d "%~dp0"

title NOVA Server - Port 3100

where node >nul 2>nul
if errorlevel 1 (
  echo [ERROR] Node.js was not found. Run INSTALL.bat after installing Node.js LTS.
  pause
  exit /b 1
)

if not exist node_modules (
  echo NOVA is not installed yet. Running INSTALL.bat...
  call INSTALL.bat
  if errorlevel 1 exit /b 1
)

echo.
echo ========================================
echo   NOVA - Production Mode
echo ========================================
echo.

if not exist ".next\BUILD_ID" (
  echo Building NOVA...
  call npm run build

  if errorlevel 1 (
    echo.
    echo [ERROR] NOVA build failed.
    pause
    exit /b 1
  )
)

echo Starting NOVA at http://localhost:3100
start "" cmd /c "timeout /t 3 /nobreak >nul & start http://localhost:3100"

call npm start