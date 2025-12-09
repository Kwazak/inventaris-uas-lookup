import React from 'react';
import { Card, Select } from 'antd';
import { ResponsiveContainer, AreaChart, Area, CartesianGrid, XAxis, YAxis, Tooltip } from 'recharts';
import { formatCurrency } from '../../../utils/helpers';

const SalesChart = ({ loading, dailySales, salesPeriod, setSalesPeriod }) => {
  return (
    <Card 
      title={
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span>Grafik Penjualan</span>
          <Select
            value={salesPeriod}
            onChange={(value) => setSalesPeriod(value)}
            style={{ width: 120 }}
            size="small"
          >
            <Select.Option value="week">Seminggu</Select.Option>
            <Select.Option value="month">Sebulan</Select.Option>
            <Select.Option value="year">Setahun</Select.Option>
          </Select>
        </div>
      }
      loading={loading} 
      style={{ background: 'transparent', height: '100%' }}
    >
      <ResponsiveContainer width="100%" height={280}>
        <AreaChart data={dailySales}>
          <defs>
            <linearGradient id="colorPenjualan" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor="#1890ff" stopOpacity={0.8}/>
              <stop offset="95%" stopColor="#1890ff" stopOpacity={0.1}/>
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
          <XAxis 
            dataKey="date" 
            tick={{ fontSize: 11 }}
            axisLine={{ stroke: '#d9d9d9' }}
          />
          <YAxis 
            tickFormatter={(value) => formatCurrency(value).replace('Rp ', '')}
            tick={{ fontSize: 10 }}
            axisLine={{ stroke: '#d9d9d9' }}
            width={70}
          />
          <Tooltip 
            formatter={(value) => [formatCurrency(value), 'Penjualan']}
            labelFormatter={(label) => `Periode: ${label}`}
            contentStyle={{ 
              backgroundColor: 'rgba(255, 255, 255, 0.95)',
              border: '1px solid #d9d9d9',
              borderRadius: '4px',
              fontSize: '11px'
            }}
          />
          <Area 
            type="monotone" 
            dataKey="amount" 
            stroke="#1890ff" 
            fillOpacity={1} 
            fill="url(#colorPenjualan)" 
            name="Penjualan"
          />
        </AreaChart>
      </ResponsiveContainer>
    </Card>
  );
};

export default SalesChart;
