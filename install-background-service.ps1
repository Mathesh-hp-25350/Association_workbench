#Requires -RunAsAdministrator
param(
  [switch]$UseCurrentUser,
  [switch]$ForwardPort80
)

$ErrorActionPreference = "Stop"

$taskName = "Association Workbench 2.0"
$firewallRuleName = "Association Workbench Port 2404"
$firewallRulePort80 = "Association Workbench Port 80"
$projectDir = $PSScriptRoot
$serverScript = Join-Path $projectDir "server\server.js"
$distIndex = Join-Path $projectDir "client\dist\index.html"
$logDir = Join-Path $projectDir "logs"
$logFile = Join-Path $logDir "workbench.log"

if (-not (Test-Path -LiteralPath $serverScript)) {
  throw "server\server.js was not found in $projectDir."
}

$nodeCmd = Get-Command node.exe -ErrorAction SilentlyContinue
$npmCmd = Get-Command npm.cmd -ErrorAction SilentlyContinue
if (-not $nodeCmd) {
  throw "Node.js was not found in PATH. Install machine-wide Node.js LTS (e.g. C:\Program Files\nodejs\) and run again."
}

$nodePath = $nodeCmd.Source
if (-not $UseCurrentUser -and $nodePath.StartsWith($env:LOCALAPPDATA, [System.StringComparison]::OrdinalIgnoreCase)) {
  throw "Node.js is installed per-user ($nodePath). Install Node.js machine-wide in C:\Program Files\nodejs\ for SYSTEM startup, or re-run with: .\install-background-service.ps1 -UseCurrentUser"
}

if (-not (Test-Path -LiteralPath (Join-Path $projectDir "server\node_modules"))) {
  if (-not $npmCmd) { throw "npm was not found to install server dependencies." }
  Write-Host "[1/5] Installing backend dependencies..."
  & $npmCmd.Source --prefix (Join-Path $projectDir "server") install
  if ($LASTEXITCODE -ne 0) { throw "Server npm install failed." }
}

if (-not (Test-Path -LiteralPath $distIndex)) {
  if (-not $npmCmd) { throw "npm was not found to build frontend bundle." }
  if (-not (Test-Path -LiteralPath (Join-Path $projectDir "client\node_modules"))) {
    Write-Host "[2/5] Installing frontend dependencies..."
    & $npmCmd.Source --prefix (Join-Path $projectDir "client") install
    if ($LASTEXITCODE -ne 0) { throw "Client npm install failed." }
  }
  Write-Host "[2/5] Building React production bundle..."
  & $npmCmd.Source --prefix (Join-Path $projectDir "client") run build
  if ($LASTEXITCODE -ne 0) { throw "Frontend build failed." }
}

New-Item -ItemType Directory -Path $logDir -Force | Out-Null

$launcherPath = Join-Path $projectDir "run-background.ps1"
$quotedNode = "'" + $nodePath.Replace("'", "''") + "'"
$quotedServer = "'" + $serverScript.Replace("'", "''") + "'"
$quotedProject = "'" + $projectDir.Replace("'", "''") + "'"
$quotedLog = "'" + $logFile.Replace("'", "''") + "'"

