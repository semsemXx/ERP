import { odoo } from '../services/odoo.service.js';

export async function getStats(req, res) {
  try {
    const { db, uid, password } = req.session;

    // Get various statistics
    const [productCount, partnerCount, salesCount, purchaseCount] = await Promise.all([
      odoo.execute(db, uid, password, 'product.product', 'search_count', [[]]),
      odoo.execute(db, uid, password, 'res.partner', 'search_count', [[]]),
      odoo.execute(db, uid, password, 'sale.order', 'search_count', [[['state', 'in', ['sale', 'done']]]]),
      odoo.execute(db, uid, password, 'purchase.order', 'search_count', [[['state', 'in', ['purchase', 'done']]]]),
    ]);

    res.json({
      success: true,
      data: {
        products: productCount,
        partners: partnerCount,
        sales_orders: salesCount,
        purchase_orders: purchaseCount
      }
    });
  } catch (error) {
    console.error('Dashboard stats error:', error);
    res.status(500).json({ success: false, error: error.message });
  }
}

export async function getInventoryStats(req, res) {
  try {
    const { db, uid, password } = req.session;

    const products = await odoo.execute(db, uid, password, 'product.product', 'search_read',
      [[['type', '=', 'product']]],
      {
        fields: ['id', 'qty_available', 'standard_price'],
        limit: 10000
      }
    );

    const totalValue = products.reduce((sum, p) => sum + (p.qty_available || 0) * (p.standard_price || 0), 0);
    const lowStock = products.filter(p => (p.qty_available || 0) < 10).length;

    res.json({
      success: true,
      data: {
        total_products: products.length,
        total_inventory_value: totalValue,
        low_stock_items: lowStock
      }
    });
  } catch (error) {
    console.error('Inventory stats error:', error);
    res.status(500).json({ success: false, error: error.message });
  }
}

export async function getSalesStats(req, res) {
  try {
    const { db, uid, password } = req.session;

    const sales = await odoo.execute(db, uid, password, 'sale.order', 'search_read',
      [[['state', 'in', ['sale', 'done']]]],
      {
        fields: ['name', 'partner_id', 'date_order', 'amount_total', 'state'],
        limit: 1000,
        order: 'date_order desc'
      }
    );
    res.json({
      success: true,
      data: sales
    });
  } catch (error) {
    console.error('Sales stats error:', error);
    res.status(500).json({ success: false, error: error.message });
  }
}

export async function getPurchaseStats(req, res) {
  try {
    const { db, uid, password } = req.session;

    const purchases = await odoo.execute(db, uid, password, 'purchase.order', 'search_read',
      [[['state', 'in', ['purchase', 'done']]]],
      {
        fields: ['name', 'partner_id', 'date_order', 'amount_total', 'state'],
        limit: 1000,
        order: 'date_order desc'
      }
    );
  } catch (error) {
    console.error('Purchase stats error:', error);
    res.status(500).json({ success: false, error: error.message });
  }
}