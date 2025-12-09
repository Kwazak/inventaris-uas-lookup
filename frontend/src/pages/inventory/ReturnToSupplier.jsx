import React, { useState, useEffect } from 'react';
import {
  Table,
  Tag,
  Button,
  Space,
  Card,
  Row,
  Col,
  Statistic,
  Alert,
  Spin,
  Typography,
  message,
  Modal,
  Form,
  Input,
  Select,
  Upload,
  Tooltip
} from 'antd';
import {
  Undo as RollbackOutlined,
  CheckCircle as CheckCircleOutlined,
  Cancel as CloseCircleOutlined,
  Warning as WarningOutlined,
  Inbox as InboxOutlined,
  Error as ExclamationCircleOutlined,
  InsertDriveFile as FileOutlined,
  FileDownload as DownloadOutlined,
  FileUpload as UploadOutlined
} from '@mui/icons-material';

const { Title } = Typography;
const { TextArea } = Input;

const ReturnToSupplier = () => {
  const [defects, setDefects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [stats, setStats] = useState({
    total: 0,
    pending: 0,
    inProgress: 0,
    resolved: 0
  });
  const [returnModalVisible, setReturnModalVisible] = useState(false);
  const [selectedDefect, setSelectedDefect] = useState(null);
  const [form] = Form.useForm();
  const [deliveryNoteModalVisible, setDeliveryNoteModalVisible] = useState(false);
  const [selectedReturn, setSelectedReturn] = useState(null);
  const [deliveryNoteFile, setDeliveryNoteFile] = useState(null);
  const [deliveryNoteUploading, setDeliveryNoteUploading] = useState(false);

  const API_BASE_URL = process.env.REACT_APP_FACTORY1_API_URL || 'http://localhost:5001/api';

  useEffect(() => {
    fetchDefects();
  }, []);

  const fetchDefects = async () => {
    try {
      setLoading(true);
      setError('');

      // Get QC defects with corrective_action = 'Return to supplier'
      const response = await fetch(`${API_BASE_URL}/qc-defects`, {
        headers: {
          'Authorization': `Bearer ${localStorage.getItem('token')}`
        }
      });

      if (!response.ok) {
        throw new Error('Failed to fetch defects');
      }

      const data = await response.json();
      
      // Filter: corrective_action contains "Return to supplier"
      const returnDefects = data.filter(
        defect => defect.corrective_action && 
                  defect.corrective_action.toLowerCase().includes('return to supplier')
      );

      setDefects(returnDefects);

      // Calculate stats
      const statsCalc = {
        total: returnDefects.length,
        pending: returnDefects.filter(d => d.status === 'open').length,
        inProgress: returnDefects.filter(d => d.status === 'in_progress').length,
        resolved: returnDefects.filter(d => d.status === 'resolved' || d.status === 'closed').length
      };
      setStats(statsCalc);

    } catch (err) {
      console.error('Error fetching defects:', err);
      setError(err.message || 'Failed to load return to supplier items');
    } finally {
      setLoading(false);
    }
  };

  const handleDeliveryNoteUpload = (returnRecord) => {
    setSelectedReturn(returnRecord);
    setDeliveryNoteFile(null);
    setDeliveryNoteModalVisible(true);
  };

  const handleDeliveryNoteSubmit = async () => {
    if (!deliveryNoteFile) {
      message.error('Please select a file to upload');
      return;
    }

    try {
      setDeliveryNoteUploading(true);
      const formData = new FormData();
      formData.append('file', deliveryNoteFile);
      formData.append('return_id', selectedReturn.id);
      formData.append('file_type', 'delivery_note');

      const response = await fetch(`${API_BASE_URL}/return-to-supplier/${selectedReturn.id}/upload-document`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${localStorage.getItem('token')}`
        },
        body: formData
      });

      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.message || 'Failed to upload delivery note');
      }

      message.success('Delivery note uploaded successfully');
      setDeliveryNoteModalVisible(false);
      setDeliveryNoteFile(null);
      fetchDefects();
    } catch (err) {
      console.error('Error uploading delivery note:', err);
      message.error(err.message || 'Failed to upload delivery note');
    } finally {
      setDeliveryNoteUploading(false);
    }
  };

  const handleDownloadDeliveryNote = async (returnRecord) => {
    try {
      if (!returnRecord.delivery_note_url) {
        message.warning('No delivery note available for download');
        return;
      }

      const response = await fetch(returnRecord.delivery_note_url, {
        headers: {
          'Authorization': `Bearer ${localStorage.getItem('token')}`
        }
      });

      if (!response.ok) {
        throw new Error('Failed to download delivery note');
      }

      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `delivery-note-${returnRecord.return_number}.pdf`;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);
      message.success('Delivery note downloaded');
    } catch (err) {
      console.error('Error downloading delivery note:', err);
      message.error('Failed to download delivery note');
    }
  };

  const handleReturn = (defect) => {
    setSelectedDefect(defect);
    form.resetFields();
    form.setFieldsValue({
      quantity: defect.quantity,
      reason: defect.description
    });
    setReturnModalVisible(true);
  };

  const handleReturnSubmit = async (values) => {
    try {
      // Create return to supplier via new endpoint
      const response = await fetch(`${API_BASE_URL}/return-to-supplier`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${localStorage.getItem('token')}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          defect_id: selectedDefect.id,
          material_id: selectedDefect.item_id,
          supplier_id: values.supplier_id,
          quantity: values.quantity,
          reason: values.reason || selectedDefect.description,
          notes: values.notes
        })
      });

      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.message || 'Failed to create return');
      }

      const result = await response.json();
      message.success(`Return created: ${result.data.return_number}`);
      setReturnModalVisible(false);
      fetchDefects();
    } catch (err) {
      console.error('Error processing return:', err);
      message.error(err.message || 'Failed to process return');
    }
  };

  const handleResolve = async (id) => {
    try {
      const response = await fetch(`${API_BASE_URL}/qc-defects/${id}`, {
        method: 'PUT',
        headers: {
          'Authorization': `Bearer ${localStorage.getItem('token')}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          status: 'resolved',
          notes: 'Return completed and resolved'
        })
      });

      if (!response.ok) {
        throw new Error('Failed to resolve defect');
      }

      message.success('Defect resolved successfully');
      fetchDefects();
    } catch (err) {
      console.error('Error resolving defect:', err);
      message.error(err.message || 'Failed to resolve defect');
    }
  };

  const getStatusColor = (status) => {
    switch (status) {
      case 'open': return 'orange';
      case 'in_progress': return 'blue';
      case 'resolved': return 'green';
      case 'closed': return 'default';
      default: return 'default';
    }
  };

  const getStatusLabel = (status) => {
    switch (status) {
      case 'open': return 'Menunggu Return';
      case 'in_progress': return 'Sedang Diproses';
      case 'resolved': return 'Selesai';
      case 'closed': return 'Ditutup';
      default: return status;
    }
  };

  const getCategoryColor = (category) => {
    switch (category) {
      case 'critical': return 'red';
      case 'major': return 'orange';
      case 'minor': return 'yellow';
      default: return 'default';
    }
  };

  const columns = [
    {
      title: 'Inspection',
      dataIndex: 'inspection_number',
      key: 'inspection_number',
      render: (text, record) => (
        <div>
          <div style={{ fontWeight: 'bold' }}>{record.inspection_number || 'N/A'}</div>
          <div style={{ fontSize: '12px', color: '#888' }}>
            {record.item_type === 'material' ? 'Material' : 'Product'}
          </div>
        </div>
      )
    },
    {
      title: 'Material/Product',
      dataIndex: 'item_name',
      key: 'item_name',
      render: (text, record) => (
        <div>
          <div>{record.item_name || 'Unknown'}</div>
          <div style={{ fontSize: '12px', color: '#888' }}>{record.item_sku || ''}</div>
        </div>
      )
    },
    {
      title: 'Supplier',
      dataIndex: 'supplier_name',
      key: 'supplier_name',
      render: (text) => text || '-'
    },
    {
      title: 'Defect Type',
      dataIndex: 'defect_type',
      key: 'defect_type',
    },
    {
      title: 'Category',
      dataIndex: 'defect_category',
      key: 'defect_category',
      render: (category) => (
        <Tag color={getCategoryColor(category)}>
          {category?.toUpperCase() || 'N/A'}
        </Tag>
      )
    },
    {
      title: 'Quantity',
      dataIndex: 'quantity',
      key: 'quantity',
      render: (qty) => `${parseInt(qty)} pcs`
    },
    {
      title: 'Status',
      dataIndex: 'status',
      key: 'status',
      render: (status) => (
        <Tag color={getStatusColor(status)}>
          {getStatusLabel(status)}
        </Tag>
      )
    },
    {
      title: 'Document',
      dataIndex: 'delivery_note_url',
      key: 'document',
      align: 'center',
      render: (delivery_note_url, record) => (
        <Tooltip title={delivery_note_url ? 'Download delivery note' : 'No delivery note uploaded'}>
          <Button
            type={delivery_note_url ? 'primary' : 'default'}
            size="small"
            icon={<DownloadOutlined />}
            disabled={!delivery_note_url}
            onClick={() => handleDownloadDeliveryNote(record)}
          >
            {delivery_note_url ? 'Download' : 'No Doc'}
          </Button>
        </Tooltip>
      )
    },
    {
      title: 'Actions',
      key: 'actions',
      align: 'center',
      render: (_, record) => (
        <Space wrap>
          {record.status === 'open' && (
            <Button
              type="primary"
              size="small"
              icon={<RollbackOutlined />}
              onClick={() => handleReturn(record)}
            >
              Return
            </Button>
          )}
          {(record.status === 'in_progress' || record.status === 'pending' || record.status === 'approved' || record.status === 'shipped') && (
            <Tooltip title="Upload delivery note for this return">
              <Button
                type="dashed"
                size="small"
                icon={<UploadOutlined />}
                onClick={() => handleDeliveryNoteUpload(record)}
              >
                Surat Jalan
              </Button>
            </Tooltip>
          )}
          {record.status === 'in_progress' && (
            <Button
              type="default"
              size="small"
              icon={<CheckCircleOutlined />}
              onClick={() => handleResolve(record.id)}
            >
              Resolve
            </Button>
          )}
          {(record.status === 'resolved' || record.status === 'closed') && (
            <Tag color="green">Completed</Tag>
          )}
        </Space>
      )
    }
  ];

  if (loading) {
    return (
      <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '400px' }}>
        <Spin size="large" />
      </div>
    );
  }

  return (
    <div style={{ padding: '24px' }}>
      <Title level={2}>
        <RollbackOutlined /> Return to Supplier
      </Title>

      {error && (
        <Alert
          message="Error"
          description={error}
          type="error"
          closable
          onClose={() => setError('')}
          style={{ marginBottom: '16px' }}
        />
      )}

      {/* Statistics Cards */}
      <Row gutter={16} style={{ marginBottom: '24px' }}>
        <Col xs={24} sm={12} md={6}>
          <Card>
            <Statistic
              title="Total Returns"
              value={stats.total}
              prefix={<InboxOutlined />}
            />
          </Card>
        </Col>
        <Col xs={24} sm={12} md={6}>
          <Card>
            <Statistic
              title="Pending"
              value={stats.pending}
              valueStyle={{ color: '#faad14' }}
              prefix={<WarningOutlined />}
            />
          </Card>
        </Col>
        <Col xs={24} sm={12} md={6}>
          <Card>
            <Statistic
              title="In Progress"
              value={stats.inProgress}
              valueStyle={{ color: '#1890ff' }}
              prefix={<ExclamationCircleOutlined />}
            />
          </Card>
        </Col>
        <Col xs={24} sm={12} md={6}>
          <Card>
            <Statistic
              title="Resolved"
              value={stats.resolved}
              valueStyle={{ color: '#52c41a' }}
              prefix={<CheckCircleOutlined />}
            />
          </Card>
        </Col>
      </Row>

      {/* Defects Table */}
      <Card>
        <Table
          columns={columns}
          dataSource={defects}
          rowKey="id"
          pagination={{
            pageSize: 10,
            showSizeChanger: true,
            showTotal: (total) => `Total ${total} items`
          }}
          locale={{
            emptyText: 'No items to return to supplier'
          }}
        />
      </Card>

      {/* Return Modal */}
      <Modal
        title="Return to Supplier"
        open={returnModalVisible}
        onCancel={() => setReturnModalVisible(false)}
        footer={null}
        width={600}
      >
        <Form
          form={form}
          layout="vertical"
          onFinish={handleReturnSubmit}
        >
          <Form.Item
            label="Quantity to Return"
            name="quantity"
          >
            <Input disabled suffix="pcs" />
          </Form.Item>

          <Form.Item
            label="Reason"
            name="reason"
          >
            <TextArea rows={3} disabled />
          </Form.Item>

          <Form.Item
            label="Additional Notes"
            name="notes"
            rules={[{ required: true, message: 'Please provide return notes' }]}
          >
            <TextArea
              rows={4}
              placeholder="Enter tracking number, courier, or other return details..."
            />
          </Form.Item>

          <Form.Item>
            <Space style={{ width: '100%', justifyContent: 'flex-end' }}>
              <Button onClick={() => setReturnModalVisible(false)}>
                Cancel
              </Button>
              <Button type="primary" htmlType="submit" icon={<RollbackOutlined />}>
                Process Return
              </Button>
            </Space>
          </Form.Item>
        </Form>
      </Modal>

      {/* Delivery Note Upload Modal */}
      <Modal
        title={`Upload Surat Jalan (Delivery Note) - ${selectedReturn?.return_number || ''}`}
        open={deliveryNoteModalVisible}
        onCancel={() => setDeliveryNoteModalVisible(false)}
        footer={[
          <Button key="back" onClick={() => setDeliveryNoteModalVisible(false)}>
            Cancel
          </Button>,
          <Button
            key="submit"
            type="primary"
            loading={deliveryNoteUploading}
            onClick={handleDeliveryNoteSubmit}
            icon={<UploadOutlined />}
          >
            Upload
          </Button>
        ]}
        width={600}
      >
        <div style={{ marginBottom: '16px' }}>
          <p><strong>Return Number:</strong> {selectedReturn?.return_number}</p>
          <p><strong>Material:</strong> {selectedReturn?.item_name}</p>
          <p><strong>Quantity:</strong> {selectedReturn?.quantity} pcs</p>
        </div>

        <div>
          <p><strong>Upload Surat Jalan (PDF/Image):</strong></p>
          <Upload
            accept=".pdf,.jpg,.jpeg,.png"
            maxCount={1}
            beforeUpload={(file) => {
              setDeliveryNoteFile(file);
              return false;
            }}
          >
            <Button icon={<UploadOutlined />}>
              Select File (PDF or Image)
            </Button>
          </Upload>
          {deliveryNoteFile && (
            <div style={{ marginTop: '8px', color: '#52c41a' }}>
              ✓ Selected: {deliveryNoteFile.name}
            </div>
          )}
        </div>
      </Modal>
    </div>
  );
};

export default ReturnToSupplier;
