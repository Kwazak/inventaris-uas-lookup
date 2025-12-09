import React, { useState, useEffect } from 'react';
import { 
  Table, 
  Button, 
  Space, 
  Tag, 
  Input, 
  Modal, 
  Form, 
  Select, 
  message,
  Popconfirm,
  Card,
  Row,
  Col,
  Statistic
} from 'antd';
import { 
  Add as PlusOutlined, 
  Edit as EditOutlined, 
  Delete as DeleteOutlined, 
  Search as SearchOutlined,
  Error as ExclamationCircleOutlined
} from '@mui/icons-material';
import { productService } from '../../services';
import { formatCurrency, getStatusColor, getStatusText } from '../../utils/helpers';
import { FilterPanel, ActionTooltip } from '../../components/ui';
import ProductForm from '../../components/forms/ProductForm';
import ExportButton from '../../components/common/ExportButton';

const { Search } = Input;
const { Option } = Select;

const Products = () => {
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(false);
  const [pagination, setPagination] = useState({
    current: 1,
    pageSize: 10,
    total: 0
  });
  const [filters, setFilters] = useState({});
  const [searchText, setSearchText] = useState('');
  const [modalVisible, setModalVisible] = useState(false);
  const [editingProduct, setEditingProduct] = useState(null);
  const [form] = Form.useForm();
  const [stats, setStats] = useState({
    total: 0,
    active: 0,
    inactive: 0,
    lowStock: 0
  });
  
  useEffect(() => {
    fetchProducts();
    fetchStats();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pagination.current, pagination.pageSize, filters, searchText]);
  
  const fetchProducts = async () => {
    try {
      setLoading(true);
      const params = {
        page: pagination.current,
        limit: pagination.pageSize,
        product_type: 'finished', // Only show finished products
        ...filters
      };
      
      if (searchText) {
        params.search = searchText;
      }
      
      const response = await productService.getProducts(params);
      
      setProducts(response.data || []);
      setPagination(prev => ({
        ...prev,
        total: response.meta?.totalItems || response.meta?.total || 0
      }));
    } catch (error) {
      console.error('Error fetching products:', error);
      message.error('Gagal memuat data produk');
    } finally {
      setLoading(false);
    }
  };
  
  const fetchStats = async () => {
    try {
      const response = await productService.getProducts({ 
        limit: 1000,
        product_type: 'finished' // Only count finished products
      });
      const data = response.data;
      
      setStats({
        total: data.length,
        active: data.filter(item => item.status === 'active').length,
        inactive: data.filter(item => item.status === 'inactive').length,
        lowStock: data.filter(item => item.stock <= item.min_stock).length
      });
    } catch (error) {
      console.error('Error fetching stats:', error);
    }
  };
  
  const handleTableChange = (newPagination) => {
    setPagination(newPagination);
  };
  
  const handleSearch = (value) => {
    setSearchText(value);
    setPagination(prev => ({ ...prev, current: 1 }));
  };
  
  const handleFilter = (newFilters) => {
    setFilters(newFilters);
    setPagination(prev => ({ ...prev, current: 1 }));
  };
  
  const handleAdd = () => {
    setEditingProduct(null);
    setModalVisible(true);
    form.resetFields();
    // Set default status for new products
    form.setFieldsValue({ status: 'active' });
  };
  
  const handleEdit = (record) => {
    setEditingProduct(record);
    setModalVisible(true);
    // 🔒 SECURITY: Remove stock from form values when editing
    // Stock field should not be in form state to prevent accidental submission
    const { stock, ...editableFields } = record;
    
    // 🔧 FIX: Convert price fields to numbers for form validation
    const formValues = {
      ...editableFields,
      unit_price: editableFields.unit_price ? parseFloat(editableFields.unit_price) : null,
      wholesale_price: editableFields.wholesale_price ? parseFloat(editableFields.wholesale_price) : null,
      wholesale_min_qty: editableFields.wholesale_min_qty ? parseInt(editableFields.wholesale_min_qty) : null,
      min_stock: editableFields.min_stock ? parseInt(editableFields.min_stock) : 0
    };
    
    form.setFieldsValue(formValues);
  };
  
  const handleDelete = async (id) => {
    try {
      await productService.delete(id);
      message.success('Produk berhasil dihapus');
      fetchProducts();
      fetchStats();
    } catch (error) {
      message.error('Gagal menghapus produk');
    }
  };
  
  const handleSubmit = async (values) => {
    try {
      console.log('🚀 Products.jsx handleSubmit');
      console.log('📝 Editing Product:', editingProduct);
      console.log('📦 Values from form:', values);
      
      if (editingProduct) {
        console.log('✏️ Calling update with ID:', editingProduct.id);
        console.log('📤 Payload being sent:', values);
        await productService.update(editingProduct.id, values);
        message.success('Produk berhasil diperbarui');
      } else {
        console.log('➕ Calling create');
        await productService.create(values);
        message.success('Produk berhasil ditambahkan');
      }
      
      setModalVisible(false);
      fetchProducts();
      fetchStats();
    } catch (error) {
      console.error('❌ handleSubmit error:', error);
      console.error('❌ Error response:', error.response?.data);
      message.error(editingProduct ? 'Gagal memperbarui produk' : 'Gagal menambahkan produk');
    }
  };
  
  // eslint-disable-next-line no-unused-vars
  const handleExport = async () => {
    try {
      const response = await productService.exportProducts(filters);
      
      // Create download link
      const url = window.URL.createObjectURL(new Blob([response]));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `products_${Date.now()}.xlsx`);
      document.body.appendChild(link);
      link.click();
      link.remove();
      
      message.success('Data berhasil diekspor');
    } catch (error) {
      message.error('Gagal mengekspor data');
    }
  };
  
  const columns = [
    {
      title: 'SKU',
      dataIndex: 'sku',
      key: 'sku',
      sorter: true,
    },
    {
      title: 'Nama',
      dataIndex: 'name',
      key: 'name',
      sorter: true,
    },
    {
      title: 'Ukuran',
      dataIndex: 'size',
      key: 'size',
      render: (text) => text || '-',
    },
    {
      title: 'Warna',
      dataIndex: 'color',
      key: 'color',
      render: (text) => text || '-',
    },
    {
      title: 'Harga Satuan',
      dataIndex: 'unit_price',
      key: 'unit_price',
      render: (value, record) => (
        <div>
          <div>{formatCurrency(value)}</div>
          {record.wholesale_price && record.wholesale_min_qty && (
            <div style={{ fontSize: '12px', color: '#1890ff' }}>
              Grosir: {formatCurrency(record.wholesale_price)} 
              <span style={{ color: '#8c8c8c' }}> (min {record.wholesale_min_qty})</span>
            </div>
          )}
        </div>
      ),
      sorter: true,
    },
    {
      title: 'Stok',
      dataIndex: 'stock',
      key: 'stock',
      render: (value, record) => {
        const isLowStock = value <= record.min_stock;
        return (
          <span style={{ color: isLowStock ? '#cf1322' : undefined }}>
            {value}
          </span>
        );
      },
      sorter: true,
    },
    {
      title: 'Stok Minimum',
      dataIndex: 'min_stock',
      key: 'min_stock',
    },
    {
      title: 'Status',
      dataIndex: 'status',
      key: 'status',
      render: (value) => (
        <Tag color={getStatusColor(value)}>
          {getStatusText(value)}
        </Tag>
      ),
    },
    {
      title: 'Aksi',
      key: 'action',
      render: (_, record) => (
        <Space size="middle">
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
      ),
    },
  ];
  
  return (
    <div>
      <Row gutter={16} style={{ marginBottom: 16 }}>
        <Col span={6}>
          <Card>
            <Statistic title="Total Produk" value={stats.total} />
          </Card>
        </Col>
        <Col span={6}>
          <Card>
            <Statistic title="Aktif" value={stats.active} valueStyle={{ color: '#3f8600' }} />
          </Card>
        </Col>
        <Col span={6}>
          <Card>
            <Statistic title="Tidak Aktif" value={stats.inactive} valueStyle={{ color: '#cf1322' }} />
          </Card>
        </Col>
        <Col span={6}>
          <Card>
            <Statistic title="Stok Menipis" value={stats.lowStock} valueStyle={{ color: '#cf1322' }} />
          </Card>
        </Col>
      </Row>
      
      <Card>
        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 16 }}>
          <Space>
            <Search
              placeholder="Cari produk"
              allowClear
              enterButton={<SearchOutlined />}
              style={{ width: 250 }}
              onSearch={handleSearch}
            />
          </Space>
          <Space>
            <ExportButton
              data={products.map(prod => ({
                sku: prod.sku,
                name: prod.name,
                category: prod.category || '-',
                stock: prod.stock || 0,
                unit: prod.unit,
                price: formatCurrency(prod.price || 0),
                min_stock: prod.min_stock || 0,
                status: getStatusText(prod.status)
              }))}
              filename="products"
              title="Products List"
              columns={[
                { key: 'sku', header: 'SKU' },
                { key: 'name', header: 'Name' },
                { key: 'category', header: 'Category' },
                { key: 'stock', header: 'Stock' },
                { key: 'unit', header: 'Unit' },
                { key: 'price', header: 'Price' },
                { key: 'min_stock', header: 'Min Stock' },
                { key: 'status', header: 'Status' }
              ]}
              disabled={loading || products.length === 0}
            />
            <Button 
              type="primary" 
              icon={<PlusOutlined />} 
              onClick={handleAdd}
            >
              Tambah Produk
            </Button>
          </Space>
        </div>
        
        <FilterPanel
          filters={filters}
          onFilterChange={handleFilter}
          onReset={() => {
            setFilters({});
            setSearchText('');
            setPagination(prev => ({ ...prev, current: 1 }));
          }}
        >
          <Col xs={24} sm={12} md={8} lg={6}>
            <Form.Item name="status" label="Status">
              <Select placeholder="Pilih status" allowClear>
                <Option value="active">Aktif</Option>
                <Option value="inactive">Tidak Aktif</Option>
              </Select>
            </Form.Item>
          </Col>
        </FilterPanel>
        
        <Table
          columns={columns}
          dataSource={products}
          rowKey="id"
          pagination={{
            ...pagination,
            showSizeChanger: true,
            showQuickJumper: true,
            showTotal: (total, range) => `${range[0]}-${range[1]} dari ${total} items`,
          }}
          loading={loading}
          onChange={handleTableChange}
        />
      </Card>
      
      <Modal
        title={editingProduct ? 'Edit Produk' : 'Tambah Produk'}
        open={modalVisible}
        onCancel={() => setModalVisible(false)}
        footer={null}
        width={600}
      >
        <ProductForm
          form={form}
          initialValues={editingProduct}
          onSubmit={handleSubmit}
          onCancel={() => setModalVisible(false)}
        />
      </Modal>
    </div>
  );
};

export default Products;