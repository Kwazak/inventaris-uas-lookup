const { QueryTypes } = require('sequelize');

/**
 * Get all roles
 */
const getRoles = async (req, res) => {
  try {
    const factoryId = req.factoryId || 1;
    
    const roles = await req.authDb.query(`
      SELECT 
        r.*,
        COUNT(rp.id) as permission_count
      FROM roles r
      LEFT JOIN role_permissions rp ON r.id = rp.role_id
      WHERE r.factory_id IS NULL OR r.factory_id = ?
      GROUP BY r.id
      ORDER BY r.is_system DESC, r.name
    `, { 
      replacements: [factoryId],
      type: QueryTypes.SELECT 
    });

    res.json({
      success: true,
      data: roles
    });
  } catch (error) {
    console.error('Get roles error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch roles'
    });
  }
};

/**
 * Get all permissions
 */
const getPermissions = async (req, res) => {
  try {
    const permissions = await req.authDb.query(`
      SELECT * FROM permissions
      ORDER BY resource, action
    `, { type: QueryTypes.SELECT });

    // Group by resource
    const grouped = permissions.reduce((acc, perm) => {
      if (!acc[perm.resource]) {
        acc[perm.resource] = [];
      }
      acc[perm.resource].push(perm);
      return acc;
    }, {});

    res.json({
      success: true,
      data: grouped
    });
  } catch (error) {
    console.error('Get permissions error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch permissions'
    });
  }
};

/**
 * Get permissions for a specific role
 */
const getRolePermissions = async (req, res) => {
  try {
    const { roleId } = req.params;

    const permissions = await req.authDb.query(`
      SELECT p.*
      FROM permissions p
      INNER JOIN role_permissions rp ON p.id = rp.permission_id
      WHERE rp.role_id = ?
      ORDER BY p.resource, p.action
    `, {
      replacements: [roleId],
      type: QueryTypes.SELECT
    });

    res.json({
      success: true,
      data: permissions
    });
  } catch (error) {
    console.error('Get role permissions error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch role permissions'
    });
  }
};

/**
 * Get user permissions (combined from role and custom permissions)
 */
const getUserPermissions = async (req, res) => {
  try {
    const { userId } = req.params;

    // Get user's role
    const [user] = await req.authDb.query(`
      SELECT u.id, u.username, u.role_id, r.name as role_name, r.display_name as role_display_name
      FROM users u
      INNER JOIN roles r ON u.role_id = r.id
      WHERE u.id = ?
    `, {
      replacements: [userId],
      type: QueryTypes.SELECT
    });

    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found'
      });
    }

    // Get role permissions
    const rolePermissions = await req.authDb.query(`
      SELECT p.*, 'role' as source
      FROM permissions p
      INNER JOIN role_permissions rp ON p.id = rp.permission_id
      WHERE rp.role_id = ?
      ORDER BY p.resource, p.action
    `, {
      replacements: [user.role_id],
      type: QueryTypes.SELECT
    });

    // Get custom user permissions (overrides) for this factory
    const customPermissions = await req.authDb.query(`
      SELECT p.*, up.granted, 'custom' as source
      FROM permissions p
      INNER JOIN user_permissions up ON p.id = up.permission_id
      WHERE up.user_id = ? AND (up.factory_id = ? OR up.factory_id IS NULL)
      ORDER BY p.resource, p.action
    `, {
      replacements: [userId, req.factoryId || 1],
      type: QueryTypes.SELECT
    });

    // Merge permissions (custom overrides role)
    const permissionMap = new Map();
    
    // Add role permissions first
    rolePermissions.forEach(perm => {
      permissionMap.set(perm.id, { ...perm, granted: true });
    });

    // Override with custom permissions
    customPermissions.forEach(perm => {
      permissionMap.set(perm.id, perm);
    });

    const effectivePermissions = Array.from(permissionMap.values());

    res.json({
      success: true,
      data: {
        user,
        role_permissions: rolePermissions,
        custom_permissions: customPermissions,
        effective_permissions: effectivePermissions
      }
    });
  } catch (error) {
    console.error('Get user permissions error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch user permissions'
    });
  }
};

