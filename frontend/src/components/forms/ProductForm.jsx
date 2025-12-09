import React from 'react';
import { Form, Input, Select, InputNumber, Button, Row, Col, Space } from 'antd';
import { validationRules } from '../../utils/validators';

const { Option } = Select;

const ProductForm = ({ 
  form, 
  initialValues, 
  onSubmit, 
  onCancel,
  factoryId // Add factoryId prop to determine which factory
}) => {
  const handleSubmit = (values) => {
    // 🔒 SECURITY: Remove stock field when editing (only allowed on creation)
    if (initialValues) {
      const { stock, ...editValues } = values;
      console.log('🔍 Product Form - Edit Mode');
      console.log('📦 Original values:', values);
      console.log('✂️ Stripped stock, sending:', editValues);
      onSubmit(editValues);
    } else {
      console.log('🆕 Product Form - Create Mode');
      console.log('📦 Sending all values:', values);
      onSubmit(values);
    }
  };
  
  // Get current factory ID from localStorage if not provided
  const currentFactoryId = factoryId || parseInt(localStorage.getItem('selectedFactoryId') || '1');
  
  // Set default values based on factory
  const defaultValues = {
    status: 'active',
    ...(currentFactoryId === 2 && { product_type: 'finished' }),
    ...initialValues
  };
  
  return (
    <Form
      form={form}
      layout="vertical"
      initialValues={defaultValues}
      onFinish={handleSubmit}
    >
      <Row gutter={16}>
        <Col xs={24} sm={12}>
          <Form.Item
            name="sku"
            label="SKU"
            rules={[validationRules.required]}
          >
            <Input placeholder="Masukkan SKU" />
          </Form.Item>
        </Col>
        <Col xs={24} sm={12}>
          <Form.Item
            name="name"
            label="Nama Produk"
            rules={[validationRules.required]}
          >
            <Input placeholder="Masukkan nama produk" />
          </Form.Item>
        </Col>
      </Row>
      
      <Row gutter={16}>
        <Col xs={24} sm={12}>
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
        <Col xs={24} sm={12}>
          <Form.Item
            name="color"
            label="Warna"
          >
            <Input placeholder="Masukkan warna" />
          </Form.Item>
        </Col>
      </Row>
      
      {/* Product Type - Show only in Factory 2 for finished goods */}
      {currentFactoryId === 2 && (
        <Row gutter={16}>
          <Col xs={24} sm={12}>
            <Form.Item
              name="product_type"
              label="Tipe Produk"
            >
              <Select>
                <Option value="finished">Produk Jadi (Finished Goods)</Option>
                <Option value="semi_finished">Semi-Finished Goods</Option>
              </Select>
            </Form.Item>
          </Col>
        </Row>
      )}
      
      {/* Price fields - Only show in Factory 2 */}
      {currentFactoryId === 2 && (
        <>
          <Row gutter={16}>
            <Col xs={24} sm={12}>
              <Form.Item
                name="unit_price"
                label="Harga Satuan (Retail)"
                rules={[validationRules.required, validationRules.positiveNumber]}
              >
                <InputNumber
                  style={{ width: '100%' }}
                  placeholder="Masukkan harga retail"
                  min={0}
                  step={1000}
                />
              </Form.Item>
            </Col>
            <Col xs={24} sm={12}>
              <Form.Item
                name="min_stock"
                label="Stok Minimum"
                rules={[validationRules.required, validationRules.positiveInteger]}
              >
                <InputNumber
                  style={{ width: '100%' }}
                  placeholder="Masukkan stok minimum"
                  min={0}
                />
              </Form.Item>
            </Col>
          </Row>
          
          {/* Wholesale Pricing Section */}
          <Row gutter={16}>
            <Col xs={24} sm={12}>
              <Form.Item
                name="wholesale_price"
                label="Harga Grosir (Opsional)"
                rules={[validationRules.positiveNumber]}
                extra="Harga khusus untuk pembelian grosir"
              >
                <InputNumber
                  style={{ width: '100%' }}
                  placeholder="Masukkan harga grosir"
                  min={0}
                  step={1000}
                />
              </Form.Item>
            </Col>
            <Col xs={24} sm={12}>
              <Form.Item
                name="wholesale_min_qty"
                label="Minimum Qty Grosir (Opsional)"
                rules={[validationRules.positiveInteger]}
                extra="Jumlah minimum untuk mendapat harga grosir"
                dependencies={['wholesale_price']}
              >
                <InputNumber
                  style={{ width: '100%' }}
                  placeholder="Minimum qty"
                  min={1}
                />
              </Form.Item>
            </Col>
          </Row>
        </>
      )}
      
      {/* Min Stock - Show for Factory 1, hide for Factory 2 (already in price section) */}
      {currentFactoryId === 1 && (
        <Row gutter={16}>
          <Col xs={24} sm={12}>
            <Form.Item
              name="min_stock"
              label="Stok Minimum"
              rules={[validationRules.required, validationRules.positiveInteger]}
            >
              <InputNumber
                style={{ width: '100%' }}
                placeholder="Masukkan stok minimum"
                min={0}
              />
            </Form.Item>
          </Col>
        </Row>
      )}
      
      <Form.Item
        name="status"
        label="Status"
      >
        <Select>
          <Option value="active">Aktif</Option>
          <Option value="inactive">Tidak Aktif</Option>
        </Select>
      </Form.Item>
      
      <div className="form-actions">
        <Space>
          <Button onClick={onCancel}>
            Batal
          </Button>
          <Button type="primary" htmlType="submit">
            {initialValues ? 'Perbarui' : 'Simpan'}
          </Button>
        </Space>
      </div>
    </Form>
  );
};

export default ProductForm;