import React, { useState, useEffect } from 'react';
import {
  Tabs,
  Table,
  Tag,
  Button,
  Space,
  Card,
  Row,
  Col,
  Statistic,
  Typography,
  message
} from 'antd';
import {
  Undo as ArrowCounterclockwise,
  CheckCircle as CheckCircleFill,
  Warning as ExclamationTriangleFill,
  Inbox as InboxFill,
  Error as ExclamationCircleFill,
  Store as Shop,
  Home as HouseFill,
  Description as FileText,
  TaskAlt as FileEarmarkCheck
} from '@mui/icons-material';
import { useFactory } from '../../context/FactoryContext';
import api from '../../services/api';
import SuratJalanModal from '../../components/SuratJalanModal';
import BuktiPenerimaanModal from '../../components/BuktiPenerimaanModal';

const { Title } = Typography;

const ReturnsManagement = () => {
  const { selectedFactory } = useFactory();
  
  // Set initial tab based on factory
  // Factory 1: Return to Supplier tab
  // Factory 2: Return to F1 tab (defect returns only)
  const initialTab = selectedFactory === 1 ? 'return-to-supplier' : 'return-to-f1';
  const [activeTab, setActiveTab] = useState(initialTab);
  
  // Return to Supplier state
  const [supplierDefects, setSupplierDefects] = useState([]);
  const [loading, setLoading] = useState(false);
  const [stats, setStats] = useState({
    total: 0,
    pending: 0,
    inProgress: 0,
    resolved: 0
  });

  // Returns from F2 state
  const [f2Returns, setF2Returns] = useState([]);
  const [loadingF2, setLoadingF2] = useState(false);
  const [f2Stats, setF2Stats] = useState({
    total: 0,
    pending: 0,
    inProgress: 0,
    completed: 0
  });

  // Surat Jalan state for F2 returns (used in F2 for shipping)
  const [suratJalanModal, setSuratJalanModal] = useState(false);
  const [selectedTransfer, setSelectedTransfer] = useState(null);
  
  // BPB modal state for F1 receiving returns from F2
  const [bpbModal, setBpbModal] = useState(false);
  const [selectedBpbReturn, setSelectedBpbReturn] = useState(null);
  
  // Surat Jalan state for Supplier returns
  const [supplierSuratJalanModal, setSupplierSuratJalanModal] = useState(false);
  const [selectedSupplierReturn, setSelectedSupplierReturn] = useState(null);

  // Approve and Ship return
  const handleApproveAndShip = async (record) => {
    try {
      // Update status to shipped
      await api.post(`/inter-factory-transfers/${record.id}/ship`, {
        shipped_by: 1, // Current user ID
        quantity_shipped: record.quantity
      });
      
      message.success('Return berhasil di-approve dan di-ship!');
      
      // Refresh data
      fetchF2Returns();
    } catch (error) {
      console.error('Error shipping return:', error);
      message.error(error.response?.data?.message || 'Gagal mengupdate status return');
    }
  };

  // Generate Surat Jalan for F2 returns (used in F2 for shipping)
  const handleGenerateSuratJalan = (record) => {
    setSelectedTransfer(record);
    setSuratJalanModal(true);
  };
  
  // Generate BPB for F1 receiving returns from F2
  const handleGenerateBPB = (record) => {
    setSelectedBpbReturn(record);
    setBpbModal(true);
  };
  
  // Generate Surat Jalan for Supplier returns
  const handleGenerateSupplierSuratJalan = (record) => {
    setSelectedSupplierReturn(record);
    setSupplierSuratJalanModal(true);
  };

  // Fetch supplier defects
  const fetchSupplierReturns = async () => {
    console.log('🔍 Fetching supplier returns...');
    setLoading(true);
    try {
      console.log('API call to:', '/return-to-supplier');
      const response = await api.get('/return-to-supplier', {
        params: { limit: 1000 }
      });

      console.log('✅ Response received:', response);
      const returns = response.data?.returns || [];
      console.log('📦 Returns data:', returns);
      
      const mapped = returns.map(r => ({
        key: r.id,
        id: r.id,
        return_number: r.return_number,
        material_name: r.material_name,
        material_sku: r.material_sku,
        supplier_name: r.supplier_name,
        quantity: parseFloat(r.quantity),
        reason: r.reason,
        defect_code: r.defect_code,
        status: r.status,
        created_at: r.created_at
      }));

      console.log('✅ Mapped data:', mapped);
      setSupplierDefects(mapped);
      
      setStats({
        total: mapped.length,
        pending: mapped.filter(x => x.status === 'pending').length,
        inProgress: mapped.filter(x => x.status === 'approved' || x.status === 'shipped').length,
        resolved: mapped.filter(x => x.status === 'resolved' || x.status === 'received_by_supplier').length
      });
    } catch (error) {
      console.error('❌ Error fetching returns:', error);
      console.error('Error details:', error.response?.data);
      message.error('Gagal memuat data return to supplier: ' + (error.response?.data?.message || error.message));
      setSupplierDefects([]);
      setStats({ total: 0, pending: 0, inProgress: 0, resolved: 0 });
    } finally {
      setLoading(false);
    }
  };

  // Fetch F2 returns (inter-factory transfers from F2 to F1)
  const fetchF2Returns = async () => {
    console.log('🔍 Fetching F2 returns...');
    setLoadingF2(true);
    try {
      const response = await api.get('/inter-factory-transfers', {
        params: {
          from_factory: 2,
          to_factory: 1,
          limit: 1000
        }
      });

      console.log('✅ F2 Returns response:', response);
      const transfers = response.data || [];
      
      const mapped = transfers.map(t => ({
        key: t.id,
        id: t.id,
        transfer_number: t.transfer_number,
        item_type: t.item_type,
        item_id: t.item_id,
        item_name: t.item_name || '-',
        item_sku: t.item_sku || '-',
        quantity: parseFloat(t.quantity),
        unit: t.unit,
        status: t.status,
        request_notes: t.request_notes,
        requested_at: t.requested_at,
        approved_at: t.approved_at,
        shipped_at: t.shipped_at,
        received_at: t.received_at
      }));

      setF2Returns(mapped);
      
      setF2Stats({
        total: mapped.length,
        pending: mapped.filter(x => x.status === 'pending').length,
        inProgress: mapped.filter(x => x.status === 'approved' || x.status === 'shipped').length,
        completed: mapped.filter(x => x.status === 'received').length
      });
    } catch (error) {
      console.error('❌ Error fetching F2 returns:', error);
      message.error('Gagal memuat data returns from F2: ' + (error.response?.data?.message || error.message));
      setF2Returns([]);
      setF2Stats({ total: 0, pending: 0, inProgress: 0, completed: 0 });
    } finally {
      setLoadingF2(false);
    }
  };

  useEffect(() => {
    console.log('🚀 ReturnsManagement component mounted - Factory:', selectedFactory);
    
    // Factory 1: Show supplier returns and F2 returns
    if (selectedFactory === 1) {
      fetchSupplierReturns();
      fetchF2Returns();
    } 
    // Factory 2: Show supplier returns and Return to F1
    else if (selectedFactory === 2) {
      fetchSupplierReturns();
      fetchF2Returns();
    }
  }, [selectedFactory]);

  const columns = [
    {
      title: 'Return No.',
      dataIndex: 'return_number',
      key: 'return_number',
      width: 150,
      fixed: 'left'
    },
    {
      title: 'Material',
      dataIndex: 'material_name',
      key: 'material_name',
      width: 200,
      render: (text, record) => (
        <div>
          <div style={{ fontWeight: 500 }}>{text}</div>
          <div style={{ fontSize: '12px', color: '#999' }}>{record.material_sku}</div>
        </div>
      )
    },
    {
      title: 'Supplier',
      dataIndex: 'supplier_name',
      key: 'supplier_name',
      width: 180
    },
    {
      title: 'Quantity',
      dataIndex: 'quantity',
      key: 'quantity',
      width: 120,
      align: 'right',
      render: (qty) => (
        <span style={{ color: '#ff4d4f', fontWeight: 'bold' }}>
          {qty ? qty.toLocaleString() : 0}
        </span>
      )
    },
    {
      title: 'Reason',
      dataIndex: 'reason',
      key: 'reason',
      width: 250,
      ellipsis: true
    },
    {
      title: 'Defect Code',
      dataIndex: 'defect_code',
      key: 'defect_code',
      width: 150
    },
    {
      title: 'Status',
      dataIndex: 'status',
      key: 'status',
      width: 150,
      render: (status) => {
        const config = {
          pending: { color: 'gold', text: 'PENDING' },
          approved: { color: 'blue', text: 'APPROVED' },
          shipped: { color: 'cyan', text: 'SHIPPED' },
          received_by_supplier: { color: 'purple', text: 'RECEIVED' },
          resolved: { color: 'green', text: 'RESOLVED' },
          cancelled: { color: 'red', text: 'CANCELLED' }
        };
        const { color, text } = config[status] || { color: 'default', text: status?.toUpperCase() };
        return <Tag color={color}>{text}</Tag>;
      }
    },
    {
      title: 'Created',
      dataIndex: 'created_at',
      key: 'created_at',
      width: 120,
      render: (date) => date ? new Date(date).toLocaleDateString() : '-'
    },
    {
      title: 'Actions',
      key: 'actions',
      width: 150,
      fixed: 'right',
      render: (_, record) => (
        <Space size="small">
          {(record.status === 'shipped' || record.status === 'approved' || record.status === 'received_by_supplier' || record.status === 'resolved') && (
            <Button
              size="small"
              icon={<FileText />}
              onClick={() => handleGenerateSupplierSuratJalan(record)}
              style={{ background: '#52c41a', borderColor: '#52c41a', color: '#fff' }}
            >
              Surat Jalan
            </Button>
          )}
        </Space>
      )
    }
  ];

  // Columns for F2 Returns
  const f2Columns = [
    {
      title: 'Transfer No.',
      dataIndex: 'transfer_number',
      key: 'transfer_number',
      width: 180,
      fixed: 'left'
    },
    {
      title: 'Item Type',
      dataIndex: 'item_type',
      key: 'item_type',
      width: 120,
      render: (type) => {
        const config = {
          product: { color: 'blue', text: 'PRODUCT' },
          material: { color: 'green', text: 'MATERIAL' },
          semi_finished: { color: 'orange', text: 'SEMI-FINISHED' }
        };
        const { color, text } = config[type] || { color: 'default', text: type?.toUpperCase() };
        return <Tag color={color}>{text}</Tag>;
      }
    },
    {
      title: 'Item',
      dataIndex: 'item_name',
      key: 'item_name',
      width: 200,
      render: (text, record) => (
        <div>
          <div style={{ fontWeight: 500 }}>{text}</div>
          <div style={{ fontSize: '12px', color: '#999' }}>{record.item_sku}</div>
        </div>
      )
    },
    {
      title: 'Quantity',
      dataIndex: 'quantity',
      key: 'quantity',
      width: 120,
      align: 'right',
      render: (qty, record) => (
        <span style={{ color: '#ff4d4f', fontWeight: 'bold' }}>
          {qty ? qty.toLocaleString() : 0} {record.unit}
        </span>
      )
    },
    {
      title: 'Notes',
      dataIndex: 'request_notes',
      key: 'request_notes',
      width: 250,
      ellipsis: true
    },
    {
      title: 'Status',
      dataIndex: 'status',
      key: 'status',
      width: 150,
      render: (status) => {
        const config = {
          pending: { color: 'gold', text: 'PENDING' },
          approved: { color: 'blue', text: 'APPROVED' },
          shipped: { color: 'cyan', text: 'SHIPPED' },
          received: { color: 'green', text: 'RECEIVED' },
          cancelled: { color: 'red', text: 'CANCELLED' }
        };
        const { color, text } = config[status] || { color: 'default', text: status?.toUpperCase() };
        return <Tag color={color}>{text}</Tag>;
      }
    },
    {
      title: 'Requested',
      dataIndex: 'requested_at',
      key: 'requested_at',
      width: 120,
      render: (date) => date ? new Date(date).toLocaleDateString() : '-'
    },
    {
      title: 'Shipped',
      dataIndex: 'shipped_at',
      key: 'shipped_at',
      width: 130,
      render: (date) => date ? (
        <span style={{ color: '#1890ff' }}>
          {new Date(date).toLocaleDateString('id-ID')} {new Date(date).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })}
        </span>
      ) : '-'
    },
    {
      title: 'Received',
      dataIndex: 'received_at',
      key: 'received_at',
      width: 130,
      render: (date) => date ? (
        <span style={{ color: '#52c41a' }}>
          {new Date(date).toLocaleDateString('id-ID')} {new Date(date).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })}
        </span>
      ) : '-'
    },
    {
      title: 'Aksi',
      key: 'action',
      width: 200,
      fixed: 'right',
      render: (_, record) => (
        <Space wrap>
          {/* F1: Pending → Show Approve & Ship button */}
          {selectedFactory === 1 && record.status === 'pending' && (
            <Button
              type="primary"
              size="small"
              onClick={() => handleApproveAndShip(record)}
            >
              Approve & Ship
            </Button>
          )}
          {/* F1: Received → Show BPB button */}
          {selectedFactory === 1 && record.status === 'received' && (
            <Button
              size="small"
              icon={<FileEarmarkCheck />}
              onClick={() => handleGenerateBPB(record)}
              style={{ background: '#722ed1', borderColor: '#722ed1', color: '#fff' }}
            >
              BPB
            </Button>
          )}
          {/* F2: Shipped → Show Surat Jalan button */}
          {selectedFactory === 2 && record.status === 'shipped' && (
            <Button
              size="small"
              icon={<FileText />}
              onClick={() => handleGenerateSuratJalan(record)}
              style={{ background: '#52c41a', borderColor: '#52c41a', color: '#fff' }}
            >
              Surat Jalan
            </Button>
          )}
        </Space>
      )
    }
  ];

  return (
    <div style={{ padding: '24px' }}>
      {console.log('🎨 RENDERING RETURNS MANAGEMENT')}
      <Card>
        <Title level={2} style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <ArrowCounterclockwise style={{ fontSize: 28 }} /> Returns Management
        </Title>
        <p style={{ color: '#8c8c8c', marginBottom: 24 }}>
          {selectedFactory === 1 
            ? 'Manage returns from Factory 2 and returns to suppliers' 
            : 'Manage returns to Factory 1 and returns to suppliers'}
        </p>

        <Tabs
          activeKey={activeTab}
          onChange={setActiveTab}
          items={[
            // Factory 1: Returns from F2 tab
            ...(selectedFactory === 1 ? [{
              key: 'returns-from-f2',
              label: <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}><HouseFill style={{ fontSize: 18 }} /> Returns from F2</span>,
              children: (
                <div>
                  <Row gutter={16} style={{ marginBottom: 24 }}>
                    <Col xs={24} sm={12} md={6}>
                      <Card>
                        <Statistic
                          title="Total Returns"
                          value={f2Stats.total}
                          prefix={<ArrowCounterclockwise />}
                          valueStyle={{ color: '#1890ff' }}
                        />
                      </Card>
                    </Col>
                    <Col xs={24} sm={12} md={6}>
                      <Card>
                        <Statistic
                          title="Pending"
                          value={f2Stats.pending}
                          prefix={<ExclamationTriangleFill />}
                          valueStyle={{ color: '#faad14' }}
                        />
                      </Card>
                    </Col>
                    <Col xs={24} sm={12} md={6}>
                      <Card>
                        <Statistic
                          title="In Transit"
                          value={f2Stats.inProgress}
                          prefix={<InboxFill />}
                          valueStyle={{ color: '#13c2c2' }}
                        />
                      </Card>
                    </Col>
                    <Col xs={24} sm={12} md={6}>
                      <Card>
                        <Statistic
                          title="Received"
                          value={f2Stats.completed}
                          prefix={<CheckCircleFill />}
                          valueStyle={{ color: '#52c41a' }}
                        />
                      </Card>
                    </Col>
                  </Row>

                  <Card
                    title="Returns from Factory 2"
                    extra={
                      <Button 
                        type="primary" 
                        icon={<ArrowCounterclockwise />} 
                        onClick={fetchF2Returns}
                        loading={loadingF2}
                      >
                        Refresh
                      </Button>
                    }
                  >
                    <Table
                      columns={f2Columns}
                      dataSource={f2Returns}
                      loading={loadingF2}
                      scroll={{ x: 1400 }}
                      pagination={{
                        pageSize: 10,
                        showSizeChanger: true,
                        showTotal: (total) => `Total ${total} returns`
                      }}
                    />
                  </Card>
                </div>
              )
            }] : []),
            // Factory 2: Return to F1 tab (for defect returns)
            ...(selectedFactory === 2 ? [{
              key: 'return-to-f1',
              label: <span><HouseFill /> Return to F1</span>,
              children: (
                <div>
                  <Row gutter={16} style={{ marginBottom: 24 }}>
                    <Col xs={24} sm={12} md={6}>
                      <Card>
                        <Statistic
                          title="Total Returns"
                          value={f2Stats.total}
                          prefix={<ArrowCounterclockwise />}
                          valueStyle={{ color: '#1890ff' }}
                        />
                      </Card>
                    </Col>
                    <Col xs={24} sm={12} md={6}>
                      <Card>
                        <Statistic
                          title="Pending"
                          value={f2Stats.pending}
                          prefix={<ExclamationTriangleFill />}
                          valueStyle={{ color: '#faad14' }}
                        />
                      </Card>
                    </Col>
                    <Col xs={24} sm={12} md={6}>
                      <Card>
                        <Statistic
                          title="In Transit"
                          value={f2Stats.inProgress}
                          prefix={<InboxFill />}
                          valueStyle={{ color: '#13c2c2' }}
                        />
                      </Card>
                    </Col>
                    <Col xs={24} sm={12} md={6}>
                      <Card>
                        <Statistic
                          title="Completed"
                          value={f2Stats.completed}
                          prefix={<CheckCircleFill />}
                          valueStyle={{ color: '#52c41a' }}
                        />
                      </Card>
                    </Col>
                  </Row>

                  <Card
                    title="Returns to Factory 1"
                    extra={
                      <Button 
                        type="primary" 
                        icon={<ArrowCounterclockwise />} 
                        onClick={fetchF2Returns}
                        loading={loadingF2}
                      >
                        Refresh
                      </Button>
                    }
                  >
                    <Table
                      columns={f2Columns}
                      dataSource={f2Returns}
                      loading={loadingF2}
                      scroll={{ x: 1400 }}
                      pagination={{
                        pageSize: 10,
                        showSizeChanger: true,
                        showTotal: (total) => `Total ${total} returns`
                      }}
                    />
                  </Card>
                </div>
              )
            }] : []),
            // Return to Supplier tab - Available for both factories
            {
              key: 'return-to-supplier',
              label: <span><Shop /> Return to Supplier</span>,
              children: (
                <div>
                  <Row gutter={16} style={{ marginBottom: 24 }}>
                    <Col xs={24} sm={12} md={6}>
                      <Card>
                        <Statistic
                          title="Total Returns"
                          value={stats.total}
                          prefix={<ExclamationCircleFill />}
                          valueStyle={{ color: '#ff4d4f' }}
                        />
                      </Card>
                    </Col>
                    <Col xs={24} sm={12} md={6}>
                      <Card>
                        <Statistic
                          title="Pending Return"
                          value={stats.pending}
                          prefix={<ExclamationTriangleFill />}
                          valueStyle={{ color: '#faad14' }}
                        />
                      </Card>
                    </Col>
                    <Col xs={24} sm={12} md={6}>
                      <Card>
                        <Statistic
                          title="In Progress"
                          value={stats.inProgress}
                          prefix={<InboxFill />}
                          valueStyle={{ color: '#13c2c2' }}
                        />
                      </Card>
                    </Col>
                    <Col xs={24} sm={12} md={6}>
                      <Card>
                        <Statistic
                          title="Resolved"
                          value={stats.resolved}
                          prefix={<CheckCircleFill />}
                          valueStyle={{ color: '#52c41a' }}
                        />
                      </Card>
                    </Col>
                  </Row>

                  <Card
                    title="Returns to Supplier"
                    extra={
                      <Button 
                        type="primary" 
                        icon={<ArrowCounterclockwise />} 
                        onClick={fetchSupplierReturns}
                        loading={loading}
                      >
                        Refresh
                      </Button>
                    }
                  >
                    <Table
                      columns={columns}
                      dataSource={supplierDefects}
                      loading={loading}
                      scroll={{ x: 1200 }}
                      pagination={{
                        pageSize: 10,
                        showSizeChanger: true,
                        showTotal: (total) => `Total ${total} returns`
                      }}
                    />
                  </Card>
                </div>
              )
            }
          ]}
        />
      </Card>

      {/* Surat Jalan Modal Component for F2 Returns (used in F2) */}
      <SuratJalanModal
        visible={suratJalanModal}
        onClose={() => setSuratJalanModal(false)}
        data={selectedTransfer ? {
          documentNumber: selectedTransfer.transfer_number,
          itemName: selectedTransfer.item_name,
          itemSku: selectedTransfer.item_sku,
          itemType: selectedTransfer.item_type,
          quantity: selectedTransfer.quantity,
          unit: selectedTransfer.unit || 'pcs',
          notes: selectedTransfer.request_notes,
          shippedAt: selectedTransfer.shipped_at
        } : null}
        sender={{
          label: 'Factory 2 - Retail'
        }}
        recipient={{
          label: 'Factory 1 - Manufacturing'
        }}
        documentType="inter-factory"
      />
      
      {/* BPB Modal Component for F1 Receiving Returns from F2 */}
      <BuktiPenerimaanModal
        visible={bpbModal}
        onClose={() => {
          setBpbModal(false);
          setSelectedBpbReturn(null);
        }}
        data={selectedBpbReturn ? {
          documentNumber: selectedBpbReturn.transfer_number,
          transferNumber: selectedBpbReturn.transfer_number,
          itemName: selectedBpbReturn.item_name,
          itemSku: selectedBpbReturn.item_sku,
          itemType: selectedBpbReturn.item_type === 'semi_finished' ? 'Semi-Finished' : 'Product',
          quantity: parseFloat(selectedBpbReturn.quantity),
          unit: selectedBpbReturn.unit || 'pcs',
          receivedAt: selectedBpbReturn.received_at,
          items: [{
            kode: selectedBpbReturn.item_sku || '-',
            nama: selectedBpbReturn.item_name,
            sku: selectedBpbReturn.item_sku,
            itemType: selectedBpbReturn.item_type === 'semi_finished' ? 'Semi-Finished' : 'Product',
            satuan: selectedBpbReturn.unit || 'pcs',
            qty: parseFloat(selectedBpbReturn.quantity),
            harga: '-',
            jumlah: '-'
          }]
        } : null}
        sender={{
          label: 'Factory 2 - Retail'
        }}
        recipient={{
          label: 'Factory 1 - Manufacturing'
        }}
        companyName="PT. INVENTORY MANAGEMENT"
      />
      
      {/* Surat Jalan Modal Component for Supplier Returns */}
      <SuratJalanModal
        visible={supplierSuratJalanModal}
        onClose={() => {
          setSupplierSuratJalanModal(false);
          setSelectedSupplierReturn(null);
        }}
        data={selectedSupplierReturn ? {
          documentNumber: selectedSupplierReturn.return_number,
          itemName: selectedSupplierReturn.material_name,
          itemSku: selectedSupplierReturn.material_sku,
          itemType: 'Raw Material',
          quantity: selectedSupplierReturn.quantity,
          unit: selectedSupplierReturn.unit || 'pcs',
          notes: selectedSupplierReturn.reason || selectedSupplierReturn.defect_code,
          shippedAt: selectedSupplierReturn.shipped_at || selectedSupplierReturn.created_at
        } : null}
        sender={{
          label: selectedFactory === 1 ? 'Factory 1 - Manufacturing' : 'Factory 2 - Retail'
        }}
        recipient={{
          label: selectedSupplierReturn?.supplier_name || 'Supplier',
          name: selectedSupplierReturn?.supplier_name
        }}
        documentType="supplier-return"
      />
    </div>
  );
};

export default ReturnsManagement;
