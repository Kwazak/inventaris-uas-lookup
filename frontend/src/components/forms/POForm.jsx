import React, { useState, useEffect } from 'react';
import { Form, Select, InputNumber, DatePicker, Button, Row, Col, Space, Table, Input, Divider, message, Badge, Tooltip, Modal } from 'antd';
import { Add as PlusOutlined, Delete as DeleteOutlined, Info as InfoCircleOutlined } from '@mui/icons-material';
import { validationRules } from '../../utils/validators';
import { formatCurrency } from '../../utils/helpers';
import { supplierService } from '../../services';

const { Option } = Select;
const { TextArea } = Input;

const POForm = ({ 
  form, 
  initialValues, 
  suppliers, 
  materials, 
  onSubmit, 
  onCancel 
}) => {
  const [items, setItems] = useState([]);
  const [selectedSupplier, setSelectedSupplier] = useState(null);
  const [supplierMaterials, setSupplierMaterials] = useState([]);
  const [loadingSupplierMaterials, setLoadingSupplierMaterials] = useState(false);
  
  // Debug log to check props
  useEffect(() => {
    console.log('POForm props:', {
      suppliersCount: suppliers?.length || 0,
      materialsCount: materials?.length || 0,
      suppliers,
      materials
    });
  }, [suppliers, materials]);
  
  useEffect(() => {
    if (initialValues && initialValues.items) {
      setItems(initialValues.items.map(item => ({
        key: item.id,
        material_id: item.material_id,
        quantity: item.quantity,
        price: item.price,
        subtotal: item.subtotal
      })));
      setSelectedSupplier(initialValues.supplier_id);
    }
  }, [initialValues]);
  
  // Fetch supplier materials when supplier is selected
  useEffect(() => {
    if (selectedSupplier) {
      fetchSupplierMaterials(selectedSupplier);
    } else {
      setSupplierMaterials([]);
    }
  }, [selectedSupplier]);
  
  const fetchSupplierMaterials = async (supplierId) => {
    try {
      setLoadingSupplierMaterials(true);
      const response = await supplierService.getSupplierMaterials(supplierId);
      // Handle both response formats: {data: [...]} or {success: true, data: [...]}
      const materialsData = response.data?.data || response.data || [];
      console.log('Supplier materials loaded:', {
        count: materialsData.length,
        data: materialsData,
        sample: materialsData[0]
      });
      setSupplierMaterials(materialsData);
      
      // If no materials found, show info message
      if (materialsData.length === 0) {
        message.info('Pemasok ini belum memiliki material yang ditugaskan. Anda masih bisa menambahkan item dari semua material yang tersedia.');
      }
    } catch (error) {
      console.error('Error fetching supplier materials:', error);
      setSupplierMaterials([]);
      // Show warning but don't block - user can still create PO
      if (error.response?.status !== 404) {
        message.warning('Tidak dapat memuat material dari pemasok. Anda masih bisa menambahkan item dari semua material.');
      }
    } finally {
      setLoadingSupplierMaterials(false);
    }
  };
  
  const handleSupplierChange = (supplierId) => {
    // If there are existing items and supplier is being changed, ask for confirmation
    if (items.length > 0 && selectedSupplier !== supplierId) {
      Modal.confirm({
        title: 'Ganti Pemasok?',
        content: 'Mengganti pemasok akan menghapus semua item yang sudah ditambahkan. Lanjutkan?',
        okText: 'Ya, Ganti',
        cancelText: 'Batal',
        onOk: () => {
          setSelectedSupplier(supplierId);
          setItems([]);
        },
        onCancel: () => {
          // Reset form supplier value to previous
          form.setFieldsValue({ supplier_id: selectedSupplier });
        }
      });
    } else {
      setSelectedSupplier(supplierId);
      setItems([]);
    }
  };
  
  const handleAddItem = () => {
    const newKey = Date.now();
    setItems([...items, {
      key: newKey,
      material_id: null,
      quantity: 1,
      price: 0,
      subtotal: 0
    }]);
  };
  
  const handleRemoveItem = (key) => {
    setItems(items.filter(item => item.key !== key));
  };
  
  const handleItemChange = (key, field, value) => {
    const newItems = [...items];
    const itemIndex = newItems.findIndex(item => item.key === key);
    
    if (itemIndex !== -1) {
      newItems[itemIndex] = {
        ...newItems[itemIndex],
        [field]: value
      };
      
      // Auto-import price when material is selected
      if (field === 'material_id') {
        // First try to get price from supplier materials
        // supplier_materials has material_id field that references raw_materials.id
        const supplierMaterial = supplierMaterials.find(sm => sm.material_id === value);
        if (supplierMaterial && supplierMaterial.price !== null && supplierMaterial.price !== undefined) {
          newItems[itemIndex].price = parseFloat(supplierMaterial.price);
          newItems[itemIndex].subtotal = newItems[itemIndex].quantity * parseFloat(supplierMaterial.price);
        } else {
          // Fallback to material's unit price
          const selectedMaterial = materials.find(m => m.id === value);
          if (selectedMaterial && selectedMaterial.unit_price !== null && selectedMaterial.unit_price !== undefined) {
            newItems[itemIndex].price = parseFloat(selectedMaterial.unit_price);
            newItems[itemIndex].subtotal = newItems[itemIndex].quantity * parseFloat(selectedMaterial.unit_price);
          } else {
            // If no price found, set to 0 but warn user
            console.warn(`No price found for material ${value}`);
            newItems[itemIndex].price = 0;
            newItems[itemIndex].subtotal = 0;
          }
        }
      }
      
      // Calculate subtotal if quantity or price changed
      if (field === 'quantity' || field === 'price') {
        const quantity = field === 'quantity' ? value : newItems[itemIndex].quantity;
        const price = field === 'price' ? value : newItems[itemIndex].price;
        newItems[itemIndex].subtotal = quantity * price;
      }
      
      setItems(newItems);
    }
  };
  
  const handleSubmit = (values) => {
    // Validate items
    if (items.length === 0) {
      return message.error('Tambahkan minimal satu item bahan baku');
    }
    
    // Validate each item
    for (const item of items) {
      if (!item.material_id) {
        return message.error('Pilih bahan baku untuk semua item');
      }
      if (!item.quantity || item.quantity < 1) {
        return message.error('Masukkan jumlah yang valid untuk semua item');
      }
      if (item.price === null || item.price === undefined) {
        return message.error('Harga tidak valid untuk item: ' + (materials.find(m => m.id === item.material_id)?.name || 'Unknown'));
      }
    }
    
    const formattedValues = {
      ...values,
      items: items.map(item => ({
        material_id: item.material_id,
        quantity: item.quantity,
        price: item.price,
        subtotal: item.subtotal
      }))
    };
    
    onSubmit(formattedValues);
  };
  
  const itemColumns = [
    {
      title: (
        <span>
          Bahan Baku
          {selectedSupplier && (
            <Tooltip title={
              supplierMaterials.length > 0 
                ? `Menampilkan ${supplierMaterials.length} material dari pemasok ini`
                : 'Pemasok belum memiliki material yang ditugaskan. Menampilkan semua material.'
            }>
              <Badge 
                count={supplierMaterials.length > 0 ? supplierMaterials.length : materials.length} 
                style={{ 
                  marginLeft: 8, 
                  backgroundColor: supplierMaterials.length > 0 ? '#52c41a' : '#faad14' 
                }} 
                showZero={false}
              />
            </Tooltip>
          )}
        </span>
      ),
      dataIndex: 'material_id',
      key: 'material_id',
      render: (value, record) => {
        // Show materials from supplier if available, otherwise show all materials
        // Backend returns materials with 'id' or 'material_id' field
        // Try both field names to ensure compatibility
        const supplierMaterialIds = supplierMaterials.map(sm => sm.material_id || sm.id);
        
        console.log('Dropdown render check:', {
          supplierMaterialsCount: supplierMaterials.length,
          supplierMaterialIds,
          totalMaterialsCount: materials?.length || 0,
          materialsAvailable: materials
        });
        
        // If supplier has assigned materials, only show those; otherwise show all
        const availableMaterials = supplierMaterialIds.length > 0 
          ? materials.filter(m => supplierMaterialIds.includes(m.id))
          : materials;
        
        console.log('Material dropdown render:', {
          selectedSupplier,
          supplierMaterialsCount: supplierMaterials.length,
          totalMaterialsCount: materials.length,
          availableMaterialsCount: availableMaterials.length,
          loadingSupplierMaterials
        });
        
        // If no supplier selected yet, show placeholder
        if (!selectedSupplier) {
          return (
            <Select
              style={{ width: '100%' }}
              placeholder="Pilih pemasok terlebih dahulu"
              disabled
            />
          );
        }
        
        // Show loading state
        if (loadingSupplierMaterials) {
          return (
            <Select
              style={{ width: '100%' }}
              placeholder="Memuat material..."
              loading={true}
              disabled
            />
          );
        }
        
        // If no materials available at all
        if (!materials || materials.length === 0) {
          return (
            <Select
              style={{ width: '100%' }}
              placeholder="Tidak ada material di sistem"
              disabled
              notFoundContent="Tidak ada material di sistem"
            />
          );
        }
        
        // Now availableMaterials should have data (either from supplier or all materials)
        return (
          <Select
            style={{ width: '100%' }}
            placeholder={
              supplierMaterialIds.length > 0 
                ? "Pilih material dari pemasok" 
                : "Pilih material (semua tersedia)"
            }
            value={value}
            onChange={(val) => handleItemChange(record.key, 'material_id', val)}
            showSearch
            optionFilterProp="children"
            notFoundContent="Tidak ada material"
          >
            {availableMaterials.map(material => {
              const supplierMat = supplierMaterials.find(sm => sm.id === material.id);
              return (
                <Option key={material.id} value={material.id}>
                  <Badge status="success" />
                  <strong>{material.name}</strong> ({material.sku})
                  <br />
                  <span style={{ fontSize: '12px', color: '#666' }}>
                    Stok: {material.stock} {material.unit}
                  </span>
                  {supplierMat && (
                    <span style={{ color: '#52c41a', marginLeft: 8, fontSize: '12px', fontWeight: 'bold' }}>
                      • Harga: {formatCurrency(supplierMat.price)}
                    </span>
                  )}
                  {supplierMat && supplierMat.lead_time_days && (
                    <span style={{ color: '#1890ff', marginLeft: 8, fontSize: '12px' }}>
                      • Lead time: {supplierMat.lead_time_days} hari
                    </span>
                  )}
                </Option>
              );
            })}
          </Select>
        );
      },
    },
    {
      title: 'Stok Saat Ini',
      dataIndex: 'material_id',
      key: 'stock',
      width: 130,
      render: (value) => {
        if (!value) return <span style={{ color: '#999' }}>-</span>;
        const material = materials?.find(m => m.id === value);
        if (!material) return <span style={{ color: '#999' }}>Pilih material</span>;
        
        const stockStatus = material.stock <= (material.min_stock || 0);
        return (
          <span style={{ 
            color: stockStatus ? '#ff4d4f' : '#52c41a',
            fontWeight: 500 
          }}>
            {material.stock || 0} {material.unit || ''}
          </span>
        );
      },
    },
    {
      title: 'Jumlah',
      dataIndex: 'quantity',
      key: 'quantity',
      width: 140,
      render: (value, record) => (
        <InputNumber
          style={{ width: '100%' }}
          size="large"
          min={1}
          value={value}
          onChange={(val) => handleItemChange(record.key, 'quantity', val)}
          placeholder="0"
        />
      ),
    },
    {
      title: 'Harga Satuan',
      dataIndex: 'price',
      key: 'price',
      width: 140,
      render: (value) => (
        <span style={{ fontWeight: 500 }}>
          {formatCurrency(value)}
        </span>
      ),
    },
    {
      title: 'Subtotal',
      dataIndex: 'subtotal',
      key: 'subtotal',
      width: 140,
      render: (value) => (
        <span style={{ fontWeight: 500 }}>
          {formatCurrency(value)}
        </span>
      ),
    },
    {
      title: 'Aksi',
      key: 'action',
      render: (_, record) => (
        <Button
          type="primary"
          danger
          icon={<DeleteOutlined />}
          size="small"
          onClick={() => handleRemoveItem(record.key)}
        />
      ),
    },
  ];
  
  const total = items.reduce((sum, item) => sum + item.subtotal, 0);
  
  return (
    <Form
      form={form}
      layout="vertical"
      initialValues={initialValues}
      onFinish={handleSubmit}
    >
      {initialValues && initialValues.id && (
        <div style={{ marginBottom: 16, padding: 12, background: '#f5f5f5', borderRadius: 4 }}>
          <strong>No. PO:</strong> {initialValues.po_number}
        </div>
      )}
      
      <Row gutter={16}>
        <Col xs={24}>
          <Form.Item
            name="supplier_id"
            label={
              <span>
                Pemasok
                {selectedSupplier && supplierMaterials.length > 0 && (
                  <Tooltip title={`Pemasok ini menyediakan ${supplierMaterials.length} jenis material`}>
                    <Badge count={supplierMaterials.length} style={{ marginLeft: 8, backgroundColor: '#52c41a' }} />
                  </Tooltip>
                )}
              </span>
            }
            rules={[validationRules.required]}
          >
            <Select 
              placeholder="Pilih pemasok" 
              onChange={handleSupplierChange}
            >
              {suppliers.map(supplier => (
                <Option key={supplier.id} value={supplier.id}>
                  {supplier.name}
                </Option>
              ))}
            </Select>
          </Form.Item>
          {selectedSupplier && (
            <div style={{ 
              marginTop: -16, 
              marginBottom: 16, 
              padding: 12, 
              background: supplierMaterials.length > 0 ? '#f6ffed' : '#fffbe6', 
              border: `1px solid ${supplierMaterials.length > 0 ? '#b7eb8f' : '#ffe58f'}`, 
              borderRadius: 4 
            }}>
              <InfoCircleOutlined style={{ 
                color: supplierMaterials.length > 0 ? '#52c41a' : '#faad14', 
                marginRight: 8 
              }} />
              {loadingSupplierMaterials ? (
                <span style={{ color: '#1890ff' }}>
                  Memuat material dari pemasok...
                </span>
              ) : supplierMaterials.length > 0 ? (
                <span style={{ color: '#52c41a' }}>
                  <strong>{supplierMaterials.length} material</strong> tersedia dari pemasok ini. 
                  Harga akan otomatis terisi sesuai kesepakatan dengan pemasok.
                </span>
              ) : (
                <span style={{ color: '#faad14' }}>
                  Pemasok ini belum memiliki material yang terdaftar. 
                  Silakan tambahkan material ke pemasok terlebih dahulu di halaman Pemasok.
                </span>
              )}
            </div>
          )}
        </Col>
      </Row>
      
      <Row gutter={16}>
        <Col xs={24} sm={12}>
          <Form.Item
            name="order_date"
            label="Tanggal Pesanan"
            rules={[validationRules.required]}
          >
            <DatePicker style={{ width: '100%' }} />
          </Form.Item>
        </Col>
        <Col xs={24} sm={12}>
          <Form.Item
            name="expected_delivery_date"
            label="Tanggal Pengiriman Diharapkan"
          >
            <DatePicker style={{ width: '100%' }} placeholder="Pilih tanggal" />
          </Form.Item>
        </Col>
      </Row>
      
      <Row gutter={16}>
        <Col xs={24} sm={12}>
          <Form.Item
            name="status"
            label="Status"
            initialValue="pending"
          >
            <Select>
              <Option value="pending">Menunggu</Option>
              <Option value="approved">Disetujui</Option>
            </Select>
          </Form.Item>
        </Col>
      </Row>
      
      <Form.Item
        name="notes"
        label="Catatan"
      >
        <TextArea rows={3} placeholder="Masukkan catatan" />
      </Form.Item>
      
      <Divider orientation="left">Item Pesanan</Divider>
      
      <Table
        columns={itemColumns}
        dataSource={items}
        rowKey="key"
        pagination={false}
        size="small"
        locale={{
          emptyText: selectedSupplier 
            ? 'Belum ada item. Klik tombol "Tambah Item" untuk menambahkan.' 
            : 'Pilih pemasok terlebih dahulu untuk menambahkan item.'
        }}
        footer={() => (
          <Button
            type="dashed"
            icon={<PlusOutlined />}
            onClick={handleAddItem}
            disabled={!selectedSupplier || materials.length === 0}
            loading={loadingSupplierMaterials}
            style={{ width: '100%' }}
          >
            {!selectedSupplier 
              ? 'Pilih Pemasok Terlebih Dahulu' 
              : loadingSupplierMaterials
                ? 'Memuat Material...'
                : materials.length === 0 
                  ? 'Tidak Ada Material Tersedia' 
                  : supplierMaterials.length === 0
                    ? 'Tambah Item (Semua Material)'
                    : `Tambah Item (${supplierMaterials.length} Material dari Pemasok)`}
          </Button>
        )}
      />
      
      <div style={{ textAlign: 'right', marginTop: 16 }}>
        <h3>Total: {formatCurrency(total)}</h3>
      </div>
      
      <div className="form-actions">
        <Space>
          <Button onClick={onCancel}>
            Batal
          </Button>
          <Button type="primary" htmlType="submit" disabled={items.length === 0}>
            {initialValues ? 'Perbarui' : 'Simpan'}
          </Button>
        </Space>
      </div>
    </Form>
  );
};

export default POForm;