/**
 * Update user permissions
 */
const updateUserPermissions = async (req, res) => {
  try {
    const { userId } = req.params;
    const { permissions } = req.body;
    const factoryId = req.factoryId || 1;

    // Validate permissions is an array
    if (!Array.isArray(permissions)) {
      return res.status(400).json({
        success: false,
        message: 'Permissions must be an array'
      });
    }

    // Delete existing custom permissions for this user in this factory
    await req.authDb.query(`
      DELETE FROM user_permissions 
      WHERE user_id = ? AND (factory_id = ? OR factory_id IS NULL)
    `, { replacements: [userId, factoryId] });

    // Insert new custom permissions with factory_id
    if (permissions.length > 0) {
      const values = permissions.map(p => 
        `(${userId}, ${factoryId}, ${p.permission_id}, ${p.granted ? 1 : 0})`
      ).join(',');

      await req.authDb.query(`
        INSERT INTO user_permissions (user_id, factory_id, permission_id, granted)
        VALUES ${values}
      `);
    }

    res.json({
      success: true,
      message: 'User permissions updated successfully'
    });
  } catch (error) {
    console.error('Update user permissions error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to update user permissions'
    });
  }
};

/**
 * Toggle single user permission
 */
const toggleUserPermission = async (req, res) => {
  try {
    const { userId, permissionId } = req.params;
    const { granted } = req.body;
    const factoryId = req.factoryId || 1;

    console.log('Toggle permission:', { userId, permissionId, granted, factoryId });

    // Check if permission already exists
    const [existing] = await req.authDb.query(`
      SELECT * FROM user_permissions 
      WHERE user_id = ? AND permission_id = ? AND factory_id = ?
    `, { 
      replacements: [userId, permissionId, factoryId],
      type: req.authDb.QueryTypes.SELECT
    });

    console.log('Existing permission:', existing);

    if (existing) {
      // Update existing
      console.log('Updating existing permission...');
      await req.authDb.query(`
        UPDATE user_permissions 
        SET granted = ?
        WHERE user_id = ? AND permission_id = ? AND factory_id = ?
      `, { 
        replacements: [granted ? 1 : 0, userId, permissionId, factoryId],
        type: req.authDb.QueryTypes.UPDATE
      });
    } else {
      // Insert new
      console.log('Inserting new permission...');
      await req.authDb.query(`
        INSERT INTO user_permissions (user_id, factory_id, permission_id, granted)
        VALUES (?, ?, ?, ?)
      `, { 
        replacements: [userId, factoryId, permissionId, granted ? 1 : 0],
        type: req.authDb.QueryTypes.INSERT
      });
    }

    console.log('Permission toggled successfully');
    res.json({
      success: true,
      message: granted ? 'Permission granted' : 'Permission revoked'
    });
  } catch (error) {
    console.error('Toggle user permission error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to update permission',
      error: error.message
    });
  }
};

/**
 * Check if user has specific permission
 */
const checkPermission = async (req, res) => {
  try {
    const { userId, resource, action } = req.query;

    if (!userId || !resource || !action) {
      return res.status(400).json({
        success: false,
        message: 'userId, resource, and action are required'
      });
    }

    const factoryId = req.factoryId || 1;

    // Check custom permission first (with factory context)
    const [customPerm] = await req.authDb.query(`
      SELECT up.granted
      FROM user_permissions up
      INNER JOIN permissions p ON up.permission_id = p.id
      WHERE up.user_id = ? AND p.resource = ? AND p.action = ?
        AND (up.factory_id = ? OR up.factory_id IS NULL)
    `, {
      replacements: [userId, resource, action, factoryId],
      type: QueryTypes.SELECT
    });

    // If custom permission exists, use it
    if (customPerm) {
      return res.json({
        success: true,
        hasPermission: customPerm.granted === 1,
        source: 'custom'
      });
    }

    // Otherwise check role permission (factory-specific or system role)
    const [rolePerm] = await req.authDb.query(`
      SELECT 1 as has_permission
      FROM users u
      INNER JOIN roles r ON u.role_id = r.id
      INNER JOIN role_permissions rp ON r.id = rp.role_id
      INNER JOIN permissions p ON rp.permission_id = p.id
      WHERE u.id = ? AND p.resource = ? AND p.action = ?
        AND (r.factory_id = ? OR r.factory_id IS NULL)
    `, {
      replacements: [userId, resource, action, factoryId],
      type: QueryTypes.SELECT
    });

    res.json({
      success: true,
      hasPermission: !!rolePerm,
      source: 'role'
    });
  } catch (error) {
    console.error('Check permission error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to check permission'
    });
  }
};

