import React, { useEffect, useState } from 'react';
import OdooAPI from '../api/OdooAPI';
const api = new OdooAPI();
export default function StockTransfers() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [authenticated, setAuthenticated] = useState(false);
  const [showModal, setShowModal] = useState(false);
  const [filterType, setFilterType] = useState('all');
  const [selectedTransfer, setSelectedTransfer] = useState(null);
  const [showConfirmModal, setShowConfirmModal] = useState(false);
  const [confirmingTransfer, setConfirmingTransfer] = useState(false);
 
  // Transfer Details Modal
  const [showDetailsModal, setShowDetailsModal] = useState(false);
  const [selectedTransferDetails, setSelectedTransferDetails] = useState(null);
  const [loadingDetails, setLoadingDetails] = useState(false);
 
  // Form Data
  const [formData, setFormData] = useState({
    product_id: '',
    quantity: '',
    source_location_id: '',
    dest_location_id: '',
    lot_id: '',
  });
  // Stock availability info
  const [availableStock, setAvailableStock] = useState(null);
  const [checkingStock, setCheckingStock] = useState(false);
  // Dropdown Data
  const [products, setProducts] = useState([]);
  const [locations, setLocations] = useState([]);
  const [lots, setLots] = useState([]);
  const [loadingDropdowns, setLoadingDropdowns] = useState(false);
  // --- Authentication ---
  useEffect(() => {
    const checkAuth = async () => {
      try {
        await api.authenticate('odoo_db', 'admin', 'admin');
        setAuthenticated(true);
      } catch (err) {
        setError('Authentication failed: ' + err.message);
      }
    };
  
    if (!api.isAuthenticated()) {
      checkAuth();
    } else {
      setAuthenticated(true);
    }
  }, []);
  // --- Load Dropdown Data ---
  const loadDropdownData = async () => {
    setLoadingDropdowns(true);
    try {
      const [productsData, locationsData, lotsData] = await Promise.all([
        api.fetchProducts(),
        api.getInternalLocations(),
        api.fetchLots()
      ]);
    
      setProducts(Array.isArray(productsData) ? productsData : []);
      setLocations(Array.isArray(locationsData) ? locationsData : []);
      setLots(Array.isArray(lotsData) ? lotsData : []);
    } catch (err) {
      console.error('Failed to load dropdown data:', err);
      setError('Failed to load dropdown data: ' + err.message);
    } finally {
      setLoadingDropdowns(false);
    }
  };
  // --- Check Stock Availability ---
  const checkStockAvailability = async () => {
    if (!formData.product_id || !formData.source_location_id) {
      setAvailableStock(null);
      return;
    }
  
    setCheckingStock(true);
    try {
      const stockInfo = await api.validateStockAvailability(
        formData.product_id,
        formData.source_location_id,
        formData.quantity || 0,
        formData.lot_id || null
      );
      setAvailableStock(stockInfo);
    } catch (err) {
      console.error('Failed to check stock:', err);
      setAvailableStock(null);
    } finally {
      setCheckingStock(false);
    }
  };
  // Check stock whenever relevant fields change
  useEffect(() => {
    if (formData.product_id && formData.source_location_id) {
      const timer = setTimeout(() => {
        checkStockAvailability();
      }, 300);
      return () => clearTimeout(timer);
    } else {
      setAvailableStock(null);
    }
  }, [formData.product_id, formData.source_location_id, formData.quantity, formData.lot_id]);
  // --- Load ALL Transfers ---
