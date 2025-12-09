import React, { useState } from 'react';
import { 
  Form, 
  Input, 
  Button, 
  Select, 
  InputNumber, 
  Table, 
  Space, 
  Popconfirm,
  message,
  Card,
  Row,
  Col,
  Divider,
  Switch,
  Tooltip
} from 'antd';
import { Add as PlusOutlined, Delete as DeleteOutlined, Info as InfoCircleOutlined } from '@mui/icons-material';
import { materialService } from '../../services';

const { Option } = Select;
const { TextArea } = Input;

const SupplierMaterialsForm = ({ 
  initialValues,
  onSubmit, 
  onCancel,
  isEdit = false,
  onMaterialCreated
}) => {
  const [form] = Form.useForm();
  const [selectedMaterials, setSelectedMaterials] = useState(
    initialValues?.materials || []
  );
  const [allMaterials, setAllMaterials] = useState([]);
  const [loadingMaterials, setLoadingMaterials] = useState(false);
  const [creatingNewMaterial, setCreatingNewMaterial] = useState(false);
  const [savingMaterial, setSavingMaterial] = useState(false);

  // Fetch materials on mount
  React.useEffect(() => {
    fetchMaterials();
  }, []);

  const fetchMaterials = async () => {
    try {
      setLoadingMaterials(true);
      const response = await materialService.getMaterials({ limit: 1000 });
      setAllMaterials(response.data || []);
    } catch (error) {
      console.error('Error fetching materials:', error);
    } finally {
      setLoadingMaterials(false);
    }
  };

  // Check if SKU already exists
  const checkSkuExists = (sku) => {
    return allMaterials.some(material => 
      material.sku && material.sku.toLowerCase() === sku.toLowerCase()
    );
  };

  const handleRemoveMaterial = (material_id) => {
    setSelectedMaterials(selectedMaterials.filter(m => m.material_id !== material_id));
  };

  const handleSubmitWithCurrentMaterial = async (values) => {
    // Validate supplier data first
    if (!values.name) {
      message.warning('Nama pemasok harus diisi');
      return;
    }

    let finalMaterials = [...selectedMaterials];
    let shouldProceed = true;

    // Check if user is filling material form (either new or existing)
    const isFillingMaterialForm = creatingNewMaterial 
      ? (values.new_sku || values.new_name || values.new_unit || values.price)
      : (values.material_id || values.price);

    if (isFillingMaterialForm) {
      // Validate and add current material to list
      if (creatingNewMaterial) {
        // Validate new material fields
        if (!values.new_sku || !values.new_name || !values.new_unit || 
            values.price === undefined || 
            values.new_min_stock === undefined) {
          message.warning('Lengkapi semua field material baru atau kosongkan untuk hanya membuat supplier');
          return;
        }

        // Check SKU duplicate
        if (checkSkuExists(values.new_sku)) {
          message.error(`SKU "${values.new_sku}" sudah digunakan. Gunakan SKU yang berbeda atau pilih material existing dari dropdown.`);
          return;
        }

        // Create material first
        setSavingMaterial(true);
        try {
          const newMaterialData = {
            sku: values.new_sku,
            name: values.new_name,
            category: values.new_category || '',
            unit: values.new_unit,
            unit_price: values.price,
            min_stock: values.new_min_stock,
            status: 'active'
          };

          const response = await materialService.create(newMaterialData);
          
          // Check if response is successful and has data
          if (!response.data) {
            throw new Error('Invalid response from server');
          }
          
          const createdMaterial = response.data;
          
          // Add to local materials list
          setAllMaterials([...allMaterials, createdMaterial]);
          
          // Add to final materials list
          const newMaterial = {
            material_id: createdMaterial.id,
            material_name: createdMaterial.name,
            sku: createdMaterial.sku,
            unit: createdMaterial.unit,
            price: values.price || createdMaterial.unit_price,
            currency: values.currency || 'IDR',
            lead_time_days: values.lead_time_days || 0,
            minimum_order_qty: values.minimum_order_qty || 1,
            notes: values.notes || ''
          };

          finalMaterials.push(newMaterial);
          message.success('Material baru berhasil dibuat dan ditambahkan');
        } catch (error) {
          // Refresh materials list to get updated data
          await fetchMaterials();
          
          const errorMessage = error.response?.data?.message || error.message || 'Gagal membuat material baru';
          message.error(errorMessage);
          console.error('Create material error:', error);
          shouldProceed = false;
        } finally {
          setSavingMaterial(false);
        }
      } else {
        // Validate existing material selection
        if (!values.material_id) {
          message.warning('Pilih material atau kosongkan untuk hanya membuat supplier');
          return;
        }

        // Check if material already added
        const exists = selectedMaterials.find(m => m.material_id === values.material_id);
        if (exists) {
          message.warning('Material sudah ditambahkan');
          return;
        }

        // Get material details
        const material = allMaterials.find(m => m.id === values.material_id);
        
        const newMaterial = {
          material_id: values.material_id,
          material_name: material?.name,
          sku: material?.sku,
          unit: material?.unit,
          price: values.price || material?.unit_price || 0,
          currency: values.currency || 'IDR',
          lead_time_days: values.lead_time_days || 0,
          minimum_order_qty: values.minimum_order_qty || 1,
          notes: values.notes || ''
        };

        finalMaterials.push(newMaterial);
      }
    }

    // Proceed with supplier creation if no errors
    if (shouldProceed) {
      if (!isEdit && finalMaterials.length === 0) {
        message.warning('Tambahkan minimal 1 material atau isi form material di atas');
        return;
      }

      const submitData = {
        ...values,
        materials: finalMaterials
      };

      // Let parent handle the submission and errors
      await onSubmit(submitData);
    } else {
      // Material creation failed, show clear message
      message.warning('Perbaiki error di atas sebelum membuat supplier');
    }
  };

  const columns = [
    {
      title: 'SKU',
      dataIndex: 'sku',
      width: 150,
    },
    {
      title: 'Nama Material',
      dataIndex: 'material_name',
    },
    {
      title: 'Unit',
      dataIndex: 'unit',
      width: 80,
    },
    {
      title: 'Harga',
      dataIndex: 'price',
      width: 150,
      render: (price, record) => `${record.currency} ${price?.toLocaleString('id-ID')}`,
    },
    {
      title: 'Lead Time',
      dataIndex: 'lead_time_days',
      width: 100,
      render: (days) => `${days} hari`,
    },
    {
      title: 'Min Order',
      dataIndex: 'minimum_order_qty',
      width: 100,
    },
    {
      title: 'Aksi',
      width: 80,
      render: (_, record) => (
        <Popconfirm
          title="Hapus material ini?"
          onConfirm={() => handleRemoveMaterial(record.material_id)}
          okText="Ya"
          cancelText="Tidak"
        >
          <Button type="link" danger icon={<DeleteOutlined />} />
        </Popconfirm>
      ),
    },
  ];

  return (
    <Form
      form={form}
      layout="vertical"
      onFinish={handleSubmitWithCurrentMaterial}
      initialValues={{
        status: 'active',
        currency: 'IDR',
        ...initialValues
      }}
    >
      <Card title="Informasi Supplier" style={{ marginBottom: 16 }}>
        <Row gutter={16}>
          <Col span={12}>
            <Form.Item
              name="name"
              label="Nama Supplier"
              rules={[{ required: true, message: 'Nama supplier wajib diisi' }]}
            >
              <Input placeholder="Contoh: PT Kulit Jaya" />
            </Form.Item>
          </Col>
          <Col span={12}>
            <Form.Item
              name="contact"
              label="Kontak Person"
            >
              <Input placeholder="Contoh: Budi Santoso" />
            </Form.Item>
          </Col>
        </Row>

        <Row gutter={16}>
          <Col span={12}>
            <Form.Item
              name="email"
              label="Email"
              rules={[{ type: 'email', message: 'Format email tidak valid' }]}
            >
              <Input placeholder="email@supplier.com" />
            </Form.Item>
          </Col>
          <Col span={12}>
            <Form.Item
              name="phone"
              label="Telepon"
            >
              <Input placeholder="08123456789" />
            </Form.Item>
          </Col>
        </Row>

        <Form.Item
          name="address"
          label="Alamat"
        >
          <TextArea rows={2} placeholder="Alamat lengkap supplier" />
        </Form.Item>

        <Row gutter={16}>
          <Col span={12}>
            <Form.Item
              name="city"
              label="Kota"
            >
              <Input placeholder="Jakarta" />
            </Form.Item>
          </Col>
          <Col span={12}>
            <Form.Item
              name="status"
              label="Status"
            >
              <Select>
                <Option value="active">Aktif</Option>
                <Option value="inactive">Tidak Aktif</Option>
              </Select>
            </Form.Item>
          </Col>
        </Row>
      </Card>

      <Card title="Tambah Material" style={{ marginBottom: 16 }}>
        <Space direction="vertical" style={{ width: '100%' }} size="middle">
          <div>
            <Switch 
              checked={creatingNewMaterial}
              onChange={setCreatingNewMaterial}
              style={{ marginRight: 8 }}
            />
            <span>{creatingNewMaterial ? 'Buat Material Baru' : 'Pilih dari Material yang Ada'}</span>
            <Tooltip title={creatingNewMaterial ? "Isi semua field untuk membuat material baru" : "Pilih material dari database"}>
              <InfoCircleOutlined style={{ marginLeft: 8, color: '#1890ff' }} />
            </Tooltip>
          </div>

          {!creatingNewMaterial ? (
            // Existing Material Selection
            <>
              <Row gutter={16}>
                <Col span={24}>
                  <Form.Item
                    name="material_id"
                    label="Material"
                  >
                    <Select
                      showSearch
                      placeholder="Pilih material yang sudah ada"
                      optionFilterProp="children"
                      loading={loadingMaterials}
                      filterOption={(input, option) =>
                        option.children.toLowerCase().indexOf(input.toLowerCase()) >= 0
                      }
                    >
                      {allMaterials.map(material => (
                        <Option key={material.id} value={material.id}>
                          {material.sku} - {material.name} ({material.unit})
                        </Option>
                      ))}
                    </Select>
                  </Form.Item>
                </Col>
              </Row>
            </>
          ) : (
            // New Material Creation Fields
            <>
              <Divider orientation="left">Data Material Baru</Divider>
              <Row gutter={16}>
                <Col span={12}>
                  <Form.Item
                    name="new_sku"
                    label="SKU"
                    rules={[
                      { required: creatingNewMaterial, message: 'SKU harus diisi' },
                      {
                        validator: (_, value) => {
                          if (!value || !creatingNewMaterial) {
                            return Promise.resolve();
                          }
                          if (checkSkuExists(value)) {
                            return Promise.reject(new Error('SKU sudah digunakan'));
                          }
                          return Promise.resolve();
                        }
                      }
                    ]}
                    validateTrigger={['onChange', 'onBlur']}
                    hasFeedback
                  >
                    <Input placeholder="F1-MAT-001" />
                  </Form.Item>
                </Col>
                <Col span={12}>
                  <Form.Item
                    name="new_name"
                    label="Nama Material"
                    rules={[{ required: creatingNewMaterial, message: 'Nama material harus diisi' }]}
                  >
                    <Input placeholder="Nama bahan baku" />
                  </Form.Item>
                </Col>
              </Row>

              <Row gutter={16}>
                <Col span={8}>
                  <Form.Item
                    name="new_category"
                    label="Kategori"
                  >
                    <Input placeholder="Kategori (opsional)" />
                  </Form.Item>
                </Col>
                <Col span={16}>
                  <Form.Item
                    name="new_unit"
                    label="Satuan"
                    rules={[{ required: creatingNewMaterial, message: 'Satuan harus diisi' }]}
                  >
                    <Select placeholder="Pilih satuan">
                      <Option value="kg">Kilogram (kg)</Option>
                      <Option value="gram">Gram (g)</Option>
                      <Option value="liter">Liter (L)</Option>
                      <Option value="ml">Mililiter (ml)</Option>
                      <Option value="meter">Meter (m)</Option>
                      <Option value="cm">Sentimeter (cm)</Option>
                      <Option value="pcs">Pieces (pcs)</Option>
                      <Option value="box">Box</Option>
                      <Option value="lembar">Lembar</Option>
                      <Option value="roll">Roll</Option>
                    </Select>
                  </Form.Item>
                </Col>
              </Row>

              <Row gutter={16}>
                <Col span={12}>
                  <Form.Item
                    name="new_min_stock"
                    label="Stok Minimum"
                    rules={[{ required: creatingNewMaterial, message: 'Stok minimum harus diisi' }]}
                  >
                    <InputNumber
                      style={{ width: '100%' }}
                      placeholder="0"
                      min={0}
                    />
                  </Form.Item>
                </Col>
              </Row>
            </>
          )}

          <Divider orientation="left">Harga & Terms dari Supplier Ini</Divider>

          <Row gutter={16}>
            <Col span={8}>
              <Form.Item
                name="price"
                label="Harga Material"
                rules={[{ 
                  required: creatingNewMaterial, 
                  message: 'Harga material harus diisi saat membuat material baru' 
                }]}
                tooltip={creatingNewMaterial 
                  ? "Harga ini akan dipakai sebagai harga dasar material DAN harga dari supplier ini" 
                  : "Harga khusus dari supplier ini (opsional, jika kosong akan pakai harga material)"}
              >
                <InputNumber
                  style={{ width: '100%' }}
                  min={0}
                  placeholder="0"
                  formatter={value => `${value}`.replace(/\B(?=(\d{3})+(?!\d))/g, ',')}
                  parser={value => value.replace(/\$\s?|(,*)/g, '')}
                />
              </Form.Item>
            </Col>
            <Col span={4}>
              <Form.Item
                name="currency"
                label="Mata Uang"
              >
                <Select>
                  <Option value="IDR">IDR</Option>
                  <Option value="USD">USD</Option>
                </Select>
              </Form.Item>
            </Col>
            <Col span={6}>
              <Form.Item
                name="lead_time_days"
                label="Lead Time (hari)"
              >
                <InputNumber style={{ width: '100%' }} min={0} placeholder="0" />
              </Form.Item>
            </Col>
            <Col span={6}>
              <Form.Item
                name="minimum_order_qty"
                label="Min Order"
              >
                <InputNumber style={{ width: '100%' }} min={1} placeholder="1" />
              </Form.Item>
            </Col>
          </Row>

          <Row gutter={16}>
            <Col span={24}>
              <Form.Item
                name="notes"
                label="Catatan"
              >
                <Input.TextArea 
                  rows={2}
                  placeholder="Catatan tambahan (opsional)" 
                />
              </Form.Item>
            </Col>
          </Row>

          {/* Info helper text */}
          <Row>
            <Col span={24}>
              <div style={{ 
                padding: '8px 12px', 
                background: '#f0f5ff', 
                border: '1px solid #adc6ff',
                borderRadius: 4,
                marginTop: 8
              }}>
                <InfoCircleOutlined style={{ color: '#1890ff', marginRight: 8 }} />
                <span style={{ color: '#1890ff', fontSize: '13px' }}>
                  {creatingNewMaterial 
                    ? 'Material baru akan dibuat otomatis saat Anda klik tombol "Buat Supplier & Tambahkan Material" di bawah'
                    : selectedMaterials.length > 0
                      ? 'Material yang dipilih akan ditambahkan ke daftar saat Anda klik tombol "Buat Supplier & Tambahkan Material"'
                      : 'Pilih material atau aktifkan toggle untuk membuat material baru'
                  }
                </span>
              </div>
            </Col>
          </Row>
        </Space>
      </Card>

      {selectedMaterials.length > 0 && (
        <Card title={`Material yang Dipilih (${selectedMaterials.length})`} style={{ marginBottom: 16 }}>
          <Table
            dataSource={selectedMaterials}
            columns={columns}
            pagination={false}
            rowKey="material_id"
            size="small"
          />
        </Card>
      )}

      <Divider />

      <Form.Item>
        <Space>
          <Button 
            type="primary" 
            htmlType="submit"
            loading={savingMaterial}
            size="large"
            icon={<PlusOutlined />}
          >
            {isEdit 
              ? 'Simpan Perubahan' 
              : selectedMaterials.length > 0
                ? `Buat Supplier & Tambahkan Material (${selectedMaterials.length + 1})`
                : 'Buat Supplier & Tambahkan Material'
            }
          </Button>
          <Button onClick={onCancel} size="large">
            Batal
          </Button>
        </Space>
      </Form.Item>
    </Form>
  );
};

export default SupplierMaterialsForm;
