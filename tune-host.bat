@echo off
rem Right-click -> "Run as administrator". Makes the host laptop answer fast when nobody is signed in.
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0scripts\tune-host.ps1"
echo.
pause
