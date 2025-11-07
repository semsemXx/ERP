import { odoo } from '../services/odoo.service.js';
import { safeInt, safeFloat } from '../utils/helpers.js';

export async function getAll(req, res) {
  try {
    const { db, uid, password } = req.session;
    const { limit = 100 } = req.query;

    const orders = await odoo.execute(db, uid, password, 'sale.order', 'search_read',
      [[]],
      {
        fields: ['name', 'partner_id', 'state', 'amount_total', 'date_order'],
        limit: parseInt(limit),
        order: 'id desc'
      }
    );

    res.json({ success: true, data: orders });
  } catch (error) {
    console.error('Fetch sales orders error:', error);
    res.status(500).json({ success: false, error: error.message });
  }
}

export async function getById(req, res) {
  try {
    const { db, uid, password } = req.session;
    const orderId = safeInt(req.params.id);

    const orders = await odoo.execute(db, uid, password, 'sale.order', 'read',
      [[orderId]],
      {
        fields: ['id', 'name', 'partner_id', 'state', 'amount_total', 'date_order', 'order_line']
      }
    );

    res.json({ success: true, data: orders[0] });
  } catch (error) {
    console.error('Get sales order error:', error);
    res.status(500).json({ success: false, error: error.message });
  }
}

export async function create(req, res) {
  try {
    const { db, uid, password } = req.session;
    const { partner_id, order_lines } = req.body;

    if (!partner_id || !order_lines || order_lines.length === 0) {
      return res.status(400).json({ 
        success: false, 
        error: 'Customer and at least one order line are required' 
      });
    }

    const lines = order_lines.map(line => [0, 0, {
      product_id: safeInt(line.product_id),
      product_uom_qty: safeFloat(line.quantity),
      price_unit: safeFloat(line.price_unit || 0),
      name: line.name || 'Product',
    }]);

    const soValues = {
      partner_id: safeInt(partner_id),
      order_line: lines,
    };

    const soId = await odoo.execute(db, uid, password, 'sale.order', 'create', [soValues]);
    await odoo.execute(db, uid, password, 'sale.order', 'action_confirm', [[soId]]);

    res.json({ success: true, salesOrderId: soId, action: 'sales_order_created' });
  } catch (error) {
    console.error('Create sales order error:', error);
    res.status(500).json({ success: false, error: error.message });
  }
}

export async function update(req, res) {
  try {
    const { db, uid, password } = req.session;
    const orderId = safeInt(req.params.id);
    const data = req.body;

    const values = {};
    if (data.partner_id) values.partner_id = safeInt(data.partner_id);
    if (data.date_order) values.date_order = data.date_order;
    if (data.note) values.note = data.note;

    await odoo.execute(db, uid, password, 'sale.order', 'write', [[orderId], values]);

    const records = await odoo.execute(db, uid, password, 'sale.order', 'read',
      [[orderId]],
      { fields: ['id', 'name', 'partner_id', 'state', 'amount_total', 'date_order'] }
    );

    res.json({ success: true, data: records[0] });
  } catch (error) {
    console.error('Update sales order error:', error);
    res.status(500).json({ success: false, error: error.message });
  }
}

export async function remove(req, res) {
  try {
    const { db, uid, password } = req.session;
    const orderId = safeInt(req.params.id);

    // Can only delete draft orders
    await odoo.execute(db, uid, password, 'sale.order', 'unlink', [[orderId]]);

    res.json({ success: true, id: orderId });
  } catch (error) {
    console.error('Delete sales order error:', error);
    res.status(500).json({ success: false, error: error.message });
  }
}

export async function confirm(req, res) {
  try {
    const { db, uid, password } = req.session;
    const orderId = safeInt(req.params.id);

    await odoo.execute(db, uid, password, 'sale.order', 'action_confirm', [[orderId]]);

    res.json({ success: true, id: orderId, action: 'confirmed' });
  } catch (error) {
    console.error('Confirm sales order error:', error);
    res.status(500).json({ success: false, error: error.message });
  }
}

