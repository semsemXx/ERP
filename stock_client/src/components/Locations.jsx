import React, { useState, useEffect } from 'react';
import { Search, Plus, Edit2, Trash2, X, Save, Loader2, MapPin } from 'lucide-react';
import OdooAPI from '../services/api';

const LOCATION_USAGES = [
    { value: 'internal', label: 'Internal Location' },
    { value: 'view', label: 'View (for grouping)' },
    { value: 'customer', label: 'Customer Location' },
    { value: 'supplier', label: 'Vendor Location' },
    { value: 'inventory', label: 'Inventory Loss' },
    { value: 'production', label: 'Production' },
    { value: 'transit', label: 'Transit Location' },
];

const Locations = () => {
    const [api] = useState(() => new OdooAPI());
    const [locations, setLocations] = useState([]);
    const [internalLocations, setInternalLocations] = useState([]);
    const [companies, setCompanies] = useState([]);
    const [defaultCompanyId, setDefaultCompanyId] = useState(null);
    const [loading, setLoading] = useState(false);
    const [authenticated, setAuthenticated] = useState(false);
    const [searchTerm, setSearchTerm] = useState('');
    const [showModal, setShowModal] = useState(false);
    const [editingLocation, setEditingLocation] = useState(null);
    
    const [formData, setFormData] = useState({
        name: '',
        usage: 'internal',
        location_id: '',
        barcode: '',
        company_id: '',
    });
    
    const [error, setError] = useState('');
    const [success, setSuccess] = useState('');

    useEffect(() => {
        const checkAuthAndLoad = async () => {
            if (!api.isAuthenticated()) {
                try {
                    setLoading(true);
                    await api.authenticate('odoo_db', 'admin', 'admin');
                    setAuthenticated(true);
                } catch (err) {
                    setError('Authentication failed: ' + err.message);
                    console.error('Authentication error:', err);
                }
            } else {
                setAuthenticated(true);
            }
        };
        
        checkAuthAndLoad();
    }, [api]);

    useEffect(() => {
        if (authenticated) {
            loadLocations();
            loadCompanies();
        }
    }, [authenticated]);

    const loadLocations = async () => {
        try {
            setLoading(true);
            setError('');
            const allData = await api.fetchLocations();
            setLocations(Array.isArray(allData) ? allData : []);

            const internalData = await api.getInternalLocations();
            const validParents = (Array.isArray(internalData) ? internalData : []).filter(loc => loc.usage !== 'view');
            setInternalLocations(validParents);
        } catch (err) {
            setError('Failed to load locations: ' + err.message);
            console.error('Load locations error:', err);
        } finally {
            setLoading(false);
        }
    };

    const loadCompanies = async () => {
        try {
            const companiesData = await api.fetchCompanies();
            setCompanies(Array.isArray(companiesData) ? companiesData : []);
            
            const defaultId = await api.getDefaultCompany();
            setDefaultCompanyId(defaultId);
        } catch (err) {
            console.error('Failed to load companies:', err);
        }
    };

    const handleSearch = async (e) => {
        e.preventDefault();
        try {
            setLoading(true);
            setError('');
            const domain = searchTerm 
                ? ['|', ['name', 'ilike', searchTerm], ['complete_name', 'ilike', searchTerm]]
                : [];
            const data = await api.fetchLocations(domain, { limit: 100 });
            setLocations(Array.isArray(data) ? data : []);
        } catch (err) {
            setError('Search failed: ' + err.message);
        } finally {
            setLoading(false);
        }
    };

    const handleClearSearch = () => {
        setSearchTerm('');
        loadLocations();
    };

    const openCreateModal = () => {
        setEditingLocation(null);
        setFormData({
            name: '',
            usage: 'internal',
            location_id: '',
            barcode: '',
            company_id: defaultCompanyId || '',
        });
        setShowModal(true);
        setError('');
        setSuccess('');
    };

    const openEditModal = (location) => {
        setEditingLocation(location);
        setFormData({
            name: location.name || '',
            usage: location.usage || 'internal',
            location_id: location.location_id ? location.location_id[0] : '',
            barcode: location.barcode || '',
            company_id: location.company_id ? location.company_id[0] : defaultCompanyId || '',
        });
        setShowModal(true);
        setError('');
        setSuccess('');
    };

    const closeModal = () => {
        setShowModal(false);
        setEditingLocation(null);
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
            setError('Location Name is required.');
            return;
        }

        try {
            setLoading(true);
            
            const payload = {
                name: formData.name,
                usage: formData.usage,
                location_id: formData.location_id ? parseInt(formData.location_id, 10) : false,
                barcode: formData.barcode,
                company_id: formData.company_id ? parseInt(formData.company_id, 10) : false,
            };

            if (editingLocation) {
                await api.updateLocation(editingLocation.id, payload);
                setSuccess('Location updated successfully!');
            } else {
                await api.createLocation(payload);
                setSuccess('Location created successfully!');
            }
            
            setTimeout(() => {
                closeModal();
                loadLocations();
            }, 1000);
        } catch (err) {
            const errorMessage = err.message || (err.data && err.data.message) || 'Failed to save location';
            setError(errorMessage);
            console.error('Submit error:', err);
        } finally {
            setLoading(false);
        }
    };

    const handleDelete = async (locationId) => {
        if (!window.confirm('WARNING: Deleting a location can lead to inconsistencies if stock is still present. Are you sure you want to delete this location?')) {
            return;
        }

        try {
            setLoading(true);
            setError('');
            await api.deleteLocation(locationId);
            setSuccess('Location deleted successfully!');
            loadLocations();
            setTimeout(() => setSuccess(''), 3000);
        } catch (err) {
            setError('Failed to delete location: ' + err.message);
            console.error('Delete error:', err);
        } finally {
            setLoading(false);
        }
    };
    
    const getLocationUsageLabel = (value) => {
        const usage = LOCATION_USAGES.find(u => u.value === value);
        return usage ? usage.label : value;
    };

    const getCompanyName = (companyData) => {
        if (!companyData) return 'No Company';
        return Array.isArray(companyData) ? companyData[1] : companyData;
    };

    if (!authenticated && !error) {
        return (
            <div className="min-h-screen bg-gray-50 flex items-center justify-center">
                <div className="text-center">
                    <Loader2 className="w-8 h-8 animate-spin text-blue-600 mx-auto mb-4" />
                    <p className="text-gray-600">Authenticating...</p>
                </div>
            </div>
        );
    }

    return (
        <div className="min-h-screen bg-gray-50 p-6">
            <div className="max-w-7xl mx-auto">
                <header className="flex justify-between items-center mb-6">
                    <h1 className="text-3xl font-extrabold text-gray-900 flex items-center gap-2">
                        <MapPin className="w-8 h-8 text-blue-600" /> Locations Management
                    </h1>
                    <button
                        onClick={openCreateModal}
                        disabled={loading}
                        className="flex items-center gap-2 bg-blue-600 text-white font-semibold px-4 py-2 rounded-lg shadow-md hover:bg-blue-700 transition-colors disabled:opacity-50"
                    >
                        <Plus className="w-5 h-5" /> Add Location
                    </button>
                </header>

                <div className="mb-6 flex gap-4">
                    <div className="flex-grow flex items-center relative">
                        <input
                            type="text"
                            placeholder="Search locations by name or complete name..."
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                            onKeyPress={(e) => e.key === 'Enter' && handleSearch(e)}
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
                    ) : locations.length === 0 ? (
                        <div className="text-center py-12 text-gray-500">
                            No locations found. Click "Add Location" to create one.
                        </div>
                    ) : (
                        <div className="overflow-x-auto">
                            <table className="w-full">
                                <thead className="bg-gray-50 border-b border-gray-200">
                                    <tr>
                                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">ID</th>
                                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Complete Name</th>
                                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Usage</th>
                                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Parent Location</th>
                                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Company</th>
                                        <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">Actions</th>
                                    </tr>
                                </thead>
                                <tbody className="bg-white divide-y divide-gray-200">
                                    {locations.map((location) => (
                                        <tr key={location.id} className="hover:bg-gray-50">
                                            <td className="px-6 py-4 whitespace-nowrap">
                                                <div className="text-sm text-gray-500">#{location.id}</div>
                                            </td>
                                            <td className="px-6 py-4">
                                                <div className="text-sm font-medium text-gray-900">{location.complete_name}</div>
                                            </td>
                                            <td className="px-6 py-4 whitespace-nowrap">
                                                <span className={`px-2 inline-flex text-xs leading-5 font-semibold rounded-full ${
                                                    location.usage === 'internal' ? 'bg-green-100 text-green-800' : 
                                                    location.usage === 'customer' ? 'bg-blue-100 text-blue-800' :
                                                    location.usage === 'supplier' ? 'bg-purple-100 text-purple-800' :
                                                    'bg-yellow-100 text-yellow-800'
                                                }`}>
                                                    {getLocationUsageLabel(location.usage)}
                                                </span>
                                            </td>
                                            <td className="px-6 py-4">
                                                <div className="text-sm text-gray-500">
                                                    {location.location_id ? location.location_id[1] : 'Root Location'}
                                                </div>
                                            </td>
                                            <td className="px-6 py-4 whitespace-nowrap">
                                                <div className="text-sm text-gray-500">
                                                    {getCompanyName(location.company_id)}
                                                </div>
                                            </td>
                                            <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                                                <button
                                                    onClick={() => openEditModal(location)}
                                                    className="text-blue-600 hover:text-blue-900 p-2 rounded-full hover:bg-gray-200 transition-colors"
                                                    title="Edit"
                                                >
                                                    <Edit2 className="w-5 h-5" />
                                                </button>
                                                <button
                                                    onClick={() => handleDelete(location.id)}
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

                {showModal && (
                    <div className="fixed inset-0 bg-gray-600 bg-opacity-50 overflow-y-auto h-full w-full z-50 flex justify-center items-center">
                        <div className="bg-white rounded-lg shadow-xl w-full max-w-lg m-4">
                            <div onSubmit={handleSubmit}>
                                <div className="p-6">
                                    <header className="flex justify-between items-center pb-4 border-b">
                                        <h3 className="text-xl font-bold text-gray-900">
                                            {editingLocation ? 'Edit Location' : 'Create New Location'}
                                        </h3>
                                        <button type="button" onClick={closeModal} className="text-gray-400 hover:text-gray-600">
                                            <X className="w-6 h-6" />
                                        </button>
                                    </header>

                                    <div className="mt-4 space-y-4">
                                        <div>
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
                                            />
                                        </div>

                                        <div>
                                            <label htmlFor="usage" className="block text-sm font-medium text-gray-700">
                                                Location Type <span className="text-red-500">*</span>
                                            </label>
                                            <select
                                                id="usage"
                                                name="usage"
                                                value={formData.usage}
                                                onChange={handleInputChange}
                                                required
                                                className="mt-1 block w-full border border-gray-300 rounded-md shadow-sm p-2 focus:ring-blue-500 focus:border-blue-500"
                                            >
                                                {LOCATION_USAGES.map(u => (
                                                    <option key={u.value} value={u.value}>{u.label}</option>
                                                ))}
                                            </select>
                                        </div>

                                        <div>
                                            <label htmlFor="location_id" className="block text-sm font-medium text-gray-700">
                                                Parent Location
                                            </label>
                                            <select
                                                id="location_id"
                                                name="location_id"
                                                value={formData.location_id}
                                                onChange={handleInputChange}
                                                className="mt-1 block w-full border border-gray-300 rounded-md shadow-sm p-2 focus:ring-blue-500 focus:border-blue-500"
                                            >
                                                <option value="">-- No Parent (Root Location) --</option>
                                                {internalLocations
                                                    .filter(loc => !editingLocation || loc.id !== editingLocation.id)
                                                    .map(loc => (
                                                        <option key={loc.id} value={loc.id}>
                                                            {loc.complete_name}
                                                        </option>
                                                    ))}
                                            </select>
                                        </div>

                                        <div>
                                            <label htmlFor="company_id" className="block text-sm font-medium text-gray-700">
                                                Company <span className="text-red-500">*</span>
                                            </label>
                                            <select
                                                id="company_id"
                                                name="company_id"
                                                value={formData.company_id}
                                                onChange={handleInputChange}
                                                required
                                                className="mt-1 block w-full border border-gray-300 rounded-md shadow-sm p-2 focus:ring-blue-500 focus:border-blue-500"
                                            >
                                                <option value="">-- Select Company --</option>
                                                {companies.map(company => (
                                                    <option key={company.id} value={company.id}>
                                                        {company.name}
                                                    </option>
                                                ))}
                                            </select>
                                        </div>

                                        <div>
                                            <label htmlFor="barcode" className="block text-sm font-medium text-gray-700">
                                                Barcode
                                            </label>
                                            <input
                                                type="text"
                                                id="barcode"
                                                name="barcode"
                                                value={formData.barcode}
                                                onChange={handleInputChange}
                                                className="mt-1 block w-full border border-gray-300 rounded-md shadow-sm p-2 focus:ring-blue-500 focus:border-blue-500"
                                            />
                                        </div>

                                        {error && (
                                            <div className="bg-red-100 border border-red-400 text-red-700 px-4 py-2 rounded-lg text-sm">
                                                {error}
                                            </div>
                                        )}
                                        {success && (
                                            <div className="bg-green-100 border border-green-400 text-green-700 px-4 py-2 rounded-lg text-sm">
                                                {success}
                                            </div>
                                        )}
                                    </div>

                                    <footer className="mt-6 flex justify-end gap-3 pt-4 border-t">
                                        <button
                                            type="button"
                                            onClick={closeModal}
                                            className="px-4 py-2 border border-gray-300 rounded-md text-sm font-medium text-gray-700 hover:bg-gray-50"
                                            disabled={loading}
                                        >
                                            Cancel
                                        </button>
                                        <button
                                            type="button"
                                            onClick={handleSubmit}
                                            className="flex items-center gap-2 bg-blue-600 text-white font-semibold px-4 py-2 rounded-lg shadow-md hover:bg-blue-700 transition-colors disabled:opacity-50"
                                            disabled={loading}
                                        >
                                            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                                            {editingLocation ? 'Save Changes' : 'Create Location'}
                                        </button>
                                    </footer>
                                </div>
                            </div>
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
};

export default Locations;