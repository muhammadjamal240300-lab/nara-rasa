$ErrorActionPreference = "Stop"
Set-Location $PSScriptRoot

$port = if ($env:PORT) { $env:PORT } else { 3001 }

if (-not (Test-Path ".\client\dist\index.html")) {
  Write-Host "Membangun frontend produksi Nara Rasa..." -ForegroundColor Yellow
  npm.cmd run build
}

# Cek rule firewall Windows untuk port 3001 agar bisa diakses HP di jaringan Wi-Fi
$fw = Get-NetFirewallRule -DisplayName "Nara Rasa QR Order ($port)" -ErrorAction SilentlyContinue
if (-not $fw) {
  try {
    New-NetFirewallRule -DisplayName "Nara Rasa QR Order ($port)" -Direction Inbound -LocalPort $port -Protocol TCP -Action Allow -ErrorAction Stop | Out-Null
    Write-Host "Firewall Windows dibuka untuk port $port (akses seluruh jaringan aktif)." -ForegroundColor Green
  } catch {
    Write-Host "Info: Jalankan PowerShell sebagai Administrator sekali jika perangkat lain di Wi-Fi terblokir Firewall port $port." -ForegroundColor DarkYellow
  }
}

Write-Host ""
Write-Host "=========================================" -ForegroundColor Cyan
Write-Host "  NARA RASA QR ORDER SYSTEM SIAP PAKAI" -ForegroundColor Cyan
Write-Host "=========================================" -ForegroundColor Cyan
node server/index.js
