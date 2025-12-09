import { useState, useEffect, useCallback } from 'react';
import { message } from 'antd';
import api from '../../../services/api';
import dayjs from 'dayjs';

/**
 * Custom hook for QC Dashboard data management
 */
const useQCDashboard = () => {
  const [loading, setLoading] = useState(false);
  const [activeTab, setActiveTab] = useState('overview');
  
  // Stats
  const [stats, setStats] = useState({
    iqc: { total: 0, today: 0, passed: 0, failed: 0, passRate: 0 },
    ipqc: { total: 0, today: 0, passed: 0, failed: 0, passRate: 0 },
    fqc: { total: 0, today: 0, passed: 0, failed: 0, passRate: 0 },
    defects: { total: 0, pending: 0, resolved: 0, critical: 0 }
  });

  // Data
  const [inspections, setInspections] = useState([]);
  const [defects, setDefects] = useState([]);
  const [recentActivities, setRecentActivities] = useState([]);
  
  // Filters
  const [dateRange, setDateRange] = useState([]);
  const [itemTypeFilter, setItemTypeFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');

  // Fetch stats
  const fetchStats = useCallback(async () => {
    try {
      const response = await api.get('/qc/inspections');
      const inspectionsData = response.data?.inspections || [];
      
      const today = dayjs().format('YYYY-MM-DD');
      
      // Calculate IQC stats (Incoming - Raw Material)
      const iqcInspections = inspectionsData.filter(i => i.inspection_type === 'incoming' || i.item_type === 'material');
      const iqcToday = iqcInspections.filter(i => dayjs(i.inspection_date).format('YYYY-MM-DD') === today);
      const iqcPassed = iqcInspections.filter(i => i.status === 'completed' && i.approval_status === 'approved');
      
      // Calculate IPQC stats (In-Process - Semi-Finished)
      const ipqcInspections = inspectionsData.filter(i => i.inspection_type === 'in_process' || i.item_type === 'semi_finished');
      const ipqcToday = ipqcInspections.filter(i => dayjs(i.inspection_date).format('YYYY-MM-DD') === today);
      const ipqcPassed = ipqcInspections.filter(i => i.status === 'completed' && i.approval_status === 'approved');
      
      // Calculate FQC stats (Final - Finished Product)
      const fqcInspections = inspectionsData.filter(i => i.inspection_type === 'final' || i.item_type === 'product');
      const fqcToday = fqcInspections.filter(i => dayjs(i.inspection_date).format('YYYY-MM-DD') === today);
      const fqcPassed = fqcInspections.filter(i => i.status === 'completed' && i.approval_status === 'approved');

      // Get defects
      const defectsResponse = await api.get('/qc/defects');
      const defectsData = defectsResponse.data?.defects || [];
      
      setStats({
        iqc: {
          total: iqcInspections.length,
          today: iqcToday.length,
          passed: iqcPassed.length,
          failed: iqcInspections.length - iqcPassed.length,
          passRate: iqcInspections.length > 0 ? ((iqcPassed.length / iqcInspections.length) * 100).toFixed(1) : 0
        },
        ipqc: {
          total: ipqcInspections.length,
          today: ipqcToday.length,
          passed: ipqcPassed.length,
          failed: ipqcInspections.length - ipqcPassed.length,
          passRate: ipqcInspections.length > 0 ? ((ipqcPassed.length / ipqcInspections.length) * 100).toFixed(1) : 0
        },
        fqc: {
          total: fqcInspections.length,
          today: fqcToday.length,
          passed: fqcPassed.length,
          failed: fqcInspections.length - fqcPassed.length,
          passRate: fqcInspections.length > 0 ? ((fqcPassed.length / fqcInspections.length) * 100).toFixed(1) : 0
        },
        defects: {
          total: defectsData.length,
          pending: defectsData.filter(d => d.status === 'pending' || d.status === 'open').length,
          resolved: defectsData.filter(d => d.status === 'resolved' || d.status === 'closed').length,
          critical: defectsData.filter(d => d.severity === 'critical').length
        }
      });
    } catch (error) {
      console.error('Error fetching stats:', error);
    }
  }, []);

  // Fetch inspections
  const fetchInspections = useCallback(async () => {
    try {
      const params = {};
      if (dateRange.length === 2) {
        params.start_date = dateRange[0].format('YYYY-MM-DD');
        params.end_date = dateRange[1].format('YYYY-MM-DD');
      }
      if (itemTypeFilter !== 'all') {
        params.item_type = itemTypeFilter;
      }
      if (statusFilter !== 'all') {
        params.status = statusFilter;
      }

      const response = await api.get('/qc/inspections', { params });
      setInspections(response.data?.inspections || []);
    } catch (error) {
      console.error('Error fetching inspections:', error);
    }
  }, [dateRange, itemTypeFilter, statusFilter]);

  // Fetch defects
  const fetchDefects = useCallback(async () => {
    try {
      const params = {};
      if (dateRange.length === 2) {
        params.start_date = dateRange[0].format('YYYY-MM-DD');
        params.end_date = dateRange[1].format('YYYY-MM-DD');
      }
      if (itemTypeFilter !== 'all') {
        params.item_type = itemTypeFilter;
      }

      const response = await api.get('/qc/defects', { params });
      setDefects(response.data?.defects || []);
    } catch (error) {
      console.error('Error fetching defects:', error);
    }
  }, [dateRange, itemTypeFilter]);

  // Fetch recent activities
  const fetchRecentActivities = useCallback(async () => {
    try {
      const response = await api.get('/qc/inspections', { 
        params: { limit: 10, sort: 'created_at', order: 'desc' }
      });
      setRecentActivities(response.data?.inspections || []);
    } catch (error) {
      console.error('Error fetching activities:', error);
    }
  }, []);

  // Fetch all data
  const fetchAllData = useCallback(async () => {
    setLoading(true);
    try {
      await Promise.all([
        fetchStats(),
        fetchInspections(),
        fetchDefects(),
        fetchRecentActivities()
      ]);
    } catch (error) {
      console.error('Error fetching QC data:', error);
      message.error('Failed to load QC data');
    } finally {
      setLoading(false);
    }
  }, [fetchStats, fetchInspections, fetchDefects, fetchRecentActivities]);

  // Effect for fetching data
  useEffect(() => {
    fetchAllData();
  }, [dateRange, itemTypeFilter, statusFilter]);

  return {
    loading,
    activeTab,
    setActiveTab,
    stats,
    inspections,
    defects,
    recentActivities,
    dateRange,
    setDateRange,
    itemTypeFilter,
    setItemTypeFilter,
    statusFilter,
    setStatusFilter,
    fetchAllData,
    fetchStats,
    fetchInspections,
    fetchDefects,
    fetchRecentActivities
  };
};

export default useQCDashboard;
