const express = require('express');
const cors = require('cors');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const os = require('os');
const crypto = require('crypto');
const QRCode = require('qrcode');
const { db, hashSecret, verifySecret } = require('./db');

const app = express();
const PORT = Number(process.env.PORT) || 3001;

app.set('trust proxy', 1);
app.use(cors());
app.use(express.json({ limit: '5mb' }));

const dataDir = process.env.DATA_DIR || __dirname;
const uploadsDir = path.join(dataDir, 'uploads');
if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir, { recursive: true });
}
app.use('/uploads', express.static(uploadsDir));

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, uploadsDir),
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase() || '.png';
    const safeName = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}${ext}`;
    cb(null, safeName);
  }
});

const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (file.mimetype.startsWith('image/')) {
      cb(null, true);
    } else {
      cb(new Error('File harus berupa gambar (PNG, JPG, WEBP).'));
    }
  }
});

function normalizePhone(raw) {
  if (!raw) return '';
  let digits = String(raw).replace(/[^0-9]/g, '');
  if (digits.startsWith('62')) {
    digits = '0' + digits.slice(2);
  }
  return digits;
}

function calculateEarnedPoints(subtotal) {
  const settings = db.prepare('SELECT * FROM point_settings WHERE id = 1').get();
  if (!settings || !settings.is_active) return 0;
  if (subtotal < settings.min_order_amount) return 0;
  if (settings.amount_per_point <= 0) return 0;
  return Math.floor(subtotal / settings.amount_per_point) * settings.points_per_unit;
}

function validatePaymentMethod(id, payload) {
  const label = String(payload.label || '').trim();
  const isActive = payload.is_active ? 1 : 0;
  const config = payload.config || {};

  if (!label) {
    return { valid: false, error: 'Nama metode pembayaran wajib diisi.' };
  }

  if (id === 'qris') {
    const merchantName = String(config.merchantName || '').trim();
    const nmid = String(config.nmid || '').trim();
    const qrImageUrl = String(config.qrImageUrl || '').trim();
    const instructions = String(config.instructions || '').trim();

    if (isActive && !merchantName) {
      return { valid: false, error: 'Nama Merchant QRIS wajib diisi jika QRIS diaktifkan.' };
    }
    if (isActive && !qrImageUrl && !nmid) {
      return { valid: false, error: 'Upload gambar QRIS atau isi NMID agar QRIS valid.' };
    }
    return {
      valid: true,
      label,
      is_active: isActive,
      config: { merchantName, nmid, qrImageUrl, instructions }
    };
  }

  if (id === 'bank_transfer') {
    const rawAccounts = Array.isArray(config.accounts) ? config.accounts : [];
    const accounts = rawAccounts.map((acc) => ({
      bankName: String(acc.bankName || '').trim(),
      accountNumber: String(acc.accountNumber || '').replace(/\s+/g, ''),
      accountHolder: String(acc.accountHolder || '').trim()
    }));
    const instructions = String(config.instructions || '').trim();

    if (isActive && accounts.length === 0) {
      return { valid: false, error: 'Minimal harus ada 1 rekening bank jika Transfer Bank diaktifkan.' };
    }
    for (let i = 0; i < accounts.length; i++) {
      const a = accounts[i];
      if (!a.bankName || !a.accountNumber || !a.accountHolder) {
        return { valid: false, error: `Data rekening #${i + 1} belum lengkap (Nama Bank, No. Rekening, Atas Nama wajib diisi).` };
      }
      if (!/^[0-9-]{6,25}$/.test(a.accountNumber)) {
        return { valid: false, error: `Nomor rekening #${i + 1} tidak valid (harus 6-25 digit angka).` };
      }
    }
    return {
      valid: true,
      label,
      is_active: isActive,
      config: { accounts, instructions }
    };
  }

  if (id === 'cash') {
    const instructions = String(config.instructions || '').trim();
    if (isActive && !instructions) {
      return { valid: false, error: 'Instruksi pembayaran Cash wajib diisi jika Cash diaktifkan.' };
    }
    return {
      valid: true,
      label,
      is_active: isActive,
      config: { instructions }
    };
  }

  return { valid: false, error: 'Tipe metode pembayaran tidak dikenal.' };
}

