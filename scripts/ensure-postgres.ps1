<#
  Makes a local PostgreSQL ready for Association Workbench - idempotent, safe to run any time.

    1. Downloads portable PostgreSQL (EnterpriseDB zip, ~300 MB) into .\.pg if it is not there yet
    2. Initialises a data directory in .\.pgdata (first run only)
    3. Starts PostgreSQL on port 5433 (if it is not already running)
    4. Creates the "workbench" role and the "association_workbench" database
    5. Writes DATABASE_URL into .env

  No administrator rights are needed (PostgreSQL refuses to run elevated). Run it as a normal user.

  -StartOnly  Only start an already installed PostgreSQL (used by the background service).
  -Stop       Stop the local PostgreSQL.
  -AllowRemoteFrom  Let another machine connect, e.g. -AllowRemoteFrom 10.20.30.0/24 (one machine: 10.20.30.45/32).
              Listens on all interfaces and allows only the workbench user, only that database, only from that address range.
              Remembered in .pgdata, so later run.bat starts keep it. Also open the firewall port (see the printed command).
  -Port       Port to listen on (default 5433, so it never clashes with another PostgreSQL on 5432).
#>
param(
  [switch]$StartOnly,
  [switch]$Stop,
  [int]$Port = 5433,
  [string]$AllowRemoteFrom = ""
)

$ErrorActionPreference = "Stop"
$ProgressPreference = "SilentlyContinue"

$root     = Split-Path -Parent $PSScriptRoot
$pgHome   = Join-Path $root ".pg"
$bin      = Join-Path $pgHome "pgsql\bin"
$dataDir  = Join-Path $root ".pgdata"
$logDir   = Join-Path $root "logs"
$envFile  = Join-Path $root ".env"
$suFile   = Join-Path $pgHome "superuser.pwd"
$dbName   = "association_workbench"
$dbUser   = "workbench"

# PostgreSQL binaries tried in order (first one that downloads wins)
$pgVersions = @("16.6-1", "16.4-1", "17.2-1", "15.10-1")

function Write-Step($msg) { Write-Host "[PostgreSQL] $msg" -ForegroundColor Cyan }

function Test-Elevated {
  $id = [Security.Principal.WindowsIdentity]::GetCurrent()
  return ([Security.Principal.WindowsPrincipal]$id).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)
}

# Runs a native program; returns its exit code (stderr is not treated as a PowerShell error)
function Invoke-Native([string]$exe, [string[]]$arguments) {
  $prev = $ErrorActionPreference
  $ErrorActionPreference = "Continue"
  try {
    & $exe @arguments | Out-Host
    return $LASTEXITCODE
  } finally {
    $ErrorActionPreference = $prev
  }
}

function Read-EnvText { if (Test-Path -LiteralPath $envFile) { return [IO.File]::ReadAllText($envFile) } else { return "" } }

function Get-EnvValue([string]$key) {
  $m = [regex]::Match((Read-EnvText), "(?m)^\s*$([regex]::Escape($key))\s*=\s*(.*?)\s*$")
  if ($m.Success) { return $m.Groups[1].Value } else { return $null }
}

# Writes UTF-8 without BOM (a BOM would break the first key for dotenv)
function Set-EnvValue([string]$key, [string]$value) {
  $text = Read-EnvText
  $line = "$key=$value"
  $pattern = "(?m)^\s*$([regex]::Escape($key))\s*=.*$"
  if ([regex]::IsMatch($text, $pattern)) {
    $text = [regex]::Replace($text, $pattern, [Text.RegularExpressions.MatchEvaluator]{ param($m) $line })
  } else {
    if ($text.Length -gt 0 -and -not $text.EndsWith("`n")) { $text += "`r`n" }
    $text += "$line`r`n"
  }
  [IO.File]::WriteAllText($envFile, $text, (New-Object Text.UTF8Encoding($false)))
}

