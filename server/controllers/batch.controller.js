import { odoo } from '../services/odoo.service.js';
import { safeInt } from '../utils/helpers.js';

export async function create(req, res) {
  try {
    const { db, uid, password } = req.session;
    const { model, records } = req.body;

    if (!model || !records || !Array.isArray(records)) {
      return res.status(400).json({
        success: false,
        error: 'Model and records array are required'
      });
    }

    const ids = [];
    for (const record of records) {
      const newId = await odoo.execute(db, uid, password, model, 'create', [record]);
      ids.push(newId);
    }

    res.json({ success: true, ids, count: ids.length });
  } catch (error) {
    console.error('Batch create error:', error);
    res.status(500).json({ success: false, error: error.message });
  }
}

export async function update(req, res) {
  try {
    const { db, uid, password } = req.session;
    const { model, ids, values } = req.body;

    if (!model || !ids || !Array.isArray(ids) || !values) {
      return res.status(400).json({
        success: false,
        error: 'Model, ids array, and values are required'
      });
    }

    await odoo.execute(db, uid, password, model, 'write', [ids.map(id => safeInt(id)), values]);

    res.json({ success: true, updated: ids.length });
  } catch (error) {
    console.error('Batch update error:', error);
    res.status(500).json({ success: false, error: error.message });
  }
}

export async function remove(req, res) {
  try {
    const { db, uid, password } = req.session;
    const { model, ids } = req.body;

    if (!model || !ids || !Array.isArray(ids)) {
      return res.status(400).json({
        success: false,
        error: 'Model and ids array are required'
      });
    }

    await odoo.execute(db, uid, password, model, 'unlink', [ids.map(id => safeInt(id))]);

    res.json({ success: true, deleted: ids.length });
  } catch (error) {
    console.error('Batch delete error:', error);
    res.status(500).json({ success: false, error: error.message });
  }
}

