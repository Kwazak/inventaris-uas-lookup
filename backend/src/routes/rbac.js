const express = require('express');
const router = express.Router();
const permissionService = require('../services/permissionService');
const { checkPermission, isSuperAdmin, attachUserPermissions } = require('../middleware/rbac');
const { authenticate } = require('../middleware/auth');
const { selectFactoryDatabase } = require('../middleware/selectFactoryDb');

// Apply authentication and factory database selector to all routes
router.use(authenticate, selectFactoryDatabase);

/**
 * GET /api/rbac/permissions
 * Get all permissions (grouped by category)
 */
router.get('/permissions', checkPermission('permissions.view'), async (req, res) => {
  try {
    const permissions = await permissionService.getAllPermissionsGrouped();
    
    res.json({
      success: true,
      data: permissions
    });
  } catch (error) {
    console.error('Error getting permissions:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching permissions'
    });
  }
});

/**
 * GET /api/rbac/user/permissions
 * Get current user's permissions
 */
router.get('/user/permissions', async (req, res) => {
  try {
    const userId = req.user.id;
    const permissions = await permissionService.getUserPermissions(userId);
    const role = await permissionService.getUserRole(userId);
    const facilities = await permissionService.getUserFacilities(userId);
    
    res.json({
      success: true,
      data: {
        permissions,
        role,
        facilities
      }
    });
  } catch (error) {
    console.error('Error getting user permissions:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching user permissions'
    });
  }
});

/**
 * GET /api/rbac/user/:userId/permissions
 * Get specific user's permissions (admin only)
 */
router.get('/user/:userId/permissions', checkPermission('users.view'), async (req, res) => {
  try {
    const { userId } = req.params;
    const permissions = await permissionService.getUserPermissions(userId);
    const role = await permissionService.getUserRole(userId);
    const facilities = await permissionService.getUserFacilities(userId);
    
    res.json({
      success: true,
      data: {
        userId,
        permissions,
        role,
        facilities
      }
    });
  } catch (error) {
    console.error('Error getting user permissions:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching user permissions'
    });
  }
});

/**
 * POST /api/rbac/check-permission
 * Check if user has specific permission
 */
router.post('/check-permission', async (req, res) => {
  try {
    const { permission } = req.body;
    
    if (!permission) {
      return res.status(400).json({
        success: false,
        message: 'Permission code is required'
      });
    }

    const userId = req.user.id;
    const hasPermission = await permissionService.checkUserPermission(userId, permission);
    
    res.json({
      success: true,
      data: {
        permission,
        hasPermission
      }
    });
  } catch (error) {
    console.error('Error checking permission:', error);
    res.status(500).json({
      success: false,
      message: 'Error checking permission'
    });
  }
});

/**
 * POST /api/rbac/check-facility
 * Check if user has access to specific facility
 */
router.post('/check-facility', async (req, res) => {
  try {
    const { facilityCode } = req.body;
    
    if (!facilityCode) {
      return res.status(400).json({
        success: false,
        message: 'Facility code is required'
      });
    }

    const userId = req.user.id;
    const hasAccess = await permissionService.checkFacilityAccess(userId, facilityCode);
    
    res.json({
      success: true,
      data: {
        facilityCode,
        hasAccess
      }
    });
  } catch (error) {
    console.error('Error checking facility access:', error);
    res.status(500).json({
      success: false,
      message: 'Error checking facility access'
    });
  }
});

/**
 * POST /api/rbac/check-approval-limit
 * Check if user can approve amount
 */
router.post('/check-approval-limit', async (req, res) => {
  try {
    const { resource, amount } = req.body;
    
    if (!resource || !amount) {
      return res.status(400).json({
        success: false,
        message: 'Resource and amount are required'
      });
    }

    const userId = req.user.id;
    const limitCheck = await permissionService.checkApprovalLimit(userId, resource, parseFloat(amount));
    
    res.json({
      success: true,
      data: {
        resource,
        amount: parseFloat(amount),
        ...limitCheck
      }
    });
  } catch (error) {
    console.error('Error checking approval limit:', error);
    res.status(500).json({
      success: false,
      message: 'Error checking approval limit'
    });
  }
});

/**
 * GET /api/rbac/roles
 * Get all roles for dropdown/selection
 */
router.get('/roles', async (req, res) => {
  try {
    const db = require('../config/db-pool');
    const [roles] = await db.query(`
      SELECT id, code, name, description, is_system, is_custom
      FROM roles
      WHERE is_active = TRUE
      ORDER BY 
        CASE 
          WHEN code = 'SUPER_ADMIN' THEN 1
          WHEN code LIKE '%MANAGER%' THEN 2
          WHEN code LIKE '%SUPERVISOR%' THEN 3
          WHEN code LIKE '%OPERATOR%' THEN 4
          ELSE 5
        END,
        name
    `);
    
    res.json({
      success: true,
      data: roles
    });
  } catch (error) {
    console.error('Error getting roles:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching roles'
    });
  }
});

/**
 * GET /api/rbac/facilities
 * Get all facilities for dropdown/selection
 */
router.get('/facilities', async (req, res) => {
  try {
    const db = require('../config/db-pool');
    const [facilities] = await db.query(`
      SELECT id, code, name, type, location, description
      FROM facilities
      WHERE is_active = TRUE
      ORDER BY 
        CASE type
          WHEN 'factory' THEN 1
          WHEN 'warehouse' THEN 2
          WHEN 'distribution' THEN 3
          ELSE 4
        END,
        name
    `);
    
    res.json({
      success: true,
      data: facilities
    });
  } catch (error) {
    console.error('Error getting facilities:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching facilities'
    });
  }
});

module.exports = router;
