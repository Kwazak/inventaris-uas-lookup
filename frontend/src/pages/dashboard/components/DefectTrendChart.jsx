import React, { useState, useEffect, useMemo } from 'react';
import { Card, Select, Space, Row, Col, Statistic } from 'antd';
import { ResponsiveContainer, LineChart, Line, CartesianGrid, XAxis, YAxis, Tooltip, ReferenceLine, Legend, Area, ComposedChart } from 'recharts';

// Map time range to API period (days)
const TIME_RANGE_TO_PERIOD = {
  day: '1',
  week: '7',
  month: '30',
  year: '365'
};

const DefectTrendChart = ({ loading, defectTrendData, refetchDefectTrend }) => {
  const [timeRange, setTimeRange] = useState('month'); // day, week, month, year
  const [selectedCategory, setSelectedCategory] = useState('all');
  
  // Handle both array format and object with trend property
  const trendArray = Array.isArray(defectTrendData) ? defectTrendData : (defectTrendData?.trend || []);
  const categoryOptions = useMemo(() => {
    if (!defectTrendData) return [];

    if (Array.isArray(defectTrendData.categories)) {
      return defectTrendData.categories.filter(Boolean).map(item => String(item));
    }

    if (Array.isArray(defectTrendData.available_categories)) {
      return defectTrendData.available_categories.filter(Boolean).map(item => String(item));
    }

    if (Array.isArray(defectTrendData.trend_by_category)) {
      return defectTrendData.trend_by_category
        .map(item => item?.category || item?.item_type || item?.product_category)
        .filter(Boolean)
        .map(item => String(item));
    }

    if (defectTrendData?.category_breakdown && typeof defectTrendData.category_breakdown === 'object') {
      return Object.keys(defectTrendData.category_breakdown).map(item => String(item));
    }

    const derived = trendArray
      .map(item => item?.category || item?.item_type || item?.product_category)
      .filter(Boolean)
      .map(item => String(item));

    return Array.from(new Set(derived));
  }, [defectTrendData, trendArray]);

  const categorySignature = useMemo(() => categoryOptions.join('|'), [categoryOptions]);

  useEffect(() => {
    if (selectedCategory !== 'all' && !categoryOptions.includes(selectedCategory)) {
      setSelectedCategory('all');
    }
  }, [categorySignature, categoryOptions, selectedCategory]);

  const filteredTrend = useMemo(() => {
    if (selectedCategory === 'all') return trendArray;
    return trendArray.filter(item => {
      const categoryLabel = item?.category || item?.item_type || item?.product_category;
      return String(categoryLabel).toLowerCase() === String(selectedCategory).toLowerCase();
    });
  }, [trendArray, selectedCategory]);

  const sortedTrend = [...filteredTrend].sort((a, b) => {
    const aTime = new Date(a.period).getTime();
    const bTime = new Date(b.period).getTime();
    if (!Number.isNaN(aTime) && !Number.isNaN(bTime)) return aTime - bTime;
    return String(a.period).localeCompare(String(b.period));
  });
  
  // Calculate statistics
  const average = sortedTrend.length > 0
    ? sortedTrend.reduce((sum, item) => sum + (item.defect_rate || 0), 0) / sortedTrend.length
    : 0;

  const variance = sortedTrend.length > 0
    ? sortedTrend.reduce((sum, item) => sum + Math.pow((item.defect_rate || 0) - average, 2), 0) / sortedTrend.length
    : 0;

  const stdDev = Math.sqrt(variance);
  const maxDefectRate = filteredTrend.reduce((max, item) => Math.max(max, item.defect_rate || 0), 0);
  
  // Control limits (UCL = Upper Control Limit, LCL = Lower Control Limit)
  const ucl = average + (2 * stdDev); // Upper bound
  const lcl = Math.max(0, average - (2 * stdDev)); // Lower bound (min 0)
  
  // Target line (industry standard ~2-3%)
  const target = 2.5;

  // Add control limit data to each point
  const dataWithLimits = sortedTrend.map(item => ({
    ...item,
    ucl: ucl,
    lcl: lcl,
    average: average,
    target: target
  }));

  const handleTimeRangeChange = (value) => {
    setTimeRange(value);
    const period = TIME_RANGE_TO_PERIOD[value];
    if (refetchDefectTrend) {
      refetchDefectTrend(selectedCategory, period);
    }
  };

  const handleCategoryChange = (value) => {
    setSelectedCategory(value);
    const period = TIME_RANGE_TO_PERIOD[timeRange];
    if (refetchDefectTrend) {
      refetchDefectTrend(value, period);
    }
  };

  // Check if any point is out of control
  const outOfControl = sortedTrend.filter(item => 
    (item.defect_rate || 0) > ucl || (item.defect_rate || 0) < lcl
  ).length;

  return (
    <Card 
      title="Defect Trend Analysis"
      loading={loading}
      style={{ height: '100%' }}
      extra={
        <Space size="small">
          {categoryOptions.length > 0 && (
            <Select
              value={selectedCategory}
              onChange={handleCategoryChange}
              style={{ minWidth: 160 }}
              size="small"
              options={[{ label: 'Semua Kategori', value: 'all' }, ...categoryOptions.map(option => ({ label: option, value: option }))]}
            />
          )}
          <Select
            value={timeRange}
            onChange={handleTimeRangeChange}
            style={{ width: 110 }}
            size="small"
            options={[
              { label: 'Hari Ini', value: 'day' },
              { label: 'Minggu Ini', value: 'week' },
              { label: 'Bulan Ini', value: 'month' },
              { label: 'Tahun Ini', value: 'year' }
            ]}
          />
        </Space>
      }
    >
      {/* Summary Statistics */}
      <Row gutter={16} style={{ marginBottom: 12 }}>
        <Col span={6}>
          <Statistic 
            title="Rata-rata" 
            value={average.toFixed(2)} 
            suffix="%"
            valueStyle={{ fontSize: 14, color: '#1890ff' }}
          />
        </Col>
        <Col span={6}>
          <Statistic 
            title="Batas Atas (UCL)" 
            value={ucl.toFixed(2)} 
            suffix="%"
            valueStyle={{ fontSize: 14, color: '#ff4d4f' }}
          />
        </Col>
        <Col span={6}>
          <Statistic 
            title="Batas Bawah (LCL)" 
            value={lcl.toFixed(2)} 
            suffix="%"
            valueStyle={{ fontSize: 14, color: '#faad14' }}
          />
        </Col>
        <Col span={6}>
          <Statistic 
            title="Out of Control" 
            value={outOfControl} 
            suffix={`/ ${filteredTrend.length}`}
            valueStyle={{ fontSize: 14, color: outOfControl > 0 ? '#ff4d4f' : '#52c41a' }}
          />
        </Col>
      </Row>

      <ResponsiveContainer width="100%" height={300}>
        <ComposedChart
          data={dataWithLimits}
          margin={{ top: 10, right: 40, left: 0, bottom: 20 }}
        >
          <defs>
            <linearGradient id="controlZone" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#ff4d4f" stopOpacity={0.1}/>
              <stop offset="50%" stopColor="#52c41a" stopOpacity={0.1}/>
              <stop offset="100%" stopColor="#faad14" stopOpacity={0.1}/>
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
          <XAxis 
            dataKey="period" 
            tick={{ fontSize: 10 }}
            angle={-45}
            textAnchor="end"
            height={60}
            stroke="#8c8c8c"
          />
          <YAxis 
            tick={{ fontSize: 10 }}
            stroke="#8c8c8c"
            label={{ value: 'Defect Rate (%)', angle: -90, position: 'insideLeft', style: { fontSize: 10 } }}
            domain={[0, Math.max(ucl + 2, maxDefectRate + 2)]}
          />
          <Tooltip 
            content={({ active, payload }) => {
              if (active && payload && payload.length) {
                const data = payload[0].payload;
                const isOutOfControl = (data.defect_rate || 0) > ucl || (data.defect_rate || 0) < lcl;
                return (
                  <div style={{
                    backgroundColor: 'rgba(255, 255, 255, 0.96)',
                    border: `1px solid ${isOutOfControl ? '#ff4d4f' : '#d9d9d9'}`,
                    borderRadius: '4px',
                    padding: '10px',
                    fontSize: '11px',
                    boxShadow: '0 2px 8px rgba(0,0,0,0.1)'
                  }}>
                    <div style={{ fontWeight: 600, marginBottom: 6 }}>{data.period}</div>
                    <div style={{ marginBottom: 4 }}>
                      Defect Rate: <strong style={{ color: isOutOfControl ? '#ff4d4f' : '#1890ff' }}>
                        {(data.defect_rate || 0).toFixed(2)}%
                      </strong>
                      {isOutOfControl && <span style={{ color: '#ff4d4f', marginLeft: 4 }}>⚠️ Out of Control</span>}
                    </div>
                    <div>Total Defects: <strong>{data.total_defects || 0}</strong></div>
                    <div>Total Inspected: <strong>{data.total_inspected || 0}</strong></div>
                    <hr style={{ margin: '6px 0', border: 'none', borderTop: '1px solid #eee' }} />
                    <div style={{ color: '#999', fontSize: 10 }}>
                      UCL: {ucl.toFixed(2)}% | Avg: {average.toFixed(2)}% | LCL: {lcl.toFixed(2)}%
                    </div>
                  </div>
                );
              }
              return null;
            }}
          />
          <Legend 
            wrapperStyle={{ fontSize: '10px', paddingTop: '5px' }}
            iconType="line"
          />
          
          {/* Upper Control Limit (Batas Atas) */}
          <ReferenceLine 
            y={ucl} 
            stroke="#ff4d4f" 
            strokeDasharray="6 3"
            strokeWidth={1.5}
            label={{ 
              value: `UCL: ${ucl.toFixed(1)}%`, 
              position: 'right',
              fill: '#ff4d4f',
              fontSize: 9
            }}
          />
          
          {/* Average Line */}
          <ReferenceLine 
            y={average} 
            stroke="#52c41a" 
            strokeDasharray="6 3"
            strokeWidth={1.5}
            label={{ 
              value: `Avg: ${average.toFixed(1)}%`, 
              position: 'right',
              fill: '#52c41a',
              fontSize: 9
            }}
          />
          
          {/* Lower Control Limit (Batas Bawah) */}
          <ReferenceLine 
            y={lcl} 
            stroke="#faad14" 
            strokeDasharray="6 3"
            strokeWidth={1.5}
            label={{ 
              value: `LCL: ${lcl.toFixed(1)}%`, 
              position: 'right',
              fill: '#faad14',
              fontSize: 9
            }}
          />
          
          {/* Target Line */}
          <ReferenceLine 
            y={target} 
            stroke="#722ed1" 
            strokeDasharray="3 3"
            strokeWidth={1}
            label={{ 
              value: `Target: ${target}%`, 
              position: 'right',
              fill: '#722ed1',
              fontSize: 9
            }}
          />
          
          {/* Defect Rate Line */}
          <Line 
            type="monotone" 
            dataKey="defect_rate" 
            stroke="#1890ff" 
            strokeWidth={2}
            dot={({ cx, cy, payload, index }) => {
              const isOut = (payload.defect_rate || 0) > ucl || (payload.defect_rate || 0) < lcl;
              return (
                <circle 
                  key={payload?.period || index}
                  cx={cx} 
                  cy={cy} 
                  r={isOut ? 5 : 3} 
                  fill={isOut ? '#ff4d4f' : '#1890ff'}
                  stroke={isOut ? '#ff4d4f' : '#1890ff'}
                  strokeWidth={isOut ? 2 : 1}
                />
              );
            }}
            activeDot={{ r: 6, stroke: '#1890ff', strokeWidth: 2 }}
            name="Defect Rate"
          />
        </ComposedChart>
      </ResponsiveContainer>
      
      {/* Time Range Info */}
      <div style={{ textAlign: 'center', fontSize: 10, color: '#999', marginTop: 8 }}>
        Menampilkan data: {timeRange === 'day' ? 'Hari Ini' : timeRange === 'week' ? 'Minggu Ini' : timeRange === 'month' ? 'Bulan Ini' : 'Tahun Ini'}
      </div>
    </Card>
  );
};

export default DefectTrendChart;
