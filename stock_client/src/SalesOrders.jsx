import React, { useState, useEffect, useCallback } from 'react';
import { ShoppingCart, AlertCircle, RefreshCw } from 'lucide-react';
import OdooAPI from './api/OdooAPI';
import Header from './components/Header';
import Filters from './components/Filters';
import OrdersGrid from './components/OrdersGrid';
import DebugPanel from './components/DebugPanel';

// Main Component
const SalesOrderManagement = () => {
  const [api] = useState(() => new OdooAPI());
  const [auth, setAuth] = useState({
    isAuthenticated: false,
    credentials: { db: 'odoo_db', username: 'admin', password: '' },
    loading: false,
    error: ''
  });

  const [orders, setOrders] = useState({
    data: [],
    loading: false,
    error: '',
    searchQuery: '',
    filterState: 'all'
  });

  // selectedOrder state is only used transiently inside viewOrderDetails/modal; keep it local when needed
  const [selectedOrder, setSelectedOrder] = useState(null);
  const [showModal, setShowModal] = useState({ type: null, data: null });
  const [partners, setPartners] = useState([]);
  const [products, setProducts] = useState([]);
  const [users, setUsers] = useState([]);

  // Authentication
  const handleLogin = async () => {
    setAuth(prev => ({ ...prev, loading: true, error: '' }));
    try {
      await api.authenticate(
        auth.credentials.db,
        auth.credentials.username,
        auth.credentials.password
      );
      setAuth(prev => ({ ...prev, isAuthenticated: true, loading: false }));
    } catch (error) {
      setAuth(prev => ({ ...prev, error: error.message, loading: false }));
    }
  };

  const handleLogout = () => {
    setAuth({ isAuthenticated: false, credentials: { db: 'odoo_db', username: 'admin', password: '' }, loading: false, error: '' });
    setOrders({ data: [], loading: false, error: '', searchQuery: '', filterState: 'all' });
  };

  // Fetch Sales Orders
  const fetchOrders = useCallback(async () => {
    setOrders(prev => ({ ...prev, loading: true, error: '' }));
    try {
      let domain = [];
      if (orders.filterState !== 'all') domain.push(['state', '=', orders.filterState]);
      if (orders.searchQuery) domain.push(['name', 'ilike', orders.searchQuery]);

      const data = await api.searchSalesOrders(domain);
      setOrders(prev => ({ ...prev, data, loading: false }));
    } catch (error) {
      setOrders(prev => ({ ...prev, error: error.message, loading: false }));
    }
  }, [api, orders.filterState, orders.searchQuery]);

  // Fetch dropdown data
  const fetchDropdownData = useCallback(async () => {
    try {
      const [partnersData, productsData, usersData] = await Promise.all([
        api.searchPartners(),
        api.searchProducts(),
        api.getUsers()
      ]);
      setPartners(partnersData);
      setProducts(productsData);
      setUsers(usersData);
    } catch (error) {
      console.error('Error fetching dropdown data:', error);
    }
  }, [api]);

  useEffect(() => {
    if (auth.isAuthenticated) {
      fetchOrders();
      fetchDropdownData();
    }
  }, [auth.isAuthenticated, fetchOrders, fetchDropdownData]);

  // View Order Details
  const viewOrderDetails = async (orderId) => {
    try {
      const order = await api.getSalesOrder(orderId);
      setSelectedOrder(order);
      setShowModal({ type: 'view', data: order });
    } catch (error) {
      alert('Error fetching order: ' + error.message);
    }
  };

  // Create / Update / Delete / Confirm / Cancel
  const handleCreateOrder = async (formData) => {
    try {
      await api.createSalesOrder({
        partner_id: parseInt(formData.partner_id),
        user_id: formData.user_id ? parseInt(formData.user_id) : false,
        date_order: new Date().toISOString().slice(0, 19).replace('T', ' '),
        note: formData.note || ''
      });
      setShowModal({ type: null, data: null });
      fetchOrders();
      alert('Order created successfully!');
    } catch (error) {
      alert('Error creating order: ' + error.message);
    }
  };

  const handleUpdateOrder = async (orderId, formData) => {
    try {
      await api.updateSalesOrder(orderId, {
        partner_id: parseInt(formData.partner_id),
        user_id: formData.user_id ? parseInt(formData.user_id) : false,
        note: formData.note || ''
      });
      setShowModal({ type: null, data: null });
      fetchOrders();
      alert('Order updated successfully!');
    } catch (error) {
      alert('Error updating order: ' + error.message);
    }
  };

  const handleDeleteOrder = async (orderId) => {
    if (!window.confirm('Are you sure you want to delete this order?')) return;
    try {
      await api.deleteSalesOrder(orderId);
      fetchOrders();
      alert('Order deleted successfully!');
    } catch (error) {
      alert('Error deleting order: ' + error.message);
    }
  };

  const handleConfirmOrder = async (orderId) => {
    try {
      await api.confirmSalesOrder(orderId);
      fetchOrders();
      alert('Order confirmed successfully!');
    } catch (error) {
      alert('Error confirming order: ' + error.message);
    }
  };

  const handleCancelOrder = async (orderId) => {
    if (!window.confirm('Are you sure you want to cancel this order?')) return;
    try {
      await api.cancelSalesOrder(orderId);
      fetchOrders();
      alert('Order cancelled successfully!');
    } catch (error) {
      alert('Error cancelling order: ' + error.message);
    }
  };

  // Dangerous: delete all data helper used for testing/dev only
  // Open delete-all modal (safer flow)
  const openDeleteAllModal = () => setShowModal({ type: 'deleteAll', data: null });

  // Perform an ordered cleanup using the API. This runs several steps and collects results.
  const performForceCleanup = async (models = []) => {
    // Ensure logs and debug are on
    api && api.setDebug(true);
    try { window.dispatchEvent(new Event('showDebug')); } catch (e) { /* ignore */ }

    const summary = {};

    const safeSearch = async (model, domain = []) => {
      try {
        const ids = await api.execute(model, 'search', [domain]);
        return ids || [];
      } catch (e) {
        summary[model] = { success: false, error: String(e.message || e) };
        return [];
      }
    };

    const safeCall = async (model, method, args = []) => {
      try {
        const res = await api.execute(model, method, args);
        return { success: true, result: res };
      } catch (e) {
        return { success: false, error: String(e.message || e) };
      }
    };

    // Step A: Cancel confirmed/sent orders
    try {
      const orders = await api.execute('sale.order', 'search_read', [[], { fields: ['id', 'state'], limit: 0 }]);
      const toCancel = (orders || []).filter(o => o.state && !['cancel', 'draft'].includes(o.state)).map(o => o.id);
      if (toCancel.length) {
        const res = await safeCall('sale.order', 'action_cancel', [[toCancel]]);
        summary['sale.order.cancel'] = res;
      } else {
        summary['sale.order.cancel'] = { success: true, result: 'No orders to cancel' };
      }
    } catch (e) {
      summary['sale.order.cancel'] = { success: false, error: String(e.message || e) };
    }

    // Step B: Try to remove invoices (account.move) - best effort
    try {
      const moves = await api.execute('account.move', 'search', [[]]);
      if (moves && moves.length) {
        // try to reset posted moves to draft (button_draft), then unlink
        const draftRes = await safeCall('account.move', 'button_draft', [[moves]]);
        const unlinkRes = await safeCall('account.move', 'unlink', [[moves]]);
        summary['account.move'] = { draft: draftRes, unlink: unlinkRes };
      } else {
        summary['account.move'] = { success: true, result: 'No account moves found' };
      }
    } catch (e) {
      summary['account.move'] = { success: false, error: String(e.message || e) };
    }

    // Step C: Try to remove stock pickings
    try {
      const pickings = await api.execute('stock.picking', 'search', [[]]);
      if (pickings && pickings.length) {
        // attempt cancel then unlink
        const cancelRes = await safeCall('stock.picking', 'action_cancel', [[pickings]]);
        const unlinkRes = await safeCall('stock.picking', 'unlink', [[pickings]]);
        summary['stock.picking'] = { cancel: cancelRes, unlink: unlinkRes };
      } else {
        summary['stock.picking'] = { success: true, result: 'No pickings found' };
      }
    } catch (e) {
      summary['stock.picking'] = { success: false, error: String(e.message || e) };
    }

    // Step D: Delete sale order lines
    try {
      const lineIds = await safeSearch('sale.order.line', []);
      if (lineIds.length) {
        const unlink = await safeCall('sale.order.line', 'unlink', [[lineIds]]);
        summary['sale.order.line'] = unlink;
      } else {
        summary['sale.order.line'] = { success: true, result: 'No lines' };
      }
    } catch (e) {
      summary['sale.order.line'] = { success: false, error: String(e.message || e) };
    }

    // Step E: Delete sale orders
    try {
      const orderIds = await safeSearch('sale.order', []);
      if (orderIds.length) {
        const unlink = await safeCall('sale.order', 'unlink', [[orderIds]]);
        summary['sale.order'] = unlink;
      } else {
        summary['sale.order'] = { success: true, result: 'No orders' };
      }
    } catch (e) {
      summary['sale.order'] = { success: false, error: String(e.message || e) };
    }

    // Step F: Deactivate non-portal users to allow partner deletion
    try {
      const users = await api.execute('res.users', 'search', [[['active', '=', true], ['share', '=', false]]]);
      if (users && users.length) {
        const writeRes = await safeCall('res.users', 'write', [[users], { active: false }]);
        summary['res.users.archive'] = writeRes;
      } else {
        summary['res.users.archive'] = { success: true, result: 'No users to archive' };
      }
    } catch (e) {
      summary['res.users.archive'] = { success: false, error: String(e.message || e) };
    }

    // Step G: Delete partners
    try {
      const partnerIds = await safeSearch('res.partner', []);
      if (partnerIds.length) {
        const unlink = await safeCall('res.partner', 'unlink', [[partnerIds]]);
        summary['res.partner'] = unlink;
      } else {
        summary['res.partner'] = { success: true, result: 'No partners' };
      }
    } catch (e) {
      summary['res.partner'] = { success: false, error: String(e.message || e) };
    }

    // Step H: Delete products
    try {
      const productIds = await safeSearch('product.product', []);
      if (productIds.length) {
        const unlink = await safeCall('product.product', 'unlink', [[productIds]]);
        summary['product.product'] = unlink;
      } else {
        summary['product.product'] = { success: true, result: 'No products' };
      }
    } catch (e) {
      summary['product.product'] = { success: false, error: String(e.message || e) };
    }

    // Refresh UI state
    try {
      fetchOrders();
      fetchDropdownData();
    } catch (e) {
      // ignore
    }

    return summary;
  };

  // NOTE: test data creation removed so users can add their own orders.

  // Login Screen
  if (!auth.isAuthenticated) {
    return (
      <div style={{ minHeight: '100vh', background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '20px' }}>
        <div style={{ background: 'white', borderRadius: '16px', boxShadow: '0 20px 60px rgba(0,0,0,0.3)', padding: '40px', width: '100%', maxWidth: '400px' }}>
          <div style={{ textAlign: 'center', marginBottom: '30px' }}>
            <ShoppingCart size={48} color="#667eea" style={{ marginBottom: '10px' }} />
            <h2 style={{ margin: '0 0 8px 0', color: '#333', fontSize: '24px' }}>Odoo Sales Manager</h2>
            <p style={{ margin: 0, color: '#666', fontSize: '14px' }}>Sign in to manage your sales orders</p>
          </div>

          {auth.error && (
            <div style={{ padding: '12px', marginBottom: '20px', backgroundColor: '#ffebee', color: '#c62828', borderRadius: '8px', display: 'flex', alignItems: 'center', gap: '8px', fontSize: '14px' }}>
              <AlertCircle size={18} />
              {auth.error}
            </div>
          )}

          <div style={{ marginBottom: '16px' }}>
            <label style={{ display: 'block', marginBottom: '6px', color: '#555', fontSize: '14px', fontWeight: '500' }}>Database</label>
            <input
              type="text"
              value={auth.credentials.db}
              onChange={(e) => setAuth(prev => ({ ...prev, credentials: { ...prev.credentials, db: e.target.value } }))}
              style={{ width: '100%', padding: '12px', border: '2px solid #e0e0e0', borderRadius: '8px', fontSize: '14px', boxSizing: 'border-box' }}
              placeholder="odoo_db"
            />
          </div>

          <div style={{ marginBottom: '16px' }}>
            <label style={{ display: 'block', marginBottom: '6px', color: '#555', fontSize: '14px', fontWeight: '500' }}>Username</label>
            <input
              type="text"
              value={auth.credentials.username}
              onChange={(e) => setAuth(prev => ({ ...prev, credentials: { ...prev.credentials, username: e.target.value } }))}
              style={{ width: '100%', padding: '12px', border: '2px solid #e0e0e0', borderRadius: '8px', fontSize: '14px', boxSizing: 'border-box' }}
              placeholder="admin"
            />
          </div>

          <div style={{ marginBottom: '24px' }}>
            <label style={{ display: 'block', marginBottom: '6px', color: '#555', fontSize: '14px', fontWeight: '500' }}>Password</label>
            <input
              type="password"
              value={auth.credentials.password}
              onChange={(e) => setAuth(prev => ({ ...prev, credentials: { ...prev.credentials, password: e.target.value } }))}
              onKeyPress={(e) => e.key === 'Enter' && handleLogin()}
              style={{ width: '100%', padding: '12px', border: '2px solid #e0e0e0', borderRadius: '8px', fontSize: '14px', boxSizing: 'border-box' }}
              placeholder="••••••••"
            />
          </div>

          <button
            onClick={handleLogin}
            disabled={auth.loading}
            style={{ width: '100%', padding: '14px', background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)', color: 'white', border: 'none', borderRadius: '8px', fontSize: '16px', fontWeight: '600', cursor: auth.loading ? 'not-allowed' : 'pointer', opacity: auth.loading ? 0.7 : 1 }}
          >
            {auth.loading ? 'Signing in...' : 'Sign In'}
          </button>
        </div>
      </div>
    );
  }

  // Main Dashboard
  return (
    <div style={{ minHeight: '100vh', backgroundColor: '#f5f7fa', padding: '20px' }}>
      <Header
        onNewOrder={() => setShowModal({ type: 'create', data: null })}
        onRefresh={fetchOrders}
        onLogout={handleLogout}
        onDeleteAll={openDeleteAllModal}
        loading={orders.loading}
      />

      <Filters
        searchQuery={orders.searchQuery}
        onSearchChange={(q) => setOrders(prev => ({ ...prev, searchQuery: q }))}
        onSearchEnter={fetchOrders}
        filterState={orders.filterState}
        onFilterChange={(v) => setOrders(prev => ({ ...prev, filterState: v }))}
      />

      {/* Orders List */}
      {orders.error && (
        <div style={{ padding: '16px', marginBottom: '20px', backgroundColor: '#ffebee', color: '#c62828', borderRadius: '12px', display: 'flex', alignItems: 'center', gap: '12px' }}>
          <AlertCircle size={20} />
          {orders.error}
        </div>
      )}

      {orders.loading ? (
        <div style={{ textAlign: 'center', padding: '60px', color: '#999' }}>
          <RefreshCw size={32} style={{ animation: 'spin 1s linear infinite' }} />
          <p style={{ marginTop: '16px', fontSize: '16px' }}>Loading orders...</p>
        </div>
      ) : orders.data.length === 0 ? (
        <div style={{ background: 'white', borderRadius: '12px', padding: '60px', textAlign: 'center', boxShadow: '0 2px 8px rgba(0,0,0,0.1)' }}>
          <ShoppingCart size={64} color="#ddd" style={{ marginBottom: '16px' }} />
          <h3 style={{ margin: '0 0 8px 0', color: '#666' }}>No orders found</h3>
          <p style={{ margin: '0 0 24px 0', color: '#999', fontSize: '14px' }}>Create your first order to get started</p>
          <button onClick={() => setShowModal({ type: 'create', data: null })} style={{ padding: '12px 24px', background: '#667eea', color: 'white', border: 'none', borderRadius: '8px', cursor: 'pointer', fontSize: '14px', fontWeight: '500' }}>
            Create Order
          </button>
        </div>
      ) : (
        <OrdersGrid
          orders={orders.data}
          onView={viewOrderDetails}
          onEdit={(order) => setShowModal({ type: 'edit', data: order })}
          onDelete={handleDeleteOrder}
          onConfirm={handleConfirmOrder}
          onCancel={handleCancelOrder}
        />
      )}

      {/* Modals */}
      {showModal.type && (
        <Modal
          type={showModal.type}
          data={showModal.data}
          partners={partners}
          users={users}
          onClose={() => setShowModal({ type: null, data: null })}
          onCreate={handleCreateOrder}
          onUpdate={handleUpdateOrder}
        />
      )}

      {showModal.type === 'deleteAll' && (
        <DeleteAllModal
          onClose={() => setShowModal({ type: null, data: null })}
          onConfirm={async () => {
            setShowModal({ type: null, data: null });
            const summary = await performForceCleanup();
            // show summary (short) then open debug panel for details
            alert('Cleanup finished. Check Debug Panel for details.');
            try { window.dispatchEvent(new Event('showDebug')); } catch (e) { /* ignore */ }
            console.log('Cleanup summary', summary);
          }}
        />
      )}

      <DebugPanel api={api} ordersState={orders} authState={auth} />

      <style>{`\n        @keyframes spin {\n          from { transform: rotate(0deg); }\n          to { transform: rotate(360deg); }\n        }\n      `}</style>
    </div>
  );
};

// Modal Component (kept local for now)
const Modal = ({ type, data, partners, users, onClose, onCreate, onUpdate }) => {
  const [formData, setFormData] = useState({
    partner_id: data?.partner_id?.[0] || '',
    user_id: data?.user_id?.[0] || '',
    note: data?.note || ''
  });

  const handleSubmit = (e) => {
    e.preventDefault();
    if (type === 'create') onCreate(formData);
    else if (type === 'edit') onUpdate(data.id, formData);
  };

  const isViewMode = type === 'view';
  const title = type === 'create' ? 'Create New Order' : type === 'edit' ? 'Edit Order' : 'Order Details';

  return (
    <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, background: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000, padding: '20px' }} onClick={onClose}>
      <div style={{ background: 'white', borderRadius: '16px', padding: '30px', maxWidth: '500px', width: '100%', maxHeight: '90vh', overflowY: 'auto' }} onClick={(e) => e.stopPropagation()}>
        <h2 style={{ margin: '0 0 24px 0', fontSize: '24px', color: '#333' }}>{title}</h2>

        {isViewMode ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            <div>
              <label style={{ display: 'block', marginBottom: '4px', color: '#666', fontSize: '12px', fontWeight: '600', textTransform: 'uppercase' }}>Order Number</label>
              <p style={{ margin: 0, fontSize: '16px', color: '#333' }}>{data.name}</p>
            </div>
            <div>
              <label style={{ display: 'block', marginBottom: '4px', color: '#666', fontSize: '12px', fontWeight: '600', textTransform: 'uppercase' }}>Customer</label>
              <p style={{ margin: 0, fontSize: '16px', color: '#333' }}>{data.partner_id?.[1] || 'N/A'}</p>
            </div>
            <div>
              <label style={{ display: 'block', marginBottom: '4px', color: '#666', fontSize: '12px', fontWeight: '600', textTransform: 'uppercase' }}>Salesperson</label>
              <p style={{ margin: 0, fontSize: '16px', color: '#333' }}>{data.user_id?.[1] || 'N/A'}</p>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
              <div>
                <label style={{ display: 'block', marginBottom: '4px', color: '#666', fontSize: '12px', fontWeight: '600', textTransform: 'uppercase' }}>Untaxed</label>
                <p style={{ margin: 0, fontSize: '16px', color: '#333' }}>${data.amount_untaxed?.toFixed(2) || '0.00'}</p>
              </div>
              <div>
                <label style={{ display: 'block', marginBottom: '4px', color: '#666', fontSize: '12px', fontWeight: '600', textTransform: 'uppercase' }}>Tax</label>
                <p style={{ margin: 0, fontSize: '16px', color: '#333' }}>${data.amount_tax?.toFixed(2) || '0.00'}</p>
              </div>
            </div>
            <div>
              <label style={{ display: 'block', marginBottom: '4px', color: '#666', fontSize: '12px', fontWeight: '600', textTransform: 'uppercase' }}>Total</label>
              <p style={{ margin: 0, fontSize: '20px', color: '#4caf50', fontWeight: '600' }}>${data.amount_total?.toFixed(2) || '0.00'}</p>
            </div>
            <div>
              <label style={{ display: 'block', marginBottom: '4px', color: '#666', fontSize: '12px', fontWeight: '600', textTransform: 'uppercase' }}>Order Date</label>
              <p style={{ margin: 0, fontSize: '16px', color: '#333' }}>{data.date_order ? new Date(data.date_order).toLocaleString() : 'N/A'}</p>
            </div>
            {data.note && (
              <div>
                <label style={{ display: 'block', marginBottom: '4px', color: '#666', fontSize: '12px', fontWeight: '600', textTransform: 'uppercase' }}>Notes</label>
                <p style={{ margin: 0, fontSize: '14px', color: '#666', whiteSpace: 'pre-wrap' }}>{data.note}</p>
              </div>
            )}
            <button onClick={onClose} style={{ width: '100%', padding: '12px', background: '#667eea', color: 'white', border: 'none', borderRadius: '8px', cursor: 'pointer', fontSize: '14px', fontWeight: '600', marginTop: '8px' }}>
              Close
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit}>
            <div style={{ marginBottom: '20px' }}>
              <label style={{ display: 'block', marginBottom: '6px', color: '#555', fontSize: '14px', fontWeight: '500' }}>Customer *</label>
              <select
                value={formData.partner_id}
                onChange={(e) => setFormData({ ...formData, partner_id: e.target.value })}
                required
                style={{ width: '100%', padding: '12px', border: '2px solid #e0e0e0', borderRadius: '8px', fontSize: '14px', boxSizing: 'border-box' }}
              >
                <option value="">Select a customer</option>
                {partners.map(p => (
                  <option key={p.id} value={p.id}>{p.name}</option>
                ))}
              </select>
            </div>

            <div style={{ marginBottom: '20px' }}>
              <label style={{ display: 'block', marginBottom: '6px', color: '#555', fontSize: '14px', fontWeight: '500' }}>Salesperson</label>
              <select
                value={formData.user_id}
                onChange={(e) => setFormData({ ...formData, user_id: e.target.value })}
                style={{ width: '100%', padding: '12px', border: '2px solid #e0e0e0', borderRadius: '8px', fontSize: '14px', boxSizing: 'border-box' }}
              >
                <option value="">Select a salesperson</option>
                {users.map(u => (
                  <option key={u.id} value={u.id}>{u.name}</option>
                ))}
              </select>
            </div>

            <div style={{ marginBottom: '24px' }}>
              <label style={{ display: 'block', marginBottom: '6px', color: '#555', fontSize: '14px', fontWeight: '500' }}>Notes</label>
              <textarea
                value={formData.note}
                onChange={(e) => setFormData({ ...formData, note: e.target.value })}
                rows="4"
                style={{ width: '100%', padding: '12px', border: '2px solid #e0e0e0', borderRadius: '8px', fontSize: '14px', boxSizing: 'border-box', fontFamily: 'inherit', resize: 'vertical' }}
                placeholder="Add any notes or comments..."
              />
            </div>

            <div style={{ display: 'flex', gap: '12px' }}>
              <button type="button" onClick={onClose} style={{ flex: 1, padding: '12px', background: '#e0e0e0', color: '#666', border: 'none', borderRadius: '8px', cursor: 'pointer', fontSize: '14px', fontWeight: '600' }}>
                Cancel
              </button>
              <button type="submit" style={{ flex: 1, padding: '12px', background: '#667eea', color: 'white', border: 'none', borderRadius: '8px', cursor: 'pointer', fontSize: '14px', fontWeight: '600' }}>
                {type === 'create' ? 'Create' : 'Update'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};

// Delete All Modal - requires typing DELETE to enable the action
const DeleteAllModal = ({ onClose, onConfirm }) => {
  const [confirmText, setConfirmText] = useState('');
  const [running, setRunning] = useState(false);

  const handleConfirm = async () => {
    if (confirmText !== 'DELETE') return;
    setRunning(true);
    try {
      await onConfirm();
    } finally {
      setRunning(false);
    }
  };

  return (
    <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, background: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000, padding: '20px' }} onClick={onClose}>
      <div style={{ background: 'white', borderRadius: '16px', padding: '30px', maxWidth: '600px', width: '100%' }} onClick={(e) => e.stopPropagation()}>
        <h2 style={{ margin: '0 0 16px 0' }}>Delete All Data (Danger)</h2>
        <p style={{ color: '#666' }}>This will attempt to remove sales orders, order lines, partners and products. It may still fail for constraints (invoices, stock moves). This action is irreversible.</p>
        <p style={{ color: '#b71c1c', fontWeight: 600 }}>Type DELETE in the box below to enable the button.</p>
        <input value={confirmText} onChange={(e) => setConfirmText(e.target.value)} placeholder="Type DELETE to confirm" style={{ width: '100%', padding: '12px', margin: '12px 0', borderRadius: 8, border: '1px solid #ddd' }} />
        <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
          <button onClick={onClose} style={{ padding: '10px 16px', borderRadius: 8 }}>Cancel</button>
          <button disabled={confirmText !== 'DELETE' || running} onClick={handleConfirm} style={{ padding: '10px 16px', background: '#b71c1c', color: 'white', borderRadius: 8 }}>{running ? 'Running...' : 'Delete All Data'}</button>
        </div>
      </div>
    </div>
  );
};

export default SalesOrderManagement;
