import React from 'react';
import { Empty } from 'antd';

const EmptyState = ({ title = 'Tidak ada data', description, icon, action }) => (
  <div style={{ padding: '40px 0', textAlign: 'center' }}>
    <Empty 
      image={icon || Empty.PRESENTED_IMAGE_SIMPLE}
      description={<div><div style={{ fontSize: '16px', fontWeight: 500 }}>{title}</div>{description && <div style={{ fontSize: '14px', color: '#666' }}>{description}</div>}</div>}
    >
      {action}
    </Empty>
  </div>
);

export default EmptyState;
