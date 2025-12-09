import { useState, useEffect, useCallback } from 'react';
import { message } from 'antd';
import qcService from '../../../services/qcService';
import { materialService } from '../../../services/materialService';
import { productService } from '../../../services/productService';
import api from '../../../services/api';

/**
 * Custom hook for QC Inspections data management
 * Handles fetching, pagination, filtering, and CRUD operations
 */
const useQCInspections = ({ itemType, productType }) => {
  // Data states
  const [inspections, setInspections] = useState([]);
  const [materials, setMaterials] = useState([]);
  const [products, setProducts] = useState([]);
  const [standards, setStandards] = useState([]);
  const [stats, setStats] = useState({
    total: 0,
    pending: 0,
    completed: 0
  });

  // UI states
  const [loading, setLoading] = useState(false);
  const [selectedItemType, setSelectedItemType] = useState('material');
  const [selectedItemId, setSelectedItemId] = useState(null);

  // Pagination & filters
  const [pagination, setPagination] = useState({
    current: 1,
    pageSize: 10,
    total: 0
  });
  const [filters, setFilters] = useState({});
  const [searchText, setSearchText] = useState('');

  // Fetch materials
  const fetchMaterials = useCallback(async () => {
    try {
      const response = await materialService.getAll({ limit: 1000 });
      const materialsData = response?.data || [];
      setMaterials(Array.isArray(materialsData) ? materialsData : []);
    } catch (error) {
      console.error('Error fetching materials:', error);
      message.error('Gagal memuat data material');
      setMaterials([]);
    }
  }, []);

  // Fetch products
  const fetchProducts = useCallback(async () => {
    try {
      const response = await productService.getAll({ limit: 1000 });
      const productsData = response?.data || [];
      setProducts(Array.isArray(productsData) ? productsData : []);
    } catch (error) {
      console.error('Error fetching products:', error);
      message.error('Gagal memuat data product');
      setProducts([]);
    }
  }, []);

  // Fetch standards
  const fetchStandards = useCallback(async () => {
    try {
      const response = await qcService.getAllStandards({ limit: 1000 });
      const standardsData = response.data?.standards || [];
      setStandards(standardsData);
    } catch (error) {
      console.error('Error fetching standards:', error);
    }
  }, []);

  // Fetch standards for specific item
  const fetchStandardsForItem = useCallback(async () => {
    if (!selectedItemId || !selectedItemType) return;
    
    try {
      const response = await qcService.getAllStandards({
        item_type: selectedItemType,
        item_id: selectedItemId,
        limit: 1000
      });
      const standardsData = response.data?.standards || [];
      setStandards(standardsData.filter(s => s.is_active));
    } catch (error) {
      console.error('Error fetching standards for item:', error);
    }
  }, [selectedItemId, selectedItemType]);

  // Fetch inspections
  const fetchInspections = useCallback(async () => {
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

      if (itemType !== 'all') {
        params.item_type = itemType;
      }

      if (productType) {
        params.product_type = productType;
      }

      const response = await qcService.getAllInspections(params);
      const inspectionsData = response?.data?.inspections || response?.inspections || [];
      const paginationData = response?.data?.pagination || response?.pagination || { total: 0 };

      setInspections(inspectionsData);
      setPagination(prev => ({
        ...prev,
        total: paginationData.total || 0
      }));
    } catch (error) {
      console.error('Error fetching inspections:', error);
      message.error('Gagal memuat data inspeksi');
    } finally {
      setLoading(false);
    }
  }, [pagination.current, pagination.pageSize, filters, searchText, itemType, productType]);

  // Fetch statistics
  const fetchStats = useCallback(async () => {
    try {
      const params = {};
      if (itemType && itemType !== 'all') {
        params.item_type = itemType;
      }
      if (productType) {
        params.product_type = productType;
      }

      const response = await qcService.getStatistics(params);
      const data = response?.data || {};
      const byStatus = data.inspectionsByStatus || [];
      
      const pending = byStatus.find(s => s.status === 'pending')?.count || 0;
      const completed = byStatus.find(s => s.status === 'completed')?.count || 0;
      
      setStats({
        total: pending + completed,
        pending: pending,
        completed: completed
      });
    } catch (error) {
      console.error('Error fetching stats:', error);
    }
  }, [itemType, productType]);

  // Delete inspection
  const handleDelete = useCallback(async (id) => {
    try {
      await qcService.deleteInspection(id);
      message.success('Inspeksi berhasil dihapus');
      fetchInspections();
      fetchStats();
    } catch (error) {
      console.error('Error deleting inspection:', error);
      message.error('Gagal menghapus inspeksi');
    }
  }, [fetchInspections, fetchStats]);

  // Approve inspection
  const handleApprove = useCallback(async (id) => {
    try {
      await qcService.approveInspection(id);
      message.success('Inspeksi berhasil disetujui');
      fetchInspections();
    } catch (error) {
      console.error('Error approving inspection:', error);
      message.error('Gagal menyetujui inspeksi');
    }
  }, [fetchInspections]);

  // Fetch defect types for edit
  const fetchDefectTypesForEdit = useCallback(async (type) => {
    try {
      const response = await api.get('/qc/defect-types', {
        params: { item_type: type }
      });
      return response.data?.data || response.data || {};
    } catch (error) {
      console.error('Error fetching defect types:', error);
      return {};
    }
  }, []);

  // Search handler
  const handleSearch = useCallback((value) => {
    setSearchText(value);
    setPagination(prev => ({ ...prev, current: 1 }));
  }, []);

  // Filter change handler
  const handleFilterChange = useCallback((key, value) => {
    setFilters(prev => ({ ...prev, [key]: value }));
    setPagination(prev => ({ ...prev, current: 1 }));
  }, []);

  // Clear filters
  const handleClearFilters = useCallback(() => {
    setFilters({});
    setSearchText('');
    setPagination(prev => ({ ...prev, current: 1 }));
  }, []);

  // Table pagination change
  const handleTableChange = useCallback((newPagination) => {
    setPagination(prev => ({
      ...prev,
      current: newPagination.current,
      pageSize: newPagination.pageSize
    }));
  }, []);

  // Initial data fetch
  useEffect(() => {
    fetchInspections();
    fetchStats();
    fetchMaterials();
    fetchProducts();
    fetchStandards();
  }, [fetchInspections, fetchStats, fetchMaterials, fetchProducts, fetchStandards]);

  // Fetch standards when item changes
  useEffect(() => {
    if (selectedItemId && selectedItemType) {
      fetchStandardsForItem();
    }
  }, [selectedItemId, selectedItemType, fetchStandardsForItem]);

  return {
    // Data
    inspections,
    materials,
    products,
    standards,
    stats,
    
    // UI states
    loading,
    selectedItemType,
    setSelectedItemType,
    selectedItemId,
    setSelectedItemId,
    
    // Pagination & filters
    pagination,
    setPagination,
    filters,
    searchText,
    setSearchText,
    
    // Handlers
    fetchInspections,
    fetchStats,
    handleDelete,
    handleApprove,
    handleSearch,
    handleFilterChange,
    handleClearFilters,
    handleTableChange,
    fetchDefectTypesForEdit
  };
};

export default useQCInspections;
