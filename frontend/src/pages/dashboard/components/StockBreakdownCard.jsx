import React from 'react';
import { Card, Statistic } from 'antd';

const StockBreakdownCard = ({ loading, stockBreakdown, selectedFactory }) => {
  return (
    <Card 
      title="Stok Berdasarkan Jenis" 
      loading={loading} 
      style={{ background: 'transparent', height: '100%' }}
    >
      <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', padding: '10px 0' }}>
        <Card size="small" style={{ background: 'transparent', border: '1px solid #91d5ff' }}>
          <Statistic 
            title={<span style={{ fontSize: '12px', color: '#666' }}>Bahan Baku</span>}
            value={stockBreakdown.materials}
            suffix="unit"
            valueStyle={{ fontSize: '20px', fontWeight: 600, color: '#1890ff' }}
          />
        </Card>
        {selectedFactory === 1 && (
          <Card size="small" style={{ background: 'transparent', border: '1px solid #ffd591' }}>
            <Statistic 
              title={<span style={{ fontSize: '12px', color: '#666' }}>Bahan Setengah Jadi</span>}
              value={stockBreakdown.semiFinished}
              suffix="unit"
              valueStyle={{ fontSize: '20px', fontWeight: 600, color: '#fa8c16' }}
            />
          </Card>
        )}
        <Card size="small" style={{ background: 'transparent', border: '1px solid #b7eb8f' }}>
          <Statistic 
            title={<span style={{ fontSize: '12px', color: '#666' }}>Produk Jadi</span>}
            value={stockBreakdown.products}
            suffix="unit"
            valueStyle={{ fontSize: '20px', fontWeight: 600, color: '#52c41a' }}
          />
        </Card>
      </div>
    </Card>
  );
};

export default StockBreakdownCard;
