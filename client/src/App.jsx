import React, { useEffect, useState } from 'react';
import CustomerOrderPage from './pages/CustomerOrderPage';
import AdminDashboard from './pages/AdminDashboard';

export default function App() {
  const [route, setRoute] = useState(() => (window.location.pathname.startsWith('/admin') ? 'admin' : 'order'));

  useEffect(() => {
    const onPop = () => {
      setRoute(window.location.pathname.startsWith('/admin') ? 'admin' : 'order');
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  function navigate(target) {
    if (target === 'admin') {
      window.history.pushState({}, '', '/admin');
      setRoute('admin');
    } else {
      const table = new URLSearchParams(window.location.search).get('table') || '1';
      window.history.pushState({}, '', `/?table=${encodeURIComponent(table)}`);
      setRoute('order');
    }
  }

  return route === 'admin' ? (
    <AdminDashboard onBackToOrder={() => navigate('order')} />
  ) : (
    <CustomerOrderPage onGoAdmin={() => navigate('admin')} />
  );
}
