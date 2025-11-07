import { odoo } from '../services/odoo.service.js';
import { safeInt } from '../utils/helpers.js';

export async function getAll(req, res) {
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
}

export async function getById(req, res) {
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
}