/**
 * Get all users with their permissions
 */
const getUsersWithPermissions = async (req, res) => {
  try {
    // Get all users from all factories (no factory filter)
    const users = await req.authDb.query(`
      SELECT 
        u.id,
        u.username,
        u.email,
        u.is_active,
        u.role_id,
        r.name as role_name,
        r.display_name as role_display_name,
        r.factory_id as role_factory_id,
        COUNT(DISTINCT rp.permission_id) as role_permissions_count,
        COUNT(DISTINCT up.permission_id) as custom_permissions_count
      FROM users u
      INNER JOIN roles r ON u.role_id = r.id
      LEFT JOIN role_permissions rp ON r.id = rp.role_id
      LEFT JOIN user_permissions up ON u.id = up.user_id
      GROUP BY u.id, u.username, u.email, u.is_active, u.role_id, r.name, r.display_name, r.factory_id
      ORDER BY u.username
    `, { type: QueryTypes.SELECT });

    res.json({
      success: true,
      data: {
        users: users,
        total: users.length
      }
    });
  } catch (error) {
    console.error('Get users with permissions error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch users'
    });
  }
};

// Create custom role
const createRole = async (req, res) => {
  try {
    const { name, display_name, description } = req.body;
    const factoryId = req.factoryId || 1;

    // Validate input
    if (!name || !display_name) {
      return res.status(400).json({
        success: false,
        message: 'Name and display_name are required'
      });
    }

    // Check if role name already exists in this factory
    const [existing] = await req.authDb.query(`
      SELECT id FROM roles 
      WHERE name = ? AND (factory_id = ? OR factory_id IS NULL)
    `, {
      replacements: [name, factoryId],
      type: QueryTypes.SELECT
    });

    if (existing) {
      return res.status(400).json({
        success: false,
        message: 'Role name already exists'
      });
    }

    // Insert new role with factory_id
    const [result] = await req.authDb.query(`
      INSERT INTO roles (name, display_name, description, is_system, factory_id, created_at, updated_at)
      VALUES (?, ?, ?, FALSE, ?, NOW(), NOW())
    `, {
      replacements: [name, display_name, description || null, factoryId]
    });

    // Get created role
    const [newRole] = await req.authDb.query(`
      SELECT * FROM roles WHERE id = ?
    `, {
      replacements: [result],
      type: QueryTypes.SELECT
    });

    res.status(201).json({
      success: true,
      message: 'Role created successfully',
      data: newRole
    });
  } catch (error) {
    console.error('Create role error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to create role'
    });
  }
};

// Update custom role
const updateRole = async (req, res) => {
  try {
    const { id } = req.params;
    const { display_name, description } = req.body;

    // Check if role exists and is not a system role
    const [role] = await req.authDb.query(`
      SELECT id, is_system, name FROM roles WHERE id = ?
    `, {
      replacements: [id],
      type: QueryTypes.SELECT
    });

    if (!role) {
      return res.status(404).json({
        success: false,
        message: 'Role not found'
      });
    }

    // Update role
    await req.authDb.query(`
      UPDATE roles 
      SET display_name = ?, description = ?, updated_at = NOW()
      WHERE id = ?
    `, {
      replacements: [display_name, description || null, id]
    });

    // Get updated role
    const [updated] = await req.authDb.query(`
      SELECT * FROM roles WHERE id = ?
    `, {
      replacements: [id],
      type: QueryTypes.SELECT
    });

    res.json({
      success: true,
      message: 'Role updated successfully',
      data: updated
    });
  } catch (error) {
    console.error('Update role error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to update role'
    });
  }
};

