import { odoo } from '../services/odoo.service.js';
import { sessions, ODOO_CONFIG } from '../config/odoo.config.js';
import { generateSessionToken } from '../utils/helpers.js';

export async function login(req, res) {
  try {
    const { username, password, database } = req.body;
    
    if (!username || !password) {
      return res.status(400).json({ 
        success: false, 
        error: 'Username and password required' 
      });
    }

    const db = database || ODOO_CONFIG.db;
    const uid = await odoo.authenticate(db, username, password);

    // Create session
    const token = generateSessionToken();
    sessions.set(token, {
      db,
      uid,
      username,
      password, // NOTE: Encrypt in production!
      createdAt: Date.now()
    });

    // Get user info
    const userInfo = await odoo.execute(db, uid, password, 'res.users', 'read', 
      [[uid]], 
      { fields: ['id', 'name', 'login', 'groups_id', 'company_id'] }
    );

    res.json({
      success: true,
      token,
      user: userInfo[0]
    });
  } catch (error) {
    console.error('Login error:', error);
    res.status(401).json({ success: false, error: error.message });
  }
}

export function logout(req, res) {
  const token = req.headers.authorization.substring(7);
  sessions.delete(token);
  res.json({ success: true });
}

export async function getMe(req, res) {
  try {
    const { db, uid, password } = req.session;
    const userInfo = await odoo.execute(db, uid, password, 'res.users', 'read', 
      [[uid]], 
      { fields: ['id', 'name', 'login', 'groups_id', 'company_id'] }
    );
    res.json({ success: true, user: userInfo[0] });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
}

