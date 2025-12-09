import React, { useState, useEffect } from 'react';
import {
  Table,
  Card,
  Tag,
  Button,
  Space,
  Row,
  Col,
  Statistic,
  Input,
  Select,
  message,
  Modal,
  Form,
  InputNumber,
  Popconfirm
} from 'antd';
import {
  // Inbox as InboxOutlined, // Temporarily disabled
  Search as SearchOutlined,
  Refresh as ReloadOutlined,
  Warning as WarningOutlined,
  Add as PlusOutlined,
  Edit as EditOutlined,
  Delete as DeleteOutlined,
  Error as ExclamationCircleOutlined
} from '@mui/icons-material';
import api from '../../services/api';
import * as XLSX from 'xlsx';
import ExportButton from '../../components/common/ExportButton';
import { ActionTooltip } from '../../components/ui';

const { Search } = Input;
const { Option } = Select;

const SemiFinishedGoods = () => {
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(false);
  const [modalVisible, setModalVisible] = useState(false);
  const [editingProduct, setEditingProduct] = useState(null);
  const [form] = Form.useForm();
  const [filters, setFilters] = useState({
    search: '',
    status: null
  });
  const [stats, setStats] = useState({
    total: 0,
    totalStock: 0,
    lowStock: 0,
    upperSandal: 0
  });

  useEffect(() => {
    fetchSemiFinishedGoods();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filters]);

  const fetchSemiFinishedGoods = async () => {
    setLoading(true);
    try {
      const params = {
        type: 'semi_finished',
        ...(filters.search && { search: filters.search }),
        ...(filters.status && { status: filters.status })
      };

      const response = await api.get('/products', { params });
      const productsData = response.data?.data?.products || response.data?.data || response.data || [];
      
      setProducts(productsData);

      // Calculate stats
      const totalStock = productsData.reduce((sum, p) => sum + (p.stock || 0), 0);
      const lowStock = productsData.filter(p => p.stock <= (p.min_stock || 0)).length;
      const upperSandal = productsData.filter(p => 
        p.name?.toLowerCase().includes('upper')
      ).length;

      setStats({
        total: productsData.length,
        totalStock,
        lowStock,
        upperSandal
      });

    } catch (error) {
      console.error('Error fetching semi-finished goods:', error);
      message.error('Failed to load semi-finished goods');
    } finally {
      setLoading(false);
    }
  };

  // eslint-disable-next-line no-unused-vars
  const handleExport = () => {
    try {
      const exportData = products.map(p => ({
        SKU: p.sku,
        'Product Name': p.name,
        Type: p.type,
        Category: p.category,
        Stock: p.stock,
        'Min Stock': p.min_stock,
        Size: p.size,
        Color: p.color,
        Status: p.status
      }));

      const ws = XLSX.utils.json_to_sheet(exportData);
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, 'Semi-Finished Goods');
      XLSX.writeFile(wb, `semi-finished-goods-${new Date().toISOString().split('T')[0]}.xlsx`);
      message.success('Data berhasil di-export');
    } catch (error) {
      console.error('Export error:', error);
      message.error('Gagal export data');
    }
  };

  const handleAddProduct = async (values) => {
    try {
      if (editingProduct) {
        // Update existing product - ensure product_type matches type
        await api.put(`/products/${editingProduct.id}`, {
          ...values,
          type: 'semi_finished',
          product_type: 'semi_finished' // Ensure consistency
        });
        message.success('Produk berhasil diupdate');
      } else {
        // Add new product - ensure product_type matches type
        await api.post('/products', {
          ...values,
          type: 'semi_finished',
          product_type: 'semi_finished' // Ensure consistency
        });
        message.success('Semi-finished product berhasil ditambahkan');
      }
      setModalVisible(false);
      setEditingProduct(null);
      form.resetFields();
      fetchSemiFinishedGoods();
    } catch (error) {
      console.error('Error saving product:', error);
      message.error(error.response?.data?.message || 'Gagal menyimpan produk');
    }
  };

  const handleEdit = (record) => {
    setEditingProduct(record);
    form.setFieldsValue(record);
    setModalVisible(true);
  };

  const handleDelete = async (id) => {
    try {
      await api.delete(`/products/${id}`);
      message.success('Produk berhasil dihapus');
      fetchSemiFinishedGoods();
    } catch (error) {
      console.error('Error deleting product:', error);
      message.error(error.response?.data?.message || 'Gagal menghapus produk');
    }
  };

  const columns = [
    {
      title: 'SKU',
      dataIndex: 'sku',
      key: 'sku',
      width: 150,
      fixed: 'left',
      render: (sku) => <Tag color="blue">{sku}</Tag>
    },
    {
      title: 'Product Name',
      dataIndex: 'name',
      key: 'name',
      width: 250,
      ellipsis: true,
    },
    {
      title: 'Stock',
      dataIndex: 'stock',
      key: 'stock',
      width: 100,
      align: 'right',
      render: (stock, record) => {
        const isLow = stock <= (record.min_stock || 0);
        return (
          <Space>
            <span style={{ color: isLow ? 'red' : 'inherit', fontWeight: isLow ? 'bold' : 'normal' }}>
              {stock?.toLocaleString()}
            </span>
            {isLow && <WarningOutlined style={{ color: 'red' }} />}
          </Space>
        );
      }
    },
    {
      title: 'Min Stock',
      dataIndex: 'min_stock',
      key: 'min_stock',
      width: 100,
      align: 'right',
      render: (minStock) => minStock?.toLocaleString() || 0
    },
    {
      title: 'Size',
      dataIndex: 'size',
      key: 'size',
      width: 80
    },
    {
      title: 'Color',
      dataIndex: 'color',
      key: 'color',
      width: 100
    },
    {
      title: 'Status',
      dataIndex: 'status',
      key: 'status',
      width: 100,
      render: (status) => {
        const colors = {
          active: 'green',
          inactive: 'red'
        };
        return <Tag color={colors[status]}>{status}</Tag>;
      }
    },
    {
      title: 'Aksi',
      key: 'action',
      width: 120,
      fixed: 'right',
      render: (_, record) => (
        <Space size="small">
          <ActionTooltip title="Edit">
            <Button 
              type="primary" 
              icon={<EditOutlined />} 
              size="small"
              onClick={() => handleEdit(record)}
            />
          </ActionTooltip>
          <Popconfirm
            title="Apakah Anda yakin ingin menghapus produk ini?"
            onConfirm={() => handleDelete(record.id)}
            icon={<ExclamationCircleOutlined style={{ color: 'red' }} />}
          >
            <Button 
              type="primary" 
              danger 
              icon={<DeleteOutlined />} 
              size="small"
            />
          </Popconfirm>
        </Space>
      )
    }
  ];

  return (
    <div>
      {/* Statistics Cards */}
      <Row gutter={16} style={{ marginBottom: 16 }}>
        <Col xs={24} sm={12} md={6}>
          <Card>
            <Statistic
              title="Total Items"
              value={stats.total}
              // prefix={<InboxOutlined />}
              valueStyle={{ color: '#1890ff' }}
            />
          </Card>
        </Col>
        <Col xs={24} sm={12} md={6}>
          <Card>
            <Statistic
              title="Total Stock"
              value={stats.totalStock}
              valueStyle={{ color: '#52c41a' }}
            />
          </Card>
        </Col>
        <Col xs={24} sm={12} md={6}>
          <Card>
            <Statistic
              title="Low Stock Items"
              value={stats.lowStock}
              // prefix={<WarningOutlined />}
              valueStyle={{ color: stats.lowStock > 0 ? '#ff4d4f' : '#52c41a' }}
            />
          </Card>
        </Col>
        <Col xs={24} sm={12} md={6}>
          <Card>
            <Statistic
              title="Upper Sandal"
              value={stats.upperSandal}
              valueStyle={{ color: '#722ed1' }}
            />
          </Card>
        </Col>
      </Row>

      {/* Main Card */}
      <Card>
        {/* Search and Actions */}
        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 16 }}>
          <Space>
            <Search
              placeholder="Cari produk"
              allowClear
              enterButton={<SearchOutlined />}
              style={{ width: 250 }}
              onSearch={(value) => setFilters({ ...filters, search: value })}
            />
          </Space>
          <Space>
            <Button 
              icon={<ReloadOutlined />} 
              onClick={fetchSemiFinishedGoods}
            >
              Refresh
            </Button>
            <ExportButton
              data={products.map(p => ({
                sku: p.sku,
                name: p.name,
                type: p.type,
                category: p.category || '-',
                stock: p.stock || 0,
                min_stock: p.min_stock || 0,
                unit: p.unit,
                status: p.status === 'active' ? 'Active' : 'Inactive'
              }))}
              filename="semi_finished_goods"
              title="Semi-Finished Goods List"
              columns={[
                { key: 'sku', header: 'SKU' },
                { key: 'name', header: 'Product Name' },
                { key: 'type', header: 'Type' },
                { key: 'category', header: 'Category' },
                { key: 'stock', header: 'Stock' },
                { key: 'min_stock', header: 'Min Stock' },
                { key: 'unit', header: 'Unit' },
                { key: 'status', header: 'Status' }
              ]}
              disabled={loading || products.length === 0}
            />
            <Button 
              type="primary" 
              icon={<PlusOutlined />}
              onClick={() => {
                setEditingProduct(null);
                form.resetFields();
                setModalVisible(true);
              }}
            >
              Tambah Produk
            </Button>
          </Space>
        </div>

        {/* Filters */}
        <Row gutter={16} style={{ marginBottom: 16 }}>
          <Col xs={24} md={12}>
            <Select
              placeholder="Filter by Status"
              allowClear
              style={{ width: '100%' }}
              onChange={(value) => setFilters({ ...filters, status: value })}
              value={filters.status}
            >
              <Option value="active">Active</Option>
              <Option value="inactive">Inactive</Option>
            </Select>
          </Col>
          <Col xs={24} md={12}>
            <Button 
              onClick={() => setFilters({ search: '', status: null })}
              style={{ width: '100%' }}
            >
              Reset Filter
            </Button>
          </Col>
        </Row>

        {/* Table */}
        <Table
          columns={columns}
          dataSource={products}
          rowKey="id"
          loading={loading}
          pagination={{
            pageSize: 10,
            showSizeChanger: true,
            showQuickJumper: true,
            showTotal: (total, range) => `${range[0]}-${range[1]} dari ${total} items`
          }}
          scroll={{ x: 1400 }}
        />
      </Card>

      {/* Add/Edit Product Modal */}
      <Modal
        title={editingProduct ? "Edit Semi-Finished Product" : "Tambah Semi-Finished Product"}
        open={modalVisible}
        onCancel={() => {
          setModalVisible(false);
          setEditingProduct(null);
          form.resetFields();
        }}
        onOk={() => form.submit()}
        width={600}
        okText="Simpan"
        cancelText="Batal"
      >
        <Form
          form={form}
          layout="vertical"
          onFinish={handleAddProduct}
        >
          <Row gutter={16}>
            <Col span={12}>
              <Form.Item
                name="sku"
                label="SKU"
                rules={[{ required: true, message: 'SKU harus diisi' }]}
              >
                <Input placeholder="Contoh: UPPER-001" />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item
                name="name"
                label="Nama Produk"
                rules={[{ required: true, message: 'Nama produk harus diisi' }]}
              >
                <Input placeholder="Contoh: Upper Sandal Merah" />
              </Form.Item>
            </Col>
          </Row>

          <Row gutter={16}>
            <Col span={8}>
              <Form.Item
                name="size"
                label="Ukuran"
              >
                <Select placeholder="Pilih ukuran" allowClear>
                  <Option value="6">6</Option>
                  <Option value="7">7</Option>
                  <Option value="8">8</Option>
                  <Option value="9">9</Option>
                  <Option value="10">10</Option>
                  <Option value="11">11</Option>
                  <Option value="12">12</Option>
                  <Option value="13">13</Option>
                  <Option value="14">14</Option>
                </Select>
              </Form.Item>
            </Col>
            <Col span={8}>
              <Form.Item
                name="color"
                label="Warna"
              >
                <Input placeholder="Contoh: Merah" />
              </Form.Item>
            </Col>
          </Row>

          <Row gutter={16}>
            <Col span={12}>
              <Form.Item
                name="min_stock"
                label="Minimum Stok"
                initialValue={10}
              >
                <InputNumber
                  style={{ width: '100%' }}
                  placeholder="0"
                  min={0}
                />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item
                name="status"
                label="Status"
                initialValue="active"
              >
                <Select>
                  <Option value="active">Active</Option>
                  <Option value="inactive">Inactive</Option>
                </Select>
              </Form.Item>
            </Col>
          </Row>

          <Form.Item
            name="description"
            label="Deskripsi"
          >
            <Input.TextArea rows={3} placeholder="Deskripsi produk (opsional)" />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
};

export default SemiFinishedGoods;
