import { odoo } from '../services/odoo.service.js';
import { safeInt } from '../utils/helpers.js';

export async function inventoryValuation(req, res) {
  try {
    const { db, uid, password } = req.session;

    // Get all products with quantities
    const products = await odoo.execute(db, uid, password, 'product.product', 'search_read',
      [[['type', '=', 'product']]],
      {
        fields: ['id', 'name', 'default_code', 'qty_available', 'standard_price'],
        limit: 1000
      }
    );

    const valuation = products.map(p => ({
      product_id: p.id,
      product_name: p.name,
      internal_reference: p.default_code,
      quantity: p.qty_available || 0,
      unit_cost: p.standard_price || 0,
      total_value: (p.qty_available || 0) * (p.standard_price || 0)
    }));

    const totalValue = valuation.reduce((sum, item) => sum + item.total_value, 0);

    res.json({
      success: true,
      data: {
        items: valuation,
        total_value: totalValue,
        total_products: valuation.length
      }
    });
  } catch (error) {
    console.error('Inventory valuation report error:', error);
    res.status(500).json({ success: false, error: error.message });
  }
}

export async function sales(req, res) {
  try {
    const { db, uid, password } = req.session;
    const { period = 'month' } = req.query;

    // Calculate date range based on period
    const today = new Date();
    let startDate;

    if (period === 'week') {
      startDate = new Date(today.getTime() - 7 * 24 * 60 * 60 * 1000);
    } else if (period === 'month') {
      startDate = new Date(today.getFullYear(), today.getMonth(), 1);
    } else if (period === 'year') {
      startDate = new Date(today.getFullYear(), 0, 1);
    } else {
      startDate = new Date(today.getTime() - 30 * 24 * 60 * 60 * 1000);
    }

    const orders = await odoo.execute(db, uid, password, 'sale.order', 'search_read',
      [[['date_order', '>=', startDate.toISOString().split('T')[0]], ['state', 'in', ['sale', 'done']]]],
      {
        fields: ['name', 'partner_id', 'date_order', 'amount_total', 'state'],
        limit: 1000,
        order: 'date_order desc'
      }
    );

    const totalSales = orders.reduce((sum, order) => sum + (order.amount_total || 0), 0);
    const orderCount = orders.length;

    res.json({
      success: true,
      data: {
        period,
        orders,
        total_sales: totalSales,
        order_count: orderCount,
        average_order_value: orderCount > 0 ? totalSales / orderCount : 0
      }
    });
  } catch (error) {
    console.error('Sales report error:', error);
    res.status(500).json({ success: false, error: error.message });
  }
}

export async function purchases(req, res) {
  try {
    const { db, uid, password } = req.session;
    const { period = 'month' } = req.query;

    // Calculate date range
    const today = new Date();
    let startDate;

    if (period === 'week') {
      startDate = new Date(today.getTime() - 7 * 24 * 60 * 60 * 1000);
    } else if (period === 'month') {
      startDate = new Date(today.getFullYear(), today.getMonth(), 1);
    } else if (period === 'year') {
      startDate = new Date(today.getFullYear(), 0, 1);
    } else {
      startDate = new Date(today.getTime() - 30 * 24 * 60 * 60 * 1000);
    }

    const orders = await odoo.execute(db, uid, password, 'purchase.order', 'search_read',
      [[['date_order', '>=', startDate.toISOString().split('T')[0]], ['state', 'in', ['purchase', 'done']]]],
      {
        fields: ['name', 'partner_id', 'date_order', 'amount_total', 'state'],
        limit: 1000,
        order: 'date_order desc'
      }
    );

    const totalPurchases = orders.reduce((sum, order) => sum + (order.amount_total || 0), 0);
    const orderCount = orders.length;

    res.json({
      success: true,
      data: {
        period,
        orders,
        total_purchases: totalPurchases,
        order_count: orderCount,
        average_order_value: orderCount > 0 ? totalPurchases / orderCount : 0
      }
    });
  } catch (error) {
    console.error('Purchase report error:', error);
    res.status(500).json({ success: false, error: error.message });
  }
}

export async function stockMovements(req, res) {
  try {
    const { db, uid, password } = req.session;
    const { product_id, location_id, limit = 100 } = req.query;

    let domain = [['state', '=', 'done']];
    if (product_id) domain.push(['product_id', '=', safeInt(product_id)]);
    if (location_id) {
      domain.push('|');
      domain.push(['location_id', '=', safeInt(location_id)]);
      domain.push(['location_dest_id', '=', safeInt(location_id)]);
    }

    const moves = await odoo.execute(db, uid, password, 'stock.move', 'search_read',
      [domain],
      {
        fields: ['id', 'name', 'product_id', 'location_id', 'location_dest_id', 'product_uom_qty', 'date', 'reference'],
        limit: parseInt(limit),
        order: 'date desc'
      }
    );

    res.json({ success: true, data: moves });
  } catch (error) {
    console.error('Stock movements report error:', error);
    res.status(500).json({ success: false, error: error.message });
  }
}

export async function productMovements(req, res) {
  try {
    const { db, uid, password } = req.session;
    const productId = safeInt(req.params.id);
    const { limit = 100 } = req.query;

    const moves = await odoo.execute(db, uid, password, 'stock.move', 'search_read',
      [[['product_id', '=', productId], ['state', '=', 'done']]],
      {
        fields: ['id', 'name', 'location_id', 'location_dest_id', 'product_uom_qty', 'date', 'reference', 'picking_id'],
        limit: parseInt(limit),
        order: 'date desc'
      }
    );

    res.json({ success: true, data: moves });
  } catch (error) {
    console.error('Product movements report error:', error);
    res.status(500).json({ success: false, error: error.message });
  }
}

