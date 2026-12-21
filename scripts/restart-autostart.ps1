<#
  Restarts the hidden background app (use after changing .env or pulling code).
  -WithDb    also restart the local PostgreSQL
  -Rebuild   rebuild the web client first (after pulling new code)
#>
param([switch]$WithDb, [switch]$Rebuild)

$ErrorActionPreference = "Continue"
$root = Split-Path -Parent $PSScriptRoot
$taskName = "Association Workbench (auto start)"

if (-not (Get-ScheduledTask -TaskName $taskName -ErrorAction SilentlyContinue)) {
  throw "The background task is not installed. Run install-service.bat first."
}

Write-Host "Stopping the app..." -ForegroundColor Cyan
Stop-ScheduledTask -TaskName $taskName -ErrorAction SilentlyContinue
$serverPath = (Join-Path $root "server\server.js")
Get-CimInstance Win32_Process -Filter "Name='node.exe'" -ErrorAction SilentlyContinue |
  Where-Object { $_.CommandLine -and $_.CommandLine -like "*$serverPath*" } |
  ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }

if ($WithDb) {
  Write-Host "Restarting PostgreSQL..." -ForegroundColor Cyan
  & (Join-Path $PSScriptRoot "ensure-postgres.ps1") -Stop
}
if ($Rebuild) {
  Write-Host "Rebuilding the web client..." -ForegroundColor Cyan
  & (Get-Command npm.cmd).Source --prefix (Join-Path $root "client") run build
}

Write-Host "Starting the app..." -ForegroundColor Cyan
Start-ScheduledTask -TaskName $taskName
$up = $false
for ($i = 0; $i -lt 40 -and -not $up; $i++) {
  Start-Sleep -Seconds 2
  try { $r = Invoke-WebRequest -Uri "http://localhost:2404/api/health" -UseBasicParsing -TimeoutSec 3; $up = ($r.StatusCode -eq 200) } catch { }
}
if ($up) { Write-Host "Running again: http://localhost:2404" -ForegroundColor Green }
else { Write-Host "Not answering yet. Check $root\logs\workbench.log" -ForegroundColor Yellow }
