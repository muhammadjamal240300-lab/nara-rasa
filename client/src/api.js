const TOKEN_KEY = 'nr_admin_token';

export function getAdminToken() {
  return sessionStorage.getItem(TOKEN_KEY) || '';
}

export function setAdminToken(token) {
  if (token) {
    sessionStorage.setItem(TOKEN_KEY, token);
  } else {
    sessionStorage.removeItem(TOKEN_KEY);
  }
}

async function request(path, options = {}) {
  const token = getAdminToken();
  const headers = { ...(options.headers || {}) };
  if (!(options.body instanceof FormData) && !headers['Content-Type']) {
    headers['Content-Type'] = 'application/json';
  }
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const res = await fetch(path, {
    ...options,
    headers
  });

  if (res.status === 401 && path !== '/api/admin/login') {
    setAdminToken('');
    window.dispatchEvent(new Event('nr-admin-unauthorized'));
  }

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || 'Terjadi kesalahan pada server.');
  }
  return data;
}

export const api = {
  // Products
  getProducts: (all = false) => request(`/api/products${all ? '?all=1' : ''}`),
  createProduct: (body) => request('/api/products', { method: 'POST', body: JSON.stringify(body) }),
  updateProduct: (id, body) => request(`/api/products/${id}`, { method: 'PUT', body: JSON.stringify(body) }),
  deleteProduct: (id) => request(`/api/products/${id}`, { method: 'DELETE' }),
  uploadImage: (file) => {
    const fd = new FormData();
    fd.append('image', file);
    return request('/api/upload', { method: 'POST', body: fd });
  },

  // Payment methods
  getPaymentMethods: (activeOnly = false) => request(`/api/payment-methods${activeOnly ? '?active=1' : ''}`),
  updatePaymentMethod: (id, body) => request(`/api/payment-methods/${id}`, { method: 'PUT', body: JSON.stringify(body) }),

  // Points & Customers
  getPointSettings: () => request('/api/point-settings'),
  updatePointSettings: (body) => request('/api/point-settings', { method: 'PUT', body: JSON.stringify(body) }),
  lookupCustomer: (phone) => request(`/api/customers/lookup?phone=${encodeURIComponent(phone)}`),
  getCustomers: () => request('/api/customers'),
  getCustomerTransactions: (id) => request(`/api/customers/${id}/transactions`),
  createCustomer: (body) => request('/api/customers', { method: 'POST', body: JSON.stringify(body) }),
  updateCustomerPoints: (id, body) => request(`/api/customers/${id}/points`, { method: 'PUT', body: JSON.stringify(body) }),

  // Orders
  getOrders: (status = 'all') => request(`/api/orders?status=${encodeURIComponent(status)}`),
  getOrderByCode: (code) => request(`/api/orders/${encodeURIComponent(code)}`),
  createOrder: (body) => request('/api/orders', { method: 'POST', body: JSON.stringify(body) }),
  updateOrderPayment: (id, payment_status) =>
    request(`/api/orders/${id}/payment`, { method: 'PUT', body: JSON.stringify({ payment_status }) }),
  updateOrderStatus: (id, order_status) =>
    request(`/api/orders/${id}/status`, { method: 'PUT', body: JSON.stringify({ order_status }) }),

  // Admin Auth & Network
  adminLogin: (username, password) =>
    request('/api/admin/login', { method: 'POST', body: JSON.stringify({ username, password }) }),
  adminMe: () => request('/api/admin/me'),
  adminLogout: () => request('/api/admin/logout', { method: 'POST' }),
  updateAdminCredentials: (body) => request('/api/admin/credentials', { method: 'PUT', body: JSON.stringify(body) }),
  getNetworkInfo: () => request('/api/network-info'),
  updateNetworkInfo: (publicBaseUrl) =>
    request('/api/network-info', { method: 'PUT', body: JSON.stringify({ publicBaseUrl }) }),
  getQrCode: (table, baseUrl) =>
    request(`/api/qrcode?table=${encodeURIComponent(table)}&baseUrl=${encodeURIComponent(baseUrl || '')}`)
};
