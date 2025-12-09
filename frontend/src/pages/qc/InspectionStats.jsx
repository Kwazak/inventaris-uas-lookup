import React from 'react';
import { Card, Col, Row, Statistic } from 'antd';
import {
  CheckCircle as CheckCircleOutlined,
  AccessTime as ClockCircleOutlined,
  Cancel as CloseCircleOutlined
} from '@mui/icons-material';

/**
 * InspectionStats Component
 * 
 * Displays QC inspection statistics in card format:
 * - Total inspections
 * - Pending inspections
 * - Passed inspections
 * - Failed inspections
 * 
 * @param {Object} props
 * @param {Object} props.stats - Statistics object containing total, pending, passed, failed counts
 * @returns {JSX.Element}
 */
const InspectionStats = ({ stats }) => {
  return (
    <Row gutter={16} style={{ marginBottom: '24px' }}>
      <Col xs={24} sm={12} md={6}>
        <Card>
          <Statistic
            title="Total Inspeksi"
            value={stats.total || 0}
            prefix={<CheckCircleOutlined />}
            valueStyle={{ color: '#1890ff' }}
          />
        </Card>
      </Col>
      <Col xs={24} sm={12} md={6}>
        <Card>
          <Statistic
            title="Pending"
            value={stats.pending || 0}
            prefix={<ClockCircleOutlined />}
            valueStyle={{ color: '#fa8c16' }}
          />
        </Card>
      </Col>
      <Col xs={24} sm={12} md={6}>
        <Card>
          <Statistic
            title="Passed"
            value={stats.passed || 0}
            prefix={<CheckCircleOutlined />}
            valueStyle={{ color: '#52c41a' }}
          />
        </Card>
      </Col>
      <Col xs={24} sm={12} md={6}>
        <Card>
          <Statistic
            title="Failed"
            value={stats.failed || 0}
            prefix={<CloseCircleOutlined />}
            valueStyle={{ color: '#ff4d4f' }}
          />
        </Card>
      </Col>
    </Row>
  );
};

export default InspectionStats;
