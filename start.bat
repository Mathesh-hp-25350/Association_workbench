@echo off
setlocal enabledelayedexpansion

cd /d "%~dp0"
echo =======================================================
echo   Association Workbench 2.0 - Windows Launcher
echo   Target URL: http://localhost:2404
echo =======================================================
echo.

where node >nul 2>&1
if errorlevel 1 (
  echo [ERROR] Node.js was not found in PATH.
  echo Please install Node.js 20 LTS or newer from https://nodejs.org/ and try again.
  pause
  exit /b 1
)

where npm >nul 2>&1
if errorlevel 1 (
  echo [ERROR] npm was not found in PATH.
  pause
  exit /b 1
)

if not exist ".env" (
  echo [INFO] .env not found. Creating .env from .env.example...
  copy ".env.example" ".env" >nul
  echo [WARN] Please configure ZOHO_CLIENT_SECRET, SESSION_SECRET, and ADMIN_PASSWORD_HASH in .env before signing in.
)

if not exist "server\node_modules" (
  echo [STEP 1/3] Installing backend dependencies...
  call npm --prefix server install
  if errorlevel 1 (
    echo [ERROR] Failed to install server dependencies.
    pause
    exit /b 1
  )
)

if exist "client\node_modules\vite" (
  echo [INFO] Migrating client bundler to pure-JS Webpack/Babel for Application Control compatibility...
  rmdir /s /q "client\node_modules"
  if exist "client\package-lock.json" del /f /q "client\package-lock.json"
)

if exist "client\node_modules\esbuild" (
  echo [INFO] Removing incompatible esbuild binaries from client\node_modules...
  rmdir /s /q "client\node_modules"
  if exist "client\package-lock.json" del /f /q "client\package-lock.json"
)

if not exist "client\node_modules" (
  echo [STEP 2/3] Installing frontend dependencies...
  call npm --prefix client install
  if errorlevel 1 (
    echo [ERROR] Failed to install client dependencies.
    pause
    exit /b 1
  )
)

echo [STEP 3/3] Building React production bundle...
call npm --prefix client run build
if errorlevel 1 (
  echo [ERROR] Frontend build failed.
  pause
  exit /b 1
)

echo.
echo [START] Launching Association Workbench on http://localhost:2404 ...
call npm --prefix server run start
if errorlevel 1 (
  echo.
  echo [ERROR] Server exited with an error. Check port 2404 availability and .env settings.
  pause
  exit /b 1
)
