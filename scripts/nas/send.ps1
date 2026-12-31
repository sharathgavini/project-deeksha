# Sends one bundle to the NAS, which waits for it after the pasted command.
param([string]$Address, [int]$Port, [string]$File, [string]$Sha256, [int]$Wait = 180)
$ErrorActionPreference = "Stop"
$File = Join-Path $PSScriptRoot $File
try {
  Write-Host "Checking the file ..."
  if ((Get-FileHash -Algorithm SHA256 -LiteralPath $File).Hash -ne $Sha256) {
    throw "The file on this PC is damaged. Nothing was sent."
  }
  Write-Host "Looking for the NAS at ${Address}:$Port ..."
  $end = (Get-Date).AddSeconds($Wait)
  while ($true) {
    $client = New-Object System.Net.Sockets.TcpClient
    try { $client.Connect($Address, $Port); break }
    catch {
      $client.Dispose()
      if ((Get-Date) -gt $end) { throw "The NAS is not waiting. Paste the command there first." }
      Start-Sleep -Seconds 1
    }
  }
  $stream = $client.GetStream()
  $source = [System.IO.File]::OpenRead($File)
  Write-Host "Sending ..."
  $source.CopyTo($stream, 1MB)
  $source.Dispose()
  # Says that this is all of it, and waits for the checksum of the NAS.
  $client.Client.Shutdown([System.Net.Sockets.SocketShutdown]::Send)
  $stream.ReadTimeout = 120000
  $answer = $stream.ReadByte()
  $client.Dispose()
  if ($answer -ne [int][char]"O") { throw "It arrived damaged. The old version is still running. Start again." }
  Write-Host "SENT. Now read the last line in the TrueNAS shell: DONE or FAILED." -ForegroundColor Green
} catch {
  Write-Host ("NOT SENT. " + $_.Exception.Message) -ForegroundColor Red
  exit 1
}
