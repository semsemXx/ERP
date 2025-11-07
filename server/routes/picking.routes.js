import express from 'express';
import { getAll, create, validate } from '../controllers/picking.controller.js';
import { authenticate } from '../middleware/auth.middleware.js';

const router = express.Router();

router.get('/', authenticate, getAll);
router.post('/', authenticate, create);
router.post('/:id/validate', authenticate, validate);

export default router;

