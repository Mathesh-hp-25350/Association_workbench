<#
  Installs Association Workbench as a hidden background task that starts when you log in to Windows
  (PostgreSQL + the web server, no window to keep open). Run it from a NORMAL (non-admin) window via install-service.bat.
  Open the app at http://localhost:2404 .  Logs: logs\workbench.log
#>
param([switch]$Rebuild)

$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $PSScriptRoot
Set-Location -LiteralPath $root
$taskName = "Association Workbench (auto start)"

$id = [Security.Principal.WindowsIdentity]::GetCurrent()
if (([Security.Principal.WindowsPrincipal]$id).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)) {
  throw "Run this from a normal (non-admin) window - PostgreSQL cannot run elevated."
}
$user = $id.Name

Write-Host "[1/4] Preparing PostgreSQL, packages and the web client..." -ForegroundColor Cyan
$prepArgs = @("-NoProfile", "-ExecutionPolicy", "Bypass", "-File", (Join-Path $PSScriptRoot "run.ps1"), "-PrepareOnly")
if ($Rebuild) { $prepArgs += "-Rebuild" }
& powershell.exe @prepArgs
if ($LASTEXITCODE -ne 0) { throw "Preparation failed - fix the error above and run again." }

Write-Host "[2/4] Stopping anything already running..." -ForegroundColor Cyan
foreach ($old in @($taskName, "Association Workbench 2.0", "Association Workbench PostgreSQL")) {
  $t = Get-ScheduledTask -TaskName $old -ErrorAction SilentlyContinue
  if ($t) {
    try {
      Stop-ScheduledTask -TaskName $old -ErrorAction SilentlyContinue
      if ($old -ne $taskName) { Unregister-ScheduledTask -TaskName $old -Confirm:$false; Write-Host "      removed old task '$old'" }
    } catch {
      Write-Host "      could not remove old task '$old' (created as administrator). Remove it from an Administrator window: Unregister-ScheduledTask -TaskName '$old' -Confirm:`$false" -ForegroundColor Yellow
    }
  }
}
# Stop a leftover server of THIS project that still holds the port
$serverPath = (Join-Path $root "server\server.js")
Get-CimInstance Win32_Process -Filter "Name='node.exe'" -ErrorAction SilentlyContinue |
  Where-Object { $_.CommandLine -and $_.CommandLine -like "*$serverPath*" } |
  ForEach-Object { Write-Host "      stopping old server process $($_.ProcessId)"; Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }

Write-Host "[3/4] Registering the startup task..." -ForegroundColor Cyan
$script = Join-Path $PSScriptRoot "background-run.ps1"
$action = New-ScheduledTaskAction -Execute "powershell.exe" `
  -Argument "-NoProfile -WindowStyle Hidden -ExecutionPolicy Bypass -File `"$script`"" -WorkingDirectory $root
$trigger = New-ScheduledTaskTrigger -AtLogOn -User $user
$principal = New-ScheduledTaskPrincipal -UserId $user -LogonType Interactive -RunLevel Limited
$settings = New-ScheduledTaskSettingsSet -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -StartWhenAvailable `
  -RestartCount 5 -RestartInterval (New-TimeSpan -Minutes 1) -ExecutionTimeLimit ([TimeSpan]::Zero) -MultipleInstances IgnoreNew
Register-ScheduledTask -TaskName $taskName -Action $action -Trigger $trigger -Principal $principal -Settings $settings `
  -Description "Runs PostgreSQL and Association Workbench in the background at logon." -Force | Out-Null
Start-ScheduledTask -TaskName $taskName

Write-Host "[4/4] Waiting for the app to answer..." -ForegroundColor Cyan
$up = $false
for ($i = 0; $i -lt 40 -and -not $up; $i++) {
  Start-Sleep -Seconds 2
  try { $r = Invoke-WebRequest -Uri "http://localhost:2404/api/health" -UseBasicParsing -TimeoutSec 3; $up = ($r.StatusCode -eq 200) } catch { }
}
Write-Host ""
if ($up) {
  Write-Host "Association Workbench is running in the background: http://localhost:2404" -ForegroundColor Green
  Write-Host "It starts automatically every time you log in. Log file: $root\logs\workbench.log"
} else {
  Write-Host "The task is registered but the app did not answer yet. Check: $root\logs\workbench.log" -ForegroundColor Yellow
}
