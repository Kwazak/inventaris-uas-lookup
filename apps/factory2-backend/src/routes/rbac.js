const express = require('express');
const router = express.Router();
const rbacController = require('../controllers/rbacController');

// Roles
router.get('/roles', rbacController.getRoles);
router.get('/roles/:roleId/permissions', rbacController.getRolePermissions);
router.post('/roles', rbacController.createRole);
router.put('/roles/:id', rbacController.updateRole);
router.delete('/roles/:id', rbacController.deleteRole);
router.put('/roles/:id/permissions', rbacController.updateRolePermissions);

// Permissions
router.get('/permissions', rbacController.getPermissions);

// User Permissions
router.get('/users', rbacController.getUsersWithPermissions);
router.get('/users/:userId/permissions', rbacController.getUserPermissions);
router.put('/users/:userId/permissions', rbacController.updateUserPermissions);
router.put('/users/:userId/permissions/:permissionId', rbacController.toggleUserPermission);

// Permission Check
router.get('/check', rbacController.checkPermission);

module.exports = router;
