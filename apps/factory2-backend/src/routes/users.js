const express = require('express');
const router = express.Router();
const { authenticate } = require('../middleware/auth');

// Get all users
router.get('/', authenticate, async (req, res) => {
  try {
    const { authDb } = req.db;
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 10;
    const offset = (page - 1) * limit;
    
    const [users] = await authDb.query(`
      SELECT 
        u.id,
        u.username,
        u.full_name,
        u.email,
        u.role,
        u.factory_id,
        u.is_active,
        u.created_at,
        u.updated_at,
        f.name as factory_name,
        GROUP_CONCAT(ur.role_id) as role_ids,
        GROUP_CONCAT(r.name) as role_names,
        GROUP_CONCAT(r.display_name) as role_display_names
      FROM users u
      LEFT JOIN factories f ON u.factory_id = f.id
      LEFT JOIN user_roles ur ON u.id = ur.user_id AND (ur.is_active = 1 OR ur.is_active IS NULL)
      LEFT JOIN roles r ON ur.role_id = r.id
      GROUP BY u.id
      ORDER BY u.created_at DESC
      LIMIT ${limit} OFFSET ${offset}
    `);
    
    // Parse role_ids into array for each user
    const usersWithRoles = users.map(user => ({
      ...user,
      role_ids: user.role_ids ? user.role_ids.split(',').map(id => parseInt(id)) : [],
      role_names: user.role_names ? user.role_names.split(',') : [],
      role_display_names: user.role_display_names ? user.role_display_names.split(',') : []
    }));
    
    const [countResult] = await authDb.query(`
      SELECT COUNT(*) as total FROM users
    `);
    const total = countResult[0].total;

    res.json({
      success: true,
      data: {
        users: usersWithRoles,
        total: total,
        page: page,
        limit: limit,
        totalPages: Math.ceil(total / limit)
      }
    });
  } catch (error) {
    console.error('Error fetching users:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch users',
      error: error.message
    });
  }
});

// Get user statistics - MOVED BEFORE /:id to avoid routing conflict
router.get('/stats', authenticate, async (req, res) => {
  try {
    const { authDb } = req.db;
    
    const [stats] = await authDb.query(`
      SELECT 
        COUNT(*) as total_users,
        SUM(CASE WHEN role = 'admin' THEN 1 ELSE 0 END) as admin_count,
        SUM(CASE WHEN role = 'manager' THEN 1 ELSE 0 END) as manager_count,
        SUM(CASE WHEN role = 'operator' THEN 1 ELSE 0 END) as operator_count,
        SUM(CASE WHEN role = 'viewer' THEN 1 ELSE 0 END) as viewer_count,
        SUM(CASE WHEN is_active = 1 THEN 1 ELSE 0 END) as active_users,
        SUM(CASE WHEN is_active = 0 THEN 1 ELSE 0 END) as inactive_users
      FROM users
    `);

    res.json({
      success: true,
      data: stats[0] || {
        total_users: 0,
        admin_count: 0,
        manager_count: 0,
        operator_count: 0,
        viewer_count: 0,
        active_users: 0,
        inactive_users: 0
      }
    });
  } catch (error) {
    console.error('Error fetching user stats:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch user statistics',
      error: error.message
    });
  }
});

// Get user by ID
router.get('/:id', authenticate, async (req, res) => {
  try {
    const { authDb } = req.db;
    const { id } = req.params;

    const [users] = await authDb.query(`
      SELECT 
        u.id,
        u.username,
        u.email,
        u.role,
        u.factory_id,
        u.is_active,
        u.created_at,
        u.updated_at,
        f.name as factory_name
      FROM users u
      LEFT JOIN factories f ON u.factory_id = f.id
      WHERE u.id = :userId
    `, {
      replacements: { userId: id },
      type: authDb.QueryTypes.SELECT
    });

    if (users.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'User not found'
      });
    }

    res.json({
      success: true,
      data: users[0]
    });
  } catch (error) {
    console.error('Error fetching user:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch user',
      error: error.message
    });
  }
});

// Create new user
router.post('/', authenticate, async (req, res) => {
  try {
    const { authDb } = req.db;
    const { username, email, password, role, factory_id } = req.body;

    // Validate required fields
    if (!username || !email || !password) {
      return res.status(400).json({
        success: false,
        message: 'Username, email, and password are required'
      });
    }

    // Check if user already exists
    const existing = await authDb.query(
      'SELECT id FROM users WHERE username = :username OR email = :email',
      {
        replacements: { username, email },
        type: authDb.QueryTypes.SELECT
      }
    );

    if (existing.length > 0) {
      return res.status(409).json({
        success: false,
        message: 'Username or email already exists'
      });
    }

    // Hash password
    const bcrypt = require('bcrypt');
    const hashedPassword = await bcrypt.hash(password, 10);

    // Insert user
    const [result] = await authDb.query(`
      INSERT INTO users (username, email, password, role, factory_id, is_active)
      VALUES (:username, :email, :password, :role, :factory_id, 1)
    `, {
      replacements: {
        username,
        email,
        password: hashedPassword,
        role: role || 'user',
        factory_id: factory_id || null
      },
      type: authDb.QueryTypes.INSERT
    });

    res.status(201).json({
      success: true,
      message: 'User created successfully',
      data: {
        user_id: result.insertId,
        username,
        email,
        role: role || 'user',
        factory_id
      }
    });
  } catch (error) {
    console.error('Error creating user:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to create user',
      error: error.message
    });
  }
});

