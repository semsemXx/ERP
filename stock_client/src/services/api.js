// api.js - Frontend API Client
// This calls YOUR custom server, NOT Odoo directly

import axios from 'axios';

// Configuration
const API_BASE_URL = process.env.REACT_APP_API_URL || 'http://localhost:5000/api';

// ============================================================================
// API CLIENT CLASS
// ============================================================================

class API {
  constructor() {
    this.client = axios.create({
      baseURL: API_BASE_URL,
      timeout: 30000,
      headers: { 'Content-Type': 'application/json' }
    });

    // Auto-attach token to requests
    this.client.interceptors.request.use((config) => {
      const token = this.getToken();
      if (token) {
        config.headers.Authorization = `Bearer ${token}`;
      }
      return config;
    });

    // Handle auth errors
    this.client.interceptors.response.use(
      (response) => response,
      (error) => {
        if (error.response?.status === 401) {
          this.clearToken();
          // Redirect to login
          if (window.location.pathname !== '/login') {
            window.location.href = '/login';
          }
        }
        return Promise.reject(error);
      }
    );

    this._logs = [];
    this.debug = process.env.NODE_ENV === 'development';
  }

  // ============================================================================
  // SESSION MANAGEMENT
  // ============================================================================

  setToken(token) {
    localStorage.setItem('auth_token', token);
  }

  getToken() {
    return localStorage.getItem('auth_token');
  }

  clearToken() {
    localStorage.removeItem('auth_token');
    localStorage.removeItem('user_info');
  }

  isAuthenticated() {
    return !!this.getToken();
  }

  setUser(user) {
    localStorage.setItem('user_info', JSON.stringify(user));
  }

  getUser() {
    const userStr = localStorage.getItem('user_info');
    return userStr ? JSON.parse(userStr) : null;
  }

  // ============================================================================
  // LOGGING (for debugging)
  // ============================================================================

  _log(entry) {
    try {
      this._logs.unshift({ time: new Date().toISOString(), ...entry });
      if (this._logs.length > 200) this._logs.length = 200;
      if (this.debug) console.debug('[API]', entry);
    } catch (e) {
      // Ignore logging errors
    }
  }

  getLogs() {
    return this._logs.slice();
  }

  clearLogs() {
    this._logs = [];
  }

  setDebug(enabled) {
    this.debug = !!enabled;
  }

  // ============================================================================
  // GENERIC REQUEST HANDLER
  // ============================================================================

  async request(method, endpoint, data = null, config = {}) {
    const started = Date.now();
    try {
      this._log({ type: 'request', method, endpoint, data });
      
      const requestConfig = { 
        method, 
        url: endpoint,
        ...config
      };
      
      if (data) {
        if (method === 'GET') {
          requestConfig.params = data;
        } else {
          requestConfig.data = data;
        }
      }

      const response = await this.client.request(requestConfig);
      const duration = Date.now() - started;
      
      this._log({ type: 'response', method, endpoint, result: response.data, duration });
      return response.data;
    } catch (error) {
      const duration = Date.now() - started;
      const errorMsg = error.response?.data?.error || error.message || 'Unknown error';
      this._log({ type: 'error', method, endpoint, error: errorMsg, duration });
      throw new Error(errorMsg);
    }
  }

  // ============================================================================
  // AUTHENTICATION
  // ============================================================================

  async login(username, password, database = null) {
    const response = await this.request('POST', '/auth/login', {
      username,
      password,
      database
    });
    
    if (response.success && response.token) {
      this.setToken(response.token);
      this.setUser(response.user);
      return response.user;
    }
    
    throw new Error('Login failed');
  }

  async logout() {
    try {
      await this.request('POST', '/auth/logout');
    } finally {
      this.clearToken();
    }
  }

  async getCurrentUser() {
    const response = await this.request('GET', '/auth/me');
    if (response.success) {
      this.setUser(response.user);
      return response.user;
    }
    throw new Error('Failed to get user info');
  }

  // ============================================================================
  // GENERIC ODOO QUERY (Your original flexible endpoint)
  // ============================================================================

