import React, { useState, useEffect, useCallback } from 'react';
import { Row, Col, Card, Table, Tag, Typography, Select, Statistic, Input, Button, Modal, Tree, Spin, Alert, Empty } from 'antd';
import { SearchOutlined, ApartmentOutlined, ReloadOutlined } from '@ant-design/icons';
import { Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, ComposedChart, Line, Area, AreaChart, Cell, PieChart, Pie, LineChart, Treemap, ReferenceLine } from 'recharts';
import { stockService, materialService, productService, purchaseOrderService as poService, salesOrderService as salesService, workOrderService } from '../../services';
import { useFactory } from '../../context/FactoryContext';
import { formatCurrency, getStatusColor, getStatusText } from '../../utils/helpers';
import StatCard from '../../components/ui/StatCard';

// Modular Components
import DefectTrendChart from './components/DefectTrendChart';
import SankeyChart from './components/SankeyChart';
import TreemapChart from './components/TreemapChart';
import TraceabilityCard from './components/TraceabilityCard';
import DraggableGrid from './components/DraggableGrid';
import StockChart from './components/StockChart';
import Top5DefectTable from './components/Top5DefectTable';

// Custom Hooks
import { useAnalyticsData } from './hooks/useAnalyticsData';
import { useTraceability } from './hooks/useTraceability';


const { Title } = Typography;

