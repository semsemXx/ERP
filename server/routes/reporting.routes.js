import express from 'express';
import { inventoryValuation, sales, purchases, stockMovements, productMovements } from '../controllers/reporting.controller.js';
import { authenticate } from '../middleware/auth.middleware.js';

const router = express.Router();

router.get('/inventory-valuation', authenticate, inventoryValuation);
router.get('/sales', authenticate, sales);
router.get('/purchases', authenticate, purchases);
router.get('/stock-movements', authenticate, stockMovements);
router.get('/product-movements/:id', authenticate, productMovements);

export default router;

