# First-time setup of Synora on a laptop. Safe to re-run: finished steps are skipped.
# Needs a Windows login that is a SQL Server administrator. See docs/technical/laptop-setup.md.
# Afterwards start the site with scripts\start-local.ps1.
param(
    [string]$EnvFile = "$PSScriptRoot\..\backend\.env",
    [string]$DbName = 'SynoraDemo',
    [string]$DbUser = 'synora_app',
    [string]$SandboxDb = 'SynoraDemo_Sandbox',
    [string]$SandboxUser = 'synora_sandbox',
    [string]$RunnerName = 'piston',
    [int]$RunnerPort = 2000
)
$ErrorActionPreference = 'Stop'
$root = Split-Path $PSScriptRoot
$sql = 'tcp:localhost,1433'

function Invoke-Sql([string]$query, [string]$db = 'master') {
    $out = sqlcmd -S $sql -E -C -b -h -1 -W -d $db -Q "SET NOCOUNT ON; $query"
    if ($LASTEXITCODE) { throw "SQL failed: $out" }
    "$($out | Select-Object -First 1)".Trim()
}
function Test-Ubuntu([string]$command) {
    if (-not (Get-Command wsl.exe -ErrorAction SilentlyContinue)) { return $false }
    wsl.exe -d Ubuntu -u root -- sh -c $command *> $null
    $LASTEXITCODE -eq 0
}
function New-Secret([int]$length) {
    $chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789'
    $bytes = New-Object byte[] $length
    $rng = [Security.Cryptography.RandomNumberGenerator]::Create()
    do {
        $rng.GetBytes($bytes)
        $secret = -join ($bytes | ForEach-Object { $chars[$_ % $chars.Length] })
    } until ($secret -cmatch '[A-Z]' -and $secret -cmatch '[a-z]' -and $secret -match '\d')
    $secret
}

# 1. Prerequisites, all reported at once.
$missing = @()
$node = (Get-Command node -ErrorAction SilentlyContinue)
if (-not $node -or [int]((node -v) -replace '^v(\d+).*', '$1') -lt 22) { $missing += 'Node.js 22+:  winget install -e --id OpenJS.NodeJS.LTS' }
if (-not (Get-Command sqlcmd -ErrorAction SilentlyContinue)) { $missing += 'sqlcmd:  winget install -e --id Microsoft.Sqlcmd' }
else {
    $ErrorActionPreference = 'Continue'
    $windowsOnly = sqlcmd -S $sql -E -C -b -h -1 -W -Q "SET NOCOUNT ON; SELECT SERVERPROPERTY('IsIntegratedSecurityOnly')" 2>$null
    $connected = $LASTEXITCODE -eq 0
    $ErrorActionPreference = 'Stop'
    if (-not $connected) { $missing += 'SQL Server 2022+ running, with TCP/IP on port 1433 (SQL Server Configuration Manager), and you as its administrator' }
    elseif ("$windowsOnly".Trim() -ne '0') { $missing += 'SQL Server authentication: turn on "SQL Server and Windows Authentication mode", then restart the SQL Server service' }
}
if (-not (Test-Ubuntu 'true')) { $missing += 'WSL with Ubuntu (admin PowerShell, then reboot):  wsl --install -d Ubuntu' }
elseif (-not (Test-Ubuntu 'systemctl is-enabled docker')) { $missing += 'Docker Engine inside Ubuntu:  wsl -d Ubuntu -u root -- sh -c "curl -fsSL https://get.docker.com | sh"' }
if ($missing) {
    Write-Host 'Install these first, then run this script again:' -ForegroundColor Yellow
    $missing | ForEach-Object { Write-Host " - $_" }
    exit 1
}

# 2. Settings file with fresh secrets. An existing one is never changed.
$EnvFile = $ExecutionContext.SessionState.Path.GetUnresolvedProviderPathFromPSPath($EnvFile)
if (-not (Test-Path $EnvFile)) {
    $jwt = New-Secret 64
    $values = @{
        DB_NAME = $DbName; DB_USER = $DbUser; DB_PASSWORD = New-Secret 24; JWT_SECRET = $jwt
        CORS_ORIGINS = 'http://localhost:4000'; EXECUTOR_URL = "http://127.0.0.1:$RunnerPort"
        SANDBOX_DB_NAME = $SandboxDb; SANDBOX_DB_USER = $SandboxUser; SANDBOX_DB_PASSWORD = New-Secret 24
        SEED_PASSWORD = New-Secret 16
    }
    $lines = Get-Content "$root\backend\.env.example" | ForEach-Object {
        if ($_ -match '^([A-Z_]+)=' -and $values.ContainsKey($Matches[1])) { "$($Matches[1])=$($values[$Matches[1]])" } else { $_ }
    }
    [IO.File]::WriteAllLines($EnvFile, [string[]]$lines)  # UTF-8 without BOM
    Write-Host "Created $EnvFile"
}
$cfg = @{}
Get-Content $EnvFile | ForEach-Object { if ($_ -match '^([A-Z_]+)=(.*)$') { $cfg[$Matches[1]] = $Matches[2] } }
foreach ($key in 'DB_NAME', 'DB_USER', 'SANDBOX_DB_NAME', 'SANDBOX_DB_USER') {
    if ($cfg[$key] -notmatch '^\w+$') { throw "$key in $EnvFile must be letters, digits and _ only." }
}

