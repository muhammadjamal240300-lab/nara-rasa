const { DatabaseSync } = require('node:sqlite');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

const dataDir = process.env.DATA_DIR || __dirname;
if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true });
}
const dbPath = path.join(dataDir, 'nara-rasa.sqlite');
const db = new DatabaseSync(dbPath);

db.exec(`
  PRAGMA journal_mode = WAL;
  PRAGMA busy_timeout = 5000;
  PRAGMA foreign_keys = ON;

  CREATE TABLE IF NOT EXISTS products (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    category TEXT NOT NULL DEFAULT 'Makanan',
    price INTEGER NOT NULL,
    description TEXT DEFAULT '',
    image_url TEXT DEFAULT '',
    is_available INTEGER DEFAULT 1,
    is_redeemable INTEGER DEFAULT 0,
    redeem_points INTEGER DEFAULT 0,
    created_at TEXT DEFAULT (datetime('now', 'localtime'))
  );

  CREATE TABLE IF NOT EXISTS payment_methods (
    id TEXT PRIMARY KEY,
    type TEXT NOT NULL,
    label TEXT NOT NULL,
    is_active INTEGER DEFAULT 1,
    config_json TEXT NOT NULL,
    updated_at TEXT DEFAULT (datetime('now', 'localtime'))
  );

  CREATE TABLE IF NOT EXISTS point_settings (
    id INTEGER PRIMARY KEY CHECK (id = 1),
    is_active INTEGER DEFAULT 1,
    amount_per_point INTEGER DEFAULT 10000,
    points_per_unit INTEGER DEFAULT 1,
    min_order_amount INTEGER DEFAULT 10000,
    updated_at TEXT DEFAULT (datetime('now', 'localtime'))
  );

  CREATE TABLE IF NOT EXISTS customers (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    phone TEXT UNIQUE NOT NULL,
    name TEXT DEFAULT '',
    points INTEGER DEFAULT 0,
    total_spent INTEGER DEFAULT 0,
    created_at TEXT DEFAULT (datetime('now', 'localtime')),
    updated_at TEXT DEFAULT (datetime('now', 'localtime'))
  );

  CREATE TABLE IF NOT EXISTS point_transactions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    customer_id INTEGER NOT NULL,
    order_id INTEGER,
    type TEXT NOT NULL,
    points_delta INTEGER NOT NULL,
    balance_after INTEGER NOT NULL,
    note TEXT DEFAULT '',
    created_at TEXT DEFAULT (datetime('now', 'localtime')),
    FOREIGN KEY (customer_id) REFERENCES customers(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS orders (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    order_code TEXT UNIQUE NOT NULL,
    table_number TEXT NOT NULL,
    customer_name TEXT DEFAULT '',
    customer_phone TEXT DEFAULT '',
    customer_id INTEGER,
    items_json TEXT NOT NULL,
    subtotal INTEGER NOT NULL,
    points_used INTEGER DEFAULT 0,
    points_earned INTEGER DEFAULT 0,
    points_awarded INTEGER DEFAULT 0,
    payment_method_id TEXT NOT NULL,
    payment_method_label TEXT NOT NULL,
    payment_status TEXT DEFAULT 'unpaid',
    order_status TEXT DEFAULT 'pending',
    notes TEXT DEFAULT '',
    created_at TEXT DEFAULT (datetime('now', 'localtime')),
    updated_at TEXT DEFAULT (datetime('now', 'localtime'))
  );

  CREATE TABLE IF NOT EXISTS admin_settings (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS admin_sessions (
    token TEXT PRIMARY KEY,
    username TEXT NOT NULL,
    expires_at INTEGER NOT NULL,
    created_at TEXT DEFAULT (datetime('now', 'localtime'))
  );
`);

