// server.js - Complete Backend Server for Odoo Integration
// Combines generic query endpoint + structured CRUD endpoints

import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import axios from "axios";

dotenv.config();

const app = express();

// ============================================================================
// MIDDLEWARE
// ============================================================================

app.use(cors());
app.use(express.json());

// Request logging middleware
app.use((req, res, next) => {
  console.log(`\n[${new Date().toISOString()}] ${req.method} ${req.path}`);
  next();
});

// ============================================================================
// CONFIGURATION
// ============================================================================

const ODOO_CONFIG = {
  url: process.env.ODOO_URL || "http://localhost:8069",
  db: process.env.ODOO_DB || "your_database",
  username: process.env.ODOO_USERNAME || "admin",
  password: process.env.ODOO_PASSWORD || "admin"
};

const PORT = process.env.PORT || 5000;

// In-memory session store (use Redis in production)
const sessions = new Map();

// ============================================================================
// HELPER FUNCTIONS
// ============================================================================

const safeInt = (value) => (value !== null && value !== undefined ? parseInt(value) : false);
const safeFloat = (value) => (value !== null && value !== undefined ? parseFloat(value) : 0.0);

function generateSessionToken() {
  return Math.random().toString(36).substring(2) + Date.now().toString(36);
}

// ============================================================================
// ODOO COMMUNICATION LAYER
// ============================================================================

class OdooConnector {
  constructor() {
    this.client = axios.create({
      baseURL: ODOO_CONFIG.url,
      timeout: 30000,
      headers: { 'Content-Type': 'application/json' }
    });
  }

  async call(service, method, args = []) {
    const payload = {
      jsonrpc: "2.0",
      method: "call",
      params: { service, method, args },
      id: Math.floor(Math.random() * 1000000)
    };

    try {
      console.log(`📞 Odoo RPC: ${service}.${method}`);
      const response = await this.client.post('/jsonrpc', payload);
      const data = response.data;
      
      if (!data) throw new Error('Empty response from Odoo');
      
      if (data.error) {
        const msg = data.error.data?.message || data.error.message || JSON.stringify(data.error);
        console.error(`❌ Odoo Error: ${msg}`);
        throw new Error(msg);
      }
      
      console.log(`✅ Odoo RPC Success`);
      return data.result;
    } catch (error) {
      const errorMsg = error.response?.data?.error?.data?.message || error.message || 'Unknown error';
      console.error(`❌ RPC Error: ${errorMsg}`);
      throw new Error(errorMsg);
    }
  }

  async authenticate(db, username, password) {
    console.log(`🔑 Authenticating: ${username} @ ${db}`);
    const uid = await this.call('common', 'authenticate', [db, username, password, {}]);
    if (!uid) throw new Error('Invalid credentials');
    console.log(`✅ Authenticated: UID ${uid}`);
    return uid;
  }

  async execute(db, uid, password, model, method, args = [], kwargs = {}) {
    return this.call('object', 'execute_kw', [db, uid, password, model, method, args, kwargs]);
  }
}

const odoo = new OdooConnector();

// ============================================================================
// DATA TRANSFORMATION HELPERS
// ============================================================================

function transformOdooData(records, computeExpression = null) {
  if (!records || !Array.isArray(records)) {
    return {
      records: [],
      computed: null,
      count: 0
    };
  }

  // Transform each record
  const transformedRecords = records.map(record => {
    const transformed = {};
    
    for (const [key, value] of Object.entries(record)) {
      // Handle many2one fields [id, name]
      if (Array.isArray(value) && value.length === 2 && typeof value[0] === 'number') {
        transformed[key] = {
          id: value[0],
          name: value[1]
        };
      }
      // Handle many2many fields [id1, id2, ...]
      else if (Array.isArray(value) && value.every(v => typeof v === 'number')) {
        transformed[key] = value;
      }
      // Handle regular fields
      else {
        transformed[key] = value;
      }
    }
    
    return transformed;
  });

  // Calculate computed value if expression provided
  let computedValue = null;
  if (computeExpression) {
    computedValue = calculateCompute(transformedRecords, computeExpression);
  }

  return {
    records: transformedRecords,
    computed: computedValue,
    count: transformedRecords.length
  };
}

function calculateCompute(records, expression) {
  try {
    // Handle SUM expressions
    if (expression.startsWith('SUM(')) {
      const fieldExpression = expression.match(/SUM\((.*)\)/)[1];
      let sum = 0;
      records.forEach(record => {
        const value = evaluateExpression(record, fieldExpression);
        sum += value || 0;
      });
      return sum;
    }
    
    // Handle AVG expressions
    if (expression.startsWith('AVG(')) {
      const fieldExpression = expression.match(/AVG\((.*)\)/)[1];
      let sum = 0;
      records.forEach(record => {
        const value = evaluateExpression(record, fieldExpression);
        sum += value || 0;
      });
      return records.length > 0 ? sum / records.length : 0;
    }
    
    // Handle COUNT
    if (expression === 'COUNT()' || expression === 'COUNT') {
      return records.length;
    }
    
    return null;
  } catch (error) {
    console.error('Error calculating compute:', error);
    return null;
  }
}

function evaluateExpression(record, expression) {
  try {
    let evaluable = expression;
    
    for (const [key, value] of Object.entries(record)) {
      const fieldValue = typeof value === 'object' && value !== null && 'id' in value 
        ? value.id 
        : (value || 0);
      
      evaluable = evaluable.replace(new RegExp(`\\b${key}\\b`, 'g'), fieldValue);
    }
    
    return Function(`"use strict"; return (${evaluable})`)();
  } catch (error) {
    return 0;
  }
}

// ============================================================================
// AUTHENTICATION MIDDLEWARE
// ============================================================================

function authenticate(req, res, next) {
  const authHeader = req.headers.authorization;
  
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ 
      success: false, 
      error: 'Missing or invalid authorization header' 
    });
  }

  const token = authHeader.substring(7);
  const session = sessions.get(token);

  if (!session) {
    return res.status(401).json({ 
      success: false, 
      error: 'Invalid or expired session' 
    });
  }

  // Attach session to request
  req.session = session;
  next();
}

// ============================================================================
// AUTHENTICATION ROUTES
// ============================================================================

app.post('/api/auth/login', async (req, res) => {
  try {
    const { username, password, database } = req.body;
    
    if (!username || !password) {
      return res.status(400).json({ 
        success: false, 
        error: 'Username and password required' 
      });
    }

    const db = database || ODOO_CONFIG.db;
    const uid = await odoo.authenticate(db, username, password);

    // Create session
    const token = generateSessionToken();
    sessions.set(token, {
      db,
      uid,
      username,
      password, // NOTE: Encrypt in production!
      createdAt: Date.now()
    });

    // Get user info
    const userInfo = await odoo.execute(db, uid, password, 'res.users', 'read', 
      [[uid]], 
      { fields: ['id', 'name', 'login', 'groups_id', 'company_id'] }
    );

    res.json({
      success: true,
      token,
      user: userInfo[0]
    });
  } catch (error) {
    console.error('Login error:', error);
    res.status(401).json({ success: false, error: error.message });
  }
});

app.post('/api/auth/logout', authenticate, (req, res) => {
  const token = req.headers.authorization.substring(7);
  sessions.delete(token);
  res.json({ success: true });
});

