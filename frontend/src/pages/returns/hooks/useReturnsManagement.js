import { useState, useCallback, useEffect } from 'react';
import { message } from 'antd';
import api from '../../../services/api';

/**
 * Custom hook for Returns Management
 * Handles supplier returns and inter-factory returns
 */
const useReturnsManagement = (selectedFactory) => {
  // Return to Supplier state
  const [supplierDefects, setSupplierDefects] = useState([]);
  const [loading, setLoading] = useState(false);
  const [stats, setStats] = useState({
    total: 0,
    pending: 0,
    inProgress: 0,
    resolved: 0
  });

  // Returns from F2 state
  const [f2Returns, setF2Returns] = useState([]);
  const [loadingF2, setLoadingF2] = useState(false);
  const [f2Stats, setF2Stats] = useState({
    total: 0,
    pending: 0,
    inProgress: 0,
    completed: 0
  });

  // Fetch supplier returns
  const fetchSupplierReturns = useCallback(async () => {
    console.log('🔍 Fetching supplier returns...');
    setLoading(true);
    try {
      const response = await api.get('/return-to-supplier', {
        params: { limit: 1000 }
      });

      const returns = response.data?.returns || [];
      
      const mapped = returns.map(r => ({
        key: r.id,
        id: r.id,
        return_number: r.return_number,
        material_name: r.material_name,
        material_sku: r.material_sku,
        supplier_name: r.supplier_name,
        quantity: parseFloat(r.quantity),
        reason: r.reason,
        defect_code: r.defect_code,
        status: r.status,
        created_at: r.created_at
      }));

      setSupplierDefects(mapped);
      
      setStats({
        total: mapped.length,
        pending: mapped.filter(x => x.status === 'pending').length,
        inProgress: mapped.filter(x => x.status === 'approved' || x.status === 'shipped').length,
        resolved: mapped.filter(x => x.status === 'resolved' || x.status === 'received_by_supplier').length
      });
    } catch (error) {
      console.error('❌ Error fetching returns:', error);
      message.error('Gagal memuat data return to supplier');
      setSupplierDefects([]);
      setStats({ total: 0, pending: 0, inProgress: 0, resolved: 0 });
    } finally {
      setLoading(false);
    }
  }, []);

  // Fetch F2 returns
  const fetchF2Returns = useCallback(async () => {
    console.log('🔍 Fetching F2 returns...');
    setLoadingF2(true);
    try {
      const response = await api.get('/inter-factory-transfers', {
        params: {
          from_factory: 2,
          to_factory: 1,
          limit: 1000
        }
      });

      const transfers = response.data || [];
      
      const mapped = transfers.map(t => ({
        key: t.id,
        id: t.id,
        transfer_number: t.transfer_number,
        item_type: t.item_type,
        item_id: t.item_id,
        item_name: t.item_name || '-',
        item_sku: t.item_sku || '-',
        quantity: parseFloat(t.quantity),
        unit: t.unit,
        status: t.status,
        request_notes: t.request_notes,
        requested_at: t.requested_at,
        approved_at: t.approved_at,
        shipped_at: t.shipped_at,
        received_at: t.received_at
      }));

      setF2Returns(mapped);
      
      setF2Stats({
        total: mapped.length,
        pending: mapped.filter(x => x.status === 'pending').length,
        inProgress: mapped.filter(x => x.status === 'approved' || x.status === 'shipped').length,
        completed: mapped.filter(x => x.status === 'received').length
      });
    } catch (error) {
      console.error('❌ Error fetching F2 returns:', error);
      message.error('Gagal memuat data return dari F2');
      setF2Returns([]);
      setF2Stats({ total: 0, pending: 0, inProgress: 0, completed: 0 });
    } finally {
      setLoadingF2(false);
    }
  }, []);

  // Approve and ship return
  const approveAndShip = useCallback(async (record) => {
    try {
      await api.post(`/inter-factory-transfers/${record.id}/ship`, {
        shipped_by: 1,
        quantity_shipped: record.quantity
      });
      
      message.success('Return berhasil di-approve dan di-ship!');
      fetchF2Returns();
      return true;
    } catch (error) {
      console.error('Error shipping return:', error);
      message.error(error.response?.data?.message || 'Gagal mengupdate status return');
      return false;
    }
  }, [fetchF2Returns]);

  // Approve supplier return
  const approveSupplierReturn = useCallback(async (record) => {
    try {
      await api.post(`/return-to-supplier/${record.id}/approve`);
      message.success('Return ke supplier berhasil diapprove!');
      fetchSupplierReturns();
      return true;
    } catch (error) {
      console.error('Error approving supplier return:', error);
      message.error(error.response?.data?.message || 'Gagal approve return');
      return false;
    }
  }, [fetchSupplierReturns]);

  // Ship supplier return
  const shipSupplierReturn = useCallback(async (record) => {
    try {
      await api.post(`/return-to-supplier/${record.id}/ship`);
      message.success('Return ke supplier berhasil dikirim!');
      fetchSupplierReturns();
      return true;
    } catch (error) {
      console.error('Error shipping supplier return:', error);
      message.error(error.response?.data?.message || 'Gagal kirim return');
      return false;
    }
  }, [fetchSupplierReturns]);

  // Initial fetch based on factory
  useEffect(() => {
    if (selectedFactory === 1) {
      fetchSupplierReturns();
      fetchF2Returns();
    } else if (selectedFactory === 2) {
      fetchF2Returns();
    }
  }, [selectedFactory, fetchSupplierReturns, fetchF2Returns]);

  return {
    // Supplier returns
    supplierDefects,
    loading,
    stats,
    fetchSupplierReturns,
    approveSupplierReturn,
    shipSupplierReturn,
    
    // F2 returns
    f2Returns,
    loadingF2,
    f2Stats,
    fetchF2Returns,
    approveAndShip
  };
};

export default useReturnsManagement;
