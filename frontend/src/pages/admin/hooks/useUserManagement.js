import { useState, useCallback } from 'react';
import { message } from 'antd';
import { userService } from '../../../services';
import api from '../../../services/api';

/**
 * Custom hook for User Management in Admin Dashboard
 */
const useUserManagement = () => {
  const [users, setUsers] = useState([]);
  const [userLoading, setUserLoading] = useState(false);
  const [stats, setStats] = useState(null);
  const [pagination, setPagination] = useState({
    current: 1,
    pageSize: 10,
    total: 0
  });
  const [filters, setFilters] = useState({
    search: '',
    role: undefined,
    is_active: undefined
  });

  // Load users data
  const loadUsersData = useCallback(async () => {
    console.log('=== loadUsersData called ===');
    setUserLoading(true);
    try {
      const params = {
        page: pagination.current,
        limit: pagination.pageSize,
        ...filters
      };
      
      console.log('Calling API with params:', params);
      const response = await userService.getUsers(params);
      console.log('Users response:', response);
      
      const usersData = response.data.users || [];
      console.log('Setting users, count:', usersData.length);
      setUsers(usersData);
      setPagination(prev => ({
        ...prev,
        total: response.data.total
      }));

      // Calculate stats from loaded users
      const total = usersData.length;
      const active = usersData.filter(u => u.is_active === 1 || u.is_active === true).length;
      const inactive = usersData.filter(u => u.is_active === 0 || u.is_active === false).length;
      
      setStats({ total, active, inactive });
      console.log('Stats calculated:', { total, active, inactive });
    } catch (error) {
      message.error('Failed to load users');
      console.error('Error:', error);
    } finally {
      setUserLoading(false);
    }
  }, [pagination.current, pagination.pageSize, filters]);

  // Handle table change
  const handleTableChange = useCallback((newPagination) => {
    setPagination(prev => ({
      current: newPagination.current,
      pageSize: newPagination.pageSize,
      total: prev.total
    }));
  }, []);

  // Handle search
  const handleSearch = useCallback((value) => {
    setFilters(prev => ({ ...prev, search: value }));
    setPagination(prev => ({ ...prev, current: 1 }));
  }, []);

  // Handle role filter
  const handleRoleFilter = useCallback((value) => {
    setFilters(prev => ({ ...prev, role: value }));
    setPagination(prev => ({ ...prev, current: 1 }));
  }, []);

  // Handle status filter
  const handleStatusFilter = useCallback((value) => {
    setFilters(prev => ({ ...prev, is_active: value }));
    setPagination(prev => ({ ...prev, current: 1 }));
  }, []);

  // Delete user
  const deleteUser = useCallback(async (userId) => {
    try {
      await api.delete(`/users/${userId}`);
      message.success('User deleted successfully');
      loadUsersData();
    } catch (error) {
      console.error('Error deleting user:', error);
      message.error('Failed to delete user');
    }
  }, [loadUsersData]);

  // Create user
  const createUser = useCallback(async (userData) => {
    const response = await api.post('/users', userData);
    return response;
  }, []);

  // Update user
  const updateUser = useCallback(async (userId, userData) => {
    const response = await api.put(`/users/${userId}`, userData);
    return response;
  }, []);

  return {
    users,
    userLoading,
    stats,
    pagination,
    filters,
    loadUsersData,
    handleTableChange,
    handleSearch,
    handleRoleFilter,
    handleStatusFilter,
    deleteUser,
    createUser,
    updateUser,
    setPagination,
    setFilters
  };
};

export default useUserManagement;
