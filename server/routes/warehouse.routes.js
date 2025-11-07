import express from 'express';
import { getAll, getById, getDefault } from '../controllers/warehouse.controller.js';
import { authenticate } from '../middleware/auth.middleware.js';

const router = express.Router();

router.get('/', authenticate, getAll);
router.get('/default', authenticate, getDefault);
router.get('/:id', authenticate, getById);

export default router;

