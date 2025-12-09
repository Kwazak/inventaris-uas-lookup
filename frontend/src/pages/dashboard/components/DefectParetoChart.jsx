import React from 'react';
import { Card, Select, Tag, Empty } from 'antd';
import { ResponsiveContainer, ComposedChart, Bar, Line, CartesianGrid, XAxis, YAxis, Tooltip, Cell } from 'recharts';

const DefectParetoChart = ({ loading, defectsByCategory, defectFilter, setDefectFilter }) => {
  // Map filter value to item_type in API data
  const filterToItemType = (val) => {
    if (val === 'material') return 'material';
    if (val === 'semi_finished') return 'semi_finished';
    if (val === 'finished') return 'product';
    return null; // all
  };

  const itemTypeFilter = filterToItemType(defectFilter);
  const rawDefects = Array.isArray(defectsByCategory) ? defectsByCategory : [];
  const filtered = itemTypeFilter
    ? rawDefects.filter(d => (d.item_type || d.itemType) === itemTypeFilter)
    : rawDefects;

  // Aggregate top 5 by defect_type
  const defectMap = {};
  filtered.forEach(d => {
    const type = d.defect_type || d.defectType || 'Lainnya';
    const category = d.defect_category || d.defectCategory || 'minor';
    if (!defectMap[type]) {
      defectMap[type] = {
        name: type,
        frequency: 0,
        quantity: 0,
        category
      };
    }
    defectMap[type].frequency += 1;
    defectMap[type].quantity += parseFloat(d.quantity || 0);
    // Keep the latest category seen
    defectMap[type].category = category;
  });

  const aggregated = Object.values(defectMap)
    .sort((a, b) => b.frequency - a.frequency)
    .slice(0, 5)
    .map(item => ({
      ...item,
      color: item.category === 'critical' ? '#ff4d4f' :
             item.category === 'major' ? '#faad14' :
             item.category === 'minor' ? '#1890ff' : '#52c41a'
    }));

  const totalFreq = aggregated.reduce((sum, d) => sum + d.frequency, 0);
  let cumulative = 0;
  aggregated.forEach(item => {
    cumulative += item.frequency;
    item.cumulative = totalFreq > 0 ? (cumulative / totalFreq * 100).toFixed(1) : 0;
  });

  const chartData = aggregated;

  return (
    <Card 
      title="Top 5 Defect (Pareto)" 
      loading={loading} 
      style={{ background: 'transparent', height: '100%' }}
      extra={
        <Select
          value={defectFilter}
          onChange={setDefectFilter}
          style={{ width: 150 }}
          size="small"
          options={[
            { label: 'Semua', value: 'all' },
            { label: 'Bahan Baku', value: 'material' },
            { label: 'Semi-Finished', value: 'semi_finished' },
            { label: 'Finished Goods', value: 'finished' }
          ]}
        />
      }
    >
      <ResponsiveContainer width="100%" height={350}>
        {chartData.length > 0 ? (
          <ComposedChart
            data={chartData}
            margin={{ top: 10, right: 30, left: 0, bottom: 20 }}
          >
            <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
            <XAxis 
              dataKey="name" 
              angle={0}
              textAnchor="middle"
              height={50}
              interval={0}
              tick={{ fontSize: 11 }}
              stroke="#8c8c8c"
            />
            <YAxis 
              yAxisId="left"
              tick={{ fontSize: 11 }}
              stroke="#8c8c8c"
              label={{ value: 'Frequency', angle: -90, position: 'insideLeft', style: { fontSize: 11 } }}
            />
            <YAxis 
              yAxisId="right"
              orientation="right"
              tick={{ fontSize: 11 }}
              stroke="#8c8c8c"
              domain={[0, 100]}
              label={{ value: '%', position: 'insideRight', style: { fontSize: 11 } }}
            />
            <Tooltip 
              content={({ active, payload }) => {
                if (active && payload && payload.length) {
                  const data = payload[0].payload;
                  return (
                    <div style={{
                      backgroundColor: 'rgba(255, 255, 255, 0.95)',
                      border: '1px solid #d9d9d9',
                      borderRadius: '4px',
                      padding: '8px',
                      fontSize: '11px'
                    }}>
                      <div style={{ fontWeight: 600, marginBottom: 4 }}>{data.name}</div>
                      <div>Frequency: <strong>{data.frequency}</strong></div>
                      <div>Quantity: <strong>{data.quantity.toLocaleString()}</strong></div>
                      <div>Category: <Tag color={data.color} style={{ fontSize: '10px', margin: 0 }}>{data.category}</Tag></div>
                      <div>Cumulative: <strong>{data.cumulative}%</strong></div>
                    </div>
                  );
                }
                return null;
              }}
            />
            <Bar 
              yAxisId="left"
              dataKey="frequency" 
              fill="#1890ff"
              radius={[4, 4, 0, 0]}
              name="Frequency"
            >
              {chartData.map((entry, index) => (
                <Cell key={`cell-${index}`} fill={entry.color} />
              ))}
            </Bar>
            <Line 
              yAxisId="right"
              type="monotone" 
              dataKey="cumulative" 
              stroke="#ff4d4f" 
              strokeWidth={2}
              dot={{ fill: '#ff4d4f', r: 4 }}
              name="Cumulative %"
            />
          </ComposedChart>
        ) : (
          <div style={{ 
            display: 'flex', 
            alignItems: 'center', 
            justifyContent: 'center', 
            height: '350px',
            color: '#999',
            fontSize: '12px'
          }}>
            Tidak ada data defect
          </div>
        )}
      </ResponsiveContainer>
    </Card>
  );
};

export default DefectParetoChart;
