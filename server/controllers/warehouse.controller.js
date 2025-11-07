import { odoo } from '../services/odoo.service.js';
import { safeInt } from '../utils/helpers.js';

export async function getAll(req, res) {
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
}

export async function getById(req, res) {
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
}

export async function getDefault(req, res) {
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
}

