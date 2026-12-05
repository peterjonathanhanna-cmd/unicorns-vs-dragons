$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $MyInvocation.MyCommand.Path
$port = 8765
$url = "http://localhost:$port/"
$node = Join-Path $env:ProgramFiles 'nodejs\node.exe'
if (-not (Test-Path $node)) {
  $cmd = Get-Command node -ErrorAction SilentlyContinue
  if (-not $cmd) { throw 'Node.js was not found.' }
  $node = $cmd.Source
}

function Test-ServerUp {
  $client = New-Object System.Net.Sockets.TcpClient
  try {
    $wait = $client.BeginConnect('127.0.0.1', $port, $null, $null)
    if (-not $wait.AsyncWaitHandle.WaitOne(400, $false)) { return $false }
    $client.EndConnect($wait)
    return $true
  } catch {
    return $false
  } finally {
    $client.Close()
  }
}

if (-not (Test-ServerUp)) {
  $server = Join-Path $root 'scripts\static-server.mjs'
  Start-Process -FilePath $node -ArgumentList "`"$server`"" -WorkingDirectory $root -WindowStyle Hidden
  for ($i = 0; $i -lt 40; $i++) {
    if (Test-ServerUp) { break }
    Start-Sleep -Milliseconds 100
  }
}

Start-Process $url
