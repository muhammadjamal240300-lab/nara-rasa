import React, { useEffect, useMemo, useState } from 'react';
import {
  ShoppingBag,
  Sparkles,
  Search,
  Plus,
  Minus,
  Trash2,
  CheckCircle2,
  Clock,
  QrCode,
  Landmark,
  Banknote,
  Copy,
  Check,
  Gift,
  Phone,
  UtensilsCrossed,
  X,
  ArrowRight
} from 'lucide-react';
import { api } from '../api';
import { FALLBACK_FOOD_IMG, ORDER_STATUS_META, formatDateTime, formatRupiah } from '../utils';

export default function CustomerOrderPage() {
  const urlParams = new URLSearchParams(window.location.search);
  const initialTable = urlParams.get('table') || '1';

  const [tableNumber, setTableNumber] = useState(initialTable);
  const [editingTable, setEditingTable] = useState(false);

  const [products, setProducts] = useState([]);
  const [paymentMethods, setPaymentMethods] = useState([]);
  const [pointSettings, setPointSettings] = useState(null);
  const [loading, setLoading] = useState(true);

  const [category, setCategory] = useState('Semua');
  const [search, setSearch] = useState('');

  // Member / Points state
  const [phoneInput, setPhoneInput] = useState(() => localStorage.getItem('nr_phone') || '');
  const [customerName, setCustomerName] = useState(() => localStorage.getItem('nr_name') || '');
  const [member, setMember] = useState(null);
  const [memberLoading, setMemberLoading] = useState(false);
  const [memberError, setMemberError] = useState('');

  // Cart items: { key, product_id, name, price, qty, is_redeem, redeem_points, image_url }
  const [cart, setCart] = useState([]);
  const [cartOpen, setCartOpen] = useState(false);
  const [selectedPaymentId, setSelectedPaymentId] = useState('');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [orderError, setOrderError] = useState('');

  // Active order tracking
  const [activeOrder, setActiveOrder] = useState(null);
  const [copiedAcc, setCopiedAcc] = useState('');

  useEffect(() => {
    async function loadInitial() {
      try {
        const [prods, pms, ps] = await Promise.all([
          api.getProducts(false),
          api.getPaymentMethods(true),
          api.getPointSettings()
        ]);
        setProducts(prods);
        setPaymentMethods(pms);
        if (pms.length > 0) setSelectedPaymentId(pms[0].id);
        setPointSettings(ps);

        const savedPhone = localStorage.getItem('nr_phone');
        if (savedPhone) {
          lookupMember(savedPhone, true);
        }
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    }
    loadInitial();
  }, []);

  // Poll active order status every 5 seconds
  useEffect(() => {
    if (!activeOrder) return;
    if (['completed', 'cancelled'].includes(activeOrder.order_status) && activeOrder.payment_status === 'paid') {
      return;
    }
    const timer = setInterval(async () => {
      try {
        const updated = await api.getOrderByCode(activeOrder.order_code);
        setActiveOrder(updated);
        if (updated.customer_phone) {
          lookupMember(updated.customer_phone, true);
        }
      } catch {
        // ignore polling errors
      }
    }, 5000);
    return () => clearInterval(timer);
  }, [activeOrder]);

  async function lookupMember(phoneVal, silent = false) {
    const clean = String(phoneVal || '').trim();
    if (!clean) {
      setMember(null);
      return;
    }
    if (!silent) setMemberLoading(true);
    setMemberError('');
    try {
      const res = await api.lookupCustomer(clean);
      setMember(res);
      localStorage.setItem('nr_phone', res.phone);
      if (res.name && !customerName) {
        setCustomerName(res.name);
        localStorage.setItem('nr_name', res.name);
      }
    } catch (err) {
      if (!silent) setMemberError(err.message);
    } finally {
      if (!silent) setMemberLoading(false);
    }
  }

  const pointsInCart = useMemo(
    () => cart.reduce((sum, item) => sum + (item.is_redeem ? item.redeem_points * item.qty : 0), 0),
    [cart]
  );

  const availablePoints = (member?.points || 0) - pointsInCart;

  const subtotal = useMemo(
    () => cart.reduce((sum, item) => sum + (item.is_redeem ? 0 : item.price * item.qty), 0),
    [cart]
  );

  const totalItems = useMemo(() => cart.reduce((sum, item) => sum + item.qty, 0), [cart]);

  const estimatedEarnedPoints = useMemo(() => {
    if (!pointSettings || !pointSettings.is_active) return 0;
    if (subtotal < pointSettings.min_order_amount || pointSettings.amount_per_point <= 0) return 0;
    return Math.floor(subtotal / pointSettings.amount_per_point) * pointSettings.points_per_unit;
  }, [subtotal, pointSettings]);

  const categories = useMemo(() => {
    const set = new Set(products.map((p) => p.category));
    return ['Semua', ...Array.from(set), 'Tukar Poin'];
  }, [products]);

  const filteredProducts = useMemo(() => {
    return products.filter((p) => {
      const matchSearch =
        !search.trim() ||
        p.name.toLowerCase().includes(search.toLowerCase()) ||
        (p.description || '').toLowerCase().includes(search.toLowerCase());
      if (!matchSearch) return false;
      if (category === 'Semua') return true;
      if (category === 'Tukar Poin') return p.is_redeemable && p.redeem_points > 0;
      return p.category === category;
    });
  }, [products, category, search]);

  function addToCart(product, isRedeem = false) {
    if (isRedeem) {
      if (!member) {
        setMemberError('Masukkan & cek Nomor HP terlebih dahulu untuk menukar poin.');
        window.scrollTo({ top: 0, behavior: 'smooth' });
        return;
      }
      if (availablePoints < product.redeem_points) {
        setMemberError(`Poin tidak cukup. Tersisa ${availablePoints} poin.`);
        return;
      }
    }

    const key = `${product.id}-${isRedeem ? 'redeem' : 'paid'}`;
    setCart((prev) => {
      const existing = prev.find((i) => i.key === key);
      if (existing) {
        return prev.map((i) => (i.key === key ? { ...i, qty: i.qty + 1 } : i));
      }
      return [
        ...prev,
        {
          key,
          product_id: product.id,
          name: product.name,
          price: isRedeem ? 0 : product.price,
          qty: 1,
          is_redeem: isRedeem,
          redeem_points: isRedeem ? product.redeem_points : 0,
          image_url: product.image_url
        }
      ];
    });
  }

  function updateQty(key, delta) {
    setCart((prev) =>
      prev
        .map((item) => {
          if (item.key !== key) return item;
          if (delta > 0 && item.is_redeem && availablePoints < item.redeem_points) {
            return item;
          }
          return { ...item, qty: item.qty + delta };
        })
        .filter((item) => item.qty > 0)
    );
  }

  function handleCopy(text) {
    navigator.clipboard?.writeText(text);
    setCopiedAcc(text);
    setTimeout(() => setCopiedAcc(''), 2000);
  }

  async function handleCheckout(e) {
    e.preventDefault();
    setOrderError('');
    if (cart.length === 0) return;

    setSubmitting(true);
    try {
      const payload = {
        table_number: tableNumber,
        customer_name: customerName.trim(),
        customer_phone: phoneInput.trim(),
        payment_method_id: selectedPaymentId,
        notes: notes.trim(),
        items: cart.map((i) => ({
          product_id: i.product_id,
          name: i.name,
          qty: i.qty,
          is_redeem: i.is_redeem
        }))
      };
      if (customerName.trim()) localStorage.setItem('nr_name', customerName.trim());
      if (phoneInput.trim()) localStorage.setItem('nr_phone', phoneInput.trim());

      const created = await api.createOrder(payload);
      setActiveOrder(created);
      setCart([]);
      setNotes('');
      setCartOpen(false);
      if (created.customer_phone) {
        lookupMember(created.customer_phone, true);
      }
    } catch (err) {
      setOrderError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  const selectedPM = paymentMethods.find((m) => m.id === selectedPaymentId);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#FAF7F2]">
        <div className="text-center space-y-3">
          <div className="w-12 h-12 rounded-2xl bg-[#8C3B1C] text-white flex items-center justify-center mx-auto animate-pulse">
            <UtensilsCrossed className="w-6 h-6" />
          </div>
          <p className="text-sm font-medium text-[#6F5243]">Memuat menu Nara Rasa...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#FAF7F2] pb-28">
      {/* Top Navbar */}
      <header className="sticky top-0 z-30 bg-[#2A1810] text-white shadow-md">
        <div className="max-w-5xl mx-auto px-4 py-3.5 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#D97745] to-[#8C3B1C] flex items-center justify-center shadow-inner">
              <UtensilsCrossed className="w-5 h-5 text-white" />
            </div>
            <div>
              <h1 className="text-lg font-extrabold tracking-tight leading-tight">Nara Rasa</h1>
              <p className="text-xs text-[#E5C9B6]">QR Table Order & Loyalty</p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {editingTable ? (
              <div className="flex items-center gap-1 bg-white/10 rounded-lg px-2 py-1">
                <span className="text-xs text-[#E5C9B6]">Meja</span>
                <input
                  type="text"
                  value={tableNumber}
                  onChange={(e) => setTableNumber(e.target.value)}
                  className="w-12 bg-white text-[#2A1810] text-xs font-bold px-1.5 py-0.5 rounded outline-none"
                />
                <button
                  onClick={() => setEditingTable(false)}
                  className="text-xs bg-[#D97745] px-2 py-0.5 rounded font-semibold"
                >
                  OK
                </button>
              </div>
            ) : (
              <button
                onClick={() => setEditingTable(true)}
                className="flex items-center gap-1.5 bg-white/10 hover:bg-white/20 transition px-3 py-1.5 rounded-full text-xs font-semibold"
                title="Klik untuk ubah nomor meja"
              >
                <QrCode className="w-3.5 h-3.5 text-[#F4A261]" />
                <span>Meja {tableNumber}</span>
              </button>
            )}
          </div>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-4 pt-5 space-y-5">
        {/* Active Order Tracking Banner */}
        {activeOrder && (
          <section className="bg-white border-2 border-[#D97745]/40 rounded-2xl p-5 shadow-sm space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-xs font-bold uppercase tracking-wider text-[#8C3B1C]">
                    Pesanan Aktif • Meja {activeOrder.table_number}
                  </span>
                  <span
                    className={`text-xs font-semibold px-2.5 py-0.5 rounded-full border ${
                      ORDER_STATUS_META[activeOrder.order_status]?.color || 'bg-stone-100'
                    }`}
                  >
                    {ORDER_STATUS_META[activeOrder.order_status]?.label || activeOrder.order_status}
                  </span>
                </div>
                <h2 className="text-xl font-extrabold text-[#2A1810] mt-1">{activeOrder.order_code}</h2>
                <p className="text-xs text-[#6F5243]">{formatDateTime(activeOrder.created_at)}</p>
              </div>
              <div className="text-right">
                <span
                  className={`inline-flex items-center gap-1 text-xs font-bold px-3 py-1 rounded-full ${
                    activeOrder.payment_status === 'paid'
                      ? 'bg-emerald-100 text-emerald-800'
                      : 'bg-amber-100 text-amber-800'
                  }`}
                >
                  {activeOrder.payment_status === 'paid' ? (
                    <>
                      <CheckCircle2 className="w-3.5 h-3.5" /> Lunas
                    </>
                  ) : (
                    <>
                      <Clock className="w-3.5 h-3.5" /> Menunggu Pembayaran
                    </>
                  )}
                </span>
                <p className="text-lg font-extrabold text-[#2A1810] mt-1">{formatRupiah(activeOrder.subtotal)}</p>
              </div>
            </div>

            {/* Payment Instructions if unpaid */}
            {activeOrder.payment_status === 'unpaid' && activeOrder.payment_config && (
              <div className="bg-[#FAF7F2] rounded-xl p-4 border border-[#E6DCD2] space-y-3">
                <p className="text-xs font-bold text-[#8C3B1C] uppercase tracking-wider">
                  Instruksi Pembayaran ({activeOrder.payment_method_label})
                </p>

                {activeOrder.payment_method_id === 'qris' && (
                  <div className="flex flex-col sm:flex-row items-center gap-4">
                    {activeOrder.payment_config.qrImageUrl ? (
                      <img
                        src={activeOrder.payment_config.qrImageUrl}
                        alt="QRIS Nara Rasa"
                        className="w-40 h-40 object-contain rounded-xl border bg-white p-2"
                      />
                    ) : (
                      <div className="w-40 h-40 rounded-xl border bg-white flex flex-col items-center justify-center text-center p-3">
                        <QrCode className="w-12 h-12 text-[#2A1810] mb-1" />
                        <span className="text-xs font-bold">{activeOrder.payment_config.merchantName}</span>
                        <span className="text-[11px] text-[#6F5243]">NMID: {activeOrder.payment_config.nmid}</span>
                      </div>
                    )}
                    <div className="text-sm text-[#4A3226] space-y-1">
                      <p className="font-bold">{activeOrder.payment_config.merchantName}</p>
                      {activeOrder.payment_config.nmid && (
                        <p className="text-xs text-[#6F5243]">NMID: {activeOrder.payment_config.nmid}</p>
                      )}
                      <p className="text-xs leading-relaxed">{activeOrder.payment_config.instructions}</p>
                    </div>
                  </div>
                )}

                {activeOrder.payment_method_id === 'bank_transfer' && (
                  <div className="space-y-2">
                    <div className="grid sm:grid-cols-2 gap-2">
                      {(activeOrder.payment_config.accounts || []).map((acc, idx) => (
                        <div key={idx} className="bg-white rounded-lg p-3 border border-[#E6DCD2] flex items-center justify-between">
                          <div>
                            <p className="text-xs font-bold text-[#8C3B1C]">{acc.bankName}</p>
                            <p className="text-sm font-extrabold tracking-wide">{acc.accountNumber}</p>
                            <p className="text-xs text-[#6F5243]">a.n. {acc.accountHolder}</p>
                          </div>
                          <button
                            onClick={() => handleCopy(acc.accountNumber)}
                            className="p-2 rounded-lg bg-[#FAF7F2] hover:bg-[#EFE5DA] text-[#8C3B1C]"
                            title="Salin nomor rekening"
                          >
                            {copiedAcc === acc.accountNumber ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                          </button>
                        </div>
                      ))}
                    </div>
                    <p className="text-xs text-[#6F5243]">{activeOrder.payment_config.instructions}</p>
                  </div>
                )}

                {activeOrder.payment_method_id === 'cash' && (
                  <p className="text-sm text-[#4A3226]">{activeOrder.payment_config.instructions}</p>
                )}
              </div>
            )}

            <div className="flex items-center justify-between pt-1">
              <p className="text-xs text-[#6F5243]">
                {activeOrder.points_earned > 0 && (
                  <span>
                    {activeOrder.points_awarded
                      ? `✅ +${activeOrder.points_earned} poin sudah ditambahkan ke akun Anda!`
                      : `🎁 Anda akan mendapat +${activeOrder.points_earned} poin setelah pembayaran dikonfirmasi.`}
                  </span>
                )}
              </p>
              <button
                onClick={() => setActiveOrder(null)}
                className="text-xs font-semibold text-[#8C3B1C] hover:underline"
              >
                Tutup Ringkasan
              </button>
            </div>
          </section>
        )}

        {/* Member & Points Loyalty Card */}
        <section className="bg-gradient-to-r from-[#3B2117] to-[#6B2D16] text-white rounded-2xl p-4 sm:p-5 shadow-sm">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-[#F4A261]">
                <Sparkles className="w-4 h-4" />
                <span className="text-xs font-bold uppercase tracking-wider">Poin Loyalitas Nara Rasa</span>
              </div>
              {member ? (
                <div>
                  <div className="flex items-baseline gap-2">
                    <span className="text-2xl sm:text-3xl font-extrabold">{availablePoints} Poin</span>
                    {pointsInCart > 0 && (
                      <span className="text-xs text-[#F4A261]">({pointsInCart} poin di keranjang)</span>
                    )}
                  </div>
                  <p className="text-xs text-[#E5C9B6]">
                    Member: {member.name || member.phone} • Kumpulkan poin & tukarkan dengan menu gratis!
                  </p>
                </div>
              ) : (
                <p className="text-sm text-[#F3EAE0]">
                  Masukkan Nomor HP Anda untuk mengumpulkan poin & menukar menu gratis.
                  {pointSettings?.is_active && (
                    <span className="block text-xs text-[#F4A261] mt-0.5">
                      Promo: Belanja {formatRupiah(pointSettings.amount_per_point)} = +{pointSettings.points_per_unit} Poin
                    </span>
                  )}
                </p>
              )}
            </div>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
              <div className="relative">
                <Phone className="w-4 h-4 text-[#8C6D5D] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="tel"
                  placeholder="No. HP (cth: 081234567890)"
                  value={phoneInput}
                  onChange={(e) => setPhoneInput(e.target.value)}
                  className="w-full sm:w-56 pl-9 pr-3 py-2 rounded-xl bg-white text-[#2A1810] text-sm font-medium outline-none"
                />
              </div>
              <button
                type="button"
                onClick={() => lookupMember(phoneInput)}
                disabled={memberLoading}
                className="px-4 py-2 rounded-xl bg-[#D97745] hover:bg-[#C66534] transition text-sm font-bold text-white whitespace-nowrap"
              >
                {memberLoading ? 'Mengecek...' : 'Cek Poin'}
              </button>
            </div>
          </div>
          {memberError && <p className="text-xs text-amber-200 mt-2">{memberError}</p>}
        </section>

        {/* Search & Category Tabs */}
        <section className="space-y-3">
          <div className="relative">
            <Search className="w-4 h-4 text-[#8C6D5D] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Cari makanan, minuman, atau camilan favorit..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-white border border-[#E6DCD2] text-sm outline-none focus:border-[#D97745]"
            />
          </div>

          <div className="flex items-center gap-2 overflow-x-auto pb-1">
            {categories.map((cat) => (
              <button
                key={cat}
                onClick={() => setCategory(cat)}
                className={`px-4 py-2 rounded-full text-xs font-bold whitespace-nowrap transition flex items-center gap-1.5 ${
                  category === cat
                    ? 'bg-[#8C3B1C] text-white shadow-sm'
                    : 'bg-white text-[#5E4234] border border-[#E6DCD2] hover:bg-[#F3EAE0]'
                }`}
              >
                {cat === 'Tukar Poin' && <Gift className="w-3.5 h-3.5" />}
                {cat}
              </button>
            ))}
          </div>
        </section>

        {/* Product Grid */}
        <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredProducts.map((product) => {
            const canRedeem = product.is_redeemable && product.redeem_points > 0;
            const enoughPoints = member && availablePoints >= product.redeem_points;

            return (
              <article
                key={product.id}
                className="bg-white rounded-2xl border border-[#E6DCD2] overflow-hidden shadow-sm hover:shadow-md transition flex flex-col"
              >
                <div className="relative aspect-[4/3] bg-[#F3EAE0] overflow-hidden">
                  <img
                    src={product.image_url || FALLBACK_FOOD_IMG}
                    onError={(e) => {
                      e.currentTarget.src = FALLBACK_FOOD_IMG;
                    }}
                    alt={product.name}
                    className="w-full h-full object-cover"
                  />
                  <span className="absolute top-3 left-3 bg-white/95 backdrop-blur px-2.5 py-1 rounded-full text-[11px] font-bold text-[#6B2D16]">
                    {product.category}
                  </span>
                  {canRedeem && (
                    <span className="absolute top-3 right-3 bg-[#2A1810]/90 text-[#F4A261] px-2.5 py-1 rounded-full text-[11px] font-bold flex items-center gap-1">
                      <Gift className="w-3 h-3" /> {product.redeem_points} Poin
                    </span>
                  )}
                </div>

                <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                  <div>
                    <h3 className="font-bold text-base text-[#2A1810] leading-snug">{product.name}</h3>
                    {product.description && (
                      <p className="text-xs text-[#6F5243] mt-1 line-clamp-2 leading-relaxed">{product.description}</p>
                    )}
                  </div>

                  <div className="space-y-2.5 pt-2 border-t border-[#F3EAE0]">
                    <div className="flex items-center justify-between">
                      <span className="text-base font-extrabold text-[#8C3B1C]">{formatRupiah(product.price)}</span>
                      <button
                        onClick={() => addToCart(product, false)}
                        className="px-3.5 py-2 rounded-xl bg-[#8C3B1C] hover:bg-[#702D13] text-white text-xs font-bold flex items-center gap-1.5 transition"
                      >
                        <Plus className="w-3.5 h-3.5" /> Pesan
                      </button>
                    </div>

                    {canRedeem && (
                      <button
                        onClick={() => addToCart(product, true)}
                        className={`w-full py-1.5 px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 border transition ${
                          enoughPoints
                            ? 'bg-amber-50 border-amber-300 text-amber-900 hover:bg-amber-100'
                            : 'bg-stone-50 border-stone-200 text-stone-500 hover:bg-stone-100'
                        }`}
                      >
                        <Gift className="w-3.5 h-3.5" />
                        {enoughPoints
                          ? `Tukar Gratis (${product.redeem_points} Poin)`
                          : `Butuh ${product.redeem_points} Poin untuk Tukar`}
                      </button>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </section>
      </main>

      {/* Floating Cart Bar */}
      {totalItems > 0 && (
        <div className="fixed bottom-4 inset-x-0 px-4 z-40">
          <div className="max-w-2xl mx-auto">
            <button
              onClick={() => setCartOpen(true)}
              className="w-full bg-[#2A1810] hover:bg-[#3B2117] text-white rounded-2xl px-5 py-3.5 shadow-xl flex items-center justify-between transition"
            >
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-[#D97745] flex items-center justify-center font-extrabold text-sm">
                  {totalItems}
                </div>
                <div className="text-left">
                  <p className="text-xs text-[#E5C9B6]">Meja {tableNumber} • Keranjang Anda</p>
                  <p className="text-sm font-extrabold">
                    {formatRupiah(subtotal)}
                    {pointsInCart > 0 && ` + ${pointsInCart} Poin`}
                  </p>
                </div>
              </div>
              <span className="flex items-center gap-1.5 text-xs font-bold bg-white/15 px-3 py-2 rounded-xl">
                Lanjut Bayar <ArrowRight className="w-4 h-4" />
              </span>
            </button>
          </div>
        </div>
      )}

      {/* Checkout Drawer / Modal */}
      {cartOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="bg-white w-full sm:max-w-lg rounded-t-3xl sm:rounded-3xl max-h-[92vh] flex flex-col overflow-hidden shadow-2xl">
            <div className="px-5 py-4 border-b border-[#E6DCD2] flex items-center justify-between bg-[#FAF7F2]">
              <div className="flex items-center gap-2">
                <ShoppingBag className="w-5 h-5 text-[#8C3B1C]" />
                <h2 className="font-extrabold text-base">Konfirmasi Pesanan • Meja {tableNumber}</h2>
              </div>
              <button onClick={() => setCartOpen(false)} className="p-1.5 rounded-full hover:bg-[#E6DCD2]">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCheckout} className="flex-1 overflow-y-auto p-5 space-y-5">
              {/* Cart Items */}
              <div className="space-y-3">
                {cart.map((item) => (
                  <div key={item.key} className="flex items-center justify-between gap-3 bg-[#FAF7F2] p-3 rounded-xl">
                    <div className="min-w-0 flex-1">
                      <p className="font-bold text-sm truncate">{item.name}</p>
                      <p className="text-xs text-[#8C3B1C] font-semibold">
                        {item.is_redeem ? `Tukar ${item.redeem_points} Poin (Gratis)` : formatRupiah(item.price)}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => updateQty(item.key, -1)}
                        className="w-7 h-7 rounded-lg bg-white border border-[#E6DCD2] flex items-center justify-center"
                      >
                        {item.qty === 1 ? <Trash2 className="w-3.5 h-3.5 text-red-500" /> : <Minus className="w-3.5 h-3.5" />}
                      </button>
                      <span className="text-sm font-bold w-5 text-center">{item.qty}</span>
                      <button
                        type="button"
                        onClick={() => updateQty(item.key, 1)}
                        className="w-7 h-7 rounded-lg bg-white border border-[#E6DCD2] flex items-center justify-center"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              {/* Customer Info */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-[#5E4234] mb-1">Nama Pemesan</label>
                  <input
                    type="text"
                    placeholder="Nama Anda (opsional)"
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-[#E6DCD2] text-sm outline-none focus:border-[#D97745]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#5E4234] mb-1">No. HP (Untuk Poin)</label>
                  <input
                    type="tel"
                    placeholder="08xxxxxxxxxx"
                    value={phoneInput}
                    onChange={(e) => setPhoneInput(e.target.value)}
                    required={pointsInCart > 0}
                    className="w-full px-3 py-2 rounded-xl border border-[#E6DCD2] text-sm outline-none focus:border-[#D97745]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-[#5E4234] mb-1">Catatan Pesanan</label>
                <input
                  type="text"
                  placeholder="Contoh: Tidak pedas, es sedikit..."
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-[#E6DCD2] text-sm outline-none focus:border-[#D97745]"
                />
              </div>

              {/* Payment Method Selector */}
              <div className="space-y-2">
                <label className="block text-xs font-bold text-[#5E4234]">Pilih Metode Pembayaran</label>
                <div className="space-y-2">
                  {paymentMethods.map((pm) => {
                    const Icon = pm.id === 'qris' ? QrCode : pm.id === 'bank_transfer' ? Landmark : Banknote;
                    const active = selectedPaymentId === pm.id;
                    return (
                      <button
                        type="button"
                        key={pm.id}
                        onClick={() => setSelectedPaymentId(pm.id)}
                        className={`w-full text-left p-3 rounded-xl border transition flex items-center gap-3 ${
                          active
                            ? 'border-[#8C3B1C] bg-[#FAF7F2] ring-1 ring-[#8C3B1C]'
                            : 'border-[#E6DCD2] hover:bg-stone-50'
                        }`}
                      >
                        <div className={`p-2 rounded-lg ${active ? 'bg-[#8C3B1C] text-white' : 'bg-[#F3EAE0] text-[#6F5243]'}`}>
                          <Icon className="w-4 h-4" />
                        </div>
                        <div className="flex-1">
                          <p className="text-sm font-bold text-[#2A1810]">{pm.label}</p>
                        </div>
                      </button>
                    );
                  })}
                </div>

                {selectedPM && (
                  <div className="bg-[#FAF7F2] border border-[#E6DCD2] rounded-xl p-3 text-xs text-[#5E4234]">
                    {selectedPM.config.instructions}
                  </div>
                )}
              </div>

              {/* Totals */}
              <div className="bg-[#FAF7F2] rounded-xl p-4 space-y-1.5 text-sm">
                <div className="flex justify-between">
                  <span className="text-[#6F5243]">Total Tagihan</span>
                  <span className="font-extrabold text-[#2A1810]">{formatRupiah(subtotal)}</span>
                </div>
                {pointsInCart > 0 && (
                  <div className="flex justify-between text-amber-700 font-semibold">
                    <span>Poin Ditukar</span>
                    <span>-{pointsInCart} Poin</span>
                  </div>
                )}
                {estimatedEarnedPoints > 0 && phoneInput.trim() && (
                  <div className="flex justify-between text-emerald-700 font-semibold">
                    <span>Estimasi Poin Didapat</span>
                    <span>+{estimatedEarnedPoints} Poin</span>
                  </div>
                )}
              </div>

              {orderError && (
                <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs font-semibold text-red-700">
                  {orderError}
                </div>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="w-full py-3.5 rounded-xl bg-[#8C3B1C] hover:bg-[#702D13] text-white font-extrabold text-sm shadow-md transition disabled:opacity-60"
              >
                {submitting ? 'Mengirim Pesanan...' : `Kirim Pesanan • ${formatRupiah(subtotal)}`}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
