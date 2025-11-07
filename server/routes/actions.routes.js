import express from 'express';
import { execute } from '../controllers/actions.controller.js';
import { authenticate } from '../middleware/auth.middleware.js';

const router = express.Router();

router.post('/:action', authenticate, execute);

export default router;

