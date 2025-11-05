import React, { useState, useEffect } from 'react';
import { Search, Plus, Edit2, Trash2, X, Save, Loader2, Users, Building2, User } from 'lucide-react';
import { api } from '../services/api';

// Partner types for filtering and display
const PARTNER_TYPES = [
    { value: 'all', label: 'All Partners' },
    { value: 'company', label: 'Companies' },
    { value: 'person', label: 'Individuals' },
    { value: 'customer', label: 'Customers' },
    { value: 'supplier', label: 'Vendors' },
];

const Partners = () => {
    // State Initialization
    const [partners, setPartners] = useState([]);
    const [loading, setLoading] = useState(false);
    const [authenticated, setAuthenticated] = useState(false);
    const [searchTerm, setSearchTerm] = useState('');
    const [filterType, setFilterType] = useState('all');
    const [showModal, setShowModal] = useState(false);
    const [editingPartner, setEditingPartner] = useState(null);
    
    const [formData, setFormData] = useState({
        name: '',
        is_company: false,
        email: '',
        phone: '',
        mobile: '',
        street: '',
        street2: '',
        city: '',
        zip: '',
        country_id: '',
        vat: '',
        website: '',
        customer_rank: 0,
        supplier_rank: 0,
        comment: '',
    });
    
    const [error, setError] = useState('');
    const [success, setSuccess] = useState('');

    // Authentication Check
    useEffect(() => {
        const checkAuth = () => {
            const isAuth = api.isAuthenticated();
            console.log('Authentication status:', isAuth);
            setAuthenticated(isAuth);
            
            if (!isAuth) {
                window.location.href = '/login';
            }
        };
        
        checkAuth();
    }, []);

    useEffect(() => {
        if (authenticated) {
            loadPartners();
        }
    }, [authenticated]);

    // Load Partners
    const loadPartners = async () => {
        try {
            setLoading(true);
            setError('');
            
            // Use the generic query method to fetch partners
            const data = await api.query('res.partner', {
                domain: [],
                fields: [
                    'id', 'name', 'is_company', 'email', 'phone', 'mobile',
                    'street', 'street2', 'city', 'zip', 'country_id', 
                    'vat', 'website', 'customer_rank', 'supplier_rank', 'comment'
                ],
                method: 'search_read'
            });
            
            setPartners(Array.isArray(data.records || data) ? (data.records || data) : []);
        } catch (err) {
            setError('Failed to load partners: ' + err.message);
            console.error('Load partners error:', err);
        } finally {
            setLoading(false);
        }
    };

    // Search and Filter Logic
    const handleSearch = async (e) => {
        e.preventDefault();
        try {
            setLoading(true);
            setError('');
            
            let domain = [];
            
            // Add search term filter
            if (searchTerm) {
                domain.push('|', '|', '|');
                domain.push(['name', 'ilike', searchTerm]);
                domain.push(['email', 'ilike', searchTerm]);
                domain.push(['phone', 'ilike', searchTerm]);
                domain.push(['vat', 'ilike', searchTerm]);
            }
            
            // Add type filter
            if (filterType === 'company') {
                domain.push(['is_company', '=', true]);
            } else if (filterType === 'person') {
                domain.push(['is_company', '=', false]);
            } else if (filterType === 'customer') {
                domain.push(['customer_rank', '>', 0]);
            } else if (filterType === 'supplier') {
                domain.push(['supplier_rank', '>', 0]);
            }
            
            const data = await api.query('res.partner', {
                domain,
                fields: [
                    'id', 'name', 'is_company', 'email', 'phone', 'mobile',
                    'street', 'street2', 'city', 'zip', 'country_id', 
                    'vat', 'website', 'customer_rank', 'supplier_rank', 'comment'
                ],
                method: 'search_read'
            });
            
            setPartners(Array.isArray(data.records || data) ? (data.records || data) : []);
        } catch (err) {
            setError('Search failed: ' + err.message);
        } finally {
            setLoading(false);
        }
    };

    const handleClearSearch = () => {
        setSearchTerm('');
        setFilterType('all');
        loadPartners();
    };

    // Modal Management
    const openCreateModal = () => {
        setEditingPartner(null);
        setFormData({
            name: '',
            is_company: false,
            email: '',
            phone: '',
            mobile: '',
            street: '',
            street2: '',
            city: '',
            zip: '',
            country_id: '',
            vat: '',
            website: '',
            customer_rank: 0,
            supplier_rank: 0,
            comment: '',
        });
        setShowModal(true);
        setError('');
        setSuccess('');
    };

    const openEditModal = (partner) => {
        setEditingPartner(partner);
        setFormData({
            name: partner.name || '',
            is_company: partner.is_company || false,
            email: partner.email || '',
            phone: partner.phone || '',
            mobile: partner.mobile || '',
            street: partner.street || '',
            street2: partner.street2 || '',
            city: partner.city || '',
            zip: partner.zip || '',
            country_id: partner.country_id ? (Array.isArray(partner.country_id) ? partner.country_id[0] : partner.country_id) : '',
            vat: partner.vat || '',
            website: partner.website || '',
            customer_rank: partner.customer_rank || 0,
            supplier_rank: partner.supplier_rank || 0,
            comment: partner.comment || '',
        });
        setShowModal(true);
        setError('');
        setSuccess('');
    };

    const closeModal = () => {
        setShowModal(false);
        setEditingPartner(null);
        setError('');
        setSuccess('');
    };

    // Form Handlers
    const handleInputChange = (e) => {
        const { name, value, type, checked } = e.target;
        setFormData(prev => ({ 
            ...prev, 
            [name]: type === 'checkbox' ? checked : value 
        }));
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setError('');
        setSuccess('');
        
        if (!formData.name) {
            setError('Partner name is required.');
            return;
        }

        try {
            setLoading(true);
            
            const payload = {
                name: formData.name,
                is_company: formData.is_company,
                email: formData.email || false,
                phone: formData.phone || false,
                mobile: formData.mobile || false,
                street: formData.street || false,
                street2: formData.street2 || false,
                city: formData.city || false,
                zip: formData.zip || false,
                country_id: formData.country_id ? parseInt(formData.country_id, 10) : false,
                vat: formData.vat || false,
                website: formData.website || false,
                customer_rank: parseInt(formData.customer_rank) || 0,
                supplier_rank: parseInt(formData.supplier_rank) || 0,
                comment: formData.comment || false,
            };

            if (editingPartner) {
                // Update existing partner
                await api.request('PUT', `/partners/${editingPartner.id}`, payload);
                setSuccess('Partner updated successfully!');
            } else {
                // Create new partner
                await api.request('POST', '/partners', payload);
                setSuccess('Partner created successfully!');
            }
            
            setTimeout(() => {
                closeModal();
                loadPartners();
            }, 1000);
        } catch (err) {
            const errorMessage = err.message || 'Failed to save partner';
            setError(errorMessage);
            console.error('Submit error:', err);
        } finally {
            setLoading(false);
        }
    };

    const handleDelete = async (partnerId) => {
        if (!window.confirm('Are you sure you want to delete this partner? This action cannot be undone and may affect related records.')) {
            return;
        }

        try {
            setLoading(true);
            setError('');
            await api.request('DELETE', `/partners/${partnerId}`);
            setSuccess('Partner deleted successfully!');
            loadPartners();
            setTimeout(() => setSuccess(''), 3000);
        } catch (err) {
            setError('Failed to delete partner: ' + err.message);
            console.error('Delete error:', err);
        } finally {
            setLoading(false);
        }
    };

    // Helper functions
    const getPartnerType = (partner) => {
        if (partner.is_company) return 'Company';
        return 'Individual';
    };

    const getPartnerBadges = (partner) => {
        const badges = [];
        if (partner.customer_rank > 0) badges.push('Customer');
        if (partner.supplier_rank > 0) badges.push('Vendor');
        return badges;
    };

    const getCountryName = (countryId) => {
        if (!countryId) return '';
        if (Array.isArray(countryId)) return countryId[1];
        return '';
    };

    // Render Logic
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
                        <Users className="w-8 h-8 text-blue-600" /> Partners Management
                    </h1>
                    <button
                        onClick={openCreateModal}
                        disabled={loading}
                        className="flex items-center gap-2 bg-blue-600 text-white font-semibold px-4 py-2 rounded-lg shadow-md hover:bg-blue-700 transition-colors disabled:opacity-50"
                    >
                        <Plus className="w-5 h-5" /> Add Partner
                    </button>
                </header>

                {/* Search Bar and Filter */}
                <div className="mb-6 flex gap-4">
                    <div className="flex-grow flex items-center relative">
                        <input
                            type="text"
                            placeholder="Search by name, email, phone, or VAT..."
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                            onKeyDown={(e) => e.key === 'Enter' && handleSearch(e)}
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
                    <select
                        value={filterType}
                        onChange={(e) => setFilterType(e.target.value)}
                        className="border border-gray-300 rounded-lg px-4 py-2 focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    >
                        {PARTNER_TYPES.map(type => (
                            <option key={type.value} value={type.value}>{type.label}</option>
                        ))}
                    </select>
                    <button
                        onClick={handleSearch}
                        className="bg-gray-200 text-gray-800 font-medium px-4 py-2 rounded-lg hover:bg-gray-300 transition-colors"
                    >
                        Search
                    </button>
                </div>

                {/* Messages */}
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

                {/* Partners Table */}
                <div className="bg-white rounded-lg shadow-sm overflow-hidden">
                    {loading && !showModal ? (
                        <div className="flex items-center justify-center py-12">
                            <Loader2 className="w-8 h-8 animate-spin text-blue-600" />
                        </div>
                    ) : partners.length === 0 ? (
                        <div className="text-center py-12 text-gray-500">
                            No partners found. Click "Add Partner" to create one.
                        </div>
                    ) : (
                        <div className="overflow-x-auto">
                            <table className="w-full">
                                <thead className="bg-gray-50 border-b border-gray-200">
                                    <tr>
                                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Name</th>
                                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Type</th>
                                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Email</th>
                                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Phone</th>
                                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Tags</th>
                                        <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">Actions</th>
                                    </tr>
                                </thead>
                                <tbody className="bg-white divide-y divide-gray-200">
                                    {partners.map((partner) => (
                                        <tr key={partner.id} className="hover:bg-gray-50">
                                            <td className="px-6 py-4">
                                                <div className="flex items-center gap-2">
                                                    {partner.is_company ? (
                                                        <Building2 className="w-5 h-5 text-gray-400" />
                                                    ) : (
                                                        <User className="w-5 h-5 text-gray-400" />
                                                    )}
                                                    <div>
                                                        <div className="text-sm font-medium text-gray-900">{partner.name}</div>
                                                        {partner.vat && (
                                                            <div className="text-xs text-gray-500">VAT: {partner.vat}</div>
                                                        )}
                                                    </div>
                                                </div>
                                            </td>
                                            <td className="px-6 py-4 whitespace-nowrap">
                                                <span className="text-sm text-gray-900">{getPartnerType(partner)}</span>
                                            </td>
                                            <td className="px-6 py-4 whitespace-nowrap">
                                                <div className="text-sm text-gray-900">{partner.email || '-'}</div>
                                            </td>
                                            <td className="px-6 py-4 whitespace-nowrap">
                                                <div className="text-sm text-gray-900">{partner.phone || partner.mobile || '-'}</div>
                                            </td>
                                            <td className="px-6 py-4 whitespace-nowrap">
                                                <div className="flex gap-1">
                                                    {getPartnerBadges(partner).map((badge, idx) => (
                                                        <span 
                                                            key={idx}
                                                            className={`px-2 inline-flex text-xs leading-5 font-semibold rounded-full ${
                                                                badge === 'Customer' 
                                                                    ? 'bg-green-100 text-green-800' 
                                                                    : 'bg-blue-100 text-blue-800'
                                                            }`}
                                                        >
                                                            {badge}
                                                        </span>
                                                    ))}
                                                </div>
                                            </td>
                                            <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                                                <button
                                                    onClick={() => openEditModal(partner)}
                                                    className="text-blue-600 hover:text-blue-900 p-2 rounded-full hover:bg-gray-200 transition-colors"
                                                    title="Edit"
                                                >
                                                    <Edit2 className="w-5 h-5" />
                                                </button>
                                                <button
                                                    onClick={() => handleDelete(partner.id)}
                                                    className="ml-2 text-red-600 hover:text-red-900 p-2 rounded-full hover:bg-gray-200 transition-colors"
                                                    title="Delete"
                                                >
                                                    <Trash2 className="w-5 h-5" />
                                                </button>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    )}
                </div>

                {/* Create/Edit Modal */}
                {showModal && (
                    <div className="fixed inset-0 bg-gray-600 bg-opacity-50 overflow-y-auto h-full w-full z-50 flex justify-center items-center p-4">
                        <div className="bg-white rounded-lg shadow-xl w-full max-w-3xl max-h-[90vh] overflow-y-auto">
                            <div className="p-6">
                                <header className="flex justify-between items-center pb-4 border-b sticky top-0 bg-white">
                                    <h3 className="text-xl font-bold text-gray-900">
                                        {editingPartner ? 'Edit Partner' : 'Create New Partner'}
                                    </h3>
                                    <button type="button" onClick={closeModal} className="text-gray-400 hover:text-gray-600">
                                        <X className="w-6 h-6" />
                                    </button>
                                </header>

                                <div className="mt-4 space-y-6">
                                    {/* Basic Information */}
                                    <div className="border-b pb-4">
                                        <h4 className="text-lg font-semibold text-gray-900 mb-3">Basic Information</h4>
                                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                            <div className="md:col-span-2">
                                                <label htmlFor="name" className="block text-sm font-medium text-gray-700">
                                                    Name <span className="text-red-500">*</span>
                                                </label>
                                                <input
                                                    type="text"
                                                    id="name"
                                                    name="name"
                                                    value={formData.name}
                                                    onChange={handleInputChange}
                                                    required
                                                    className="mt-1 block w-full border border-gray-300 rounded-md shadow-sm p-2 focus:ring-blue-500 focus:border-blue-500"
                                                    placeholder="Partner name"
                                                />
                                            </div>
                                            
                                            <div className="flex items-center">
                                                <input
                                                    type="checkbox"
                                                    id="is_company"
                                                    name="is_company"
                                                    checked={formData.is_company}
                                                    onChange={handleInputChange}
                                                    className="h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300 rounded"
                                                />
                                                <label htmlFor="is_company" className="ml-2 block text-sm text-gray-900">
                                                    Is a Company
                                                </label>
                                            </div>
                                        </div>
                                    </div>

                                    {/* Contact Information */}
                                    <div className="border-b pb-4">
                                        <h4 className="text-lg font-semibold text-gray-900 mb-3">Contact Information</h4>
                                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                            <div>
                                                <label htmlFor="email" className="block text-sm font-medium text-gray-700">Email</label>
                                                <input
                                                    type="email"
                                                    id="email"
                                                    name="email"
                                                    value={formData.email}
                                                    onChange={handleInputChange}
                                                    className="mt-1 block w-full border border-gray-300 rounded-md shadow-sm p-2 focus:ring-blue-500 focus:border-blue-500"
                                                />
                                            </div>
                                            <div>
                                                <label htmlFor="phone" className="block text-sm font-medium text-gray-700">Phone</label>
                                                <input
                                                    type="tel"
                                                    id="phone"
                                                    name="phone"
                                                    value={formData.phone}
                                                    onChange={handleInputChange}
                                                    className="mt-1 block w-full border border-gray-300 rounded-md shadow-sm p-2 focus:ring-blue-500 focus:border-blue-500"
                                                />
                                            </div>
                                            <div>
                                                <label htmlFor="mobile" className="block text-sm font-medium text-gray-700">Mobile</label>
                                                <input
                                                    type="tel"
                                                    id="mobile"
                                                    name="mobile"
                                                    value={formData.mobile}
                                                    onChange={handleInputChange}
                                                    className="mt-1 block w-full border border-gray-300 rounded-md shadow-sm p-2 focus:ring-blue-500 focus:border-blue-500"
                                                />
                                            </div>
                                            <div>
                                                <label htmlFor="website" className="block text-sm font-medium text-gray-700">Website</label>
                                                <input
                                                    type="url"
                                                    id="website"
                                                    name="website"
                                                    value={formData.website}
                                                    onChange={handleInputChange}
                                                    className="mt-1 block w-full border border-gray-300 rounded-md shadow-sm p-2 focus:ring-blue-500 focus:border-blue-500"
                                                />
                                            </div>
                                        </div>
                                    </div>

                                    {/* Address */}
                                    <div className="border-b pb-4">
                                        <h4 className="text-lg font-semibold text-gray-900 mb-3">Address</h4>
                                        <div className="grid grid-cols-1 gap-4">
                                            <div>
                                                <label htmlFor="street" className="block text-sm font-medium text-gray-700">Street</label>
                                                <input
                                                    type="text"
                                                    id="street"
                                                    name="street"
                                                    value={formData.street}
                                                    onChange={handleInputChange}
                                                    className="mt-1 block w-full border border-gray-300 rounded-md shadow-sm p-2 focus:ring-blue-500 focus:border-blue-500"
                                                />
                                            </div>
                                            <div>
                                                <label htmlFor="street2" className="block text-sm font-medium text-gray-700">Street 2</label>
                                                <input
                                                    type="text"
                                                    id="street2"
                                                    name="street2"
                                                    value={formData.street2}
                                                    onChange={handleInputChange}
                                                    className="mt-1 block w-full border border-gray-300 rounded-md shadow-sm p-2 focus:ring-blue-500 focus:border-blue-500"
                                                />
                                            </div>
                                            <div className="grid grid-cols-2 gap-4">
                                                <div>
                                                    <label htmlFor="city" className="block text-sm font-medium text-gray-700">City</label>
                                                    <input
                                                        type="text"
                                                        id="city"
                                                        name="city"
                                                        value={formData.city}
                                                        onChange={handleInputChange}
                                                        className="mt-1 block w-full border border-gray-300 rounded-md shadow-sm p-2 focus:ring-blue-500 focus:border-blue-500"
                                                    />
                                                </div>
                                                <div>
                                                    <label htmlFor="zip" className="block text-sm font-medium text-gray-700">ZIP Code</label>
                                                    <input
                                                        type="text"
                                                        id="zip"
                                                        name="zip"
                                                        value={formData.zip}
                                                        onChange={handleInputChange}
                                                        className="mt-1 block w-full border border-gray-300 rounded-md shadow-sm p-2 focus:ring-blue-500 focus:border-blue-500"
                                                    />
                                                </div>
                                            </div>
                                        </div>
                                    </div>

                                    {/* Business Information */}
                                    <div className="border-b pb-4">
                                        <h4 className="text-lg font-semibold text-gray-900 mb-3">Business Information</h4>
                                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                            <div>
                                                <label htmlFor="vat" className="block text-sm font-medium text-gray-700">VAT Number</label>
                                                <input
                                                    type="text"
                                                    id="vat"
                                                    name="vat"
                                                    value={formData.vat}
                                                    onChange={handleInputChange}
                                                    className="mt-1 block w-full border border-gray-300 rounded-md shadow-sm p-2 focus:ring-blue-500 focus:border-blue-500"
                                                />
                                            </div>
                                            <div>
                                                <label htmlFor="customer_rank" className="block text-sm font-medium text-gray-700">Customer Rank</label>
                                                <input
                                                    type="number"
                                                    id="customer_rank"
                                                    name="customer_rank"
                                                    value={formData.customer_rank}
                                                    onChange={handleInputChange}
                                                    min="0"
                                                    className="mt-1 block w-full border border-gray-300 rounded-md shadow-sm p-2 focus:ring-blue-500 focus:border-blue-500"
                                                />
                                                <p className="mt-1 text-xs text-gray-500">Higher than 0 marks as customer</p>
                                            </div>
                                            <div>
                                                <label htmlFor="supplier_rank" className="block text-sm font-medium text-gray-700">Vendor Rank</label>
                                                <input
                                                    type="number"
                                                    id="supplier_rank"
                                                    name="supplier_rank"
                                                    value={formData.supplier_rank}
                                                    onChange={handleInputChange}
                                                    min="0"
                                                    className="mt-1 block w-full border border-gray-300 rounded-md shadow-sm p-2 focus:ring-blue-500 focus:border-blue-500"
                                                />
                                                <p className="mt-1 text-xs text-gray-500">Higher than 0 marks as vendor</p>
                                            </div>
                                        </div>
                                    </div>

                                    {/* Notes */}
                                    <div>
                                        <label htmlFor="comment" className="block text-sm font-medium text-gray-700">Internal Notes</label>
                                        <textarea
                                            id="comment"
                                            name="comment"
                                            value={formData.comment}
                                            onChange={handleInputChange}
                                            rows="3"
                                            className="mt-1 block w-full border border-gray-300 rounded-md shadow-sm p-2 focus:ring-blue-500 focus:border-blue-500"
                                            placeholder="Add any internal notes or comments here..."
                                        />
                                    </div>
                                </div>

                                {/* Modal Footer */}
                                <div className="flex justify-end gap-3 mt-6 border-t pt-4">
                                    <button
                                        type="button"
                                        onClick={closeModal}
                                        className="flex items-center gap-2 bg-gray-200 text-gray-700 px-4 py-2 rounded-md hover:bg-gray-300 transition-colors"
                                    >
                                        <X className="w-4 h-4" /> Cancel
                                    </button>
                                    <button
                                        type="button"
                                        onClick={handleSubmit}
                                        disabled={loading}
                                        className="flex items-center gap-2 bg-blue-600 text-white px-4 py-2 rounded-md hover:bg-blue-700 transition-colors disabled:opacity-50"
                                    >
                                        {loading ? (
                                            <>
                                                <Loader2 className="w-4 h-4 animate-spin" /> Saving...
                                            </>
                                        ) : (
                                            <>
                                                <Save className="w-4 h-4" /> Save
                                            </>
                                        )}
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

export default Partners;