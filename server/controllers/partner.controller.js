import { odoo } from '../services/odoo.service.js';
import { safeInt } from '../utils/helpers.js';

export async function getAll(req, res) {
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
}

export async function getById(req, res) {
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
}

export async function create(req, res) {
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
}

export async function update(req, res) {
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
}

export async function remove(req, res) {
  try {
    const { db, uid, password } = req.session;
    const partnerId = safeInt(req.params.id);

    await odoo.execute(db, uid, password, 'res.partner', 'unlink', [[partnerId]]);

    res.json({ success: true, id: partnerId });
  } catch (error) {
    console.error('Delete partner error:', error);
    res.status(500).json({ success: false, error: error.message });
  }
}

export async function getCustomers(req, res) {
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
}

export async function getVendors(req, res) {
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
}

