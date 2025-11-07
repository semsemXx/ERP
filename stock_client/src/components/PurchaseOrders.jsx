import React, { useEffect, useState } from 'react';
import { api } from '../services/api';

// Helper function to format currency
const formatCurrency = (amount) => {
  return `$${amount?.toFixed(2) || '0.00'}`;
};

// Helper function to format date
const formatDate = (dateString) => {
  if (!dateString) return '-';
  const date = new Date(dateString);
  return date.toLocaleDateString('en-US', { 
    year: 'numeric', 
    month: 'short', 
    day: 'numeric' 
  });
};

// Helper function to format datetime
const formatDateTime = (dateString) => {
  if (!dateString) return '-';
  const date = new Date(dateString);
  return date.toLocaleString('en-US', { 
    year: 'numeric', 
    month: 'short', 
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });
};

export default function PurchaseOrders() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [authenticated, setAuthenticated] = useState(false);
  const [showModal, setShowModal] = useState(false);

  // Dropdown Data
  const [vendors, setVendors] = useState([]);
  const [products, setProducts] = useState([]);
  const [loadingDropdowns, setLoadingDropdowns] = useState(false);

  // Order Form
  const [selectedVendor, setSelectedVendor] = useState('');
  const [orderLines, setOrderLines] = useState([
    { product_id: '', quantity: 1, price_unit: 0, name: '' }
  ]);

  useEffect(() => {
    const checkAuth = async () => {
      try {
        // Check if already authenticated
        if (api.isAuthenticated()) {
          setAuthenticated(true);
        } else {
          // Try to login with default credentials
          await api.login('admin', 'admin');
          setAuthenticated(true);
        }
      } catch (err) {
        setError('Authentication failed: ' + err.message);
      }
    };
    
    checkAuth();
  }, []);

  const loadDropdownData = async () => {
    setLoadingDropdowns(true);
    try {
      const [vendorsData, productsData] = await Promise.all([
        api.fetchVendors(),
        api.fetchProducts()
      ]);
      
      setVendors(Array.isArray(vendorsData) ? vendorsData : []);
      setProducts(Array.isArray(productsData) ? productsData : []);
    } catch (err) {
      console.error('Failed to load dropdown data:', err);
      setError('Failed to load dropdown data: ' + err.message);
    } finally {
      setLoadingDropdowns(false);
    }
  };

