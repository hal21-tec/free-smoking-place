# Stop Free smoking place demo processes (Next.js + cloudflared)
$ErrorActionPreference = "Continue"

Write-Host "Stopping Free smoking place demo..."

# cloudflared
Get-Process -Name "cloudflared" -ErrorAction SilentlyContinue |
  ForEach-Object {
    Write-Host ("  kill cloudflared PID " + $_.Id)
    Stop-Process -Id $_.Id -Force -ErrorAction SilentlyContinue
  }

# node / next related to this project or port 3000
Get-CimInstance Win32_Process -ErrorAction SilentlyContinue |
  Where-Object {
    $_.Name -match "node|cmd" -and $_.CommandLine -and (
      $_.CommandLine -like "*free-smoking-place*" -or
      $_.CommandLine -like "*next*dev*" -or
      $_.CommandLine -like "*cloudflared*" -or
      $_.CommandLine -like "*-p 3000*" -or
      $_.CommandLine -like "*-H 0.0.0.0*"
    )
  } |
  ForEach-Object {
    Write-Host ("  kill " + $_.Name + " PID " + $_.ProcessId)
    Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue
  }

# anything still listening on 3000
try {
  $conns = Get-NetTCPConnection -LocalPort 3000 -State Listen -ErrorAction SilentlyContinue
  foreach ($c in $conns) {
    if ($c.OwningProcess) {
      Write-Host ("  kill port 3000 owner PID " + $c.OwningProcess)
      Stop-Process -Id $c.OwningProcess -Force -ErrorAction SilentlyContinue
    }
  }
} catch {
  # Get-NetTCPConnection may need admin on some setups; ignore
}

Start-Sleep -Seconds 1
Write-Host "Done. You can start demo-public.bat again."
