import React, { useState, useEffect } from 'react';
import { 
  Table, 
  Button, 
  Space, 
  Tag, 
  Input, 
  Modal, 
  Form, 
  message,
  Card,
  Row,
  Col,
  Statistic,
  Select
} from 'antd';
import { 
  Add as PlusOutlined, 
  Edit as EditOutlined, 
  Search as SearchOutlined
} from '@mui/icons-material';
import { supplierService } from '../../services';
import { formatCurrency, getStatusColor, getStatusText } from '../../utils/helpers';
import { ActionTooltip } from '../../components/ui';
import FilterPanel from '../../components/ui/FilterPanel';
import SupplierMaterialsForm from '../../components/forms/SupplierMaterialsForm';
import { materialService } from '../../services';
import ExportButton from '../../components/common/ExportButton';

const { Search } = Input;
const { Option } = Select;

const Suppliers = () => {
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
  const [editingSupplier, setEditingSupplier] = useState(null);
  const [form] = Form.useForm();
  const [stats, setStats] = useState({
    total: 0,
    active: 0,
    inactive: 0
  });
  // eslint-disable-next-line no-unused-vars
  const [allMaterials, setAllMaterials] = useState([]);
  const [viewMode, setViewMode] = useState('grouped'); // 'grouped' or 'flat'
  
  useEffect(() => {
    fetchSuppliers();
    fetchStats();
    fetchMaterials();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pagination.current, pagination.pageSize, filters, searchText, viewMode]);
  
  const fetchMaterials = async () => {
    try {
      const response = await materialService.getMaterials({ limit: 1000 });
      setAllMaterials(response.data || []);
    } catch (error) {
      console.error('Error fetching materials:', error);
    }
  };
  
  // eslint-disable-next-line no-unused-vars
  const handleMaterialCreated = (newMaterial) => {
    // Refresh materials list after creating new material
    fetchMaterials();
    message.success(`Material "${newMaterial.name}" berhasil ditambahkan`);
  };
  
  const fetchSuppliers = async () => {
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
      
      const response = await supplierService.getSuppliers(params);
      
      // Fetch materials for each supplier if in grouped view
      let suppliersData = response.data || [];
      if (viewMode === 'grouped') {
        suppliersData = await Promise.all(
          suppliersData.map(async (supplier) => {
            try {
              const materialsResponse = await supplierService.getMaterials(supplier.id);
              return {
                ...supplier,
                materials: materialsResponse.data || []
              };
            } catch (error) {
              console.error(`Error fetching materials for supplier ${supplier.id}:`, error);
              return {
                ...supplier,
                materials: []
              };
            }
          })
        );
      }
      
      setSuppliers(suppliersData);
      setPagination(prev => ({
        ...prev,
        total: response.meta?.totalItems || response.meta?.total || 0
      }));
    } catch (error) {
      console.error('Error fetching suppliers:', error);
      message.error('Gagal memuat data pemasok');
    } finally {
      setLoading(false);
    }
  };
  
  const fetchStats = async () => {
    try {
      const response = await supplierService.getSuppliers({ limit: 1000 });
      const data = response.data;
      
      setStats({
        total: data.length,
        active: data.filter(item => item.status === 'active').length,
        inactive: data.filter(item => item.status === 'inactive').length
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
    setEditingSupplier(null);
    setModalVisible(true);
    form.resetFields();
  };
  
  const handleEdit = (record) => {
    setEditingSupplier(record);
    setModalVisible(true);
    form.setFieldsValue(record);
  };
  
  // eslint-disable-next-line no-unused-vars
  const handleDelete = async (id) => {
    try {
      await supplierService.deleteSupplier(id);
      message.success('Pemasok berhasil dihapus');
      fetchSuppliers();
      fetchStats();
    } catch (error) {
      message.error('Gagal menghapus pemasok');
    }
  };
  
  const handleSubmit = async (values) => {
    try {
      if (editingSupplier) {
        // Update supplier basic info
        const { materials, ...supplierData } = values;
        await supplierService.update(editingSupplier.id, supplierData);
        
        // Update supplier materials if provided
        if (materials && materials.length > 0) {
          await supplierService.addMaterials(editingSupplier.id, { materials });
        }
        
        message.success('Pemasok berhasil diperbarui');
      } else {
        // Create new supplier with materials
        await supplierService.create(values);
        message.success('Pemasok berhasil ditambahkan');
      }
      
      setModalVisible(false);
      fetchSuppliers();
      fetchStats();
    } catch (error) {
      console.error('Error submitting supplier:', error);
      const errorMessage = error.response?.data?.message || (editingSupplier ? 'Gagal memperbarui pemasok' : 'Gagal menambahkan pemasok');
      message.error(errorMessage);
    }
  };
  
  // eslint-disable-next-line no-unused-vars
  const handleExport = async () => {
    try {
      const response = await supplierService.exportSuppliers(filters);
      
      // Create download link
      const url = window.URL.createObjectURL(new Blob([response]));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `suppliers_${Date.now()}.xlsx`);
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
      title: 'Nama',
      dataIndex: 'name',
      key: 'name',
      sorter: true,
    },
    ...(viewMode === 'flat' ? [
      {
        title: 'Kontak',
        dataIndex: 'contact',
        key: 'contact',
        render: (text) => text || '-',
      },
      {
        title: 'Telepon',
        dataIndex: 'phone',
        key: 'phone',
        render: (text) => text || '-',
      },
      {
        title: 'Alamat',
        dataIndex: 'address',
        key: 'address',
        render: (text) => text ? (
          <span title={text}>
            {text.length > 30 ? `${text.substring(0, 30)}...` : text}
          </span>
        ) : '-',
      },
    ] : []),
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
    ...(viewMode === 'grouped' ? [
      {
        title: 'Jumlah Material',
        key: 'materialCount',
        render: (_, record) => (
          <Tag color="blue">{record.materials?.length || 0} Material</Tag>
        ),
      }
    ] : []),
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
          {/* Delete button disabled - suppliers can be edited instead
          <Popconfirm
            title="Apakah Anda yakin ingin menghapus pemasok ini?"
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
          */}
        </Space>
      ),
    },
  ];
  
  return (
    <div>
      <Row gutter={16} style={{ marginBottom: 16 }}>
        <Col span={8}>
          <Card>
            <Statistic title="Total Pemasok" value={stats.total} />
          </Card>
        </Col>
        <Col span={8}>
          <Card>
            <Statistic title="Aktif" value={stats.active} valueStyle={{ color: '#3f8600' }} />
          </Card>
        </Col>
        <Col span={8}>
          <Card>
            <Statistic title="Tidak Aktif" value={stats.inactive} valueStyle={{ color: '#cf1322' }} />
          </Card>
        </Col>
      </Row>
      
      <Card>
        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 16 }}>
          <Space>
            <Search
              placeholder="Cari pemasok"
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
            <ExportButton
              data={suppliers.map(sup => ({
                code: sup.code,
                name: sup.name,
                contact_person: sup.contact_person || '-',
                phone: sup.phone || '-',
                email: sup.email || '-',
                address: sup.address || '-',
                city: sup.city || '-',
                country: sup.country || '-',
                status: sup.status === 'active' ? 'Active' : 'Inactive'
              }))}
              filename="suppliers"
              title="Suppliers List"
              columns={[
                { key: 'code', header: 'Code' },
                { key: 'name', header: 'Name' },
                { key: 'contact_person', header: 'Contact Person' },
                { key: 'phone', header: 'Phone' },
                { key: 'email', header: 'Email' },
                { key: 'address', header: 'Address' },
                { key: 'city', header: 'City' },
                { key: 'country', header: 'Country' },
                { key: 'status', header: 'Status' }
              ]}
              disabled={loading || suppliers.length === 0}
            />
            <Button 
              type="primary" 
              icon={<PlusOutlined />} 
              onClick={handleAdd}
            >
              Tambah Pemasok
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
          dataSource={suppliers}
          rowKey="id"
          pagination={{
            ...pagination,
            showSizeChanger: true,
            showQuickJumper: true,
            showTotal: (total, range) => `${range[0]}-${range[1]} dari ${total} items`,
          }}
          loading={loading}
          onChange={handleTableChange}
          expandable={viewMode === 'grouped' ? {
            expandedRowRender: (record) => {
              if (!record.materials || record.materials.length === 0) {
                return (
                  <div style={{ padding: '16px', textAlign: 'center', color: '#999' }}>
                    Tidak ada material yang disupply
                  </div>
                );
              }

              const materialColumns = [
                {
                  title: 'Bahan Baku',
                  dataIndex: 'material_name',
                  key: 'material_name',
                  render: (text, mat) => (
                    <div>
                      <div style={{ fontWeight: 500 }}>{text || mat.Material?.name || mat.name || '-'}</div>
                      <div style={{ fontSize: '12px', color: '#666' }}>SKU: {mat.Material?.sku || mat.sku || '-'}</div>
                    </div>
                  ),
                },
                {
                  title: 'Harga',
                  dataIndex: 'price',
                  key: 'price',
                  render: (text, mat) => text ? formatCurrency(text, mat.currency) : '-',
                },
                {
                  title: 'Lead Time',
                  dataIndex: 'lead_time_days',
                  key: 'lead_time_days',
                  render: (text) => text ? `${text} hari` : '-',
                },
                {
                  title: 'Min. Order',
                  dataIndex: 'minimum_order_qty',
                  key: 'minimum_order_qty',
                  render: (text, mat) => text ? `${text} ${mat.unit || ''}` : '-',
                },
                {
                  title: 'Catatan',
                  dataIndex: 'notes',
                  key: 'notes',
                  render: (text) => text || '-',
                  ellipsis: true,
                },
              ];

              return (
                <Table
                  columns={materialColumns}
                  dataSource={record.materials}
                  pagination={false}
                  rowKey="id"
                  size="small"
                  style={{ margin: '0 48px' }}
                />
              );
            },
            rowExpandable: (record) => record.materials && record.materials.length > 0,
          } : undefined}
        />
      </Card>
      
      <Modal
        title={editingSupplier ? 'Edit Pemasok' : 'Tambah Pemasok'}
        open={modalVisible}
        onCancel={() => setModalVisible(false)}
        footer={null}
        width={900}
        destroyOnHidden
      >
        <SupplierMaterialsForm
          initialValues={editingSupplier}
          onSubmit={handleSubmit}
          onCancel={() => setModalVisible(false)}
          isEdit={!!editingSupplier}
        />
      </Modal>
    </div>
  );
};

export default Suppliers;