const loadPurchaseOrders = async () => {
  setLoading(true);
  setError(null);  
 try {
  // Fetch Purchase Orders - already includes order_lines AND receipts
 const data = await api.fetchPurchaseOrders(100);
  console.log('Fetched purchase orders:', JSON.stringify(data, null, 2));
  const purchaseOrders = Array.isArray(data) ? data : [];
 // Transform the data to match your component's expected format
  const enrichedData = purchaseOrders.map((po) => ({
  ...po,
   lines: Array.isArray(po.order_lines) ? po.order_lines : [],
  // Use the receipt data that's already in the response
   receipt: po.receipt ? {
    name: po.receipt.receipt_name,
    state: po.receipt.receipt_state,
    date_done: po.receipt.receipt_date,
    scheduled_date: po.receipt.receipt_date // fallback to same date
  } : null
  }));
 
  setItems(enrichedData);
 } catch (err) {
  setError(String(err.message || err));
 } finally {
  setLoading(false);
 }
};

  useEffect(() => {
    if (!authenticated) return;
    loadDropdownData();
    loadPurchaseOrders();
  }, [authenticated]);

  const handleAddLine = () => {
    setOrderLines([...orderLines, { product_id: '', quantity: 1, price_unit: 0, name: '' }]);
  };

  const handleRemoveLine = (index) => {
    const newLines = orderLines.filter((_, i) => i !== index);
    setOrderLines(newLines.length > 0 ? newLines : [{ product_id: '', quantity: 1, price_unit: 0, name: '' }]);
  };

  const handleLineChange = (index, field, value) => {
    const newLines = [...orderLines];
    newLines[index][field] = value;
    
    // Auto-fill product name and price when product is selected
    if (field === 'product_id' && value) {
      const product = products.find(p => p.id === parseInt(value));
      if (product) {
        newLines[index].name = product.name;
        newLines[index].price_unit = product.standard_price || 0;
      }
    }
    
    setOrderLines(newLines);
  };

  const handleCreateNew = () => {
    setSelectedVendor('');
    setOrderLines([{ product_id: '', quantity: 1, price_unit: 0, name: '' }]);
    setShowModal(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    try {
      if (!selectedVendor) {
        throw new Error('Please select a vendor');
      }

      const validLines = orderLines.filter(line => line.product_id && line.quantity > 0);
      if (validLines.length === 0) {
        throw new Error('Please add at least one product with valid quantity');
      }

      await api.createPurchaseOrder({
        partner_id: parseInt(selectedVendor),
        order_lines: validLines
      });

      setShowModal(false);
      await loadPurchaseOrders();
    } catch (err) {
      setError('Failed to create purchase order: ' + (err.message || err));
    } finally {
      setLoading(false);
    }
  };

  if (!authenticated && !error) {
    return <div style={{ padding: '20px' }}>Authenticating...</div>;
  }

  return (
    <div style={{ padding: '20px', maxWidth: '1600px', margin: '0 auto' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
        <div>
          <h2 style={{ margin: 0 }}>Purchase Orders</h2>
          <p style={{ margin: '4px 0 0 0', color: '#666', fontSize: '14px' }}>
            Order from vendors - automatically creates receipt transfers
          </p>
        </div>
        <button
          onClick={handleCreateNew}
          disabled={loading}
          style={{
            padding: '10px 20px',
            backgroundColor: '#4CAF50',
            color: 'white',
            border: 'none',
            borderRadius: '4px',
            cursor: loading ? 'not-allowed' : 'pointer',
            fontSize: '14px',
            fontWeight: '500'
          }}
        >
          + Create Purchase Order
        </button>
      </div>

      {loading && <div style={{ padding: '10px', color: '#666' }}>Loading...</div>}
      {error && (
        <div style={{ color: '#d32f2f', padding: '12px', backgroundColor: '#ffebee', borderRadius: '4px', marginBottom: '20px' }}>
          Error: {error}
        </div>
      )}

      {!loading && !error && (
        <div style={{ overflowX: 'auto' }}>
          <table style={{ 
            width: '100%', 
            borderCollapse: 'separate',
            borderSpacing: '0 8px',
            backgroundColor: 'white' 
          }}>
            <thead>
              <tr style={{ boxSizing: 'border-box' }}> 
                <th style={{ textAlign: 'left', borderBottom: '2px solid #ddd', padding: '12px', backgroundColor: '#f5f5f5', fontWeight: '600', width: '15%' }}>Reference / Vendor</th>
                <th style={{ textAlign: 'left', borderBottom: '2px solid #ddd', padding: '12px', backgroundColor: '#f5f5f5', fontWeight: '600', width: '25%' }}>Product Details</th>
                <th style={{ textAlign: 'right', borderBottom: '2px solid #ddd', padding: '12px', backgroundColor: '#f5f5f5', fontWeight: '600', width: '8%' }}>Qty</th>
                <th style={{ textAlign: 'right', borderBottom: '2px solid #ddd', padding: '12px', backgroundColor: '#f5f5f5', fontWeight: '600', width: '10%' }}>Unit Price</th>
                <th style={{ textAlign: 'right', borderBottom: '2px solid #ddd', padding: '12px', backgroundColor: '#f5f5f5', fontWeight: '600', width: '10%' }}>Subtotal</th>
                <th style={{ textAlign: 'center', borderBottom: '2px solid #ddd', padding: '12px', backgroundColor: '#f5f5f5', fontWeight: '600', width: '12%' }}>Status</th>
                <th style={{ textAlign: 'center', borderBottom: '2px solid #ddd', padding: '12px', backgroundColor: '#f5f5f5', fontWeight: '600', width: '10%' }}>Receipt</th>
                <th style={{ textAlign: 'center', borderBottom: '2px solid #ddd', padding: '12px', backgroundColor: '#f5f5f5', fontWeight: '600', width: '10%' }}>Receipt Date</th>
              </tr>
            </thead>
            <tbody>
              {items.length === 0 && (
                <tr>
                  <td colSpan={8} style={{ padding: '20px', textAlign: 'center', color: '#666' }}>
                    No purchase orders found
                  </td>
                </tr>
              )}
              {items.map((po) => (
                <React.Fragment key={po.id}>
                  {po.lines.length === 0 ? (
                    // Fallback row for POs with no lines
                    <tr style={{ borderBottom: '1px solid #eee' }}>
                      <td style={{ padding: '12px', fontWeight: '500' }}>
                        <div><strong>{po.name}</strong></div>
                        <div style={{ fontSize: '13px', color: '#555', marginTop: '4px' }}>
                          {Array.isArray(po.partner_id) ? po.partner_id[1] : '-'}
                        </div>
                        <div style={{ fontSize: '11px', color: '#999', marginTop: '4px' }}>
                          {formatDateTime(po.date_order)}
                        </div>
                      </td>
                      <td colSpan={4} style={{ padding: '12px', color: '#999' }}>No lines found for this PO.</td>
                      <td style={{ padding: '12px', textAlign: 'center' }}>
                        <span style={{
                          padding: '4px 12px', borderRadius: '12px', fontSize: '12px', fontWeight: '500',
                          backgroundColor: po.state === 'purchase' ? '#e8f5e9' : po.state === 'done' ? '#e3f2fd' : '#fff3e0',
                          color: po.state === 'purchase' ? '#2e7d32' : po.state === 'done' ? '#1565c0' : '#e65100'
                        }}>
                          {po.state === 'purchase' ? 'Confirmed' : po.state === 'done' ? 'Done' : po.state}
                        </span>
                        <div style={{ fontWeight: 'bold', marginTop: '8px', fontSize: '14px' }}>
                          {formatCurrency(po.amount_total)}
                        </div>
                      </td>
                      <td style={{ padding: '12px', textAlign: 'center' }}>
                        {po.receipt ? (
                          <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', alignItems: 'center' }}>
                            <span style={{ fontSize: '12px', color: '#666', fontWeight: '500' }}>{po.receipt.name}</span>
                            <span style={{
                              padding: '2px 8px', borderRadius: '8px', fontSize: '11px', fontWeight: '500',
                              backgroundColor: po.receipt.state === 'done' ? '#e8f5e9' : '#fff3e0',
                              color: po.receipt.state === 'done' ? '#2e7d32' : '#e65100'
                            }}>
                              {po.receipt.state === 'done' ? 'Received' : 'Pending'}
                            </span>
                          </div>
                        ) : (
                          <span style={{ fontSize: '12px', color: '#999' }}>No receipt</span>
                        )}
                      </td>
                      <td style={{ padding: '12px', textAlign: 'center', fontSize: '12px', color: '#666' }}>
                        {po.receipt && po.receipt.date_done ? formatDate(po.receipt.date_done) : '-'}
                      </td>
                    </tr>
                  ) : (
                    // Display lines
                    po.lines.map((line, lineIndex) => (
                      <tr 
                        key={`${po.id}-${line.id}`} 
                        style={{ backgroundColor: lineIndex % 2 === 0 ? '#fafafa' : 'white', border: '1px solid #ddd', borderRadius: '4px' }}
                      >
                        {/* Only show PO/Vendor info on the first line */}
                        {lineIndex === 0 && (
                          <td 
                            rowSpan={po.lines.length} 
                            style={{ 
                              padding: '12px', 
                              fontWeight: '500', 
                              verticalAlign: 'top', 
                              borderRight: '1px solid #ddd' 
                            }}
                          >
                            <div style={{ fontSize: '15px', fontWeight: '600', color: '#1976d2' }}>{po.name}</div>
                            <div style={{ fontSize: '14px', color: '#333', marginTop: '6px' }}>
                              {Array.isArray(po.partner_id) ? po.partner_id[1] : '-'}
                            </div>
                            <div style={{ fontSize: '11px', color: '#999', marginTop: '8px' }}>
                              <strong>Order Date:</strong><br/>
                              {formatDateTime(po.date_order)}
                            </div>
                          </td>
                        )}
                        
                        {/* Product Line Details */}
                        <td style={{ padding: '8px 12px', fontSize: '14px' }}>
                          <div style={{ fontWeight: '500', color: '#333' }}>
                            {line.product_id ? (Array.isArray(line.product_id) ? line.product_id[1] : line.name) : line.name}
                          </div>
                        </td>
                        <td style={{ padding: '8px 12px', textAlign: 'right', fontSize: '14px', fontWeight: '600' }}>
                          {line.product_qty}
                        </td>
                        <td style={{ padding: '8px 12px', textAlign: 'right', fontSize: '14px' }}>
                          {formatCurrency(line.price_unit)}
                        </td>
                        <td style={{ padding: '8px 12px', textAlign: 'right', fontSize: '14px', fontWeight: '500' }}>
                          {formatCurrency(line.price_subtotal)}
                        </td>

                        {/* Only show PO Status, Receipt, and Receipt Date on the first line */}
                        {lineIndex === 0 && (
                          <td 
                            rowSpan={po.lines.length} 
                            style={{ 
                              padding: '12px', 
                              textAlign: 'center', 
                              verticalAlign: 'top', 
                              borderLeft: '1px solid #ddd' 
                            }}
                          >
                            <span style={{
                              padding: '4px 12px', borderRadius: '12px', fontSize: '12px', fontWeight: '500',
                              backgroundColor: po.state === 'purchase' ? '#e8f5e9' : po.state === 'done' ? '#e3f2fd' : '#fff3e0',
                              color: po.state === 'purchase' ? '#2e7d32' : po.state === 'done' ? '#1565c0' : '#e65100'
                            }}>
                              {po.state === 'purchase' ? 'Confirmed' : po.state === 'done' ? 'Done' : po.state}
                            </span>
                            <div style={{ fontWeight: 'bold', marginTop: '12px', fontSize: '14px' }}>
                              Total: {formatCurrency(po.amount_total)}
                            </div>
                          </td>
                        )}
                        {lineIndex === 0 && (
                          <td 
                            rowSpan={po.lines.length} 
                            style={{ 
                              padding: '12px', 
                              textAlign: 'center', 
                              verticalAlign: 'top', 
                              borderLeft: '1px solid #ddd' 
                            }}
                          >
                            {po.receipt ? (
                              <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', alignItems: 'center' }}>
                                <span style={{ fontSize: '12px', color: '#666', fontWeight: '500' }}>{po.receipt.name}</span>
                                <span style={{
                                  padding: '2px 8px', borderRadius: '8px', fontSize: '11px', fontWeight: '500',
                                  backgroundColor: po.receipt.state === 'done' ? '#e8f5e9' : '#fff3e0',
                                  color: po.receipt.state === 'done' ? '#2e7d32' : '#e65100'
                                }}>
                                  {po.receipt.state === 'done' ? 'Received' : 'Pending'}
                                </span>
                              </div>
                            ) : (
                              <span style={{ fontSize: '12px', color: '#999' }}>No receipt</span>
                            )}
                          </td>
                        )}
                        {lineIndex === 0 && (
                          <td 
                            rowSpan={po.lines.length} 
                            style={{ 
                              padding: '12px', 
                              textAlign: 'center', 
                              verticalAlign: 'top', 
                              borderLeft: '1px solid #ddd',
                              fontSize: '12px',
                              color: '#666'
                            }}
                          >
                            {po.receipt && po.receipt.date_done ? (
                              <div>
                                <div style={{ fontWeight: '500' }}>{formatDate(po.receipt.date_done)}</div>
                              </div>
                            ) : po.receipt && po.receipt.scheduled_date ? (
                              <div>
                                <div style={{ fontSize: '11px', color: '#999', marginBottom: '2px' }}>Scheduled:</div>
                                <div>{formatDate(po.receipt.scheduled_date)}</div>
                              </div>
                            ) : (
                              '-'
                            )}
                          </td>
                        )}
                      </tr>
                    ))
                  )}
                  {/* Add an empty row for visual separation between POs */}
                  <tr style={{ height: '12px' }}><td colSpan={8}></td></tr> 
                </React.Fragment>
              ))}
            </tbody>
          </table>
        </div>
      )}
      
      {/* Modal for Creating Purchase Order */}
      {showModal && (
        <div style={{
          position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.5)',
          display: 'flex', justifyContent: 'center', alignItems: 'center', zIndex: 1000
        }}>
          <div style={{ backgroundColor: 'white', borderRadius: '8px', padding: '24px', width: '90%', maxWidth: '800px', maxHeight: '90vh', overflowY: 'auto' }}>
            <h3 style={{ marginTop: 0, marginBottom: '20px' }}>Create Purchase Order</h3>

            {loadingDropdowns && <div style={{ padding: '10px', color: '#666', marginBottom: '16px' }}>Loading form data...</div>}

            <div>
              {/* Vendor Selection */}
              <div style={{ marginBottom: '24px' }}>
                <label style={{ display: 'block', marginBottom: '6px', fontWeight: '500' }}>
                  Vendor <span style={{ color: 'red' }}>*</span>
                </label>
                <select
                  value={selectedVendor}
                  onChange={(e) => setSelectedVendor(e.target.value)}
                  disabled={loadingDropdowns}
                  style={{ width: '100%', padding: '8px 12px', border: '1px solid #ddd', borderRadius: '4px' }}
                >
                  <option value="">-- Select Vendor --</option>
                  {vendors.map((v) => (
                    <option key={v.id} value={v.id}>{v.name}</option>
                  ))}
                </select>
              </div>

              {/* Order Lines */}
              <div style={{ marginBottom: '16px' }}>
                <label style={{ display: 'block', marginBottom: '12px', fontWeight: '500' }}>
                  Products <span style={{ color: 'red' }}>*</span>
                </label>

                {orderLines.map((line, index) => (
                  <div key={index} style={{ display: 'flex', gap: '8px', marginBottom: '8px', alignItems: 'flex-start' }}>
                    <div style={{ flex: '2' }}>
                      <select
                        value={line.product_id}
                        onChange={(e) => handleLineChange(index, 'product_id', e.target.value)}
                        disabled={loadingDropdowns}
                        style={{ width: '100%', padding: '8px 12px', border: '1px solid #ddd', borderRadius: '4px' }}
                      >
                        <option value="">-- Select Product --</option>
                        {products.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.default_code ? `[${p.default_code}] ` : ''}{p.name}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div style={{ flex: '0 0 100px' }}>
                      <input
                        type="number"
                        step="0.01"
                        min="0.01"
                        value={line.quantity}
                        onChange={(e) => handleLineChange(index, 'quantity', e.target.value)}
                        placeholder="Qty"
                        style={{ width: '100%', padding: '8px 12px', border: '1px solid #ddd', borderRadius: '4px' }}
                      />
                    </div>
                    <div style={{ flex: '0 0 120px' }}>
                      <input
                        type="number"
                        step="0.01"
                        min="0"
                        value={line.price_unit}
                        onChange={(e) => handleLineChange(index, 'price_unit', e.target.value)}
                        placeholder="Unit Price"
                        style={{ width: '100%', padding: '8px 12px', border: '1px solid #ddd', borderRadius: '4px' }}
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() => handleRemoveLine(index)}
                      disabled={orderLines.length === 1}
                      style={{
                        padding: '8px 12px',
                        backgroundColor: orderLines.length === 1 ? '#ddd' : '#f44336',
                        color: 'white',
                        border: 'none',
                        borderRadius: '4px',
                        cursor: orderLines.length === 1 ? 'not-allowed' : 'pointer'
                      }}
                    >
                      ✕
                    </button>
                  </div>
                ))}

                <button
                  type="button"
                  onClick={handleAddLine}
                  style={{
                    padding: '8px 16px',
                    backgroundColor: '#2196F3',
                    color: 'white',
                    border: 'none',
                    borderRadius: '4px',
                    cursor: 'pointer',
                    fontSize: '14px',
                    marginTop: '8px'
                  }}
                >
                  + Add Product Line
                </button>
              </div>

              {/* Action Buttons */}
              <div style={{ display: 'flex', gap: '10px', justifyContent: 'flex-end', marginTop: '24px' }}>
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  disabled={loading}
                  style={{ padding: '10px 20px', backgroundColor: '#757575', color: 'white', border: 'none', borderRadius: '4px', cursor: 'pointer' }}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleSubmit}
                  disabled={loading || loadingDropdowns}
                  style={{ padding: '10px 20px', backgroundColor: '#4CAF50', color: 'white', border: 'none', borderRadius: '4px', fontWeight: '500', cursor: loading || loadingDropdowns ? 'not-allowed' : 'pointer' }}
                >
                  {loading ? 'Creating...' : 'Create & Confirm PO'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>  
  );
} 