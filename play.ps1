# Unicorns vs Dragons - opens the play button in a normal window.
$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $MyInvocation.MyCommand.Path
$bat = Join-Path $root 'Play Unicorns vs Dragons.bat'
if (-not (Test-Path -LiteralPath $bat)) {
  Write-Output "The play button is missing from this folder."
  exit 1
}
Start-Process -FilePath $bat -WorkingDirectory $root
exit 0
