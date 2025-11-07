import { odoo } from '../services/odoo.service.js';
import { safeInt } from '../utils/helpers.js';

export async function getAll(req, res) {
  try {
    const { db, uid, password } = req.session;

    const users = await odoo.execute(db, uid, password, 'res.users', 'search_read',
      [[]],
      {
        fields: ['id', 'name', 'login', 'email', 'active', 'company_id', 'groups_id'],
        limit: 200,
        order: 'name asc'
      }
    );

    res.json({ success: true, data: users });
  } catch (error) {
    console.error('Fetch users error:', error);
    res.status(500).json({ success: false, error: error.message });
  }
}

export async function getById(req, res) {
  try {
    const { db, uid, password } = req.session;
    const userId = safeInt(req.params.id);

    const users = await odoo.execute(db, uid, password, 'res.users', 'read',
      [[userId]],
      {
        fields: ['id', 'name', 'login', 'email', 'active', 'company_id', 'groups_id', 'partner_id']
      }
    );

    res.json({ success: true, data: users[0] });
  } catch (error) {
    console.error('Get user error:', error);
    res.status(500).json({ success: false, error: error.message });
  }
}

export async function create(req, res) {
  try {
    const { db, uid, password } = req.session;
    const { name, login, email, password: userPassword, company_id, groups_id } = req.body;

    if (!name || !login || !userPassword) {
      return res.status(400).json({
        success: false,
        error: 'Name, login, and password are required'
      });
    }

    const values = {
      name,
      login,
      password: userPassword,
      email: email || false,
      company_id: safeInt(company_id) || false,
      groups_id: groups_id ? [[6, 0, groups_id.map(g => safeInt(g))]] : false,
    };

    const newId = await odoo.execute(db, uid, password, 'res.users', 'create', [values]);

    const records = await odoo.execute(db, uid, password, 'res.users', 'read',
      [[newId]],
      { fields: ['id', 'name', 'login', 'email', 'active', 'company_id'] }
    );

    res.json({ success: true, data: records[0] });
  } catch (error) {
    console.error('Create user error:', error);
    res.status(500).json({ success: false, error: error.message });
  }
}

export async function update(req, res) {
  try {
    const { db, uid, password } = req.session;
    const userId = safeInt(req.params.id);
    const data = req.body;

    const values = {};
    if (data.name) values.name = data.name;
    if (data.email !== undefined) values.email = data.email || false;
    if (data.active !== undefined) values.active = data.active;
    if (data.company_id) values.company_id = safeInt(data.company_id);
    if (data.groups_id) values.groups_id = [[6, 0, data.groups_id.map(g => safeInt(g))]];

    await odoo.execute(db, uid, password, 'res.users', 'write', [[userId], values]);

    const records = await odoo.execute(db, uid, password, 'res.users', 'read',
      [[userId]],
      { fields: ['id', 'name', 'login', 'email', 'active', 'company_id'] }
    );

    res.json({ success: true, data: records[0] });
  } catch (error) {
    console.error('Update user error:', error);
    res.status(500).json({ success: false, error: error.message });
  }
}

export async function remove(req, res) {
  try {
    const { db, uid, password } = req.session;
    const userId = safeInt(req.params.id);

    // Cannot delete yourself
    if (userId === uid) {
      return res.status(400).json({
        success: false,
        error: 'Cannot delete your own user account'
      });
    }

    await odoo.execute(db, uid, password, 'res.users', 'unlink', [[userId]]);

    res.json({ success: true, id: userId });
  } catch (error) {
    console.error('Delete user error:', error);
    res.status(500).json({ success: false, error: error.message });
  }
}

export async function changePassword(req, res) {
  try {
    const { db, uid, password } = req.session;
    const userId = safeInt(req.params.id);
    const { password: newPassword } = req.body;

    if (!newPassword) {
      return res.status(400).json({
        success: false,
        error: 'New password is required'
      });
    }

    await odoo.execute(db, uid, password, 'res.users', 'write', [[userId], { password: newPassword }]);

    res.json({ success: true, id: userId, action: 'password_changed' });
  } catch (error) {
    console.error('Change password error:', error);
    res.status(500).json({ success: false, error: error.message });
  }
}

