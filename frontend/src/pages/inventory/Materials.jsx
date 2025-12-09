import React, { useState, useEffect } from 'react';
import { 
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
  Statistic,
  Table
} from 'antd';
import { 
  Edit as EditOutlined, 
  Delete as DeleteOutlined, 
  Search as SearchOutlined,
  Error as ExclamationCircleOutlined
} from '@mui/icons-material';
import { materialService, supplierService } from '../../services';
import { formatCurrency, getStatusColor, getStatusText } from '../../utils/helpers';
import { useDebounce } from '../../utils/mobileUtils';
import { FilterPanel, ActionTooltip } from '../../components/ui';
import MaterialForm from '../../components/forms/MaterialForm';
import EmptyState from '../../components/common/EmptyState';
import ExportButton from '../../components/common/ExportButton';

const { Search } = Input;
const { Option } = Select;

const Materials = () => {
  const [materials, setMaterials] = useState([]);
  const [suppliers, setSuppliers] = useState([]);
  const [loading, setLoading] = useState(false);
  const [pagination, setPagination] = useState({
    current: 1,
    pageSize: 10,
    total: 0
  });
  const [filters, setFilters] = useState({});
  const [searchText, setSearchText] = useState('');
  const [modalVisible, setModalVisible] = useState(false);
  const [editingMaterial, setEditingMaterial] = useState(null);
  const [form] = Form.useForm();
  const [stats, setStats] = useState({
    total: 0,
    active: 0,
    inactive: 0,
    lowStock: 0
  });
  
  // Mobile optimization hooks  
  const debouncedSearch = useDebounce(searchText, 300);
  
  // Note: Pull-to-refresh dan responsive features archived
  // See: /new_features/mobile_ui_ux/ for full implementation
  
  // Fetch materials function
  const fetchMaterials = async () => {
    try {
      setLoading(true);
      const params = {
        page: pagination.current,
        limit: pagination.pageSize,
        ...filters
      };
      
      if (debouncedSearch) {
        params.search = debouncedSearch;
      }
      
      const response = await materialService.getMaterials(params);
      setMaterials(response.data);
      setPagination({ 
        ...pagination, 
        total: response.total 
      });
    } catch (error) {
      message.error('Gagal mengambil data material');
      console.error('Fetch error:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchMaterials();
    fetchSuppliers();
    fetchStats();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pagination.current, pagination.pageSize, filters, debouncedSearch]);
  
  const fetchSuppliers = async () => {
    try {
      const response = await supplierService.getSuppliers({ limit: 100 });
      setSuppliers(response.data);
    } catch (error) {
      message.error('Gagal memuat data pemasok');
    }
  };
  
  const fetchStats = async () => {
    try {
      const response = await materialService.getMaterials({ limit: 1000 });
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
  
  // eslint-disable-next-line no-unused-vars
  const handleAdd = () => {
    setEditingMaterial(null);
    setModalVisible(true);
    form.resetFields();
    // Set default status for new materials
    form.setFieldsValue({ status: 'active' });
  };
  
  const handleEdit = (record) => {
    setEditingMaterial(record);
    setModalVisible(true);
    // 🔒 SECURITY: Remove stock from form values when editing
    // Stock field should not be in form state to prevent accidental submission
    const { stock, ...editableFields } = record;
    
    // 🔧 FIX: Convert price fields to numbers for form validation
    const formValues = {
      ...editableFields,
      unit_price: editableFields.unit_price ? parseFloat(editableFields.unit_price) : null,
      min_stock: editableFields.min_stock ? parseInt(editableFields.min_stock) : 0
    };
    
    form.setFieldsValue(formValues);
  };
  
  const handleDelete = async (id) => {
    try {
      await materialService.deleteMaterial(id);
      message.success('Bahan baku berhasil dihapus');
      fetchMaterials();
      fetchStats();
    } catch (error) {
      message.error('Gagal menghapus bahan baku');
    }
  };
  
  const handleSubmit = async (values) => {
    try {
      if (editingMaterial) {
        await materialService.updateMaterial(editingMaterial.id, values);
        message.success('Bahan baku berhasil diperbarui');
      } else {
        await materialService.createMaterial(values);
        message.success('Bahan baku berhasil ditambahkan');
      }
      
      setModalVisible(false);
      fetchMaterials();
      fetchStats();
    } catch (error) {
      message.error(editingMaterial ? 'Gagal memperbarui bahan baku' : 'Gagal menambahkan bahan baku');
    }
  };
  
  // eslint-disable-next-line no-unused-vars
  const handleExport = async () => {
    try {
      const response = await materialService.exportMaterials(filters);
      
      // Create download link
      const url = window.URL.createObjectURL(new Blob([response]));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `materials_${Date.now()}.xlsx`);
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
      title: 'Kategori',
      dataIndex: 'category',
      key: 'category',
      render: (text) => text || '-',
    },
    {
      title: 'Satuan',
      dataIndex: 'unit',
      key: 'unit',
    },
    {
      title: 'Harga Satuan',
      dataIndex: 'unit_price',
      key: 'unit_price',
      render: (value) => formatCurrency(value),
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
      title: 'Pemasok',
      key: 'suppliers',
      render: (_, record) => {
        // Show suppliers from supplier_materials relationship
        if (record.SupplierMaterials && record.SupplierMaterials.length > 0) {
          return (
            <Space direction="vertical" size="small">
              {record.SupplierMaterials.map((sm, idx) => (
                <div key={idx} style={{ fontSize: '12px' }}>
                  <Tag color="blue">{sm.Supplier?.name || 'Unknown'}</Tag>
                  <div style={{ color: '#8c8c8c' }}>
                    {formatCurrency(sm.price)} | Lead: {sm.lead_time_days}d | Min: {sm.minimum_order_qty}
                  </div>
                </div>
              ))}
            </Space>
          );
        }
        return <Tag color="default">Belum ada supplier</Tag>;
      },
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
            title="Apakah Anda yakin ingin menghapus bahan baku ini?"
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
    <div style={{ padding: '0 4px' }}>
      <Row gutter={[16, 16]} style={{ marginBottom: 24 }}>
        <Col xs={24} sm={12} md={6}>
          <Card>
            <Statistic title="Total Bahan Baku" value={stats.total} />
          </Card>
        </Col>
        <Col xs={24} sm={12} md={6}>
          <Card>
            <Statistic title="Aktif" value={stats.active} valueStyle={{ color: '#3f8600' }} />
          </Card>
        </Col>
        <Col xs={24} sm={12} md={6}>
          <Card>
            <Statistic title="Tidak Aktif" value={stats.inactive} valueStyle={{ color: '#cf1322' }} />
          </Card>
        </Col>
        <Col xs={24} sm={12} md={6}>
          <Card>
            <Statistic title="Stok Menipis" value={stats.lowStock} valueStyle={{ color: '#cf1322' }} />
          </Card>
        </Col>
      </Row>
      
      <Card>
        <div style={{ 
          display: 'flex', 
          flexDirection: 'row',
          flexWrap: 'wrap',
          gap: '12px',
          justifyContent: 'space-between', 
          marginBottom: 16 
        }}>
          <div style={{ flex: '1 1 auto', minWidth: '200px', maxWidth: '400px' }}>
            <Search
              placeholder="Cari bahan baku"
              allowClear
              enterButton={<SearchOutlined />}
              onSearch={handleSearch}
            />
          </div>
          <Space wrap>
            <ExportButton
              data={materials.map(mat => ({
                code: mat.code,
                name: mat.name,
                type: mat.type,
                supplier: mat.supplier?.name || '-',
                stock: mat.stock || 0,
                unit: mat.unit,
                unit_price: formatCurrency(mat.unit_price || 0),
                min_stock: mat.min_stock || 0,
                status: getStatusText(mat.status)
              }))}
              filename="materials"
              title="Materials List"
              columns={[
                { key: 'code', header: 'Code' },
                { key: 'name', header: 'Name' },
                { key: 'type', header: 'Type' },
                { key: 'supplier', header: 'Supplier' },
                { key: 'stock', header: 'Stock' },
                { key: 'unit', header: 'Unit' },
                { key: 'unit_price', header: 'Unit Price' },
                { key: 'min_stock', header: 'Min Stock' },
                { key: 'status', header: 'Status' }
              ]}
              disabled={loading || materials.length === 0}
            />
            <div style={{ fontSize: '12px', color: '#8c8c8c', marginLeft: 8 }}>
              💡 Tambah material baru melalui Manajemen → Pemasok
            </div>
          </Space>
        </div>
        
        <div style={{ 
          marginBottom: 16, 
          padding: 12, 
          background: '#e6f7ff', 
          border: '1px solid #91d5ff', 
          borderRadius: 4,
          fontSize: 13
        }}>
          <Space>
            <span style={{ fontWeight: 500 }}>💡</span>
            <span>Tambah material baru melalui <strong>Manajemen → Pemasok</strong></span>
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
          <Col xs={24} sm={12} md={8} lg={6}>
            <Form.Item name="supplier_id" label="Pemasok">
              <Select placeholder="Pilih pemasok" allowClear>
                {suppliers.map(supplier => (
                  <Option key={supplier.id} value={supplier.id}>
                    {supplier.name}
                  </Option>
                ))}
              </Select>
            </Form.Item>
          </Col>
        </FilterPanel>
        
        {/* Pull to refresh akan ditambahkan di Priority 2 (Week 2) */}
        
        <div>
          {materials.length === 0 && !loading ? (
            <EmptyState
              title="Belum ada bahan baku"
              description="Tambahkan bahan baku melalui Manajemen → Pemasok"
            />
          ) : (
            <Table
              columns={columns}
              dataSource={materials}
              rowKey="id"
              pagination={{
              ...pagination,
              showSizeChanger: true,
              showQuickJumper: true,
              showTotal: (total, range) => `${range[0]}-${range[1]} dari ${total} items`,
            }}
            loading={loading}
            onChange={handleTableChange}
              scroll={{ x: 'max-content' }}
            />
          )}
        </div>
      </Card>
      
      <Modal
        title={editingMaterial ? 'Edit Bahan Baku' : 'Tambah Bahan Baku'}
        open={modalVisible}
        onCancel={() => setModalVisible(false)}
        footer={null}
        width={600}
      >
        <MaterialForm
          form={form}
          initialValues={editingMaterial}
          suppliers={suppliers}
          onSubmit={handleSubmit}
          onCancel={() => setModalVisible(false)}
        />
      </Modal>
    </div>
  );
};

export default Materials;