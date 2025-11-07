import express from 'express';
import { search } from '../controllers/search.controller.js';
import { authenticate } from '../middleware/auth.middleware.js';

const router = express.Router();

router.get('/', authenticate, search);

export default router;

