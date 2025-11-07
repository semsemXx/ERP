import express from 'express';
import { getStats, getInventoryStats , getSalesStats, getPurchaseStats} from '../controllers/dashboard.controller.js';
import { authenticate } from '../middleware/auth.middleware.js';

const router = express.Router();

router.get('/stats', authenticate, getStats);
router.get('/inventory-stats', authenticate, getInventoryStats);
router.get('/sales-stats', authenticate, getSalesStats);
router.get('/purchase-stats', authenticate, getPurchaseStats);

export default router;

