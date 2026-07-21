# Build FreeSmokingPlace.exe and FreeSmokingPlace-Stop.exe
$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $PSScriptRoot
if (-not (Test-Path (Join-Path $root "package.json"))) {
  $root = Split-Path -Parent $PSScriptRoot
}

$cscCandidates = @(
  "${env:WINDIR}\Microsoft.NET\Framework64\v4.0.30319\csc.exe",
  "${env:WINDIR}\Microsoft.NET\Framework\v4.0.30319\csc.exe"
)
$csc = $cscCandidates | Where-Object { Test-Path $_ } | Select-Object -First 1
if (-not $csc) { throw "csc.exe not found" }

function Build-Exe([string]$srcName, [string]$outName) {
  $src = Join-Path $PSScriptRoot $srcName
  $out = Join-Path $root $outName
  $tmp = Join-Path $env:TEMP ("fsp-build-" + $outName + ".cs")
  $code = Get-Content -Path $src -Raw -Encoding UTF8
  [System.IO.File]::WriteAllText($tmp, $code, (New-Object System.Text.UTF8Encoding $false))
  Write-Host "Using: $csc"
  & $csc /nologo /target:exe /out:$out /optimize+ $tmp
  if ($LASTEXITCODE -ne 0) { throw "build failed: $outName" }
  Remove-Item $tmp -ErrorAction SilentlyContinue
  Write-Host "OK: $out"
}

Build-Exe "Launcher.cs" "FreeSmokingPlace.exe"
Build-Exe "Stopper.cs" "FreeSmokingPlace-Stop.exe"
