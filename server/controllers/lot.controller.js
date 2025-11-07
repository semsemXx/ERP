import { odoo } from '../services/odoo.service.js';
import { safeInt } from '../utils/helpers.js';

export async function getAll(req, res) {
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
}

export async function getById(req, res) {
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
}

export async function create(req, res) {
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
}

export async function update(req, res) {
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
}

export async function remove(req, res) {
  try {
    const { db, uid, password } = req.session;
    const lotId = safeInt(req.params.id);

    await odoo.execute(db, uid, password, 'stock.lot', 'unlink', [[lotId]]);

    res.json({ success: true, id: lotId });
  } catch (error) {
    console.error('Delete lot error:', error);
    res.status(500).json({ success: false, error: error.message });
  }
}