function getParsedPaymentMethods(onlyActive = false) {
  const sql = onlyActive
    ? "SELECT * FROM payment_methods WHERE is_active = 1 ORDER BY CASE id WHEN 'qris' THEN 1 WHEN 'bank_transfer' THEN 2 ELSE 3 END"
    : "SELECT * FROM payment_methods ORDER BY CASE id WHEN 'qris' THEN 1 WHEN 'bank_transfer' THEN 2 ELSE 3 END";
  return db.prepare(sql).all().map((row) => ({
    ...row,
    is_active: Boolean(row.is_active),
    config: JSON.parse(row.config_json)
  }));
}

function generateOrderCode() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  const rand = Math.floor(100 + Math.random() * 900);
  return `NR-${y}${m}${d}-${rand}`;
}

function getLanIpv4Addresses() {
  const nets = os.networkInterfaces();
  const ips = [];
  for (const name of Object.keys(nets)) {
    for (const net of nets[name] || []) {
      const isV4 = net.family === 'IPv4' || net.family === 4;
      if (isV4 && !net.internal) {
        ips.push({ interface: name, address: net.address });
      }
    }
  }
  return ips;
}

function getAdminSession(req) {
  const auth = req.headers.authorization || '';
  if (!auth.startsWith('Bearer ')) return null;
  const token = auth.slice(7).trim();
  if (!token) return null;
  const session = db.prepare('SELECT * FROM admin_sessions WHERE token = ?').get(token);
  if (!session) return null;
  if (session.expires_at <= Date.now()) {
    db.prepare('DELETE FROM admin_sessions WHERE token = ?').run(token);
    return null;
  }
  return session;
}

function requireAdmin(req, res, next) {
  const session = getAdminSession(req);
  if (!session) {
    return res.status(401).json({ error: 'Akses ditolak. Silakan login sebagai Admin.' });
  }
  req.admin = session;
  next();
}

const loginAttempts = new Map();
function checkRateLimit(ip) {
  const now = Date.now();
  const windowMs = 5 * 60 * 1000;
  const rec = loginAttempts.get(ip);
  if (!rec || now - rec.firstAt > windowMs) {
    loginAttempts.set(ip, { count: 0, firstAt: now });
    return { allowed: true };
  }
  if (rec.count >= 8) {
    const waitSec = Math.ceil((windowMs - (now - rec.firstAt)) / 1000);
    return { allowed: false, waitSec };
  }
  return { allowed: true };
}

function recordFailedLogin(ip) {
  const now = Date.now();
  const rec = loginAttempts.get(ip) || { count: 0, firstAt: now };
  rec.count += 1;
  loginAttempts.set(ip, rec);
}

// ---------- HEALTH ----------
app.get('/api/health', (_req, res) => {
  res.json({ ok: true, app: 'Nara Rasa QR Order System' });
});

// ---------- UPLOAD (ADMIN ONLY) ----------
app.post('/api/upload', requireAdmin, upload.single('image'), (req, res) => {
  if (!req.file) {
    return res.status(400).json({ error: 'Tidak ada file gambar yang diunggah.' });
  }
  res.json({ url: `/uploads/${req.file.filename}` });
});

// ---------- QR CODE & NETWORK INFO (ADMIN ONLY) ----------
app.get('/api/network-info', requireAdmin, (_req, res) => {
  const lanIps = getLanIpv4Addresses();
  const pubRow = db.prepare("SELECT value FROM admin_settings WHERE key = 'public_base_url'").get();
  res.json({
    port: PORT,
    lanIps,
    lanUrls: lanIps.map((i) => `http://${i.address}:${PORT}`),
    publicBaseUrl: pubRow ? pubRow.value : ''
  });
});

app.put('/api/network-info', requireAdmin, (req, res) => {
  const raw = String(req.body?.publicBaseUrl || '').trim().replace(/\/$/, '');
  if (raw && !/^https?:\/\/.+/.test(raw)) {
    return res.status(400).json({ error: 'URL Publik harus diawali dengan http:// atau https://' });
  }
  db.prepare("INSERT OR REPLACE INTO admin_settings (key, value) VALUES ('public_base_url', ?)").run(raw);
  res.json({ publicBaseUrl: raw });
});

