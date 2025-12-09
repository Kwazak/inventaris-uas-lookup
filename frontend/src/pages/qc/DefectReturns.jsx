import React, { useState, useEffect } from 'react';
import {
  Table,
  Button,
  Space,
  Tag,
  Card,
  message,
  Modal,
  Form,
  Input,
  Descriptions,
  Alert,
  Divider
} from 'antd';
import {
  ArrowBack as ArrowLeftOutlined,
  CheckCircle as CheckCircleOutlined,
  Send as SendOutlined,
  Visibility as EyeOutlined
} from '@mui/icons-material';
import { useNavigate } from 'react-router-dom';
import { formatDate } from '../../utils/helpers';
import qcService from '../../services/qcService';

const { TextArea } = Input;

const DefectReturns = () => {
  const navigate = useNavigate();
  const [returns, setReturns] = useState([]);
  const [loading, setLoading] = useState(false);
  const [approveModalVisible, setApproveModalVisible] = useState(false);
  const [shipModalVisible, setShipModalVisible] = useState(false);
  const [detailModalVisible, setDetailModalVisible] = useState(false);
  const [selectedReturn, setSelectedReturn] = useState(null);
  const [approveForm] = Form.useForm();
  const [shipForm] = Form.useForm();

  useEffect(() => {
    fetchReturns();
  }, []);

  const fetchReturns = async () => {
    try {
      setLoading(true);
      const response = await qcService.getDefectReturns();
      console.log('📋 Defect Returns:', response);
      
      // Handle response structure
      const returnsData = response?.data?.returns || response?.returns || [];
      setReturns(returnsData);
    } catch (error) {
      message.error('Gagal memuat data defect returns');
      console.error('Error fetching defect returns:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleApprove = (record) => {
    setSelectedReturn(record);
    approveForm.resetFields();
    setApproveModalVisible(true);
  };

  const handleApproveSubmit = async () => {
    try {
      const values = await approveForm.validateFields();
      
      await qcService.approveDefectReturn(selectedReturn.id, {
        notes: values.notes
      });

      message.success('Defect return berhasil disetujui');
      setApproveModalVisible(false);
      setSelectedReturn(null);
      approveForm.resetFields();
      fetchReturns();
    } catch (error) {
      message.error(error.response?.data?.message || 'Gagal menyetujui defect return');
      console.error('Error approving return:', error);
    }
  };

  const handleShip = (record) => {
    setSelectedReturn(record);
    shipForm.resetFields();
    setShipModalVisible(true);
  };

  const handleShipSubmit = async () => {
    try {
      const values = await shipForm.validateFields();
      
      const response = await qcService.shipDefectReturn(selectedReturn.id, {
        driver_name: values.driver_name,
        vehicle_number: values.vehicle_number,
        notes: values.notes
      });

      message.success('Defect berhasil dikirim ke F1. Surat jalan telah dibuat.');
      
      // Show surat jalan info
      if (response?.data?.surat_jalan) {
        Modal.info({
          title: 'Surat Jalan Dibuat',
          content: (
            <div>
              <p><strong>Nomor:</strong> {response.data.surat_jalan.number}</p>
              <p><strong>Driver:</strong> {response.data.surat_jalan.driver_name}</p>
              <p><strong>Kendaraan:</strong> {response.data.surat_jalan.vehicle_number}</p>
            </div>
          ),
          width: 500
        });
      }

      setShipModalVisible(false);
      setSelectedReturn(null);
      shipForm.resetFields();
      fetchReturns();
    } catch (error) {
      message.error(error.response?.data?.message || 'Gagal mengirim defect return');
      console.error('Error shipping return:', error);
    }
  };

  const handleViewDetail = (record) => {
    setSelectedReturn(record);
    setDetailModalVisible(true);
  };

  const getStatusTag = (status) => {
    const config = {
      pending: { color: 'orange', text: 'Menunggu Approval' },
      approved: { color: 'blue', text: 'Disetujui' },
      shipped: { color: 'green', text: 'Dikirim' },
      received: { color: 'purple', text: 'Diterima di F1' }
    };
    const statusConfig = config[status] || { color: 'default', text: status };
    return <Tag color={statusConfig.color}>{statusConfig.text}</Tag>;
  };

  const columns = [
    {
      title: 'Transfer Number',
      dataIndex: 'transfer_number',
      key: 'transfer_number',
      width: 180,
      fixed: 'left',
      render: (text) => <strong>{text}</strong>
    },
    {
      title: 'Defect Info',
      key: 'defect',
      width: 250,
      render: (_, record) => (
        <div>
          <div><strong>{record.defect_type || 'N/A'}</strong></div>
          <div style={{ fontSize: '12px', color: '#888' }}>
            <Tag color={
              record.defect_category === 'critical' ? 'red' : 
              record.defect_category === 'major' ? 'orange' : 'blue'
            }>
              {record.defect_category?.toUpperCase() || 'N/A'}
            </Tag>
          </div>
        </div>
      )
    },
    {
      title: 'Quantity',
      dataIndex: 'quantity',
      key: 'quantity',
      width: 100,
      render: (qty) => `${qty || 0} pcs`
    },
    {
      title: 'Tanggal Request',
      dataIndex: 'created_at',
      key: 'created_at',
      width: 120,
      render: (date) => formatDate(date)
    },
    {
      title: 'Status',
      dataIndex: 'status',
      key: 'status',
      width: 150,
      render: (status) => getStatusTag(status)
    },
    {
      title: 'Requested By',
      dataIndex: 'requester_name',
      key: 'requester',
      width: 150,
      render: (name) => name || '-'
    },
    {
      title: 'Aksi',
      key: 'action',
      fixed: 'right',
      width: 200,
      render: (_, record) => (
        <Space size="small">
          <Button
            type="default"
            size="small"
            icon={<EyeOutlined />}
            onClick={() => handleViewDetail(record)}
          >
            Detail
          </Button>
          
          {record.status === 'pending' && (
            <Button
              type="primary"
              size="small"
              icon={<CheckCircleOutlined />}
              onClick={() => handleApprove(record)}
            >
              Approve
            </Button>
          )}
          
          {record.status === 'approved' && (
            <Button
              type="primary"
              size="small"
              style={{ background: '#52c41a' }}
              icon={<SendOutlined />}
              onClick={() => handleShip(record)}
            >
              Ship
            </Button>
          )}
        </Space>
      )
    }
  ];

  const stats = {
    total: returns.length,
    pending: returns.filter(r => r.status === 'pending').length,
    approved: returns.filter(r => r.status === 'approved').length,
    shipped: returns.filter(r => r.status === 'shipped').length,
    received: returns.filter(r => r.status === 'received').length
  };

  return (
    <div style={{ padding: '24px' }}>
      {/* Header */}
      <div style={{ marginBottom: '24px' }}>
        <Space direction="vertical" size={8} style={{ width: '100%' }}>
          <Button 
            icon={<ArrowLeftOutlined />} 
            onClick={() => navigate('/qc/quality-control')}
            type="text"
          >
            Back to QC Dashboard
          </Button>
          <h1 style={{ fontSize: '24px', fontWeight: 'bold', marginBottom: '8px' }}>
            Defect Returns ke Factory 1
          </h1>
          <p style={{ color: '#888' }}>Kelola defect yang dikembalikan dari F2 ke F1</p>
        </Space>
      </div>

      {/* Statistics */}
      <Card style={{ marginBottom: '24px' }}>
        <Space size="large">
          <div>
            <div style={{ fontSize: '24px', fontWeight: 'bold', color: '#1890ff' }}>
              {stats.total}
            </div>
            <div style={{ color: '#888' }}>Total Returns</div>
          </div>
          <Divider type="vertical" style={{ height: '50px' }} />
          <div>
            <div style={{ fontSize: '24px', fontWeight: 'bold', color: '#faad14' }}>
              {stats.pending}
            </div>
            <div style={{ color: '#888' }}>Pending</div>
          </div>
          <Divider type="vertical" style={{ height: '50px' }} />
          <div>
            <div style={{ fontSize: '24px', fontWeight: 'bold', color: '#1890ff' }}>
              {stats.approved}
            </div>
            <div style={{ color: '#888' }}>Approved</div>
          </div>
          <Divider type="vertical" style={{ height: '50px' }} />
          <div>
            <div style={{ fontSize: '24px', fontWeight: 'bold', color: '#52c41a' }}>
              {stats.shipped}
            </div>
            <div style={{ color: '#888' }}>Shipped</div>
          </div>
          <Divider type="vertical" style={{ height: '50px' }} />
          <div>
            <div style={{ fontSize: '24px', fontWeight: 'bold', color: '#722ed1' }}>
              {stats.received}
            </div>
            <div style={{ color: '#888' }}>Received</div>
          </div>
        </Space>
      </Card>

      {/* Table */}
      <Card>
        <Table
          columns={columns}
          dataSource={returns}
          rowKey="id"
          loading={loading}
          pagination={{
            showSizeChanger: true,
            showTotal: (total) => `Total ${total} returns`,
            pageSizeOptions: ['10', '20', '50', '100']
          }}
          scroll={{ x: 1400 }}
          size="small"
        />
      </Card>

      {/* Approve Modal */}
      <Modal
        title="Approve Defect Return"
        open={approveModalVisible}
        onCancel={() => {
          setApproveModalVisible(false);
          setSelectedReturn(null);
          approveForm.resetFields();
        }}
        onOk={handleApproveSubmit}
        okText="Approve"
        cancelText="Batal"
        width={600}
      >
        {selectedReturn && (
          <div>
            <Alert
              message="Informasi Return"
              description={
                <div>
                  <p><strong>Transfer Number:</strong> {selectedReturn.transfer_number}</p>
                  <p><strong>Defect Type:</strong> {selectedReturn.defect_type}</p>
                  <p><strong>Category:</strong> <Tag color={
                    selectedReturn.defect_category === 'critical' ? 'red' : 
                    selectedReturn.defect_category === 'major' ? 'orange' : 'blue'
                  }>{selectedReturn.defect_category?.toUpperCase()}</Tag></p>
                  <p><strong>Quantity:</strong> {selectedReturn.quantity} pcs</p>
                </div>
              }
              type="info"
              showIcon
              style={{ marginBottom: 16 }}
            />

            <Form form={approveForm} layout="vertical">
              <Form.Item
                name="notes"
                label="Catatan Approval (Opsional)"
              >
                <TextArea 
                  rows={4} 
                  placeholder="Catatan tambahan untuk approval..."
                />
              </Form.Item>
            </Form>
          </div>
        )}
      </Modal>

      {/* Ship Modal */}
      <Modal
        title="Kirim Defect ke Factory 1"
        open={shipModalVisible}
        onCancel={() => {
          setShipModalVisible(false);
          setSelectedReturn(null);
          shipForm.resetFields();
        }}
        onOk={handleShipSubmit}
        okText="Kirim & Generate Surat Jalan"
        cancelText="Batal"
        width={600}
      >
        {selectedReturn && (
          <div>
            <Alert
              message="Informasi Pengiriman"
              description="Setelah menginput data driver dan kendaraan, sistem akan otomatis generate surat jalan dan mengurangi stock di F2."
              type="warning"
              showIcon
              style={{ marginBottom: 16 }}
            />

            <Descriptions bordered size="small" style={{ marginBottom: 16 }}>
              <Descriptions.Item label="Transfer Number" span={3}>
                {selectedReturn.transfer_number}
              </Descriptions.Item>
              <Descriptions.Item label="Defect Type" span={3}>
                {selectedReturn.defect_type}
              </Descriptions.Item>
              <Descriptions.Item label="Quantity" span={3}>
                {selectedReturn.quantity} pcs
              </Descriptions.Item>
            </Descriptions>

            <Form form={shipForm} layout="vertical">
              <Form.Item
                name="driver_name"
                label="Nama Driver"
                rules={[{ required: true, message: 'Nama driver harus diisi' }]}
              >
                <Input placeholder="Nama driver yang mengirim barang" />
              </Form.Item>

              <Form.Item
                name="vehicle_number"
                label="Nomor Kendaraan"
                rules={[{ required: true, message: 'Nomor kendaraan harus diisi' }]}
              >
                <Input placeholder="Nomor plat kendaraan" />
              </Form.Item>

              <Form.Item
                name="notes"
                label="Catatan Pengiriman (Opsional)"
              >
                <TextArea 
                  rows={3} 
                  placeholder="Catatan tambahan untuk pengiriman..."
                />
              </Form.Item>
            </Form>
          </div>
        )}
      </Modal>

      {/* Detail Modal */}
      <Modal
        title="Detail Defect Return"
        open={detailModalVisible}
        onCancel={() => {
          setDetailModalVisible(false);
          setSelectedReturn(null);
        }}
        footer={[
          <Button key="close" onClick={() => setDetailModalVisible(false)}>
            Tutup
          </Button>
        ]}
        width={700}
      >
        {selectedReturn && (
          <div>
            <Descriptions bordered size="small">
              <Descriptions.Item label="Transfer Number" span={3}>
                <strong>{selectedReturn.transfer_number}</strong>
              </Descriptions.Item>
              <Descriptions.Item label="Status" span={3}>
                {getStatusTag(selectedReturn.status)}
              </Descriptions.Item>
              <Descriptions.Item label="Defect Type" span={3}>
                {selectedReturn.defect_type}
              </Descriptions.Item>
              <Descriptions.Item label="Defect Category" span={3}>
                <Tag color={
                  selectedReturn.defect_category === 'critical' ? 'red' : 
                  selectedReturn.defect_category === 'major' ? 'orange' : 'blue'
                }>
                  {selectedReturn.defect_category?.toUpperCase()}
                </Tag>
              </Descriptions.Item>
              <Descriptions.Item label="Quantity" span={3}>
                {selectedReturn.quantity} pcs
              </Descriptions.Item>
              <Descriptions.Item label="Requested By" span={3}>
                {selectedReturn.requester_name || '-'}
              </Descriptions.Item>
              <Descriptions.Item label="Tanggal Request" span={3}>
                {formatDate(selectedReturn.created_at)}
              </Descriptions.Item>
              {selectedReturn.approved_by_name && (
                <Descriptions.Item label="Approved By" span={3}>
                  {selectedReturn.approved_by_name}
                </Descriptions.Item>
              )}
              {selectedReturn.approved_at && (
                <Descriptions.Item label="Tanggal Approve" span={3}>
                  {formatDate(selectedReturn.approved_at)}
                </Descriptions.Item>
              )}
              {selectedReturn.shipped_by_name && (
                <Descriptions.Item label="Shipped By" span={3}>
                  {selectedReturn.shipped_by_name}
                </Descriptions.Item>
              )}
              {selectedReturn.shipped_at && (
                <Descriptions.Item label="Tanggal Kirim" span={3}>
                  {formatDate(selectedReturn.shipped_at)}
                </Descriptions.Item>
              )}
              {selectedReturn.driver_name && (
                <>
                  <Descriptions.Item label="Driver" span={3}>
                    {selectedReturn.driver_name}
                  </Descriptions.Item>
                  <Descriptions.Item label="Kendaraan" span={3}>
                    {selectedReturn.vehicle_number}
                  </Descriptions.Item>
                </>
              )}
              {selectedReturn.notes && (
                <Descriptions.Item label="Catatan" span={3}>
                  {selectedReturn.notes}
                </Descriptions.Item>
              )}
            </Descriptions>
          </div>
        )}
      </Modal>
    </div>
  );
};

export default DefectReturns;
