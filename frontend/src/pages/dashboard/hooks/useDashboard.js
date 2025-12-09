import { useState, useEffect, useCallback } from 'react';
import { stockService, materialService, productService, purchaseOrderService as poService, salesOrderService as salesService, workOrderService } from '../../../services';
import { useFactory } from '../../../context/FactoryContext';
import api from '../../../services/api';

/**
 * Custom hook for Dashboard data management
 */
const useDashboard = () => {
  const [loading, setLoading] = useState(true);
  const [stockSummary, setStockSummary] = useState({});
  const [lowStockMaterials, setLowStockMaterials] = useState([]);
  const [lowStockProducts, setLowStockProducts] = useState([]);
  const [pendingPOs, setPendingPOs] = useState([]);
  const [pendingSOs, setPendingSOs] = useState([]);
  const [activeWOs, setActiveWOs] = useState([]);
  const [stockByCategory, setStockByCategory] = useState([]);
  const [monthlyTransactions, setMonthlyTransactions] = useState([]);
  const [defectsByCategory, setDefectsByCategory] = useState([]);
  const [defectFilter, setDefectFilter] = useState('all');
  
  const { selectedFactory, factoryInfo } = useFactory();

  // Process stock by category data
  const processStockByCategory = useCallback((stockRes) => {
    const categoryData = [];
    
    // Group materials by category
    const materialCategories = {};
    if (stockRes.data?.materials && stockRes.data.materials.length > 0) {
      stockRes.data.materials.forEach(item => {
        const category = item.category || 'Bahan Baku Lainnya';
        materialCategories[category] = (materialCategories[category] || 0) + parseInt(item.stock || 0);
      });
    }
    
    // Group products by type (sendal/boot)
    const productTypes = {};
    if (stockRes.data?.products && stockRes.data.products.length > 0) {
      stockRes.data.products.forEach(item => {
        const type = item.type === 'sendal' ? 'Sendal' : item.type === 'boot' ? 'Boot' : 'Produk Lainnya';
        productTypes[type] = (productTypes[type] || 0) + parseInt(item.stock || 0);
      });
    }
    
    // Combine materials and products into category data
    Object.keys(materialCategories).forEach(key => {
      categoryData.push({
        name: key,
        value: materialCategories[key]
      });
    });
    
    Object.keys(productTypes).forEach(key => {
      categoryData.push({
        name: key,
        value: productTypes[key]
      });
    });
    
    // If no data, add placeholder
    if (categoryData.length === 0) {
      categoryData.push({ name: 'Tidak Ada Data', value: 0 });
    }
    
    return categoryData;
  }, []);

  // Process defects data for chart
  const processDefectsData = useCallback((defectsData) => {
    if (!defectsData || !Array.isArray(defectsData)) {
      return [];
    }
    
    // Group by defect_type and count frequency
    const defectMap = {};
    defectsData.forEach(d => {
      const type = d.defect_type || 'Lainnya';
      if (!defectMap[type]) {
        defectMap[type] = {
          name: type,
          frequency: 0,
          quantity: 0,
          category: d.defect_category || 'minor',
        };
      }
      defectMap[type].frequency++;
      defectMap[type].quantity += parseFloat(d.quantity || 0);
    });
    
    // Convert to array and sort by frequency
    const sortedDefects = Object.values(defectMap)
      .sort((a, b) => b.frequency - a.frequency)
      .slice(0, 5);
    
    // Add color based on category
    const defectData = sortedDefects.map(item => ({
      ...item,
      color: item.category === 'critical' ? '#ff4d4f' :
             item.category === 'major' ? '#faad14' :
             item.category === 'minor' ? '#1890ff' : '#52c41a'
    }));
    
    // Calculate cumulative percentage
    const total = defectData.reduce((sum, d) => sum + d.frequency, 0);
    let cumulative = 0;
    defectData.forEach(item => {
      cumulative += item.frequency;
      item.cumulative = total > 0 ? (cumulative / total * 100).toFixed(1) : 0;
    });
    
    return defectData;
  }, []);

  // Get monthly transactions mock data
  const getMonthlyTransactionData = useCallback(() => {
    return [
      { month: 'Jan', pembelian: 45000000, penjualan: 35000000 },
      { month: 'Feb', pembelian: 38000000, penjualan: 42000000 },
      { month: 'Mar', pembelian: 52000000, penjualan: 48000000 },
      { month: 'Apr', pembelian: 47000000, penjualan: 51000000 },
      { month: 'Mei', pembelian: 43000000, penjualan: 46000000 },
      { month: 'Jun', pembelian: 49000000, penjualan: 53000000 },
      { month: 'Jul', pembelian: 55000000, penjualan: 58000000 },
      { month: 'Agt', pembelian: 51000000, penjualan: 54000000 },
      { month: 'Sep', pembelian: 48000000, penjualan: 52000000 },
      { month: 'Oct', pembelian: 53000000, penjualan: 57000000 },
      { month: 'Nov', pembelian: 46000000, penjualan: 49000000 },
      { month: 'Des', pembelian: 50000000, penjualan: 55000000 }
    ];
  }, []);

  // Fetch defects data
  const fetchDefects = useCallback(async () => {
    try {
      const defectsRes = await api.get('/qc/defects', { params: { limit: 100 } });
      const defectsData = defectsRes.data?.data?.defects || defectsRes.data?.defects;
      
      if (defectsData && Array.isArray(defectsData)) {
        const processedData = processDefectsData(defectsData);
        setDefectsByCategory(processedData);
      } else {
        setDefectsByCategory([]);
      }
    } catch (error) {
      console.error('Error fetching defects:', error);
      setDefectsByCategory([]);
    }
  }, [processDefectsData]);

  // Main fetch data function
  const fetchData = useCallback(async () => {
    try {
      setLoading(true);
      const params = selectedFactory !== null ? { factory_id: selectedFactory } : {};

      // Fetch stock summary
      const stockRes = await stockService.getStockSummary(params);
      setStockSummary(stockRes.data?.dashboard_summary || {});
      
      // Fetch low stock items
      const lowMatRes = await materialService.getLowStockMaterials(params);
      setLowStockMaterials(lowMatRes.data || []);
      
      const lowProdRes = await productService.getLowStockProducts(params);
      setLowStockProducts(lowProdRes.data || []);
      
      // Fetch pending transactions
      const poRes = await poService.getPurchaseOrders({ ...params, status: 'pending', limit: 5 });
      setPendingPOs(poRes.data || []);
      
      // Only fetch sales orders if factory supports sales
      if (factoryInfo?.capabilities?.can_sell) {
        const soRes = await salesService.getSalesOrders({ ...params, status: 'pending', limit: 5 });
        setPendingSOs(soRes.data || []);
      } else {
        setPendingSOs([]);
      }
      
      const woRes = await workOrderService.getWorkOrders({ ...params, status: 'in_progress', limit: 5 });
      setActiveWOs(woRes.data || []);
      
      // Process stock by category
      const categoryData = processStockByCategory(stockRes);
      setStockByCategory(categoryData);
      
      // Set monthly transactions
      setMonthlyTransactions(getMonthlyTransactionData());
      
      // Fetch defects
      await fetchDefects();
      
    } catch (error) {
      console.error('Error fetching dashboard data:', error);
    } finally {
      setLoading(false);
    }
  }, [selectedFactory, factoryInfo, processStockByCategory, getMonthlyTransactionData, fetchDefects]);

  // Fetch data on mount and when factory changes
  useEffect(() => {
    fetchData();
  }, [fetchData]);

  return {
    loading,
    stockSummary,
    lowStockMaterials,
    lowStockProducts,
    pendingPOs,
    pendingSOs,
    activeWOs,
    stockByCategory,
    monthlyTransactions,
    defectsByCategory,
    defectFilter,
    setDefectFilter,
    selectedFactory,
    factoryInfo,
    fetchData,
    fetchDefects
  };
};

export default useDashboard;
