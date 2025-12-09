import { useState, useEffect, useCallback } from 'react';
import { message } from 'antd';
import { salesOrderService as salesService, customerService, productService } from '../../../services';
import dayjs from 'dayjs';

/**
 * Custom hook for Sales Orders management
 */
const useSalesOrders = () => {
  const [salesOrders, setSalesOrders] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(false);
  const [pagination, setPagination] = useState({
    current: 1,
    pageSize: 10,
    total: 0
  });
  const [filters, setFilters] = useState({});
  const [searchText, setSearchText] = useState('');
  const [modalVisible, setModalVisible] = useState(false);
  const [detailModalVisible, setDetailModalVisible] = useState(false);
  const [editingSO, setEditingSO] = useState(null);
  const [selectedSO, setSelectedSO] = useState(null);
  const [activeTab, setActiveTab] = useState('all');
  const [stats, setStats] = useState({
    total: 0,
    pending: 0,
    confirmed: 0,
    shipped: 0,
    completed: 0
  });

  // Fetch sales orders
  const fetchSalesOrders = useCallback(async () => {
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
      
      const response = await salesService.getSalesOrders(params);
      
      setSalesOrders(response.data || []);
      setPagination(prev => ({
        ...prev,
        total: response.meta?.totalItems || response.meta?.total || 0
      }));
    } catch (error) {
      console.error('Error fetching sales orders:', error);
      message.error('Gagal memuat data pesanan penjualan');
    } finally {
      setLoading(false);
    }
  }, [pagination.current, pagination.pageSize, filters, searchText, activeTab]);

  // Fetch customers
  const fetchCustomers = useCallback(async () => {
    try {
      const response = await customerService.getCustomers({ limit: 1000 });
      setCustomers(response.data || []);
    } catch (error) {
      console.error('Error fetching customers:', error);
      message.error('Gagal memuat data pelanggan');
      setCustomers([]);
    }
  }, []);

  // Fetch products
  const fetchProducts = useCallback(async () => {
    try {
      const response = await productService.getProducts({ limit: 1000 });
      setProducts(response.data || []);
    } catch (error) {
      console.error('Error fetching products:', error);
      message.error('Gagal memuat data produk');
      setProducts([]);
    }
  }, []);

  // Fetch stats
  const fetchStats = useCallback(async () => {
    try {
      const response = await salesService.getSalesOrders({ limit: 1000 });
      const data = response.data;
      
      setStats({
        total: data.length,
        pending: data.filter(item => item.status === 'pending').length,
        confirmed: data.filter(item => item.status === 'confirmed').length,
        shipped: data.filter(item => item.status === 'shipped').length,
        completed: data.filter(item => item.status === 'completed').length
      });
    } catch (error) {
      console.error('Error fetching stats:', error);
    }
  }, []);

  // Handlers
  const handleTableChange = useCallback((newPagination) => {
    setPagination(newPagination);
  }, []);

  const handleSearch = useCallback((value) => {
    setSearchText(value);
    setPagination(prev => ({ ...prev, current: 1 }));
  }, []);

  const handleFilter = useCallback((newFilters) => {
    setFilters(newFilters);
    setPagination(prev => ({ ...prev, current: 1 }));
  }, []);

  const handleTabChange = useCallback((key) => {
    setActiveTab(key);
    setPagination(prev => ({ ...prev, current: 1 }));
  }, []);

  const handleAdd = useCallback((form) => {
    setEditingSO(null);
    setModalVisible(true);
    form?.resetFields();
  }, []);

  const handleEdit = useCallback(async (record, form) => {
    try {
      const response = await salesService.getById(record.id);
      const fullData = response.data;
      
      setEditingSO(fullData);
      setModalVisible(true);
      form?.setFieldsValue({
        ...fullData,
        order_date: dayjs(fullData.order_date)
      });
    } catch (error) {
      console.error('Failed to load SO for editing:', error);
      message.error('Gagal memuat data pesanan penjualan');
    }
  }, []);

  const handleView = useCallback(async (record) => {
    try {
      const response = await salesService.getById(record.id);
      setSelectedSO(response.data);
      setDetailModalVisible(true);
    } catch (error) {
      console.error('Failed to load SO detail:', error);
      message.error('Gagal memuat detail pesanan penjualan');
    }
  }, []);

  const handleDelete = useCallback(async (id) => {
    try {
      await salesService.delete(id);
      message.success('Pesanan penjualan berhasil dihapus');
      fetchSalesOrders();
      fetchStats();
    } catch (error) {
      message.error('Gagal menghapus pesanan penjualan');
    }
  }, [fetchSalesOrders, fetchStats]);

  const handleConfirm = useCallback(async (id) => {
    try {
      await salesService.confirm(id);
      message.success('Pesanan penjualan berhasil dikonfirmasi');
      fetchSalesOrders();
      fetchStats();
    } catch (error) {
      message.error('Gagal mengkonfirmasi pesanan penjualan');
    }
  }, [fetchSalesOrders, fetchStats]);

  const handleShip = useCallback(async (id) => {
    try {
      await salesService.ship(id);
      message.success('Pesanan penjualan berhasil dikirim');
      fetchSalesOrders();
      fetchStats();
    } catch (error) {
      message.error('Gagal mengirim pesanan penjualan');
    }
  }, [fetchSalesOrders, fetchStats]);

  const handleComplete = useCallback(async (id) => {
    try {
      await salesService.complete(id);
      message.success('Pesanan penjualan berhasil diselesaikan');
      fetchSalesOrders();
      fetchStats();
    } catch (error) {
      message.error('Gagal menyelesaikan pesanan penjualan');
    }
  }, [fetchSalesOrders, fetchStats]);

  const handleCancel = useCallback(async (id) => {
    try {
      await salesService.cancel(id);
      message.success('Pesanan penjualan berhasil dibatalkan');
      fetchSalesOrders();
      fetchStats();
    } catch (error) {
      message.error('Gagal membatalkan pesanan penjualan');
    }
  }, [fetchSalesOrders, fetchStats]);

  const handleModalClose = useCallback(() => {
    setModalVisible(false);
    setEditingSO(null);
  }, []);

  const handleDetailModalClose = useCallback(() => {
    setDetailModalVisible(false);
    setSelectedSO(null);
  }, []);

  const handleSubmit = useCallback(async (values) => {
    try {
      if (editingSO) {
        await salesService.update(editingSO.id, values);
        message.success('Pesanan penjualan berhasil diperbarui');
      } else {
        await salesService.create(values);
        message.success('Pesanan penjualan berhasil dibuat');
      }
      setModalVisible(false);
      setEditingSO(null);
      fetchSalesOrders();
      fetchStats();
    } catch (error) {
      message.error(editingSO ? 'Gagal memperbarui pesanan penjualan' : 'Gagal membuat pesanan penjualan');
    }
  }, [editingSO, fetchSalesOrders, fetchStats]);

  // Initial fetch
  useEffect(() => {
    fetchSalesOrders();
    fetchCustomers();
    fetchProducts();
    fetchStats();
  }, []);

  // Refetch when filters change
  useEffect(() => {
    fetchSalesOrders();
  }, [pagination.current, pagination.pageSize, filters, searchText, activeTab]);

  return {
    // State
    salesOrders,
    customers,
    products,
    loading,
    pagination,
    filters,
    searchText,
    modalVisible,
    detailModalVisible,
    editingSO,
    selectedSO,
    activeTab,
    stats,
    
    // Setters
    setModalVisible,
    setDetailModalVisible,
    
    // Handlers
    handleTableChange,
    handleSearch,
    handleFilter,
    handleTabChange,
    handleAdd,
    handleEdit,
    handleView,
    handleDelete,
    handleConfirm,
    handleShip,
    handleComplete,
    handleCancel,
    handleModalClose,
    handleDetailModalClose,
    handleSubmit,
    
    // Fetchers
    fetchSalesOrders,
    fetchCustomers,
    fetchProducts,
    fetchStats
  };
};

export default useSalesOrders;
