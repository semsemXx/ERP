import dotenv from 'dotenv';

dotenv.config();

export const ODOO_CONFIG = {
  url: process.env.ODOO_URL || "http://localhost:8069",
  db: process.env.ODOO_DB || "your_database",
  username: process.env.ODOO_USERNAME || "admin",
  password: process.env.ODOO_PASSWORD || "admin"
};

export const PORT = process.env.PORT || 5000;

// In-memory session store (use Redis in production)
export const sessions = new Map();

