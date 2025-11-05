import React, { useState, useEffect } from 'react';
import { Search, Plus, Edit2, Trash2, X, Save, Loader2, Package } from 'lucide-react';
import { api } from '../services/api';

const PRODUCT_TYPES = [
    { value: 'consu', label: 'Consumable' },
    { value: 'service', label: 'Service' },
    { value: 'product', label: 'Storable Product' },
];

const Products = () => {
  const [products, setProducts] = useState([]);
  const [uoms, setUoms] = useState([]);
  const [loading, setLoading] = useState(false);
  const [authenticated, setAuthenticated] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [showModal, setShowModal] = useState(false);
  const [editingProduct, setEditingProduct] = useState(null);
  
  const [formData, setFormData] = useState({
    name: '',
    list_price: '',
    description_sale: '',
    default_code: '',
    standard_price: '',
    type: 'product',
    uom_id: '',
    uom_po_id: ''
  });
  
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  useEffect(() => {
    const checkAuth = () => {
      const isAuth = api.isAuthenticated();
      console.log('Authentication status:', isAuth);
      setAuthenticated(isAuth);
      
      if (!isAuth) {
        // Redirect to login if not authenticated
        window.location.href = '/login';
      }
    };
    
    checkAuth();
  }, []);

  useEffect(() => {
    if (authenticated) {
      loadProducts();
      loadUOMs();
    }
  }, [authenticated]);

  const loadProducts = async () => {
    try {
      setLoading(true);
      setError('');
      const data = await api.fetchProducts();
      console.log('Loaded products:', data);
      setProducts(Array.isArray(data) ? data : []);
    } catch (err) {
      setError('Failed to load products: ' + err.message);
      console.error('Load products error:', err);
    } finally {
      setLoading(false);
    }
  };

  const loadUOMs = async () => {
    try {
      const data = await api.fetchUOMs();
      console.log('Loaded UoMs:', data);
      setUoms(Array.isArray(data) ? data : []);
    } catch (err) {
      console.error('Failed to load UoMs:', err);
    }
  };

  const handleSearch = async () => {
    if (!searchTerm.trim()) {
      loadProducts();
      return;
    }
    
    try {
      setLoading(true);
      setError('');
      const data = await api.searchProducts(searchTerm);
      setProducts(Array.isArray(data) ? data : []);
    } catch (err) {
      setError('Search failed: ' + err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleClearSearch = () => {
    setSearchTerm('');
    loadProducts();
  };

  const openCreateModal = () => {
    setEditingProduct(null);
    const defaultUomId = uoms.length > 0 ? uoms[0].id : '';
    setFormData({
      name: '',
      list_price: '',
      description_sale: '',
      default_code: '', 
      standard_price: '',
      type: 'product',
      uom_id: defaultUomId,
      uom_po_id: defaultUomId
    });
    setShowModal(true);
    setError('');
    setSuccess('');
  };

  const openEditModal = (product) => {
    setEditingProduct(product);
    setFormData({
      name: product.name || '',
      list_price: product.list_price !== undefined ? product.list_price : '',
      description_sale: product.description_sale || '',
      default_code: product.default_code || '',
      standard_price: product.standard_price !== undefined ? product.standard_price : '',
      type: product.type || 'product',
      uom_id: product.uom_id ? (Array.isArray(product.uom_id) ? product.uom_id[0] : product.uom_id) : '',
      uom_po_id: product.uom_po_id ? (Array.isArray(product.uom_po_id) ? product.uom_po_id[0] : product.uom_po_id) : ''
    });
    setShowModal(true);
    setError('');
    setSuccess('');
  };

  const closeModal = () => {
    setShowModal(false);
    setEditingProduct(null);
    setError('');
    setSuccess('');
  };

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    
    if (!formData.name) {
      setError('Product Name is required.');
      return;
    }
    if (!formData.uom_id) {
      setError('Sales/Inventory UoM is required.');
      return;
    }

    try {
      setLoading(true);
      
      const payload = {
          name: formData.name,
          list_price: parseFloat(formData.list_price) || 0,
          description_sale: formData.description_sale,
          default_code: formData.default_code,
          standard_price: parseFloat(formData.standard_price) || 0,
          type: formData.type,
          uom_id: parseInt(formData.uom_id),
          uom_po_id: formData.uom_po_id ? parseInt(formData.uom_po_id) : parseInt(formData.uom_id)
      };

      if (editingProduct) {
        await api.updateProduct(editingProduct.id, payload);
        setSuccess('Product updated successfully!');
      } else {
        await api.createProduct(payload);
        setSuccess('Product created successfully!');
      }
      
      setTimeout(() => {
        closeModal();
        loadProducts();
      }, 1000);
    } catch (err) {
      const errorMessage = err.message || 'Failed to save product';
      setError(errorMessage);
      console.error('Submit error:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (productId) => {
    if (!window.confirm('Are you sure you want to delete this product?')) {
      return;
    }

    try {
      setLoading(true);
      setError('');
      await api.deleteProduct(productId);
      setSuccess('Product deleted successfully!');
      loadProducts();
      setTimeout(() => setSuccess(''), 3000);
    } catch (err) {
      setError('Failed to delete product: ' + err.message);
      console.error('Delete error:', err);
    } finally {
      setLoading(false);
    }
  };

  const getUomName = (uomData) => {
    if (!uomData) return '-';
    if (Array.isArray(uomData) && uomData.length >= 2) return uomData[1];
    const uom = uoms.find(u => u.id === uomData);
    return uom ? uom.name : '-';
  };

  if (!authenticated && !error) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <Loader2 className="w-8 h-8 animate-spin text-blue-600 mx-auto mb-4" />
          <p className="text-gray-600">Checking authentication...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 p-6">
      <div className="max-w-7xl mx-auto">
        <header className="flex justify-between items-center mb-6">
          <h1 className="text-3xl font-extrabold text-gray-900 flex items-center gap-2">
            <Package className="w-8 h-8 text-blue-600" /> Products Management
          </h1>
          <button
            onClick={openCreateModal}
            disabled={loading}
            className="flex items-center gap-2 bg-blue-600 text-white font-semibold px-4 py-2 rounded-lg shadow-md hover:bg-blue-700 transition-colors disabled:opacity-50"
          >
            <Plus className="w-5 h-5" /> Add Product
          </button>
        </header>

        <div className="mb-6 flex gap-4">
          <div className="flex-grow flex items-center relative">
            <input
              type="text"
              placeholder="Search products by name or reference..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              onKeyPress={(e) => e.key === 'Enter' && handleSearch()}
              className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            />
            <Search className="w-5 h-5 text-gray-400 absolute left-3" />
            {searchTerm && (
              <button
                type="button"
                onClick={handleClearSearch}
                className="absolute right-2 top-1/2 transform -translate-y-1/2 text-gray-500 hover:text-gray-700 p-1"
                title="Clear Search"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
          {searchTerm && (
             <button
                onClick={handleSearch}
                className="bg-gray-200 text-gray-800 font-medium px-4 py-2 rounded-lg hover:bg-gray-300 transition-colors"
              >
                Search
              </button>
          )}
        </div>

        {error && (
          <div className="bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded-lg mb-4">
            {error}
          </div>
        )}
        {success && (
          <div className="bg-green-100 border border-green-400 text-green-700 px-4 py-3 rounded-lg mb-4">
            {success}
          </div>
        )}

        <div className="bg-white rounded-lg shadow-sm overflow-hidden">
          {loading && !showModal ? (
            <div className="flex items-center justify-center py-12">
              <Loader2 className="w-8 h-8 animate-spin text-blue-600" />
            </div>
          ) : products.length === 0 ? (
            <div className="text-center py-12 text-gray-500">
              No products found. Click "Add Product" to create one.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead className="bg-gray-50 border-b border-gray-200">
                  <tr>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">ID</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Name</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Ref</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Type</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Price</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Cost</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Sales UoM</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Purchase UoM</th>
                    <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">Actions</th>
                  </tr>
                </thead>
                <tbody className="bg-white divide-y divide-gray-200">
                  {products.map((product) => (
                    <tr key={product.id} className="hover:bg-gray-50">
                      <td className="px-6 py-4 whitespace-nowrap"><div className="text-sm text-gray-500">#{product.id}</div></td>
                      <td className="px-6 py-4"><div className="text-sm font-medium text-gray-900">{product.name}</div></td>
                      <td className="px-6 py-4"><div className="text-sm text-gray-500">{product.default_code || '-'}</div></td>
                      <td className="px-6 py-4 whitespace-nowrap"><div className="text-sm text-gray-500">{product.type || 'product'}</div></td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="text-sm font-semibold text-green-600">
                          ${product.list_price ? parseFloat(product.list_price).toFixed(2) : '0.00'}
                        </div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="text-sm text-gray-500">
                          ${product.standard_price ? parseFloat(product.standard_price).toFixed(2) : '0.00'}
                        </div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap"><div className="text-sm text-gray-500">{getUomName(product.uom_id)}</div></td>
                      <td className="px-6 py-4 whitespace-nowrap"><div className="text-sm text-gray-500">{getUomName(product.uom_po_id)}</div></td>
                      <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                        <button
                          onClick={() => openEditModal(product)}
                          disabled={loading}
                          className="text-blue-600 hover:text-blue-900 mr-3 disabled:opacity-50"
                          title="Edit"
                        >
                          <Edit2 className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => handleDelete(product.id)}
                          disabled={loading}
                          className="text-red-600 hover:text-red-900 disabled:opacity-50"
                          title="Delete"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {showModal && (
          <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
            <div className="bg-white rounded-lg shadow-xl max-w-2xl w-full max-h-[90vh] overflow-y-auto">
              <div className="sticky top-0 bg-white border-b border-gray-200 px-6 py-4 flex items-center justify-between">
                <h2 className="text-xl font-bold text-gray-800">
                  {editingProduct ? 'Edit Product' : 'Create New Product'}
                </h2>
                <button
                  onClick={closeModal}
                  className="text-gray-400 hover:text-gray-600"
                >
                  <X className="w-6 h-6" />
                </button>
              </div>

              <div className="p-6">
                {error && (
                  <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg mb-4">
                    {error}
                  </div>
                )}
                {success && (
                  <div className="bg-green-50 border border-green-200 text-green-700 px-4 py-3 rounded-lg mb-4">
                    {success}
                  </div>
                )}

                <div className="grid grid-cols-2 gap-4">
                  <div className="col-span-2">
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Product Name <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="text"
                      name="name"
                      value={formData.name}
                      onChange={handleInputChange}
                      placeholder="Enter product name"
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    />
                  </div>
                  
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Internal Reference
                    </label>
                    <input
                      type="text"
                      name="default_code"
                      value={formData.default_code}
                      onChange={handleInputChange}
                      placeholder="e.g., PROD-001"
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    />
                  </div>
                  
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Product Type
                    </label>
                    <select
                      name="type"
                      value={formData.type}
                      onChange={handleInputChange}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    >
                        {PRODUCT_TYPES.map(pType => (
                            <option key={pType.value} value={pType.value}>{pType.label}</option>
                        ))}
                    </select>
                  </div>
                  
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Sales Price
                    </label>
                    <div className="relative">
                      <span className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-500">$</span>
                      <input
                        type="number"
                        name="list_price"
                        value={formData.list_price}
                        onChange={handleInputChange}
                        step="0.01"
                        min="0"
                        placeholder="0.00"
                        className="w-full pl-8 pr-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                      />
                    </div>
                  </div>
                  
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Cost
                    </label>
                    <div className="relative">
                      <span className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-500">$</span>
                      <input
                        type="number"
                        name="standard_price"
                        value={formData.standard_price}
                        onChange={handleInputChange}
                        step="0.01"
                        min="0"
                        placeholder="0.00"
                        className="w-full pl-8 pr-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                      />
                    </div>
                  </div>
                  
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Sales/Inventory UoM <span className="text-red-500">*</span>
                    </label>
                    <select
                      name="uom_id"
                      value={formData.uom_id}
                      onChange={handleInputChange}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    >
                      <option value="">Select UoM</option>
                      {uoms.map(uom => (
                        <option key={uom.id} value={uom.id}>{uom.name}</option>
                      ))}
                    </select>
                  </div>
                  
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Purchase UoM
                    </label>
                    <select
                      name="uom_po_id"
                      value={formData.uom_po_id}
                      onChange={handleInputChange}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    >
                      <option value="">Same as Sales UoM</option>
                      {uoms.map(uom => (
                        <option key={uom.id} value={uom.id}>{uom.name}</option>
                      ))}
                    </select>
                  </div>
                  
                  <div className="col-span-2">
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Sales Description
                    </label>
                    <textarea
                      name="description_sale"
                      value={formData.description_sale}
                      onChange={handleInputChange}
                      rows="4"
                      placeholder="Enter a brief description of the product for customers"
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent resize-none"
                    />
                  </div>
                </div>

                <div className="flex gap-3 mt-6">
                  <button
                    onClick={handleSubmit}
                    disabled={loading}
                    className="flex-1 flex items-center justify-center gap-2 bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 transition-colors disabled:opacity-50"
                  >
                    {loading ? (
                      <>
                        <Loader2 className="w-5 h-5 animate-spin" />
                        Saving...
                      </>
                    ) : (
                      <>
                        <Save className="w-5 h-5" />
                        {editingProduct ? 'Update Product' : 'Create Product'}
                      </>
                    )}
                  </button>
                  <button
                    onClick={closeModal}
                    disabled={loading}
                    className="px-6 py-2 border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors disabled:opacity-50"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default Products;