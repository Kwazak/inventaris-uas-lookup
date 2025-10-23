import React, { useState, useEffect } from 'react';
import { 
  Table, 
  Button, 
  Space, 
  Input, 
  Modal, 
  Form, 
  Select, 
  InputNumber, 
  message,
  Popconfirm,
  Card,
  Row,
  Col,
  Statistic,
  Tag
} from 'antd';
import { 
  PlusOutlined, 
  EditOutlined, 
  DeleteOutlined, 
  SearchOutlined,
  ExclamationCircleOutlined,
  DownloadOutlined
} from '@ant-design/icons';
import { bomService } from '../../api/bom';
import { productService } from '../../api/product';
import { materialService } from '../../api/material';
import { formatCurrency, formatDate } from '../../utils/helpers';
import { validationRules } from '../../utils/validators';
import FilterPanel from '../../components/ui/FilterPanel';
import BOMForm from '../../components/forms/BOMForm';

const { Search } = Input;
const { Option } = Select;

const BOM = () => {
  const [BOMItems, setBOMItems] = useState([]);
  const [products, setProducts] = useState([]);
  const [materials, setMaterials] = useState([]);
  const [loading, setLoading] = useState(false);
  const [pagination, setPagination] = useState({
    current: 1,
    pageSize: 10,
    total: 0
  });
  const [filters, setFilters] = useState({});
  const [searchText, setSearchText] = useState('');
  const [modalVisible, setModalVisible] = useState(false);
  const [editingBOM, setEditingBOM] = useState(null);
  const [form] = Form.useForm();
  const [stats, setStats] = useState({
    total: 0,
    products: 0,
    materials: 0
  });
  const [viewMode, setViewMode] = useState('grouped'); // 'grouped' or 'flat'
  
  useEffect(() => {
    fetchBOMItems();
    fetchProducts();
    fetchMaterials();
    fetchStats();
  }, [pagination.current, pagination.pageSize, filters, searchText]);
  
  const fetchBOMItems = async () => {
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
      
      const response = await bomService.getBOMs(params);
      
      setBOMItems(response.data);
      setPagination(prev => ({
        ...prev,
        total: response.meta.totalItems
      }));
    } catch (error) {
      message.error('Gagal memuat data BOM');
    } finally {
      setLoading(false);
    }
  };
  
  // Transform flat BOM data to grouped by product
  const getGroupedBOMData = () => {
    const grouped = {};
    
    BOMItems.forEach(bom => {
      const productId = bom.product_id;
      if (!grouped[productId]) {
        grouped[productId] = {
          id: productId,
          product_id: productId,
          product: bom.product,
          materials: []
        };
      }
      grouped[productId].materials.push({
        id: bom.id,
        material_id: bom.material_id,
        material: bom.material,
        quantity: bom.quantity
      });
    });
    
    return Object.values(grouped);
  };
  
  const tableData = viewMode === 'grouped' ? getGroupedBOMData() : BOMItems;
  
  const fetchProducts = async () => {
    try {
      const response = await productService.getProducts({ limit: 1000 });
      setProducts(response.data);
    } catch (error) {
      message.error('Gagal memuat data produk');
    }
  };
  
  const fetchMaterials = async () => {
    try {
      const response = await materialService.getMaterials({ limit: 1000 });
      setMaterials(response.data);
    } catch (error) {
      message.error('Gagal memuat data bahan baku');
    }
  };
  
  const fetchStats = async () => {
    try {
      const response = await bomService.getBOMs({ limit: 1000 });
      const data = response.data;
      
      const uniqueProducts = new Set(data.map(item => item.product_id)).size;
      const uniqueMaterials = new Set(data.map(item => item.material_id)).size;
      
      setStats({
        total: data.length,
        products: uniqueProducts,
        materials: uniqueMaterials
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
    setEditingBOM(null);
    setModalVisible(true);
    form.resetFields();
  };
  
  const handleEdit = (record) => {
    setEditingBOM(record);
    setModalVisible(true);
    form.setFieldsValue({
      product_id: record.product_id,
      material_id: record.material_id,
      quantity: record.quantity
    });
  };
  
  const handleDelete = async (id) => {
    try {
      await bomService.deleteBOM(id);
      message.success('BOM berhasil dihapus');
      fetchBOMItems();
      fetchStats();
    } catch (error) {
      message.error('Gagal menghapus BOM');
    }
  };
  
  const handleSubmit = async (values) => {
    try {
      if (editingBOM) {
        // Edit mode - single BOM update
        await bomService.updateBOM(editingBOM.id, values);
        message.success('BOM berhasil diperbarui');
      } else {
        // Create mode - can be batch or single
        const response = await bomService.createBOM(values);
        
        // Handle batch creation response
        if (response.errors && response.errors.length > 0) {
          // Some succeeded, some failed
          message.warning({
            content: (
              <div>
                <div>{response.message}</div>
                <div style={{ fontSize: '12px', marginTop: 8 }}>
                  {response.errors.map((err, idx) => {
                    // Extract string from error (could be string or object)
                    const errorText = typeof err === 'string' ? err : err.msg || err.message || JSON.stringify(err);
                    return <div key={idx}>• {errorText}</div>;
                  })}
                </div>
              </div>
            ),
            duration: 5
          });
        } else {
          // All succeeded
          message.success(response.message || 'BOM berhasil ditambahkan');
        }
      }
      
      setModalVisible(false);
      form.resetFields();
      fetchBOMItems();
      fetchStats();
    } catch (error) {
      // Handle complete failure
      const errorMsg = error.response?.data?.message || 
                       error.message || 
                       (editingBOM ? 'Gagal memperbarui BOM' : 'Gagal menambahkan BOM');
      
      if (error.response?.data?.errors) {
        message.error({
          content: (
            <div>
              <div>{errorMsg}</div>
              <div style={{ fontSize: '12px', marginTop: 8 }}>
                {error.response.data.errors.map((err, idx) => {
                  // Extract string from error (could be string or object)
                  const errorText = typeof err === 'string' ? err : err.msg || err.message || JSON.stringify(err);
                  return <div key={idx}>• {errorText}</div>;
                })}
              </div>
            </div>
          ),
          duration: 5
        });
      } else {
        message.error(errorMsg);
      }
    }
  };
  
  const columns = [
    {
      title: 'Produk',
      dataIndex: ['product', 'name'],
      key: 'product',
      render: (productName, record) => (
        <div>
          <div style={{ fontWeight: 500 }}>{productName}</div>
          <div style={{ fontSize: '12px', color: '#8c8c8c' }}>
            SKU: {record.product?.sku}
          </div>
        </div>
      ),
    },
    ...(viewMode === 'flat' ? [
      {
        title: 'Bahan Baku',
        dataIndex: ['material', 'name'],
        key: 'material',
        render: (materialName, record) => (
          <div>
            <div>{materialName}</div>
            <div style={{ fontSize: '12px', color: '#8c8c8c' }}>
              SKU: {record.material?.sku} | Satuan: {record.material?.unit}
            </div>
          </div>
        ),
      },
      {
        title: 'Jumlah',
        dataIndex: 'quantity',
        key: 'quantity',
        render: (value, record) => (
          <div>
            <div>{value}</div>
            <div style={{ fontSize: '12px', color: '#8c8c8c' }}>
              {record.material?.unit}
            </div>
          </div>
        ),
      },
      {
        title: 'Aksi',
        key: 'action',
        render: (_, record) => (
          <Space size="middle">
            <Button 
              type="primary" 
              icon={<EditOutlined />} 
              size="small"
              onClick={() => handleEdit(record)}
            />
            <Popconfirm
              title="Apakah Anda yakin ingin menghapus BOM ini?"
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
      }
    ] : [
      {
        title: 'Jumlah Material',
        key: 'materialCount',
        render: (_, record) => (
          <Tag color="blue">{record.materials?.length || 0} Material</Tag>
        ),
      }
    ]),
  ];
  
  return (
    <div>
      <Row gutter={16} style={{ marginBottom: 16 }}>
        <Col span={8}>
          <Card>
            <Statistic title="Total BOM" value={stats.total} />
          </Card>
        </Col>
        <Col span={8}>
          <Card>
            <Statistic title="Produk" value={stats.products} />
          </Card>
        </Col>
        <Col span={8}>
          <Card>
            <Statistic title="Bahan Baku" value={stats.materials} />
          </Card>
        </Col>
      </Row>
      
      <Card>
        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 16 }}>
          <Space>
            <Search
              placeholder="Cari BOM"
              allowClear
              enterButton={<SearchOutlined />}
              style={{ width: 250 }}
              onSearch={handleSearch}
            />
            <Button.Group>
              <Button 
                type={viewMode === 'grouped' ? 'primary' : 'default'}
                onClick={() => setViewMode('grouped')}
              >
                Grouped View
              </Button>
              <Button 
                type={viewMode === 'flat' ? 'primary' : 'default'}
                onClick={() => setViewMode('flat')}
              >
                Detail View
              </Button>
            </Button.Group>
          </Space>
          <Space>
            <Button 
              type="primary" 
              icon={<PlusOutlined />} 
              onClick={handleAdd}
            >
              Tambah BOM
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
            <Form.Item name="product_id" label="Produk">
              <Select placeholder="Pilih produk" allowClear>
                {products.map(product => (
                  <Option key={product.id} value={product.id}>
                    {product.name}
                  </Option>
                ))}
              </Select>
            </Form.Item>
          </Col>
          <Col xs={24} sm={12} md={8} lg={6}>
            <Form.Item name="material_id" label="Bahan Baku">
              <Select placeholder="Pilih bahan baku" allowClear>
                {materials.map(material => (
                  <Option key={material.id} value={material.id}>
                    {material.name}
                  </Option>
                ))}
              </Select>
            </Form.Item>
          </Col>
        </FilterPanel>
        
        <Table
          columns={columns}
          dataSource={tableData}
          rowKey={(record) => viewMode === 'grouped' ? `product-${record.product_id}` : record.id}
          pagination={viewMode === 'flat' ? {
            ...pagination,
            showSizeChanger: true,
            showQuickJumper: true,
            showTotal: (total, range) => `${range[0]}-${range[1]} dari ${total} items`,
          } : false}
          loading={loading}
          onChange={handleTableChange}
          expandable={viewMode === 'grouped' ? {
            expandedRowRender: (record) => (
              <Table
                columns={[
                  {
                    title: 'Bahan Baku',
                    dataIndex: ['material', 'name'],
                    key: 'material',
                    render: (materialName, mat) => (
                      <div>
                        <div>{materialName}</div>
                        <div style={{ fontSize: '12px', color: '#8c8c8c' }}>
                          SKU: {mat.material?.sku}
                        </div>
                      </div>
                    ),
                  },
                  {
                    title: 'Jumlah',
                    dataIndex: 'quantity',
                    key: 'quantity',
                    render: (value, mat) => `${value} ${mat.material?.unit || ''}`,
                  },
                  {
                    title: 'Aksi',
                    key: 'action',
                    render: (_, mat) => (
                      <Space size="middle">
                        <Button 
                          type="primary" 
                          icon={<EditOutlined />} 
                          size="small"
                          onClick={() => handleEdit({
                            id: mat.id,
                            product_id: record.product_id,
                            product: record.product,
                            material_id: mat.material_id,
                            material: mat.material,
                            quantity: mat.quantity
                          })}
                        />
                        <Popconfirm
                          title="Apakah Anda yakin ingin menghapus material ini?"
                          onConfirm={() => handleDelete(mat.id)}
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
                ]}
                dataSource={record.materials}
                pagination={false}
                rowKey={(mat) => mat.id}
              />
            ),
            rowExpandable: (record) => record.materials && record.materials.length > 0,
          } : undefined}
        />
      </Card>
      
      <Modal
        title={editingBOM ? 'Edit BOM' : 'Tambah BOM'}
        open={modalVisible}
        onCancel={() => setModalVisible(false)}
        footer={null}
        width={600}
      >
        <BOMForm
          form={form}
          initialValues={editingBOM}
          products={products}
          materials={materials}
          onSubmit={handleSubmit}
          onCancel={() => setModalVisible(false)}
        />
      </Modal>
    </div>
  );
};

export default BOM;