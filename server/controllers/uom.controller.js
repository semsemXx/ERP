import { odoo } from '../services/odoo.service.js';
import { safeInt } from '../utils/helpers.js';

export async function getAll(req, res) {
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
}

export async function getById(req, res) {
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
}

