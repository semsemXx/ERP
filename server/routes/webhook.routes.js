import express from 'express';
import { n8nWhatsapp } from '../controllers/webhook.controller.js';

const router = express.Router();

router.post('/n8n/whatsapp', n8nWhatsapp);

export default router;

