const { QueryTypes } = require('sequelize');
const bcrypt = require('bcryptjs');
const logger = require('../config/logger');

/**
 * Get all users (Admin only)
 * @route GET /api/users
 */
const getUsers = async (req, res) => {
  try {
    console.log('=== GET ALL USERS ===');
    console.log('Requested by:', req.user.username, '(', req.user.role, ')');
    console.log('req.authDb exists?', !!req.authDb);
    console.log('req.factoryDb exists?', !!req.factoryDb);

    if (!req.authDb) {
      console.error('❌ req.authDb is undefined!');
      return res.status(500).json({
        message: 'Database connection not available',
        error: 'authDb not initialized'
      });
    }

    const { page = 1, limit = 10, search = '', role = '', is_active } = req.query;
    const offset = (page - 1) * limit;

    // Build where conditions
    const conditions = [];
    const params = [];
    
    if (search) {
      conditions.push('(username LIKE ? OR full_name LIKE ? OR email LIKE ?)');
      const searchPattern = `%${search}%`;
      params.push(searchPattern, searchPattern, searchPattern);
    }

    if (role) {
      conditions.push('role = ?');
      params.push(role);
    }

    if (is_active !== undefined && is_active !== '') {
      conditions.push('is_active = ?');
      params.push(is_active === 'true' || is_active === true ? 1 : 0);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

    console.log('WHERE Clause:', whereClause);
    console.log('Params:', params);

    // Get total count
    const countQuery = `SELECT COUNT(*) as total FROM users ${whereClause}`;
    console.log('Count Query:', countQuery);
    
    const countResult = await req.authDb.query(
      countQuery,
      { replacements: params, type: QueryTypes.SELECT }
    );
    console.log('Count Result:', countResult);
    const count = countResult[0].total;

    // Get users (excluding password)
    const usersQuery = `SELECT id, username, full_name, email, role, role_id, factory_id, 
              primary_facility_id, is_active, created_at, updated_at
       FROM users 
       ${whereClause}
       ORDER BY created_at DESC 
       LIMIT ? OFFSET ?`;
    console.log('Users Query:', usersQuery);
    console.log('Query Params:', [...params, parseInt(limit), parseInt(offset)]);
    
    const users = await req.authDb.query(
      usersQuery,
      { replacements: [...params, parseInt(limit), parseInt(offset)], type: QueryTypes.SELECT }
    );
    console.log('Users Fetched:', users.length);

    // Enrich with RBAC role and facility data
    console.log('Starting RBAC enrichment...');
    const enrichedUsers = await Promise.all(
      users.map(async (userData) => {
        // Get RBAC role info (primary role from role_id)
        if (userData.role_id) {
          const roleResult = await req.authDb.query(
            'SELECT id, code, name, description FROM roles WHERE id = ?',
            { replacements: [userData.role_id], type: QueryTypes.SELECT }
          );
          userData.rbac_role = roleResult[0] || null;
        }
        
        // Get ALL assigned roles from user_roles table
        const allRolesResult = await req.authDb.query(
          `SELECT r.id, r.code, r.name, r.description, ur.is_active as assigned_active
           FROM user_roles ur
           JOIN roles r ON ur.role_id = r.id
           WHERE ur.user_id = ? AND ur.is_active = 1
           ORDER BY r.name`,
          { replacements: [userData.id], type: QueryTypes.SELECT }
        );
        userData.assigned_roles = allRolesResult;
        
        // Get primary facility info if exists
        if (userData.primary_facility_id) {
          const facilityResult = await req.authDb.query(
            'SELECT id, code, name, type FROM facilities WHERE id = ?',
            { replacements: [userData.primary_facility_id], type: QueryTypes.SELECT }
          );
          userData.primary_facility = facilityResult[0] || null;
        }
        
        // Get factory info if exists
        if (userData.factory_id) {
          const factoryResult = await req.authDb.query(
            'SELECT id, code, name FROM factories WHERE id = ?',
            { replacements: [userData.factory_id], type: QueryTypes.SELECT }
          );
          userData.factory = factoryResult[0] || null;
        }
        
        return userData;
      })
    );

    console.log('✓ Found', count, 'users');

    res.json({
      message: 'Daftar user berhasil diambil',
      data: {
        users: enrichedUsers,
        total: count,
        page: parseInt(page),
        limit: parseInt(limit),
        totalPages: Math.ceil(count / limit)
      }
    });
  } catch (error) {
    logger.error('Error getting users:', error);
    console.error('❌ Error:', error);
    res.status(500).json({
      message: 'Gagal mengambil data user',
      error: error.message
    });
  }
};

/**
 * Get user by ID (Admin only)
 * @route GET /api/users/:id
 */
const getUserById = async (req, res) => {
  try {
    console.log('=== GET USER BY ID ===');
    console.log('User ID:', req.params.id);
    console.log('Requested by:', req.user.username);

    const users = await req.authDb.query(
      `SELECT id, username, full_name, email, role, role_id, factory_id, 
              primary_facility_id, is_active, created_at, updated_at
       FROM users 
       WHERE id = ?`,
      { replacements: [req.params.id], type: QueryTypes.SELECT }
    );

    if (!users || users.length === 0) {
      console.log('❌ User not found');
      return res.status(404).json({
        message: 'User tidak ditemukan'
      });
    }

    const user = users[0];
    console.log('✓ User found:', user.username);

    res.json({
      message: 'User berhasil diambil',
      data: user
    });
  } catch (error) {
    logger.error('Error getting user by ID:', error);
    console.error('❌ Error:', error);
    res.status(500).json({
      message: 'Gagal mengambil data user',
      error: error.message
    });
  }
};

/**
 * Create new user (Admin only)
 * @route POST /api/users
 */
const createUser = async (req, res) => {
  try {
    console.log('=== CREATE USER ===');
    // Sanitize sensitive data before logging
    const sanitizedData = { ...req.body };
    delete sanitizedData.password;
    console.log('Data:', sanitizedData);
    console.log('Created by:', req.user.username);
    
    const { username, password, full_name, role, role_id, role_ids, primary_facility_id, email, is_active } = req.body;
    
    // Support both single role_id and multiple role_ids
    const roleIdsArray = role_ids && Array.isArray(role_ids) && role_ids.length > 0 
      ? role_ids 
      : (role_id ? [role_id] : []);
    
    console.log('Role IDs to assign:', roleIdsArray);
    
    // Check if username already exists
    const existingUsers = await req.authDb.query(
      'SELECT id FROM users WHERE username = ?',
      { replacements: [username], type: QueryTypes.SELECT }
    );
    
    if (existingUsers.length > 0) {
      console.log('❌ Username already exists');
      return res.status(400).json({
        message: 'Username sudah digunakan'
      });
    }

    // Determine legacy role from first role_id if provided
    let legacyRole = role || 'staff';
    const primaryRoleId = roleIdsArray.length > 0 ? roleIdsArray[0] : role_id;
    
    if (primaryRoleId && !role) {
      // Get role info to determine legacy role
      const roleInfo = await req.authDb.query(
        'SELECT code FROM roles WHERE id = ?',
        { replacements: [primaryRoleId], type: QueryTypes.SELECT }
      );
      
      if (roleInfo && roleInfo[0]) {
        const roleCode = roleInfo[0].code;
        // Map RBAC roles to legacy roles
        if (roleCode === 'SUPER_ADMIN' || roleCode.includes('MANAGER') || roleCode.includes('PURCHASING') || roleCode.includes('SALES') || roleCode.includes('WAREHOUSE_MANAGER') || roleCode.includes('FINANCE')) {
          legacyRole = 'admin';
        } else if (roleCode === 'VIEWER') {
          legacyRole = 'viewer';
        } else {
          legacyRole = 'staff';
        }
      }
    }

    // Hash password
    const hashedPassword = await bcrypt.hash(password, 10);

    // Create user with RBAC fields
    const result = await req.authDb.query(
      `INSERT INTO users (username, password, full_name, role, role_id, primary_facility_id, email, is_active, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, NOW(), NOW())`,
      { 
        replacements: [
          username, 
          hashedPassword, 
          full_name, 
          legacyRole, 
          primaryRoleId || null, 
          primary_facility_id || null, 
          email, 
          is_active !== undefined ? (is_active ? 1 : 0) : 1
        ], 
        type: QueryTypes.INSERT 
      }
    );

    const userId = result[0]; // INSERT returns [insertId, affectedRows]

    // Assign multiple roles if provided
    if (roleIdsArray.length > 0) {
      for (const roleId of roleIdsArray) {
        await req.authDb.query(
          `INSERT INTO user_roles (user_id, role_id, assigned_at, assigned_by, expires_at, is_active) 
           VALUES (?, ?, NOW(), ?, NULL, 1)`,
          { replacements: [userId, roleId, req.user.id], type: QueryTypes.INSERT }
        );
      }
      console.log(`✓ Assigned ${roleIdsArray.length} role(s) to user`);
    }

    console.log('✓ User created:', username);

    // Get assigned roles for response
    const assignedRoles = await req.authDb.query(
      `SELECT r.id, r.code, r.name FROM user_roles ur
       JOIN roles r ON ur.role_id = r.id
       WHERE ur.user_id = ? AND ur.is_active = 1`,
      { replacements: [userId], type: QueryTypes.SELECT }
    );

    // Get created user data (excluding password)
    const users = await req.authDb.query(
      `SELECT id, username, full_name, email, role, role_id, primary_facility_id, is_active, created_at, updated_at
       FROM users WHERE id = ?`,
      { replacements: [userId], type: QueryTypes.SELECT }
    );

    const userData = users[0];
    userData.assigned_roles = assignedRoles;

    res.status(201).json({
      message: 'User berhasil dibuat',
      data: userData
    });
  } catch (error) {
    logger.error('Error creating user:', error);
    console.error('❌ Error:', error);
    res.status(500).json({
      message: 'Gagal membuat user',
      error: error.message
    });
  }
};

/**
 * Update user (Admin only)
 * @route PUT /api/users/:id
 */
const updateUser = async (req, res) => {
  try {
    console.log('=== UPDATE USER ===');
    console.log('User ID:', req.params.id);
    console.log('Data:', req.body);
    console.log('Updated by:', req.user.username);

    const { username, password, full_name, role, role_id, role_ids, primary_facility_id, email, is_active } = req.body;

    // Find user
    const users = await req.authDb.query(
      'SELECT id, username, role FROM users WHERE id = ?',
      { replacements: [req.params.id], type: QueryTypes.SELECT }
    );
    
    if (!users || users.length === 0) {
      console.log('❌ User not found');
      return res.status(404).json({
        message: 'User tidak ditemukan'
      });
    }

    const user = users[0];

    // Prevent self role modification
    if (user.id === req.user.id && role && role !== user.role) {
      console.log('❌ Cannot change own role');
      return res.status(403).json({
        message: 'Tidak dapat mengubah role sendiri'
      });
    }

    // Check if username is being changed and already exists
    if (username && username !== user.username) {
      const existingUsers = await req.authDb.query(
        'SELECT id FROM users WHERE username = ?',
        { replacements: [username], type: QueryTypes.SELECT }
      );
      
      if (existingUsers.length > 0) {
        console.log('❌ Username already exists');
        return res.status(400).json({
          message: 'Username sudah digunakan'
        });
      }
    }

    // Build UPDATE query
    const updateFields = [];
    const updateParams = [];

    if (username) {
      updateFields.push('username = ?');
      updateParams.push(username);
    }
    if (full_name) {
      updateFields.push('full_name = ?');
      updateParams.push(full_name);
    }
    if (role) {
      updateFields.push('role = ?');
      updateParams.push(role);
    }
    if (email !== undefined) {
      updateFields.push('email = ?');
      updateParams.push(email);
    }
    if (is_active !== undefined) {
      updateFields.push('is_active = ?');
      updateParams.push(is_active ? 1 : 0);
    }
    if (primary_facility_id !== undefined) {
      updateFields.push('primary_facility_id = ?');
      updateParams.push(primary_facility_id);
    }

    // Update role_id if provided
    const roleIdsArray = role_ids && Array.isArray(role_ids) && role_ids.length > 0 
      ? role_ids 
      : (role_id ? [role_id] : null);
    
    if (roleIdsArray && roleIdsArray.length > 0) {
      updateFields.push('role_id = ?');
      updateParams.push(roleIdsArray[0]); // Set primary role
    }

    // Hash password if provided
    if (password) {
      const hashedPassword = await bcrypt.hash(password, 10);
      updateFields.push('password = ?');
      updateParams.push(hashedPassword);
    }

    // Add updated_at
    updateFields.push('updated_at = NOW()');

    // Execute UPDATE
    if (updateFields.length > 0) {
      await req.authDb.query(
        `UPDATE users SET ${updateFields.join(', ')} WHERE id = ?`,
        { replacements: [...updateParams, req.params.id], type: QueryTypes.UPDATE }
      );
    }

    // Update role assignments if role_ids provided
    if (roleIdsArray && roleIdsArray.length > 0) {
      // Deactivate all existing role assignments
      await req.authDb.query(
        'UPDATE user_roles SET is_active = 0 WHERE user_id = ?',
        { replacements: [req.params.id], type: QueryTypes.UPDATE }
      );
      
      // Insert new role assignments
      for (const roleId of roleIdsArray) {
        await req.authDb.query(
          `INSERT INTO user_roles (user_id, role_id, assigned_at, assigned_by, expires_at, is_active) 
           VALUES (?, ?, NOW(), ?, NULL, 1)`,
          { replacements: [req.params.id, roleId, req.user.id], type: QueryTypes.INSERT }
        );
      }
      console.log(`✓ Updated ${roleIdsArray.length} role(s) for user`);
    }

    console.log('✓ User updated');

    // Get assigned roles for response
    const assignedRoles = await req.authDb.query(
      `SELECT r.id, r.code, r.name FROM user_roles ur
       JOIN roles r ON ur.role_id = r.id
       WHERE ur.user_id = ? AND ur.is_active = 1`,
      { replacements: [req.params.id], type: QueryTypes.SELECT }
    );

    // Get updated user data (excluding password)
    const updatedUsers = await req.authDb.query(
      `SELECT id, username, full_name, email, role, role_id, primary_facility_id, is_active, created_at, updated_at
       FROM users WHERE id = ?`,
      { replacements: [req.params.id], type: QueryTypes.SELECT }
    );

    const userData = updatedUsers[0];
    userData.assigned_roles = assignedRoles;

    res.json({
      message: 'User berhasil diupdate',
      data: userData
    });
  } catch (error) {
    logger.error('Error updating user:', error);
    console.error('❌ Error:', error);
    res.status(500).json({
      message: 'Gagal mengupdate user',
      error: error.message
    });
  }
};

/**
 * Delete user (Admin only)
 * @route DELETE /api/users/:id
 */
const deleteUser = async (req, res) => {
  try {
    console.log('=== DELETE USER ===');
    console.log('User ID:', req.params.id);
    console.log('Deleted by:', req.user.username);

    const users = await req.authDb.query(
      'SELECT id, username FROM users WHERE id = ?',
      { replacements: [req.params.id], type: QueryTypes.SELECT }
    );
    
    if (!users || users.length === 0) {
      console.log('❌ User not found');
      return res.status(404).json({
        message: 'User tidak ditemukan'
      });
    }

    const user = users[0];

    // Prevent self-deletion
    if (user.id === req.user.id) {
      console.log('❌ Cannot delete self');
      return res.status(400).json({
        message: 'Tidak dapat menghapus user sendiri'
      });
    }

    await req.authDb.query(
      'DELETE FROM users WHERE id = ?',
      { replacements: [req.params.id], type: QueryTypes.DELETE }
    );

    console.log('✓ User deleted:', user.username);

    res.json({
      message: 'User berhasil dihapus'
    });
  } catch (error) {
    logger.error('Error deleting user:', error);
    console.error('❌ Error:', error);
    res.status(500).json({
      message: 'Gagal menghapus user',
      error: error.message
    });
  }
};

/**
 * Get user statistics (Admin only)
 * @route GET /api/users/stats
 */
const getUserStats = async (req, res) => {
  try {
    console.log('=== GET USER STATS ===');
    console.log('Requested by:', req.user.username);

    const { Op } = require('sequelize');

    const totalUsers = await User.count();
    const activeUsers = await User.count({ where: { is_active: true } });
    const inactiveUsers = await User.count({ where: { is_active: false } });
    
    const usersByRole = await User.findAll({
      attributes: [
        'role',
        [User.sequelize.fn('COUNT', User.sequelize.col('id')), 'count']
      ],
      group: ['role']
    });

    console.log('✓ Stats retrieved');

    // Convert to object with role as key
    const byRoleObject = {};
    usersByRole.forEach(r => {
      byRoleObject[r.role] = parseInt(r.dataValues.count);
    });

    res.json({
      message: 'Statistik user berhasil diambil',
      data: {
        totalUsers: totalUsers,
        active: activeUsers,
        inactive: inactiveUsers,
        byRole: byRoleObject
      }
    });
  } catch (error) {
    logger.error('Error getting user stats:', error);
    console.error('❌ Error:', error);
    res.status(500).json({
      message: 'Gagal mengambil statistik user',
      error: error.message
    });
  }
};

module.exports = {
  getUsers,
  getUserById,
  createUser,
  updateUser,
  deleteUser,
  getUserStats
};
