import { odoo } from '../services/odoo.service.js';
import { safeInt, safeFloat } from '../utils/helpers.js';

export async function getAll(req, res) {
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
}

export async function create(req, res) {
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
}

export async function update(req, res) {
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
}

export async function remove(req, res) {
  try {
    const { db, uid, password } = req.session;
    const productId = safeInt(req.params.id);

    await odoo.execute(db, uid, password, 'product.product', 'unlink', [[productId]]);

    res.json({ success: true, id: productId });
  } catch (error) {
    console.error('Delete product error:', error);
    res.status(500).json({ success: false, error: error.message });
  }
}

