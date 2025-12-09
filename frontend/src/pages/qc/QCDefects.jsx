import React, { useState, useEffect, useCallback } from 'react';
import { 
  Card, Table, Tag, Space, Row, Col, Statistic, message, Input, Select, 
  Button, Modal, Descriptions, Image 
} from 'antd';
import { 
  Search as SearchOutlined, Error as ExclamationCircleOutlined, Warning as WarningOutlined, 
  Info as InfoCircleOutlined, Visibility as EyeOutlined, Image as PictureOutlined 
} from '@mui/icons-material';
import api from '../../services/api';
import dayjs from 'dayjs';

const { Option } = Select;
const { Search } = Input;

const QCDefects = ({ itemType = 'all' }) => {
  const [defects, setDefects] = useState([]);
  const [loading, setLoading] = useState(false);
  const [searchText, setSearchText] = useState('');
  const [filterCategory, setFilterCategory] = useState('all');
  const [selectedDefect, setSelectedDefect] = useState(null);
  const [detailVisible, setDetailVisible] = useState(false);
  const [stats, setStats] = useState({
    total: 0,
    critical: 0,
    major: 0,
    minor: 0
  });

  // Get base URL from api instance
  const getImageBaseUrl = () => {
    const selectedFactoryId = localStorage.getItem('selectedFactoryId');
    const port = selectedFactoryId === '2' ? '5002' : '5001';
    return `http://localhost:${port}`;
  };

  const fetchDefects = useCallback(async () => {
    setLoading(true);
    try {
      const response = await api.get('/qc/defects', {
        params: {
          limit: 1000,
          page: 1
        }
      });
      
      const defectList = response.data?.data?.defects || response.data?.defects || [];
      setDefects(defectList);
      
      // Calculate stats
      const critical = defectList.filter(d => d.defect_category === 'critical').length;
      const major = defectList.filter(d => d.defect_category === 'major').length;
      const minor = defectList.filter(d => d.defect_category === 'minor').length;
      
      setStats({
        total: defectList.length,
        critical,
        major,
        minor
      });
    } catch (error) {
      console.error('Error fetching defects:', error);
      message.error('Gagal memuat data defect');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchDefects();
  }, [fetchDefects]);

  const getSeverityColor = (category) => {
    switch (category) {
      case 'critical': return 'red';
      case 'major': return 'orange';
      case 'minor': return 'blue';
      default: return 'default';
    }
  };

  const getSeverityIcon = (category) => {
    switch (category) {
      case 'critical': return <ExclamationCircleOutlined />;
      case 'major': return <WarningOutlined />;
      case 'minor': return <InfoCircleOutlined />;
      default: return null;
    }
  };

  const handleViewDetail = (record) => {
    setSelectedDefect(record);
    setDetailVisible(true);
  };

  const columns = [
    {
      title: 'ID',
      dataIndex: 'id',
      key: 'id',
      width: 80,
      sorter: (a, b) => a.id - b.id
    },
    {
      title: 'Inspection',
      dataIndex: 'inspection_number',
      key: 'inspection_number',
      width: 200,
      filteredValue: searchText ? [searchText] : null,
      onFilter: (value, record) => 
        record.inspection_number?.toLowerCase().includes(value.toLowerCase()) ||
        record.defect_type?.toLowerCase().includes(value.toLowerCase())
    },
    {
      title: 'Jenis Defect',
      dataIndex: 'defect_type',
      key: 'defect_type',
      width: 250,
      render: (text) => <strong>{text}</strong>
    },
    {
      title: 'Severity',
      dataIndex: 'defect_category',
      key: 'defect_category',
      width: 120,
      filteredValue: filterCategory !== 'all' ? [filterCategory] : null,
      onFilter: (value, record) => record.defect_category === value,
      render: (category) => (
        <Tag color={getSeverityColor(category)} icon={getSeverityIcon(category)}>
          {category?.toUpperCase()}
        </Tag>
      )
    },
    {
      title: 'Qty',
      dataIndex: 'quantity',
      key: 'quantity',
      width: 80,
      align: 'center',
      sorter: (a, b) => parseFloat(a.quantity) - parseFloat(b.quantity),
      render: (qty) => <strong>{parseFloat(qty).toFixed(0)}</strong>
    },
    {
      title: 'Location',
      dataIndex: 'location',
      key: 'location',
      width: 200,
      ellipsis: true
    },
    {
      title: 'Foto',
      dataIndex: 'image_url',
      key: 'image_url',
      width: 80,
      align: 'center',
      render: (imageUrl) => {
        const hasImages = imageUrl && imageUrl.trim() !== '';
        return hasImages ? (
          <Tag color="green" icon={<PictureOutlined />}>Ada</Tag>
        ) : (
          <Tag color="default">-</Tag>
        );
      }
    },
    {
      title: 'Tanggal',
      dataIndex: 'created_at',
      key: 'created_at',
      width: 120,
      sorter: (a, b) => dayjs(a.created_at).unix() - dayjs(b.created_at).unix(),
      render: (date) => dayjs(date).format('DD/MM/YY HH:mm')
    },
    {
      title: 'Action',
      key: 'action',
      width: 100,
      fixed: 'right',
      render: (_, record) => (
        <Button
          type="primary"
          size="small"
          icon={<EyeOutlined />}
          onClick={() => handleViewDetail(record)}
        >
          Detail
        </Button>
      )
    }
  ];

  const filteredDefects = defects;

  return (
    <div style={{ padding: '24px' }}>
      <h1>Defect Tracking</h1>
      
      {/* Statistics */}
      <Row gutter={16} style={{ marginBottom: 24 }}>
        <Col span={6}>
          <Card>
            <Statistic
              title="Total Defects"
              value={stats.total}
              prefix={<ExclamationCircleOutlined />}
            />
          </Card>
        </Col>
        <Col span={6}>
          <Card>
            <Statistic
              title="Critical"
              value={stats.critical}
              valueStyle={{ color: '#cf1322' }}
              prefix={<ExclamationCircleOutlined />}
            />
          </Card>
        </Col>
        <Col span={6}>
          <Card>
            <Statistic
              title="Major"
              value={stats.major}
              valueStyle={{ color: '#fa8c16' }}
              prefix={<WarningOutlined />}
            />
          </Card>
        </Col>
        <Col span={6}>
          <Card>
            <Statistic
              title="Minor"
              value={stats.minor}
              valueStyle={{ color: '#1890ff' }}
              prefix={<InfoCircleOutlined />}
            />
          </Card>
        </Col>
      </Row>

      {/* Filters */}
      <Card style={{ marginBottom: 16 }}>
        <Space size="middle" style={{ width: '100%', justifyContent: 'space-between' }}>
          <Search
            placeholder="Cari inspection atau defect..."
            allowClear
            style={{ width: 300 }}
            prefix={<SearchOutlined />}
            onChange={(e) => setSearchText(e.target.value)}
          />
          <Select
            style={{ width: 200 }}
            value={filterCategory}
            onChange={setFilterCategory}
          >
            <Option value="all">All Severity</Option>
            <Option value="critical">Critical</Option>
            <Option value="major">Major</Option>
            <Option value="minor">Minor</Option>
          </Select>
          <Button onClick={fetchDefects} loading={loading}>
            Refresh
          </Button>
        </Space>
      </Card>

      {/* Table */}
      <Card>
        <Table
          columns={columns}
          dataSource={filteredDefects}
          rowKey="id"
          loading={loading}
          scroll={{ x: 1500 }}
          pagination={{
            pageSize: 20,
            showTotal: (total) => `Total ${total} defects`,
            showSizeChanger: true
          }}
        />
      </Card>

      {/* Detail Modal */}
      <Modal
        title={
          <Space>
            <Tag color={getSeverityColor(selectedDefect?.defect_category)}>
              {selectedDefect?.defect_category?.toUpperCase()}
            </Tag>
            Defect Detail #{selectedDefect?.id}
          </Space>
        }
        open={detailVisible}
        onCancel={() => setDetailVisible(false)}
        footer={[
          <Button key="close" onClick={() => setDetailVisible(false)}>
            Close
          </Button>
        ]}
        width={800}
      >
        {selectedDefect && (
          <>
            <Descriptions bordered column={2}>
              <Descriptions.Item label="Inspection" span={2}>
                <strong>{selectedDefect.inspection_number}</strong>
              </Descriptions.Item>
              <Descriptions.Item label="Jenis Defect" span={2}>
                <strong style={{ fontSize: 16 }}>{selectedDefect.defect_type}</strong>
              </Descriptions.Item>
              <Descriptions.Item label="Severity">
                <Tag color={getSeverityColor(selectedDefect.defect_category)} icon={getSeverityIcon(selectedDefect.defect_category)}>
                  {selectedDefect.defect_category?.toUpperCase()}
                </Tag>
              </Descriptions.Item>
              <Descriptions.Item label="Quantity">
                <strong>{parseFloat(selectedDefect.quantity).toFixed(0)} unit</strong>
              </Descriptions.Item>
              <Descriptions.Item label="Location" span={2}>
                {selectedDefect.location || '-'}
              </Descriptions.Item>
              <Descriptions.Item label="Description" span={2}>
                {selectedDefect.description || '-'}
              </Descriptions.Item>
              <Descriptions.Item label="Notes" span={2}>
                {selectedDefect.notes || '-'}
              </Descriptions.Item>
              <Descriptions.Item label="Created At" span={2}>
                {dayjs(selectedDefect.created_at).format('DD MMMM YYYY HH:mm:ss')}
              </Descriptions.Item>
            </Descriptions>

            {/* Images */}
            {selectedDefect.image_url && selectedDefect.image_url.trim() !== '' && (
              <div style={{ marginTop: 24 }}>
                <h3>Foto Defect:</h3>
                <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap' }}>
                  {selectedDefect.image_url.split(',').map((url, idx) => (
                    <Image
                      key={idx}
                      src={`${getImageBaseUrl()}${url.trim()}`}
                      alt={`Defect ${idx + 1}`}
                      width={200}
                      height={200}
                      style={{ objectFit: 'cover', borderRadius: 8 }}
                    />
                  ))}
                </div>
              </div>
            )}
          </>
        )}
      </Modal>
    </div>
  );
};

export default QCDefects;