function hashSecret(secret) {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(String(secret), salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

function verifySecret(secret, stored) {
  if (!stored || !stored.includes(':')) return false;
  const [salt, expectedHex] = stored.split(':');
  const derived = crypto.scryptSync(String(secret), salt, 64);
  const expected = Buffer.from(expectedHex, 'hex');
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}

function seedIfEmpty() {
  const productCount = db.prepare('SELECT COUNT(*) AS cnt FROM products').get().cnt;
  if (productCount === 0) {
    const insertProduct = db.prepare(`
      INSERT INTO products (name, category, price, description, image_url, is_available, is_redeemable, redeem_points)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `);

    const seedProducts = [
      [
        'Nasi Goreng Nara Spesial',
        'Makanan',
        35000,
        'Nasi goreng bumbu rempah khas Nara Rasa dengan ayam suwir, telur mata sapi, sate lilit, dan kerupuk.',
        'https://images.unsplash.com/photo-1603133872878-684f208fb84b?auto=format&fit=crop&w=600&q=80',
        1,
        1,
        35
      ],
      [
        'Ayam Bakar Madu Sambal Matah',
        'Makanan',
        38000,
        'Ayam panggang olesan madu murni disajikan dengan nasi hangat, lalapan segar, dan sambal matah.',
        'https://images.unsplash.com/photo-1598515214211-89d3c73ae83b?auto=format&fit=crop&w=600&q=80',
        1,
        1,
        38
      ],
      [
        'Mie Tek-Tek Kuah Rempah',
        'Makanan',
        28000,
        'Mie telur kenyal dimasak dengan kuah kaldu gurih, sawi hijau, bakso, dan bawang goreng renyah.',
        'https://images.unsplash.com/photo-1569718212165-3a8278d5f624?auto=format&fit=crop&w=600&q=80',
        1,
        0,
        0
      ],
      [
        'Es Kopi Susu Gula Aren Nara',
        'Minuman',
        22000,
        'Espresso house blend arabika dengan susu segar creamy dan gula aren organik pilihan.',
        'https://images.unsplash.com/photo-1461023058943-07fcbe16d735?auto=format&fit=crop&w=600&q=80',
        1,
        1,
        20
      ],
      [
        'Matcha Latte Dingin',
        'Minuman',
        26000,
        'Pure Uji Matcha Jepang berpadu dengan susu segar dingin yang lembut dan seimbang.',
        'https://images.unsplash.com/photo-1515823064-d6e0c04616a7?auto=format&fit=crop&w=600&q=80',
        1,
        1,
        24
      ],
      [
        'Lychee Tea Segar',
        'Minuman',
        18000,
        'Teh hitam aromatik dengan sirup leci dan buah leci utuh yang menyegarkan.',
        'https://images.unsplash.com/photo-1556679343-c7306c1976bc?auto=format&fit=crop&w=600&q=80',
        1,
        1,
        15
      ],
      [
        'Tahu Crispy Cabai Garam',
        'Camilan',
        18000,
        'Tahu sutera goreng renyah ditumis dengan bawang putih, cabai rawit, dan daun bawang.',
        'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?auto=format&fit=crop&w=600&q=80',
        1,
        1,
        15
      ],
      [
        'Pisang Goreng Karamel Keju',
        'Camilan',
        20000,
        'Pisang kepok manis goreng tepung renyah dengan saus karamel gula merah dan parutan keju.',
        'https://images.unsplash.com/photo-1565299624946-b28f40a0ae38?auto=format&fit=crop&w=600&q=80',
        1,
        1,
        18
      ]
    ];

    for (const p of seedProducts) {
      insertProduct.run(...p);
    }
  }

  const pmCount = db.prepare('SELECT COUNT(*) AS cnt FROM payment_methods').get().cnt;
  if (pmCount === 0) {
    const insertPM = db.prepare(`
      INSERT INTO payment_methods (id, type, label, is_active, config_json)
      VALUES (?, ?, ?, ?, ?)
    `);

    insertPM.run(
      'qris',
      'qris',
      'QRIS (Semua E-Wallet & M-Banking)',
      1,
      JSON.stringify({
        merchantName: 'Nara Rasa Kitchen',
        nmid: 'ID1020304050607',
        qrImageUrl: '',
        instructions: 'Scan kode QRIS di atas menggunakan GoPay, OVO, DANA, ShopeePay, atau Mobile Banking Anda.'
      })
    );

    insertPM.run(
      'bank_transfer',
      'bank_transfer',
      'Transfer Rekening Bank',
      1,
      JSON.stringify({
        accounts: [
          {
            bankName: 'BCA',
            accountNumber: '1234567890',
            accountHolder: 'PT Nara Rasa Kuliner'
          },
          {
            bankName: 'Mandiri',
            accountNumber: '9876543210123',
            accountHolder: 'PT Nara Rasa Kuliner'
          }
        ],
        instructions: 'Transfer sesuai total tagihan ke salah satu rekening di atas, lalu konfirmasi ke kasir atau tunggu verifikasi admin.'
      })
    );

    insertPM.run(
      'cash',
      'cash',
      'Tunai / Cash di Kasir',
      1,
      JSON.stringify({
        instructions: 'Silakan lakukan pembayaran tunai langsung ke kasir dengan menyebutkan nomor pesanan atau nomor meja Anda.'
      })
    );
  }

  const psCount = db.prepare('SELECT COUNT(*) AS cnt FROM point_settings').get().cnt;
  if (psCount === 0) {
    db.prepare(`
      INSERT INTO point_settings (id, is_active, amount_per_point, points_per_unit, min_order_amount)
      VALUES (1, 1, 10000, 1, 10000)
    `).run();
  }

  const userRow = db.prepare("SELECT value FROM admin_settings WHERE key = 'admin_username'").get();
  if (!userRow) {
    db.prepare("INSERT INTO admin_settings (key, value) VALUES ('admin_username', 'admin')").run();
  }

  const passRow = db.prepare("SELECT value FROM admin_settings WHERE key = 'admin_password_hash'").get();
  if (!passRow) {
    const legacyPin = db.prepare("SELECT value FROM admin_settings WHERE key = 'admin_pin'").get();
    const initialSecret = process.env.ADMIN_PASSWORD || (legacyPin ? legacyPin.value : 'nara1234');
    db.prepare("INSERT INTO admin_settings (key, value) VALUES ('admin_password_hash', ?)").run(
      hashSecret(initialSecret)
    );
  }

  const pubUrlRow = db.prepare("SELECT value FROM admin_settings WHERE key = 'public_base_url'").get();
  if (!pubUrlRow) {
    db.prepare("INSERT INTO admin_settings (key, value) VALUES ('public_base_url', '')").run();
  }

  const custCount = db.prepare('SELECT COUNT(*) AS cnt FROM customers').get().cnt;
  if (custCount === 0) {
    db.prepare(`
      INSERT INTO customers (phone, name, points, total_spent)
      VALUES ('081234567890', 'Budi Santoso', 45, 450000)
    `).run();
    db.prepare(`
      INSERT INTO point_transactions (customer_id, order_id, type, points_delta, balance_after, note)
      VALUES (1, NULL, 'admin_edit', 45, 45, 'Poin awal member demo')
    `).run();
  }
}

seedIfEmpty();

module.exports = { db, hashSecret, verifySecret };
