import React, { useMemo } from 'react';
import { Card, Empty, Statistic } from 'antd';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell, LabelList } from 'recharts';

const StockChart = ({ 
  loading,
  title,
  subtitle,
  color = '#1890ff',
  items = []
}) => {
  const chartData = useMemo(() => {
    if (!Array.isArray(items)) return [];

    const baseData = items
      .filter(Boolean)
      .map(item => ({
        name: item.name || item.product_name || item.material_name || 'Tidak diketahui',
        value: Number.parseInt(item.value ?? item.stock ?? item.quantity ?? 0, 10) || 0
      }))
      .sort((a, b) => b.value - a.value)
      .slice(0, 8);

    const total = baseData.reduce((sum, entry) => sum + entry.value, 0);

    return baseData.map(entry => ({
      ...entry,
      shortName: entry.name.length > 12 ? entry.name.substring(0, 12) + '...' : entry.name,
      percentage: total === 0 ? 0 : ((entry.value / total) * 100)
    }));
  }, [items]);

  const totalStock = useMemo(() => chartData.reduce((sum, item) => sum + item.value, 0), [chartData]);

  // Generate gradient colors based on the base color
  const getBarColor = (index) => {
    const opacity = 1 - (index * 0.08);
    return color;
  };

  return (
    <Card 
      title={
        <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <span style={{ fontSize: '14px', fontWeight: 600 }}>{title}</span>
          {subtitle && (
            <span style={{ fontSize: '11px', color: '#999', fontWeight: 400 }}>{subtitle}</span>
          )}
        </div>
      }
      extra={
        <Statistic
          title="Total"
          value={totalStock}
          precision={0}
          valueStyle={{ fontSize: 16, color: color }}
        />
      }
      loading={loading}
      style={{ height: '100%' }}
      styles={{ body: { padding: '12px 8px', height: 'calc(100% - 70px)', display: 'flex', flexDirection: 'column' } }}
    >
      {chartData.length > 0 ? (
        <ResponsiveContainer width="100%" height="100%" minHeight={200}>
          <BarChart 
            data={chartData} 
            layout="vertical" 
            margin={{ top: 5, right: 40, bottom: 5, left: 10 }} 
            barCategoryGap="15%"
          >
            <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" horizontal={true} vertical={false} />
            <XAxis 
              type="number" 
              tick={{ fontSize: 10 }} 
              stroke="#bfbfbf"
              axisLine={{ stroke: '#e8e8e8' }}
              tickLine={false}
              domain={[0, 'auto']}
              tickFormatter={(value) => value >= 1000 ? `${(value/1000).toFixed(0)}k` : value}
            />
            <YAxis 
              type="category" 
              dataKey="shortName" 
              width={100} 
              tick={{ fontSize: 10 }} 
              stroke="#bfbfbf"
              axisLine={false}
              tickLine={false}
            />
            <Tooltip 
              formatter={(value, _, payload) => {
                const percentageValue = Number(payload?.payload?.percentage ?? 0);
                const formattedValue = Number(value || 0).toLocaleString();
                const formattedPercentage = `${percentageValue.toFixed(1)}%`;
                return [`${formattedValue} (${formattedPercentage})`, 'Stok'];
              }}
              labelFormatter={(label, payload) => payload?.[0]?.payload?.name || label}
              contentStyle={{ fontSize: 12, borderRadius: 8, boxShadow: '0 2px 8px rgba(0,0,0,0.15)' }}
            />
            <Bar dataKey="value" radius={[0, 4, 4, 0]} minPointSize={5}>
              {chartData.map((entry, index) => (
                <Cell key={`cell-${index}`} fill={getBarColor(index)} />
              ))}
              <LabelList 
                dataKey="value" 
                position="right" 
                style={{ fontSize: 10, fill: '#666' }}
                formatter={(value) => value >= 1000 ? `${(value/1000).toFixed(1)}k` : value}
              />
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      ) : (
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', flex: 1 }}>
          <Empty description="Tidak ada data stok" image={Empty.PRESENTED_IMAGE_SIMPLE} />
        </div>
      )}
    </Card>
  );
};

export default StockChart;