app.get('/api/qrcode', requireAdmin, async (req, res) => {
  try {
    const table = String(req.query.table || '1').trim();
    const pubRow = db.prepare("SELECT value FROM admin_settings WHERE key = 'public_base_url'").get();
    const fallbackLan = getLanIpv4Addresses()[0];
    const defaultBase =
      (pubRow && pubRow.value) ||
      (fallbackLan ? `http://${fallbackLan.address}:${PORT}` : `${req.protocol}://${req.get('host')}`);
    const baseUrl = String(req.query.baseUrl || defaultBase).replace(/\/$/, '');
    const targetUrl = `${baseUrl}/?table=${encodeURIComponent(table)}`;
    const dataUrl = await QRCode.toDataURL(targetUrl, {
      width: 400,
      margin: 2,
      color: { dark: '#2A1810', light: '#FFFFFF' }
    });
    res.json({ table, targetUrl, dataUrl });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ---------- ADMIN AUTH ----------
app.post('/api/admin/login', (req, res) => {
  const ip = req.ip || 'unknown';
  const rl = checkRateLimit(ip);
  if (!rl.allowed) {
    return res.status(429).json({
      error: `Terlalu banyak percobaan login gagal. Coba lagi dalam ${rl.waitSec} detik.`
    });
  }

  const usernameInput = String(req.body?.username || 'admin').trim();
  const passwordInput = String(req.body?.password ?? req.body?.pin ?? '');

  const expectedUser = db.prepare("SELECT value FROM admin_settings WHERE key = 'admin_username'").get()?.value || 'admin';
  const hashRow = db.prepare("SELECT value FROM admin_settings WHERE key = 'admin_password_hash'").get();

  const userMatch = usernameInput.toLowerCase() === expectedUser.toLowerCase();
  const passMatch = hashRow ? verifySecret(passwordInput, hashRow.value) : false;

  if (!userMatch || !passMatch) {
    recordFailedLogin(ip);
    return res.status(401).json({ error: 'Username atau Password Admin salah.' });
  }

  loginAttempts.delete(ip);
  const token = crypto.randomBytes(32).toString('hex');
  const expiresAt = Date.now() + 24 * 60 * 60 * 1000; // 24 jam
  db.prepare('DELETE FROM admin_sessions WHERE expires_at <= ?').run(Date.now());
  db.prepare('INSERT INTO admin_sessions (token, username, expires_at) VALUES (?, ?, ?)').run(
    token,
    expectedUser,
    expiresAt
  );

  res.json({ ok: true, token, username: expectedUser, expiresAt });
});

app.get('/api/admin/me', requireAdmin, (req, res) => {
  res.json({ ok: true, username: req.admin.username, expiresAt: req.admin.expires_at });
});

app.post('/api/admin/logout', requireAdmin, (req, res) => {
  db.prepare('DELETE FROM admin_sessions WHERE token = ?').run(req.admin.token);
  res.json({ ok: true });
});

app.put('/api/admin/credentials', requireAdmin, (req, res) => {
  const { currentPassword, newUsername, newPassword } = req.body || {};
  const hashRow = db.prepare("SELECT value FROM admin_settings WHERE key = 'admin_password_hash'").get();
  if (!hashRow || !verifySecret(String(currentPassword || ''), hashRow.value)) {
    return res.status(401).json({ error: 'Password saat ini salah.' });
  }

  const cleanUser = String(newUsername || '').trim();
  if (cleanUser) {
    if (cleanUser.length < 3) {
      return res.status(400).json({ error: 'Username admin minimal 3 karakter.' });
    }
    db.prepare("INSERT OR REPLACE INTO admin_settings (key, value) VALUES ('admin_username', ?)").run(cleanUser);
  }

  if (newPassword !== undefined && String(newPassword).trim() !== '') {
    if (String(newPassword).trim().length < 4) {
      return res.status(400).json({ error: 'Password baru minimal 4 karakter.' });
    }
    db.prepare("INSERT OR REPLACE INTO admin_settings (key, value) VALUES ('admin_password_hash', ?)").run(
      hashSecret(String(newPassword).trim())
    );
  }

  res.json({ ok: true, username: cleanUser || req.admin.username });
});

// ---------- PRODUCTS ----------
app.get('/api/products', (req, res) => {
  const includeUnavailable = req.query.all === '1' && Boolean(getAdminSession(req));
  const rows = includeUnavailable
    ? db.prepare('SELECT * FROM products ORDER BY category, id DESC').all()
    : db.prepare('SELECT * FROM products WHERE is_available = 1 ORDER BY category, id DESC').all();
  res.json(
    rows.map((r) => ({
      ...r,
      is_available: Boolean(r.is_available),
      is_redeemable: Boolean(r.is_redeemable)
    }))
  );
});

app.post('/api/products', requireAdmin, (req, res) => {
  const { name, category, price, description, image_url, is_available, is_redeemable, redeem_points } = req.body || {};
  if (!name || !String(name).trim()) {
    return res.status(400).json({ error: 'Nama menu wajib diisi.' });
  }
  const numPrice = Number(price);
  if (!Number.isFinite(numPrice) || numPrice < 0) {
    return res.status(400).json({ error: 'Harga menu tidak valid.' });
  }
  const redeemable = is_redeemable ? 1 : 0;
  const pts = Number(redeem_points) || 0;
  if (redeemable && pts <= 0) {
    return res.status(400).json({ error: 'Jumlah poin penukaran harus lebih dari 0 jika menu bisa ditukar poin.' });
  }

  const info = db
    .prepare(
      `INSERT INTO products (name, category, price, description, image_url, is_available, is_redeemable, redeem_points)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      String(name).trim(),
      String(category || 'Makanan').trim(),
      Math.round(numPrice),
      String(description || '').trim(),
      String(image_url || '').trim(),
      is_available === false ? 0 : 1,
      redeemable,
      redeemable ? Math.round(pts) : 0
    );

  const created = db.prepare('SELECT * FROM products WHERE id = ?').get(info.lastInsertRowid);
  res.status(201).json({
    ...created,
    is_available: Boolean(created.is_available),
    is_redeemable: Boolean(created.is_redeemable)
  });
});

app.put('/api/products/:id', requireAdmin, (req, res) => {
  const id = Number(req.params.id);
  const existing = db.prepare('SELECT * FROM products WHERE id = ?').get(id);
  if (!existing) {
    return res.status(404).json({ error: 'Menu tidak ditemukan.' });
  }

  const { name, category, price, description, image_url, is_available, is_redeemable, redeem_points } = req.body || {};
  if (!name || !String(name).trim()) {
    return res.status(400).json({ error: 'Nama menu wajib diisi.' });
  }
  const numPrice = Number(price);
  if (!Number.isFinite(numPrice) || numPrice < 0) {
    return res.status(400).json({ error: 'Harga menu tidak valid.' });
  }
  const redeemable = is_redeemable ? 1 : 0;
  const pts = Number(redeem_points) || 0;
  if (redeemable && pts <= 0) {
    return res.status(400).json({ error: 'Jumlah poin penukaran harus lebih dari 0 jika menu bisa ditukar poin.' });
  }

  db.prepare(
    `UPDATE products
     SET name = ?, category = ?, price = ?, description = ?, image_url = ?, is_available = ?, is_redeemable = ?, redeem_points = ?
     WHERE id = ?`
  ).run(
    String(name).trim(),
    String(category || 'Makanan').trim(),
    Math.round(numPrice),
    String(description || '').trim(),
    String(image_url || '').trim(),
    is_available === false ? 0 : 1,
    redeemable,
    redeemable ? Math.round(pts) : 0,
    id
  );

  const updated = db.prepare('SELECT * FROM products WHERE id = ?').get(id);
  res.json({
    ...updated,
    is_available: Boolean(updated.is_available),
    is_redeemable: Boolean(updated.is_redeemable)
  });
});

app.delete('/api/products/:id', requireAdmin, (req, res) => {
  const id = Number(req.params.id);
  db.prepare('DELETE FROM products WHERE id = ?').run(id);
  res.json({ ok: true });
});

// ---------- PAYMENT METHODS ----------
app.get('/api/payment-methods', (req, res) => {
  const isAdmin = Boolean(getAdminSession(req));
  const onlyActive = !isAdmin || req.query.active === '1';
  res.json(getParsedPaymentMethods(onlyActive));
});

app.put('/api/payment-methods/:id', requireAdmin, (req, res) => {
  const { id } = req.params;
  const existing = db.prepare('SELECT * FROM payment_methods WHERE id = ?').get(id);
  if (!existing) {
    return res.status(404).json({ error: 'Metode pembayaran tidak ditemukan.' });
  }

  const result = validatePaymentMethod(id, req.body || {});
  if (!result.valid) {
    return res.status(400).json({ error: result.error });
  }

  // Ensure at least one payment method remains active
  if (!result.is_active) {
    const otherActive = db
      .prepare('SELECT COUNT(*) AS cnt FROM payment_methods WHERE id != ? AND is_active = 1')
      .get(id).cnt;
    if (otherActive === 0) {
      return res.status(400).json({ error: 'Minimal 1 metode pembayaran harus tetap aktif untuk pelanggan.' });
    }
  }

  db.prepare(
    `UPDATE payment_methods
     SET label = ?, is_active = ?, config_json = ?, updated_at = datetime('now', 'localtime')
     WHERE id = ?`
  ).run(result.label, result.is_active, JSON.stringify(result.config), id);

  const updated = db.prepare('SELECT * FROM payment_methods WHERE id = ?').get(id);
  res.json({
    ...updated,
    is_active: Boolean(updated.is_active),
    config: JSON.parse(updated.config_json)
  });
});

// ---------- POINT SETTINGS & CUSTOMERS ----------
app.get('/api/point-settings', (_req, res) => {
  const row = db.prepare('SELECT * FROM point_settings WHERE id = 1').get();
  res.json({ ...row, is_active: Boolean(row.is_active) });
});

app.put('/api/point-settings', requireAdmin, (req, res) => {
  const { is_active, amount_per_point, points_per_unit, min_order_amount } = req.body || {};
  const amount = Number(amount_per_point);
  const unit = Number(points_per_unit);
  const minOrder = Number(min_order_amount);

  if (!Number.isFinite(amount) || amount < 1000) {
    return res.status(400).json({ error: 'Nominal per poin minimal Rp 1.000.' });
  }
  if (!Number.isFinite(unit) || unit < 1) {
    return res.status(400).json({ error: 'Jumlah poin per kelipatan minimal 1.' });
  }
  if (!Number.isFinite(minOrder) || minOrder < 0) {
    return res.status(400).json({ error: 'Minimal belanja tidak valid.' });
  }

  db.prepare(
    `UPDATE point_settings
     SET is_active = ?, amount_per_point = ?, points_per_unit = ?, min_order_amount = ?, updated_at = datetime('now', 'localtime')
     WHERE id = 1`
  ).run(is_active ? 1 : 0, Math.round(amount), Math.round(unit), Math.round(minOrder));

  const updated = db.prepare('SELECT * FROM point_settings WHERE id = 1').get();
  res.json({ ...updated, is_active: Boolean(updated.is_active) });
});

app.get('/api/customers/lookup', (req, res) => {
  const phone = normalizePhone(req.query.phone);
  if (!phone || phone.length < 8) {
    return res.status(400).json({ error: 'Nomor HP tidak valid.' });
  }
  const customer = db.prepare('SELECT * FROM customers WHERE phone = ?').get(phone);
  if (!customer) {
    return res.json({ found: false, phone, name: '', points: 0, total_spent: 0 });
  }
  const history = db
    .prepare('SELECT * FROM point_transactions WHERE customer_id = ? ORDER BY id DESC LIMIT 15')
    .all(customer.id);
  res.json({ found: true, ...customer, history });
});

app.get('/api/customers', requireAdmin, (_req, res) => {
  const rows = db.prepare('SELECT * FROM customers ORDER BY updated_at DESC, id DESC').all();
  res.json(rows);
});

app.get('/api/customers/:id/transactions', requireAdmin, (req, res) => {
  const id = Number(req.params.id);
  const rows = db
    .prepare('SELECT * FROM point_transactions WHERE customer_id = ? ORDER BY id DESC LIMIT 50')
    .all(id);
  res.json(rows);
});

app.post('/api/customers', requireAdmin, (req, res) => {
  const phone = normalizePhone(req.body?.phone);
  const name = String(req.body?.name || '').trim();
  const points = Math.max(0, Math.round(Number(req.body?.points) || 0));

  if (!phone || phone.length < 8) {
    return res.status(400).json({ error: 'Nomor HP minimal 8 digit angka.' });
  }
  const existing = db.prepare('SELECT id FROM customers WHERE phone = ?').get(phone);
  if (existing) {
    return res.status(409).json({ error: 'Pelanggan dengan nomor HP ini sudah terdaftar.' });
  }

  const info = db
    .prepare('INSERT INTO customers (phone, name, points) VALUES (?, ?, ?)')
    .run(phone, name, points);

  if (points > 0) {
    db.prepare(
      `INSERT INTO point_transactions (customer_id, order_id, type, points_delta, balance_after, note)
       VALUES (?, NULL, 'admin_edit', ?, ?, 'Saldo awal dibuat oleh Admin')`
    ).run(info.lastInsertRowid, points, points);
  }

  const created = db.prepare('SELECT * FROM customers WHERE id = ?').get(info.lastInsertRowid);
  res.status(201).json(created);
});

app.put('/api/customers/:id/points', requireAdmin, (req, res) => {
  const id = Number(req.params.id);
  const customer = db.prepare('SELECT * FROM customers WHERE id = ?').get(id);
  if (!customer) {
    return res.status(404).json({ error: 'Pelanggan tidak ditemukan.' });
  }

  const { points, name, note } = req.body || {};
  const newPoints = Math.round(Number(points));
  if (!Number.isFinite(newPoints) || newPoints < 0) {
    return res.status(400).json({ error: 'Jumlah poin tidak boleh negatif.' });
  }

  const delta = newPoints - customer.points;
  const updatedName = name !== undefined ? String(name).trim() : customer.name;

  db.prepare(
    `UPDATE customers SET points = ?, name = ?, updated_at = datetime('now', 'localtime') WHERE id = ?`
  ).run(newPoints, updatedName, id);

  if (delta !== 0) {
    db.prepare(
      `INSERT INTO point_transactions (customer_id, order_id, type, points_delta, balance_after, note)
       VALUES (?, NULL, 'admin_edit', ?, ?, ?)`
    ).run(id, delta, newPoints, String(note || 'Penyesuaian poin oleh Admin').trim());
  }

  const updated = db.prepare('SELECT * FROM customers WHERE id = ?').get(id);
  res.json(updated);
});

// ---------- ORDERS ----------
app.get('/api/orders', requireAdmin, (req, res) => {
  const status = req.query.status;
  const rows = status && status !== 'all'
    ? db.prepare('SELECT * FROM orders WHERE order_status = ? ORDER BY id DESC').all(status)
    : db.prepare('SELECT * FROM orders ORDER BY id DESC').all();

  res.json(
    rows.map((r) => ({
      ...r,
      items: JSON.parse(r.items_json)
    }))
  );
});

app.get('/api/orders/:orderCode', (req, res) => {
  const row = db.prepare('SELECT * FROM orders WHERE order_code = ?').get(req.params.orderCode);
  if (!row) {
    return res.status(404).json({ error: 'Pesanan tidak ditemukan.' });
  }
  const paymentMethod = db.prepare('SELECT * FROM payment_methods WHERE id = ?').get(row.payment_method_id);
  res.json({
    ...row,
    items: JSON.parse(row.items_json),
    payment_config: paymentMethod ? JSON.parse(paymentMethod.config_json) : null
  });
});

app.post('/api/orders', (req, res) => {
  const { table_number, customer_name, customer_phone, items, payment_method_id, notes } = req.body || {};
  const tableNo = String(table_number || '').trim();
  if (!tableNo) {
    return res.status(400).json({ error: 'Nomor meja wajib diisi.' });
  }
  if (!Array.isArray(items) || items.length === 0) {
    return res.status(400).json({ error: 'Keranjang pesanan masih kosong.' });
  }

  const pm = db.prepare('SELECT * FROM payment_methods WHERE id = ? AND is_active = 1').get(payment_method_id);
  if (!pm) {
    return res.status(400).json({ error: 'Metode pembayaran tidak valid atau sedang nonaktif.' });
  }

  const phone = normalizePhone(customer_phone);
  const custName = String(customer_name || '').trim();

  let subtotal = 0;
  let pointsUsed = 0;
  const validatedItems = [];

  for (const item of items) {
    const product = db.prepare('SELECT * FROM products WHERE id = ? AND is_available = 1').get(Number(item.product_id));
    if (!product) {
      return res.status(400).json({ error: `Menu "${item.name || item.product_id}" sedang tidak tersedia.` });
    }
    const qty = Math.max(1, Math.round(Number(item.qty) || 1));
    const isRedeem = Boolean(item.is_redeem);

    if (isRedeem) {
      if (!product.is_redeemable || product.redeem_points <= 0) {
        return res.status(400).json({ error: `Menu "${product.name}" tidak dapat ditukar dengan poin.` });
      }
      pointsUsed += product.redeem_points * qty;
      validatedItems.push({
        product_id: product.id,
        name: product.name,
        price: 0,
        qty,
        is_redeem: true,
        redeem_points: product.redeem_points,
        image_url: product.image_url
      });
    } else {
      subtotal += product.price * qty;
      validatedItems.push({
        product_id: product.id,
        name: product.name,
        price: product.price,
        qty,
        is_redeem: false,
        redeem_points: 0,
        image_url: product.image_url
      });
    }
  }

  if (pointsUsed > 0 && (!phone || phone.length < 8)) {
    return res.status(400).json({ error: 'Masukkan Nomor HP member yang valid untuk menukar poin.' });
  }

  let customer = null;
  if (phone && phone.length >= 8) {
    customer = db.prepare('SELECT * FROM customers WHERE phone = ?').get(phone);
    if (!customer) {
      if (pointsUsed > 0) {
        return res.status(400).json({ error: 'Poin Anda belum mencukupi untuk penukaran ini.' });
      }
      const info = db.prepare('INSERT INTO customers (phone, name, points) VALUES (?, ?, 0)').run(phone, custName);
      customer = db.prepare('SELECT * FROM customers WHERE id = ?').get(info.lastInsertRowid);
    } else if (custName && !customer.name) {
      db.prepare('UPDATE customers SET name = ? WHERE id = ?').run(custName, customer.id);
    }

    if (pointsUsed > customer.points) {
      return res.status(400).json({
        error: `Poin Anda (${customer.points} poin) tidak mencukupi untuk penukaran ${pointsUsed} poin.`
      });
    }
  }

  const pointsEarned = customer ? calculateEarnedPoints(subtotal) : 0;
  const orderCode = generateOrderCode();

  // If subtotal is 0 (100% point redemption), auto-mark paid
  const initialPaymentStatus = subtotal === 0 ? 'paid' : 'unpaid';

  const insertOrder = db.prepare(`
    INSERT INTO orders (
      order_code, table_number, customer_name, customer_phone, customer_id,
      items_json, subtotal, points_used, points_earned, points_awarded,
      payment_method_id, payment_method_label, payment_status, order_status, notes
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending', ?)
  `);

  const orderInfo = insertOrder.run(
    orderCode,
    tableNo,
    custName,
    phone,
    customer ? customer.id : null,
    JSON.stringify(validatedItems),
    subtotal,
    pointsUsed,
    pointsEarned,
    0,
    pm.id,
    pm.label,
    initialPaymentStatus,
    String(notes || '').trim()
  );

  const orderId = orderInfo.lastInsertRowid;

  // Deduct redeemed points immediately when order is created
  if (customer && pointsUsed > 0) {
    const newBalance = customer.points - pointsUsed;
    db.prepare("UPDATE customers SET points = ?, updated_at = datetime('now', 'localtime') WHERE id = ?").run(
      newBalance,
      customer.id
    );
    db.prepare(
      `INSERT INTO point_transactions (customer_id, order_id, type, points_delta, balance_after, note)
       VALUES (?, ?, 'redeem', ?, ?, ?)`
    ).run(customer.id, orderId, -pointsUsed, newBalance, `Tukar poin pada pesanan ${orderCode}`);
  }

  const createdOrder = db.prepare('SELECT * FROM orders WHERE id = ?').get(orderId);
  res.status(201).json({
    ...createdOrder,
    items: validatedItems,
    payment_config: JSON.parse(pm.config_json)
  });
});

app.put('/api/orders/:id/payment', requireAdmin, (req, res) => {
  const id = Number(req.params.id);
  const { payment_status } = req.body || {};
  const order = db.prepare('SELECT * FROM orders WHERE id = ?').get(id);
  if (!order) {
    return res.status(404).json({ error: 'Pesanan tidak ditemukan.' });
  }
  if (!['unpaid', 'paid'].includes(payment_status)) {
    return res.status(400).json({ error: 'Status pembayaran tidak valid.' });
  }

  let pointsAwarded = order.points_awarded;

  // Award points when payment is confirmed for the first time
  if (payment_status === 'paid' && !order.points_awarded && order.customer_id) {
    const customer = db.prepare('SELECT * FROM customers WHERE id = ?').get(order.customer_id);
    if (customer) {
      const newPoints = customer.points + order.points_earned;
      const newSpent = customer.total_spent + order.subtotal;
      db.prepare(
        "UPDATE customers SET points = ?, total_spent = ?, updated_at = datetime('now', 'localtime') WHERE id = ?"
      ).run(newPoints, newSpent, customer.id);

      if (order.points_earned > 0) {
        db.prepare(
          `INSERT INTO point_transactions (customer_id, order_id, type, points_delta, balance_after, note)
           VALUES (?, ?, 'earn', ?, ?, ?)`
        ).run(customer.id, order.id, order.points_earned, newPoints, `Poin dari pesanan ${order.order_code}`);
      }
      pointsAwarded = 1;
    }
  }

  // If paid and still pending, move order_status to preparing automatically
  const nextOrderStatus = payment_status === 'paid' && order.order_status === 'pending' ? 'preparing' : order.order_status;

  db.prepare(
    `UPDATE orders
     SET payment_status = ?, order_status = ?, points_awarded = ?, updated_at = datetime('now', 'localtime')
     WHERE id = ?`
  ).run(payment_status, nextOrderStatus, pointsAwarded, id);

  const updated = db.prepare('SELECT * FROM orders WHERE id = ?').get(id);
  res.json({ ...updated, items: JSON.parse(updated.items_json) });
});

app.put('/api/orders/:id/status', requireAdmin, (req, res) => {
  const id = Number(req.params.id);
  const { order_status } = req.body || {};
  const allowed = ['pending', 'preparing', 'ready', 'completed', 'cancelled'];
  if (!allowed.includes(order_status)) {
    return res.status(400).json({ error: 'Status pesanan tidak valid.' });
  }
  const order = db.prepare('SELECT * FROM orders WHERE id = ?').get(id);
  if (!order) {
    return res.status(404).json({ error: 'Pesanan tidak ditemukan.' });
  }

  // Refund redeemed points if order is cancelled before completion
  if (order_status === 'cancelled' && order.order_status !== 'cancelled' && order.points_used > 0 && order.customer_id) {
    const customer = db.prepare('SELECT * FROM customers WHERE id = ?').get(order.customer_id);
    if (customer) {
      const refundedBalance = customer.points + order.points_used;
      db.prepare("UPDATE customers SET points = ?, updated_at = datetime('now', 'localtime') WHERE id = ?").run(
        refundedBalance,
        customer.id
      );
      db.prepare(
        `INSERT INTO point_transactions (customer_id, order_id, type, points_delta, balance_after, note)
         VALUES (?, ?, 'admin_edit', ?, ?, ?)`
      ).run(customer.id, order.id, order.points_used, refundedBalance, `Pengembalian poin karena pesanan ${order.order_code} dibatalkan`);
    }
  }

  db.prepare("UPDATE orders SET order_status = ?, updated_at = datetime('now', 'localtime') WHERE id = ?").run(
    order_status,
    id
  );
  const updated = db.prepare('SELECT * FROM orders WHERE id = ?').get(id);
  res.json({ ...updated, items: JSON.parse(updated.items_json) });
});

// Serve built frontend in production
const clientDist = path.join(__dirname, '..', 'client', 'dist');
if (fs.existsSync(clientDist)) {
  app.use(express.static(clientDist));
  app.get('/{*splat}', (req, res, next) => {
    if (req.path.startsWith('/api/') || req.path.startsWith('/uploads/')) return next();
    res.sendFile(path.join(clientDist, 'index.html'));
  });
}

app.use((err, _req, res, _next) => {
  res.status(500).json({ error: err.message || 'Terjadi kesalahan pada server.' });
});

app.listen(PORT, '0.0.0.0', () => {
  const lanIps = getLanIpv4Addresses();
  console.log(`Nara Rasa server running on port ${PORT}`);
  console.log(`  Local Order : http://localhost:${PORT}/?table=1`);
  console.log(`  Local Admin : http://localhost:${PORT}/admin`);
  for (const ip of lanIps) {
    console.log(`  Network (${ip.interface}) Order : http://${ip.address}:${PORT}/?table=1`);
    console.log(`  Network (${ip.interface}) Admin : http://${ip.address}:${PORT}/admin`);
  }
});
