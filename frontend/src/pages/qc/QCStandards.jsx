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
  Statistic,
  message,
  Modal,
  Form,
  Select,
  InputNumber,
  Popconfirm,
  Switch,
  Tooltip
} from 'antd';
import {
  Add as PlusOutlined,
  Edit as EditOutlined,
  Delete as DeleteOutlined,
  Search as SearchOutlined,
  FilterAlt as FilterOutlined,
  Refresh as ReloadOutlined,
  CheckCircle as CheckCircleOutlined,
  Block as StopOutlined,
  ArrowBack as ArrowLeftOutlined
} from '@mui/icons-material';
import { useNavigate } from 'react-router-dom';
import qcService from '../../services/qcService';
import { materialService } from '../../services/materialService';
import { productService } from '../../services/productService';
import { ActionTooltip } from '../../components/ui';
import ExportButton from '../../components/common/ExportButton';

const { Search } = Input;
const { Option } = Select;
const { TextArea } = Input;

const QCStandards = ({ itemType = 'all' }) => {
  const navigate = useNavigate();
  const [standards, setStandards] = useState([]);
  const [materials, setMaterials] = useState([]);
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(false);
  const [modalVisible, setModalVisible] = useState(false);
  const [editingStandard, setEditingStandard] = useState(null);
  const [form] = Form.useForm();
  const [pagination, setPagination] = useState({
    current: 1,
    pageSize: 10,
    total: 0
  });
  const [filters, setFilters] = useState({});
  const [searchText, setSearchText] = useState('');
  const [stats, setStats] = useState({
    total: 0,
    active: 0,
    inactive: 0
  });

  useEffect(() => {
    fetchStandards();
    fetchMaterials();
    fetchProducts();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pagination.current, pagination.pageSize, filters, searchText, itemType]);

  const fetchStandards = async () => {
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

      // Filter by item_type if specified
      if (itemType !== 'all') {
        params.item_type = itemType;
      }

      const response = await qcService.getAllStandards(params);

      // Handle response structure - backend returns { success, data: { standards, pagination } }
      const standardsData = response.data?.standards || [];
      const paginationData = response.data?.pagination || { total: 0 };

      setStandards(standardsData);
      setPagination(prev => ({
        ...prev,
        total: paginationData.total
      }));

      // Calculate stats
      const active = standardsData.filter(s => s.is_active).length;
      setStats({
        total: paginationData.total,
        active: active,
        inactive: paginationData.total - active
      });
    } catch (error) {
      message.error('Gagal memuat data standar QC');
      console.error('Error fetching standards:', error);
    } finally {
      setLoading(false);
    }
  };

  const fetchMaterials = async () => {
    try {
      const response = await materialService.getAll({ limit: 1000 });
      // Handle response structure - check if data is in response.data.materials or response.data
      const materialsData = response.data?.materials || response.data || [];
      setMaterials(materialsData);
    } catch (error) {
      console.error('Error fetching materials:', error);
    }
  };

  const fetchProducts = async () => {
    try {
      const response = await productService.getAll({ limit: 1000 });
      // Handle response structure - check if data is in response.data.products or response.data
      const productsData = response.data?.products || response.data || [];
      setProducts(productsData);
    } catch (error) {
      console.error('Error fetching products:', error);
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

  const handleCreate = () => {
    setEditingStandard(null);
    form.resetFields();
    setModalVisible(true);
  };

  const handleEdit = (record) => {
    setEditingStandard(record);
    form.setFieldsValue({
      ...record,
      min_value: record.min_value ? parseFloat(record.min_value) : null,
      max_value: record.max_value ? parseFloat(record.max_value) : null,
      target_value: record.target_value ? parseFloat(record.target_value) : null
    });
    setModalVisible(true);
  };

  const handleDelete = async (id) => {
    try {
      await qcService.deleteStandard(id);
      message.success('Standar QC berhasil dihapus');
      fetchStandards();
    } catch (error) {
      message.error(error.response?.data?.message || 'Gagal menghapus standar QC');
    }
  };

  const handleSubmit = async () => {
    try {
      const values = await form.validateFields();
      
      // Validation
      const validation = qcService.validateStandardData(values);
      if (!validation.isValid) {
        Object.values(validation.errors).forEach(error => {
          message.error(error);
        });
        return;
      }

      if (editingStandard) {
        await qcService.updateStandard(editingStandard.id, values);
        message.success('Standar QC berhasil diperbarui');
      } else {
        await qcService.createStandard(values);
        message.success('Standar QC berhasil dibuat');
      }

      setModalVisible(false);
      form.resetFields();
      fetchStandards();
    } catch (error) {
      if (error.errorFields) {
        message.error('Mohon lengkapi semua field yang wajib diisi');
      } else {
        message.error(error.response?.data?.message || 'Gagal menyimpan standar QC');
      }
    }
  };

  const handleCancel = () => {
    setModalVisible(false);
    form.resetFields();
    setEditingStandard(null);
  };

  const columns = [
    {
      title: 'Kode Standar',
      dataIndex: 'standard_code',
      key: 'standard_code',
      width: 160,
      fixed: 'left',
      render: (text) => <strong>{text}</strong>
    },
    {
      title: 'Item',
      key: 'item',
      width: 200,
      render: (_, record) => {
        // Use item_name and item_sku from backend JOIN query
        const itemName = record.item_name || record.item?.name || '-';
        const itemSku = record.item_sku || record.item?.sku || '-';
        
        return (
          <div>
            <div><strong>{itemName}</strong></div>
            <div style={{ fontSize: '12px', color: '#888' }}>
              {itemSku}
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
      title: 'Parameter',
      dataIndex: 'parameter_name',
      key: 'parameter_name',
      width: 150
    },
    {
      title: 'Min',
      dataIndex: 'min_value',
      key: 'min_value',
      width: 80,
      align: 'right',
      render: (value) => value ? parseFloat(value).toFixed(2) : '-'
    },
    {
      title: 'Max',
      dataIndex: 'max_value',
      key: 'max_value',
      width: 80,
      align: 'right',
      render: (value) => value ? parseFloat(value).toFixed(2) : '-'
    },
    {
      title: 'Target',
      dataIndex: 'target_value',
      key: 'target_value',
      width: 80,
      align: 'right',
      render: (value) => value ? parseFloat(value).toFixed(2) : '-'
    },
    {
      title: 'Unit',
      dataIndex: 'unit',
      key: 'unit',
      width: 60
    },
    {
      title: 'Metode Test',
      dataIndex: 'test_method',
      key: 'test_method',
      width: 180,
      ellipsis: true
    },
    {
      title: 'Sampling Size',
      dataIndex: 'sampling_size',
      key: 'sampling_size',
      width: 100,
      align: 'center'
    },
    {
      title: 'Status',
      dataIndex: 'is_active',
      key: 'is_active',
      width: 100,
      render: (isActive) => (
        <Tag color={isActive ? 'green' : 'red'} icon={isActive ? <CheckCircleOutlined /> : <StopOutlined />}>
          {isActive ? 'AKTIF' : 'NONAKTIF'}
        </Tag>
      )
    },
    {
      title: 'Aksi',
      key: 'action',
      fixed: 'right',
      width: 120,
      render: (_, record) => (
        <Space size="small">
          <ActionTooltip title="Edit">
            <Button
              type="primary"
              ghost
              size="small"
              icon={<EditOutlined />}
              onClick={() => handleEdit(record)}
            />
          </ActionTooltip>
          <Tooltip title="Hapus">
            <Popconfirm
              title="Apakah Anda yakin ingin menghapus standar ini?"
              description="Standar yang sudah digunakan tidak dapat dihapus."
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
        </Space>
      )
    }
  ];

  // Dynamic title based on itemType
  const getTitle = () => {
    if (itemType === 'material') return 'Standar QC Bahan Baku';
    if (itemType === 'product') return 'Standar QC Produk';
    return 'Standar Quality Control';
  };

  const getDescription = () => {
    if (itemType === 'material') return 'Kelola standar kualitas untuk bahan baku';
    if (itemType === 'product') return 'Kelola standar kualitas untuk produk';
    return 'Kelola standar kualitas untuk material dan produk';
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
            {getTitle()}
          </h1>
          <p style={{ color: '#888' }}>{getDescription()}</p>
        </Space>
      </div>

      {/* Statistics Cards */}
      <Row gutter={16} style={{ marginBottom: '24px' }}>
        <Col xs={24} sm={8}>
          <Card>
            <Statistic
              title="Total Standar"
              value={stats.total}
              prefix={<CheckCircleOutlined />}
              valueStyle={{ color: '#1890ff' }}
            />
          </Card>
        </Col>
        <Col xs={24} sm={8}>
          <Card>
            <Statistic
              title="Aktif"
              value={stats.active}
              prefix={<CheckCircleOutlined />}
              valueStyle={{ color: '#52c41a' }}
            />
          </Card>
        </Col>
        <Col xs={24} sm={8}>
          <Card>
            <Statistic
              title="Nonaktif"
              value={stats.inactive}
              prefix={<StopOutlined />}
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
              placeholder="Cari kode standar, parameter..."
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
              placeholder="Tipe Item"
              allowClear
              onChange={(value) => handleFilterChange('item_type', value)}
              value={filters.item_type}
            >
              <Option value="material">Material</Option>
              <Option value="product">Product</Option>
            </Select>
          </Col>
          <Col xs={24} sm={12} md={4}>
            <Select
              style={{ width: '100%' }}
              placeholder="Status"
              allowClear
              onChange={(value) => handleFilterChange('is_active', value)}
              value={filters.is_active}
            >
              <Option value="true">Aktif</Option>
              <Option value="false">Nonaktif</Option>
            </Select>
          </Col>
          <Col xs={24} sm={12} md={8}>
            <Space>
              <Button
                icon={<ReloadOutlined />}
                onClick={fetchStandards}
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
            <Space>
              <ExportButton
                data={standards.map(std => ({
                  code: std.code,
                  item_type: std.item_type === 'material' ? 'Material' : std.item_type === 'semi_finished' ? 'Semi-Finished' : 'Finished Product',
                  item_code: std.item_code,
                  item_name: std.item_name,
                  standard_name: std.standard_name,
                  description: std.description || '-',
                  min_value: std.min_value || '-',
                  max_value: std.max_value || '-',
                  tolerance: std.tolerance || '-',
                  unit: std.unit || '-',
                  is_active: std.is_active ? 'Active' : 'Inactive'
                }))}
                filename="qc_standards"
                title="QC Standards"
                columns={[
                  { key: 'code', header: 'Code' },
                  { key: 'item_type', header: 'Item Type' },
                  { key: 'item_code', header: 'Item Code' },
                  { key: 'item_name', header: 'Item Name' },
                  { key: 'standard_name', header: 'Standard Name' },
                  { key: 'description', header: 'Description' },
                  { key: 'min_value', header: 'Min Value' },
                  { key: 'max_value', header: 'Max Value' },
                  { key: 'tolerance', header: 'Tolerance' },
                  { key: 'unit', header: 'Unit' },
                  { key: 'is_active', header: 'Status' }
                ]}
                disabled={loading || standards.length === 0}
              />
              <Button
                type="primary"
                icon={<PlusOutlined />}
                onClick={handleCreate}
                size="large"
              >
                Buat Standar Baru
              </Button>
            </Space>
          </Col>
        </Row>
      </Card>

      {/* Table */}
      <Card>
        <Table
          columns={columns}
          dataSource={standards}
          rowKey="id"
          loading={loading}
          pagination={{
            ...pagination,
            showSizeChanger: true,
            showTotal: (total) => `Total ${total} standar`,
            pageSizeOptions: ['10', '20', '50', '100']
          }}
          onChange={handleTableChange}
          scroll={{ x: 1600 }}
          size="small"
        />
      </Card>

      {/* Modal Form */}
      <Modal
        title={editingStandard ? 'Edit Standar QC' : 'Buat Standar QC Baru'}
        open={modalVisible}
        onOk={handleSubmit}
        onCancel={handleCancel}
        width={800}
        okText="Simpan"
        cancelText="Batal"
      >
        <Form
          form={form}
          layout="vertical"
          initialValues={{
            is_active: true,
            sampling_size: 1
          }}
        >
          <Row gutter={16}>
            <Col span={12}>
              <Form.Item
                name="standard_code"
                label="Kode Standar"
                rules={[{ required: true, message: 'Kode standar harus diisi' }]}
              >
                <Input placeholder="contoh: QCS-M-001-WEIGHT" />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item
                name="item_type"
                label="Tipe Item"
                rules={[{ required: true, message: 'Tipe item harus dipilih' }]}
              >
                <Select placeholder="Pilih tipe item">
                  <Option value="material">Material</Option>
                  <Option value="product">Product</Option>
                </Select>
              </Form.Item>
            </Col>
          </Row>

          <Form.Item
            noStyle
            shouldUpdate={(prevValues, currentValues) => prevValues.item_type !== currentValues.item_type}
          >
            {({ getFieldValue }) => {
              const itemType = getFieldValue('item_type');
              return (
                <Form.Item
                  name="item_id"
                  label="Item"
                  rules={[{ required: true, message: 'Item harus dipilih' }]}
                >
                  <Select
                    placeholder="Pilih item"
                    showSearch
                    optionFilterProp="children"
                  >
                    {itemType === 'material' && materials.map(m => (
                      <Option key={m.id} value={m.id}>
                        {m.material_code} - {m.name}
                      </Option>
                    ))}
                    {itemType === 'product' && products.map(p => (
                      <Option key={p.id} value={p.id}>
                        {p.product_code} - {p.name}
                      </Option>
                    ))}
                  </Select>
                </Form.Item>
              );
            }}
          </Form.Item>

          <Form.Item
            name="parameter_name"
            label="Nama Parameter"
            rules={[{ required: true, message: 'Nama parameter harus diisi' }]}
          >
            <Input placeholder="contoh: Weight, Moisture Content, Temperature" />
          </Form.Item>

          <Form.Item
            name="specification"
            label="Spesifikasi"
          >
            <TextArea rows={2} placeholder="Deskripsi spesifikasi parameter" />
          </Form.Item>

          <Row gutter={16}>
            <Col span={8}>
              <Form.Item
                name="min_value"
                label="Nilai Minimum"
              >
                <InputNumber style={{ width: '100%' }} placeholder="0" />
              </Form.Item>
            </Col>
            <Col span={8}>
              <Form.Item
                name="max_value"
                label="Nilai Maksimum"
              >
                <InputNumber style={{ width: '100%' }} placeholder="100" />
              </Form.Item>
            </Col>
            <Col span={8}>
              <Form.Item
                name="target_value"
                label="Nilai Target"
              >
                <InputNumber style={{ width: '100%' }} placeholder="50" />
              </Form.Item>
            </Col>
          </Row>

          <Row gutter={16}>
            <Col span={12}>
              <Form.Item
                name="unit"
                label="Unit Pengukuran"
              >
                <Input placeholder="contoh: kg, mm, %, °C" />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item
                name="sampling_size"
                label="Ukuran Sampel"
              >
                <InputNumber style={{ width: '100%' }} min={1} placeholder="1" />
              </Form.Item>
            </Col>
          </Row>

          <Form.Item
            name="test_method"
            label="Metode Pengujian"
          >
            <Input placeholder="contoh: Digital scale measurement, Visual inspection" />
          </Form.Item>

          <Form.Item
            name="notes"
            label="Catatan"
          >
            <TextArea rows={3} placeholder="Catatan tambahan..." />
          </Form.Item>

          <Form.Item
            name="is_active"
            label="Status"
            valuePropName="checked"
          >
            <Switch checkedChildren="Aktif" unCheckedChildren="Nonaktif" />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
};

export default QCStandards;
