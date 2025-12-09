import React, { useState, useEffect } from 'react';
import { Table, Button, Space, Tag, Modal, Form, Select, InputNumber, Input, message, Card, Row, Col, Statistic, Tabs, Divider } from 'antd';
import { Add as PlusLg, Check, Send, Inbox as InboxFill, Description as FileText, TaskAlt as FileEarmarkCheck } from '@mui/icons-material';
import api from '../../services/api';
import { formatDateTime } from '../../utils/helpers';
import { useFactory } from '../../context/FactoryContext';
import ExportButton from '../../components/common/ExportButton';
import SuratJalanModal from '../../components/SuratJalanModal';
import BuktiPenerimaanModal from '../../components/BuktiPenerimaanModal';

const { Option } = Select;
const { TabPane } = Tabs;

// eslint-disable-next-line no-unused-vars
const getStatusColor = (status) => {
  const colors = {
    pending: 'orange',
    approved: 'blue',
    shipped: 'cyan',
    received: 'green'
  };
  return colors[status] || 'default';
};

const InterFactoryTransfers = () => {
  const { selectedFactory } = useFactory();
  const [transfers, setTransfers] = useState([]);
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(false);
  const [modalVisible, setModalVisible] = useState(false);
  const [form] = Form.useForm();
  const [activeTab, setActiveTab] = useState('all');
  const [stats, setStats] = useState({ total: 0, pending: 0, approved: 0, shipped: 0, received: 0 });
  
  // Surat Jalan state
  const [suratJalanModal, setSuratJalanModal] = useState(false);
  const [selectedTransfer, setSelectedTransfer] = useState(null);
  
  // Bukti Penerimaan Barang (BPB) state
  const [bpbModal, setBpbModal] = useState(false);
  const [selectedBpbTransfer, setSelectedBpbTransfer] = useState(null);
  
  // Handle generate Surat Jalan
  const handleGenerateSuratJalan = (record) => {
    const product = products.find(p => p.id === record.item_id);
    setSelectedTransfer({
      ...record,
      item_name: product?.name || record.item_name || '-',
      item_sku: product?.sku || record.item_sku || '-'
    });
    setSuratJalanModal(true);
  };
  
  // Handle generate Bukti Penerimaan Barang (BPB)
  const handleGenerateBPB = (record) => {
    const product = products.find(p => p.id === record.item_id);
    setSelectedBpbTransfer({
      ...record,
      item_name: product?.name || record.item_name || '-',
      item_sku: product?.sku || record.item_sku || '-'
    });
    setBpbModal(true);
  };
  
  const currentFactory = selectedFactory || (window.location.pathname.includes('factory2') ? 2 : 1);
  
  useEffect(() => {
    fetchTransfers();
    fetchProducts();
    fetchStats();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTab]);
  
  const fetchTransfers = async () => {
    try {
      setLoading(true);
      const params = activeTab !== 'all' ? { status: activeTab } : {};
      const response = await api.get('/inter-factory-transfers', { params });
      setTransfers(response.data || []);
    } catch (error) {
      message.error('Gagal memuat transfer');
    } finally {
      setLoading(false);
    }
  };
  
  const fetchProducts = async () => {
    try {
      // F2 request products from F1, F1 request products from F2
      const sourceFactory = currentFactory === 2 ? 1 : 2;
      const response = await api.get(`/products?sourceFactory=${sourceFactory}&limit=1000`);
      // Response interceptor already extracts response.data, so response = {success, data, meta}
      console.log('📦 Products response:', response);
      console.log('📦 Products array:', response.data);
      setProducts(response.data || []);
    } catch (error) {
      message.error('Gagal memuat produk dari factory sumber');
      console.error('Fetch products error:', error);
    }
  };
  
  const fetchStats = async () => {
    try {
      const response = await api.get('/inter-factory-transfers');
      const all = response.data || [];
      setStats({
        total: all.length,
        pending: all.filter(t => t.status === 'pending').length,
        approved: all.filter(t => t.status === 'approved').length,
        shipped: all.filter(t => t.status === 'shipped').length,
        received: all.filter(t => t.status === 'received').length
      });
    } catch (error) {
      console.error(error);
    }
  };
  
  const handleCreate = async (values) => {
    try {
      await api.post('/inter-factory-transfers', {
        from_factory_id: currentFactory === 2 ? 1 : 2,
        to_factory_id: currentFactory,
        item_type: values.item_type,
        item_id: values.item_id,
        quantity: values.quantity,
        notes: values.notes || ''
      });
      message.success('Transfer berhasil dibuat');
      setModalVisible(false);
      form.resetFields();
      fetchTransfers();
      fetchStats();
    } catch (error) {
      message.error('Gagal membuat transfer');
    }
  };
  
  const handleApprove = async (id) => {
    try {
      await api.put('/inter-factory-transfers/' + id + '/approve');
      message.success('Transfer di-approve');
      fetchTransfers();
      fetchStats();
    } catch (error) {
      message.error('Gagal approve');
    }
  };
  
  const handleShip = async (id) => {
    try {
      await api.post('/inter-factory-transfers/' + id + '/ship');
      message.success('Transfer dikirim');
      fetchTransfers();
      fetchStats();
    } catch (error) {
      message.error('Gagal ship');
    }
  };
  
  const handleReceive = async (id) => {
    try {
      await api.post('/inter-factory-transfers/' + id + '/receive');
      message.success('Transfer diterima');
      fetchTransfers();
      fetchStats();
    } catch (error) {
      message.error('Gagal receive');
    }
  };
  
  const getStatusColor = (status) => {
    const colors = { pending: 'orange', approved: 'blue', shipped: 'cyan', received: 'green', cancelled: 'red' };
    return colors[status] || 'default';
  };
  
  const columns = [
    { title: 'Transfer #', dataIndex: 'transfer_number', key: 'transfer_number', width: 150 },
    {
      title: 'Type',
      dataIndex: 'item_type',
      key: 'item_type',
      width: 120,
      render: (type) => <Tag color={type === 'semi_finished' ? 'purple' : 'blue'}>{type === 'semi_finished' ? 'Semi-Finished' : 'Finished'}</Tag>
    },
    {
      title: 'Item',
      dataIndex: 'item_id',
      key: 'item_id',
      width: 200,
      render: (itemId) => {
        const p = products.find(x => x.id === itemId);
        return p ? p.name + ' (' + p.sku + ')' : 'ID: ' + itemId;
      }
    },
    { title: 'Qty', dataIndex: 'quantity', key: 'quantity', width: 80, render: (q) => parseFloat(q).toFixed(0) },
    { title: 'From-To', key: 'dir', width: 90, render: (_, r) => 'F' + r.from_factory_id + ' → F' + r.to_factory_id },
    { title: 'Status', dataIndex: 'status', key: 'status', width: 100, render: (s) => <Tag color={getStatusColor(s)}>{s.toUpperCase()}</Tag> },
    { title: 'Requested', dataIndex: 'requested_at', key: 'requested_at', width: 140, render: (date) => date ? formatDateTime(date) : '-' },
    { title: 'Approved', dataIndex: 'approved_at', key: 'approved_at', width: 140, render: (date) => date ? formatDateTime(date) : '-' },
    { title: 'Shipped', dataIndex: 'shipped_at', key: 'shipped_at', width: 140, render: (date) => date ? formatDateTime(date) : '-' },
    { title: 'Received', dataIndex: 'received_at', key: 'received_at', width: 140, render: (date) => date ? formatDateTime(date) : '-' },
    {
      title: 'Actions',
      key: 'actions',
      width: 250,
      render: (_, record) => (
        <Space size="small" wrap>
          {/* Factory 1 Actions - untuk transfer dari F1 ke F2 */}
          {currentFactory === 1 && (
            <>
              {record.from_factory_id === 1 && record.status === 'pending' && (
                <Button type="primary" size="small" icon={<Check />} onClick={() => handleApprove(record.id)}>Approve</Button>
              )}
              {record.from_factory_id === 1 && record.status === 'approved' && (
                <Button type="primary" size="small" icon={<Send />} onClick={() => handleShip(record.id)}>Ship</Button>
              )}
              {record.from_factory_id === 1 && (record.status === 'shipped' || record.status === 'received' || record.status === 'completed') && (
                <Button 
                  size="small" 
                  icon={<FileText />} 
                  onClick={() => handleGenerateSuratJalan(record)}
                  style={{ background: '#52c41a', borderColor: '#52c41a', color: '#fff' }}
                >
                  Surat Jalan
                </Button>
              )}
            </>
          )}
          {/* Factory 2 Actions - untuk transfer ke F2 */}
          {currentFactory === 2 && record.to_factory_id === 2 && (
            <>
              {record.status === 'shipped' && (
                <Button type="primary" size="small" icon={<InboxFill />} onClick={() => handleReceive(record.id)}>Receive</Button>
              )}
              {record.status === 'shipped' && (
                <Button 
                  size="small" 
                  icon={<FileText />} 
                  onClick={() => handleGenerateSuratJalan(record)}
                  style={{ background: '#1890ff', borderColor: '#1890ff', color: '#fff' }}
                >
                  Surat Jalan
                </Button>
              )}
              {record.status === 'received' && (
                <Button 
                  size="small" 
                  icon={<FileEarmarkCheck />} 
                  onClick={() => handleGenerateBPB(record)}
                  style={{ background: '#722ed1', borderColor: '#722ed1', color: '#fff' }}
                >
                  BPB
                </Button>
              )}
            </>
          )}
        </Space>
      )
    }
  ];
  
  return (
    <div>
      <Card>
        <h2>Inter-Factory Transfers - Factory {currentFactory}</h2>
        <Divider />
        <Row gutter={16} style={{ marginBottom: 16 }}>
          <Col span={4}><Card><Statistic title="Total" value={stats.total} /></Card></Col>
          <Col span={5}><Card><Statistic title="Pending" value={stats.pending} valueStyle={{ color: '#faad14' }} /></Card></Col>
          <Col span={5}><Card><Statistic title="Approved" value={stats.approved} valueStyle={{ color: '#1890ff' }} /></Card></Col>
          <Col span={5}><Card><Statistic title="Shipped" value={stats.shipped} valueStyle={{ color: '#13c2c2' }} /></Card></Col>
          <Col span={5}><Card><Statistic title="Received" value={stats.received} valueStyle={{ color: '#52c41a' }} /></Card></Col>
        </Row>
        <div style={{ marginBottom: 16, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <ExportButton
            data={transfers.map(t => {
              const product = products.find(p => p.id === t.item_id);
              return {
                item_name: product ? product.name : '-',
                sku: product ? product.sku : '-',
                quantity: t.quantity,
                from_factory: `Factory ${t.from_factory_id}`,
                to_factory: `Factory ${t.to_factory_id}`,
                status: t.status.toUpperCase(),
                requested_at: t.requested_at ? formatDateTime(t.requested_at) : '-',
                approved_at: t.approved_at ? formatDateTime(t.approved_at) : '-',
                shipped_at: t.shipped_at ? formatDateTime(t.shipped_at) : '-',
                received_at: t.received_at ? formatDateTime(t.received_at) : '-'
              };
            })}
            filename="inter_factory_transfers"
            title="Inter-Factory Transfers"
            columns={[
              { key: 'item_name', header: 'Item Name' },
              { key: 'sku', header: 'SKU' },
              { key: 'quantity', header: 'Quantity' },
              { key: 'from_factory', header: 'From' },
              { key: 'to_factory', header: 'To' },
              { key: 'status', header: 'Status' },
              { key: 'requested_at', header: 'Requested At' },
              { key: 'approved_at', header: 'Approved At' },
              { key: 'shipped_at', header: 'Shipped At' },
              { key: 'received_at', header: 'Received At' }
            ]}
            disabled={loading || transfers.length === 0}
          />
          {currentFactory === 2 && (
            <Button type="primary" icon={<PlusLg />} onClick={() => setModalVisible(true)}>
              Request Transfer from F1
            </Button>
          )}
        </div>
        <Tabs activeKey={activeTab} onChange={setActiveTab}>
          <TabPane tab="All" key="all" />
          <TabPane tab="Pending" key="pending" />
          <TabPane tab="Approved" key="approved" />
          <TabPane tab="Shipped" key="shipped" />
          <TabPane tab="Received" key="received" />
        </Tabs>
        <Table columns={columns} dataSource={transfers} rowKey="id" loading={loading} pagination={false} scroll={{ x: 1100 }} />
      </Card>
      
      <Modal title="Request Transfer from F1" open={modalVisible} onCancel={() => { setModalVisible(false); form.resetFields(); }} footer={null} width={500}>
        <Form form={form} layout="vertical" onFinish={handleCreate}>
          <Form.Item name="item_type" label="Item Type" rules={[{ required: true }]}>
            <Select placeholder="Select type">
              <Option value="semi_finished">Semi-Finished</Option>
              <Option value="product">Finished Product</Option>
            </Select>
          </Form.Item>
          <Form.Item noStyle shouldUpdate={(p, c) => p.item_type !== c.item_type}>
            {({ getFieldValue }) => {
              const itemType = getFieldValue('item_type');
              const filtered = itemType === 'semi_finished' 
                ? products.filter(p => p.product_type === 'semi_finished')
                : products.filter(p => p.product_type === 'finished');
              return (
                <Form.Item name="item_id" label="Product" rules={[{ required: true }]}>
                  <Select placeholder="Select product" showSearch optionFilterProp="children">
                    {filtered.map(p => <Option key={p.id} value={p.id}>{p.name} ({p.sku}) - Stock: {p.stock}</Option>)}
                  </Select>
                </Form.Item>
              );
            }}
          </Form.Item>
          <Form.Item name="quantity" label="Quantity" rules={[{ required: true }, { type: 'number', min: 1 }]}>
            <InputNumber style={{ width: '100%' }} min={1} />
          </Form.Item>
          <Form.Item name="notes" label="Notes">
            <Input.TextArea rows={2} />
          </Form.Item>
          <Form.Item>
            <Space style={{ float: 'right' }}>
              <Button onClick={() => { setModalVisible(false); form.resetFields(); }}>Cancel</Button>
              <Button type="primary" htmlType="submit">Create</Button>
            </Space>
          </Form.Item>
        </Form>
      </Modal>
      
      {/* Surat Jalan Modal */}
      <SuratJalanModal
        visible={suratJalanModal}
        onClose={() => {
          setSuratJalanModal(false);
          setSelectedTransfer(null);
        }}
        data={selectedTransfer ? {
          documentNumber: selectedTransfer.transfer_number,
          itemName: selectedTransfer.item_name,
          itemSku: selectedTransfer.item_sku,
          itemType: selectedTransfer.item_type === 'semi_finished' ? 'Semi-Finished' : 'Finished Product',
          quantity: parseFloat(selectedTransfer.quantity),
          unit: selectedTransfer.unit || 'pcs',
          notes: selectedTransfer.request_notes || selectedTransfer.notes || '-',
          shippedAt: selectedTransfer.shipped_at
        } : null}
        sender={{
          label: `Factory ${selectedTransfer?.from_factory_id || 1} - ${selectedTransfer?.from_factory_id === 1 ? 'Manufacturing' : 'Retail Hub'}`
        }}
        recipient={{
          label: `Factory ${selectedTransfer?.to_factory_id || 2} - ${selectedTransfer?.to_factory_id === 2 ? 'Retail Hub' : 'Manufacturing'}`
        }}
        documentType="inter-factory"
      />
      
      {/* Bukti Penerimaan Barang (BPB) Modal */}
      <BuktiPenerimaanModal
        visible={bpbModal}
        onClose={() => {
          setBpbModal(false);
          setSelectedBpbTransfer(null);
        }}
        data={selectedBpbTransfer ? {
          documentNumber: selectedBpbTransfer.transfer_number,
          transferNumber: selectedBpbTransfer.transfer_number,
          itemName: selectedBpbTransfer.item_name,
          itemSku: selectedBpbTransfer.item_sku,
          itemType: selectedBpbTransfer.item_type === 'semi_finished' ? 'Semi-Finished' : 'Finished Product',
          quantity: parseFloat(selectedBpbTransfer.quantity),
          unit: selectedBpbTransfer.unit || 'pcs',
          notes: selectedBpbTransfer.request_notes || selectedBpbTransfer.notes || '-',
          receivedAt: selectedBpbTransfer.received_at,
          items: [{
            kode: selectedBpbTransfer.item_sku || '-',
            nama: selectedBpbTransfer.item_name,
            sku: selectedBpbTransfer.item_sku,
            itemType: selectedBpbTransfer.item_type === 'semi_finished' ? 'Semi-Finished' : 'Finished Product',
            satuan: selectedBpbTransfer.unit || 'pcs',
            qty: parseFloat(selectedBpbTransfer.quantity),
            harga: '-',
            jumlah: '-'
          }]
        } : null}
        sender={{
          label: `Factory ${selectedBpbTransfer?.from_factory_id || 1} - ${selectedBpbTransfer?.from_factory_id === 1 ? 'Manufacturing' : 'Retail Hub'}`
        }}
        recipient={{
          label: `Factory ${selectedBpbTransfer?.to_factory_id || 2} - ${selectedBpbTransfer?.to_factory_id === 2 ? 'Retail Hub' : 'Manufacturing'}`,
          receiverName: ''
        }}
        companyName="PT. INVENTORY MANAGEMENT"
      />
    </div>
  );
};

export default InterFactoryTransfers;
