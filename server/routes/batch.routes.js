import express from 'express';
import { create, update, remove } from '../controllers/batch.controller.js';
import { authenticate } from '../middleware/auth.middleware.js';

const router = express.Router();

router.post('/create', authenticate, create);
router.post('/update', authenticate, update);
router.post('/delete', authenticate, remove);

export default router;

