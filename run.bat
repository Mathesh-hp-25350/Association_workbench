@echo off
rem One-click setup and run: PostgreSQL + dependencies + build + server.
rem   run.bat            normal start
rem   run.bat -Rebuild   rebuild the web client first (after pulling new code)
rem   run.bat -StopDb    stop the local PostgreSQL
cd /d "%~dp0"
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0scripts\run.ps1" %*
if errorlevel 1 (
  echo.
  echo [ERROR] Setup or server exited with an error. See the message above.
)
pause
