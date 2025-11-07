import { odoo } from '../services/odoo.service.js';
import { safeInt, safeFloat } from '../utils/helpers.js';

export async function transfer(req, res) {
  try {
    const { db, uid, password } = req.session;
    const { product_id, quantity, source_location_id, dest_location_id, lot_id, picking_type_id = 5 } = req.body;

    // Validation
    if (!product_id || !quantity || !source_location_id || !dest_location_id) {
      return res.status(400).json({ 
        success: false, 
        error: 'Product, quantity, source location, and destination location are required' 
      });
    }

    const productId = safeInt(product_id);
    const srcLocationId = safeInt(source_location_id);
    const dstLocationId = safeInt(dest_location_id);
    const qty = safeFloat(quantity);
    const pTypeId = safeInt(picking_type_id);

    if (qty <= 0) {
      return res.status(400).json({ 
        success: false, 
        error: 'Quantity must be greater than zero' 
      });
    }

    if (srcLocationId === dstLocationId) {
      return res.status(400).json({ 
        success: false, 
        error: 'Source and destination locations must be different' 
      });
    }

    // Check stock availability
    const quants = await odoo.execute(db, uid, password, 'stock.quant', 'search_read',
      [[['product_id', '=', productId], ['location_id', '=', srcLocationId]]],
      { fields: ['quantity', 'reserved_quantity'] }
    );

    const totalAvailable = quants.reduce((sum, q) => sum + (q.quantity - (q.reserved_quantity || 0)), 0);

    if (totalAvailable < qty) {
      return res.status(400).json({ 
        success: false, 
        error: `Insufficient stock. Available: ${totalAvailable.toFixed(2)}, Requested: ${qty.toFixed(2)}` 
      });
    }

    // Create picking
    const pickingValues = {
      picking_type_id: pTypeId,
      location_id: srcLocationId,
      location_dest_id: dstLocationId,
      move_type: 'direct',
    };

    const pickingId = await odoo.execute(db, uid, password, 'stock.picking', 'create', [pickingValues]);

    // Create move
    const moveValues = {
      name: `Transfer ${productId}`,
      picking_id: pickingId,
      product_id: productId,
      product_uom_qty: qty,
      product_uom: 1,
      location_id: srcLocationId,
      location_dest_id: dstLocationId,
      picking_type_id: pTypeId,
    };

    if (lot_id) {
      moveValues.restrict_lot_id = safeInt(lot_id);
    }

    await odoo.execute(db, uid, password, 'stock.move', 'create', [moveValues]);

    // Confirm and assign
    await odoo.execute(db, uid, password, 'stock.picking', 'action_confirm', [[pickingId]]);
    
    try {
      await odoo.execute(db, uid, password, 'stock.picking', 'action_assign', [[pickingId]]);
    } catch (err) {
      console.warn('action_assign warning:', err.message);
    }

    // Validate
    const validationResult = await odoo.execute(db, uid, password, 'stock.picking', 'button_validate', [[pickingId]]);

    // Handle wizards
    if (validationResult && typeof validationResult === 'object' && validationResult.res_model) {
      const wizardModel = validationResult.res_model;
      const wizardId = validationResult.res_id;

      const processMethod = 
        (wizardModel === 'stock.immediate.transfer') ? 'process' :
        (wizardModel === 'stock.backorder.confirmation') ? 'process' :
        (wizardModel === 'stock.overprocessed.transfer') ? 'action_confirm' : 
        'process';

      try {
        await odoo.execute(db, uid, password, wizardModel, processMethod, [[wizardId]]);
      } catch (err) {
        console.warn('Wizard processing warning:', err.message);
      }
    }

    res.json({ success: true, pickingId, action: 'stock_transfer_done' });
  } catch (error) {
    console.error('Stock transfer error:', error);
    res.status(500).json({ success: false, error: error.message });
  }
}

export async function getQuantities(req, res) {
  try {
    const { db, uid, password } = req.session;
    const { product_id, location_id } = req.query;

    const domain = [];
    if (product_id) domain.push(['product_id', '=', safeInt(product_id)]);
    if (location_id) domain.push(['location_id', '=', safeInt(location_id)]);

    const quantities = await odoo.execute(db, uid, password, 'stock.quant', 'search_read',
      [domain],
      {
        fields: ['id', 'product_id', 'location_id', 'quantity', 'lot_id', 'package_id', 'owner_id', 'reserved_quantity'],
        limit: 1000,
        order: 'product_id asc, location_id asc'
      }
    );

    res.json({ success: true, data: quantities });
  } catch (error) {
    console.error('Fetch quantities error:', error);
    res.status(500).json({ success: false, error: error.message });
  }
}

