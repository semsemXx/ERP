import express from "express";
import cors from "cors";
import { PORT, ODOO_CONFIG } from './config/odoo.config.js';
import { logger } from './middleware/logger.middleware.js';
import routes from './routes/index.js';

const app = express();

// ============================================================================
// MIDDLEWARE
// ============================================================================

app.use(cors());
app.use(express.json());
app.use(logger);

// ============================================================================
// ROUTES
// ============================================================================

app.use('/api', routes);

// ============================================================================
// HEALTH CHECK & INFO
// ============================================================================

app.get('/health', (req, res) => {
  res.json({ 
    status: 'OK', 
    timestamp: new Date().toISOString(),
    odoo_url: ODOO_CONFIG.url,
    database: ODOO_CONFIG.db
  });
});

app.get('/api/info', (req, res) => {
  res.json({
    success: true,
    server: 'Odoo Integration Server',
    version: '1.0.0',
    endpoints: {
      auth: [
        'POST /api/auth/login',
        'POST /api/auth/logout',
        'GET /api/auth/me'
      ],
      products: [
        'GET /api/products',
        'POST /api/products',
        'PUT /api/products/:id',
        'DELETE /api/products/:id'
      ],
      locations: [
        'GET /api/locations',
        'POST /api/locations',
        'PUT /api/locations/:id',
        'DELETE /api/locations/:id'
      ],
      stock: [
        'POST /api/stock/transfer',
        'GET /api/stock/quantities',
        'GET /api/stock/pickings',
        'POST /api/stock/pickings',
        'POST /api/stock/pickings/:id/validate'
      ],
      partners: [
        'GET /api/partners',
        'GET /api/partners/:id',
        'POST /api/partners',
        'PUT /api/partners/:id',
        'DELETE /api/partners/:id',
        'GET /api/customers',
        'GET /api/vendors'
      ],
      sales: [
        'GET /api/sales-orders',
        'GET /api/sales-orders/:id',
        'POST /api/sales-orders',
        'PUT /api/sales-orders/:id',
        'DELETE /api/sales-orders/:id',
        'POST /api/sales-orders/:id/confirm'
      ],
      purchase: [
        'GET /api/purchase-orders',
        'GET /api/purchase-orders/:id',
        'POST /api/purchase-orders',
        'PUT /api/purchase-orders/:id',
        'DELETE /api/purchase-orders/:id',
        'POST /api/purchase-orders/:id/confirm'
      ],
      lots: [
        'GET /api/lots',
        'GET /api/lots/:id',
        'POST /api/lots',
        'PUT /api/lots/:id',
        'DELETE /api/lots/:id'
      ],
      invoices: [
        'GET /api/invoices',
        'GET /api/invoices/:id',
        'POST /api/invoices',
        'PUT /api/invoices/:id',
        'DELETE /api/invoices/:id',
        'POST /api/invoices/:id/post'
      ],
      generic: [
        'GET /api/odoo/query'
      ],
      webhooks: [
        'POST /api/webhooks/n8n/whatsapp'
      ],
      dashboard: [
        'GET /api/dashboard/stats',
        'GET /api/dashboard/inventory-stats'
      ],
      reports: [
        'GET /api/reports/inventory-valuation',
        'GET /api/reports/sales',
        'GET /api/reports/purchases',
        'GET /api/reports/stock-movements',
        'GET /api/reports/product-movements/:id'
      ]
    }
  });
});

// ============================================================================
// ERROR HANDLING
// ============================================================================

// 404 handler
app.use((req, res) => {
  res.status(404).json({
    success: false,
    error: 'Endpoint not found',
    path: req.path,
    hint: 'Visit /api/info for available endpoints'
  });
});

// Global error handler
app.use((err, req, res, next) => {
  console.error('Unhandled error:', err);
  res.status(500).json({
    success: false,
    error: 'Internal server error',
    details: err.message
  });
});

// ============================================================================
// START SERVER
// ============================================================================

app.listen(PORT, '0.0.0.0', () => {
  console.log('\n' + '='.repeat(60));
  console.log('🚀 ODOO INTEGRATION SERVER STARTED');
  console.log('='.repeat(60));
  console.log(`📡 Server:        http://localhost:${PORT}`);
  console.log(`🔗 Odoo URL:      ${ODOO_CONFIG.url}`);
  console.log(`🗄️  Database:      ${ODOO_CONFIG.db}`);
  console.log(`👤 Username:      ${ODOO_CONFIG.username}`);
  console.log('='.repeat(60));
  console.log('\n📋 Quick Start:');
  console.log(`   1. Login:       POST http://localhost:${PORT}/api/auth/login`);
  console.log(`   2. Products:    GET  http://localhost:${PORT}/api/products`);
  console.log(`   3. Generic:     GET  http://localhost:${PORT}/api/odoo/query`);
  console.log(`   4. Info:        GET  http://localhost:${PORT}/api/info`);
  console.log(`   5. Health:      GET  http://localhost:${PORT}/health`);
  console.log('='.repeat(60) + '\n');
});

