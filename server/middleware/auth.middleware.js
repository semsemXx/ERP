import { sessions } from '../config/odoo.config.js';

export function authenticate(req, res, next) {
  const authHeader = req.headers.authorization;
  
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ 
      success: false, 
      error: 'Missing or invalid authorization header' 
    });
  } 

  const token = authHeader.substring(7);
  const session = sessions.get(token);

  if (!session) {
    return res.status(401).json({ 
      success: false, 
      error: 'Invalid or expired session' 
    });
  }

  // Attach session to request
  req.session = session;
  next();
}

