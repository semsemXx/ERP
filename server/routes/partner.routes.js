import express from 'express';
import { getAll, getById, create, update, remove, getCustomers, getVendors } from '../controllers/partner.controller.js';
import { authenticate } from '../middleware/auth.middleware.js';

const router = express.Router();

router.get('/', authenticate, getAll);
router.get('/customers', authenticate, getCustomers);
router.get('/vendors', authenticate, getVendors);
router.get('/:id', authenticate, getById);
router.post('/', authenticate, create);
router.put('/:id', authenticate, update);
router.delete('/:id', authenticate, remove);

export default router;