// Delete custom role
const deleteRole = async (req, res) => {
  try {
    const { id } = req.params;
    const factoryId = req.factoryId || 1;

    // Check if role exists, is not a system role, and belongs to this factory
    const [role] = await req.authDb.query(`
      SELECT id, is_system, name, factory_id FROM roles 
      WHERE id = ? AND (factory_id = ? OR factory_id IS NULL)
    `, {
      replacements: [id, factoryId],
      type: QueryTypes.SELECT
    });

    if (!role) {
      return res.status(404).json({
        success: false,
        message: 'Role not found or does not belong to this factory'
      });
    }

    if (role.is_system) {
      return res.status(403).json({
        success: false,
        message: 'Cannot delete system roles'
      });
    }

    // Check if any users are assigned to this role
    const [userCount] = await req.authDb.query(`
      SELECT COUNT(*) as count FROM users WHERE role_id = ?
    `, {
      replacements: [id],
      type: QueryTypes.SELECT
    });

    if (userCount.count > 0) {
      return res.status(400).json({
        success: false,
        message: `Cannot delete role. ${userCount.count} user(s) are assigned to this role`
      });
    }

    // Delete role_permissions first (foreign key constraint)
    await req.authDb.query(`
      DELETE FROM role_permissions WHERE role_id = ?
    `, { replacements: [id] });

    // Delete role
    await req.authDb.query(`
      DELETE FROM roles WHERE id = ?
    `, { replacements: [id] });

    res.json({
      success: true,
      message: 'Role deleted successfully'
    });
  } catch (error) {
    console.error('Delete role error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to delete role'
    });
  }
};

// Update role permissions
const updateRolePermissions = async (req, res) => {
  try {
    const { id } = req.params;
    const { permission_ids } = req.body;
    const factoryId = req.factoryId || 1;

    // Validate input
    if (!Array.isArray(permission_ids)) {
      return res.status(400).json({
        success: false,
        message: 'permission_ids must be an array'
      });
    }

    // Check if role exists, is not a system role, and belongs to this factory
    const [role] = await req.authDb.query(`
      SELECT id, is_system, name, factory_id FROM roles 
      WHERE id = ? AND (factory_id = ? OR factory_id IS NULL)
    `, {
      replacements: [id, factoryId],
      type: QueryTypes.SELECT
    });

    if (!role) {
      return res.status(404).json({
        success: false,
        message: 'Role not found or does not belong to this factory'
      });
    }

    // Delete existing permissions for this role
    await req.authDb.query(`
      DELETE FROM role_permissions WHERE role_id = ?
    `, { replacements: [id] });

    // Insert new permissions
    if (permission_ids.length > 0) {
      const values = permission_ids.map(permId => `(${id}, ${permId})`).join(',');
      await req.authDb.query(`
        INSERT INTO role_permissions (role_id, permission_id)
        VALUES ${values}
      `);
    }

    // Get updated role with permissions
    const permissions = await req.authDb.query(`
      SELECT p.id, p.resource, p.action, p.display_name, p.description
      FROM permissions p
      INNER JOIN role_permissions rp ON p.id = rp.permission_id
      WHERE rp.role_id = ?
      ORDER BY p.resource, p.action
    `, {
      replacements: [id],
      type: QueryTypes.SELECT
    });

    res.json({
      success: true,
      message: 'Role permissions updated successfully',
      data: {
        role,
        permissions
      }
    });
  } catch (error) {
    console.error('Update role permissions error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to update role permissions'
    });
  }
};

module.exports = {
  getRoles,
  getPermissions,
  getRolePermissions,
  getUserPermissions,
  updateUserPermissions,
  toggleUserPermission,
  checkPermission,
  getUsersWithPermissions,
  createRole,
  updateRole,
  deleteRole,
  updateRolePermissions
};