  /**
   * Generic query to any Odoo model
   * @param {string} model - Odoo model name (e.g., 'product.product')
   * @param {Object} options - Query options
   * @param {Array} options.domain - Search domain
   * @param {Array} options.fields - Fields to return
   * @param {string} options.method - Odoo method (default: 'search_read')
   * @param {string} options.compute - Compute expression (e.g., 'SUM(field)')
   */
  async query(model, options = {}) {
    const { domain = [], fields = [], method = 'search_read', compute = null } = options;
    
    const params = {
      model,
      method,
      domain: JSON.stringify(domain),
      fields: JSON.stringify(fields)
    };
    
    if (compute) {
      params.compute = compute;
    }

    // Generic query doesn't require authentication (uses default server creds)
    // Remove auth header for this specific request
    const response = await this.client.get('/odoo/query', {
      params,
      headers: {} // Override to not include auth
    });
    
    return response.data;
  }

  // ============================================================================
  // PRODUCTS
  // ============================================================================

  async fetchProducts(search = '', limit = 1000) {
    const response = await this.request('GET', '/products', { search, limit });
    return response.data;
  }

  async getProduct(productId) {
    const products = await this.fetchProducts();
    return products.find(p => p.id === productId);
  }

  async searchProducts(searchTerm) {
    return this.fetchProducts(searchTerm, 100);
  }

  async createProduct(data) {
    const response = await this.request('POST', '/products', data);
    return response.data;
  }

  async updateProduct(productId, data) {
    const response = await this.request('PUT', `/products/${productId}`, data);
    return response.data;
  }

  async deleteProduct(productId) {
    const response = await this.request('DELETE', `/products/${productId}`);
    return response;
  }

  // ============================================================================
  // PARTNERS
  // ============================================================================

  /**
   * Fetch all partners
   * @param {Object} filters - Optional filters
   * @param {number} filters.limit - Maximum number of records
   * @param {boolean} filters.is_company - Filter by company type
   * @param {boolean} filters.is_customer - Filter customers only
   * @param {boolean} filters.is_supplier - Filter vendors only
   */
  async fetchPartners(filters = {}) {
    const params = { limit: filters.limit || 1000 };
    
    if (filters.is_company !== undefined) {
      params.is_company = filters.is_company;
    }
    if (filters.is_customer) {
      params.is_customer = true;
    }
    if (filters.is_supplier) {
      params.is_supplier = true;
    }
    
    const response = await this.request('GET', '/partners', params);
    return response.data;
  }

  async getPartner(partnerId) {
    const response = await this.request('GET', `/partners/${partnerId}`);
    return response.data;
  }

  async searchPartners(searchTerm, filterType = 'all') {
    const params = { search: searchTerm };
    if (filterType !== 'all') {
      params.type = filterType;
    }
    const response = await this.request('GET', '/partners', params);
    return response.data;
  }

  async createPartner(data) {
    const response = await this.request('POST', '/partners', data);
    return response.data;
  }

  async updatePartner(partnerId, data) {
    const response = await this.request('PUT', `/partners/${partnerId}`, data);
    return response.data;
  }

  async deletePartner(partnerId) {
    const response = await this.request('DELETE', `/partners/${partnerId}`);
    return response;
  }

  // ============================================================================
  // LOCATIONS
  // ============================================================================

  async fetchLocations(usage = null) {
    const params = usage ? { usage } : {};
    const response = await this.request('GET', '/locations', params);
    return response.data;
  }

  async getInternalLocations() {
    return this.fetchLocations('internal');
  }

  async createLocation(data) {
    const response = await this.request('POST', '/locations', data);
    return response.data;
  }

  async updateLocation(locationId, data) {
    const response = await this.request('PUT', `/locations/${locationId}`, data);
    return response.data;
  }

  async deleteLocation(locationId) {
    const response = await this.request('DELETE', `/locations/${locationId}`);
    return response;
  }

  // ============================================================================
  // STOCK OPERATIONS
  // ============================================================================

  async createStockTransfer(data) {
    const response = await this.request('POST', '/stock/transfer', data);
    return response;
  }

  async fetchQuantities(filters = {}) {
    const response = await this.request('GET', '/stock/quantities', filters);
    return response.data;
  }

  async getProductQuantities(productId) {
    return this.fetchQuantities({ product_id: productId });
  }

  async getLocationQuantities(locationId) {
    return this.fetchQuantities({ location_id: locationId });
  }

  async fetchPickings(filters = {}) {
    const response = await this.request('GET', '/stock/pickings', filters);
    return response.data;
  }

