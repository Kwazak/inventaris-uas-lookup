import React, { useState, useEffect, useCallback } from 'react';
import {
  Card,
  Row,
  Col,
  Statistic,
  DatePicker,
  Space,
  Spin,
  message,
  Typography
} from 'antd';
import {
  BarChart as BarChartOutlined,
  PieChart as PieChartOutlined,
  ShowChart as LineChartOutlined,
  TrendingUp as RiseOutlined,
  TrendingDown as FallOutlined
} from '@mui/icons-material';
import {
  BarChart,
  Bar,
  PieChart,
  Pie,
  LineChart,
  Line,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer
} from 'recharts';
import dayjs from 'dayjs';
import api from '../../services/api';
import './QCDashboard.css';

const { Title } = Typography;
const { RangePicker } = DatePicker;

const COLORS = ['#FF6B6B', '#4ECDC4', '#45B7D1', '#FFA07A', '#98D8C8', '#F7DC6F'];
const CATEGORY_COLORS = {
  'Dimensional': '#FF6B6B',
  'Visual': '#4ECDC4',
  'Functional': '#45B7D1',
  'Material': '#FFA07A'
};

const QCDashboard = ({ itemType }) => {
  const [loading, setLoading] = useState(false);
  const [dateRange, setDateRange] = useState([
    dayjs().subtract(90, 'days'), // Last 90 days to capture recent data
    dayjs()
  ]);
  const [selectedFactory, setSelectedFactory] = useState(null);
  
  // Dashboard Data
  const [kpiData, setKpiData] = useState({
    totalDefects: 0,
    totalCOPQ: 0,
    passRate: 0,
    trendDirection: 'up'
  });
  const [paretoData, setParetoData] = useState([]);
  const [rootCauseData, setRootCauseData] = useState([]);
  const [copqTrendData, setCopqTrendData] = useState([]);
  const [categoryPerformanceData, setCategoryPerformanceData] = useState([]);

  // Determine dashboard title based on itemType
  const dashboardTitle = itemType === 'material' 
    ? 'QC Dashboard - Bahan Baku' 
    : itemType === 'product' 
    ? 'QC Dashboard - Produk'
    : 'QC Dashboard';

  const fetchDashboardData = useCallback(async (factoryId) => {
    console.log('🚀 fetchDashboardData called with:', { factoryId, itemType });
    
    if (!factoryId) {
      console.warn('⚠️ No factory ID provided, skipping fetch');
      return;
    }
    
    setLoading(true);
    try {
      const [start, end] = dateRange;
      const params = {
        factory_id: factoryId,
        start_date: start.format('YYYY-MM-DD'),
        end_date: end.format('YYYY-MM-DD')
      };

      // Add itemType filter
      if (itemType !== 'all') {
        params.item_type = itemType;
      }

      console.log('📊 Fetching dashboard data with params:', params);

      // Fetch all dashboard data in parallel
      const [kpiRes, paretoRes, rootCauseRes, copqRes, categoryRes] = await Promise.all([
        api.get('/qc/dashboard/kpi', { params }),
        api.get('/qc/dashboard/pareto', { params }),
        api.get('/qc/dashboard/root-cause', { params }),
        api.get('/qc/dashboard/copq-trend', { params }),
        api.get('/qc/dashboard/category-performance', { params })
      ]);

      console.log('📊 Dashboard responses:', {
        kpi: kpiRes.data,
        pareto: paretoRes.data,
        rootCause: rootCauseRes.data,
        copq: copqRes.data,
        category: categoryRes.data
      });

      // Set KPI data
      if (kpiRes.data?.data) {
        setKpiData(kpiRes.data.data);
        console.log('✅ KPI data set:', kpiRes.data.data);
      }

      // Set Pareto data (top 10 defects)
      if (paretoRes.data?.data?.defects) {
        setParetoData(paretoRes.data.data.defects);
        console.log('✅ Pareto data set:', paretoRes.data.data.defects.length, 'defects');
      } else {
        console.warn('⚠️ No Pareto data:', paretoRes.data);
      }

      // Set Root Cause data (6M analysis)
      if (rootCauseRes.data?.data?.rootCauses) {
        setRootCauseData(rootCauseRes.data.data.rootCauses);
        console.log('✅ Root Cause data set:', rootCauseRes.data.data.rootCauses.length, 'causes');
      } else {
        console.warn('⚠️ No Root Cause data:', rootCauseRes.data);
      }

      // Set COPQ Trend data
      if (copqRes.data?.data?.trend) {
        setCopqTrendData(copqRes.data.data.trend);
        console.log('✅ COPQ Trend data set:', copqRes.data.data.trend.length, 'points');
      } else {
        console.warn('⚠️ No COPQ Trend data:', copqRes.data);
      }

      // Set Category Performance data
      if (categoryRes.data?.data?.categories) {
        setCategoryPerformanceData(categoryRes.data.data.categories);
        console.log('✅ Category Performance data set:', categoryRes.data.data.categories.length, 'categories');
      } else {
        console.warn('⚠️ No Category Performance data:', categoryRes.data);
      }

      message.success('Dashboard data loaded successfully');
    } catch (error) {
      console.error('❌ Error fetching dashboard data:', error);
      console.error('Error response:', error.response?.data);
      message.error(`Failed to load dashboard data: ${error.response?.data?.message || error.message}`);
    } finally {
      setLoading(false);
    }
  }, [dateRange, itemType]); // Add dependencies

  useEffect(() => {
    console.log('🔄 useEffect triggered for dashboard, itemType:', itemType);
    let currentFactory = localStorage.getItem('selectedFactoryId');
    console.log('🏭 Selected factory from localStorage:', currentFactory);
    
    if (!currentFactory) {
      // Auto-select factory 1 if none selected
      console.log('🔧 Auto-selecting Factory 1 as default');
      currentFactory = '1';
      localStorage.setItem('selectedFactoryId', '1');
    }
    
    if (currentFactory) {
      setSelectedFactory(parseInt(currentFactory));
      fetchDashboardData(parseInt(currentFactory));
    } else {
      console.warn('⚠️ No factory selected in localStorage');
    }
  }, [fetchDashboardData, itemType]); // Use fetchDashboardData as dependency

  // Debug: Log state changes
  useEffect(() => {
    console.log('📊 Dashboard State:', {
      paretoData: paretoData.length,
      rootCauseData: rootCauseData.length,
      copqTrendData: copqTrendData.length,
      categoryPerformanceData: categoryPerformanceData.length,
      kpiData
    });
  }, [paretoData, rootCauseData, copqTrendData, categoryPerformanceData, kpiData]);

  const handleDateRangeChange = (dates) => {
    if (dates) {
      setDateRange(dates);
      if (selectedFactory) {
        fetchDashboardData(selectedFactory);
      }
    }
  };

  const formatCurrency = (value) => {
    return new Intl.NumberFormat('id-ID', {
      style: 'currency',
      currency: 'IDR',
      minimumFractionDigits: 0
    }).format(value);
  };

  const CustomTooltip = ({ active, payload, label }) => {
    if (active && payload && payload.length) {
      return (
        <div className="custom-tooltip">
          <p className="label">{label}</p>
          {payload.map((entry, index) => (
            <p key={index} style={{ color: entry.color }}>
              {`${entry.name}: ${entry.value}`}
            </p>
          ))}
        </div>
      );
    }
    return null;
  };

  return (
    <div className="qc-dashboard">
      <div className="page-header">
        <Title level={2}>
          <BarChartOutlined /> {dashboardTitle}
        </Title>
        <Space size="large">
          <RangePicker
            value={dateRange}
            onChange={handleDateRangeChange}
            format="YYYY-MM-DD"
            allowClear={false}
          />
        </Space>
      </div>

      <Spin spinning={loading}>
        {/* KPI Cards */}
        <Row gutter={[16, 16]} style={{ marginBottom: 24 }}>
          <Col xs={24} sm={12} lg={6}>
            <Card>
              <Statistic
                title="Total Defects"
                value={kpiData.totalDefects}
                prefix={<BarChartOutlined />}
                valueStyle={{ color: '#FF6B6B' }}
              />
            </Card>
          </Col>
          <Col xs={24} sm={12} lg={6}>
            <Card>
              <Statistic
                title="Total COPQ"
                value={kpiData.totalCOPQ}
                formatter={(value) => formatCurrency(value)}
                prefix={<LineChartOutlined />}
                valueStyle={{ color: '#FFA500' }}
              />
            </Card>
          </Col>
          <Col xs={24} sm={12} lg={6}>
            <Card>
              <Statistic
                title="Pass Rate"
                value={kpiData.passRate}
                suffix="%"
                prefix={
                  kpiData.trendDirection === 'up' ? 
                    <RiseOutlined /> : 
                    <FallOutlined />
                }
                valueStyle={{ 
                  color: kpiData.passRate >= 95 ? '#3f8600' : '#cf1322' 
                }}
              />
            </Card>
          </Col>
          <Col xs={24} sm={12} lg={6}>
            <Card>
              <Statistic
                title="Defect Categories"
                value={categoryPerformanceData.length}
                prefix={<PieChartOutlined />}
                valueStyle={{ color: '#1890ff' }}
              />
            </Card>
          </Col>
        </Row>

        {/* Pareto Chart - Top 10 Defects */}
        <Row gutter={[16, 16]} style={{ marginBottom: 24 }}>
          <Col xs={24} lg={16}>
            <Card 
              title={
                <span>
                  <BarChartOutlined /> Pareto Chart - Top 10 Defects
                </span>
              }
              className="chart-card"
            >
              {paretoData.length > 0 ? (
                <ResponsiveContainer width="100%" height={350}>
                  <BarChart data={paretoData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.1)" />
                    <XAxis 
                      dataKey="defect_name" 
                      angle={-45} 
                      textAnchor="end" 
                      height={120}
                      fontSize={11}
                      stroke="rgba(255,255,255,0.6)"
                    />
                    <YAxis yAxisId="left" stroke="rgba(255,255,255,0.6)" />
                    <YAxis yAxisId="right" orientation="right" stroke="rgba(255,255,255,0.6)" />
                    <Tooltip content={<CustomTooltip />} />
                    <Legend />
                    <Bar 
                      yAxisId="left"
                      dataKey="count" 
                      name="Defect Count" 
                      fill="#FF6B6B"
                    />
                    <Bar 
                      yAxisId="right"
                      dataKey="copq" 
                      name="COPQ (Rp)" 
                      fill="#FFA500"
                    />
                  </BarChart>
                </ResponsiveContainer>
              ) : (
                <div style={{ 
                  height: 350, 
                  display: 'flex', 
                  alignItems: 'center', 
                  justifyContent: 'center',
                  color: 'rgba(255,255,255,0.5)'
                }}>
                  <div style={{ textAlign: 'center' }}>
                    <BarChartOutlined style={{ fontSize: 48, marginBottom: 16 }} />
                    <p>No defect data available</p>
                  </div>
                </div>
              )}
            </Card>
          </Col>

          {/* Root Cause Pie Chart - 6M Analysis */}
          <Col xs={24} lg={8}>
            <Card 
              title={
                <span>
                  <PieChartOutlined /> Root Cause Analysis (6M)
                </span>
              }
              className="chart-card"
            >
              {rootCauseData.length > 0 ? (
                <ResponsiveContainer width="100%" height={350}>
                  <PieChart>
                    <Pie
                      data={rootCauseData}
                      cx="50%"
                      cy="50%"
                      labelLine={false}
                      label={({ name, percent }) => 
                        `${name}: ${(percent * 100).toFixed(0)}%`
                      }
                      outerRadius={100}
                      fill="#8884d8"
                      dataKey="count"
                    >
                      {rootCauseData.map((entry, index) => (
                        <Cell 
                          key={`cell-${index}`} 
                          fill={COLORS[index % COLORS.length]} 
                        />
                      ))}
                    </Pie>
                    <Tooltip />
                  </PieChart>
                </ResponsiveContainer>
              ) : (
                <div style={{ 
                  height: 350, 
                  display: 'flex', 
                  alignItems: 'center', 
                  justifyContent: 'center',
                  color: 'rgba(255,255,255,0.5)'
                }}>
                  <div style={{ textAlign: 'center' }}>
                    <PieChartOutlined style={{ fontSize: 48, marginBottom: 16 }} />
                    <p>No root cause data available</p>
                  </div>
                </div>
              )}
            </Card>
          </Col>
        </Row>

        {/* COPQ Trend & Category Performance */}
        <Row gutter={[16, 16]}>
          <Col xs={24} lg={14}>
            <Card 
              title={
                <span>
                  <LineChartOutlined /> Cost of Poor Quality (COPQ) Trend
                </span>
              }
              className="chart-card"
            >
              {copqTrendData.length > 0 ? (
                <ResponsiveContainer width="100%" height={300}>
                  <LineChart data={copqTrendData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.1)" />
                    <XAxis dataKey="date" stroke="rgba(255,255,255,0.6)" />
                    <YAxis stroke="rgba(255,255,255,0.6)" />
                    <Tooltip 
                      formatter={(value) => formatCurrency(value)}
                      contentStyle={{ 
                        background: 'rgba(0,0,0,0.8)', 
                        border: '1px solid rgba(255,255,255,0.2)' 
                      }}
                    />
                    <Legend />
                    <Line 
                      type="monotone" 
                      dataKey="copq" 
                      name="COPQ" 
                      stroke="#FFA500" 
                      strokeWidth={2}
                      dot={{ r: 4 }}
                      activeDot={{ r: 6 }}
                    />
                    <Line 
                      type="monotone" 
                      dataKey="defect_count" 
                      name="Defect Count" 
                      stroke="#FF6B6B" 
                      strokeWidth={2}
                      dot={{ r: 4 }}
                    />
                  </LineChart>
                </ResponsiveContainer>
              ) : (
                <div style={{ 
                  height: 300, 
                  display: 'flex', 
                  alignItems: 'center', 
                  justifyContent: 'center',
                  color: 'rgba(255,255,255,0.5)'
                }}>
                  <div style={{ textAlign: 'center' }}>
                    <LineChartOutlined style={{ fontSize: 48, marginBottom: 16 }} />
                    <p>No COPQ trend data available</p>
                  </div>
                </div>
              )}
            </Card>
          </Col>

          {/* Category Performance Comparison */}
          <Col xs={24} lg={10}>
            <Card 
              title={
                <span>
                  <PieChartOutlined /> Category Performance
                </span>
              }
              className="chart-card"
            >
              {categoryPerformanceData.length > 0 ? (
                <ResponsiveContainer width="100%" height={300}>
                  <BarChart 
                    data={categoryPerformanceData}
                    layout="horizontal"
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.1)" />
                    <XAxis type="number" stroke="rgba(255,255,255,0.6)" />
                    <YAxis 
                      type="category" 
                      dataKey="category_name" 
                      width={100}
                      stroke="rgba(255,255,255,0.6)"
                    />
                    <Tooltip 
                      contentStyle={{ 
                        background: 'rgba(0,0,0,0.8)', 
                        border: '1px solid rgba(255,255,255,0.2)' 
                      }}
                    />
                    <Legend />
                    <Bar 
                      dataKey="defect_count" 
                      name="Defects" 
                      fill="#FF6B6B"
                    >
                      {categoryPerformanceData.map((entry, index) => (
                        <Cell 
                          key={`cell-${index}`}
                          fill={CATEGORY_COLORS[entry.category_name] || COLORS[index]}
                        />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              ) : (
                <div style={{ 
                  height: 300, 
                  display: 'flex', 
                  alignItems: 'center', 
                  justifyContent: 'center',
                  color: 'rgba(255,255,255,0.5)'
                }}>
                  <div style={{ textAlign: 'center' }}>
                    <BarChartOutlined style={{ fontSize: 48, marginBottom: 16 }} />
                    <p>No category data available</p>
                  </div>
                </div>
              )}
            </Card>
          </Col>
        </Row>
      </Spin>
    </div>
  );
};

export default QCDashboard;