$launcherContent = @"
Set-Location -LiteralPath $quotedProject
# Wait (up to 3 min) for the local PostgreSQL started by the 'Association Workbench PostgreSQL' logon task
`$pgReady = `$false
for (`$i = 0; `$i -lt 90 -and -not `$pgReady; `$i++) {
  try { `$c = New-Object Net.Sockets.TcpClient; `$c.Connect('127.0.0.1', 5433); `$c.Close(); `$pgReady = `$true } catch { Start-Sleep -Seconds 2 }
}
Add-Content -LiteralPath $quotedLog -Value ("`n--- Starting Association Workbench at " + (Get-Date -Format o) + " ---")
& $quotedNode $quotedServer *>> $quotedLog
exit `$LASTEXITCODE
"@
Set-Content -LiteralPath $launcherPath -Value $launcherContent -Encoding UTF8

Write-Host "[3/5] Configuring Windows Firewall rules..."
if (-not (Get-NetFirewallRule -DisplayName $firewallRuleName -ErrorAction SilentlyContinue)) {
  New-NetFirewallRule `
    -DisplayName $firewallRuleName `
    -Direction Inbound `
    -Protocol TCP `
    -LocalPort 2404 `
    -Action Allow `
    -Profile Any | Out-Null
}

if ($ForwardPort80) {
  Write-Host "[4/5] Configuring port 80 -> 2404 forwarding (no port needed in URL)..."
  $w3svc = Get-Service -Name "W3SVC" -ErrorAction SilentlyContinue
  if ($w3svc -and $w3svc.Status -eq "Running") {
    Write-Host "      Stopping IIS (W3SVC) so port 80 is free..."
    Stop-Service -Name "W3SVC" -Force
    Set-Service -Name "W3SVC" -StartupType Disabled
  }

  $was = Get-Service -Name "WAS" -ErrorAction SilentlyContinue
  if ($was -and $was.Status -eq "Running") {
    Write-Host "      Stopping Windows Process Activation Service (WAS)..."
    Stop-Service -Name "WAS" -Force
    Set-Service -Name "WAS" -StartupType Disabled
  }

  $inUse80 = Get-NetTCPConnection -LocalPort 80 -State Listen -ErrorAction SilentlyContinue
  if ($inUse80) {
    throw "Another process (PID $($inUse80[0].OwningProcess)) is currently listening on port 80. Stop it before enabling port 80 forwarding."
  }

  if (-not (Get-NetFirewallRule -DisplayName $firewallRulePort80 -ErrorAction SilentlyContinue)) {
    New-NetFirewallRule `
      -DisplayName $firewallRulePort80 `
      -Direction Inbound `
      -Protocol TCP `
      -LocalPort 80 `
      -Action Allow `
      -Profile Any | Out-Null
  }

  $ipHelper = Get-Service -Name "iphlpsvc" -ErrorAction SilentlyContinue
  if ($ipHelper) {
    Set-Service -Name "iphlpsvc" -StartupType Automatic
    if ($ipHelper.Status -ne "Running") { Start-Service -Name "iphlpsvc" }
  }

  & netsh interface portproxy delete v4tov4 listenaddress=0.0.0.0 listenport=80 2>$null | Out-Null
  & netsh interface portproxy add v4tov4 listenaddress=0.0.0.0 listenport=80 connectaddress=127.0.0.1 connectport=2404 | Out-Null
  if ($LASTEXITCODE -ne 0) { throw "Failed to configure netsh v4tov4 portproxy 80 -> 2404." }

  & netsh interface portproxy delete v6tov4 listenaddress=:: listenport=80 2>$null | Out-Null
  & netsh interface portproxy add v6tov4 listenaddress=:: listenport=80 connectaddress=127.0.0.1 connectport=2404 2>$null | Out-Null
}

Write-Host "[5/5] Registering Windows Startup Background Task..."
$psExe = Join-Path $env:SystemRoot "System32\WindowsPowerShell\v1.0\powershell.exe"
$arguments = "-NoProfile -NonInteractive -WindowStyle Hidden -ExecutionPolicy Bypass -File `"$launcherPath`""

$action = New-ScheduledTaskAction -Execute $psExe -Argument $arguments -WorkingDirectory $projectDir
$trigger = New-ScheduledTaskTrigger -AtStartup

if ($UseCurrentUser) {
  $currentUser = [System.Security.Principal.WindowsIdentity]::GetCurrent().Name
  $principal = New-ScheduledTaskPrincipal -UserId $currentUser -LogonType S4U -RunLevel Highest
} else {
  $principal = New-ScheduledTaskPrincipal -UserId "SYSTEM" -LogonType ServiceAccount -RunLevel Highest
}

$settings = New-ScheduledTaskSettingsSet `
  -AllowStartIfOnBatteries `
  -DontStopIfGoingOnBatteries `
  -StartWhenAvailable `
  -RestartCount 5 `
  -RestartInterval (New-TimeSpan -Minutes 1) `
  -ExecutionTimeLimit ([TimeSpan]::Zero) `
  -MultipleInstances IgnoreNew

Register-ScheduledTask `
  -TaskName $taskName `
  -Action $action `
  -Trigger $trigger `
  -Principal $principal `
  -Settings $settings `
  -Description "Runs Association Workbench 2.0 on port 2404 continuously in the background at startup." `
  -Force | Out-Null

# PostgreSQL cannot run elevated or as SYSTEM, so it gets its own non-elevated task that starts at your logon.
$pgTaskName = "Association Workbench PostgreSQL"
$pgScript = Join-Path $projectDir "scripts\ensure-postgres.ps1"
$pgAction = New-ScheduledTaskAction -Execute $psExe -Argument "-NoProfile -NonInteractive -WindowStyle Hidden -ExecutionPolicy Bypass -File `"$pgScript`" -StartOnly" -WorkingDirectory $projectDir
$pgTrigger = New-ScheduledTaskTrigger -AtLogOn -User ([System.Security.Principal.WindowsIdentity]::GetCurrent().Name)
$pgPrincipal = New-ScheduledTaskPrincipal -UserId ([System.Security.Principal.WindowsIdentity]::GetCurrent().Name) -LogonType Interactive -RunLevel Limited
Register-ScheduledTask -TaskName $pgTaskName -Action $pgAction -Trigger $pgTrigger -Principal $pgPrincipal -Settings $settings -Description "Starts the local PostgreSQL used by Association Workbench." -Force | Out-Null
Write-Host "      Run run.bat once first (as a normal user) so PostgreSQL is installed; then Start-ScheduledTask '$pgTaskName' or log in again."

Start-ScheduledTask -TaskName $taskName

Write-Host ""
Write-Host "======================================================="
Write-Host "  Association Workbench 2.0 Background Service Installed"
Write-Host "  Task Name : $taskName"
Write-Host "  App Port  : 2404"
if ($ForwardPort80) {
  Write-Host "  HTTP URL  : http://associationworkbench.csez.zohocorpin.com (80 -> 2404)"
}
Write-Host "  Log File  : $logFile"
Write-Host "======================================================="