  async createPicking(data) {
    const response = await this.request('POST', '/stock/pickings', data);
    return response.data;
  }

  async validatePicking(pickingId) {
    const response = await this.request('POST', `/stock/pickings/${pickingId}/validate`);
    return response;
  }

  // ============================================================================
  // SALES ORDERS
  // ============================================================================

  async fetchCustomers() {
    const response = await this.request('GET', '/customers');
    return response.data;
  }

  async createSalesOrder(data) {
    const response = await this.request('POST', '/sales-orders', data);
    return response;
  }

  async fetchSalesOrders(limit = 100) {
    const response = await this.request('GET', '/sales-orders', { limit });
    return response.data;
  }

  async getSalegsOrder(orderId) {
    const response = await this.request('GET', `/sales-orders/${orderId}`);
    return response.data;
  }

  async updateSalesOrder(orderId, data) {
    const response = await this.request('PUT', `/sales-orders/${orderId}`, data);
    return response.data;
  }

  async deleteSalesOrder(orderId) {
    const response = await this.request('DELETE', `/sales-orders/${orderId}`);
    return response;
  }

  async confirmSalesOrder(orderId) {
    const response = await this.request('POST', `/sales-orders/${orderId}/confirm`);
    return response;
  }

  // ============================================================================
  // PURCHASE ORDERS
  // ============================================================================

  async fetchVendors() {
    const response = await this.request('GET', '/vendors');
    return response.data;
  }

  async createPurchaseOrder(data) {
    const response = await this.request('POST', '/purchase-orders', data);
    return response;
  }

  async fetchPurchaseOrders(limit = 100) {
    const response = await this.request('GET', '/purchase-orders', { limit });
    return response.data;
  }

  async getPurchaseOrder(orderId) {
    const response = await this.request('GET', `/purchase-orders/${orderId}`);
    return response.data;
  }

  async updatePurchaseOrder(orderId, data) {
    const response = await this.request('PUT', `/purchase-orders/${orderId}`, data);
    return response.data;
  }

  async deletePurchaseOrder(orderId) {
    const response = await this.request('DELETE', `/purchase-orders/${orderId}`);
    return response;
  }

  async confirmPurchaseOrder(orderId) {
    const response = await this.request('POST', `/purchase-orders/${orderId}/confirm`);
    return response;
  }

  // ============================================================================
  // INVOICES
  // ============================================================================

  async fetchInvoices(filters = {}) {
    const params = { limit: filters.limit || 100 };
    if (filters.partner_id) params.partner_id = filters.partner_id;
    if (filters.state) params.state = filters.state;
    
    const response = await this.request('GET', '/invoices', params);
    return response.data;
  }

  async getInvoice(invoiceId) {
    const response = await this.request('GET', `/invoices/${invoiceId}`);
    return response.data;
  }

  async createInvoice(data) {
    const response = await this.request('POST', '/invoices', data);
    return response.data;
  }

  async updateInvoice(invoiceId, data) {
    const response = await this.request('PUT', `/invoices/${invoiceId}`, data);
    return response.data;
  }

  async deleteInvoice(invoiceId) {
    const response = await this.request('DELETE', `/invoices/${invoiceId}`);
    return response;
  }

  async postInvoice(invoiceId) {
    const response = await this.request('POST', `/invoices/${invoiceId}/post`);
    return response;
  }

  // ============================================================================
  // LOTS/SERIALS
  // ============================================================================

  async fetchLots(productId = null) {
    const params = productId ? { product_id: productId } : {};
    const response = await this.request('GET', '/lots', params);
    return response.data;
  }

  async fetchLotsByProduct(productId) {
    return this.fetchLots(productId);
  }

  async getLot(lotId) {
    const response = await this.request('GET', `/lots/${lotId}`);
    return response.data;
  }

  async createLot(data) {
    const response = await this.request('POST', '/lots', data);
    return response.data;
  }

  async updateLot(lotId, data) {
    const response = await this.request('PUT', `/lots/${lotId}`, data);
    return response.data;
  }

  async deleteLot(lotId) {
    const response = await this.request('DELETE', `/lots/${lotId}`);
    return response;
  }

  // ============================================================================
  // UNITS OF MEASURE
  // ============================================================================

