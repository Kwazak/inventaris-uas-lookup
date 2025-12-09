import { useState, useCallback } from 'react';
import { message } from 'antd';
import api from '../../../services/api';

const API_BASE = 'http://localhost:5001/api';

/**
 * Custom hook for Role Management in Admin Dashboard
 */
const useRoleManagement = () => {
  const [roles, setRoles] = useState([]);
  const [permissions, setPermissions] = useState({});
  const [roleLoading, setRoleLoading] = useState(false);
  const [selectedRole, setSelectedRole] = useState(null);
  const [selectedPermissions, setSelectedPermissions] = useState([]);

  // Load roles data
  const loadRolesData = useCallback(async () => {
    setRoleLoading(true);
    try {
      const response = await api.get('/rbac/roles');
      const rolesData = response.data?.roles || response.roles || [];
      setRoles(rolesData);
    } catch (error) {
      console.error('Error loading roles:', error);
      message.error('Failed to load roles');
    } finally {
      setRoleLoading(false);
    }
  }, []);

  // Load permissions
  const loadPermissions = useCallback(async () => {
    try {
      const response = await api.get('/rbac/permissions');
      const permsData = response.data?.permissions || response.permissions || [];
      
      // Group permissions by resource
      const grouped = {};
      permsData.forEach(perm => {
        if (!grouped[perm.resource]) {
          grouped[perm.resource] = [];
        }
        grouped[perm.resource].push(perm);
      });
      setPermissions(grouped);
    } catch (error) {
      console.error('Error loading permissions:', error);
    }
  }, []);

  // Create role
  const createRole = useCallback(async (roleData) => {
    const response = await api.post('/rbac/roles', roleData);
    return response;
  }, []);

  // Update role
  const updateRole = useCallback(async (roleId, roleData) => {
    const response = await api.put(`/rbac/roles/${roleId}`, roleData);
    return response;
  }, []);

  // Delete role
  const deleteRole = useCallback(async (roleId) => {
    try {
      await api.delete(`/rbac/roles/${roleId}`);
      message.success('Role deleted successfully');
      loadRolesData();
    } catch (error) {
      console.error('Error deleting role:', error);
      message.error('Failed to delete role');
    }
  }, [loadRolesData]);

  // Load role permissions
  const loadRolePermissions = useCallback(async (role) => {
    setSelectedRole(role);
    try {
      const response = await api.get(`/rbac/roles/${role.id}/permissions`);
      const perms = response.data?.permissions || response.permissions || [];
      setSelectedPermissions(perms.map(p => p.id));
    } catch (error) {
      console.error('Error loading role permissions:', error);
      message.error('Failed to load role permissions');
    }
  }, []);

  // Toggle permission
  const togglePermission = useCallback((permissionId) => {
    setSelectedPermissions(prev => {
      if (prev.includes(permissionId)) {
        return prev.filter(id => id !== permissionId);
      }
      return [...prev, permissionId];
    });
  }, []);

  // Save role permissions
  const saveRolePermissions = useCallback(async () => {
    if (!selectedRole) return;
    
    try {
      await api.put(`/rbac/roles/${selectedRole.id}/permissions`, {
        permission_ids: selectedPermissions
      });
      message.success('Permissions updated successfully');
      return true;
    } catch (error) {
      console.error('Error saving permissions:', error);
      message.error('Failed to save permissions');
      return false;
    }
  }, [selectedRole, selectedPermissions]);

  return {
    roles,
    permissions,
    roleLoading,
    selectedRole,
    selectedPermissions,
    loadRolesData,
    loadPermissions,
    createRole,
    updateRole,
    deleteRole,
    loadRolePermissions,
    togglePermission,
    saveRolePermissions,
    setSelectedRole,
    setSelectedPermissions
  };
};

export default useRoleManagement;
