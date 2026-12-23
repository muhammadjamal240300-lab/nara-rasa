# Panduan Deploy Nara Rasa QR Order System

Dokumen ini berisi panduan lengkap untuk menjalankan dan men-deploy **Nara Rasa** agar dapat diakses di jaringan lokal restoran maupun secara publik di internet dengan HTTPS.

> **Penting (Penyimpanan Data):**
> Aplikasi ini menyimpan database SQLite di `server/nara-rasa.sqlite` dan foto upload di `server/uploads/`. Saat deploy ke Docker/Cloud, pastikan folder tersebut menggunakan **Persistent Volume** agar data menu, pesanan, dan poin pelanggan tidak hilang saat restart/redeploy.

---

## Opsi 1: Deploy di Jaringan Lokal / Wi-Fi Restoran (Windows)

Cocok untuk penggunaan langsung di kasir/restoran tanpa biaya server.

1. Pastikan PC/Laptop kasir terhubung ke Wi-Fi restoran.
2. Klik dua kali `Start-NaraRasa.bat` (atau jalankan `.\Start-NaraRasa.ps1`).
3. **Buka Firewall Windows (sekali saja)** jika HP pelanggan di Wi-Fi tidak bisa membuka halaman:
   - Buka **PowerShell sebagai Administrator**, lalu jalankan:
     ```powershell
     New-NetFirewallRule -DisplayName "Nara Rasa QR Order (3001)" -Direction Inbound -LocalPort 3001 -Protocol TCP -Action Allow
     ```
4. Buka halaman Admin di `http://localhost:3001/admin`, masuk ke tab **QR Code Meja**, pilih alamat **Wi-Fi/LAN** (contoh: `http://10.243.40.138:3001`), lalu unduh QR Code tiap meja untuk dicetak.

---

## Opsi 2: Akses Publik Internet Instan dari PC Lokal (HTTPS Tunnel)

Cocok untuk demo jarak jauh atau akses publik cepat tanpa menyewa VPS/hosting.

1. Jalankan di PowerShell:
   ```powershell
   Set-Location "C:\Users\muham\nara-rasa"
   .\Start-NaraRasa-Public.ps1
   ```
   *(Disarankan menginstal `cloudflared` agar URL tunnel stabil dan cepat, atau script akan otomatis memakai SSH `localhost.run`.)*
2. Salin URL `https://...` yang muncul di terminal.
3. Buka `/admin` → **Keamanan & Jaringan** → tempel ke kolom **URL Publik**, lalu klik **Simpan URL Publik**.
4. Buat ulang QR Code di tab **QR Code Meja** agar mengarah ke URL HTTPS publik tersebut.

---

## Opsi 3: Deploy ke Cloud PaaS (Railway / Render) Menggunakan Docker

Proyek sudah dilengkapi `Dockerfile` siap pakai.

1. Upload folder `C:\Users\muham\nara-rasa` ke repository GitHub/GitLab (pastikan `node_modules` dan `server/nara-rasa.sqlite` tidak ikut ter-commit jika ingin database baru, atau buat `.gitignore`).
2. Buat service baru di **Railway** atau **Render** → pilih **Deploy from Dockerfile**.
3. Atur **Environment Variables**:
   - `PORT=3001`
   - `ADMIN_PASSWORD=PasswordKuatAnda` *(opsional, untuk instalasi database baru)*
4. **Pasang Persistent Volume** (Wajib agar data tidak reset):
   - Di Render/Railway, mount volume ke `/app/server/uploads` dan pastikan file database disimpan di volume (atau mount `/app/server` jika memindahkan kode ke subfolder terpisah).
5. Setelah deploy selesai, salin domain HTTPS dari platform (misal `https://nara-rasa.up.railway.app`), lalu atur di **Admin > Keamanan & Jaringan > URL Publik**.

---

## Opsi 4: Deploy Permanen di VPS Ubuntu (Domain Sendiri + HTTPS)

Cocok untuk produksi 24/7 dengan domain sendiri (misal `order.nararasa.com`).

### 1. Siapkan Server & Node.js
```bash
sudo apt update && sudo apt install -y nginx certbot python3-certbot-nginx
curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash -
sudo apt install -y nodejs
sudo npm install -g pm2
```

