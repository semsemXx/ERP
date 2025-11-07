import { odoo } from '../services/odoo.service.js';
import { safeInt } from '../utils/helpers.js';

export async function getAll(req, res) {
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
}

export async function getById(req, res) {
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
}

export async function create(req, res) {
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
}

export async function update(req, res) {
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
}

export async function remove(req, res) {
  try {
    const { db, uid, password } = req.session;
    const categoryId = safeInt(req.params.id);

    await odoo.execute(db, uid, password, 'product.category', 'unlink', [[categoryId]]);

    res.json({ success: true, id: categoryId });
  } catch (error) {
    console.error('Delete product category error:', error);
    res.status(500).json({ success: false, error: error.message });
  }
}

