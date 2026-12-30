import React, { useState, useEffect } from 'react';
import axios from 'axios';

const PaymentDashboard = () => {
  const [merchant, setMerchant] = useState(null);
  const [orders, setOrders] = useState([]);
  const [metrics, setMetrics] = useState(null);
  const [authToken, setAuthToken] = useState(localStorage.getItem('merchantToken') || '');
  const [loginForm, setLoginForm] = useState({ email: '', password: '' });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const API_BASE = 'https://one0l-server-point-234567.onrender.com';

  const handleLogin = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const res = await axios.post(`${API_BASE}/api/auth/login`, loginForm);
      if (res.data.success) {
        setAuthToken(res.data.data.token);
        localStorage.setItem('merchantToken', res.data.data.token);
        setMerchant(res.data.data);
        fetchOrders(res.data.data.token);
      }
    } catch (err) {
      setError(err.response?.data?.error || 'Login failed');
    } finally {
      setLoading(false);
    }
  };

  const fetchOrders = async (token) => {
    try {
      const res = await axios.get(`${API_BASE}/api/orders`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (res.data.success) {
        setOrders(res.data.data);
      }
    } catch (err) {
      console.error('Failed to fetch orders', err);
    }
  };

  const fetchMetrics = async (token) => {
    try {
      const masterKey = prompt('Enter Master Key for Admin Metrics:');
      if (!masterKey) return;
      const res = await axios.get(`${API_BASE}/api/orders/admin/metrics`, {
        headers: { 'x-master-key': masterKey }
      });
      if (res.data.success) {
        setMetrics(res.data.data);
      }
    } catch (err) {
      console.error('Failed to fetch metrics', err);
    }
  };

  useEffect(() => {
    if (authToken) {
      fetchOrders(authToken);
    }
  }, [authToken]);

  if (!authToken) {
    return (
      <div className="card auth-card">
        <h2>Merchant Login</h2>
        <p className="form-subtitle">Access your payment dashboard</p>
        <form onSubmit={handleLogin} className="push-form">
          <div className="form-group">
            <label>Email</label>
            <input
              type="email"
              value={loginForm.email}
              onChange={(e) => setLoginForm({ ...loginForm, email: e.target.value })}
              className="form-input"
              required
            />
          </div>
          <div className="form-group">
            <label>Password</label>
            <input
              type="password"
              value={loginForm.password}
              onChange={(e) => setLoginForm({ ...loginForm, password: e.target.value })}
              className="form-input"
              required
            />
          </div>
          <button type="submit" className="submit-btn" disabled={loading}>
            {loading ? 'Logging in...' : 'Login'}
          </button>
          {error && <div className="status-message error-message">{error}</div>}
        </form>
      </div>
    );
  }

  return (
    <div className="card payment-dashboard-card">
      <h2>Payment Dashboard</h2>
      <p className="form-subtitle">Welcome, {merchant?.name || 'Merchant'}</p>
      
      <div className="metrics-row">
        <button className="submit-btn" onClick={() => fetchMetrics(authToken)}>
          Load Admin Metrics
        </button>
        {metrics && (
          <div className="metrics-grid">
            <div className="metric-item">
              <span className="metric-label">Total Orders</span>
              <span className="metric-value">{metrics.totalOrders}</span>
            </div>
            <div className="metric-item">
              <span className="metric-label">Pending</span>
              <span className="metric-value">{metrics.pendingOrders}</span>
            </div>
            <div className="metric-item">
              <span className="metric-label">Paid</span>
              <span className="metric-value">{metrics.paidOrders}</span>
            </div>
            <div className="metric-item">
              <span className="metric-label">Failed</span>
              <span className="metric-value">{metrics.failedOrders}</span>
            </div>
            <div className="metric-item">
              <span className="metric-label">Total Volume</span>
              <span className="metric-value">₹{metrics.totalVolume}</span>
            </div>
            <div className="metric-item">
              <span className="metric-label">Ledger Balance</span>
              <span className="metric-value">₹{metrics.totalLedgerBalance}</span>
            </div>
          </div>
        )}
      </div>

      <h3 style={{ marginTop: '2rem', color: '#a5b4fc' }}>Recent Orders</h3>
      <div className="orders-table-container">
        <table className="orders-table">
          <thead>
            <tr>
              <th>Order ID</th>
              <th>Amount</th>
              <th>Status</th>
              <th>Created</th>
            </tr>
          </thead>
          <tbody>
            {orders.map((order) => (
              <tr key={order._id}>
                <td>{order.order_id}</td>
                <td>₹{order.amount}</td>
                <td>
                  <span className={`status-badge ${order.status.toLowerCase()}`}>
                    {order.status}
                  </span>
                </td>
                <td>{new Date(order.created_at).toLocaleDateString()}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <button
        className="submit-btn"
        style={{ marginTop: '1rem', background: '#ef4444' }}
        onClick={() => {
          setAuthToken('');
          localStorage.removeItem('merchantToken');
          setMerchant(null);
          setOrders([]);
          setMetrics(null);
        }}
      >
        Logout
      </button>
    </div>
  );
};

export default PaymentDashboard;
