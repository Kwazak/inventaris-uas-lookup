import { useState, useEffect, useCallback } from 'react';
import { App } from 'antd';
import { purchaseOrderService as poService, supplierService, materialService } from '../../../services';
import dayjs from 'dayjs';

/**
 * Custom hook for Purchase Orders management
 */
const usePurchaseOrders = () => {
  const { message } = App.useApp();
  
  const [purchaseOrders, setPurchaseOrders] = useState([]);
  const [suppliers, setSuppliers] = useState([]);
  const [materials, setMaterials] = useState([]);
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
  const [editingPO, setEditingPO] = useState(null);
  const [selectedPO, setSelectedPO] = useState(null);
  const [activeTab, setActiveTab] = useState('all');
  const [stats, setStats] = useState({
    total: 0,
    pending: 0,
    approved: 0,
    received: 0,
    cancelled: 0
  });

  // Fetch purchase orders
  const fetchPurchaseOrders = useCallback(async () => {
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
      
      const response = await poService.getPurchaseOrders(params);
      
      setPurchaseOrders(response.data || []);
      setPagination(prev => ({
        ...prev,
        total: response.meta?.totalItems || response.meta?.total || 0
      }));
    } catch (error) {
      console.error('Error fetching purchase orders:', error);
      message.error('Gagal memuat data pesanan pembelian');
    } finally {
      setLoading(false);
    }
  }, [pagination.current, pagination.pageSize, filters, searchText, activeTab, message]);

  // Fetch suppliers
  const fetchSuppliers = useCallback(async () => {
    try {
      const response = await supplierService.getSuppliers({ limit: 1000 });
      setSuppliers(response.data || []);
    } catch (error) {
      console.error('Error fetching suppliers:', error);
      message.error('Gagal memuat data pemasok');
      setSuppliers([]);
    }
  }, [message]);

  // Fetch materials
  const fetchMaterials = useCallback(async () => {
    try {
      const response = await materialService.getMaterials({ limit: 1000 });
      setMaterials(response.data || []);
    } catch (error) {
      console.error('Error fetching materials:', error);
      message.error('Gagal memuat data bahan baku');
      setMaterials([]);
    }
  }, [message]);

  // Fetch stats
  const fetchStats = useCallback(async () => {
    try {
      const response = await poService.getPurchaseOrders({ limit: 1000 });
      const data = response.data;
      
      setStats({
        total: data.length,
        pending: data.filter(item => item.status === 'pending').length,
        approved: data.filter(item => item.status === 'approved').length,
        received: data.filter(item => item.status === 'received').length,
        cancelled: data.filter(item => item.status === 'cancelled').length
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
    setEditingPO(null);
    setModalVisible(true);
    form?.resetFields();
  }, []);

  const handleEdit = useCallback(async (record, form) => {
    try {
      const response = await poService.getById(record.id);
      const fullData = response.data;
      
      setEditingPO(fullData);
      setModalVisible(true);
      form?.setFieldsValue({
        ...fullData,
        order_date: dayjs(fullData.order_date)
      });
    } catch (error) {
      console.error('Failed to load PO for editing:', error);
      message.error('Gagal memuat data pesanan pembelian');
    }
  }, [message]);

  const handleView = useCallback(async (record) => {
    try {
      const response = await poService.getById(record.id);
      setSelectedPO(response.data);
      setDetailModalVisible(true);
    } catch (error) {
      console.error('Failed to load PO detail:', error);
      message.error('Gagal memuat detail pesanan pembelian');
    }
  }, [message]);

  const handleDelete = useCallback(async (id) => {
    try {
      await poService.delete(id);
      message.success('Pesanan pembelian berhasil dihapus');
      fetchPurchaseOrders();
      fetchStats();
    } catch (error) {
      message.error('Gagal menghapus pesanan pembelian');
    }
  }, [message, fetchPurchaseOrders, fetchStats]);

  const handleApprove = useCallback(async (id) => {
    try {
      await poService.approve(id);
      message.success('Pesanan pembelian berhasil disetujui');
      fetchPurchaseOrders();
      fetchStats();
    } catch (error) {
      message.error('Gagal menyetujui pesanan pembelian');
    }
  }, [message, fetchPurchaseOrders, fetchStats]);

  const handleReceive = useCallback(async (id) => {
    try {
      await poService.receive(id);
      message.success('Pesanan pembelian berhasil diterima');
      fetchPurchaseOrders();
      fetchStats();
    } catch (error) {
      message.error('Gagal menerima pesanan pembelian');
    }
  }, [message, fetchPurchaseOrders, fetchStats]);

  const handleCancel = useCallback(async (id) => {
    try {
      await poService.cancel(id);
      message.success('Pesanan pembelian berhasil dibatalkan');
      fetchPurchaseOrders();
      fetchStats();
    } catch (error) {
      message.error('Gagal membatalkan pesanan pembelian');
    }
  }, [message, fetchPurchaseOrders, fetchStats]);

  const handleModalClose = useCallback(() => {
    setModalVisible(false);
    setEditingPO(null);
  }, []);

  const handleDetailModalClose = useCallback(() => {
    setDetailModalVisible(false);
    setSelectedPO(null);
  }, []);

  const handleSubmit = useCallback(async (values) => {
    try {
      if (editingPO) {
        await poService.update(editingPO.id, values);
        message.success('Pesanan pembelian berhasil diperbarui');
      } else {
        await poService.create(values);
        message.success('Pesanan pembelian berhasil dibuat');
      }
      setModalVisible(false);
      setEditingPO(null);
      fetchPurchaseOrders();
      fetchStats();
    } catch (error) {
      message.error(editingPO ? 'Gagal memperbarui pesanan pembelian' : 'Gagal membuat pesanan pembelian');
    }
  }, [editingPO, message, fetchPurchaseOrders, fetchStats]);

  // Initial fetch
  useEffect(() => {
    fetchPurchaseOrders();
    fetchSuppliers();
    fetchMaterials();
    fetchStats();
  }, []);

  // Refetch when filters change
  useEffect(() => {
    fetchPurchaseOrders();
  }, [pagination.current, pagination.pageSize, filters, searchText, activeTab]);

  return {
    // State
    purchaseOrders,
    suppliers,
    materials,
    loading,
    pagination,
    filters,
    searchText,
    modalVisible,
    detailModalVisible,
    editingPO,
    selectedPO,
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
    handleApprove,
    handleReceive,
    handleCancel,
    handleModalClose,
    handleDetailModalClose,
    handleSubmit,
    
    // Fetchers
    fetchPurchaseOrders,
    fetchSuppliers,
    fetchMaterials,
    fetchStats
  };
};

export default usePurchaseOrders;
