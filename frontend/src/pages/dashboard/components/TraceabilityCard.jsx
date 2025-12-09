import React from 'react';
import { Card, Button, Statistic, Row, Col } from 'antd';
import { SearchOutlined } from '@ant-design/icons';

const TraceabilityCard = ({ loading, totalProducts, totalBatches, onOpenTraceability }) => {
  return (
    <Card 
      title="Product Traceability" 
      loading={loading}
      style={{ height: '100%' }}
      extra={
        <Button 
          type="primary" 
          icon={<SearchOutlined />}
          onClick={onOpenTraceability}
          size="small"
        >
          Search Batch
        </Button>
      }
    >
      <Row gutter={16}>
        <Col span={12}>
          <Statistic
            title="Total Products"
            value={totalProducts}
            valueStyle={{ fontSize: 24, color: '#1890ff' }}
          />
        </Col>
        <Col span={12}>
          <Statistic
            title="Total Batches"
            value={totalBatches}
            valueStyle={{ fontSize: 24, color: '#52c41a' }}
          />
        </Col>
      </Row>
      <div style={{ 
        marginTop: 20, 
        padding: 16, 
        background: 'rgba(0, 0, 0, 0.02)', 
        borderRadius: 8,
        fontSize: 12
      }}>
        <div style={{ marginBottom: 8 }}>
          <strong>Track your product journey:</strong>
        </div>
        <ul style={{ margin: 0, paddingLeft: 20 }}>
          <li>Search by batch number</li>
          <li>View complete material lineage</li>
          <li>Track quality control history</li>
          <li>Analyze production flow</li>
        </ul>
      </div>
    </Card>
  );
};

export default TraceabilityCard;
