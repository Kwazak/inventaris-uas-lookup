import React, { useState, useEffect } from 'react';
import {
  Table,
  Button,
  Space,
  Tag,
  Input,
  Card,
  Row,
  Col,
  message,
  Modal,
  Select,
  DatePicker,
  Popconfirm,
  Tooltip,
  Badge,
  Form,
  InputNumber,
  Divider,
  Alert
} from 'antd';
import {
  PlusOutlined,
  EyeOutlined,
  EditOutlined,
  DeleteOutlined,
  CheckCircleOutlined,
  CloseCircleOutlined,
  ClockCircleOutlined,
  ReloadOutlined,
  MinusCircleOutlined,
  QuestionCircleOutlined
} from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import qcService from '../../services/qcService';
import { materialService } from '../../services/materialService';
import { productService } from '../../services/productService';
import { formatDate } from '../../utils/helpers';

// Extracted Components
import InspectionStats from './InspectionStats';
import InspectionFilters from './InspectionFilters';

const { Search } = Input;
const { Option } = Select;
const { RangePicker } = DatePicker;
const { TextArea } = Input;

const QCInspections = () => {
  const navigate = useNavigate();
  const [inspections, setInspections] = useState([]);
  const [loading, setLoading] = useState(false);
  const [modalVisible, setModalVisible] = useState(false);
  const [form] = Form.useForm();
  const [materials, setMaterials] = useState([]);
  const [products, setProducts] = useState([]);
  const [standards, setStandards] = useState([]);
  const [selectedItemType, setSelectedItemType] = useState('material');
  const [selectedItemId, setSelectedItemId] = useState(null);
  const [pagination, setPagination] = useState({
    current: 1,
    pageSize: 10,
    total: 0
  });
  const [filters, setFilters] = useState({});
  const [searchText, setSearchText] = useState('');
  const [stats, setStats] = useState({
    total: 0,
    pending: 0,
    passed: 0,
    failed: 0
  });

  useEffect(() => {
    console.log('🔄 QCInspections useEffect triggered');
    fetchInspections();
    fetchStats();
    fetchMaterials();
    fetchProducts();
    fetchStandards();
  }, [pagination.current, pagination.pageSize, filters, searchText]);

  useEffect(() => {
    if (selectedItemId && selectedItemType) {
      fetchStandardsForItem();
    }
  }, [selectedItemId, selectedItemType]);

  // Debug: Log when materials/products state changes
  useEffect(() => {
    console.log('🔍 Materials State Changed:', materials);
    console.log('🔍 Materials Array?', Array.isArray(materials));
    console.log('🔍 Materials Length:', materials.length);
  }, [materials]);

  useEffect(() => {
    console.log('🔍 Products State Changed:', products);
    console.log('🔍 Products Array?', Array.isArray(products));
    console.log('🔍 Products Length:', products.length);
  }, [products]);

  const fetchMaterials = async () => {
    try {
      const response = await materialService.getAll({ limit: 1000 });
      console.log('📦 Materials API Response:', response);
      console.log('📦 Response.success:', response?.success);
      console.log('📦 Response.data:', response?.data);
      console.log('📦 Response.meta:', response?.meta);
      console.log('📦 Is response.data array?', Array.isArray(response?.data));
      
      // Backend returns: { success: true, data: [...], meta: {...} }
      // API interceptor returns response.data, so we get { success, data, meta }
      // We need response.data to get the actual materials array
      const materialsData = response?.data || [];
      console.log('✅ Materials Data extracted:', materialsData);
      console.log('✅ Materials Count:', materialsData.length);
      console.log('✅ First material:', materialsData[0]);
      setMaterials(Array.isArray(materialsData) ? materialsData : []);
    } catch (error) {
      console.error('❌ Error fetching materials:', error);
      console.error('❌ Error details:', error.response?.data);
      message.error('Gagal memuat data material');
      setMaterials([]);
    }
  };

  const fetchProducts = async () => {
    try {
      const response = await productService.getAll({ limit: 1000 });
      console.log('📦 Products API Response:', response);
      console.log('📦 Response.success:', response?.success);
      console.log('📦 Response.data:', response?.data);
      console.log('📦 Response.meta:', response?.meta);
      console.log('📦 Is response.data array?', Array.isArray(response?.data));
      
      // Backend returns: { success: true, data: [...], meta: {...} }
      // API interceptor returns response.data, so we get { success, data, meta }
      // We need response.data to get the actual products array
      const productsData = response?.data || [];
      console.log('✅ Products Data extracted:', productsData);
      console.log('✅ Products Count:', productsData.length);
      console.log('✅ First product:', productsData[0]);
      setProducts(Array.isArray(productsData) ? productsData : []);
    } catch (error) {
      console.error('❌ Error fetching products:', error);
      console.error('❌ Error details:', error.response?.data);
      message.error('Gagal memuat data product');
      setProducts([]);
    }
  };

  const fetchStandards = async () => {
    try {
      const response = await qcService.getAllStandards({ limit: 1000 });
      const standardsData = response.data?.standards || [];
      setStandards(standardsData);
    } catch (error) {
      console.error('Error fetching standards:', error);
    }
  };

  const fetchStandardsForItem = async () => {
    try {
      const response = await qcService.getAllStandards({
        item_type: selectedItemType,
        item_id: selectedItemId,
        limit: 1000
      });
      const standardsData = response.data?.standards || [];
      setStandards(standardsData.filter(s => s.is_active));
    } catch (error) {
      console.error('Error fetching standards for item:', error);
    }
  };

  const fetchInspections = async () => {
    try {
      setLoading(true);
      const params = {
        page: pagination.current,
        limit: pagination.pageSize,
        ...filters
      };

      if (searchText) {
        params.search = searchText;
      }

      const response = await qcService.getAllInspections(params);

      setInspections(response.data);
      setPagination(prev => ({
        ...prev,
        total: response.pagination.total
      }));
    } catch (error) {
      message.error('Gagal memuat data inspeksi QC');
      console.error('Error fetching inspections:', error);
    } finally {
      setLoading(false);
    }
  };

  const fetchStats = async () => {
    try {
      const response = await qcService.getStatistics();
      console.log('📊 Stats API Response:', response);
      
      // Handle response structure safely
      const summary = response?.data?.summary || response?.summary || {};
      const byStatus = response?.data?.by_status || response?.by_status || [];
      
      setStats({
        total: summary.total_inspections || 0,
        pending: byStatus.find(s => s.status === 'pending')?.count || 0,
        passed: byStatus.find(s => s.status === 'passed')?.count || 0,
        failed: byStatus.find(s => s.status === 'failed')?.count || 0
      });
    } catch (error) {
      console.error('❌ Error fetching stats:', error);
      // Set default values on error
      setStats({
        total: 0,
        pending: 0,
        passed: 0,
        failed: 0
      });
    }
  };

  const handleSearch = (value) => {
    setSearchText(value);
    setPagination(prev => ({ ...prev, current: 1 }));
  };

  const handleFilterChange = (key, value) => {
    setFilters(prev => ({
      ...prev,
      [key]: value
    }));
    setPagination(prev => ({ ...prev, current: 1 }));
  };

  const handleClearFilters = () => {
    setFilters({});
    setSearchText('');
    setPagination(prev => ({ ...prev, current: 1 }));
  };

  const handleTableChange = (newPagination) => {
    setPagination(prev => ({
      ...prev,
      current: newPagination.current,
      pageSize: newPagination.pageSize
    }));
  };

  const handleDelete = async (id) => {
    try {
      await qcService.deleteInspection(id);
      message.success('Inspeksi berhasil dihapus');
      fetchInspections();
      fetchStats();
    } catch (error) {
      message.error(error.response?.data?.message || 'Gagal menghapus inspeksi');
    }
  };

  const handleApprove = async (id) => {
    try {
      await qcService.approveInspection(id, { approval_status: 'approved' });
      message.success('Inspeksi berhasil disetujui');
      fetchInspections();
      fetchStats();
    } catch (error) {
      message.error(error.response?.data?.message || 'Gagal menyetujui inspeksi');
    }
  };

  const handleReject = (record) => {
    Modal.confirm({
      title: 'Tolak Inspeksi',
      content: (
        <Input.TextArea
          placeholder="Masukkan alasan penolakan..."
          rows={4}
          id="rejection-reason"
        />
      ),
      onOk: async () => {
        const reason = document.getElementById('rejection-reason').value;
        if (!reason) {
          message.error('Alasan penolakan harus diisi');
          return Promise.reject();
        }
        
        try {
          await qcService.approveInspection(record.id, {
            approval_status: 'rejected',
            rejection_reason: reason
          });
          message.success('Inspeksi berhasil ditolak');
          fetchInspections();
          fetchStats();
        } catch (error) {
          message.error(error.response?.data?.message || 'Gagal menolak inspeksi');
          return Promise.reject();
        }
      }
    });
  };

  const generateReferenceNumber = (referenceType) => {
    const date = new Date();
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    const random = Math.floor(Math.random() * 1000).toString().padStart(3, '0');
    
    const prefixMap = {
      work_order: 'WO',
      purchase_order: 'PO',
      stock: 'STK',
      other: 'REF'
    };
    
    const prefix = prefixMap[referenceType] || 'REF';
    return `${prefix}-${year}${month}${day}-${random}`;
  };

  const generateBatchNumber = () => {
    const date = new Date();
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    const random = Math.floor(Math.random() * 10000).toString().padStart(4, '0');
    
    return `BATCH-${year}${month}${day}-${random}`;
  };

  const handleOpenModal = () => {
    setModalVisible(true);
    form.resetFields();
    setSelectedItemType('material');
    setSelectedItemId(null);
    
    // Auto-generate batch number dan reference number
    const batchNumber = generateBatchNumber();
    const referenceNumber = generateReferenceNumber('stock');
    
    form.setFieldsValue({
      batch_number: batchNumber,
      reference_number: referenceNumber,
      inspection_date: null,
      reference_type: 'stock',
      item_type: 'material'
    });
  };

  const handleCloseModal = () => {
    setModalVisible(false);
    form.resetFields();
    setSelectedItemType('material');
    setSelectedItemId(null);
  };

  const handleReferenceTypeChange = (value) => {
    const newReferenceNumber = generateReferenceNumber(value);
    
    // Auto-set item type based on reference type
    let autoItemType = null;
    if (value === 'work_order') {
      // Work Order → Product (hasil produksi)
      autoItemType = 'product';
    } else if (value === 'purchase_order') {
      // Purchase Order → Material (bahan baku dari supplier)
      autoItemType = 'material';
    }
    // Stock dan Other tetap bisa pilih manual
    
    const updates = { reference_number: newReferenceNumber };
    
    if (autoItemType) {
      updates.item_type = autoItemType;
      setSelectedItemType(autoItemType);
      setSelectedItemId(null);
      updates.item_id = undefined;
      updates.items = [];
    }
    
    form.setFieldsValue(updates);
  };

  const handleItemTypeChange = (value) => {
    setSelectedItemType(value);
    setSelectedItemId(null);
    form.setFieldsValue({ item_id: undefined, items: [] });
  };

  const handleItemChange = (value) => {
    setSelectedItemId(value);
    form.setFieldsValue({ items: [] });
  };

  const handleSubmit = async () => {
    try {
      const values = await form.validateFields();
      
      // Transform data sesuai dengan API
      const inspectionData = {
        inspection_date: values.inspection_date.format('YYYY-MM-DD'),
        reference_type: values.reference_type,
        reference_number: values.reference_number,
        item_type: values.item_type,
        item_id: values.item_id,
        batch_number: values.batch_number,
        quantity_inspected: values.quantity_inspected,
        notes: values.notes,
        items: values.items.map(item => ({
          standard_id: item.standard_id,
          parameter_name: standards.find(s => s.id === item.standard_id)?.parameter_name,
          measured_value: item.measured_value,
          min_value: standards.find(s => s.id === item.standard_id)?.min_value,
          max_value: standards.find(s => s.id === item.standard_id)?.max_value,
          target_value: standards.find(s => s.id === item.standard_id)?.target_value,
          unit: standards.find(s => s.id === item.standard_id)?.unit,
          result: item.result,
          remarks: item.remarks
        }))
      };

      await qcService.createInspection(inspectionData);
      message.success('Inspeksi QC berhasil dibuat');
      handleCloseModal();
      fetchInspections();
      fetchStats();
    } catch (error) {
      if (error.errorFields) {
        message.error('Mohon lengkapi semua field yang wajib diisi');
      } else {
        message.error(error.response?.data?.message || 'Gagal membuat inspeksi QC');
      }
    }
  };

  const getStatusTag = (status) => {
    const config = {
      pending: { color: 'orange', icon: <ClockCircleOutlined /> },
      passed: { color: 'green', icon: <CheckCircleOutlined /> },
      failed: { color: 'red', icon: <CloseCircleOutlined /> },
      partial: { color: 'blue', icon: <ClockCircleOutlined /> }
    };
    const statusConfig = config[status] || config.pending;
    return (
      <Tag color={statusConfig.color} icon={statusConfig.icon}>
        {status.toUpperCase()}
      </Tag>
    );
  };

  const getApprovalTag = (status) => {
    const config = {
      pending: { color: 'orange', text: 'MENUNGGU' },
      approved: { color: 'green', text: 'DISETUJUI' },
      rejected: { color: 'red', text: 'DITOLAK' }
    };
    const statusConfig = config[status] || config.pending;
    return <Tag color={statusConfig.color}>{statusConfig.text}</Tag>;
  };

  const columns = [
    {
      title: 'No. Inspeksi',
      dataIndex: 'inspection_number',
      key: 'inspection_number',
      width: 160,
      fixed: 'left',
      render: (text) => <strong>{text}</strong>
    },
    {
      title: 'Tanggal',
      dataIndex: 'inspection_date',
      key: 'inspection_date',
      width: 120,
      render: (date) => formatDate(date)
    },
    {
      title: 'Item',
      key: 'item',
      width: 200,
      render: (_, record) => {
        const item = record.material || record.product;
        return (
          <div>
            <div><strong>{item?.name || '-'}</strong></div>
            <div style={{ fontSize: '12px', color: '#888' }}>
              {item?.material_code || item?.product_code || '-'}
            </div>
          </div>
        );
      }
    },
    {
      title: 'Tipe',
      dataIndex: 'item_type',
      key: 'item_type',
      width: 100,
      render: (type) => (
        <Tag color={type === 'material' ? 'blue' : 'purple'}>
          {type === 'material' ? 'Material' : 'Product'}
        </Tag>
      )
    },
    {
      title: 'Referensi',
      key: 'reference',
      width: 150,
      render: (_, record) => (
        <div>
          <div style={{ fontSize: '12px', color: '#888' }}>
            {qcService.getReferenceTypeLabel(record.reference_type)}
          </div>
          <div>{record.reference_number || '-'}</div>
        </div>
      )
    },
    {
      title: 'Batch',
      dataIndex: 'batch_number',
      key: 'batch_number',
      width: 120
    },
    {
      title: 'Qty Inspeksi',
      key: 'quantity',
      width: 120,
      render: (_, record) => (
        <div>
          <div>{parseFloat(record.quantity_inspected).toFixed(2)}</div>
          <div style={{ fontSize: '12px', color: '#888' }}>{record.unit}</div>
        </div>
      )
    },
    {
      title: 'Hasil',
      key: 'result',
      width: 140,
      render: (_, record) => (
        <div>
          <div style={{ color: 'green' }}>✓ {parseFloat(record.quantity_passed).toFixed(2)}</div>
          <div style={{ color: 'red' }}>✗ {parseFloat(record.quantity_failed).toFixed(2)}</div>
        </div>
      )
    },
    {
      title: 'Status',
      dataIndex: 'status',
      key: 'status',
      width: 100,
      render: (status) => getStatusTag(status)
    },
    {
      title: 'Approval',
      dataIndex: 'approval_status',
      key: 'approval_status',
      width: 120,
      render: (status) => getApprovalTag(status)
    },
    {
      title: 'Inspector',
      key: 'inspector',
      width: 150,
      render: (_, record) => record.inspector?.name || '-'
    },
    {
      title: 'Aksi',
      key: 'action',
      fixed: 'right',
      width: 200,
      render: (_, record) => (
        <Space size="small">
          <Tooltip title="Lihat Detail">
            <Button
              type="primary"
              ghost
              size="small"
              icon={<EyeOutlined />}
              onClick={() => navigate(`/qc/inspections/${record.id}`)}
            />
          </Tooltip>
          
          {record.approval_status === 'pending' && (
            <>
              <Tooltip title="Edit">
                <Button
                  type="default"
                  size="small"
                  icon={<EditOutlined />}
                  onClick={() => navigate(`/qc/inspections/${record.id}/edit`)}
                />
              </Tooltip>
              
              <Tooltip title="Setujui">
                <Popconfirm
                  title="Apakah Anda yakin ingin menyetujui inspeksi ini?"
                  onConfirm={() => handleApprove(record.id)}
                  okText="Ya"
                  cancelText="Tidak"
                >
                  <Button
                    type="primary"
                    size="small"
                    icon={<CheckCircleOutlined />}
                  />
                </Popconfirm>
              </Tooltip>
              
              <Tooltip title="Tolak">
                <Button
                  danger
                  size="small"
                  icon={<CloseCircleOutlined />}
                  onClick={() => handleReject(record)}
                />
              </Tooltip>
              
              <Tooltip title="Hapus">
                <Popconfirm
                  title="Apakah Anda yakin ingin menghapus inspeksi ini?"
                  onConfirm={() => handleDelete(record.id)}
                  okText="Ya"
                  cancelText="Tidak"
                >
                  <Button
                    danger
                    size="small"
                    icon={<DeleteOutlined />}
                  />
                </Popconfirm>
              </Tooltip>
            </>
          )}
        </Space>
      )
    }
  ];

  return (
    <div style={{ padding: '24px' }}>
      {/* Header */}
      <div style={{ marginBottom: '24px' }}>
        <h1 style={{ fontSize: '24px', fontWeight: 'bold', marginBottom: '8px' }}>
          Inspeksi Quality Control
        </h1>
        <p style={{ color: '#888' }}>Kelola dan monitor inspeksi kualitas</p>
      </div>

      {/* Statistics Cards */}
      <Row gutter={16} style={{ marginBottom: '24px' }}>
        <Col xs={24} sm={12} md={6}>
          <Card>
            <Statistic
              title="Total Inspeksi"
              value={stats.total}
              prefix={<CheckCircleOutlined />}
              valueStyle={{ color: '#1890ff' }}
            />
          </Card>
        </Col>
        <Col xs={24} sm={12} md={6}>
          <Card>
            <Statistic
              title="Pending"
              value={stats.pending}
              prefix={<ClockCircleOutlined />}
              valueStyle={{ color: '#fa8c16' }}
            />
          </Card>
        </Col>
        <Col xs={24} sm={12} md={6}>
          <Card>
            <Statistic
              title="Passed"
              value={stats.passed}
              prefix={<CheckCircleOutlined />}
              valueStyle={{ color: '#52c41a' }}
            />
          </Card>
        </Col>
        <Col xs={24} sm={12} md={6}>
          <Card>
            <Statistic
              title="Failed"
              value={stats.failed}
              prefix={<CloseCircleOutlined />}
              valueStyle={{ color: '#ff4d4f' }}
            />
          </Card>
        </Col>
      </Row>

      {/* Filters and Actions */}
      <Card style={{ marginBottom: '16px' }}>
        <Row gutter={[16, 16]}>
          <Col xs={24} sm={12} md={8}>
            <Search
              placeholder="Cari nomor inspeksi, batch..."
              allowClear
              enterButton={<SearchOutlined />}
              onSearch={handleSearch}
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
            />
          </Col>
          <Col xs={24} sm={12} md={4}>
            <Select
              style={{ width: '100%' }}
              placeholder="Status"
              allowClear
              onChange={(value) => handleFilterChange('status', value)}
              value={filters.status}
            >
              <Option value="pending">Pending</Option>
              <Option value="passed">Passed</Option>
              <Option value="failed">Failed</Option>
              <Option value="partial">Partial</Option>
            </Select>
          </Col>
          <Col xs={24} sm={12} md={4}>
            <Select
              style={{ width: '100%' }}
              placeholder="Approval"
              allowClear
              onChange={(value) => handleFilterChange('approval_status', value)}
              value={filters.approval_status}
            >
              <Option value="pending">Pending</Option>
              <Option value="approved">Approved</Option>
              <Option value="rejected">Rejected</Option>
            </Select>
          </Col>
          <Col xs={24} sm={12} md={4}>
            <Select
              style={{ width: '100%' }}
              placeholder="Tipe Item"
              allowClear
              onChange={(value) => handleFilterChange('item_type', value)}
              value={filters.item_type}
            >
              <Option value="material">Material</Option>
              <Option value="product">Product</Option>
            </Select>
          </Col>
          <Col xs={24} sm={24} md={4}>
            <Space>
              <Button
                icon={<ReloadOutlined />}
                onClick={fetchInspections}
              >
                Refresh
              </Button>
              <Button
                icon={<FilterOutlined />}
                onClick={handleClearFilters}
              >
                Reset
              </Button>
            </Space>
          </Col>
        </Row>
        <Row style={{ marginTop: '16px' }}>
          <Col span={24}>
            <Button
              type="primary"
              icon={<PlusOutlined />}
              onClick={handleOpenModal}
              size="large"
            >
              Buat Inspeksi Baru
            </Button>
          </Col>
        </Row>
      </Card>

      {/* Table */}
      <Card>
        <Table
          columns={columns}
          dataSource={inspections}
          rowKey="id"
          loading={loading}
          pagination={{
            ...pagination,
            showSizeChanger: true,
            showTotal: (total) => `Total ${total} inspeksi`,
            pageSizeOptions: ['10', '20', '50', '100']
          }}
          onChange={handleTableChange}
          scroll={{ x: 1800 }}
          size="small"
        />
      </Card>

      {/* Create Inspection Modal */}
      <Modal
        title="Buat Inspeksi QC Baru"
        open={modalVisible}
        onCancel={handleCloseModal}
        onOk={handleSubmit}
        width={900}
        okText="Simpan"
        cancelText="Batal"
      >
        <Form
          form={form}
          layout="vertical"
          initialValues={{
            inspection_date: null,
            reference_type: 'stock',
            item_type: 'material'
          }}
        >
          <Alert
            message="Informasi"
            description={
              <div>
                <p><strong>Tipe Referensi:</strong></p>
                <ul style={{ marginBottom: 0, paddingLeft: 20 }}>
                  <li><strong>Work Order:</strong> Inspeksi produk hasil produksi → Item otomatis <strong>Product</strong></li>
                  <li><strong>Purchase Order:</strong> Inspeksi bahan baku dari supplier → Item otomatis <strong>Material</strong></li>
                  <li><strong>Stock:</strong> Inspeksi item yang sudah ada di gudang → Pilih Material atau Product</li>
                  <li><strong>Lainnya:</strong> Inspeksi ad-hoc → Pilih Material atau Product</li>
                </ul>
              </div>
            }
            type="info"
            showIcon
            style={{ marginBottom: 16 }}
          />

          <Row gutter={16}>
            <Col span={8}>
              <Form.Item
                name="inspection_date"
                label="Tanggal Inspeksi"
                rules={[{ required: true, message: 'Tanggal harus diisi' }]}
              >
                <DatePicker style={{ width: '100%' }} />
              </Form.Item>
            </Col>
            <Col span={8}>
              <Form.Item
                name="reference_type"
                label="Tipe Referensi"
                rules={[{ required: true, message: 'Tipe referensi harus diisi' }]}
              >
                <Select onChange={handleReferenceTypeChange}>
                  <Option value="work_order">Work Order</Option>
                  <Option value="purchase_order">Purchase Order</Option>
                  <Option value="stock">Stock</Option>
                  <Option value="other">Lainnya</Option>
                </Select>
              </Form.Item>
            </Col>
            <Col span={8}>
              <Form.Item
                name="reference_number"
                label="Nomor Referensi"
              >
                <Input 
                  placeholder="Auto-generated" 
                  addonAfter={
                    <ReloadOutlined 
                      onClick={() => {
                        const refType = form.getFieldValue('reference_type') || 'stock';
                        const newRef = generateReferenceNumber(refType);
                        form.setFieldsValue({ reference_number: newRef });
                      }}
                      style={{ cursor: 'pointer' }}
                    />
                  }
                />
              </Form.Item>
            </Col>
          </Row>

          <Row gutter={16}>
            <Col span={8}>
              <Form.Item
                name="item_type"
                label="Tipe Item"
                rules={[{ required: true, message: 'Tipe item harus diisi' }]}
                tooltip={{
                  title: 'Work Order = Product, Purchase Order = Material, Stock/Other = Pilih manual',
                  icon: <QuestionCircleOutlined />
                }}
              >
                <Select 
                  onChange={handleItemTypeChange}
                  disabled={
                    form.getFieldValue('reference_type') === 'work_order' ||
                    form.getFieldValue('reference_type') === 'purchase_order'
                  }
                >
                  <Option value="material">Material (Bahan Baku)</Option>
                  <Option value="product">Product (Hasil Produksi)</Option>
                </Select>
              </Form.Item>
            </Col>
            <Col span={16}>
              <Form.Item
                name="item_id"
                label={selectedItemType === 'material' ? 'Pilih Material' : 'Pilih Product'}
                rules={[{ required: true, message: 'Item harus diisi' }]}
              >
                <Select
                  showSearch
                  placeholder={
                    selectedItemType === 'material' 
                      ? 'Pilih bahan baku yang akan diinspeksi' 
                      : 'Pilih produk yang akan diinspeksi'
                  }
                  optionFilterProp="children"
                  onChange={handleItemChange}
                  notFoundContent={
                    <div style={{ padding: '20px', textAlign: 'center' }}>
                      <p>Tidak ada data</p>
                      <small>
                        {selectedItemType === 'material' 
                          ? `Belum ada material (${materials.length} items loaded)` 
                          : `Belum ada product (${products.length} items loaded)`}
                      </small>
                      <br />
                      <small style={{ color: '#999' }}>
                        Debug: Type={selectedItemType}, Materials={materials.length}, Products={products.length}
                      </small>
                    </div>
                  }
                  onFocus={() => {
                    console.log('🔽 Dropdown focused');
                    console.log('   Selected Type:', selectedItemType);
                    console.log('   Materials:', materials);
                    console.log('   Products:', products);
                    console.log('   Materials Count:', materials.length);
                    console.log('   Products Count:', products.length);
                  }}
                >
                  {(() => {
                    console.log('🎨 Rendering dropdown options');
                    console.log('   Type:', selectedItemType);
                    console.log('   Materials available:', materials.length);
                    console.log('   Products available:', products.length);
                    
                    if (selectedItemType === 'material') {
                      console.log('   Rendering materials:', materials);
                      return materials.map(m => (
                        <Option key={m.id} value={m.id}>
                          {m.sku} - {m.name}
                        </Option>
                      ));
                    } else {
                      console.log('   Rendering products:', products);
                      return products.map(p => (
                        <Option key={p.id} value={p.id}>
                          {p.sku} - {p.name}
                        </Option>
                      ));
                    }
                  })()}
                </Select>
              </Form.Item>
            </Col>
          </Row>

          <Row gutter={16}>
            <Col span={12}>
              <Form.Item
                name="batch_number"
                label="Nomor Batch"
                rules={[{ required: true, message: 'Nomor batch harus diisi' }]}
              >
                <Input 
                  placeholder="Auto-generated" 
                  addonAfter={
                    <ReloadOutlined 
                      onClick={() => {
                        const newBatch = generateBatchNumber();
                        form.setFieldsValue({ batch_number: newBatch });
                      }}
                      style={{ cursor: 'pointer' }}
                    />
                  }
                />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item
                name="quantity_inspected"
                label="Jumlah Diperiksa"
                rules={[{ required: true, message: 'Jumlah harus diisi' }]}
              >
                <InputNumber
                  style={{ width: '100%' }}
                  min={0}
                  placeholder="Contoh: 100"
                />
              </Form.Item>
            </Col>
          </Row>

          <Form.Item
            name="notes"
            label="Catatan"
          >
            <TextArea rows={3} placeholder="Catatan tambahan (opsional)" />
          </Form.Item>

          <Divider>Item Inspeksi</Divider>

          <Form.List name="items">
            {(fields, { add, remove }) => (
              <>
                {fields.map(({ key, name, ...restField }) => (
                  <Card
                    key={key}
                    size="small"
                    style={{ marginBottom: 8 }}
                    extra={
                      <MinusCircleOutlined
                        onClick={() => remove(name)}
                        style={{ color: 'red' }}
                      />
                    }
                  >
                    <Row gutter={16}>
                      <Col span={12}>
                        <Form.Item
                          {...restField}
                          name={[name, 'standard_id']}
                          label="Standar QC"
                          rules={[{ required: true, message: 'Standar harus diisi' }]}
                        >
                          <Select
                            placeholder="Pilih standar QC"
                            showSearch
                            optionFilterProp="children"
                          >
                            {standards.map(s => (
                              <Option key={s.id} value={s.id}>
                                {s.standard_code} - {s.parameter_name}
                              </Option>
                            ))}
                          </Select>
                        </Form.Item>
                      </Col>
                      <Col span={6}>
                        <Form.Item
                          {...restField}
                          name={[name, 'measured_value']}
                          label="Nilai Terukur"
                          rules={[{ required: true, message: 'Nilai harus diisi' }]}
                        >
                          <InputNumber style={{ width: '100%' }} placeholder="15.5" />
                        </Form.Item>
                      </Col>
                      <Col span={6}>
                        <Form.Item
                          {...restField}
                          name={[name, 'result']}
                          label="Hasil"
                          rules={[{ required: true, message: 'Hasil harus diisi' }]}
                        >
                          <Select>
                            <Option value="pass">Pass</Option>
                            <Option value="fail">Fail</Option>
                            <Option value="na">N/A</Option>
                          </Select>
                        </Form.Item>
                      </Col>
                    </Row>
                    <Row>
                      <Col span={24}>
                        <Form.Item
                          {...restField}
                          name={[name, 'remarks']}
                          label="Keterangan"
                        >
                          <Input placeholder="Keterangan tambahan (opsional)" />
                        </Form.Item>
                      </Col>
                    </Row>
                  </Card>
                ))}
                <Button
                  type="dashed"
                  onClick={() => add()}
                  block
                  icon={<PlusOutlined />}
                  disabled={!selectedItemId}
                >
                  Tambah Item Inspeksi
                </Button>
                {!selectedItemId && (
                  <Alert
                    message="Pilih item terlebih dahulu untuk menambah item inspeksi"
                    type="warning"
                    showIcon
                    style={{ marginTop: 8 }}
                  />
                )}
              </>
            )}
          </Form.List>
        </Form>
      </Modal>
    </div>
  );
};

export default QCInspections;