// Update user
router.put('/:id', authenticate, async (req, res) => {
  try {
    const { authDb } = req.db;
    const { id } = req.params;
    const { username, email, full_name, role, factory_id, is_active, role_ids } = req.body;
    
    // Prevent user from editing their own role
    const currentUserId = req.user.id;
    if (parseInt(id) === currentUserId && role_ids && role_ids.length > 0) {
      return res.status(403).json({
        success: false,
        message: 'Tidak dapat mengubah role akun sendiri'
      });
    }

    // Update user basic info
    await authDb.query(`
      UPDATE users 
      SET 
        username = COALESCE(:username, username),
        full_name = COALESCE(:full_name, full_name),
        email = COALESCE(:email, email),
        role = COALESCE(:role, role),
        factory_id = :factory_id,
        is_active = COALESCE(:is_active, is_active),
        updated_at = NOW()
      WHERE id = :userId
    `, {
      replacements: { 
        username: username || null, 
        full_name: full_name || null,
        email: email || null, 
        role: role || null, 
        factory_id: factory_id !== undefined ? factory_id : null, 
        is_active: is_active !== undefined ? is_active : null, 
        userId: id 
      },
      type: authDb.QueryTypes.UPDATE
    });

    // Update user roles if role_ids provided
    if (role_ids && Array.isArray(role_ids)) {
      // Delete existing roles
      await authDb.query(`DELETE FROM user_roles WHERE user_id = :userId`, {
        replacements: { userId: id },
        type: authDb.QueryTypes.DELETE
      });
      
      // Insert new roles
      for (const roleId of role_ids) {
        await authDb.query(`
          INSERT INTO user_roles (user_id, role_id, is_active) 
          VALUES (:userId, :roleId, 1)
        `, {
          replacements: { userId: id, roleId: roleId },
          type: authDb.QueryTypes.INSERT
        });
      }
    }

    res.json({
      success: true,
      message: 'User updated successfully'
    });
  } catch (error) {
    console.error('Error updating user:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to update user',
      error: error.message
    });
  }
});

// Delete user
router.delete('/:id', authenticate, async (req, res) => {
  try {
    const { authDb } = req.db;
    const { id } = req.params;

    // Prevent deleting yourself
    if (parseInt(id) === req.user.id) {
      return res.status(403).json({
        success: false,
        message: 'Cannot delete your own account'
      });
    }

    const result = await authDb.query(
      'DELETE FROM users WHERE id = :userId',
      {
        replacements: { userId: id },
        type: authDb.QueryTypes.DELETE
      }
    );

    // For DELETE queries, result is a number (affected rows)
    if (result === 0) {
      return res.status(404).json({
        success: false,
        message: 'User not found'
      });
    }

    res.json({
      success: true,
      message: 'User deleted successfully'
    });
  } catch (error) {
    console.error('Error deleting user:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to delete user',
      error: error.message
    });
  }
});

// Activate user
router.patch('/:id/activate', authenticate, async (req, res) => {
  try {
    const { authDb } = req.db;
    const { id } = req.params;

    const [result] = await authDb.query(
      'UPDATE users SET is_active = 1, updated_at = NOW() WHERE id = :userId',
      {
        replacements: { userId: id },
        type: authDb.QueryTypes.UPDATE
      }
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({
        success: false,
        message: 'User not found'
      });
    }

    res.json({
      success: true,
      message: 'User activated successfully'
    });
  } catch (error) {
    console.error('Error activating user:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to activate user',
      error: error.message
    });
  }
});

// Deactivate user
router.patch('/:id/deactivate', authenticate, async (req, res) => {
  try {
    const { authDb } = req.db;
    const { id } = req.params;

    const [result] = await authDb.query(
      'UPDATE users SET is_active = 0, updated_at = NOW() WHERE id = :userId',
      {
        replacements: { userId: id },
        type: authDb.QueryTypes.UPDATE
      }
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({
        success: false,
        message: 'User not found'
      });
    }

    res.json({
      success: true,
      message: 'User deactivated successfully'
    });
  } catch (error) {
    console.error('Error deactivating user:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to deactivate user',
      error: error.message
    });
  }
});

// Reset user password
router.put('/:id/reset-password', authenticate, async (req, res) => {
  try {
    const { authDb } = req.db;
    const { id } = req.params;
    const { password } = req.body;

    if (!password) {
      return res.status(400).json({
        success: false,
        message: 'Password is required'
      });
    }

    // Hash password
    const bcrypt = require('bcrypt');
    const hashedPassword = await bcrypt.hash(password, 10);

    const [result] = await authDb.query(
      'UPDATE users SET password = :password, updated_at = NOW() WHERE id = :userId',
      {
        replacements: { password: hashedPassword, userId: id },
        type: authDb.QueryTypes.UPDATE
      }
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({
        success: false,
        message: 'User not found'
      });
    }

    res.json({
      success: true,
      message: 'Password reset successfully'
    });
  } catch (error) {
    console.error('Error resetting password:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to reset password',
      error: error.message
    });
  }
});

module.exports = router;
