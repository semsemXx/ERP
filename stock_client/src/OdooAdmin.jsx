import React, { useState, useEffect } from 'react';
import OdooAPI from './api/OdooAPI';

// Small reusable card style
const cardStyle = { background: 'white', padding: 16, borderRadius: 12, marginBottom: 12, boxShadow: '0 6px 20px rgba(20,20,50,0.06)' };

export default function OdooAdmin() {
  const [api] = useState(() => new OdooAPI());
  const [auth, setAuth] = useState({ db: 'odoo_db', username: 'admin', password: '' });
  const [isAuth, setIsAuth] = useState(false);
  const [roles, setRoles] = useState({ isAdmin: false, isSales: false, isAccountant: false, isWarehouse: false, groups: [] });
  const [users, setUsers] = useState([]);
  const [partners, setPartners] = useState([]);
  const [products, setProducts] = useState([]);
  const [sales, setSales] = useState([]);
  const [orderLines, setOrderLines] = useState([]);
  const [orderLineModal, setOrderLineModal] = useState({ open: false, line: null });
  const [rawResult, setRawResult] = useState(null);
  const [logs, setLogs] = useState([]);
  const [invoices, setInvoices] = useState([]);
  const [invoiceModal, setInvoiceModal] = useState({ open: false, invoice: null });
  const [modelsToDelete, setModelsToDelete] = useState('sale.order,res.partner,product.product');
  const [confirmDeleteAll, setConfirmDeleteAll] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');
  const [userModal, setUserModal] = useState({ open: false, mode: 'create', user: null });

  useEffect(() => {
    setLogs(api.getLogs());
  }, [api]);

  const doAuth = async () => {
    setStatusMsg('Authenticating...');
    try {
      await api.authenticate(auth.db, auth.username, auth.password);
      setIsAuth(true);
      setStatusMsg('Authenticated');
      try {
        const r = await api.getUserRoles();
        setRoles(r);
      } catch (e) {
        // ignore role detection errors
      }
    } catch (e) {
      setStatusMsg('Auth error: ' + e.message);
    }
    setLogs(api.getLogs());
  };

  const doLogout = () => {
    api.db = null; api.uid = null; api.password = null;
    setIsAuth(false);
    setStatusMsg('Logged out (local)');
    setLogs(api.getLogs());
  };

  const fetchUsers = async () => {
    setStatusMsg('Loading users...');
    try {
      const res = await api.getUsers();
      setUsers(res || []);
      setStatusMsg('Loaded users');
    } catch (e) {
      setStatusMsg('Error: ' + e.message);
    }
    setLogs(api.getLogs());
  };

  const openCreateUser = () => setUserModal({ open: true, mode: 'create', user: { name: '', login: '', email: '' } });
  const openEditUser = (u) => setUserModal({ open: true, mode: 'edit', user: { ...u } });
  const closeUserModal = () => setUserModal({ open: false, mode: 'create', user: null });

  const saveUser = async (user) => {
    setStatusMsg(user.id ? 'Updating user...' : 'Creating user...');
    try {
      if (user.id) {
        await api.execute('res.users', 'write', [[user.id], { name: user.name, login: user.login, email: user.email }]);
        setStatusMsg('User updated');
      } else {
        const id = await api.execute('res.users', 'create', [{ name: user.name, login: user.login, email: user.email }]);
        setStatusMsg('User created: ' + id);
      }
      closeUserModal();
      fetchUsers();
    } catch (e) {
      setStatusMsg('Error: ' + e.message);
    }
    setLogs(api.getLogs());
  };

  const deleteUser = async (u) => {
    if (!window.confirm('Delete user ' + u.name + ' (id=' + u.id + ')?')) return;
    setStatusMsg('Deleting user...');
    try {
      await api.execute('res.users', 'unlink', [[u.id]]);
      setStatusMsg('User deleted');
      fetchUsers();
    } catch (e) {
      setStatusMsg('Error: ' + e.message);
    }
    setLogs(api.getLogs());
  };

  const fetchPartners = async () => {
    setStatusMsg('Loading partners...');
    try {
      const res = await api.searchPartners();
      setPartners(res || []);
      setStatusMsg('Loaded partners');
    } catch (e) {
      setStatusMsg('Error: ' + e.message);
    }
    setLogs(api.getLogs());
  };

  const fetchProducts = async () => {
    setStatusMsg('Loading products...');
    try {
      const res = await api.searchProducts();
      setProducts(res || []);
      setStatusMsg('Loaded products');
    } catch (e) {
      setStatusMsg('Error: ' + e.message);
    }
    setLogs(api.getLogs());
  };

  const fetchSales = async () => {
    setStatusMsg('Loading sales orders...');
    try {
      const res = await api.searchSalesOrders();
      setSales(res || []);
      setStatusMsg('Loaded sales orders');
    } catch (e) {
      setStatusMsg('Error: ' + e.message);
    }
    setLogs(api.getLogs());
  };

  const fetchInvoices = async () => {
    setStatusMsg('Loading invoices...');
    try {
      const res = await api.searchAccountMoves();
      setInvoices(res || []);
      setStatusMsg('Loaded invoices');
    } catch (e) {
      setStatusMsg('Error: ' + e.message);
    }
    setLogs(api.getLogs());
  };

  const viewInvoice = async (id) => {
    setStatusMsg('Loading invoice...');
    try {
      const inv = await api.getAccountMove(id);
      setInvoiceModal({ open: true, invoice: inv });
      setStatusMsg('Loaded invoice');
    } catch (e) {
      setStatusMsg('Error: ' + e.message);
    }
    setLogs(api.getLogs());
  };

  const postInvoice = async (id) => {
    if (!window.confirm('Post invoice ' + id + ' ?')) return;
    setStatusMsg('Posting invoice...');
    try {
      await api.postAccountMove(id);
      setStatusMsg('Invoice posted');
      fetchInvoices();
    } catch (e) {
      setStatusMsg('Error: ' + e.message);
    }
    setLogs(api.getLogs());
  };

  const draftInvoice = async (id) => {
    if (!window.confirm('Set invoice ' + id + ' to draft?')) return;
    setStatusMsg('Setting to draft...');
    try {
      await api.draftAccountMove(id);
      setStatusMsg('Invoice set to draft');
      fetchInvoices();
    } catch (e) {
      setStatusMsg('Error: ' + e.message);
    }
    setLogs(api.getLogs());
  };

  const deleteInvoice = async (id) => {
    if (!window.confirm('Delete invoice ' + id + ' ?')) return;
    setStatusMsg('Attempting safe delete...');
    try {
      if (api.safeDeleteAccountMove) {
        const res = await api.safeDeleteAccountMove(id);
        setRawResult(res);
        setStatusMsg('Safe-delete result: ' + (res.unlinkAttempt?.success ? 'deleted' : 'failed'));
      } else {
        await api.deleteAccountMove(id);
        setStatusMsg('Invoice deleted');
      }
      fetchInvoices();
    } catch (e) {
      setStatusMsg('Error: ' + e.message);
    }
    setLogs(api.getLogs());
  };

  const fetchOrder = async (id) => {
    setStatusMsg('Loading order ' + id + '...');
    try {
      const res = await api.getSalesOrder(id);
      setRawResult(res);
      setStatusMsg('Loaded order');
    } catch (e) {
      setStatusMsg('Error: ' + e.message);
    }
    setLogs(api.getLogs());
  };

  const createPartner = async () => {
    const name = prompt('Partner name');
    if (!name) return;
    setStatusMsg('Creating partner...');
    try {
      const res = await api.createPartner({ name });
      setStatusMsg('Partner created: ' + res);
      fetchPartners();
    } catch (e) {
      setStatusMsg('Error: ' + e.message);
    }
    setLogs(api.getLogs());
  };

  const deletePartner = async (p) => {
    if (!window.confirm('Delete partner ' + p.name + ' (id=' + p.id + ')?')) return;
    setStatusMsg('Deleting partner...');
    try {
      await api.execute('res.partner', 'unlink', [[p.id]]);
      setStatusMsg('Partner deleted');
      fetchPartners();
    } catch (e) {
      setStatusMsg('Error: ' + e.message);
    }
    setLogs(api.getLogs());
  };

  const createProduct = async () => {
    const name = prompt('Product name');
    if (!name) return;
    setStatusMsg('Creating product...');
    try {
      const res = await api.searchProducts(name, 1);
      // naive create via execute (product.product create requires many fields, prefer product.template)
      const createRes = await api.execute('product.product', 'create', [{ name }]);
      setStatusMsg('Product create result: ' + String(createRes));
      fetchProducts();
    } catch (e) {
      setStatusMsg('Error: ' + e.message);
    }
    setLogs(api.getLogs());
  };

  const deleteProduct = async (p) => {
    if (!window.confirm('Delete product ' + p.name + ' (id=' + p.id + ')?')) return;
    setStatusMsg('Deleting product...');
    try {
      await api.execute('product.product', 'unlink', [[p.id]]);
      setStatusMsg('Product deleted');
      fetchProducts();
    } catch (e) {
      setStatusMsg('Error: ' + e.message);
    }
    setLogs(api.getLogs());
  };

  const createSaleOrder = async () => {
    const partnerId = prompt('Partner ID for order');
    if (!partnerId) return;
    setStatusMsg('Creating sale order...');
    try {
      const id = await api.createSalesOrder({ partner_id: parseInt(partnerId, 10) });
      setStatusMsg('Sale order created: ' + id);
      fetchSales();
    } catch (e) {
      setStatusMsg('Error: ' + e.message);
    }
    setLogs(api.getLogs());
  };

  const createOrderLine = async () => {
    const orderId = prompt('Order ID');
    const productId = prompt('Product ID');
    const qty = prompt('Quantity (default 1)') || '1';
    if (!orderId || !productId) return;
    setStatusMsg('Creating order line...');
    try {
      const id = await api.createOrderLine(parseInt(orderId, 10), parseInt(productId, 10), parseFloat(qty));
      setStatusMsg('Order line created: ' + id);
      setLogs(api.getLogs());
      fetchOrderLines();
    } catch (e) {
      setStatusMsg('Error: ' + e.message);
    }
  };

  const fetchOrderLines = async () => {
    setStatusMsg('Loading order lines...');
    try {
      // fetch many lines (be cautious on very large DBs)
      const res = await api.execute('sale.order.line', 'search_read', [[]], { fields: ['id', 'order_id', 'product_id', 'product_uom_qty', 'price_unit'], limit: 1000 });
      setOrderLines(res || []);
      setStatusMsg('Loaded order lines');
    } catch (e) {
      setStatusMsg('Error: ' + e.message);
    }
    setLogs(api.getLogs());
  };

  const deleteOrderLine = async (line) => {
    if (!window.confirm('Delete order line id=' + line.id + ' ?')) return;
    setStatusMsg('Deleting order line...');
    try {
      await api.deleteOrderLine(line.id);
      setStatusMsg('Order line deleted');
      fetchOrderLines();
    } catch (e) {
      setStatusMsg('Error: ' + e.message);
    }
    setLogs(api.getLogs());
  };

  const openEditOrderLine = (line) => setOrderLineModal({ open: true, line: { ...line } });
  const closeEditOrderLine = () => setOrderLineModal({ open: false, line: null });
  const saveOrderLine = async (line) => {
    setStatusMsg('Saving order line...');
    try {
      await api.execute('sale.order.line', 'write', [[line.id], { product_uom_qty: parseFloat(line.product_uom_qty), price_unit: parseFloat(line.price_unit) }]);
      setStatusMsg('Order line updated');
      closeEditOrderLine();
      fetchOrderLines();
    } catch (e) {
      setStatusMsg('Error: ' + e.message);
    }
    setLogs(api.getLogs());
  };

  const rawExecute = async () => {
    const model = prompt('Model name (e.g., res.partner)');
    const method = prompt('Method (e.g., search_read)');
    if (!model || !method) return;
    const argsText = prompt('Args as JSON array (e.g., [] or [["name","ilike","John"]])', '[]');
    const kwargsText = prompt('Kwargs as JSON object (e.g., {"fields":["name"]})', '{}');
    let args, kwargs;
    try {
      args = JSON.parse(argsText);
      kwargs = JSON.parse(kwargsText);
    } catch (e) {
      alert('Invalid JSON');
      return;
    }
    setStatusMsg('Executing...');
    try {
      const res = await api.execute(model, method, args, kwargs);
      setRawResult(res);
      setStatusMsg('Execute successful');
    } catch (e) {
      setStatusMsg('Error: ' + e.message);
    }
    setLogs(api.getLogs());
  };

  const doDeleteAll = async () => {
    if (!confirmDeleteAll) {
      alert('Please check the confirmation checkbox to enable mass delete');
      return;
    }
    const models = modelsToDelete.split(',').map(m => m.trim()).filter(Boolean);
    if (!models.length) return alert('No models provided');
    if (!window.confirm('This will attempt to delete records from: ' + models.join(', ') + '\nAre you sure?')) return;
    setStatusMsg('Deleting...');
    try {
      const res = await api.deleteAllData(models, true);
      setRawResult(res);
      setStatusMsg('Delete completed');
    } catch (e) {
      setStatusMsg('Error: ' + e.message);
    }
    setLogs(api.getLogs());
  };

  const refreshLogs = () => setLogs(api.getLogs());
  const clearLogs = () => { api.clearLogs(); refreshLogs(); };

  return (
    <div style={{ display: 'grid', gridTemplateColumns: '1fr 420px', gap: 20 }}>
      <div>
        <section style={cardStyle}>
          <h2 style={{ marginTop: 0 }}>Authentication</h2>
          <div style={{ display: 'flex', gap: 8, marginBottom: 8 }}>
            <input value={auth.db} onChange={(e) => setAuth(prev => ({ ...prev, db: e.target.value }))} placeholder="DB" style={{ padding: 8, borderRadius: 8, border: '1px solid #e6e9ef' }} />
            <input value={auth.username} onChange={(e) => setAuth(prev => ({ ...prev, username: e.target.value }))} placeholder="Username" style={{ padding: 8, borderRadius: 8, border: '1px solid #e6e9ef' }} />
            <input type="password" value={auth.password} onChange={(e) => setAuth(prev => ({ ...prev, password: e.target.value }))} placeholder="Password" style={{ padding: 8, borderRadius: 8, border: '1px solid #e6e9ef' }} />
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
            <button onClick={doAuth} style={{ padding: '8px 12px', borderRadius: 8, background: '#667eea', color: 'white', border: 'none' }}>Login</button>
            <button onClick={doLogout} style={{ padding: '8px 12px', borderRadius: 8 }}>Logout</button>
            <div style={{ marginLeft: 'auto', color: '#666', alignSelf: 'center' }}>Status: {statusMsg} {isAuth ? '(authenticated)' : ''}</div>
          </div>
        </section>

        <section style={cardStyle}>
          <h2 style={{ marginTop: 0 }}>Users</h2>
          <div style={{ display: 'flex', gap: 8, marginBottom: 12 }}>
            <button onClick={fetchUsers} disabled={!isAuth || !roles.isAdmin} style={{ padding: '8px 12px', borderRadius: 8 }}>Refresh</button>
            <button onClick={openCreateUser} disabled={!isAuth || !roles.isAdmin} style={{ padding: '8px 12px', borderRadius: 8, background: '#4caf50', color: 'white', border: 'none' }}>New User</button>
          </div>
          <div style={{ maxHeight: 260, overflow: 'auto', borderTop: '1px solid #f1f3f6', paddingTop: 8 }}>
            {users.length === 0 ? <div style={{ color: '#999' }}>No users loaded</div> : users.map(u => (
              <div key={u.id} style={{ padding: '10px', borderBottom: '1px solid #f6f8fb', display: 'flex', alignItems: 'center', gap: 12 }}>
                <div style={{ flex: 1 }}><strong>{u.name}</strong> <div style={{ color: '#777', fontSize: 13 }}>{u.login || u.email || `id:${u.id}`}</div></div>
                <div style={{ display: 'flex', gap: 8 }}>
                  <button onClick={() => openEditUser(u)} disabled={!isAuth || !roles.isAdmin} style={{ padding: '6px 10px', borderRadius: 8 }}>Edit</button>
                  <button onClick={() => deleteUser(u)} disabled={!isAuth || !roles.isAdmin} style={{ padding: '6px 10px', borderRadius: 8, background: '#e53935', color: 'white', border: 'none' }}>Delete</button>
                </div>
              </div>
            ))}
          </div>
        </section>

        <section style={cardStyle}>
          <h2 style={{ marginTop: 0 }}>Partners</h2>
          <div style={{ display: 'flex', gap: 8, marginBottom: 8 }}>
            <button onClick={fetchPartners} disabled={!isAuth || !(roles.isAdmin || roles.isSales)} style={{ padding: '8px 12px', borderRadius: 8 }}>Refresh</button>
            <button onClick={createPartner} disabled={!isAuth || !(roles.isAdmin || roles.isSales)} style={{ padding: '8px 12px', borderRadius: 8, background: '#4caf50', color: 'white', border: 'none' }}>New Partner</button>
          </div>
          <div style={{ maxHeight: 180, overflow: 'auto', borderTop: '1px solid #f1f3f6', paddingTop: 8 }}>
            {partners.length === 0 ? <div style={{ color: '#999' }}>No partners loaded</div> : partners.map(p => (
              <div key={p.id} style={{ padding: '8px 0', borderBottom: '1px solid #f6f8fb', display: 'flex', alignItems: 'center' }}>
                <div style={{ flex: 1 }}>{p.id} — {p.name} {p.email ? `(${p.email})` : ''}</div>
                <div>
                  <button onClick={() => deletePartner(p)} disabled={!isAuth || !roles.isAdmin} style={{ padding: '6px 10px', borderRadius: 8, background: '#e53935', color: 'white', border: 'none' }}>Delete</button>
                </div>
              </div>
            ))}
          </div>
        </section>

        <section style={cardStyle}>
          <h2 style={{ marginTop: 0 }}>Products</h2>
          <div style={{ display: 'flex', gap: 8, marginBottom: 8 }}>
            <button onClick={fetchProducts} disabled={!isAuth || !(roles.isAdmin || roles.isWarehouse)} style={{ padding: '8px 12px', borderRadius: 8 }}>Refresh</button>
            <button onClick={createProduct} disabled={!isAuth || !(roles.isAdmin || roles.isWarehouse)} style={{ padding: '8px 12px', borderRadius: 8, background: '#4caf50', color: 'white', border: 'none' }}>New Product</button>
          </div>
          <div style={{ maxHeight: 180, overflow: 'auto', borderTop: '1px solid #f1f3f6', paddingTop: 8 }}>
            {products.length === 0 ? <div style={{ color: '#999' }}>No products loaded</div> : products.map(p => (
              <div key={p.id} style={{ padding: '8px 0', borderBottom: '1px solid #f6f8fb', display: 'flex', alignItems: 'center' }}>
                <div style={{ flex: 1 }}>{p.id} — {p.name} — ${p.list_price}</div>
                <div>
                  <button onClick={() => deleteProduct(p)} disabled={!isAuth || !(roles.isAdmin || roles.isWarehouse)} style={{ padding: '6px 10px', borderRadius: 8, background: '#e53935', color: 'white', border: 'none' }}>Delete</button>
                </div>
              </div>
            ))}
          </div>
        </section>

        <section style={cardStyle}>
          <h2 style={{ marginTop: 0 }}>Invoices / Accounting</h2>
          <div style={{ display: 'flex', gap: 8, marginBottom: 8 }}>
            <button onClick={fetchInvoices} disabled={!isAuth || !(roles.isAdmin || roles.isAccountant)} style={{ padding: '8px 12px', borderRadius: 8 }}>Refresh</button>
          </div>
          <div style={{ maxHeight: 220, overflow: 'auto', borderTop: '1px solid #f1f3f6', paddingTop: 8 }}>
            {invoices.length === 0 ? <div style={{ color: '#999' }}>No invoices loaded</div> : invoices.map(inv => (
              <div key={inv.id} style={{ padding: '8px 0', borderBottom: '1px solid #f6f8fb', display: 'flex', alignItems: 'center' }}>
                <div style={{ flex: 1 }}><strong>{inv.name}</strong> — {inv.partner_id?.[1]} — {inv.invoice_date || ''} — ${inv.amount_total}</div>
                <div style={{ display: 'flex', gap: 8 }}>
                  <button onClick={() => viewInvoice(inv.id)} style={{ padding: '6px 10px', borderRadius: 8 }}>View</button>
                  <button onClick={() => postInvoice(inv.id)} disabled={!isAuth || !(roles.isAdmin || roles.isAccountant)} style={{ padding: '6px 10px', borderRadius: 8, background: '#4caf50', color: 'white', border: 'none' }}>Post</button>
                  <button onClick={() => draftInvoice(inv.id)} disabled={!isAuth || !(roles.isAdmin || roles.isAccountant)} style={{ padding: '6px 10px', borderRadius: 8 }}>Draft</button>
                  <button onClick={() => deleteInvoice(inv.id)} disabled={!isAuth || !(roles.isAdmin || roles.isAccountant)} style={{ padding: '6px 10px', borderRadius: 8, background: '#e53935', color: 'white', border: 'none' }}>Delete</button>
                </div>
              </div>
            ))}
          </div>
        </section>

        <section style={cardStyle}>
          <h2 style={{ marginTop: 0 }}>Sales Orders</h2>
          <div style={{ display: 'flex', gap: 8, marginBottom: 8 }}>
            <button onClick={fetchSales} disabled={!isAuth || !(roles.isAdmin || roles.isSales)} style={{ padding: '8px 12px', borderRadius: 8 }}>Refresh</button>
            <button onClick={createSaleOrder} disabled={!isAuth || !(roles.isAdmin || roles.isSales)} style={{ padding: '8px 12px', borderRadius: 8, background: '#4caf50', color: 'white', border: 'none' }}>New Sale</button>
          </div>
          <div style={{ maxHeight: 180, overflow: 'auto', borderTop: '1px solid #f1f3f6', paddingTop: 8 }}>
            {sales.length === 0 ? <div style={{ color: '#999' }}>No sales loaded</div> : sales.map(s => (
              <div key={s.id} style={{ padding: '8px 0', borderBottom: '1px solid #f6f8fb' }}>{s.id} — {s.name} — {s.partner_id?.[1]} — ${s.amount_total}</div>
            ))}
          </div>
        </section>

        <section style={cardStyle}>
          <h2 style={{ marginTop: 0 }}>Order Lines</h2>
          <div style={{ display: 'flex', gap: 8, marginBottom: 8 }}>
            <button onClick={fetchOrderLines} disabled={!isAuth || !(roles.isAdmin || roles.isWarehouse || roles.isSales)} style={{ padding: '8px 12px', borderRadius: 8 }}>Refresh Lines</button>
            <button onClick={createOrderLine} disabled={!isAuth || !(roles.isAdmin || roles.isSales || roles.isWarehouse)} style={{ padding: '8px 12px', borderRadius: 8 }}>Create Order Line</button>
          </div>
          <div style={{ maxHeight: 220, overflow: 'auto', borderTop: '1px solid #f1f3f6', paddingTop: 8 }}>
            {orderLines.length === 0 ? <div style={{ color: '#999' }}>No order lines loaded</div> : orderLines.map(l => (
              <div key={l.id} style={{ padding: '8px 0', borderBottom: '1px solid #f6f8fb', display: 'flex', alignItems: 'center' }}>
                <div style={{ flex: 1 }}><strong>#{l.id}</strong> — Order: {l.order_id?.[1] || l.order_id} — Product: {l.product_id?.[1] || l.product_id} — Qty: {l.product_uom_qty} — Price: ${l.price_unit}</div>
                <div style={{ display: 'flex', gap: 8 }}>
                  <button onClick={() => openEditOrderLine(l)} disabled={!isAuth || !(roles.isAdmin || roles.isWarehouse)} style={{ padding: '6px 10px', borderRadius: 8 }}>Edit</button>
                  <button onClick={() => deleteOrderLine(l)} disabled={!isAuth || !(roles.isAdmin || roles.isWarehouse)} style={{ padding: '6px 10px', borderRadius: 8, background: '#e53935', color: 'white', border: 'none' }}>Delete</button>
                </div>
              </div>
            ))}
          </div>
        </section>

        <section style={cardStyle}>
          <h2 style={{ marginTop: 0 }}>Raw Execute</h2>
          <div style={{ display: 'flex', gap: 8, marginBottom: 8 }}>
            <button onClick={rawExecute} style={{ padding: '8px 12px', borderRadius: 8 }}>Execute</button>
          </div>
          <pre style={{ maxHeight: 220, overflow: 'auto', background: '#fafafa', padding: 8, borderRadius: 6 }}>{rawResult ? JSON.stringify(rawResult, null, 2) : 'No result'}</pre>
        </section>

        <section style={cardStyle}>
          <h2 style={{ marginTop: 0 }}>Danger Zone — Mass Delete</h2>
          <div style={{ display: 'flex', gap: 8, marginBottom: 8 }}>
            <input value={modelsToDelete} onChange={(e) => setModelsToDelete(e.target.value)} style={{ width: '100%', padding: 8, borderRadius: 8, border: '1px solid #e6e9ef' }} />
          </div>
          <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginBottom: 8 }}>
            <input type="checkbox" checked={confirmDeleteAll} onChange={(e) => setConfirmDeleteAll(e.target.checked)} />
            <div style={{ color: '#b71c1c' }}>I understand this is destructive</div>
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
            <button onClick={doDeleteAll} style={{ background: '#b71c1c', color: 'white', padding: '8px 12px', borderRadius: 8 }}>Delete All</button>
          </div>
        </section>
      </div>

      <aside>
        <section style={cardStyle}>
          <h3 style={{ marginTop: 0 }}>API Logs</h3>
          <div style={{ display: 'flex', gap: 8, marginBottom: 8 }}>
            <button onClick={refreshLogs} style={{ padding: '8px 12px', borderRadius: 8 }}>Refresh</button>
            <button onClick={clearLogs} style={{ padding: '8px 12px', borderRadius: 8 }}>Clear</button>
            <button onClick={() => api.setDebug(!api.debug)} style={{ padding: '8px 12px', borderRadius: 8 }}>{api.debug ? 'Disable Debug' : 'Enable Debug'}</button>
          </div>
          <div style={{ maxHeight: '60vh', overflow: 'auto', background: '#0b1220', color: '#dfefff', padding: 8, borderRadius: 6 }}>
            {logs.length === 0 ? <div style={{ color: '#759' }}>No logs</div> : logs.map((l, i) => (
              <div key={i} style={{ marginBottom: 8, borderBottom: '1px solid rgba(255,255,255,0.03)', paddingBottom: 8 }}>
                <div style={{ color: '#9ecbff' }}>{l.time} — {l.type} {l.service ? `${l.service}.${l.method}` : ''}</div>
                <pre style={{ whiteSpace: 'pre-wrap', margin: 0 }}>{JSON.stringify(l.result || l.error || l.args || {}, null, 2)}</pre>
              </div>
            ))}
          </div>
        </section>

        <section style={cardStyle}>
          <h3 style={{ marginTop: 0 }}>Quick Helpers</h3>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <button onClick={fetchUsers} style={{ padding: '8px 12px', borderRadius: 8 }}>Load Users</button>
            <button onClick={fetchPartners} style={{ padding: '8px 12px', borderRadius: 8 }}>Load Partners</button>
            <button onClick={fetchProducts} style={{ padding: '8px 12px', borderRadius: 8 }}>Load Products</button>
            <button onClick={fetchSales} style={{ padding: '8px 12px', borderRadius: 8 }}>Load Sales Orders</button>
            <button onClick={() => { api.clearLogs(); refreshLogs(); }} style={{ padding: '8px 12px', borderRadius: 8 }}>Clear API Logs</button>
          </div>
        </section>
      </aside>

      {/* User Modal */}
      {userModal.open && (
        <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, background: 'rgba(0,0,0,0.45)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 2000 }} onClick={closeUserModal}>
          <div style={{ background: 'white', padding: 20, borderRadius: 12, width: 520 }} onClick={(e) => e.stopPropagation()}>
            <h3 style={{ marginTop: 0 }}>{userModal.mode === 'create' ? 'Create User' : 'Edit User'}</h3>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
              <input placeholder="Name" value={userModal.user.name} onChange={(e) => setUserModal(m => ({ ...m, user: { ...m.user, name: e.target.value } }))} style={{ padding: 8, borderRadius: 8, border: '1px solid #e6e9ef' }} />
              <input placeholder="Login" value={userModal.user.login || ''} onChange={(e) => setUserModal(m => ({ ...m, user: { ...m.user, login: e.target.value } }))} style={{ padding: 8, borderRadius: 8, border: '1px solid #e6e9ef' }} />
              <input placeholder="Email" value={userModal.user.email || ''} onChange={(e) => setUserModal(m => ({ ...m, user: { ...m.user, email: e.target.value } }))} style={{ padding: 8, borderRadius: 8, border: '1px solid #e6e9ef' }} />
              <div />
            </div>
            <div style={{ display: 'flex', gap: 8, marginTop: 12, justifyContent: 'flex-end' }}>
              <button onClick={closeUserModal} style={{ padding: '8px 12px', borderRadius: 8 }}>Cancel</button>
              <button onClick={() => saveUser(userModal.user)} style={{ padding: '8px 12px', borderRadius: 8, background: '#667eea', color: 'white', border: 'none' }}>{userModal.mode === 'create' ? 'Create' : 'Save'}</button>
            </div>
          </div>
        </div>
      )}

      {/* Order Line Modal */}
      {orderLineModal.open && (
        <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, background: 'rgba(0,0,0,0.45)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 2000 }} onClick={closeEditOrderLine}>
          <div style={{ background: 'white', padding: 20, borderRadius: 12, width: 520 }} onClick={(e) => e.stopPropagation()}>
            <h3 style={{ marginTop: 0 }}>Edit Order Line #{orderLineModal.line?.id}</h3>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
              <div>
                <label style={{ display: 'block', color: '#666', fontSize: 13 }}>Quantity</label>
                <input value={orderLineModal.line?.product_uom_qty} onChange={(e) => setOrderLineModal(m => ({ ...m, line: { ...m.line, product_uom_qty: e.target.value } }))} style={{ padding: 8, borderRadius: 8, border: '1px solid #e6e9ef', width: '100%' }} />
              </div>
              <div>
                <label style={{ display: 'block', color: '#666', fontSize: 13 }}>Unit Price</label>
                <input value={orderLineModal.line?.price_unit} onChange={(e) => setOrderLineModal(m => ({ ...m, line: { ...m.line, price_unit: e.target.value } }))} style={{ padding: 8, borderRadius: 8, border: '1px solid #e6e9ef', width: '100%' }} />
              </div>
            </div>
            <div style={{ display: 'flex', gap: 8, marginTop: 12, justifyContent: 'flex-end' }}>
              <button onClick={closeEditOrderLine} style={{ padding: '8px 12px', borderRadius: 8 }}>Cancel</button>
              <button onClick={() => saveOrderLine(orderLineModal.line)} style={{ padding: '8px 12px', borderRadius: 8, background: '#667eea', color: 'white', border: 'none' }}>Save</button>
            </div>
          </div>
        </div>
      )}

      {/* Invoice Modal */}
      {invoiceModal.open && (
        <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, background: 'rgba(0,0,0,0.45)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 2000 }} onClick={() => setInvoiceModal({ open: false, invoice: null })}>
          <div style={{ background: 'white', padding: 20, borderRadius: 12, width: 700, maxHeight: '80vh', overflow: 'auto' }} onClick={(e) => e.stopPropagation()}>
            <h3 style={{ marginTop: 0 }}>Invoice: {invoiceModal.invoice?.name}</h3>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
              <div><strong>Partner</strong><div>{invoiceModal.invoice?.partner_id?.[1]}</div></div>
              <div><strong>Amount</strong><div>${invoiceModal.invoice?.amount_total}</div></div>
              <div><strong>Date</strong><div>{invoiceModal.invoice?.invoice_date}</div></div>
              <div><strong>State</strong><div>{invoiceModal.invoice?.state}</div></div>
              <div style={{ gridColumn: '1 / -1' }}>
                <strong>Lines</strong>
                <pre style={{ background: '#fafafa', padding: 8, borderRadius: 6 }}>{JSON.stringify(invoiceModal.invoice?.invoice_line_ids || [], null, 2)}</pre>
              </div>
            </div>
            <div style={{ display: 'flex', gap: 8, marginTop: 12, justifyContent: 'flex-end' }}>
              <button onClick={() => setInvoiceModal({ open: false, invoice: null })} style={{ padding: '8px 12px', borderRadius: 8 }}>Close</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
