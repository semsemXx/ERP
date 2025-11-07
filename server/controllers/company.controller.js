import { odoo } from '../services/odoo.service.js';
import { safeInt } from '../utils/helpers.js';

export async function getAll(req, res) {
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
}

export async function getById(req, res) {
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
}

export async function getDefault(req, res) {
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
}