  async fetchUOMs() {
    const response = await this.request('GET', '/uoms');
    return response.data;
  }

  async getUOM(uomId) {
    const response = await this.request('GET', `/uoms/${uomId}`);
    return response.data;
  }

  // ============================================================================
  // COMPANIES
  // ============================================================================

  async fetchCompanies() {
    const response = await this.request('GET', '/companies');
    return response.data;
  }

  async getDefaultCompany() {
    const response = await this.request('GET', '/companies/default');
    return response.data.id;
  }

  async getCompany(companyId) {
    const response = await this.request('GET', `/companies/${companyId}`);
    return response.data;
  }

  // ============================================================================
  // PRODUCT CATEGORIES
  // ============================================================================

  async fetchProductCategories() {
    const response = await this.request('GET', '/product-categories');
    return response.data;
  }

  async getProductCategory(categoryId) {
    const response = await this.request('GET', `/product-categories/${categoryId}`);
    return response.data;
  }

  async createProductCategory(data) {
    const response = await this.request('POST', '/product-categories', data);
    return response.data;
  }

  async updateProductCategory(categoryId, data) {
    const response = await this.request('PUT', `/product-categories/${categoryId}`, data);
    return response.data;
  }

  async deleteProductCategory(categoryId) {
    const response = await this.request('DELETE', `/product-categories/${categoryId}`);
    return response;
  }

  // ============================================================================
  // COUNTRIES
  // ============================================================================

  async fetchCountries() {
    const response = await this.request('GET', '/countries');
    return response.data;
  }

  async getCountry(countryId) {
    const response = await this.request('GET', `/countries/${countryId}`);
    return response.data;
  }

  // ============================================================================
  // WAREHOUSES
  // ============================================================================

  async fetchWarehouses() {
    const response = await this.request('GET', '/warehouses');
    return response.data;
  }

  async getDefaultWarehouse() {
    const response = await this.request('GET', '/warehouses/default');
    return response.data;
  }

  async getWarehouse(warehouseId) {
    const response = await this.request('GET', `/warehouses/${warehouseId}`);
    return response.data;
  }

  async createWarehouse(data) {
    const response = await this.request('POST', '/warehouses', data);
    return response.data;
  }

  async updateWarehouse(warehouseId, data) {
    const response = await this.request('PUT', `/warehouses/${warehouseId}`, data);
    return response.data;
  }

  async deleteWarehouse(warehouseId) {
    const response = await this.request('DELETE', `/warehouses/${warehouseId}`);
    return response;
  }

  // ============================================================================
  // STOCK ROUTES
  // ============================================================================

  async fetchRoutes() {
    const response = await this.request('GET', '/stock/routes');
    return response.data;
  }

  async getRoute(routeId) {
    const response = await this.request('GET', `/stock/routes/${routeId}`);
    return response.data;
  }

  // ============================================================================
  // REPORTING / ANALYTICS
  // ============================================================================

  async getInventoryValuation(filters = {}) {
    const response = await this.request('GET', '/reports/inventory-valuation', filters);
    return response.data;
  }

  async getSalesReport(filters = {}) {
    const response = await this.request('GET', '/reports/sales', filters);
    return response.data;
  }

  async getPurchaseReport(filters = {}) {
    const response = await this.request('GET', '/reports/purchases', filters);
    return response.data;
  }

  async getStockMovementsReport(filters = {}) {
    const response = await this.request('GET', '/reports/stock-movements', filters);
    return response.data;
  }

  async getProductMovementsReport(productId, filters = {}) {
    const response = await this.request('GET', `/reports/product-movements/${productId}`, filters);
    return response.data;
  }

  // ============================================================================
  // USERS & PERMISSIONS
  // ============================================================================

  async fetchUsers() {
    const response = await this.request('GET', '/users');
    return response.data;
  }

  async getUser(userId) {
    const response = await this.request('GET', `/users/${userId}`);
    return response.data;
  }

  async createUser(data) {
    const response = await this.request('POST', '/users', data);
    return response.data;
  }

  async updateUser(userId, data) {
    const response = await this.request('PUT', `/users/${userId}`, data);
    return response.data;
  }

  async deleteUser(userId) {
    const response = await this.request('DELETE', `/users/${userId}`);
    return response;
  }

