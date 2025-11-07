import express from 'express';
import authRoutes from './auth.routes.js';
import productRoutes from './product.routes.js';
import locationRoutes from './location.routes.js';
import stockRoutes from './stock.routes.js';
import queryRoutes from './query.routes.js';
import partnerRoutes from './partner.routes.js';
import salesRoutes from './sales.routes.js';
import purchaseRoutes from './purchase.routes.js';
import lotRoutes from './lot.routes.js';
import invoiceRoutes from './invoice.routes.js';
import uomRoutes from './uom.routes.js';
import companyRoutes from './company.routes.js';
import productCategoryRoutes from './productCategory.routes.js';
import warehouseRoutes from './warehouse.routes.js';
import countryRoutes from './country.routes.js';
import stockRouteRoutes from './stockRoute.routes.js';
import userRoutes from './user.routes.js';
import dashboardRoutes from './dashboard.routes.js';
import reportingRoutes from './reporting.routes.js';
import searchRoutes from './search.routes.js';
import batchRoutes from './batch.routes.js';
import actionsRoutes from './actions.routes.js';
import webhookRoutes from './webhook.routes.js';
import { getCustomers, getVendors } from '../controllers/partner.controller.js';
import { authenticate as authMiddleware } from '../middleware/auth.middleware.js';

const router = express.Router();

// Authentication routes
router.use('/auth', authRoutes);

// Product routes
router.use('/products', productRoutes);

// Location routes
router.use('/locations', locationRoutes);

// Stock routes
router.use('/stock', stockRoutes);

// Generic query route
router.use('/odoo', queryRoutes);

// Partner routes
router.use('/partners', partnerRoutes);
// Legacy routes for customers and vendors (forward to partner controller)
router.get('/customers', authMiddleware, getCustomers);
router.get('/vendors', authMiddleware, getVendors);

// Sales routes
router.use('/sales-orders', salesRoutes);

// Purchase routes
router.use('/purchase-orders', purchaseRoutes);

// Lot routes
router.use('/lots', lotRoutes);

// Invoice routes
router.use('/invoices', invoiceRoutes);

// UOM routes
router.use('/uoms', uomRoutes);

// Company routes
router.use('/companies', companyRoutes);

// Product category routes
router.use('/product-categories', productCategoryRoutes);

// Warehouse routes
router.use('/warehouses', warehouseRoutes);

// Country routes
router.use('/countries', countryRoutes);

// Stock route routes
router.use('/stock/routes', stockRouteRoutes);

// User routes
router.use('/users', userRoutes);

// Dashboard routes
router.use('/dashboard', dashboardRoutes);

// Reporting routes
router.use('/reports', reportingRoutes);

// Search routes
router.use('/search', searchRoutes);

// Batch operation routes
router.use('/batch', batchRoutes);

// Custom actions routes
router.use('/actions', actionsRoutes);

// Webhook routes
router.use('/webhooks', webhookRoutes);

export default router;