const Dashboard = () => {
  const [loading, setLoading] = useState(true);
  const [stockSummary, setStockSummary] = useState({});
  const [lowStockMaterials, setLowStockMaterials] = useState([]);
  // eslint-disable-next-line no-unused-vars
  const [lowStockProducts, setLowStockProducts] = useState([]);
  const [pendingPOs, setPendingPOs] = useState([]);
  const [pendingSOs, setPendingSOs] = useState([]);
  // eslint-disable-next-line no-unused-vars
  const [activeWOs, setActiveWOs] = useState([]);
  const [stockChartsData, setStockChartsData] = useState({
    materials: [],
    semi: [],
    products: []
  });
  
  // Traceability state
  const [traceabilityModal, setTraceabilityModal] = useState(false);
  const [totalProducts, setTotalProducts] = useState(0);
  const [totalBatches, setTotalBatches] = useState(0);
  const [batchSearchQuery, setBatchSearchQuery] = useState('');
  const [batchSearchResults, setBatchSearchResults] = useState([]);
  const [selectedBatch, setSelectedBatch] = useState(null);
  const [defectTrendPeriod, setDefectTrendPeriod] = useState('30');
  const [defectTrendSummary, setDefectTrendSummary] = useState(null);
  const [sankeyLoading, setSankeyLoading] = useState(false);
  const [sunburstLoading, setSunburstLoading] = useState(false);
  const [defectTrendLoading, setDefectTrendLoading] = useState(false);
  
  // eslint-disable-next-line no-unused-vars
  const { selectedFactory, factoryInfo } = useFactory();

  // Use custom hooks for modular data management
  const { sankeyData, sunburstData, defectTrendData, loading: analyticsLoading, refetch } = useAnalyticsData(selectedFactory);
  const { 
    traceabilityData: traceabilityTree, 
    batchSearchValue, 
    loadingTraceability: traceabilityLoading, 
    setBatchSearchValue,
    searchBatches: searchBatchesFromHook,
    fetchTraceabilityTree,
    resetTraceability 
  } = useTraceability();  // api.js handles dynamic baseURL

  // Local search batches wrapper
  const searchBatches = async (query) => {
    const results = await searchBatchesFromHook(query);
    setBatchSearchResults(results);
  };

  // Analytics data fetch wrappers
  const fetchSankeyData = async () => {
    setSankeyLoading(true);
    await refetch.sankey();
    setSankeyLoading(false);
  };

  const handleRefetchDefectTrend = async (itemType = 'all', period = '30') => {
    setDefectTrendLoading(true);
    await refetch.defectTrend(itemType, period);
    setDefectTrendLoading(false);
  };

  // Update defect trend summary when data changes
  useEffect(() => {
    if (defectTrendData && defectTrendData.summary) {
      setDefectTrendSummary(defectTrendData.summary);
    }
  }, [defectTrendData]);

  // Convert tree to Ant Design Tree format
  const convertToAntTreeData = (node, level = 0) => {
    if (!node) return null;
    
    // Normalize batch_type - backend may return item_type values like 'raw_material', 'semi_finished', 'finished'
    const normalizeBatchType = (type) => {
      if (!type) return 'unknown';
      const t = type.toLowerCase();
      if (t === 'rm' || t === 'raw_material' || t.includes('raw') || t.includes('bahan')) return 'RM';
      if (t === 'semi' || t === 'semi_finished' || t === 'wip' || t.includes('setengah')) return 'SEMI';
      if (t === 'fg' || t === 'finished' || t === 'finished_goods' || t.includes('jadi')) return 'FG';
      return type.toUpperCase().substring(0, 4);
    };
    
    const getTypeColor = (type) => {
      const normalized = normalizeBatchType(type);
      switch (normalized) {
        case 'RM': return '#1890ff';
        case 'SEMI': return '#faad14';
        case 'FG': return '#52c41a';
        case 'WIP': return '#722ed1';
        default: return '#8c8c8c';
      }
    };
    
    const displayType = normalizeBatchType(node.batch_type || node.item_type);
    
    const treeNode = {
      key: node.id || `node-${level}-${Math.random()}`,
      title: (
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          <Tag color={getTypeColor(node.batch_type || node.item_type)}>{displayType}</Tag>
          <span style={{ fontWeight: level === 0 ? 600 : 400 }}>{node.batch_number || 'Unknown Batch'}</span>
          <span style={{ color: '#666', fontSize: 12 }}>- {node.product_name || node.item_name || 'Unknown Product'}</span>
          {node.quantity_used && (
            <Tag color="blue" style={{ marginLeft: 4 }}>Qty: {node.quantity_used}</Tag>
          )}
          {node.current_quantity !== undefined && (
            <Tag color="cyan" style={{ marginLeft: 4 }}>Stok: {node.current_quantity}</Tag>
          )}
        </div>
      ),
      children: []
    };
    
    // Add parents (upstream materials)
    if (node.parents && Array.isArray(node.parents) && node.parents.length > 0) {
      node.parents.forEach((parent, idx) => {
        const parentNode = convertToAntTreeData(parent, level + 1);
        if (parentNode) {
          treeNode.children.push(parentNode);
        }
      });
    }
    
    // Add children (downstream products)
    if (node.children && Array.isArray(node.children) && node.children.length > 0) {
      node.children.forEach((child, idx) => {
        const childNode = convertToAntTreeData(child, level + 1);
        if (childNode) {
          treeNode.children.push(childNode);
        }
      });
    }
    
    return treeNode;
  };

  // Load dashboard data
  useEffect(() => {
    const fetchData = async () => {
      try {
        setLoading(true);
        // Prepare params with factory id when selected
        const params = selectedFactory !== null ? { factory_id: selectedFactory } : {};

        // Fetch stock summary (pass factory param)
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
        
        const pickArray = (...candidates) => {
          for (const candidate of candidates) {
            if (Array.isArray(candidate) && candidate.length > 0) {
              return candidate;
            }
          }
          return [];
        };

        const isSemiProduct = (item = {}) => {
          const label = String(
            item.product_type ||
            item.type ||
            item.category ||
            item.item_type ||
            item.product_category ||
            ''
          ).toLowerCase();
          return label.includes('semi');
        };

        const formatStockItems = (items = []) => items
          .map(entry => {
            const value = Number.parseInt(
              entry.value ?? entry.stock ?? entry.quantity ?? entry.total ?? entry.qty ?? 0,
              10
            ) || 0;

            return {
              id: entry.id,
              name: entry.name || entry.product_name || entry.material_name || entry.item_name || entry.category_name || 'Tidak diketahui',
              value
            };
          });

        const rawMaterialsList = pickArray(
          stockRes.data?.materials,
          stockRes.data?.material_stock,
          stockRes.data?.materialStocks,
          stockRes.data?.materials_stock
        );

        const rawProductsList = pickArray(
          stockRes.data?.products,
          stockRes.data?.product_stock,
          stockRes.data?.productStocks,
          stockRes.data?.finished_products
        );

        const derivedSemiFromProducts = rawProductsList.filter(isSemiProduct);

        const rawSemiList = pickArray(
          stockRes.data?.semi_finished_products,
          stockRes.data?.semi_finished,
          stockRes.data?.semiProducts,
          derivedSemiFromProducts
        );

        const semiSource = rawSemiList.length > 0 ? rawSemiList : derivedSemiFromProducts;
        const finishedSource = rawProductsList.filter(item => !isSemiProduct(item));

        // Prepare formatted data
        const formattedMaterials = formatStockItems(rawMaterialsList);
        const formattedSemi = formatStockItems(semiSource);
        const formattedProducts = formatStockItems(finishedSource);

        // NO dummy data - show empty state if no real data
        setStockChartsData({
          materials: formattedMaterials,
          semi: formattedSemi,
          products: formattedProducts
        });

        // Calculate total products and batches for traceability card
        const totalProd = stockRes.data?.products?.length || 0;
        const totalBatch = stockRes.data?.batches?.length || 0;
        setTotalProducts(totalProd);
        setTotalBatches(totalBatch);
      } catch (error) {
        console.error('Error fetching dashboard data:', error);
        setStockChartsData({ materials: [], semi: [], products: [] });
      } finally {
        setLoading(false);
      }
    };
    
    fetchData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedFactory]);
  
  // Table columns
  const poColumns = [
    {
      title: 'No. PO',
      dataIndex: 'po_number',
      key: 'po_number',
      ellipsis: true,
      width: 120,
    },
    {
      title: 'Pemasok',
      dataIndex: ['Supplier', 'name'],
      key: 'supplier',
      ellipsis: true,
      render: (text) => <span style={{ fontSize: '12px' }}>{text}</span>,
    },
    {
      title: 'Total',
      dataIndex: 'total',
      key: 'total',
      align: 'right',
      width: 110,
      render: (value) => (
        <span style={{ fontSize: '12px', fontWeight: 500 }}>
          {formatCurrency(value)}
        </span>
      ),
    },
    {
      title: 'Status',
      dataIndex: 'status',
      key: 'status',
      align: 'center',
      width: 90,
      render: (value) => (
        <Tag color={getStatusColor(value)} style={{ fontSize: '11px', margin: 0 }}>
          {getStatusText(value)}
        </Tag>
      ),
    },
  ];
  
  const soColumns = [
    {
      title: 'No. SO',
      dataIndex: 'so_number',
      key: 'so_number',
      ellipsis: true,
      width: 120,
    },
    {
      title: 'Pelanggan',
      dataIndex: ['Customer', 'name'],
      key: 'customer',
      ellipsis: true,
      render: (text) => <span style={{ fontSize: '12px' }}>{text}</span>,
    },
    {
      title: 'Total',
      dataIndex: 'total',
      key: 'total',
      align: 'right',
      width: 110,
      render: (value) => (
        <span style={{ fontSize: '12px', fontWeight: 500 }}>
          {formatCurrency(value)}
        </span>
      ),
    },
    {
      title: 'Status',
      dataIndex: 'status',
      key: 'status',
      align: 'center',
      width: 90,
      render: (value) => (
        <Tag color={getStatusColor(value)} style={{ fontSize: '11px', margin: 0 }}>
          {getStatusText(value)}
        </Tag>
      ),
    },
  ];
  
  // eslint-disable-next-line no-unused-vars
  const woColumns = [
    {
      title: 'No. WO',
      dataIndex: 'wo_number',
      key: 'wo_number',
    },
    {
      title: 'Produk',
      dataIndex: ['Product', 'name'],
      key: 'product',
    },
    {
      title: 'Qty Rencana',
      dataIndex: 'quantity_planned',
      key: 'quantity_planned',
    },
    {
      title: 'Status',
      dataIndex: 'status',
      key: 'status',
      render: (value) => (
        <Tag color={getStatusColor(value)}>
          {getStatusText(value)}
        </Tag>
      ),
    },
  ];
  
  return (
    <div>
      <Title level={2}>Dashboard</Title>
      
      {/* Statistic Cards */}
      <Row gutter={[16, 16]} style={{ marginBottom: 24 }}>
        <Col xs={24} sm={12} md={6}>
          <StatCard
            title="Total Bahan Baku"
            value={stockSummary?.total_materials || 0}
            // prefix={<InboxOutlined />}
          />
        </Col>
        <Col xs={24} sm={12} md={6}>
          <StatCard
            title="Total Produk"
            value={stockSummary?.total_products || 0}
            // prefix={<InboxOutlined />}
          />
        </Col>
        <Col xs={24} sm={12} md={6}>
          <StatCard
            title="Stok Menipis"
            value={(stockSummary?.low_stock_materials || 0) + (stockSummary?.low_stock_products || 0)}
            // prefix={<ExclamationCircleOutlined />}
            valueStyle={{ color: '#cf1322' }}
          />
        </Col>
        <Col xs={24} sm={12} md={6}>
          <StatCard
            title="Total Stok"
            value={(stockSummary?.total_material_stock || 0) + (stockSummary?.total_product_stock || 0)}
            // prefix={<ShoppingCartOutlined />}
          />
        </Col>
      </Row>
      
      {/* Customizable Dashboard Grid Layout */}
      <DraggableGrid
        defaultLayout={[
          // Row 1: Stock Charts (1:1:1 equal width)
          { id: 'stock-materials', x: 0, y: 0, width: 33.33, height: 320, minWidth: 25, minHeight: 240 },
          { id: 'stock-semi', x: 33.33, y: 0, width: 33.33, height: 320, minWidth: 25, minHeight: 240 },
          { id: 'stock-products', x: 66.66, y: 0, width: 33.33, height: 320, minWidth: 25, minHeight: 240 },
          
          // Row 2: QC Section (left aligned after stock charts)
          { id: 'defect-distribution', x: 0, y: 344, width: 58, height: 420, minWidth: 40, minHeight: 320 },
          { id: 'top5-defects', x: 58, y: 344, width: 42, height: 420, minWidth: 30, minHeight: 320 },
          
          // Row 3: Material/Product Flow & Defect Trend
          { id: 'material-flow', x: 0, y: 788, width: 55, height: 420, minWidth: 40, minHeight: 320 },
          { id: 'defect-trend', x: 55, y: 788, width: 45, height: 420, minWidth: 40, minHeight: 320 },
          
          // Row 4: Product Traceability
          { id: 'traceability', x: 0, y: 1232, width: 100, height: 360, minWidth: 50, minHeight: 280 }
        ]}
      >
        {/* Stock Charts - 3 columns equal (1:1:1) */}
        <div id="stock-materials">
          <StockChart
            loading={loading}
            title="Grafik Stok Bahan Baku"
            color="#1890ff"
            items={stockChartsData.materials}
          />
        </div>
        
        <div id="stock-semi">
          <StockChart
            loading={loading}
            title="Grafik Stok Setengah Jadi"
            color="#faad14"
            items={stockChartsData.semi}
          />
        </div>
        
        <div id="stock-products">
          <StockChart
            loading={loading}
            title="Grafik Stok Barang Jadi"
            color="#52c41a"
            items={stockChartsData.products}
          />
        </div>
        
        {/* QC Section - 2 columns */}
        <div id="defect-distribution">
          <TreemapChart loading={sunburstLoading} sunburstData={sunburstData} />
        </div>
        
        <div id="top5-defects">
          <Top5DefectTable loading={loading} />
        </div>
        
        {/* Material/Product Flow & Defect Trend - 2 columns */}
        <div id="material-flow">
          <SankeyChart loading={sankeyLoading} sankeyData={sankeyData} />
        </div>
        
        <div id="defect-trend">
          <DefectTrendChart 
            loading={defectTrendLoading}
            defectTrendData={defectTrendData}
            refetchDefectTrend={handleRefetchDefectTrend}
          />
        </div>
        
        {/* Product Traceability - Full width */}
        <div id="traceability">
          <TraceabilityCard
            loading={loading}
            totalProducts={totalProducts}
            totalBatches={totalBatches}
            onOpenTraceability={() => setTraceabilityModal(true)}
          />
        </div>
      </DraggableGrid>

      {/* ==================== ADVANCED ANALYTICS FOR FACTORY 1 ==================== */}
      {selectedFactory === 1 && false && (
        <>
          {/* Sankey Diagram - Material Flow & Losses */}
          <Row gutter={[16, 16]} style={{ marginTop: '24px', marginBottom: '16px' }}>
            <Col xs={24}>
              <Card 
                title={
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span>📊 Alur Material & Kehilangan (Sankey)</span>
                    <Button 
                      size="small" 
                      icon={<ReloadOutlined />} 
                      onClick={fetchSankeyData}
                      loading={sankeyLoading}
                    >
                      Refresh
                    </Button>
                  </div>
                }
                loading={sankeyLoading}
                style={{ background: 'transparent' }}
              >
                {sankeyData && (
                  <>
                    <div style={{ marginBottom: 16 }}>
                      <Alert 
                        type="info" 
                        message={
                          <span>
                            Dari <strong>{sankeyData.summary?.total_input?.toLocaleString()}</strong> unit input, 
                            <strong style={{ color: '#52c41a' }}> {sankeyData.summary?.total_output?.toLocaleString()}</strong> unit terjual 
                            dan <strong style={{ color: '#ff4d4f' }}> {sankeyData.summary?.total_loss?.toLocaleString()}</strong> unit 
                            ({sankeyData.summary?.loss_percentage}%) hilang di sepanjang rantai pasok.
                          </span>
                        }
                        style={{ marginBottom: 16 }}
                      />
                    </div>
                    <ResponsiveContainer width="100%" height={280}>
                      <ComposedChart
                        layout="vertical"
                        data={[
                          { name: 'Bahan Baku Masuk', value: sankeyData.summary?.total_input || 1000, fill: '#1890ff' },
                          { name: 'QC Bahan Baku Pass', value: (sankeyData.summary?.total_input || 1000) - (sankeyData.summary?.breakdown?.qc_material_reject || 50), fill: '#52c41a' },
                          { name: 'Produksi F1', value: (sankeyData.summary?.total_input || 1000) - (sankeyData.summary?.breakdown?.qc_material_reject || 50) - (sankeyData.summary?.breakdown?.production_reject || 80), fill: '#13c2c2' },
                          { name: 'Transfer ke F2', value: (sankeyData.summary?.total_input || 1000) - 130 - (sankeyData.summary?.breakdown?.receiving_qc_reject || 20), fill: '#722ed1' },
                          { name: 'Perakitan F2', value: sankeyData.summary?.total_output + (sankeyData.summary?.breakdown?.customer_returns || 50) || 850, fill: '#faad14' },
                          { name: 'Penjualan Final', value: sankeyData.summary?.total_output || 800, fill: '#52c41a' }
                        ]}
                        margin={{ top: 5, right: 30, left: 100, bottom: 5 }}
                      >
                        <CartesianGrid strokeDasharray="3 3" />
                        <XAxis type="number" tick={{ fontSize: 11 }} />
                        <YAxis dataKey="name" type="category" tick={{ fontSize: 11 }} width={100} />
                        <Tooltip 
                          formatter={(value) => [`${value.toLocaleString()} unit`]}
                          contentStyle={{ fontSize: '12px' }}
                        />
                        <Bar dataKey="value" barSize={25} radius={[0, 4, 4, 0]}>
                          {[
                            { fill: '#1890ff' },
                            { fill: '#52c41a' },
                            { fill: '#13c2c2' },
                            { fill: '#722ed1' },
                            { fill: '#faad14' },
                            { fill: '#52c41a' }
                          ].map((entry, index) => (
                            <Cell key={`cell-${index}`} fill={entry.fill} />
                          ))}
                        </Bar>
                      </ComposedChart>
                    </ResponsiveContainer>
                    <Row gutter={16} style={{ marginTop: 16 }}>
                      <Col span={4}>
                        <Statistic 
                          title="Reject Bahan Baku" 
                          value={sankeyData.summary?.breakdown?.qc_material_reject || 0} 
                          valueStyle={{ color: '#ff4d4f', fontSize: 16 }}
                          suffix="unit"
                        />
                      </Col>
                      <Col span={4}>
                        <Statistic 
                          title="Reject Produksi" 
                          value={sankeyData.summary?.breakdown?.production_reject || 0} 
                          valueStyle={{ color: '#ff4d4f', fontSize: 16 }}
                          suffix="unit"
                        />
                      </Col>
                      <Col span={4}>
                        <Statistic 
                          title="Reject QC Terima" 
                          value={sankeyData.summary?.breakdown?.receiving_qc_reject || 0} 
                          valueStyle={{ color: '#ff4d4f', fontSize: 16 }}
                          suffix="unit"
                        />
                      </Col>
                      <Col span={4}>
                        <Statistic 
                          title="Reject Perakitan" 
                          value={sankeyData.summary?.breakdown?.assembly_reject || 0} 
                          valueStyle={{ color: '#ff4d4f', fontSize: 16 }}
                          suffix="unit"
                        />
                      </Col>
                      <Col span={4}>
                        <Statistic 
                          title="Retur Pelanggan" 
                          value={sankeyData.summary?.breakdown?.customer_returns || 0} 
                          valueStyle={{ color: '#faad14', fontSize: 16 }}
                          suffix="unit"
                        />
                      </Col>
                      <Col span={4}>
                        <Statistic 
                          title="Total Loss" 
                          value={sankeyData.summary?.loss_percentage || 0} 
                          valueStyle={{ color: '#ff4d4f', fontSize: 16 }}
                          suffix="%"
                        />
                      </Col>
                    </Row>
                  </>
                )}
                {!sankeyLoading && !sankeyData && (
                  <Empty 
                    description="Gagal memuat data alur material. Klik Refresh untuk mencoba lagi." 
                    style={{ padding: '40px 0' }}
                  />
                )}
              </Card>
            </Col>
          </Row>

          {/* Sunburst Chart & Traceability Tree */}
          <Row gutter={[16, 16]} style={{ marginBottom: '16px' }}>
            <Col xs={24} lg={12}>
              <Card 
                title="🥧 Hierarki Status Retur (Disposisi)"
                loading={sunburstLoading}
                style={{ background: 'transparent' }}
              >
                {sunburstData?.sunburst?.children && (
                  <>
                    <ResponsiveContainer width="100%" height={300}>
                        <Treemap
                              data={sunburstData.sunburst.children}
                              dataKey="value"
                              aspectRatio={4 / 3}
                              stroke="#fff"
                              content={({ x, y, width, height, name, value, color, depth, index }) => {
                                const minW = 50;
                                const minH = 30;
                                const isParent = depth === 1;
                                const base = color || '#8884d8';
                                const lighten = (hex, amount = 0.15) => {
                                  const h = hex.replace('#', '');
                                  const num = parseInt(h, 16);
                                  const r = (num >> 16) & 255;
                                  const g = (num >> 8) & 255;
                                  const b = num & 255;
                                  const mix = 255;
                                  const blend = (v) => Math.min(255, Math.max(0, Math.round(v * (1 - amount) + mix * amount)));
                                  return `rgb(${blend(r)}, ${blend(g)}, ${blend(b)})`;
                                };
                                const darken = (hex, amount = 0.15) => {
                                  const h = hex.replace('#', '');
                                  const num = parseInt(h, 16);
                                  const r = (num >> 16) & 255;
                                  const g = (num >> 8) & 255;
                                  const b = num & 255;
                                  const mix = 0;
                                  const blend = (v) => Math.min(255, Math.max(0, Math.round(v * (1 - amount) + mix * amount)));
                                  return `rgb(${blend(r)}, ${blend(g)}, ${blend(b)})`;
                                };

                                const fill = isParent ? darken(base, 0.2) : lighten(base, 0.1);
                                const strokeColor = isParent ? '#ffffff' : '#f0f2f5';
                                const strokeWidth = isParent ? 4 : 2;
                                const inset = isParent ? 2 : 4;
                                const rx = x + inset;
                                const ry = y + inset;
                                const rw = Math.max(0, width - inset * 2);
                                const rh = Math.max(0, height - inset * 2);
                                const labelX = isParent ? rx + 10 : rx + rw / 2;
                                const labelY = isParent ? ry + 16 : ry + rh / 2 - 4;
                                const anchor = isParent ? 'start' : 'middle';
                                const titleWeight = isParent ? 600 : 500;
                                const valueWeight = 500;

                                return (
                                  <g>
                                    <rect
                                      x={rx}
                                      y={ry}
                                      width={rw}
                                      height={rh}
                                      style={{
                                        fill,
                                        stroke: strokeColor,
                                        strokeWidth,
                                        opacity: isParent ? 0.9 : 0.82
                                      }}
                                    />
                                    {width > minW && height > minH && (
                                      <>
                                        <text
                                          x={labelX}
                                          y={labelY}
                                          textAnchor={anchor}
                                          fill="#fff"
                                          fontSize={12}
                                          fontWeight={titleWeight}
                                          style={{ textShadow: '1px 1px 2px rgba(0,0,0,0.6)' }}
                                        >
                                          {name}
                                        </text>
                                        <text
                                          x={isParent ? labelX : rx + rw / 2}
                                          y={isParent ? labelY + 12 : ry + rh / 2 + 10}
                                          textAnchor={anchor}
                                          fill="#fff"
                                          fontSize={11}
                                          fontWeight={valueWeight}
                                          style={{ textShadow: '1px 1px 2px rgba(0,0,0,0.6)' }}
                                        >
                                          {value} unit
                                        </text>
                                      </>
                                    )}
                                  </g>
                                );
                              }}
                            >
                        <Tooltip 
                          content={({ payload }) => {
                            if (payload && payload.length > 0) {
                              const data = payload[0].payload;
                              return (
                                <div style={{
                                  backgroundColor: 'rgba(255,255,255,0.95)',
                                  padding: '8px 12px',
                                  border: '1px solid #d9d9d9',
                                  borderRadius: '4px',
                                  fontSize: '12px'
                                }}>
                                  <div style={{ fontWeight: 600 }}>{data.name}</div>
                                  <div>Jumlah: <strong>{data.value}</strong> unit</div>
                                  {data.children && (
                                    <div style={{ marginTop: 4, color: '#666' }}>
                                      Detail: {data.children.map(c => c.name).join(', ')}
                                    </div>
                                  )}
                                </div>
                              );
                            }
                            return null;
                          }}
                        />
                      </Treemap>
                    </ResponsiveContainer>
                    <div style={{ display: 'flex', justifyContent: 'center', gap: 16, marginTop: 12, flexWrap: 'wrap' }}>
                      {sunburstData.sunburst.children.map((item, idx) => (
                        <div key={idx} style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                          <div style={{ width: 14, height: 14, backgroundColor: item.color, borderRadius: 2 }} />
                          <span style={{ fontSize: 12 }}>{item.name}: {item.value}</span>
                        </div>
                      ))}
                    </div>
                  </>
                )}
                {!sunburstLoading && !sunburstData?.sunburst?.children && (
                  <Empty 
                    description="Gagal memuat data disposisi retur. Silakan refresh halaman." 
                    style={{ padding: '40px 0' }}
                  />
                )}
              </Card>
            </Col>
            
            <Col xs={24} lg={12}>
              <Card 
                title={
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span>🌳 Pelacakan Produk (Traceability)</span>
                    <Button 
                      type="primary" 
                      size="small" 
                      icon={<ApartmentOutlined />}
                      onClick={() => setTraceabilityModal(true)}
                    >
                      Buka Pelacakan
                    </Button>
                  </div>
                }
                style={{ background: 'transparent' }}
              >
                <div style={{ textAlign: 'center', padding: '40px 20px', color: '#666' }}>
                  <ApartmentOutlined style={{ fontSize: 48, color: '#1890ff', marginBottom: 16 }} />
                  <p style={{ fontSize: 14, marginBottom: 8 }}>
                    Lacak asal-usul produk jadi hingga ke bahan baku
                  </p>
                  <p style={{ fontSize: 12, color: '#999' }}>
                    Masukkan ID Batch atau nomor produk untuk melihat pohon genealogi lengkap
                  </p>
                  <Button 
                    type="primary" 
                    icon={<SearchOutlined />}
                    onClick={() => setTraceabilityModal(true)}
                    style={{ marginTop: 16 }}
                  >
                    Mulai Pelacakan
                  </Button>
                </div>
              </Card>
            </Col>
          </Row>

          {/* Defect Rate Trend */}
          <Row gutter={[16, 16]} style={{ marginBottom: '16px' }}>
            <Col xs={24}>
              <Card 
                title={
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span>📈 Tren Tingkat Cacat (Defect Rate) - Factory 1</span>
                    <div style={{ display: 'flex', gap: 8 }}>
                      <Select
                        value={defectTrendPeriod}
                        onChange={(value) => {
                          setDefectTrendPeriod(value);
                          handleRefetchDefectTrend('all', value);
                        }}
                        style={{ width: 100 }}
                        size="small"
                      >
                        <Select.Option value="7">7 Hari</Select.Option>
                        <Select.Option value="14">14 Hari</Select.Option>
                        <Select.Option value="30">30 Hari</Select.Option>
                        <Select.Option value="60">60 Hari</Select.Option>
                      </Select>
                      <Button 
                        size="small" 
                        icon={<ReloadOutlined />} 
                        onClick={() => handleRefetchDefectTrend('all', defectTrendPeriod)}
                        loading={defectTrendLoading}
                      />
                    </div>
                  </div>
                }
                loading={defectTrendLoading}
                style={{ background: 'transparent' }}
              >
                {(defectTrendData?.trend || []).length > 0 && (
                  <>
                    <ResponsiveContainer width="100%" height={300}>
                      <LineChart data={defectTrendData?.trend || []} margin={{ top: 20, right: 30, left: 0, bottom: 5 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                        <XAxis 
                          dataKey="period" 
                          tick={{ fontSize: 10 }}
                          angle={-45}
                          textAnchor="end"
                          height={60}
                        />
                        <YAxis 
                          tick={{ fontSize: 11 }}
                          domain={[0, 'dataMax + 5']}
                          label={{ value: 'Defect Rate (%)', angle: -90, position: 'insideLeft', style: { fontSize: 11 } }}
                        />
                        <Tooltip 
                          content={({ active, payload, label }) => {
                            if (active && payload && payload.length) {
                              const data = payload[0].payload;
                              return (
                                <div style={{
                                  backgroundColor: 'rgba(255,255,255,0.95)',
                                  padding: '10px',
                                  border: '1px solid #d9d9d9',
                                  borderRadius: '4px',
                                  fontSize: '12px'
                                }}>
                                  <div style={{ fontWeight: 600, marginBottom: 4 }}>Periode: {label}</div>
                                  <div>Defect Rate: <strong style={{ color: '#ff4d4f' }}>{data.defect_rate}%</strong></div>
                                  <div>Pass Rate: <strong style={{ color: '#52c41a' }}>{data.pass_rate}%</strong></div>
                                  <div>Total Inspeksi: {data.total_inspected}</div>
                                  <div style={{ marginTop: 4, borderTop: '1px solid #eee', paddingTop: 4 }}>
                                    <span style={{ color: '#faad14' }}>UCL: {data.ucl}%</span> | 
                                    <span style={{ color: '#1890ff' }}> Avg: {data.avg}%</span> | 
                                    <span style={{ color: '#52c41a' }}> LCL: {data.lcl}%</span>
                                  </div>
                                </div>
                              );
                            }
                            return null;
                          }}
                        />
                        <ReferenceLine 
                          y={defectTrendSummary?.upper_control_limit || 10} 
                          stroke="#ff4d4f" 
                          strokeDasharray="5 5"
                          label={{ value: 'UCL', position: 'right', fill: '#ff4d4f', fontSize: 10 }}
                        />
                        <ReferenceLine 
                          y={defectTrendSummary?.average_defect_rate || 6} 
                          stroke="#1890ff" 
                          strokeDasharray="3 3"
                          label={{ value: 'AVG', position: 'right', fill: '#1890ff', fontSize: 10 }}
                        />
                        <ReferenceLine 
                          y={defectTrendSummary?.lower_control_limit || 2} 
                          stroke="#52c41a" 
                          strokeDasharray="5 5"
                          label={{ value: 'LCL', position: 'right', fill: '#52c41a', fontSize: 10 }}
                        />
                        <Line 
                          type="monotone" 
                          dataKey="defect_rate" 
                          stroke="#ff4d4f" 
                          strokeWidth={2}
                          dot={{ fill: '#ff4d4f', r: 3 }}
                          activeDot={{ r: 6 }}
                          name="Defect Rate"
                        />
                      </LineChart>
                    </ResponsiveContainer>
                    <Row gutter={16} style={{ marginTop: 16 }}>
                      <Col span={6}>
                        <Statistic 
                          title="Rata-rata Defect Rate" 
                          value={defectTrendSummary?.average_defect_rate || 0}
                          precision={2}
                          suffix="%"
                          valueStyle={{ fontSize: 18 }}
                        />
                      </Col>
                      <Col span={6}>
                        <Statistic 
                          title="Upper Control Limit" 
                          value={defectTrendSummary?.upper_control_limit || 0}
                          precision={2}
                          suffix="%"
                          valueStyle={{ color: '#ff4d4f', fontSize: 18 }}
                        />
                      </Col>
                      <Col span={6}>
                        <Statistic 
                          title="Lower Control Limit" 
                          value={defectTrendSummary?.lower_control_limit || 0}
                          precision={2}
                          suffix="%"
                          valueStyle={{ color: '#52c41a', fontSize: 18 }}
                        />
                      </Col>
                      <Col span={6}>
                        <Statistic 
                          title="Status" 
                          value={
                            ((defectTrendData?.trend || [])[((defectTrendData?.trend || []).length - 1)]?.defect_rate || 0) <= (defectTrendSummary?.upper_control_limit || 10)
                              ? 'Dalam Kendali'
                              : 'Perlu Tindakan'
                          }
                          valueStyle={{ 
                            color: ((defectTrendData?.trend || [])[((defectTrendData?.trend || []).length - 1)]?.defect_rate || 0) <= (defectTrendSummary?.upper_control_limit || 10)
                              ? '#52c41a' 
                              : '#ff4d4f',
                            fontSize: 16
                          }}
                        />
                      </Col>
                    </Row>
                  </>
                )}
                {!defectTrendLoading && (!defectTrendData || !defectTrendData.trend || defectTrendData.trend.length === 0) && (
                  <Empty 
                    description="Gagal memuat data tren defect. Klik tombol refresh untuk mencoba lagi." 
                    style={{ padding: '40px 0' }}
                  />
                )}
              </Card>
            </Col>
          </Row>
        </>
      )}

      {/* Traceability Modal */}
      <Modal
        title={
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <ApartmentOutlined style={{ color: '#1890ff' }} />
            <span>Pelacakan Produk (Product Traceability)</span>
          </div>
        }
        open={traceabilityModal}
        onCancel={() => {
          setTraceabilityModal(false);
          resetTraceability();
          setSelectedBatch(null);
          setBatchSearchQuery('');
          setBatchSearchResults([]);
        }}
        width={800}
        footer={null}
      >
        <div style={{ marginBottom: 16 }}>
          <Input.Search
            placeholder="Cari batch number atau nama produk..."
            value={batchSearchQuery}
            onChange={(e) => {
              setBatchSearchQuery(e.target.value);
              searchBatches(e.target.value);
            }}
            style={{ marginBottom: 12 }}
            allowClear
          />
          
          {batchSearchResults.length > 0 && !selectedBatch && (
            <div style={{ 
              border: '1px solid #d9d9d9', 
              borderRadius: 4, 
              maxHeight: 200, 
              overflow: 'auto',
              marginBottom: 16
            }}>
              {batchSearchResults.map((batch) => (
                <div 
                  key={batch.id}
                  style={{ 
                    padding: '8px 12px', 
                    cursor: 'pointer',
                    borderBottom: '1px solid #f0f0f0',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center'
                  }}
                  onClick={() => {
                    setSelectedBatch(batch);
                    fetchTraceabilityTree(batch.id);
                  }}
                  onMouseEnter={(e) => e.target.style.backgroundColor = '#f5f5f5'}
                  onMouseLeave={(e) => e.target.style.backgroundColor = 'transparent'}
                >
                  <div>
                    {(() => {
                      const type = (batch.batch_type || '').toLowerCase();
                      const isRM = type === 'rm' || type === 'raw_material' || type.includes('raw');
                      const isSemi = type === 'semi' || type === 'semi_finished' || type === 'wip';
                      const isFG = type === 'fg' || type === 'finished' || type === 'finished_goods';
                      const displayType = isRM ? 'RM' : isSemi ? 'SEMI' : isFG ? 'FG' : (batch.batch_type || 'N/A').toUpperCase().substring(0, 4);
                      const color = isRM ? 'blue' : isSemi ? 'orange' : isFG ? 'green' : 'default';
                      return <Tag color={color}>{displayType}</Tag>;
                    })()}
                    <strong>{batch.batch_number}</strong>
                    <span style={{ marginLeft: 8, color: '#666' }}>{batch.product_name}</span>
                  </div>
                  <span style={{ color: '#999', fontSize: 12 }}>{batch.quantity} unit</span>
                </div>
              ))}
            </div>
          )}
          
          {selectedBatch && (
            <Alert
              message={
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span>
                    {(() => {
                      const type = (selectedBatch.batch_type || '').toLowerCase();
                      const isRM = type === 'rm' || type === 'raw_material' || type.includes('raw');
                      const isSemi = type === 'semi' || type === 'semi_finished' || type === 'wip';
                      const isFG = type === 'fg' || type === 'finished' || type === 'finished_goods';
                      const displayType = isRM ? 'RM' : isSemi ? 'SEMI' : isFG ? 'FG' : (selectedBatch.batch_type || 'N/A').toUpperCase().substring(0, 4);
                      const color = isRM ? 'blue' : isSemi ? 'orange' : isFG ? 'green' : 'default';
                      return <Tag color={color}>{displayType}</Tag>;
                    })()}
                    <strong>{selectedBatch.batch_number}</strong> - {selectedBatch.product_name}
                  </span>
                  <Button 
                    size="small" 
                    onClick={() => {
                      setSelectedBatch(null);
                      resetTraceability();
                    }}
                  >
                    Ganti Batch
                  </Button>
                </div>
              }
              type="info"
              style={{ marginBottom: 16 }}
            />
          )}
        </div>
        
        {traceabilityLoading && (
          <div style={{ textAlign: 'center', padding: 40 }}>
            <Spin size="large" />
            <p style={{ marginTop: 16, color: '#666' }}>Memuat pohon genealogi...</p>
          </div>
        )}
        
        {traceabilityTree && !traceabilityLoading && (() => {
          const treeNodeData = convertToAntTreeData(traceabilityTree);
          if (!treeNodeData) {
            return (
              <div style={{ textAlign: 'center', padding: 40, color: '#999' }}>
                <p>Data genealogi tidak dapat ditampilkan.</p>
              </div>
            );
          }
          
          const hasRelations = (treeNodeData.children && treeNodeData.children.length > 0);
          
          return (
            <div style={{ border: '1px solid #d9d9d9', borderRadius: 4, padding: 16 }}>
              <div style={{ marginBottom: 12, color: '#666', fontSize: 12 }}>
                Pohon Genealogi (Parent → Child)
                {!hasRelations && (
                  <span style={{ marginLeft: 8, color: '#faad14' }}>
                    - Batch ini tidak memiliki relasi parent/child
                  </span>
                )}
              </div>
              <Tree
                showLine={{ showLeafIcon: false }}
                defaultExpandAll
                treeData={[treeNodeData]}
                style={{ fontSize: 13 }}
              />
            </div>
          );
        })()}
        
        {!traceabilityTree && !traceabilityLoading && selectedBatch && (
          <div style={{ textAlign: 'center', padding: 40, color: '#999' }}>
            <p>Tidak ada data genealogi untuk batch ini.</p>
          </div>
        )}
        
        {!selectedBatch && batchSearchResults.length === 0 && batchSearchQuery.length >= 2 && (
          <div style={{ textAlign: 'center', padding: 40, color: '#999' }}>
            <p>Tidak ditemukan batch dengan kata kunci tersebut.</p>
          </div>
        )}
      </Modal>
      
      {/* Tables */}
      <Row gutter={[16, 16]}>
        <Col xs={24} md={12} lg={8}>
          <Card 
            title="Stok Menipis - Bahan Baku" 
            size="small"
            styles={{ header: { backgroundColor: 'transparent', fontWeight: 600, fontSize: '14px' } }}
            style={{ background: 'transparent' }}
          >
            <Table
              dataSource={lowStockMaterials.slice(0, 5)}
              rowKey="id"
              pagination={false}
              size="small"
              scroll={{ y: 240, x: 'max-content' }}
              style={{ background: 'transparent' }}
              columns={[
                {
                  title: 'Nama',
                  dataIndex: 'name',
                  key: 'name',
                  ellipsis: true,
                  width: 150,
                  render: (text) => (
                    <span style={{ fontSize: '12px' }}>{text}</span>
                  ),
                },
                {
                  title: 'Stok',
                  dataIndex: 'stock',
                  key: 'stock',
                  align: 'right',
                  width: 60,
                  render: (value) => (
                    <span style={{ color: '#cf1322', fontWeight: 500, fontSize: '12px' }}>{value}</span>
                  ),
                },
                {
                  title: 'Min',
                  dataIndex: 'min_stock',
                  key: 'min_stock',
                  align: 'right',
                  width: 60,
                  render: (value) => (
                    <span style={{ fontSize: '12px' }}>{value}</span>
                  ),
                },
              ]}
              loading={loading}
              locale={{ emptyText: 'Tidak ada data' }}
            />
          </Card>
        </Col>
        <Col xs={24} md={12} lg={8}>
          <Card 
            title="Pesanan Pembelian Pending" 
            size="small"
            styles={{ header: { backgroundColor: 'transparent', fontWeight: 600, fontSize: '14px' } }}
            style={{ background: 'transparent' }}
          >
            <Table
              dataSource={pendingPOs.slice(0, 5)}
              rowKey="id"
              pagination={false}
              size="small"
              scroll={{ y: 240, x: 'max-content' }}
              style={{ background: 'transparent' }}
              columns={poColumns}
              loading={loading}
              locale={{ emptyText: 'Tidak ada data' }}
            />
          </Card>
        </Col>
        <Col xs={24} md={24} lg={8}>
          <Card 
            title="Pesanan Penjualan Pending" 
            size="small"
            styles={{ header: { backgroundColor: 'transparent', fontWeight: 600, fontSize: '14px' } }}
            style={{ background: 'transparent' }}
          >
            <Table
              dataSource={pendingSOs.slice(0, 5)}
              rowKey="id"
              pagination={false}
              size="small"
              scroll={{ y: 240, x: 'max-content' }}
              style={{ background: 'transparent' }}
              columns={soColumns}
              loading={loading}
              locale={{ emptyText: 'Tidak ada data' }}
            />
          </Card>
        </Col>
      </Row>
    </div>
  );
};

export default Dashboard;