<#
  Run this from an ADMINISTRATOR window (via install-service-boot.bat) AFTER install-service.bat has worked once.
  It re-registers the same startup task so that it
    - starts at Windows BOOT (no one needs to log in), and also at logon,
    - runs as YOU in a background session, so closing or signing out of Remote Desktop does not stop it,
    - still runs NOT elevated (PostgreSQL cannot run elevated).
#>
$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $PSScriptRoot
$taskName = "Association Workbench (auto start)"

$id = [Security.Principal.WindowsIdentity]::GetCurrent()
if (-not ([Security.Principal.WindowsPrincipal]$id).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)) {
  throw "Run this from an Administrator window (install-service-boot.bat asks for it)."
}
$user = $id.Name   # same account you normally use; the task itself runs non-elevated

$script = Join-Path $PSScriptRoot "background-run.ps1"
$action = New-ScheduledTaskAction -Execute "powershell.exe" `
  -Argument "-NoProfile -WindowStyle Hidden -ExecutionPolicy Bypass -File `"$script`"" -WorkingDirectory $root
$settings = New-ScheduledTaskSettingsSet -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -StartWhenAvailable `
  -RestartCount 5 -RestartInterval (New-TimeSpan -Minutes 1) -ExecutionTimeLimit ([TimeSpan]::Zero) -MultipleInstances IgnoreNew -Priority 4
$triggers = @((New-ScheduledTaskTrigger -AtStartup), (New-ScheduledTaskTrigger -AtLogOn -User $user))
# "Run whether user is logged on or not": Windows stores your password for the task and starts it in a full background logon with
# your profile loaded (PostgreSQL and Node need that; the lighter S4U logon was not enough). The password goes only to Windows.
Write-Host "Enter the Windows password of $user (needed once so the task can run after you sign out):" -ForegroundColor Cyan
$secure = Read-Host -AsSecureString
$plain = [Runtime.InteropServices.Marshal]::PtrToStringAuto([Runtime.InteropServices.Marshal]::SecureStringToBSTR($secure))
if (-not $plain) { throw "A password is required." }

Stop-ScheduledTask -TaskName $taskName -ErrorAction SilentlyContinue
$serverPath = (Join-Path $root "server\server.js")
Get-CimInstance Win32_Process -Filter "Name='node.exe'" -ErrorAction SilentlyContinue |
  Where-Object { $_.CommandLine -and $_.CommandLine -like "*$serverPath*" } |
  ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }

Register-ScheduledTask -TaskName $taskName -Action $action -Trigger $triggers -Settings $settings -User $user -Password $plain -RunLevel Limited `
  -Description "Runs PostgreSQL and Association Workbench in the background at boot and logon." -Force | Out-Null
$plain = $null
Start-ScheduledTask -TaskName $taskName
Write-Host "Registered '$taskName' for ${user}: starts at boot and survives sign-out." -ForegroundColor Green

$up = $false
for ($i = 0; $i -lt 45 -and -not $up; $i++) {
  Start-Sleep -Seconds 2
  try { $r = Invoke-WebRequest -Uri "http://localhost:2404/api/health" -UseBasicParsing -TimeoutSec 3; $up = ($r.StatusCode -eq 200) } catch { }
}
if ($up) { Write-Host "App answers on http://localhost:2404" -ForegroundColor Green }
else {
  Write-Host "Task registered, but the app did not answer yet. Last log lines:" -ForegroundColor Yellow
  Get-Content -LiteralPath (Join-Path $root "logs\workbench.log") -Tail 25 -ErrorAction SilentlyContinue
}
