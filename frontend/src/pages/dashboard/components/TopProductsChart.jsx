import React from 'react';
import { Card, Empty } from 'antd';
import { ResponsiveContainer, PieChart, Pie, Cell, Tooltip } from 'recharts';

const TopProductsChart = ({ loading, topProducts }) => {
  return (
    <Card 
      title="Produk Terlaris" 
      loading={loading} 
      style={{ background: 'transparent', height: '100%' }}
    >
      <ResponsiveContainer width="100%" height={280}>
        <PieChart>
          <Pie
            data={topProducts}
            cx="50%"
            cy="45%"
            labelLine={true}
            label={({ name, percent }) => `${name.length > 12 ? name.substring(0, 12) + '...' : name} (${(percent * 100).toFixed(0)}%)`}
            outerRadius={80}
            innerRadius={40}
            fill="#8884d8"
            dataKey="value"
            paddingAngle={2}
          >
            {topProducts.map((entry, index) => (
              <Cell key={`cell-${index}`} fill={entry.color} />
            ))}
          </Pie>
          <Tooltip 
            formatter={(value, name) => [`${value} unit`, name]}
            contentStyle={{ 
              backgroundColor: 'rgba(255, 255, 255, 0.95)',
              border: '1px solid #d9d9d9',
              borderRadius: '4px',
              fontSize: '12px'
            }}
          />
        </PieChart>
      </ResponsiveContainer>
      <div style={{ 
        display: 'flex', 
        flexWrap: 'wrap', 
        justifyContent: 'center', 
        gap: '6px',
        padding: '0 8px',
        marginTop: '-10px'
      }}>
        {topProducts.map((entry, index) => (
          <div 
            key={`legend-${index}`}
            style={{ 
              display: 'flex', 
              alignItems: 'center',
              fontSize: '10px',
              padding: '3px 6px',
              backgroundColor: '#f5f5f5',
              borderRadius: '3px'
            }}
          >
            <div style={{ 
              width: '10px', 
              height: '10px', 
              backgroundColor: entry.color,
              marginRight: '4px',
              borderRadius: '2px',
              flexShrink: 0
            }} />
            <span style={{ whiteSpace: 'nowrap' }}>{entry.name}</span>
          </div>
        ))}
      </div>
    </Card>
  );
};

export default TopProductsChart;
