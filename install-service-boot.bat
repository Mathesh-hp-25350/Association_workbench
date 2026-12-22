@echo off
rem Run AFTER install-service.bat has worked once. Right-click this file -> "Run as administrator".
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0scripts\register-boot-task.ps1"
echo.
pause
