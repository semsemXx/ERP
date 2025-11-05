import React, { useEffect, useState } from 'react';
import { api } from '../services/api'; // NEW: Import the new API client

export default function Quantities() {
  const [items, setItems] = useState([]);
  const [groupedItems, setGroupedItems] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [showModal, setShowModal] = useState(false);
  const [showDetailsModal, setShowDetailsModal] = useState(false);
  const [selectedProductDetails, setSelectedProductDetails] = useState(null);
  const [adjustingItem, setAdjustingItem] = useState(null);
  const [formData, setFormData] = useState({
    product_id: '',
    location_id: '',
    target_quantity: '',
    lot_id: '',
    package_id: '',
    owner_id: ''
  });

  // Dropdown data
  const [products, setProducts] = useState([]);
  const [locations, setLocations] = useState([]);
  const [lots, setLots] = useState([]);
  const [packages, setPackages] = useState([]);
  const [owners, setOwners] = useState([]);
  const [loadingDropdowns, setLoadingDropdowns] = useState(false);

  // Helper function to determine if a location should be treated as internal
  const isInternalLocation = (locationName, locationUsage) => {
    if (!locationName) return false;
    
    const name = typeof locationName === 'string' ? locationName : 
                 (Array.isArray(locationName) ? locationName[1] : String(locationName));
    
    // Check if it's marked as internal OR starts with WH/
    return locationUsage === 'internal' || name.toUpperCase().startsWith('WH/');
  };

  // NEW: Check authentication on mount
  useEffect(() => {
    if (!api.isAuthenticated()) {
      console.warn('Not authenticated, redirecting to login...');
      return;
    }
    
    // Load initial data
    loadData();
    loadDropdownData();
  }, []);

  // NEW: Load quantities data
  const loadData = async () => {
    setLoading(true);
    setError(null);
    try {
      // Fetch all stock quantities
      const data = await api.fetchQuantities();
      console.log('Fetched quantities:', data);
      
      const filteredData = Array.isArray(data) ? data : [];
      setItems(filteredData);
      
      // Group items by product
      const grouped = groupByProduct(filteredData);
      
      // Only show products with non-zero physical stock in main table
      const nonZeroGrouped = grouped.filter(g => Math.abs(g.total_physical_stock) > 0.001);
      setGroupedItems(nonZeroGrouped);
    } catch (err) {
      console.error('Failed to load quantities:', err);
      setError(String(err.message || err));
    } finally {
      setLoading(false);
    }
  };

  // Group quantities by product and calculate total physical stock
  const groupByProduct = (data) => {
    const productMap = {};
    
    data.forEach(quant => {
      const productId = Array.isArray(quant.product_id) ? quant.product_id[0] : quant.product_id;
      const productName = Array.isArray(quant.product_id) ? quant.product_id[1] : quant.product_id;
      const locationName = Array.isArray(quant.location_id) ? quant.location_id[1] : quant.location_id;
      const locationUsage = quant['location_id.usage'];
      
      if (!productMap[productId]) {
        productMap[productId] = {
          product_id: productId,
          product_name: productName,
          total_physical_stock: 0,
          details: []
        };
      }
      
      // Count as internal if usage is 'internal' OR location name starts with 'WH/'
      if (isInternalLocation(locationName, locationUsage)) {
        productMap[productId].total_physical_stock += quant.quantity || 0;
      }
      
      // Store all location details
      productMap[productId].details.push(quant);
    });
    
    return Object.values(productMap);
  };

  // NEW: Load dropdown data using new API
  const loadDropdownData = async () => {
    setLoadingDropdowns(true);
    try {
      // Fetch all dropdown data in parallel
      const [productsData, locationsData, lotsData] = await Promise.all([
        api.fetchProducts(),
        api.getInternalLocations(),
        api.fetchLots()
      ]);
      
      setProducts(Array.isArray(productsData) ? productsData : []);
      setLocations(Array.isArray(locationsData) ? locationsData : []);
      setLots(Array.isArray(lotsData) ? lotsData : []);
      
      // Note: packages and owners endpoints need to be added to backend
      // For now, leaving them empty
      setPackages([]);
      setOwners([]);
    } catch (err) {
      console.error('Failed to load dropdown data:', err);
      setError('Failed to load dropdown data: ' + err.message);
    } finally {
      setLoadingDropdowns(false);
    }
  };

  // NEW: Handle product change
  const handleProductChange = async (e) => {
    const productId = e.target.value;
    setFormData(prev => ({
      ...prev,
      product_id: productId,
      lot_id: ''
    }));

    if (productId) {
      try {
        const filteredLots = await api.fetchLotsByProduct(productId);
        setLots(Array.isArray(filteredLots) ? filteredLots : []);
      } catch (err) {
        console.error('Failed to load lots for product:', err);
      }
    } else {
      loadDropdownData();
    }
  };

  const handleLocationChange = (e) => {
    const locationId = e.target.value;
    setFormData(prev => ({
      ...prev,
      location_id: locationId,
      package_id: ''
    }));
    // Note: Package filtering needs backend support
  };

  const handleShowDetails = (groupedItem) => {
    setSelectedProductDetails(groupedItem);
    setShowDetailsModal(true);
  };

  const handleAdjust = (item) => {
    setAdjustingItem(item);
    
    setFormData({
      product_id: Array.isArray(item.product_id) ? item.product_id[0] : item.product_id || '',
      location_id: Array.isArray(item.location_id) ? item.location_id[0] : item.location_id || '',
      target_quantity: item.quantity || 0,
      lot_id: Array.isArray(item.lot_id) ? item.lot_id[0] : item.lot_id || '',
      package_id: Array.isArray(item.package_id) ? item.package_id[0] : item.package_id || '',
      owner_id: Array.isArray(item.owner_id) ? item.owner_id[0] : item.owner_id || ''
    });
    setShowModal(true);
    setShowDetailsModal(false);
  };

  const handleCreate = () => {
    setAdjustingItem(null);
    setFormData({
      product_id: '',
      location_id: '',
      target_quantity: '',
      lot_id: '',
      package_id: '',
      owner_id: ''
    });
    setShowModal(true);
  };
  
  const handleChange = (e) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value
    });
  };

  // NEW: Submit inventory adjustment via API
  const handleSubmit = async (e) => {
    if (e && e.preventDefault) e.preventDefault();
    setLoading(true);
    setError(null);

    const actionType = adjustingItem ? 'Adjustment' : 'Creation';

    try {
      const payload = {
        product_id: parseInt(formData.product_id),
        location_id: parseInt(formData.location_id),
        quantity: parseFloat(formData.target_quantity),
        lot_id: formData.lot_id ? parseInt(formData.lot_id) : null,
        package_id: formData.package_id ? parseInt(formData.package_id) : null,
        owner_id: formData.owner_id ? parseInt(formData.owner_id) : null,
      };

      if (!payload.product_id || !payload.location_id || isNaN(payload.quantity)) {
        throw new Error("Product, Location, and Quantity must be provided.");
      }
      
      console.log(`Submitting Inventory Adjustment payload:`, payload);

      // NEW: Call the backend API endpoint for inventory adjustment
      // NOTE: This endpoint needs to be added to your backend server
      await api.request('POST', '/stock/inventory-adjustment', payload);
      
      console.log(`${actionType} successful via Inventory Adjustment workflow.`);

      setShowModal(false);
      await loadData();
    } catch (err) {
      console.error('Adjustment failed:', err);
      setError(`${actionType} failed: ` + (err.message || err));
    } finally {
      setLoading(false);
    }
  };

  const getLocationStyle = (locationName, usage) => {
    if (isInternalLocation(locationName, usage)) {
      return { backgroundColor: '#E3F2FD', fontWeight: '500' };
    }
    if (usage === 'supplier' || usage === 'customer') {
      return { backgroundColor: '#FFEEAA', fontWeight: 'bold' };
    }
    if (usage === 'inventory' || usage === 'production') {
      return { backgroundColor: '#D1E7DD', fontStyle: 'italic' };
    }
    return {};
  };

  return (
    <div style={{ padding: '20px', maxWidth: '1400px', margin: '0 auto' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
        <div>
          <h2 style={{ margin: 0 }}>Unified Physical Stock View</h2>
          <p style={{ margin: '4px 0 0 0', color: '#666', fontSize: '14px' }}>
            Showing physical stock from internal locations and WH/* locations
          </p>
        </div>
        
        <div style={{ display: 'flex', gap: '10px' }}>
          <button
            onClick={loadData}
            disabled={loading}
            style={{
              padding: '10px 20px',
              backgroundColor: '#007BFF',
              color: 'white',
              border: 'none',
              borderRadius: '4px',
              cursor: loading ? 'not-allowed' : 'pointer',
              fontSize: '14px',
              fontWeight: '500',
            }}
          >
            {loading ? 'Refreshing...' : 'Manual Reload'}
          </button>

          <button
            onClick={handleCreate}
            disabled={loading}
            style={{
              padding: '10px 20px',
              backgroundColor: '#28A745',
              color: 'white',
              border: 'none',
              borderRadius: '4px',
              cursor: loading ? 'not-allowed' : 'pointer',
              fontSize: '14px',
              fontWeight: '500'
            }}
          >
            + New/Adjust Quantity
          </button>
        </div>
      </div>
      
      {loading && <div style={{ padding: '10px', color: '#666' }}>Loading...</div>}
      {error && (
        <div style={{ color: '#d32f2f', padding: '12px', backgroundColor: '#ffebee', borderRadius: '4px', marginBottom: '20px' }}>
          Error: {error}
        </div>
      )}
      
      {!loading && !error && (
        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', backgroundColor: 'white', boxShadow: '0 1px 3px rgba(0,0,0,0.1)' }}>
            <thead>
              <tr>
                <th style={{ textAlign: 'left', borderBottom: '2px solid #ddd', padding: '12px', backgroundColor: '#f5f5f5', fontWeight: '600' }}>Product</th>
                <th style={{ textAlign: 'right', borderBottom: '2px solid #ddd', padding: '12px', backgroundColor: '#f5f5f5', fontWeight: '600' }}>Total Physical Stock</th>
                <th style={{ textAlign: 'center', borderBottom: '2px solid #ddd', padding: '12px', backgroundColor: '#f5f5f5', fontWeight: '600' }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {groupedItems.length === 0 && (
                <tr>
                  <td colSpan={3} style={{ padding: '20px', textAlign: 'center', color: '#666' }}>
                    No stock records found
                  </td>
                </tr>
              )}
              {groupedItems.map((item) => (
                <tr key={item.product_id} style={{ borderBottom: '1px solid #eee', cursor: 'pointer' }} onClick={() => handleShowDetails(item)}>
                  <td style={{ padding: '12px' }}>
                    {item.product_name || '-'}
                  </td>
                  <td style={{ padding: '12px', textAlign: 'right', fontWeight: '600', color: item.total_physical_stock < 0 ? '#E04141' : (item.total_physical_stock === 0 ? '#F9A825' : '#000') }}>
                    {item.total_physical_stock.toFixed(2)}
                  </td>
                  <td style={{ padding: '12px', textAlign: 'center' }}>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        handleShowDetails(item);
                      }}
                      style={{
                        padding: '6px 12px',
                        backgroundColor: '#2196F3',
                        color: 'white',
                        border: 'none',
                        borderRadius: '4px',
                        cursor: 'pointer',
                        fontSize: '13px'
                      }}
                    >
                      View Details
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Details Modal */}
      {showDetailsModal && selectedProductDetails && (
        <div style={{
          position: 'fixed',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          backgroundColor: 'rgba(0,0,0,0.5)',
          display: 'flex',
          justifyContent: 'center',
          alignItems: 'center',
          zIndex: 1000
        }}>
          <div style={{
            backgroundColor: 'white',
            borderRadius: '8px',
            padding: '24px',
            width: '90%',
            maxWidth: '800px',
            maxHeight: '90vh',
            overflowY: 'auto'
          }}>
            <h3 style={{ marginTop: 0, marginBottom: '20px' }}>
              Stock Details: {selectedProductDetails.product_name}
            </h3>
            <p style={{ marginBottom: '20px', fontSize: '16px', fontWeight: '600' }}>
              Total Physical Stock (Internal + WH/*): <span style={{ color: selectedProductDetails.total_physical_stock < 0 ? '#E04141' : '#28A745' }}>
                {selectedProductDetails.total_physical_stock.toFixed(2)}
              </span>
            </p>
            
            <table style={{ width: '100%', borderCollapse: 'collapse', marginBottom: '20px' }}>
              <thead>
                <tr>
                  <th style={{ textAlign: 'left', borderBottom: '2px solid #ddd', padding: '10px', backgroundColor: '#f5f5f5' }}>Location</th>
                  <th style={{ textAlign: 'right', borderBottom: '2px solid #ddd', padding: '10px', backgroundColor: '#f5f5f5' }}>Quantity</th>
                  <th style={{ textAlign: 'left', borderBottom: '2px solid #ddd', padding: '10px', backgroundColor: '#f5f5f5' }}>Lot</th>
                  <th style={{ textAlign: 'center', borderBottom: '2px solid #ddd', padding: '10px', backgroundColor: '#f5f5f5' }}>Action</th>
                </tr>
              </thead>
              <tbody>
                {selectedProductDetails.details.map((q, idx) => {
                  const locationName = Array.isArray(q.location_id) ? q.location_id[1] : q.location_id || '-';
                  const locationUsage = q['location_id.usage'];
                  const isInternal = isInternalLocation(locationName, locationUsage);
                  
                  return (
                    <tr key={idx} style={{ borderBottom: '1px solid #eee' }}>
                      <td style={{ padding: '10px', ...getLocationStyle(locationName, locationUsage) }}>
                        {locationName}
                        {isInternal && !locationUsage?.includes('internal') && (
                          <span style={{ marginLeft: '8px', fontSize: '11px', color: '#1976D2', fontWeight: '500' }}>
                            (WH - counted as internal)
                          </span>
                        )}
                      </td>
                      <td style={{ padding: '10px', textAlign: 'right', fontWeight: '600', color: q.quantity < 0 ? '#E04141' : (q.quantity === 0 ? '#F9A825' : '#000') }}>
                        {q.quantity !== null && q.quantity !== undefined ? q.quantity : 0}
                      </td>
                      <td style={{ padding: '10px' }}>
                        {Array.isArray(q.lot_id) ? q.lot_id[1] : q.lot_id || '-'}
                      </td>
                      <td style={{ padding: '10px', textAlign: 'center' }}>
                        {isInternal || locationUsage === 'customer' ? (
                          <button
                            onClick={() => handleAdjust(q)}
                            style={{
                              padding: '4px 10px',
                              backgroundColor: '#FFC107',
                              color: 'black',
                              border: 'none',
                              borderRadius: '4px',
                              cursor: 'pointer',
                              fontSize: '12px'
                            }}
                          >
                            Adjust
                          </button>
                        ) : (
                          <span style={{ fontSize: '12px', color: '#999' }}>Read-Only</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            
            <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
              <button
                onClick={() => setShowDetailsModal(false)}
                style={{
                  padding: '10px 20px',
                  backgroundColor: '#757575',
                  color: 'white',
                  border: 'none',
                  borderRadius: '4px',
                  cursor: 'pointer',
                  fontSize: '14px'
                }}
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Adjustment/Create Modal */}
      {showModal && (
        <div style={{
          position: 'fixed',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          backgroundColor: 'rgba(0,0,0,0.5)',
          display: 'flex',
          justifyContent: 'center',
          alignItems: 'center',
          zIndex: 1000
        }}>
          <div style={{
            backgroundColor: 'white',
            borderRadius: '8px',
            padding: '24px',
            width: '90%',
            maxWidth: '500px',
            maxHeight: '90vh',
            overflowY: 'auto'
          }}>
            <h3 style={{ marginTop: 0, marginBottom: '20px' }}>
              {adjustingItem ? `Adjust Quantity (Current: ${adjustingItem.quantity})` : 'Create New Stock Quant'}
            </h3>
            
            {loadingDropdowns && (
              <div style={{ padding: '10px', color: '#666', marginBottom: '16px' }}>
                Loading form data...
              </div>
            )}
            
            <div>
              <div style={{ marginBottom: '16px' }}>
                <label style={{ display: 'block', marginBottom: '6px', fontWeight: '500' }}>
                  Product <span style={{ color: 'red' }}>*</span>
                </label>
                <select
                  name="product_id"
                  value={formData.product_id}
                  onChange={handleProductChange}
                  required
                  disabled={!!adjustingItem || loadingDropdowns}
                  style={{
                    width: '100%',
                    padding: '8px 12px',
                    border: '1px solid #ddd',
                    borderRadius: '4px',
                    fontSize: '14px',
                    boxSizing: 'border-box',
                    backgroundColor: (!!adjustingItem || loadingDropdowns) ? '#f5f5f5' : 'white',
                    cursor: (!!adjustingItem || loadingDropdowns) ? 'not-allowed' : 'pointer'
                  }}
                >
                  <option value="">-- Select a Product --</option>
                  {products.map((product) => (
                    <option key={product.id} value={product.id}>
                      {product.default_code ? `[${product.default_code}] ` : ''}{product.name}
                    </option>
                  ))}
                </select>
              </div>

              <div style={{ marginBottom: '16px' }}>
                <label style={{ display: 'block', marginBottom: '6px', fontWeight: '500' }}>
                  Location <span style={{ color: 'red' }}>*</span>
                </label>
                <select
                  name="location_id"
                  value={formData.location_id}
                  onChange={handleLocationChange}
                  required
                  disabled={!!adjustingItem || loadingDropdowns}
                  style={{
                    width: '100%',
                    padding: '8px 12px',
                    border: '1px solid #ddd',
                    borderRadius: '4px',
                    fontSize: '14px',
                    boxSizing: 'border-box',
                    backgroundColor: (!!adjustingItem || loadingDropdowns) ? '#f5f5f5' : 'white',
                    cursor: (!!adjustingItem || loadingDropdowns) ? 'not-allowed' : 'pointer'
                  }}
                >
                  <option value="">-- Select a Location (Internal/WH) --</option>
                  {locations.map((location) => (
                    <option key={location.id} value={location.id}>
                      {location.complete_name || location.name}
                    </option>
                  ))}
                </select>
              </div>

              <div style={{ marginBottom: '16px' }}>
                <label style={{ display: 'block', marginBottom: '6px', fontWeight: '500' }}>
                  TARGET Quantity (Counted Value) <span style={{ color: 'red' }}>*</span>
                </label>
                <input
                  type="number"
                  step="0.01"
                  name="target_quantity"
                  value={formData.target_quantity}
                  onChange={handleChange}
                  required
                  style={{
                    width: '100%',
                    padding: '8px 12px',
                    border: '1px solid #ddd',
                    borderRadius: '4px',
                    fontSize: '14px',
                    boxSizing: 'border-box'
                  }}
                />
              </div>

              <div style={{ marginBottom: '16px' }}>
                <label style={{ display: 'block', marginBottom: '6px', fontWeight: '500' }}>
                  Lot/Serial Number (Optional)
                </label>
                <select
                  name="lot_id"
                  value={formData.lot_id}
                  onChange={handleChange}
                  disabled={loadingDropdowns}
                  style={{
                    width: '100%',
                    padding: '8px 12px',
                    border: '1px solid #ddd',
                    borderRadius: '4px',
                    fontSize: '14px',
                    boxSizing: 'border-box',
                    backgroundColor: loadingDropdowns ? '#f5f5f5' : 'white',
                    cursor: loadingDropdowns ? 'not-allowed' : 'pointer'
                  }}
                >
                  <option value="">-- No Lot/Serial --</option>
                  {lots.map((lot) => (
                    <option key={lot.id} value={lot.id}>
                      {lot.name} {lot.ref ? `(${lot.ref})` : ''}
                    </option>
                  ))}
                </select>
              </div>

              <div style={{ display: 'flex', gap: '10px', justifyContent: 'flex-end', marginTop: '20px' }}>
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  disabled={loading}
                  style={{
                    padding: '10px 20px',
                    backgroundColor: '#757575',
                    color: 'white',
                    border: 'none',
                    borderRadius: '4px',
                    cursor: loading ? 'not-allowed' : 'pointer',
                    fontSize: '14px'
                  }}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleSubmit}
                  disabled={loading || loadingDropdowns}
                  style={{
                    padding: '10px 20px',
                    backgroundColor: '#007BFF',
                    color: 'white',
                    border: 'none',
                    borderRadius: '4px',
                    cursor: (loading || loadingDropdowns) ? 'not-allowed' : 'pointer',
                    fontSize: '14px',
                    fontWeight: '500'
                  }}
                >
                  {loading ? 'Submitting...' : 'Apply Adjustment'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}