function New-Secret([int]$length = 24) {
  $chars = "abcdefghijkmnopqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789".ToCharArray()
  $bytes = New-Object byte[] $length
  [Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($bytes)
  return -join ($bytes | ForEach-Object { $chars[$_ % $chars.Length] })
}

function Test-PgReady {
  if (-not (Test-Path -LiteralPath (Join-Path $bin "pg_isready.exe"))) { return $false }
  return (Invoke-Native (Join-Path $bin "pg_isready.exe") @("-h", "localhost", "-p", "$Port", "-q")) -eq 0
}

# --- Stop -------------------------------------------------------------------------------------
if ($Stop) {
  if (Test-Path -LiteralPath (Join-Path $bin "pg_ctl.exe")) {
    Write-Step "Stopping PostgreSQL..."
    Invoke-Native (Join-Path $bin "pg_ctl.exe") @("stop", "-D", $dataDir, "-m", "fast") | Out-Null
  }
  return
}

# --- External database configured? --------------------------------------------------------------
$existingUrl = Get-EnvValue "DATABASE_URL"
if ($existingUrl -and $existingUrl -notmatch "@(localhost|127\.0\.0\.1):$Port/") {
  Write-Step "DATABASE_URL in .env points to another PostgreSQL - skipping local setup."
  return
}

# First-time setup must be run from a normal window. The background start (-StartOnly) may run elevated (the boot task does):
# pg_ctl on Windows drops administrator rights itself when it launches the server.
if ((Test-Elevated) -and -not $StartOnly) {
  throw "PostgreSQL cannot run from an Administrator window. Open a normal (non-admin) PowerShell / Command Prompt and run again."
}

# --- 1. Binaries --------------------------------------------------------------------------------
if (-not (Test-Path -LiteralPath (Join-Path $bin "pg_ctl.exe"))) {
  if ($StartOnly) { throw "PostgreSQL is not installed yet. Run run.bat once first." }
  New-Item -ItemType Directory -Path $pgHome -Force | Out-Null
  [Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
  $zip = Join-Path $pgHome "postgresql.zip"
  $downloaded = $false
  foreach ($v in $pgVersions) {
    $url = "https://get.enterprisedb.com/postgresql/postgresql-$v-windows-x64-binaries.zip"
    Write-Step "Downloading PostgreSQL $v (about 300 MB, one time)..."
    try {
      Invoke-WebRequest -Uri $url -OutFile $zip -UseBasicParsing
      $downloaded = $true
      break
    } catch {
      Write-Host "  download failed ($($_.Exception.Message)); trying next version..." -ForegroundColor Yellow
      Remove-Item -LiteralPath $zip -Force -ErrorAction SilentlyContinue
    }
  }
  if (-not $downloaded) {
    throw "Could not download PostgreSQL. Check the internet/proxy, or install PostgreSQL yourself and set DATABASE_URL in .env."
  }
  Write-Step "Extracting..."
  Expand-Archive -LiteralPath $zip -DestinationPath $pgHome -Force
  Remove-Item -LiteralPath $zip -Force
  if (-not (Test-Path -LiteralPath (Join-Path $bin "pg_ctl.exe"))) { throw "Extraction finished but pg_ctl.exe was not found in $bin." }
}

# --- 2. Data directory --------------------------------------------------------------------------
if (-not (Test-Path -LiteralPath (Join-Path $dataDir "PG_VERSION"))) {
  if ($StartOnly) { throw "PostgreSQL data directory is missing. Run run.bat once first." }
  Write-Step "Initialising database cluster..."
  [IO.File]::WriteAllText($suFile, (New-Secret 28), (New-Object Text.UTF8Encoding($false)))
  $code = Invoke-Native (Join-Path $bin "initdb.exe") @("-D", $dataDir, "-U", "postgres", "-A", "scram-sha-256", "--pwfile=$suFile", "-E", "UTF8")
  if ($code -ne 0) {
    Remove-Item -LiteralPath $dataDir -Recurse -Force -ErrorAction SilentlyContinue
    throw "initdb failed (exit $code). If this is exit -1073741515, install the 'Microsoft Visual C++ 2015-2022 Redistributable (x64)' and run again."
  }
}

# --- 2b. Optional remote access ------------------------------------------------------------------
$restartNeeded = $false
if ($AllowRemoteFrom) {
  if ($AllowRemoteFrom -notmatch "^[0-9a-fA-F:.]+/\d{1,3}$") { throw "-AllowRemoteFrom must be a CIDR range such as 10.20.30.0/24 or 10.20.30.45/32." }
  $conf = Join-Path $dataDir "postgresql.conf"
  $hba  = Join-Path $dataDir "pg_hba.conf"
  $noBom = New-Object Text.UTF8Encoding($false)
  if (-not ([IO.File]::ReadAllText($conf) -match "# workbench-remote")) {
    [IO.File]::AppendAllText($conf, "`n# workbench-remote`nlisten_addresses = '*'`n", $noBom)
    $restartNeeded = $true
  }
  $hbaLine = "host    $dbName    $dbUser    $AllowRemoteFrom    scram-sha-256"
  if (-not ([IO.File]::ReadAllText($hba) -match [regex]::Escape($hbaLine))) {
    [IO.File]::AppendAllText($hba, "`n# workbench-remote`n$hbaLine`n", $noBom)
    $restartNeeded = $true
  }
  Write-Step "Remote access allowed from $AllowRemoteFrom. Open the firewall once (Administrator PowerShell):"
  Write-Host "  New-NetFirewallRule -DisplayName 'Association Workbench PostgreSQL' -Direction Inbound -Protocol TCP -LocalPort $Port -RemoteAddress $AllowRemoteFrom -Action Allow" -ForegroundColor Yellow
}
if ($restartNeeded -and (Test-PgReady)) {
  Write-Step "Restarting PostgreSQL to apply remote access..."
  Invoke-Native (Join-Path $bin "pg_ctl.exe") @("stop", "-D", $dataDir, "-m", "fast") | Out-Null
}

# --- 3. Start -----------------------------------------------------------------------------------
if (Test-PgReady) {
  Write-Step "Already running on port $Port."
} else {
  Write-Step "Starting PostgreSQL on port $Port..."
  New-Item -ItemType Directory -Path $logDir -Force | Out-Null
  # pg_ctl leaves the server running in the background. Calling it through a PowerShell pipeline would wait forever
  # for the server to close that pipe, so run it as its own process and wait only for pg_ctl itself.
  $argLine = "start -D `"$dataDir`" -o `"-p $Port`" -l `"$(Join-Path $logDir 'postgres.log')`" -w -t 90"
  $outFile = Join-Path $logDir "pg_ctl.out.log"
  $errFile = Join-Path $logDir "pg_ctl.err.log"
  $proc = Start-Process -FilePath (Join-Path $bin "pg_ctl.exe") -ArgumentList $argLine -NoNewWindow -PassThru `
    -RedirectStandardOutput $outFile -RedirectStandardError $errFile
  $null = $proc.Handle   # PowerShell 5.1 only keeps the exit code if the handle was opened first
  $proc.WaitForExit()
  # The reliable test is whether the server answers, not pg_ctl's exit code
  for ($i = 0; $i -lt 40 -and -not (Test-PgReady); $i++) { Start-Sleep -Seconds 1 }
  if (-not (Test-PgReady)) {
    $detail = ""
    foreach ($f in @($errFile, (Join-Path $logDir "postgres.log"))) {
      if (Test-Path -LiteralPath $f) { $detail += "`n--- $f ---`n" + ((Get-Content -LiteralPath $f -Tail 8) -join "`n") }
    }
    throw "PostgreSQL did not start on port $Port.$detail"
  }
}

