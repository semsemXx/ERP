import express from 'express';
import { transfer, getQuantities } from '../controllers/stock.controller.js';
import { authenticate } from '../middleware/auth.middleware.js';
import pickingRoutes from './picking.routes.js';

const router = express.Router();

router.post('/transfer', authenticate, transfer);
router.get('/quantities', authenticate, getQuantities);
router.use('/pickings', pickingRoutes);

export default router;

