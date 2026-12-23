$ErrorActionPreference = "Stop"
Set-Location $PSScriptRoot

$port = if ($env:PORT) { $env:PORT } else { 3001 }

if (-not (Test-Path ".\client\dist\index.html")) {
  npm.cmd run build
}

$serverProc = Start-Process -FilePath "node" -ArgumentList "server/index.js" -PassThru -NoNewWindow
Write-Host "Server Nara Rasa berjalan di port $port (PID: $($serverProc.Id))." -ForegroundColor Green

try {
  $cf = Get-Command cloudflared -ErrorAction SilentlyContinue
  if ($cf) {
    Write-Host "Membuka URL Publik HTTPS melalui Cloudflare Tunnel..." -ForegroundColor Cyan
    & cloudflared tunnel --url "http://localhost:$port"
  } else {
    Write-Host "Membuka URL Publik melalui SSH Tunnel (localhost.run)..." -ForegroundColor Cyan
    Write-Host "Catatan: Salin URL https://... yang muncul di bawah dan tempel ke Admin > Keamanan & Jaringan > URL Publik." -ForegroundColor Yellow
    & ssh -o StrictHostKeyChecking=no -R "80:localhost:$port" nokey@localhost.run
  }
} finally {
  if ($serverProc -and -not $serverProc.HasExited) {
    Stop-Process -Id $serverProc.Id -Force
  }
}
