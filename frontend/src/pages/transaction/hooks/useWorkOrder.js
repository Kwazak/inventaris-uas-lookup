import { useState, useCallback, useEffect } from 'react';
import { message } from 'antd';
import { workOrderService, productService } from '../../../services';

/**
 * Custom hook for Work Order Management
 */
const useWorkOrder = () => {
  const [workOrders, setWorkOrders] = useState([]);
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(false);
  const [pagination, setPagination] = useState({
    current: 1,
    pageSize: 10,
    total: 0
  });
  const [filters, setFilters] = useState({});
  const [searchText, setSearchText] = useState('');
  const [activeTab, setActiveTab] = useState('all');
  const [stats, setStats] = useState({
    total: 0,
    pending: 0,
    in_progress: 0,
    completed: 0,
    cancelled: 0
  });
  const [bomRequirements, setBOMRequirements] = useState([]);

  // Fetch work orders
  const fetchWorkOrders = useCallback(async () => {
    try {
      setLoading(true);
      const params = {
        page: pagination.current,
        limit: pagination.pageSize,
        ...filters
      };
      
      if (searchText) {
        params.search = searchText;
      }
      
      if (activeTab !== 'all') {
        params.status = activeTab;
      }
      
      const response = await workOrderService.getWorkOrders(params);
      
      if (response.success) {
        setWorkOrders(response.data || []);
        setPagination(prev => ({
          ...prev,
          total: response.meta?.total || 0
        }));
      }
    } catch (error) {
      console.error('Error fetching work orders:', error);
      message.error('Gagal memuat data work order');
    } finally {
      setLoading(false);
    }
  }, [pagination.current, pagination.pageSize, filters, searchText, activeTab]);

  // Fetch products
  const fetchProducts = useCallback(async () => {
    try {
      const response = await productService.getAll({ limit: 1000 });
      setProducts(response.data || []);
    } catch (error) {
      console.error('Error fetching products:', error);
    }
  }, []);

  // Fetch stats
  const fetchStats = useCallback(async () => {
    try {
      const response = await workOrderService.getWorkOrderStats();
      if (response.success) {
        setStats(response.data || {
          total: 0,
          pending: 0,
          in_progress: 0,
          completed: 0,
          cancelled: 0
        });
      }
    } catch (error) {
      console.error('Error fetching stats:', error);
    }
  }, []);

  // Fetch BOM requirements for a work order
  const fetchBOMRequirements = useCallback(async (woId) => {
    try {
      const response = await workOrderService.getBOMRequirements(woId);
      if (response.success) {
        setBOMRequirements(response.data || []);
      }
      return response;
    } catch (error) {
      console.error('Error fetching BOM:', error);
      message.error('Gagal memuat kebutuhan BOM');
      return null;
    }
  }, []);

  // Start work order
  const startWorkOrder = useCallback(async (woId) => {
    try {
      const response = await workOrderService.startWorkOrder(woId);
      if (response.success) {
        message.success('Work order berhasil dimulai');
        fetchWorkOrders();
        fetchStats();
        return true;
      }
    } catch (error) {
      console.error('Error starting work order:', error);
      message.error(error.response?.data?.message || 'Gagal memulai work order');
    }
    return false;
  }, [fetchWorkOrders, fetchStats]);

  // Complete work order
  const completeWorkOrder = useCallback(async (woId, data) => {
    try {
      const response = await workOrderService.completeWorkOrder(woId, data);
      if (response.success) {
        message.success('Work order berhasil diselesaikan');
        fetchWorkOrders();
        fetchStats();
        return true;
      }
    } catch (error) {
      console.error('Error completing work order:', error);
      message.error(error.response?.data?.message || 'Gagal menyelesaikan work order');
    }
    return false;
  }, [fetchWorkOrders, fetchStats]);

  // Cancel work order
  const cancelWorkOrder = useCallback(async (woId) => {
    try {
      const response = await workOrderService.cancelWorkOrder(woId);
      if (response.success) {
        message.success('Work order berhasil dibatalkan');
        fetchWorkOrders();
        fetchStats();
        return true;
      }
    } catch (error) {
      console.error('Error cancelling work order:', error);
      message.error(error.response?.data?.message || 'Gagal membatalkan work order');
    }
    return false;
  }, [fetchWorkOrders, fetchStats]);

  // Delete work order
  const deleteWorkOrder = useCallback(async (woId) => {
    try {
      const response = await workOrderService.deleteWorkOrder(woId);
      if (response.success) {
        message.success('Work order berhasil dihapus');
        fetchWorkOrders();
        fetchStats();
        return true;
      }
    } catch (error) {
      console.error('Error deleting work order:', error);
      message.error(error.response?.data?.message || 'Gagal menghapus work order');
    }
    return false;
  }, [fetchWorkOrders, fetchStats]);

  // Create work order
  const createWorkOrder = useCallback(async (data) => {
    try {
      const response = await workOrderService.createWorkOrder(data);
      if (response.success) {
        message.success('Work order berhasil dibuat');
        fetchWorkOrders();
        fetchStats();
        return true;
      }
    } catch (error) {
      console.error('Error creating work order:', error);
      message.error(error.response?.data?.message || 'Gagal membuat work order');
    }
    return false;
  }, [fetchWorkOrders, fetchStats]);

  // Update work order
  const updateWorkOrder = useCallback(async (woId, data) => {
    try {
      const response = await workOrderService.updateWorkOrder(woId, data);
      if (response.success) {
        message.success('Work order berhasil diupdate');
        fetchWorkOrders();
        return true;
      }
    } catch (error) {
      console.error('Error updating work order:', error);
      message.error(error.response?.data?.message || 'Gagal mengupdate work order');
    }
    return false;
  }, [fetchWorkOrders]);

  // Handle search
  const handleSearch = useCallback((value) => {
    setSearchText(value);
    setPagination(prev => ({ ...prev, current: 1 }));
  }, []);

  // Handle filter change
  const handleFilterChange = useCallback((key, value) => {
    setFilters(prev => ({ ...prev, [key]: value }));
    setPagination(prev => ({ ...prev, current: 1 }));
  }, []);

  // Handle table change
  const handleTableChange = useCallback((newPagination) => {
    setPagination(prev => ({
      ...prev,
      current: newPagination.current,
      pageSize: newPagination.pageSize
    }));
  }, []);

  // Handle tab change
  const handleTabChange = useCallback((key) => {
    setActiveTab(key);
    setPagination(prev => ({ ...prev, current: 1 }));
  }, []);

  // Initial fetch
  useEffect(() => {
    fetchWorkOrders();
    fetchProducts();
    fetchStats();
  }, [fetchWorkOrders, fetchProducts, fetchStats]);

  return {
    // Data
    workOrders,
    products,
    bomRequirements,
    stats,
    
    // State
    loading,
    pagination,
    filters,
    searchText,
    activeTab,
    
    // Actions
    fetchWorkOrders,
    fetchProducts,
    fetchStats,
    fetchBOMRequirements,
    startWorkOrder,
    completeWorkOrder,
    cancelWorkOrder,
    deleteWorkOrder,
    createWorkOrder,
    updateWorkOrder,
    
    // Handlers
    handleSearch,
    handleFilterChange,
    handleTableChange,
    handleTabChange,
    
    // Setters
    setSearchText,
    setFilters,
    setPagination,
    setActiveTab
  };
};

export default useWorkOrder;
