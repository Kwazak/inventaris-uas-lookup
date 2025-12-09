// The project already contains a well-tested `permission` middleware module.
// Export its helpers under the `rbac` module name so routes requiring
// `../middleware/rbac` continue to work and we have a single canonical
// implementation to maintain.

const permissionMiddleware = require('./permission');

module.exports = {
  // Single-permission check (requiredPermission -> boolean)
  checkPermission: permissionMiddleware.checkPermission,

  // OR / AND helpers
  checkAnyPermission: permissionMiddleware.checkAnyPermission,
  checkAllPermissions: permissionMiddleware.checkAllPermissions,

  // Facility and approval helpers (name-aliasing for compatibility)
  checkFacility: permissionMiddleware.checkFacilityAccess,
  checkFacilityAccess: permissionMiddleware.checkFacilityAccess,
  checkApprovalLimit: permissionMiddleware.checkApprovalLimit,

  // Attach user permissions and super-admin helpers
  attachUserPermissions: permissionMiddleware.attachUserPermissions,
  isSuperAdmin: permissionMiddleware.isSuperAdmin
};
