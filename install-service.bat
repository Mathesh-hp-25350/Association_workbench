@echo off
rem Installs Association Workbench as a hidden background task that starts at every logon (no window to keep open).
rem   install-service.bat              install / update
rem   install-service.bat -Rebuild     also rebuild the web client (after pulling new code)
rem   uninstall-service.bat            remove it
cd /d "%~dp0"
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0scripts\install-autostart.ps1" %*
pause
