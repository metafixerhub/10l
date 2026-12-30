import React, { useState, useEffect } from 'react';
import axios from 'axios';

const PaymentDashboard = () => {
  const [orders, setOrders] = useState([]);
  const [metrics, setMetrics] = useState(null);
  const [password, setPassword] = useState('');
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [activeTab, setActiveTab] = useState('payments');

  const API_BASE = 'https://one0l-server-point-234567.onrender.com';

  const handleLogin = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const res = await axios.post(`${API_BASE}/api/auth/login`, { password });
      if (res.data.success) {
        setIsAuthenticated(true);
        sessionStorage.setItem('masterPassword', password);
        fetchOrders(password);
      }
    } catch (err) {
      setError(err.response?.data?.error || 'Invalid password');
    } finally {
      setLoading(false);
    }
  };

  const fetchOrders = async (pwd) => {
    try {
      const res = await axios.get(`${API_BASE}/api/orders`, {
        headers: { 'x-master-key': pwd }
      });
      if (res.data.success) {
        setOrders(res.data.data);
      }
    } catch (err) {
      console.error('Failed to fetch orders', err);
    }
  };

  const fetchMetrics = async () => {
    try {
      const pwd = sessionStorage.getItem('masterPassword');
      const res = await axios.get(`${API_BASE}/api/orders/admin/metrics`, {
        headers: { 'x-master-key': pwd }
      });
      if (res.data.success) {
        setMetrics(res.data.data);
      }
    } catch (err) {
      console.error('Failed to fetch metrics', err);
    }
  };

  useEffect(() => {
    const storedPwd = sessionStorage.getItem('masterPassword');
    if (storedPwd) {
      setPassword(storedPwd);
      setIsAuthenticated(true);
      fetchOrders(storedPwd);
    }
  }, []);

  if (!isAuthenticated) {
    return (
      <div className="card auth-card">
        <h2>Admin Access</h2>
        <p className="form-subtitle">Enter your Master Key password to access the payments dashboard</p>
        <form onSubmit={handleLogin} className="push-form">
          <div className="form-group">
            <label>Password (Master Key)</label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="form-input"
              placeholder="Enter your Master Key"
              required
            />
          </div>
          <button type="submit" className="submit-btn" disabled={loading}>
            {loading ? 'Verifying...' : 'Enter'}
          </button>
          {error && <div className="status-message error-message">{error}</div>}
        </form>
      </div>
    );
  }

  return (
    <div className="card payment-dashboard-card">
      <div className="dashboard-header">
        <h2>Admin Control Panel</h2>
        <div className="auth-tabs">
          <button
            className={`tab-btn ${activeTab === 'payments' ? 'active' : ''}`}
            onClick={() => setActiveTab('payments')}
          >
            Payment Gateway API
          </button>
          <button
            className={`tab-btn ${activeTab === 'website' ? 'active' : ''}`}
            onClick={() => setActiveTab('website')}
          >
            Normal Website Connection API
          </button>
        </div>
        <button
          className="submit-btn"
          style={{ marginLeft: 'auto', background: '#ef4444' }}
          onClick={() => {
            setIsAuthenticated(false);
            sessionStorage.removeItem('masterPassword');
            setOrders([]);
            setMetrics(null);
            setPassword('');
            setActiveTab('payments');
          }}
        >
          Logout
        </button>
      </div>

      {activeTab === 'payments' && (
        <>
          <p className="form-subtitle">Authenticated with Master Key — Payment Gateway System</p>
          
          <div className="metrics-row">
            <button className="submit-btn" onClick={fetchMetrics}>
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
        </>
      )}

      {activeTab === 'website' && (
        <>
          <p className="form-subtitle">Authenticated with Master Key — Normal Website Connection System</p>
          
          <div className="doc-section">
            <h3>Website Connection API Documentation</h3>
            <p>
              This section is for normal websites that want to connect to your MongoDB clusters (Clusters 1-2) to read storage stats or push data.
            </p>

            <div className="endpoint-box">
              <span className="method get">GET</span>
              <code>https://one0l-server-point-234567.onrender.com/api/stats</code>
            </div>
            <p className="doc-desc">Fetch storage usage stats across all 10 clusters.</p>

            <div className="endpoint-box">
              <span className="method get">GET</span>
              <code>https://one0l-server-point-234567.onrender.com/api/external/stats-embed</code>
            </div>
            <p className="doc-desc">Simplified stats for embedding on outer websites.</p>

            <div className="endpoint-box">
              <span className="method post">POST</span>
              <code>https://one0l-server-point-234567.onrender.com/api/external/push-data</code>
            </div>
            <p className="doc-desc">Push JSON data directly into any cluster (1-10).</p>

            <h4>Example (Frontend JavaScript)</h4>
            <pre className="code-block">
              <code>{`fetch('https://one0l-server-point-234567.onrender.com/api/external/stats-embed')
  .then(res => res.json())
  .then(data => console.log(data.data));`}</code>
            </pre>

            <h4>Push Data Example</h4>
            <pre className="code-block">
              <code>{`fetch('https://one0l-server-point-234567.onrender.com/api/external/push-data', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    clusterIndex: 1,
    dbName: 'myDB',
    collectionName: 'users',
    payload: { name: 'John', role: 'user' }
  })
});`}</code>
            </pre>
          </div>
        </>
      )}
    </div>
  );
};

export default PaymentDashboard;
