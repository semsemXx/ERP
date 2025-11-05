import React, { useState, useEffect } from 'react';
import { Search, Plus, Edit2, Trash2, X, Save, Loader2, Box } from 'lucide-react';
import OdooAPI from '../api/OdooAPI';

const Packages = () => {
    // 1. State Initialization
    const [api] = useState(() => new OdooAPI());
    const [packages, setPackages] = useState([]);
    const [locations, setLocations] = useState([]); // For location dropdown
    const [loading, setLoading] = useState(false);
    const [authenticated, setAuthenticated] = useState(false);
    const [searchTerm, setSearchTerm] = useState('');
    const [showModal, setShowModal] = useState(false);
    const [editingPackage, setEditingPackage] = useState(null);
    
    const [formData, setFormData] = useState({
        name: '',
        location_id: '',
    });
    
    const [error, setError] = useState('');
    const [success, setSuccess] = useState('');

    // --- Authentication and Initial Load ---
    useEffect(() => {
        const checkAuthAndLoad = async () => {
            if (!api.isAuthenticated()) {
                try {
                    setLoading(true);
                    // NOTE: Replace 'odoo_db', 'admin', 'admin' with your actual credentials/logic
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
            loadPackages();
            loadLocations();
        }
    }, [authenticated]);

    // 2. Load Data Methods
    const loadPackages = async () => {
        try {
            setLoading(true);
            setError('');
            const data = await api.fetchPackages(); 
            setPackages(Array.isArray(data) ? data : []);
        } catch (err) {
            setError('Failed to load packages: ' + err.message);
            console.error('Load packages error:', err);
        } finally {
            setLoading(false);
        }
    };

    const loadLocations = async () => {
        try {
            // Load internal locations for the dropdown
            const data = await api.getInternalLocations();
            setLocations(Array.isArray(data) ? data : []);
        } catch (err) {
            console.error('Failed to load locations:', err);
        }
    };

    // --- Search Logic ---
    const handleSearch = async (e) => {
        e.preventDefault();
        try {
            setLoading(true);
            setError('');
            // Search by package name
            const domain = searchTerm 
                ? [['name', 'ilike', searchTerm]]
                : [];
            const data = await api.fetchPackages(domain, { limit: 100 });
            setPackages(Array.isArray(data) ? data : []);
        } catch (err) {
            setError('Search failed: ' + err.message);
        } finally {
            setLoading(false);
        }
    };

    const handleClearSearch = () => {
        setSearchTerm('');
        loadPackages();
    };

    // --- Modal Management ---
    const openCreateModal = () => {
        setEditingPackage(null);
        setFormData({
            name: '',
            location_id: '',
        });
        setShowModal(true);
        setError('');
        setSuccess('');
    };

    const openEditModal = (pkg) => {
        setEditingPackage(pkg);
        setFormData({
            name: pkg.name || '',
            // Odoo returns location_id as [ID, Name] or false
            location_id: pkg.location_id ? pkg.location_id[0] : '', 
        });
        setShowModal(true);
        setError('');
        setSuccess('');
    };

    const closeModal = () => {
        setShowModal(false);
        setEditingPackage(null);
        setError('');
        setSuccess('');
    };

    // --- Form Handlers ---
    const handleInputChange = (e) => {
        const { name, value } = e.target;
        setFormData(prev => ({ ...prev, [name]: value }));
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setError('');
        setSuccess('');
        
        if (!formData.name) {
            setError('Package name is required.');
            return;
        }

        try {
            setLoading(true);
            
            const payload = {
                name: formData.name,
                location_id: formData.location_id ? parseInt(formData.location_id, 10) : false,
            };

            if (editingPackage) {
                await api.execute('stock.quant.package', 'write', [[parseInt(editingPackage.id)], payload]);
                setSuccess('Package updated successfully!');
            } else {
                const newId = await api.execute('stock.quant.package', 'create', [payload]);
                setSuccess('Package created successfully!');
            }
            
            setTimeout(() => {
                closeModal();
                loadPackages();
            }, 1000);
        } catch (err) {
            const errorMessage = err.message || (err.data && err.data.message) || 'Failed to save package';
            setError(errorMessage);
            console.error('Submit error:', err);
        } finally {
            setLoading(false);
        }
    };

    const handleDelete = async (packageId) => {
        if (!window.confirm('Are you sure you want to delete this package? This action cannot be undone.')) {
            return;
        }

        try {
            setLoading(true);
            setError('');
            await api.execute('stock.quant.package', 'unlink', [[parseInt(packageId)]]);
            setSuccess('Package deleted successfully!');
            loadPackages();
            setTimeout(() => setSuccess(''), 3000);
        } catch (err) {
            setError('Failed to delete package: ' + err.message);
            console.error('Delete error:', err);
        } finally {
            setLoading(false);
        }
    };

    // Helper to get location name
    const getLocationName = (locationId) => {
        if (!locationId) return 'No Location';
        if (Array.isArray(locationId)) return locationId[1];
        const location = locations.find(l => l.id === locationId);
        return location ? location.complete_name || location.name : `Location #${locationId}`;
    };

    // --- Render Logic ---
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
                        <Box className="w-8 h-8 text-blue-600" /> Packages Management
                    </h1>
                    <button
                        onClick={openCreateModal}
                        disabled={loading}
                        className="flex items-center gap-2 bg-blue-600 text-white font-semibold px-4 py-2 rounded-lg shadow-md hover:bg-blue-700 transition-colors disabled:opacity-50"
                    >
                        <Plus className="w-5 h-5" /> Add Package
                    </button>
                </header>

                {/* Search Bar */}
                <div className="mb-6 flex gap-4">
                    <div className="flex-grow flex items-center relative">
                        <input
                            type="text"
                            placeholder="Search packages by name..."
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
                    {searchTerm && (
                         <button
                            onClick={handleSearch}
                            className="bg-gray-200 text-gray-800 font-medium px-4 py-2 rounded-lg hover:bg-gray-300 transition-colors"
                          >
                            Search
                          </button>
                    )}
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

                {/* Packages Table */}
                <div className="bg-white rounded-lg shadow-sm overflow-hidden">
                    {loading && !showModal ? (
                        <div className="flex items-center justify-center py-12">
                            <Loader2 className="w-8 h-8 animate-spin text-blue-600" />
                        </div>
                    ) : packages.length === 0 ? (
                        <div className="text-center py-12 text-gray-500">
                            No packages found. Click "Add Package" to create one.
                        </div>
                    ) : (
                        <div className="overflow-x-auto">
                            <table className="w-full">
                                <thead className="bg-gray-50 border-b border-gray-200">
                                    <tr>
                                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">ID</th>
                                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Package Name</th>
                                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Location</th>
                                        <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">Actions</th>
                                    </tr>
                                </thead>
                                <tbody className="bg-white divide-y divide-gray-200">
                                    {packages.map((pkg) => (
                                        <tr key={pkg.id} className="hover:bg-gray-50">
                                            <td className="px-6 py-4 whitespace-nowrap">
                                                <div className="text-sm text-gray-500">#{pkg.id}</div>
                                            </td>
                                            <td className="px-6 py-4 whitespace-nowrap">
                                                <div className="text-sm font-medium text-gray-900">{pkg.name}</div>
                                            </td>
                                            <td className="px-6 py-4">
                                                <div className="text-sm text-gray-900">{getLocationName(pkg.location_id)}</div>
                                            </td>
                                            <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                                                <button
                                                    onClick={() => openEditModal(pkg)}
                                                    className="text-blue-600 hover:text-blue-900 p-2 rounded-full hover:bg-gray-200 transition-colors"
                                                    title="Edit"
                                                >
                                                    <Edit2 className="w-5 h-5" />
                                                </button>
                                                <button
                                                    onClick={() => handleDelete(pkg.id)}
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
                    <div className="fixed inset-0 bg-gray-600 bg-opacity-50 overflow-y-auto h-full w-full z-50 flex justify-center items-center">
                        <div className="bg-white rounded-lg shadow-xl w-full max-w-lg m-4">
                            <div className="p-6">
                                <header className="flex justify-between items-center pb-4 border-b">
                                    <h3 className="text-xl font-bold text-gray-900">
                                        {editingPackage ? 'Edit Package' : 'Create New Package'}
                                    </h3>
                                    <button type="button" onClick={closeModal} className="text-gray-400 hover:text-gray-600">
                                        <X className="w-6 h-6" />
                                    </button>
                                </header>

                                <div className="mt-4 space-y-4">
                                    <div>
                                        <label htmlFor="name" className="block text-sm font-medium text-gray-700">
                                            Package Name <span className="text-red-500">*</span>
                                        </label>
                                        <input
                                            type="text"
                                            id="name"
                                            name="name"
                                            value={formData.name}
                                            onChange={handleInputChange}
                                            required
                                            className="mt-1 block w-full border border-gray-300 rounded-md shadow-sm p-2 focus:ring-blue-500 focus:border-blue-500"
                                            placeholder="e.g., PKG-001 or PALLET-A"
                                        />
                                    </div>

                                    <div>
                                        <label htmlFor="location_id" className="block text-sm font-medium text-gray-700">
                                            Location (Optional)
                                        </label>
                                        <select
                                            id="location_id"
                                            name="location_id"
                                            value={formData.location_id}
                                            onChange={handleInputChange}
                                            className="mt-1 block w-full border border-gray-300 rounded-md shadow-sm p-2 focus:ring-blue-500 focus:border-blue-500"
                                        >
                                            <option value="">-- No Location --</option>
                                            {locations.map(location => (
                                                <option key={location.id} value={location.id}>
                                                    {location.complete_name || location.name}
                                                </option>
                                            ))}
                                        </select>
                                        <p className="mt-1 text-xs text-gray-500">
                                            Current location of the package
                                        </p>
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
                                        {editingPackage ? 'Save Changes' : 'Create Package'}
                                    </button>
                                </footer>
                            </div>
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
};

export default Packages;