### 2. Upload Proyek & Build
```bash
cd /var/www/nara-rasa
npm install --omit=dev
npm --prefix client install
npm run build
```

### 3. Jalankan dengan PM2 (Auto-Restart)
```bash
PORT=3001 pm2 start server/index.js --name nara-rasa
pm2 save
pm2 startup
```

### 4. Konfigurasi Nginx & SSL HTTPS
Buat file `/etc/nginx/sites-available/nara-rasa`:
```nginx
server {
    listen 80;
    server_name order.nararasa.com;

    client_max_body_size 10M;

    location / {
        proxy_pass http://127.0.0.1:3001;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}
```
Aktifkan konfigurasi & pasang sertifikat SSL gratis:
```bash
sudo ln -s /etc/nginx/sites-available/nara-rasa /etc/nginx/sites-enabled/
sudo nginx -t && sudo systemctl reload nginx
sudo certbot --nginx -d order.nararasa.com
```

---

## Opsi 5: Deploy Menggunakan Netlify (Frontend) + Backend Node.js

> **Catatan Arsitektur Netlify:**
> Netlify hanya menjalankan file statis frontend (`client/dist`) dan tidak mendukung server Express persisten beserta file database SQLite (`server/nara-rasa.sqlite`) dan folder `server/uploads/`.
> Oleh karena itu, **Frontend di-deploy di Netlify**, sedangkan **Backend dijalankan di Render / Railway / VPS / Tunnel** dan dihubungkan lewat proxy di file `netlify.toml`.

### Langkah 1: Jalankan Backend Online Terlebih Dahulu
Deploy folder backend (`server/index.js`) menggunakan salah satu cara berikut dan catat URL HTTPS-nya (misalnya `https://nara-rasa-api.onrender.com`):
- **Render / Railway / VPS** (lihat Opsi 3 atau Opsi 4), **atau**
- **Tunnel sementara dari PC lokal** menggunakan `.\Start-NaraRasa-Public.ps1`.

### Langkah 2: Atur URL Backend di `netlify.toml`
Buka file `netlify.toml` di root proyek, lalu ganti `https://BACKEND-ANDA.onrender.com` dengan URL HTTPS backend Anda pada bagian `/api/*` dan `/uploads/*`:

```toml
[[redirects]]
  from = "/api/*"
  to = "https://nara-rasa-api.onrender.com/api/:splat"
  status = 200
  force = true

[[redirects]]
  from = "/uploads/*"
  to = "https://nara-rasa-api.onrender.com/uploads/:splat"
  status = 200
  force = true
```

### Langkah 3: Deploy ke Netlify
**Cara A — Via GitHub (Otomatis):**
1. Push proyek ke repository GitHub Anda.
2. Login ke [app.netlify.com](https://app.netlify.com) → **Add new site** → **Import an existing project**.
3. Pilih repository **Nara Rasa**. Pengaturan build otomatis terbaca dari `netlify.toml`:
   - **Base directory**: `client`
   - **Build command**: `npm run build`
   - **Publish directory**: `dist`
4. Klik **Deploy site**.

**Cara B — Via Netlify CLI (Langsung dari Terminal):**
```powershell
Set-Location "C:\Users\muham\nara-rasa"
npm.cmd install -g netlify-cli
netlify login
netlify deploy --prod
```

### Langkah 4: Atur URL Publik untuk QR Code
1. Buka URL Netlify Anda + `/admin` (misal `https://nara-rasa.netlify.app/admin`).
2. Masuk ke tab **Keamanan & Jaringan** → isi **URL Publik** dengan `https://nara-rasa.netlify.app` → klik **Simpan URL Publik**.
3. Buka tab **QR Code Meja** untuk mengunduh QR Code yang mengarah ke domain Netlify Anda.

---

## Checklist Setelah Deploy
1. Buka `https://<domain-anda>/admin` dan login.
2. Masuk ke **Keamanan & Jaringan** → **ubah Username & Password Admin** segera.
3. Masukkan domain Anda ke kolom **URL Publik** dan simpan.
4. Lengkapi **Metode Pembayaran** (upload QRIS resmi, nomor rekening valid, dan instruksi Cash).
5. Cetak QR Code dari tab **QR Code Meja** untuk setiap meja pelanggan.
