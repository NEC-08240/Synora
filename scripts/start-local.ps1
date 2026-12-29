# Starts Synora on this machine and restarts the API if it exits. Ctrl+C stops it.
# Needs: backend/.env, SQL Server, and (for C/C++) Docker in WSL with a container named "piston".
# -EnvFile lets a second checkout reuse one .env.
param(
    [string]$EnvFile = "$PSScriptRoot\..\backend\.env",
    [switch]$Rebuild
)
$ErrorActionPreference = 'Stop'
$root = Split-Path $PSScriptRoot
$EnvFile = (Resolve-Path $EnvFile).Path
$portLine = Select-String -Path $EnvFile -Pattern '^PORT=(\d+)' | Select-Object -Last 1
$port = if ($portLine) { $portLine.Matches[0].Groups[1].Value } else { '4000' }

if ($Rebuild -or -not (Test-Path "$root\frontend\dist\index.html")) {
    Push-Location "$root\frontend"
    try {
        if (-not (Test-Path node_modules)) { npm ci }
        npm run build
        if ($LASTEXITCODE) { throw 'Frontend build failed.' }
    } finally { Pop-Location }
}
if (-not (Test-Path "$root\backend\node_modules")) { npm ci --prefix "$root\backend" }

# Keep Windows awake while this window is open (no power settings are changed).
$power = Add-Type -Name Power -Namespace Synora -PassThru -MemberDefinition '[DllImport("kernel32.dll")] public static extern uint SetThreadExecutionState(uint flags);'
$null = $power::SetThreadExecutionState([uint32]'0x80000001')

# An open WSL process stops the VM (and the code runner) from shutting down when idle.
$keepAlive = Start-Process wsl.exe -ArgumentList '-d', 'Ubuntu', '-u', 'root', '--', 'sh', '-c', '"docker start piston; exec sleep infinity"' -WindowStyle Hidden -PassThru

$runner = $false
foreach ($i in 1..30) {
    try { $runner = [bool](Invoke-RestMethod http://127.0.0.1:2000/api/v2/runtimes -TimeoutSec 2); if ($runner) { break } } catch {}
    Start-Sleep 2
}
if (-not $runner) { Write-Warning 'C/C++ runner is not answering. Everything else will still work.' }
if (-not (Select-String -Path $EnvFile -Pattern '^GEMINI_API_KEY=.+' -Quiet)) { Write-Warning 'GEMINI_API_KEY is empty: the AI tutor is off.' }
if (-not (Get-Service 'MSSQLSERVER', 'MSSQL$*' -ErrorAction SilentlyContinue | Where-Object Status -eq 'Running')) { Write-Warning 'No SQL Server service is running.' }

Write-Host "Synora: http://localhost:$port" -ForegroundColor Green
try {
    Set-Location "$root\backend"
    while ($true) {
        node "--env-file=$EnvFile" src/server.js
        Write-Warning "API stopped (exit $LASTEXITCODE). Restarting in 3 seconds; Ctrl+C to quit."
        Start-Sleep 3
    }
} finally {
    Set-Location $root
    Stop-Process -Id $keepAlive.Id -ErrorAction SilentlyContinue
}
