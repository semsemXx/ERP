import { odoo } from '../services/odoo.service.js';
import { safeInt } from '../utils/helpers.js';

export async function getAll(req, res) {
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
}

export async function getById(req, res) {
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
}

