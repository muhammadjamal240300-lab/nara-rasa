export function formatRupiah(amount) {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0
  }).format(Number(amount) || 0);
}

export function formatDateTime(str) {
  if (!str) return '-';
  const d = new Date(str.replace(' ', 'T'));
  if (Number.isNaN(d.getTime())) return str;
  return d.toLocaleString('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });
}

export const ORDER_STATUS_META = {
  pending: { label: 'Menunggu Konfirmasi', color: 'bg-amber-100 text-amber-800 border-amber-200' },
  preparing: { label: 'Sedang Dimasak', color: 'bg-blue-100 text-blue-800 border-blue-200' },
  ready: { label: 'Siap Disajikan', color: 'bg-emerald-100 text-emerald-800 border-emerald-200' },
  completed: { label: 'Selesai', color: 'bg-stone-100 text-stone-700 border-stone-200' },
  cancelled: { label: 'Dibatalkan', color: 'bg-red-100 text-red-700 border-red-200' }
};

export const FALLBACK_FOOD_IMG =
  'data:image/svg+xml;utf8,' +
  encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="400" height="300" viewBox="0 0 400 300">
      <rect width="400" height="300" fill="#F3EAE0"/>
      <circle cx="200" cy="135" r="54" fill="#D97745" opacity="0.22"/>
      <text x="200" y="145" text-anchor="middle" font-family="sans-serif" font-size="36" fill="#9A4824">NR</text>
      <text x="200" y="215" text-anchor="middle" font-family="sans-serif" font-size="14" fill="#7C5D4E">Nara Rasa</text>
    </svg>`
  );
