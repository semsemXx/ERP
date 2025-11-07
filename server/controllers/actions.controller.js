import { odoo } from '../services/odoo.service.js';
import { safeInt } from '../utils/helpers.js';

export async function execute(req, res) {
  try {
    const { db, uid, password } = req.session;
    const { action } = req.params;
    const params = req.body;

    // Example custom actions
    switch (action) {
      case 'recalculate-stock':
        // Trigger stock recomputation
        await odoo.execute(db, uid, password, 'stock.quant', 'action_view_quants', []);
        res.json({ success: true, action: 'recalculate-stock', message: 'Stock recalculation triggered' });
        break;

      case 'generate-barcode':
        // Generate barcode for product
        const productId = safeInt(params.product_id);
        if (!productId) {
          return res.status(400).json({ success: false, error: 'product_id is required' });
        }
        const barcode = `PROD-${Date.now()}-${productId}`;
        await odoo.execute(db, uid, password, 'product.product', 'write', [[productId], { barcode }]);
        res.json({ success: true, action: 'generate-barcode', barcode });
        break;

      default:
        res.status(404).json({ success: false, error: `Unknown action: ${action}` });
    }
  } catch (error) {
    console.error('Custom action error:', error);
    res.status(500).json({ success: false, error: error.message });
  }
}

