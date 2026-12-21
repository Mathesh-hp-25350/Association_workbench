@echo off
setlocal

cd /d "%~dp0"
echo =======================================================
echo   Association Workbench 2.0 - Development Mode
echo   Vite Frontend: http://localhost:2404
echo   API Backend  : http://127.0.0.1:2405 (proxied)
echo =======================================================
echo.

where node >nul 2>&1
if errorlevel 1 (
  echo [ERROR] Node.js was not found in PATH.
  pause
  exit /b 1
)

if exist "client\node_modules\vite" (
  rmdir /s /q "client\node_modules"
  if exist "client\package-lock.json" del /f /q "client\package-lock.json"
)
if exist "client\node_modules\esbuild" (
  rmdir /s /q "client\node_modules"
  if exist "client\package-lock.json" del /f /q "client\package-lock.json"
)
if not exist "node_modules" call npm install
if not exist "server\node_modules" call npm --prefix server install
if not exist "client\node_modules" call npm --prefix client install

call npm run dev
if errorlevel 1 (
  echo [ERROR] Development server failed to start.
  pause
  exit /b 1
)
