<#
  One-click launcher for Association Workbench (use run.bat from the project folder).

    - checks Node.js
    - downloads / initialises / starts PostgreSQL if needed (scripts\ensure-postgres.ps1)
    - creates .env from .env.example when missing (and a random SESSION_SECRET)
    - installs npm dependencies and builds the client when needed
    - starts the server on http://localhost:2404

  -Rebuild  Force a client rebuild (after pulling new code)
  -StopDb   Stop the local PostgreSQL and exit
  -PrepareOnly  Do all the setup (database, packages, build) but do not start the server (used by install-service.bat)
#>
param(
  [switch]$Rebuild,
  [switch]$StopDb,
  [switch]$PrepareOnly
)

$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $PSScriptRoot
Set-Location -LiteralPath $root

if ($StopDb) {
  & (Join-Path $PSScriptRoot "ensure-postgres.ps1") -Stop
  return
}

Write-Host "=======================================================" -ForegroundColor Cyan
Write-Host "  Association Workbench - setup & run"                    -ForegroundColor Cyan
Write-Host "=======================================================" -ForegroundColor Cyan

# Node.js / npm (npm.cmd avoids the 'running scripts is disabled' error of npm.ps1)
$node = Get-Command node.exe -ErrorAction SilentlyContinue
$npm  = Get-Command npm.cmd -ErrorAction SilentlyContinue
if (-not $node -or -not $npm) {
  throw "Node.js 20+ was not found. Install it from https://nodejs.org/ and run again."
}

# .env
$envFile = Join-Path $root ".env"
if (-not (Test-Path -LiteralPath $envFile)) {
  Write-Host "[Setup] Creating .env from .env.example"
  Copy-Item -LiteralPath (Join-Path $root ".env.example") -Destination $envFile
  Write-Host "[Setup] Set ZOHO_CLIENT_SECRET (and ADMIN_ZOHO_EMAILS) in .env, then restart." -ForegroundColor Yellow
}
$envText = [IO.File]::ReadAllText($envFile)
if ($envText -match "(?m)^SESSION_SECRET=replace_with_random_64_char_hex_secret\s*$") {
  $bytes = New-Object byte[] 32
  [Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($bytes)
  $secret = -join ($bytes | ForEach-Object { $_.ToString("x2") })
  $envText = $envText -replace "(?m)^SESSION_SECRET=.*$", "SESSION_SECRET=$secret"
  [IO.File]::WriteAllText($envFile, $envText, (New-Object Text.UTF8Encoding($false)))
  Write-Host "[Setup] Generated a random SESSION_SECRET."
}

# PostgreSQL
& (Join-Path $PSScriptRoot "ensure-postgres.ps1")

# Dependencies
if (-not (Test-Path -LiteralPath (Join-Path $root "server\node_modules\pg"))) {
  Write-Host "[Setup] Installing backend dependencies..."
  & $npm.Source --prefix server install
  if ($LASTEXITCODE -ne 0) { throw "Backend npm install failed." }
}
if (-not (Test-Path -LiteralPath (Join-Path $root "client\node_modules"))) {
  Write-Host "[Setup] Installing frontend dependencies..."
  & $npm.Source --prefix client install
  if ($LASTEXITCODE -ne 0) { throw "Frontend npm install failed." }
}
if ($Rebuild -or -not (Test-Path -LiteralPath (Join-Path $root "client\dist\index.html"))) {
  Write-Host "[Setup] Building the web client..."
  & $npm.Source --prefix client run build
  if ($LASTEXITCODE -ne 0) { throw "Client build failed." }
}

if ($PrepareOnly) { Write-Host "[Setup] Preparation finished."; return }

Write-Host ""
Write-Host "Starting server on http://localhost:2404  (Ctrl+C to stop; PostgreSQL keeps running - use: run.bat -StopDb)" -ForegroundColor Green
& $node.Source (Join-Path $root "server\server.js")
exit $LASTEXITCODE