const loadTransfers = async () => {
  setLoading(true);
  setError(null);
  try {
    let domain = [];
    if (filterType === 'internal') {
      domain = [['picking_type_id', '=', 5], ['origin', '=', false]];
    } else if (filterType === 'receipts') {
      domain = [['picking_type_id', '=', 1]];
    } else if (filterType === 'deliveries') {
      domain = [['picking_type_id', '=', 2]];
    } else if (filterType === 'all') {
      domain = ['|', '|',
        ['picking_type_id', '=', 1],
        ['picking_type_id', '=', 2],
        '&', ['picking_type_id', '=', 5], ['origin', '=', false]
      ];
    }
    
    const data = await api.execute('stock.picking', 'search_read', [domain], {
      fields: ['name', 'location_id', 'location_dest_id', 'state', 'picking_type_id', 'scheduled_date', 'date_done', 'origin', 'partner_id', 'move_line_ids_without_package'],
      limit: 100,
      order: 'id desc'
    });
    
    console.log('Fetched pickings:', data[0]);
    // Fetch detailed move lines for each picking to get actual source locations
    const transfersWithDetails = await Promise.all(
      data.map(async (picking) => {
        try {
          // Get move lines for this picking
          const moveLines = await api.execute('stock.move.line', 'search_read',
            [[['picking_id', '=', picking.id]]],
            {
              fields: ['product_id', 'location_id', 'location_dest_id', 'quantity'],
              order: 'location_id asc',
            }
          );
          
          return {
            ...picking,
            move_lines: moveLines || []
          };
        } catch (err) {
          console.error(`Failed to load move lines for picking ${picking.id}:`, err);
          return {
            ...picking,
            move_lines: []
          };
        }
      })
    );
        console.log('Loaded transfers with move lines:', transfersWithDetails[0]);

    setItems(Array.isArray(transfersWithDetails) ? transfersWithDetails : []);
  } catch (err) {
    setError(String(err.message || err));
  } finally {
    setLoading(false);
  }
};


  useEffect(() => {
    if (!authenticated) return;
    loadDropdownData();
    loadTransfers();
  }, [authenticated, filterType]);
  // --- Confirm Transfer ---
  const handleConfirmTransfer = async (transfer) => {
    setSelectedTransfer(transfer);
    setShowConfirmModal(true);
  };
  const executeConfirmation = async () => {
    if (!selectedTransfer) return;
  
    setConfirmingTransfer(true);
    setError(null);
  
    try {
      const result = await api.execute('stock.picking', 'button_validate', [[selectedTransfer.id]]);
    
      if (result && typeof result === 'object' && result.res_model && result.res_id) {
        const wizardModel = result.res_model;
        const wizardId = result.res_id;
      
        if (wizardModel.includes('stock.sms') || wizardModel.includes('sms')) {
          const smsMethodsToTry = ['send_sms', 'action_send_sms', 'action_confirm', 'action_done', 'process'];
        
          let smsProcessed = false;
          for (const method of smsMethodsToTry) {
            try {
              const smsResult = await api.execute(wizardModel, method, [[wizardId]]);
              smsProcessed = true;
            
              if (smsResult && typeof smsResult === 'object' && smsResult.res_model) {
                if (smsResult.res_model === 'stock.immediate.transfer') {
                  await api.execute('stock.immediate.transfer', 'process', [[smsResult.res_id]]);
                } else if (smsResult.res_model === 'stock.backorder.confirmation') {
                  await api.execute('stock.backorder.confirmation', 'process', [[smsResult.res_id]]);
                }
              }
              break;
            } catch (err) {
              console.log(`SMS method ${method} failed: ${err.message}`);
            }
          }
        
          if (!smsProcessed) {
            throw new Error('Unable to process SMS confirmation wizard. Please confirm manually in Odoo.');
          }
        
          const secondValidation = await api.execute('stock.picking', 'button_validate', [[selectedTransfer.id]]);
        
          if (secondValidation && typeof secondValidation === 'object' && secondValidation.res_model) {
            const nextWizardModel = secondValidation.res_model;
            const nextWizardId = secondValidation.res_id;
          
            if (nextWizardModel === 'stock.immediate.transfer') {
              await api.execute('stock.immediate.transfer', 'process', [[nextWizardId]]);
            } else if (nextWizardModel === 'stock.backorder.confirmation') {
              await api.execute('stock.backorder.confirmation', 'process', [[nextWizardId]]);
            }
          }
        }
        else if (wizardModel === 'stock.immediate.transfer') {
          await api.execute('stock.immediate.transfer', 'process', [[wizardId]]);
        }
        else if (wizardModel === 'stock.backorder.confirmation') {
          await api.execute('stock.backorder.confirmation', 'process', [[wizardId]]);
        }
        else if (wizardModel === 'stock.overprocessed.transfer') {
          await api.execute('stock.overprocessed.transfer', 'action_confirm', [[wizardId]]);
        }
        else {
          const methodsToTry = ['process', 'action_confirm', 'action_done', 'action_apply'];
        
          let processed = false;
          for (const method of methodsToTry) {
            try {
              await api.execute(wizardModel, method, [[wizardId]]);
              processed = true;
              break;
            } catch (err) {
              console.log(`Method ${method} failed: ${err.message}`);
            }
          }
        
          if (!processed) {
            console.warn('Could not process wizard with any known method');
          }
        }
      }
    
      setShowConfirmModal(false);
      setSelectedTransfer(null);
      await loadTransfers();
    } catch (err) {
      console.error('Confirmation error:', err);
      setError('Confirmation failed: ' + (err.message || err));
    } finally {
      setConfirmingTransfer(false);
    }
  };
  // --- View Transfer Details ---
  const handleViewDetails = async (transfer) => {
    setSelectedTransferDetails(null);
    setShowDetailsModal(true);
    setLoadingDetails(true);
   
    try {
      // Get move lines - these show the ACTUAL source locations
      // Using minimal safe fields that exist in all Odoo versions
      const moveLines = await api.execute('stock.move.line', 'search_read',
  [[['picking_id', '=', transfer.id]]],
  {
    fields: ['product_id', 'location_id', 'location_dest_id', 'lot_id', 'quantity'],
    order: 'location_id asc'
  }
);
      console.log('Fetched move lines:', moveLines);
     
      // Try to get quantity field - different versions use different field names
      const moveLinesFull = moveLines;
     
      // Also get the moves for context
      const moves = await api.execute('stock.move', 'search_read',
        [[['picking_id', '=', transfer.id]]],
        { fields: ['product_id', 'product_uom_qty', 'location_id', 'location_dest_id'] }
      );
     
      setSelectedTransferDetails({
        transfer: transfer,
        moves: moves,
        moveLines: moveLinesFull
      });
    } catch (err) {
      console.error('Failed to load transfer details:', err);
      setError('Failed to load details: ' + err.message);
    } finally {
      setLoadingDetails(false);
    }
  };
  // --- Helper Functions ---
  const getTransferTypeLabel = (pickingTypeId) => {
    switch(pickingTypeId) {
      case 1: return 'Receipt';
      case 2: return 'Delivery';
      case 5: return 'Internal';
      default: return 'Transfer';
    }
  };
  const getTransferTypeColor = (pickingTypeId) => {
    switch(pickingTypeId) {
      case 1: return '#4CAF50';
      case 2: return '#2196F3';
      case 5: return '#FF8C00';
      default: return '#757575';
    }
  };
  // --- Form Handlers ---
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
      const lotsData = await api.fetchLots();
      setLots(Array.isArray(lotsData) ? lotsData : []);
    }
  };
  const handleChange = (e) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value
    });
  };
  const handleCreateNew = () => {
    setFormData({
      product_id: '',
      quantity: '',
      source_location_id: '',
      dest_location_id: '',
      lot_id: '',
    });
    setAvailableStock(null);
    setShowModal(true);
  };
  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const payload = {
        product_id: parseInt(formData.product_id),
        quantity: parseFloat(formData.quantity),
        source_location_id: parseInt(formData.source_location_id),
        dest_location_id: parseInt(formData.dest_location_id),
        picking_type_id: 5,
        lot_id: formData.lot_id ? parseInt(formData.lot_id) : false,
      };
      if (!payload.product_id || !payload.source_location_id || !payload.dest_location_id || isNaN(payload.quantity) || payload.quantity <= 0) {
        throw new Error("Product, valid locations, and a positive quantity must be provided.");
      }
      if (payload.source_location_id === payload.dest_location_id) {
        throw new Error("Source and destination locations cannot be the same.");
      }
      await api.createStockTransfer(payload);
    
      setShowModal(false);
      setAvailableStock(null);
      await loadTransfers();
    } catch (err) {
      setError('Transfer failed: ' + (err.message || err));
    } finally {
      setLoading(false);
    }
  };
  const canConfirm = (transfer) => {
    return transfer.state === 'assigned' || transfer.state === 'confirmed';
  };
  const isFormValid = () => {
    return formData.product_id &&
           formData.quantity &&
           parseFloat(formData.quantity) > 0 &&
           formData.source_location_id &&
           formData.dest_location_id &&
           formData.source_location_id !== formData.dest_location_id &&
           availableStock &&
           availableStock.sufficient;
  };
  if (!authenticated && !error) {
    return <div style={{ padding: '20px' }}>Authenticating...</div>;
  }
  return (
    <div style={{ padding: '20px', maxWidth: '1400px', margin: '0 auto' }}>
      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
        <div>
          <h2 style={{ margin: 0 }}>Stock Transfers</h2>
          <p style={{ margin: '4px 0 0 0', color: '#666', fontSize: '14px' }}>
            View all transfers: receipts from POs, deliveries from SOs, and internal movements
          </p>
        </div>
        <button
          onClick={handleCreateNew}
          disabled={loading}
          style={{
            padding: '10px 20px',
            backgroundColor: '#FF8C00',
            color: 'white',
            border: 'none',
            borderRadius: '4px',
            cursor: loading ? 'not-allowed' : 'pointer',
            fontSize: '14px',
            fontWeight: '500'
          }}
        >
          + Create Internal Transfer
        </button>
      </div>
      {/* Filter Tabs */}
      <div style={{ marginBottom: '20px', display: 'flex', gap: '10px' }}>
        {['all', 'receipts', 'deliveries', 'internal'].map(type => (
          <button
            key={type}
            onClick={() => setFilterType(type)}
            style={{
              padding: '8px 16px',
              backgroundColor: filterType === type ? '#2196F3' : '#f5f5f5',
              color: filterType === type ? 'white' : '#333',
              border: 'none',
              borderRadius: '4px',
              cursor: 'pointer',
              fontSize: '14px',
              fontWeight: filterType === type ? '600' : '400',
              textTransform: 'capitalize'
            }}
          >
            {type === 'all' ? 'All Transfers' : type}
          </button>
        ))}
      </div>
      {/* Loading & Error States */}
      {loading && <div style={{ padding: '10px', color: '#666' }}>Loading...</div>}
      {error && (
        <div style={{ color: '#d32f2f', padding: '12px', backgroundColor: '#ffebee', borderRadius: '4px', marginBottom: '20px' }}>
          Error: {error}
        </div>
      )}
      {/* History Table */}
      {!loading && !error && (
        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', backgroundColor: 'white', boxShadow: '0 1px 3px rgba(0,0,0,0.1)' }}>
            <thead>
              <tr>
                <th style={{ textAlign: 'left', borderBottom: '2px solid #ddd', padding: '12px', backgroundColor: '#f5f5f5', fontWeight: '600' }}>Type</th>
                <th style={{ textAlign: 'left', borderBottom: '2px solid #ddd', padding: '12px', backgroundColor: '#f5f5f5', fontWeight: '600' }}>Reference</th>
                <th style={{ textAlign: 'left', borderBottom: '2px solid #ddd', padding: '12px', backgroundColor: '#f5f5f5', fontWeight: '600' }}>Source</th>
                <th style={{ textAlign: 'left', borderBottom: '2px solid #ddd', padding: '12px', backgroundColor: '#f5f5f5', fontWeight: '600' }}>Origin</th>
                <th style={{ textAlign: 'left', borderBottom: '2px solid #ddd', padding: '12px', backgroundColor: '#f5f5f5', fontWeight: '600' }}>Partner</th>
                <th style={{ textAlign: 'left', borderBottom: '2px solid #ddd', padding: '12px', backgroundColor: '#f5f5f5', fontWeight: '600' }}>Destination</th>
                <th style={{ textAlign: 'left', borderBottom: '2px solid #ddd', padding: '12px', backgroundColor: '#f5f5f5', fontWeight: '600' }}>Date</th>
                <th style={{ textAlign: 'center', borderBottom: '2px solid #ddd', padding: '12px', backgroundColor: '#f5f5f5', fontWeight: '600' }}>Status</th>
                <th style={{ textAlign: 'center', borderBottom: '2px solid #ddd', padding: '12px', backgroundColor: '#f5f5f5', fontWeight: '600' }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {items.length === 0 && (
                <tr>
                  <td colSpan={9} style={{ padding: '20px', textAlign: 'center', color: '#666' }}>
                    No transfer records found
                  </td>
                </tr>
              )}
              {items.map((t) => (
                <tr key={t.id} style={{ borderBottom: '1px solid #eee' }}>
                  <td style={{ padding: '12px' }}>
                    <span style={{
                      padding: '4px 8px',
                      borderRadius: '4px',
                      fontSize: '12px',
                      fontWeight: '500',
                      backgroundColor: getTransferTypeColor(t.picking_type_id) + '20',
                      color: getTransferTypeColor(t.picking_type_id)
                    }}>
                      {getTransferTypeLabel(t.picking_type_id)}
                    </span>
                  </td>
                  <td style={{ padding: '12px', fontWeight: '500' }}>{t.name}</td>
                  <td style={{ padding: '12px' }}>
                    {t.move_lines && t.move_lines.length > 0 ? (
                      t.move_lines.length === 1 ? (
                        Array.isArray(t.move_lines[0].location_id) ? t.move_lines[0].location_id[1] : '-'
                      ) : (
                        <div>
                          <div style={{ fontSize: '11px', color: '#666' }}>Multiple:</div>
                          {[...new Set(t.move_lines.map(line => 
                            Array.isArray(line.location_id) ? line.location_id[1] : 'Unknown'
                          ))].map((loc, idx) => (
                            <div key={idx} style={{ fontSize: '11px' }}>📍 {loc}</div>
                          ))}
                        </div>
                      )
                    ) : (
                      Array.isArray(t.location_id) ? t.location_id[1] : '-'
                    )}
                  </td>
                  <td style={{ padding: '12px', fontSize: '13px', color: '#666' }}>
                    {t.origin || '-'}
                  </td>
                  <td style={{ padding: '12px' }}>
                    {Array.isArray(t.partner_id) ? t.partner_id[1] : '-'}
                  </td>
                  <td style={{ padding: '12px' }}>{Array.isArray(t.location_dest_id) ? t.location_dest_id[1] : '-'}</td>
                  <td style={{ padding: '12px' }}>
                    {t.date_done ? new Date(t.date_done).toLocaleDateString() :
                     t.scheduled_date ? new Date(t.scheduled_date).toLocaleDateString() : '-'}
                  </td>
                  <td style={{ padding: '12px', textAlign: 'center' }}>
                    <span style={{
                      padding: '4px 12px',
                      borderRadius: '12px',
                      fontSize: '12px',
                      fontWeight: '500',
                      backgroundColor: t.state === 'done' ? '#e8f5e9' : t.state === 'assigned' ? '#fff3e0' : '#f5f5f5',
                      color: t.state === 'done' ? '#2e7d32' : t.state === 'assigned' ? '#e65100' : '#666',
                      textTransform: 'capitalize'
                    }}>
                      {t.state === 'done' ? 'Completed' : t.state === 'assigned' ? 'Ready' : t.state}
                    </span>
                  </td>
                  <td style={{ padding: '12px', textAlign: 'center' }}>
                    {canConfirm(t) && (
                      <div style={{ display: 'flex', gap: '8px', justifyContent: 'center' }}>
                        <button
                          onClick={() => handleViewDetails(t)}
                          style={{
                            padding: '6px 12px',
                            backgroundColor: '#2196F3',
                            color: 'white',
                            border: 'none',
                            borderRadius: '4px',
                            cursor: 'pointer',
                            fontSize: '12px',
                            fontWeight: '500'
                          }}
                        >
                          View Details
                        </button>
                        <button
                          onClick={() => handleConfirmTransfer(t)}
                          style={{
                            padding: '6px 12px',
                            backgroundColor: '#4CAF50',
                            color: 'white',
                            border: 'none',
                            borderRadius: '4px',
                            cursor: 'pointer',
                            fontSize: '12px',
                            fontWeight: '500'
                          }}
                        >
                          Confirm
                        </button>
                      </div>
                    )}
                    {t.state === 'done' && (
                      <button
                        onClick={() => handleViewDetails(t)}
                        style={{
                          padding: '6px 12px',
                          backgroundColor: '#9E9E9E',
                          color: 'white',
                          border: 'none',
                          borderRadius: '4px',
                          cursor: 'pointer',
                          fontSize: '12px'
                        }}
                      >
                        View Details
                      </button>
                    )}
                    {!canConfirm(t) && t.state !== 'done' && (
                      <span style={{ fontSize: '12px', color: '#999' }}>{t.state}</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {/* Modal for Creating Internal Transfer */}
      {showModal && (
        <div style={{
          position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.5)',
          display: 'flex', justifyContent: 'center', alignItems: 'center', zIndex: 1000
        }}>
          <div style={{ backgroundColor: 'white', borderRadius: '8px', padding: '24px', width: '90%', maxWidth: '600px', maxHeight: '90vh', overflowY: 'auto' }}>
            <h3 style={{ marginTop: 0, marginBottom: '20px' }}>Create Internal Transfer</h3>
            {loadingDropdowns && <div style={{ padding: '10px', color: '#666', marginBottom: '16px' }}>Loading form data...</div>}
            <div>
              {/* Product */}
              <div style={{ marginBottom: '16px' }}>
                <label style={{ display: 'block', marginBottom: '6px', fontWeight: '500' }}>
                  Product <span style={{ color: 'red' }}>*</span>
                </label>
                <select
                  name="product_id"
                  value={formData.product_id}
                  onChange={handleProductChange}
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
              {/* Source Location */}
              <div style={{ marginBottom: '16px' }}>
                <label style={{ display: 'block', marginBottom: '6px', fontWeight: '500' }}>
                  Source Location <span style={{ color: 'red' }}>*</span>
                </label>
                <select
                  name="source_location_id"
                  value={formData.source_location_id}
                  onChange={handleChange}
                  disabled={loadingDropdowns}
                  style={{ width: '100%', padding: '8px 12px', border: '1px solid #ddd', borderRadius: '4px' }}
                >
                  <option value="">-- Select Source Location --</option>
                  {locations.map((loc) => (
                    <option key={loc.id} value={loc.id}>
                      {loc.complete_name}
                    </option>
                  ))}
                </select>
              </div>
              {/* Stock Availability Alert */}
              {checkingStock && (
                <div style={{
                  padding: '12px',
                  marginBottom: '16px',
                  backgroundColor: '#E3F2FD',
                  borderRadius: '4px',
                  fontSize: '14px',
                  color: '#1976D2'
                }}>
                  Checking stock availability...
                </div>
              )}
              {availableStock && !checkingStock && (
                <div style={{
                  padding: '12px',
                  marginBottom: '16px',
                  backgroundColor: availableStock.sufficient ? '#E8F5E9' : '#FFEBEE',
                  borderRadius: '4px',
                  border: `1px solid ${availableStock.sufficient ? '#4CAF50' : '#f44336'}`
                }}>
                  <div style={{ fontWeight: '600', marginBottom: '4px', color: availableStock.sufficient ? '#2e7d32' : '#c62828' }}>
                    {availableStock.sufficient ? '✓ Stock Available' : '✗ Insufficient Stock'}
                  </div>
                  <div style={{ fontSize: '14px', color: '#666' }}>
                    Available: <strong>{availableStock.available.toFixed(2)}</strong>
                    {formData.quantity && ` | Requested: ${parseFloat(formData.quantity).toFixed(2)}`}
                  </div>
                </div>
              )}
              {/* Quantity */}
              <div style={{ marginBottom: '16px' }}>
                <label style={{ display: 'block', marginBottom: '6px', fontWeight: '500' }}>
                  Quantity <span style={{ color: 'red' }}>*</span>
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0.01"
                  name="quantity"
                  value={formData.quantity}
                  onChange={handleChange}
                  style={{
                    width: '100%',
                    padding: '8px 12px',
                    border: '1px solid #ddd',
                    borderRadius: '4px'
                  }}
                />
              </div>
              {/* Destination Location */}
              <div style={{ marginBottom: '16px' }}>
                <label style={{ display: 'block', marginBottom: '6px', fontWeight: '500' }}>
                  Destination Location <span style={{ color: 'red' }}>*</span>
                </label>
                <select
                  name="dest_location_id"
                  value={formData.dest_location_id}
                  onChange={handleChange}
                  disabled={loadingDropdowns}
                  style={{
                    width: '100%',
                    padding: '8px 12px',
                    border: `1px solid ${formData.source_location_id && formData.dest_location_id === formData.source_location_id ? '#f44336' : '#ddd'}`,
                    borderRadius: '4px'
                  }}
                >
                  <option value="">-- Select Destination Location --</option>
                  {locations.map((loc) => (
                    <option key={loc.id} value={loc.id}>
                      {loc.complete_name}
                    </option>
                  ))}
                </select>
                {formData.source_location_id && formData.dest_location_id === formData.source_location_id && (
                  <div style={{ fontSize: '12px', color: '#c62828', marginTop: '4px' }}>
                    Source and destination must be different
                  </div>
                )}
              </div>
              {/* Lot/Serial Number (Optional) */}
              <div style={{ marginBottom: '16px' }}>
                <label style={{ display: 'block', marginBottom: '6px', fontWeight: '500' }}>
                  Lot/Serial Number (Optional)
                </label>
                <select
                  name="lot_id"
                  value={formData.lot_id}
                  onChange={handleChange}
                  disabled={loadingDropdowns || !formData.product_id}
                  style={{
                    width: '100%',
                    padding: '8px 12px',
                    border: '1px solid #ddd',
                    borderRadius: '4px'
                  }}
                >
                  <option value="">-- Select Lot/Serial (Optional) --</option>
                  {lots.map((lot) => (
                    <option key={lot.id} value={lot.id}>
                      {lot.name}
                    </option>
                  ))}
                </select>
              </div>
              {/* Action Buttons */}
              <div style={{ display: 'flex', gap: '10px', justifyContent: 'flex-end' }}>
                <button
                  onClick={() => {
                    setShowModal(false);
                    setAvailableStock(null);
                  }}
                  disabled={loading}
                  style={{
                    padding: '10px 20px',
                    backgroundColor: '#757575',
                    color: 'white',
                    border: 'none',
                    borderRadius: '4px',
                    cursor: loading ? 'not-allowed' : 'pointer'
                  }}
                >
                  Cancel
                </button>
                <button
                  onClick={handleSubmit}
                  disabled={loading || loadingDropdowns || !isFormValid()}
                  style={{
                    padding: '10px 20px',
                    backgroundColor: '#FF8C00',
                    color: 'white',
                    border: 'none',
                    borderRadius: '4px',
                    fontWeight: '500',
                    cursor: (loading || loadingDropdowns || !isFormValid()) ? 'not-allowed' : 'pointer',
                    opacity: (loading || loadingDropdowns || !isFormValid()) ? 0.6 : 1
                  }}
                >
                  {loading ? 'Executing...' : 'Execute Transfer'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
      {/* Confirmation Modal */}
      {showConfirmModal && selectedTransfer && (
        <div style={{
          position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.5)',
          display: 'flex', justifyContent: 'center', alignItems: 'center', zIndex: 1000
        }}>
          <div style={{ backgroundColor: 'white', borderRadius: '8px', padding: '24px', width: '90%', maxWidth: '500px' }}>
            <h3 style={{ marginTop: 0, marginBottom: '16px' }}>Confirm Transfer</h3>
            <p style={{ marginBottom: '20px', color: '#666' }}>
              Are you sure you want to confirm <strong>{selectedTransfer.name}</strong>?
              <br />
              <span style={{ fontSize: '14px' }}>
                Type: {getTransferTypeLabel(selectedTransfer.picking_type_id)}
                {selectedTransfer.origin && ` • Origin: ${selectedTransfer.origin}`}
              </span>
            </p>
            {confirmingTransfer && (
              <div style={{ padding: '10px', marginBottom: '16px', backgroundColor: '#E3F2FD', borderRadius: '4px', color: '#1976D2' }}>
                Processing validation and wizards...
              </div>
            )}
            <div style={{ display: 'flex', gap: '10px', justifyContent: 'flex-end' }}>
              <button
                onClick={() => {
                  setShowConfirmModal(false);
                  setSelectedTransfer(null);
                }}
                disabled={confirmingTransfer}
                style={{
                  padding: '10px 20px',
                  backgroundColor: '#757575',
                  color: 'white',
                  border: 'none',
                  borderRadius: '4px',
                  cursor: confirmingTransfer ? 'not-allowed' : 'pointer'
                }}
              >
                Cancel
              </button>
              <button
                onClick={executeConfirmation}
                disabled={confirmingTransfer}
                style={{
                  padding: '10px 20px',
                  backgroundColor: '#4CAF50',
                  color: 'white',
                  border: 'none',
                  borderRadius: '4px',
                  fontWeight: '500',
                  cursor: confirmingTransfer ? 'not-allowed' : 'pointer',
                  opacity: confirmingTransfer ? 0.6 : 1
                }}
              >
                {confirmingTransfer ? 'Confirming...' : 'Confirm Transfer'}
              </button>
            </div>
          </div>
        </div>
      )}
      {/* Transfer Details Modal */}
      {showDetailsModal && (
        <div style={{
          position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.5)',
          display: 'flex', justifyContent: 'center', alignItems: 'center', zIndex: 1000
        }}>
          <div style={{ backgroundColor: 'white', borderRadius: '8px', padding: '24px', width: '90%', maxWidth: '900px', maxHeight: '90vh', overflowY: 'auto' }}>
            <h3 style={{ marginTop: 0, marginBottom: '16px' }}>Transfer Details - Source Locations</h3>
           
            {loadingDetails && (
              <div style={{ padding: '20px', textAlign: 'center', color: '#666' }}>
                Loading detailed location breakdown...
              </div>
            )}
           
            {!loadingDetails && selectedTransferDetails && (
              <>
                <div style={{ marginBottom: '20px', padding: '12px', backgroundColor: '#f5f5f5', borderRadius: '4px' }}>
                  <div><strong>Reference:</strong> {selectedTransferDetails.transfer.name}</div>
                  <div><strong>Type:</strong> {getTransferTypeLabel(selectedTransferDetails.transfer.picking_type_id)}</div>
                  <div><strong>Status:</strong> <span style={{ textTransform: 'capitalize' }}>{selectedTransferDetails.transfer.state}</span></div>
                  {selectedTransferDetails.transfer.origin && (
                    <div><strong>Origin:</strong> {selectedTransferDetails.transfer.origin}</div>
                  )}
                </div>
                {/* Show Move Lines (Detailed Location Breakdown) */}
                {selectedTransferDetails.moveLines && selectedTransferDetails.moveLines.length > 0 ? (
                  <>
                    <h4 style={{ marginBottom: '12px', color: '#2e7d32' }}>
                      ✓ Actual Source Locations (Reserved Stock):
                    </h4>
                    <table style={{ width: '100%', borderCollapse: 'collapse', marginBottom: '20px' }}>
                      <thead>
                        <tr>
                          <th style={{ textAlign: 'left', borderBottom: '2px solid #ddd', padding: '8px', backgroundColor: '#f5f5f5' }}>Product</th>
                          <th style={{ textAlign: 'left', borderBottom: '2px solid #ddd', padding: '8px', backgroundColor: '#f5f5f5' }}>Source Location</th>
                          <th style={{ textAlign: 'left', borderBottom: '2px solid #ddd', padding: '8px', backgroundColor: '#f5f5f5' }}>Destination</th>
                          <th style={{ textAlign: 'right', borderBottom: '2px solid #ddd', padding: '8px', backgroundColor: '#f5f5f5' }}>Quantity</th>
                          <th style={{ textAlign: 'left', borderBottom: '2px solid #ddd', padding: '8px', backgroundColor: '#f5f5f5' }}>Lot/Serial</th>
                        </tr>
                      </thead>
                      <tbody>
                        {selectedTransferDetails.moveLines.map((line, idx) => (
                          <tr key={idx} style={{ borderBottom: '1px solid #eee' }}>
                            <td style={{ padding: '8px' }}>
                              {Array.isArray(line.product_id) ? line.product_id[1] : 'Unknown'}
                            </td>
                            <td style={{ padding: '8px', fontWeight: '600', color: '#1565c0' }}>
                              📍 {Array.isArray(line.location_id) ? line.location_id[1] : 'Unknown'}
                            </td>
                            <td style={{ padding: '8px' }}>
                              {Array.isArray(line.location_dest_id) ? line.location_dest_id[1] : 'Unknown'}
                            </td>
                            <td style={{ padding: '8px', textAlign: 'right', fontWeight: '600', color: '#2e7d32' }}>
                              {(line.quantity || 0).toFixed(2)}
                            </td>
                            <td style={{ padding: '8px' }}>
                              {line.lot_id ? (Array.isArray(line.lot_id) ? line.lot_id[1] : line.lot_id) : '-'}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </>
                ) : (
                  <div style={{ padding: '20px', backgroundColor: '#fff3e0', borderRadius: '4px', marginBottom: '20px' }}>
                    <strong>⚠️ No detailed location breakdown available</strong>
                    <p style={{ margin: '8px 0 0 0', fontSize: '14px', color: '#666' }}>
                      This transfer hasn't been assigned yet. Stock will be reserved from specific locations when you click "Confirm".
                    </p>
                  </div>
                )}
                {/* Show Moves Summary (Parent Location View) */}
                {selectedTransferDetails.moves && selectedTransferDetails.moves.length > 0 && (
                  <>
                    <h4 style={{ marginBottom: '12px', color: '#666', fontSize: '14px' }}>
                      Summary View (Parent Locations):
                    </h4>
                    <table style={{ width: '100%', borderCollapse: 'collapse', marginBottom: '20px', opacity: 0.7 }}>
                      <thead>
                        <tr>
                          <th style={{ textAlign: 'left', borderBottom: '1px solid #ddd', padding: '6px', fontSize: '12px' }}>Product</th>
                          <th style={{ textAlign: 'left', borderBottom: '1px solid #ddd', padding: '6px', fontSize: '12px' }}>From</th>
                          <th style={{ textAlign: 'left', borderBottom: '1px solid #ddd', padding: '6px', fontSize: '12px' }}>To</th>
                          <th style={{ textAlign: 'right', borderBottom: '1px solid #ddd', padding: '6px', fontSize: '12px' }}>Quantity</th>
                        </tr>
                      </thead>
                      <tbody>
                        {selectedTransferDetails.moveLines.map((line, idx) => (
                          <tr key={idx} style={{ borderBottom: '1px solid #eee' }}>
                            <td style={{ padding: '6px', fontSize: '12px' }}>
                              {Array.isArray(line.product_id) ? line.product_id[1] : 'Unknown'}
                            </td>
                            <td style={{ padding: '6px', fontSize: '12px' }}>
                              {Array.isArray(line.location_id) ? line.location_id[1] : 'Unknown'}
                            </td>
                            <td style={{ padding: '6px', fontSize: '12px' }}>
                              {Array.isArray(line.location_dest_id) ? line.location_dest_id[1] : 'Unknown'}
                            </td>
                            <td style={{ padding: '6px', fontSize: '12px', textAlign: 'right' }}>
                              {(line.quantity || line.reserved_quantity || 0).toFixed(2)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </>
                )}
              </>
            )}
            <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
              <button
                onClick={() => {
                  setShowDetailsModal(false);
                  setSelectedTransferDetails(null);
                }}
                style={{ padding: '10px 20px', backgroundColor: '#2196F3', color: 'white', border: 'none', borderRadius: '4px' }}
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}