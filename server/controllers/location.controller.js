import { odoo } from '../services/odoo.service.js';
import { safeInt } from '../utils/helpers.js';

export async function getAll(req, res) {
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
}

export async function create(req, res) {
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
}

export async function update(req, res) {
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
}

export async function remove(req, res) {
  try {
    const { db, uid, password } = req.session;
    const locationId = safeInt(req.params.id);

    await odoo.execute(db, uid, password, 'stock.location', 'unlink', [[locationId]]);

    res.json({ success: true, id: locationId });
  } catch (error) {
    console.error('Delete location error:', error);
    res.status(500).json({ success: false, error: error.message });
  }
}

