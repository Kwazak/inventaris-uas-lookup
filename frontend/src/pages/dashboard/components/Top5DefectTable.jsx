import React, { useState, useEffect, useMemo } from 'react';
import { Card, Empty, Spin } from 'antd';
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid, Cell, LabelList } from 'recharts';
import { LoadingOutlined } from '@ant-design/icons';
import api from '../../../services/api';

const COLORS = ['#ff4d4f', '#fa8c16', '#faad14', '#52c41a', '#1890ff'];

const Top5DefectTable = ({ loading }) => {
  const [data, setData] = useState([]);
  const [loadingData, setLoadingData] = useState(false);

  useEffect(() => {
    fetchTop5Defects();
  }, []);

  const normalizeDefects = (list = []) => {
    if (!Array.isArray(list)) return [];
    
    // Group by defect type and sum counts
    const grouped = {};
    list.forEach(item => {
      const type = item.defect_type || item.name || item.type || 'Tidak diketahui';
      const count = Number(item.total_count ?? item.count ?? item.total ?? item.quantity ?? 1) || 0;
      grouped[type] = (grouped[type] || 0) + count;
    });
    
    return Object.entries(grouped).map(([type, count]) => ({
      defect_type: type,
      total_count: count
    }));
  };

  const fetchTop5Defects = async () => {
    setLoadingData(true);
    try {
      // Try primary endpoint
      const response = await api.get('/qc/defects/top-defects', { params: { limit: 5 } });
      const defects = response.data?.data || response.data || [];
      if (Array.isArray(defects) && defects.length > 0) {
        setData(normalizeDefects(defects));
        return;
      }
    } catch (primaryError) {
      console.log('Primary endpoint failed, trying fallback...');
    }
    
    try {
      // Fallback to general defects endpoint
      const fallbackRes = await api.get('/qc/defects', { params: { limit: 100 } });
      const fallbackDefects = fallbackRes.data?.data?.defects || fallbackRes.data?.defects || fallbackRes.data?.data || [];
      setData(normalizeDefects(fallbackDefects));
    } catch (error) {
      console.error('Error fetching top defects:', error);
      // NO dummy data - show empty state
      setData([]);
    } finally {
      setLoadingData(false);
    }
  };

  const chartData = useMemo(() => {
    const sorted = [...data].sort((a, b) => b.total_count - a.total_count).slice(0, 5);
    const total = sorted.reduce((sum, item) => sum + item.total_count, 0);
    return sorted.map(item => ({
      name: item.defect_type,
      shortName: item.defect_type.length > 15 ? item.defect_type.substring(0, 15) + '...' : item.defect_type,
      value: item.total_count,
      percentage: total > 0 ? (item.total_count / total) * 100 : 0
    }));
  }, [data]);

  const isLoading = loading || loadingData;

  return (
    <Card 
      title={<span style={{ fontWeight: 600 }}>Top 5 Defect</span>}
      loading={isLoading}
      style={{ height: '100%' }}
      styles={{ body: { padding: '12px 8px', height: 'calc(100% - 57px)', display: 'flex', flexDirection: 'column' } }}
    >
      {chartData.length > 0 ? (
        <ResponsiveContainer width="100%" height="100%" minHeight={250}>
          <BarChart 
            data={chartData} 
            layout="vertical" 
            margin={{ top: 10, right: 50, bottom: 10, left: 10 }} 
            barCategoryGap="20%"
          >
            <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" horizontal={true} vertical={false} />
            <XAxis 
              type="number" 
              tick={{ fontSize: 10 }} 
              stroke="#bfbfbf"
              axisLine={{ stroke: '#e8e8e8' }}
              tickLine={false}
              domain={[0, 'auto']}
            />
            <YAxis 
              type="category" 
              dataKey="shortName" 
              width={110} 
              tick={{ fontSize: 10 }} 
              stroke="#bfbfbf"
              axisLine={false}
              tickLine={false}
            />
            <Tooltip 
              formatter={(value, _, payload) => {
                const pct = payload?.payload?.percentage || 0;
                return [`${value.toLocaleString()} (${pct.toFixed(1)}%)`, 'Jumlah'];
              }}
              labelFormatter={(label, payload) => payload?.[0]?.payload?.name || label}
              contentStyle={{ fontSize: 12, borderRadius: 8, boxShadow: '0 2px 8px rgba(0,0,0,0.15)' }}
            />
            <Bar dataKey="value" radius={[0, 4, 4, 0]} minPointSize={8}>
              {chartData.map((entry, index) => (
                <Cell key={`cell-${entry.name}-${index}`} fill={COLORS[index % COLORS.length]} />
              ))}
              <LabelList 
                dataKey="value" 
                position="right" 
                style={{ fontSize: 10, fill: '#666', fontWeight: 500 }}
              />
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      ) : (
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', flex: 1 }}>
          <Empty description="Tidak ada data defect" image={Empty.PRESENTED_IMAGE_SIMPLE} />
        </div>
      )}
    </Card>
  );
};

export default Top5DefectTable;
