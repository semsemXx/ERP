import { odoo } from '../services/odoo.service.js';
import { safeInt, safeFloat } from '../utils/helpers.js';

export async function getAll(req, res) {
  try {
    const { db, uid, password } = req.session;
    const { state, picking_type_id, limit = 100 } = req.query;

    let domain = [];
    if (state) domain.push(['state', '=', state]);
    if (picking_type_id) domain.push(['picking_type_id', '=', safeInt(picking_type_id)]);

    const pickings = await odoo.execute(db, uid, password, 'stock.picking', 'search_read',
      [domain],
      {
        fields: [
          'id', 
          'name', 
          'state', 
          'picking_type_id', 
          'location_id', 
          'location_dest_id', 
          'scheduled_date', 
          'date_done', 
          'origin',
          'partner_id'  // ADD THIS LINE
        ],
        limit: parseInt(limit),
        order: 'scheduled_date desc'
      }
    );

    res.json({ success: true, data: pickings });
  } catch (error) {
    console.error('Fetch pickings error:', error);
    res.status(500).json({ success: false, error: error.message });
  }
}

export async function create(req, res) {
  try {
    const { db, uid, password } = req.session;
    const { picking_type_id, location_id, location_dest_id, move_lines } = req.body;

    if (!picking_type_id || !location_id || !location_dest_id || !move_lines || move_lines.length === 0) {
      return res.status(400).json({
        success: false,
        error: 'Picking type, locations, and move lines are required'
      });
    }

    const pickingValues = {
      picking_type_id: safeInt(picking_type_id),
      location_id: safeInt(location_id),
      location_dest_id: safeInt(location_dest_id),
      move_type: 'direct',
    };

    const pickingId = await odoo.execute(db, uid, password, 'stock.picking', 'create', [pickingValues]);

    // Create move lines
    for (const line of move_lines) {
      const moveValues = {
        name: line.name || 'Move',
        picking_id: pickingId,
        product_id: safeInt(line.product_id),
        product_uom_qty: safeFloat(line.quantity),
        product_uom: safeInt(line.uom_id) || 1,
        location_id: safeInt(location_id),
        location_dest_id: safeInt(location_dest_id),
        picking_type_id: safeInt(picking_type_id),
      };

      await odoo.execute(db, uid, password, 'stock.move', 'create', [moveValues]);
    }

    res.json({ success: true, data: { id: pickingId } });
  } catch (error) {
    console.error('Create picking error:', error);
    res.status(500).json({ success: false, error: error.message });
  }
}

export async function validate(req, res) {
  try {
    const { db, uid, password } = req.session;
    const pickingId = safeInt(req.params.id);

    // Confirm picking
    await odoo.execute(db, uid, password, 'stock.picking', 'action_confirm', [[pickingId]]);

    // Assign picking
    try {
      await odoo.execute(db, uid, password, 'stock.picking', 'action_assign', [[pickingId]]);
    } catch (err) {
      console.warn('action_assign warning:', err.message);
    }

    // Validate picking
    const validationResult = await odoo.execute(db, uid, password, 'stock.picking', 'button_validate', [[pickingId]]);

    // Handle wizards if needed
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

    res.json({ success: true, id: pickingId, action: 'validated' });
  } catch (error) {
    console.error('Validate picking error:', error);
    res.status(500).json({ success: false, error: error.message });
  }
}

