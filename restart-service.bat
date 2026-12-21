@echo off
rem Restarts the hidden background app.
rem   restart-service.bat             restart the app
rem   restart-service.bat -Rebuild    rebuild the web client first (after git pull)
rem   restart-service.bat -WithDb     also restart PostgreSQL
cd /d "%~dp0"
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0scripts\restart-autostart.ps1" %*
pause
