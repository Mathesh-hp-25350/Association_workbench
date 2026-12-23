# Hidden background runner started at logon by the scheduled task (see install-service.bat).
# Keeps PostgreSQL up, starts the server, appends everything to logs\workbench.log and restarts the server if it ever exits.
$ErrorActionPreference = "Continue"
$root = Split-Path -Parent $PSScriptRoot
Set-Location -LiteralPath $root
$logDir = Join-Path $root "logs"
New-Item -ItemType Directory -Path $logDir -Force | Out-Null
$log = Join-Path $logDir "workbench.log"

Add-Content -LiteralPath $log -Value "`n[Runner] user=$([Environment]::UserName) profile=$env:USERPROFILE temp=$env:TEMP $(Get-Date -Format o)"
# Tell Windows this machine must stay awake and responsive while the server runs. Without it a laptop with nobody signed in
# drops into low-power "connected standby", which throttles background programs and the network (seconds per request).
try {
  Add-Type -Namespace WbPower -Name Native -MemberDefinition '[System.Runtime.InteropServices.DllImport("kernel32.dll")] public static extern uint SetThreadExecutionState(uint flags);'
  [void][WbPower.Native]::SetThreadExecutionState([uint32]2147483649)   # ES_CONTINUOUS | ES_SYSTEM_REQUIRED
} catch { Add-Content -LiteralPath $log -Value "[Runner] could not set keep-awake: $($_.Exception.Message)" }
$nodeCmd = Get-Command node.exe -ErrorAction SilentlyContinue
$node = if ($nodeCmd) { $nodeCmd.Source } else { "C:\Program Files\nodejs\node.exe" }

while ($true) {
  if ((Test-Path -LiteralPath $log) -and (Get-Item -LiteralPath $log).Length -gt 20MB) {
    Move-Item -LiteralPath $log -Destination "$log.old" -Force
  }
  try {
    & (Join-Path $PSScriptRoot "ensure-postgres.ps1") -StartOnly *>> $log
  } catch {
    Add-Content -LiteralPath $log -Value "[PostgreSQL] $($_.Exception.Message)"
  }
  Add-Content -LiteralPath $log -Value "`n--- Starting Association Workbench at $(Get-Date -Format o) ---"
  & $node (Join-Path $root "server\server.js") *>> $log
  Add-Content -LiteralPath $log -Value "--- Server exited (code $LASTEXITCODE); restarting in 10 seconds ---"
  Start-Sleep -Seconds 10
}