# 3. Databases and logins. An existing login keeps its password; stop if this .env does not match it.
foreach ($pair in @(@('DB_USER', 'DB_PASSWORD'), @('SANDBOX_DB_USER', 'SANDBOX_DB_PASSWORD'))) {
    $login = $cfg[$pair[0]]
    if (Invoke-Sql "SELECT 1 WHERE SUSER_ID(N'$login') IS NOT NULL") {
        $env:SQLCMDPASSWORD = $cfg[$pair[1]]
        $ErrorActionPreference = 'Continue'
        sqlcmd -S $sql -U $login -C -b -Q 'SELECT 1' *> $null
        $ok = $LASTEXITCODE -eq 0
        $ErrorActionPreference = 'Stop'
        Remove-Item Env:SQLCMDPASSWORD
        if (-not $ok) { throw "SQL login '$login' already exists with a different password. Put its password in $EnvFile, or drop the login, then run again." }
    }
}
$db = $cfg.DB_NAME
sqlcmd -S $sql -E -C -b -v "DB_NAME=$db" -i "$root\database\schema.sql" | Out-Null
if ($LASTEXITCODE) { throw 'schema.sql failed.' }
$env:APP_PASSWORD = $cfg.DB_PASSWORD  # read by sqlcmd, so it is not on the command line
$u = $cfg.DB_USER
Invoke-Sql "IF SUSER_ID(N'$u') IS NULL CREATE LOGIN [$u] WITH PASSWORD = N'`$(APP_PASSWORD)', CHECK_POLICY = ON, CHECK_EXPIRATION = OFF;
    IF DATABASE_PRINCIPAL_ID(N'$u') IS NULL CREATE USER [$u] FOR LOGIN [$u];
    ALTER ROLE db_datareader ADD MEMBER [$u]; ALTER ROLE db_datawriter ADD MEMBER [$u];" $db | Out-Null
Remove-Item Env:APP_PASSWORD
$env:SANDBOX_PASSWORD = $cfg.SANDBOX_DB_PASSWORD
sqlcmd -S $sql -E -C -b -v "SANDBOX_DB=$($cfg.SANDBOX_DB_NAME)" "SANDBOX_LOGIN=$($cfg.SANDBOX_DB_USER)" -i "$root\database\sandbox_setup.sql" | Out-Null
$failed = $LASTEXITCODE
Remove-Item Env:SANDBOX_PASSWORD
if ($failed) { throw 'sandbox_setup.sql failed.' }
Write-Host "Databases ready: $db, $($cfg.SANDBOX_DB_NAME)"

# 4. Dependencies, demo data (empty database only), frontend.
foreach ($part in 'backend', 'frontend') {
    if (-not (Test-Path "$root\$part\node_modules")) {
        npm ci --prefix "$root\$part"
        if ($LASTEXITCODE) { throw "npm ci failed in $part." }
    }
}
if ((Invoke-Sql 'SELECT COUNT(*) FROM dbo.Users' $db) -eq '0') {
    Push-Location "$root\backend"
    $env:ALLOW_SEED = '1'
    node "--env-file=$EnvFile" scripts/seed.js
    $failed = $LASTEXITCODE
    Remove-Item Env:ALLOW_SEED
    Pop-Location
    if ($failed) { throw 'Seeding failed.' }
} else { Write-Host 'Database already has users: not seeding.' }
if (-not (Test-Path "$root\frontend\dist\index.html")) {
    npm run build --prefix "$root\frontend"
    if ($LASTEXITCODE) { throw 'Frontend build failed.' }
}

# 5. Code runner. Keep WSL small on first install only.
if (-not (Test-Path "$HOME\.wslconfig")) {
    [IO.File]::WriteAllText("$HOME\.wslconfig", "[wsl2]`r`nmemory=2GB`r`nprocessors=4`r`n")
}
wsl.exe --cd $PSScriptRoot -d Ubuntu -u root -- env "NAME=$RunnerName" "PORT=$RunnerPort" sh ./piston.sh
if ($LASTEXITCODE) { throw 'Code runner setup failed. Everything else is ready; run this script again.' }

Write-Host "`nDone. Add GEMINI_API_KEY to $EnvFile for the AI tutor, then run scripts\start-local.ps1" -ForegroundColor Green
Write-Host 'Demo accounts: admin@synora.local, faculty@synora.local, student@synora.local. Password: SEED_PASSWORD in that file.'
