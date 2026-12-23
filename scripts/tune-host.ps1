<#
  Run from an ADMINISTRATOR window (via tune-host.bat). Makes a laptop host answer as fast with nobody signed in as it does
  while a Remote Desktop session is open:
    - stops Windows from throttling the background node / postgres processes (EcoQoS / efficiency mode),
    - keeps the CPU at full speed on mains power and the machine awake,
    - stops Windows switching the Ethernet adapter off to save power.
#>
$ErrorActionPreference = "Continue"
$root = Split-Path -Parent $PSScriptRoot
$id = [Security.Principal.WindowsIdentity]::GetCurrent()
if (-not ([Security.Principal.WindowsPrincipal]$id).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)) {
  throw "Run this from an Administrator window (tune-host.bat)."
}

Write-Host "[1/3] Power plan (plugged in)..." -ForegroundColor Cyan
powercfg /change standby-timeout-ac 0 | Out-Null
powercfg /change hibernate-timeout-ac 0 | Out-Null
powercfg /setacvalueindex SCHEME_CURRENT SUB_PROCESSOR PROCTHROTTLEMIN 100 | Out-Null
powercfg /setacvalueindex SCHEME_CURRENT SUB_PROCESSOR PROCTHROTTLEMAX 100 | Out-Null
powercfg /setacvalueindex SCHEME_CURRENT SUB_BUTTONS LIDACTION 0 | Out-Null
# Keep the network alive in standby (1 = enabled) and exempt the server programs from background suspension
powercfg /setacvalueindex SCHEME_CURRENT SUB_NONE F15576E8-98B7-4186-B944-EAFA664402D9 1 | Out-Null
powercfg /setactive SCHEME_CURRENT | Out-Null

Write-Host "[2/3] Turning off background throttling for node and PostgreSQL..." -ForegroundColor Cyan
$exes = @()
$node = Get-Command node.exe -ErrorAction SilentlyContinue
$exes += $(if ($node) { $node.Source } else { "C:\Program Files\nodejs\node.exe" })
$exes += (Join-Path $root ".pg\pgsql\bin\postgres.exe")
$exes += (Join-Path $root ".pg\pgsql\bin\pg_ctl.exe")
foreach ($exe in $exes) {
  if (Test-Path -LiteralPath $exe) {
    powercfg /powerthrottling disable /path "$exe" | Out-Null
    powercfg /requestsoverride PROCESS (Split-Path -Leaf $exe) EXECUTION SYSTEM | Out-Null
    Write-Host "      $exe"
  }
}

Write-Host "[3/3] Ethernet adapter power saving off..." -ForegroundColor Cyan
Get-NetAdapter -Physical -ErrorAction SilentlyContinue | Where-Object { $_.Status -eq "Up" } | ForEach-Object {
  try { Set-NetAdapterPowerManagement -Name $_.Name -AllowComputerToTurnOffDevice Disabled -ErrorAction Stop; Write-Host "      $($_.Name)" }
  catch { Write-Host "      $($_.Name): not supported here (set it in Device Manager > adapter > Power Management)" -ForegroundColor Yellow }
}
Write-Host "`nDone. Now run install-service-boot.bat once more (as administrator) so the task runs at normal priority, then sign out and test." -ForegroundColor Green
