# Checks play.ps1 and play.vbs the way a double-click experiences them:
# run the hidden chain, then look for the server and its log.
$ErrorActionPreference = 'Continue'
$root = Split-Path -Parent $PSScriptRoot
$stamp = Join-Path $env:TEMP 'uvd-play.log'
$serverLog = Join-Path $env:TEMP 'uvd-server.log'
Remove-Item $stamp, $serverLog -ErrorAction SilentlyContinue

Write-Output "== 1. parse check =="
$errors = $null
[System.Management.Automation.Language.Parser]::ParseFile((Join-Path $root 'play.ps1'), [ref]$null, [ref]$errors) | Out-Null
if ($errors -and $errors.Count) {
  $errors | ForEach-Object { Write-Output ("  line " + $_.Extent.StartLineNumber + ": " + $_.Message) }
  Write-Output "  PARSE FAILED"
} else {
  Write-Output "  play.ps1 parses OK"
}

Write-Output "== 2. line endings =="
$bytes = [System.IO.File]::ReadAllBytes((Join-Path $root 'play.vbs'))
$crlf = 0
$lf = 0
for ($i = 0; $i -lt $bytes.Length; $i++) {
  if ($bytes[$i] -eq 10) {
    if ($i -gt 0 -and $bytes[$i - 1] -eq 13) { $crlf++ } else { $lf++ }
  }
}
Write-Output ("  play.vbs CRLF lines: $crlf, bare LF lines: $lf")

Write-Output "== 3. run play.vbs (as a double-click would) =="
cscript //nologo (Join-Path $root 'play.vbs')
Write-Output "  cscript exit: $LASTEXITCODE"
Start-Sleep -Seconds 4

Write-Output "== 4. server state =="
$up = $false
$client = New-Object System.Net.Sockets.TcpClient
try {
  $wait = $client.BeginConnect('127.0.0.1', 8765, $null, $null)
  if ($wait.AsyncWaitHandle.WaitOne(800, $false)) { $client.EndConnect($wait); $up = $true }
} catch {} finally { $client.Close() }
Write-Output "  server listening on 8765: $up"

if (Test-Path $stamp) { Write-Output "== 5. play log =="; Get-Content $stamp }
else { Write-Output "== 5. play log missing ==" }
if (Test-Path $serverLog) {
  Write-Output "== 6. server log =="
  Get-Content $serverLog
} else { Write-Output "== 6. server log missing ==" }
exit 0