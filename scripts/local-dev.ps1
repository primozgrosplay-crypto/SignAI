param([switch]$CreateOwner,[switch]$Stop)
$ErrorActionPreference='Stop'
$root=Split-Path -Parent $PSScriptRoot
$local=Join-Path $root '.signai-local'
$source=Join-Path $root 'supabase\migrations'
Set-Location $root
foreach($tool in @('docker','supabase','node','npm.cmd')){
 if(!(Get-Command $tool -ErrorAction SilentlyContinue)){throw "Missing $tool. Install Docker Desktop and Supabase CLI before starting local development."}
}
if($Stop){& supabase stop --workdir $local;exit $LASTEXITCODE}
& docker info *> $null
if($LASTEXITCODE -ne 0){throw 'Docker is not running. Start Docker Desktop first.'}
$dir=Join-Path $local 'supabase\migrations'
New-Item -ItemType Directory -Force -Path $dir|Out-Null
Copy-Item (Join-Path $PSScriptRoot 'local-supabase\config.toml') (Join-Path $local 'supabase\config.toml') -Force
# Supabase CLI requires timestamp migration versions. Keep them stable across runs.
$files=Get-ChildItem -LiteralPath $source -Filter '*.sql'|Where-Object {$_.Name -match '^\d{3}_.*\.sql$'}|Sort-Object Name
if(!$files){throw 'No numbered migrations found'}
foreach($file in $files){
 $version=$file.Name.Substring(0,3)
 $dest=Join-Path $dir ("20260101"+$version.PadLeft(6,'0')+"_"+$file.Name.Substring(4))
 if(Test-Path -LiteralPath $dest){
  if((Get-FileHash -LiteralPath $dest).Hash -ne (Get-FileHash -LiteralPath $file.FullName).Hash){
   throw "Applied migration changed: $($file.Name). Add a new numbered migration or use a separate fresh local environment."
  }
 }else{Copy-Item -LiteralPath $file.FullName -Destination $dest}
}
& supabase start --workdir $local
if($LASTEXITCODE -ne 0){throw 'Supabase start failed'}
& supabase migration up --local --workdir $local
if($LASTEXITCODE -ne 0){throw 'Local migration failed'}
$status=& supabase status --output env --workdir $local
if($LASTEXITCODE -ne 0){throw 'Unable to read local Supabase status'}
$values=@{}
foreach($line in $status){if($line -match '^([A-Z_]+)=(.*)$'){$values[$Matches[1]]=$Matches[2].Trim('"')}}
if(!$values.API_URL -or !$values.ANON_KEY -or !$values.SERVICE_ROLE_KEY){throw 'Local Supabase keys missing'}
if($values.API_URL -notmatch '^http://(127\.0\.0\.1|localhost):[0-9]+$'){throw 'Refusing non-local Supabase URL'}
$env:NEXT_TELEMETRY_DISABLED='1'
$env:SIGNAI_LOCAL_DEV='1'
$env:NEXT_PUBLIC_SIGNAI_LOCAL_DEV='1'
$env:NEXT_PUBLIC_SUPABASE_URL=$values.API_URL
$env:NEXT_PUBLIC_SUPABASE_ANON_KEY=$values.ANON_KEY
$env:SUPABASE_SERVICE_ROLE_KEY=$values.SERVICE_ROLE_KEY
if($CreateOwner){
 $env:SIGNAI_LOCAL_EMAIL=Read-Host 'Local owner email'
 $secret=Read-Host 'Local owner password (at least 8 characters)' -AsSecureString
 $ptr=[Runtime.InteropServices.Marshal]::SecureStringToBSTR($secret)
 try{
  $env:SIGNAI_LOCAL_PASSWORD=[Runtime.InteropServices.Marshal]::PtrToStringBSTR($ptr)
  & node (Join-Path $PSScriptRoot 'local-owner.mjs')
  if($LASTEXITCODE -ne 0){throw 'Local owner creation failed'}
 }finally{
  [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($ptr)
  Remove-Item Env:SIGNAI_LOCAL_PASSWORD -ErrorAction SilentlyContinue
  Remove-Item Env:SIGNAI_LOCAL_EMAIL -ErrorAction SilentlyContinue
 }
}
Write-Host 'Starting SignAI with local Supabase at http://localhost:3101'
& (Join-Path $root 'node_modules\.bin\next.cmd') dev -p 3101
exit $LASTEXITCODE