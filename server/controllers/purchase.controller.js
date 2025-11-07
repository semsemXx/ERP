import { odoo } from '../services/odoo.service.js';
import { safeInt, safeFloat } from '../utils/helpers.js';

export async function getAll(req, res) {
  try {
    const { db, uid, password } = req.session;
    const { limit = 100 } = req.query;

    // Step 1: Fetch purchase orders with order_line IDs
    const orders = await odoo.execute(db, uid, password, 'purchase.order', 'search_read',
      [[]],
      {
        fields: ['id', 'name', 'partner_id', 'state', 'amount_total', 'date_order', 'order_line'],
        limit: parseInt(limit),
        order: 'id desc'
      }
    );

    // Step 2: Fetch all order line IDs from all orders
    const allOrderLineIds = orders.flatMap(order => order.order_line || []);

    // Step 3: Fetch order lines with product details
    let orderLinesData = [];
    if (allOrderLineIds.length > 0) {
      orderLinesData = await odoo.execute(db, uid, password, 'purchase.order.line', 'read',
        [allOrderLineIds],
        {
          fields: ['id', 'order_id', 'product_id', 'product_qty', 'price_unit', 'name', 'price_subtotal']
        }
      );
    }

    // Step 4: Group order lines by purchase order
    const orderLinesMap = {};
    orderLinesData.forEach(line => {
      const orderId = line.order_id[0];
      if (!orderLinesMap[orderId]) orderLinesMap[orderId] = [];
      orderLinesMap[orderId].push(line);
    });

    // Step 5: Get all purchase order names (to find related receipts)
    const poNames = orders.map(o => o.name);

    // Step 6: Fetch related receipts (stock.picking)
// Step 6: Fetch related receipts (stock.picking)
  const receipts = await odoo.execute(
    db,
    uid,
    password,
    'stock.picking',
    'search_read',
    [[['origin', 'in', poNames]]], // domain
    { fields: ['id', 'name', 'origin', 'state', 'scheduled_date', 'date_done'] } // kwargs ✅
  );



    // Step 7: Map receipts by purchase order name
    const receiptsMap = {};
    receipts.forEach(r => {
      receiptsMap[r.origin] = {
        receipt_name: r.name,
        receipt_state: r.state,
        receipt_date: r.date_done || r.scheduled_date || null,
      };
    });

    // Step 8: Attach order lines + receipt to orders
    const ordersWithLinesAndReceipts = orders.map(order => ({
      ...order,
      order_lines: orderLinesMap[order.id] || [],
      receipt: receiptsMap[order.name] || null
    }));

    res.json({ success: true, data: ordersWithLinesAndReceipts });
  } catch (error) {
    console.error('Fetch purchase orders error:', error);
    res.status(500).json({ success: false, error: error.message });
  }
}

export async function getById(req, res) {
  try {
    const { db, uid, password } = req.session;
    const orderId = safeInt(req.params.id);

    // Step 1: Fetch the purchase order
    const orders = await odoo.execute(db, uid, password, 'purchase.order', 'read',
      [[orderId]],
      {
        fields: ['id', 'name', 'partner_id', 'state', 'amount_total', 'date_order', 'order_line']
      }
    );

    if (!orders || orders.length === 0) {
      return res.status(404).json({ success: false, error: 'Purchase order not found' });
    }

    const order = orders[0];

    // Step 2: Fetch order lines with product details
    let orderLinesData = [];
    if (order.order_line && order.order_line.length > 0) {
      orderLinesData = await odoo.execute(db, uid, password, 'purchase.order.line', 'read',
        [order.order_line],
        {
          fields: ['id', 'product_id', 'product_qty', 'price_unit', 'name', 'price_subtotal']
        }
      );
    }

    // Step 3: Attach order lines to the order
    order.order_lines = orderLinesData;

    res.json({ success: true, data: order });
  } catch (error) {
    console.error('Get purchase order error:', error);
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
        error: 'Vendor and at least one order line are required' 
      });
    }

    const lines = order_lines.map(line => [0, 0, {
      product_id: safeInt(line.product_id),
      product_qty: safeFloat(line.quantity),
      price_unit: safeFloat(line.price_unit || 0),
      name: line.name || 'Product',
      date_planned: new Date().toISOString().split('T')[0],
    }]);

    const poValues = {
      partner_id: safeInt(partner_id),
      order_line: lines,
    };

    const poId = await odoo.execute(db, uid, password, 'purchase.order', 'create', [poValues]);
    await odoo.execute(db, uid, password, 'purchase.order', 'button_confirm', [[poId]]);

    res.json({ success: true, purchaseOrderId: poId, action: 'purchase_order_created' });
  } catch (error) {
    console.error('Create purchase order error:', error);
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
    if (data.notes) values.notes = data.notes;

    await odoo.execute(db, uid, password, 'purchase.order', 'write', [[orderId], values]);

    const records = await odoo.execute(db, uid, password, 'purchase.order', 'read',
      [[orderId]],
      { fields: ['id', 'name', 'partner_id', 'state', 'amount_total', 'date_order'] }
    );

    res.json({ success: true, data: records[0] });
  } catch (error) {
    console.error('Update purchase order error:', error);
    res.status(500).json({ success: false, error: error.message });
  }
}

export async function remove(req, res) {
  try {
    const { db, uid, password } = req.session;
    const orderId = safeInt(req.params.id);

    // Can only delete draft orders
    await odoo.execute(db, uid, password, 'purchase.order', 'unlink', [[orderId]]);

    res.json({ success: true, id: orderId });
  } catch (error) {
    console.error('Delete purchase order error:', error);
    res.status(500).json({ success: false, error: error.message });
  }
}

export async function confirm(req, res) {
  try {
    const { db, uid, password } = req.session;
    const orderId = safeInt(req.params.id);

    await odoo.execute(db, uid, password, 'purchase.order', 'button_confirm', [[orderId]]);

    res.json({ success: true, id: orderId, action: 'confirmed' });
  } catch (error) {
    console.error('Confirm purchase order error:', error);
    res.status(500).json({ success: false, error: error.message });
  }
}