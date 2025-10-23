import React from 'react';
import { Form, Select, InputNumber, DatePicker, Button, Row, Col, Space, Input } from 'antd';
import { validationRules } from '../../utils/validators';

const { Option } = Select;
const { TextArea } = Input;

const WorkOrderForm = ({ 
  form, 
  initialValues, 
  products, 
  onSubmit, 
  onCancel 
}) => {
  const handleSubmit = (values) => {
    // 🔒 SECURITY: Remove restricted fields when editing
    if (initialValues) {
      const { status, ...editValues } = values;
      
      // If WO is in_progress or completed, also remove product and dates
      if (initialValues.status === 'in_progress' || initialValues.status === 'completed') {
        const { product_id, quantity_planned, start_date, end_date, ...allowedValues } = editValues;
        onSubmit(allowedValues);
      } else {
        onSubmit(editValues);
      }
    } else {
      onSubmit(values);
    }
  };
  
  return (
    <Form
      form={form}
      layout="vertical"
      initialValues={initialValues}
      onFinish={handleSubmit}
    >
      {initialValues && initialValues.id && (
        <div style={{ marginBottom: 16, padding: 12, background: '#f5f5f5', borderRadius: 4 }}>
          <strong>No. WO:</strong> {initialValues.wo_number}
        </div>
      )}
      
      <Row gutter={16}>
        <Col xs={24}>
          <Form.Item
            name="product_id"
            label="Produk"
            rules={[validationRules.required]}
          >
            <Select 
              placeholder="Pilih produk"
              disabled={initialValues && initialValues.status !== 'pending'}
            >
              {products.map(product => (
                <Option key={product.id} value={product.id}>
                  {product.name} ({product.sku})
                </Option>
              ))}
            </Select>
          </Form.Item>
          {initialValues && initialValues.status !== 'pending' && (
            <div style={{ fontSize: '12px', color: '#ff4d4f', marginTop: '-16px', marginBottom: '16px' }}>
              ⚠️ Produk dan jumlah tidak dapat diubah setelah WO dimulai
            </div>
          )}
        </Col>
      </Row>
      
      <Row gutter={16}>
        <Col xs={24} sm={12}>
          <Form.Item
            name="quantity_planned"
            label="Jumlah Rencana"
            rules={[validationRules.required, validationRules.positiveInteger]}
          >
            <InputNumber
              style={{ width: '100%' }}
              placeholder="Masukkan jumlah rencana"
              min={1}
              disabled={initialValues && initialValues.status !== 'pending'}
            />
          </Form.Item>
        </Col>
        <Col xs={24} sm={12}>
          {/* SECURITY: Status cannot be changed directly via edit form */}
          {/* Use dedicated actions: Start, Complete, Cancel buttons instead */}
          <Form.Item
            label="Status"
          >
            <Select 
              disabled 
              value={initialValues?.status || 'pending'}
            >
              <Option value="pending">Menunggu</Option>
              <Option value="in_progress">Dalam Proses</Option>
              <Option value="completed">Selesai</Option>
              <Option value="cancelled">Dibatalkan</Option>
            </Select>
            <div style={{ fontSize: '12px', color: '#999', marginTop: '4px' }}>
              Gunakan tombol aksi untuk mengubah status
            </div>
          </Form.Item>
        </Col>
      </Row>
      
      <Row gutter={16}>
        <Col xs={24} sm={12}>
          <Form.Item
            name="start_date"
            label="Tanggal Mulai"
          >
            <DatePicker 
              style={{ width: '100%' }} 
              disabled
              placeholder="Otomatis saat mulai"
            />
          </Form.Item>
        </Col>
        <Col xs={24} sm={12}>
          <Form.Item
            name="completion_date"
            label="Tanggal Selesai"
          >
            <DatePicker 
              style={{ width: '100%' }} 
              disabled
              placeholder="Otomatis saat selesai"
            />
          </Form.Item>
        </Col>
      </Row>
      
      <Form.Item
        name="notes"
        label="Catatan"
      >
        <TextArea rows={3} placeholder="Masukkan catatan" />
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

export default WorkOrderForm;