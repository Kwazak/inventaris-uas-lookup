import React, { useState, useEffect } from 'react';
import { 
  Table, 
  Button, 
  Space, 
  Tag, 
  Input, 
  Modal, 
  App,
  Popconfirm,
  Card,
  Row,
  Col,
  Statistic,
  Tabs,
  Descriptions
} from 'antd';
import { 
  Add as PlusOutlined, 
  Search as SearchOutlined,
  Visibility as EyeOutlined,
  PlayCircle as PlayCircleOutlined,
  CheckCircle as CheckCircleOutlined,
  Cancel as CloseCircleOutlined,
  Build as ToolOutlined
} from '@mui/icons-material';
import { assemblyOrderService, materialService, productService } from '../../services';
import { formatDate, formatDateTime } from '../../utils/helpers';
import AssemblyOrderForm from '../../components/forms/AssemblyOrderForm';

const { Search } = Input;

const AssemblyOrders = () => {
  const { message } = App.useApp();
  const [assemblyOrders, setAssemblyOrders] = useState([]);
  const [materials, setMaterials] = useState([]);
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(false);
  const [pagination, setPagination] = useState({
    current: 1,
    pageSize: 10,
    total: 0
  });
  const [searchText, setSearchText] = useState('');
  const [modalVisible, setModalVisible] = useState(false);
  const [detailModalVisible, setDetailModalVisible] = useState(false);
  const [selectedOrder, setSelectedOrder] = useState(null);
  const [activeTab, setActiveTab] = useState('all');
  const [stats, setStats] = useState({
    total: 0,
    planned: 0,
    in_progress: 0,
    completed: 0,
    cancelled: 0
  });
  
  useEffect(() => {
    fetchAssemblyOrders();
    fetchMaterials();
    fetchProducts();
    fetchStats();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pagination.current, pagination.pageSize, searchText, activeTab]);
  
  const fetchAssemblyOrders = async () => {
    console.log('🚀 [FETCH] Starting fetchAssemblyOrders at:', new Date().toISOString());
    try {
      setLoading(true);
      const params = {
        page: pagination.current,
        limit: pagination.pageSize
      };
      
      if (searchText) {
        params.search = searchText;
      }
      
      if (activeTab !== 'all') {
        params.status = activeTab;
      }
      
      console.log('📤 Request params:', params);
      
      const response = await assemblyOrderService.getAssemblyOrders(params);
      
      console.log('📦 Assembly Orders Response:', response);
      console.log('📊 Data:', response.data);
      console.log('📈 Meta:', response.meta);
      console.log('🔢 Data length:', response.data?.length);
      
      const orders = response.data || [];
      console.log('🎯 Setting orders:', orders);
      console.log('🎯 Orders is array?', Array.isArray(orders));
      console.log('🎯 Orders length:', orders.length);
      console.log('🎯 First order:', orders[0]);
      
      setAssemblyOrders(orders);
      
      // Force re-render check
      setTimeout(() => {
        console.log('⏰ After setState - assemblyOrders:', assemblyOrders);
      }, 100);
      
      setPagination(prev => ({
        ...prev,
        total: response.meta?.totalItems || response.meta?.total || 0
      }));
      
      console.log('✅ Assembly orders state updated');
    } catch (error) {
      console.error('❌ Error fetching assembly orders:', error);
      console.error('Error details:', error.response || error.message);
      message.error('Gagal memuat data perakitan');
    } finally {
      setLoading(false);
    }
  };
  
  const fetchMaterials = async () => {
    try {
      const response = await materialService.getMaterials({ limit: 1000 });
      setMaterials(response.data || []);
    } catch (error) {
      message.error('Gagal memuat data bahan baku');
    }
  };
  
  const fetchProducts = async () => {
    try {
      // Ambil SEMUA produk (finished untuk produk akhir, semi-finished untuk upper)
      const response = await productService.getProducts({ 
        limit: 1000
      });
      
      setProducts(response.data || []);
    } catch (error) {
      message.error('Gagal memuat data produk');
    }
  };
  
  const fetchStats = async () => {
    try {
      const response = await assemblyOrderService.getAssemblyOrders({ limit: 1000 });
      const data = response.data || [];
      
      setStats({
        total: data.length,
        planned: data.filter(item => item.status === 'planned').length,
        in_progress: data.filter(item => item.status === 'in_progress').length,
        completed: data.filter(item => item.status === 'completed').length,
        cancelled: data.filter(item => item.status === 'cancelled').length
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
  
  const showModal = () => {
    setModalVisible(true);
  };
  
  const handleCancel = () => {
    setModalVisible(false);
  };
  
  const handleFormSubmit = async (values) => {
    try {
      await assemblyOrderService.createAssemblyOrder(values);
      message.success('Perakitan berhasil dibuat');
      setModalVisible(false);
      fetchAssemblyOrders();
      fetchStats();
    } catch (error) {
      console.error('Error creating assembly order:', error);
      message.error(error.response?.data?.message || 'Gagal membuat perakitan');
    }
  };
  
  const handleViewDetail = async (record) => {
    try {
      const response = await assemblyOrderService.getAssemblyOrderById(record.id);
      setSelectedOrder(response.data);
      setDetailModalVisible(true);
    } catch (error) {
      message.error('Gagal memuat detail perakitan');
    }
  };
  
  const handleStartAssembly = async (id) => {
    try {
      await assemblyOrderService.startAssembly(id);
      message.success('Perakitan dimulai');
      fetchAssemblyOrders();
      fetchStats();
    } catch (error) {
      message.error(error.response?.data?.message || 'Gagal memulai perakitan');
    }
  };
  
  const handleCompleteAssembly = async (id) => {
    try {
      await assemblyOrderService.completeAssembly(id);
      message.success('Perakitan selesai');
      fetchAssemblyOrders();
      fetchStats();
    } catch (error) {
      message.error(error.response?.data?.message || 'Gagal menyelesaikan perakitan');
    }
  };
  
  const handleCancelOrder = async (id) => {
    try {
      await assemblyOrderService.cancelAssemblyOrder(id);
      message.success('Perakitan dibatalkan');
      fetchAssemblyOrders();
      fetchStats();
    } catch (error) {
      message.error(error.response?.data?.message || 'Gagal membatalkan perakitan');
    }
  };
  
  const getStatusTag = (status) => {
    const statusConfig = {
      planned: { color: 'default', text: 'Direncanakan' },
      in_progress: { color: 'processing', text: 'Dalam Proses' },
      completed: { color: 'success', text: 'Selesai' },
      cancelled: { color: 'error', text: 'Dibatalkan' }
    };
    
    const config = statusConfig[status] || statusConfig.planned;
    return <Tag color={config.color}>{config.text}</Tag>;
  };
  
  const columns = [
    {
      title: 'No. Perakitan',
      dataIndex: 'order_number',
      key: 'order_number',
      fixed: 'left',
      width: 150,
    },
    {
      title: 'Produk Akhir',
      key: 'final_product',
      width: 200,
      render: (_, record) => (
        <div>
          <div style={{ fontWeight: 500 }}>{record.final_product_name || '-'}</div>
          <div style={{ fontSize: '12px', color: '#888' }}>{record.final_product_sku}</div>
        </div>
      ),
    },
    {
      title: 'Upper',
      dataIndex: 'upper_sku',
      key: 'upper_sku',
      width: 120,
    },
    {
      title: 'Bottom',
      dataIndex: 'bottom_sku',
      key: 'bottom_sku',
      width: 120,
    },
    {
      title: 'Jumlah',
      dataIndex: 'quantity',
      key: 'quantity',
      width: 80,
      align: 'center',
    },
    {
      title: 'Status',
      dataIndex: 'status',
      key: 'status',
      width: 130,
      render: (status) => getStatusTag(status),
    },
    {
      title: 'Tanggal Dibuat',
      dataIndex: 'created_at',
      key: 'created_at',
      width: 150,
      render: (date) => formatDate(date),
    },
    {
      title: 'Aksi',
      key: 'action',
      fixed: 'right',
      width: 200,
      render: (_, record) => (
        <Space size="small">
          <Button
            type="text"
            size="small"
            icon={<EyeOutlined />}
            onClick={() => handleViewDetail(record)}
          >
            Detail
          </Button>
          
          {record.status === 'planned' && (
            <>
              <Popconfirm
                title="Mulai Perakitan"
                description="Yakin ingin memulai perakitan? Stok bahan akan dikurangi."
                onConfirm={() => handleStartAssembly(record.id)}
                okText="Ya"
                cancelText="Tidak"
              >
                <Button
                  type="primary"
                  size="small"
                  icon={<PlayCircleOutlined />}
                >
                  Mulai
                </Button>
              </Popconfirm>
              
              <Popconfirm
                title="Batalkan Perakitan"
                description="Yakin ingin membatalkan perakitan ini?"
                onConfirm={() => handleCancelOrder(record.id)}
                okText="Ya"
                cancelText="Tidak"
              >
                <Button
                  danger
                  size="small"
                  icon={<CloseCircleOutlined />}
                >
                  Batal
                </Button>
              </Popconfirm>
            </>
          )}
          
          {record.status === 'in_progress' && (
            <Popconfirm
              title="Selesaikan Perakitan"
              description="Yakin perakitan sudah selesai? Produk jadi akan ditambahkan ke stok."
              onConfirm={() => handleCompleteAssembly(record.id)}
              okText="Ya"
              cancelText="Tidak"
            >
              <Button
                type="primary"
                size="small"
                icon={<CheckCircleOutlined />}
              >
                Selesai
              </Button>
            </Popconfirm>
          )}
        </Space>
      ),
    },
  ];

  const tabItems = [
    {
      key: 'all',
      label: `Semua (${stats.total})`,
    },
    {
      key: 'planned',
      label: `Direncanakan (${stats.planned})`,
    },
    {
      key: 'in_progress',
      label: `Dalam Proses (${stats.in_progress})`,
    },
    {
      key: 'completed',
      label: `Selesai (${stats.completed})`,
    },
    {
      key: 'cancelled',
      label: `Dibatalkan (${stats.cancelled})`,
    },
  ];

  return (
    <div>
      <Card>
        <Row gutter={16} style={{ marginBottom: 24 }}>
          <Col span={6}>
            <Statistic 
              title="Total Perakitan" 
              value={stats.total} 
              prefix={<ToolOutlined />}
            />
          </Col>
          <Col span={6}>
            <Statistic 
              title="Direncanakan" 
              value={stats.planned} 
              valueStyle={{ color: '#888' }}
            />
          </Col>
          <Col span={6}>
            <Statistic 
              title="Dalam Proses" 
              value={stats.in_progress} 
              valueStyle={{ color: '#1890ff' }}
            />
          </Col>
          <Col span={6}>
            <Statistic 
              title="Selesai" 
              value={stats.completed} 
              valueStyle={{ color: '#52c41a' }}
            />
          </Col>
        </Row>
        
        <Tabs 
          activeKey={activeTab} 
          onChange={setActiveTab}
          items={tabItems}
          style={{ marginBottom: 16 }}
        />
        
        <Space style={{ marginBottom: 16, width: '100%', justifyContent: 'space-between' }}>
          <Search
            placeholder="Cari nomor perakitan atau produk..."
            allowClear
            onSearch={handleSearch}
            style={{ width: 400 }}
            prefix={<SearchOutlined />}
          />
          <Button type="primary" icon={<PlusOutlined />} onClick={showModal}>
            Buat Perakitan Baru
          </Button>
        </Space>
        
        <div style={{ marginBottom: 8, color: '#999', fontSize: 12 }}>
          Debug: {assemblyOrders.length} items in state, loading: {loading ? 'true' : 'false'}
        </div>
        
        <Table
          columns={columns}
          dataSource={assemblyOrders}
          rowKey="id"
          loading={loading}
          pagination={pagination}
          onChange={handleTableChange}
          scroll={{ x: 1200 }}
        />
      </Card>

      {/* Create Assembly Order Modal */}
      <Modal
        title="Buat Perakitan Baru"
        open={modalVisible}
        onCancel={handleCancel}
        footer={null}
        width={700}
        destroyOnClose
      >
        <AssemblyOrderForm
          materials={materials}
          products={products}
          onSubmit={handleFormSubmit}
          onCancel={handleCancel}
        />
      </Modal>

      {/* Detail Modal */}
      <Modal
        title="Detail Perakitan"
        open={detailModalVisible}
        onCancel={() => setDetailModalVisible(false)}
        footer={[
          <Button key="close" onClick={() => setDetailModalVisible(false)}>
            Tutup
          </Button>
        ]}
        width={700}
      >
        {selectedOrder && (
          <Descriptions bordered column={2} size="small">
            <Descriptions.Item label="No. Perakitan" span={2}>
              {selectedOrder.order_number}
            </Descriptions.Item>
            <Descriptions.Item label="Status" span={2}>
              {getStatusTag(selectedOrder.status)}
            </Descriptions.Item>
            
            <Descriptions.Item label="Produk Akhir SKU" span={1}>
              {selectedOrder.final_product_sku}
            </Descriptions.Item>
            <Descriptions.Item label="Nama Produk" span={1}>
              {selectedOrder.final_product_name || '-'}
            </Descriptions.Item>
            
            <Descriptions.Item label="Upper SKU" span={1}>
              {selectedOrder.upper_sku}
            </Descriptions.Item>
            <Descriptions.Item label="Bottom SKU" span={1}>
              {selectedOrder.bottom_sku}
            </Descriptions.Item>
            
            <Descriptions.Item label="Jumlah" span={2}>
              {selectedOrder.quantity} unit
            </Descriptions.Item>
            
            {selectedOrder.actual_quantity && (
              <Descriptions.Item label="Jumlah Aktual" span={2}>
                {selectedOrder.actual_quantity} unit
              </Descriptions.Item>
            )}
            
            <Descriptions.Item label="Dibuat" span={1}>
              {formatDateTime(selectedOrder.created_at)}
            </Descriptions.Item>
            <Descriptions.Item label="Diperbarui" span={1}>
              {formatDateTime(selectedOrder.updated_at)}
            </Descriptions.Item>
            
            {selectedOrder.started_at && (
              <Descriptions.Item label="Dimulai" span={2}>
                {formatDateTime(selectedOrder.started_at)}
              </Descriptions.Item>
            )}
            
            {selectedOrder.completed_at && (
              <Descriptions.Item label="Diselesaikan" span={2}>
                {formatDateTime(selectedOrder.completed_at)}
              </Descriptions.Item>
            )}
            
            {selectedOrder.notes && (
              <Descriptions.Item label="Catatan" span={2}>
                {selectedOrder.notes}
              </Descriptions.Item>
            )}
          </Descriptions>
        )}
      </Modal>
    </div>
  );
};

export default AssemblyOrders;
