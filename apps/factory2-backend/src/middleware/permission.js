const permissionService = require('../services/permissionService');

/**
 * Middleware to check if user has required permission
 * @param {string} requiredPermission - Permission code required (e.g., 'materials.view')
 * @returns {Function} Express middleware
 */
const checkPermission = (requiredPermission) => {
  return async (req, res, next) => {
    try {
      // Check if user is authenticated
      if (!req.user || !req.user.id) {
        return res.status(401).json({
          success: false,
          message: 'Authentication required'
        });
      }

      const userId = req.user.id;
      const userRole = req.user.role;
      
      // ✅ USE SIMPLE ROLE-BASED CHECK (table-based RBAC not implemented)
      let hasPermission = false;
      
      if (userRole === 'admin') {
        // Admins have all permissions
        hasPermission = true;
      } else if (userRole === 'staff') {
        // Staff can view, create, edit (but not delete)
        const [resource, action] = requiredPermission.split('.');
        hasPermission = ['view', 'create', 'edit'].includes(action);
      } else if (userRole === 'viewer') {
        // Viewers can only view
        const [resource, action] = requiredPermission.split('.');
        hasPermission = (action === 'view');
      }

      if (!hasPermission) {
        return res.status(403).json({
          success: false,
          message: 'Insufficient permissions',
          required: requiredPermission,
          userRole: userRole
        });
      }

      // User has permission, continue
      next();
    } catch (error) {
      console.error('Permission check error:', error);
      return res.status(500).json({
        success: false,
        message: 'Error checking permissions'
      });
    }
  };
};

/**
 * Middleware to check if user has ANY of the required permissions
 * @param {string[]} requiredPermissions - Array of permission codes
 * @returns {Function} Express middleware
 */
const checkAnyPermission = (requiredPermissions) => {
  return async (req, res, next) => {
    try {
      if (!req.user || !req.user.id) {
        return res.status(401).json({
          success: false,
          message: 'Authentication required'
        });
      }

      const userId = req.user.id;
      const userRole = req.user.role;
      let hasAnyPermission = false;
      let grantedPermission = null;

      // ✅ USE SIMPLE ROLE-BASED CHECK (table-based RBAC not implemented)
      if (userRole === 'admin') {
        // Admins have all permissions
        hasAnyPermission = true;
        grantedPermission = requiredPermissions[0];
      } else if (userRole === 'staff') {
        // Staff can view, create, edit
        for (const permission of requiredPermissions) {
          const [resource, action] = permission.split('.');
          if (['view', 'create', 'edit'].includes(action)) {
            hasAnyPermission = true;
            grantedPermission = permission;
            break;
          }
        }
      } else if (userRole === 'viewer') {
        // Viewers can only view
        for (const permission of requiredPermissions) {
          const [resource, action] = permission.split('.');
          if (action === 'view') {
            hasAnyPermission = true;
            grantedPermission = permission;
            break;
          }
        }
      }

      if (!hasAnyPermission) {
        // User doesn't have any of the required permissions
        return res.status(403).json({
          success: false,
          message: 'Insufficient permissions',
          requiredAny: requiredPermissions,
          userRole: userRole
        });
      }

      // User has at least one required permission
      req.grantedPermission = grantedPermission;
      next();
    } catch (error) {
      console.error('Permission check error:', error);
      return res.status(500).json({
        success: false,
        message: 'Error checking permissions'
      });
    }
  };
};

/**
 * Middleware to check if user has ALL required permissions
 * @param {string[]} requiredPermissions - Array of permission codes
 * @returns {Function} Express middleware
 */
const checkAllPermissions = (requiredPermissions) => {
  return async (req, res, next) => {
    try {
      if (!req.user || !req.user.id) {
        return res.status(401).json({
          success: false,
          message: 'Authentication required'
        });
      }

      const userId = req.user.id;

      // Check if user has all required permissions
      for (const permission of requiredPermissions) {
        const hasPermission = await permissionService.checkUserPermission(userId, permission);
        if (!hasPermission) {
          return res.status(403).json({
            success: false,
            message: 'Insufficient permissions',
            missing: permission,
            requiredAll: requiredPermissions
          });
        }
      }

      // User has all required permissions
      next();
    } catch (error) {
      console.error('Permission check error:', error);
      return res.status(500).json({
        success: false,
        message: 'Error checking permissions'
      });
    }
  };
};

