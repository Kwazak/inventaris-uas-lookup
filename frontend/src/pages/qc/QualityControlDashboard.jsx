import React, { useState, useEffect } from 'react';
import {
  Card,
  Row,
  Col,
  Statistic,
  Button,
  Table,
  Tag,
  Space,
  Tabs,
  Select,
  DatePicker,
  Typography,
  Progress,
  Timeline,
  Badge,
  message,
  Divider
} from 'antd';
import {
  CheckCircle as CheckCircleOutlined,
  Cancel as CloseCircleOutlined,
  Add as PlusOutlined,
  Refresh as ReloadOutlined,
  Science as ExperimentOutlined,
  Inbox as InboxOutlined,
  Build as ToolOutlined,
  Store as ShopOutlined,
  Error as ExclamationCircleOutlined,
  AccessTime as ClockCircleOutlined
} from '@mui/icons-material';
import { useNavigate } from 'react-router-dom';
import api from '../../services/api';
import { formatDateTime } from '../../utils/helpers';
import ExportButton from '../../components/common/ExportButton';
import dayjs from 'dayjs';

const { Title, Text } = Typography;
const { RangePicker } = DatePicker;
const { Option } = Select;

const QualityControlDashboard = () => {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [activeTab, setActiveTab] = useState('overview');
  
  // Stats
  const [stats, setStats] = useState({
    iqc: { total: 0, today: 0, passed: 0, failed: 0, passRate: 0 },
    ipqc: { total: 0, today: 0, passed: 0, failed: 0, passRate: 0 },
    fqc: { total: 0, today: 0, passed: 0, failed: 0, passRate: 0 },
    defects: { total: 0, pending: 0, resolved: 0, critical: 0 }
  });

  // Data
  const [inspections, setInspections] = useState([]);
  const [defects, setDefects] = useState([]);
  const [recentActivities, setRecentActivities] = useState([]);
  
  // Filters
  const [dateRange, setDateRange] = useState([]);
  const [itemTypeFilter, setItemTypeFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');

  useEffect(() => {
    fetchAllData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dateRange, itemTypeFilter, statusFilter]);

  const fetchAllData = async () => {
    setLoading(true);
    try {
      await Promise.all([
        fetchStats(),
        fetchInspections(),
        fetchDefects(),
        fetchRecentActivities()
      ]);
    } catch (error) {
      console.error('Error fetching QC data:', error);
      message.error('Failed to load QC data');
    } finally {
      setLoading(false);
    }
  };

  const fetchStats = async () => {
    try {
      const response = await api.get('/qc/inspections');
      const inspectionsData = response.data?.inspections || [];
      
      const today = dayjs().format('YYYY-MM-DD');
      
      // Calculate IQC stats (Incoming - Raw Material)
      const iqcInspections = inspectionsData.filter(i => i.inspection_type === 'incoming' || i.item_type === 'material');
      const iqcToday = iqcInspections.filter(i => dayjs(i.inspection_date).format('YYYY-MM-DD') === today);
      const iqcPassed = iqcInspections.filter(i => i.status === 'completed' && i.approval_status === 'approved');
      
      // Calculate IPQC stats (In-Process - Semi-Finished)
      const ipqcInspections = inspectionsData.filter(i => i.inspection_type === 'in_process' || i.item_type === 'semi_finished');
      const ipqcToday = ipqcInspections.filter(i => dayjs(i.inspection_date).format('YYYY-MM-DD') === today);
      const ipqcPassed = ipqcInspections.filter(i => i.status === 'completed' && i.approval_status === 'approved');
      
      // Calculate FQC stats (Final - Finished Product)
      const fqcInspections = inspectionsData.filter(i => i.inspection_type === 'final' || i.item_type === 'product');
      const fqcToday = fqcInspections.filter(i => dayjs(i.inspection_date).format('YYYY-MM-DD') === today);
      const fqcPassed = fqcInspections.filter(i => i.status === 'completed' && i.approval_status === 'approved');

      // Get defects
      const defectsResponse = await api.get('/qc/defects');
      const defectsData = defectsResponse.data?.defects || [];
      
      setStats({
        iqc: {
          total: iqcInspections.length,
          today: iqcToday.length,
          passed: iqcPassed.length,
          failed: iqcInspections.length - iqcPassed.length,
          passRate: iqcInspections.length > 0 ? ((iqcPassed.length / iqcInspections.length) * 100).toFixed(1) : 0
        },
        ipqc: {
          total: ipqcInspections.length,
          today: ipqcToday.length,
          passed: ipqcPassed.length,
          failed: ipqcInspections.length - ipqcPassed.length,
          passRate: ipqcInspections.length > 0 ? ((ipqcPassed.length / ipqcInspections.length) * 100).toFixed(1) : 0
        },
        fqc: {
          total: fqcInspections.length,
          today: fqcToday.length,
          passed: fqcPassed.length,
          failed: fqcInspections.length - fqcPassed.length,
          passRate: fqcInspections.length > 0 ? ((fqcPassed.length / fqcInspections.length) * 100).toFixed(1) : 0
        },
        defects: {
          total: defectsData.length,
          pending: defectsData.filter(d => d.status === 'pending' || d.status === 'open').length,
          resolved: defectsData.filter(d => d.status === 'resolved' || d.status === 'closed').length,
          critical: defectsData.filter(d => d.severity === 'critical').length
        }
      });
    } catch (error) {
      console.error('Error fetching stats:', error);
    }
  };

  const fetchInspections = async () => {
    try {
      const params = {};
      if (dateRange.length === 2) {
        params.start_date = dateRange[0].format('YYYY-MM-DD');
        params.end_date = dateRange[1].format('YYYY-MM-DD');
      }
      if (itemTypeFilter !== 'all') {
        params.item_type = itemTypeFilter;
      }
      if (statusFilter !== 'all') {
        params.status = statusFilter;
      }

      const response = await api.get('/qc/inspections', { params });
      setInspections(response.data?.inspections || []);
    } catch (error) {
      console.error('Error fetching inspections:', error);
    }
  };

  const fetchDefects = async () => {
    try {
      const params = {};
      if (dateRange.length === 2) {
        params.start_date = dateRange[0].format('YYYY-MM-DD');
        params.end_date = dateRange[1].format('YYYY-MM-DD');
      }
      if (itemTypeFilter !== 'all') {
        params.item_type = itemTypeFilter;
      }

      const response = await api.get('/qc/defects', { params });
      setDefects(response.data?.defects || []);
    } catch (error) {
      console.error('Error fetching defects:', error);
    }
  };

  const fetchRecentActivities = async () => {
    try {
      const response = await api.get('/qc/inspections', { 
        params: { limit: 10, sort: 'created_at', order: 'desc' }
      });
      setRecentActivities(response.data?.inspections || []);
    } catch (error) {
      console.error('Error fetching activities:', error);
    }
  };

  const getQCTypeTag = (inspection) => {
    if (inspection.inspection_type === 'incoming' || inspection.item_type === 'material') {
      return <Tag color="blue" icon={<InboxOutlined />}>IQC</Tag>;
    } else if (inspection.inspection_type === 'in_process' || inspection.item_type === 'semi_finished') {
      return <Tag color="orange" icon={<ToolOutlined />}>IPQC</Tag>;
    } else {
      return <Tag color="green" icon={<ShopOutlined />}>FQC</Tag>;
    }
  };

  const getItemTypeText = (itemType) => {
    const types = {
      material: 'Raw Material',
      semi_finished: 'Semi-Finished',
      product: 'Finished Product'
    };
    return types[itemType] || itemType;
  };

  const inspectionColumns = [
    {
      title: 'Inspection No.',
      dataIndex: 'inspection_number',
      key: 'inspection_number',
      width: 150,
      fixed: 'left'
    },
    {
      title: 'Type',
      key: 'type',
      width: 100,
      render: (_, record) => getQCTypeTag(record)
    },
    {
      title: 'Item',
      key: 'item',
      width: 200,
      render: (_, record) => (
        <div>
          <div>{record.item_name || record.item?.name || '-'}</div>
          <Text type="secondary" style={{ fontSize: 12 }}>{record.item_sku || record.item?.sku || record.item?.code || ''}</Text>
        </div>
      )
    },
    {
      title: 'Batch/WO',
      dataIndex: 'batch_number',
      key: 'batch_number',
      width: 120
    },
    {
      title: 'Inspected',
      dataIndex: 'quantity_inspected',
      key: 'quantity_inspected',
      width: 100,
      align: 'right'
    },
    {
      title: 'Passed',
      dataIndex: 'quantity_passed',
      key: 'quantity_passed',
      width: 100,
      align: 'right',
      render: (val) => <Text style={{ color: '#52c41a' }}>{val || 0}</Text>
    },
    {
      title: 'Defective',
      dataIndex: 'quantity_failed',
      key: 'quantity_failed',
      width: 100,
      align: 'right',
      render: (val) => val > 0 ? <Text style={{ color: '#ff4d4f' }}>{val}</Text> : 0
    },
    {
      title: 'Status',
      dataIndex: 'status',
      key: 'status',
      width: 100,
      render: (status) => {
        const colors = {
          passed: 'success',
          failed: 'error',
          pending: 'warning',
          partial: 'processing'
        };
        return <Tag color={colors[status]}>{status?.toUpperCase()}</Tag>;
      }
    },
    {
      title: 'Inspector',
      key: 'inspector',
      width: 120,
      render: (_, record) => record.inspector?.full_name || '-'
    },
    {
      title: 'Date',
      dataIndex: 'inspection_date',
      key: 'inspection_date',
      width: 150,
      render: (date) => formatDateTime(date)
    }
  ];

  const defectColumns = [
    {
      title: 'Defect Code',
      dataIndex: 'defect_code',
      key: 'defect_code',
      width: 120
    },
    {
      title: 'Category',
      dataIndex: 'item_type',
      key: 'item_type',
      width: 120,
      render: (type) => {
        const colors = {
          material: 'blue',
          semi_finished: 'orange',
          product: 'green'
        };
        return <Tag color={colors[type]}>{getItemTypeText(type)}</Tag>;
      }
    },
    {
      title: 'Item',
      key: 'item',
      width: 200,
      render: (_, record) => record.item?.name || '-'
    },
    {
      title: 'Description',
      dataIndex: 'description',
      key: 'description',
      width: 250,
      ellipsis: true
    },
    {
      title: 'Severity',
      dataIndex: 'severity',
      key: 'severity',
      width: 100,
      render: (severity) => {
        const colors = {
          critical: 'red',
          major: 'orange',
          minor: 'blue'
        };
        return <Tag color={colors[severity]}>{severity?.toUpperCase()}</Tag>;
      }
    },
    {
      title: 'Quantity',
      dataIndex: 'quantity',
      key: 'quantity',
      width: 100,
      align: 'right'
    },
    {
      title: 'Status',
      dataIndex: 'status',
      key: 'status',
      width: 100,
      render: (status) => {
        const colors = {
          open: 'orange',
          pending: 'warning',
          resolved: 'success',
          closed: 'default'
        };
        return <Tag color={colors[status]}>{status?.toUpperCase()}</Tag>;
      }
    },
    {
      title: 'Reported Date',
      dataIndex: 'created_at',
      key: 'created_at',
      width: 150,
      render: (date) => formatDateTime(date)
    }
  ];

  return (
    <div style={{ padding: '24px' }}>
      <Card>
        <div style={{ marginBottom: 24 }}>
          <Title level={2} style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <ExperimentOutlined style={{ fontSize: 28 }} /> Quality Control Dashboard
          </Title>
          <Text type="secondary">
            Consolidated view of all QC activities - IQC, IPQC, FQC, and Defect Tracking
          </Text>
        </div>

        <Tabs
          activeKey={activeTab}
          onChange={setActiveTab}
          items={[
            {
              key: 'overview',
              label: 'Overview',
              children: (
                <div>
                  {/* QC Type Cards */}
                  <Row gutter={[16, 16]} style={{ marginBottom: 24 }}>
                    <Col xs={24} sm={12} lg={6}>
                      <Card
                        hoverable
                        onClick={() => setActiveTab('inspections')}
                        style={{ cursor: 'pointer' }}
                      >
                        <Statistic
                          title={<>
                            <Space>
                              <InboxOutlined style={{ color: '#1890ff' }} />
                              <span>IQC - Incoming</span>
                            </Space>
                            <div style={{ fontSize: '12px', fontWeight: 'normal', marginTop: '4px' }}>Today / Total Inspections</div>
                          </>}
                          value={stats.iqc.today}
                          suffix={`/ ${stats.iqc.total}`}
                          valueStyle={{ color: '#1890ff' }}
                        />
                        <Divider style={{ margin: '12px 0' }} />
                        <div>
                          <Text type="secondary">Raw Material</Text>
                          <div style={{ marginTop: 8 }}>
                            <Progress
                              percent={parseFloat(stats.iqc.passRate)}
                              size="small"
                              status={stats.iqc.passRate >= 95 ? 'success' : stats.iqc.passRate >= 80 ? 'normal' : 'exception'}
                            />
                          </div>
                          <div style={{ marginTop: 8 }}>
                            <Text style={{ fontSize: 12, display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 4 }}>
                              <span style={{ display: 'inline-flex', alignItems: 'center' }}><CheckCircleOutlined style={{ color: '#52c41a', fontSize: 14, marginRight: 2 }} /> {stats.iqc.passed} Passed</span>
                              {' | '}
                              <span style={{ display: 'inline-flex', alignItems: 'center' }}><CloseCircleOutlined style={{ color: '#ff4d4f', fontSize: 14, marginRight: 2 }} /> {stats.iqc.failed} Failed</span>
                            </Text>
                          </div>
                        </div>
                        <Button
                          type="primary"
                          icon={<PlusOutlined />}
                          style={{ marginTop: 12, width: '100%' }}
                          onClick={(e) => {
                            e.stopPropagation();
                            navigate('/qc/material/inspections');
                          }}
                        >
                          View IQC Inspections
                        </Button>
                      </Card>
                    </Col>

                    <Col xs={24} sm={12} lg={6}>
                      <Card
                        hoverable
                        onClick={() => setActiveTab('inspections')}
                        style={{ cursor: 'pointer' }}
                      >
                        <Statistic
                          title={<>
                            <Space>
                              <ToolOutlined style={{ color: '#fa8c16' }} />
                              <span>IPQC - In-Process</span>
                            </Space>
                            <div style={{ fontSize: '12px', fontWeight: 'normal', marginTop: '4px' }}>Today / Total Inspections</div>
                          </>}
                          value={stats.ipqc.today}
                          suffix={`/ ${stats.ipqc.total}`}
                          valueStyle={{ color: '#fa8c16' }}
                        />
                        <Divider style={{ margin: '12px 0' }} />
                        <div>
                          <Text type="secondary">WIP / Semi-Finished</Text>
                          <div style={{ marginTop: 8 }}>
                            <Progress
                              percent={parseFloat(stats.ipqc.passRate)}
                              size="small"
                              status={stats.ipqc.passRate >= 95 ? 'success' : stats.ipqc.passRate >= 80 ? 'normal' : 'exception'}
                            />
                          </div>
                          <div style={{ marginTop: 8 }}>
                            <Text style={{ fontSize: 12, display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 4 }}>
                              <span style={{ display: 'inline-flex', alignItems: 'center' }}><CheckCircleOutlined style={{ color: '#52c41a', fontSize: 14, marginRight: 2 }} /> {stats.ipqc.passed} Passed</span>
                              {' | '}
                              <span style={{ display: 'inline-flex', alignItems: 'center' }}><CloseCircleOutlined style={{ color: '#ff4d4f', fontSize: 14, marginRight: 2 }} /> {stats.ipqc.failed} Failed</span>
                            </Text>
                          </div>
                        </div>
                        <Button
                          type="primary"
                          icon={<PlusOutlined />}
                          style={{ marginTop: 12, width: '100%', background: '#fa8c16', borderColor: '#fa8c16' }}
                          onClick={(e) => {
                            e.stopPropagation();
                            navigate('/qc/semi-finished/inspections');
                          }}
                        >
                          View IPQC Inspections
                        </Button>
                      </Card>
                    </Col>

                    <Col xs={24} sm={12} lg={6}>
                      <Card
                        hoverable
                        onClick={() => setActiveTab('inspections')}
                        style={{ cursor: 'pointer' }}
                      >
                        <Statistic
                          title={<>
                            <Space>
                              <ShopOutlined style={{ color: '#52c41a' }} />
                              <span>FQC - Final</span>
                            </Space>
                            <div style={{ fontSize: '12px', fontWeight: 'normal', marginTop: '4px' }}>Today / Total Inspections</div>
                          </>}
                          value={stats.fqc.today}
                          suffix={`/ ${stats.fqc.total}`}
                          valueStyle={{ color: '#52c41a' }}
                        />
                        <Divider style={{ margin: '12px 0' }} />
                        <div>
                          <Text type="secondary">Finished Product</Text>
                          <div style={{ marginTop: 8 }}>
                            <Progress
                              percent={parseFloat(stats.fqc.passRate)}
                              size="small"
                              status={stats.fqc.passRate >= 95 ? 'success' : stats.fqc.passRate >= 80 ? 'normal' : 'exception'}
                            />
                          </div>
                          <div style={{ marginTop: 8 }}>
                            <Text style={{ fontSize: 12, display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 4 }}>
                              <span style={{ display: 'inline-flex', alignItems: 'center' }}><CheckCircleOutlined style={{ color: '#52c41a', fontSize: 14, marginRight: 2 }} /> {stats.fqc.passed} Passed</span>
                              {' | '}
                              <span style={{ display: 'inline-flex', alignItems: 'center' }}><CloseCircleOutlined style={{ color: '#ff4d4f', fontSize: 14, marginRight: 2 }} /> {stats.fqc.failed} Failed</span>
                            </Text>
                          </div>
                        </div>
                        <Button
                          type="primary"
                          icon={<PlusOutlined />}
                          style={{ marginTop: 12, width: '100%', background: '#52c41a', borderColor: '#52c41a' }}
                          onClick={(e) => {
                            e.stopPropagation();
                            navigate('/qc/product/inspections');
                          }}
                        >
                          View FQC Inspections
                        </Button>
                      </Card>
                    </Col>

                    <Col xs={24} sm={12} lg={6}>
                      <Card
                        hoverable
                        onClick={() => setActiveTab('defects')}
                        style={{ cursor: 'pointer' }}
                      >
                        <Statistic
                          title={
                            <Space>
                              <ExclamationCircleOutlined style={{ color: '#ff4d4f' }} />
                              <span>Defects & Rejects</span>
                            </Space>
                          }
                          value={stats.defects.total}
                          valueStyle={{ color: '#ff4d4f' }}
                        />
                        <Divider style={{ margin: '12px 0' }} />
                        <div>
                          <Text type="secondary">All Categories</Text>
                          <div style={{ marginTop: 8 }}>
                            <Space direction="vertical" style={{ width: '100%' }} size={4}>
                              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                                <Text style={{ fontSize: 12 }}>Pending:</Text>
                                <Badge count={stats.defects.pending} style={{ backgroundColor: '#faad14' }} />
                              </div>
                              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                                <Text style={{ fontSize: 12 }}>Resolved:</Text>
                                <Badge count={stats.defects.resolved} style={{ backgroundColor: '#52c41a' }} />
                              </div>
                              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                                <Text style={{ fontSize: 12 }}>Critical:</Text>
                                <Badge count={stats.defects.critical} style={{ backgroundColor: '#ff4d4f' }} />
                              </div>
                            </Space>
                          </div>
                        </div>
                        <Button
                          type="primary"
                          danger
                          style={{ marginTop: 12, width: '100%' }}
                          onClick={(e) => {
                            e.stopPropagation();
                            setActiveTab('defects');
                          }}
                        >
                          View All Defects
                        </Button>
                      </Card>
                    </Col>
                  </Row>

                  {/* Recent Activities */}
                  <Card title="📋 Recent QC Activities" style={{ marginTop: 16 }}>
                    <Timeline
                      items={recentActivities.slice(0, 10).map(activity => ({
                        dot: activity.approval_status === 'approved' ? (
                          <CheckCircleOutlined style={{ color: '#52c41a', fontSize: 16 }} />
                        ) : activity.approval_status === 'rejected' ? (
                          <CloseCircleOutlined style={{ color: '#ff4d4f', fontSize: 16 }} />
                        ) : (
                          <ClockCircleOutlined style={{ color: '#faad14', fontSize: 16 }} />
                        ),
                        children: (
                          <div>
                            <Space>
                              {getQCTypeTag(activity)}
                              <Tag color={activity.status === 'completed' ? (activity.approval_status === 'approved' ? 'success' : 'error') : 'warning'}>
                                {activity.status === 'completed' ? (activity.approval_status === 'approved' ? 'LULUS' : 'GAGAL') : 'PENDING'}
                              </Tag>
                            </Space>
                            <div style={{ marginTop: 4 }}>
                              <Text strong>{activity.item_name || activity.item?.name || '-'}</Text>
                              <Text type="secondary" style={{ marginLeft: 8 }}>
                                ({activity.batch_number || 'N/A'})
                              </Text>
                            </div>
                            <Text type="secondary" style={{ fontSize: 12 }}>
                              {formatDateTime(activity.inspection_date)} - {activity.inspector?.full_name || 'Unknown'}
                            </Text>
                          </div>
                        )
                      }))}
                    />
                  </Card>
                </div>
              )
            },
            {
              key: 'inspections',
              label: 'All Inspections',
              children: (
                <div>
                  {/* Filters */}
                  <Row gutter={16} style={{ marginBottom: 16 }}>
                    <Col xs={24} sm={12} md={8}>
                      <Select
                        placeholder="Filter by Category"
                        style={{ width: '100%' }}
                        value={itemTypeFilter}
                        onChange={setItemTypeFilter}
                      >
                        <Option value="all">All Categories</Option>
                        <Option value="material">Raw Material (IQC)</Option>
                        <Option value="semi_finished">Semi-Finished (IPQC)</Option>
                        <Option value="product">Finished Product (FQC)</Option>
                      </Select>
                    </Col>
                    <Col xs={24} sm={12} md={8}>
                      <Select
                        placeholder="Filter by Status"
                        style={{ width: '100%' }}
                        value={statusFilter}
                        onChange={setStatusFilter}
                      >
                        <Option value="all">All Status</Option>
                        <Option value="passed">Passed</Option>
                        <Option value="failed">Failed</Option>
                        <Option value="pending">Pending</Option>
                      </Select>
                    </Col>
                    <Col xs={24} sm={12} md={8}>
                      <RangePicker
                        style={{ width: '100%' }}
                        value={dateRange}
                        onChange={setDateRange}
                      />
                    </Col>
                  </Row>

                  {/* Actions */}
                  <div style={{ marginBottom: 16, display: 'flex', justifyContent: 'space-between' }}>
                    <Space>
                      <Button icon={<ReloadOutlined />} onClick={fetchAllData}>
                        Refresh
                      </Button>
                    </Space>
                    <ExportButton
                      data={inspections.map(insp => ({
                        inspection_no: insp.inspection_number,
                        type: insp.inspection_type,
                        item_type: getItemTypeText(insp.item_type),
                        item_name: insp.item_name || insp.item?.name || '-',
                        batch_no: insp.batch_number,
                        inspected_qty: insp.quantity_inspected,
                        passed_qty: insp.quantity_passed,
                        defective_qty: insp.quantity_failed,
                        status: insp.status,
                        inspector: insp.inspector?.full_name || '-',
                        date: formatDateTime(insp.inspection_date)
                      }))}
                      filename="qc_inspections"
                      title="QC Inspections Report"
                      columns={[
                        { key: 'inspection_no', header: 'Inspection No.' },
                        { key: 'type', header: 'Type' },
                        { key: 'item_type', header: 'Category' },
                        { key: 'item_name', header: 'Item' },
                        { key: 'batch_no', header: 'Batch/WO' },
                        { key: 'inspected_qty', header: 'Inspected' },
                        { key: 'passed_qty', header: 'Passed' },
                        { key: 'defective_qty', header: 'Defective' },
                        { key: 'status', header: 'Status' },
                        { key: 'inspector', header: 'Inspector' },
                        { key: 'date', header: 'Date' }
                      ]}
                      disabled={loading || inspections.length === 0}
                    />
                  </div>

                  <Table
                    columns={inspectionColumns}
                    dataSource={inspections}
                    rowKey="id"
                    loading={loading}
                    scroll={{ x: 1500 }}
                    pagination={{
                      pageSize: 10,
                      showSizeChanger: true,
                      showTotal: (total) => `Total ${total} inspections`
                    }}
                  />
                </div>
              )
            },
            {
              key: 'defects',
              label: 'Defect Log',
              children: (
                <div>
                  {/* Category Filter for Defects */}
                  <Row gutter={16} style={{ marginBottom: 16 }}>
                    <Col xs={24} sm={12} md={8}>
                      <Select
                        placeholder="Filter by Category"
                        style={{ width: '100%' }}
                        value={itemTypeFilter}
                        onChange={setItemTypeFilter}
                      >
                        <Option value="all">All Categories</Option>
                        <Option value="material">Raw Material</Option>
                        <Option value="semi_finished">Semi-Finished</Option>
                        <Option value="product">Finished Product</Option>
                      </Select>
                    </Col>
                  </Row>

                  <div style={{ marginBottom: 16, display: 'flex', justifyContent: 'flex-end' }}>
                    <ExportButton
                      data={defects.map(def => ({
                        defect_code: def.defect_code,
                        category: getItemTypeText(def.item_type),
                        item_name: def.item?.name || '-',
                        description: def.description,
                        severity: def.severity,
                        quantity: def.quantity,
                        status: def.status,
                        date: formatDateTime(def.created_at)
                      }))}
                      filename="qc_defects"
                      title="QC Defects Log"
                      columns={[
                        { key: 'defect_code', header: 'Defect Code' },
                        { key: 'category', header: 'Category' },
                        { key: 'item_name', header: 'Item' },
                        { key: 'description', header: 'Description' },
                        { key: 'severity', header: 'Severity' },
                        { key: 'quantity', header: 'Quantity' },
                        { key: 'status', header: 'Status' },
                        { key: 'date', header: 'Date' }
                      ]}
                      disabled={loading || defects.length === 0}
                    />
                  </div>

                  <Table
                    columns={defectColumns}
                    dataSource={defects}
                    rowKey="id"
                    loading={loading}
                    scroll={{ x: 1400 }}
                    pagination={{
                      pageSize: 10,
                      showSizeChanger: true,
                      showTotal: (total) => `Total ${total} defects`
                    }}
                  />
                </div>
              )
            }
          ]}
        />
      </Card>
    </div>
  );
};

export default QualityControlDashboard;
