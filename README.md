# Nara Rasa — QR Order & Loyalty System

Aplikasi pemesanan restoran/kafe berbasis QR Code meja lengkap dengan manajemen menu, metode pembayaran fleksibel (QRIS, Rekening Bank, Cash), sistem poin loyalitas yang dapat ditukar menu dan diedit admin, serta keamanan akses admin berbasis token sesi.

## Kredensial Admin Default
- **Halaman Order Publik**: `http://<alamat-server>/?table=1`
- **Halaman Khusus Admin**: `http://<alamat-server>/admin`
- **Username**: `admin`
- **Password awal**: `1234` (jika sudah terinisialisasi dari database sebelumnya) atau `nara1234` (instalasi baru) — segera ubah di tab **Keamanan & Jaringan** setelah login!

## Menjalankan Secara Siap Pakai

### 1. Akses Seluruh Jaringan Lokal (Wi-Fi / Hotspot / LAN)
Klik dua kali `Start-NaraRasa.bat` atau jalankan di PowerShell:
```powershell
.\Start-NaraRasa.ps1
```
Perangkat pelanggan (HP/tablet) di Wi-Fi yang sama dapat langsung memindai QR Code meja yang dibuat dari tab **Admin > QR Code Meja** (otomatis menggunakan IP jaringan lokal, misalnya `http://10.243.40.138:3001/?table=1`).

### 2. Akses Publik Internet (HTTPS Tunnel)
Untuk akses dari jaringan luar / internet publik secara instan:
```powershell
.\Start-NaraRasa-Public.ps1
```
Salin URL `https://...` yang muncul dan simpan ke **Admin > Keamanan & Jaringan > URL Publik** agar QR Code meja mengarah ke URL publik tersebut.

### 3. Deploy Permanen (VPS / Docker / Cloud)
Jalankan container Docker (`PORT=3001`) atau Node.js (`npm run build && npm start`) di server publik Anda.
