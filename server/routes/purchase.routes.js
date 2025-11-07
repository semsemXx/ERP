import express from 'express';
import { getAll, getById, create, update, remove, confirm } from '../controllers/purchase.controller.js';
import { authenticate } from '../middleware/auth.middleware.js';

const router = express.Router();

router.get('/', authenticate, getAll);
router.get('/:id', authenticate, getById);
router.post('/', authenticate, create);
router.put('/:id', authenticate, update);
router.delete('/:id', authenticate, remove);
router.post('/:id/confirm', authenticate, confirm);

export default router;

