import express from 'express';
import { query } from '../controllers/query.controller.js';

const router = express.Router();

router.get('/query', query);

export default router;

