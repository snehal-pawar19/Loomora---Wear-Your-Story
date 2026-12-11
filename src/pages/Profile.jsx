import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { LogOut } from 'lucide-react';
import { useShop } from '../context/ShopContext.jsx';
import api, { getApiError } from '../services/api.js';

export default function Profile() {
  const navigate = useNavigate();
  const { auth, logout, cartCount, wishlistCount, showToast } = useShop();
  const [orders, setOrders] = useState([]);
  const [ordersLoading, setOrdersLoading] = useState(true);
  const [ordersError, setOrdersError] = useState('');

  useEffect(() => {
    if (!auth.isLoggedIn) {
      navigate('/login');
    }
  }, [auth.isLoggedIn, navigate]);

  useEffect(() => {
    if (!auth.token) return;
    api.get('/orders')
      .then(({ data }) => setOrders(data))
      .catch((error) => setOrdersError(getApiError(error)))
      .finally(() => setOrdersLoading(false));
  }, [auth.token]);

  if (!auth.isLoggedIn) {
    return null;
  }

  return (
    <div className="container">
      <div className="profile-wrap">
        <aside className="profile-card">
          <div className="profile-avatar">
            {(auth.userName || 'LM').charAt(0).toUpperCase()}
          </div>
          <div className="profile-name">{auth.userName || 'Loomora Member'}</div>
          <div className="profile-email">{auth.email || 'demo@loomora.com'}</div>
          <button
            className="btn btn-secondary btn-full"
            onClick={() => {
              logout();
              navigate('/');
            }}
            style={{marginTop:'1rem'}}
          >
            <LogOut size={14}/> Logout
          </button>
        </aside>

        <section>
          <h2 style={{fontFamily:'var(--font-serif)',marginBottom:'1.5rem'}}>Order History</h2>
          <div className="orders-grid">
            {ordersLoading && <p className="order-date">Loading your orders...</p>}
            {ordersError && (
              <p className="form-error">
                {ordersError}
                <button
                  type="button"
                  className="cart-action"
                  onClick={() => {
                    setOrdersError('');
                    setOrdersLoading(true);
                    api.get('/orders')
                      .then(({ data }) => setOrders(data))
                      .catch((error) => {
                        const message = getApiError(error);
                        setOrdersError(message);
                        showToast('Could not load orders', message, 'error');
                      })
                      .finally(() => setOrdersLoading(false));
                  }}
                >
                  Retry
                </button>
              </p>
            )}
            {!ordersLoading && !ordersError && orders.length === 0 && (
              <p className="order-date">You have not placed any orders yet.</p>
            )}
            {orders.map(o => (
              <div key={o.id} className="order-card">
                <div className="order-header">
                  <div>
                    <div className="order-id">#{o.orderNumber}</div>
                    <div className="order-date">{new Date(`${o.createdAt.replace(' ', 'T')}Z`).toLocaleDateString()}</div>
                  </div>
                  <span className={`order-status ${o.status.toLowerCase()}`}>
                    {o.status}
                  </span>
                </div>
                <div style={{fontSize:14,color:'var(--color-muted)'}}>
                  {o.items.reduce((sum, item) => sum + item.qty, 0)} {o.items.reduce((sum, item) => sum + item.qty, 0) === 1 ? 'item' : 'items'} · {o.items.map(item => item.title).join(', ')}
                </div>
                <div className="order-total">Total: ${o.total.toFixed(2)}</div>
              </div>
            ))}
          </div>

          <div style={{marginTop:'3rem',padding:'2rem',background:'var(--color-card)',borderRadius:'var(--radius-md)'}}>
            <h3 style={{fontFamily:'var(--font-serif)',marginBottom:'.5rem'}}>Account Details</h3>
            <p style={{color:'var(--color-muted)',fontSize:14}}>
              Member since September 2025 · Address book: 1 saved · Payment methods: 1 saved
            </p>
            <div style={{marginTop:'1rem',display:'flex',gap:'.75rem',flexWrap:'wrap'}}>
              <Link to="/wishlist" className="btn btn-secondary btn-sm">
                Wishlist ({wishlistCount})
              </Link>
              <Link to="/cart" className="btn btn-primary btn-sm">
                Bag ({cartCount})
              </Link>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
