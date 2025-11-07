import { odoo } from '../services/odoo.service.js';
import { safeInt, safeFloat } from '../utils/helpers.js';

export async function getAll(req, res) {
  try {
    const { db, uid, password } = req.session;
    const { partner_id, state, limit = 100 } = req.query;

    let domain = [['move_type', 'in', ['out_invoice', 'in_invoice']]]; // Only invoices, not bills
    if (partner_id) domain.push(['partner_id', '=', safeInt(partner_id)]);
    if (state) domain.push(['state', '=', state]);

    const invoices = await odoo.execute(db, uid, password, 'account.move', 'search_read',
      [domain],
      {
        fields: ['id', 'name', 'partner_id', 'invoice_date', 'amount_total', 'amount_residual', 'state', 'move_type'],
        limit: parseInt(limit),
        order: 'invoice_date desc'
      }
    );

    res.json({ success: true, data: invoices });
  } catch (error) {
    console.error('Fetch invoices error:', error);
    res.status(500).json({ success: false, error: error.message });
  }
}

export async function getById(req, res) {
  try {
    const { db, uid, password } = req.session;
    const invoiceId = safeInt(req.params.id);

    const invoices = await odoo.execute(db, uid, password, 'account.move', 'read',
      [[invoiceId]],
      {
        fields: ['id', 'name', 'partner_id', 'invoice_date', 'amount_total', 'amount_residual', 'state', 'move_type', 'invoice_line_ids']
      }
    );

    res.json({ success: true, data: invoices[0] });
  } catch (error) {
    console.error('Get invoice error:', error);
    res.status(500).json({ success: false, error: error.message });
  }
}

export async function create(req, res) {
  try {
    const { db, uid, password } = req.session;
    const { partner_id, invoice_lines, move_type = 'out_invoice' } = req.body;

    if (!partner_id || !invoice_lines || invoice_lines.length === 0) {
      return res.status(400).json({
        success: false,
        error: 'Partner and invoice lines are required'
      });
    }

    const lines = invoice_lines.map(line => [0, 0, {
      product_id: safeInt(line.product_id),
      quantity: safeFloat(line.quantity),
      price_unit: safeFloat(line.price_unit),
      name: line.name || 'Product',
    }]);

    const invoiceValues = {
      partner_id: safeInt(partner_id),
      move_type: move_type,
      invoice_line_ids: lines,
    };

    const invoiceId = await odoo.execute(db, uid, password, 'account.move', 'create', [invoiceValues]);

    const records = await odoo.execute(db, uid, password, 'account.move', 'read',
      [[invoiceId]],
      { fields: ['id', 'name', 'partner_id', 'invoice_date', 'amount_total', 'state', 'move_type'] }
    );

    res.json({ success: true, data: records[0] });
  } catch (error) {
    console.error('Create invoice error:', error);
    res.status(500).json({ success: false, error: error.message });
  }
}

export async function update(req, res) {
  try {
    const { db, uid, password } = req.session;
    const invoiceId = safeInt(req.params.id);
    const data = req.body;

    const values = {};
    if (data.partner_id) values.partner_id = safeInt(data.partner_id);
    if (data.invoice_date) values.invoice_date = data.invoice_date;
    if (data.ref) values.ref = data.ref;

    await odoo.execute(db, uid, password, 'account.move', 'write', [[invoiceId], values]);

    const records = await odoo.execute(db, uid, password, 'account.move', 'read',
      [[invoiceId]],
      { fields: ['id', 'name', 'partner_id', 'invoice_date', 'amount_total', 'state', 'move_type'] }
    );

    res.json({ success: true, data: records[0] });
  } catch (error) {
    console.error('Update invoice error:', error);
    res.status(500).json({ success: false, error: error.message });
  }
}

export async function remove(req, res) {
  try {
    const { db, uid, password } = req.session;
    const invoiceId = safeInt(req.params.id);

    // Can only delete draft invoices
    await odoo.execute(db, uid, password, 'account.move', 'unlink', [[invoiceId]]);

    res.json({ success: true, id: invoiceId });
  } catch (error) {
    console.error('Delete invoice error:', error);
    res.status(500).json({ success: false, error: error.message });
  }
}

export async function post(req, res) {
  try {
    const { db, uid, password } = req.session;
    const invoiceId = safeInt(req.params.id);

    // Post/validate the invoice
    await odoo.execute(db, uid, password, 'account.move', 'action_post', [[invoiceId]]);

    res.json({ success: true, id: invoiceId, action: 'posted' });
  } catch (error) {
    console.error('Post invoice error:', error);
    res.status(500).json({ success: false, error: error.message });
  }
}