  async changePassword(userId, newPassword) {
    const response = await this.request('POST', `/users/${userId}/change-password`, {
      password: newPassword
    });
    return response;
  }

  // ============================================================================
  // SETTINGS / CONFIGURATION
  // ============================================================================

  async getSettings() {
    const response = await this.request('GET', '/settings');
    return response.data;
  }

  async updateSettings(data) {
    const response = await this.request('PUT', '/settings', data);
    return response.data;
  }

  async getSetting(key) {
    const response = await this.request('GET', `/settings/${key}`);
    return response.data;
  }

  async setSetting(key, value) {
    const response = await this.request('PUT', `/settings/${key}`, { value });
    return response.data;
  }

  // ============================================================================
  // BATCH OPERATIONS
  // ============================================================================

  async batchUpdate(model, ids, values) {
    const response = await this.request('POST', '/batch/update', {
      model,
      ids,
      values
    });
    return response;
  }

  async batchDelete(model, ids) {
    const response = await this.request('POST', '/batch/delete', {
      model,
      ids
    });
    return response;
  }

  async batchCreate(model, records) {
    const response = await this.request('POST', '/batch/create', {
      model,
      records
    });
    return response;
  }

  // ============================================================================
  // FILE UPLOADS (for attachments)
  // ============================================================================

  async uploadFile(file, model, recordId) {
    const formData = new FormData();
    formData.append('file', file);
    formData.append('model', model);
    formData.append('record_id', recordId);

    const response = await this.client.post('/attachments', formData, {
      headers: {
        'Content-Type': 'multipart/form-data'
      }
    });
    
    return response.data;
  }

  async fetchAttachments(model, recordId) {
    const response = await this.request('GET', '/attachments', {
      model,
      record_id: recordId
    });
    return response.data;
  }

  async downloadAttachment(attachmentId) {
    const response = await this.request('GET', `/attachments/${attachmentId}/download`);
    return response;
  }

  async deleteAttachment(attachmentId) {
    const response = await this.request('DELETE', `/attachments/${attachmentId}`);
    return response;
  }

  // ============================================================================
  // DASHBOARD / STATISTICS
  // ============================================================================

  async getDashboardStats() {
    const response = await this.request('GET', '/dashboard/stats');
    return response.data;
  }

  async getInventoryStats() {
    const response = await this.request('GET', '/dashboard/inventory-stats');
    return response.data;
  }

  async getSalesStats(period = 'month') {
    const response = await this.request('GET', '/dashboard/sales-stats', { period });
    return response.data;
  }

  async getPurchaseStats(period = 'month') {
    const response = await this.request('GET', '/dashboard/purchase-stats', { period });
    return response.data;
  }

  // ============================================================================
  // NOTIFICATIONS
  // ============================================================================

  async fetchNotifications(unreadOnly = false) {
    const response = await this.request('GET', '/notifications', { unread_only: unreadOnly });
    return response.data;
  }

  async markNotificationAsRead(notificationId) {
    const response = await this.request('POST', `/notifications/${notificationId}/read`);
    return response;
  }

  async markAllNotificationsAsRead() {
    const response = await this.request('POST', '/notifications/mark-all-read');
    return response;
  }

  async deleteNotification(notificationId) {
    const response = await this.request('DELETE', `/notifications/${notificationId}`);
    return response;
  }

  // ============================================================================
  // ACTIVITY LOGS
  // ============================================================================

  async fetchActivityLogs(filters = {}) {
    const response = await this.request('GET', '/activity-logs', filters);
    return response.data;
  }

  async getActivityLog(logId) {
    const response = await this.request('GET', `/activity-logs/${logId}`);
    return response.data;
  }

  // ============================================================================
  // CUSTOM ACTIONS
  // ============================================================================

  /**
   * Execute a custom action on the backend
   * @param {string} action - Action name
   * @param {Object} params - Action parameters
   */
  async executeAction(action, params = {}) {
    const response = await this.request('POST', `/actions/${action}`, params);
    return response;
  }

  // ============================================================================
  // SEARCH (Global Search)
  // ============================================================================

  async globalSearch(query, models = []) {
    const response = await this.request('GET', '/search', {
      q: query,
      models: models.join(',')
    });
    return response.data;
  }
}

// ============================================================================
// EXPORT SINGLETON INSTANCE
// ============================================================================

export const api = new API();
export default API;