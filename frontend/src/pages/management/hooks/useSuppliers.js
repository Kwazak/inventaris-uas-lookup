import { useState, useEffect, useCallback } from 'react';
import { message } from 'antd';
import { supplierService, materialService } from '../../../services';

/**
 * Custom hook for Suppliers management
 */
const useSuppliers = () => {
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
  const [materialsModalVisible, setMaterialsModalVisible] = useState(false);
  const [editingSupplier, setEditingSupplier] = useState(null);
  const [selectedSupplier, setSelectedSupplier] = useState(null);
  const [stats, setStats] = useState({
    total: 0,
    active: 0,
    inactive: 0
  });

  // Fetch suppliers
  const fetchSuppliers = useCallback(async () => {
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
      
      const response = await supplierService.getSuppliers(params);
      
      setSuppliers(response.data || []);
      setPagination(prev => ({
        ...prev,
        total: response.meta?.totalItems || response.meta?.total || response.total || 0
      }));
    } catch (error) {
      console.error('Error fetching suppliers:', error);
      message.error('Gagal memuat data pemasok');
    } finally {
      setLoading(false);
    }
  }, [pagination.current, pagination.pageSize, filters, searchText]);

  // Fetch materials
  const fetchMaterials = useCallback(async () => {
    try {
      const response = await materialService.getMaterials({ limit: 1000 });
      setMaterials(response.data || []);
    } catch (error) {
      console.error('Error fetching materials:', error);
    }
  }, []);

  // Fetch stats
  const fetchStats = useCallback(async () => {
    try {
      const response = await supplierService.getSuppliers({ limit: 1000 });
      const data = response.data || [];
      
      setStats({
        total: data.length,
        active: data.filter(item => item.status === 'active').length,
        inactive: data.filter(item => item.status === 'inactive').length
      });
    } catch (error) {
      console.error('Error fetching stats:', error);
    }
  }, []);

  // Handlers
  const handleTableChange = useCallback((newPagination) => {
    setPagination(prev => ({
      ...prev,
      current: newPagination.current,
      pageSize: newPagination.pageSize
    }));
  }, []);

  const handleSearch = useCallback((value) => {
    setSearchText(value);
    setPagination(prev => ({ ...prev, current: 1 }));
  }, []);

  const handleFilter = useCallback((newFilters) => {
    setFilters(newFilters);
    setPagination(prev => ({ ...prev, current: 1 }));
  }, []);

  const handleAdd = useCallback((form) => {
    setEditingSupplier(null);
    setModalVisible(true);
    form?.resetFields();
  }, []);

  const handleEdit = useCallback((record, form) => {
    setEditingSupplier(record);
    setModalVisible(true);
    form?.setFieldsValue(record);
  }, []);

  const handleManageMaterials = useCallback((record) => {
    setSelectedSupplier(record);
    setMaterialsModalVisible(true);
  }, []);

  const handleDelete = useCallback(async (id) => {
    try {
      await supplierService.delete(id);
      message.success('Pemasok berhasil dihapus');
      fetchSuppliers();
      fetchStats();
    } catch (error) {
      message.error('Gagal menghapus pemasok');
    }
  }, [fetchSuppliers, fetchStats]);

  const handleModalClose = useCallback(() => {
    setModalVisible(false);
    setEditingSupplier(null);
  }, []);

  const handleMaterialsModalClose = useCallback(() => {
    setMaterialsModalVisible(false);
    setSelectedSupplier(null);
  }, []);

  const handleSubmit = useCallback(async (values) => {
    try {
      if (editingSupplier) {
        await supplierService.update(editingSupplier.id, values);
        message.success('Pemasok berhasil diperbarui');
      } else {
        await supplierService.create(values);
        message.success('Pemasok berhasil dibuat');
      }
      setModalVisible(false);
      setEditingSupplier(null);
      fetchSuppliers();
      fetchStats();
    } catch (error) {
      message.error(editingSupplier ? 'Gagal memperbarui pemasok' : 'Gagal membuat pemasok');
    }
  }, [editingSupplier, fetchSuppliers, fetchStats]);

  const handleToggleStatus = useCallback(async (record) => {
    try {
      const newStatus = record.status === 'active' ? 'inactive' : 'active';
      await supplierService.update(record.id, { status: newStatus });
      message.success(`Status pemasok berhasil diubah ke ${newStatus}`);
      fetchSuppliers();
      fetchStats();
    } catch (error) {
      message.error('Gagal mengubah status pemasok');
    }
  }, [fetchSuppliers, fetchStats]);

  // Initial fetch
  useEffect(() => {
    fetchSuppliers();
    fetchMaterials();
    fetchStats();
  }, []);

  // Refetch when filters change
  useEffect(() => {
    fetchSuppliers();
  }, [pagination.current, pagination.pageSize, filters, searchText]);

  return {
    // State
    suppliers,
    materials,
    loading,
    pagination,
    filters,
    searchText,
    modalVisible,
    materialsModalVisible,
    editingSupplier,
    selectedSupplier,
    stats,
    
    // Setters
    setModalVisible,
    setMaterialsModalVisible,
    
    // Handlers
    handleTableChange,
    handleSearch,
    handleFilter,
    handleAdd,
    handleEdit,
    handleManageMaterials,
    handleDelete,
    handleModalClose,
    handleMaterialsModalClose,
    handleSubmit,
    handleToggleStatus,
    
    // Fetchers
    fetchSuppliers,
    fetchMaterials,
    fetchStats
  };
};

export default useSuppliers;