app.get('/api/auth/me', authenticate, async (req, res) => {
  try {
    const { db, uid, password } = req.session;
    const userInfo = await odoo.execute(db, uid, password, 'res.users', 'read', 
      [[uid]], 
      { fields: ['id', 'name', 'login', 'groups_id', 'company_id'] }
    );
    res.json({ success: true, user: userInfo[0] });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// ============================================================================
// GENERIC QUERY ENDPOINT (Your Original)
// ============================================================================

app.get("/api/odoo/query", async (req, res) => {
  try {
    console.log("\n========== GENERIC QUERY REQUEST ==========");
    console.log("📥 Query Parameters:", JSON.stringify(req.query, null, 2));

    const { 
      model, 
      method = "search_read",
      domain,
      fields,
      compute 
    } = req.query;

    if (!model) {
      return res.status(400).json({
        success: false,
        error: "Missing required parameter: model"
      });
    }

    // Authenticate (using default credentials for generic endpoint)
    const auth = await odoo.authenticate(
      ODOO_CONFIG.db, 
      ODOO_CONFIG.username, 
      ODOO_CONFIG.password
    );

    // Parse domain and fields
    let parsedDomain = [];
    let parsedFields = [];
    
    try {
      if (domain) {
        if (typeof domain === 'string' && domain.trim() !== '') {
          try {
            parsedDomain = JSON.parse(domain);
          } catch (e) {
            const parts = domain.split(',').map(p => p.trim());
            parsedDomain = [];
            
            for (let i = 0; i < parts.length; i += 3) {
              if (i + 2 < parts.length) {
                const field = parts[i];
                const operator = parts[i + 1];
                let value = parts[i + 2];
                
                if (value === 'true') value = true;
                else if (value === 'false') value = false;
                else if (!isNaN(value) && value !== '') value = Number(value);
                
                parsedDomain.push([field, operator, value]);
              }
            }
          }
        } else if (Array.isArray(domain)) {
          parsedDomain = domain;
        }
      }
      
      if (fields) {
        if (typeof fields === 'string') {
          try {
            parsedFields = JSON.parse(fields);
          } catch (e) {
            parsedFields = fields.split(',').map(f => f.trim()).filter(f => f);
          }
        } else if (Array.isArray(fields)) {
          parsedFields = fields;
        }
        
        parsedFields = parsedFields.map(field => {
          if (field.includes('.')) {
            return field.split('.')[0];
          }
          return field;
        });
        
        parsedFields = [...new Set(parsedFields)];
      }
      
      console.log("✅ Parsed domain:", JSON.stringify(parsedDomain, null, 2));
      console.log("✅ Parsed fields:", JSON.stringify(parsedFields, null, 2));
      
    } catch (parseError) {
      console.error("❌ Parse error:", parseError.message);
      return res.status(400).json({
        success: false,
        error: "Invalid domain or fields format",
        details: parseError.message
      });
    }

    // Execute query
    const result = await odoo.execute(
      ODOO_CONFIG.db,
      auth,
      ODOO_CONFIG.password,
      model,
      method,
      [],
      {
        domain: parsedDomain,
        fields: parsedFields
      }
    );

    // Transform data
    const transformed = transformOdooData(result, compute);

    return res.json({
      success: true,
      ...transformed
    });

  } catch (error) {
    console.error("Error processing query:", error);
    return res.status(500).json({
      success: false,
      error: "Internal server error",
      details: error.message
    });
  }
});

// ============================================================================
// PRODUCT ROUTES
// ============================================================================

app.get('/api/products', authenticate, async (req, res) => {
  try {
    const { search, limit = 1000 } = req.query;
    const { db, uid, password } = req.session;

    const domain = search 
      ? ['|', '|', ['name', 'ilike', search], ['description_sale', 'ilike', search], ['default_code', 'ilike', search]]
      : [];

    const products = await odoo.execute(db, uid, password, 'product.product', 'search_read',
      [domain],
      {
        fields: ['id', 'name', 'list_price', 'description_sale', 'default_code', 'standard_price', 'type', 'uom_id', 'uom_po_id'],
        limit: parseInt(limit),
        order: 'name asc'
      }
    );

    res.json({ success: true, data: products });
  } catch (error) {
    console.error('Fetch products error:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

app.post('/api/products', authenticate, async (req, res) => {
  try {
    const { db, uid, password } = req.session;
    const data = req.body;

    if (!data.name || !data.uom_id) {
      return res.status(400).json({ 
        success: false, 
        error: 'Product name and UoM are required' 
      });
    }

    const values = {
      name: data.name,
      list_price: safeFloat(data.list_price),
      description_sale: data.description_sale || false,
      default_code: data.default_code || false,
      standard_price: safeFloat(data.standard_price),
      type: data.type || 'product',
      uom_id: safeInt(data.uom_id),
      uom_po_id: safeInt(data.uom_po_id) || safeInt(data.uom_id),
    };

    const newId = await odoo.execute(db, uid, password, 'product.product', 'create', [values]);
    
    const records = await odoo.execute(db, uid, password, 'product.product', 'read',
      [[newId]],
      { fields: ['id', 'name', 'list_price', 'description_sale', 'default_code', 'standard_price', 'type', 'uom_id', 'uom_po_id'] }
    );

    res.json({ success: true, data: records[0] });
  } catch (error) {
    console.error('Create product error:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

app.put('/api/products/:id', authenticate, async (req, res) => {
  try {
    const { db, uid, password } = req.session;
    const productId = safeInt(req.params.id);
    const data = req.body;

    const values = {
      name: data.name,
      list_price: safeFloat(data.list_price),
      description_sale: data.description_sale || false,
      default_code: data.default_code || false,
      standard_price: safeFloat(data.standard_price),
      type: data.type || 'product',
    };

    if (data.uom_id) values.uom_id = safeInt(data.uom_id);
    if (data.uom_po_id) values.uom_po_id = safeInt(data.uom_po_id);

    await odoo.execute(db, uid, password, 'product.product', 'write', [[productId], values]);

    const records = await odoo.execute(db, uid, password, 'product.product', 'read',
      [[productId]],
      { fields: ['id', 'name', 'list_price', 'description_sale', 'default_code', 'standard_price', 'type', 'uom_id', 'uom_po_id'] }
    );

    res.json({ success: true, data: records[0] });
  } catch (error) {
    console.error('Update product error:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

app.delete('/api/products/:id', authenticate, async (req, res) => {
  try {
    const { db, uid, password } = req.session;
    const productId = safeInt(req.params.id);

    await odoo.execute(db, uid, password, 'product.product', 'unlink', [[productId]]);

    res.json({ success: true, id: productId });
  } catch (error) {
    console.error('Delete product error:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

// ============================================================================
// LOCATION ROUTES
// ============================================================================

app.get('/api/locations', authenticate, async (req, res) => {
  try {
    const { db, uid, password } = req.session;
    const { usage } = req.query;

    const domain = usage ? [['usage', '=', usage]] : [];

    const locations = await odoo.execute(db, uid, password, 'stock.location', 'search_read',
      [domain],
      {
        fields: ['id', 'name', 'complete_name', 'usage', 'location_id', 'company_id'],
        limit: 1000,
        order: 'complete_name asc'
      }
    );

    res.json({ success: true, data: locations });
  } catch (error) {
    console.error('Fetch locations error:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

app.post('/api/locations', authenticate, async (req, res) => {
  try {
    const { db, uid, password } = req.session;
    const data = req.body;

    if (!data.name) {
      return res.status(400).json({ 
        success: false, 
        error: 'Location name is required' 
      });
    }

    // Auto-set company_id if not provided
    let companyId = data.company_id ? safeInt(data.company_id) : false;
    if (!companyId) {
      const user = await odoo.execute(db, uid, password, 'res.users', 'read', 
        [[uid]], 
        { fields: ['company_id'] }
      );
      companyId = user[0].company_id[0];
    }

    const values = { 
      name: data.name, 
      location_id: safeInt(data.location_id), 
      usage: data.usage || 'internal', 
      barcode: data.barcode || false, 
      company_id: companyId 
    };

    const newId = await odoo.execute(db, uid, password, 'stock.location', 'create', [values]);
    
    const records = await odoo.execute(db, uid, password, 'stock.location', 'read', 
      [[newId]], 
      { fields: ['id', 'name', 'complete_name', 'usage', 'location_id', 'company_id'] }
    );

    res.json({ success: true, data: records[0] });
  } catch (error) {
    console.error('Create location error:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

app.put('/api/locations/:id', authenticate, async (req, res) => {
  try {
    const { db, uid, password } = req.session;
    const locationId = safeInt(req.params.id);
    const data = req.body;

    const values = {};
    if (data.name) values.name = data.name;
    if (data.location_id !== undefined) values.location_id = safeInt(data.location_id);
    if (data.usage) values.usage = data.usage;
    if (data.barcode !== undefined) values.barcode = data.barcode;
    if (data.company_id !== undefined) values.company_id = safeInt(data.company_id);

    await odoo.execute(db, uid, password, 'stock.location', 'write', [[locationId], values]);
    
    const records = await odoo.execute(db, uid, password, 'stock.location', 'read', 
      [[locationId]], 
      { fields: ['id', 'name', 'complete_name', 'usage', 'location_id', 'company_id'] }
    );

    res.json({ success: true, data: records[0] });
  } catch (error) {
    console.error('Update location error:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

app.delete('/api/locations/:id', authenticate, async (req, res) => {
  try {
    const { db, uid, password } = req.session;
    const locationId = safeInt(req.params.id);

    await odoo.execute(db, uid, password, 'stock.location', 'unlink', [[locationId]]);

    res.json({ success: true, id: locationId });
  } catch (error) {
    console.error('Delete location error:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

// ============================================================================
// STOCK OPERATIONS
// ============================================================================

app.post('/api/stock/transfer', authenticate, async (req, res) => {
  try {
    const { db, uid, password } = req.session;
    const { product_id, quantity, source_location_id, dest_location_id, lot_id, picking_type_id = 5 } = req.body;

    // Validation
    if (!product_id || !quantity || !source_location_id || !dest_location_id) {
      return res.status(400).json({ 
        success: false, 
        error: 'Product, quantity, source location, and destination location are required' 
      });
    }

    const productId = safeInt(product_id);
    const srcLocationId = safeInt(source_location_id);
    const dstLocationId = safeInt(dest_location_id);
    const qty = safeFloat(quantity);
    const pTypeId = safeInt(picking_type_id);

    if (qty <= 0) {
      return res.status(400).json({ 
        success: false, 
        error: 'Quantity must be greater than zero' 
      });
    }

    if (srcLocationId === dstLocationId) {
      return res.status(400).json({ 
        success: false, 
        error: 'Source and destination locations must be different' 
      });
    }

    // Check stock availability
    const quants = await odoo.execute(db, uid, password, 'stock.quant', 'search_read',
      [[['product_id', '=', productId], ['location_id', '=', srcLocationId]]],
      { fields: ['quantity', 'reserved_quantity'] }
    );

    const totalAvailable = quants.reduce((sum, q) => sum + (q.quantity - (q.reserved_quantity || 0)), 0);

    if (totalAvailable < qty) {
      return res.status(400).json({ 
        success: false, 
        error: `Insufficient stock. Available: ${totalAvailable.toFixed(2)}, Requested: ${qty.toFixed(2)}` 
      });
    }

    // Create picking
    const pickingValues = {
      picking_type_id: pTypeId,
      location_id: srcLocationId,
      location_dest_id: dstLocationId,
      move_type: 'direct',
    };

    const pickingId = await odoo.execute(db, uid, password, 'stock.picking', 'create', [pickingValues]);

    // Create move
    const moveValues = {
      name: `Transfer ${productId}`,
      picking_id: pickingId,
      product_id: productId,
      product_uom_qty: qty,
      product_uom: 1,
      location_id: srcLocationId,
      location_dest_id: dstLocationId,
      picking_type_id: pTypeId,
    };

    if (lot_id) {
      moveValues.restrict_lot_id = safeInt(lot_id);
    }

    await odoo.execute(db, uid, password, 'stock.move', 'create', [moveValues]);

    // Confirm and assign
    await odoo.execute(db, uid, password, 'stock.picking', 'action_confirm', [[pickingId]]);
    
    try {
      await odoo.execute(db, uid, password, 'stock.picking', 'action_assign', [[pickingId]]);
    } catch (err) {
      console.warn('action_assign warning:', err.message);
    }

    // Validate
    const validationResult = await odoo.execute(db, uid, password, 'stock.picking', 'button_validate', [[pickingId]]);

    // Handle wizards
    if (validationResult && typeof validationResult === 'object' && validationResult.res_model) {
      const wizardModel = validationResult.res_model;
      const wizardId = validationResult.res_id;

      const processMethod = 
        (wizardModel === 'stock.immediate.transfer') ? 'process' :
        (wizardModel === 'stock.backorder.confirmation') ? 'process' :
        (wizardModel === 'stock.overprocessed.transfer') ? 'action_confirm' : 
        'process';

      try {
        await odoo.execute(db, uid, password, wizardModel, processMethod, [[wizardId]]);
      } catch (err) {
        console.warn('Wizard processing warning:', err.message);
      }
    }

    res.json({ success: true, pickingId, action: 'stock_transfer_done' });
  } catch (error) {
    console.error('Stock transfer error:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

app.get('/api/stock/quantities', authenticate, async (req, res) => {
  try {
    const { db, uid, password } = req.session;
    const { product_id, location_id } = req.query;

    const domain = [];
    if (product_id) domain.push(['product_id', '=', safeInt(product_id)]);
    if (location_id) domain.push(['location_id', '=', safeInt(location_id)]);

    const quantities = await odoo.execute(db, uid, password, 'stock.quant', 'search_read',
      [domain],
      {
        fields: ['id', 'product_id', 'location_id', 'quantity', 'lot_id', 'package_id', 'owner_id', 'reserved_quantity'],
        limit: 1000,
        order: 'product_id asc, location_id asc'
      }
    );

    res.json({ success: true, data: quantities });
  } catch (error) {
    console.error('Fetch quantities error:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

// ============================================================================
// SALES ORDER ROUTES
// ============================================================================

app.get('/api/customers', authenticate, async (req, res) => {
  try {
    const { db, uid, password } = req.session;

    const customers = await odoo.execute(db, uid, password, 'res.partner', 'search_read',
      [[['customer_rank', '>', 0]]],
      { fields: ['id', 'name', 'email', 'phone'], limit: 500, order: 'name asc' }
    );

    res.json({ success: true, data: customers });
  } catch (error) {
    console.error('Fetch customers error:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

app.post('/api/sales-orders', authenticate, async (req, res) => {
  try {
    const { db, uid, password } = req.session;
    const { partner_id, order_lines } = req.body;

    if (!partner_id || !order_lines || order_lines.length === 0) {
      return res.status(400).json({ 
        success: false, 
        error: 'Customer and at least one order line are required' 
      });
    }

    const lines = order_lines.map(line => [0, 0, {
      product_id: safeInt(line.product_id),
      product_uom_qty: safeFloat(line.quantity),
      price_unit: safeFloat(line.price_unit || 0),
      name: line.name || 'Product',
    }]);

    const soValues = {
      partner_id: safeInt(partner_id),
      order_line: lines,
    };

    const soId = await odoo.execute(db, uid, password, 'sale.order', 'create', [soValues]);
    await odoo.execute(db, uid, password, 'sale.order', 'action_confirm', [[soId]]);

    res.json({ success: true, salesOrderId: soId, action: 'sales_order_created' });
  } catch (error) {
    console.error('Create sales order error:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

app.get('/api/sales-orders', authenticate, async (req, res) => {
  try {
    const { db, uid, password } = req.session;
    const { limit = 100 } = req.query;

    const orders = await odoo.execute(db, uid, password, 'sale.order', 'search_read',
      [[]],
      {
        fields: ['name', 'partner_id', 'state', 'amount_total', 'date_order'],
        limit: parseInt(limit),
        order: 'id desc'
      }
    );

    res.json({ success: true, data: orders });
  } catch (error) {
    console.error('Fetch sales orders error:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

// ============================================================================
// PURCHASE ORDER ROUTES
// ============================================================================

app.get('/api/vendors', authenticate, async (req, res) => {
  try {
    const { db, uid, password } = req.session;

    const vendors = await odoo.execute(db, uid, password, 'res.partner', 'search_read',
      [[['supplier_rank', '>', 0]]],
      { fields: ['id', 'name', 'email', 'phone'], limit: 500, order: 'name asc' }
    );

    res.json({ success: true, data: vendors });
  } catch (error) {
    console.error('Fetch vendors error:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

app.post('/api/purchase-orders', authenticate, async (req, res) => {
  try {
    const { db, uid, password } = req.session;
    const { partner_id, order_lines } = req.body;

    if (!partner_id || !order_lines || order_lines.length === 0) {
      return res.status(400).json({ 
        success: false, 
        error: 'Vendor and at least one order line are required' 
      });
    }

    const lines = order_lines.map(line => [0, 0, {
      product_id: safeInt(line.product_id),
      product_qty: safeFloat(line.quantity),
      price_unit: safeFloat(line.price_unit || 0),
      name: line.name || 'Product',
      date_planned: new Date().toISOString().split('T')[0],
    }]);

    const poValues = {
      partner_id: safeInt(partner_id),
      order_line: lines,
    };

    const poId = await odoo.execute(db, uid, password, 'purchase.order', 'create', [poValues]);
    await odoo.execute(db, uid, password, 'purchase.order', 'button_confirm', [[poId]]);

    res.json({ success: true, purchaseOrderId: poId, action: 'purchase_order_created' });
  } catch (error) {
    console.error('Create purchase order error:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

app.get('/api/purchase-orders', authenticate, async (req, res) => {
  try {
    const { db, uid, password } = req.session;
    const { limit = 100 } = req.query;

    const orders = await odoo.execute(db, uid, password, 'purchase.order', 'search_read',
      [[]],
      {
        fields: ['name', 'partner_id', 'state', 'amount_total', 'date_order'],
        limit: parseInt(limit),
        order: 'id desc'
      }
    );

    res.json({ success: true, data: orders });
  } catch (error) {
    console.error('Fetch purchase orders error:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

// ============================================================================
// LOT/SERIAL ROUTES
// ============================================================================

app.get('/api/lots', authenticate, async (req, res) => {
  try {
    const { db, uid, password } = req.session;
    const { product_id } = req.query;

    const domain = product_id ? [['product_id', '=', safeInt(product_id)]] : [];

    const lots = await odoo.execute(db, uid, password, 'stock.lot', 'search_read',
      [domain],
      {
        fields: ['id', 'name', 'product_id', 'ref', 'create_date', 'company_id'],
        limit: 1000,
        order: 'name asc'
      }
    );

    res.json({ success: true, data: lots });
  } catch (error) {
    console.error('Fetch lots error:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

app.post('/api/lots', authenticate, async (req, res) => {
  try {
    const { db, uid, password } = req.session;
    const data = req.body;

    if (!data.name || !data.product_id) {
      return res.status(400).json({ 
        success: false, 
        error: 'Lot name and product_id are required' 
      });
    }

    // Auto-set company_id if not provided
    let companyId = data.company_id ? safeInt(data.company_id) : false;
    if (!companyId) {
      const user = await odoo.execute(db, uid, password, 'res.users', 'read', 
        [[uid]], 
        { fields: ['company_id'] }
      );
      companyId = user[0].company_id[0];
    }

    const values = { 
      name: data.name, 
      product_id: safeInt(data.product_id), 
      ref: data.ref || false, 
      company_id: companyId 
    };

    const newId = await odoo.execute(db, uid, password, 'stock.lot', 'create', [values]);
    
    const records = await odoo.execute(db, uid, password, 'stock.lot', 'read', 
      [[newId]], 
      { fields: ['id', 'name', 'product_id', 'ref', 'create_date', 'company_id'] }
    );

    res.json({ success: true, data: records[0] });
  } catch (error) {
    console.error('Create lot error:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

app.put('/api/lots/:id', authenticate, async (req, res) => {
  try {
    const { db, uid, password } = req.session;
    const lotId = safeInt(req.params.id);
    const data = req.body;

    const values = {};
    if (data.name) values.name = data.name;
    if (data.ref !== undefined) values.ref = data.ref;
    if (data.company_id !== undefined) values.company_id = safeInt(data.company_id);

    await odoo.execute(db, uid, password, 'stock.lot', 'write', [[lotId], values]);
    
    const records = await odoo.execute(db, uid, password, 'stock.lot', 'read', 
      [[lotId]], 
      { fields: ['id', 'name', 'product_id', 'ref', 'create_date', 'company_id'] }
    );

    res.json({ success: true, data: records[0] });
  } catch (error) {
    console.error('Update lot error:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

app.delete('/api/lots/:id', authenticate, async (req, res) => {
  try {
    const { db, uid, password } = req.session;
    const lotId = safeInt(req.params.id);

    await odoo.execute(db, uid, password, 'stock.lot', 'unlink', [[lotId]]);

    res.json({ success: true, id: lotId });
  } catch (error) {
    console.error('Delete lot error:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

// ============================================================================
// UOM (UNITS OF MEASURE) ROUTES
// ============================================================================

app.get('/api/uoms', authenticate, async (req, res) => {
  try {
    const { db, uid, password } = req.session;

    const uoms = await odoo.execute(db, uid, password, 'uom.uom', 'search_read',
      [[]],
      {
        fields: ['id', 'name', 'category_id'],
        limit: 200,
        order: 'name asc'
      }
    );

    res.json({ success: true, data: uoms });
  } catch (error) {
    console.error('Fetch UOMs error:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

// ============================================================================
// COMPANY ROUTES
// ============================================================================

app.get('/api/companies', authenticate, async (req, res) => {
  try {
    const { db, uid, password } = req.session;

    const companies = await odoo.execute(db, uid, password, 'res.company', 'search_read',
      [[]],
      {
        fields: ['id', 'name'],
        limit: 100,
        order: 'name asc'
      }
    );

    res.json({ success: true, data: companies });
  } catch (error) {
    console.error('Fetch companies error:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

app.get('/api/companies/default', authenticate, async (req, res) => {
  try {
    const { db, uid, password } = req.session;

    const user = await odoo.execute(db, uid, password, 'res.users', 'read', 
      [[uid]], 
      { fields: ['company_id'] }
    );

    const companyId = user[0].company_id[0];

    res.json({ success: true, data: { id: companyId } });
  } catch (error) {
    console.error('Get default company error:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

// ============================================================================
// PRODUCT CATEGORIES ROUTES
// ============================================================================

app.get('/api/product-categories', authenticate, async (req, res) => {
  try {
    const { db, uid, password } = req.session;

    const categories = await odoo.execute(db, uid, password, 'product.category', 'search_read',
      [[]],
      {
        fields: ['id', 'name', 'complete_name', 'parent_id'],
        limit: 500,
        order: 'complete_name asc'
      }
    );

    res.json({ success: true, data: categories });
  } catch (error) {
    console.error('Fetch product categories error:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

// ============================================================================
// N8N WEBHOOK HANDLER
// ============================================================================

app.post('/api/webhooks/n8n/whatsapp', async (req, res) => {
  try {
    const { message, sender, phone } = req.body;
    
    console.log('\n========== N8N WHATSAPP WEBHOOK ==========');
    console.log('📱 Sender:', sender);
    console.log('📞 Phone:', phone);
    console.log('💬 Message:', message);
    console.log('=========================================\n');
    
    // Parse intent from message (basic example)
    const lowerMessage = message.toLowerCase().trim();
    
    // Authenticate with default credentials for webhook
    const auth = await odoo.authenticate(
      ODOO_CONFIG.db,
      ODOO_CONFIG.username,
      ODOO_CONFIG.password
    );

    let response = '';

    // Example: Stock query
    if (lowerMessage.includes('stock') || lowerMessage.includes('quantity')) {
      // Extract product name from message (basic parsing)
      const productName = lowerMessage.replace(/stock|quantity|how much|do we have|check/gi, '').trim();
      
      if (productName) {
        const products = await odoo.execute(
          ODOO_CONFIG.db,
          auth,
          ODOO_CONFIG.password,
          'product.product',
          'search_read',
          [[['name', 'ilike', productName]]],
          { fields: ['id', 'name', 'qty_available'], limit: 5 }
        );

        if (products.length > 0) {
          response = `📦 Stock levels:\n`;
          products.forEach(p => {
            response += `• ${p.name}: ${p.qty_available} units\n`;
          });
        } else {
          response = `❌ No products found matching "${productName}"`;
        }
      } else {
        response = '❓ Please specify a product name. Example: "Check stock for Product A"';
      }
    }
    // Example: Sales query
    else if (lowerMessage.includes('sales') || lowerMessage.includes('orders')) {
      const orders = await odoo.execute(
        ODOO_CONFIG.db,
        auth,
        ODOO_CONFIG.password,
        'sale.order',
        'search_read',
        [[['state', 'in', ['sale', 'done']]]],
        { 
          fields: ['name', 'amount_total', 'state'],
          limit: 5,
          order: 'id desc'
        }
      );

      if (orders.length > 0) {
        response = `💰 Recent sales orders:\n`;
        orders.forEach(o => {
          response += `• ${o.name}: ${o.amount_total} (${o.state})\n`;
        });
      } else {
        response = '❌ No sales orders found';
      }
    }
    // Default response
    else {
      response = `👋 Hello! I can help you with:\n` +
                 `• Stock queries: "Check stock for [product]"\n` +
                 `• Sales info: "Show recent sales orders"\n` +
                 `• More features coming soon!`;
    }
    
    console.log('✅ Response:', response);
    
    res.json({ 
      success: true, 
      response: response,
      sender: sender
    });
  } catch (error) {
    console.error('N8N webhook error:', error);
    res.status(500).json({ 
      success: false, 
      error: error.message,
      response: '❌ Sorry, I encountered an error processing your request.'
    });
  }
});

// ============================================================================
// ADD THESE ROUTES TO YOUR server.js
// Place them after the existing routes (before the health check section)
// ============================================================================

// ============================================================================
// PARTNER ROUTES (Required for Partners component)
// ============================================================================

app.get('/api/partners', authenticate, async (req, res) => {
  try {
    const { db, uid, password } = req.session;
    const { search, limit = 1000, is_company, is_customer, is_supplier, type } = req.query;

    let domain = [];

    // Add search filter
    if (search) {
      domain.push('|', '|', '|');
      domain.push(['name', 'ilike', search]);
      domain.push(['email', 'ilike', search]);
      domain.push(['phone', 'ilike', search]);
      domain.push(['vat', 'ilike', search]);
    }

    // Add type filters
    if (type === 'company' || is_company === 'true') {
      domain.push(['is_company', '=', true]);
    } else if (type === 'person') {
      domain.push(['is_company', '=', false]);
    } else if (type === 'customer' || is_customer === 'true') {
      domain.push(['customer_rank', '>', 0]);
    } else if (type === 'supplier' || is_supplier === 'true') {
      domain.push(['supplier_rank', '>', 0]);
    }

    const partners = await odoo.execute(db, uid, password, 'res.partner', 'search_read',
      [domain],
      {
        fields: [
          'id', 'name', 'is_company', 'email', 'phone', 'mobile',
          'street', 'street2', 'city', 'zip', 'country_id',
          'vat', 'website', 'customer_rank', 'supplier_rank', 'comment'
        ],
        limit: parseInt(limit),
        order: 'name asc'
      }
    );

    res.json({ success: true, data: partners });
  } catch (error) {
    console.error('Fetch partners error:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

app.get('/api/partners/:id', authenticate, async (req, res) => {
  try {
    const { db, uid, password } = req.session;
    const partnerId = safeInt(req.params.id);

    const partners = await odoo.execute(db, uid, password, 'res.partner', 'read',
      [[partnerId]],
      {
        fields: [
          'id', 'name', 'is_company', 'email', 'phone', 'mobile',
          'street', 'street2', 'city', 'zip', 'country_id',
          'vat', 'website', 'customer_rank', 'supplier_rank', 'comment'
        ]
      }
    );

    res.json({ success: true, data: partners[0] });
  } catch (error) {
    console.error('Get partner error:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

app.post('/api/partners', authenticate, async (req, res) => {
  try {
    const { db, uid, password } = req.session;
    const data = req.body;

    if (!data.name) {
      return res.status(400).json({
        success: false,
        error: 'Partner name is required'
      });
    }

    const values = {
      name: data.name,
      is_company: data.is_company || false,
      email: data.email || false,
      phone: data.phone || false,
      mobile: data.mobile || false,
      street: data.street || false,
      street2: data.street2 || false,
      city: data.city || false,
      zip: data.zip || false,
      country_id: safeInt(data.country_id) || false,
      vat: data.vat || false,
      website: data.website || false,
      customer_rank: parseInt(data.customer_rank) || 0,
      supplier_rank: parseInt(data.supplier_rank) || 0,
      comment: data.comment || false,
    };

    const newId = await odoo.execute(db, uid, password, 'res.partner', 'create', [values]);

    const records = await odoo.execute(db, uid, password, 'res.partner', 'read',
      [[newId]],
      {
        fields: [
          'id', 'name', 'is_company', 'email', 'phone', 'mobile',
          'street', 'street2', 'city', 'zip', 'country_id',
          'vat', 'website', 'customer_rank', 'supplier_rank', 'comment'
        ]
      }
    );

    res.json({ success: true, data: records[0] });
  } catch (error) {
    console.error('Create partner error:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

app.put('/api/partners/:id', authenticate, async (req, res) => {
  try {
    const { db, uid, password } = req.session;
    const partnerId = safeInt(req.params.id);
    const data = req.body;

    const values = {
      name: data.name,
      is_company: data.is_company || false,
      email: data.email || false,
      phone: data.phone || false,
      mobile: data.mobile || false,
      street: data.street || false,
      street2: data.street2 || false,
      city: data.city || false,
      zip: data.zip || false,
      country_id: safeInt(data.country_id) || false,
      vat: data.vat || false,
      website: data.website || false,
      customer_rank: parseInt(data.customer_rank) || 0,
      supplier_rank: parseInt(data.supplier_rank) || 0,
      comment: data.comment || false,
    };

    await odoo.execute(db, uid, password, 'res.partner', 'write', [[partnerId], values]);

    const records = await odoo.execute(db, uid, password, 'res.partner', 'read',
      [[partnerId]],
      {
        fields: [
          'id', 'name', 'is_company', 'email', 'phone', 'mobile',
          'street', 'street2', 'city', 'zip', 'country_id',
          'vat', 'website', 'customer_rank', 'supplier_rank', 'comment'
        ]
      }
    );

    res.json({ success: true, data: records[0] });
  } catch (error) {
    console.error('Update partner error:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

app.delete('/api/partners/:id', authenticate, async (req, res) => {
  try {
    const { db, uid, password } = req.session;
    const partnerId = safeInt(req.params.id);

    await odoo.execute(db, uid, password, 'res.partner', 'unlink', [[partnerId]]);

    res.json({ success: true, id: partnerId });
  } catch (error) {
    console.error('Delete partner error:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

// ============================================================================
// COUNTRIES ROUTES (For partner address dropdowns)
// ============================================================================

app.get('/api/countries', authenticate, async (req, res) => {
  try {
    const { db, uid, password } = req.session;

    const countries = await odoo.execute(db, uid, password, 'res.country', 'search_read',
      [[]],
      {
        fields: ['id', 'name', 'code'],
        limit: 500,
        order: 'name asc'
      }
    );

    res.json({ success: true, data: countries });
  } catch (error) {
    console.error('Fetch countries error:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

app.get('/api/countries/:id', authenticate, async (req, res) => {
  try {
    const { db, uid, password } = req.session;
    const countryId = safeInt(req.params.id);

    const countries = await odoo.execute(db, uid, password, 'res.country', 'read',
      [[countryId]],
      { fields: ['id', 'name', 'code'] }
    );

    res.json({ success: true, data: countries[0] });
  } catch (error) {
    console.error('Get country error:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

// ============================================================================
// WAREHOUSES ROUTES
// ============================================================================

app.get('/api/warehouses', authenticate, async (req, res) => {
  try {
    const { db, uid, password } = req.session;

    const warehouses = await odoo.execute(db, uid, password, 'stock.warehouse', 'search_read',
      [[]],
      {
        fields: ['id', 'name', 'code', 'company_id', 'lot_stock_id'],
        limit: 100,
        order: 'name asc'
      }
    );

    res.json({ success: true, data: warehouses });
  } catch (error) {
    console.error('Fetch warehouses error:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

app.get('/api/warehouses/default', authenticate, async (req, res) => {
  try {
    const { db, uid, password } = req.session;

    // Get the first warehouse or the user's default warehouse
    const warehouses = await odoo.execute(db, uid, password, 'stock.warehouse', 'search_read',
      [[]],
      {
        fields: ['id', 'name', 'code', 'company_id'],
        limit: 1,
        order: 'id asc'
      }
    );

    if (warehouses.length === 0) {
      return res.status(404).json({ success: false, error: 'No warehouse found' });
    }

    res.json({ success: true, data: warehouses[0] });
  } catch (error) {
    console.error('Get default warehouse error:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

app.get('/api/warehouses/:id', authenticate, async (req, res) => {
  try {
    const { db, uid, password } = req.session;
    const warehouseId = safeInt(req.params.id);

    const warehouses = await odoo.execute(db, uid, password, 'stock.warehouse', 'read',
      [[warehouseId]],
      { fields: ['id', 'name', 'code', 'company_id', 'lot_stock_id'] }
    );

    res.json({ success: true, data: warehouses[0] });
  } catch (error) {
    console.error('Get warehouse error:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

// ============================================================================
// STOCK PICKINGS ROUTES
// ============================================================================

app.get('/api/stock/pickings', authenticate, async (req, res) => {
  try {
    const { db, uid, password } = req.session;
    const { state, picking_type_id, limit = 100 } = req.query;

    let domain = [];
    if (state) domain.push(['state', '=', state]);
    if (picking_type_id) domain.push(['picking_type_id', '=', safeInt(picking_type_id)]);

    const pickings = await odoo.execute(db, uid, password, 'stock.picking', 'search_read',
      [domain],
      {
        fields: ['id', 'name', 'state', 'picking_type_id', 'location_id', 'location_dest_id', 'scheduled_date', 'date_done', 'origin'],
        limit: parseInt(limit),
        order: 'scheduled_date desc'
      }
    );

    res.json({ success: true, data: pickings });
  } catch (error) {
    console.error('Fetch pickings error:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

app.post('/api/stock/pickings', authenticate, async (req, res) => {
  try {
    const { db, uid, password } = req.session;
    const { picking_type_id, location_id, location_dest_id, move_lines } = req.body;

    if (!picking_type_id || !location_id || !location_dest_id || !move_lines || move_lines.length === 0) {
      return res.status(400).json({
        success: false,
        error: 'Picking type, locations, and move lines are required'
      });
    }

    const pickingValues = {
      picking_type_id: safeInt(picking_type_id),
      location_id: safeInt(location_id),
      location_dest_id: safeInt(location_dest_id),
      move_type: 'direct',
    };

    const pickingId = await odoo.execute(db, uid, password, 'stock.picking', 'create', [pickingValues]);

    // Create move lines
    for (const line of move_lines) {
      const moveValues = {
        name: line.name || 'Move',
        picking_id: pickingId,
        product_id: safeInt(line.product_id),
        product_uom_qty: safeFloat(line.quantity),
        product_uom: safeInt(line.uom_id) || 1,
        location_id: safeInt(location_id),
        location_dest_id: safeInt(location_dest_id),
        picking_type_id: safeInt(picking_type_id),
      };

      await odoo.execute(db, uid, password, 'stock.move', 'create', [moveValues]);
    }

    res.json({ success: true, data: { id: pickingId } });
  } catch (error) {
    console.error('Create picking error:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

app.post('/api/stock/pickings/:id/validate', authenticate, async (req, res) => {
  try {
    const { db, uid, password } = req.session;
    const pickingId = safeInt(req.params.id);

    // Confirm picking
    await odoo.execute(db, uid, password, 'stock.picking', 'action_confirm', [[pickingId]]);

    // Assign picking
    try {
      await odoo.execute(db, uid, password, 'stock.picking', 'action_assign', [[pickingId]]);
    } catch (err) {
      console.warn('action_assign warning:', err.message);
    }

    // Validate picking
    const validationResult = await odoo.execute(db, uid, password, 'stock.picking', 'button_validate', [[pickingId]]);

    // Handle wizards if needed
    if (validationResult && typeof validationResult === 'object' && validationResult.res_model) {
      const wizardModel = validationResult.res_model;
      const wizardId = validationResult.res_id;

      const processMethod =
        (wizardModel === 'stock.immediate.transfer') ? 'process' :
        (wizardModel === 'stock.backorder.confirmation') ? 'process' :
        (wizardModel === 'stock.overprocessed.transfer') ? 'action_confirm' :
        'process';

      try {
        await odoo.execute(db, uid, password, wizardModel, processMethod, [[wizardId]]);
      } catch (err) {
        console.warn('Wizard processing warning:', err.message);
      }
    }

    res.json({ success: true, id: pickingId, action: 'validated' });
  } catch (error) {
    console.error('Validate picking error:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

// ============================================================================
// STOCK ROUTES (Additional)
// ============================================================================

app.get('/api/stock/routes', authenticate, async (req, res) => {
  try {
    const { db, uid, password } = req.session;

    const routes = await odoo.execute(db, uid, password, 'stock.route', 'search_read',
      [[]],
      {
        fields: ['id', 'name', 'active', 'company_id', 'product_selectable', 'warehouse_selectable'],
        limit: 100,
        order: 'name asc'
      }
    );

    res.json({ success: true, data: routes });
  } catch (error) {
    console.error('Fetch routes error:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

app.get('/api/stock/routes/:id', authenticate, async (req, res) => {
  try {
    const { db, uid, password } = req.session;
    const routeId = safeInt(req.params.id);

    const routes = await odoo.execute(db, uid, password, 'stock.route', 'read',
      [[routeId]],
      { fields: ['id', 'name', 'active', 'company_id', 'product_selectable', 'warehouse_selectable'] }
    );

    res.json({ success: true, data: routes[0] });
  } catch (error) {
    console.error('Get route error:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

// ============================================================================
// INVOICE ROUTES
// ============================================================================

app.get('/api/invoices', authenticate, async (req, res) => {
  try {
    const { db, uid, password } = req.session;
    const { partner_id, state, limit = 100 } = req.query;

    let domain = [['move_type', 'in', ['out_invoice', 'in_invoice']]]; // Only invoices, not bills
    if (partner_id) domain.push(['partner_id', '=', safeInt(partner_id)]);
    if (state) domain.push(['state', '=', state]);

    const invoices = await odoo.execute(db, uid, password, 'account.move', 'search_read',
      [domain],
      {
        fields: ['id', 'name', 'partner_id', 'invoice_date', 'amount_total', 'amount_residual', 'state', 'move_type'],
        limit: parseInt(limit),
        order: 'invoice_date desc'
      }
    );

    res.json({ success: true, data: invoices });
  } catch (error) {
    console.error('Fetch invoices error:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

app.get('/api/invoices/:id', authenticate, async (req, res) => {
  try {
    const { db, uid, password } = req.session;
    const invoiceId = safeInt(req.params.id);

    const invoices = await odoo.execute(db, uid, password, 'account.move', 'read',
      [[invoiceId]],
      {
        fields: ['id', 'name', 'partner_id', 'invoice_date', 'amount_total', 'amount_residual', 'state', 'move_type', 'invoice_line_ids']
      }
    );

    res.json({ success: true, data: invoices[0] });
  } catch (error) {
    console.error('Get invoice error:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

app.post('/api/invoices', authenticate, async (req, res) => {
  try {
    const { db, uid, password } = req.session;
    const { partner_id, invoice_lines, move_type = 'out_invoice' } = req.body;

    if (!partner_id || !invoice_lines || invoice_lines.length === 0) {
      return res.status(400).json({
        success: false,
        error: 'Partner and invoice lines are required'
      });
    }

    const lines = invoice_lines.map(line => [0, 0, {
      product_id: safeInt(line.product_id),
      quantity: safeFloat(line.quantity),
      price_unit: safeFloat(line.price_unit),
      name: line.name || 'Product',
    }]);

    const invoiceValues = {
      partner_id: safeInt(partner_id),
      move_type: move_type,
      invoice_line_ids: lines,
    };

    const invoiceId = await odoo.execute(db, uid, password, 'account.move', 'create', [invoiceValues]);

    const records = await odoo.execute(db, uid, password, 'account.move', 'read',
      [[invoiceId]],
      { fields: ['id', 'name', 'partner_id', 'invoice_date', 'amount_total', 'state', 'move_type'] }
    );

    res.json({ success: true, data: records[0] });
  } catch (error) {
    console.error('Create invoice error:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

app.put('/api/invoices/:id', authenticate, async (req, res) => {
  try {
    const { db, uid, password } = req.session;
    const invoiceId = safeInt(req.params.id);
    const data = req.body;

    const values = {};
    if (data.partner_id) values.partner_id = safeInt(data.partner_id);
    if (data.invoice_date) values.invoice_date = data.invoice_date;
    if (data.ref) values.ref = data.ref;

    await odoo.execute(db, uid, password, 'account.move', 'write', [[invoiceId], values]);

    const records = await odoo.execute(db, uid, password, 'account.move', 'read',
      [[invoiceId]],
      { fields: ['id', 'name', 'partner_id', 'invoice_date', 'amount_total', 'state', 'move_type'] }
    );

    res.json({ success: true, data: records[0] });
  } catch (error) {
    console.error('Update invoice error:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

app.delete('/api/invoices/:id', authenticate, async (req, res) => {
  try {
    const { db, uid, password } = req.session;
    const invoiceId = safeInt(req.params.id);

    // Can only delete draft invoices
    await odoo.execute(db, uid, password, 'account.move', 'unlink', [[invoiceId]]);

    res.json({ success: true, id: invoiceId });
  } catch (error) {
    console.error('Delete invoice error:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

app.post('/api/invoices/:id/post', authenticate, async (req, res) => {
  try {
    const { db, uid, password } = req.session;
    const invoiceId = safeInt(req.params.id);

    // Post/validate the invoice
    await odoo.execute(db, uid, password, 'account.move', 'action_post', [[invoiceId]]);

    res.json({ success: true, id: invoiceId, action: 'posted' });
  } catch (error) {
    console.error('Post invoice error:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

// ============================================================================
// PRODUCT CATEGORY ROUTES (CRUD)
// ============================================================================

app.get('/api/product-categories/:id', authenticate, async (req, res) => {
  try {
    const { db, uid, password } = req.session;
    const categoryId = safeInt(req.params.id);

    const categories = await odoo.execute(db, uid, password, 'product.category', 'read',
      [[categoryId]],
      { fields: ['id', 'name', 'complete_name', 'parent_id'] }
    );

    res.json({ success: true, data: categories[0] });
  } catch (error) {
    console.error('Get product category error:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

app.post('/api/product-categories', authenticate, async (req, res) => {
  try {
    const { db, uid, password } = req.session;
    const data = req.body;

    if (!data.name) {
      return res.status(400).json({
        success: false,
        error: 'Category name is required'
      });
    }

    const values = {
      name: data.name,
      parent_id: safeInt(data.parent_id) || false,
    };

    const newId = await odoo.execute(db, uid, password, 'product.category', 'create', [values]);

    const records = await odoo.execute(db, uid, password, 'product.category', 'read',
      [[newId]],
      { fields: ['id', 'name', 'complete_name', 'parent_id'] }
    );

    res.json({ success: true, data: records[0] });
  } catch (error) {
    console.error('Create product category error:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

app.put('/api/product-categories/:id', authenticate, async (req, res) => {
  try {
    const { db, uid, password } = req.session;
    const categoryId = safeInt(req.params.id);
    const data = req.body;

    const values = {};
    if (data.name) values.name = data.name;
    if (data.parent_id !== undefined) values.parent_id = safeInt(data.parent_id) || false;

    await odoo.execute(db, uid, password, 'product.category', 'write', [[categoryId], values]);

    const records = await odoo.execute(db, uid, password, 'product.category', 'read',
      [[categoryId]],
      { fields: ['id', 'name', 'complete_name', 'parent_id'] }
    );

    res.json({ success: true, data: records[0] });
  } catch (error) {
    console.error('Update product category error:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

app.delete('/api/product-categories/:id', authenticate, async (req, res) => {
  try {
    const { db, uid, password } = req.session;
    const categoryId = safeInt(req.params.id);

    await odoo.execute(db, uid, password, 'product.category', 'unlink', [[categoryId]]);

    res.json({ success: true, id: categoryId });
  } catch (error) {
    console.error('Delete product category error:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

// ============================================================================
// UOM ROUTE (Get single UOM)
// ============================================================================

app.get('/api/uoms/:id', authenticate, async (req, res) => {
  try {
    const { db, uid, password } = req.session;
    const uomId = safeInt(req.params.id);

    const uoms = await odoo.execute(db, uid, password, 'uom.uom', 'read',
      [[uomId]],
      { fields: ['id', 'name', 'category_id'] }
    );

    res.json({ success: true, data: uoms[0] });
  } catch (error) {
    console.error('Get UOM error:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

// ============================================================================
// COMPANY ROUTE (Get single company)
// ============================================================================

app.get('/api/companies/:id', authenticate, async (req, res) => {
  try {
    const { db, uid, password } = req.session;
    const companyId = safeInt(req.params.id);

    const companies = await odoo.execute(db, uid, password, 'res.company', 'read',
      [[companyId]],
      { fields: ['id', 'name', 'currency_id', 'email', 'phone', 'website'] }
    );

    res.json({ success: true, data: companies[0] });
  } catch (error) {
    console.error('Get company error:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

// ============================================================================
// LOT ROUTE (Get single lot)
// ============================================================================

app.get('/api/lots/:id', authenticate, async (req, res) => {
  try {
    const { db, uid, password } = req.session;
    const lotId = safeInt(req.params.id);

    const lots = await odoo.execute(db, uid, password, 'stock.lot', 'read',
      [[lotId]],
      { fields: ['id', 'name', 'product_id', 'ref', 'create_date', 'company_id'] }
    );

    res.json({ success: true, data: lots[0] });
  } catch (error) {
    console.error('Get lot error:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

// ============================================================================
// ADDITIONAL OPTIONAL ROUTES FOR ADVANCED FEATURES
// Add these after the required routes in your server.js
// ============================================================================

// ============================================================================
// SALES ORDER ROUTES (Additional methods)
// ============================================================================

app.get('/api/sales-orders/:id', authenticate, async (req, res) => {
  try {
    const { db, uid, password } = req.session;
    const orderId = safeInt(req.params.id);

    const orders = await odoo.execute(db, uid, password, 'sale.order', 'read',
      [[orderId]],
      {
        fields: ['id', 'name', 'partner_id', 'state', 'amount_total', 'date_order', 'order_line']
      }
    );

    res.json({ success: true, data: orders[0] });
  } catch (error) {
    console.error('Get sales order error:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

app.put('/api/sales-orders/:id', authenticate, async (req, res) => {
  try {
    const { db, uid, password } = req.session;
    const orderId = safeInt(req.params.id);
    const data = req.body;

    const values = {};
    if (data.partner_id) values.partner_id = safeInt(data.partner_id);
    if (data.date_order) values.date_order = data.date_order;
    if (data.note) values.note = data.note;

    await odoo.execute(db, uid, password, 'sale.order', 'write', [[orderId], values]);

    const records = await odoo.execute(db, uid, password, 'sale.order', 'read',
      [[orderId]],
      { fields: ['id', 'name', 'partner_id', 'state', 'amount_total', 'date_order'] }
    );

    res.json({ success: true, data: records[0] });
  } catch (error) {
    console.error('Update sales order error:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

app.delete('/api/sales-orders/:id', authenticate, async (req, res) => {
  try {
    const { db, uid, password } = req.session;
    const orderId = safeInt(req.params.id);

    // Can only delete draft orders
    await odoo.execute(db, uid, password, 'sale.order', 'unlink', [[orderId]]);

    res.json({ success: true, id: orderId });
  } catch (error) {
    console.error('Delete sales order error:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

app.post('/api/sales-orders/:id/confirm', authenticate, async (req, res) => {
  try {
    const { db, uid, password } = req.session;
    const orderId = safeInt(req.params.id);

    await odoo.execute(db, uid, password, 'sale.order', 'action_confirm', [[orderId]]);

    res.json({ success: true, id: orderId, action: 'confirmed' });
  } catch (error) {
    console.error('Confirm sales order error:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

// ============================================================================
// PURCHASE ORDER ROUTES (Additional methods)
// ============================================================================

app.get('/api/purchase-orders/:id', authenticate, async (req, res) => {
  try {
    const { db, uid, password } = req.session;
    const orderId = safeInt(req.params.id);

    const orders = await odoo.execute(db, uid, password, 'purchase.order', 'read',
      [[orderId]],
      {
        fields: ['id', 'name', 'partner_id', 'state', 'amount_total', 'date_order', 'order_line']
      }
    );

    res.json({ success: true, data: orders[0] });
  } catch (error) {
    console.error('Get purchase order error:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

app.put('/api/purchase-orders/:id', authenticate, async (req, res) => {
  try {
    const { db, uid, password } = req.session;
    const orderId = safeInt(req.params.id);
    const data = req.body;

    const values = {};
    if (data.partner_id) values.partner_id = safeInt(data.partner_id);
    if (data.date_order) values.date_order = data.date_order;
    if (data.notes) values.notes = data.notes;

    await odoo.execute(db, uid, password, 'purchase.order', 'write', [[orderId], values]);

    const records = await odoo.execute(db, uid, password, 'purchase.order', 'read',
      [[orderId]],
      { fields: ['id', 'name', 'partner_id', 'state', 'amount_total', 'date_order'] }
    );

    res.json({ success: true, data: records[0] });
  } catch (error) {
    console.error('Update purchase order error:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

app.delete('/api/purchase-orders/:id', authenticate, async (req, res) => {
  try {
    const { db, uid, password } = req.session;
    const orderId = safeInt(req.params.id);

    // Can only delete draft orders
    await odoo.execute(db, uid, password, 'purchase.order', 'unlink', [[orderId]]);

    res.json({ success: true, id: orderId });
  } catch (error) {
    console.error('Delete purchase order error:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

app.post('/api/purchase-orders/:id/confirm', authenticate, async (req, res) => {
  try {
    const { db, uid, password } = req.session;
    const orderId = safeInt(req.params.id);

    await odoo.execute(db, uid, password, 'purchase.order', 'button_confirm', [[orderId]]);

    res.json({ success: true, id: orderId, action: 'confirmed' });
  } catch (error) {
    console.error('Confirm purchase order error:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

// ============================================================================
// REPORTING ROUTES
// ============================================================================

app.get('/api/reports/inventory-valuation', authenticate, async (req, res) => {
  try {
    const { db, uid, password } = req.session;

    // Get all products with quantities
    const products = await odoo.execute(db, uid, password, 'product.product', 'search_read',
      [[['type', '=', 'product']]],
      {
        fields: ['id', 'name', 'default_code', 'qty_available', 'standard_price'],
        limit: 1000
      }
    );

    const valuation = products.map(p => ({
      product_id: p.id,
      product_name: p.name,
      internal_reference: p.default_code,
      quantity: p.qty_available || 0,
      unit_cost: p.standard_price || 0,
      total_value: (p.qty_available || 0) * (p.standard_price || 0)
    }));

    const totalValue = valuation.reduce((sum, item) => sum + item.total_value, 0);

    res.json({
      success: true,
      data: {
        items: valuation,
        total_value: totalValue,
        total_products: valuation.length
      }
    });
  } catch (error) {
    console.error('Inventory valuation report error:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

app.get('/api/reports/sales', authenticate, async (req, res) => {
  try {
    const { db, uid, password } = req.session;
    const { period = 'month' } = req.query;

    // Calculate date range based on period
    const today = new Date();
    let startDate;

    if (period === 'week') {
      startDate = new Date(today.getTime() - 7 * 24 * 60 * 60 * 1000);
    } else if (period === 'month') {
      startDate = new Date(today.getFullYear(), today.getMonth(), 1);
    } else if (period === 'year') {
      startDate = new Date(today.getFullYear(), 0, 1);
    } else {
      startDate = new Date(today.getTime() - 30 * 24 * 60 * 60 * 1000);
    }

    const orders = await odoo.execute(db, uid, password, 'sale.order', 'search_read',
      [[['date_order', '>=', startDate.toISOString().split('T')[0]], ['state', 'in', ['sale', 'done']]]],
      {
        fields: ['name', 'partner_id', 'date_order', 'amount_total', 'state'],
        limit: 1000,
        order: 'date_order desc'
      }
    );

    const totalSales = orders.reduce((sum, order) => sum + (order.amount_total || 0), 0);
    const orderCount = orders.length;

    res.json({
      success: true,
      data: {
        period,
        orders,
        total_sales: totalSales,
        order_count: orderCount,
        average_order_value: orderCount > 0 ? totalSales / orderCount : 0
      }
    });
  } catch (error) {
    console.error('Sales report error:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

app.get('/api/reports/purchases', authenticate, async (req, res) => {
  try {
    const { db, uid, password } = req.session;
    const { period = 'month' } = req.query;

    // Calculate date range
    const today = new Date();
    let startDate;

    if (period === 'week') {
      startDate = new Date(today.getTime() - 7 * 24 * 60 * 60 * 1000);
    } else if (period === 'month') {
      startDate = new Date(today.getFullYear(), today.getMonth(), 1);
    } else if (period === 'year') {
      startDate = new Date(today.getFullYear(), 0, 1);
    } else {
      startDate = new Date(today.getTime() - 30 * 24 * 60 * 60 * 1000);
    }

    const orders = await odoo.execute(db, uid, password, 'purchase.order', 'search_read',
      [[['date_order', '>=', startDate.toISOString().split('T')[0]], ['state', 'in', ['purchase', 'done']]]],
      {
        fields: ['name', 'partner_id', 'date_order', 'amount_total', 'state'],
        limit: 1000,
        order: 'date_order desc'
      }
    );

    const totalPurchases = orders.reduce((sum, order) => sum + (order.amount_total || 0), 0);
    const orderCount = orders.length;

    res.json({
      success: true,
      data: {
        period,
        orders,
        total_purchases: totalPurchases,
        order_count: orderCount,
        average_order_value: orderCount > 0 ? totalPurchases / orderCount : 0
      }
    });
  } catch (error) {
    console.error('Purchase report error:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

app.get('/api/reports/stock-movements', authenticate, async (req, res) => {
  try {
    const { db, uid, password } = req.session;
    const { product_id, location_id, limit = 100 } = req.query;

    let domain = [['state', '=', 'done']];
    if (product_id) domain.push(['product_id', '=', safeInt(product_id)]);
    if (location_id) {
      domain.push('|');
      domain.push(['location_id', '=', safeInt(location_id)]);
      domain.push(['location_dest_id', '=', safeInt(location_id)]);
    }

    const moves = await odoo.execute(db, uid, password, 'stock.move', 'search_read',
      [domain],
      {
        fields: ['id', 'name', 'product_id', 'location_id', 'location_dest_id', 'product_uom_qty', 'date', 'reference'],
        limit: parseInt(limit),
        order: 'date desc'
      }
    );

    res.json({ success: true, data: moves });
  } catch (error) {
    console.error('Stock movements report error:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

app.get('/api/reports/product-movements/:id', authenticate, async (req, res) => {
  try {
    const { db, uid, password } = req.session;
    const productId = safeInt(req.params.id);
    const { limit = 100 } = req.query;

    const moves = await odoo.execute(db, uid, password, 'stock.move', 'search_read',
      [[['product_id', '=', productId], ['state', '=', 'done']]],
      {
        fields: ['id', 'name', 'location_id', 'location_dest_id', 'product_uom_qty', 'date', 'reference', 'picking_id'],
        limit: parseInt(limit),
        order: 'date desc'
      }
    );

    res.json({ success: true, data: moves });
  } catch (error) {
    console.error('Product movements report error:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

// ============================================================================
// USER MANAGEMENT ROUTES
// ============================================================================

app.get('/api/users', authenticate, async (req, res) => {
  try {
    const { db, uid, password } = req.session;

    const users = await odoo.execute(db, uid, password, 'res.users', 'search_read',
      [[]],
      {
        fields: ['id', 'name', 'login', 'email', 'active', 'company_id', 'groups_id'],
        limit: 200,
        order: 'name asc'
      }
    );

    res.json({ success: true, data: users });
  } catch (error) {
    console.error('Fetch users error:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

app.get('/api/users/:id', authenticate, async (req, res) => {
  try {
    const { db, uid, password } = req.session;
    const userId = safeInt(req.params.id);

    const users = await odoo.execute(db, uid, password, 'res.users', 'read',
      [[userId]],
      {
        fields: ['id', 'name', 'login', 'email', 'active', 'company_id', 'groups_id', 'partner_id']
      }
    );

    res.json({ success: true, data: users[0] });
  } catch (error) {
    console.error('Get user error:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

app.post('/api/users', authenticate, async (req, res) => {
  try {
    const { db, uid, password } = req.session;
    const { name, login, email, password: userPassword, company_id, groups_id } = req.body;

    if (!name || !login || !userPassword) {
      return res.status(400).json({
        success: false,
        error: 'Name, login, and password are required'
      });
    }

    const values = {
      name,
      login,
      password: userPassword,
      email: email || false,
      company_id: safeInt(company_id) || false,
      groups_id: groups_id ? [[6, 0, groups_id.map(g => safeInt(g))]] : false,
    };

    const newId = await odoo.execute(db, uid, password, 'res.users', 'create', [values]);

    const records = await odoo.execute(db, uid, password, 'res.users', 'read',
      [[newId]],
      { fields: ['id', 'name', 'login', 'email', 'active', 'company_id'] }
    );

    res.json({ success: true, data: records[0] });
  } catch (error) {
    console.error('Create user error:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

app.put('/api/users/:id', authenticate, async (req, res) => {
  try {
    const { db, uid, password } = req.session;
    const userId = safeInt(req.params.id);
    const data = req.body;

    const values = {};
    if (data.name) values.name = data.name;
    if (data.email !== undefined) values.email = data.email || false;
    if (data.active !== undefined) values.active = data.active;
    if (data.company_id) values.company_id = safeInt(data.company_id);
    if (data.groups_id) values.groups_id = [[6, 0, data.groups_id.map(g => safeInt(g))]];

    await odoo.execute(db, uid, password, 'res.users', 'write', [[userId], values]);

    const records = await odoo.execute(db, uid, password, 'res.users', 'read',
      [[userId]],
      { fields: ['id', 'name', 'login', 'email', 'active', 'company_id'] }
    );

    res.json({ success: true, data: records[0] });
  } catch (error) {
    console.error('Update user error:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

app.delete('/api/users/:id', authenticate, async (req, res) => {
  try {
    const { db, uid, password } = req.session;
    const userId = safeInt(req.params.id);

    // Cannot delete yourself
    if (userId === uid) {
      return res.status(400).json({
        success: false,
        error: 'Cannot delete your own user account'
      });
    }

    await odoo.execute(db, uid, password, 'res.users', 'unlink', [[userId]]);

    res.json({ success: true, id: userId });
  } catch (error) {
    console.error('Delete user error:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

app.post('/api/users/:id/change-password', authenticate, async (req, res) => {
  try {
    const { db, uid, password } = req.session;
    const userId = safeInt(req.params.id);
    const { password: newPassword } = req.body;

    if (!newPassword) {
      return res.status(400).json({
        success: false,
        error: 'New password is required'
      });
    }

    await odoo.execute(db, uid, password, 'res.users', 'write', [[userId], { password: newPassword }]);

    res.json({ success: true, id: userId, action: 'password_changed' });
  } catch (error) {
    console.error('Change password error:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

// ============================================================================
// DASHBOARD / STATISTICS ROUTES
// ============================================================================

app.get('/api/dashboard/stats', authenticate, async (req, res) => {
  try {
    const { db, uid, password } = req.session;

    // Get various statistics
    const [productCount, partnerCount, salesCount, purchaseCount] = await Promise.all([
      odoo.execute(db, uid, password, 'product.product', 'search_count', [[]]),
      odoo.execute(db, uid, password, 'res.partner', 'search_count', [[]]),
      odoo.execute(db, uid, password, 'sale.order', 'search_count', [[['state', 'in', ['sale', 'done']]]]),
      odoo.execute(db, uid, password, 'purchase.order', 'search_count', [[['state', 'in', ['purchase', 'done']]]]),
    ]);

    res.json({
      success: true,
      data: {
        products: productCount,
        partners: partnerCount,
        sales_orders: salesCount,
        purchase_orders: purchaseCount
      }
    });
  } catch (error) {
    console.error('Dashboard stats error:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

app.get('/api/dashboard/inventory-stats', authenticate, async (req, res) => {
  try {
    const { db, uid, password } = req.session;

    const products = await odoo.execute(db, uid, password, 'product.product', 'search_read',
      [[['type', '=', 'product']]],
      {
        fields: ['id', 'qty_available', 'standard_price'],
        limit: 10000
      }
    );

    const totalValue = products.reduce((sum, p) => sum + (p.qty_available || 0) * (p.standard_price || 0), 0);
    const lowStock = products.filter(p => (p.qty_available || 0) < 10).length;

    res.json({
      success: true,
      data: {
        total_products: products.length,
        total_inventory_value: totalValue,
        low_stock_items: lowStock
      }
    });
  } catch (error) {
    console.error('Inventory stats error:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

// ============================================================================
// GLOBAL SEARCH ROUTE
// ============================================================================

app.get('/api/search', authenticate, async (req, res) => {
  try {
    const { db, uid, password } = req.session;
    const { q, models } = req.query;

    if (!q) {
      return res.status(400).json({
        success: false,
        error: 'Search query (q) is required'
      });
    }

    const searchModels = models ? models.split(',') : ['product.product', 'res.partner'];
    const results = {};

    for (const model of searchModels) {
      try {
        const records = await odoo.execute(db, uid, password, model, 'search_read',
          [[['name', 'ilike', q]]],
          {
            fields: ['id', 'name'],
            limit: 10
          }
        );
        results[model] = records;
      } catch (err) {
        console.warn(`Search in ${model} failed:`, err.message);
        results[model] = [];
      }
    }

    res.json({ success: true, data: results });
  } catch (error) {
    console.error('Global search error:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

// ============================================================================
// BATCH OPERATIONS ROUTES
// ============================================================================

app.post('/api/batch/create', authenticate, async (req, res) => {
  try {
    const { db, uid, password } = req.session;
    const { model, records } = req.body;

    if (!model || !records || !Array.isArray(records)) {
      return res.status(400).json({
        success: false,
        error: 'Model and records array are required'
      });
    }

    const ids = [];
    for (const record of records) {
      const newId = await odoo.execute(db, uid, password, model, 'create', [record]);
      ids.push(newId);
    }

    res.json({ success: true, ids, count: ids.length });
  } catch (error) {
    console.error('Batch create error:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

app.post('/api/batch/update', authenticate, async (req, res) => {
  try {
    const { db, uid, password } = req.session;
    const { model, ids, values } = req.body;

    if (!model || !ids || !Array.isArray(ids) || !values) {
      return res.status(400).json({
        success: false,
        error: 'Model, ids array, and values are required'
      });
    }

    await odoo.execute(db, uid, password, model, 'write', [ids.map(id => safeInt(id)), values]);

    res.json({ success: true, updated: ids.length });
  } catch (error) {
    console.error('Batch update error:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

app.post('/api/batch/delete', authenticate, async (req, res) => {
  try {
    const { db, uid, password } = req.session;
    const { model, ids } = req.body;

    if (!model || !ids || !Array.isArray(ids)) {
      return res.status(400).json({
        success: false,
        error: 'Model and ids array are required'
      });
    }

    await odoo.execute(db, uid, password, model, 'unlink', [ids.map(id => safeInt(id))]);

    res.json({ success: true, deleted: ids.length });
  } catch (error) {
    console.error('Batch delete error:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

// ============================================================================
// CUSTOM ACTIONS ROUTE
// ============================================================================

app.post('/api/actions/:action', authenticate, async (req, res) => {
  try {
    const { db, uid, password } = req.session;
    const { action } = req.params;
    const params = req.body;

    // Example custom actions
    switch (action) {
      case 'recalculate-stock':
        // Trigger stock recomputation
        await odoo.execute(db, uid, password, 'stock.quant', 'action_view_quants', []);
        res.json({ success: true, action: 'recalculate-stock', message: 'Stock recalculation triggered' });
        break;

      case 'generate-barcode':
        // Generate barcode for product
        const productId = safeInt(params.product_id);
        if (!productId) {
          return res.status(400).json({ success: false, error: 'product_id is required' });
        }
        const barcode = `PROD-${Date.now()}-${productId}`;
        await odoo.execute(db, uid, password, 'product.product', 'write', [[productId], { barcode }]);
        res.json({ success: true, action: 'generate-barcode', barcode });
        break;

      default:
        res.status(404).json({ success: false, error: `Unknown action: ${action}` });
    }
  } catch (error) {
    console.error('Custom action error:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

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
        'GET /api/stock/quantities'
      ],
      sales: [
        'GET /api/customers',
        'GET /api/sales-orders',
        'POST /api/sales-orders'
      ],
      purchase: [
        'GET /api/vendors',
        'GET /api/purchase-orders',
        'POST /api/purchase-orders'
      ],
      lots: [
        'GET /api/lots',
        'POST /api/lots',
        'PUT /api/lots/:id',
        'DELETE /api/lots/:id'
      ],
      generic: [
        'GET /api/odoo/query'
      ],
      webhooks: [
        'POST /api/webhooks/n8n/whatsapp'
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