# Free smoking place - demo for phones
# Primary: same Wi-Fi LAN URL (reliable)
# Optional: Cloudflare tunnel (often broken on some networks)
$ErrorActionPreference = "Stop"

$root = Split-Path -Parent $PSScriptRoot
if (-not (Test-Path (Join-Path $root "package.json"))) { $root = $PSScriptRoot }
Set-Location $root

$toolsDir = Join-Path $root "tools"
$cloudflared = Join-Path $toolsDir "cloudflared.exe"
$port = 3000
$localUrl = "http://127.0.0.1:$port"
$stopScript = Join-Path $PSScriptRoot "stop-demo.ps1"
$urlFile = Join-Path $root "demo-url.txt"

Write-Host ""
Write-Host "=== Free smoking place : phone demo ==="
Write-Host ""

Write-Host "Cleaning previous processes..."
& $stopScript
Start-Sleep -Seconds 2

if (-not (Get-Command npm -ErrorAction SilentlyContinue)) {
  Write-Host "ERROR: npm not found"
  Read-Host "Press Enter"
  exit 1
}

if (-not (Test-Path (Join-Path $root "node_modules"))) { npm install }
if (-not (Test-Path (Join-Path $root "prisma\dev.db"))) { npm run db:reset }

# Firewall for same-WiFi phones
try {
  $ruleName = "FreeSmokingPlace-Demo-3000"
  if (-not (Get-NetFirewallRule -DisplayName $ruleName -ErrorAction SilentlyContinue)) {
    New-NetFirewallRule -DisplayName $ruleName -Direction Inbound -Protocol TCP -LocalPort $port -Action Allow -Profile Private,Public | Out-Null
    Write-Host "Opened Windows Firewall port $port"
  }
} catch {
  Write-Host "WARN: could not set firewall (run as admin if phone cannot connect on Wi-Fi)"
}

$lanIp = $null
try {
  $lanIp = (
    Get-NetIPAddress -AddressFamily IPv4 -ErrorAction SilentlyContinue |
    Where-Object {
      $_.IPAddress -notlike "127.*" -and
      $_.IPAddress -notlike "169.254.*" -and
      $_.PrefixOrigin -ne "WellKnown"
    } |
    Select-Object -First 1 -ExpandProperty IPAddress
  )
} catch {}

Write-Host "Starting Next.js..."
$dev = Start-Process -FilePath "cmd.exe" `
  -ArgumentList "/k", "npm run dev -- -H 0.0.0.0 -p $port" `
  -WorkingDirectory $root -PassThru -WindowStyle Normal

$ready = $false
for ($i = 1; $i -le 90; $i++) {
  try {
    $null = Invoke-WebRequest -Uri "$localUrl/login" -UseBasicParsing -TimeoutSec 2
    $ready = $true
    Write-Host "Server ready (${i}s)"
    break
  } catch { Start-Sleep -Seconds 1 }
}

if (-not $ready) {
  Write-Host "ERROR: server did not start"
  Read-Host "Press Enter"
  exit 1
}

$lanUrl = if ($lanIp) { "http://${lanIp}:$port" } else { $null }

# Try Cloudflare (optional) with http2 - may fail on some networks
$publicUrl = $null
if (Test-Path $cloudflared) {
  Write-Host "Trying Cloudflare tunnel (optional)..."
  $stamp = Get-Date -Format "yyyyMMdd-HHmmss"
  $logOut = Join-Path $env:TEMP ("fsp-cf-out-" + $stamp + ".log")
  $logErr = Join-Path $env:TEMP ("fsp-cf-err-" + $stamp + ".log")
  $tunnel = Start-Process -FilePath $cloudflared `
    -ArgumentList @("tunnel", "--protocol", "http2", "--url", $localUrl, "--no-autoupdate") `
    -RedirectStandardOutput $logOut -RedirectStandardError $logErr `
    -PassThru -WindowStyle Hidden -WorkingDirectory $root

  for ($i = 0; $i -lt 25; $i++) {
    Start-Sleep -Seconds 1
    $text = ""
    foreach ($f in @($logOut, $logErr)) {
      if (Test-Path $f) {
        $part = Get-Content $f -Raw -ErrorAction SilentlyContinue
        if ($part) { $text += $part }
      }
    }
    if ($text -match "https://[a-zA-Z0-9-]+\.trycloudflare\.com") {
      $candidate = $Matches[0]
      # Verify DNS resolves before advertising
      try {
        $null = [System.Net.Dns]::GetHostAddresses($candidate.Replace("https://",""))
        $publicUrl = $candidate
        break
      } catch {
        # keep waiting / ignore
      }
    }
  }
  if (-not $publicUrl) {
    Write-Host "Cloudflare URL unavailable (DNS). Use Wi-Fi URL below."
  }
} elseif (-not (Test-Path $cloudflared)) {
  New-Item -ItemType Directory -Force -Path $toolsDir | Out-Null
  try {
    Invoke-WebRequest -Uri "https://github.com/cloudflare/cloudflared/releases/latest/download/cloudflared-windows-amd64.exe" -OutFile $cloudflared -UseBasicParsing
  } catch {}
}

$lines = @(
  "Free smoking place - DEMO",
  "Created: $(Get-Date -Format 'yyyy-MM-dd HH:mm:ss')",
  "",
  "=== USE THIS ON PHONE (same Wi-Fi as PC) ===",
  $(if ($lanUrl) { $lanUrl } else { "(LAN IP unknown)" }),
  "",
  "1) Phone Wi-Fi = same as this PC",
  "2) Open the URL above in phone browser",
  "3) Keep this window OPEN",
  ""
)
if ($publicUrl) {
  $lines += "Optional internet URL:"
  $lines += $publicUrl
  $lines += ""
}
$lines | Set-Content -Path $urlFile -Encoding UTF8

if ($lanUrl) { try { Set-Clipboard -Value $lanUrl } catch {} }
if ($lanUrl) { try { Start-Process $lanUrl } catch {} }

Write-Host ""
Write-Host "=============================================="
Write-Host " PHONE: connect to SAME Wi-Fi, then open:"
Write-Host ""
if ($lanUrl) {
  Write-Host "   $lanUrl" -ForegroundColor Yellow
} else {
  Write-Host "   (could not detect LAN IP)"
}
Write-Host ""
Write-Host " Cloudflare trycloudflare URL often fails"
Write-Host " on this network. Prefer the Wi-Fi URL."
if ($publicUrl) {
  Write-Host ""
  Write-Host " Optional CF: $publicUrl"
}
Write-Host "=============================================="
Write-Host " Saved: demo-url.txt"
Write-Host " KEEP THIS WINDOW OPEN"
Write-Host ""

Read-Host "Press Enter ONLY to STOP demo"
& $stopScript
"STOPPED $(Get-Date -Format 'yyyy-MM-dd HH:mm:ss')" | Set-Content $urlFile -Encoding UTF8
Write-Host "Stopped."