/**
 * Middleware to check facility access
 * @param {string} facilityCodeParam - Request parameter name containing facility code (default: 'facilityCode')
 * @returns {Function} Express middleware
 */
const checkFacilityAccess = (facilityCodeParam = 'facilityCode') => {
  return async (req, res, next) => {
    try {
      if (!req.user || !req.user.id) {
        return res.status(401).json({
          success: false,
          message: 'Authentication required'
        });
      }

      const userId = req.user.id;
      const facilityCode = req.params[facilityCodeParam] || req.body[facilityCodeParam] || req.query[facilityCodeParam];

      if (!facilityCode) {
        return res.status(400).json({
          success: false,
          message: `Facility code is required (${facilityCodeParam})`
        });
      }

      // Check facility access
      const hasAccess = await permissionService.checkFacilityAccess(userId, facilityCode);

      if (!hasAccess) {
        return res.status(403).json({
          success: false,
          message: 'No access to this facility',
          facility: facilityCode
        });
      }

      // User has access, continue
      req.facilityCode = facilityCode;
      next();
    } catch (error) {
      console.error('Facility access check error:', error);
      return res.status(500).json({
        success: false,
        message: 'Error checking facility access'
      });
    }
  };
};

/**
 * Middleware to check approval limit for amount
 * @param {string} resource - Resource type (e.g., 'po', 'sales')
 * @param {string} amountParam - Request parameter name containing amount (default: 'amount')
 * @returns {Function} Express middleware
 */
const checkApprovalLimit = (resource, amountParam = 'amount') => {
  return async (req, res, next) => {
    try {
      if (!req.user || !req.user.id) {
        return res.status(401).json({
          success: false,
          message: 'Authentication required'
        });
      }

      const userId = req.user.id;
      const amount = parseFloat(req.body[amountParam] || req.params[amountParam] || req.query[amountParam]);

      if (isNaN(amount)) {
        return res.status(400).json({
          success: false,
          message: `Valid amount is required (${amountParam})`
        });
      }

      // Check approval limit
      const limitCheck = await permissionService.checkApprovalLimit(userId, resource, amount);

      if (!limitCheck.canApprove) {
        return res.status(403).json({
          success: false,
          message: 'Amount exceeds your approval limit',
          amount: amount,
          maxAmount: limitCheck.maxAmount,
          requiresHigherApproval: limitCheck.requiresHigherApproval
        });
      }

      // User can approve
      req.approvalLimit = limitCheck;
      next();
    } catch (error) {
      console.error('Approval limit check error:', error);
      return res.status(500).json({
        success: false,
        message: 'Error checking approval limit'
      });
    }
  };
};

/**
 * Middleware to attach user permissions to request
 * Useful for conditional rendering in frontend
 */
const attachUserPermissions = async (req, res, next) => {
  try {
    if (req.user && req.user.id) {
      req.userPermissions = await permissionService.getUserPermissions(req.user.id);
      req.userRole = await permissionService.getUserRole(req.user.id);
      req.userFacilities = await permissionService.getUserFacilities(req.user.id);
    }
    next();
  } catch (error) {
    console.error('Error attaching user permissions:', error);
    // Don't block the request, just continue without permissions
    next();
  }
};

/**
 * Check if user is SUPER_ADMIN
 */
const isSuperAdmin = async (req, res, next) => {
  try {
    if (!req.user || !req.user.id) {
      return res.status(401).json({
        success: false,
        message: 'Authentication required'
      });
    }

    const role = await permissionService.getUserRole(req.user.id);
    
    if (!role || role.code !== 'SUPER_ADMIN') {
      return res.status(403).json({
        success: false,
        message: 'Super Admin access required'
      });
    }

    next();
  } catch (error) {
    console.error('Super admin check error:', error);
    return res.status(500).json({
      success: false,
      message: 'Error checking admin access'
    });
  }
};

module.exports = {
  checkPermission,
  checkAnyPermission,
  checkAllPermissions,
  checkFacilityAccess,
  checkApprovalLimit,
  attachUserPermissions,
  isSuperAdmin
};
