import React, { useEffect, useState } from 'react';
import { api } from '../services/api';

export default function SalesOrders() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [authenticated, setAuthenticated] = useState(false);
  const [showModal, setShowModal] = useState(false);
  const [customers, setCustomers] = useState([]);
  const [products, setProducts] = useState([]);
  const [loadingDropdowns, setLoadingDropdowns] = useState(false);
  const [selectedCustomer, setSelectedCustomer] = useState('');
  const [orderLines, setOrderLines] = useState([
    { product_id: '', quantity: 1, price_unit: 0, name: '' }
  ]);
  
  // Enhanced stock tracking
  const [stockDetails, setStockDetails] = useState({});
  const [loadingStockDetails, setLoadingStockDetails] = useState(false);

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
      const [customersData, productsData] = await Promise.all([
        api.fetchCustomers(),
        api.fetchProducts()
      ]);
      setCustomers(Array.isArray(customersData) ? customersData : []);
      setProducts(Array.isArray(productsData) ? productsData : []);
    } catch (err) {
      console.error('Failed to load dropdown data:', err);
      setError('Failed to load dropdown data: ' + err.message);
    } finally {
      setLoadingDropdowns(false);
    }
  };

  const loadSalesOrders = async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await api.fetchSalesOrders();
      setItems(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(String(err.message || err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!authenticated) return;
    loadDropdownData();
    loadSalesOrders();
  }, [authenticated]);

  // Load stock details for a specific product across all locations
  const loadStockDetailsForProduct = async (productId) => {
    if (!productId) return;
    
    try {
      // Fetch stock quantities for this product across all locations
      const quantities = await api.getProductQuantities(productId);
      
      // Fetch internal locations to filter against
      const internalLocations = await api.getInternalLocations();
      const internalLocationIds = new Set(internalLocations.map(loc => loc.id));
      
      // Group by location and calculate available quantities
      const locationMap = {};
      
      if (Array.isArray(quantities)) {
        quantities.forEach(quant => {
          const locationId = Array.isArray(quant.location_id) ? quant.location_id[0] : quant.location_id;
          const locationName = Array.isArray(quant.location_id) ? quant.location_id[1] : `Location ${locationId}`;
          
          // Only process internal locations
          if (!internalLocationIds.has(locationId)) {
            return;
          }
          
          if (!locationMap[locationId]) {
            locationMap[locationId] = {
              id: locationId,
              name: locationName,
              available_qty: 0,
              reserved_qty: 0
            };
          }
          
          // Available = quantity - reserved_quantity
          const qty = parseFloat(quant.quantity) || 0;
          const reserved = parseFloat(quant.reserved_quantity) || 0;
          
          locationMap[locationId].available_qty += (qty - reserved);
          locationMap[locationId].reserved_qty += reserved;
        });
      }
      
      // Convert to array and filter locations with stock > 0
      const locations = Object.values(locationMap).filter(loc => loc.available_qty > 0);
      
      setStockDetails(prev => ({
        ...prev,
        [productId]: locations
      }));
    } catch (err) {
      console.error('Failed to load stock details:', err);
      // Set empty array on error
      setStockDetails(prev => ({
        ...prev,
        [productId]: []
      }));
    }
  };

  // Load stock details for all order lines
  const loadAllStockDetails = async () => {
    setLoadingStockDetails(true);
    try {
      const productIds = orderLines
        .map(line => line.product_id)
        .filter(id => id);
      
      const uniqueProductIds = [...new Set(productIds)];
      
      await Promise.all(
        uniqueProductIds.map(productId => loadStockDetailsForProduct(productId))
      );
    } catch (err) {
      console.error('Failed to load stock details:', err);
    } finally {
      setLoadingStockDetails(false);
    }
  };

  const handleAddLine = () => {
    setOrderLines([...orderLines, { product_id: '', quantity: 1, price_unit: 0, name: '' }]);
  };

  const handleRemoveLine = (index) => {
    const newLines = orderLines.filter((_, i) => i !== index);
    setOrderLines(newLines.length > 0 ? newLines : [{ product_id: '', quantity: 1, price_unit: 0, name: '' }]);
  };

  const handleLineChange = async (index, field, value) => {
    const newLines = [...orderLines];
    newLines[index][field] = value;
    
    if (field === 'product_id' && value) {
      const product = products.find(p => p.id === parseInt(value));
      if (product) {
        newLines[index].name = product.name;
        newLines[index].price_unit = product.list_price || 0;
      }
      // Load stock details for this product
      await loadStockDetailsForProduct(value);
    }
    
    setOrderLines(newLines);
  };

  const handleCreateNew = () => {
    setSelectedCustomer('');
    setOrderLines([{ product_id: '', quantity: 1, price_unit: 0, name: '' }]);
    setStockDetails({});
    setShowModal(true);
  };

  // Check total availability across all locations
  const getTotalAvailable = (productId) => {
    const locations = stockDetails[productId] || [];
    return locations.reduce((sum, loc) => sum + loc.available_qty, 0);
  };

  // Validate stock availability
  const validateOrderStock = () => {
    const warnings = [];
    
    orderLines.forEach((line, index) => {
      if (!line.product_id || line.quantity <= 0) return;
      
      const totalAvailable = getTotalAvailable(line.product_id);
      if (line.quantity > totalAvailable) {
        const product = products.find(p => p.id === parseInt(line.product_id));
        warnings.push({
          index,
          product_name: product?.name || 'Unknown Product',
          requested: line.quantity,
          available: totalAvailable
        });
      }
    });
    console.log('Stock validation warnings:', orderLines, warnings);
    
    return warnings;
  };

  const handleSubmit = async () => {
    setLoading(true);
    setError(null);
    try {
      if (!selectedCustomer) throw new Error('Please select a customer');
      const validLines = orderLines.filter(line => line.product_id && line.quantity > 0);
      if (validLines.length === 0) throw new Error('Please add at least one product with valid quantity');
      
      // Validate stock
      const warnings = validateOrderStock();
      
      if (warnings.length > 0) {
        const confirmMsg = warnings.map(w => 
          `${w.product_name}: Requested ${w.requested}, Available ${w.available}`
        ).join('\n');
        
        const proceed = window.confirm(
          `⚠️ INSUFFICIENT STOCK WARNING:\n\n${confirmMsg}\n\nDo you want to proceed anyway? This will create a backorder.`
        );
        
        if (!proceed) {
          setLoading(false);
          return;
        }
      }
      
      console.log('Creating sales order with lines:', validLines);
      await api.createSalesOrder({ 
        partner_id: parseInt(selectedCustomer), 
        order_lines: validLines 
      });
      
      setShowModal(false);
      await loadSalesOrders();
      
    } catch (err) {
      setError('Failed to create sales order: ' + (err.message || err));
    } finally {
      setLoading(false);
    }
  };

  if (!authenticated && !error) return <div style={{ padding: '20px' }}>Authenticating...</div>;

  return (
    <div style={{ padding: '20px', maxWidth: '1400px', margin: '0 auto' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
        <div>
          <h2 style={{ margin: 0 }}>Sales Orders</h2>
          <p style={{ margin: '4px 0 0 0', color: '#666', fontSize: '14px' }}>
            Sell to customers - automatically creates delivery transfers
          </p>
        </div>
        <button onClick={handleCreateNew} disabled={loading} style={{ padding: '10px 20px', backgroundColor: '#2196F3', color: 'white', border: 'none', borderRadius: '4px', cursor: loading ? 'not-allowed' : 'pointer', fontSize: '14px', fontWeight: '500' }}>
          + Create Sales Order
        </button>
      </div>

      {loading && <div style={{ padding: '10px', color: '#666' }}>Loading...</div>}
      {error && <div style={{ color: '#d32f2f', padding: '12px', backgroundColor: '#ffebee', borderRadius: '4px', marginBottom: '20px' }}>Error: {error}</div>}

      {!loading && !error && (
        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', backgroundColor: 'white', boxShadow: '0 1px 3px rgba(0,0,0,0.1)' }}>
            <thead>
              <tr>
                <th style={{ textAlign: 'left', borderBottom: '2px solid #ddd', padding: '12px', backgroundColor: '#f5f5f5', fontWeight: '600' }}>Reference</th>
                <th style={{ textAlign: 'left', borderBottom: '2px solid #ddd', padding: '12px', backgroundColor: '#f5f5f5', fontWeight: '600' }}>Customer</th>
                <th style={{ textAlign: 'left', borderBottom: '2px solid #ddd', padding: '12px', backgroundColor: '#f5f5f5', fontWeight: '600' }}>Date</th>
                <th style={{ textAlign: 'right', borderBottom: '2px solid #ddd', padding: '12px', backgroundColor: '#f5f5f5', fontWeight: '600' }}>Total</th>
                <th style={{ textAlign: 'center', borderBottom: '2px solid #ddd', padding: '12px', backgroundColor: '#f5f5f5', fontWeight: '600' }}>Status</th>
              </tr>
            </thead>
            <tbody>
              {items.length === 0 && (
                <tr>
                  <td colSpan={5} style={{ padding: '20px', textAlign: 'center', color: '#666' }}>No sales orders found</td>
                </tr>
              )}
              {items.map((so) => (
                <tr key={so.id} style={{ borderBottom: '1px solid #eee' }}>
                  <td style={{ padding: '12px' }}>{so.name}</td>
                  <td style={{ padding: '12px' }}>{Array.isArray(so.partner_id) ? so.partner_id[1] : '-'}</td>
                  <td style={{ padding: '12px' }}>{so.date_order ? new Date(so.date_order).toLocaleDateString() : '-'}</td>
                  <td style={{ padding: '12px', textAlign: 'right' }}>${so.amount_total?.toFixed(2) || '0.00'}</td>
                  <td style={{ padding: '12px', textAlign: 'center' }}>
                    <span style={{
                      padding: '4px 12px', borderRadius: '12px', fontSize: '12px', fontWeight: '500',
                      backgroundColor: so.state === 'sale' ? '#e8f5e9' : so.state === 'done' ? '#e3f2fd' : '#fff3e0',
                      color: so.state === 'sale' ? '#2e7d32' : so.state === 'done' ? '#1565c0' : '#e65100'
                    }}>
                      {so.state === 'sale' ? 'Confirmed' : so.state === 'done' ? 'Done' : so.state}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Create Sales Order Modal */}
      {showModal && (
        <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.5)', display: 'flex', justifyContent: 'center', alignItems: 'center', zIndex: 1000 }}>
          <div style={{ backgroundColor: 'white', borderRadius: '8px', padding: '24px', width: '90%', maxWidth: '900px', maxHeight: '90vh', overflowY: 'auto' }}>
            <h3 style={{ marginTop: 0, marginBottom: '20px' }}>Create Sales Order</h3>
            {loadingDropdowns && <div style={{ padding: '10px', color: '#666', marginBottom: '16px' }}>Loading form data...</div>}

            <div style={{ marginBottom: '24px' }}>
              <label style={{ display: 'block', marginBottom: '6px', fontWeight: '500' }}>Customer <span style={{ color: 'red' }}>*</span></label>
              <select value={selectedCustomer} onChange={(e) => setSelectedCustomer(e.target.value)} disabled={loadingDropdowns} style={{ width: '100%', padding: '8px 12px', border: '1px solid #ddd', borderRadius: '4px' }}>
                <option value="">-- Select Customer --</option>
                {customers.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </div>

            <div style={{ marginBottom: '16px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <label style={{ fontWeight: '500' }}>Products <span style={{ color: 'red' }}>*</span></label>
              <button 
                onClick={loadAllStockDetails}
                disabled={loadingStockDetails}
                style={{
                  padding: '6px 12px',
                  backgroundColor: '#9C27B0',
                  color: 'white',
                  border: 'none',
                  borderRadius: '4px',
                  cursor: loadingStockDetails ? 'not-allowed' : 'pointer',
                  fontSize: '12px'
                }}
              >
                {loadingStockDetails ? 'Loading...' : '🔍 Check Stock Availability'}
              </button>
            </div>

            {orderLines.map((line, index) => {
              const product = products.find(p => p.id === parseInt(line.product_id));
              const locations = stockDetails[line.product_id] || [];
              const totalAvailable = getTotalAvailable(line.product_id);
              const isInsufficient = line.product_id && line.quantity > totalAvailable;
              
              return (
                <div key={index} style={{ marginBottom: '16px', padding: '12px', border: '1px solid #ddd', borderRadius: '4px', backgroundColor: '#fafafa' }}>
                  <div style={{ display: 'flex', gap: '8px', alignItems: 'flex-start', marginBottom: '8px' }}>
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
                        style={{ 
                          width: '100%', 
                          padding: '8px 12px', 
                          border: isInsufficient ? '2px solid #f44336' : '1px solid #ddd', 
                          borderRadius: '4px',
                          backgroundColor: isInsufficient ? '#ffebee' : 'white'
                        }} 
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
                      onClick={() => handleRemoveLine(index)} 
                      disabled={orderLines.length === 1} 
                      style={{ padding: '8px 12px', backgroundColor: orderLines.length === 1 ? '#ddd' : '#f44336', color: 'white', border: 'none', borderRadius: '4px', cursor: orderLines.length === 1 ? 'not-allowed' : 'pointer' }}
                    >
                      ✕
                    </button>
                  </div>
                  
                  {/* Stock breakdown by location */}
                  {line.product_id && locations.length > 0 && (
                    <div style={{ fontSize: '12px', marginTop: '8px', padding: '8px', backgroundColor: isInsufficient ? '#ffebee' : '#e8f5e9', borderRadius: '4px' }}>
                      <div style={{ fontWeight: '600', marginBottom: '4px', color: isInsufficient ? '#d32f2f' : '#2e7d32' }}>
                        Total Available: {totalAvailable.toFixed(2)} {isInsufficient && `❌ Need ${(line.quantity - totalAvailable).toFixed(2)} more!`}
                      </div>
                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))', gap: '4px' }}>
                        {locations.map((loc, idx) => (
                          <div key={idx} style={{ fontSize: '11px', color: '#666' }}>
                            📍 {loc.name}: <strong>{loc.available_qty.toFixed(2)}</strong>
                            {loc.reserved_qty > 0 && ` (${loc.reserved_qty.toFixed(2)} reserved)`}
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                  
                  {line.product_id && locations.length === 0 && (
                    <div style={{ fontSize: '12px', marginTop: '8px', padding: '8px', backgroundColor: '#ffebee', borderRadius: '4px', color: '#d32f2f' }}>
                      ⚠️ No stock available for this product
                    </div>
                  )}
                </div>
              );
            })}
            
            <button onClick={handleAddLine} style={{ padding: '8px 16px', backgroundColor: '#2196F3', color: 'white', border: 'none', borderRadius: '4px', cursor: 'pointer', fontSize: '14px', marginTop: '8px' }}>+ Add Product Line</button>

            <div style={{ display: 'flex', gap: '10px', justifyContent: 'flex-end', marginTop: '24px' }}>
              <button onClick={() => setShowModal(false)} disabled={loading} style={{ padding: '10px 20px', backgroundColor: '#757575', color: 'white', border: 'none', borderRadius: '4px' }}>Cancel</button>
              <button 
                onClick={handleSubmit} 
                disabled={loading || loadingDropdowns} 
                style={{ 
                  padding: '10px 20px', 
                  backgroundColor: '#2196F3', 
                  color: 'white', 
                  border: 'none', 
                  borderRadius: '4px', 
                  fontWeight: '500' 
                }}
              >
                {loading ? 'Creating...' : 'Create & Confirm SO'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}