if ($StartOnly) { return }

# --- 4. Role + database -------------------------------------------------------------------------
if (-not (Test-Path -LiteralPath $suFile)) { throw "Superuser password file $suFile is missing. Delete .pgdata and .pg\superuser.pwd, then run again to recreate the cluster." }
$suPwd = ([IO.File]::ReadAllText($suFile)).Trim()

# Reuse the password already in .env, otherwise create a new one
$appPwd = $null
if ($existingUrl -match "^postgres(ql)?://${dbUser}:([^@]+)@") { $appPwd = $Matches[2] }
if (-not $appPwd) { $appPwd = New-Secret 24 }

$env:PGPASSWORD = $suPwd
try {
  $psql = Join-Path $bin "psql.exe"
  $common = @("-h", "localhost", "-p", "$Port", "-U", "postgres", "-d", "postgres", "-v", "ON_ERROR_STOP=1", "-q")

  Write-Step "Preparing role '$dbUser' and database '$dbName'..."
  $roleSql = "DO `$`$ BEGIN IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = '$dbUser') THEN CREATE ROLE $dbUser LOGIN; END IF; END `$`$;"
  if ((Invoke-Native $psql ($common + @("-c", $roleSql))) -ne 0) { throw "Could not create role '$dbUser'." }
  if ((Invoke-Native $psql ($common + @("-c", "ALTER ROLE $dbUser WITH PASSWORD '$appPwd'"))) -ne 0) { throw "Could not set the role password." }

  $exists = & $psql ($common + @("-tA", "-c", "SELECT 1 FROM pg_database WHERE datname = '$dbName'"))
  if (-not ("$exists".Trim() -eq "1")) {
    if ((Invoke-Native $psql ($common + @("-c", "CREATE DATABASE $dbName OWNER $dbUser"))) -ne 0) { throw "Could not create database '$dbName'." }
  }
} finally {
  Remove-Item Env:\PGPASSWORD -ErrorAction SilentlyContinue
}

# --- 5. .env ------------------------------------------------------------------------------------
if (-not (Test-Path -LiteralPath $envFile)) {
  $example = Join-Path $root ".env.example"
  if (Test-Path -LiteralPath $example) { Copy-Item -LiteralPath $example -Destination $envFile }
}
Set-EnvValue "DATABASE_URL" "postgres://${dbUser}:${appPwd}@localhost:${Port}/${dbName}"
Write-Step "Ready. DATABASE_URL saved to .env (port $Port)."
