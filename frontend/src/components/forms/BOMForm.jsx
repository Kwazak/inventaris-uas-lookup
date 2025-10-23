import React, { useState, useEffect } from 'react';
import { Form, Select, InputNumber, Button, Row, Col, Space, Alert, Card, Typography, message } from 'antd';
import { PlusOutlined, MinusCircleOutlined } from '@ant-design/icons';
import { validationRules } from '../../utils/validators';

const { Option } = Select;
const { Text } = Typography;

const BOMForm = ({ 
  form, 
  initialValues, 
  products, 
  materials, 
  onSubmit, 
  onCancel 
}) => {
  const [selectedProduct, setSelectedProduct] = useState(null);
  
  useEffect(() => {
    if (initialValues) {
      // For EDIT mode - convert single BOM to materials array format
      setSelectedProduct(initialValues.product_id);
      form.setFieldsValue({
        product_id: initialValues.product_id,
        materials: [{
          material_id: initialValues.material_id,
          quantity: initialValues.quantity
        }]
      });
    } else {
      // For CREATE mode - initialize with one empty material
      form.setFieldsValue({
        materials: [{ material_id: undefined, quantity: undefined }]
      });
    }
  }, [initialValues, form]);
  
  const handleProductChange = (productId) => {
    setSelectedProduct(productId);
  };
  
  const handleSubmit = (values) => {
    // If editing, submit single BOM update
    if (initialValues) {
      const singleBOM = {
        product_id: values.product_id,
        material_id: values.materials[0].material_id,
        quantity: values.materials[0].quantity
      };
      onSubmit(singleBOM);
    } else {
      // If creating, check for duplicate materials in form
      const materialIds = values.materials.map(m => m.material_id);
      const uniqueMaterialIds = new Set(materialIds);
      
      if (materialIds.length !== uniqueMaterialIds.size) {
        // Found duplicates
        const duplicates = materialIds.filter((id, index) => 
          materialIds.indexOf(id) !== index
        );
        const duplicateNames = duplicates.map(id => getMaterialName(id));
        
        return message.error({
          content: (
            <div>
              <div>Material yang sama tidak boleh ditambahkan lebih dari sekali:</div>
              <div style={{ fontSize: '12px', marginTop: 8 }}>
                {duplicateNames.map((name, idx) => (
                  <div key={idx}>• {name}</div>
                ))}
              </div>
            </div>
          ),
          duration: 5
        });
      }
      
      // No duplicates, submit multiple materials for one product
      onSubmit(values);
    }
  };
  
  const getMaterialName = (materialId) => {
    const material = materials.find(m => m.id === materialId);
    return material ? `${material.name} (${material.sku})` : '';
  };
  
  const getMaterialUnit = (materialId) => {
    const material = materials.find(m => m.id === materialId);
    return material ? material.unit : '';
  };
  
  return (
    <Form
      form={form}
      layout="vertical"
      onFinish={handleSubmit}
    >
      {/* Product Selection - Only once */}
      <Form.Item
        name="product_id"
        label="Produk"
        rules={[validationRules.required]}
      >
        <Select 
          placeholder="Pilih produk" 
          onChange={handleProductChange}
          disabled={!!initialValues}
        >
          {products.map(product => (
            <Option key={product.id} value={product.id}>
              {product.name} ({product.sku})
            </Option>
          ))}
        </Select>
      </Form.Item>

      {initialValues && (
        <Alert
          message="Mode Edit"
          description="Anda sedang mengedit 1 material. Untuk menambah material lain untuk produk ini, gunakan tombol 'Tambah BOM' setelah selesai."
          type="info"
          showIcon
          style={{ marginBottom: 16 }}
        />
      )}

      {/* Multiple Materials - Dynamic Fields */}
      <Card 
        title="Daftar Bahan Baku"
        size="small"
        style={{ marginBottom: 16 }}
      >
        <Form.List name="materials">
          {(fields, { add, remove }) => (
            <>
              {fields.map(({ key, name, ...restField }, index) => (
                <Card 
                  key={key}
                  type="inner"
                  size="small"
                  title={`Bahan Baku ${index + 1}`}
                  extra={
                    !initialValues && fields.length > 1 && (
                      <Button
                        type="link"
                        danger
                        icon={<MinusCircleOutlined />}
                        onClick={() => remove(name)}
                      >
                        Hapus
                      </Button>
                    )
                  }
                  style={{ marginBottom: 16 }}
                >
                  <Row gutter={16}>
                    <Col xs={24} sm={14}>
                      <Form.Item
                        {...restField}
                        name={[name, 'material_id']}
                        label="Bahan Baku"
                        rules={[validationRules.required]}
                      >
                        <Select placeholder="Pilih bahan baku">
                          {materials.map(material => (
                            <Option key={material.id} value={material.id}>
                              {material.name} ({material.sku}) - {material.unit}
                            </Option>
                          ))}
                        </Select>
                      </Form.Item>
                    </Col>
                    <Col xs={24} sm={10}>
                      <Form.Item
                        {...restField}
                        name={[name, 'quantity']}
                        label="Jumlah"
                        rules={[validationRules.required, validationRules.positiveNumber]}
                      >
                        <InputNumber
                          style={{ width: '100%' }}
                          placeholder="Jumlah"
                          min={0.01}
                          step={0.01}
                        />
                      </Form.Item>
                    </Col>
                  </Row>
                </Card>
              ))}
              
              {!initialValues && (
                <Button
                  type="dashed"
                  onClick={() => add()}
                  block
                  icon={<PlusOutlined />}
                >
                  Tambah Bahan Baku
                </Button>
              )}
            </>
          )}
        </Form.List>
      </Card>

      <Alert
        message="Catatan"
        description={
          initialValues 
            ? "Edit hanya untuk 1 material. Untuk menambah material baru, simpan dulu lalu tambah BOM baru."
            : "Anda dapat menambahkan multiple bahan baku untuk 1 produk sekaligus. Klik 'Tambah Bahan Baku' untuk menambah lebih banyak."
        }
        type="warning"
        showIcon
        style={{ marginBottom: 16 }}
      />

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

export default BOMForm;