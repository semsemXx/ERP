import React, { useState, useEffect } from 'react';
import {
  TrendingUp,
  TrendingDown,
  Package,
  ShoppingCart,
  ShoppingBag,
  DollarSign,
  Users,
  Warehouse,
  AlertCircle,
  Loader2,
  RefreshCw,
  BarChart3,
  PieChart,
  Activity
} from 'lucide-react';
import { api } from '../services/api';
const Dashboard = () => {
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
 
  // Dashboard statistics
  const [dashboardStats, setDashboardStats] = useState(null);
  const [inventoryStats, setInventoryStats] = useState(null);
  const [salesStats, setSalesStats] = useState(null);
  const [purchaseStats, setPurchaseStats] = useState(null);
 
  // Additional data
  const [recentSalesOrders, setRecentSalesOrders] = useState([]);
  const [recentPurchaseOrders, setRecentPurchaseOrders] = useState([]);
  const [lowStockProducts, setLowStockProducts] = useState([]);
  const [topProducts, setTopProducts] = useState([]);
 
  const [selectedPeriod, setSelectedPeriod] = useState('month');
  useEffect(() => {
    loadDashboardData();
  }, [selectedPeriod]);
  const loadDashboardData = async () => {
    try {
      setLoading(true);
      setError('');
      // Load all dashboard data in parallel
      await Promise.all([
        loadGeneralStats(),
        loadInventoryData(),
        loadSalesData(),
        loadPurchaseData(),
        loadRecentOrders(),
      ]);
    } catch (err) {
      setError('Failed to load dashboard data: ' + err.message);
      console.error('Dashboard error:', err);
    } finally {
      setLoading(false);
    }
  };
  const loadGeneralStats = async () => {
    try {
      const stats = await api.getDashboardStats();
      setDashboardStats(stats);
      console.log('Dashboard stats:', stats);
    } catch (err) {
      console.error('Failed to load general stats:', err);
    }
  };
  const loadInventoryData = async () => {
    try {
      const stats = await api.getInventoryStats();
      setInventoryStats(stats);
      // Get products with low stock (example threshold)
      const products = await api.fetchProducts('', 1000);
      const lowStock = products.filter(p => p.qty_available < 10).slice(0, 5);
      setLowStockProducts(lowStock);
    } catch (err) {
      console.error('Failed to load inventory stats:', err);
    }
  };
  const loadSalesData = async () => {
    try {
      // Assuming api.getSalesStats returns the Array of sales orders directly
      const salesOrders = await api.getSalesStats(selectedPeriod); 
      
      console.log('Sales stats:', salesOrders);
      
      // Calculate the total sales from the orders
      const totalSalesAmount = salesOrders.reduce((total, order) => {
        // Ensure amount_total exists and is a number, defaulting to 0
        const amount = typeof order.amount_total === 'number' ? order.amount_total : 0;
        return total + amount;
      }, 0);

      // Create a stats object to match the structure expected by StatCard
      const calculatedStats = {
        total_sales: totalSalesAmount,
        // You'd need to calculate growth_rate separately if needed
        growth_rate: 0, // Placeholder
      };

      // Set the calculated stats
      setSalesStats(calculatedStats); 
      console.log('Sales stats:', calculatedStats);

    } catch (err) {
      console.error('Failed to load sales stats:', err);
    }
  };
  const loadPurchaseData = async () => {
    try {
      const stats = await api.getPurchaseStats(selectedPeriod);
      setPurchaseStats(stats);
    } catch (err) {
      console.error('Failed to load purchase stats:', err);
    }
  };
  const loadRecentOrders = async () => {
    try {
      const [sales, purchases] = await Promise.all([
        api.fetchSalesOrders(5),
        api.fetchPurchaseOrders(5),
      ]);
      setRecentSalesOrders(sales);
      setRecentPurchaseOrders(purchases);
    } catch (err) {
      console.error('Failed to load recent orders:', err);
    }
  };
  const handleRefresh = async () => {
    setRefreshing(true);
    await loadDashboardData();
    setRefreshing(false);
  };
  const formatCurrency = (amount) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
    }).format(amount || 0);
  };
  const formatNumber = (num) => {
    return new Intl.NumberFormat('en-US').format(num || 0);
  };
  const getStatusColor = (state) => {
    const colors = {
      draft: 'bg-gray-100 text-gray-800',
      sale: 'bg-green-100 text-green-800',
      done: 'bg-blue-100 text-blue-800',
      cancel: 'bg-red-100 text-red-800',
      purchase: 'bg-purple-100 text-purple-800',
    };
    return colors[state] || 'bg-gray-100 text-gray-800';
  };
  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <Loader2 className="w-12 h-12 animate-spin text-blue-600 mx-auto mb-4" />
          <p className="text-gray-600 text-lg">Loading dashboard...</p>
        </div>
      </div>
    );
  }
  return (
    <div className="min-h-screen bg-gray-50 p-6">
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="flex justify-between items-center mb-6">
          <div>
            <h1 className="text-3xl font-extrabold text-gray-900 flex items-center gap-2">
              <BarChart3 className="w-8 h-8 text-blue-600" />
              Dashboard
            </h1>
            <p className="text-gray-500 mt-1">Overview of your business metrics</p>
          </div>
          <div className="flex gap-3">
            <select
              value={selectedPeriod}
              onChange={(e) => setSelectedPeriod(e.target.value)}
              className="px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
            >
              <option value="day">Today</option>
              <option value="week">This Week</option>
              <option value="month">This Month</option>
              <option value="year">This Year</option>
            </select>
            <button
              onClick={handleRefresh}
              disabled={refreshing}
              className="flex items-center gap-2 bg-white border border-gray-300 px-4 py-2 rounded-lg hover:bg-gray-50 transition-colors disabled:opacity-50"
            >
              <RefreshCw className={`w-5 h-5 ${refreshing ? 'animate-spin' : ''}`} />
              Refresh
            </button>
          </div>
        </div>
        {error && (
          <div className="bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded-lg mb-6 flex items-center gap-2">
            <AlertCircle className="w-5 h-5" />
            {error}
          </div>
        )}
        {/* Main Stats Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-6">
          {/* Total Sales */}
          <StatCard
            title="Total Sales"
            value={formatCurrency(salesStats?.total_sales || 0)}
            change={salesStats?.growth_rate || 0}
            icon={<ShoppingCart className="w-6 h-6" />}
            color="blue"
          />
          {/* Total Purchases */}
          <StatCard
            title="Total Purchases"
            value={formatCurrency(purchaseStats?.total_purchases || 0)}
            change={purchaseStats?.growth_rate || 0}
            icon={<ShoppingBag className="w-6 h-6" />}
            color="purple"
          />
          {/* Inventory Value */}
          <StatCard
            title="Inventory Value"
            value={formatCurrency(inventoryStats?.total_value || 0)}
            icon={<Package className="w-6 h-6" />}
            color="green"
            subtitle={`${formatNumber(inventoryStats?.total_quantity || 0)} items`}
          />
          {/* Active Orders */}
          <StatCard
            title="Active Orders"
            value={dashboardStats?.active_orders || 0}
            icon={<Activity className="w-6 h-6" />}
            color="orange"
            subtitle={`${dashboardStats?.pending_shipments || 0} pending`}
          />
        </div>
        {/* Secondary Stats Grid */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-6">
          <div className="bg-white rounded-lg shadow-sm p-6">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-semibold text-gray-900">Customers</h3>
              <Users className="w-5 h-5 text-blue-600" />
            </div>
            <p className="text-3xl font-bold text-gray-900">
              {formatNumber(dashboardStats?.total_customers || 0)}
            </p>
            <p className="text-sm text-gray-500 mt-1">Active customers</p>
          </div>
          <div className="bg-white rounded-lg shadow-sm p-6">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-semibold text-gray-900">Products</h3>
              <Package className="w-5 h-5 text-green-600" />
            </div>
            <p className="text-3xl font-bold text-gray-900">
              {formatNumber(inventoryStats?.total_products || 0)}
            </p>
            <p className="text-sm text-gray-500 mt-1">
              {inventoryStats?.low_stock_count || 0} low stock
            </p>
          </div>
          <div className="bg-white rounded-lg shadow-sm p-6">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-semibold text-gray-900">Warehouses</h3>
              <Warehouse className="w-5 h-5 text-purple-600" />
            </div>
            <p className="text-3xl font-bold text-gray-900">
              {formatNumber(dashboardStats?.total_warehouses || 0)}
            </p>
            <p className="text-sm text-gray-500 mt-1">Storage locations</p>
          </div>
        </div>
        {/* Charts and Tables Row */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
          {/* Recent Sales Orders */}
          <div className="bg-white rounded-lg shadow-sm p-6">
            <h3 className="text-lg font-semibold text-gray-900 mb-4 flex items-center gap-2">
              <ShoppingCart className="w-5 h-5 text-blue-600" />
              Recent Sales Orders
            </h3>
            {recentSalesOrders.length === 0 ? (
              <p className="text-gray-500 text-center py-4">No sales orders found</p>
            ) : (
              <div className="space-y-3">
                {recentSalesOrders.map((order) => (
                  <div
                    key={order.id}
                    className="flex items-center justify-between p-3 bg-gray-50 rounded-lg hover:bg-gray-100 transition-colors"
                  >
                    <div className="flex-1">
                      <p className="font-medium text-gray-900">{order.name}</p>
                      <p className="text-sm text-gray-500">
                        {order.partner_id?.[1] || 'Unknown Customer'}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="font-semibold text-gray-900">
                        {formatCurrency(order.amount_total)}
                      </p>
                      <span className={`text-xs px-2 py-1 rounded-full ${getStatusColor(order.state)}`}>
                        {order.state}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
          {/* Recent Purchase Orders */}
          <div className="bg-white rounded-lg shadow-sm p-6">
            <h3 className="text-lg font-semibold text-gray-900 mb-4 flex items-center gap-2">
              <ShoppingBag className="w-5 h-5 text-purple-600" />
              Recent Purchase Orders
            </h3>
            {recentPurchaseOrders.length === 0 ? (
              <p className="text-gray-500 text-center py-4">No purchase orders found</p>
            ) : (
              <div className="space-y-3">
                {recentPurchaseOrders.map((order) => (
                  <div
                    key={order.id}
                    className="flex items-center justify-between p-3 bg-gray-50 rounded-lg hover:bg-gray-100 transition-colors"
                  >
                    <div className="flex-1">
                      <p className="font-medium text-gray-900">{order.name}</p>
                      <p className="text-sm text-gray-500">
                        {order.partner_id?.[1] || 'Unknown Vendor'}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="font-semibold text-gray-900">
                        {formatCurrency(order.amount_total)}
                      </p>
                      <span className={`text-xs px-2 py-1 rounded-full ${getStatusColor(order.state)}`}>
                        {order.state}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
        {/* Low Stock Alert */}
        {lowStockProducts.length > 0 && (
          <div className="bg-white rounded-lg shadow-sm p-6">
            <h3 className="text-lg font-semibold text-gray-900 mb-4 flex items-center gap-2">
              <AlertCircle className="w-5 h-5 text-orange-600" />
              Low Stock Alert
            </h3>
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead className="bg-gray-50">
                  <tr>
                    <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase">
                      Product
                    </th>
                    <th className="px-4 py-2 text-right text-xs font-medium text-gray-500 uppercase">
                      Available
                    </th>
                    <th className="px-4 py-2 text-right text-xs font-medium text-gray-500 uppercase">
                      Price
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-200">
                  {lowStockProducts.map((product) => (
                    <tr key={product.id} className="hover:bg-gray-50">
                      <td className="px-4 py-3">
                        <p className="font-medium text-gray-900">{product.name}</p>
                        <p className="text-sm text-gray-500">{product.default_code || 'N/A'}</p>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <span className="text-orange-600 font-semibold">
                          {formatNumber(product.qty_available)}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right font-medium text-gray-900">
                        {formatCurrency(product.list_price)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
// Reusable StatCard Component
const StatCard = ({ title, value, change, icon, color, subtitle }) => {
  const colorClasses = {
    blue: 'bg-blue-100 text-blue-600',
    green: 'bg-green-100 text-green-600',
    purple: 'bg-purple-100 text-purple-600',
    orange: 'bg-orange-100 text-orange-600',
  };
  return (
    <div className="bg-white rounded-lg shadow-sm p-6">
      <div className="flex items-center justify-between mb-3">
        <h3 className="text-sm font-medium text-gray-500">{title}</h3>
        <div className={`p-2 rounded-lg ${colorClasses[color]}`}>
          {icon}
        </div>
      </div>
      <p className="text-2xl font-bold text-gray-900 mb-1">{value}</p>
      {subtitle && (
        <p className="text-sm text-gray-500">{subtitle}</p>
      )}
      {change !== undefined && (
        <div className="flex items-center gap-1 mt-2">
          {change >= 0 ? (
            <TrendingUp className="w-4 h-4 text-green-600" />
          ) : (
            <TrendingDown className="w-4 h-4 text-red-600" />
          )}
          <span className={`text-sm font-medium ${change >= 0 ? 'text-green-600' : 'text-red-600'}`}>
            {Math.abs(change)}%
          </span>
          <span className="text-sm text-gray-500">vs last period</span>
        </div>
      )}
    </div>
  );
};
export default Dashboard;