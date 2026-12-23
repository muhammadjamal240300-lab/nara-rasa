import React, { useEffect, useState } from 'react';
import {
  ClipboardList,
  UtensilsCrossed,
  CreditCard,
  Award,
  QrCode,
  ArrowLeft,
  Plus,
  Pencil,
  Trash2,
  CheckCircle2,
  RefreshCw,
  Upload,
  Lock,
  Save,
  Download,
  UserPlus,
  History,
  X,
  Shield,
  Globe,
  Copy,
  Check
} from 'lucide-react';
import { api, getAdminToken, setAdminToken } from '../api';
import { FALLBACK_FOOD_IMG, ORDER_STATUS_META, formatDateTime, formatRupiah } from '../utils';

export default function AdminDashboard({ onBackToOrder }) {
  const [authenticated, setAuthenticated] = useState(false);
  const [checkingAuth, setCheckingAuth] = useState(true);
  const [username, setUsername] = useState('admin');
  const [password, setPassword] = useState('');
  const [loginError, setLoginError] = useState('');
  const [adminUser, setAdminUser] = useState('admin');

  const [tab, setTab] = useState('orders');
  const [toast, setToast] = useState(null);

  useEffect(() => {
    async function verify() {
      if (!getAdminToken()) {
        setCheckingAuth(false);
        return;
      }
      try {
        const res = await api.adminMe();
        setAdminUser(res.username || 'admin');
        setAuthenticated(true);
      } catch {
        setAdminToken('');
        setAuthenticated(false);
      } finally {
        setCheckingAuth(false);
      }
    }
    verify();

    const onUnauthorized = () => {
      setAuthenticated(false);
      setLoginError('Sesi Admin berakhir. Silakan login kembali.');
    };
    window.addEventListener('nr-admin-unauthorized', onUnauthorized);
    return () => window.removeEventListener('nr-admin-unauthorized', onUnauthorized);
  }, []);

  function showToast(msg, type = 'success') {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 3500);
  }

  async function handleLogin(e) {
    e.preventDefault();
    setLoginError('');
    try {
      const res = await api.adminLogin(username, password);
      setAdminToken(res.token);
      setAdminUser(res.username || username);
      setPassword('');
      setAuthenticated(true);
    } catch (err) {
      setLoginError(err.message);
    }
  }

  async function handleLogout() {
    try {
      await api.adminLogout();
    } catch {
      // ignore
    }
    setAdminToken('');
    setAuthenticated(false);
  }

  if (checkingAuth) {
    return (
      <div className="min-h-screen bg-[#FAF7F2] flex items-center justify-center p-4">
        <p className="text-sm font-semibold text-[#6F5243]">Memverifikasi sesi Admin...</p>
      </div>
    );
  }

  if (!authenticated) {
    return (
      <div className="min-h-screen bg-[#FAF7F2] flex items-center justify-center p-4">
        <div className="bg-white border border-[#E6DCD2] rounded-3xl p-7 w-full max-w-sm shadow-lg space-y-5">
          <div className="text-center space-y-2">
            <div className="w-12 h-12 rounded-2xl bg-[#8C3B1C] text-white flex items-center justify-center mx-auto">
              <Lock className="w-6 h-6" />
            </div>
            <h1 className="text-xl font-extrabold text-[#2A1810]">Login Khusus Admin</h1>
            <p className="text-xs text-[#6F5243]">
              Halaman ini dilindungi sesi terenkripsi. Hanya Admin Nara Rasa yang dapat mengakses.
            </p>
          </div>

          <form onSubmit={handleLogin} className="space-y-3">
            <div>
              <label className="block text-xs font-bold text-[#5E4234] mb-1">Username Admin</label>
              <input
                type="text"
                placeholder="admin"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                required
                className="w-full px-4 py-2.5 rounded-xl border border-[#E6DCD2] text-sm font-semibold outline-none focus:border-[#8C3B1C]"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#5E4234] mb-1">Password / PIN</label>
              <input
                type="password"
                placeholder="Password Admin"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                className="w-full px-4 py-2.5 rounded-xl border border-[#E6DCD2] text-sm font-bold outline-none focus:border-[#8C3B1C]"
                autoFocus
              />
            </div>
            {loginError && <p className="text-xs text-red-600 font-semibold text-center">{loginError}</p>}
            <button
              type="submit"
              className="w-full py-3 rounded-xl bg-[#8C3B1C] hover:bg-[#702D13] text-white font-bold text-sm transition"
            >
              Masuk Dashboard
            </button>
          </form>

          <button
            onClick={onBackToOrder}
            className="w-full py-2 text-xs font-semibold text-[#6F5243] hover:text-[#2A1810] flex items-center justify-center gap-1"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> Kembali ke Halaman Order Publik
          </button>
        </div>
      </div>
    );
  }

  const tabs = [
    { id: 'orders', label: 'Order & Payment', icon: ClipboardList },
    { id: 'menu', label: 'Menu & Harga', icon: UtensilsCrossed },
    { id: 'payments', label: 'Metode Pembayaran', icon: CreditCard },
    { id: 'points', label: 'Poin & Member', icon: Award },
    { id: 'qr', label: 'QR Code Meja', icon: QrCode },
    { id: 'security', label: 'Keamanan & Jaringan', icon: Shield }
  ];

  return (
    <div className="min-h-screen bg-[#FAF7F2]">
      <header className="bg-[#2A1810] text-white sticky top-0 z-30 shadow-md">
        <div className="max-w-6xl mx-auto px-4 py-3.5 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-[#D97745] flex items-center justify-center">
              <UtensilsCrossed className="w-5 h-5" />
            </div>
            <div>
              <h1 className="font-extrabold text-base leading-tight">Admin Nara Rasa</h1>
              <p className="text-[11px] text-[#E5C9B6]">Panel Kasir, Menu, Pembayaran & Loyalitas</p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={onBackToOrder}
              className="px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-semibold flex items-center gap-1.5"
            >
              <ArrowLeft className="w-3.5 h-3.5" /> Halaman Order
            </button>
            <button
              onClick={handleLogout}
              className="px-3 py-1.5 rounded-xl bg-red-500/20 hover:bg-red-500/30 text-red-200 text-xs font-semibold"
            >
              Keluar ({adminUser})
            </button>
          </div>
        </div>

        <div className="max-w-6xl mx-auto px-4 flex gap-1 overflow-x-auto pb-2">
          {tabs.map((t) => {
            const Icon = t.icon;
            const active = tab === t.id;
            return (
              <button
                key={t.id}
                onClick={() => setTab(t.id)}
                className={`px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap flex items-center gap-1.5 transition ${
                  active ? 'bg-[#D97745] text-white' : 'text-[#E5C9B6] hover:bg-white/10'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {t.label}
              </button>
            );
          })}
        </div>
      </header>

      {toast && (
        <div className="fixed top-20 right-4 z-50">
          <div
            className={`px-4 py-3 rounded-xl shadow-lg text-xs font-bold border ${
              toast.type === 'error'
                ? 'bg-red-50 text-red-800 border-red-200'
                : 'bg-emerald-50 text-emerald-800 border-emerald-200'
            }`}
          >
            {toast.msg}
          </div>
        </div>
      )}

      <main className="max-w-6xl mx-auto p-4 sm:p-6">
        {tab === 'orders' && <OrdersTab showToast={showToast} />}
        {tab === 'menu' && <MenuTab showToast={showToast} />}
        {tab === 'payments' && <PaymentsTab showToast={showToast} />}
        {tab === 'points' && <PointsTab showToast={showToast} />}
        {tab === 'qr' && <QrTab />}
        {tab === 'security' && <SecurityNetworkTab showToast={showToast} adminUser={adminUser} setAdminUser={setAdminUser} />}
      </main>
    </div>
  );
}

/* ==================== 1. ORDERS & PAYMENT TAB ==================== */
function OrdersTab({ showToast }) {
  const [orders, setOrders] = useState([]);
  const [filter, setFilter] = useState('all');
  const [loading, setLoading] = useState(true);

  async function loadOrders() {
    try {
      const data = await api.getOrders(filter);
      setOrders(data);
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadOrders();
    const timer = setInterval(loadOrders, 8000);
    return () => clearInterval(timer);
  }, [filter]);

  async function handlePayment(order, status) {
    try {
      await api.updateOrderPayment(order.id, status);
      showToast(
        status === 'paid'
          ? `Pembayaran ${order.order_code} dikonfirmasi Lunas!`
          : `Status pembayaran ${order.order_code} diubah.`
      );
      loadOrders();
    } catch (err) {
      showToast(err.message, 'error');
    }
  }

  async function handleStatus(order, status) {
    try {
      await api.updateOrderStatus(order.id, status);
      showToast(`Status ${order.order_code} diperbarui.`);
      loadOrders();
    } catch (err) {
      showToast(err.message, 'error');
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex gap-1.5 overflow-x-auto">
          {[
            ['all', 'Semua'],
            ['pending', 'Menunggu'],
            ['preparing', 'Dimasak'],
            ['ready', 'Siap'],
            ['completed', 'Selesai'],
            ['cancelled', 'Batal']
          ].map(([val, lbl]) => (
            <button
              key={val}
              onClick={() => setFilter(val)}
              className={`px-3 py-1.5 rounded-full text-xs font-bold ${
                filter === val ? 'bg-[#8C3B1C] text-white' : 'bg-white border border-[#E6DCD2] text-[#5E4234]'
              }`}
            >
              {lbl}
            </button>
          ))}
        </div>

        <button
          onClick={loadOrders}
          className="px-3 py-1.5 rounded-xl bg-white border border-[#E6DCD2] text-xs font-bold flex items-center gap-1.5 hover:bg-stone-50"
        >
          <RefreshCw className="w-3.5 h-3.5" /> Refresh
        </button>
      </div>

      {loading ? (
        <p className="text-sm text-[#6F5243]">Memuat orderan...</p>
      ) : orders.length === 0 ? (
        <div className="bg-white rounded-2xl border border-[#E6DCD2] p-10 text-center text-sm text-[#6F5243]">
          Belum ada pesanan pada filter ini.
        </div>
      ) : (
        <div className="grid gap-4">
          {orders.map((o) => (
            <div key={o.id} className="bg-white rounded-2xl border border-[#E6DCD2] p-4 sm:p-5 shadow-xs space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-extrabold text-base text-[#2A1810]">{o.order_code}</span>
                    <span className="px-2.5 py-0.5 rounded-full bg-[#F3EAE0] text-[#8C3B1C] text-xs font-bold">
                      Meja {o.table_number}
                    </span>
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-xs font-bold border ${
                        ORDER_STATUS_META[o.order_status]?.color || ''
                      }`}
                    >
                      {ORDER_STATUS_META[o.order_status]?.label || o.order_status}
                    </span>
                  </div>
                  <p className="text-xs text-[#6F5243] mt-1">
                    {formatDateTime(o.created_at)}
                    {o.customer_name && ` • ${o.customer_name}`}
                    {o.customer_phone && ` (${o.customer_phone})`}
                  </p>
                </div>

                <div className="text-right">
                  <p className="text-lg font-extrabold text-[#8C3B1C]">{formatRupiah(o.subtotal)}</p>
                  <p className="text-xs text-[#6F5243]">{o.payment_method_label}</p>
                </div>
              </div>

              <div className="bg-[#FAF7F2] rounded-xl p-3 space-y-1.5 text-sm">
                {o.items.map((it, idx) => (
                  <div key={idx} className="flex justify-between">
                    <span>
                      <strong className="text-[#8C3B1C]">{it.qty}x</strong> {it.name}
                      {it.is_redeem && (
                        <span className="ml-2 text-[11px] bg-amber-100 text-amber-800 px-2 py-0.5 rounded-full font-bold">
                          Tukar {it.redeem_points * it.qty} Poin
                        </span>
                      )}
                    </span>
                    <span className="font-semibold">{it.is_redeem ? 'Rp 0' : formatRupiah(it.price * it.qty)}</span>
                  </div>
                ))}
                {o.notes && <p className="text-xs text-[#6F5243] pt-1 border-t border-[#E6DCD2]">Catatan: {o.notes}</p>}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <div className="flex items-center gap-2">
                  {o.payment_status === 'paid' ? (
                    <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-100 text-emerald-800 text-xs font-bold">
                      <CheckCircle2 className="w-4 h-4" /> Pembayaran Lunas
                      {o.points_earned > 0 && o.points_awarded ? ` (+${o.points_earned} Poin diberikan)` : ''}
                    </span>
                  ) : (
                    <button
                      onClick={() => handlePayment(o, 'paid')}
                      className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1.5 shadow-xs"
                    >
                      <CheckCircle2 className="w-4 h-4" /> Konfirmasi Pembayaran (Lunas)
                    </button>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-xs text-[#6F5243] mr-1">Status:</span>
                  {[
                    ['preparing', 'Masak'],
                    ['ready', 'Siap'],
                    ['completed', 'Selesai'],
                    ['cancelled', 'Batal']
                  ].map(([st, lbl]) => (
                    <button
                      key={st}
                      disabled={o.order_status === st}
                      onClick={() => handleStatus(o, st)}
                      className={`px-2.5 py-1.5 rounded-lg text-xs font-bold border transition ${
                        o.order_status === st
                          ? 'bg-[#2A1810] text-white border-[#2A1810]'
                          : 'bg-white hover:bg-stone-50 border-[#E6DCD2] text-[#4A3226]'
                      }`}
                    >
                      {lbl}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

/* ==================== 2. MENU & HARGA TAB ==================== */
function MenuTab({ showToast }) {
  const [products, setProducts] = useState([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [uploading, setUploading] = useState(false);

  const emptyForm = {
    name: '',
    category: 'Makanan',
    price: '',
    description: '',
    image_url: '',
    is_available: true,
    is_redeemable: false,
    redeem_points: ''
  };
  const [form, setForm] = useState(emptyForm);

  async function loadProducts() {
    const data = await api.getProducts(true);
    setProducts(data);
  }

  useEffect(() => {
    loadProducts();
  }, []);

  function openNew() {
    setEditing(null);
    setForm(emptyForm);
    setModalOpen(true);
  }

  function openEdit(p) {
    setEditing(p);
    setForm({
      name: p.name,
      category: p.category,
      price: String(p.price),
      description: p.description || '',
      image_url: p.image_url || '',
      is_available: p.is_available,
      is_redeemable: p.is_redeemable,
      redeem_points: String(p.redeem_points || '')
    });
    setModalOpen(true);
  }

  async function handleFileUpload(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const res = await api.uploadImage(file);
      setForm((f) => ({ ...f, image_url: res.url }));
      showToast('Foto menu berhasil diunggah.');
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setUploading(false);
    }
  }

  async function handleSubmit(e) {
    e.preventDefault();
    try {
      const payload = {
        ...form,
        price: Number(form.price),
        redeem_points: form.is_redeemable ? Number(form.redeem_points) : 0
      };
      if (editing) {
        await api.updateProduct(editing.id, payload);
        showToast('Menu berhasil diperbarui.');
      } else {
        await api.createProduct(payload);
        showToast('Menu baru berhasil ditambahkan.');
      }
      setModalOpen(false);
      loadProducts();
    } catch (err) {
      showToast(err.message, 'error');
    }
  }

  async function handleDelete(p) {
    if (!confirm(`Hapus menu "${p.name}"?`)) return;
    try {
      await api.deleteProduct(p.id);
      showToast('Menu dihapus.');
      loadProducts();
    } catch (err) {
      showToast(err.message, 'error');
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="font-extrabold text-lg">Daftar Menu & Harga</h2>
          <p className="text-xs text-[#6F5243]">Kelola produk makanan, minuman, foto, harga & poin penukaran.</p>
        </div>
        <button
          onClick={openNew}
          className="px-4 py-2.5 rounded-xl bg-[#8C3B1C] hover:bg-[#702D13] text-white text-xs font-bold flex items-center gap-1.5"
        >
          <Plus className="w-4 h-4" /> Tambah Menu
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {products.map((p) => (
          <div key={p.id} className="bg-white rounded-2xl border border-[#E6DCD2] overflow-hidden flex flex-col">
            <div className="relative h-40 bg-[#F3EAE0]">
              <img
                src={p.image_url || FALLBACK_FOOD_IMG}
                onError={(e) => {
                  e.currentTarget.src = FALLBACK_FOOD_IMG;
                }}
                alt={p.name}
                className="w-full h-full object-cover"
              />
              {!p.is_available && (
                <span className="absolute inset-0 bg-black/50 text-white font-bold text-xs flex items-center justify-center">
                  STOK HABIS / NONAKTIF
                </span>
              )}
            </div>
            <div className="p-4 flex-1 flex flex-col justify-between gap-3">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-bold text-[#8C3B1C] uppercase">{p.category}</span>
                  {p.is_redeemable && (
                    <span className="text-[11px] font-bold bg-amber-100 text-amber-800 px-2 py-0.5 rounded-full">
                      Tukar {p.redeem_points} Poin
                    </span>
                  )}
                </div>
                <h3 className="font-bold text-sm mt-1">{p.name}</h3>
                <p className="text-base font-extrabold text-[#2A1810] mt-0.5">{formatRupiah(p.price)}</p>
              </div>
              <div className="flex gap-2 pt-2 border-t border-[#F3EAE0]">
                <button
                  onClick={() => openEdit(p)}
                  className="flex-1 py-2 rounded-xl bg-[#FAF7F2] hover:bg-[#EFE5DA] text-xs font-bold flex items-center justify-center gap-1"
                >
                  <Pencil className="w-3.5 h-3.5" /> Edit
                </button>
                <button
                  onClick={() => handleDelete(p)}
                  className="px-3 py-2 rounded-xl bg-red-50 hover:bg-red-100 text-red-600 text-xs font-bold"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>

      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl w-full max-w-lg max-h-[90vh] overflow-y-auto p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-extrabold text-base">{editing ? 'Edit Menu' : 'Tambah Menu Baru'}</h3>
              <button onClick={() => setModalOpen(false)} className="p-1 rounded-full hover:bg-stone-100">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-3">
              <div>
                <label className="block text-xs font-bold mb-1">Nama Menu</label>
                <input
                  required
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-[#E6DCD2] text-sm"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold mb-1">Kategori</label>
                  <select
                    value={form.category}
                    onChange={(e) => setForm({ ...form, category: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-[#E6DCD2] text-sm bg-white"
                  >
                    <option value="Makanan">Makanan</option>
                    <option value="Minuman">Minuman</option>
                    <option value="Camilan">Camilan</option>
                    <option value="Paket">Paket</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold mb-1">Harga (Rp)</label>
                  <input
                    required
                    type="number"
                    min="0"
                    value={form.price}
                    onChange={(e) => setForm({ ...form, price: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-[#E6DCD2] text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold mb-1">Deskripsi</label>
                <textarea
                  rows="2"
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-[#E6DCD2] text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-bold mb-1">Foto Menu (URL atau Upload)</label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    placeholder="https://... atau upload file"
                    value={form.image_url}
                    onChange={(e) => setForm({ ...form, image_url: e.target.value })}
                    className="flex-1 px-3 py-2 rounded-xl border border-[#E6DCD2] text-sm"
                  />
                  <label className="px-3 py-2 rounded-xl bg-[#FAF7F2] border border-[#E6DCD2] text-xs font-bold cursor-pointer flex items-center gap-1 hover:bg-[#EFE5DA]">
                    <Upload className="w-3.5 h-3.5" />
                    {uploading ? '...' : 'Upload'}
                    <input type="file" accept="image/*" className="hidden" onChange={handleFileUpload} />
                  </label>
                </div>
              </div>

              <div className="flex items-center gap-6 pt-1">
                <label className="flex items-center gap-2 text-xs font-bold cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.is_available}
                    onChange={(e) => setForm({ ...form, is_available: e.target.checked })}
                  />
                  Tersedia untuk Dipesan
                </label>

                <label className="flex items-center gap-2 text-xs font-bold cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.is_redeemable}
                    onChange={(e) => setForm({ ...form, is_redeemable: e.target.checked })}
                  />
                  Bisa Ditukar Poin
                </label>
              </div>

              {form.is_redeemable && (
                <div>
                  <label className="block text-xs font-bold mb-1">Jumlah Poin untuk Penukaran</label>
                  <input
                    required
                    type="number"
                    min="1"
                    value={form.redeem_points}
                    onChange={(e) => setForm({ ...form, redeem_points: e.target.value })}
                    placeholder="Contoh: 25"
                    className="w-full px-3 py-2 rounded-xl border border-[#E6DCD2] text-sm"
                  />
                </div>
              )}

              <button
                type="submit"
                className="w-full py-3 rounded-xl bg-[#8C3B1C] hover:bg-[#702D13] text-white font-bold text-sm"
              >
                Simpan Menu
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

/* ==================== 3. PAYMENT METHODS TAB ==================== */
function PaymentsTab({ showToast }) {
  const [methods, setMethods] = useState([]);
  const [uploadingQris, setUploadingQris] = useState(false);

  async function loadMethods() {
    const data = await api.getPaymentMethods(false);
    setMethods(data);
  }

  useEffect(() => {
    loadMethods();
  }, []);

  function updateLocal(id, updater) {
    setMethods((prev) => prev.map((m) => (m.id === id ? updater(m) : m)));
  }

  async function handleSave(method) {
    try {
      const updated = await api.updatePaymentMethod(method.id, {
        label: method.label,
        is_active: method.is_active,
        config: method.config
      });
      updateLocal(method.id, () => updated);
      showToast(`Metode "${updated.label}" berhasil disimpan & divalidasi!`);
    } catch (err) {
      showToast(err.message, 'error');
    }
  }

  async function handleQrisUpload(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingQris(true);
    try {
      const res = await api.uploadImage(file);
      updateLocal('qris', (m) => ({
        ...m,
        config: { ...m.config, qrImageUrl: res.url }
      }));
      showToast('Gambar QRIS diunggah. Klik Simpan untuk menerapkan.');
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setUploadingQris(false);
    }
  }

  return (
    <div className="space-y-5">
      <div>
        <h2 className="font-extrabold text-lg">Pengaturan Metode Pembayaran</h2>
        <p className="text-xs text-[#6F5243]">
          Edit QRIS, Rekening Bank, dan Cash secara fleksibel. Sistem memvalidasi kelengkapan data sebelum diaktifkan.
        </p>
      </div>

      <div className="grid gap-5">
        {methods.map((pm) => (
          <div key={pm.id} className="bg-white rounded-2xl border border-[#E6DCD2] p-5 space-y-4 shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#F3EAE0] pb-3">
              <div className="flex items-center gap-3">
                <span className="px-2.5 py-1 rounded-lg bg-[#F3EAE0] text-[#8C3B1C] text-xs font-extrabold uppercase">
                  {pm.type}
                </span>
                <input
                  value={pm.label}
                  onChange={(e) => updateLocal(pm.id, (m) => ({ ...m, label: e.target.value }))}
                  className="font-bold text-sm px-2.5 py-1 rounded-lg border border-[#E6DCD2] w-64"
                />
              </div>

              <label className="flex items-center gap-2 text-xs font-bold cursor-pointer">
                <input
                  type="checkbox"
                  checked={pm.is_active}
                  onChange={(e) => updateLocal(pm.id, (m) => ({ ...m, is_active: e.target.checked }))}
                />
                Aktif di Halaman Order
              </label>
            </div>

            {pm.id === 'qris' && (
              <div className="grid sm:grid-cols-2 gap-4">
                <div className="space-y-3">
                  <div>
                    <label className="block text-xs font-bold mb-1">Nama Merchant QRIS *</label>
                    <input
                      value={pm.config.merchantName || ''}
                      onChange={(e) =>
                        updateLocal('qris', (m) => ({ ...m, config: { ...m.config, merchantName: e.target.value } }))
                      }
                      className="w-full px-3 py-2 rounded-xl border border-[#E6DCD2] text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold mb-1">NMID / ID Merchant</label>
                    <input
                      value={pm.config.nmid || ''}
                      onChange={(e) =>
                        updateLocal('qris', (m) => ({ ...m, config: { ...m.config, nmid: e.target.value } }))
                      }
                      className="w-full px-3 py-2 rounded-xl border border-[#E6DCD2] text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold mb-1">Instruksi Pelanggan</label>
                    <textarea
                      rows="2"
                      value={pm.config.instructions || ''}
                      onChange={(e) =>
                        updateLocal('qris', (m) => ({ ...m, config: { ...m.config, instructions: e.target.value } }))
                      }
                      className="w-full px-3 py-2 rounded-xl border border-[#E6DCD2] text-sm"
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <label className="block text-xs font-bold">Gambar Kode QRIS</label>
                  <div className="flex gap-2">
                    <input
                      placeholder="URL gambar QRIS atau upload"
                      value={pm.config.qrImageUrl || ''}
                      onChange={(e) =>
                        updateLocal('qris', (m) => ({ ...m, config: { ...m.config, qrImageUrl: e.target.value } }))
                      }
                      className="flex-1 px-3 py-2 rounded-xl border border-[#E6DCD2] text-sm"
                    />
                    <label className="px-3 py-2 rounded-xl bg-[#FAF7F2] border border-[#E6DCD2] text-xs font-bold cursor-pointer flex items-center gap-1">
                      <Upload className="w-3.5 h-3.5" />
                      {uploadingQris ? '...' : 'Upload'}
                      <input type="file" accept="image/*" className="hidden" onChange={handleQrisUpload} />
                    </label>
                  </div>
                  {pm.config.qrImageUrl && (
                    <img
                      src={pm.config.qrImageUrl}
                      alt="Preview QRIS"
                      className="w-32 h-32 object-contain border rounded-xl p-1"
                    />
                  )}
                </div>
              </div>
            )}

            {pm.id === 'bank_transfer' && (
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold">Daftar Rekening Bank</span>
                  <button
                    type="button"
                    onClick={() =>
                      updateLocal('bank_transfer', (m) => ({
                        ...m,
                        config: {
                          ...m.config,
                          accounts: [...(m.config.accounts || []), { bankName: '', accountNumber: '', accountHolder: '' }]
                        }
                      }))
                    }
                    className="px-3 py-1.5 rounded-lg bg-[#FAF7F2] border border-[#E6DCD2] text-xs font-bold flex items-center gap-1"
                  >
                    <Plus className="w-3.5 h-3.5" /> Tambah Rekening
                  </button>
                </div>

                {(pm.config.accounts || []).map((acc, idx) => (
                  <div key={idx} className="grid sm:grid-cols-4 gap-2 items-center bg-[#FAF7F2] p-3 rounded-xl">
                    <input
                      placeholder="Nama Bank (BCA/BRI/dll)"
                      value={acc.bankName}
                      onChange={(e) => {
                        const next = [...pm.config.accounts];
                        next[idx] = { ...next[idx], bankName: e.target.value };
                        updateLocal('bank_transfer', (m) => ({ ...m, config: { ...m.config, accounts: next } }));
                      }}
                      className="px-3 py-2 rounded-lg border border-[#E6DCD2] bg-white text-xs font-bold"
                    />
                    <input
                      placeholder="No. Rekening (angka)"
                      value={acc.accountNumber}
                      onChange={(e) => {
                        const next = [...pm.config.accounts];
                        next[idx] = { ...next[idx], accountNumber: e.target.value };
                        updateLocal('bank_transfer', (m) => ({ ...m, config: { ...m.config, accounts: next } }));
                      }}
                      className="px-3 py-2 rounded-lg border border-[#E6DCD2] bg-white text-xs"
                    />
                    <input
                      placeholder="Atas Nama"
                      value={acc.accountHolder}
                      onChange={(e) => {
                        const next = [...pm.config.accounts];
                        next[idx] = { ...next[idx], accountHolder: e.target.value };
                        updateLocal('bank_transfer', (m) => ({ ...m, config: { ...m.config, accounts: next } }));
                      }}
                      className="px-3 py-2 rounded-lg border border-[#E6DCD2] bg-white text-xs"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        const next = pm.config.accounts.filter((_, i) => i !== idx);
                        updateLocal('bank_transfer', (m) => ({ ...m, config: { ...m.config, accounts: next } }));
                      }}
                      className="px-3 py-2 rounded-lg bg-red-50 text-red-600 text-xs font-bold justify-self-start"
                    >
                      Hapus
                    </button>
                  </div>
                ))}

                <div>
                  <label className="block text-xs font-bold mb-1">Instruksi Transfer</label>
                  <input
                    value={pm.config.instructions || ''}
                    onChange={(e) =>
                      updateLocal('bank_transfer', (m) => ({
                        ...m,
                        config: { ...m.config, instructions: e.target.value }
                      }))
                    }
                    className="w-full px-3 py-2 rounded-xl border border-[#E6DCD2] text-sm"
                  />
                </div>
              </div>
            )}

            {pm.id === 'cash' && (
              <div>
                <label className="block text-xs font-bold mb-1">Instruksi Pembayaran Cash</label>
                <textarea
                  rows="2"
                  value={pm.config.instructions || ''}
                  onChange={(e) =>
                    updateLocal('cash', (m) => ({ ...m, config: { ...m.config, instructions: e.target.value } }))
                  }
                  className="w-full px-3 py-2 rounded-xl border border-[#E6DCD2] text-sm"
                />
              </div>
            )}

            <div className="flex justify-end">
              <button
                onClick={() => handleSave(pm)}
                className="px-4 py-2 rounded-xl bg-[#8C3B1C] hover:bg-[#702D13] text-white text-xs font-bold flex items-center gap-1.5"
              >
                <Save className="w-3.5 h-3.5" /> Simpan & Validasi
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

/* ==================== 4. POINTS & CUSTOMERS TAB ==================== */
function PointsTab({ showToast }) {
  const [settings, setSettings] = useState(null);
  const [customers, setCustomers] = useState([]);
  const [editingCustomer, setEditingCustomer] = useState(null);
  const [editPointsVal, setEditPointsVal] = useState('');
  const [editNameVal, setEditNameVal] = useState('');
  const [editNote, setEditNote] = useState('');
  const [historyCustomer, setHistoryCustomer] = useState(null);
  const [historyRows, setHistoryRows] = useState([]);

  const [newPhone, setNewPhone] = useState('');
  const [newName, setNewName] = useState('');
  const [newPoints, setNewPoints] = useState('0');

  async function loadAll() {
    const [ps, custs] = await Promise.all([api.getPointSettings(), api.getCustomers()]);
    setSettings(ps);
    setCustomers(custs);
  }

  useEffect(() => {
    loadAll();
  }, []);

  async function saveSettings(e) {
    e.preventDefault();
    try {
      const updated = await api.updatePointSettings(settings);
      setSettings(updated);
      showToast('Aturan poin berhasil disimpan!');
    } catch (err) {
      showToast(err.message, 'error');
    }
  }

  async function handleAddCustomer(e) {
    e.preventDefault();
    try {
      await api.createCustomer({ phone: newPhone, name: newName, points: Number(newPoints) });
      setNewPhone('');
      setNewName('');
      setNewPoints('0');
      showToast('Member baru ditambahkan.');
      loadAll();
    } catch (err) {
      showToast(err.message, 'error');
    }
  }

  async function saveCustomerPoints(e) {
    e.preventDefault();
    try {
      await api.updateCustomerPoints(editingCustomer.id, {
        points: Number(editPointsVal),
        name: editNameVal,
        note: editNote
      });
      setEditingCustomer(null);
      showToast('Poin pelanggan berhasil diperbarui!');
      loadAll();
    } catch (err) {
      showToast(err.message, 'error');
    }
  }

  async function openHistory(cust) {
    setHistoryCustomer(cust);
    const rows = await api.getCustomerTransactions(cust.id);
    setHistoryRows(rows);
  }

  return (
    <div className="space-y-6">
      {/* Point Rules */}
      {settings && (
        <form onSubmit={saveSettings} className="bg-white rounded-2xl border border-[#E6DCD2] p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-extrabold text-base">Aturan Pengumpulan Poin</h2>
              <p className="text-xs text-[#6F5243]">Atur berapa rupiah belanja yang menghasilkan poin.</p>
            </div>
            <label className="flex items-center gap-2 text-xs font-bold cursor-pointer">
              <input
                type="checkbox"
                checked={settings.is_active}
                onChange={(e) => setSettings({ ...settings, is_active: e.target.checked })}
              />
              Sistem Poin Aktif
            </label>
          </div>

          <div className="grid sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-bold mb-1">Setiap Belanja (Rp)</label>
              <input
                type="number"
                value={settings.amount_per_point}
                onChange={(e) => setSettings({ ...settings, amount_per_point: Number(e.target.value) })}
                className="w-full px-3 py-2 rounded-xl border border-[#E6DCD2] text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold mb-1">Mendapat Poin</label>
              <input
                type="number"
                value={settings.points_per_unit}
                onChange={(e) => setSettings({ ...settings, points_per_unit: Number(e.target.value) })}
                className="w-full px-3 py-2 rounded-xl border border-[#E6DCD2] text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold mb-1">Minimal Belanja (Rp)</label>
              <input
                type="number"
                value={settings.min_order_amount}
                onChange={(e) => setSettings({ ...settings, min_order_amount: Number(e.target.value) })}
                className="w-full px-3 py-2 rounded-xl border border-[#E6DCD2] text-sm"
              />
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              className="px-4 py-2 rounded-xl bg-[#8C3B1C] hover:bg-[#702D13] text-white text-xs font-bold flex items-center gap-1.5"
            >
              <Save className="w-3.5 h-3.5" /> Simpan Aturan Poin
            </button>
          </div>
        </form>
      )}

      {/* Add Member */}
      <form onSubmit={handleAddCustomer} className="bg-white rounded-2xl border border-[#E6DCD2] p-5 space-y-3">
        <h3 className="font-extrabold text-sm flex items-center gap-2">
          <UserPlus className="w-4 h-4 text-[#8C3B1C]" /> Tambah Pelanggan / Member Baru
        </h3>
        <div className="grid sm:grid-cols-4 gap-2">
          <input
            required
            placeholder="No. HP (cth: 0812...)"
            value={newPhone}
            onChange={(e) => setNewPhone(e.target.value)}
            className="px-3 py-2 rounded-xl border border-[#E6DCD2] text-sm"
          />
          <input
            placeholder="Nama Pelanggan"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            className="px-3 py-2 rounded-xl border border-[#E6DCD2] text-sm"
          />
          <input
            type="number"
            min="0"
            placeholder="Poin Awal"
            value={newPoints}
            onChange={(e) => setNewPoints(e.target.value)}
            className="px-3 py-2 rounded-xl border border-[#E6DCD2] text-sm"
          />
          <button
            type="submit"
            className="px-4 py-2 rounded-xl bg-[#2A1810] text-white text-xs font-bold hover:bg-[#3B2117]"
          >
            + Tambah Member
          </button>
        </div>
      </form>

      {/* Customer List */}
      <div className="bg-white rounded-2xl border border-[#E6DCD2] overflow-hidden">
        <div className="p-4 border-b border-[#E6DCD2]">
          <h3 className="font-extrabold text-base">Daftar Poin Pelanggan (Dapat Diedit)</h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-[#FAF7F2] text-xs text-[#6F5243]">
              <tr>
                <th className="text-left px-4 py-3">Pelanggan</th>
                <th className="text-left px-4 py-3">No. HP</th>
                <th className="text-right px-4 py-3">Total Belanja</th>
                <th className="text-right px-4 py-3">Saldo Poin</th>
                <th className="text-right px-4 py-3">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F3EAE0]">
              {customers.map((c) => (
                <tr key={c.id}>
                  <td className="px-4 py-3 font-bold">{c.name || '-'}</td>
                  <td className="px-4 py-3 text-xs text-[#6F5243]">{c.phone}</td>
                  <td className="px-4 py-3 text-right">{formatRupiah(c.total_spent)}</td>
                  <td className="px-4 py-3 text-right font-extrabold text-[#8C3B1C]">{c.points} Poin</td>
                  <td className="px-4 py-3 text-right space-x-2">
                    <button
                      onClick={() => {
                        setEditingCustomer(c);
                        setEditPointsVal(String(c.points));
                        setEditNameVal(c.name || '');
                        setEditNote('');
                      }}
                      className="px-2.5 py-1 rounded-lg bg-[#FAF7F2] border border-[#E6DCD2] text-xs font-bold hover:bg-[#EFE5DA]"
                    >
                      Edit Poin
                    </button>
                    <button
                      onClick={() => openHistory(c)}
                      className="px-2.5 py-1 rounded-lg bg-stone-100 text-xs font-bold hover:bg-stone-200 inline-flex items-center gap-1"
                    >
                      <History className="w-3 h-3" /> Riwayat
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Edit Points Modal */}
      {editingCustomer && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <form onSubmit={saveCustomerPoints} className="bg-white rounded-3xl p-6 w-full max-w-md space-y-4">
            <h3 className="font-extrabold text-base">Edit Poin: {editingCustomer.phone}</h3>
            <div>
              <label className="block text-xs font-bold mb-1">Nama Pelanggan</label>
              <input
                value={editNameVal}
                onChange={(e) => setEditNameVal(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-[#E6DCD2] text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold mb-1">Jumlah Poin Baru</label>
              <input
                required
                type="number"
                min="0"
                value={editPointsVal}
                onChange={(e) => setEditPointsVal(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-[#E6DCD2] text-sm font-bold"
              />
            </div>
            <div>
              <label className="block text-xs font-bold mb-1">Catatan Perubahan</label>
              <input
                placeholder="Contoh: Bonus ulang tahun / koreksi manual"
                value={editNote}
                onChange={(e) => setEditNote(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-[#E6DCD2] text-sm"
              />
            </div>
            <div className="flex gap-2 justify-end">
              <button
                type="button"
                onClick={() => setEditingCustomer(null)}
                className="px-4 py-2 rounded-xl border border-[#E6DCD2] text-xs font-bold"
              >
                Batal
              </button>
              <button type="submit" className="px-4 py-2 rounded-xl bg-[#8C3B1C] text-white text-xs font-bold">
                Simpan Poin
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Point History Modal */}
      {historyCustomer && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl p-6 w-full max-w-md max-h-[80vh] flex flex-col space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="font-extrabold text-base">Riwayat Poin ({historyCustomer.phone})</h3>
              <button onClick={() => setHistoryCustomer(null)}>
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto space-y-2">
              {historyRows.length === 0 ? (
                <p className="text-xs text-[#6F5243]">Belum ada riwayat transaksi poin.</p>
              ) : (
                historyRows.map((h) => (
                  <div key={h.id} className="p-3 rounded-xl bg-[#FAF7F2] text-xs flex justify-between items-center">
                    <div>
                      <p className="font-bold">{h.note || h.type}</p>
                      <p className="text-[#6F5243]">{formatDateTime(h.created_at)}</p>
                    </div>
                    <div className="text-right">
                      <span className={`font-extrabold ${h.points_delta >= 0 ? 'text-emerald-700' : 'text-red-600'}`}>
                        {h.points_delta >= 0 ? `+${h.points_delta}` : h.points_delta}
                      </span>
                      <p className="text-[11px] text-[#6F5243]">Saldo: {h.balance_after}</p>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

/* ==================== 5. QR GENERATOR TAB ==================== */
function QrTab() {
  const [tableNo, setTableNo] = useState('1');
  const [baseUrl, setBaseUrl] = useState(() => window.location.origin);
  const [netInfo, setNetInfo] = useState(null);
  const [qrData, setQrData] = useState(null);

  async function generate(t = tableNo, urlOverride = baseUrl) {
    const res = await api.getQrCode(t, urlOverride);
    setQrData(res);
  }

  useEffect(() => {
    async function init() {
      try {
        const info = await api.getNetworkInfo();
        setNetInfo(info);
        const preferred =
          info.publicBaseUrl ||
          (window.location.hostname !== 'localhost' && window.location.hostname !== '127.0.0.1'
            ? window.location.origin
            : info.lanUrls?.[0] || window.location.origin);
        setBaseUrl(preferred);
        await generate('1', preferred);
      } catch {
        await generate('1', window.location.origin);
      }
    }
    init();
  }, []);

  return (
    <div className="bg-white rounded-2xl border border-[#E6DCD2] p-6 max-w-2xl space-y-5">
      <div>
        <h2 className="font-extrabold text-lg">Generator QR Code Meja</h2>
        <p className="text-xs text-[#6F5243]">
          Gunakan IP Jaringan Lokal (Wi-Fi) atau URL Publik agar HP pelanggan bisa langsung scan dan memesan.
        </p>
      </div>

      {netInfo && (
        <div className="bg-[#FAF7F2] rounded-xl p-3 border border-[#E6DCD2] space-y-2">
          <p className="text-xs font-bold text-[#8C3B1C]">Pilih Alamat Jaringan / Publik:</p>
          <div className="flex flex-wrap gap-2">
            {netInfo.publicBaseUrl && (
              <button
                type="button"
                onClick={() => {
                  setBaseUrl(netInfo.publicBaseUrl);
                  generate(tableNo, netInfo.publicBaseUrl);
                }}
                className="px-3 py-1.5 rounded-lg bg-emerald-100 text-emerald-900 text-xs font-bold"
              >
                Publik: {netInfo.publicBaseUrl}
              </button>
            )}
            {(netInfo.lanUrls || []).map((u) => (
              <button
                type="button"
                key={u}
                onClick={() => {
                  setBaseUrl(u);
                  generate(tableNo, u);
                }}
                className="px-3 py-1.5 rounded-lg bg-white border border-[#E6DCD2] text-xs font-bold hover:bg-[#EFE5DA]"
              >
                Wi-Fi/LAN: {u}
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="grid sm:grid-cols-2 gap-3">
        <div>
          <label className="block text-xs font-bold mb-1">Nomor Meja</label>
          <input
            value={tableNo}
            onChange={(e) => setTableNo(e.target.value)}
            className="w-full px-3 py-2 rounded-xl border border-[#E6DCD2] text-sm font-bold"
          />
        </div>
        <div>
          <label className="block text-xs font-bold mb-1">Domain / URL Aplikasi</label>
          <input
            value={baseUrl}
            onChange={(e) => setBaseUrl(e.target.value)}
            className="w-full px-3 py-2 rounded-xl border border-[#E6DCD2] text-sm"
          />
        </div>
      </div>

      <button
        onClick={() => generate(tableNo, baseUrl)}
        className="px-4 py-2.5 rounded-xl bg-[#8C3B1C] text-white text-xs font-bold"
      >
        Buat QR Code Meja {tableNo}
      </button>

      {qrData && (
        <div className="bg-[#FAF7F2] rounded-2xl p-6 text-center space-y-3 border border-[#E6DCD2]">
          <p className="text-xs font-extrabold uppercase tracking-widest text-[#8C3B1C]">Nara Rasa</p>
          <h3 className="text-2xl font-extrabold">MEJA {qrData.table}</h3>
          <img src={qrData.dataUrl} alt={`QR Meja ${qrData.table}`} className="w-56 h-56 mx-auto rounded-xl bg-white p-2 border" />
          <p className="text-xs text-[#6F5243] break-all">{qrData.targetUrl}</p>
          <a
            href={qrData.dataUrl}
            download={`QR-NaraRasa-Meja-${qrData.table}.png`}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#2A1810] text-white text-xs font-bold"
          >
            <Download className="w-3.5 h-3.5" /> Download PNG
          </a>
        </div>
      )}
    </div>
  );
}

/* ==================== 6. SECURITY & NETWORK TAB ==================== */
function SecurityNetworkTab({ showToast, adminUser, setAdminUser }) {
  const [netInfo, setNetInfo] = useState(null);
  const [publicBaseUrl, setPublicBaseUrl] = useState('');
  const [copied, setCopied] = useState('');

  const [currentPassword, setCurrentPassword] = useState('');
  const [newUsername, setNewUsername] = useState(adminUser);
  const [newPassword, setNewPassword] = useState('');

  useEffect(() => {
    api.getNetworkInfo().then((info) => {
      setNetInfo(info);
      setPublicBaseUrl(info.publicBaseUrl || '');
    });
  }, []);

  function copyText(txt) {
    navigator.clipboard?.writeText(txt);
    setCopied(txt);
    setTimeout(() => setCopied(''), 2000);
  }

  async function savePublicUrl(e) {
    e.preventDefault();
    try {
      const res = await api.updateNetworkInfo(publicBaseUrl);
      setPublicBaseUrl(res.publicBaseUrl);
      showToast('URL Publik berhasil disimpan untuk QR Code!');
    } catch (err) {
      showToast(err.message, 'error');
    }
  }

  async function saveCredentials(e) {
    e.preventDefault();
    try {
      const res = await api.updateAdminCredentials({
        currentPassword,
        newUsername,
        newPassword
      });
      setAdminUser(res.username);
      setCurrentPassword('');
      setNewPassword('');
      showToast('Username & Password Admin berhasil diperbarui!');
    } catch (err) {
      showToast(err.message, 'error');
    }
  }

  return (
    <div className="grid md:grid-cols-2 gap-6">
      <div className="bg-white rounded-2xl border border-[#E6DCD2] p-5 space-y-4">
        <div className="flex items-center gap-2">
          <Globe className="w-5 h-5 text-[#8C3B1C]" />
          <div>
            <h2 className="font-extrabold text-base">Akses Jaringan & Publik</h2>
            <p className="text-xs text-[#6F5243]">Bagikan link order ke pelanggan dalam satu Wi-Fi atau via domain publik.</p>
          </div>
        </div>

        {netInfo && (
          <div className="space-y-2">
            <p className="text-xs font-bold text-[#5E4234]">Alamat Jaringan Lokal (LAN / Wi-Fi):</p>
            {(netInfo.lanUrls || []).length === 0 ? (
              <p className="text-xs text-[#6F5243]">Tidak ada interface jaringan aktif terdeteksi.</p>
            ) : (
              netInfo.lanUrls.map((url) => (
                <div key={url} className="flex items-center justify-between bg-[#FAF7F2] p-3 rounded-xl border border-[#E6DCD2]">
                  <div className="text-xs">
                    <p className="font-extrabold text-[#2A1810]">{url}/?table=1</p>
                    <p className="text-[#6F5243]">Admin: {url}/admin</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => copyText(`${url}/?table=1`)}
                    className="p-2 rounded-lg bg-white border border-[#E6DCD2] text-[#8C3B1C]"
                  >
                    {copied === `${url}/?table=1` ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                  </button>
                </div>
              ))
            )}
          </div>
        )}

        <form onSubmit={savePublicUrl} className="space-y-2 pt-2 border-t border-[#F3EAE0]">
          <label className="block text-xs font-bold text-[#5E4234]">URL Publik / Tunnel / Domain (Opsional)</label>
          <input
            type="url"
            placeholder="Contoh: https://nararasa.trycloudflare.com"
            value={publicBaseUrl}
            onChange={(e) => setPublicBaseUrl(e.target.value)}
            className="w-full px-3 py-2 rounded-xl border border-[#E6DCD2] text-sm"
          />
          <p className="text-[11px] text-[#6F5243]">
            Jika diisi, QR Code Meja otomatis mengarah ke URL publik ini agar bisa diakses dari internet mana pun.
          </p>
          <button
            type="submit"
            className="px-4 py-2 rounded-xl bg-[#8C3B1C] text-white text-xs font-bold flex items-center gap-1.5"
          >
            <Save className="w-3.5 h-3.5" /> Simpan URL Publik
          </button>
        </form>
      </div>

      <form onSubmit={saveCredentials} className="bg-white rounded-2xl border border-[#E6DCD2] p-5 space-y-4">
        <div className="flex items-center gap-2">
          <Shield className="w-5 h-5 text-[#8C3B1C]" />
          <div>
            <h2 className="font-extrabold text-base">Keamanan Akun Admin</h2>
            <p className="text-xs text-[#6F5243]">Ubah username dan password admin agar akses tetap aman.</p>
          </div>
        </div>

        <div>
          <label className="block text-xs font-bold mb-1">Username Admin Baru</label>
          <input
            required
            value={newUsername}
            onChange={(e) => setNewUsername(e.target.value)}
            className="w-full px-3 py-2 rounded-xl border border-[#E6DCD2] text-sm font-semibold"
          />
        </div>

        <div>
          <label className="block text-xs font-bold mb-1">Password Baru (kosongkan jika tidak diubah)</label>
          <input
            type="password"
            placeholder="Minimal 4 karakter"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            className="w-full px-3 py-2 rounded-xl border border-[#E6DCD2] text-sm"
          />
        </div>

        <div>
          <label className="block text-xs font-bold mb-1">Password Saat Ini (Wajib diisi)</label>
          <input
            required
            type="password"
            value={currentPassword}
            onChange={(e) => setCurrentPassword(e.target.value)}
            className="w-full px-3 py-2 rounded-xl border border-[#E6DCD2] text-sm"
          />
        </div>

        <button
          type="submit"
          className="px-4 py-2.5 rounded-xl bg-[#2A1810] hover:bg-[#3B2117] text-white text-xs font-bold flex items-center gap-1.5"
        >
          <Save className="w-3.5 h-3.5" /> Perbarui Kredensial Admin
        </button>
      </form>
    </div>
  );
}
