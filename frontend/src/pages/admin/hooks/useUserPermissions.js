import { useState, useCallback } from 'react';
import { message } from 'antd';
import api from '../../../services/api';

/**
 * Custom hook for User Permission Management in Admin Dashboard
 */
const useUserPermissions = () => {
  const [permLoading, setPermLoading] = useState(false);
  const [selectedUser, setSelectedUser] = useState(null);
  const [userPermissions, setUserPermissions] = useState([]);
  const [customPermissions, setCustomPermissions] = useState({});

  // Load user permissions
  const loadUserPermissions = useCallback(async (user) => {
    setSelectedUser(user);
    setPermLoading(true);
    
    try {
      const response = await api.get(`/rbac/users/${user.id}/permissions`);
      const permissions = response.data?.permissions || response.permissions || [];
      setUserPermissions(permissions);
      
      // Initialize custom permissions tracking
      const custom = {};
      permissions.forEach(perm => {
        if (perm.is_custom) {
          custom[perm.id] = perm.granted;
        }
      });
      setCustomPermissions(custom);
    } catch (error) {
      console.error('Error loading user permissions:', error);
      message.error('Failed to load user permissions');
    } finally {
      setPermLoading(false);
    }
  }, []);

  // Toggle user permission
  const toggleUserPermission = useCallback(async (permissionId, granted) => {
    if (!selectedUser) return;
    
    try {
      setPermLoading(true);
      
      await api.post(`/rbac/users/${selectedUser.id}/permissions`, {
        permission_id: permissionId,
        granted: granted
      });
      
      // Update local state
      setCustomPermissions(prev => ({
        ...prev,
        [permissionId]: granted
      }));
      
      // Reload permissions to get updated state
      const response = await api.get(`/rbac/users/${selectedUser.id}/permissions`);
      const permissions = response.data?.permissions || response.permissions || [];
      setUserPermissions(permissions);
      
      message.success('Permission updated successfully');
    } catch (error) {
      console.error('Error updating permission:', error);
      message.error('Failed to update permission');
    } finally {
      setPermLoading(false);
    }
  }, [selectedUser]);

  // Reset user permissions to role defaults
  const resetToRoleDefaults = useCallback(async () => {
    if (!selectedUser) return;
    
    try {
      setPermLoading(true);
      await api.delete(`/rbac/users/${selectedUser.id}/permissions`);
      
      // Reload permissions
      const response = await api.get(`/rbac/users/${selectedUser.id}/permissions`);
      const permissions = response.data?.permissions || response.permissions || [];
      setUserPermissions(permissions);
      setCustomPermissions({});
      
      message.success('Permissions reset to role defaults');
    } catch (error) {
      console.error('Error resetting permissions:', error);
      message.error('Failed to reset permissions');
    } finally {
      setPermLoading(false);
    }
  }, [selectedUser]);

  // Check if permission has custom override
  const hasCustomOverride = useCallback((permissionId) => {
    return customPermissions.hasOwnProperty(permissionId);
  }, [customPermissions]);

  // Get effective permission status
  const getPermissionStatus = useCallback((permissionId) => {
    const perm = userPermissions.find(p => p.id === permissionId);
    if (!perm) return { granted: false, isCustom: false };
    
    return {
      granted: perm.granted === 1 || perm.granted === true,
      isCustom: perm.is_custom || customPermissions.hasOwnProperty(permissionId)
    };
  }, [userPermissions, customPermissions]);

  return {
    permLoading,
    selectedUser,
    userPermissions,
    customPermissions,
    loadUserPermissions,
    toggleUserPermission,
    resetToRoleDefaults,
    hasCustomOverride,
    getPermissionStatus,
    setSelectedUser
  };
};

export default useUserPermissions;
