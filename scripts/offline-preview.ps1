$ErrorActionPreference='Stop'
$root=Split-Path -Parent $PSScriptRoot
Set-Location $root
$next=Join-Path $root 'node_modules\.bin\next.cmd'
if(!(Test-Path -LiteralPath $next)){throw 'Install project dependencies with npm.cmd ci first.'}
$env:SIGNAI_OFFLINE_PREVIEW='1'
$env:NEXT_PUBLIC_SIGNAI_OFFLINE_PREVIEW='1'
$env:NEXT_TELEMETRY_DISABLED='1'
Write-Host 'SignAI offline preview: http://127.0.0.1:3101'
& $next dev -H 127.0.0.1 -p 3101
exit $LASTEXITCODE