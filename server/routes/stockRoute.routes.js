import express from 'express';
import { getAll, getById } from '../controllers/stockRoute.controller.js';
import { authenticate } from '../middleware/auth.middleware.js';

const router = express.Router();

router.get('/', authenticate, getAll);
router.get('/:id', authenticate, getById);

export default router;

