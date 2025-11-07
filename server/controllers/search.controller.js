import { odoo } from '../services/odoo.service.js';

export async function search(req, res) {
  try {
    const { db, uid, password } = req.session;
    const { q, models } = req.query;

    if (!q) {
      return res.status(400).json({
        success: false,
        error: 'Search query (q) is required'
      });
    }

    const searchModels = models ? models.split(',') : ['product.product', 'res.partner'];
    const results = {};

    for (const model of searchModels) {
      try {
        const records = await odoo.execute(db, uid, password, model, 'search_read',
          [[['name', 'ilike', q]]],
          {
            fields: ['id', 'name'],
            limit: 10
          }
        );
        results[model] = records;
      } catch (err) {
        console.warn(`Search in ${model} failed:`, err.message);
        results[model] = [];
      }
    }

    res.json({ success: true, data: results });
  } catch (error) {
    console.error('Global search error:', error);
    res.status(500).json({ success: false, error: error.message });
  }
}

